import { ANOMALY_STATUSES, FINDING_STATUSES, MISSION_STATUSES, ACTION_STATUSES, RATINGS, SEVERITIES } from '@veriflow/core-browser';
import { call } from '../api';
import { useApp } from '../app';
import { Empty, HBars, Money, NeedContext, useLoad } from '../ui';

function Kpi({ v, l, tone }: { v: React.ReactNode; l: string; tone?: string }) {
  return <div className="card kpi"><span className="v" style={tone ? { color: `var(--${tone})` } : undefined}>{v}</span><span className="l">{l}</span></div>;
}

export function DashboardPage() {
  const { orgId, missionId, org } = useApp();
  const o = useLoad<any>(() => (orgId ? call('dashboard.org', { orgId }) : Promise.resolve(null)), [orgId]);
  const m = useLoad<any>(() => (missionId ? call('dashboard.mission', { missionId }) : Promise.resolve(null)), [missionId]);
  if (!orgId) return <NeedContext what="org" />;
  const d = m.data;
  return (
    <>
      <div className="page-head"><div><h1>Tableau de bord</h1><p className="muted">{org?.name}{d && ` · Mission ${d.mission.reference} — ${d.mission.title}`}</p></div></div>
      {o.data && <div className="grid4">
        <Kpi v={o.data.missions} l="Missions" />
        <Kpi v={o.data.anomaliesByStatus.reduce((s: number, x: any) => s + x.n, 0)} l="Anomalies (toutes missions)" />
        <Kpi v={o.data.findingsBySection.reduce((s: number, x: any) => s + x.n, 0)} l="Constats" />
        <Kpi v={o.data.overdueActions} l="Actions en retard" tone={o.data.overdueActions ? 'danger' : undefined} />
      </div>}
      {!missionId && <div className="card" style={{ marginTop: 14 }}><Empty>Sélectionnez une mission pour voir son tableau de bord détaillé.</Empty></div>}
      {d && <>
        <h2 style={{ marginTop: 22 }}>Mission en cours</h2>
        <div className="grid4">
          <Kpi v={d.records.reduce((s: number, x: any) => s + x.n, 0)} l="Enregistrements importés" />
          <Kpi v={d.anomalies.open} l="Anomalies à traiter" tone={d.anomalies.open ? 'warn' : undefined} />
          <Kpi v={d.findings.total} l={`Constats (I : ${d.findings.bySection.I ?? 0} · II : ${d.findings.bySection.II ?? 0})`} />
          <Kpi v={`${d.controls.assessed}/${d.controls.total}`} l="Contrôles évalués" />
        </div>
        <div className="grid2" style={{ marginTop: 14 }}>
          <div className="card"><h3>Impacts financiers (sans double comptage)</h3>
            <dl className="kv">
              <dt>Montant unique confirmé</dt><dd><Money v={d.impacts.uniqueConfirmed} ccy={d.mission.currency} /></dd>
              <dt>Montant unique (tous constats)</dt><dd><Money v={d.impacts.uniqueAll} ccy={d.mission.currency} /></dd>
              <dt>Somme brute (non cumulable)</dt><dd><Money v={d.impacts.gross} ccy={d.mission.currency} /></dd>
              <dt>Dont chevauchements</dt><dd><Money v={d.impacts.overlapping} ccy={d.mission.currency} /></dd>
              <dt>Constats non quantifiés</dt><dd>{d.impacts.unquantifiedCount}</dd>
            </dl>
            {d.impacts.warnings.map((w: string) => <div key={w} className="alert warn small" style={{ marginTop: 8 }}>{w}</div>)}
          </div>
          <div className="card"><h3>Anomalies par statut</h3><HBars data={d.anomalies.byStatus} labels={ANOMALY_STATUSES} />
            {d.mission.last_rule_run && <p className="muted small" style={{ marginTop: 10 }}>Dernière détection : {new Date(d.mission.last_rule_run.at).toLocaleString('fr-FR')} par {d.mission.last_rule_run.by} — {d.mission.last_rule_run.total} anomalie(s), {d.mission.last_rule_run.executed_count} règle(s) exécutée(s).</p>}
          </div>
          <div className="card"><h3>Anomalies par gravité</h3><HBars data={d.anomalies.bySeverity} labels={SEVERITIES} /></div>
          <div className="card"><h3>Constats par statut</h3><HBars data={d.findings.byStatus} labels={FINDING_STATUSES} /></div>
          <div className="card"><h3>Efficacité opérationnelle des contrôles</h3><HBars data={d.controls.byOperating} labels={RATINGS} /></div>
          <div className="card"><h3>Plans d'action</h3><HBars data={d.actions.byStatus} labels={ACTION_STATUSES} />{d.actions.overdue > 0 && <div className="alert danger small" style={{ marginTop: 8 }}>{d.actions.overdue} action(s) en retard.</div>}</div>
        </div>
      </>}
      {o.data && <div className="card" style={{ marginTop: 14 }}><h3>Missions par statut</h3><HBars data={o.data.missionsByStatus} labels={MISSION_STATUSES} /></div>}
    </>
  );
}
