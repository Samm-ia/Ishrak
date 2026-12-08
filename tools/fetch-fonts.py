"""Download Google Fonts woff2 files (latin / latin-ext / arabic subsets) and write a local fonts.css."""
import re, sys, os, urllib.request

OUT = sys.argv[1]  # e.g. repo/fonts
os.makedirs(OUT, exist_ok=True)
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
FAMILIES = [
    ('Fraunces', 'Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,300..800,0..100,0..1;1,9..144,300..800,0..100,0..1', {'latin', 'latin-ext'}),
    ('DM Mono', 'DM+Mono:wght@400;500', {'latin', 'latin-ext'}),
    ('Caveat', 'Caveat:wght@400..700', {'latin', 'latin-ext'}),
    ('Amiri Quran', 'Amiri+Quran', {'arabic'}),
    ('Scheherazade New', 'Scheherazade+New:wght@400;700', {'arabic'}),
]

def get(url):
    import subprocess
    return subprocess.run(['curl', '-sfL', '-A', UA, url], check=True, capture_output=True).stdout

css_out = []
for name, spec, subsets in FAMILIES:
    css = get('https://fonts.googleapis.com/css2?family=' + spec + '&display=swap').decode()
    blocks = re.findall(r'/\* ([\w-]+) \*/\s*(@font-face \{.*?\})', css, re.S)
    for subset, block in blocks:
        if subset not in subsets:
            continue
        url = re.search(r'url\((https://[^)]+\.woff2)\)', block).group(1)
        style = re.search(r'font-style: (\w+)', block).group(1)
        weight = re.search(r'font-weight: ([\d ]+)', block).group(1).replace(' ', '-')
        fname = '%s-%s-%s-%s.woff2' % (name.replace(' ', ''), subset, style, weight)
        path = os.path.join(OUT, fname)
        if not os.path.exists(path):
            open(path, 'wb').write(get(url))
        css_out.append('/* %s %s */\n' % (name, subset) + block.replace(url, fname))
        print(fname, os.path.getsize(path))
open(os.path.join(OUT, 'fonts.css'), 'w').write('\n'.join(css_out) + '\n')
