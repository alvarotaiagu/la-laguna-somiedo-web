/* Comprobación del módulo lugar de La Laguna Somiedo (agente Lugar 3D). NO pinta el 3D (reglas de WEBS NEGOCIOS).
   1. Node: las funciones puras de js/lugar.js (sol, luna, senda por km, lectura, sombra del relieve).
   2. Datos: data/lugar-senda.json (el contrato del ENCARGO), su coherencia de km, cotas, desnivel y minutos;
      data/lugar-escena.json, img/lugar/ (sin ficheros de más) y pesos; y que los km de Web cuadren con los de aquí.
   3. Plan B en Chromium SIN WebGL (--disable-3d-apis): sin JS se ve el respaldo; con JS monta el plano (cifras,
      curvas, la senda y sus hitos, el perfil, la regla, la lista, la sombra de ahora), sin pedir Three.js, sin
      scroll horizontal y sin errores; destruir() repone el respaldo. Escritorio (1280×800) y móvil (390×844).
   4. La escena 3D con Three.js de verdad y un WebGLRenderer FALSO que no pinta: monta, sin NaN, el contador de km,
      la cota y el hito por tramos (los mismos km que el JSON), los rótulos, el reflejo del lago al final, la sombra
      del relieve (mediodía de junio / tarde de diciembre), «Saltar el recorrido», fuera de pantalla no pinta, «Ver
      el plano», destruir(); y el móvil (plan B con botón; al pulsar, relieve a 40 m y ortofotos pequeñas).
   5. Three.js real contra un contexto WebGL DE PEGA (sin GPU, no pinta): el camino real del WebGLRenderer recorre la
      escena sin errores ni avisos y se guarda el texto final de los shaders en ref/raw/lugar-cache/shaders/ (el del
      agua se revisa como texto; no se compila).
   Uso: node scripts/lugar-prueba.mjs                 (puerto 8994; un solo Chromium; 1280×800 y 390×844, escala 1)
        node scripts/lugar-prueba.mjs --sin-navegador (solo 1 y 2)
   Antes de lanzarlo mira que no haya otra prueba de Playwright en marcha (CLAUDE.md de WEBS NEGOCIOS): si la hay, se
   niega (salvo --aunque-haya-otra). */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = 8994;
let fallos = 0, bien = 0;
const ok = (c, txt) => { if (c) { bien++; console.log('  ok  ', txt); } else { fallos++; console.log('  MAL ', txt); } };
const lee = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(lee(f));
const coma = (v, d = 1) => v.toFixed(d).replace('.', ',');
const miles = (v) => { v = Math.round(v); return v >= 1000 ? Math.floor(v / 1000) + '.' + String(v % 1000).padStart(3, '0') : String(v); };
const hav = (a, b) => { const R = Math.PI / 180, p1 = a[1] * R, p2 = b[1] * R, x = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((b[0] - a[0]) * R / 2) ** 2; return 2 * 6371008.8 * Math.asin(Math.sqrt(x)); };

/* ---------- 1. funciones puras ---------- */
console.log('1. funciones puras de js/lugar.js');
const ctxVm = { window: {}, document: { currentScript: null }, location: { href: 'http://localhost/', search: '' }, URL, URLSearchParams, Intl, Date, Math, console, Promise, Float32Array, Float64Array, performance };
ctxVm.window = ctxVm; vm.createContext(ctxVm);
vm.runInContext(lee('js/lugar.js'), ctxVm);
const L = ctxVm.Laguna.lugar, U = L._util;
const SENDA = json('data/lugar-senda.json'), ESC = json('data/lugar-escena.json');
const LAT = SENDA.casas[0].lat, LON = SENDA.casas[0].lon;
ok(typeof L.montar === 'function' && typeof U.sol === 'function', 'Laguna.lugar expone montar() (y las utilidades para las pruebas)');
{
  // mediodía solar del 21-jun en Valle de Lago: altura ≈ 90 − 43,07 + 23,44 = 70,37°
  const t0 = Date.UTC(2026, 5, 21, 12, 0) - (-6.2047 * 4 + 1.8) * 60000;
  let mejor = null; for (let m = -60; m <= 60; m++) { const s = U.sol(new Date(t0 + m * 60000), LAT, LON); if (!mejor || s.alturaGeometrica > mejor.alturaGeometrica) mejor = s; }
  ok(Math.abs(mejor.alturaGeometrica - 70.37) < 0.15 && Math.abs(mejor.azimut - 180) < 2, `sol el 21-jun a mediodía solar: ${mejor.alturaGeometrica.toFixed(2)}° al ${mejor.azimut.toFixed(1)}° (esperado 70,37° al sur)`);
  const inv = U.sol(new Date(Date.UTC(2026, 11, 21, 12, 25)), LAT, LON);
  ok(inv.altura > 22.5 && inv.altura < 24.5, `y el 21-dic: ${inv.altura.toFixed(2)}° (90 − 43,07 − 23,44 = 23,49)`);
  const n = U.sol(new Date(Date.UTC(2026, 11, 21, 23, 0)), LAT, LON);
  ok(n.altura < -50, `a medianoche de diciembre, ${n.altura.toFixed(0)}°`);
  const f1 = U.fraseCielo(new Date(Date.UTC(2026, 10, 26, 14, 0)), LAT, LON), f2 = U.fraseCielo(new Date(Date.UTC(2026, 10, 26, 22, 0)), LAT, LON);
  ok(/sol está al (sur|suroeste)/.test(f1) && /de noche/.test(f2), `frase del cielo: «${f1}» / «${f2}»`);
  // la luna: el 2026-12-24 es luna llena (fase ≈ 0,5); el 2026-12-09, nueva (fase ≈ 0)
  const ll = U.luna(new Date(Date.UTC(2026, 11, 24, 2, 0)), LAT, LON), ln = U.luna(new Date(Date.UTC(2026, 11, 9, 12, 0)), LAT, LON);
  ok(ll.luz > 0.97 && ln.luz < 0.04, `luna: llena el 24-dic (luz ${ll.luz.toFixed(2)}), nueva el 9-dic (luz ${ln.luz.toFixed(2)})`);
}
const S = U.senderista(SENDA);
{
  const p0 = S.en(0), pf = S.en(99), h0 = S.hitoEn(0), hc = S.hitoEn(SENDA.casas[1].kmEnRuta), hm = S.hitoEn(3.0);
  ok(Math.abs(pf.km - SENDA.ruta.at(-1)[3]) < 1e-9 && p0.cota === SENDA.ruta[0][2], 'la senda por km: empieza en el primer punto y no se pasa del último');
  ok(h0.aqui && h0.aqui.nombre === 'La Laguna' && hc.aqui && hc.aqui.nombre === 'La Casina del Fontán' && hm.siguiente && hm.siguiente.km > 3, `hitoEn(0) = La Laguna; en el km ${SENDA.casas[1].kmEnRuta}, La Casina; en el km 3, el siguiente es ${hm.siguiente && hm.siguiente.nombre}`);
  const lec = U.lectura(S, 3.0);
  ok(/^km 3,0 · 1\.\d{3} m · .+, a \d,\d km$/.test(lec), `lectura del km 3: «${lec}»`);
}
{
  // la sombra del relieve con un relieve inventado: un muro de 300 m de alto entre x = 400 y 500
  const r = { x0: -1000, z0: -1000, paso: 100, nx: 21, nz: 21 }, muro = (x) => (x > 400 && x < 500 ? 300 : 0), o = new Float32Array(21 * 21);
  const en = (x, z) => o[Math.round((z + 1000) / 100) * 21 + Math.round((x + 1000) / 100)];
  U.sombraRelieve(r, muro, 90, 20, o, 0, 21, 330); const a = en(-200, 0), b = en(300, 0), c = en(700, 0);
  U.sombraRelieve(r, muro, 90, 80, o, 0, 21, 330); const d = en(300, 0);
  U.sombraRelieve(r, muro, 270, 20, o, 0, 21, 330); const e = en(300, 0), f = en(700, 0);
  U.sombraRelieve(r, muro, 90, -5, o, 0, 21, 330); const g = en(-200, 0);
  ok(a < 0.01 && b < 0.01 && c > 0.99 && d > 0.99 && e > 0.99 && f < 0.01 && g === 0, `sombra del relieve (muro de 300 m): sol bajo al este → sombra al oeste del muro (${a}, ${b}) y luz al este (${c}); sol alto → luz (${d}); sol al oeste → al revés (${e}, ${f}); sol bajo el horizonte → oscuro (${g})`);
}

/* ---------- 2. datos ---------- */
console.log('2. datos');
const R_ = SENDA.ruta, H_ = SENDA.hitos;
ok(['casas', 'destino', 'kmTotal', 'minutosAPie', 'desnivel', 'ruta', 'hitos'].every((k) => k in SENDA) && SENDA.casas.length === 2 && SENDA.casas.every((c) => c.nombre && ['lat', 'lon', 'cota'].every((k) => typeof c[k] === 'number'))
  && ['nombre', 'lat', 'lon', 'cota'].every((k) => k in SENDA.destino), 'lugar-senda.json cumple el contrato: casas [{nombre, lat, lon, cota}] ×2, destino, kmTotal, minutosAPie, desnivel, ruta, hitos');
ok(R_.length >= 300 && R_.length <= 800 && R_.every((p) => p.length === 4 && p.every(Number.isFinite)), `ruta: ${R_.length} puntos [lon, lat, cota, km] (contrato: 300–800)`);
let suma = 0, crece = true, saltoMax = 0;
for (let i = 1; i < R_.length; i++) { const d = hav(R_[i - 1], R_[i]); suma += d; saltoMax = Math.max(saltoMax, d); if (R_[i][3] <= R_[i - 1][3]) crece = false; }
const kmEx = SENDA.fuente.kmExactos;
ok(crece && R_[0][3] === 0 && Math.abs(R_.at(-1)[3] - kmEx) < 0.002, `km crecientes de 0 a ${R_.at(-1)[3]} (la geometría completa de OSM: ${kmEx} km)`);
ok(Math.abs(suma / 1000 - kmEx) / kmEx < 0.002 && saltoMax < 30, `la suma de la ruta adelgazada da ${(suma / 1000).toFixed(3)} km frente a ${kmEx} (${((suma / 1000 - kmEx) / kmEx * 100).toFixed(2)} %); tramo más largo ${saltoMax.toFixed(1)} m`);
ok(SENDA.kmTotal === Math.round(kmEx * 10) / 10, `kmTotal ${SENDA.kmTotal} = los km exactos redondeados (${kmEx})`);
{
  // el desnivel y los minutos se rehacen desde la ruta (cada 5 m) con la misma regla (histéresis 3 m; MIDE)
  const cotas = []; for (let k = 0; k <= kmEx; k += 0.005) cotas.push(S.en(k).cota);
  let sube = 0, baja = 0, ref = cotas[0]; for (const v of cotas) { if (v - ref >= 3) { sube += v - ref; ref = v; } else if (ref - v >= 3) { baja += ref - v; ref = v; } }
  const th = kmEx / 4 * 60, tv = sube / 400 * 60 + baja / 600 * 60, mide = Math.max(th, tv) + Math.min(th, tv) / 2;
  ok(Math.abs(sube - SENDA.desnivel) <= 8 && Math.abs(5 * Math.round(mide / 5) - SENDA.minutosAPie) <= 5, `desnivel rehecho desde la ruta: +${sube.toFixed(0)} m (JSON: +${SENDA.desnivel}); MIDE ${mide.toFixed(0)} min (JSON: ${SENDA.minutosAPie})`);
}
const casa0 = SENDA.casas[0], casa1 = SENDA.casas[1];
ok(hav(R_[0], [casa0.lon, casa0.lat]) < 15 && casa0.kmEnRuta === 0 && casa1.kmEnRuta > 0.4 && casa1.kmEnRuta < 0.9 && casa1.aMetros < 15,
  `la ruta sale a ${hav(R_[0], [casa0.lon, casa0.lat]).toFixed(0)} m de La Laguna y pasa a ${casa1.aMetros} m de La Casina (km ${casa1.kmEnRuta}); entre las dos casas, ${hav([casa0.lon, casa0.lat], [casa1.lon, casa1.lat]).toFixed(0)} m en línea recta`);
ok(casa0.catastro.includes('K00107100QH27D') && casa1.catastro.includes('K00108700QH27D') && casa0.cota > 1200 && casa0.cota < 1250 && casa1.cota > 1200 && casa1.cota < 1260,
  `casas sobre su parcela del Catastro (${casa0.catastro.join('+')}, ${casa1.catastro.join('')}); cotas ${casa0.cota} y ${casa1.cota} m`);
{
  const orilla = SENDA.lago.orilla, fin = R_.at(-1);
  const dAgua = Math.min(...orilla.map((p) => hav(fin, p)));
  ok(hav(fin, [SENDA.destino.lon, SENDA.destino.lat]) < 1 && dAgua < 40 && SENDA.destino.cotaAgua > 1550 && SENDA.destino.cotaAgua < 1580, `la ruta acaba en el destino, a ${dAgua.toFixed(0)} m del agua; el lago a ${SENDA.destino.cotaAgua} m`);
}
ok(H_.length >= 8 && H_[0].tipo === 'casa' && H_[0].km === 0 && H_.at(-1).tipo === 'destino' && Math.abs(H_.at(-1).km - kmEx) < 0.01 && H_.every((h, i) => !i || h.km >= H_[i - 1].km)
  && H_.every((h) => h.nombre && [h.km, h.lat, h.lon, h.cota].every(Number.isFinite)), `${H_.length} hitos en orden: ` + H_.map((h) => `${h.nombre} ${coma(h.km, 2)}`).join(' · '));
ok(H_.filter((h) => h.tipo !== 'casa').every((h) => /^(node|way|relation)\/\d+$/.test(h.osm || '') && h.nombreOsm), 'cada hito (menos las casas, que van por el Catastro) lleva su elemento de OpenStreetMap y su nombre allí');
ok(H_.every((h) => h.tipo === 'casa' || Math.abs(S.en(h.km).cota - h.cota) < 1.5), 'la cota de cada hito es la del perfil en su km');
ok(H_.every((h) => h.tipo === 'casa' || hav([S.en(h.km).lon, S.en(h.km).lat], [h.lon, h.lat]) < 5), 'cada hito está sobre la ruta en su km (< 5 m)');
// el lago y los edificios de la escena
const PB = ESC.alturas.pueblo;
ok(ESC.edificios.length > 100 && ESC.edificios.filter((e) => e.casa === 'La Laguna').length >= 4 && ESC.edificios.filter((e) => e.casa === 'La Casina del Fontán').length >= 3
  && ESC.edificios.every((e) => e.planta.length >= 3 && Number.isFinite(e.suelo) && /^#[0-9a-f]{6}$/.test(e.tejado)), `escena: ${ESC.edificios.length} partes de edificio del Catastro en el pueblo (${ESC.edificios.filter((e) => e.casa).length} de las dos casas), con su suelo y el color de su tejado`);
ok(ESC.lago.nivel === SENDA.destino.cotaAgua && ESC.lago.orilla.length > 50, `el lago de la escena: ${ESC.lago.orilla.length} puntos de orilla a ${ESC.lago.nivel} m`);
{
  const en = (r, x, z) => x >= r.x0 && z >= r.z0 && x <= r.x0 + r.paso * (r.nx - 1) && z <= r.z0 + r.paso * (r.nz - 1);
  const casas = ESC.edificios.filter((e) => e.casa).flatMap((e) => e.planta);
  ok(casas.every((p) => en(PB, p[0], p[1]) && en(ESC.alturas.valle20, p[0], p[1])) && ESC.lago.orilla.every((p) => en(ESC.alturas.valle20, p[0], p[1])), 'las casas caen en el parche del pueblo (4 m) y el lago dentro de la caja del valle');
}
// ficheros: todos los que cita la escena existen y no hay de más
{
  const citados = new Set();
  for (const a of Object.values(ESC.alturas)) citados.add(a.archivo);
  for (const k of ['base', 'pueblo']) { citados.add(ESC.orto[k].alta); citados.add(ESC.orto[k].baja); }
  citados.add(ESC.orto.lejos.archivo); for (const b of ESC.orto.bloques) citados.add(b.archivo);
  citados.add(ESC.plano.curvas); citados.add(ESC.plano.sombra);
  const hay = fs.readdirSync(path.join(RAIZ, 'img/lugar'));
  const faltan = [...citados].filter((f) => !hay.includes(f)), sobran = hay.filter((f) => !citados.has(f));
  ok(!faltan.length && !sobran.length, `img/lugar: ${hay.length} ficheros, todos citados por la escena` + (faltan.length ? ' · FALTAN ' + faltan : '') + (sobran.length ? ' · SOBRAN ' + sobran : ''));
  const kb = (f) => fs.statSync(path.join(RAIZ, 'img/lugar', f)).size / 1024;
  const planoKb = kb(ESC.plano.curvas) + kb(ESC.plano.sombra) + kb(ESC.alturas.valle40.archivo) + (fs.statSync(path.join(RAIZ, 'data/lugar-senda.json')).size + fs.statSync(path.join(RAIZ, 'data/lugar-escena.json')).size) / 1024;
  const threeKb = fs.statSync(path.join(RAIZ, 'vendor/three-0.160.0.module.min.js')).size / 1024;
  const comunKb = threeKb + (fs.statSync(path.join(RAIZ, 'js/lugar/escena.js')).size) / 1024 + kb(ESC.alturas.pueblo.archivo) + kb(ESC.alturas.lejos.archivo) + kb(ESC.orto.lejos.archivo) + kb(ESC.alturas.valle40.archivo);
  const ligeraKb = comunKb + kb(ESC.orto.base.baja) + kb(ESC.orto.pueblo.baja);
  const altaKb = comunKb + kb(ESC.alturas.valle20.archivo) + kb(ESC.orto.base.alta) + kb(ESC.orto.pueblo.alta);
  const bloquesKb = ESC.orto.bloques.reduce((s, b) => s + kb(b.archivo), 0);
  console.log(`       pesos: plan B ${planoKb.toFixed(0)} KB · 3D ligera/móvil ${(ligeraKb / 1024).toFixed(2)} MB · 3D escritorio al enseñarse ${(altaKb / 1024).toFixed(2)} MB, con todos los bloques ${((altaKb + bloquesKb) / 1024).toFixed(2)} MB`);
  ok(planoKb < 420 && ligeraKb < 1800 && altaKb + bloquesKb < 6000, 'pesos dentro de lo que dice el botón (plan B < 420 KB, ligera < 1,8 MB, escritorio < 6 MB)');
}
// los km de Web (si ya los tiene): «Desde casa» y la portada tienen que decir lo mismo que el contador
{
  const f = path.join(RAIZ, 'data/distancias.json');
  if (fs.existsSync(f)) {
    const d = JSON.parse(fs.readFileSync(f, 'utf8')), lago = d.sitios && d.sitios.lago && d.sitios.lago.pie;
    ok(!lago || (lago.km === SENDA.kmTotal && lago.minutos === SENDA.minutosAPie), `«Desde casa» (data/distancias.json de Web) dice el Lago del Valle a pie: ${lago ? lago.km + ' km, ' + lago.minutos + ' min' : '(aún no)'}; aquí: ${SENDA.kmTotal} km, ${SENDA.minutosAPie} min`);
  } else console.log('  --   data/distancias.json de Web aún no existe');
}

if (process.argv.includes('--sin-navegador')) { console.log(`\n${bien} bien, ${fallos} mal`); process.exit(fallos ? 1 : 0); }

/* ---------- navegador: uno solo y que se cierra siempre ---------- */
if (!process.argv.includes('--aunque-haya-otra')) {
  let otras = '';
  try { otras = execSync('powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \\"Name=\'chrome-headless-shell.exe\'\\" | Measure-Object).Count"', { encoding: 'utf8' }).trim(); } catch (e) { otras = '0'; }
  if (+otras > 0) { console.log(`\nHay ${otras} procesos chrome-headless-shell de otra prueba en marcha: espero a que acabe (o --aunque-haya-otra).`); process.exit(2); }
}
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(RAIZ, u);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PUERTO);
const URLP = `http://localhost:${PUERTO}/scripts/lugar-prueba.html`;
const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-webgl', '--disable-gpu'] });
const errDe = (page, lista) => {
  page.on('pageerror', (e) => lista.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') lista.push(m.text()); });
  page.on('requestfailed', (q) => lista.push('falla ' + q.url()));
  page.on('response', (r) => { if (r.status() >= 400) lista.push(r.status() + ' ' + r.url()); });
};
try {
  /* ---------- 3. el respaldo y el plan B ---------- */
  console.log('3. respaldo y plan B (Chromium sin WebGL)');
  {
    const c0 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, javaScriptEnabled: false });
    const p0 = await c0.newPage(); await p0.goto(URLP);
    ok(await p0.locator('[data-modulo="lugar"] .respaldo').isVisible(), 'sin JS se ve el respaldo de Web');
    await c0.close();
  }
  for (const [nombre, vp, movil] of [['escritorio', { width: 1280, height: 800 }, false], ['móvil', { width: 390, height: 844 }, true]]) {
    const ctxB = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: 'reduce', hasTouch: movil, isMobile: movil });
    const page = await ctxB.newPage(); const errores = []; errDe(page, errores);
    const pedidas = []; page.on('request', (q) => pedidas.push(q.url()));
    await page.goto(URLP + '?fecha=2026-12-21&hora=15:30');
    await page.locator('#lugar').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => window.__lugar && document.querySelectorAll('.lugar__lista li').length > 5 && document.querySelector('.lugar__capa--ahora.es-dia'), null, { timeout: 30000 });
    const e = await page.evaluate(() => {
      const vis = (s) => { const x = document.querySelector(s); if (!x) return false; const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== 'hidden'; };
      return {
        est: window.__lugar.estado(), marcas: document.querySelectorAll('.lugar__svg .lugar__marca').length, lista: document.querySelectorAll('.lugar__lista button').length,
        cifras: [...document.querySelectorAll('.lugar__cifras dd')].map((d) => d.textContent), lectura: document.querySelector('.lugar__lectura').textContent,
        mapa: vis('.lugar__mapa') && vis('.lugar__svg') && vis('.lugar__capa--curvas'), perfil: vis('.lugar__perfil svg'), creditos: (document.querySelector('.lugar__creditos') || {}).textContent || '',
        ahora: document.querySelector('.lugar__ahora-txt').textContent, lienzo: [document.querySelector('.lugar__capa--ahora').width, document.querySelector('.lugar__capa--ahora').height],
        boton: !!document.querySelector('.lugar__boton3d'), ancho: document.documentElement.scrollWidth, vw: innerWidth, respaldo: !!document.querySelector('[data-modulo="lugar"] .respaldo'),
        hMapa: document.querySelector('.lugar__mapa').getBoundingClientRect().height, wMapa: document.querySelector('.lugar__mapa').getBoundingClientRect().width,
        fuente: getComputedStyle(document.querySelector('.lugar__marca-txt')).fontSize,
      };
    });
    ok(e.est.modo === 'plano' && e.mapa && e.perfil && !e.respaldo, `${nombre}: monta el plano (motivo: ${e.est.motivo}); mapa ${Math.round(e.wMapa)}×${Math.round(e.hMapa)} px con curvas, senda y perfil`);
    ok(e.marcas === H_.length && e.lista === H_.length && e.cifras.length === 4 && e.cifras[0].startsWith(coma(SENDA.kmTotal)), `${nombre}: ${e.marcas} hitos en el mapa y en la lista; cifras: ${e.cifras.join(' · ')}`);
    ok(e.lectura === U.lectura(S, 0), `${nombre}: la regla empieza en «${e.lectura}»`);
    const rot = await page.evaluate(() => {
      const ts = [...document.querySelectorAll('.lugar__mapa .lugar__marca-txt')].filter((t) => getComputedStyle(t).display !== 'none');
      const bs = ts.map((t) => t.getBoundingClientRect()), m = document.querySelector('.lugar__mapa').getBoundingClientRect(); let choques = 0, fuera = 0;
      for (let i = 0; i < bs.length; i++) { if (bs[i].left < m.left - 1 || bs[i].right > m.right + 1 || bs[i].top < m.top - 1 || bs[i].bottom > m.bottom + 1) fuera++; for (let j = i + 1; j < bs.length; j++) if (!(bs[i].right <= bs[j].left || bs[j].right <= bs[i].left || bs[i].bottom <= bs[j].top || bs[j].bottom <= bs[i].top)) choques++; }
      return { n: ts.length, choques, fuera, grandes: ts.filter((t) => t.closest('.lugar__marca--casa, .lugar__marca--lago')).length, alto: Math.round(Math.min(...bs.map((b) => b.height))) };
    });
    ok(rot.choques === 0 && rot.fuera === 0 && rot.grandes === 3, `${nombre}: ${rot.n} rótulos en el mapa (las dos casas y el lago entre ellos), sin pisarse ni salirse; el más bajo mide ${rot.alto} px`);
    ok(/A las 15:30: el sol está al suroeste, a \d+°/.test(e.ahora) && e.lienzo[0] > 100, `${nombre}: la sombra de ahora (21-dic 15:30) pintada en el plano (${e.lienzo.join('×')} celdas): «${e.ahora.split('.')[0]}.»`);
    ok(/IGN/.test(e.creditos) && /OpenStreetMap/.test(e.creditos) && /Catastro/.test(e.creditos), `${nombre}: créditos a la vista (IGN, OpenStreetMap, Catastro)`);
    ok(e.ancho <= e.vw, `${nombre}: sin scroll horizontal (${e.ancho} ≤ ${e.vw})`);
    ok(!pedidas.some((u) => /three-0\.160|lugar\/escena\.js|orto-|alturas-20|alturas-pueblo|alturas-lejos/.test(u)), `${nombre}: el plan B no pide Three.js ni la escena ni sus imágenes (${pedidas.filter((u) => /img\/lugar/.test(u)).map((u) => u.split('/').pop().split('?')[0]).join(', ')})`);
    // con movimiento reducido no hay botón de 3D; sin WebGL tampoco
    ok(!e.boton, `${nombre}: sin WebGL y con movimiento reducido no se ofrece el 3D`);
    // la regla: al km de cada hito dice su nombre; y el km 3,53 sale en la lista y en el mapa
    const r1 = await page.evaluate((k) => { const r = document.querySelector('.lugar__regla'); r.value = Math.round(k * 100); r.dispatchEvent(new Event('input')); return { t: document.querySelector('.lugar__lectura').textContent, cerca: [...document.querySelectorAll('.lugar__marca.es-cerca')].length, val: r.getAttribute('aria-valuetext') }; }, H_[7].km);
    ok(r1.t === U.lectura(S, H_[7].km) && r1.t.includes(H_[7].nombre) && r1.cerca >= 1 && r1.val === r1.t, `${nombre}: regla al km ${coma(H_[7].km, 2)} → «${r1.t}» y su marca resaltada`);
    const r2 = await page.evaluate(() => { document.querySelectorAll('.lugar__hito-btn')[3].click(); return document.querySelector('.lugar__lectura').textContent; });
    ok(r2 === U.lectura(S, H_[3].km), `${nombre}: el botón de la lista lleva a su hito («${r2}»)`);
    // con teclado: la regla responde a las flechas
    await page.focus('.lugar__regla'); await page.keyboard.press('Home'); await page.keyboard.press('ArrowRight');
    ok((await page.locator('.lugar__lectura').textContent()).startsWith('km 0,0'), `${nombre}: la regla se mueve con el teclado`);
    if (movil) ok(e.fuente && parseFloat(e.fuente) >= 200, `${nombre}: los rótulos del mapa se agrandan en pantalla estrecha (${e.fuente} en unidades del plano)`);
    ok(errores.length === 0, `${nombre}: sin errores de carga ni de consola` + (errores.length ? ': ' + errores.slice(0, 4).join(' | ') : ''));
    const rep = await page.evaluate(() => { window.__lugar.destruir(); return { resp: !!document.querySelector('[data-modulo="lugar"] .respaldo'), mod: !!document.querySelector('.lugar-mod') }; });
    ok(rep.resp && !rep.mod, `${nombre}: destruir() repone el respaldo`);
    await ctxB.close();
  }
  // de noche: el plano se oscurece entero
  {
    const ctxN = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const pn = await ctxN.newPage(); await pn.goto(URLP + '?fecha=2026-12-21&hora=23:00');
    await pn.locator('#lugar').scrollIntoViewIfNeeded();
    await pn.waitForFunction(() => document.querySelector('.lugar__capa--ahora.es-noche'), null, { timeout: 20000 });
    ok(/de noche/.test(await pn.locator('.lugar__ahora-txt').textContent()), 'de noche (21-dic 23:00) el plano lleva el velo de la noche y lo dice');
    await ctxN.close();
  }

  /* ---------- 4. la escena 3D con un WebGLRenderer falso (no pinta) ---------- */
  console.log('4. escena 3D con renderizador falso (no pinta)');
  const ENVOLTORIO = `import * as T from '/vendor/three-0.160.0.module.min.js?real';
export * from '/vendor/three-0.160.0.module.min.js?real';
export class WebGLRenderer {
  constructor(o) { this.domElement = o.canvas; this.outputColorSpace = 'srgb'; this.capabilities = { getMaxAnisotropy: () => 8 }; this.info = { render: { triangles: 0, calls: 0 } };
    this._pr = 1; this._rt = null; this.state = { buffers: { depth: { setMask() {} } } }; window.__pintadas = 0; }
  setPixelRatio(v) { this._pr = v; } getPixelRatio() { return this._pr; } setSize() {} setClearColor() {} initTexture() {} compile() {} clear() {}
  setRenderTarget(t) { this._rt = t; } getRenderTarget() { return this._rt; }
  render(esc, cam) {
    window.__pintadas++; let tri = 0, calls = 0;
    esc.updateMatrixWorld();
    esc.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite) && o.visible && o.geometry) { calls++; const g = o.geometry; let n = g.index ? g.index.count : g.attributes.position.count;
      if (g.drawRange && Number.isFinite(g.drawRange.count)) n = Math.min(n, g.drawRange.count); tri += n / 3 * (o.isInstancedMesh ? o.count : 1);
      for (const k of ['position', 'normal', 'uv', 'color']) { const pa = g.attributes[k] && g.attributes[k].array; if (pa && !window.__nan) { for (let i = 0; i < pa.length; i += 37) if (!Number.isFinite(pa[i])) { window.__nan = (o.name || o.type) + ' ' + k + ' ' + i; break; } } }
      if (g.index && !window.__nan) { const ia = g.index.array, np = g.attributes.position.count; for (let i = 0; i < ia.length; i += 29) if (!(ia[i] < np)) { window.__nan = (o.name || o.type) + ' índice fuera ' + i; break; } }
      if (o.isInstancedMesh && !window.__nan) { const a = o.instanceMatrix.array; for (let i = 0; i < o.count * 16; i += 13) if (!Number.isFinite(a[i])) { window.__nan = 'instancias ' + i; break; } } } });
    this.info.render.triangles = tri; this.info.render.calls = calls;
    if (![cam.position.x, cam.position.y, cam.position.z, cam.quaternion.x, cam.quaternion.w].every(Number.isFinite)) throw new Error('cámara con NaN');
  }
  dispose() {}
}`;
  const fuerza3d = async (ctx) => {
    await ctx.route((u) => u.pathname.endsWith('/vendor/three-0.160.0.module.min.js') && !u.search.includes('real'), (q) => q.fulfill({ status: 200, contentType: 'text/javascript', body: ENVOLTORIO }));
  };
  const abrir3d = async (ctx, query) => {
    const page = await ctx.newPage(); const errores = []; errDe(page, errores);
    await page.goto(URLP + '?lugar=3d&' + query);
    await page.locator('#lugar').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__pintadas > 0 && window.__lugar.estado().t3.luz, null, { timeout: 90000 });
    return { page, errores };
  };
  const irKm = async (page, km) => {
    await page.evaluate((km) => window.__lugar.irA(km), km);
    await page.waitForFunction((km) => { const t = window.__lugar.estado().t3; return t && Math.abs(t.km - km) < 0.004; }, km, { timeout: 20000 });
    await page.waitForTimeout(80);
  };
  const irP = async (page, pp) => {
    await page.evaluate((pp) => { const pista = document.querySelector('.lugar__pista'), e = document.querySelector('.lugar__escenario'); scrollTo(0, pista.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(e).top) + pp * (pista.offsetHeight - e.offsetHeight) + 1); }, pp);
    await page.waitForFunction((pp) => { const t = window.__lugar.estado().t3; return t && Math.abs(t.p - pp) < 0.002; }, pp, { timeout: 20000 });
    await page.waitForTimeout(80);
  };
  const leer = (page) => page.evaluate(() => ({ km: document.querySelector('.lugar__km-n').textContent, cota: document.querySelector('.lugar__cota-n').textContent, donde: document.querySelector('.lugar__donde').textContent,
    rot: [...document.querySelectorAll('.lugar__hito.es-visible')].map((b) => b.textContent), t: window.__lugar.estado().t3, nan: window.__nan || null,
    barra: +document.querySelector('.lugar__barra-hecha').getAttribute('x2') }));
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await fuerza3d(ctx3);
  const { page, errores } = await abrir3d(ctx3, 'fecha=2026-06-21&hora=13:30');
  const e0 = await page.evaluate(() => ({ est: window.__lugar.estado(), sticky: getComputedStyle(document.querySelector('.lugar__escenario')).position, pista: document.querySelector('.lugar__pista').offsetHeight / innerHeight,
    espera: getComputedStyle(document.querySelector('.lugar__espera') || document.body).display, cielo: document.querySelector('.lugar__cielo').textContent, barra: document.querySelectorAll('.lugar__barra-hitos button').length }));
  const t0 = e0.est.t3;
  ok(e0.est.modo === '3d' && e0.sticky === 'sticky' && e0.pista > 4, `modo 3D montado; el escenario se pega en una pista de ${e0.pista.toFixed(1)} pantallas`);
  console.log(`       triángulos ${Math.round(t0.triangulos)} · llamadas ${t0.llamadas} · teselas ${t0.teselas} (${t0.conBloque} con ortofoto de detalle) · malla ${t0.malla} m · edificios ${t0.edificios} · calidad ${t0.calidad}`);
  ok(t0.triangulos > 150000 && t0.triangulos < 900000 && t0.llamadas < 160 && t0.malla === 20, 'triángulos y llamadas de dibujo en un rango razonable; malla del valle a 20 m');
  ok(!(await page.evaluate(() => window.__nan)), 'ninguna geometría, índice ni instancia con NaN o fuera de rango');
  ok(t0.casas.includes('La Laguna') && t0.casas.includes('La Casina del Fontán'), 'las dos casas construidas sobre su planta');
  ok(/^A las 13:30: el sol está al (sur|sureste|suroeste), a 6\d°/.test(e0.cielo) && t0.sombraMedia > 0.85, `21-jun 13:30: ${e0.cielo} Valle al sol: ${(t0.sombraMedia * 100).toFixed(0)} %`);
  ok(e0.barra === H_.length, `la barra lleva los ${e0.barra} hitos como botones`);
  await irP(page, 0);
  const q0 = await leer(page);
  ok(q0.km === '0,0' && q0.donde.startsWith('La Laguna') && q0.rot.includes('La Laguna') && q0.t.hCam > 2 && q0.t.hCam < 15, `p = 0: km ${q0.km}, «${q0.donde}», rótulos: ${q0.rot.join(' · ')}; la cámara delante de la fachada, a ${q0.t.hCam.toFixed(1)} m del suelo`);
  // los km del contador son los del JSON, hito a hito
  let hMin = 1e9, hMax = 0;
  for (const h of H_.slice(1, -1)) {
    await irKm(page, h.km);
    const q = await leer(page);
    hMin = Math.min(hMin, q.t.hCam); hMax = Math.max(hMax, q.t.hCam);
    // el contador dice el km y la cota del JSON en el km en que está la cámara (que irA deja a menos de 4 m del hito)
    const pt = S.en(q.t.km), dMarca = Math.hypot(q.t.marca[0] - (pt.lon - ESC.origen.lon) * ESC.origen.kx, q.t.marca[2] - (ESC.origen.lat - pt.lat) * ESC.origen.kz);
    const fallo = [q.km !== coma(q.t.km) && 'km', Math.abs(q.t.km - h.km) > 0.005 && 'lejos del hito', q.cota !== miles(pt.cota) && 'cota ' + miles(pt.cota), !q.donde.includes(h.nombre) && 'hito',
      dMarca > 8 && 'marca a ' + dMarca.toFixed(1) + ' m', Math.abs(q.barra - q.t.km / S.total * 1000) > 2 && 'barra'].filter(Boolean);
    ok(!fallo.length, `km ${q.km} · ${q.cota} m · «${q.donde}» · rótulos: ${q.rot.join(' · ') || '(ninguno)'} · cámara a ${q.t.hCam.toFixed(0)} m` + (fallo.length ? ' · FALLA: ' + fallo.join(', ') : ''));
  }
  await irP(page, 1);
  const qf = await leer(page);
  ok(qf.km === coma(SENDA.kmTotal) && /Lago del Valle/.test(qf.donde) && qf.t.reflejo && qf.t.hCam < 40, `p = 1: km ${qf.km} (kmTotal ${SENDA.kmTotal}), «${qf.donde}»; el lago a la vista con su reflejo; cámara a ${qf.t.hCam.toFixed(0)} m sobre el agua/orilla`);
  ok(hMin > 15 && hMax < 600 && qf.t.bloques >= 6, `en el valle la cámara va entre ${hMin.toFixed(0)} y ${hMax.toFixed(0)} m sobre el suelo; ${qf.t.bloques} bloques de ortofoto de detalle cargados por el camino`);
  // «Saltar el recorrido» con el teclado
  await irP(page, 0.4);
  const salto = await page.evaluate(() => { const b = document.querySelector('.lugar__saltar'); b.focus(); const foco = document.activeElement === b; b.click(); const r = document.querySelector('.lugar__pista').getBoundingClientRect(); return { foco, abajo: r.bottom, vh: innerHeight }; });
  ok(salto.foco && salto.abajo < salto.vh * 0.3, `«Saltar el recorrido» (con teclado) deja el final de la pista a ${Math.round(salto.abajo)} px del borde de arriba`);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
  const fuera = await page.evaluate(() => { const a = window.__pintadas; return new Promise((z) => setTimeout(() => z(window.__pintadas - a), 700)); });
  ok(fuera === 0, `fuera de pantalla no pinta (${fuera} fotogramas en 0,7 s)`);
  await page.evaluate(() => document.querySelector('.lugar__verplano').click());
  const pl = await page.evaluate(() => ({ modo: window.__lugar.estado().modo, boton: !!document.querySelector('.lugar__boton3d'), lienzo: !!document.querySelector('canvas.lugar__lienzo'), lista: document.querySelectorAll('.lugar__lista li').length }));
  ok(pl.modo === 'plano' && pl.boton && !pl.lienzo && pl.lista === H_.length, '«Ver el plano» vuelve al plan B (sin lienzo) y ofrece volver al 3D');
  const rep = await page.evaluate(() => { window.__lugar.destruir(); return !!document.querySelector('[data-modulo="lugar"] .respaldo') && !document.querySelector('.lugar-mod'); });
  ok(rep, 'destruir() repone el respaldo');
  ok(errores.length === 0, 'sin errores en consola ni de carga' + (errores.length ? ': ' + errores.slice(0, 4).join(' | ') : ''));
  await page.close();
  // la tarde de diciembre: el valle casi entero en sombra
  {
    const { page: pd, errores: ed } = await abrir3d(ctx3, 'fecha=2026-12-21&hora=17:00');
    const t = (await pd.evaluate(() => window.__lugar.estado().t3));
    ok(t.sombraMedia < 0.5 && t.sol.altura > 3 && t.sol.altura < 10, `21-dic 17:00: sol a ${t.sol.altura.toFixed(1)}° al ${t.sol.azimut.toFixed(0)}°; al sol queda el ${(t.sombraMedia * 100).toFixed(0)} % del valle (el 21-jun a mediodía, ${(t0.sombraMedia * 100).toFixed(0)} %)`);
    ok(ed.length === 0, 'sin errores' + (ed.length ? ': ' + ed.join(' | ') : ''));
    await pd.close();
  }
  // ?ligera: malla a 40 m, ortofotos pequeñas, sin bloques
  {
    const pedidas = [];
    const pg = await ctx3.newPage(); const eg = []; errDe(pg, eg); pg.on('request', (q) => { if (/img\/lugar\//.test(q.url())) pedidas.push(q.url().split('/').pop().split('?')[0]); });
    await pg.goto(URLP + '?lugar=3d&ligera'); await pg.locator('#lugar').scrollIntoViewIfNeeded();
    await pg.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__lugar.estado().t3.luz, null, { timeout: 90000 }).catch((e) => { console.log('   ', eg.join(' | ')); throw e; });
    await irP(pg, 0.6);
    const t = await pg.evaluate(() => window.__lugar.estado().t3);
    ok(t.malla === 40 && t.calidad === 1 && t.bloques === 0 && !pedidas.some((a) => /-2048|orto-b\d|alturas-20/.test(a)) && t.triangulos < t0.triangulos * 0.6,
      `?ligera: malla a ${t.malla} m, calidad ${t.calidad}, ${Math.round(t.triangulos)} triángulos, sin bloques ni ortofotos grandes (${[...new Set(pedidas)].length} ficheros)`);
    await pg.close();
  }
  await ctx3.close();

  // el móvil: plan B con botón y sin Three.js; al pulsar, monta el 3D ligero
  {
    const ctxM = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
    await fuerza3d(ctxM);
    let pidioThree = false; const pedidas = [];
    const pm = await ctxM.newPage(); const erroresM = []; errDe(pm, erroresM);
    pm.on('request', (q) => { if (/three-0\.160|lugar\/escena\.js/.test(q.url())) pidioThree = true; if (/img\/lugar\//.test(q.url())) pedidas.push(q.url().split('/').pop().split('?')[0]); });
    await pm.goto(URLP + '?lugar=3d');
    await pm.locator('#lugar').scrollIntoViewIfNeeded();
    await pm.waitForFunction(() => window.__lugar && document.querySelectorAll('.lugar__lista li').length > 5);
    const m0 = await pm.evaluate(() => ({ modo: window.__lugar.estado().modo, boton: (document.querySelector('.lugar__boton3d') || {}).textContent, ancho: document.documentElement.scrollWidth, alto: document.querySelector('.lugar__boton3d').getBoundingClientRect().height }));
    ok(m0.modo === 'plano' && /Ver el recorrido en 3D/.test(m0.boton || '') && m0.alto >= 44 && !pidioThree && !pedidas.some((a) => /orto-|alturas-(20|pueblo|lejos)/.test(a)) && m0.ancho <= 390,
      `móvil: plan B con el botón «${m0.boton}» (${Math.round(m0.alto)} px de alto), sin pedir Three.js ni la escena; sin scroll horizontal`);
    await pm.evaluate(() => document.querySelector('.lugar__boton3d').click());
    await pm.waitForFunction(() => window.__lugar.estado().t3 && window.__pintadas > 0 && window.__lugar.estado().t3.luz, null, { timeout: 90000 });
    const m1 = await pm.evaluate(() => ({ est: window.__lugar.estado(), ancho: document.documentElement.scrollWidth, nan: window.__nan || null }));
    ok(m1.est.modo === '3d' && m1.ancho <= 390 && !m1.nan && m1.est.t3.malla === 40, `al pulsar monta el 3D ligero (malla ${m1.est.t3.malla} m, ${Math.round(m1.est.t3.triangulos)} triángulos), sin scroll horizontal`);
    ok(!pedidas.some((a) => /-2048|orto-b\d|alturas-20/.test(a)), 'el móvil pide solo las ortofotos pequeñas: ' + [...new Set(pedidas)].join(', '));
    ok(erroresM.length === 0, 'móvil sin errores' + (erroresM.length ? ': ' + erroresM.join(' | ') : ''));
    await ctxM.close();
  }

  /* ---------- 5. Three.js de verdad contra un contexto WebGL DE PEGA ---------- */
  console.log('5. Three.js real contra un contexto WebGL de pega (sin GPU, no pinta)');
  const ENVOLTORIO2 = `import * as T from '/vendor/three-0.160.0.module.min.js?real';
export * from '/vendor/three-0.160.0.module.min.js?real';
function pega(canvas) {
  if (typeof window.WebGL2RenderingContext === 'undefined') window.WebGL2RenderingContext = class WebGL2RenderingContext {};
  const C = window.WebGL2RenderingContext.prototype;
  window.__fuentes = []; window.__gl = { dibujos: 0, programas: 0, texturas: 0, fbo: 0 };
  const num = { 34930: 16, 35660: 16, 35661: 32, 3379: 8192, 34076: 8192, 34921: 16, 36347: 4096, 36348: 30, 36349: 1024, 36183: 4, 34024: 8192, 32883: 2048, 35071: 2048, 34852: 8, 36063: 8 };
  const f = {
    getContextAttributes: () => ({ alpha: false, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false }),
    getParameter: (p) => p === 7938 ? 'WebGL 2.0 (de pega)' : p === 35724 ? 'WebGL GLSL ES 3.00 (de pega)' : (p === 3088 || p === 2978) ? new Int32Array([0, 0, 300, 150]) : p === 3386 ? new Int32Array([8192, 8192]) : (num[p] || 0),
    getExtension: () => null, getSupportedExtensions: () => [], getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    createShader: (t) => ({ tipo: t }), shaderSource: (sh, src) => { sh.src = src; window.__fuentes.push({ tipo: sh.tipo === 35633 ? 'vert' : 'frag', src }); },
    createProgram: () => { window.__gl.programas++; return {}; }, createTexture: () => { window.__gl.texturas++; return {}; }, createFramebuffer: () => { window.__gl.fbo++; return {}; },
    getShaderParameter: () => true, getProgramParameter: (pr, p) => (p === 35714 || p === 35715 ? true : 0), getShaderInfoLog: () => '', getProgramInfoLog: () => '',
    getUniformLocation: () => null, getAttribLocation: () => -1, getActiveUniform: () => null, getActiveAttrib: () => null,
    checkFramebufferStatus: () => 36053, getError: () => 0, isContextLost: () => false,
    drawArrays: () => { window.__gl.dibujos++; }, drawElements: () => { window.__gl.dibujos++; }, drawArraysInstanced: () => { window.__gl.dibujos++; }, drawElementsInstanced: () => { window.__gl.dibujos++; },
  };
  const propios = { constructor: { name: 'WebGL2RenderingContext' }, canvas, drawingBufferWidth: 300, drawingBufferHeight: 150, drawingBufferColorSpace: 'srgb', unpackColorSpace: 'srgb' };
  return new Proxy(propios, {
    get(t, k) { if (Object.hasOwn(t, k)) return t[k]; if (Object.hasOwn(f, k)) return f[k]; if (typeof k === 'string' && typeof C[k] === 'number') return C[k];
      if (typeof k !== 'string') return undefined; return /^create/.test(k) ? () => ({}) : () => undefined; },
    set(t, k, v) { t[k] = v; return true; },
  });
}
export class WebGLRenderer extends T.WebGLRenderer {
  constructor(o) { super(Object.assign({}, o, { context: pega(o.canvas) })); window.__pintadas = 0; const r = this.render.bind(this); this.render = (e, c) => { window.__pintadas++; return r(e, c); }; }
}`;
  const ctx5 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await ctx5.route((u) => u.pathname.endsWith('/vendor/three-0.160.0.module.min.js') && !u.search.includes('real'), (q) => q.fulfill({ status: 200, contentType: 'text/javascript', body: ENVOLTORIO2 }));
  const p5 = await ctx5.newPage();
  const err5 = []; errDe(p5, err5);
  const avisos5 = []; p5.on('console', (m) => { if (/THREE\./.test(m.text())) avisos5.push(m.text().slice(0, 300)); });
  await p5.goto(URLP + '?lugar=3d&fecha=2026-11-26&hora=11:00');
  await p5.locator('#lugar').scrollIntoViewIfNeeded();
  await p5.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__pintadas > 1 && window.__lugar.estado().t3.luz, null, { timeout: 90000 });
  await irP(p5, 0.5); await irP(p5, 0.995);
  const g5 = await p5.evaluate(() => ({ gl: window.__gl, fuentes: window.__fuentes, t: window.__lugar.estado().t3 }));
  const dirSh = path.join(RAIZ, 'ref/raw/lugar-cache/shaders'); fs.rmSync(dirSh, { recursive: true, force: true }); fs.mkdirSync(dirSh, { recursive: true });
  const unicos = [...new Map(g5.fuentes.map((x) => [x.tipo + x.src, x])).values()];
  unicos.forEach((x, i) => fs.writeFileSync(path.join(dirSh, String(i).padStart(2, '0') + '-' + ((/#define SHADER_NAME (\w+)/.exec(x.src) || [])[1] || 'x') + '.' + x.tipo), x.src));
  ok(g5.gl.programas >= 5 && g5.gl.dibujos > 50 && unicos.length >= 8 && g5.gl.fbo >= 1 && g5.t.reflejo, `el WebGLRenderer de verdad recorre la escena sin errores: ${g5.gl.programas} programas, ${unicos.length} shaders distintos, ${g5.gl.dibujos} llamadas de dibujo (a la nada), ${g5.gl.fbo} framebuffer (el reflejo del lago)`);
  const lint = (src) => {
    const sinCom = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    const c = (a, b) => sinCom.split(a).length - sinCom.split(b).length, mal = [];
    if (c('{', '}')) mal.push('llaves'); if (c('(', ')')) mal.push('paréntesis'); if (c('[', ']')) mal.push('corchetes');
    if (/#include/.test(sinCom)) mal.push('#include sin resolver');
    if (!/^#version 300 es/.test(src)) mal.push('sin #version 300 es');
    const ifs = (sinCom.match(/^\s*#\s*if(def|ndef)?\b/gm) || []).length, endifs = (sinCom.match(/^\s*#\s*endif\b/gm) || []).length; if (ifs !== endifs) mal.push('#if/#endif');
    return mal;
  };
  const malos = unicos.map((x) => lint(x.src)).filter((m) => m.length);
  const fAgua = unicos.find((x) => x.tipo === 'frag' && /tReflejo/.test(x.src)), vAgua = unicos.find((x) => x.tipo === 'vert' && /matTex/.test(x.src));
  ok(malos.length === 0 && fAgua && vAgua && /#define texture2DProj textureProj/.test(fAgua.src) && /linearToOutputTexel/.test(fAgua.src) && /pc_fragColor|gl_FragColor/.test(fAgua.src),
    'el shader del agua (texto final, SIN compilar): cabecera #version 300 es, texture2DProj definido, salida en sRGB (colorspace_fragment), sin #include; llaves, paréntesis y #if cuadran en los ' + unicos.length + ' shaders' + (malos.length ? ' · MAL: ' + JSON.stringify(malos) : ''));
  ok(avisos5.length === 0 && err5.length === 0, 'Three.js no avisa de nada (texturas, materiales, uniformes)' + (avisos5.length + err5.length ? ': ' + avisos5.concat(err5).slice(0, 4).join(' | ') : ''));
  await p5.evaluate(() => window.__lugar.destruir());
  await ctx5.close();
} finally {
  await browser.close();
  srv.close();
}
console.log(`\n${bien} bien, ${fallos} mal`);
process.exit(fallos ? 1 : 0);
