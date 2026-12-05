// Pont minimal et typé entre la page (sans Node) et le processus principal. Seuls deux canaux d'appel sont exposés.
import { contextBridge, ipcRenderer } from 'electron';

const EVENTS = new Set(['locked', 'sync']);
contextBridge.exposeInMainWorld('veriflow', {
  rpc: (method: string, params?: unknown) => ipcRenderer.invoke('vf:rpc', String(method), params ?? {}),
  host: (action: string, params?: unknown) => ipcRenderer.invoke('vf:host', String(action), params ?? {}),
  on: (event: string, cb: (payload: unknown) => void) => {
    if (!EVENTS.has(event)) return () => undefined;
    const h = (_e: unknown, name: string, payload: unknown) => { if (name === event) cb(payload); };
    ipcRenderer.on('vf:event', h);
    return () => ipcRenderer.removeListener('vf:event', h);
  },
});
