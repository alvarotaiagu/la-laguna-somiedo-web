// Contraste de las parejas de color de css/base.css: WCAG 2 para el mínimo y APCA para elegir el texto sobre el azul del
// botón (receta de ../camin-de-muniellos-web).   node scripts/paleta.mjs  → sale con 1 si algo no llega
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(RAIZ, 'css/base.css'), 'utf8');
function bloque(selector) {
  const i = css.indexOf(selector + ' {');
  if (i < 0) throw new Error('falta ' + selector);
  const v = {};
  for (const m of css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i)).matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) v[m[1]] = m[2];
  return v;
}
const canal = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lum = (hex) => { const c = canal(hex).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export function apca(texto, fondo) {
  const Y = (hex) => { const [r, g, b] = canal(hex).map((x) => x ** 2.4); let y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b; return y < 0.022 ? y + (0.022 - y) ** 1.414 : y; };
  const t = Y(texto), f = Y(fondo);
  if (Math.abs(f - t) < 0.0005) return 0;
  const lc = f > t ? (f ** 0.56 - t ** 0.57) * 1.14 : (f ** 0.65 - t ** 0.62) * 1.14;
  return Math.abs(lc) < 0.1 ? 0 : (lc > 0 ? lc - 0.027 : lc + 0.027) * 100;
}
const mezcla = (a, b, t) => '#' + canal(a).map((x, i) => Math.round((x * t + canal(b)[i] * (1 - t)) * 255).toString(16).padStart(2, '0')).join('');
const R = bloque(':root'), N = { ...R, ...bloque('.noche, #lugar') };
const filas = [];
const par = (v, a, b, min, que, donde, cb) => filas.push([donde, a, b, v[a], cb || v[b], min, que]);
for (const f of ['fondo', 'fondo-2', 'superficie']) {
  par(R, 'texto', f, 7, 'texto', 'papel'); par(R, 'texto-suave', f, 4.5, 'texto secundario', 'papel'); par(R, 'acento-texto', f, 4.5, 'enlaces', 'papel'); par(R, 'foco', f, 3, 'foco', 'papel');
}
// tintes del agua (rellenos de fichas «mascota» y «bono», fauna, días libres del calendario): el texto encima
for (const t of [0.16, 0.18, 0.2, 0.22]) { const f = mezcla(R.agua, R.superficie, t); par(R, 'texto', 'x', 7, `texto sobre el agua al ${t * 100} %`, 'papel', f); par(R, 'texto-suave', 'x', 4.5, `secundario sobre el agua al ${t * 100} %`, 'papel', f); par(R, 'acento-texto', 'x', 4.5, `enlace sobre el agua al ${t * 100} %`, 'papel', f); }
par(R, 'sobre-acento', 'acento', 4.5, 'botón principal', 'papel'); par(R, 'sobre-acento', 'acento-fuerte', 4.5, 'botón al pasar', 'papel');
par(R, 'fondo', 'texto', 7, 'chips pulsados y aviso de cookies', 'papel');
par(R, 'agua-oscura', 'fondo', 3, 'el reflejo de la portada (dibujo, no texto)', 'papel');
par(R, 'apagado', 'fondo-2', 1.8, 'borde de lo que no encaja (no es texto)', 'papel');
for (const f of ['fondo', 'fondo-2', 'superficie']) { par(N, 'texto', f, 7, 'texto', 'noche'); par(N, 'texto-suave', f, 4.5, 'secundario', 'noche'); par(N, 'acento-texto', f, 4.5, 'enlaces', 'noche'); par(N, 'foco', f, 3, 'foco', 'noche'); }
par(N, 'sobre-acento', 'acento', 4.5, 'botón', 'noche');
let mal = 0;
for (const [donde, a, b, ca, cb, min, que] of filas) {
  if (!ca || !cb) { console.log(`  falta --${a} o --${b}`); mal++; continue; }
  const c = contraste(ca, cb), ok = c >= min; if (!ok) mal++;
  console.log(`  ${ok ? 'ok ' : 'MAL'} ${c.toFixed(2).padStart(6)} ≥ ${min}  ${donde.padEnd(6)} --${a} sobre ${b === 'x' ? cb : '--' + b}  (${que})  APCA Lc ${apca(ca, cb).toFixed(0)}`);
}
console.log(`\nTexto sobre el botón (${R.acento}): blanco Lc ${apca('#FFFFFF', R.acento).toFixed(0)} · tinta ${R.texto} Lc ${apca(R.texto, R.acento).toFixed(0)} → se elige el de mayor |Lc|`);
console.log(`El agua medida (${R.agua}) como fondo de texto blanco: ${contraste('#FFFFFF', R.agua).toFixed(2)}:1 (no llega: por eso el botón usa --acento)`);
console.log(mal ? `\n${mal} parejas por debajo` : '\nTodas las parejas llegan a su mínimo');
process.exitCode = mal ? 1 : 0;
