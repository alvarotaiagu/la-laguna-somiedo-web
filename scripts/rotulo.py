# «LA LAGUNA SOMIEDO» de la portada en TRAZADOS (PLIEGO §5 bis, menú: «rótulo propio del hero servido como trazado
# SVG»): pinta en cuanto llega el HTML, sin esperar a la letra, y es el mismo dibujo a cualquier tamaño.
# Letra: Italiana (SIL OFL), la libre más parecida a la del logo; como en el logo, un poco más ancha (×1,1) y espaciada.
#   python -I -X utf8 scripts/rotulo.py     → partes/rotulo.svg  (<symbol id="rotulo">)
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

RAIZ = Path(__file__).resolve().parent.parent
f = TTFont(RAIZ / 'ref/raw/fuentes/Italiana-Regular.ttf')
gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
hm = f['hmtx']
ANCHO_X = 1.10            # como el logo: letras algo más anchas que Italiana
TRACK = 0.075 * upm       # espaciado entre letras
ESPACIO = 0.42 * upm      # entre palabras (el logo deja aire)
texto = 'LA LAGUNA SOMIEDO'
asc = f['OS/2'].sCapHeight or 700
pen = SVGPathPen(gs, ntos=lambda v: ('%.1f' % v).rstrip('0').rstrip('.'))
x = 0.0
for i, c in enumerate(texto):
    if c == ' ':
        x += ESPACIO; continue
    g = cmap[ord(c)]
    tp = TransformPen(pen, (ANCHO_X, 0, 0, -1, x, asc))
    gs[g].draw(tp)
    x += hm[g][0] * ANCHO_X + (TRACK if i < len(texto) - 1 and texto[i + 1] != ' ' else 0)
ancho = x
d = pen.getCommands()
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" width="0" height="0" style="position:absolute">'
       f'<symbol id="rotulo" viewBox="0 -2 {ancho:.0f} {asc + 4}"><path d="{d}"/></symbol></svg>')
(RAIZ / 'partes/rotulo.svg').write_text(svg + '\n', encoding='utf-8')
print('→ partes/rotulo.svg', len(svg) // 1024, 'KB · viewBox', f'0 -2 {ancho:.0f} {asc + 4}', '· proporción %.2f' % (ancho / asc))
