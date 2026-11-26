# Letras AUTOALOJADAS (encargo: «una letra libre de alto contraste que se parezca a la del logo, autoalojada»).
# Baja de Google Fonts los woff2 latin y latin-ext y escribe css/fuentes.css. Las dos son SIL Open Font License 1.1.
#   python -I -X utf8 scripts/fuentes.py
# - Italiana: las mayúsculas finas de alto contraste del logo (A con el travesaño bajo, sin remates). Titulares y cifras
#   grandes. El nombre de la portada va además en TRAZADOS (scripts/rotulo.py), con el TTF que se baja a ref/raw/fuentes/.
# - Urbanist (variable): el palo seco geométrico y fino de «APARTAMENTOS RURALES». Texto, datos y cifras pequeñas.
# Comprueba que tienen €, ñ, tildes, ¡ ¿ y « ».
import re, time, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DEST = RAIZ / 'fuentes'
DEST.mkdir(exist_ok=True)
RAW = RAIZ / 'ref/raw/fuentes'
RAW.mkdir(parents=True, exist_ok=True)
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
FAMILIAS = [
    ('Italiana', 'family=Italiana', 'italiana'),
    ('Urbanist', 'family=Urbanist:ital,wght@0,300..700;1,300..500', 'urbanist'),
]
TTF = {'Italiana-Regular.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/italiana/Italiana-Regular.ttf',
       'Urbanist.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/urbanist/Urbanist%5Bwght%5D.ttf'}


def pedir(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


css = ['/* Letras autoalojadas (scripts/fuentes.py). SIL Open Font License 1.1: Italiana y Urbanist.\n   Subconjuntos latin y latin-ext de Google Fonts. */']
for nombre, consulta, corto in FAMILIAS:
    hoja = pedir('https://fonts.googleapis.com/css2?' + consulta + '&display=swap').decode('utf-8')
    n = 0
    for sub, bloque in re.findall(r'/\* ([a-z-]+) \*/\s*(@font-face \{.*?\})', hoja, re.S):
        if sub not in ('latin', 'latin-ext'):
            continue
        url = re.search(r'url\((https://[^)]+\.woff2)\)', bloque).group(1)
        estilo = re.search(r'font-style: (\w+)', bloque).group(1)
        peso = re.search(r'font-weight: ([\d ]+)', bloque).group(1).strip()
        rango = re.search(r'unicode-range: ([^;]+);', bloque).group(1)
        f = f'{corto}-{sub}{"-cursiva" if estilo == "italic" else ""}.woff2'
        if not (DEST / f).exists():
            (DEST / f).write_bytes(pedir(url)); time.sleep(0.4)
        css.append(f'@font-face {{ font-family: "{nombre}"; font-style: {estilo}; font-weight: {peso}; font-display: swap; src: url(../fuentes/{f}) format("woff2"); unicode-range: {rango}; }}')
        n += 1
    print(nombre, n, 'ficheros')
# letras de reserva con proporciones parecidas (evita el salto al cargar)
css.append('@font-face { font-family: "Italiana reserva"; src: local("Georgia"); size-adjust: 92%; ascent-override: 98%; descent-override: 26%; line-gap-override: 0%; }')
css.append('@font-face { font-family: "Urbanist reserva"; src: local("Arial"); size-adjust: 97%; ascent-override: 96%; descent-override: 27%; line-gap-override: 0%; }')
(RAIZ / 'css').mkdir(exist_ok=True)
(RAIZ / 'css/fuentes.css').write_text('\n'.join(css) + '\n', encoding='utf-8')
for f, url in TTF.items():
    if not (RAW / f).exists():
        (RAW / f).write_bytes(pedir(url))

from fontTools.ttLib import TTFont
NECESARIOS = '€ñÑáéíóúüÁÉÍÓÚ¡¿«»º·’°'
for f in sorted(DEST.glob('*-latin.woff2')) + sorted(DEST.glob('*-latin-cursiva.woff2')):
    try:
        cmap = TTFont(f).getBestCmap()
    except Exception as e:
        print(' ', f.name, 'no se puede abrir:', e); continue
    faltan = [c for c in NECESARIOS if ord(c) not in cmap]
    print(' ', f.name, f.stat().st_size // 1024, 'KB', 'faltan: ' + ' '.join(faltan) if faltan else 'glifos bien')
print('→ css/fuentes.css, fuentes/*.woff2')
