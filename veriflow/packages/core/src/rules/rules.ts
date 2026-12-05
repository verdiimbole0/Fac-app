// Règles de détection initiales VERIFLOW. Chaque règle est documentée (description, risque, limites,
// procédure de vérification) et produit des indicateurs à investiguer, jamais des conclusions.
import { daysBetween, normalizeId, normalizeName, round2, similarity } from '../format';
import type { DataRow, RuleContext, RuleDef } from './engine';

// ---------- utilitaires ----------
const ops = (ctx: RuleContext) => ctx.rows.operations ?? [];
const s = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
const low = (v: unknown) => s(v).toLowerCase();
const cat = (r: DataRow) => normalizeName(s(r.data.category)).replace(/\s+/g, '_');
const inCats = (r: DataRow, list: string[]) => { const c = cat(r); return list.some((x) => c === x || c.startsWith(x)); };
const isFalse = (v: unknown) => v === false;
const missingBool = (v: unknown) => v === false || v === null || v === undefined;
const fmt = (n: number) => round2(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Montant converti dans la devise de la mission (montant converti fourni > devise identique > taux documenté). */
export function amountInMissionCcy(ctx: RuleContext, r: DataRow): number {
  const d = r.data;
  if (typeof d.amount_converted === 'number') return d.amount_converted;
  const a = typeof d.amount === 'number' ? d.amount : 0;
  const ccy = s(d.currency).toUpperCase();
  if (!ccy || ccy === ctx.mission.currency) return a;
  const rate = ctx.mission.fx_rates.find((x) => x.currency === ccy)?.rate;
  return rate ? a * rate : a;
}
const sumAmt = (ctx: RuleContext, rows: DataRow[]) => round2(rows.reduce((t, r) => t + amountInMissionCcy(ctx, r), 0));
const ccy = (ctx: RuleContext) => ctx.mission.currency;
function groupBy<T>(xs: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of xs) { const k = key(x); if (!k) continue; const a = m.get(k); if (a) a.push(x); else m.set(k, [x]); }
  return m;
}
const label = (r: DataRow) => `${s(r.data.ref) || r.op_uid} (ligne ${r.source.row})`;

// ---------- règles transversales ----------
const T: RuleDef[] = [
  {
    code: 'T01', name: 'Paiements potentiellement en double', library: 'commun', severity: 'elevee', datasets: ['operations'],
    description: 'Plusieurs paiements de même montant au même tiers à quelques jours d\'intervalle.',
    risk: 'Double paiement d\'une même dette ; détournement.',
    limits: 'Des paiements récurrents légitimes (loyers, abonnements, tranches) peuvent présenter ce profil.',
    verification: 'Comparer les pièces des opérations : objet, facture, période couverte ; demander la justification du second paiement.',
    run(ctx, emit) {
      const w = ctx.params.duplicateWindowDays;
      const g = groupBy(ops(ctx).filter((r) => r.data.amount && r.data.date), (r) => `${normalizeName(s(r.data.third_party))}|${round2(r.data.amount)}`);
      for (const [, rows] of g) {
        if (rows.length < 2 || !s(rows[0].data.third_party)) continue;
        const sorted = [...rows].sort((a, b) => s(a.data.date).localeCompare(s(b.data.date)));
        let cluster: DataRow[] = [sorted[0]];
        const flush = () => {
          if (cluster.length > 1) emit({ rows: cluster, amount: sumAmt(ctx, cluster.slice(1)), currency: ccy(ctx),
            explanation: `${cluster.length} paiements de ${fmt(cluster[0].data.amount)} à « ${s(cluster[0].data.third_party)} » entre le ${s(cluster[0].data.date)} et le ${s(cluster[cluster.length - 1].data.date)} : ${cluster.map(label).join(', ')}. Montant potentiellement payé en trop : paiements au-delà du premier.` });
        };
        for (const r of sorted.slice(1)) {
          if (daysBetween(s(cluster[cluster.length - 1].data.date), s(r.data.date)) <= w) cluster.push(r);
          else { flush(); cluster = [r]; }
        }
        flush();
      }
    },
  },
  {
    code: 'T02', name: 'Même facture utilisée plusieurs fois', library: 'commun', severity: 'elevee', datasets: ['operations'],
    description: 'Un même numéro de facture d\'un même fournisseur est rattaché à plusieurs opérations.',
    risk: 'Double paiement ou double imputation d\'une même pièce.',
    limits: 'Les paiements partiels d\'une même facture sont légitimes si leur cumul n\'excède pas la facture.',
    verification: 'Vérifier si les paiements sont des acomptes/soldes ; comparer le cumul payé au montant facturé.',
    run(ctx, emit) {
      const g = groupBy(ops(ctx).filter((r) => s(r.data.invoice_no)), (r) => `${normalizeName(s(r.data.third_party))}|${normalizeId(s(r.data.invoice_no))}`);
      for (const [, rows] of g) {
        if (rows.length < 2) continue;
        const inv = rows.find((r) => typeof r.data.invoice_amount === 'number')?.data.invoice_amount as number | undefined;
        const total = rows.reduce((t, r) => t + (r.data.amount ?? 0), 0);
        if (inv !== undefined && total <= inv + 0.01) continue; // paiements partiels cohérents
        emit({ rows, amount: inv !== undefined ? round2(total - inv) : sumAmt(ctx, rows.slice(1)), currency: ccy(ctx),
          explanation: `La facture n° ${s(rows[0].data.invoice_no)} de « ${s(rows[0].data.third_party)} » apparaît sur ${rows.length} opérations (${rows.map(label).join(', ')}) pour un total de ${fmt(total)}${inv !== undefined ? ` alors que la facture s'élève à ${fmt(inv)}` : ''}.` });
      }
    },
  },
  {
    code: 'T03', name: 'Numérotation des factures incohérente', library: 'commun', severity: 'moderee', datasets: ['ventes'],
    description: 'Numéros de factures de vente en double ou ruptures dans la séquence.',
    risk: 'Factures supprimées, ventes non enregistrées ou dupliquées.',
    limits: 'Les séquences multiples (séries, établissements) ou les numéros alphanumériques peuvent générer de faux positifs.',
    verification: 'Obtenir la liste des factures annulées et l\'explication des numéros manquants.',
    run(ctx, emit) {
      const rows = ctx.rows.ventes ?? [];
      for (const [, dup] of groupBy(rows, (r) => normalizeId(s(r.data.invoice_no)))) {
        if (dup.length > 1) emit({ rows: dup, amount: null, currency: ccy(ctx), explanation: `Le numéro de facture ${s(dup[0].data.invoice_no)} est utilisé ${dup.length} fois.` });
      }
      const series = groupBy(rows.filter((r) => /\d+$/.test(s(r.data.invoice_no))), (r) => s(r.data.invoice_no).replace(/\d+$/, '') || '#');
      for (const [prefix, list] of series) {
        const nums = list.map((r) => ({ r, n: Number(/(\d+)$/.exec(s(r.data.invoice_no))![1]) })).sort((a, b) => a.n - b.n);
        for (let i = 1; i < nums.length; i++) {
          const gap = nums[i].n - nums[i - 1].n;
          if (gap > 1 && gap < 1000) emit({ rows: [nums[i - 1].r, nums[i].r], amount: null, currency: ccy(ctx),
            explanation: `Rupture de séquence (série « ${prefix === '#' ? '' : prefix} ») : ${gap - 1} numéro(s) manquant(s) entre ${s(nums[i - 1].r.data.invoice_no)} et ${s(nums[i].r.data.invoice_no)}.` });
        }
      }
    },
  },
  {
    code: 'T04', name: 'Fractionnement possible pour contourner un seuil', library: 'commun', severity: 'elevee', datasets: ['operations'],
    description: 'Plusieurs paiements au même tiers, chacun sous le seuil d\'approbation, dont le cumul sur une courte période le dépasse.',
    risk: 'Contournement des niveaux d\'autorisation ou de la mise en concurrence.',
    limits: 'Des achats distincts et réguliers auprès d\'un même fournisseur peuvent être légitimes.',
    verification: 'Examiner les besoins couverts, les dates de commande et s\'il s\'agissait d\'un besoin unique.',
    run(ctx, emit) {
      const th = ctx.params.approvalThreshold; const w = ctx.params.splitWindowDays;
      const g = groupBy(ops(ctx).filter((r) => r.data.date && r.data.amount > 0 && amountInMissionCcy(ctx, r) < th), (r) => normalizeName(s(r.data.third_party)));
      for (const [, rows] of g) {
        const sorted = [...rows].sort((a, b) => s(a.data.date).localeCompare(s(b.data.date)));
        let i = 0;
        while (i < sorted.length) {
          const win = [sorted[i]];
          for (let j = i + 1; j < sorted.length && daysBetween(s(sorted[i].data.date), s(sorted[j].data.date)) <= w; j++) win.push(sorted[j]);
          const total = sumAmt(ctx, win);
          if (win.length >= 2 && total >= th) {
            emit({ rows: win, amount: total, currency: ccy(ctx), explanation: `${win.length} paiements à « ${s(win[0].data.third_party)} » en ${w} jours, chacun < seuil de ${fmt(th)}, cumul ${fmt(total)} ≥ seuil.` });
            i += win.length;
          } else i++;
        }
      }
    },
  },
  {
    code: 'T05', name: 'Transaction sans approbation requise', library: 'commun', severity: 'elevee', datasets: ['operations'],
    description: 'Opération dépassant le seuil d\'approbation sans approbateur renseigné.',
    risk: 'Dépense non autorisée.',
    limits: 'L\'approbation peut exister sur la pièce papier sans avoir été saisie.',
    verification: 'Inspecter la pièce originale pour rechercher le visa et vérifier le niveau de délégation.',
    run(ctx, emit) {
      for (const r of ops(ctx)) {
        const a = amountInMissionCcy(ctx, r);
        if (a >= ctx.params.approvalThreshold && !s(r.data.approved_by)) emit({ rows: [r], amount: round2(a), currency: ccy(ctx), missing_items: ['Approbation'],
          explanation: `${label(r)} : ${fmt(a)} ≥ seuil de ${fmt(ctx.params.approvalThreshold)} sans approbateur.` });
      }
    },
  },
  {
    code: 'T06', name: 'Dépense sans pièce justificative', library: 'commun', severity: 'elevee', datasets: ['operations'],
    description: 'Opération signalée sans pièce justificative.',
    risk: 'Dépense fictive, inéligible ou surévaluée non détectée.',
    limits: 'La pièce peut exister mais être archivée ailleurs ou non encore transmise.',
    verification: 'Demander la pièce ; si elle n\'est pas fournie, traiter comme dépense non justifiée.',
    run(ctx, emit) {
      for (const r of ops(ctx)) if (isFalse(r.data.supporting_doc)) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: ['Pièce justificative'],
        explanation: `${label(r)} — « ${s(r.data.description)} » : pièce justificative absente.` });
    },
  },
  {
    code: 'T07', name: 'Incohérence commande / réception / facture / paiement', library: 'commun', severity: 'elevee', datasets: ['operations'],
    description: 'Montants ou dates incohérents entre bon de commande, réception, facture et paiement.',
    risk: 'Paiement de biens non reçus ou surfacturés.',
    limits: 'Écarts possibles liés aux taxes, frais de port ou livraisons partielles documentées.',
    verification: 'Rapprocher les pièces (BC, BL, facture) et obtenir l\'explication des écarts.',
    run(ctx, emit) {
      const tol = ctx.params.threeWayTolerancePct / 100;
      for (const r of ops(ctx)) {
        const d = r.data; const issues: string[] = [];
        const pay = d.amount as number;
        const cmp = (x: unknown, name: string) => { if (typeof x === 'number' && Math.abs(pay - x) > Math.max(0.01, Math.abs(x) * tol)) issues.push(`paiement ${fmt(pay)} ≠ ${name} ${fmt(x)}`); };
        cmp(d.po_amount, 'commande'); cmp(d.received_amount, 'réception'); cmp(d.invoice_amount, 'facture');
        if (d.po_date && d.invoice_date && s(d.invoice_date) < s(d.po_date)) issues.push('facture antérieure à la commande');
        if (d.delivery_date && d.po_date && s(d.delivery_date) < s(d.po_date)) issues.push('livraison antérieure à la commande');
        if (d.invoice_date && d.date && s(d.date) < s(d.invoice_date)) issues.push('paiement antérieur à la facture');
        if (issues.length) emit({ rows: [r], amount: typeof d.received_amount === 'number' ? round2(Math.max(0, pay - d.received_amount)) : null, currency: ccy(ctx),
          explanation: `${label(r)} : ${issues.join(' ; ')}.` });
      }
    },
  },
  {
    code: 'T08', name: 'Tiers en doublon', library: 'commun', severity: 'moderee', datasets: ['tiers'],
    description: 'Fiches de tiers très proches (nom similaire ou même identifiant fiscal).',
    risk: 'Fournisseur fictif, contournement des contrôles de création.',
    limits: 'Entités d\'un même groupe ou homonymes légitimes.',
    verification: 'Comparer les identifiants légaux et coordonnées ; fusionner ou justifier.',
    run(ctx, emit) {
      const rows = ctx.rows.tiers ?? [];
      const done = new Set<string>();
      for (const [, g] of groupBy(rows.filter((r) => s(r.data.tax_id)), (r) => normalizeId(s(r.data.tax_id)))) {
        if (g.length > 1) { g.forEach((r) => done.add(r.id)); emit({ rows: g, amount: null, currency: null, explanation: `${g.length} tiers partagent le NIF ${s(g[0].data.tax_id)} : ${g.map((r) => s(r.data.name)).join(', ')}.` }); }
      }
      const names = rows.map((r) => ({ r, n: normalizeName(s(r.data.name)) }));
      for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
        if (done.has(names[i].r.id) && done.has(names[j].r.id)) continue;
        const sim = similarity(names[i].n, names[j].n);
        if (names[i].n && sim >= ctx.params.similarityThreshold) emit({ rows: [names[i].r, names[j].r], amount: null, currency: null,
          explanation: `Noms très proches (similarité ${Math.round(sim * 100)} %) : « ${s(names[i].r.data.name)} » et « ${s(names[j].r.data.name)} ».` });
      }
    },
  },
  {
    code: 'T09', name: 'Compte bancaire partagé par plusieurs tiers', library: 'commun', severity: 'elevee', datasets: ['tiers', 'operations'],
    description: 'Un même compte bancaire est associé à des tiers différents.',
    risk: 'Détournement de paiements vers un compte unique.',
    limits: 'Comptes collecteurs ou mandataires légitimes.',
    verification: 'Identifier le titulaire réel du compte et la justification du partage.',
    run(ctx, emit) {
      const all = [
        ...(ctx.rows.tiers ?? []).map((r) => ({ r, acc: s(r.data.bank_account), who: normalizeName(s(r.data.name)) })),
        ...ops(ctx).map((r) => ({ r, acc: s(r.data.beneficiary_account), who: normalizeName(s(r.data.third_party)) })),
      ].filter((x) => x.acc && x.who);
      for (const [acc, g] of groupBy(all, (x) => normalizeId(x.acc))) {
        const who = new Set(g.map((x) => x.who));
        if (who.size > 1) {
          const rows = g.map((x) => x.r);
          emit({ rows, amount: null, currency: null, explanation: `Le compte ${acc} est associé à ${who.size} tiers différents : ${[...who].join(', ')}.` });
        }
      }
    },
  },
  {
    code: 'T10', name: 'Séparation des tâches insuffisante', library: 'commun', severity: 'elevee', datasets: ['operations'],
    description: 'Une même personne a initié et approuvé, ou approuvé et payé, une opération.',
    risk: 'Erreurs ou détournements non détectés.',
    limits: 'Structure à effectif réduit avec contrôle compensatoire documenté.',
    verification: 'Vérifier l\'existence d\'un contrôle compensatoire (revue de la direction).',
    run(ctx, emit) {
      for (const r of ops(ctx)) {
        const p = low(r.data.prepared_by), a = low(r.data.approved_by), y = low(r.data.paid_by);
        const issues: string[] = [];
        if (p && a && p === a) issues.push(`préparée et approuvée par « ${s(r.data.approved_by)} »`);
        if (a && y && a === y) issues.push(`approuvée et payée par « ${s(r.data.paid_by)} »`);
        if (issues.length) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), explanation: `${label(r)} : ${issues.join(' ; ')}.` });
      }
    },
  },
  {
    code: 'T11', name: 'Rapprochement bancaire manquant, tardif ou non revu', library: 'commun', severity: 'elevee', datasets: ['rapprochements'],
    description: 'Rapprochement bancaire absent pour un mois, réalisé tardivement, non revu ou présentant un écart non expliqué.',
    risk: 'Erreurs ou détournements bancaires non détectés.',
    limits: 'Seuls les rapprochements importés sont analysés.',
    verification: 'Obtenir les rapprochements manquants et l\'analyse des écarts.',
    run(ctx, emit) {
      const rows = ctx.rows.rapprochements ?? [];
      for (const r of rows) {
        const issues: string[] = [];
        if (!r.data.reconciliation_date) issues.push('date de réalisation absente');
        else { const delay = daysBetween(s(r.data.period_end), s(r.data.reconciliation_date)); if (delay > ctx.params.reconciliationMaxDelayDays) issues.push(`réalisé ${delay} jours après la fin de période`); }
        if (!s(r.data.reviewed_by)) issues.push('non revu');
        else if (low(r.data.reviewed_by) === low(r.data.prepared_by)) issues.push('revu par son préparateur');
        if (typeof r.data.unexplained_difference === 'number' && Math.abs(r.data.unexplained_difference) > 0.01) issues.push(`écart non expliqué de ${fmt(r.data.unexplained_difference)}`);
        if (issues.length) emit({ rows: [r], amount: typeof r.data.unexplained_difference === 'number' && r.data.unexplained_difference !== 0 ? Math.abs(r.data.unexplained_difference) : null, currency: ccy(ctx),
          explanation: `Compte ${s(r.data.bank_account)}, période au ${s(r.data.period_end)} : ${issues.join(' ; ')}.` });
      }
      // mois manquants dans la période de la mission
      const { period_start, period_end } = ctx.mission;
      if (period_start && period_end) {
        for (const [acc, list] of groupBy(rows, (r) => s(r.data.bank_account))) {
          const months = new Set(list.map((r) => s(r.data.period_end).slice(0, 7)));
          const missing: string[] = [];
          const d = new Date(period_start.slice(0, 7) + '-01T00:00:00Z');
          while (d.toISOString().slice(0, 7) <= period_end.slice(0, 7)) { const m = d.toISOString().slice(0, 7); if (!months.has(m)) missing.push(m); d.setUTCMonth(d.getUTCMonth() + 1); }
          if (missing.length) emit({ rows: list, amount: null, currency: null, missing_items: missing.map((m) => `Rapprochement ${m}`), explanation: `Compte ${acc} : aucun rapprochement pour ${missing.join(', ')}.` });
        }
      }
    },
  },
  {
    code: 'T12', name: 'Avance non justifiée ou ancienne', library: 'commun', severity: 'elevee', datasets: ['avances'],
    description: 'Avance non (entièrement) justifiée au-delà du délai fixé.',
    risk: 'Fonds détournés ou dépenses non justifiables.',
    limits: 'La justification peut être en cours de traitement.',
    verification: 'Obtenir les pièces de liquidation ou le remboursement du solde.',
    run(ctx, emit) {
      for (const r of ctx.rows.avances ?? []) {
        const justified = typeof r.data.justified_amount === 'number' ? r.data.justified_amount : 0;
        const open = round2((r.data.amount ?? 0) - justified);
        const end = s(r.data.justification_date) || ctx.mission.as_of;
        const age = daysBetween(s(r.data.date), end);
        if (open > 0.01 && age > ctx.params.advanceMaxDays) emit({ rows: [r], amount: open, currency: ccy(ctx), missing_items: ['Pièces de liquidation'],
          explanation: `Avance ${s(r.data.ref)} à « ${s(r.data.beneficiary)} » du ${s(r.data.date)} : solde non justifié de ${fmt(open)} après ${age} jours (délai : ${ctx.params.advanceMaxDays}).` });
      }
    },
  },
  {
    code: 'T13', name: 'Dépense hors période', library: 'commun', severity: 'moderee', datasets: ['operations'],
    description: 'Opération datée en dehors de la période examinée / contractuelle.',
    risk: 'Dépense inéligible ou rattachée à la mauvaise période (cut-off).',
    limits: 'Certaines dépenses préparatoires ou de clôture peuvent être autorisées par la convention.',
    verification: 'Vérifier la date de réalisation du service et les dispositions contractuelles.',
    run(ctx, emit) {
      const { period_start: a, period_end: b } = ctx.mission;
      if (!a || !b) return;
      for (const r of ops(ctx)) { const d = s(r.data.date); if (d && (d < a || d > b)) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), explanation: `${label(r)} datée du ${d}, hors période ${a} → ${b}.` }); }
    },
  },
  {
    code: 'T14', name: 'Écriture inhabituelle (indicateur)', library: 'commun', severity: 'faible', datasets: ['operations'],
    description: 'Montant rond élevé, saisie un week-end, comptabilisation tardive ou par un utilisateur non habituel. Simple indicateur, non une preuve.',
    risk: 'Écritures manipulées ou non autorisées.',
    limits: 'Indicateur statistique : de nombreuses écritures légitimes présentent ces caractéristiques.',
    verification: 'Examiner la justification de l\'écriture et son approbation.',
    run(ctx, emit) {
      const p = ctx.params;
      for (const r of ops(ctx)) {
        const flags: string[] = []; const a = r.data.amount as number;
        if (a >= p.roundAmountMin && a % p.roundAmountMultiple === 0) flags.push(`montant rond (${fmt(a)})`);
        if (p.weekendIsUnusual && r.data.posting_date) { const wd = new Date(s(r.data.posting_date) + 'T00:00:00Z').getUTCDay(); if (wd === 0 || wd === 6) flags.push('saisie un week-end'); }
        if (r.data.posting_date && r.data.date) { const lag = daysBetween(s(r.data.date), s(r.data.posting_date)); if (lag > p.latePostingDays) flags.push(`comptabilisée ${lag} jours après l'opération`); }
        if (p.authorizedEntryUsers.length && s(r.data.entry_user) && !p.authorizedEntryUsers.map((x) => x.toLowerCase()).includes(low(r.data.entry_user))) flags.push(`saisie par un utilisateur non habituel (« ${s(r.data.entry_user)} »)`);
        if (flags.length) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), explanation: `${label(r)} : ${flags.join(' ; ')}.` });
      }
    },
  },
  {
    code: 'T15', name: 'Pièces manquantes (checklist paramétrable)', library: 'commun', severity: 'moderee', datasets: ['operations'],
    description: 'Pièces exigées par la checklist de la catégorie de dépense absentes.',
    risk: 'Dossier incomplet, dépense non justifiable.',
    limits: 'Dépend de l\'exactitude de la catégorie et de la checklist configurée.',
    verification: 'Demander les pièces manquantes.',
    run(ctx, emit) {
      const LABELS: Record<string, string> = { supporting_doc: 'Pièce justificative', attendance_list: 'Liste de présence signée', id_document: 'Pièce d\'identité', voucher: 'Voucher / reçu signé',
        transport_proof: 'Preuve de transport', mission_order: 'Ordre de mission', invoice_no: 'Facture', po_ref: 'Bon de commande', delivery_ref: 'Bon de livraison', contract_ref: 'Contrat', tdr: 'TDR', activity_report: 'Rapport' };
      for (const r of ops(ctx)) {
        const req = [...(ctx.params.checklist['*'] ?? []), ...(ctx.params.checklist[cat(r)] ?? [])];
        const missing = [...new Set(req)].filter((k) => { const v = r.data[k]; return v === false || v === null || v === undefined || v === ''; })
          .filter((k) => k in r.data || ['invoice_no', 'po_ref', 'delivery_ref', 'contract_ref'].includes(k));
        if (missing.length) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: missing.map((k) => LABELS[k] ?? k),
          explanation: `${label(r)} (catégorie « ${s(r.data.category) || 'non renseignée'} ») : manque ${missing.map((k) => LABELS[k] ?? k).join(', ')}.` });
      }
    },
  },
  {
    code: 'T16', name: 'Incohérence paie / contrats / effectifs / présence', library: 'commun', severity: 'elevee', datasets: ['paie', 'employes'],
    description: 'Salarié payé absent du registre, sans contrat valide sur la période, ou payé sans jour de présence.',
    risk: 'Employés fictifs, paie indue.',
    limits: 'Dépend de l\'exhaustivité du registre du personnel importé.',
    verification: 'Vérifier le dossier du salarié, le contrat et les feuilles de présence.',
    run(ctx, emit) {
      const emp = new Map((ctx.rows.employes ?? []).map((r) => [normalizeId(s(r.data.employee_id)), r]));
      for (const p of ctx.rows.paie ?? []) {
        const e = emp.get(normalizeId(s(p.data.employee_id)));
        const period = s(p.data.period).slice(0, 7);
        const issues: string[] = [];
        if (!e) issues.push('salarié absent du registre du personnel');
        else {
          if (!s(e.data.contract_ref) && !e.data.contract_start) issues.push('aucun contrat');
          if (e.data.contract_start && period && s(e.data.contract_start).slice(0, 7) > period) issues.push(`contrat débutant le ${s(e.data.contract_start)}`);
          if (e.data.contract_end && period && s(e.data.contract_end).slice(0, 7) < period) issues.push(`contrat échu le ${s(e.data.contract_end)}`);
        }
        if (p.data.days_present === 0) issues.push('payé sans jour de présence');
        if (issues.length) emit({ rows: e ? [p, e] : [p], amount: p.data.gross ?? null, currency: ccy(ctx), explanation: `Matricule ${s(p.data.employee_id)}, paie ${period} : ${issues.join(' ; ')}.` });
      }
    },
  },
  {
    code: 'T17', name: 'Erreur de devise, de taux ou de conversion', library: 'commun', severity: 'moderee', datasets: ['operations'],
    description: 'Devise non prévue, taux appliqué éloigné du taux documenté, ou conversion arithmétiquement fausse.',
    risk: 'Montants faussés dans les rapports financiers.',
    limits: 'Les taux documentés de la mission doivent être renseignés pour une comparaison pertinente.',
    verification: 'Recalculer la conversion avec le taux de la politique de change.',
    run(ctx, emit) {
      const allowed = ctx.params.allowedCurrencies.length ? ctx.params.allowedCurrencies : [ctx.mission.currency, ...ctx.mission.fx_rates.map((x) => x.currency)];
      for (const r of ops(ctx)) {
        const c = s(r.data.currency).toUpperCase(); const issues: string[] = [];
        if (c && !allowed.includes(c)) issues.push(`devise ${c} non prévue (autorisées : ${allowed.join(', ')})`);
        const doc = ctx.mission.fx_rates.find((x) => x.currency === c)?.rate;
        if (typeof r.data.fx_rate === 'number' && doc && Math.abs(r.data.fx_rate - doc) / doc * 100 > ctx.params.fxTolerancePct) issues.push(`taux appliqué ${r.data.fx_rate} vs taux documenté ${doc}`);
        if (typeof r.data.fx_rate === 'number' && typeof r.data.amount_converted === 'number' && typeof r.data.amount === 'number') {
          const exp = r.data.amount * r.data.fx_rate;
          if (Math.abs(exp - r.data.amount_converted) > Math.max(0.05, Math.abs(exp) * 0.005)) issues.push(`conversion ${fmt(r.data.amount)} × ${r.data.fx_rate} = ${fmt(exp)} ≠ ${fmt(r.data.amount_converted)}`);
        }
        if (issues.length) emit({ rows: [r], amount: typeof r.data.amount_converted === 'number' && typeof r.data.fx_rate === 'number' ? round2(Math.abs(r.data.amount * r.data.fx_rate - r.data.amount_converted)) : null,
          currency: ccy(ctx), explanation: `${label(r)} : ${issues.join(' ; ')}.` });
      }
    },
  },
  {
    code: 'T18', name: 'Écart grand livre / auxiliaire / suivi', library: 'commun', severity: 'elevee', datasets: ['soldes'],
    description: 'Le solde du grand livre diffère du solde de l\'état auxiliaire ou du tableau de suivi.',
    risk: 'Information financière erronée, opérations non enregistrées.',
    limits: 'Décalages temporaires de saisie possibles.',
    verification: 'Obtenir l\'état de rapprochement et analyser les écarts.',
    run(ctx, emit) {
      for (const r of ctx.rows.soldes ?? []) {
        const diff = round2((r.data.gl_balance ?? 0) - (r.data.sub_balance ?? 0));
        if (Math.abs(diff) > ctx.params.glTolerance) emit({ rows: [r], amount: Math.abs(diff), currency: ccy(ctx), explanation: `Compte ${s(r.data.account)} : grand livre ${fmt(r.data.gl_balance)} vs auxiliaire ${fmt(r.data.sub_balance)}, écart ${fmt(diff)}.` });
      }
    },
  },
];

// ---------- règles ASBL / projets ----------
const A: RuleDef[] = [
  {
    code: 'A01', name: 'Imputation à un projet, bailleur ou ligne non autorisé', library: 'asbl', severity: 'elevee', datasets: ['operations'],
    description: 'Dépense imputée à un projet, un bailleur ou une ligne budgétaire non prévus au budget / à la configuration.',
    risk: 'Dépense inéligible, rapport financier erroné.',
    limits: 'Nécessite l\'import du budget ou la liste des projets/bailleurs autorisés.',
    verification: 'Vérifier la convention et le budget approuvé ; corriger l\'imputation.',
    run(ctx, emit) {
      const budget = ctx.rows.budget ?? [];
      const projects = new Set([...ctx.params.allowedProjects, ...budget.map((b) => s(b.data.project))].filter(Boolean).map(normalizeId));
      const funders = new Set([...ctx.params.allowedFunders, ...budget.map((b) => s(b.data.funder))].filter(Boolean).map(normalizeId));
      const lines = new Set(budget.map((b) => `${normalizeId(s(b.data.project))}|${normalizeId(s(b.data.budget_line))}`));
      const linesOnly = new Set(budget.map((b) => normalizeId(s(b.data.budget_line))));
      if (!projects.size && !funders.size && !lines.size) return;
      for (const r of ops(ctx)) {
        const issues: string[] = []; const p = normalizeId(s(r.data.project)); const f = normalizeId(s(r.data.funder)); const l = normalizeId(s(r.data.budget_line));
        if (projects.size && p && !projects.has(p)) issues.push(`projet « ${s(r.data.project)} » non autorisé`);
        if (funders.size && f && !funders.has(f)) issues.push(`bailleur « ${s(r.data.funder)} » non autorisé`);
        if (lines.size && l) { if (p ? !lines.has(`${p}|${l}`) && !lines.has(`|${l}`) : !linesOnly.has(l)) issues.push(`ligne budgétaire « ${s(r.data.budget_line)} » non prévue${p ? ` pour le projet ${s(r.data.project)}` : ''}`); }
        if (issues.length) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), explanation: `${label(r)} : ${issues.join(' ; ')}.` });
      }
    },
  },
  {
    code: 'A02', name: 'Dépense hors période contractuelle du bailleur', library: 'asbl', severity: 'elevee', datasets: ['operations', 'budget'],
    description: 'Dépense datée hors de la période d\'éligibilité définie pour son projet / bailleur / ligne.',
    risk: 'Dépense inéligible à rembourser.',
    limits: 'Nécessite des périodes d\'éligibilité dans le budget importé.',
    verification: 'Vérifier la convention (avenants, prolongations).',
    run(ctx, emit) {
      const periods = (ctx.rows.budget ?? []).filter((b) => b.data.period_start || b.data.period_end);
      if (!periods.length) return;
      for (const r of ops(ctx)) {
        const d = s(r.data.date); if (!d) continue;
        const b = periods.find((x) => (s(x.data.budget_line) && normalizeId(s(x.data.budget_line)) === normalizeId(s(r.data.budget_line)) && (!s(x.data.project) || normalizeId(s(x.data.project)) === normalizeId(s(r.data.project))))
          || (s(x.data.project) && !s(x.data.budget_line) && normalizeId(s(x.data.project)) === normalizeId(s(r.data.project))));
        if (!b) continue;
        if ((b.data.period_start && d < b.data.period_start) || (b.data.period_end && d > b.data.period_end)) emit({ rows: [r, b], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx),
          explanation: `${label(r)} datée du ${d}, hors période éligible ${s(b.data.period_start) || '…'} → ${s(b.data.period_end) || '…'} (ligne ${s(b.data.budget_line) || s(b.data.project)}).` });
      }
    },
  },
  {
    code: 'A03', name: 'Dépassement de ligne budgétaire', library: 'asbl', severity: 'elevee', datasets: ['operations', 'budget'],
    description: 'Le cumul des dépenses d\'une ligne budgétaire dépasse le montant budgété.',
    risk: 'Dépassement non autorisé, dépenses inéligibles.',
    limits: 'Des réallocations autorisées par le bailleur peuvent exister (avenants).',
    verification: 'Vérifier l\'existence d\'une autorisation de réallocation.',
    run(ctx, emit) {
      for (const b of ctx.rows.budget ?? []) {
        const rows = ops(ctx).filter((r) => normalizeId(s(r.data.budget_line)) === normalizeId(s(b.data.budget_line)) && (!s(b.data.project) || normalizeId(s(r.data.project)) === normalizeId(s(b.data.project))));
        const spent = sumAmt(ctx, rows);
        if (spent > (b.data.amount ?? 0) + 0.01) emit({ rows: [b, ...rows], amount: round2(spent - b.data.amount), currency: ccy(ctx),
          explanation: `Ligne ${s(b.data.budget_line)}${s(b.data.project) ? ` (projet ${s(b.data.project)})` : ''} : dépensé ${fmt(spent)} pour un budget de ${fmt(b.data.amount)}, dépassement ${fmt(spent - b.data.amount)}.` });
      }
    },
  },
  {
    code: 'A04', name: 'Double financement potentiel', library: 'asbl', severity: 'critique', datasets: ['operations'],
    description: 'Une même pièce (facture / référence) imputée à plusieurs projets ou bailleurs.',
    risk: 'Même dépense financée deux fois.',
    limits: 'Une dépense partagée selon une clé de répartition documentée est légitime si le total n\'excède pas la pièce.',
    verification: 'Obtenir la clé de répartition et vérifier que le total imputé ≤ montant de la pièce.',
    run(ctx, emit) {
      const key = (r: DataRow) => s(r.data.invoice_no) ? `${normalizeName(s(r.data.third_party))}|${normalizeId(s(r.data.invoice_no))}` : '';
      for (const [, g] of groupBy(ops(ctx), key)) {
        const targets = new Set(g.map((r) => `${normalizeId(s(r.data.project))}/${normalizeId(s(r.data.funder))}`));
        if (g.length > 1 && targets.size > 1) {
          const inv = g.find((r) => typeof r.data.invoice_amount === 'number')?.data.invoice_amount as number | undefined;
          const total = g.reduce((t, r) => t + (r.data.amount ?? 0), 0);
          if (inv !== undefined && total <= inv + 0.01) continue;
          emit({ rows: g, amount: inv !== undefined ? round2(total - inv) : sumAmt(ctx, g.slice(1)), currency: ccy(ctx),
            explanation: `Pièce ${s(g[0].data.invoice_no)} (« ${s(g[0].data.third_party)} ») imputée à ${targets.size} projets/bailleurs : ${[...targets].join(', ')}.` });
        }
      }
    },
  },
  {
    code: 'A05', name: 'Paiement sans voucher / bon de caisse / reçu signé', library: 'asbl', severity: 'elevee', datasets: ['operations'],
    description: 'Paiement sans preuve de décaissement signée par le bénéficiaire.',
    risk: 'Payer deux fois un tiers non dû ; paiements fictifs.',
    limits: 'Les virements bancaires peuvent être justifiés par l\'avis de débit.',
    verification: 'Obtenir le voucher / reçu signé ou la preuve bancaire.',
    run(ctx, emit) {
      for (const r of ops(ctx)) if (isFalse(r.data.voucher)) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: ['Voucher / reçu signé'], explanation: `${label(r)} : aucun voucher, bon de caisse ou reçu signé.` });
    },
  },
  {
    code: 'A06', name: 'Paiement sans pièce d\'identité requise', library: 'asbl', severity: 'elevee', datasets: ['operations'],
    description: 'Paiement à un bénéficiaire (catégorie exigeant une pièce d\'identité) sans pièce d\'identité.',
    risk: 'Bénéficiaires fictifs ; impossibilité d\'identifier le bénéficiaire.',
    limits: 'Les catégories exigeant une pièce d\'identité doivent être paramétrées selon la procédure.',
    verification: 'Obtenir la copie de la pièce d\'identité.',
    run(ctx, emit) {
      for (const r of ops(ctx)) if (inCats(r, ctx.params.idRequiredCategories) && missingBool(r.data.id_document) && 'id_document' in r.data)
        emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: ['Pièce d\'identité'], explanation: `${label(r)} (${s(r.data.category)}) : pièce d'identité du bénéficiaire « ${s(r.data.third_party)} » absente.` });
    },
  },
  {
    code: 'A07', name: 'Dépense de personnel sans contrat valide', library: 'asbl', severity: 'elevee', datasets: ['operations', 'employes'],
    description: 'Dépense de personnel pour un salarié sans contrat valide à la date de la dépense.',
    risk: 'Requalification, charges inéligibles, salarié fictif.',
    limits: 'Nécessite le matricule sur l\'opération et l\'import du registre du personnel.',
    verification: 'Vérifier le contrat et ses avenants.',
    run(ctx, emit) {
      const emp = new Map((ctx.rows.employes ?? []).map((r) => [normalizeId(s(r.data.employee_id)), r]));
      for (const r of ops(ctx)) {
        if (!inCats(r, ctx.params.personnelCategories)) continue;
        const id = normalizeId(s(r.data.employee_id)); const e = id ? emp.get(id) : undefined; const d = s(r.data.date);
        let issue = '';
        if (!e) issue = id ? `matricule ${s(r.data.employee_id)} absent du registre` : 'aucun matricule ni contrat référencé';
        else if (!s(e.data.contract_ref) && !e.data.contract_start) issue = 'aucun contrat';
        else if ((e.data.contract_start && d < e.data.contract_start) || (e.data.contract_end && d > e.data.contract_end)) issue = `contrat non valide le ${d} (${s(e.data.contract_start)} → ${s(e.data.contract_end) || '…'})`;
        if (issue && !(r.data.contract_ref && !e)) emit({ rows: e ? [r, e] : [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: ['Contrat de travail'], explanation: `${label(r)} : ${issue}.` });
      }
    },
  },
  {
    code: 'A08', name: 'Facture fournisseur absente ou incomplète', library: 'asbl', severity: 'moderee', datasets: ['operations'],
    description: 'Paiement à un fournisseur sans numéro ou sans date de facture.',
    risk: 'Paiement non appuyé d\'une créance réelle.',
    limits: 'Certaines dépenses (salaires, avances) ne donnent pas lieu à facture : catégories à paramétrer.',
    verification: 'Obtenir la facture originale.',
    run(ctx, emit) {
      for (const r of ops(ctx)) {
        if (!inCats(r, [...ctx.params.procurementCategories, ...ctx.params.contractRequiredCategories])) continue;
        const miss: string[] = []; if (!s(r.data.invoice_no)) miss.push('numéro de facture'); if ('invoice_date' in r.data && !r.data.invoice_date) miss.push('date de facture');
        if (miss.length) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: ['Facture'], explanation: `${label(r)} : ${miss.join(' et ')} manquant(s).` });
      }
    },
  },
  {
    code: 'A09', name: 'Fournisseur sans mentions obligatoires', library: 'asbl', severity: 'faible', datasets: ['tiers'],
    description: 'Fiche fournisseur sans les mentions obligatoires configurées (NIF, RCCM, adresse...).',
    risk: 'Fournisseur informel ou fictif ; non-conformité fiscale.',
    limits: 'Les mentions obligatoires dépendent du pays et de la procédure : à paramétrer.',
    verification: 'Obtenir les documents légaux du fournisseur.',
    run(ctx, emit) {
      for (const r of ctx.rows.tiers ?? []) { const miss = ctx.params.supplierRequiredFields.filter((k) => !s(r.data[k])); if (miss.length) emit({ rows: [r], amount: null, currency: null, missing_items: miss, explanation: `Fournisseur « ${s(r.data.name)} » : ${miss.join(', ')} manquant(s).` }); }
    },
  },
  {
    code: 'A10', name: 'Dossier d\'achat incomplet selon le seuil', library: 'asbl', severity: 'elevee', datasets: ['operations'],
    description: 'Achat dont le dossier ne contient pas les pièces exigées par le seuil (cotations, PV, BC, BL).',
    risk: 'Absence de mise en concurrence, surfacturation.',
    limits: 'Les seuils doivent refléter la procédure de l\'entité ou du bailleur.',
    verification: 'Inspecter le dossier d\'achat complet.',
    run(ctx, emit) {
      const tiers = [...ctx.params.procurementTiers].sort((a, b) => b.min - a.min);
      for (const r of ops(ctx)) {
        if (!inCats(r, ctx.params.procurementCategories)) continue;
        const a = amountInMissionCcy(ctx, r); const t = tiers.find((x) => a >= x.min); if (!t) continue;
        const miss: string[] = [];
        if (t.quotes && !(typeof r.data.quotes_count === 'number' && r.data.quotes_count >= t.quotes)) miss.push(`${t.quotes} cotations (reçu : ${r.data.quotes_count ?? 0})`);
        if (t.pv && r.data.procurement_pv !== true) miss.push('PV de sélection');
        if (t.po && !s(r.data.po_ref)) miss.push('bon de commande');
        if (t.delivery && !s(r.data.delivery_ref)) miss.push('bon de livraison');
        if (miss.length) emit({ rows: [r], amount: round2(a), currency: ccy(ctx), missing_items: miss, explanation: `${label(r)} : achat de ${fmt(a)} (seuil ${fmt(t.min)}) — manque ${miss.join(', ')}.` });
      }
    },
  },
  {
    code: 'A11', name: 'Prestation, location ou assurance sans contrat', library: 'asbl', severity: 'moderee', datasets: ['operations'],
    description: 'Paiement de prestation, location ou assurance sans contrat référencé.',
    risk: 'Engagement sans base contractuelle, prix non maîtrisé.',
    limits: 'Les petites prestations ponctuelles peuvent être exemptées par la procédure.',
    verification: 'Obtenir le contrat signé.',
    run(ctx, emit) {
      for (const r of ops(ctx)) if (inCats(r, ctx.params.contractRequiredCategories) && !s(r.data.contract_ref)) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: ['Contrat'], explanation: `${label(r)} (${s(r.data.category)}) : aucun contrat référencé.` });
    },
  },
  {
    code: 'A12', name: 'Activité sans TDR validés', library: 'asbl', severity: 'moderee', datasets: ['operations'],
    description: 'Dépense d\'activité sans termes de référence validés.',
    risk: 'Activité non planifiée ou non autorisée.',
    limits: 'Applicable aux catégories d\'activités paramétrées.',
    verification: 'Obtenir les TDR validés avant l\'activité.',
    run(ctx, emit) { for (const r of ops(ctx)) if (inCats(r, ctx.params.activityCategories) && isFalse(r.data.tdr)) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: ['TDR validés'], explanation: `${label(r)} : activité ${s(r.data.activity_ref)} sans TDR validés.` }); },
  },
  {
    code: 'A13', name: 'Activité ou mission sans rapport', library: 'asbl', severity: 'moderee', datasets: ['operations'],
    description: 'Dépense d\'activité ou de mission sans rapport de réalisation.',
    risk: 'Activité non réalisée.',
    limits: 'Le rapport peut être en cours de rédaction pour les activités récentes.',
    verification: 'Obtenir le rapport d\'activité / de mission.',
    run(ctx, emit) { for (const r of ops(ctx)) if (inCats(r, [...ctx.params.activityCategories, ...ctx.params.missionCategories]) && isFalse(r.data.activity_report)) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: ['Rapport'], explanation: `${label(r)} : aucun rapport de réalisation.` }); },
  },
  {
    code: 'A14', name: 'Mission sans ordre de mission', library: 'asbl', severity: 'moderee', datasets: ['operations'],
    description: 'Frais de mission sans ordre de mission.',
    risk: 'Missions non autorisées.',
    limits: '—',
    verification: 'Obtenir l\'ordre de mission signé.',
    run(ctx, emit) { for (const r of ops(ctx)) if (inCats(r, ctx.params.missionCategories) && isFalse(r.data.mission_order)) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: ['Ordre de mission'], explanation: `${label(r)} : aucun ordre de mission.` }); },
  },
  {
    code: 'A15', name: 'Liste de présence / bénéficiaires absente ou non signée', library: 'asbl', severity: 'elevee', datasets: ['operations'],
    description: 'Paiement lié à des participants ou bénéficiaires sans liste signée.',
    risk: 'Participants fictifs, perdiems indus.',
    limits: '—',
    verification: 'Obtenir la liste signée et la rapprocher des paiements.',
    run(ctx, emit) { for (const r of ops(ctx)) if (inCats(r, ctx.params.activityCategories) && isFalse(r.data.attendance_list)) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: ['Liste de présence signée'], explanation: `${label(r)} : liste de présence ou de bénéficiaires absente / non signée.` }); },
  },
  {
    code: 'A16', name: 'Frais de voyage sans preuve de transport', library: 'asbl', severity: 'moderee', datasets: ['operations'],
    description: 'Frais de voyage sans billet, carte d\'embarquement ou go-pass.',
    risk: 'Voyages non effectués ou surfacturés.',
    limits: '—',
    verification: 'Obtenir les cartes d\'embarquement et go-pass.',
    run(ctx, emit) { for (const r of ops(ctx)) if (inCats(r, ctx.params.travelCategories) && isFalse(r.data.transport_proof)) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: ['Preuve de transport'], explanation: `${label(r)} : aucune preuve de transport.` }); },
  },
  {
    code: 'A17', name: 'Avance de mission non liquidée', library: 'asbl', severity: 'elevee', datasets: ['avances'],
    description: 'Avance de mission sans aucune liquidation à la date d\'analyse.',
    risk: 'Fonds non justifiés.',
    limits: 'Ne concerne que les avances de type « mission ».',
    verification: 'Obtenir la liquidation ou le remboursement.',
    run(ctx, emit) {
      for (const r of ctx.rows.avances ?? []) if (low(r.data.kind).startsWith('mission') && !r.data.justification_date && !(r.data.justified_amount > 0))
        emit({ rows: [r], amount: r.data.amount ?? null, currency: ccy(ctx), missing_items: ['Liquidation de mission'], explanation: `Avance de mission ${s(r.data.ref)} (${s(r.data.beneficiary)}, ${s(r.data.date)}) : aucune liquidation.` });
    },
  },
  {
    code: 'A18', name: 'Incohérence participants / perdiems / paiements', library: 'asbl', severity: 'elevee', datasets: ['operations'],
    description: 'Montant de perdiems payé différent du nombre de participants × taux.',
    risk: 'Perdiems surévalués ou participants fictifs.',
    limits: 'Nécessite le nombre de participants et le taux sur l\'opération.',
    verification: 'Rapprocher la liste signée, le taux de perdiem et l\'état de paiement.',
    run(ctx, emit) {
      for (const r of ops(ctx)) {
        if (typeof r.data.participants_count !== 'number' || typeof r.data.perdiem_rate !== 'number') continue;
        const exp = r.data.participants_count * r.data.perdiem_rate; const diff = round2((r.data.amount ?? 0) - exp);
        if (Math.abs(diff) > 0.01) emit({ rows: [r], amount: Math.abs(diff), currency: ccy(ctx), explanation: `${label(r)} : ${r.data.participants_count} participants × ${fmt(r.data.perdiem_rate)} = ${fmt(exp)} attendu, ${fmt(r.data.amount)} payé (écart ${fmt(diff)}).` });
      }
    },
  },
];

// ---------- règles Entreprises ----------
const E: RuleDef[] = [
  {
    code: 'E01', name: 'Vente sans commande ou preuve de livraison', library: 'entreprise', severity: 'moderee', datasets: ['ventes'],
    description: 'Facture de vente sans commande client ou sans preuve de livraison.', risk: 'Ventes fictives ou contestables.',
    limits: 'Certaines ventes de services n\'ont pas de bon de livraison.', verification: 'Obtenir la commande et la preuve de livraison / service fait.',
    run(ctx, emit) { for (const r of ctx.rows.ventes ?? []) { if (r.data.is_credit_note || r.data.cancelled) continue; const m: string[] = []; if (!s(r.data.order_ref)) m.push('commande'); if (!s(r.data.delivery_ref)) m.push('preuve de livraison'); if (m.length) emit({ rows: [r], amount: r.data.amount ?? null, currency: ccy(ctx), missing_items: m, explanation: `Facture ${s(r.data.invoice_no)} (${s(r.data.customer)}) : ${m.join(' et ')} manquante(s).` }); } },
  },
  {
    code: 'E02', name: 'Avoirs ou annulations inhabituels', library: 'entreprise', severity: 'moderee', datasets: ['ventes'],
    description: 'Proportion d\'avoirs/annulations élevée pour un client ou au global.', risk: 'Détournement d\'encaissements, manipulation du chiffre d\'affaires.',
    limits: 'Secteurs à retours fréquents.', verification: 'Examiner les justifications et approbations des avoirs.',
    run(ctx, emit) {
      const rows = ctx.rows.ventes ?? []; const sales = rows.filter((r) => !r.data.is_credit_note && !r.data.cancelled).reduce((t, r) => t + Math.abs(r.data.amount ?? 0), 0);
      for (const [cust, g] of groupBy(rows.filter((r) => r.data.is_credit_note || r.data.cancelled), (r) => s(r.data.customer) || '(sans client)')) {
        const amt = g.reduce((t, r) => t + Math.abs(r.data.amount ?? 0), 0);
        if (sales > 0 && amt / sales * 100 >= ctx.params.creditNoteRatioPct) emit({ rows: g, amount: round2(amt), currency: ccy(ctx), explanation: `Client ${cust} : ${g.length} avoir(s)/annulation(s) pour ${fmt(amt)}, soit ${(amt / sales * 100).toFixed(1)} % des ventes (seuil ${ctx.params.creditNoteRatioPct} %).` });
      }
    },
  },
  {
    code: 'E03', name: 'Achat sans réception documentée', library: 'entreprise', severity: 'elevee', datasets: ['operations'],
    description: 'Achat payé sans bon de réception / livraison.', risk: 'Paiement de biens non reçus.',
    limits: 'Services sans réception physique.', verification: 'Obtenir le bon de réception signé.',
    run(ctx, emit) { for (const r of ops(ctx)) if (inCats(r, ctx.params.procurementCategories) && !s(r.data.delivery_ref)) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: ['Bon de réception'], explanation: `${label(r)} : achat payé sans réception documentée.` }); },
  },
  {
    code: 'E05', name: 'Créances ou dettes anciennes', library: 'entreprise', severity: 'moderee', datasets: ['ventes', 'dettes'],
    description: 'Créances clients non encaissées ou dettes fournisseurs non réglées au-delà du délai d\'ancienneté.', risk: 'Créances irrécouvrables, litiges, dettes fictives.',
    limits: 'Échéanciers négociés.', verification: 'Analyser la balance âgée et la correspondance avec les tiers.',
    run(ctx, emit) {
      const asOf = ctx.mission.as_of;
      for (const r of ctx.rows.ventes ?? []) { if (r.data.paid || r.data.is_credit_note || r.data.cancelled) continue; const age = daysBetween(s(r.data.due_date) || s(r.data.date), asOf); if (age > ctx.params.agingDays) emit({ rows: [r], amount: r.data.amount ?? null, currency: ccy(ctx), explanation: `Créance ${s(r.data.invoice_no)} (${s(r.data.customer)}) impayée depuis ${age} jours.` }); }
      for (const r of ctx.rows.dettes ?? []) { const age = daysBetween(s(r.data.date), asOf); if (age > ctx.params.agingDays) emit({ rows: [r], amount: r.data.amount ?? null, currency: ccy(ctx), explanation: `Dette ${s(r.data.ref)} (${s(r.data.supplier)}) non réglée depuis ${age} jours.` }); }
    },
  },
  {
    code: 'E06', name: 'Client au-delà de sa limite de crédit', library: 'entreprise', severity: 'moderee', datasets: ['tiers'],
    description: 'Encours client supérieur à la limite de crédit autorisée.', risk: 'Risque d\'impayé.',
    limits: 'Dépassements temporaires autorisés.', verification: 'Rechercher l\'autorisation de dépassement.',
    run(ctx, emit) { for (const r of ctx.rows.tiers ?? []) if (typeof r.data.credit_limit === 'number' && typeof r.data.balance === 'number' && r.data.balance > r.data.credit_limit) emit({ rows: [r], amount: round2(r.data.balance - r.data.credit_limit), currency: ccy(ctx), explanation: `Client « ${s(r.data.name)} » : encours ${fmt(r.data.balance)} > limite ${fmt(r.data.credit_limit)}.` }); },
  },
  {
    code: 'E07', name: 'Stock négatif ou écart d\'inventaire', library: 'entreprise', severity: 'moderee', datasets: ['stocks'],
    description: 'Quantité théorique négative ou écart significatif entre théorique et inventorié.', risk: 'Pertes, vols, erreurs de valorisation.',
    limits: 'Décalages de saisie à la date d\'inventaire.', verification: 'Analyser les mouvements et recompter.',
    run(ctx, emit) {
      for (const r of ctx.rows.stocks ?? []) {
        const issues: string[] = []; let value: number | null = null;
        if (r.data.qty_book < 0) issues.push(`stock théorique négatif (${r.data.qty_book})`);
        if (typeof r.data.qty_counted === 'number') { const d = r.data.qty_counted - r.data.qty_book; const base = Math.max(1, Math.abs(r.data.qty_book)); if (Math.abs(d) / base * 100 > ctx.params.stockVarianceTolerancePct) { issues.push(`écart d'inventaire ${d > 0 ? '+' : ''}${d}`); if (typeof r.data.unit_cost === 'number') value = round2(Math.abs(d) * r.data.unit_cost); } }
        if (issues.length) emit({ rows: [r], amount: value, currency: ccy(ctx), explanation: `Article ${s(r.data.item)} ${s(r.data.label)} : ${issues.join(' ; ')}.` });
      }
    },
  },
  {
    code: 'E08', name: 'Immobilisation sans fiche ou sans inventaire récent', library: 'entreprise', severity: 'faible', datasets: ['immobilisations'],
    description: 'Immobilisation sans fiche ou non inventoriée physiquement depuis plus d\'un an.', risk: 'Actifs perdus ou fictifs.',
    limits: '—', verification: 'Vérifier physiquement l\'existence de l\'actif.',
    run(ctx, emit) { for (const r of ctx.rows.immobilisations ?? []) { const m: string[] = []; if (isFalse(r.data.card)) m.push('fiche'); if (!r.data.last_inventory_date) m.push('inventaire physique'); else { const age = daysBetween(s(r.data.last_inventory_date), ctx.mission.as_of); if (age > ctx.params.inventoryMaxAgeDays) m.push(`inventaire de plus de ${ctx.params.inventoryMaxAgeDays} jours (${s(r.data.last_inventory_date)})`); } if (m.length) emit({ rows: [r], amount: r.data.cost ?? null, currency: ccy(ctx), missing_items: m, explanation: `Immobilisation ${s(r.data.asset_id)} ${s(r.data.label)} : ${m.join(' ; ')}.` }); } },
  },
  {
    code: 'E09', name: 'Amortissement incohérent', library: 'entreprise', severity: 'moderee', datasets: ['immobilisations'],
    description: 'Amortissements cumulés différents du recalcul linéaire selon la durée d\'utilité.', risk: 'Résultat et actif erronés.',
    limits: 'Recalcul linéaire prorata temporis : les méthodes dégressives ou composants nécessitent un paramétrage.', verification: 'Recalculer selon la politique d\'amortissement validée.',
    run(ctx, emit) {
      for (const r of ctx.rows.immobilisations ?? []) {
        const d = r.data; if (!(d.useful_life_years > 0) || typeof d.accumulated_depreciation !== 'number' || !d.acquisition_date) continue;
        const years = Math.max(0, daysBetween(s(d.acquisition_date), ctx.mission.as_of) / 365.25);
        const exp = round2(Math.min(d.cost, d.cost / d.useful_life_years * years));
        if (Math.abs(exp - d.accumulated_depreciation) > Math.max(1, d.cost * ctx.params.depreciationTolerancePct / 100)) emit({ rows: [r], amount: round2(Math.abs(exp - d.accumulated_depreciation)), currency: ccy(ctx), explanation: `Immobilisation ${s(d.asset_id)} : cumul comptabilisé ${fmt(d.accumulated_depreciation)} vs recalcul ${fmt(exp)} (linéaire ${d.useful_life_years} ans).` });
      }
    },
  },
  {
    code: 'E10', name: 'Variation inhabituelle de paie', library: 'entreprise', severity: 'moderee', datasets: ['paie'],
    description: 'Variation du brut d\'un salarié d\'un mois à l\'autre supérieure au seuil.', risk: 'Modification de rémunération non autorisée.',
    limits: 'Primes, rappels et augmentations autorisées.', verification: 'Obtenir la décision de modification de rémunération.',
    run(ctx, emit) {
      for (const [, g] of groupBy(ctx.rows.paie ?? [], (r) => normalizeId(s(r.data.employee_id)))) {
        const sorted = [...g].sort((a, b) => s(a.data.period).localeCompare(s(b.data.period)));
        for (let i = 1; i < sorted.length; i++) { const a = sorted[i - 1].data.gross, b = sorted[i].data.gross; if (a > 0 && Math.abs(b - a) / a * 100 > ctx.params.payrollVariationPct) emit({ rows: [sorted[i - 1], sorted[i]], amount: round2(Math.abs(b - a)), currency: ccy(ctx), explanation: `Matricule ${s(sorted[i].data.employee_id)} : brut ${fmt(a)} (${s(sorted[i - 1].data.period)}) → ${fmt(b)} (${s(sorted[i].data.period)}), variation ${((b - a) / a * 100).toFixed(1)} %.` }); }
      }
    },
  },
  {
    code: 'E11', name: 'Utilisateur disposant de droits incompatibles', library: 'entreprise', severity: 'elevee', datasets: ['habilitations'],
    description: 'Un utilisateur cumule des droits définis comme incompatibles.', risk: 'Fraude sans détection.',
    limits: 'Les paires incompatibles doivent être paramétrées.', verification: 'Revoir les droits et documenter les contrôles compensatoires.',
    run(ctx, emit) {
      for (const [user, g] of groupBy(ctx.rows.habilitations ?? [], (r) => low(r.data.user))) {
        const rights = new Set(g.map((r) => normalizeName(s(r.data.right)).replace(/\s+/g, '_')));
        for (const [a, b] of ctx.params.incompatibleRights) if (rights.has(a) && rights.has(b)) emit({ rows: g.filter((r) => [a, b].includes(normalizeName(s(r.data.right)).replace(/\s+/g, '_'))), amount: null, currency: null, explanation: `L'utilisateur « ${user} » cumule « ${a} » et « ${b} ».` });
      }
    },
  },
  {
    code: 'E12', name: 'Écriture de clôture sans justification', library: 'entreprise', severity: 'moderee', datasets: ['operations'],
    description: 'Écriture de clôture / manuelle sans justification ou sans approbation.', risk: 'Manipulation du résultat.',
    limits: '—', verification: 'Obtenir la justification et l\'approbation.',
    run(ctx, emit) { for (const r of ops(ctx)) if ((r.data.closing_entry === true || r.data.is_manual === true) && (!s(r.data.justification) || !s(r.data.approved_by))) emit({ rows: [r], amount: round2(amountInMissionCcy(ctx, r)), currency: ccy(ctx), missing_items: [!s(r.data.justification) ? 'Justification' : '', !s(r.data.approved_by) ? 'Approbation' : ''].filter(Boolean), explanation: `${label(r)} : écriture ${r.data.closing_entry ? 'de clôture' : 'manuelle'} sans ${[!s(r.data.justification) ? 'justification' : '', !s(r.data.approved_by) ? 'approbation' : ''].filter(Boolean).join(' ni ')}.` }); },
  },
];

export const RULES: RuleDef[] = [...T, ...A, ...E];

export function rulesForProfile(profile: 'asbl' | 'entreprise'): RuleDef[] {
  return RULES.filter((r) => r.library === 'commun' || r.library === profile);
}
