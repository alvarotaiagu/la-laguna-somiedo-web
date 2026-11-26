// «Desde casa» y «Somiedo con calma»: caminos REALES desde las casas. Nada a ojo.
//   node scripts/distancias-rutas.mjs   → ref/raw/rutas.json  (geometría, km, minutos, carreteras, partidas a pie)
//                                        ref/raw/rutas-senderos.json (PR-AS 15.1, PR-AS 15 y PR-AS 11 de OSM)
// - En coche: OSRM (router.project-osrm.org, perfil coche). A pie: routing.openstreetmap.de/routed-foot (OSM).
// - Datos: © colaboradores de OpenStreetMap (ODbL). Los sitios se buscaron en OSM por nombre (Overpass, 2026-11-26,
//   ref/raw/osm-busqueda-pola.txt) y se fijan aquí por su id; el script vuelve a pedir sus coordenadas y su nombre.
// - Algunos sitios no se alcanzan en coche: se va en coche hasta el punto de partida (pueblo o aparcamiento) y desde ahí
//   a pie («partida»). El Lago del Valle va a pie desde la puerta: es la senda de Lugar 3D.
// - Las casas: las de data/lugar-senda.json (Lugar 3D, comprobadas sobre el Catastro) si ya existe; si no, el marcador
//   de su web (schema.org «geo» de la portada de lalagunasomiedo.com, ref/raw/home.html), sin comprobar.
// Receta de ../apartamentos-alba-somiedo-web/scripts/distancias-rutas.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { overpass, ruta, dormir, hav } from './distancias-util.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let CASA = { lat: 43.07445420051964, lon: -6.204736422489056, fuente: 'marcador de su web (schema.org «geo», ref/raw/home.html), sin comprobar' };
try {
  const L = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/lugar-senda.json'), 'utf8'));
  const c = L.casas && L.casas[0];
  if (c && Number.isFinite(c.lat) && Number.isFinite(c.lon)) CASA = { lat: c.lat, lon: c.lon, fuente: 'data/lugar-senda.json (Lugar 3D, comprobadas sobre el Catastro)' };
} catch (e) { /* sin el fichero de Lugar todavía */ }

// grupo: pie (a pie desde la puerta), pola (servicios en Pola de Somiedo), parque (Somiedo), fuera (llegar y salir)
const SITIOS = [
  { id: 'lago', nombre: 'Lago del Valle', tipo: 'A pie desde la puerta: el lago glaciar más grande de Asturias', grupo: 'pie', osm: 'relation/1275459', pie: true },
  { id: 'pola', nombre: 'Pola de Somiedo', tipo: 'La capital del concejo', grupo: 'pola', osm: 'node/128529689' },
  { id: 'salud', nombre: 'Centro de Salud de Pola de Somiedo', tipo: 'Médico', grupo: 'pola', osm: 'way/587379191' },
  { id: 'super', nombre: 'Casa Julia', tipo: 'Supermercado, en Pola de Somiedo', grupo: 'pola', osm: 'node/7807396685' },
  { id: 'gasolinera', nombre: 'Estación de Servicio Somiedo', tipo: 'Gasolinera, en Pola de Somiedo', grupo: 'pola', osm: 'way/1584845601' },
  { id: 'centro', nombre: 'Centro de Interpretación del Parque Natural de Somiedo', tipo: 'Información del parque, en Pola de Somiedo', grupo: 'pola', osm: 'way/431476435' },
  { id: 'saliencia', nombre: 'Lagos de Saliencia', tipo: 'Lago de la Cueva, desde el Alto de La Farrapona', grupo: 'parque', osm: 'way/176478704', partida: { nombre: 'Alto de La Farrapona (aparcamiento)', osm: 'way/360922081' } },
  { id: 'mumian', nombre: 'Braña de Mumián', tipo: 'Braña de cabanas de teito', grupo: 'parque', osm: 'node/4247991421', partida: { nombre: 'El Llamardal', osm: 'node/1018718909' } },
  { id: 'pornacal', nombre: 'Braña de La Pornacal', tipo: 'Braña de cabanas de teito', grupo: 'parque', osm: 'way/88276181', partida: { nombre: 'Villar de Vildas', osm: 'node/1025222988' } },
  { id: 'puerto', nombre: 'Puerto de Somiedo', tipo: 'El alto, camino de León', grupo: 'parque', osm: 'node/1514399648' },
  { id: 'oviedo', nombre: 'Oviedo', tipo: 'Ciudad', grupo: 'fuera', osm: 'node/493395619' },
  { id: 'aeropuerto', nombre: 'Aeropuerto de Asturias', tipo: 'Aeropuerto', grupo: 'fuera', osm: 'way/35951935' },
];
// los tres senderos que citan en su web (página «Entorno»), como relaciones de OSM
const SENDEROS = [
  { id: 'valle', nombre: 'Ruta del Valle del Lago', ref: 'PR-AS 15.1', osm: 5373211, citan: 'Lago del Valle' },
  { id: 'lagos', nombre: 'Ruta de los Lagos', ref: 'PR-AS 15', osm: 5373049, citan: 'Lagos de Saliencia' },
  { id: 'mumian', nombre: 'Ruta de la Braña de Mumián', ref: 'PR-AS 11', osm: 4626763, citan: 'Braña de Mumián' },
];

const ids = { node: new Set(), way: new Set(), relation: new Set() };
for (const s of SITIOS) for (const o of [s.osm, s.partida && s.partida.osm]) if (o) { const [t, i] = o.split('/'); ids[t].add(i); }
const q = '[out:json][timeout:90];(' + Object.entries(ids).filter(([, v]) => v.size).map(([t, v]) => `${t}(id:${[...v].join(',')});`).join('') + ');out center tags;';
const J = await overpass(q);
const porId = new Map(J.elements.map((e) => [`${e.type}/${e.id}`, e]));
const punto = (e) => (Number.isFinite(e.lat) ? { lat: e.lat, lon: e.lon } : { lat: e.center.lat, lon: e.center.lon });
const nombreOsm = (e) => e.tags && (e.tags['name:es'] || e.tags.name);
const r5 = (v) => Math.round(v * 1e5) / 1e5;

function resumen(j) {
  const r = j.routes[0];
  const carreteras = [];
  for (const leg of r.legs) for (const s of leg.steps) { const ref = (s.ref || '').split(';')[0].trim(); if (ref && s.distance > 400 && !carreteras.includes(ref)) carreteras.push(ref); }
  return {
    km: +(r.distance / 1000).toFixed(2),
    minutos: Math.max(1, Math.round(r.duration / 60)),
    carreteras,
    snap_origen_m: Math.round(j.waypoints[0].distance),
    snap_destino_m: Math.round(j.waypoints[1].distance),
    geometria: r.geometry.coordinates.map(([lo, la]) => [r5(lo), r5(la)]),
  };
}

const salida = {
  fuente: 'OSRM: router.project-osrm.org (coche) y routing.openstreetmap.de (a pie); datos de © colaboradores de OpenStreetMap, ODbL',
  fecha: new Date().toISOString().slice(0, 10),
  nota: 'Tiempos de OSRM sin tráfico ni paradas: orientativos. El tiempo a pie de routing.openstreetmap.de es a paso llano (unos 5 km/h): no cuenta la cuesta. snap_*_m = distancia del punto pedido al camino donde empieza o acaba la ruta.',
  casa: CASA,
  orden: SITIOS.map((s) => s.id),
  sitios: {},
};
for (const s of SITIOS) {
  const d = { nombre: s.nombre, tipo: s.tipo, grupo: s.grupo };
  try {
    const e = porId.get(s.osm);
    if (!e) throw new Error('no está en OSM: ' + s.osm);
    const pt = punto(e);
    Object.assign(d, { osm: s.osm, osm_nombre: nombreOsm(e), lat: r5(pt.lat), lon: r5(pt.lon), ele_osm: e.tags && e.tags.ele ? +e.tags.ele : null });
    d.recta_km = +(hav(CASA, d) / 1000).toFixed(2);
    if (s.pie) {
      d.pie = resumen(await ruta(CASA, pt, 'pie'));
    } else if (s.partida) {
      const pe = porId.get(s.partida.osm);
      if (!pe) throw new Error('sin la partida en OSM: ' + s.partida.osm);
      const pp = punto(pe);
      d.partida = { nombre: s.partida.nombre, osm: s.partida.osm, lat: r5(pp.lat), lon: r5(pp.lon) };
      d.coche = resumen(await ruta(CASA, pp, 'coche'));
      await dormir(1200);
      d.pie = resumen(await ruta(pp, pt, 'pie'));
    } else {
      d.coche = resumen(await ruta(CASA, pt, 'coche'));
    }
    await dormir(1200);
  } catch (er) { d.error = er.message; }
  salida.sitios[s.id] = d;
  const t = (x) => (x ? `${x.km} km ${x.minutos} min ${x.carreteras.join('>')} (snap ${x.snap_origen_m}/${x.snap_destino_m} m)` : '-');
  console.log(s.id.padEnd(11), (d.osm_nombre || '').slice(0, 40).padEnd(40), '| recta', d.recta_km, '| coche', t(d.coche), '| pie', t(d.pie), d.error || '');
}
fs.mkdirSync(path.join(RAIZ, 'ref/raw'), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'ref/raw/rutas.json'), JSON.stringify(salida));
console.log('→ ref/raw/rutas.json · casa:', CASA.fuente);

// ---- los senderos: geometría de cada relación (ways en el orden de la relación), etiquetas y largo
const qs = `[out:json][timeout:120];(${SENDEROS.map((r) => `relation(${r.osm});`).join('')});out geom;`;
const JS = await overpass(qs);
const sen = { fuente: 'OpenStreetMap (ODbL), relaciones route=hiking', fecha: salida.fecha, senderos: {} };
for (const r of SENDEROS) {
  const e = JS.elements.find((x) => x.id === r.osm);
  if (!e) { sen.senderos[r.id] = { ...r, error: 'no está en OSM' }; continue; }
  const tramos = e.members.filter((m) => m.type === 'way' && m.geometry).map((m) => m.geometry.map((g) => [r5(g.lon), r5(g.lat)]));
  let largo = 0;
  for (const t of tramos) for (let i = 1; i < t.length; i++) largo += hav({ lon: t[i - 1][0], lat: t[i - 1][1] }, { lon: t[i][0], lat: t[i][1] });
  sen.senderos[r.id] = { ...r, etiquetas: e.tags, km_tramos: +(largo / 1000).toFixed(2), tramos };
  console.log(r.ref.padEnd(11), r.nombre.padEnd(30), tramos.length, 'tramos ·', (largo / 1000).toFixed(2), 'km ·', JSON.stringify(e.tags).slice(0, 160));
}
fs.writeFileSync(path.join(RAIZ, 'ref/raw/rutas-senderos.json'), JSON.stringify(sen));
console.log('→ ref/raw/rutas-senderos.json');
