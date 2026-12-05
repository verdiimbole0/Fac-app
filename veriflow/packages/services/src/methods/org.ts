// Session, utilisateurs locaux, organisations, membres, projets, bailleurs, missions, paramètres, corbeille, audit.
import { z } from 'zod';
import { MISSION_TRANSITIONS, ROLES, suggestFramework, type MissionStatus, type Permission } from '@veriflow/core';
import { fail, method, type Ctx, type MethodDef } from '../service';
import { zFunderData, zId, zMissionData, zOrgData, zProjectData, zReq, zRole, zText, zVersion, type OrgData } from '../schemas';
import { patchOf } from '../schemas';
import { hashPassword, randomId, verifyPassword } from '../crypto';
import { verifyAudit } from '../repo';
import type { EntityTable } from '../migrations';

export function checkPasswordStrength(pw: string, username = '') {
  const issues: string[] = [];
  if (pw.length < 12) issues.push('au moins 12 caractères');
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw)) issues.push('majuscules et minuscules');
  if (!/[0-9]/.test(pw)) issues.push('au moins un chiffre');
  if (username && pw.toLowerCase().includes(username.toLowerCase())) issues.push('ne pas contenir l\'identifiant');
  if (/^(.)\1+$/.test(pw) || /azerty|qwerty|password|motdepasse|123456/i.test(pw)) issues.push('pas de mot de passe trivial');
  if (issues.length) fail('invalid', 'Mot de passe trop faible : ' + issues.join(', ') + '.');
}

/** Crée un utilisateur local (bureau). Le premier utilisateur est administrateur système. */
export async function createLocalUser(ctx: { svc: Ctx['svc'] }, u: { username: string; display_name: string; email?: string; password: string; is_system_admin?: boolean }) {
  checkPasswordStrength(u.password, u.username);
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(u.username)) fail('invalid', 'Identifiant : 3 à 40 caractères (lettres, chiffres, . _ -).');
  const db = ctx.svc.db;
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(u.username)) fail('conflict', 'Cet identifiant existe déjà.');
  const hash = await hashPassword(u.password);
  const id = randomId();
  db.prepare('INSERT INTO users(id, username, display_name, email, password_hash, is_system_admin, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, u.username, u.display_name, u.email ?? null, hash, u.is_system_admin ? 1 : 0, new Date().toISOString());
  await ctx.svc.host.onUserPasswordSet?.(u.username, u.password);
  return { id, username: u.username, display_name: u.display_name };
}

const orgSummary = (e: any, role: string | null) => ({ id: e.id, version: e.version, role, ...e.data });

export function crud(table: EntityTable, schema: z.ZodObject<any>, scope: 'org' | 'mission', managePerm: Permission, readPerm: Permission): Record<string, MethodDef<any>> {
  const key = scope === 'org' ? 'orgId' : 'missionId';
  return {
    list: method({ input: z.object({ [key]: zId }).strict(), scope, perm: readPerm, run: (c) => c.repo.list(table, scope === 'org' ? { org_id: c.orgId } : { mission_id: c.missionId }) }),
    create: method({ input: z.object({ [key]: zId, data: schema }).strict(), scope, perm: managePerm, mutates: true, run: (c, p: any) => c.repo.insert(table, { org_id: c.orgId!, mission_id: c.missionId, data: p.data }, c.s.userId) }),
    update: method({ input: z.object({ id: zId, version: zVersion, data: patchOf(schema) }).strict(), scope: 'entity', table, perm: managePerm, mutates: true, run: (c, p: any) => c.repo.update(table, p.id, { data: p.data }, c.s.userId, p.version) }),
    delete: method({ input: z.object({ id: zId, version: zVersion }).strict(), scope: 'entity', table, perm: managePerm, mutates: true, run: (c, p: any) => { c.repo.softDelete(table, p.id, c.s.userId, p.version); return { id: p.id }; } }),
  };
}
export const prefix = (pfx: string, o: Record<string, MethodDef<any>>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`${pfx}.${k}`, v]));

const TRASH_TABLES: EntityTable[] = ['organizations', 'missions', 'projects', 'funders', 'findings', 'action_plans', 'attachments', 'samples', 'imports', 'reports', 'report_templates', 'memberships'];

export const orgMethods: Record<string, MethodDef<any>> = {
  'session.me': method({ input: z.object({}).strict(), scope: 'none', run: (c) => {
    const orgs = c.s.isSystemAdmin
      ? c.repo.list('organizations', {}).map((o) => orgSummary(o, 'admin_systeme'))
      : (c.svc.db.prepare('SELECT o.*, m.role AS mrole FROM organizations o JOIN memberships m ON m.org_id = o.id AND m.deleted_at IS NULL WHERE m.user_id = ? AND o.deleted_at IS NULL ORDER BY o.created_at').all(c.s.userId) as any[])
        .map((o) => orgSummary({ ...o, data: JSON.parse(o.data) }, o.mrole));
    return { user: { id: c.s.userId, username: c.s.username, display_name: c.s.displayName, is_system_admin: c.s.isSystemAdmin }, orgs, roles: ROLES };
  } }),

  // ---------------------------------------------------------------- utilisateurs locaux
  'users.list': method({ input: z.object({}).strict(), scope: 'none', perm: 'settings.manage', run: (c) =>
    c.svc.db.prepare('SELECT id, username, display_name, email, is_system_admin, disabled, created_at, last_login_at, failed_attempts, locked_until FROM users ORDER BY username').all() }),
  'users.create': method({ input: z.object({ username: zReq(40), display_name: zReq(200), email: zText(200).default(''), new_password: z.string().max(200), is_system_admin: z.boolean().default(false), password: z.string().max(200) }).strict(),
    scope: 'none', perm: 'settings.manage', sensitive: true, mutates: true, async: true,
    run: (c, p) => createLocalUser(c, { username: p.username, display_name: p.display_name, email: p.email, password: p.new_password, is_system_admin: p.is_system_admin }) }),
  'users.setDisabled': method({ input: z.object({ userId: zId, disabled: z.boolean(), password: z.string().max(200) }).strict(), scope: 'none', perm: 'settings.manage', sensitive: true, mutates: true, run: (c, p) => {
    if (p.userId === c.s.userId) fail('invalid', 'Vous ne pouvez pas désactiver votre propre compte.');
    const r = c.svc.db.prepare('UPDATE users SET disabled = ? WHERE id = ?').run(p.disabled ? 1 : 0, p.userId);
    if (!r.changes) fail('not_found', 'Utilisateur introuvable.');
    return { id: p.userId };
  } }),
  'users.changePassword': method({ input: z.object({ current: z.string().max(200), next: z.string().max(200) }).strict(), scope: 'none', mutates: true, async: true, run: async (c, p) => {
    const hash = c.svc.users.passwordHash(c.s.userId);
    if (!hash || !(await verifyPassword(hash, p.current))) fail('reauth_required', 'Mot de passe actuel incorrect.');
    checkPasswordStrength(p.next, c.s.username);
    const h = await hashPassword(p.next);
    c.tx(() => c.svc.db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(h, c.s.userId));
    await c.svc.host.onUserPasswordSet?.(c.s.username, p.next);
    return { id: c.s.userId };
  } }),
  'users.resetPassword': method({ input: z.object({ userId: zId, new_password: z.string().max(200), password: z.string().max(200) }).strict(), scope: 'none', perm: 'settings.manage', sensitive: true, mutates: true, async: true, run: async (c, p) => {
    const u = c.svc.users.get(p.userId) ?? fail('not_found', 'Utilisateur introuvable.');
    checkPasswordStrength(p.new_password, u.username);
    const h = await hashPassword(p.new_password);
    c.tx(() => c.svc.db.prepare('UPDATE users SET password_hash = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?').run(h, p.userId));
    await c.svc.host.onUserPasswordSet?.(u.username, p.new_password);
    return { id: p.userId };
  } }),

  // ---------------------------------------------------------------- organisations
  'org.suggestFramework': method({ input: z.object({ country: zText(100), profile: z.enum(['asbl', 'entreprise']) }).strict(), scope: 'none', run: (_c, p) => suggestFramework(p.country, p.profile) }),
  'org.create': method({ input: z.object({ data: zOrgData }).strict(), scope: 'none', mutates: true, run: (c, p) => {
    const id = randomId();
    const org = c.repo.insert<OrgData>('organizations', { id, org_id: id, data: p.data }, c.s.userId);
    c.repo.insert('memberships', { org_id: id, data: {}, cols: { user_id: c.s.userId, role: 'admin_org' } }, c.s.userId);
    return orgSummary(org, 'admin_org');
  } }),
  'org.get': method({ input: z.object({ orgId: zId }).strict(), scope: 'org', perm: 'org.read', run: (c) => orgSummary(c.repo.mustGet('organizations', c.orgId!), c.role) }),
  'org.update': method({ input: z.object({ orgId: zId, version: zVersion, data: patchOf(zOrgData) }).strict(), scope: 'org', perm: 'org.manage', mutates: true,
    run: (c, p) => orgSummary(c.repo.update('organizations', c.orgId!, { data: p.data }, c.s.userId, p.version), c.role) }),
  'org.delete': method({ input: z.object({ orgId: zId, password: z.string().max(200) }).strict(), scope: 'org', perm: 'org.manage', sensitive: true, mutates: true, run: (c) => {
    c.repo.softDelete('organizations', c.orgId!, c.s.userId); return { id: c.orgId };
  } }),

  'members.list': method({ input: z.object({ orgId: zId }).strict(), scope: 'org', perm: 'org.read', run: (c) =>
    c.repo.list('memberships', { org_id: c.orgId }).map((m) => ({ id: m.id, version: m.version, user_id: m.user_id, role: m.role, user: c.svc.users.get(String(m.user_id)) })) }),
  'members.add': method({ input: z.object({ orgId: zId, username: zReq(100), role: zRole }).strict(), scope: 'org', perm: 'members.manage', mutates: true, run: (c, p) => {
    if (p.role === 'admin_systeme') fail('invalid', 'Le rôle administrateur système ne s\'attribue pas par organisation.');
    const u = c.svc.users.findByUsername(p.username) ?? fail('not_found', 'Utilisateur inconnu.');
    if (c.repo.list('memberships', { org_id: c.orgId, user_id: u.id }).length) fail('conflict', 'Cet utilisateur est déjà membre.');
    return c.repo.insert('memberships', { org_id: c.orgId!, data: {}, cols: { user_id: u.id, role: p.role } }, c.s.userId);
  } }),
  'members.setRole': method({ input: z.object({ id: zId, role: zRole, version: zVersion }).strict(), scope: 'entity', table: 'memberships', perm: 'members.manage', mutates: true, run: (c, p) => {
    if (p.role === 'admin_systeme') fail('invalid', 'Rôle non attribuable.');
    if (c.entity!.user_id === c.s.userId && !c.s.isSystemAdmin) fail('invalid', 'Vous ne pouvez pas modifier votre propre rôle.');
    return c.repo.update('memberships', p.id, { cols: { role: p.role } }, c.s.userId, p.version);
  } }),
  'members.remove': method({ input: z.object({ id: zId }).strict(), scope: 'entity', table: 'memberships', perm: 'members.manage', mutates: true, run: (c, p) => {
    if (c.entity!.user_id === c.s.userId) fail('invalid', 'Vous ne pouvez pas vous retirer vous-même.');
    const admins = c.repo.list('memberships', { org_id: c.orgId, role: 'admin_org' });
    if (c.entity!.role === 'admin_org' && admins.length <= 1) fail('invalid', 'L\'organisation doit conserver au moins un administrateur.');
    c.repo.softDelete('memberships', p.id, c.s.userId); return { id: p.id };
  } }),

  ...prefix('projects', crud('projects', zProjectData, 'org', 'org.manage', 'org.read')),
  ...prefix('funders', crud('funders', zFunderData, 'org', 'org.manage', 'org.read')),

  // ---------------------------------------------------------------- missions
  'mission.list': method({ input: z.object({ orgId: zId }).strict(), scope: 'org', perm: 'mission.read', run: (c) => c.repo.list('missions', { org_id: c.orgId }, { orderBy: 'created_at DESC' }) }),
  'mission.get': method({ input: z.object({ missionId: zId }).strict(), scope: 'mission', perm: 'mission.read', run: (c) => c.repo.mustGet('missions', c.missionId!) }),
  'mission.create': method({ input: z.object({ orgId: zId, data: zMissionData }).strict(), scope: 'org', perm: 'mission.manage', mutates: true, run: (c, p) => {
    if (p.data.period_start && p.data.period_end && p.data.period_start > p.data.period_end) fail('invalid', 'La période de fin précède la période de début.');
    if (c.repo.list('missions', { org_id: c.orgId }).some((m) => m.data.reference === p.data.reference)) fail('conflict', 'Une mission porte déjà cette référence.');
    return c.repo.insert('missions', { org_id: c.orgId!, data: { ...p.data, status: 'preparation' } }, c.s.userId);
  } }),
  'mission.update': method({ input: z.object({ missionId: zId, version: zVersion, data: patchOf(zMissionData.omit({ status: true })) }).strict(), scope: 'mission', perm: 'mission.manage', mutates: true, run: (c, p) => {
    const cur = c.repo.mustGet('missions', c.missionId!);
    if (['finalisee', 'archivee'].includes(cur.data.status)) fail('invalid', 'Mission finalisée ou archivée : modification impossible (rouvrir en revue d\'abord).');
    const ps = p.data.period_start ?? cur.data.period_start; const pe = p.data.period_end ?? cur.data.period_end;
    if (ps && pe && ps > pe) fail('invalid', 'La période de fin précède la période de début.');
    return c.repo.update('missions', c.missionId!, { data: p.data }, c.s.userId, p.version);
  } }),
  'mission.setStatus': method({ input: z.object({ missionId: zId, status: z.enum(['preparation', 'en_cours', 'revue', 'finalisee', 'archivee']), version: zVersion }).strict(), scope: 'mission', perm: 'mission.manage', mutates: true, run: (c, p) => {
    const cur = c.repo.mustGet('missions', c.missionId!);
    const from = cur.data.status as MissionStatus;
    if (!MISSION_TRANSITIONS[from].includes(p.status)) fail('invalid', `Transition non autorisée : ${from} → ${p.status}.`);
    if ((p.status === 'finalisee' || p.status === 'archivee') && !c.can('mission.close')) fail('forbidden', 'La finalisation est réservée au chef de mission ou au réviseur.');
    if (p.status === 'finalisee') {
      const drafts = c.repo.list('findings', { mission_id: c.missionId }).filter((f) => f.data.status === 'brouillon' || f.data.status === 'en_revue');
      if (drafts.length) fail('invalid', `${drafts.length} constat(s) non validé(s) : validation par le réviseur requise avant finalisation.`);
    }
    return c.repo.update('missions', c.missionId!, { data: { status: p.status } }, c.s.userId, p.version);
  } }),
  'mission.delete': method({ input: z.object({ missionId: zId }).strict(), scope: 'mission', perm: 'mission.manage', mutates: true, run: (c) => { c.repo.softDelete('missions', c.missionId!, c.s.userId); return { id: c.missionId }; } }),

  // ---------------------------------------------------------------- paramètres d'organisation
  'settings.get': method({ input: z.object({ orgId: zId, key: z.enum(['rule_params', 'rules_enabled', 'risk_matrix', 'memo_template', 'ai', 'controls_disabled']) }).strict(), scope: 'org', perm: 'org.read', run: (c, p) =>
    c.repo.list('org_settings', { org_id: c.orgId, key: p.key })[0] ?? null }),
  'settings.set': method({ input: z.object({ orgId: zId, key: z.enum(['rule_params', 'rules_enabled', 'risk_matrix', 'controls_disabled']), value: z.unknown(), version: zVersion }).strict(), scope: 'org', perm: 'rules.configure', mutates: true, run: (c, p) => {
    const json = JSON.stringify(p.value ?? null);
    if (json.length > 200_000) fail('invalid', 'Paramètres trop volumineux.');
    const cur = c.repo.list('org_settings', { org_id: c.orgId, key: p.key })[0];
    return cur ? c.repo.update('org_settings', cur.id, { replace: { value: p.value } }, c.s.userId, p.version) : c.repo.insert('org_settings', { org_id: c.orgId!, data: { value: p.value }, cols: { key: p.key } }, c.s.userId);
  } }),

  // ---------------------------------------------------------------- corbeille
  'trash.list': method({ input: z.object({ orgId: zId }).strict(), scope: 'org', perm: 'org.read', run: (c) =>
    TRASH_TABLES.flatMap((t) => c.repo.list(t, { org_id: c.orgId }, { onlyDeleted: true }).map((e) => ({ table: t, id: e.id, deleted_at: e.deleted_at, deleted_by: e.deleted_by, label: String(e.data.name ?? e.data.title ?? e.data.reference ?? e.data.file_name ?? e.data.action ?? e.id) }))) }),
  'trash.restore': method({ input: z.object({ orgId: zId, table: z.enum(TRASH_TABLES as [EntityTable, ...EntityTable[]]), id: zId }).strict(), scope: 'org', perm: 'org.manage', mutates: true, run: (c, p) => {
    const e = c.repo.get(p.table, p.id, { includeDeleted: true });
    if (!e || e.org_id !== c.orgId) fail('not_found', 'Élément introuvable.');
    c.repo.restore(p.table, p.id, c.s.userId); return { id: p.id };
  } }),
  'trash.purge': method({ input: z.object({ orgId: zId, table: z.enum(TRASH_TABLES as [EntityTable, ...EntityTable[]]), id: zId, password: z.string().max(200) }).strict(), scope: 'org', perm: 'trash.purge', sensitive: true, mutates: true, run: (c, p) => {
    const e = c.repo.get(p.table, p.id, { includeDeleted: true });
    if (!e || e.org_id !== c.orgId || !e.deleted_at) fail('not_found', 'Élément de la corbeille introuvable.');
    if (p.table === 'organizations' || p.table === 'missions') fail('invalid', 'La purge d\'une organisation ou d\'une mission complète se fait depuis la suppression de la démonstration ou l\'administration.');
    if (p.table === 'attachments') c.svc.store.remove(p.id);
    c.repo.purge(p.table, p.id); return { id: p.id };
  } }),

  // ---------------------------------------------------------------- journal d'audit
  'audit.list': method({ input: z.object({ orgId: zId, limit: z.number().int().min(1).max(500).default(100), before: z.number().int().positive().optional() }).strict(), scope: 'org', perm: 'audit.read', run: (c, p) =>
    (c.svc.db.prepare(`SELECT a.seq, a.at, a.user_id, u.username, a.action, a.entity, a.entity_id, a.details FROM audit_log a LEFT JOIN users u ON u.id = a.user_id WHERE (a.org_id = ? OR (? = 1 AND a.org_id IS NULL))${p.before ? ' AND a.seq < ?' : ''} ORDER BY a.seq DESC LIMIT ?`)
      // Les entrées sans organisation (connexions, sauvegardes, exports du poste) ne sont visibles que de l'administrateur système.
      .all(...[c.orgId, c.s.isSystemAdmin ? 1 : 0, ...(p.before ? [p.before] : []), p.limit]) as any[]).map((r) => ({ ...r, details: JSON.parse(r.details) })) }),
  'audit.verify': method({ input: z.object({ orgId: zId }).strict(), scope: 'org', perm: 'audit.read', run: (c) => verifyAudit(c.svc.db) }),
};
