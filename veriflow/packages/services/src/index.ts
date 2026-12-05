import { z } from 'zod';
import { Veriflow, method, fail, type ServiceOptions, type MethodDef } from './service';
import { orgMethods } from './methods/org';
import { workMethods } from './methods/work';
import { findingMethods } from './methods/findings';
import { demoMethods } from './demo';
import { zId } from './schemas';
import { listConflicts, pendingCount, resolveConflict } from './sync';

export * from './crypto';
export * from './db';
export * from './migrations';
export * from './repo';
export * from './attachments';
export * from './tabular';
export * from './keystore';
export * from './backup';
export * from './service';
export * from './sync';
export * from './schemas';
export { createLocalUser, checkPasswordStrength } from './methods/org';
export { createDemo, DEMO_NAME, demoOperationsCsv } from './demo';

const syncMethods: Record<string, MethodDef<any>> = {
  'sync.status': method({ input: z.object({ orgId: zId }).strict(), scope: 'org', perm: 'org.read', run: (c) => {
    const st = c.svc.db.prepare('SELECT org_id, server_url, last_pull_seq, last_push_at, last_pull_at, last_error FROM sync_state WHERE org_id = ?').get(c.orgId) ?? null;
    return { linked: !!st, state: st, pending: pendingCount(c.svc.db, c.orgId!), conflicts: listConflicts(c.svc.db, c.orgId!).length };
  } }),
  'sync.conflicts': method({ input: z.object({ orgId: zId }).strict(), scope: 'org', perm: 'org.read', run: (c) => listConflicts(c.svc.db, c.orgId!) }),
  'sync.resolve': method({ input: z.object({ orgId: zId, conflictId: zId, choice: z.enum(['keep_local', 'keep_remote']) }).strict(), scope: 'org', perm: 'sync.manage', mutates: true, run: (c, p) => {
    const conf = c.svc.db.prepare('SELECT org_id FROM sync_conflicts WHERE id = ?').get(p.conflictId) as { org_id: string } | undefined;
    if (!conf || conf.org_id !== c.orgId) fail('not_found', 'Conflit introuvable.');
    resolveConflict(c.svc.db, p.conflictId, p.choice, c.s.userId); return { id: p.conflictId };
  } }),
};

export const ALL_METHODS = { ...orgMethods, ...workMethods, ...findingMethods, ...demoMethods, ...syncMethods };

export function createVeriflow(o: ServiceOptions): Veriflow {
  return new Veriflow(o).register(ALL_METHODS);
}
