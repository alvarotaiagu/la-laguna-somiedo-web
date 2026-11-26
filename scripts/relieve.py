# «Desde casa»: el mapa propio sobre el RELIEVE REAL y los perfiles de altura. Mismo sistema que la portada: tinta sobre
# papel (curvas de nivel a plumilla) y agua (lagos y ríos en el azul del lago).
#   python -I -X utf8 scripts/relieve.py
# Entradas: ref/raw/rutas.json y ref/raw/rutas-senderos.json (scripts/distancias-rutas.mjs), ref/raw/osm-agua.json
# (scripts/distancias-agua.mjs), data/lugar-senda.json (Lugar 3D: la senda al Lago del Valle, la MISMA que cuenta el 3D) y
# el MDT25 / MDT200 del IGN (WCS servicios.idee.es, CC BY 4.0 «© Instituto Geográfico Nacional»; caché en
# ref/raw/relieve-cache/, las mismas teselas que bajó ../apartamentos-alba-somiedo-web).
# Salidas: img/relieve/somiedo.svg y img/relieve/asturias.svg (curvas de nivel y agua), data/distancias.json (sitios, rutas
# proyectadas, perfiles) y data/senderos.json (km del sendero en OSM, cotas y desnivel medidos en el MDT).
# Unidades del mapa: decenas de metros desde La Laguna (x al este, y al sur).
import json, math, os, time, urllib.request
from pathlib import Path
import numpy as np
import tifffile
from scipy import ndimage
from skimage import measure

RAIZ = Path(__file__).resolve().parent.parent
CACHE = RAIZ / 'ref/raw/relieve-cache'
CACHE.mkdir(parents=True, exist_ok=True)
UA = 'datos-mapa-script/1.0 (uso puntual)'
rutas = json.loads((RAIZ / 'ref/raw/rutas.json').read_text(encoding='utf-8'))
senderos = json.loads((RAIZ / 'ref/raw/rutas-senderos.json').read_text(encoding='utf-8'))
agua = json.loads((RAIZ / 'ref/raw/osm-agua.json').read_text(encoding='utf-8'))
senda_f = RAIZ / 'data/lugar-senda.json'
if not senda_f.exists():
    senda_f = RAIZ / 'data/senda-provisional.json'
SENDA = json.loads(senda_f.read_text(encoding='utf-8'))
CASA = rutas['casa']
LAT0, LON0 = CASA['lat'], CASA['lon']
KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
U = 10.0      # metros por unidad del mapa


def bajar(url, f):
    if f.exists() and f.stat().st_size > 1000:
        return
    for i in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=240) as r:
                data = r.read()
            if len(data) > 1000:
                f.write_bytes(data); return
        except Exception as e:
            print('  reintento', i, e)
        time.sleep(4 * (i + 1))
    raise SystemExit('no baja ' + url)


def wcs(cov, S, N, O, E, nombre):
    url = ('https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage'
           f'&COVERAGEID={cov}&FORMAT=image/tiff&SUBSET=Lat({S},{N})&SUBSET=Long({O},{E})')
    f = CACHE / nombre
    bajar(url, f)
    with tifffile.TiffFile(f) as t:
        a = t.pages[0].asarray().astype(np.float32)
        tags = t.pages[0].tags
        escala = tags['ModelPixelScaleTag'].value
        tie = tags['ModelTiepointTag'].value
    a[a < -1000] = np.nan
    return {'z': a, 'lon0': tie[3], 'lat0': tie[4], 'dlon': escala[0], 'dlat': escala[1]}


def muestrear(M, lat, lon):
    fy = (M['lat0'] - np.atleast_1d(lat)) / M['dlat'] - 0.5
    fx = (np.atleast_1d(lon) - M['lon0']) / M['dlon'] - 0.5
    return ndimage.map_coordinates(np.nan_to_num(M['z'], nan=0.0), [fy, fx], order=1, mode='nearest')


M25 = wcs('Elevacion4258_25', 42.80, 43.34, -6.64, -5.88, 'mdt25.tif')
M200 = wcs('Elevacion4258_200', 42.48, 43.68, -6.80, -5.35, 'mdt200.tif')


def xy(lon, lat):
    return ((lon - LON0) * KX / U, -(lat - LAT0) * KY / U)


def rdp(pts, tol):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    pila = [(0, len(pts) - 1)]
    while pila:
        a, b = pila.pop()
        ax, ay = pts[a]; bx, by = pts[b]
        dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
        mx, im = -1, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            t = ((px - ax) * dx + (py - ay) * dy) / L if L else 0
            t = max(0, min(1, t))
            ex, ey = ax + t * dx - px, ay + t * dy - py
            d = ex * ex + ey * ey
            if d > mx:
                mx, im = d, i
        if mx > tol * tol:
            keep[im] = True; pila.append((a, im)); pila.append((im, b))
    return [p for p, k in zip(pts, keep) if k]


def camino(pts, cerrar=False):
    if not pts:
        return ''
    px, py = round(pts[0][0]), round(pts[0][1])
    s = 'M%d %d' % (px, py)
    for x, y in pts[1:]:
        x, y = round(x), round(y)
        if x == px and y == py:
            continue
        s += 'l%d %d' % (x - px, y - py); px, py = x, y
    return s.replace(' -', '-') + ('z' if cerrar else '')


# ---------------------------------------------------------------- curvas de nivel (tinta) sobre el MDT
def curvas(M, S, N, O, E, paso_m, cada, tol, nombre, maestra, agua_svg=''):
    fy0 = int((M['lat0'] - N) / M['dlat']); fy1 = int((M['lat0'] - S) / M['dlat'])
    fx0 = int((O - M['lon0']) / M['dlon']); fx1 = int((E - M['lon0']) / M['dlon'])
    z = np.nan_to_num(M['z'][fy0:fy1, fx0:fx1], nan=0.0)
    z = ndimage.gaussian_filter(z, 1.2)
    lat = M['lat0'] - (fy0 + np.arange(z.shape[0]) + 0.5) * M['dlat']
    lon = M['lon0'] + (fx0 + np.arange(z.shape[1]) + 0.5) * M['dlon']
    x0, y0 = xy(O, N); x1, y1 = xy(E, S)
    finas, gruesas = [], []
    zmin, zmax = float(np.nanmin(z)), float(np.nanmax(z))
    for nivel in np.arange(math.ceil(zmin / paso_m) * paso_m, zmax, paso_m):
        for c in measure.find_contours(z, nivel):
            if len(c) < 6:
                continue
            la = np.interp(c[:, 0], np.arange(len(lat)), lat)
            lo = np.interp(c[:, 1], np.arange(len(lon)), lon)
            pts = [xy(a, b) for a, b in zip(lo, la)]
            pts = rdp(pts, tol)
            if len(pts) < 3:
                continue
            (gruesas if int(round(nivel)) % maestra == 0 else finas).append(camino(pts))
    vb = f'{x0:.0f} {y0:.0f} {x1 - x0:.0f} {y1 - y0:.0f}'
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" preserveAspectRatio="xMidYMid slice">'
           f'<path d="{"".join(finas)}" fill="none" stroke="#16191B" stroke-opacity=".22" stroke-width="{cada * 0.9:.1f}" stroke-linejoin="round"/>'
           f'<path d="{"".join(gruesas)}" fill="none" stroke="#16191B" stroke-opacity=".42" stroke-width="{cada * 1.6:.1f}" stroke-linejoin="round"/>'
           f'{agua_svg}</svg>')
    (RAIZ / 'img/relieve').mkdir(parents=True, exist_ok=True)
    (RAIZ / nombre).write_text(svg, encoding='utf-8')
    print(' ', nombre, len(finas) + len(gruesas), 'curvas', os.path.getsize(RAIZ / nombre) // 1024, 'KB · viewBox', vb)
    return {'vb': [round(x0), round(y0), round(x1 - x0), round(y1 - y0)], 'S': S, 'N': N, 'O': O, 'E': E}


# agua de OSM (lagos y ríos) para el mapa cercano
lagos, rios = [], []
for e in agua['elements']:
    t = e.get('tags', {})
    if e['type'] == 'way' and 'geometry' in e:
        pts = rdp([xy(g['lon'], g['lat']) for g in e['geometry']], 1.0)
        if t.get('waterway') == 'river':
            rios.append(camino(pts))
        elif len(pts) > 2:
            lagos.append(camino(pts, True))
    elif e['type'] == 'relation':
        for m in e.get('members', []):
            if m.get('role') == 'outer' and 'geometry' in m:
                pts = rdp([xy(g['lon'], g['lat']) for g in m['geometry']], 1.0)
                if len(pts) > 2:
                    lagos.append(camino(pts, True))
AGUA = (f'<path d="{"".join(rios)}" fill="none" stroke="#4481AD" stroke-opacity=".55" stroke-width="2.2" stroke-linecap="round"/>'
        f'<path d="{"".join(lagos)}" fill="#6398C5" fill-opacity=".55" stroke="#4481AD" stroke-width="1.6"/>')
print('curvas de nivel…')
CERCA = curvas(M25, 42.995, 43.190, -6.400, -6.045, 50, 1.6, 2.2, 'img/relieve/somiedo.svg', 250, AGUA)
LEJOS = curvas(M200, 42.95, 43.62, -6.42, -5.78, 200, 9.0, 14, 'img/relieve/asturias.svg', 1000)


# ---------------------------------------------------------------- perfiles
def perfil(geo):
    lon = np.array([g[0] for g in geo]); lat = np.array([g[1] for g in geo])
    x = (lon - LON0) * KX; y = (lat - LAT0) * KY
    acum = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))])
    total = acum[-1]
    n = int(max(2, min(3000, total // 40)))
    s = np.linspace(0, total, n)
    la = np.interp(s, acum, lat); lo = np.interp(s, acum, lon)
    dentro = (la > 42.81) & (la < 43.33) & (lo > -6.63) & (lo < -5.89)
    z = np.where(dentro, muestrear(M25, la, lo), muestrear(M200, la, lo))
    zs = ndimage.uniform_filter1d(z, 3)
    sube = float(np.clip(np.diff(zs), 0, None).sum()); baja = float(np.clip(-np.diff(zs), 0, None).sum())
    k = max(1, n // 120)
    pts = [[round(float(s[i]) / 1000, 2), round(float(z[i]))] for i in range(0, n, k)]
    if pts[-1][0] != round(float(s[-1]) / 1000, 2):
        pts.append([round(float(s[-1]) / 1000, 2), round(float(z[-1]))])
    return pts, round(sube), round(baja), round(float(z.min())), round(float(z.max()))


def dentro_de(caja, geo):
    return all(caja['S'] < la < caja['N'] and caja['O'] < lo < caja['E'] for lo, la in geo)


GRUPOS = {'pie': 'A pie desde la puerta', 'pola': 'En Pola de Somiedo', 'parque': 'Por el parque', 'fuera': 'Para llegar y salir'}
salida = {'fecha': rutas['fecha'], 'fuente': rutas['fuente'], 'casa': {'lat': LAT0, 'lon': LON0, 'fuente': CASA['fuente']},
          'casas': [{'nombre': c['nombre'], 'x': round(xy(c['lon'], c['lat'])[0], 1), 'y': round(xy(c['lon'], c['lat'])[1], 1)} for c in SENDA['casas']],
          'mapas': {'cerca': {'img': 'img/relieve/somiedo.svg', 'vb': CERCA['vb']}, 'lejos': {'img': 'img/relieve/asturias.svg', 'vb': LEJOS['vb']}},
          'grupos': GRUPOS, 'orden': [], 'sitios': {}}
for sid in rutas['orden']:
    s = rutas['sitios'][sid]
    if s.get('error'):
        print('  sin', sid, s['error']); continue
    o = {'nombre': s['nombre'], 'tipo': s['tipo'], 'grupo': s['grupo'], 'osm': s['osm'], 'x': round(xy(s['lon'], s['lat'])[0], 1), 'y': round(xy(s['lon'], s['lat'])[1], 1)}
    tramos = []
    if sid == 'lago':
        # la senda de Lugar 3D: la misma que recorre el 3D (mismos km)
        geo = [[p[0], p[1]] for p in SENDA['ruta']]
        o['pie'] = {'km': SENDA['kmTotal'], 'minutos': SENDA['minutosAPie'], 'fuente': 'la senda de «De casa al Lago del Valle» (OSM, cotas del MDT)'}
        o['perfil'] = [[round(p[3], 2), round(p[2])] for p in SENDA['ruta'][::max(1, len(SENDA['ruta']) // 120)]]
        o['subida'], o['cotaMin'], o['cotaMax'] = SENDA['desnivel'], SENDA['cotaMin'], SENDA['cotaMax']
        tramos.append(('pie', geo))
    else:
        if s.get('coche'):
            o['coche'] = {k: s['coche'][k] for k in ('km', 'minutos', 'carreteras')}
            tramos.append(('coche', s['coche']['geometria']))
        if s.get('pie'):
            o['pie'] = {k: s['pie'][k] for k in ('km', 'minutos')}
            o['partida'] = s['partida']['nombre']
            tramos.append(('pie', s['pie']['geometria']))
        geo = [g for _, t in tramos for g in t]
        pf, sube, baja, zmin, zmax = perfil(geo)
        o['perfil'], o['subida'], o['cotaMin'], o['cotaMax'] = pf, sube, zmin, zmax
    todo = [g for _, t in tramos for g in t]
    o['mapa'] = 'cerca' if dentro_de(CERCA, todo) else 'lejos'
    tol = 1.2 if o['mapa'] == 'cerca' else 8
    o['trazos'] = [{'modo': m, 'd': camino(rdp([xy(lo, la) for lo, la in t], tol))} for m, t in tramos]
    salida['sitios'][sid] = o
    salida['orden'].append(sid)
    print(' ', sid.ljust(11), o['mapa'], 'perfil', len(o['perfil']), 'pts, sube', o['subida'], 'm,', o['cotaMin'], '→', o['cotaMax'])
(RAIZ / 'data/distancias.json').write_text(json.dumps(salida, ensure_ascii=False), encoding='utf-8')
print('→ data/distancias.json', os.path.getsize(RAIZ / 'data/distancias.json') // 1024, 'KB')

# ---------------------------------------------------------------- senderos: km de OSM, cotas y desnivel en el MDT
OFICIAL = {  # folletos del Parque Natural de Somiedo (parquenaturalsomiedo.com/rutas-pdf/, ref/raw/parque/*.txt)
    'valle': {'itinerario': 'Valle de Lago - Lago del Valle', 'dificultad': 'Baja', 'km': 6, 'duracion': '2 h 30 min', 'pdf': 'AS15_1'},
    'lagos': {'itinerario': 'Alto de La Farrapona - Lagos de Saliencia - Valle de Lago', 'dificultad': 'Media', 'km': 14, 'duracion': '4 h 30 min', 'pdf': 'AS15'},
    'mumian': {'itinerario': 'El Llamardal - Mumián - El Coto de Buenamadre', 'dificultad': 'Baja', 'km': 6.5, 'duracion': '2 h 15 min', 'pdf': 'AS11'},
}
sen = {'fuente': 'Parque Natural de Somiedo (folletos PR-AS) y OpenStreetMap (ODbL); cotas: MDT25 del IGN', 'senderos': {}}
for rid, r in senderos['senderos'].items():
    pts = [g for t in r.get('tramos', []) for g in t]
    if not pts:
        continue
    la = np.array([p[1] for p in pts]); lo = np.array([p[0] for p in pts])
    z = muestrear(M25, la, lo)
    sen['senderos'][rid] = {'ref': r['ref'], 'nombre': r['nombre'], 'citan': r['citan'], 'osm': f"relation/{r['osm']}",
                            'kmOsm': r['km_tramos'], 'cotaMin': round(float(z.min())), 'cotaMax': round(float(z.max())),
                            'desnivel': round(float(z.max() - z.min())), **OFICIAL[rid]}
    print(' ', r['ref'], sen['senderos'][rid])
(RAIZ / 'data/senderos.json').write_text(json.dumps(sen, ensure_ascii=False, indent=1), encoding='utf-8')
print('→ data/senderos.json')
