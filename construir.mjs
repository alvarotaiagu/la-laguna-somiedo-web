/* La Laguna Somiedo · genera las páginas a partir de sus fuentes *.src.html (utillaje de ../camin-de-muniellos-web):
   1. <!--parte:partes/archivo--> → el contenido de ese archivo (si falta, un comentario y la web sigue).
   2. Una sola fuente de datos del negocio: data/laguna.json (de ref/DATOS-LAGUNA.md).
   3. La senda: data/lugar-senda.json (Lugar 3D); si aún no existe, data/senda-provisional.json (mismo esquema). De ahí
      salen los km de la portada, el respaldo de #lugar y el Lago del Valle de «Desde casa» (mismas cifras que el 3D).
   4. «Desde casa»: data/distancias.json (OSRM + OSM + MDT del IGN: scripts/distancias-rutas.mjs y relieve.py).
   5. Reservar: data/disponibilidad.json (lectura real de su MrPlan, scripts/disponibilidad.mjs). Si no está, el
      calendario va como SIMULADOR marcado como tal.
   6. <img data-foto="nombre" ...> → <picture> AVIF + WebP + JPG en los anchos de img/fotos/fotos.json (nunca se amplía).
   7. La escena de la portada (la montaña redibujada y el nombre en trazados) se monta aquí desde partes/montana.svg y
      partes/rotulo.svg: un solo <g id="dibujo"> que usan la portada, su reflejo y el pie.
   8. Los <link>/<script> propios que no existen se quitan con un aviso, SALVO los de Lugar 3D (css/lugar.css,
      js/lugar.js): se dejan siempre.
   9. Ejecuta versionar.mjs (?v=<huella> en CSS y JS).
   Se edita SIEMPRE el *.src.html (o la parte); el .html generado se sobrescribe. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const leerJson = (f) => JSON.parse(leer(f));
const leerSi = (f) => (existe(f) ? leerJson(f) : null);
const D = leerJson('data/laguna.json');
const FOTOS = new Map(leerJson('img/fotos/fotos.json').map((f) => [f.nombre, f]));
const SENDA = leerSi('data/lugar-senda.json') || leerSi('data/senda-provisional.json');
if (!SENDA) throw new Error('Falta la senda: ni data/lugar-senda.json ni data/senda-provisional.json');
if (!existe('data/lugar-senda.json')) console.warn('  (aún no está data/lugar-senda.json, de Lugar 3D: se usa el provisional)');
const DIST = leerSi('data/distancias.json');
const SEND = leerSi('data/senderos.json');
const DISPO = leerSi('data/disponibilidad.json');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const num = (n) => String(n).replace('.', ',');
const ico = (n, t = 24) => `<svg class="ico" width="${t}" height="${t}" aria-hidden="true"><use href="#i-${n}" width="${t}" height="${t}"/></svg>`;
const kmTxt = (v) => (v < 30 ? num((Math.round(v * 10) / 10).toFixed(1)).replace(/,0$/, '') : String(Math.round(v)));
const tiempoTxt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`);
const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const euros = (v) => (Number.isInteger(v) ? String(v) : num(v.toFixed(2)));
const KM_LAGO = kmTxt(SENDA.kmTotal);
const C = D.contacto;
const TEL = `<a class="cifra" href="tel:${C.telefono.tel}">${C.telefono.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const RESERVAR = `<a class="btn btn--acento" href="${D.reservar}" target="_blank" rel="noopener">Reservar en su web<span class="vh"> (se abre en otra pestaña)</span></a>`;
const APTO = new Map(D.apartamentos.map((a) => [a.id, a]));

/* ---------- fotos ---------- */
function picture(atrs) {
  const nombre = /data-foto="([^"]+)"/.exec(atrs)[1];
  const f = FOTOS.get(nombre);
  if (!f) throw new Error('Foto desconocida: ' + nombre);
  const hasta = +((/\bdata-hasta="(\d+)"/.exec(atrs) || [, 0])[1]) || Infinity;
  const anchos = f.anchos.filter((w) => w <= hasta);
  if (!anchos.length) anchos.push(f.anchos[0]);
  const set = (ext) => anchos.map((w) => `img/fotos/${nombre}-${w}.${ext} ${w}w`).join(', ');
  const sizes = (/\bsizes="([^"]+)"/.exec(atrs) || [, '100vw'])[1];
  let resto = atrs.replace(/\s*data-foto="[^"]+"/, '').replace(/\s*\bsizes="[^"]+"/, '').replace(/\s*data-hasta="\d+"/, '');
  if (!/\balt=/.test(resto)) resto += ` alt="${esc(f.alt)}"`;
  if (!/\bloading=/.test(resto)) resto += ' loading="lazy"';
  if (!/\bdecoding=/.test(resto)) resto += ' decoding="async"';
  const avif = f.avif ? `<source type="image/avif" srcset="${set('avif')}" sizes="${sizes}">` : '';
  return `<picture data-foto="${nombre}">${avif}<source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="img/fotos/${nombre}-${anchos[0]}.jpg" srcset="${set('jpg')}" sizes="${sizes}" width="${f.ancho}" height="${f.alto}"${resto}></picture>`;
}

/* ---------- la escena de la portada: la montaña del logo y el nombre, en un solo sistema de coordenadas ----------
   viewBox 0 0 1200 712: la montaña (su símbolo mide 1000 × 597,8) centrada arriba; el nombre (trazados de Italiana) de
   pie sobre la orilla, que es el borde de abajo (y = 712). El reflejo es este mismo dibujo dado la vuelta. */
const MONT = leer('partes/montana.svg'), ROT = leer('partes/rotulo.svg');
const dDe = (svg) => /<path d="([^"]+)"/.exec(svg)[1];
const vbDe = (svg) => /<symbol id="[^"]+" viewBox="([^"]+)"/.exec(svg)[1].split(/\s+/).map(Number);
const [, , mW, mH] = vbDe(MONT), [rx, ry, rW, rH] = vbDe(ROT);
const EW = 1200, EH = 712, ROT_W = 930, rs = ROT_W / rW;
const ESCENA_VB = `0 0 ${EW} ${EH}`;
function escena() {
  const mx = (EW - mW) / 2, ty = EH - 8 - rH * rs - ry * rs;
  return `        <svg class="portada__escena" viewBox="${ESCENA_VB}" aria-hidden="true" focusable="false">
          <g id="dibujo">
            <path id="dibujo-montana" class="dibujo__montana" transform="translate(${mx.toFixed(1)} 0)" d="${dDe(MONT)}"/>
            <path class="dibujo__nombre" transform="translate(${((EW - ROT_W) / 2).toFixed(1)} ${ty.toFixed(1)}) scale(${rs.toFixed(5)})" d="${dDe(ROT)}"/>
          </g>
        </svg>`;
}

/* ---------- las dos casas ---------- */
function casas() {
  const una = (c, i) => `      <figure class="casa casa--${c.id}">
        <div class="casa__foto"><img data-foto="${c.foto}" sizes="(max-width: 759px) 100vw, 50vw"></div>
        <figcaption class="casa__pie">
          <h3 class="casa__nombre">${esc(c.nombre)}</h3>
          <p>${esc(c.que)}</p>
          <ul class="casa__mat">${c.materiales.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
        </figcaption>
      </figure>`;
  return `    <div class="casas__fotos">
${D.casas.map(una).join('\n')}
    </div>
    <div class="env casas__texto">
      <h2 class="sec-tit" id="t-casas">Las dos casas</h2>
      <p class="casas__frase">La Laguna y La Casina del Fontán están a escasos metros una de otra, en Valle de Lago, con cuatro apartamentos independientes cada una y un jacuzzi en cada jardín. Las cuidan ${esc(D.anfitriones)}.</p>
    </div>`;
}

/* ---------- el elector y las fichas ---------- */
const ESTANCIAS = [['salon', 'Salón'], ['cocina', 'Cocina'], ['dormitorio', 'Dormitorio'], ['bano', 'Baño'], ['detalle', 'Detalles']];
const fotosDe = (id) => ESTANCIAS.flatMap(([e]) => [...FOTOS.values()].filter((f) => f.apto === id && f.estancia === e));
const POR_CONFIRMAR = '<span class="pc">por confirmar</span>';
function elector() {
  return `      <div class="elector" id="elector" role="group" aria-labelledby="elector-t" hidden>
        <p class="elector__t" id="elector-t">Lo que necesito:</p>
        <div class="elector__chips">
${D.elector.map((e) => `          <button type="button" class="chip" data-rasgo="${e.id}" aria-pressed="false">${ico(e.icono, 20)}${esc(e.texto)}</button>`).join('\n')}
        </div>
        <p class="elector__cuenta" id="elector-cuenta" aria-live="polite"></p>
      </div>`;
}
function ficha(a) {
  const camas = a.camas.length;
  const fotos = fotosDe(a.id);
  const galeria = ESTANCIAS.map(([e, t]) => {
    const fs_ = fotos.filter((f) => f.estancia === e);
    if (!fs_.length) return '';
    return `<div class="galeria__grupo"><p class="galeria__eti">${t}</p><div class="galeria__fila">${fs_.map((f) => `<button type="button" class="galeria__foto" data-visor="${f.nombre}" data-apto="${a.id}" style="--ar:${(f.ancho / f.alto).toFixed(3)}"><img data-foto="${f.nombre}" data-hasta="800" sizes="240px" alt="${esc(f.alt)}"><span class="vh">Ampliar</span></button>`).join('')}</div></div>`;
  }).join('');
  const servicios = [
    a.fuego && [a.fuego.includes('pellets') ? 'llama' : 'fuego', a.fuego],
    a.cafe && ['cafe', a.cafe],
    a.rasgos.includes('jardin') && ['jardin', a.id === 'rueda' ? 'Jardincito propio con vistas' : 'Salida directa al jardín'],
    a.rasgos.includes('alturas') && ['escalera', 'Dos alturas, abuhardillado'],
    a.rasgos.includes('estudio') && ['estudio', 'Estudio diáfano'],
    a.rasgos.includes('perro') && ['pata', 'Admite una mascota'],
    a.id === 'forno' && ['horno', 'El horno de piedra antiguo, dentro'],
    a.extra && ['secador', a.extra],
  ].filter(Boolean);
  const casa = D.casas.find((c) => c.id === a.casa);
  return `        <article class="ficha" id="apto-${a.id}" data-apto="${a.id}" data-rasgos="${a.rasgos.join(' ')}" aria-labelledby="t-${a.id}">
          <div class="ficha__foto"><button type="button" class="ficha__abrir" data-visor="${a.foto}" data-apto="${a.id}"><img data-foto="${a.foto}" sizes="(max-width: 899px) 92vw, 40vw"><span class="vh">Ver las fotos de ${esc(a.nombre)}</span></button></div>
          <div class="ficha__cuerpo">
            <p class="ficha__casa">${esc(casa.nombre)}</p>
            <h4 class="ficha__nombre" id="t-${a.id}">${esc(a.nombre)}</h4>
            <p class="ficha__que">${esc(a.que)}</p>
            <dl class="ficha__cifras">
              <div><dt>${ico('cama', 22)}${camas === 1 ? 'Cama' : 'Camas'}</dt><dd><b class="cifra">${camas}</b><span>${a.camas.map(() => '135').join(' + ')} cm${a.sofacama ? ' y sofá cama' : ''}${a.camasConfirmadas === false ? ' ' + POR_CONFIRMAR : ''}</span></dd></div>
              <div><dt>${ico('personas', 22)}Plazas</dt><dd><b class="cifra">${a.plazas}</b><span>${a.sofacama ? '2 + 2 en el sofá cama ' : ''}${a.plazasConfirmadas ? '' : POR_CONFIRMAR}</span></dd></div>
              <div><dt>${ico(a.bano.includes('bañera') ? 'banera' : 'ducha', 22)}Baño</dt><dd><b class="cifra">1</b><span>${esc(a.bano.replace(/^Baño ?/, '') || 'completo')}</span></dd></div>
            </dl>
            <ul class="ficha__serv">
${servicios.map(([i, t]) => `              <li>${ico(i, 22)}<span>${esc(t)}</span></li>`).join('\n')}
            </ul>
${a.plantas ? `            <ul class="ficha__plantas">${a.plantas.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>\n` : ''}${a.nota ? `            <p class="ficha__nota">${esc(a.nota)}</p>\n` : ''}            <p class="ficha__falta" hidden></p>
            <p class="ficha__acc"><a class="enlace" href="#reservar" data-reservar="${a.id}">Ver fechas<span class="vh"> para ${esc(a.nombre)}</span></a></p>
          </div>
          <div class="galeria" role="group" aria-label="Fotos de ${esc(a.nombre)} por estancias">${galeria}</div>
        </article>`;
}
function apartamentos() {
  return D.casas.map((c) => `      <div class="aptos__casa" id="aptos-${c.id}">
        <h3 class="aptos__h"><span>${esc(c.nombre)}</span><small>${esc(c.mascotas)}</small></h3>
        <div class="fichas">
${D.apartamentos.filter((a) => a.casa === c.id).map(ficha).join('\n')}
        </div>
      </div>`).join('\n');
}
function vistazo() {
  const si = (b) => (b ? 'Sí' : '-');
  const filas = D.apartamentos.map((a) => `              <tr><th scope="row">${esc(a.nombre)}<small>${esc(D.casas.find((c) => c.id === a.casa).nombre)}</small></th><td class="cifra">${a.camas.length} × 135${a.sofacama ? ' + sofá cama' : ''}</td><td class="cifra">${a.plazas}*</td><td>${a.bano.includes('bañera') ? 'Bañera' : 'Ducha'}</td><td>${esc(a.fuego ? a.fuego.replace('Chimenea de ', '') : '-')}</td><td>${si(a.rasgos.includes('jardin'))}</td><td>${si(a.rasgos.includes('alturas'))}</td><td>${si(a.rasgos.includes('perro'))}</td></tr>`).join('\n');
  return `      <div class="vistazo" id="vistazo">
        <h3 class="sub-tit">Los ocho, de un vistazo</h3>
        <div class="tabla-caja" role="group" aria-label="Tabla comparativa de los ocho apartamentos">
          <table class="tabla">
            <caption class="vh">Los ocho apartamentos comparados</caption>
            <thead><tr><th scope="col">Apartamento</th><th scope="col">Camas</th><th scope="col">Plazas</th><th scope="col">Baño</th><th scope="col">Fuego</th><th scope="col">Jardín</th><th scope="col">Dos alturas</th><th scope="col">Mascota</th></tr></thead>
            <tbody>
${filas}
            </tbody>
          </table>
        </div>
        <p class="fino">* Plazas por confirmar con la casa: su motor admite hasta 5 personas por reserva.</p>
      </div>`;
}
const comun = () => `      <div class="comun">
        <h3 class="sub-tit">En los ocho</h3>
        <ul class="comun__lista">
${D.comun.map((s) => `          <li>${ico(s.icono, 28)}<span><b>${esc(s.nombre)}</b><small>${esc(s.detalle)}</small></span></li>`).join('\n')}
        </ul>
      </div>`;

/* ---------- el jacuzzi ---------- */
function jacuzzi() {
  const J = D.jacuzzi;
  const aMin = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  const turnos = J.turnos.map((t) => `<li class="turno" style="--de:${aMin(t.de)};--a:${aMin(t.a)}" data-de="${t.de}"><b>${esc(t.nombre)}</b><span class="cifra">${t.de} a ${t.a}</span></li>`).join('');
  return `    <div class="env jacuzzi__in">
      <div class="jacuzzi__cab">
        <p class="jacuzzi__cerrado" id="jacuzzi-cerrado" hidden>${ico('cerrado', 22)}<span></span></p>
        <h2 class="sec-tit" id="t-jacuzzi">El jacuzzi, a <span class="cifra">${J.grados}</span> °C</h2>
        <p class="sec-sub">Dos jacuzzis al aire libre, uno en el jardín de cada casa, con las montañas delante. Una hora para dos, solo adultos.</p>
      </div>
      <figure class="jacuzzi__foto"><img data-foto="jacuzzi-pareja" sizes="(max-width: 899px) 92vw, 38vw"></figure>
      <div class="jacuzzi__datos">
        <dl class="jacuzzi__precios">
${J.precios.map((p) => `          <div><dt>${esc(p.que)}</dt><dd><b class="cifra">${p.euros}</b> € la pareja</dd></div>`).join('\n')}
          <div><dt>Tiempo</dt><dd><b class="cifra">${J.minutos}</b> min</dd></div>
        </dl>
        <figure class="jornada" id="jornada" aria-labelledby="jornada-t">
          <p class="jornada__t" id="jornada-t">Los tres turnos del día</p>
          <div class="jornada__franja" aria-hidden="true"><i class="jornada__noche jornada__noche--a" id="jornada-noche-a"></i><i class="jornada__noche jornada__noche--b" id="jornada-noche-b"></i><i class="jornada__sol" id="jornada-sol"></i></div>
          <div class="jornada__horas" aria-hidden="true">${['0', '6', '12', '18', '24'].map((h) => `<span class="jornada__h cifra" style="--m:${h * 60}">${h} h</span>`).join('')}</div>
          <ol class="jornada__turnos">${turnos}</ol>
          <figcaption class="jornada__hoy" id="jornada-hoy">Mañana de 11 a 12, tarde de 16 a 17 y noche de 21 a 22: entre uno y otro se deja el agua cuatro horas, por higiene.</figcaption>
        </figure>
        <div class="luna" id="luna" hidden>
          <svg class="luna__dibujo" viewBox="-50 -50 100 100" aria-hidden="true" focusable="false"><circle class="luna__fondo" r="46"/><path class="luna__luz" id="luna-luz" d=""/><circle class="luna__borde" r="46"/></svg>
          <p class="luna__txt" id="luna-txt"></p>
        </div>
        <p class="jacuzzi__reserva">${esc(J.reserva)}</p>
        <p class="jacuzzi__normas">${J.normas.map((n) => `<span>${esc(n)}</span>`).join('')}</p>
        <p class="jacuzzi__aviso">Fuera de servicio en julio y agosto.</p>
      </div>
    </div>`;
}

/* ---------- para completar ---------- */
function extras() {
  const una = (x) => `        <article class="extra extra--${x.id}" id="extra-${x.id}">
${x.foto ? `          <div class="extra__foto"><img data-foto="${x.foto}" sizes="(max-width: 899px) 92vw, ${x.id === 'desayuno' ? '40' : '24'}vw"></div>\n` : ''}          <div class="extra__cuerpo">
            <h3 class="extra__nombre">${esc(x.nombre)}</h3>
            ${x.euros !== null ? `<p class="extra__precio"><b class="cifra">${euros(x.euros)}</b> € <span>${esc(x.unidad)}</span></p>` : ''}
            ${x.detalle ? `<p>${esc(x.detalle)}</p>` : ''}
            ${x.lleva && x.lleva.length ? `<ul class="extra__lleva">${x.lleva.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
            ${x.id === 'lena' ? '<p class="extra__hoy" id="lena-hoy" hidden></p>' : ''}
            ${x.id === 'bono' ? `<p><a class="enlace" href="${D.web}tarjetas-regalo/" target="_blank" rel="noopener">Ver los bonos en su web<span class="vh"> (se abre en otra pestaña)</span></a></p>` : ''}
          </div>
        </article>`;
  return `      <div class="extras__rejilla">
${D.extras.map(una).join('\n')}
      </div>`;
}

/* ---------- #lugar: el respaldo de la Web (sin JS, sin WebGL o mientras no monte el 3D): el perfil REAL de la senda ---------- */
function lugarRespaldo() {
  const R = SENDA.ruta, W = 1200, H = 380, mi = 70, md = 40, ar = 80, ab = 310;
  const cotas = R.map((p) => p[2]), cmin = Math.floor(Math.min(...cotas) / 50) * 50, cmax = Math.ceil(Math.max(...cotas) / 50) * 50 + 50;
  const X = (km) => mi + (km / SENDA.kmTotal) * (W - mi - md), Y = (c) => ab - ((c - cmin) / (cmax - cmin)) * (ab - ar);
  const paso = Math.max(1, Math.floor(R.length / 240));
  const pts = R.filter((_, i) => i % paso === 0 || i === R.length - 1).map((p) => `${X(p[3]).toFixed(1)} ${Y(p[2]).toFixed(1)}`);
  const linea = 'M' + pts.join('L');
  const H_ = SENDA.hitos;
  let ultimo = -1e9;
  const marcas = H_.map((h, i) => {
    const x = X(h.km), y = Y(h.cota);
    const rotulo = i === 0 || i === H_.length - 1 || x - ultimo > 130;
    if (rotulo) ultimo = x;
    const ancla = i === 0 ? 'start' : i === H_.length - 1 ? 'end' : 'middle';
    return `<g class="perfil__hito${rotulo ? '' : ' perfil__hito--mudo'}"><path d="M${x.toFixed(1)} ${(y - 5).toFixed(1)}V${(rotulo ? y - 30 : y - 14).toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/>${rotulo ? `<text x="${x.toFixed(1)}" y="${(y - 52).toFixed(1)}" text-anchor="${ancla}" class="perfil__km">km ${kmTxt(h.km)}</text><text x="${x.toFixed(1)}" y="${(y - 36).toFixed(1)}" text-anchor="${ancla}">${esc(h.nombre)}</text>` : ''}</g>`;
  }).join('');
  const ejes = [cmin, (cmin + cmax) / 2, cmax].map((c) => `<path class="perfil__reja" d="M${mi} ${Y(c).toFixed(1)}H${W - md}"/><text class="perfil__cota" x="${mi - 10}" y="${(Y(c) + 4).toFixed(1)}" text-anchor="end">${miles(c)} m</text>`).join('');
  const lista = H_.map((h) => `            <li><span class="cifra">km ${kmTxt(h.km)}</span><b>${esc(h.nombre)}</b><small class="cifra">${miles(h.cota)} m</small></li>`).join('\n');
  return `      <div class="lugar__respaldo env">
        <figure class="perfil">
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Perfil de la senda de La Laguna al Lago del Valle: sale a ${miles(SENDA.casas[0].cota)} metros y sube hasta ${miles(SENDA.destino.cota)} metros en ${KM_LAGO} kilómetros">
            ${ejes}
            <path class="perfil__area" d="${linea}L${X(SENDA.kmTotal).toFixed(1)} ${ab}L${mi} ${ab}Z"/>
            <path class="perfil__linea" d="${linea}"/>
            ${marcas}
          </svg>
          <figcaption>La senda, de la puerta al lago: <span class="cifra">${KM_LAGO} km</span>, <span class="cifra">${miles(SENDA.desnivel)} m</span> de subida y unas <span class="cifra">${tiempoTxt(SENDA.minutosAPie)}</span> de ida, a paso tranquilo.</figcaption>
        </figure>
        <ol class="lugar__hitos">
${lista}
        </ol>
      </div>`;
}

/* ---------- desde casa ---------- */
const MODO = { coche: 'En coche', pie: 'A pie' };
function distancias() {
  if (!DIST) { console.warn('  (sin data/distancias.json: «Desde casa» va sin cifras)'); return '      <p class="fino">Las distancias están por confirmar.</p>'; }
  const fecha = new Date(DIST.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const filas = DIST.orden.map((id) => {
    const s = DIST.sitios[id];
    const c = s.coche ? `${kmTxt(s.coche.km)} km · ${tiempoTxt(s.coche.minutos)}` : '-';
    const p = s.pie ? `${kmTxt(s.pie.km)} km · ${tiempoTxt(s.pie.minutos)}${s.partida ? ` desde ${esc(s.partida)}` : ' desde la puerta'}` : '-';
    return `              <tr data-sitio="${id}"><th scope="row">${esc(s.nombre)}<small>${esc(s.tipo)}</small></th><td class="cifra">${c}</td><td class="cifra">${p}</td></tr>`;
  }).join('\n');
  return `      <div class="mapa-app" data-modulo="distancias">
        <div class="tabla-caja" role="group" aria-label="Tabla: cuánto queda cada sitio desde casa">
          <table class="tabla dist__tabla">
            <caption class="vh">Kilómetros y tiempo desde La Laguna, en coche y a pie</caption>
            <thead><tr><th scope="col">Sitio</th><th scope="col">En coche</th><th scope="col">A pie</th></tr></thead>
            <tbody>
${filas}
            </tbody>
          </table>
        </div>
      </div>
      <p class="fino">En coche, rutas de OSRM sobre OpenStreetMap; a pie, por los caminos de OpenStreetMap. Calculadas el ${fecha} desde La Laguna: tiempos sin tráfico ni paradas, orientativos. La senda al lago es la misma del 3D, con su tiempo a paso de montaña; los demás tiempos a pie son a paso llano y no cuentan la cuesta. Relieve: MDT del IGN.</p>`;
}

/* ---------- Somiedo con calma ---------- */
function rutas() {
  const S = SEND ? SEND.senderos : {};
  const una = (id) => {
    const r = S[id];
    if (!r) return '';
    const desdeCasa = id === 'valle' ? `<p class="senda__casa">${ico('puerta', 22)}<span>Sale de Valle de Lago, junto a La Casina del Fontán. Es la senda de «De casa al Lago del Valle».</span></p>`
      : id === 'lagos' ? `<p class="senda__casa">${ico('puerta', 22)}<span>Acaba en Valle de Lago, en la puerta de casa. Al Alto de La Farrapona se sube en coche${DIST && DIST.sitios.saliencia ? ` (<span class="cifra">${kmTxt(DIST.sitios.saliencia.coche.km)} km</span>, <span class="cifra">${tiempoTxt(DIST.sitios.saliencia.coche.minutos)}</span>)` : ''}.</span></p>`
        : `<p class="senda__casa">${ico('coche', 22)}<span>Sale de El Llamardal${DIST && DIST.sitios.mumian ? `, a <span class="cifra">${tiempoTxt(DIST.sitios.mumian.coche.minutos)}</span> en coche` : ''}, y baja a El Coto de Buenamadre.</span></p>`;
    return `        <article class="senda" id="senda-${id}">
          <div class="senda__cab">
            <p class="senda__ref">${esc(r.ref)}</p>
            <h3 class="senda__nombre">${esc(r.citan)}</h3>
            <p class="senda__itin">${esc(r.itinerario)}</p>
          </div>
          <dl class="senda__cifras">
            <div><dt>Distancia</dt><dd><b class="cifra">${num(r.km)}</b> km</dd></div>
            <div><dt>Tiempo</dt><dd class="cifra">${esc(r.duracion)}</dd></div>
            <div><dt>Dificultad</dt><dd>${esc(r.dificultad)}</dd></div>
            <div><dt>Entre la cota más baja y la más alta</dt><dd><b class="cifra">${miles(r.desnivel)}</b> m <small class="cifra">(${miles(r.cotaMin)} a ${miles(r.cotaMax)} m)</small></dd></div>
          </dl>
          ${desdeCasa}
        </article>`;
  };
  return `      <h2 class="sec-tit" id="t-rutas">Somiedo con calma</h2>
      <p class="sec-sub">Las tres rutas que la casa recomienda, con las cifras del Parque Natural de Somiedo. Para planear el día, no para presumir.</p>
      <div class="sendas">
${['valle', 'lagos', 'mumian'].map(una).join('\n')}
      </div>
      <aside class="fauna">
        <h3 class="sub-tit">${ico('prismaticos', 26)}Osos, rebecos y corzos</h3>
        <p>${esc(D.fauna)}</p>
        <p><b>El oso se mira de lejos y en silencio:</b> con prismáticos, sin acercarse, sin salirse de los caminos y sin hacer ruido. En el hayedo de La Enraimada (ruta de Mumián), el parque pide no dejar la pista y caminar en silencio.</p>
      </aside>
      <p class="fino">Distancia, tiempo y dificultad: folletos del Parque Natural de Somiedo (PR-AS 15.1, 15 y 11). Las cotas, medidas sobre el MDT del IGN a lo largo del sendero de OpenStreetMap: no son la subida acumulada.</p>`;
}

/* ---------- libro de visitas ---------- */
const libro = () => `      <p class="sec-sub">Lo que dejaron escrito algunos huéspedes, tal como la casa lo publica en su web.</p>
      <ul class="notas" id="notas">
${D.libro.map((r) => `        <li class="nota"><blockquote${r.idioma ? ` lang="${r.idioma}"` : ''}><p>${esc(r.texto)}</p></blockquote><p class="nota__firma"><b>${esc(r.firma)}</b><span class="cifra">${esc(r.fecha)}</span></p></li>`).join('\n')}
      </ul>`;

/* ---------- reservar ---------- */
function reserva() {
  const K = D.condiciones;
  const extrasCasillas = [
    ...D.extras.filter((x) => x.euros !== null && x.id !== 'mascota').map((x) => ({ id: x.id, nombre: x.nombre, euros: x.euros, unidad: x.unidad, por: x.id === 'desayuno' || x.id === 'lena' ? 'dia' : 'vez' })),
    { id: 'jacuzzi', nombre: 'Jacuzzi (una hora)', euros: D.jacuzzi.precios[0].euros, unidad: 'la pareja', por: 'vez' },
    { id: 'jacuzzi-cava', nombre: 'Jacuzzi con cava o sidra', euros: D.jacuzzi.precios[1].euros, unidad: 'la pareja', por: 'vez' },
    { id: 'mascota', nombre: 'Mascota (solo El Bogadeiro)', euros: 15, unidad: 'la noche', por: 'noche' },
  ];
  return `      <div class="reservar__in">
        <div class="cal" data-modulo="reserva">
          <div class="cal__respaldo">
            <p>Las fechas libres y el precio se ven en el motor de reservas de la casa, y allí mismo se paga.</p>
            <p>${RESERVAR}</p>
          </div>
        </div>
        <aside class="condiciones" aria-labelledby="t-cond">
          <h3 class="sub-tit" id="t-cond">Antes de reservar</h3>
          <dl class="condiciones__horas">
            <div><dt>Entrada</dt><dd>de <b class="cifra">${K.entrada}</b> a <b class="cifra">${K.entradaHasta}</b></dd></div>
            <div><dt>Salida</dt><dd>hasta las <b class="cifra">${K.salida}</b></dd></div>
          </dl>
          <h4 class="condiciones__h">Estancia mínima</h4>
          <ul class="condiciones__lista">${K.minimos.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
          <h4 class="condiciones__h">Temporada alta</h4>
          <p class="condiciones__p">${esc(K.alta)}</p>
          <h4 class="condiciones__h">Si cancelas</h4>
          <table class="tabla condiciones__tabla">
            <caption class="vh">Qué pasa si se cancela la reserva</caption>
            <tbody>
${K.cancelacion.map((c) => `              <tr><th scope="row">${esc(c.cuando)}</th><td>${esc(c.que)}</td></tr>`).join('\n')}
            </tbody>
          </table>
          <ul class="condiciones__lista">${K.normas.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
          <p class="fino">Pago: ${esc(K.pago)}</p>
          <p class="condiciones__otra">¿Prefieres hablarlo? ${TEL} o ${CORREO}</p>
        </aside>
        <fieldset class="extras-suma" id="extras-suma" hidden>
          <legend class="sub-tit">Añade extras</legend>
          <p class="fino">Suman al resumen para que veas cuánto son. Se eligen y se pagan en su web, al reservar.</p>
          <ul>
${extrasCasillas.map((x) => `            <li><label><input type="checkbox" data-extra="${x.id}" data-euros="${x.euros}" data-por="${x.por}"><span>${esc(x.nombre)}</span><b class="cifra">${euros(x.euros)} €</b><small>${esc(x.unidad)}</small></label></li>`).join('\n')}
          </ul>
        </fieldset>
      </div>`;
}

/* ---------- contacto y cómo llegar ---------- */
function contacto() {
  const ruta = (id, desde) => {
    const s = DIST && DIST.sitios[id];
    return s && s.coche ? `          <div><dt>${esc(desde)}</dt><dd><span class="cifra contacto__t">${tiempoTxt(s.coche.minutos)}</span><span class="cifra contacto__km">${kmTxt(s.coche.km)} km</span></dd></div>` : '';
  };
  const q = `${D.nombre}, ${D.lugar.pueblo}, ${D.lugar.cp} ${D.lugar.municipio}, ${D.lugar.provincia}`;
  return `    <div class="env contacto__in">
      <div class="contacto__texto">
        <h2 class="sec-tit" id="t-contacto">Cómo llegar</h2>
        <p class="contacto__dir">${esc(D.lugar.calle)}<br><span class="cifra">${D.lugar.cp}</span> ${esc(D.lugar.municipio)}, ${esc(D.lugar.provincia)}</p>
        <p class="sec-sub">Valle de Lago está al final de la carretera que sube desde Pola de Somiedo: ocho kilómetros de cuesta, la última parte del camino.</p>
        <dl class="contacto__rutas">
${ruta('oviedo', 'Desde Oviedo')}
${ruta('aeropuerto', 'Desde el aeropuerto de Asturias')}
${ruta('pola', 'Desde Pola de Somiedo')}
        </dl>
        <ul class="contacto__medios">
          <li>${ico('tel', 24)}${TEL}<small>Teléfono</small></li>
          <li>${ico('correo', 24)}${CORREO}<small>Correo</small></li>
          <li>${ico('instagram', 24)}<a href="${C.instagram}" target="_blank" rel="noopener">@lalaguna.somiedo<span class="vh"> (Instagram, se abre en otra pestaña)</span></a><small>Instagram</small></li>
        </ul>
      </div>
      <div class="mapa" id="mapa" data-q="${esc(q)}">
        <button class="mapa__btn" type="button" id="mapa-btn">${ico('mapa', 34)}<b>Ver el mapa</b><small>Se carga Google Maps, que puede poner sus cookies.</small></button>
      </div>
    </div>`;
}

function creditos() {
  return `    <div class="pie__creditos">
      <h2 class="pie__h">Fotos y datos</h2>
      <p>Fotos: las de la casa en su web. La montaña de la portada está redibujada a partir de su logotipo. Relieve, alturas y ortofoto: © Instituto Geográfico Nacional (MDT y PNOA, CC BY 4.0). Caminos, carreteras y sitios: © colaboradores de OpenStreetMap (ODbL), rutas con OSRM. Rutas de montaña: Parque Natural de Somiedo. Parcelas de las casas: Dirección General del Catastro. Letras: Italiana y Urbanist (SIL OFL). Iconos: Phosphor (MIT).</p>
    </div>`;
}

/* ---------- los datos que leen los módulos ---------- */
function datos() {
  const json = (id, o) => `<script type="application/json" id="${id}">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
  const fotos = {};
  for (const a of D.apartamentos) fotos[a.id] = { nombre: a.nombre, fotos: fotosDe(a.id).map((f) => ({ n: f.nombre, alt: f.alt, e: ESTANCIAS.find(([e]) => e === f.estancia)[1], anchos: f.anchos, avif: f.avif })) };
  const res = {
    reservar: D.reservar, contacto: { tel: C.telefono.tel, telTxt: C.telefono.texto, correo: C.correo },
    apartamentos: D.apartamentos.map((a) => ({ id: a.id, nombre: a.nombre, casa: a.casa })),
    dispo: DISPO, minimos: D.condiciones.minimos, jacuzziCerrado: D.jacuzzi.cerrado,
  };
  const cielo = { lat: SENDA.casas[0].lat, lon: SENDA.casas[0].lon, cerrado: D.jacuzzi.cerrado, turnos: D.jacuzzi.turnos };
  const dist = DIST ? { ...DIST, kmLago: SENDA.kmTotal } : null;
  return [json('datos-fotos', fotos), json('datos-reserva', res), json('datos-cielo', cielo), dist ? json('datos-distancias', dist) : ''].join('\n');
}

/* ---------- partes y ausentes ---------- */
const partes = (html, prof = 0) => html.replace(/<!--parte:([^\s>]+)\s*-->/g, (m, ruta) => {
  const f = path.join(RAIZ, ruta);
  if (!fs.existsSync(f)) { console.warn('  (falta ' + ruta + ')'); return `<!-- sin ${ruta} -->`; }
  if (prof > 3) throw new Error('Partes anidadas de más: ' + ruta);
  return partes(fs.readFileSync(f, 'utf8').trim(), prof + 1);
});
const DE_LUGAR = new Set(['css/lugar.css', 'js/lugar.js']);
const quitarAusentes = (html) => html
  .replace(/[ \t]*<link rel="stylesheet" href="(css\/[^"?]+)"[^>]*>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <link>)'), '')))
  .replace(/[ \t]*<script src="(js\/[^"?]+)"[^>]*><\/script>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <script>)'), '')));
for (const r of DE_LUGAR) if (!existe(r)) console.warn(`  (aún no está ${r}, de Lugar 3D: la etiqueta se queda y la página usa el respaldo)`);

const fuentes = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.src.html'));
for (const src of fuentes) {
  let html = quitarAusentes(partes(fs.readFileSync(path.join(RAIZ, src), 'utf8')));
  const rep = (marca, fn) => { if (html.includes(marca)) html = html.split(marca).join(fn()); };
  html = html.replace(/\{\{KM_LAGO\}\}/g, KM_LAGO).replace(/\{\{SUBIDA_LAGO\}\}/g, miles(SENDA.desnivel));
  rep('<!--escena-vb-->', () => ESCENA_VB);
  rep('<!--escena-->', escena);
  rep('<!--casas-->', casas);
  rep('<!--elector-->', elector);
  rep('<!--apartamentos-->', apartamentos);
  rep('<!--vistazo-->', vistazo);
  rep('<!--comun-->', comun);
  rep('<!--jacuzzi-->', jacuzzi);
  rep('<!--extras-->', extras);
  rep('<!--lugar-respaldo-->', lugarRespaldo);
  rep('<!--distancias-->', distancias);
  rep('<!--rutas-->', rutas);
  rep('<!--libro-->', libro);
  rep('<!--reserva-->', reserva);
  rep('<!--contacto-->', contacto);
  rep('<!--creditos-->', creditos);
  rep('<!--menu-contacto-->', () => `${TEL}${CORREO}`);
  rep('<!--pie-donde-->', () => `${esc(D.lugar.calle)}<br><span class="cifra">${D.lugar.cp}</span> ${esc(D.lugar.municipio)}, ${esc(D.lugar.provincia)}`);
  rep('<!--pie-contacto-->', () => `${TEL}<br>${CORREO}<br><a href="${D.reservar}" target="_blank" rel="noopener">Su motor de reservas</a>`);
  rep('<!--pie-redes-->', () => `<a href="${C.instagram}" target="_blank" rel="noopener">Instagram</a><br><a href="${C.facebook}" target="_blank" rel="noopener">Facebook</a><br><a href="${C.tiktok}" target="_blank" rel="noopener">TikTok</a><br><a href="${D.web}" target="_blank" rel="noopener">Su web actual</a>`);
  rep('<!--pie-titular-->', () => `© <span id="anno">${new Date().getFullYear()}</span> ${esc(D.titular.nombre)} · NIF <span class="cifra">${D.titular.nif}</span> · Registro de turismo: por confirmar`);
  rep('<!--datos-->', datos);
  html = html.replace(/<img\b([^>]*\bdata-foto="[^"]+"[^>]*)>/g, (m, a) => picture(a.replace(/\s*\/$/, '')));
  const destino = src.replace('.src.html', '.html');
  fs.writeFileSync(path.join(RAIZ, destino), html);
  console.log(`${src} → ${destino} (${(html.length / 1024).toFixed(0)} KB)`);
}
execFileSync(process.execPath, [path.join(RAIZ, 'versionar.mjs')], { stdio: 'inherit' });
