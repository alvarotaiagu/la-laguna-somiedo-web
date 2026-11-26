/* Lee la ocupación REAL de su motor de reservas MrPlan (Ruralgest) → data/disponibilidad.json. Solo lectura.
   Uso: node scripts/disponibilidad.mjs && node construir.mjs
   Cómo se encontró (2026-11-26): una sola prueba con Playwright cargando su /reservar/ y apuntando las peticiones que hace
   el widget. La del calendario es un GET JSONP a
     modulos/TExpCalendario/lib/accion.TExpCalendario.php?id_casa=585091&id_elemento=585091&tipo=1
       &Filtros={"desdeTaquilla":0}&accion=1&id_idioma=0&id_operador=0&id_punto_venta=0&jsoncallback=…
   El intento a mano anterior daba «Array» porque llevaba id_punto_venta=9280: el widget lo pide con 0.
   - UNA petición GET y nada más. Sin bucles ni reintentos: es el servidor de un negocio pequeño. Si falla, se conserva la
     última lectura buena y se dice. NUNCA se envía un formulario, una búsqueda ni una reserva. User-Agent genérico.
   Qué devuelve el motor: un año de días desde hoy, para la CASA ENTERA (los ocho apartamentos juntos, no uno a uno):
     { Title: 'Libre' | 'Semiocupado' | …, Type: 1 | 3 | 2, Temporada: 1..4, Date: 'dd/mm/aaaa' }
   Type 1 = «Libre», Type 3 = «Semiocupado» (hay apartamentos ocupados y otros libres). Cualquier otro Type se guarda como
   «sin sitio» (en la lectura del 2026-11-26 no salió ninguno). Temporada: el código de tarifa del motor (1 = baja; 2, 3 y
   4 caen en puentes, Navidad, Semana Santa y verano: alta según su web).
   Salida: { leido, fuente, desde, dias, estado: 'LSSL…' (L libre, S semiocupado, C sin sitio), temporada: '1123…' } */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SALIDA = path.join(RAIZ, 'data/disponibilidad.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const CB = 'cal' + Date.now();
const URL_CAL = 'https://www.mrplan.es/experiencias/modulos/TExpCalendario/lib/accion.TExpCalendario.php?&id_casa=585091&id_elemento=585091&tipo=1'
  + '&Filtros=' + encodeURIComponent('{"desdeTaquilla":0}') + '&accion=1&ews_ruta_raiz=' + encodeURIComponent('https://www.mrplan.es/experiencias/')
  + '&id_idioma=0&id_operador=0&id_punto_venta=0&jsoncallback=' + CB + '&_=' + Date.now();

const previo = fs.existsSync(SALIDA) ? JSON.parse(fs.readFileSync(SALIDA, 'utf8')) : null;
try {
  const r = await fetch(URL_CAL, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-ES,es;q=0.9', Referer: 'https://lalagunasomiedo.com/reservar/' }, signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
  const texto = await r.text();
  const m = /^[^(]*\(([\s\S]*)\)\s*;?\s*$/.exec(texto.trim());
  if (!m) throw new Error('la respuesta no es JSONP: «' + texto.slice(0, 60) + '»');
  const J = JSON.parse(m[1]);
  if (!Array.isArray(J.resultado) || J.resultado.length < 60) throw new Error('la respuesta no trae días (' + JSON.stringify(J).slice(0, 80) + ')');
  fs.mkdirSync(path.join(RAIZ, 'ref/raw'), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, 'ref/raw/mrplan-calendario-ultima.json'), JSON.stringify(J.resultado));
  const iso = (d) => { const [dd, mm, aa] = d.split('/'); return `${aa}-${mm}-${dd}`; };
  const dias = J.resultado.map((x) => ({ f: iso(x.Date), t: +x.Type, tit: x.Title, temp: +x.Temporada })).sort((a, b) => (a.f < b.f ? -1 : 1));
  // los días tienen que ir seguidos
  for (let i = 1; i < dias.length; i++) {
    const a = Date.parse(dias[i - 1].f), b = Date.parse(dias[i].f);
    if (b - a !== 864e5) throw new Error('hay un hueco en los días entre ' + dias[i - 1].f + ' y ' + dias[i].f);
  }
  const titulos = {};
  dias.forEach((d) => { titulos[d.t] = d.tit; });
  const salida = {
    leido: new Date().toISOString(),
    fuente: 'MrPlan (Ruralgest), el motor de lalagunasomiedo.com/reservar/: GET accion.TExpCalendario.php, solo lectura',
    alcance: 'la casa entera: los ocho apartamentos juntos',
    desde: dias[0].f,
    dias: dias.length,
    titulos,
    estado: dias.map((d) => (d.t === 1 ? 'L' : d.t === 3 ? 'S' : 'C')).join(''),
    temporada: dias.map((d) => String(Math.min(9, Math.max(0, d.temp || 0)))).join(''),
  };
  fs.writeFileSync(SALIDA, JSON.stringify(salida));
  const cuenta = (c) => (salida.estado.match(new RegExp(c, 'g')) || []).length;
  console.log(`→ data/disponibilidad.json · leído ${salida.leido} · ${salida.dias} días desde ${salida.desde} · libre ${cuenta('L')}, semiocupado ${cuenta('S')}, sin sitio ${cuenta('C')} · tipos ${JSON.stringify(titulos)}`);
} catch (e) {
  console.error('FALLA la lectura: ' + e.message + (previo ? `. Se conserva la del ${previo.leido}.` : '. No hay lectura anterior: la web enseñará el simulador marcado como tal.'));
  process.exitCode = 2;
}
