"""Build Ishrak's Quran data files.

Usage:  python3 tools/build-data.py <dossier-temporaire>

Downloads (with curl) into the temporary folder:
  - Tanzil Quran Text, Uthmani v1.1 (verbatim, CC BY 3.0, https://tanzil.net)
  - Hamidullah French translation, as distributed by Tanzil
  - surah / page metadata from api.alquran.cloud

and writes data/surahs.json + data/s/<n>.json.
The Arabic text is copied verbatim: the app hides the basmala at the start of
verse 1 only at display time.
"""
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = sys.argv[1]
os.makedirs(TMP, exist_ok=True)

SOURCES = {
    'tanzil.txt': 'https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true&marks=true&sajdah=true&rub=false&alef=true',
    'fr_tanzil.txt': 'https://tanzil.net/trans/?transID=fr.hamidullah&type=txt-2',
    'meta.json': 'https://api.alquran.cloud/v1/quran/quran-uthmani',
}
for name, url in SOURCES.items():
    path = os.path.join(TMP, name)
    if not os.path.exists(path):
        subprocess.run(['curl', '-sfL', '-o', path, url], check=True)

FR_NAMES = [
    "L'Ouverture", "La Vache", "La Famille d'Imran", "Les Femmes", "La Table servie",
    "Les Bestiaux", "Al-A'râf", "Le Butin", "Le Repentir", "Jonas",
    "Hûd", "Joseph", "Le Tonnerre", "Abraham", "Al-Hijr",
    "Les Abeilles", "Le Voyage nocturne", "La Caverne", "Marie", "Tâ-Hâ",
    "Les Prophètes", "Le Pèlerinage", "Les Croyants", "La Lumière", "Le Discernement",
    "Les Poètes", "Les Fourmis", "Le Récit", "L'Araignée", "Les Romains",
    "Luqmân", "La Prosternation", "Les Coalisés", "Saba'", "Le Créateur",
    "Yâ-Sîn", "Les Rangés", "Sâd", "Les Groupes", "Le Pardonneur",
    "Les Versets détaillés", "La Consultation", "L'Ornement", "La Fumée", "L'Agenouillée",
    "Al-Ahqâf", "Muhammad", "La Victoire éclatante", "Les Appartements", "Qâf",
    "Qui éparpillent", "At-Tûr", "L'Étoile", "La Lune", "Le Tout Miséricordieux",
    "L'Événement", "Le Fer", "La Discussion", "L'Exode", "L'Éprouvée",
    "Le Rang", "Le Vendredi", "Les Hypocrites", "La Grande Perte", "Le Divorce",
    "L'Interdiction", "La Royauté", "La Plume", "Celle qui montre la vérité", "Les Voies d'ascension",
    "Noé", "Les Djinns", "L'Enveloppé", "Le Revêtu d'un manteau", "La Résurrection",
    "L'Homme", "Les Envoyés", "La Nouvelle", "Les Anges qui arrachent les âmes", "Il s'est renfrogné",
    "L'Obscurcissement", "La Rupture", "Les Fraudeurs", "La Déchirure", "Les Constellations",
    "L'Astre nocturne", "Le Très-Haut", "L'Enveloppante", "L'Aube", "La Cité",
    "Le Soleil", "La Nuit", "Le Jour montant", "La Dilatation", "Le Figuier",
    "L'Adhérence", "La Destinée", "La Preuve", "La Secousse", "Les Coursiers",
    "Le Fracas", "La Course aux richesses", "Le Temps", "Les Calomniateurs", "L'Éléphant",
    "Quraysh", "L'Ustensile", "L'Abondance", "Les Infidèles", "Le Secours",
    "Les Fibres", "Le Monothéisme pur", "L'Aube naissante", "Les Hommes",
]
assert len(FR_NAMES) == 114

TR_NAMES = [
    'Al-Fatiha', 'Al-Baqara', 'Al-Imran', 'An-Nisa', 'Al-Maida', 'Al-Anam', 'Al-Araf', 'Al-Anfal', 'At-Tawba', 'Yunus',
    'Hud', 'Yusuf', 'Ar-Rad', 'Ibrahim', 'Al-Hijr', 'An-Nahl', 'Al-Isra', 'Al-Kahf', 'Maryam', 'Ta-Ha',
    'Al-Anbiya', 'Al-Hajj', 'Al-Muminun', 'An-Nur', 'Al-Furqan', 'Ash-Shuara', 'An-Naml', 'Al-Qasas', 'Al-Ankabut', 'Ar-Rum',
    'Luqman', 'As-Sajda', 'Al-Ahzab', 'Saba', 'Fatir', 'Ya-Sin', 'As-Saffat', 'Sad', 'Az-Zumar', 'Ghafir',
    'Fussilat', 'Ash-Shura', 'Az-Zukhruf', 'Ad-Dukhan', 'Al-Jathiya', 'Al-Ahqaf', 'Muhammad', 'Al-Fath', 'Al-Hujurat', 'Qaf',
    'Adh-Dhariyat', 'At-Tur', 'An-Najm', 'Al-Qamar', 'Ar-Rahman', 'Al-Waqia', 'Al-Hadid', 'Al-Mujadila', 'Al-Hashr', 'Al-Mumtahana',
    'As-Saff', 'Al-Jumua', 'Al-Munafiqun', 'At-Taghabun', 'At-Talaq', 'At-Tahrim', 'Al-Mulk', 'Al-Qalam', 'Al-Haqqa', 'Al-Maarij',
    'Nuh', 'Al-Jinn', 'Al-Muzzammil', 'Al-Muddaththir', 'Al-Qiyama', 'Al-Insan', 'Al-Mursalat', 'An-Naba', 'An-Naziat', 'Abasa',
    'At-Takwir', 'Al-Infitar', 'Al-Mutaffifin', 'Al-Inshiqaq', 'Al-Buruj', 'At-Tariq', 'Al-Ala', 'Al-Ghashiya', 'Al-Fajr', 'Al-Balad',
    'Ash-Shams', 'Al-Layl', 'Ad-Duha', 'Ash-Sharh', 'At-Tin', 'Al-Alaq', 'Al-Qadr', 'Al-Bayyina', 'Az-Zalzala', 'Al-Adiyat',
    'Al-Qaria', 'At-Takathur', 'Al-Asr', 'Al-Humaza', 'Al-Fil', 'Quraysh', 'Al-Maun', 'Al-Kawthar', 'Al-Kafirun', 'An-Nasr',
    'Al-Masad', 'Al-Ikhlas', 'Al-Falaq', 'An-Nas',
]
assert len(TR_NAMES) == 114

NOTICE = ('Texte arabe : Tanzil Quran Text (Uthmani, Version 1.1), Copyright (C) 2007-2026 Tanzil Project, '
          'Creative Commons Attribution 3.0. Copie verbatim, modification interdite. https://tanzil.net — '
          'Traduction : Muhammad Hamidullah (fr.hamidullah, via Tanzil.net).')


def read_tanzil(path):
    verses, notice = {}, []
    for line in open(path, encoding='utf-8'):
        line = line.rstrip('\n')
        parts = line.split('|', 2)
        if len(parts) == 3 and parts[0].isdigit():
            verses[(int(parts[0]), int(parts[1]))] = parts[2]
        elif line.startswith('#'):
            notice.append(line)
    return verses, '\n'.join(notice)


ar, ar_notice = read_tanzil(os.path.join(TMP, 'tanzil.txt'))
fr, fr_notice = read_tanzil(os.path.join(TMP, 'fr_tanzil.txt'))
assert len(ar) == 6236 and len(fr) == 6236, (len(ar), len(fr))
meta = json.load(open(os.path.join(TMP, 'meta.json')))['data']['surahs']

open(os.path.join(ROOT, 'data', 'LICENCE-TANZIL.txt'), 'w', encoding='utf-8').write(
    ar_notice + '\n\n' + fr_notice + '\n')

index = []
for s in meta:
    n = s['number']
    count = len(s['ayahs'])
    name_ar = s['name'].replace('سُورَةُ ', '', 1).strip()
    index.append({
        'n': n,
        'tr': TR_NAMES[n - 1],
        'fr': FR_NAMES[n - 1].replace("'", '’'),
        'ar': name_ar,
        'type': 'mecquoise' if s['revelationType'] == 'Meccan' else 'médinoise',
        'v': count,
        'page': s['ayahs'][0]['page'],
    })
    out = {
        'n': n,
        'ar': [ar[(n, i)] for i in range(1, count + 1)],
        'fr': [fr[(n, i)] for i in range(1, count + 1)],
        'page': [a['page'] for a in s['ayahs']],
        'sajda': [a['numberInSurah'] for a in s['ayahs'] if a['sajda']],
        'notice': NOTICE,
    }
    with open(os.path.join(ROOT, 'data', 's', '%d.json' % n), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))

with open(os.path.join(ROOT, 'data', 'surahs.json'), 'w', encoding='utf-8') as f:
    json.dump({'notice': NOTICE, 'surahs': index}, f, ensure_ascii=False, separators=(',', ':'))
print('ok', len(index), 'sourates')
