/* Verificación de la web de La Laguna Somiedo (Playwright, UN navegador, ventanas pequeñas, escala 1).
   Uso: node verificar.mjs            (puerto 8993, o el de la variable PUERTO; todo)
        node verificar.mjs 3 7        (solo esos bloques, para depurar)
   Sin capturas: lo que hay que mirar a ojo va en el README. El 3D NO se pinta: el navegador arranca con
   --disable-3d-apis, la página se abre con ?sin-webgl y js/lugar.js, js/lugar/, css/lugar.css y vendor/ se sirven VACÍOS
   (del 3D solo se comprueba que existe su contenedor y que el respaldo se ve). Google Maps se sirve falso y cualquier otra
   petición a terceros se corta y se apunta: no se hace ninguna petición de verdad fuera, y menos a la web de la casa.
   Todo va con movimiento reducido salvo el bloque 13, una vez y al final. Mide comportamiento, no aspecto.
   Hay una comprobación por cada punto de la lista de trampas que aplica (memoria feedback_checklist_web_desde_cero): el
   número va entre corchetes, p. ej. [4] cookies. */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = +process.env.PUERTO || 8993;
const SOLO = process.argv.slice(2).map(Number).filter(Boolean);
const toca = (n) => !SOLO.length || SOLO.includes(n);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2' };
const VACIOS = new Set(['/js/lugar.js', '/css/lugar.css']);
const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  if (VACIOS.has(p) || p.startsWith('/vendor/') || p.startsWith('/js/lugar/')) { res.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'text/plain' }); res.end(''); return; }
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
servidor.on('error', (e) => { console.error(`El puerto ${PUERTO} está ocupado (¿otra sesión?): ${e.message}`); process.exit(2); });
await new Promise((r) => servidor.listen(PUERTO, r));
const BASE = `http://localhost:${PUERTO}/`;
const PAG = BASE + 'index.html?sin-webgl';
const HOY = '2026-11-26';

const fallos = [];
let nOk = 0;
const comprobar = (cond, m, detalle) => { if (cond) { nOk++; console.log('  ok     ' + m); } else { fallos.push(m); console.log('  FALLO  ' + m + (detalle !== undefined ? ' → ' + JSON.stringify(detalle).slice(0, 700) : '')); } };
const nota = (m) => console.log('  ·      ' + m);
const LLAVE = 'laguna-cookies';
const sinCookies = `try { localStorage.setItem('${LLAVE}', 'si'); } catch (e) {}`;
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(leer(f));
const textoDe = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const D = json('data/laguna.json');
const SENDA = json('data/lugar-senda.json');
const DIST = json('data/distancias.json');
const DISPO = json('data/disponibilidad.json');
const SEND = json('data/senderos.json');
const RUTAS = json('ref/raw/rutas.json');
const FOT = json('img/fotos/fotos.json');
const kmTxt = (v) => (v < 30 ? (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '') : String(Math.round(v)));
const tiempoTxt = (m) => (m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : m + ' min');
const KM = kmTxt(SENDA.kmTotal);

/* ================= 1. archivos (sin navegador) ================= */
if (toca(1)) {
  console.log('\n1. Archivos, textos, fotos y contrato');
  const htmls = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.html') && !f.endsWith('.src.html'));
  comprobar(['index.html', '404.html', 'aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html'].every((f) => htmls.includes(f)), 'están la página, el 404 y las cuatro legales');
  for (const f of htmls) {
    const s = leer(f);
    comprobar(/^<!DOCTYPE html>\s*<html lang="es">\s*<head>\s*<meta charset="utf-8">\s*<meta name="robots" content="noindex, nofollow">/.test(s), `${f}: charset lo primero, noindex, nofollow detrás y lang="es"`);
    const ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const rep = ids.filter((x, i) => ids.indexOf(x) !== i);
    comprobar(rep.length === 0 && !/<!--parte:/.test(s) && !/\{\{[A-Z_]+\}\}/.test(s) && !/<!--[a-z-]+-->/.test(s), `${f}: sin ids repetidos y con todas las partes puestas`, [...new Set(rep)]);
  }
  comprobar(['.nojekyll', 'manifest.json', 'img/og.jpg', 'marca/favicon.svg', 'marca/favicon-32.png', 'marca/apple-touch-icon.png', 'marca/icono-512.png', 'marca/montana.svg', 'img/relieve/somiedo.svg', 'img/relieve/asturias.svg', 'css/fuentes.css'].every(existe), 'están .nojekyll, manifest, og, favicons, relieve del mapa y las letras');
  const html = leer('index.html');
  const rutas = new Set();
  for (const m of html.matchAll(/(src|srcset|href)="([^"]+)"/g)) for (const parte of (/srcset/.test(m[1]) ? m[2].split(',') : [m[2]])) {
    const r = parte.trim().split(/\s+/)[0].split('?')[0];
    if (r && r !== './' && !/^(https?:|mailto:|tel:|#|data:)/.test(r)) rutas.add(r);
  }
  const faltan = [...rutas].filter((r) => !existe(r) && !/^(css\/lugar\.css|js\/lugar\.js)$/.test(r));
  comprobar(faltan.length === 0, `index.html: existen los ${rutas.size} archivos que enlaza`, faltan);
  const fuentesCss = leer('css/fuentes.css');
  comprobar([...fuentesCss.matchAll(/url\(\.\.\/(fuentes\/[^)]+)\)/g)].every((m) => existe(m[1])) && !/fonts\.(googleapis|gstatic)\.com/.test(html + fuentesCss + leer('css/base.css')), 'las letras van autoalojadas (Italiana y Urbanist): ninguna llamada a Google Fonts');
  // FOTOS: la regla dura del encargo
  const PROHIBIDAS = /Bono|bonos-|Bonos-Regalo|visa_master|woocommerce-placeholder|Logo-Bizum|Foto_|Oso|vacas|Diseno-sin-titulo|Videos-Footer|Romantica\.jpeg|Slowlife\.jpeg|A6DDA537/i;
  comprobar(FOT.every((f) => !PROHIBIDAS.test(f.origen)), 'fotos: ningún cartel de bono, precio, logo de pago, placeholder ni paisaje Foto_* de autoría dudosa', FOT.filter((f) => PROHIBIDAS.test(f.origen)).map((f) => f.origen));
  const faltanF = []; for (const f of FOT) for (const w of f.anchos) for (const e of ['webp', 'jpg', ...(f.avif ? ['avif'] : [])]) if (!existe(`img/fotos/${f.nombre}-${w}.${e}`)) faltanF.push(`${f.nombre}-${w}.${e}`);
  comprobar(faltanF.length === 0 && FOT.every((f) => f.anchos.every((w) => w <= f.ancho)) && FOT.filter((f) => f.avif).length === FOT.length, `las ${FOT.length} fotos existen en AVIF, WebP y JPG a 800 y 1600 (o su ancho real): ninguna ampliada`, faltanF.slice(0, 5));
  const APTOS = D.apartamentos.map((a) => a.id);
  comprobar(APTOS.every((id) => FOT.filter((f) => f.apto === id).length >= 4 && new Set(FOT.filter((f) => f.apto === id).map((f) => f.estancia)).size >= 3), 'cada apartamento tiene su galería por estancias (al menos 4 fotos y 3 estancias)');
  const pages = leer('ref/raw/pages.json');
  const NOMBRE_FICHERO = { laguna: /^La-Laguna/, forno: /^El-Forno/, bogadeiro: /^El-Bogadeiro/, rueda: /^La-Rueda/, regueiro: /^El-Regeiro/ };
  const enSuPagina = (f) => { const base = f.origen.replace(/-scaled(?=\.)/, '').replace(/\.(jpe?g|png)$/i, ''); return pages.includes(base) || (NOMBRE_FICHERO[f.apto] && NOMBRE_FICHERO[f.apto].test(f.origen)); };
  comprobar(FOT.filter((f) => APTOS.includes(f.apto)).every(enSuPagina), 'cada foto de un apartamento es suya según su web: sale bajo su nombre en «Aptos.» o el fichero lleva su nombre', FOT.filter((f) => APTOS.includes(f.apto) && !enSuPagina(f)).map((f) => f.origen));
  // TEXTOS
  const texto = textoDe(html);
  const alts = [...html.matchAll(/(?:alt|aria-label|title)="([^"]*)"/g)].map((m) => m[1]).join(' ');
  const cadenas = ['js/portada.js', 'js/distancias.js', 'js/reserva.js', 'js/main.js', 'js/cielo.js'].map((f) => leer(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')).join('');
  comprobar(!/[—–]/.test(texto + alts) && !/[—–]/.test(cadenas), 'ni una raya (— ni –) en el texto, los alt, las etiquetas ni los textos de los módulos');
  comprobar(!/TODO|\[PENDIENTE\]/.test(texto) && !/lorem ipsum/i.test(texto), 'sin TODO ni texto de relleno');
  comprobar(/622 120 161/.test(texto) && /info@lalagunasomiedo\.com/.test(texto) && /33840 Somiedo/.test(texto) && /71657498D/.test(texto), 'contacto, dirección y NIF de DATOS');
  comprobar(!/wa\.me|whatsapp\.com/i.test(html) && !/Dany Williams/.test(html), 'sin WhatsApp (su número está por confirmar) y sin el «Dany Williams» de su plugin');
  comprobar(/Registro de turismo: por confirmar/.test(texto), 'el registro de turismo sale como «por confirmar»');
  comprobar(!/\b(1|una)( sola| única)? reseñ/i.test(texto) && !/\d+ reseñas|\d+ opiniones|estrellas|[0-9],[0-9] de 5|\b(8|9|10)\.0\b/i.test(texto) && !/aggregateRating|"review"/i.test(html) && !/Booking|Google/.test(texto.match(/Libro de visitas[\s\S]*?Elige fechas/)[0]), '[res] libro de visitas: sin nota, sin recuento, sin plataformas y sin datos estructurados de reseñas');
  const raw = leer('ref/raw/pages.json').replace(/\\u00e1/g, 'á');
  comprobar(D.libro.length === 9 && !/colch[oó]n/i.test(texto) && D.libro.every((r) => html.includes(r.firma) && html.includes(r.fecha)), 'nueve notas de su web, con nombre y fecha; la del colchón, fuera');
  comprobar((html.match(/class="ficha"/g) || []).length === 8 && D.apartamentos.every((a) => html.includes(`id="apto-${a.id}"`)), 'las ocho fichas, una por apartamento');
  comprobar((html.match(/<span class="pc">por confirmar<\/span>/g) || []).length >= 8, 'las plazas de los ocho van marcadas «por confirmar»');
  comprobar(/data-rasgos="perro[^"]*"/.test(html.match(/id="apto-bogadeiro"[^>]*>/)[0]) && (html.match(/data-rasgos="[^"]*\bperro\b/g) || []).length === 1, 'solo El Bogadeiro admite perro');
  const fichaDe = (id) => html.slice(html.indexOf(`id="apto-${id}"`), html.indexOf('</article>', html.indexOf(`id="apto-${id}"`)));
  comprobar(!/chimenea/i.test(fichaDe('forno')) && /Chimenea de pellets/.test(fichaDe('cabano')) && /Chimenea de leña/.test(fichaDe('laguna')), 'El Forno no dice chimenea (su web no la cita), El Cabano la tiene de pellets y La Laguna de leña');
  comprobar(!/<iframe/.test(html), 'ningún iframe en el HTML (el mapa se crea al pedirlo)');
  comprobar(/<b class="cifra">38<\/b>|<span class="cifra">38<\/span> °C/.test(html) && /<b class="cifra">45<\/b> € la pareja/.test(html) && /<b class="cifra">55<\/b> € la pareja/.test(html) && /Fuera de servicio en julio y agosto/.test(texto) && /11:00 a 12:00/.test(texto) && /16:00 a 17:00/.test(texto) && /21:00 a 22:00/.test(texto), 'jacuzzi: 38 °C, 45 y 55 €, los tres turnos y cerrado en julio y agosto');
  comprobar(/<b class="cifra">19,50<\/b> €/.test(html) && /<b class="cifra">39<\/b> €/.test(html) && /<b class="cifra">30<\/b> €/.test(html) && /<b class="cifra">12<\/b> €/.test(html) && /<b class="cifra">15<\/b> €/.test(html) && /Tablita de jamón serrano/.test(texto), 'extras con sus precios (19,50 · 39 · 30 · 12 · 15 €) y lo que lleva la cesta');
  const italianaConEuro = [...html.matchAll(/class="(?:sec-tit|ficha__nombre|extra__nombre|casa__nombre|nota)[^"]*"[^>]*>([^<]*)/g)].some((m) => /€/.test(m[1]));
  comprobar(!italianaConEuro, 'ningún texto en Italiana lleva «€» (no tiene el glifo: los precios van en Urbanist)');
  comprobar(/de <b class="cifra">17:00<\/b> a <b class="cifra">22:00<\/b>/.test(html) && /hasta las <b class="cifra">12:00<\/b>/.test(html) && /Más de 15 días antes/.test(texto) && /por confirmar si es lo que se devuelve o lo que se pierde/.test(texto), 'condiciones de DATOS: entrada 17 a 22 h, salida 12 h, cancelación (con la ambigüedad dicha)');
  comprobar(new RegExp(`a <span class="cifra">${KM} km</span> a pie desde la puerta`).test(html), `portada: el lago a ${KM} km a pie (los km de la senda de Lugar 3D)`);
  // CONTRATO con Lugar 3D
  const scripts = [...html.matchAll(/<script src="(js\/[a-z]+\.js)[^"]*" defer><\/script>/g)].map((m) => m[1]);
  comprobar(scripts[0] === 'js/ahora.js' && scripts.includes('js/lugar.js') && scripts[scripts.length - 1] === 'js/main.js' && /<link rel="stylesheet" href="css\/lugar\.css/.test(html), 'contrato: ahora.js antes que los demás, lugar.js con defer, lugar.css en el head y main.js el último', scripts);
  comprobar(!/three(\.module)?(\.min)?\.js/.test(html), 'la Web no carga Three.js (lo carga Lugar)');
  comprobar(/<section class="lugar" id="lugar"[\s\S]*?<div data-modulo="lugar">\s*<div class="lugar__respaldo/.test(html), 'el hueco del 3D: <section id="lugar"> con <div data-modulo="lugar"> y el respaldo de la Web dentro');
  const base = leer('css/base.css');
  comprobar(['--fondo', '--superficie', '--texto', '--texto-suave', '--marca', '--acento', '--linea', '--letra-titular', '--letra-texto', '--letra-cifras'].every((v) => base.includes(v + ':')) && /\.noche, #lugar \{[^}]*--fondo:[^}]*--texto:[^}]*--texto-suave:/.test(base), 'variables comunes en base.css y redefinidas para fondo oscuro dentro de #lugar');
  comprobar(/C\.ahora = function/.test(leer('js/ahora.js')) && /get\('fecha'\)/.test(leer('js/ahora.js')) && /get\('hora'\)/.test(leer('js/ahora.js')) && /w\.Laguna = w\.Laguna/.test(leer('js/ahora.js')), 'js/ahora.js: Laguna.ahora() con ?fecha= y ?hora=');
  comprobar(!existe('data/senda-provisional.json'), 'no hay senda provisional: manda data/lugar-senda.json (Lugar 3D)');
  // DESDE CASA: solo OSRM y la senda
  const dd = JSON.parse(html.match(/<script type="application\/json" id="datos-distancias">([\s\S]*?)<\/script>/)[1]);
  comprobar(dd.sitios.lago.pie.km === SENDA.kmTotal && dd.sitios.lago.pie.minutos === SENDA.minutosAPie && dd.kmLago === SENDA.kmTotal, `el Lago del Valle en «Desde casa»: ${KM} km y ${SENDA.minutosAPie} min, los mismos que el 3D`);
  comprobar(DIST.orden.filter((id) => id !== 'lago').every((id) => { const r = RUTAS.sitios[id], s = DIST.sitios[id]; return r && r.osm && (!r.coche || (Math.abs(r.coche.km - s.coche.km) < 0.01 && r.coche.minutos === s.coche.minutos)) && (!r.pie || Math.abs(r.pie.km - s.pie.km) < 0.01); }) && /lugar-senda\.json/.test(RUTAS.casa.fuente), 'cada sitio existe en OSM (id comprobado) y sus cifras son las de ref/raw/rutas.json (OSRM), calculadas desde la casa de lugar-senda.json');
  comprobar(['lago', 'pola', 'salud', 'super', 'gasolinera', 'centro', 'saliencia', 'mumian', 'pornacal', 'puerto', 'oviedo', 'aeropuerto'].every((id) => DIST.sitios[id] && DIST.sitios[id].perfil.length > 5 && DIST.sitios[id].trazos.length), 'los doce sitios del encargo, cada uno con su camino dibujable y su perfil de altura (MDT del IGN)');
  const tabla = html.match(/<table class="tabla dist__tabla">[\s\S]*?<\/table>/)[0];
  comprobar(DIST.orden.every((id) => { const s = DIST.sitios[id]; return tabla.includes(`data-sitio="${id}"`) && (!s.coche || tabla.includes(`${kmTxt(s.coche.km)} km · ${tiempoTxt(s.coche.minutos)}`)); }), 'sin JS, la tabla de «Desde casa» con los km y minutos de OSRM');
  // SOMIEDO CON CALMA
  const T = SEND.senderos;
  comprobar(T.valle.km === 6 && T.valle.dificultad === 'Baja' && T.lagos.km === 14 && T.lagos.dificultad === 'Media' && T.mumian.km === 6.5 && /Baja/.test(T.mumian.dificultad) && fs.readFileSync(path.join(RAIZ, 'ref/raw/parque/AS15_1.txt'), 'utf8').includes('6 km') && fs.readFileSync(path.join(RAIZ, 'ref/raw/parque/AS11.txt'), 'utf8').includes('6 km 500 m'), 'rutas: km y dificultad de los folletos del parque (guardados en ref/raw/parque)');
  comprobar(/El oso se mira de lejos y en silencio/.test(texto), 'fauna: la nota de observar al oso sin molestarlo');
  // RESERVAR: lectura real
  comprobar(DISPO.estado.length === DISPO.dias && DISPO.dias >= 300 && /MrPlan/.test(DISPO.fuente) && existe('ref/raw/mrplan-calendario-ultima.json'), `ocupación real de su MrPlan: ${DISPO.dias} días leídos el ${DISPO.leido}`);
  // EL MANDO: receta de borrado comprobada contra los archivos
  const quitar = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b); return i < 0 || j < 0 ? null : s.slice(0, i) + s.slice(j + b.length); };
  const cab = quitar(leer('partes/cabeza.html'), '// MANDO DE MAQUETA', '// fin del MANDO DE MAQUETA');
  const pieP = quitar(leer('partes/pie.html'), '<!-- MANDO DE MAQUETA', '<!-- fin del MANDO DE MAQUETA -->');
  const mj = quitar(leer('js/main.js'), '/* ============ 12. MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const css = quitar(leer('css/estilos.css'), '/* ============ MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const restos = Object.entries({ cab, pieP, mj, css }).filter(([, s]) => !s || /revision|data-densidad|\.mando\b|id="mando"/.test(s)).map(([k, s]) => k + ': ' + (s ? s.match(/.{0,50}(revision|data-densidad|\.mando\b|id="mando").{0,30}/)[0] : 'sin sus marcas'));
  comprobar(restos.length === 0, 'receta de borrado del mando (README): tras quitar los cuatro bloques no queda rastro', restos);
  let sint = true; try { new vm.Script(mj); } catch (e) { sint = false; }
  comprobar(sint, 'main.js sigue siendo JS válido sin el bloque del mando');
  for (const f of ['aviso-legal.html', 'privacidad.html']) comprobar(/Apartamentos Rurales La Laguna I/.test(leer(f)) && /71657498D/.test(leer(f)) && /Por confirmar/.test(leer(f)) && !/lanavazuela|Euroserver|Redsys/i.test(leer(f)), `${f}: titular y NIF de DATOS, lo que falta «por confirmar» y nada copiado de otra web`);
  comprobar(/laguna-cookies/.test(leer('cookies.html')) && /Google Maps/.test(leer('cookies.html')), 'cookies.html: la clave local y Google Maps');
  comprobar(!/cursor:\s*none/.test(leer('css/estilos.css') + leer('css/base.css')), '[1] sin cursor propio: el del sistema no se esconde nunca');
}

/* ================= navegador ================= */
const necesitaNav = !SOLO.length || SOLO.some((n) => n > 1);
let browser = null;
const externas = [];
async function nueva(op = {}) {
  const ctxN = await browser.newContext({ viewport: op.viewport || { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: op.movimiento ? 'no-preference' : 'reduce', hasTouch: !!op.touch, isMobile: !!op.movil, locale: 'es-ES', timezoneId: 'Europe/Madrid', javaScriptEnabled: op.sinJs ? false : true });
  if (!op.cookies) await ctxN.addInitScript(sinCookies);
  await ctxN.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost') return route.continue();
    if (u.hostname === 'www.google.com') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>google falso</title><p>google falso</p>' });
    externas.push(u.href);
    return route.abort();
  });
  const page = await ctxN.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errores.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && new URL(r.url()).hostname === 'localhost') errores.push('404 ' + r.url()); });
  page.errores = errores;
  return { ctx: ctxN, page };
}
const ir = async (page, url) => { await page.goto(url, { waitUntil: 'load' }); await page.waitForFunction(() => window.Laguna && window.Laguna.web); };
const montar = async (page, sec, mod) => { await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sec); await page.waitForFunction((m) => document.querySelector(`[data-modulo="${m}"][data-montado]`), mod, { timeout: 8000 }); await page.waitForTimeout(150); };
const sinDesborde = (page) => page.evaluate(() => { const w = document.documentElement.clientWidth; const anchos = [...document.querySelectorAll('main *, footer *, header *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > w + 1 || r.left < -1) && !e.closest('svg, .menu-movil, .galeria, .elector__chips, .tabla-caja, [data-modulo="lugar"]') && getComputedStyle(e).position !== 'fixed' && !e.classList.contains('vh'); }).slice(0, 4).map((e) => e.tagName + '.' + e.className); return { sw: document.documentElement.scrollWidth, w, anchos }; });

if (necesitaNav) {
  browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu', '--disable-webgl'] });
  try {

/* ================= 2. portada: la montaña y su laguna, a cinco tamaños ================= */
if (toca(2)) {
  console.log('\n2. Portada «La montaña y su laguna» (cinco tamaños) [6]');
  for (const [w, hh] of [[360, 640], [375, 667], [390, 844], [768, 1024], [1280, 800], [1440, 900]]) {
    const { ctx: c, page } = await nueva({ viewport: { width: w, height: hh }, movil: w < 700, touch: w < 700 });
    await ir(page, PAG);
    const m = await page.evaluate(() => {
      const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right, h: b.height, w: b.width }; };
      const refl = document.querySelector('.portada__reflejo svg');
      return { cab: r('#cab'), esc: r('.portada__escena'), agua: r('.portada__agua'), sub: r('.portada__sub'), btn: r('.portada__acc .btn--acento'), btn2: r('.portada__acc .btn--linea'), sw: document.documentElement.scrollWidth, iw: document.documentElement.clientWidth, ih: innerHeight,
        reflejo: refl && getComputedStyle(refl).transform, reflVis: getComputedStyle(document.querySelector('.portada__reflejo')).visibility, quieta: document.querySelector('.portada__lago').classList.contains('es-quieta'), canvas: !!document.querySelector('.portada__canvas'),
        caminos: document.querySelectorAll('#dibujo path').length, h1: document.querySelector('h1').textContent.trim() };
    });
    const pisa = (a, b) => a && b && a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1;
    comprobar(m.btn && m.btn.b <= m.ih + 1 && m.btn2.b <= m.ih + 1, `${w}×${hh}: «Ver fechas» y «Los ocho apartamentos» a la vista sin bajar`, { btn: m.btn, ih: m.ih });
    comprobar(m.esc.t >= m.cab.b - 2 && Math.abs(m.agua.t - m.esc.b) <= 2 && !pisa(m.sub, m.agua) && !pisa(m.btn, m.agua) && !pisa(m.sub, m.esc), `${w}×${hh}: la montaña bajo la cabecera, la orilla justo debajo y el texto sin pisar el agua`, { esc: m.esc, agua: m.agua, sub: m.sub, cab: m.cab.b });
    comprobar(m.esc.w >= Math.min(m.iw * 0.85, 520) && m.agua.h >= 78, `${w}×${hh}: la montaña es grande (${Math.round(m.esc.w)} px de ancho) y el agua tiene ${Math.round(m.agua.h)} px`, m.esc);
    comprobar(m.sw <= m.iw, `${w}×${hh}: sin scroll horizontal`, [m.sw, m.iw]);
    if (w === 1280) {
      comprobar(m.caminos === 2 && /matrix\(1, 0, 0, -1/.test(m.reflejo) && m.reflVis === 'visible' && m.quieta && !m.canvas, 'con movimiento reducido: el reflejo es el MISMO dibujo dado la vuelta, quieto, sin lienzo [7]', m);
      comprobar(/La Laguna Somiedo/.test(m.h1), 'el h1 dice «La Laguna Somiedo» (el rótulo va en trazados y el texto para lectores de pantalla)');
    }
    comprobar(page.errores.length === 0, `${w}×${hh}: sin errores en la consola ni 404`, page.errores);
    await c.close();
  }
}

/* ================= 3. las dos casas, el elector y las fichas ================= */
if (toca(3)) {
  console.log('\n3. Las dos casas, «¿Cuál vas a elegir?» y el visor [9] [11]');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  const casas = await page.evaluate(() => [...document.querySelectorAll('.casa')].map((x) => { const i = x.querySelector('img'); const r = i.getBoundingClientRect(); return { n: x.querySelector('.casa__nombre').textContent, w: r.width, src: i.currentSrc, reflejo: getComputedStyle(i).webkitBoxReflect || '' }; }));
  comprobar(casas.length === 2 && casas[0].n === 'La Laguna' && casas[1].n === 'La Casina del Fontán' && casas.every((x) => x.w > 500) && casas.every((x) => /casa-(laguna|fontan)-(800|1440)\.(avif|webp|jpg)/.test(x.src)), 'justo debajo de la portada, las dos fachadas grandes (las más nítidas medidas)', casas);
  comprobar(casas.every((x) => /below/.test(x.reflejo)), 'versión «Laguna»: las fachadas se reflejan en el agua (box-reflect)', casas.map((x) => x.reflejo));
  await page.evaluate(() => document.querySelector('#apartamentos').scrollIntoView());
  const el = await page.evaluate(() => ({ vis: !document.querySelector('#elector').hidden, chips: document.querySelectorAll('#elector .chip').length }));
  comprobar(el.vis && el.chips === 7, 'el elector se enseña (con JS) con sus siete condiciones');
  const pedir = async (ids) => page.evaluate((x) => { window.Laguna.elector.pedir(x); return [...document.querySelectorAll('.ficha:not(.no-encaja)')].map((f) => f.dataset.apto); }, ids);
  const casos = [[['perro'], ['bogadeiro']], [['cuatro'], ['toya', 'regueiro', 'plata']], [['banera'], ['laguna', 'forno']], [['alturas'], ['toya', 'plata']], [['estudio'], ['bogadeiro', 'rueda', 'cabano']], [['jardin'], ['bogadeiro', 'rueda', 'regueiro']], [['lena'], ['laguna', 'bogadeiro', 'rueda', 'toya', 'regueiro', 'plata']], [['cuatro', 'jardin'], ['regueiro']], [['perro', 'cuatro'], []], [[], ['laguna', 'forno', 'bogadeiro', 'rueda', 'toya', 'regueiro', 'cabano', 'plata']]];
  for (const [ids, esp] of casos) { const r = await pedir(ids); comprobar(JSON.stringify(r) === JSON.stringify(esp), `elector ${ids.join(' + ') || '(nada)'} → ${esp.join(', ') || 'ninguno'}`, r); }
  await page.click('#elector .chip[data-rasgo="perro"]');
  const ap = await page.evaluate(() => { const f = document.querySelector('#apto-forno'); const n = f.querySelector('.ficha__nombre'); return { cl: f.className, nota: f.querySelector('.ficha__falta').textContent, hidden: f.querySelector('.ficha__falta').hidden, op: getComputedStyle(n).opacity, col: getComputedStyle(n).color, cuenta: document.querySelector('#elector-cuenta').textContent, visibles: [...document.querySelectorAll('.ficha')].filter((x) => getComputedStyle(x).display !== 'none').length }; });
  comprobar(/no-encaja/.test(ap.cl) && /No encaja: con perro/.test(ap.nota) && !ap.hidden && ap.op === '1' && ap.visibles === 8 && /Encaja uno de los ocho/.test(ap.cuenta), 'lo que no encaja se apaga con color (no con opacidad en el texto), dice por qué y no desaparece', ap);
  await page.click('#elector .chip[data-rasgo="perro"]');
  // [11] el visor abre por NOMBRE: se pulsa cada miniatura
  const botones = await page.evaluate(() => [...document.querySelectorAll('.galeria__foto')].map((b) => ({ n: b.dataset.visor, a: b.dataset.apto })));
  let malos = [];
  for (let i = 0; i < botones.length; i++) {
    const b = botones[i];
    await page.evaluate((k) => { const x = document.querySelectorAll('.galeria__foto')[k]; x.scrollIntoView({ block: 'center', inline: 'center' }); }, i);
    await page.locator('.galeria__foto').nth(i).click();
    const v = await page.evaluate(() => ({ open: document.querySelector('#visor').open, n: document.querySelector('#visor-img').dataset.nombre, tit: document.querySelector('#visor-tit').textContent }));
    if (!v.open || v.n !== b.n) malos.push([b.n, v]);
    await page.keyboard.press('Escape');
  }
  comprobar(malos.length === 0 && botones.length >= 40, `[11] el visor abre por NOMBRE: cada una de las ${botones.length} miniaturas abre su misma foto`, malos.slice(0, 3));
  await page.locator('.ficha__abrir').first().click();
  await page.keyboard.press('ArrowRight');
  const v2 = await page.evaluate(() => ({ n: document.querySelector('#visor-img').dataset.nombre, cuenta: document.querySelector('#visor-cuenta').textContent, pe: getComputedStyle(document.querySelector('#visor-cuenta')).pointerEvents }));
  await page.keyboard.press('Escape');
  const foco = await page.evaluate(() => document.activeElement.className);
  comprobar(/2 de \d+/.test(v2.cuenta) && v2.pe === 'none' && /ficha__abrir/.test(foco), 'el visor pasa con las flechas, su contador no tapa los botones [14] y al cerrar el foco vuelve a la foto', { v2, foco });
  const fi = await page.evaluate(() => { const f = document.querySelector('#apto-toya'); return { cifras: [...f.querySelectorAll('.ficha__cifras b')].map((b) => b.textContent), pc: f.querySelectorAll('.pc').length, serv: f.querySelectorAll('.ficha__serv li .ico').length, est: [...f.querySelectorAll('.galeria__eti')].map((e) => e.textContent) }; });
  comprobar(fi.cifras.join() === '2,4,1' && fi.pc >= 1 && fi.serv >= 3 && fi.est.length >= 3, 'ficha de La Toya: cifras grandes (2 camas, 4 plazas por confirmar, 1 baño), servicios con icono y galería por estancias', fi);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 4. el jacuzzi y la leña: el cielo y la fecha de verdad ================= */
if (toca(4)) {
  console.log('\n4. El jacuzzi (sol y luna calculados) y la cesta de leña, con ?fecha');
  const { ctx: c, page } = await nueva();
  const cielo = (f) => page.evaluate((ff) => { const C = window.Laguna.cielo, L = window.Laguna, p = ff.split('-').map(Number); const mid = L.desdeMadrid(p[0], p[1], p[2], 12, 0); const K = JSON.parse(document.querySelector('#datos-cielo').textContent); return { puesta: C.puesta(mid, K.lat, K.lon).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' }), luna: C.luna(L.desdeMadrid(p[0], p[1], p[2], 21, 0), K.lat, K.lon) }; }, f);
  for (const [f, cerrado, lena] of [[HOY, false, true], ['2027-06-21', false, false], ['2027-07-15', true, false], ['2027-01-10', false, true]]) {
    await ir(page, PAG + `&fecha=${f}`);
    const r = await page.evaluate(() => ({ hoy: document.querySelector('#jornada-hoy').textContent, luna: document.querySelector('#luna-txt').textContent, lunaVis: !document.querySelector('#luna').hidden, cerrado: !document.querySelector('#jacuzzi-cerrado').hidden, lena: document.querySelector('#lena-hoy').textContent, luz: document.querySelector('#luna-luz').getAttribute('d'), sale: getComputedStyle(document.querySelector('.jornada__franja')).getPropertyValue('--sale') }));
    const k = await cielo(f);
    comprobar(r.hoy.includes(`el sol se pone a las ${k.puesta}`) && r.lunaVis && r.luna.includes(Math.round(k.luna.fraccion * 100) + ' %') && /^M0/.test(r.luz) && +r.sale > 300, `?fecha=${f}: «el sol se pone a las ${k.puesta}» y la luna de las 21:00 al ${Math.round(k.luna.fraccion * 100)} %, calculadas, no fingidas`, r);
    comprobar(r.cerrado === cerrado && (cerrado ? /cerrado/.test(r.hoy) : true), `?fecha=${f}: ${cerrado ? 'jacuzzi cerrado, dicho arriba' : 'jacuzzi abierto'}`, r.cerrado);
    comprobar(lena ? /Hoy se puede pedir/.test(r.lena) : /vuelve el 1 de octubre/.test(r.lena), `?fecha=${f}: la cesta de leña ${lena ? 'se puede pedir' : 'no está (del 1-oct al 1-may)'}`, r.lena);
  }
  const p1 = await cielo('2026-12-21'), p2 = await cielo('2027-06-21');
  comprobar(/^17:[45]\d$/.test(p1.puesta) && /^22:\d\d$/.test(p2.puesta), `la puesta de sol tiene sentido en Somiedo: ${p1.puesta} en diciembre y ${p2.puesta} en junio`, [p1.puesta, p2.puesta]);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 5. el mapa y las cookies ================= */
if (toca(5)) {
  console.log('\n5. El mapa a petición y el aviso de cookies [4]');
  const { ctx: c, page } = await nueva({ cookies: true });
  await ir(page, PAG);
  const ck0 = await page.evaluate(() => ({ vis: getComputedStyle(document.querySelector('#cookies')).display, iframes: document.querySelectorAll('iframe').length }));
  comprobar(ck0.vis === 'flex' && ck0.iframes === 0, 'en la primera visita sale el aviso de cookies y no hay ningún iframe', ck0);
  await page.click('#ck-si');
  const ck1 = await page.evaluate((k) => ({ vis: getComputedStyle(document.querySelector('#cookies')).display, v: localStorage.getItem(k) }), LLAVE);
  comprobar(ck1.vis === 'none' && ck1.v === 'si', '[4] «Entendido» lo cierra de verdad (display en :not([hidden])) y guarda la marca', ck1);
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.Laguna && window.Laguna.web);
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display) === 'none', 'al recargar ya no sale');
  await page.evaluate(() => document.querySelector('#abrir-cookies').scrollIntoView()); await page.click('#abrir-cookies');
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display) !== 'none', '«Preferencias de cookies» lo vuelve a enseñar');
  await page.click('#ck-no');
  await page.evaluate(() => document.querySelector('#contacto').scrollIntoView()); await page.waitForTimeout(200);
  await page.click('#mapa-btn');
  const mp = await page.evaluate(() => { const f = document.querySelector('#mapa iframe'); return f && { src: decodeURIComponent(f.src), title: f.title, h: f.getBoundingClientRect().height }; });
  comprobar(mp && /google\.com\/maps\?q=La Laguna Somiedo, Valle de Lago, 33840 Somiedo, Asturias/.test(mp.src) && /output=embed/.test(mp.src) && mp.h > 300, 'el mapa de Google (sin clave) solo se crea al pulsar', mp);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 6. el hueco del 3D ================= */
if (toca(6)) {
  console.log('\n6. El hueco del 3D (sin pintar WebGL; lugar.js servido vacío)');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  await page.evaluate(() => document.querySelector('#lugar').scrollIntoView()); await page.waitForTimeout(400);
  const l = await page.evaluate(() => { const s = document.querySelector('#lugar'), d = s.querySelector('[data-modulo="lugar"]'), p = d.querySelector('.perfil svg'); return { fondo: getComputedStyle(s).backgroundColor, texto: getComputedStyle(s).color, alto: p && p.getBoundingClientRect().height, hitos: d.querySelectorAll('.lugar__hitos li').length, sin: d.classList.contains('sin-modulo') || !d.hasAttribute('data-montado'), canvas: d.querySelectorAll('canvas').length }; });
  comprobar(l.alto > 150 && l.hitos === SENDA.hitos.length && l.sin && l.canvas === 0, `#lugar: el contenedor existe y se ve el respaldo (el perfil real de la senda con sus ${SENDA.hitos.length} hitos)`, l);
  comprobar(/rgb\(14, 23, 30\)/.test(l.fondo) && /rgb\(236, 239, 240\)/.test(l.texto), '#lugar es oscuro, con las variables de texto para fondo oscuro', l);
  await c.close();
}

/* ================= 7. desde casa ================= */
if (toca(7)) {
  console.log('\n7. Desde casa: mapa propio, camino real, km, minutos y perfil');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  await montar(page, '#distancias', 'distancias');
  const r0 = await page.evaluate(() => ({ fondo: document.querySelector('#dmapa-fondo').getAttribute('href'), ficha: document.querySelector('#dficha').textContent, pulsado: document.querySelector('.sitio[aria-pressed="true"]').dataset.sitio, rutas: document.querySelectorAll('.druta').length, casas: document.querySelectorAll('.dcasa').length }));
  comprobar(r0.fondo === 'img/relieve/somiedo.svg' && r0.pulsado === 'lago' && r0.rutas === 1 && r0.casas === 2 && r0.ficha.includes(`${KM} km`) && r0.ficha.includes(tiempoTxt(SENDA.minutosAPie)), `de entrada: el Lago del Valle a pie (${KM} km, ${tiempoTxt(SENDA.minutosAPie)}) sobre el relieve, con las dos casas`, r0);
  const malos = [];
  for (const id of DIST.orden) {
    await page.click(`.sitio[data-sitio="${id}"]`);
    const r = await page.evaluate(() => ({ ficha: document.querySelector('#dficha').textContent, rutas: [...document.querySelectorAll('.druta')].map((p) => p.getAttribute('d').length), vista: document.querySelector('#dmapa-fondo').getAttribute('href'), perfil: !!document.querySelector('.dficha__perfil svg path') }));
    const s = DIST.sitios[id];
    const ok = (!s.coche || r.ficha.includes(`${kmTxt(s.coche.km)} km`) && r.ficha.includes(tiempoTxt(s.coche.minutos))) && (!s.pie || r.ficha.includes(`${kmTxt(s.pie.km)} km`)) && r.rutas.length === s.trazos.length && r.rutas.every((n) => n > 10) && r.perfil && r.vista === DIST.mapas[s.mapa].img;
    if (!ok) malos.push([id, r]);
  }
  comprobar(malos.length === 0, `los ${DIST.orden.length} sitios: al elegirlo se dibuja su camino real y la ficha da sus km, minutos y perfil (Oviedo y el aeropuerto, en el mapa grande)`, malos.slice(0, 2));
  await page.focus('.sitio[data-sitio="pola"]'); await page.keyboard.press('ArrowDown');
  comprobar(await page.evaluate(() => document.activeElement.dataset.sitio === 'salud' && document.querySelector('.sitio[aria-pressed="true"]').dataset.sitio === 'salud'), 'con el teclado: las flechas recorren los sitios y lo eligen');
  comprobar(await page.evaluate(() => document.querySelectorAll('.dmapa__tabla .dist__tabla tbody tr').length) === DIST.orden.length, 'la tabla sigue a mano («Ver todos en una tabla»)');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 8. somiedo con calma y libro de visitas ================= */
if (toca(8)) {
  console.log('\n8. Somiedo con calma y el libro de visitas');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  const r = await page.evaluate(() => ({ sendas: [...document.querySelectorAll('.senda')].map((s) => s.querySelector('.senda__nombre').textContent + ':' + [...s.querySelectorAll('.senda__cifras dd')].map((d) => d.textContent.trim()).join('|')), notas: document.querySelectorAll('.nota').length, pt: document.querySelectorAll('.nota blockquote[lang="pt"]').length }));
  comprobar(r.sendas.length === 3 && /Lago del Valle:6 km\|2 h 30 min\|Baja/.test(r.sendas[0]) && /Lagos de Saliencia:14 km\|4 h 30 min\|Media/.test(r.sendas[1]) && /Braña de Mumián:6,5 km\|2 h 15 min\|Baja/.test(r.sendas[2]), 'las tres rutas que ellos citan, con km, tiempo y dificultad del parque y su desnivel medido', r.sendas);
  comprobar(r.notas === 9 && r.pt === 2, 'nueve notas; las dos en portugués, marcadas con su idioma');
  await c.close();
}

/* ================= 9. reservar: ocupación real, extras y salto a su motor ================= */
if (toca(9)) {
  console.log('\n9. Reservar: ocupación real de su MrPlan, extras que suman y salto a su motor');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG + `&fecha=${HOY}`);
  await montar(page, '#reservar', 'reserva');
  const r0 = await page.evaluate(() => ({ leido: document.querySelector('.cal__leido').textContent, dias: [...document.querySelectorAll('.dia[data-f]')].map((d) => d.dataset.f + ':' + (d.classList.contains('es-l') ? 'L' : d.classList.contains('es-s') ? 'S' : d.classList.contains('es-c') ? 'C' : '-') + (d.classList.contains('es-alta') ? 'A' : '')), extras: !document.querySelector('#extras-suma').hidden }));
  const fechaLeido = new Date(DISPO.leido).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' });
  comprobar(/Ocupación real/.test(r0.leido) && r0.leido.includes(fechaLeido) && /casa entera/.test(r0.leido), `a la vista: «Ocupación real», leída el ${fechaLeido}, de la casa entera`, r0.leido);
  const t0 = Date.parse(DISPO.desde + 'T00:00:00Z');
  const mal = r0.dias.filter((x) => { const [f, e] = x.split(':'); const i = Math.round((Date.parse(f + 'T00:00:00Z') - t0) / 864e5); if (f < HOY || i >= DISPO.dias) return false; const esp = DISPO.estado[i] + (+DISPO.temporada[i] >= 2 ? 'A' : ''); return e !== esp; });
  comprobar(r0.dias.length > 50 && mal.length === 0, `cada día del calendario lleva el estado y la temporada que dio su motor (${r0.dias.length} días a la vista)`, mal.slice(0, 5));
  // una noche de sábado: no vale; dos, sí
  const st1 = await page.evaluate(() => window.Laguna.reserva && [...window.Laguna.web.montados].find(([el]) => el.dataset.modulo === 'reserva')[1].inst.elegir('2026-12-12', '2026-12-13'));
  comprobar(st1 && !st1.salida && /dos noches/.test(st1.error), 'una sola noche de sábado no vale: «con noche de viernes o sábado, dos noches»', st1);
  const st2 = await page.evaluate(() => [...window.Laguna.web.montados].find(([el]) => el.dataset.modulo === 'reserva')[1].inst.elegir('2026-12-11', '2026-12-13'));
  comprobar(st2.llegada === '2026-12-11' && st2.salida === '2026-12-13' && !st2.error, 'viernes a domingo, sí', st2);
  await page.check('input[data-extra="desayuno"]'); await page.check('input[data-extra="romantico"]');
  const res = await page.evaluate(() => ({ txt: document.querySelector('#cal-resumen').textContent, href: document.querySelector('#cal-ir').getAttribute('href'), target: document.querySelector('#cal-ir').target, mascota: document.querySelector('input[data-extra="mascota"]').disabled }));
  comprobar(/Desayuno campero × 2, Pack romántico = 78 €/.test(res.txt), 'los extras suman al resumen: dos desayunos (19,50 × 2) y el pack romántico = 78 €', res.txt);
  comprobar(res.href === D.reservar && res.target === '_blank' && /llegada el viernes 11 de diciembre/.test(res.txt) && /salida el domingo 13 de diciembre/.test(res.txt), '«Reservar en su web» lleva a SU /reservar/ en otra pestaña y dice qué fechas elegir allí', res);
  await page.click('.chip--apto[data-apto="forno"]');
  comprobar(await page.evaluate(() => document.querySelector('input[data-extra="mascota"]').disabled && /Pide El Forno/.test(document.querySelector('#cal-resumen').textContent)), 'con El Forno elegido, la mascota se desactiva (solo El Bogadeiro) y el resumen dice qué pedir');
  await page.evaluate(() => [...window.Laguna.web.montados].find(([el]) => el.dataset.modulo === 'reserva')[1].inst.elegir('2027-07-14', '2027-07-16'));
  comprobar(await page.evaluate(() => document.querySelector('input[data-extra="jacuzzi"]').disabled && document.querySelector('input[data-extra="lena"]').disabled), 'en julio: el jacuzzi y la leña no se pueden añadir');
  // teclado: una sola parada y flechas
  await page.evaluate(() => [...window.Laguna.web.montados].find(([el]) => el.dataset.modulo === 'reserva')[1].inst.elegir('2026-12-01'));
  const tab = await page.evaluate(() => document.querySelectorAll('.dia[tabindex="0"]').length);
  await page.focus('.dia[tabindex="0"]'); const f0 = await page.evaluate(() => document.activeElement.dataset.f); await page.keyboard.press('ArrowRight');
  const f1 = await page.evaluate(() => document.activeElement.dataset.f);
  comprobar(tab === 1 && f1 > f0, 'el calendario es una sola parada de tabulación y se recorre con flechas', [tab, f0, f1]);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 10. móvil ================= */
if (toca(10)) {
  console.log('\n10. Móvil: menú, anchos y la barra del navegador [3] [10]');
  const { ctx: c, page } = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true });
  await ir(page, PAG);
  await page.evaluate(() => scrollTo(0, 900)); await page.waitForTimeout(300);
  await page.click('#menu-btn');
  await page.waitForTimeout(450);
  const mn = await page.evaluate(() => { const m = document.querySelector('#menu-movil'), r = m.getBoundingClientRect(), b = document.querySelector('#menu-btn').getBoundingClientRect(); const arriba = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { sc: document.querySelector('#cab').classList.contains('sc'), h: r.height, top: r.top, vis: getComputedStyle(m).visibility, exp: document.querySelector('#menu-btn').getAttribute('aria-expanded'), btnArriba: !!arriba.closest('#menu-btn'), enlaces: m.querySelectorAll('nav a').length, ih: innerHeight }; });
  comprobar(mn.sc && mn.vis === 'visible' && mn.exp === 'true' && Math.abs(mn.h - mn.ih) < 2 && Math.abs(mn.top) < 1 && mn.enlaces === 9, '[3] el menú se abre a pantalla completa con la cabecera ya fija (backdrop-filter)', mn);
  comprobar(mn.btnArriba, 'el botón del menú queda por encima del panel (se puede cerrar)');
  await page.click('#menu-btn'); await page.waitForTimeout(450);
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#menu-movil')).visibility === 'hidden' && document.querySelector('#menu-btn').getAttribute('aria-expanded') === 'false'), 'y se cierra');
  await page.click('#menu-btn'); await page.waitForTimeout(400);
  await page.click('#menu-movil nav a[href="#jacuzzi"]'); await page.waitForTimeout(600);
  comprobar(await page.evaluate(() => !document.body.classList.contains('menu') && Math.abs(document.querySelector('#jacuzzi').getBoundingClientRect().top) < 120), 'un enlace del menú lo cierra y lleva a su sección');
  const alto = await page.evaluate(() => document.documentElement.scrollHeight);
  let peor = null;
  for (let y = 0; y < alto; y += 1500) { await page.evaluate((yy) => scrollTo(0, yy), y); await page.waitForTimeout(120); const d = await sinDesborde(page); if (d.sw > d.w || d.anchos.length) { peor = { y, ...d }; break; } }
  comprobar(!peor, 'toda la página a 390 px: sin scroll horizontal y nada se sale por los lados (con los módulos montados)', peor);
  const peq = await page.evaluate(() => [...document.querySelectorAll('main a.btn, main button, .cab__reservar, #menu-btn')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.height < 38 || r.width < 38) && !b.closest('.galeria, .mes__dias'); }).map((b) => b.className + ' ' + Math.round(b.getBoundingClientRect().height)).slice(0, 5));
  comprobar(peq.length === 0, 'botones de al menos 38 px para el dedo', peq);
  const diaAlto = await page.evaluate(() => { const d = document.querySelector('.cal .dia'); return d ? d.getBoundingClientRect().height : 0; });
  comprobar(diaAlto >= 38, `los días del calendario miden ${Math.round(diaAlto)} px en el móvil`);
  // [10] la barra del navegador: cambia el alto, mismo ancho → no se rehace nada ni se mueve nada
  await page.addStyleTag({ content: '.portada{min-height:844px !important}' });
  await page.waitForTimeout(400);
  const medir = () => page.evaluate(() => ({ res: document.querySelector('#reservar').getBoundingClientRect().top + scrollY, dist: document.querySelector('#distancias').getBoundingClientRect().top + scrollY, y: scrollY }));
  await page.evaluate(() => scrollTo(0, 3000)); await page.waitForTimeout(300);
  let resizes = 0; await page.exposeFunction('__cuenta', () => { resizes++; }); await page.evaluate(() => document.addEventListener('laguna:resize', () => window.__cuenta()));
  const b0 = await medir();
  await page.setViewportSize({ width: 390, height: 900 }); await page.waitForTimeout(450);
  const b1 = await medir();
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(450);
  const b2 = await medir();
  comprobar(JSON.stringify(b0) === JSON.stringify(b1) && JSON.stringify(b0) === JSON.stringify(b2) && resizes === 0, '[10] al salir y esconderse la barra del navegador (alto ±56 px) no se mueve nada ni se rehace nada', [b0, b1, resizes]);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 11. sin JS, legales y 404 ================= */
if (toca(11)) {
  console.log('\n11. Sin JavaScript, páginas legales y 404');
  const { ctx: c, page } = await nueva({ sinJs: true, cookies: true });
  await page.goto(PAG, { waitUntil: 'load' });
  const s = await page.evaluate(() => {
    const vis = (q) => { const e = document.querySelector(q); return !!e && e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0'; };
    return { secciones: [...document.querySelectorAll('main > section')].filter((x) => x.getBoundingClientRect().height > 100).length, escena: vis('.portada__escena'), reflejo: vis('.portada__reflejo svg'), tabla: document.querySelectorAll('.dist__tabla tbody tr').length, tablaVis: vis('.dist__tabla'), fichas: [...document.querySelectorAll('.ficha')].filter((p) => getComputedStyle(p).display !== 'none').length, elector: getComputedStyle(document.querySelector('#elector')).display, motor: (document.querySelector('.cal__respaldo a') || {}).href, ck: getComputedStyle(document.querySelector('#cookies')).display, mando: getComputedStyle(document.querySelector('#mando')).display, perfil: vis('.perfil svg'), notas: vis('.nota'), cond: vis('.condiciones'), luna: getComputedStyle(document.querySelector('#luna')).display, turnos: document.querySelectorAll('.turno').length };
  });
  comprobar(s.secciones === 11 && s.escena && s.reflejo && s.fichas === 8 && s.notas && s.cond && s.turnos === 3, 'sin JS se leen las 11 secciones: la montaña y su reflejo quieto, las ocho fichas, los turnos, el libro y las condiciones', s);
  comprobar(s.tabla === DIST.orden.length && s.tablaVis && s.perfil && s.elector === 'none' && s.luna === 'none', 'sin JS: la tabla de distancias y el perfil de la senda; ni elector ni luna (necesitan cálculo)', s);
  comprobar(s.motor === D.reservar && s.ck === 'none' && s.mando === 'none', 'sin JS: «Reservar» lleva a su motor; ni aviso de cookies ni mando (no harían nada)', s);
  for (const f of ['aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html']) {
    await page.goto(BASE + f, { waitUntil: 'load' });
    const l = await page.evaluate(() => ({ h1: document.querySelector('h1').textContent, marca: !!document.querySelector('.legal-marca img'), sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth, fam: getComputedStyle(document.querySelector('h1')).fontFamily, pie: document.querySelectorAll('.legal-pie a').length }));
    comprobar(l.h1.length > 5 && l.marca && l.sw <= l.w && /Italiana/.test(l.fam) && l.pie === 4, `${f}: «${l.h1}», con la montaña, la misma letra y los cuatro enlaces`);
  }
  await page.goto(BASE + '404.html', { waitUntil: 'load' });
  const n = await page.evaluate(() => ({ h1: document.querySelector('h1').textContent, img: document.querySelector('.no__dibujo').naturalWidth, enlaces: [...document.querySelectorAll('.no__acc a')].map((a) => a.getAttribute('href')), sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth }));
  comprobar(/Aquí no hay laguna/.test(n.h1) && n.img > 0 && n.enlaces.includes('./') && n.enlaces.includes('./#reservar') && n.sw <= n.w, '404: «Aquí no hay laguna», la montaña sin reflejo y las dos salidas', n);
  await c.close();
}

/* ================= 12. foco, contraste, mando de maqueta y rendimiento ================= */
if (toca(12)) {
  console.log('\n12. Foco con forma de onda, contraste medido, mando de maqueta y rendimiento');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.waitForTimeout(80);
  const fo = await page.evaluate(() => { const e = document.activeElement, cs = getComputedStyle(e); return { el: e.tagName + '.' + e.className, outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor, sombra: cs.boxShadow }; });
  comprobar(/solid 2px/.test(fo.outline) && (fo.sombra.match(/rgb/g) || []).length >= 2, `el foco (${fo.el}) son dos ondas: el anillo y un segundo aro separado por el papel, como una gota en el agua`, fo);
  const lum = (col) => { const v = col.match(/[\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const kk = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const colF = fo.outline.match(/rgb\([^)]+\)/)[0];
  comprobar(kk(colF, 'rgb(241, 240, 234)') >= 3, `contraste del foco contra el papel: ${kk(colF, 'rgb(241, 240, 234)').toFixed(1)}:1`);
  for (const s of ['#distancias', '#reservar', '#pie']) { await page.evaluate((x) => document.querySelector(x).scrollIntoView(), s); await page.waitForTimeout(350); }
  const malos = await page.evaluate(() => {
    const lum2 = (c2) => { const m = c2.match(/[\d.]+/g).map(Number); const v = m.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const sonda = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = (c2) => { sonda.clearRect(0, 0, 1, 1); sonda.fillStyle = '#000'; sonda.fillStyle = c2; sonda.fillRect(0, 0, 1, 1); const d = sonda.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    const fondo = (el) => { for (let e = el; e; e = e.parentElement) { const b = rgb(getComputedStyle(e).backgroundColor); if (b[3] > 0.95) return `rgb(${b[0]},${b[1]},${b[2]})`; } return 'rgb(241,240,234)'; };
    const out = [];
    document.querySelectorAll('main p, main h1, main h2, main h3, main h4, main dt, main dd, main li, main a, main button, main th, main td, main label, main summary, main figcaption, main small, main span, main b, main legend, .pie p, .pie a, .pie h2, .pie button, .cab a').forEach((el) => {
      if (el.closest('svg, .vh, [data-modulo="lugar"], .no-encaja img, .portada__lago')) return;
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') return;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
      let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
      const col = rgb(cs.color); const a = lum2(`rgb(${col[0]},${col[1]},${col[2]})`), b = lum2(fondo(el)); const k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const grande = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.6 && +cs.fontWeight >= 700);
      if (op < 0.99 || k < (grande ? 3 : 4.5)) out.push(`${el.tagName}.${String(el.className).slice(0, 30)}: ${k.toFixed(2)}${op < 0.99 ? ' (opacidad ' + op.toFixed(2) + ')' : ''} «${el.textContent.trim().slice(0, 26)}»`);
    });
    return [...new Set(out)];
  });
  const tolerados = malos.filter((m) => /es-pasado|es-no|disabled/.test(m));
  comprobar(malos.length - tolerados.length === 0, 'todos los textos llegan a AA contra su fondo pintado, medido en el navegador (y ninguno se apaga con opacidad)', malos.filter((m) => !tolerados.includes(m)).slice(0, 8));
  if (tolerados.length) nota(`${tolerados.length} textos de días pasados o fuera de fecha, apagados a propósito: ${tolerados[0]}`);
  await c.close();
  // mando de maqueta
  const sinRev = await nueva({ cookies: true });
  await ir(sinRev.page, PAG + '&densidad=sobria');
  comprobar(await sinRev.page.evaluate(() => document.querySelector('#mando').hidden && getComputedStyle(document.querySelector('#mando')).display === 'none' && !document.documentElement.classList.contains('densidad-sobria')), 'sin ?revision no hay mando ni versión sobria (el enlace del cliente sale limpio)');
  await sinRev.ctx.close();
  const rev = await nueva({ cookies: true, movimiento: true });
  await ir(rev.page, PAG + '&revision');
  const m0 = await rev.page.evaluate(() => ({ mando: document.querySelector('#mando').hidden, ck: document.querySelector('#cookies').hidden }));
  await rev.page.click('#ck-si');
  const m1 = await rev.page.evaluate(() => ({ mando: getComputedStyle(document.querySelector('#mando')).display, botones: [...document.querySelectorAll('#mando button')].map((b) => b.textContent + ':' + b.getAttribute('aria-pressed')) }));
  comprobar(m0.mando && !m0.ck && m1.mando !== 'none' && m1.botones.join() === 'Laguna:true,Sobria:false', 'con ?revision: el mando se aparta mientras está el aviso de cookies y sale al cerrarlo: «Laguna» y «Sobria»', [m0, m1]);
  await rev.page.waitForFunction(() => document.querySelector('.portada__canvas'));
  await rev.page.click('#mando button[data-densidad="sobria"]'); await rev.page.waitForTimeout(400);
  const so = await rev.page.evaluate(() => ({ cl: document.documentElement.classList.contains('densidad-sobria'), canvas: !!document.querySelector('.portada__canvas'), quieta: document.querySelector('.portada__lago').classList.contains('es-quieta'), reflejo: getComputedStyle(document.querySelector('.casa__foto img')).webkitBoxReflect, orilla: getComputedStyle(document.querySelector('.sec-tit'), '::after').content, vistazo: document.querySelector('#vistazo').getBoundingClientRect().height, filas: document.querySelectorAll('#vistazo tbody tr').length, url: location.search, sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth }));
  comprobar(so.cl && !so.canvas && so.quieta && (!so.reflejo || so.reflejo === 'none') && so.orilla === 'none' && /densidad=sobria/.test(so.url), 'Sobria: el agua de la portada se queda quieta y se retiran los reflejos de las fachadas y la orilla de los titulares', so);
  comprobar(so.vistazo > 200 && so.filas === 8 && so.sw <= so.w, 'Sobria: a cambio sale una tabla que la otra no tiene («Los ocho, de un vistazo»); sin desborde', so);
  await rev.page.click('#mando button[data-densidad="laguna"]'); await rev.page.waitForTimeout(600);
  comprobar(await rev.page.evaluate(() => !document.documentElement.classList.contains('densidad-sobria') && !!document.querySelector('.portada__canvas') && getComputedStyle(document.querySelector('#vistazo')).display === 'none'), 'y se puede volver a «Laguna»: vuelve el agua que se ondula');
  comprobar(rev.page.errores.length === 0, 'sin errores en la consola', rev.page.errores);
  await rev.ctx.close();
  // rendimiento: móvil de gama media (CPU ×4, 4G lenta), escala 1
  const pf = await nueva({ viewport: { width: 412, height: 915 }, movil: true, touch: true, movimiento: true });
  const cdp = await pf.ctx.newCDPSession(pf.page);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await pf.page.addInitScript(() => { window.__lcp = 0; window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__lcp = e.startTime; window.__lcpEl = (e.element && (e.element.tagName + '.' + e.element.className)) || ''; } }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true }); });
  await pf.page.goto(PAG, { waitUntil: 'load' });
  await pf.page.waitForTimeout(2500);
  const r = await pf.page.evaluate(() => ({ lcp: Math.round(window.__lcp), el: window.__lcpEl, lt: window.__lt, cls: +performance.getEntriesByType('layout-shift').reduce((s2, e) => s2 + (e.hadRecentInput ? 0 : e.value), 0).toFixed(3), agua: [...window.Laguna.web.montados].find(([el]) => el.dataset.modulo === 'portada')[1].inst.estado() }));
  comprobar(r.lcp > 0 && r.lcp < 2500, `LCP ${(r.lcp / 1000).toFixed(2)} s en móvil estrangulado (${r.el}); tareas largas: ${r.lt.join(', ') || 'ninguna'} ms; CLS ${r.cls}`, r);
  nota(`el agua con la CPU ×4: ${r.agua.ms ? r.agua.ms.toFixed(1) : '?'} ms por fotograma de media, calidad ${r.agua.calidad} (bajadas automáticas: ${r.agua.bajadas}), lienzo interno ${r.agua.interna}`);
  await pf.ctx.close();
}

/* ================= 13. con movimiento (una vez, al final) ================= */
if (toca(13)) {
  console.log('\n13. Con movimiento: el agua (cursor, scroll, sola y dedo), la página entera y la recarga [12]');
  const { ctx: c, page } = await nueva({ movimiento: true });
  await ir(page, PAG);
  await page.waitForFunction(() => document.querySelector('.portada__lago.es-agua .portada__canvas'));
  const est = () => page.evaluate(() => [...window.Laguna.web.montados].find(([el]) => el.dataset.modulo === 'portada')[1].inst.estado());
  await page.waitForTimeout(600);
  const e0 = await est();
  const caja = await page.evaluate(() => { const r = document.querySelector('.portada__agua').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  const pix = () => page.evaluate(() => { const cv = document.querySelector('.portada__canvas'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return s; });
  comprobar(e0.modo === 'agua' && e0.activo && e0.interna[0] > 200, `el agua se monta en un lienzo 2D (${e0.interna.join('×')} internos), sin WebGL`, e0);
  const p0 = await pix();
  comprobar(p0 > 0, 'el lienzo pinta el reflejo (hay tinta en el agua)');
  for (let i = 0; i < 12; i++) await page.mouse.move(caja[0] + caja[2] * (0.2 + i * 0.05), caja[1] + caja[3] * 0.4, { steps: 2 });
  const e1 = await est();
  comprobar(e1.energia > e0.energia + 0.05, `con el cursor por el agua se forman ondas (energía ${e0.energia.toFixed(2)} → ${e1.energia.toFixed(2)})`, [e0, e1]);
  await page.mouse.move(caja[0] + caja[2] * 0.5, caja[1] - caja[3] * 0.5); // sobre la montaña: donde cae su reflejo
  await page.waitForTimeout(1500);
  const e2 = await est();
  await page.mouse.wheel(0, 120); await page.waitForTimeout(60); await page.mouse.wheel(0, 160); await page.waitForTimeout(80);
  const e3 = await est();
  comprobar(e3.vaiven > e2.vaiven + 0.5, `con el scroll la superficie se agita (vaivén ${e2.vaiven.toFixed(2)} → ${e3.vaiven.toFixed(2)})`, [e2, e3]);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(2500);
  const pA = await pix(); await page.waitForTimeout(700); const pB = await pix();
  const e4 = await est();
  comprobar(e4.activo && pA !== pB, 'quieta, el agua se sigue moviendo sola, despacio (el lienzo cambia entre dos instantes)', { pA, pB, e4 });
  await page.evaluate(() => document.querySelector('#extras').scrollIntoView()); await page.waitForTimeout(400);
  comprobar(!(await est()).activo, 'fuera de pantalla, el bucle del agua se para');
  const alto = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < alto; y += 900) { await page.mouse.wheel(0, 900); await page.waitForTimeout(90); }
  comprobar(await page.evaluate(() => document.querySelectorAll('[data-modulo][data-montado]').length >= 3 && scrollY > 3000), 'bajando con la rueda, los módulos se van montando al acercarse');
  comprobar(page.errores.length === 0, 'sin errores en la consola con movimiento', page.errores);
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.Laguna && window.Laguna.web); await page.waitForTimeout(400);
  comprobar(await page.evaluate(() => scrollY) === 0, '[12] recargar a media página entra arriba (scrollY 0)');
  await c.close();
  // dedo de verdad (CDP): tocar el agua hace una onda; arrastrar en vertical baja la página
  const mv = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true, movimiento: true });
  await ir(mv.page, PAG);
  await mv.page.waitForFunction(() => document.querySelector('.portada__lago.es-agua .portada__canvas'));
  await mv.page.waitForTimeout(1200);
  const estM = () => mv.page.evaluate(() => [...window.Laguna.web.montados].find(([el]) => el.dataset.modulo === 'portada')[1].inst.estado());
  const cdp = await mv.ctx.newCDPSession(mv.page);
  const r = await mv.page.evaluate(() => { const b = document.querySelector('.portada__agua').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  const toque = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const a0 = await estM();
  await toque('touchStart', r[0], r[1]); await mv.page.waitForTimeout(30);
  const a1 = await estM();
  await toque('touchEnd');
  comprobar(a1.energia > a0.energia + 0.05, `con el dedo: tocar el agua hace una onda (energía ${a0.energia.toFixed(2)} → ${a1.energia.toFixed(2)})`, [a0, a1]);
  await toque('touchStart', r[0], r[1]);
  for (let i = 1; i <= 10; i++) { await toque('touchMove', r[0], r[1] - i * 24); await mv.page.waitForTimeout(16); }
  await toque('touchEnd'); await mv.page.waitForTimeout(500);
  const y = await mv.page.evaluate(() => scrollY);
  comprobar(y > 80, `y arrastrar en vertical sobre el agua sigue bajando la página (${Math.round(y)} px): touch-action pan-y`, y);
  // el pie: la misma montaña con su reflejo perfecto, quieto
  await mv.page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await mv.page.waitForTimeout(400);
  const pie = await mv.page.evaluate(() => ({ uses: [...document.querySelectorAll('.pie__lago use')].map((u) => u.getAttribute('href')), tr: getComputedStyle(document.querySelector('.pie__reflejo')).transform, canvas: document.querySelectorAll('.pie canvas').length, h: document.querySelector('.pie__lago').getBoundingClientRect().height }));
  comprobar(pie.uses.join() === '#dibujo,#dibujo' && /matrix\(1, 0, 0, -1/.test(pie.tr) && pie.canvas === 0 && pie.h > 100, 'el pie cierra lo que abrió la portada: el mismo dibujo y su reflejo perfecto, sin una onda', pie);
  comprobar(mv.page.errores.length === 0, 'sin errores en la consola en el móvil con movimiento', mv.page.errores);
  await mv.ctx.close();
}

  } finally { await browser.close(); }
}
servidor.close();
const terceros = [...new Set(externas.map((u) => new URL(u).hostname))];
if (necesitaNav) comprobar(terceros.length === 0, 'la página no pide nada a terceros por su cuenta (letras, iconos y datos van con la web)', terceros);
console.log(`\n${nOk} bien, ${fallos.length} mal`);
if (fallos.length) { console.log('\nFALLAN:'); fallos.forEach((f) => console.log('  - ' + f)); }
process.exitCode = fallos.length ? 1 : 0;
