"""Scinde les sources du livre unique en deux tomes (opération ponctuelle)."""
import os, re, shutil, json, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = os.path.join(ROOT, 'sources')

MAP = {1:(1,1),2:(1,2),3:(1,3),4:(1,4),5:(1,5),6:(1,6),7:(1,7),8:(1,8),9:(1,9),10:(1,10),11:(1,11),
       12:(2,10),13:(2,11),14:(2,12),15:(2,13),16:(1,12),17:(1,13),18:(1,14),19:(1,15),20:(1,16),21:(1,17),
       22:(1,18),23:(2,14),24:(1,19),25:(1,20),26:(1,21),27:(1,22)}
OLDDIR = {n: f'partie{p}' for p, r in ((1,range(1,5)),(2,range(5,11)),(3,range(11,16)),(4,range(16,22)),(5,range(22,25)),(6,[25]),(7,[26,27])) for n in r}
T1PART = {1:1,2:1,3:1,4:1,5:2,6:2,7:2,8:2,9:2,10:2,11:3,12:3,13:3,14:3,15:3,16:3,17:3,18:4,19:4,20:4,21:5,22:5}
T2PART = {10:5,11:5,12:5,13:6,14:6}

def fmt_list(nums, tome, word='chapitre'):
    """nums: liste de (tome, n). Rend « chapitres 5 et 6 » ou « chapitre 15 et le chapitre 12 du tome 2 »."""
    groups = {}
    for t, n in nums: groups.setdefault(t, []).append(n)
    cap = word[0]
    out = []
    for i, t in enumerate(sorted(groups, key=lambda t: (t != tome, t))):
        ns = groups[t]
        txt = str(ns[0]) if len(ns) == 1 else ', '.join(map(str, ns[:-1])) + ' et ' + str(ns[-1])
        if t != tome: txt += f' du tome {t}'
        w = (cap + 'hapitres') if len(ns) > 1 else (cap + 'hapitre')
        out.append(f'{w} {txt}' if i == 0 else (f'les chapitres {txt}' if len(ns) > 1 else f'le chapitre {txt}'))
    return ' et '.join(out)

def remap_refs(text, tome):
    def rep(m):
        word, body = m.group(1), m.group(2)
        rng = re.fullmatch(r'(\d+) à (\d+)', body)
        if rng:
            a, b = int(rng.group(1)), int(rng.group(2))
            ta, na = MAP[a]; tb, nb = MAP[b]
            if ta == tb and nb - na == b - a:
                return f'{word} {na} à {nb}' + ('' if ta == tome else f' du tome {ta}')
            nums = [MAP[k] for k in range(a, b + 1)]
        else:
            ns = [int(x) for x in re.findall(r'\d+', body)]
            nums = [MAP[k] for k in ns]
            if ' ou ' in body:
                t = nums[0][0]
                return f'{word} ' + ', '.join(str(n) for _, n in nums[:-1]) + ' ou ' + str(nums[-1][1]) + ('' if t == tome else f' du tome {t}')
        return fmt_list(nums, tome, word)
    return re.sub(r'\b([Cc]hapitres?) (\d+(?:(?:, | et | à | ou )\d+)*)(?![\d.])', rep, text)

def renumber(text, old, new):
    text = re.sub(rf'^# Chapitre {old}\.', f'# Chapitre {new}.', text, flags=re.M)
    text = re.sub(rf'^(#{{2,4}}) {old}\.(\d+)\.', rf'\g<1> {new}.\2.', text, flags=re.M)
    text = re.sub(rf'\*\*{old}\.(\d+)\.\*\*', rf'**{new}.\1.**', text)
    text = re.sub(rf'(Exercice|Corrigé|Challenge-toi|Challenge-Toi|CHALLENGE-TOI|Cas|Mini-cas|Étude de cas|exemple|Exemple|Encadré) {old}\.(\w+)', rf'\1 {new}.\2', text)
    text = re.sub(rf'(du|au) chapitre {old}\b', rf'\1 chapitre {new}', text)
    return text

if __name__ == '__main__':
    for t in (1, 2):
        os.makedirs(os.path.join(S, f'tome{t}'), exist_ok=True)
    for old, (t, new) in MAP.items():
        src = os.path.join(S, OLDDIR[old], f'ch{old:02d}.md')
        txt = open(src, encoding='utf-8').read()
        txt = remap_refs(txt, t)          # renvois croisés d'abord (numéros anciens)
        txt = renumber(txt, old, new) if old != new else txt
        part = T1PART[new] if t == 1 else T2PART[new]
        d = os.path.join(S, f'tome{t}', f'partie{part}'); os.makedirs(d, exist_ok=True)
        open(os.path.join(d, f'ch{new:02d}.md'), 'w', encoding='utf-8').write(txt)
    for f in ('00_liminaires.md', '01_introduction.md', '99_fin.md'):
        txt = remap_refs(open(os.path.join(S, f), encoding='utf-8').read(), 1)
        open(os.path.join(S, 'tome1', f), 'w', encoding='utf-8').write(txt)
    print('ok')
