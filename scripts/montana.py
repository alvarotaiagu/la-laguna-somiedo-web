# La montaña del logo REDIBUJADA en vector (encargo: «redibujar los trazos y el sombreado de rayitas, no calcar con
# potrace a lo bruto»). El original es Logo-Laguna-Somiedo-negro.jpg, 750 px.
#   python -I -X utf8 scripts/montana.py      → partes/montana.svg (un <symbol id="montana">) y ref/raw/montana-prueba.png
# Cómo: cada trazo de pluma se reduce a su LÍNEA CENTRAL (esqueleto, scripts/penlib.py: el mismo recorrido por giro
# mínimo que el ductus de Cervantes) y se vuelve a dibujar como una pincelada de ANCHO VARIABLE: el ancho en cada punto
# es el que tenía la tinta ahí (transformada de distancia). Así las rayitas del sombreado salen afiladas en la punta y
# gruesas en la cresta, como a plumilla, y la línea es limpia a cualquier tamaño (nada de dientes de JPG).
# Comprobación sin navegador: se vuelve a rasterizar el SVG con PIL y se mide el IoU contra la tinta del original.
import math, re, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from skimage.morphology import skeletonize

sys.path.insert(0, str(Path(__file__).resolve().parent))
from penlib import trazos_de, rdp

RAIZ = Path(__file__).resolve().parent.parent
ORIGEN = RAIZ / 'ref/origen/web/Logo-Laguna-Somiedo-negro.jpg'
K = 3                                   # se trabaja a ×3 (2250 px)
im = Image.open(ORIGEN).convert('L')
big = im.resize((im.width * K, im.height * K), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2))
L = np.asarray(big, dtype=np.float32)
tinta = L < 140
tinta = ndimage.binary_opening(tinta, iterations=1)
lab, n = ndimage.label(tinta)
tam = ndimage.sum(tinta, lab, range(1, n + 1))
tinta = np.isin(lab, [i + 1 for i, s in enumerate(tam) if s > 40 * K])
dt = ndimage.distance_transform_edt(tinta)
esq = skeletonize(tinta)
trazos = trazos_de(esq, podar_umbral=3 * K, corte_giro=1.2, min_pts=2)
print(len(trazos), 'trazos')

ys, xs = np.where(tinta)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
M = 6 * K
x0 -= M; y0 -= M; x1 += M; y1 += M
ANCHO = 1000.0
s = ANCHO / (x1 - x0)
ALTO = (y1 - y0) * s


def suave(v, k=2):
    v = np.asarray(v, dtype=np.float64)
    if len(v) < 3:
        return v
    out = v.copy()
    for i in range(len(v)):
        a, b = max(0, i - k), min(len(v), i + k + 1)
        out[i] = v[a:b].mean(axis=0)
    out[0], out[-1] = v[0], v[-1]
    return out


def pincelada(t):
    P = np.array([(x, y) for y, x in t], dtype=np.float64)
    W = np.array([dt[y, x] for y, x in t], dtype=np.float64)
    P = suave(P, 2)
    W = suave(W, 3)
    W = np.maximum(W, 0.9)
    # alarga los extremos lo que se come el esqueleto (la mitad del ancho), en la dirección del trazo
    if len(P) >= 2:
        for ext, a, b in ((0, 0, min(3, len(P) - 1)), (-1, -1, -1 - min(3, len(P) - 1))):
            d = P[a] - P[b]
            n = np.hypot(*d) or 1
            P[ext] = P[a] + d / n * W[a] * 0.85
            W[ext] = max(0.6, W[ext] * 0.45)          # punta afilada
    # normales
    T = np.gradient(P, axis=0) if len(P) > 2 else np.tile(P[-1] - P[0], (len(P), 1))
    N = np.stack([-T[:, 1], T[:, 0]], axis=1)
    N /= np.maximum(np.hypot(N[:, 0], N[:, 1])[:, None], 1e-6)
    I = P + N * W[:, None]
    D = P - N * W[:, None]
    poli = list(map(tuple, I)) + list(map(tuple, D[::-1]))
    return poli


pinceladas = [pincelada(t) for t in trazos if len(t) >= 2]
# los puntos sueltos que no dieron trazo (motas de tinta pequeñas): círculos
fmt = lambda v: ('%.1f' % v).rstrip('0').rstrip('.')
caminos = []
for poli in pinceladas:
    q = rdp([(x, y) for x, y in poli], 0.6)
    q = [(round((x - x0) * s, 1), round((y - y0) * s, 1)) for x, y in q]
    # coordenadas relativas (pesa la mitad)
    t = 'M' + fmt(q[0][0]) + ' ' + fmt(q[0][1]) + 'l'
    t += ' '.join(fmt(q[i][0] - q[i - 1][0]) + ' ' + fmt(q[i][1] - q[i - 1][1]) for i in range(1, len(q)))
    caminos.append(re.sub(r' -', '-', t) + 'z')

# prueba: rasterizar a la misma escala de trabajo y comparar con la tinta
prueba = Image.new('L', (tinta.shape[1], tinta.shape[0]), 0)
dr = ImageDraw.Draw(prueba)
for poli in pinceladas:
    dr.polygon(poli, fill=255)
R = np.asarray(prueba) > 127
inter = (R & tinta).sum(); union = (R | tinta).sum()
print('IoU contra el original: %.3f · sobra %.1f %% · falta %.1f %%' % (inter / union, 100 * (R & ~tinta).sum() / tinta.sum(), 100 * (~R & tinta).sum() / tinta.sum()))
vista = np.full(tinta.shape + (3,), 255, np.uint8)
vista[tinta] = (190, 190, 190)
vista[R] = (20, 20, 20)
vista[R & ~tinta] = (220, 40, 40)
vista[~R & tinta] = (40, 120, 220)
(RAIZ / 'ref/raw').mkdir(parents=True, exist_ok=True)
Image.fromarray(vista).resize((tinta.shape[1] // 2, tinta.shape[0] // 2), Image.LANCZOS).save(RAIZ / 'ref/raw/montana-prueba.png')

d = ''.join(caminos)
svg = (f'<svg class="montana-simbolo" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" width="0" height="0" style="position:absolute">'
       f'<symbol id="montana" viewBox="0 0 {fmt(ANCHO)} {fmt(ALTO)}"><path d="{d}"/></symbol></svg>')
(RAIZ / 'partes').mkdir(exist_ok=True)
(RAIZ / 'partes/montana.svg').write_text(svg + '\n', encoding='utf-8')
print('→ partes/montana.svg', len(svg) // 1024, 'KB · viewBox 0 0', fmt(ANCHO), fmt(ALTO))
