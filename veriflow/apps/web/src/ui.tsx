// Composants d'interface réutilisables (accessibles au clavier, libellés explicites).
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Inbox, X } from 'lucide-react';
import { ApiError } from './api';
import { formatAmount } from '@veriflow/core-browser';

// ------------------------------------------------------------------ notifications (toasts)
type Toast = { id: number; kind: 'ok' | 'err' | 'info'; text: string };
const ToastCtx = createContext<(kind: Toast['kind'], text: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-4), { id, kind, text }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), kind === 'err' ? 8000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/** Exécute une action et affiche succès / erreur lisible. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>, ok?: string): Promise<T | undefined> => {
    setBusy(true);
    try { const r = await fn(); if (ok) toast('ok', ok); return r; }
    catch (e) { toast('err', e instanceof ApiError || e instanceof Error ? e.message : 'Erreur inattendue'); return undefined; }
    finally { setBusy(false); }
  }, [toast]);
  return { run, busy };
}

/** Chargement de données avec rechargement explicite. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | undefined; error: string | null; loading: boolean; reload: () => void } {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    fn().then((d) => { if (alive) { setData(d); setError(null); } }).catch((e) => { if (alive) setError(e?.message ?? 'Erreur'); }).finally(() => alive && setLoading(false));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, error, loading, reload: () => setTick((x) => x + 1) };
}

// ------------------------------------------------------------------ éléments
export function Modal({ title, onClose, children, size, footer }: { title: string; onClose: () => void; children: ReactNode; size?: 'wide' | 'narrow'; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${size ?? ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="row between" style={{ marginBottom: 12 }}><h2 style={{ margin: 0 }}>{title}</h2><button className="btn ghost sm" onClick={onClose} aria-label="Fermer"><X /></button></div>
        {children}
        {footer && <div className="row end" style={{ marginTop: 18 }}>{footer}</div>}
      </div>
    </div>
  );
}

export function Drawer({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <>
      <div className="overlay" style={{ background: 'rgba(0,0,0,.15)', zIndex: 39 }} onMouseDown={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true">
        <div className="row between" style={{ marginBottom: 12 }}><h2 style={{ margin: 0 }}>{title}</h2><button className="btn ghost sm" onClick={onClose} aria-label="Fermer"><X /></button></div>
        {children}
      </aside>
    </>
  );
}

/** Confirmation, éventuellement avec saisie du mot de passe (opérations sensibles). */
export function Confirm({ title, message, danger, withPassword, confirmLabel, onConfirm, onClose }: { title: string; message: ReactNode; danger?: boolean; withPassword?: boolean; confirmLabel?: string; onConfirm: (password?: string) => void | Promise<void>; onClose: () => void }) {
  const [pw, setPw] = useState('');
  return (
    <Modal title={title} onClose={onClose} size="narrow" footer={<>
      <button className="btn" onClick={onClose}>Annuler</button>
      <button className={`btn ${danger ? 'danger solid' : 'primary'}`} disabled={withPassword && !pw} onClick={async () => { await onConfirm(withPassword ? pw : undefined); onClose(); }}>{confirmLabel ?? 'Confirmer'}</button>
    </>}>
      <div className="col">
        <div>{message}</div>
        {withPassword && <Field label="Votre mot de passe (confirmation de sécurité)"><input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>}
      </div>
    </Modal>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={`field ${className ?? ''}`}><span>{label}{hint && <span className="hint"> — {hint}</span>}</span>{children}</label>;
}

export function Select<T extends string>({ value, onChange, options, allowEmpty, ...rest }: { value: T | '' | null | undefined; onChange: (v: T) => void; options: Record<string, string> | readonly (readonly unknown[])[]; allowEmpty?: string } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'>) {
  const opts = (Array.isArray(options) ? options : Object.entries(options)).map((o) => [String(o[0]), String(o[1])] as const);
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value as T)} {...rest}>
      {allowEmpty !== undefined && <option value="">{allowEmpty}</option>}
      {opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  );
}

/** Saisie d'une liste de textes (une ligne = un élément). */
export function ListInput({ value, onChange, rows = 3, placeholder }: { value: string[]; onChange: (v: string[]) => void; rows?: number; placeholder?: string }) {
  const [text, setText] = useState(value.join('\n'));
  useEffect(() => { setText(value.join('\n')); }, [value.join('\n')]); // eslint-disable-line react-hooks/exhaustive-deps
  return <textarea rows={rows} value={text} placeholder={placeholder ?? 'Un élément par ligne'} onChange={(e) => setText(e.target.value)} onBlur={() => onChange(text.split('\n').map((x) => x.trim()).filter(Boolean))} />;
}

export function Empty({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return <div className="empty">{icon ?? <Inbox />}{children}</div>;
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return <div className="tabs" role="tablist">{items.map(([k, l]) => <button key={k} role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>)}</div>;
}

export function Badge({ kind, children }: { kind?: 'ok' | 'warn' | 'danger' | 'grey' | 'demo'; children: ReactNode }) { return <span className={`badge ${kind ?? ''}`}>{children}</span>; }

const SEV_KIND: Record<string, 'danger' | 'warn' | 'grey' | 'ok'> = { critique: 'danger', elevee: 'warn', moderee: 'grey', faible: 'ok' };
export function SeverityBadge({ s, labels }: { s: string | null | undefined; labels: Record<string, string> }) { return s ? <Badge kind={SEV_KIND[s]}>{labels[s] ?? s}</Badge> : null; }

export function Money({ v, ccy }: { v: number | null | undefined; ccy?: string }) {
  if (v === null || v === undefined || !Number.isFinite(v)) return <span className="muted">—</span>;
  return <span className="num">{formatAmount(v)}{ccy ? ` ${ccy}` : ''}</span>;
}

export function HBars({ data, labels }: { data: Record<string, number>; labels?: Record<string, string> }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map((e) => e[1]));
  if (!entries.length) return <p className="muted small">Aucune donnée.</p>;
  return <div className="hbars">{entries.map(([k, v]) => <div className="r" key={k}><span>{labels?.[k] ?? k}</span><div className="bar"><span style={{ width: `${(v / max) * 100}%` }} /></div><span className="num">{v}</span></div>)}</div>;
}

export function NeedContext({ what }: { what: 'org' | 'mission' }) {
  return <div className="card"><Empty>{what === 'org' ? 'Sélectionnez ou créez une organisation dans la barre du haut.' : 'Sélectionnez une mission dans la barre du haut (ou créez-en une dans « Missions »).'}</Empty></div>;
}

export function fmtDate(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + (iso.length > 10 ? ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '');
}
