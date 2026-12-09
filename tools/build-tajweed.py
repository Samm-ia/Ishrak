"""Ajoute les règles de tajwid aux fichiers data/s/<n>.json.

Usage:  python3 tools/build-tajweed.py <dossier-temporaire>
(à lancer après tools/build-data.py)

Source : quran-tajweed de Collin Fair (https://github.com/cpfair/quran-tajweed),
licence CC BY 4.0. Ces annotations donnent, pour chaque verset, des positions de
caractères dans le texte Tanzil Uthmani de 2017. Le texte Tanzil actuel ajoute
quelques signes de pause et écrit autrement deux formes de hamza : on recale donc
chaque position sur le texte de l'app, caractère par caractère, et on vérifie.

Le texte arabe n'est pas modifié : chaque verset reçoit seulement un tableau
"tj" de triplets [début, fin, règle], avec les règles numérotées comme RULES.
"""
import difflib, json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = sys.argv[1]
os.makedirs(TMP, exist_ok=True)

SOURCES = {
    'tajweed.json': 'https://raw.githubusercontent.com/cpfair/quran-tajweed/master/output/tajweed.hafs.uthmani-pause-sajdah.json',
    'uthmani-2017.txt': 'https://github.com/cpfair/quran-tajweed/files/7281388/quran-uthmani.txt',
}
for name, url in SOURCES.items():
    path = os.path.join(TMP, name)
    if not os.path.exists(path):
        subprocess.run(['curl', '-sfL', '-o', path, url], check=True)

# Même ordre que RULES dans js/app.js.
RULES = [
    'hamzat_wasl', 'lam_shamsiyyah', 'silent', 'idghaam_no_ghunnah', 'idghaam_mutajanisayn', 'idghaam_mutaqaribayn',
    'ghunnah', 'ikhfa', 'ikhfa_shafawi', 'idghaam_ghunnah', 'idghaam_shafawi', 'iqlab',
    'qalqalah', 'madd_2', 'madd_246', 'madd_munfasil', 'madd_muttasil', 'madd_6',
]


def read_txt(path):
    out = {}
    for line in open(path, encoding='utf-8'):
        line = line.rstrip('\n').lstrip('﻿')
        if line.startswith('#') or line.count('|') < 2:
            continue
        s, a, t = line.split('|', 2)
        out[(int(s), int(a))] = t
    return out


def index_maps(old, new):
    """Pour chaque caractère de l'ancien texte : où il commence et où il finit dans le nouveau.
    Un caractère réécrit en deux (ex. ۦ → ـۧ) couvre les deux."""
    start = [None] * len(old)
    end = [None] * len(old)
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, old, new, autojunk=False).get_opcodes():
        if tag == 'equal':
            for k in range(i1, i2):
                start[k], end[k] = j1 + (k - i1), j1 + (k - i1) + 1
        elif tag == 'replace':
            for k in range(i1, i2):
                start[k] = j1 if k == i1 else min(j1 + (k - i1), j2 - 1)
                end[k] = j2 if k == i2 - 1 else min(j1 + (k - i1) + 1, j2)
    return start, end


old = read_txt(os.path.join(TMP, 'uthmani-2017.txt'))
ann = {(v['surah'], v['ayah']): v['annotations'] for v in json.load(open(os.path.join(TMP, 'tajweed.json'), encoding='utf-8'))}

total = moved = dropped = 0
for n in range(1, 115):
    path = os.path.join(ROOT, 'data', 's', f'{n}.json')
    data = json.load(open(path, encoding='utf-8'))
    tj = []
    for i, text in enumerate(data['ar']):
        o = old[(n, i + 1)]
        ms, me = index_maps(o, text)
        out = []
        for a in sorted(ann.get((n, i + 1), []), key=lambda a: (a['start'], a['end'])):
            total += 1
            # fin : juste après le dernier caractère annoté, pour ne pas avaler un signe de pause ajouté
            s, e = ms[a['start']], me[a['end'] - 1]
            if s is None or e is None or s >= e:
                dropped += 1
                continue
            if text[s:e] != o[a['start']:a['end']]:
                moved += 1  # signe réécrit (ۦ → ـۧ) ou signe de pause ajouté entre deux mots
            out += [s, e, RULES.index(a['rule'])]
        tj.append(out)
    data['tj'] = tj
    data['notice'] = data['notice'].split(' Tajwid :')[0] + ' Tajwid : quran-tajweed (Collin Fair), CC BY 4.0.'
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

print(f'{total} annotations, {moved} recalées sur un signe réécrit ou une pause ajoutée, {dropped} écartées')
