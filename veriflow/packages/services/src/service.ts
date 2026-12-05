// Couche service unique (bureau hors ligne ET serveur en ligne) : chaque appel est validé (zod), autorisé (RBAC par
// organisation), exécuté dans une transaction et journalisé (audit chaîné). L'UI n'est jamais la seule barrière.
import { z } from 'zod';
import { can, type Permission, type Role } from '@veriflow/core';
import type { DB } from './db';
import { appendAudit, ConflictError, NotFoundError, Repo, type Entity } from './repo';
import { AttachmentStore, attachmentMasterKey } from './attachments';
import { verifyPassword } from './crypto';
import type { EntityTable } from './migrations';

export class ServiceError extends Error {
  constructor(public code: 'forbidden' | 'invalid' | 'not_found' | 'conflict' | 'reauth_required' | 'locked' | 'unavailable' | 'error', message: string, public details?: unknown) {
    super(message); this.name = 'ServiceError';
  }
}
export const fail = (code: ServiceError['code'], msg: string, details?: unknown): never => { throw new ServiceError(code, msg, details); };

export interface Session { userId: string; username: string; displayName: string; isSystemAdmin: boolean }

export interface UserDirectory {
  findByUsername(username: string): { id: string; display_name: string; username: string } | null;
  get(id: string): { id: string; display_name: string; username: string } | null;
  passwordHash(id: string): string | null;
}

export interface ServiceHost {
  appVersion: string;
  /** Appelé lorsqu'un mot de passe local est défini (le bureau met à jour son coffre de clé). */
  onUserPasswordSet?(username: string, password: string): Promise<void>;
  onUserRemoved?(username: string): Promise<void>;
  /** Fournisseur IA optionnel (désactivé par défaut). Reçoit un texte DÉJÀ pseudonymisé. */
  ai?: { complete(system: string, prompt: string, settings: Record<string, unknown>): Promise<string> } | null;
}

export interface Ctx {
  s: Session;
  svc: Veriflow;
  repo: Repo;
  role: Role | null;
  orgId: string | null;
  missionId: string | null;
  entity: Entity | null;
  can(p: Permission): boolean;
  require(p: Permission): void;
  audit(action: string, entity: string | null, entityId: string | null, details?: Record<string, unknown>): void;
  tx<T>(fn: () => T): T;
}

type Scope = 'none' | 'org' | 'mission' | 'entity';
export interface MethodDef<S extends z.ZodType = z.ZodType> {
  input: S;
  scope: Scope;
  /** Table de l'entité visée par `id` (scope 'entity'). */
  table?: EntityTable;
  perm?: Permission | null;
  sensitive?: boolean;   // exige le mot de passe de l'utilisateur (ré-authentification)
  mutates?: boolean;
  /** Gestionnaire asynchrone : il encapsule lui-même ses écritures dans ctx.tx(). */
  async?: boolean;
  run(ctx: Ctx, p: z.output<S>): unknown;
}
export const method = <S extends z.ZodType>(d: MethodDef<S>): MethodDef<S> => d;

export type RpcResult = { ok: true; result: unknown } | { ok: false; error: { code: string; message: string; details?: unknown } };

export interface ServiceOptions {
  db: DB;
  mode: 'client' | 'server';
  attachmentsDir: string;
  host: ServiceHost;
  users?: UserDirectory;
  now?: () => string;
}

const BIG = /content|base64|buffer/i;
function auditParams(p: unknown): Record<string, unknown> {
  if (!p || typeof p !== 'object') return {};
  return Object.fromEntries(Object.entries(p as Record<string, unknown>).map(([k, v]) => [k, BIG.test(k) ? '[contenu]' : v]));
}

export class Veriflow {
  readonly db: DB;
  readonly repo: Repo;
  readonly store: AttachmentStore;
  readonly host: ServiceHost;
  readonly users: UserDirectory;
  readonly mode: 'client' | 'server';
  readonly methods: Record<string, MethodDef<any>> = {};

  constructor(o: ServiceOptions) {
    this.db = o.db; this.mode = o.mode; this.host = o.host;
    this.repo = new Repo(o.db, { mode: o.mode, now: o.now });
    this.store = new AttachmentStore(o.attachmentsDir, attachmentMasterKey(o.db));
    this.users = o.users ?? localUsers(o.db);
  }

  register(defs: Record<string, MethodDef<any>>) { Object.assign(this.methods, defs); return this; }

  roleFor(s: Session, orgId: string): Role | null {
    if (s.isSystemAdmin) return 'admin_systeme';
    const m = this.db.prepare('SELECT role FROM memberships WHERE org_id = ? AND user_id = ? AND deleted_at IS NULL').get(orgId, s.userId) as { role: Role } | undefined;
    return m?.role ?? null;
  }

  async call(name: string, params: unknown, s: Session | null): Promise<RpcResult> {
    try {
      if (!s) fail('forbidden', 'Session requise.');
      const def = Object.prototype.hasOwnProperty.call(this.methods, name) ? this.methods[name] : null;
      if (!def) fail('not_found', `Opération inconnue : ${name}`);
      const parsed = def!.input.safeParse(params ?? {});
      if (!parsed.success) fail('invalid', 'Données invalides : ' + parsed.error.issues.slice(0, 5).map((i: z.core.$ZodIssue) => `${i.path.join('.') || '(racine)'} — ${i.message}`).join(' ; '), parsed.error.issues.slice(0, 20));
      const p: any = parsed.data;
      const ctx = this.context(s!, def!, p);
      if (def!.sensitive) {
        const hash = this.users.passwordHash(s!.userId);
        if (!p.password || !hash || !(await verifyPassword(hash, p.password))) fail('reauth_required', 'Confirmation par mot de passe requise pour cette opération sensible.');
      }
      const d = def!;
      const audit = (r: unknown) => ctx.audit(name, d.table ?? null, (p.id as string) ?? (r as any)?.id ?? null, auditParams(p));
      let result: unknown;
      if (d.mutates && !d.async) {
        // Écriture + audit dans la même transaction : tout ou rien.
        result = this.db.transaction(() => { const r = d.run(ctx, p); if (r instanceof Promise) throw new Error('Méthode asynchrone non déclarée'); audit(r); return r; })();
      } else {
        result = await d.run(ctx, p);
        if (d.mutates) audit(result);
      }
      return { ok: true, result };
    } catch (e: any) {
      return { ok: false, error: toPublicError(e) };
    }
  }

  /** Exécution directe (tests, hôte) — lève l'erreur au lieu de la convertir. */
  async invoke<T = any>(name: string, params: unknown, s: Session): Promise<T> {
    const r = await this.call(name, params, s);
    if (!r.ok) throw new ServiceError(r.error.code as any, r.error.message, r.error.details);
    return r.result as T;
  }

  private context(s: Session, def: MethodDef<any>, p: any): Ctx {
    let orgId: string | null = null; let missionId: string | null = null; let entity: Entity | null = null;
    if (def.scope === 'org') orgId = p.orgId;
    else if (def.scope === 'mission') {
      const m = this.repo.get('missions', p.missionId);
      if (!m) fail('not_found', 'Mission introuvable.');
      missionId = m!.id; orgId = m!.org_id;
    } else if (def.scope === 'entity') {
      entity = this.repo.get(def.table!, p.id, { includeDeleted: !!def.mutates && def.table !== undefined && p.includeDeleted === true });
      if (!entity) fail('not_found', 'Élément introuvable.');
      orgId = entity!.org_id; missionId = entity!.mission_id;
    }
    let role: Role | null = null;
    if (orgId) {
      if (!this.repo.get('organizations', orgId)) fail('not_found', 'Organisation introuvable.');
      role = this.roleFor(s, orgId);
      if (!role) fail('forbidden', 'Vous n\'êtes pas membre de cette organisation.');
    }
    if (def.perm) {
      const ok = def.scope === 'none' ? s.isSystemAdmin || false : can(role, def.perm);
      if (!ok) fail('forbidden', 'Action non autorisée pour votre rôle.');
    }
    const svc = this;
    return {
      s, svc, repo: this.repo, role, orgId, missionId, entity,
      can: (perm) => can(role, perm),
      require: (perm) => { if (!can(role, perm)) fail('forbidden', 'Action non autorisée pour votre rôle.'); },
      audit: (action, ent, id, details) => appendAudit(svc.db, { user_id: s.userId, org_id: orgId, action, entity: ent, entity_id: id, details }),
      tx: (fn) => svc.db.transaction(fn)(),
    };
  }
}

export function toPublicError(e: any): { code: string; message: string; details?: unknown } {
  if (e instanceof ServiceError) return { code: e.code, message: e.message, details: e.details };
  if (e instanceof ConflictError) return { code: 'conflict', message: e.message, details: { expected: e.expected, actual: e.actual } };
  if (e instanceof NotFoundError) return { code: 'not_found', message: e.message };
  if (e?.code === 'SQLITE_CONSTRAINT_UNIQUE') return { code: 'conflict', message: 'Cet élément existe déjà (doublon).' };
  // Message générique : pas de pile, pas de chemin, pas de SQL vers le client.
  return { code: 'error', message: typeof e?.message === 'string' && e.message.length < 300 && !/SQLITE|\/|\\/.test(e.message) ? e.message : 'Erreur interne. Consultez le journal technique.' };
}

/** Annuaire des utilisateurs locaux (bureau). */
export function localUsers(db: DB): UserDirectory {
  return {
    findByUsername: (u) => (db.prepare('SELECT id, display_name, username FROM users WHERE username = ? AND disabled = 0').get(u) as any) ?? null,
    get: (id) => (db.prepare('SELECT id, display_name, username FROM users WHERE id = ?').get(id) as any) ?? null,
    passwordHash: (id) => (db.prepare('SELECT password_hash FROM users WHERE id = ? AND disabled = 0').get(id) as any)?.password_hash ?? null,
  };
}
