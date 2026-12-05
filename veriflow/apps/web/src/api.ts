// Transport unique de l'interface : IPC sécurisé (application de bureau) ou HTTPS (version en ligne).
// L'interface n'a jamais accès direct à la base, au disque ni au réseau arbitraire.

export interface RpcError { code: string; message: string; details?: unknown }
export class ApiError extends Error { constructor(public code: string, message: string, public details?: unknown) { super(message); } }

interface DesktopBridge {
  rpc(method: string, params: unknown): Promise<{ ok: boolean; result?: unknown; error?: RpcError }>;
  host(action: string, params?: unknown): Promise<{ ok: boolean; result?: unknown; error?: RpcError }>;
  on(event: string, cb: (payload: unknown) => void): () => void;
}
declare global { interface Window { veriflow?: DesktopBridge } }

export const isDesktop = typeof window !== 'undefined' && !!window.veriflow;

function csrf(): string {
  const m = /(?:^|; )vf_csrf=([^;]+)/.exec(document.cookie);
  return m ? decodeURIComponent(m[1]) : '';
}

async function http(path: string, body: unknown): Promise<{ ok: boolean; result?: unknown; error?: RpcError }> {
  let res: Response;
  try {
    res = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf() }, body: JSON.stringify(body ?? {}) });
  } catch {
    return { ok: false, error: { code: 'offline', message: 'Serveur injoignable : vérifiez votre connexion.' } };
  }
  if (res.status === 401) { window.dispatchEvent(new CustomEvent('vf:unauthenticated')); }
  try { return await res.json(); } catch { return { ok: false, error: { code: 'error', message: `Réponse invalide du serveur (${res.status}).` } }; }
}

function unwrap<T>(r: { ok: boolean; result?: unknown; error?: RpcError }): T {
  if (!r.ok) throw new ApiError(r.error?.code ?? 'error', r.error?.message ?? 'Erreur', r.error?.details);
  return r.result as T;
}

/** Appel d'une opération métier (validée et autorisée côté service). */
export async function call<T = any>(method: string, params: unknown = {}): Promise<T> {
  if (!/^[a-zA-Z]+\.[a-zA-Z]+$/.test(method)) throw new ApiError('invalid', 'Opération invalide');
  return unwrap<T>(isDesktop ? await window.veriflow!.rpc(method, params) : await http(`/api/v1/rpc/${method}`, params));
}

/** Opérations propres à l'hôte (déverrouillage, fichiers, sauvegardes, synchronisation, authentification web). */
export async function host<T = any>(action: string, params: unknown = {}): Promise<T> {
  return unwrap<T>(isDesktop ? await window.veriflow!.host(action, params) : await http(`/api/v1/host/${action}`, params));
}

export function onHostEvent(event: string, cb: (p: any) => void): () => void {
  if (isDesktop) return window.veriflow!.on(event, cb);
  const h = (e: Event) => cb((e as CustomEvent).detail);
  window.addEventListener(`vf:${event}`, h);
  return () => window.removeEventListener(`vf:${event}`, h);
}

export async function fileToBase64(f: File): Promise<string> {
  const buf = new Uint8Array(await f.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Enregistre un fichier : boîte de dialogue native (bureau) ou téléchargement (web). */
export async function saveFile(fileName: string, contentBase64: string, mime = 'application/octet-stream') {
  if (isDesktop) return host('file.save', { fileName, contentBase64 });
  const bin = atob(contentBase64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const a = document.createElement('a'); a.href = url; a.download = fileName; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return { saved: true };
}
