# «De casa al Lago del Valle» · la senda real de Valle de Lago al Lago del Valle.
# Salida: data/lugar-senda.json (contrato del ENCARGO; lo usan «Desde casa», la ubicación de Web y el 3D).
#
#   casas    las dos casas por su parcela del Catastro (ver LUGAR.md, «Dónde están las casas»), cota del MDT05
#   ruta     de la puerta de La Laguna por la calle del pueblo hasta el arranque del PR-AS 15.1 (junto a La
#            Casina del Fontán) y por la senda señalizada valle arriba hasta la orilla norte del lago. Camino
#            más corto sobre el grafo peatonal de OpenStreetMap, con las vías del PR-AS 15.1 (ramal de subida)
#            preferidas; km medidos sobre la geometría completa; cota del MDT05 del IGN
#   hitos    lugares con nombre de OSM a menos de 120 m de la senda, el aparcamiento, los cruces de ríos con
#            nombre, las dos casas y el lago
#   minutos  método MIDE (4 km/h en llano, 400 m/h subiendo, 600 m/h bajando; total = mayor + mitad del menor)
#
# Uso: python -I -X utf8 scripts/lugar-senda.py
import heapq, json, math, runpy, time, pathlib, xml.etree.ElementTree as ET
import numpy as np

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
CACHE, DATA, bajar, altura_geo, haversine = C['CACHE'], C['DATA'], C['bajar'], C['altura_geo'], C['haversine']

# ------------------------------------------------------------------ las casas (Catastro)
# La Laguna: el edificio de uso «hotelero» del Catastro (K00107100QH27D) y su vecino pegado al este
# (K00104700QH27D), que juntos forman la casa larga de la foto. La Casina del Fontán: K00108700QH27D.
PARCELAS = {
    'La Laguna': ['K00107100QH27D', 'K00104700QH27D'],
    'La Casina del Fontán': ['K00108700QH27D'],
}
xml = C['wfs_bu']('BU:Building', 43.0695, -6.2080, 43.0765, -6.1955, 'bu-pueblo.xml')
EDIF = {p['id'][:14]: p for p in C['poligonos'](xml)}
CASAS = []
for nombre, rcs in PARCELAS.items():
    A = la_ = lo_ = 0.0
    for rc in rcs:
        la, lo, a = C['centro_geo'](EDIF[rc]['anillos'][0])
        A += a; la_ += la * a; lo_ += lo * a
    la_, lo_ = la_ / A, lo_ / A
    CASAS.append({'nombre': nombre, 'lat': la_, 'lon': lo_, 'catastro': rcs, 'm2': round(A)})
d_casas = float(haversine(CASAS[0]['lat'], CASAS[0]['lon'], CASAS[1]['lat'], CASAS[1]['lon']))
print('casas:', [(c['nombre'], round(c['lat'], 6), round(c['lon'], 6), c['m2']) for c in CASAS], f'· entre ellas {d_casas:.0f} m en línea recta')

# ------------------------------------------------------------------ OSM (API 0.6 /map: Overpass saturado)
osm = CACHE / 'osm-map.xml'
bajar('https://api.openstreetmap.org/api/0.6/map?bbox=-6.218,43.034,-6.128,43.083', osm, minimo=100000)
root = ET.parse(osm).getroot()
NOD = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.iter('node')}
tags = lambda e: {t.get('k'): t.get('v') for t in e.findall('tag')}
WAYS = {w.get('id'): w for w in root.iter('way')}
RELS = {r.get('id'): r for r in root.iter('relation')}

# Ramal de subida del PR-AS 15.1 «Ruta del Vaḷḷe del Ḷḷagu» (relation 5373211): la carretera desde el pueblo,
# la pista del valle y el «Sendro del valle del lago» hasta la orilla norte. (El ramal de vuelta por la otra
# ladera, 328061096…360926647, queda fuera: la senda de ida es la de siempre.)
PR = '5373211'
IDA = ['360911310', '194171875', '194171890', '360926645', '679619462', '360911298', '360911309', '360911315', '87792696']
miembros = [m.get('ref') for m in RELS[PR].findall('member') if m.get('type') == 'way']
assert all(w in miembros for w in IDA), 'el PR-AS 15.1 ha cambiado en OSM'

PEATON = {'footway', 'path', 'track', 'residential', 'service', 'unclassified', 'tertiary', 'secondary', 'living_street', 'steps', 'pedestrian', 'bridleway'}
G = {}
for wid, w in WAYS.items():
    t = tags(w)
    if t.get('highway') not in PEATON or t.get('access') in ('private', 'no') or t.get('foot') == 'no':
        continue
    nd = [x.get('ref') for x in w.findall('nd') if x.get('ref') in NOD]
    peso = 0.4 if wid in IDA else 1.0          # la senda señalizada manda
    for a, b in zip(nd[:-1], nd[1:]):
        d = float(haversine(*NOD[a], *NOD[b]))
        G.setdefault(a, []).append((b, d * peso, wid)); G.setdefault(b, []).append((a, d * peso, wid))


def mas_cerca(lat, lon, candidatos=None):
    ids = list(candidatos or G.keys())
    P = np.array([NOD[i] for i in ids])
    d = haversine(lat, lon, P[:, 0], P[:, 1]); k = int(d.argmin())
    return ids[k], float(d[k])


def dijkstra(o, dst):
    dist = {o: 0.0}; prev = {}; cola = [(0.0, o)]
    while cola:
        d, u = heapq.heappop(cola)
        if u == dst: break
        if d > dist[u]: continue
        for v, c, _ in G[u]:
            nd_ = d + c
            if nd_ < dist.get(v, 1e18):
                dist[v] = nd_; prev[v] = u; heapq.heappush(cola, (nd_, v))
    cam = [dst]
    while cam[-1] != o: cam.append(prev[cam[-1]])
    return cam[::-1]


# El lago (relation 1275459, multipolígono: la orilla «outer» y la isla «inner»)
def anillo(wid):
    return [NOD[x.get('ref')] for x in WAYS[wid].findall('nd')]


lago_rel = RELS['1275459']
ORILLA = ISLA = None
for m in lago_rel.findall('member'):
    if m.get('role') == 'outer': ORILLA = anillo(m.get('ref'))
    if m.get('role') == 'inner': ISLA = anillo(m.get('ref'))
assert ORILLA and tags(lago_rel).get('name') == 'Lago del Valle'

# Origen: el nodo de calle más cercano a La Laguna. Destino: el final del ramal de subida (orilla norte).
o, d_o = mas_cerca(CASAS[0]['lat'], CASAS[0]['lon'])
fin_ida = [x.get('ref') for x in WAYS['87792696'].findall('nd')]
P_or = np.array(ORILLA)
dlago = {n: float(haversine(*NOD[n], P_or[:, 0], P_or[:, 1]).min()) for n in fin_ida}
dst = min(dlago, key=dlago.get)
camino = dijkstra(o, dst)
print(f'enganche: La Laguna a {d_o:.0f} m de la calle (node {o}) · destino node {dst} a {dlago[dst]:.0f} m del agua · {len(camino)} nodos')

# vías por las que pasa (para comprobar que sigue el PR)
usadas = []
for a, b in zip(camino[:-1], camino[1:]):
    wid = next(w for v, c, w in G[a] if v == b)
    if not usadas or usadas[-1][0] != wid: usadas.append([wid, 0.0])
    usadas[-1][1] += float(haversine(*NOD[a], *NOD[b]))
print('vías:', ' · '.join(f"{w}{'*' if w in IDA else ''} {m:.0f} m" for w, m in usadas))

GEO = np.array([NOD[n] for n in camino])          # lat, lon
tramo = haversine(GEO[:-1, 0], GEO[:-1, 1], GEO[1:, 0], GEO[1:, 1])
KM = np.concatenate([[0], np.cumsum(tramo)]) / 1000
KM_TOT = float(KM[-1])
en_pr = sum(m for w, m in usadas if w in IDA) / 1000
print(f'senda: {KM_TOT:.3f} km ({en_pr:.2f} km por el PR-AS 15.1)')

# cotas del MDT05 cada 5 m, suavizadas ±10 m (el MDT es el suelo; en una senda no hay puentes que lo engañen)
dens = np.arange(0, KM_TOT + 1e-9, 0.005)
dlat = np.interp(dens, KM, GEO[:, 0]); dlon = np.interp(dens, KM, GEO[:, 1])
dh = altura_geo(dlat, dlon)
assert not np.isnan(dh).any()
k = np.ones(5) / 5
dhs = np.convolve(np.pad(dh, 2, mode='edge'), k, mode='valid')
cota_en = lambda km: float(np.interp(km, dens, dhs))


def desnivel(h, umbral=3.0):
    """Subida y bajada acumuladas con histéresis (no cuenta el ruido del MDT de menos de 3 m)."""
    sube = baja = 0.0; ref = h[0]
    for v in h[1:]:
        if v - ref >= umbral: sube += v - ref; ref = v
        elif ref - v >= umbral: baja += ref - v; ref = v
    return sube, baja


SUBE, BAJA = desnivel(dhs)
# MIDE: horizontal a 4 km/h; vertical a 400 m/h subiendo y 600 m/h bajando; total = mayor + mitad del menor
t_h = KM_TOT / 4 * 60; t_v = SUBE / 400 * 60 + BAJA / 600 * 60
MIN = max(t_h, t_v) + min(t_h, t_v) / 2
print(f'cotas: {dhs[0]:.0f} → {dhs[-1]:.0f} m · mín {dhs.min():.0f} · máx {dhs.max():.0f} · sube {SUBE:.0f} · baja {BAJA:.0f} · MIDE {MIN:.0f} min')

# adelgazar: Douglas-Peucker en metros, y ningún tramo de más de 25 m sin punto (el contador y el 3D interpolan)
la0, lo0 = CASAS[0]['lat'], CASAS[0]['lon']
kx = 111320 * math.cos(math.radians(la0))
XY = np.stack([(GEO[:, 1] - lo0) * kx, (la0 - GEO[:, 0]) * 110950], 1)
eps = 0.5
while True:
    keep = C['dp'](XY, eps)
    kms = [float(KM[i]) for i in np.flatnonzero(keep)]
    todos = [kms[0]]
    for k0, k1 in zip(kms[:-1], kms[1:]):
        n = int(math.ceil((k1 - k0) / 0.025))
        todos += [k0 + (k1 - k0) * (i + 1) / n for i in range(n)]
    if len(todos) <= 800: break
    eps += 0.25
lat_en = lambda km: float(np.interp(km, KM, GEO[:, 0])); lon_en = lambda km: float(np.interp(km, KM, GEO[:, 1]))
RUTA = [[round(lon_en(k), 6), round(lat_en(k), 6), round(cota_en(k), 1), round(k, 3)] for k in todos]
# el desnivel y los minutos se miden sobre la ruta PUBLICADA (cada 5 m), para que quien la rehaga (el 3D, «Desde casa»,
# las pruebas) saque las mismas cifras
_rk = np.array([q[3] for q in RUTA]); _rc = np.array([q[2] for q in RUTA])
SUBE, BAJA = desnivel(np.interp(np.arange(0, _rk[-1] + 1e-9, 0.005), _rk, _rc))
t_h = KM_TOT / 4 * 60; t_v = SUBE / 400 * 60 + BAJA / 600 * 60
MIN = max(t_h, t_v) + min(t_h, t_v) / 2
print(f'sobre la ruta publicada: sube {SUBE:.0f} · baja {BAJA:.0f} · MIDE {MIN:.0f} min')
suma = sum(float(haversine(a[1], a[0], b[1], b[0])) for a, b in zip(RUTA[:-1], RUTA[1:])) / 1000
print(f'ruta: {len(RUTA)} puntos (Douglas-Peucker {eps} m: {int(keep.sum())}) · su suma {suma:.3f} km ({(suma - KM_TOT) * 1000:+.0f} m)')
assert 300 <= len(RUTA) <= 800


def proyecta(lat, lon):
    """(distancia en m a la senda, km en ese punto)."""
    x, z = (lon - lo0) * kx, (la0 - lat) * 110950
    a, b = XY[:-1], XY[1:]; ab = b - a
    t = np.clip(((x - a[:, 0]) * ab[:, 0] + (z - a[:, 1]) * ab[:, 1]) / np.maximum((ab ** 2).sum(1), 1e-9), 0, 1)
    d = np.hypot(a[:, 0] + ab[:, 0] * t - x, a[:, 1] + ab[:, 1] * t - z); i = int(d.argmin())
    return float(d[i]), float(KM[i] + (KM[i + 1] - KM[i]) * t[i])


def hito(nombre, km, tipo, **mas):
    return dict(nombre=nombre, km=round(km, 2), lat=round(lat_en(km), 6), lon=round(lon_en(km), 6), cota=round(cota_en(km)), tipo=tipo, **mas)


hitos = []
# --- las casas
for c in CASAS:
    c['cota'] = round(float(altura_geo([c['lat']], [c['lon']])[0]))
    d, km = proyecta(c['lat'], c['lon'])
    c['kmEnRuta'] = round(km, 2); c['aMetros'] = round(d)
    hitos.append(dict(nombre=c['nombre'], km=round(km, 2), lat=round(c['lat'], 6), lon=round(c['lon'], 6), cota=c['cota'], tipo='casa', catastro=c['catastro']))
# --- arranque del PR-AS 15.1 (primer nodo de la vía 360911310)
ini = [x.get('ref') for x in WAYS['360911310'].findall('nd')][0]
d, km = proyecta(*NOD[ini])
hitos.append(hito('Arranque del PR-AS 15.1', km, 'senda', detalle='Ruta del Valle del Lago (señal blanca y amarilla)', osm='relation/' + PR, nombreOsm=tags(RELS[PR])['name']))
# --- aparcamiento con nombre a menos de 60 m
for wid, w in WAYS.items():
    t = tags(w)
    if t.get('amenity') == 'parking' and t.get('name'):
        pts = [NOD[x.get('ref')] for x in w.findall('nd') if x.get('ref') in NOD]
        la, lo = np.mean([p[0] for p in pts]), np.mean([p[1] for p in pts])
        d, km = proyecta(la, lo)
        if d < 60 and not any(h['tipo'] == 'aparcamiento' for h in hitos):
            hitos.append(hito('Aparcamiento del Valle del Lago', km, 'aparcamiento', osm='way/' + wid, nombreOsm=t['name'], aMetros=round(d)))
# --- lugares con nombre (place) cerca de la senda: pueblos a menos de 120 m; parajes (place=locality, que en
#     OSM vienen del nomenclátor del IGN y son un punto dentro de una zona) a menos de 200 m
for n in root.iter('node'):
    t = tags(n)
    if t.get('place') not in ('locality', 'hamlet', 'village', 'isolated_dwelling') or 'name' not in t: continue
    d, km = proyecta(float(n.get('lat')), float(n.get('lon')))
    tope = 200 if t['place'] == 'locality' else 120
    if d <= tope and 0.2 < km < KM_TOT - 0.15:
        hitos.append(hito(t.get('name:es') or t['name'], km, 'paraje' if t['place'] == 'locality' else 'pueblo', osm='node/' + n.get('id'),
                          nombreOsm=t['name'], aMetros=round(d), fuenteNombre='IGN (vía OSM)' if 'Instituto Geogr' in t.get('source', '') else 'OpenStreetMap'))
# --- capilla y fuente con nombre a menos de 30 m (la Fuente La Toya da nombre a uno de sus apartamentos)
for n in root.iter('node'):
    t = tags(n)
    if t.get('natural') == 'spring' and t.get('name'):
        d, km = proyecta(float(n.get('lat')), float(n.get('lon')))
        if d < 30: hitos.append(hito(t['name'], km, 'fuente', osm='node/' + n.get('id'), nombreOsm=t['name'], aMetros=round(d)))
for wid, w in WAYS.items():
    t = tags(w)
    if t.get('building') in ('chapel', 'church') and t.get('name'):
        pts = [NOD[x.get('ref')] for x in w.findall('nd') if x.get('ref') in NOD]
        d, km = proyecta(float(np.mean([p[0] for p in pts])), float(np.mean([p[1] for p in pts])))
        if d < 30: hitos.append(hito(t['name'], km, 'capilla', osm='way/' + wid, nombreOsm=t['name'], aMetros=round(d)))
# --- ríos con nombre que la senda cruza
def corta(p, p2, q, q2):
    r = p2 - p; s = q2 - q; den = r[0] * s[1] - r[1] * s[0]
    if abs(den) < 1e-12: return None
    t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den; u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / den
    return t if 0 <= t <= 1 and 0 <= u <= 1 else None


cruces = {}
for wid, w in WAYS.items():
    t = tags(w)
    if t.get('waterway') not in ('river', 'stream') or 'name' not in t: continue
    W = np.array([((lo - lo0) * kx, (la0 - la) * 110950) for la, lo in (NOD[x.get('ref')] for x in w.findall('nd') if x.get('ref') in NOD)])
    if len(W) < 2: continue
    cerca = np.flatnonzero((XY[:, 0] > W[:, 0].min() - 30) & (XY[:, 0] < W[:, 0].max() + 30) & (XY[:, 1] > W[:, 1].min() - 30) & (XY[:, 1] < W[:, 1].max() + 30))
    for i in cerca:
        if i >= len(XY) - 1: continue
        for j in range(len(W) - 1):
            tt = corta(XY[i], XY[i + 1], W[j], W[j + 1])
            if tt is not None:
                cruces.setdefault(t['name'], []).append((float(KM[i] + (KM[i + 1] - KM[i]) * tt), 'way/' + wid))
for wid, w in WAYS.items():
    t = tags(w)
    if t.get('waterway') in ('river', 'stream') and t.get('tunnel') == 'culvert' and 'name' in t:
        pts = [NOD[x.get('ref')] for x in w.findall('nd') if x.get('ref') in NOD]
        d, km = proyecta(float(np.mean([p[0] for p in pts])), float(np.mean([p[1] for p in pts])))
        if d < 25: cruces.setdefault(t['name'], []).append((km, 'way/' + wid))
for nombre, lista in cruces.items():
    lista.sort(); ultimo = -9
    for km, wid in lista:
        if km - ultimo > 0.4 and 0.1 < km < KM_TOT - 0.1:
            nom = nombre.replace('Rio ', 'Río ')
            hitos.append(hito('Cruce del ' + nom[0].lower() + nom[1:] if nom.lower().startswith(('río', 'reguero', 'arroyo')) else nom, km, 'rio', osm=wid, nombreOsm=nombre))
        ultimo = km
# --- el lago
LAGO_C = (float(np.mean(P_or[:-1, 0])), float(np.mean(P_or[:-1, 1])))
_rej = np.stack(np.meshgrid(np.linspace(P_or[:, 0].min(), P_or[:, 0].max(), 60), np.linspace(P_or[:, 1].min(), P_or[:, 1].max(), 60), indexing='ij'), -1).reshape(-1, 2)
_dentro = _rej[C['dentro_poligono'](_rej, P_or)]
if ISLA: _dentro = _dentro[~C['dentro_poligono'](_dentro, np.array(ISLA))]
cota_lago = float(np.nanpercentile(altura_geo(_dentro[:, 0], _dentro[:, 1]), 10))   # el agua: lo más bajo y llano
hitos.append(dict(nombre='Lago del Valle', km=round(KM_TOT, 2), lat=round(float(GEO[-1, 0]), 6), lon=round(float(GEO[-1, 1]), 6), cota=round(cota_en(KM_TOT)),
                  tipo='destino', osm='relation/1275459', nombreOsm='Lago del Valle', detalle='Orilla norte, donde termina la senda de subida'))
hitos.sort(key=lambda h: (h['km'], h['tipo'] != 'casa'))
# un paraje a menos de 150 m de otro hito más importante no es otro mojón; una fuente o una capilla pegadas a otro
# hito van en su «detalle»
ORDEN = {'casa': 0, 'destino': 0, 'senda': 1, 'aparcamiento': 2, 'pueblo': 2, 'rio': 3, 'capilla': 4, 'fuente': 4, 'paraje': 5}
limpio = []
for h in hitos:
    if h['tipo'] == 'paraje' and any(abs(g['km'] - h['km']) < 0.15 and ORDEN[g['tipo']] < 5 for g in hitos): continue
    if h['tipo'] == 'paraje' and limpio and limpio[-1]['tipo'] == 'paraje' and h['km'] - limpio[-1]['km'] < 0.25: continue
    if h['tipo'] in ('fuente', 'capilla'):
        g = min((g for g in hitos if g is not h and ORDEN[g['tipo']] < 4), key=lambda g: abs(g['km'] - h['km']))
        if abs(g['km'] - h['km']) < 0.06:
            g['detalle'] = (g.get('detalle', '') + ' · ' if g.get('detalle') else '') + 'Junto a la ' + h['nombre']
            continue
    limpio.append(h)
hitos = limpio

senda = {
    'casas': [{k: (round(v, 6) if k in ('lat', 'lon') else v) for k, v in c.items()} for c in CASAS],
    'destino': {'nombre': 'Lago del Valle', 'lat': round(float(GEO[-1, 0]), 6), 'lon': round(float(GEO[-1, 1]), 6), 'cota': round(cota_en(KM_TOT)),
                'centro': [round(LAGO_C[1], 6), round(LAGO_C[0], 6)], 'cotaAgua': round(cota_lago), 'osm': 'relation/1275459'},
    'kmTotal': round(KM_TOT, 1),
    'minutosAPie': int(5 * round(MIN / 5)),
    'desnivel': round(SUBE),
    'bajada': round(BAJA),
    'cotaMin': round(float(dhs.min())), 'cotaMax': round(float(dhs.max())),
    'ruta': RUTA,
    'hitos': hitos,
    'lago': {'orilla': [[round(lo, 6), round(la, 6)] for la, lo in ORILLA], 'isla': [[round(lo, 6), round(la, 6)] for la, lo in (ISLA or [])]},
    'fuente': {
        'senda': 'OpenStreetMap (API 0.6), PR-AS 15.1 «Ruta del Vaḷḷe del Ḷḷagu» (relation 5373211), ramal de subida; '
                 'de La Laguna al arranque, por la calle del pueblo (camino más corto en el grafo de OSM)',
        'kmExactos': round(KM_TOT, 3), 'kmPorElPR': round(en_pr, 3),
        'minutos': 'MIDE: 4 km/h en llano, 400 m/h de subida, 600 m/h de bajada; mayor + mitad del menor; redondeado a 5 min. Solo ida.',
        'minutosExactos': round(MIN, 1),
        'cotas': 'MDT05 del IGN (CC BY 4.0), cada 5 m, suavizado ±10 m; desnivel con histéresis de 3 m',
        'casas': 'Dirección General del Catastro (INSPIRE BU); ver LUGAR.md',
        'nombres': '© colaboradores de OpenStreetMap (ODbL); los parajes vienen del nomenclátor del IGN',
        'script': 'scripts/lugar-senda.py', 'fecha': time.strftime('%Y-%m-%d'),
    },
}
(DATA / 'lugar-senda.json').write_text(json.dumps(senda, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-senda.json', (DATA / 'lugar-senda.json').stat().st_size // 1024, 'KB ·', len(RUTA), 'puntos ·', len(hitos), 'hitos')
print(f"kmTotal {senda['kmTotal']} · {senda['minutosAPie']} min · +{senda['desnivel']} m / -{senda['bajada']} m · lago a {cota_lago:.0f} m")
for c in senda['casas']:
    print(f"  casa {c['nombre']}: {c['lat']}, {c['lon']} · {c['cota']} m · km {c['kmEnRuta']} (a {c['aMetros']} m de la senda)")
for h in hitos:
    print(f"  km {h['km']:5.2f} · {h['cota']:5d} m · {h['tipo']:12s} · {h['nombre']}" + (f"  [OSM: {h['nombreOsm']}]" if h.get('nombreOsm') and h['nombreOsm'] != h['nombre'] else '') + (f"  (a {h['aMetros']} m)" if 'aMetros' in h else ''))
