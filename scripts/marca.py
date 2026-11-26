# Favicons y manifest: la montaña del logo (la misma de partes/montana.svg, redibujada por scripts/montana.py) en tinta
# sobre papel. Los PNG se rasterizan desde el logo original reducido (a 32 px no hay diferencia con el vector).
#   python -I -X utf8 scripts/marca.py   → marca/favicon.svg, marca/*.png, manifest.json
import json, re
from pathlib import Path
from PIL import Image, ImageOps

RAIZ = Path(__file__).resolve().parent.parent
(RAIZ / 'marca').mkdir(exist_ok=True)
TINTA = '#15181A'; PAPEL = '#F1F0EA'
m = (RAIZ / 'partes/montana.svg').read_text(encoding='utf-8')
vb = re.search(r'<symbol id="montana" viewBox="([^"]+)"', m).group(1).split()
d = re.search(r'<path d="([^"]+)"', m).group(1)
W, H = float(vb[2]), float(vb[3])
lado = W * 1.12
(RAIZ / 'marca/favicon.svg').write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-(lado - W) / 2:.0f} {-(lado - H) / 2:.0f} {lado:.0f} {lado:.0f}">'
    f'<rect x="{-(lado - W) / 2:.0f}" y="{-(lado - H) / 2:.0f}" width="{lado:.0f}" height="{lado:.0f}" rx="{lado * 0.2:.0f}" fill="{PAPEL}"/>'
    f'<path fill="{TINTA}" d="{d}"/></svg>\n', encoding='utf-8')

logo = Image.open(RAIZ / 'ref/origen/web/Logo-Laguna-Somiedo-negro.jpg').convert('L')
caja = ImageOps.invert(logo).getbbox()
mont = logo.crop(caja)


def png(lado_px, f, margen):
    n = lado_px * 4
    im = Image.new('RGB', (n, n), PAPEL)
    w = int(n * (1 - 2 * margen))
    h = int(w * mont.height / mont.width)
    r = mont.resize((w, h), Image.LANCZOS)
    tinta = Image.new('RGB', r.size, TINTA)
    im.paste(tinta, ((n - w) // 2, (n - h) // 2), ImageOps.invert(r))
    im.resize((lado_px, lado_px), Image.LANCZOS).save(RAIZ / 'marca' / f)


(RAIZ / 'marca/montana.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}"><path fill="{TINTA}" d="{d}"/></svg>\n', encoding='utf-8')
png(32, 'favicon-32.png', 0.04); png(180, 'apple-touch-icon.png', 0.12); png(512, 'icono-512.png', 0.14)
(RAIZ / 'manifest.json').write_text(json.dumps({'name': 'La Laguna Somiedo · Apartamentos rurales', 'short_name': 'La Laguna Somiedo', 'lang': 'es', 'start_url': './', 'display': 'browser', 'background_color': PAPEL, 'theme_color': PAPEL,
    'icons': [{'src': 'marca/icono-512.png', 'sizes': '512x512', 'type': 'image/png'}, {'src': 'marca/apple-touch-icon.png', 'sizes': '180x180', 'type': 'image/png'}]}, ensure_ascii=False, indent=1), encoding='utf-8')
print('→ marca/favicon.svg, marca/*.png, manifest.json')
