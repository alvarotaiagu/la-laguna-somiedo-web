/* ------------------------------------------------------------------
   La Laguna Somiedo · «La montaña y su laguna» · lo común de la página (receta de ../camin-de-muniellos-web)
   - Monta los módulos con su respaldo: la portada al cargar; el 3D (Laguna.lugar, de Lugar 3D), «Desde casa» y el
     calendario al acercarse (IntersectionObserver, 900 px). Contrato: Laguna.<mod>.montar(el, { movimiento, densidad,
     webgl }) → { destruir() }. Si un módulo falla, vuelve su respaldo.
   - Cabecera, menú móvil, el elector de apartamentos, el visor de fotos (abre por NOMBRE), el cielo del jacuzzi (sol y
     luna de verdad), la cesta de leña según la fecha, el mapa a petición, cookies y el mando de maqueta (bloque 12; no
     viaja al cliente).
   Sin GSAP ni Lenis: transiciones CSS y un rAF por fotograma de scroll.
   ------------------------------------------------------------------ */
(function () {
  'use strict';

  const raiz = document.documentElement;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = !quieto;
  const sobria = () => raiz.classList.contains('densidad-sobria');
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const L = (window.Laguna = window.Laguna || {});
  const ahora = () => (L.ahora ? L.ahora() : new Date());
  const madrid = () => (L.madrid ? L.madrid() : (() => { const d = new Date(); return { anio: d.getFullYear(), mes: d.getMonth() + 1, dia: d.getDate(), hora: d.getHours(), minuto: d.getMinutes() }; })());
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const anno = $('#anno');
  if (anno) anno.textContent = ahora().getFullYear();

  // el resize de la barra del móvil (mismo ancho, poca altura) no rehace NADA (checklist punto 10)
  let anchoVista = innerWidth, altoVista = innerHeight;
  const esBarra = () => innerWidth === anchoVista && Math.abs(innerHeight - altoVista) < 160;

  /* ============ 1. ir a un sitio ============ */
  const cabAlto = () => parseFloat(getComputedStyle(raiz).getPropertyValue('--cabecera')) || 64;
  let viaje = 0, tocado = false;
  const irA = (sel) => {
    const el = typeof sel === 'string' ? $(sel) : sel;
    if (!el) return;
    const tope = el.matches('main > section') ? 0 : cabAlto() + 8;
    const y = el.getBoundingClientRect().top + scrollY - tope;
    scrollTo({ top: Math.max(0, y), behavior: quieto || sobria() ? 'auto' : 'smooth' });
    // al llegar se montan módulos por encima y la página crece: se comprueba el sitio y se corrige
    const marca = ++viaje;
    [quieto || sobria() ? 260 : 1000, quieto || sobria() ? 700 : 1600].forEach((ms) => setTimeout(() => {
      if (marca !== viaje || tocado) return;
      const d = el.getBoundingClientRect().top - tope;
      if (Math.abs(d) > 6) scrollTo({ top: Math.max(0, scrollY + d), behavior: 'auto' });
    }, ms));
  };
  ['wheel', 'touchstart', 'keydown'].forEach((ev) => addEventListener(ev, () => { tocado = true; viaje++; setTimeout(() => { tocado = false; }, 50); }, { passive: true }));

  /* ============ 2. cabecera: fondo al bajar y el enlace de la sección que se ve ============ */
  const cab = $('#cab');
  const enlaces = $$('.cab__nav a');
  const secciones = enlaces.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  let actual = null;
  function pintarCabecera() {
    cab.classList.toggle('sc', scrollY > 24);
    const y = cabAlto() + altoVista * 0.25;
    let sec = null;
    for (const s of secciones) { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) sec = s; }
    if (sec !== actual) {
      actual = sec;
      enlaces.forEach((a) => { if (sec && a.getAttribute('href') === '#' + sec.id) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    }
    // sobre las secciones de noche (jacuzzi y 3D), la cabecera también se oscurece
    const bajo = cabAlto() / 2;
    const noche = $$('.noche, #lugar').some((s) => { const r = s.getBoundingClientRect(); return r.top <= bajo && r.bottom > bajo; });
    cab.classList.toggle('sobre-noche', noche);
  }

  /* ============ 3. módulos ============ */
  const montados = new Map();
  const esperando = new Set();
  const modulo = (el) => { const m = L[el.dataset.modulo]; return m && typeof m.montar === 'function' ? m : null; };
  const opciones = () => ({ movimiento: motion && !sobria(), densidad: sobria() ? 'sobria' : 'laguna', webgl: !raiz.classList.contains('sin-webgl') });
  function fallo(el, respaldo, er) {
    console.warn('Módulo ' + el.dataset.modulo + ': se queda el respaldo', er);
    if (el.dataset.modulo !== 'portada' && el.innerHTML !== respaldo) el.innerHTML = respaldo;
    delete el.dataset.montado;
    el.classList.add('sin-modulo');
    raiz.classList.add('sin-' + el.dataset.modulo);
  }
  function montarModulo(el) {
    if (montados.has(el)) return;
    const mod = modulo(el);
    if (!mod) { esperando.add(el); if (document.readyState === 'complete') { el.classList.add('sin-modulo'); raiz.classList.add('sin-' + el.dataset.modulo); } return; }
    esperando.delete(el);
    el.classList.remove('sin-modulo');
    raiz.classList.remove('sin-' + el.dataset.modulo);
    const respaldo = el.innerHTML;
    try {
      const inst = mod.montar(el, opciones());
      montados.set(el, { inst, respaldo });
      if (inst && inst.listo && typeof inst.listo.catch === 'function') inst.listo.catch((er) => { try { inst.destruir && inst.destruir(); } catch (e) { /* nada */ } fallo(el, respaldo, er); });
    } catch (er) {
      fallo(el, respaldo, er);
      montados.set(el, { inst: null, respaldo });
    }
  }
  const reintentar = () => { if (esperando.size) [...esperando].forEach(montarModulo); };
  addEventListener('load', () => { reintentar(); esperando.forEach((el) => { el.classList.add('sin-modulo'); raiz.classList.add('sin-' + el.dataset.modulo); }); });
  function remontarTodos() {
    [...montados].forEach(([el, { inst, respaldo }]) => {
      try { inst && inst.destruir && inst.destruir(); } catch (er) { console.warn(er); }
      if (el.dataset.modulo !== 'portada') el.innerHTML = respaldo;
      el.classList.remove('sin-modulo', 'es-montado');
      delete el.dataset.montado;
      montados.delete(el);
      montarModulo(el);
    });
  }
  const alCargar = $$('[data-modulo="portada"]');
  alCargar.forEach(montarModulo);
  const resto = $$('[data-modulo]').filter((el) => !alCargar.includes(el));
  if ('IntersectionObserver' in window) {
    const ioMod = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { ioMod.unobserve(e.target); montarModulo(e.target); }
    }), { rootMargin: '900px 0px' });
    resto.forEach((el) => ioMod.observe(el));
  } else resto.forEach(montarModulo);
  const deModulo = (t) => !!t.closest('[data-modulo="lugar"][data-montado]');

  /* ============ 4. menú ============ */
  const btnMenu = $('#menu-btn'), menu = $('#menu-movil');
  const cerrarMenu = () => {
    document.body.classList.remove('menu');
    btnMenu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-hidden', 'true');
  };
  btnMenu.addEventListener('click', () => {
    const abierto = document.body.classList.toggle('menu');
    btnMenu.setAttribute('aria-expanded', String(abierto));
    menu.setAttribute('aria-hidden', String(!abierto));
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu')) { cerrarMenu(); btnMenu.focus(); } });

  /* ============ 5. el elector: lo que no encaja se apaga (con color, nunca con opacidad en el texto) ============ */
  const elector = $('#elector');
  const NOMBRE_RASGO = {};
  if (elector) {
    elector.hidden = false;
    $$('.chip', elector).forEach((c) => { NOMBRE_RASGO[c.dataset.rasgo] = c.textContent.trim().toLowerCase(); });
    const fichas = $$('.ficha[data-rasgos]');
    const cuenta = $('#elector-cuenta');
    const aplicar = () => {
      const pedidos = $$('.chip[aria-pressed="true"]', elector).map((c) => c.dataset.rasgo);
      let n = 0;
      fichas.forEach((f) => {
        const tiene = f.dataset.rasgos.split(' ');
        const faltan = pedidos.filter((r) => !tiene.includes(r));
        const ok = !faltan.length;
        if (ok) n++;
        f.classList.toggle('no-encaja', !ok);
        f.classList.toggle('encaja', ok && pedidos.length > 0);
        const nota = $('.ficha__falta', f);
        nota.hidden = ok;
        nota.textContent = ok ? '' : 'No encaja: ' + faltan.map((r) => NOMBRE_RASGO[r]).join(', ') + '.';
      });
      cuenta.textContent = pedidos.length ? (n === 0 ? 'Ninguno lo tiene todo: quita alguna condición.' : n === 1 ? 'Encaja uno de los ocho.' : `Encajan ${n} de los ocho.`) : '';
    };
    elector.addEventListener('click', (e) => {
      const c = e.target.closest('.chip');
      if (!c) return;
      c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true'));
      aplicar();
    });
    L.elector = { aplicar, pedir: (ids) => { $$('.chip', elector).forEach((c) => c.setAttribute('aria-pressed', String(ids.includes(c.dataset.rasgo)))); aplicar(); } };
  }

  /* ============ 6. el visor de fotos: por NOMBRE (checklist 11) ============ */
  const visor = $('#visor');
  const FOTOS = (() => { try { return JSON.parse($('#datos-fotos').textContent); } catch (e) { return {}; } })();
  let serie = [], pos = 0, desde = null;
  const urlFoto = (f, w) => 'img/fotos/' + f.n + '-' + w + '.jpg';
  function mostrar(i) {
    pos = (i + serie.length) % serie.length;
    const f = serie[pos], img = $('#visor-img');
    const chica = f.anchos[0], grande = f.anchos[f.anchos.length - 1];
    img.src = urlFoto(f, chica);                     // primero la de 800 (en caché), luego la grande
    img.alt = f.alt;
    img.dataset.nombre = f.n;
    const g = new Image();
    g.onload = () => { if (img.dataset.nombre === f.n) img.src = g.src; };
    g.src = urlFoto(f, grande);
    $('#visor-pie').textContent = f.e + '. ' + f.alt;
    $('#visor-cuenta').textContent = (pos + 1) + ' de ' + serie.length;
  }
  function abrirVisor(apto, nombre, origen) {
    const grupo = FOTOS[apto];
    if (!grupo || !visor) return;
    serie = grupo.fotos;
    const i = serie.findIndex((f) => f.n === nombre);
    desde = origen || null;
    $('#visor-tit').textContent = grupo.nombre;
    mostrar(i < 0 ? 0 : i);
    if (typeof visor.showModal === 'function') visor.showModal(); else visor.setAttribute('open', '');
    document.body.classList.add('con-visor');
  }
  if (visor) {
    const cerrar = () => { if (visor.open && visor.close) visor.close(); else visor.removeAttribute('open'); };
    visor.addEventListener('close', () => { document.body.classList.remove('con-visor'); if (desde) desde.focus(); });
    $('#visor-cerrar').addEventListener('click', cerrar);
    $('#visor-ant').addEventListener('click', () => mostrar(pos - 1));
    $('#visor-sig').addEventListener('click', () => mostrar(pos + 1));
    visor.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') mostrar(pos - 1); if (e.key === 'ArrowRight') mostrar(pos + 1); });
    visor.addEventListener('click', (e) => { if (e.target === visor) cerrar(); });
    // deslizar con el dedo
    let x0 = null;
    visor.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    visor.addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 50) mostrar(pos + (e.clientX < x0 ? 1 : -1)); x0 = null; });
  }
  L.visor = { abrir: abrirVisor, estado: () => ({ abierto: !!(visor && visor.open), nombre: $('#visor-img') && $('#visor-img').dataset.nombre, pos }) };

  /* ============ 7. enlaces internos, «Ver fechas» de cada apartamento y el visor ============ */
  L.reservar = function (apto) {
    if (apto && L.reserva && L.reserva.apto) L.reserva.apto(apto);
    cerrarMenu();
    irA('#reservar');
  };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || deModulo(e.target)) return;
    const v = e.target.closest('[data-visor]');
    if (v) { e.preventDefault(); abrirVisor(v.dataset.apto, v.dataset.visor, v); return; }
    const r = e.target.closest('[data-reservar]');
    if (r) { e.preventDefault(); L.reservar(r.getAttribute('data-reservar')); return; }
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const destino = a.getAttribute('href');
    if (destino.length < 2 || !$(destino)) return;
    e.preventDefault();
    cerrarMenu();
    irA(destino);
    setTimeout(() => {
      const t = $(destino);
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true });
    }, quieto ? 50 : 900);
  });

  /* ============ 8. el cielo del jacuzzi: puesta de sol y luna de las 21:00, de verdad (contenido: también con
     movimiento reducido). Con ?fecha= y ?hora= se prueba cualquier día. ============ */
  (function () {
    const nodo = $('#datos-cielo');
    if (!nodo || !L.cielo || !L.desdeMadrid) return;
    const K = JSON.parse(nodo.textContent), m = madrid();
    const hm = (d) => d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
    const mediodia = L.desdeMadrid(m.anio, m.mes, m.dia, 12, 0);
    const puesta = L.cielo.puesta(mediodia, K.lat, K.lon);
    const minDe = (d) => { const p = L.madrid(d); return p.hora * 60 + p.minuto; };
    const pm = minDe(puesta), salida = minDe(L.cielo.salida(mediodia, K.lat, K.lon));
    const cerrado = K.cerrado.includes(m.mes);
    const hoyTxt = $('#jornada-hoy');
    const fechaTxt = m.dia + ' de ' + MESES[m.mes - 1];
    const noche21 = L.desdeMadrid(m.anio, m.mes, m.dia, 21, 0);
    const luna = L.cielo.luna(noche21, K.lat, K.lon);
    const fase = L.cielo.nombreFase(luna.fase);
    const pct = Math.round(luna.fraccion * 100);
    const franja = $('.jornada__franja');
    if (franja) {
      franja.style.setProperty('--sale', salida);
      franja.style.setProperty('--pone', pm);
      franja.classList.add('con-sol');
    }
    const turnoNoche = $('.turno[data-de="21:00"]');
    if (hoyTxt) {
      hoyTxt.innerHTML = (cerrado ? '<b>Hoy, ' + fechaTxt + ', el jacuzzi está cerrado</b> (julio y agosto). ' : 'Hoy, ' + fechaTxt + ': ') +
        'el sol se pone a las <b class="cifra">' + hm(puesta) + '</b>' + (pm < 21 * 60 ? ', así que el turno de las 21:00 es de noche cerrada' : pm < 22 * 60 ? ', en mitad del turno de las 21:00' : '') + '.' +
        ' <small>Puesta sobre el horizonte del mar: detrás de las montañas de Valle de Lago se va antes.</small>';
    }
    if (turnoNoche) turnoNoche.classList.add(pm < 21 * 60 ? 'es-noche' : 'es-ocaso');
    const caja = $('#luna');
    if (caja) {
      // la parte iluminada de la luna: un disco con la sombra de su fase (terminador como elipse)
      const r = 46, k = Math.cos(luna.fase * 2 * Math.PI), ladoLuz = luna.fase < 0.5 ? 1 : -1;
      const rx = Math.abs(k) * r, barre = k > 0 ? (ladoLuz > 0 ? 0 : 1) : (ladoLuz > 0 ? 1 : 0);
      $('#luna-luz').setAttribute('d', `M0 ${-r}A${r} ${r} 0 0 ${ladoLuz > 0 ? 1 : 0} 0 ${r}A${rx.toFixed(2)} ${r} 0 0 ${barre} 0 ${-r}Z`);
      $('#luna-txt').innerHTML = 'Esta noche a las 21:00: <b>' + fase + '</b>, iluminada al <span class="cifra">' + pct + ' %</span>' +
        (luna.altura > 3 ? ', ya por encima del horizonte.' : ', todavía por debajo del horizonte a esa hora.');
      caja.hidden = false;
    }
    const aviso = $('#jacuzzi-cerrado');
    if (aviso && cerrado) { $('span', aviso).textContent = 'Cerrado en julio y agosto: hoy, ' + fechaTxt + ', no hay turnos.'; aviso.hidden = false; }
    L.jacuzzi = { puesta: hm(puesta), luna: { fase, pct, altura: luna.altura }, cerrado };
  })();

  /* ============ 9. la cesta de leña según la fecha (del 1 de octubre al 1 de mayo) ============ */
  (function () {
    const p = $('#lena-hoy');
    if (!p) return;
    const m = madrid(), hay = m.mes >= 10 || m.mes <= 4 || (m.mes === 5 && m.dia === 1);
    p.innerHTML = hay ? '<b>Hoy se puede pedir.</b>' : '<b>Ahora no hay:</b> vuelve el 1 de octubre.';
    p.classList.toggle('es-no', !hay);
    p.hidden = false;
    const extra = $('#extra-lena');
    if (extra) extra.classList.toggle('fuera-de-fecha', !hay);
  })();

  /* ============ 10. cookies (y el mando se aparta mientras están) ============ */
  const ck = $('#cookies');
  const LLAVE = 'laguna-cookies';
  const leer = () => { try { return localStorage.getItem(LLAVE); } catch (e) { return null; } };
  const guardar = (v) => { try { localStorage.setItem(LLAVE, v); } catch (e) { /* sin almacenamiento */ } };
  let verMando = () => {};
  const cerrarCk = (v) => { guardar(v); ck.hidden = true; verMando(); };
  $('#ck-si').addEventListener('click', () => cerrarCk('si'));
  $('#ck-no').addEventListener('click', () => cerrarCk('no'));
  $('#abrir-cookies').addEventListener('click', () => { ck.hidden = false; verMando(); $('#ck-si').focus(); });
  if (!leer()) ck.hidden = false;

  /* ============ 11. mapa de Google solo al pedirlo (sin clave de API) ============ */
  const mapaBtn = $('#mapa-btn');
  if (mapaBtn) mapaBtn.addEventListener('click', () => {
    const marco = document.createElement('iframe');
    const q = $('#mapa').dataset.q;
    marco.src = 'https://www.google.com/maps?q=' + encodeURIComponent(q) + '&z=14&output=embed';
    marco.loading = 'lazy';
    marco.title = 'Mapa con Valle de Lago (Somiedo) y los apartamentos';
    marco.referrerPolicy = 'no-referrer-when-downgrade';
    $('#mapa').appendChild(marco);
    mapaBtn.remove();
  });

  /* ============ con el scroll (un rAF por fotograma, pasivo) ============ */
  let pend = 0;
  function alScroll() { pend = 0; pintarCabecera(); reintentar(); }
  addEventListener('scroll', () => { if (!pend) pend = requestAnimationFrame(alScroll); }, { passive: true });
  pintarCabecera();

  /* ============ 12. MANDO DE MAQUETA (no viaja al cliente) ============ */
  const mando = $('#mando');
  if (mando && raiz.classList.contains('revision')) {
    verMando = () => { mando.hidden = !ck.hidden; };
    const botones = $$('button[data-densidad]', mando);
    const pintarMando = () => botones.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.densidad === 'sobria') === sobria())));
    botones.forEach((b) => b.addEventListener('click', () => {
      const antes = sobria();
      raiz.classList.toggle('densidad-sobria', b.dataset.densidad === 'sobria');
      const u = new URL(location.href);
      if (b.dataset.densidad === 'sobria') u.searchParams.set('densidad', 'sobria'); else u.searchParams.delete('densidad');
      history.replaceState(null, '', u);
      pintarMando();
      if (antes === sobria()) return;
      remontarTodos();
      document.dispatchEvent(new CustomEvent('laguna:densidad', { detail: sobria() ? 'sobria' : 'laguna' }));
    }));
    pintarMando();
    verMando();
  }
  /* fin del MANDO DE MAQUETA */

  /* ============ 13. resize de verdad (no el de la barra del móvil) ============ */
  let tRes = 0;
  addEventListener('resize', () => {
    if (esBarra()) return;
    clearTimeout(tRes);
    tRes = setTimeout(() => {
      anchoVista = innerWidth; altoVista = innerHeight;
      document.dispatchEvent(new CustomEvent('laguna:resize'));
      alScroll();
    }, 200);
  });

  // recargar a media página: se entra arriba (checklist 12)
  addEventListener('pageshow', () => { if (!location.hash && scrollY > 0) scrollTo(0, 0); });

  L.web = { motion, quieto, sobria, irA, montados, get altoVista() { return altoVista; } };
  document.dispatchEvent(new CustomEvent('laguna:web'));
})();
