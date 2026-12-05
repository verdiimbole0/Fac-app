// Pseudonymisation avant tout envoi à un service d'IA externe (si activé).
// Remplace noms propres connus, montants, numéros (comptes, identifiants, téléphones) et e-mails par des jetons,
// et fournit la table de correspondance pour restaurer localement le texte.

export interface Pseudonymized { text: string; map: Record<string, string> }

export function pseudonymize(text: string, knownNames: string[] = []): Pseudonymized {
  const map: Record<string, string> = {};
  let n = 0;
  const token = (kind: string, value: string) => {
    const existing = Object.entries(map).find(([, v]) => v === value);
    if (existing) return existing[0];
    const t = `[${kind}_${++n}]`;
    map[t] = value;
    return t;
  };
  let out = text;
  for (const name of [...knownNames].filter((x) => x && x.length > 2).sort((a, b) => b.length - a.length)) {
    const re = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    out = out.replace(re, (m) => token('NOM', m));
  }
  out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => token('EMAIL', m));
  out = out.replace(/\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g, (m) => token('COMPTE', m));
  out = out.replace(/\+?\d[\d .-]{7,}\d/g, (m) => (/\d{1,3}([ .]\d{3})+(,\d+)?$/.test(m) ? m : token('NUMERO', m)));
  out = out.replace(/\d{1,3}(?:[   .]\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d+)?/g, (m) => (m.length >= 3 ? token('MONTANT', m) : m));
  return { text: out, map };
}

export function restore(text: string, map: Record<string, string>): string {
  return text.replace(/\[(NOM|EMAIL|COMPTE|NUMERO|MONTANT)_\d+\]/g, (t) => map[t] ?? t);
}
