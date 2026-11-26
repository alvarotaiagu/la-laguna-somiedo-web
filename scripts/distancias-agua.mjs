// Lagos, embalses y ríos de OSM (ODbL) para el mapa de «Desde casa»: node scripts/distancias-agua.mjs → ref/raw/osm-agua.json
import fs from 'node:fs';
import { overpass } from './distancias-util.mjs';
const j = await overpass(`[out:json][timeout:120];(way["natural"="water"](43.00,-6.36,43.125,-6.05);relation["natural"="water"](43.00,-6.36,43.125,-6.05);way["waterway"="river"](43.00,-6.36,43.125,-6.05););out geom;`);
fs.writeFileSync(new URL('../ref/raw/osm-agua.json', import.meta.url), JSON.stringify(j));
console.log(j.elements.length, 'elementos', j.elements.filter(e=>e.tags&&e.tags.name).map(e=>e.tags.name).slice(0,40).join(', '));
