/* ------------------------------------------------------------------
   La Laguna Somiedo · lugar.js · «De casa al Lago del Valle» (agente Lugar 3D)
   window.Laguna.lugar.montar(el, { movimiento, densidad, webgl })
     → { destruir(), estado(), ver3d(), verPlano(), irA(km) }

   Empieza en las dos casas de Valle de Lago (volúmenes sobre su planta del
   Catastro) y, con el scroll, la cámara sigue la senda real del PR-AS 15.1
   (OpenStreetMap) valle arriba hasta el Lago del Valle, cuyo agua refleja el
   valle. Relieve (MDT05/MDT25) y ortofoto (PNOA) del IGN, CC BY 4.0. El sol es
   el de ahora (Laguna.ahora(), que admite ?fecha= y ?hora=) y el relieve echa
   su sombra (se calcula aquí, sin GPU, solo cuando el sol cambia).
   - Three.js 0.160.0, copia propia en vendor/, pedido con import() (desde
     js/lugar/escena.js) solo cuando hace falta; nunca en el móvil antes de
     pulsar el botón.
   - Plan B en el mismo hueco (sin WebGL, movimiento reducido, «sobria»,
     ahorro de datos, móvil antes del botón, navegador automatizado y mientras
     carga el 3D): el plano de la senda a tinta, con las curvas de nivel, la
     sombra que hace ahora el relieve, el perfil y una regla para recorrerla.
   El HTML que trae `el` es el respaldo: se guarda y se repone al destruir.
   Parámetros: ?ligera · ?fps · ?sin-webgl · ?lugar=3d (fuerza el 3D en un
   navegador automatizado; solo para pruebas).
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var L = (window.Laguna = window.Laguna || {});
  if (L.lugar && L.lugar.montar) return;

  var SCRIPT = (document.currentScript && document.currentScript.src) || '';
  var RAIZ = SCRIPT ? new URL('../', SCRIPT).href : new URL('./', location.href).href;
  var VER = SCRIPT.indexOf('?') > 0 ? SCRIPT.slice(SCRIPT.indexOf('?')) : '';    // la misma huella que le ponga versionar.mjs
  var URLS = {
    senda: RAIZ + 'data/lugar-senda.json' + VER,
    escena: RAIZ + 'data/lugar-escena.json' + VER,
    img: RAIZ + 'img/lugar/',
    modulo: RAIZ + 'js/lugar/escena.js' + VER,
    three: RAIZ + 'vendor/three-0.160.0.module.min.js',
    ver: VER,
  };
  var RAD = Math.PI / 180;
  var PARAMS = new URLSearchParams(location.search);

  /* ============ utilidades ============ */
  var lim = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var suave = function (a, b, x) { var t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var coma = function (v, d) { return v.toFixed(d === undefined ? 1 : d).replace('.', ','); };
  var miles = function (v) { v = Math.round(v); return v >= 1000 ? Math.floor(v / 1000) + '.' + String(v % 1000).padStart(3, '0') : String(v); };
  var hexA = function (c) { return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); };
  var mezcla = function (a, b, t) { var x = hexA(a), y = hexA(b); return '#' + x.map(function (v, i) { return pad(Math.round(lim(lerp(v, y[i], t), 0, 255)).toString(16)); }).join(''); };
  var RUMBOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
  var rumbo = function (az) { return RUMBOS[Math.round((((az % 360) + 360) % 360) / 45) % 8]; };
  function duracion(min) { var h = Math.floor(min / 60), m = Math.round(min % 60); return h ? h + ' h' + (m ? ' ' + m + ' min' : '') : m + ' min'; }
  function ahora() {
    try { if (L.ahora) { var f = L.ahora(); if (f instanceof Date && !isNaN(f)) return f; } } catch (e) { /* sin ahora.js */ }
    return new Date();
  }
  var fechaFijada = function () { return PARAMS.has('fecha') || PARAMS.has('hora'); };
  var fmtHora = null;
  function horaDe(f) {
    try { fmtHora = fmtHora || new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false }); return fmtHora.format(f); }
    catch (e) { return pad(f.getHours()) + ':' + pad(f.getMinutes()); }
  }

  /* ============ el sol (NOAA / Meeus) ============ */
  // { azimut (desde el norte, hacia el este), altura (aparente, con refracción), alturaGeometrica } en grados
  function sol(f, lat, lon) {
    var jd = f.valueOf() / 864e5 + 2440587.5, T = (jd - 2451545) / 36525;
    var L0 = (((280.46646 + T * (36000.76983 + T * 0.0003032)) % 360) + 360) % 360;
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T), Mr = M * RAD;
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
    var om = (125.04 - 1934.136 * T) * RAD;
    var lam = (L0 + C - 0.00569 - 0.00478 * Math.sin(om)) * RAD;
    var eps = (23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(om)) * RAD;
    var dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    var y = Math.tan(eps / 2); y *= y;
    var L0r = L0 * RAD;
    var eqT = 4 / RAD * (y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r) - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr));
    var minUTC = (((f.valueOf() % 864e5) + 864e5) % 864e5) / 6e4;
    var tst = (((minUTC + eqT + 4 * lon) % 1440) + 1440) % 1440;
    var ha = (tst / 4 - 180) * RAD, la = lat * RAD;
    var cosZ = lim(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha), -1, 1);
    var geo = 90 - Math.acos(cosZ) / RAD;
    var az = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) / RAD + 180 + 360) % 360;
    var refr = geo > -1 ? 1.02 / Math.tan((geo + 10.3 / (geo + 5.11)) * RAD) / 60 : 0;      // Bennett, en grados
    return { azimut: az, altura: geo + refr, alturaGeometrica: geo };
  }

  /* ============ la luna (fórmulas de SunCalc, V. Agafonkin) ============ */
  var J1970 = 2440588, J2000 = 2451545, OBL = RAD * 23.4397;
  var diasJ = function (f) { return f.valueOf() / 864e5 - 0.5 + J1970 - J2000; };
  var ascRec = function (l, b) { return Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)); };
  var declin = function (l, b) { return Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l)); };
  function luna(f, lat, lon) {
    var d = diasJ(f), phi = RAD * lat;
    var Lm = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
    var l = Lm + RAD * 6.289 * Math.sin(M), b = RAD * 5.128 * Math.sin(F), dist = 385001 - 20905 * Math.cos(M);
    var ra = ascRec(l, b), dec = declin(l, b);
    var Ms = RAD * (357.5291 + 0.98560028 * d), Ls = Ms + RAD * (1.9148 * Math.sin(Ms) + 0.02 * Math.sin(2 * Ms) + 0.0003 * Math.sin(3 * Ms)) + RAD * 102.9372 + Math.PI;
    var sra = ascRec(Ls, 0), sdec = declin(Ls, 0);
    var H = RAD * (280.16 + 360.9856235 * d) + RAD * lon - ra;
    var alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD;
    var az = (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / RAD + 180 + 360) % 360;
    var fi = Math.acos(Math.sin(sdec) * Math.sin(dec) + Math.cos(sdec) * Math.cos(dec) * Math.cos(sra - ra));
    var inc = Math.atan2(149598000 * Math.sin(fi), dist - 149598000 * Math.cos(fi));
    var ang = Math.atan2(Math.cos(sdec) * Math.sin(sra - ra), Math.sin(sdec) * Math.cos(dec) - Math.cos(sdec) * Math.sin(dec) * Math.cos(sra - ra));
    return { alt: alt, az: az, luz: (1 + Math.cos(inc)) / 2, fase: 0.5 + 0.5 * inc * (ang < 0 ? -1 : 1) / Math.PI };
  }

  /* ============ el cielo según la altura del sol (colores sRGB) ============ */
  var CIELO = [            // [altura del sol, cenit, horizonte, luz del sol]
    [-18, '#03050b', '#090d1a', '#000000'],
    [-9, '#08102a', '#1d2443', '#000000'],
    [-4, '#1e2b55', '#7c5566', '#4a2a2a'],
    [0, '#365089', '#e39272', '#c8603c'],
    [4, '#5277b3', '#f1c19a', '#f0a070'],
    [12, '#6890c8', '#d8e1e8', '#fbe0c0'],
    [35, '#4a7fc0', '#cad9e6', '#fff6ea'],
  ];
  function cieloPara(alt) {
    if (alt <= CIELO[0][0]) return { cenit: CIELO[0][1], horizonte: CIELO[0][2], sol: CIELO[0][3] };
    for (var i = 1; i < CIELO.length; i++) {
      if (alt <= CIELO[i][0]) {
        var a = CIELO[i - 1], b = CIELO[i], t = (alt - a[0]) / (b[0] - a[0]);
        return { cenit: mezcla(a[1], b[1], t), horizonte: mezcla(a[2], b[2], t), sol: mezcla(a[3], b[3], t) };
      }
    }
    var u = CIELO[CIELO.length - 1]; return { cenit: u[1], horizonte: u[2], sol: u[3] };
  }
  function fraseCielo(f, lat, lon) {
    var s = sol(f, lat, lon), h = horaDe(f), ini = fechaFijada() ? 'A las ' + h : 'Ahora, ' + h;
    if (s.altura > 0.5) return ini + ': el sol está al ' + rumbo(s.azimut) + ', a ' + Math.round(s.altura) + '° sobre el horizonte.';
    if (s.altura > -6) return ini + ': el sol está justo bajo el horizonte, al ' + rumbo(s.azimut) + '.';
    var l = luna(f, lat, lon);
    return ini + ': es de noche en el valle' + (l.alt > 0 && l.luz > 0.05 ? '; la luna está al ' + rumbo(l.az) + ', a ' + Math.round(l.alt) + '°.' : '.');
  }

  /* ============ datos ============ */
  var cacheJSON = {};
  function json(url) {
    if (!cacheJSON[url]) cacheJSON[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
    return cacheJSON[url];
  }
  // alturas: PNG RGB → metros ((R·256 + G) / 10 − 100)
  function cargarAlturas(info) {
    return fetch(URLS.img + info.archivo + URLS.ver).then(function (r) { if (!r.ok) throw new Error('alturas ' + r.status); return r.blob(); })
      .then(function (b) {
        var op = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
        return window.createImageBitmap ? createImageBitmap(b, op).catch(function () { return createImageBitmap(b); }) : Promise.reject(new Error('sin createImageBitmap'));
      })
      .then(function (bmp) {
        var c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
        var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
        var d = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, out = new Float32Array(n);
        for (var i = 0; i < n; i++) out[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 10 - 100;
        if (bmp.close) bmp.close();
        if (c.width !== info.nx || c.height !== info.nz) throw new Error('alturas: tamaño inesperado');
        return { x0: info.x0, z0: info.z0, paso: info.paso, nx: info.nx, nz: info.nz, x1: info.x0 + info.paso * (info.nx - 1), z1: info.z0 + info.paso * (info.nz - 1), h: out };
      });
  }
  // bilineal sobre una rejilla de alturas
  function muestreador(r) {
    var w = r.nx, hh = r.nz, a = r.h, ip = 1 / r.paso;
    return function (x, z) {
      var fx = lim((x - r.x0) * ip, 0, w - 1.0001), fz = lim((z - r.z0) * ip, 0, hh - 1.0001);
      var i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * w + i;
      return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v;
    };
  }

  /* ============ la sombra del relieve (sin GPU) ============ */
  // ¿Le da el sol a cada celda de la rejilla `r`? Marcha hacia el sol por las alturas (pasos que crecen) y compara la
  // pendiente máxima con la altura del sol, con la penumbra del disco. Escribe 0..1 en out (Float32Array nx·nz), de
  // la fila j0 a la j1. `hExtra(x, z)` (opcional) suma alturas (los edificios del pueblo, para que echen su sombra).
  function sombraRelieve(r, hFn, az, alt, out, j0, j1, hMax) {
    var dx = Math.sin(az * RAD), dz = -Math.cos(az * RAD), tanS = Math.tan(alt * RAD);
    var wd = 0.0047 * (1 + tanS * tanS), nx = r.nx;
    for (var j = j0; j < j1; j++) {
      for (var i = 0; i < nx; i++) {
        var luz = 0;
        if (alt > -1) {
          var x = r.x0 + i * r.paso, z = r.z0 + j * r.paso, y = hFn(x, z) + 1.5, t = Math.max(6, r.paso * 0.75), maxT = -10;
          while (t < 12000) {
            var a = (hFn(x + dx * t, z + dz * t) - y) / t;
            if (a > maxT) { maxT = a; if (maxT > tanS + wd) break; }
            if (y + (tanS + wd) * t > hMax) break;
            t += Math.min(t * 0.12 + r.paso * 0.5, 160);
          }
          luz = suave(-wd, wd, tanS - maxT);
        }
        out[j * nx + i] = luz;
      }
    }
  }
  // Por tandas de ~8 ms (no bloquea el scroll). Devuelve una promesa con out.
  function sombraPorTandas(r, hFn, az, alt, hMax, cancelado) {
    var out = new Float32Array(r.nx * r.nz), j = 0;
    return new Promise(function (ok, mal) {
      function tanda() {
        if (cancelado && cancelado()) return mal(new Error('cancelado'));
        var t0 = performance.now();
        while (j < r.nz && performance.now() - t0 < 8) { sombraRelieve(r, hFn, az, alt, out, j, j + 1, hMax); j++; }
        if (j < r.nz) setTimeout(tanda, 0); else ok(out);
      }
      tanda();
    });
  }

  /* ============ la senda: interpolación por km ============ */
  function senderista(senda) {
    var R = senda.ruta, n = R.length, km = new Float64Array(n);
    for (var i = 0; i < n; i++) km[i] = R[i][3];
    function idx(k) {      // búsqueda binaria: R[i].km ≤ k < R[i+1].km
      var a = 0, b = n - 1;
      if (k <= km[0]) return 0;
      if (k >= km[b]) return b - 1;
      while (b - a > 1) { var m = (a + b) >> 1; if (km[m] <= k) a = m; else b = m; }
      return a;
    }
    function en(k) {
      var i = idx(k), t = lim((k - km[i]) / Math.max(km[i + 1] - km[i], 1e-9), 0, 1), p = R[i], q = R[i + 1];
      return { lon: lerp(p[0], q[0], t), lat: lerp(p[1], q[1], t), cota: lerp(p[2], q[2], t), km: lim(k, 0, km[n - 1]) };
    }
    var hitos = senda.hitos.slice().sort(function (a, b) { return a.km - b.km; });
    function hitoEn(k) {
      var cerca = null, sig = null;
      for (var i = 0; i < hitos.length; i++) {
        var h = hitos[i];
        if (Math.abs(h.km - k) <= 0.12 && (!cerca || Math.abs(h.km - k) < Math.abs(cerca.km - k))) cerca = h;
        if (h.km > k + 0.12 && !sig) sig = h;
      }
      var prev = null;
      for (var q = hitos.length - 1; q >= 0; q--) if (hitos[q].km < k - 0.12) { prev = hitos[q]; break; }
      return { aqui: cerca, siguiente: sig, anterior: prev };
    }
    return { en: en, hitoEn: hitoEn, hitos: hitos, total: km[n - 1], n: n };
  }
  // la frase del punto de la senda: «km 3,5 · 1.308 m · Cruce del río del Valle»
  function lectura(S, k) {
    var p = S.en(k), h = S.hitoEn(k), txt = 'km ' + coma(p.km) + ' · ' + miles(p.cota) + ' m';
    if (h.aqui) txt += ' · ' + (h.aqui.tipo === 'casa' || h.aqui.tipo === 'destino' ? '' : 'en ') + h.aqui.nombre;
    else if (h.siguiente) txt += ' · ' + h.siguiente.nombre + ', a ' + coma(h.siguiente.km - k) + ' km';
    return txt;
  }

  /* ============ proyección: lat/lon → metros locales (x al este, z al sur) ============ */
  function proyector(o) { return function (lat, lon) { return [(lon - o.lon) * o.kx, (o.lat - lat) * o.kz]; }; }

  /* ============ plan B: el plano de la senda, a tinta ============ */
  function planB(cont, senda, escena, S, opciones) {
    var P = escena.plano, pr = proyector(escena.origen), W = P.x1 - P.x0, H = P.z1 - P.z0;
    var ruta = senda.ruta.map(function (q) { return pr(q[1], q[0]); });
    var d = ruta.map(function (q, i) { return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('');
    var lago = escena.lago.orilla.map(function (q, i) { return (i ? 'L' : 'M') + q[0] + ' ' + q[1]; }).join('') + 'Z' +
      (escena.lago.isla.length ? escena.lago.isla.map(function (q, i) { return (i ? 'L' : 'M') + q[0] + ' ' + q[1]; }).join('') + 'Z' : '');
    var compacto = !!opciones.compacto;
    // el perfil: km en x, cota en y (exagerada; se dice en el pie)
    var cMin = senda.cotaMin - 20, cMax = senda.cotaMax + 40, PW = 1000, PH = 220, ex = (PW / (S.total * 1000)) / (PH / (cMax - cMin));
    var px = function (k) { return k / S.total * PW; }, py = function (c) { return PH - (c - cMin) / (cMax - cMin) * PH; };
    var perfilD = senda.ruta.map(function (q, i) { return (i ? 'L' : 'M') + px(q[3]).toFixed(1) + ' ' + py(q[2]).toFixed(1); }).join('');
    var marcas = S.hitos.map(function (h, i) {
      var q = pr(h.lat, h.lon), casa = h.tipo === 'casa', lagoH = h.tipo === 'destino';
      return '<g class="lugar__marca' + (casa ? ' lugar__marca--casa' : '') + (lagoH ? ' lugar__marca--lago' : '') + '" data-km="' + h.km + '" transform="translate(' + q[0].toFixed(1) + ' ' + q[1].toFixed(1) + ')">' +
        (casa ? '<rect x="-34" y="-34" width="68" height="68" transform="rotate(45)"/>' : '<circle r="' + (lagoH ? 46 : 30) + '"/>') +
        (compacto && !casa && !lagoH ? '' : '<text class="lugar__marca-txt" x="60" y="-40">' + esc(h.nombre) + '</text>') + '</g>';
    }).join('');
    var ticks = '';
    for (var k = 0; k <= Math.floor(S.total); k++) ticks += '<g transform="translate(' + px(k).toFixed(1) + ' 0)"><line y1="' + PH + '" y2="' + (PH + 8) + '"/><text y="' + (PH + 26) + '">' + k + '</text></g>';
    var hitosPerfil = S.hitos.map(function (h) { return '<line class="lugar__perfil-hito" x1="' + px(h.km).toFixed(1) + '" x2="' + px(h.km).toFixed(1) + '" y1="' + py(h.cota).toFixed(1) + '" y2="' + PH + '"/>'; }).join('');
    var lista = S.hitos.map(function (h) {
      return '<li><button type="button" class="lugar__hito-btn" data-km="' + h.km + '"><span class="lugar__hito-km">' + coma(h.km) + '</span>' +
        '<span class="lugar__hito-nom">' + esc(h.nombre) + '</span><span class="lugar__hito-cota">' + miles(h.cota) + ' m</span></button></li>';
    }).join('');
    var cas = senda.casas[1];
    var html =
      '<div class="lugar__plano' + (compacto ? ' lugar__plano--compacto' : '') + '">' +
        (compacto ? '' :
        '<dl class="lugar__cifras">' +
          '<div><dt>A pie, solo ida</dt><dd>' + coma(senda.kmTotal) + '<small> km</small></dd></div>' +
          '<div><dt>Andando con calma</dt><dd>' + duracion(senda.minutosAPie).replace(/ (h|min)/g, '<small> $1</small>') + '</dd></div>' +
          '<div><dt>Se sube</dt><dd>+' + senda.desnivel + '<small> m</small></dd></div>' +
          '<div><dt>De la casa al agua</dt><dd>' + miles(senda.casas[0].cota) + '<small> → </small>' + miles(senda.destino.cota) + '<small> m</small></dd></div>' +
        '</dl>') +
        '<figure class="lugar__mapa" style="aspect-ratio:' + W + ' / ' + H + '">' +
          '<div class="lugar__capa lugar__capa--sombra" style="-webkit-mask-image:url(' + URLS.img + P.sombra + URLS.ver + ');mask-image:url(' + URLS.img + P.sombra + URLS.ver + ')"></div>' +
          '<canvas class="lugar__capa lugar__capa--ahora" aria-hidden="true"></canvas>' +
          '<div class="lugar__capa lugar__capa--curvas" style="-webkit-mask-image:url(' + URLS.img + P.curvas + URLS.ver + ');mask-image:url(' + URLS.img + P.curvas + URLS.ver + ')"></div>' +
          '<svg class="lugar__svg" viewBox="' + P.x0 + ' ' + P.z0 + ' ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Plano de la senda de Valle de Lago al Lago del Valle, con las curvas de nivel">' +
            '<path class="lugar__lago" d="' + lago + '" fill-rule="evenodd"/>' +
            '<path class="lugar__senda" d="' + d + '"/>' +
            '<path class="lugar__senda-hecha" d="' + d + '" pathLength="1000" stroke-dasharray="0 1000"/>' +
            marcas +
            '<g class="lugar__cursor"><circle r="70"/><circle r="26"/></g>' +
            '<g class="lugar__norte" transform="translate(' + (P.x1 - 360) + ' ' + (P.z0 + 420) + ')"><path d="M0 -220 L70 120 L0 60 L-70 120 Z"/><text y="-260">N</text></g>' +
            '<g class="lugar__escala" transform="translate(' + (P.x0 + 300) + ' ' + (P.z1 - 260) + ')"><path d="M0 0 H1000 M0 -40 V40 M500 -24 V24 M1000 -40 V40"/><text x="500" y="-80">1 km</text></g>' +
          '</svg>' +
          '<figcaption class="lugar__leyenda"><span class="lugar__ahora-txt"></span></figcaption>' +
        '</figure>' +
        '<div class="lugar__perfil">' +
          '<svg viewBox="-30 -20 ' + (PW + 60) + ' ' + (PH + 50) + '" role="img" aria-label="Perfil de la senda: de ' + miles(senda.casas[0].cota) + ' a ' + miles(senda.destino.cota) + ' metros en ' + coma(senda.kmTotal) + ' kilómetros">' +
            '<path class="lugar__perfil-area" d="' + perfilD + 'L' + PW + ' ' + PH + 'L0 ' + PH + 'Z"/>' +
            '<path class="lugar__perfil-linea" d="' + perfilD + '"/>' + hitosPerfil +
            '<g class="lugar__perfil-eje">' + ticks + '</g>' +
            '<line class="lugar__perfil-cursor" y1="-10" y2="' + PH + '"/>' +
          '</svg>' +
        '</div>' +
        '<div class="lugar__regla-fila">' +
          '<label class="lugar__regla-et" for="lugar-regla-' + opciones.uid + '">Recorre la senda</label>' +
          '<input class="lugar__regla" id="lugar-regla-' + opciones.uid + '" type="range" min="0" max="' + Math.round(S.total * 100) + '" step="1" value="0" aria-describedby="lugar-lectura-' + opciones.uid + '">' +
          '<output class="lugar__lectura" id="lugar-lectura-' + opciones.uid + '" aria-live="polite"></output>' +
        '</div>' +
        (compacto ? '' :
        '<ol class="lugar__lista">' + lista + '</ol>' +
        '<p class="lugar__nota">Desde La Casina del Fontán son ' + coma(senda.kmTotal - cas.kmEnRuta) + ' km: la senda pasa por su puerta. ' +
          'Curvas de nivel cada ' + P.equidistancia + ' m; el perfil exagera la altura ×' + Math.round(ex) + '. Tiempo por el método MIDE, sin paradas.</p>') +
      '</div>';
    cont.insertAdjacentHTML('beforeend', html);
    var raiz = cont.lastElementChild;
    var regla = raiz.querySelector('.lugar__regla'), out = raiz.querySelector('.lugar__lectura');
    var cursor = raiz.querySelector('.lugar__cursor'), hecha = raiz.querySelector('.lugar__senda-hecha'), pc = raiz.querySelector('.lugar__perfil-cursor');
    function poner(k) {
      k = lim(k, 0, S.total);
      var p = S.en(k), q = pr(p.lat, p.lon);
      cursor.setAttribute('transform', 'translate(' + q[0].toFixed(1) + ' ' + q[1].toFixed(1) + ')');
      hecha.setAttribute('stroke-dasharray', (k / S.total * 1000).toFixed(1) + ' 1000');
      pc.setAttribute('x1', px(k).toFixed(1)); pc.setAttribute('x2', px(k).toFixed(1));
      out.textContent = lectura(S, k);
      regla.setAttribute('aria-valuetext', out.textContent);
      if (+regla.value !== Math.round(k * 100)) regla.value = Math.round(k * 100);
      raiz.querySelectorAll('.lugar__marca').forEach(function (m) { m.classList.toggle('es-cerca', Math.abs(+m.dataset.km - k) <= 0.12); });
    }
    regla.addEventListener('input', function () { poner(regla.value / 100); });
    raiz.addEventListener('click', function (e) {
      var b = e.target.closest('[data-km]');
      if (b && raiz.contains(b) && (b.classList.contains('lugar__hito-btn') || b.classList.contains('lugar__marca'))) poner(+b.dataset.km);
    });
    // arrastrar sobre el perfil
    var perf = raiz.querySelector('.lugar__perfil svg');
    function desdePerfil(e) { var r = perf.getBoundingClientRect(); var x = (e.clientX - r.left) / r.width * (PW + 60) - 30; poner(x / PW * S.total); }
    perf.addEventListener('pointerdown', function (e) { perf.setPointerCapture(e.pointerId); desdePerfil(e); });
    perf.addEventListener('pointermove', function (e) { if (e.buttons) desdePerfil(e); });
    poner(0);

    // los rótulos del mapa, sin pisarse: por orden de importancia (casas, lago, el resto por km), cada uno prueba
    // cuatro sitios alrededor de su marca y, si ninguno está libre, se queda sin rótulo (está en la lista y en la regla)
    var prioridad = { casa: 0, destino: 0, pueblo: 1, rio: 1, aparcamiento: 2, senda: 2, capilla: 3, fuente: 3, paraje: 2 };
    var grupos = Array.prototype.slice.call(raiz.querySelectorAll('.lugar__marca')).filter(function (g) { return g.querySelector('text'); });
    function colocarRotulos() {
      var puestos = [];
      var orden = grupos.map(function (g, i) { return { g: g, h: S.hitos[Array.prototype.indexOf.call(raiz.querySelectorAll('.lugar__marca'), g)], i: i }; })
        .sort(function (a, b) { return (prioridad[a.h.tipo] - prioridad[b.h.tipo]) || (a.h.km - b.h.km); });
      orden.forEach(function (o) {
        var t = o.g.querySelector('text'); t.style.display = ''; t.setAttribute('x', 0); t.setAttribute('y', 0);
        var cs = getComputedStyle(t); if (cs.display === 'none') return;
        var b = t.getBBox(), m = o.g.transform.baseVal.consolidate(), cx = m ? m.matrix.e : 0, cz = m ? m.matrix.f : 0, r = 90 * (parseFloat(cs.fontSize) / 118);
        var cand = [[r, -r * 0.35], [r, b.height * 0.75 + r * 0.35], [-b.width - r, -r * 0.35], [-b.width - r, b.height * 0.75 + r * 0.35]];
        for (var k = 0; k < cand.length; k++) {
          var x0 = cx + cand[k][0] + b.x, y0 = cz + cand[k][1] + b.y, caja = [x0 - 20, y0 - 10, x0 + b.width + 20, y0 + b.height + 10];
          var dentro = caja[0] > P.x0 && caja[2] < P.x1 && caja[1] > P.z0 && caja[3] < P.z1;
          var choca = puestos.some(function (q) { return !(caja[2] < q[0] || caja[0] > q[2] || caja[3] < q[1] || caja[1] > q[3]); });
          if (dentro && !choca) { t.setAttribute('x', cand[k][0].toFixed(0)); t.setAttribute('y', cand[k][1].toFixed(0)); puestos.push(caja); return; }
        }
        t.style.display = 'none';
      });
    }
    var roMapa = null;
    try { colocarRotulos(); } catch (e) { /* sin getBBox: quedan donde están */ }
    if (window.ResizeObserver) { var anchoAnt = 0; roMapa = new ResizeObserver(function (en) { var w = Math.round(en[0].contentRect.width); if (w !== anchoAnt) { anchoAnt = w; try { colocarRotulos(); } catch (e) { /* idem */ } } }); roMapa.observe(raiz.querySelector('.lugar__mapa')); }

    // la sombra que hace ahora el relieve, sobre el plano (con las alturas del móvil, 40 m)
    var lienzo = raiz.querySelector('.lugar__capa--ahora'), txt = raiz.querySelector('.lugar__ahora-txt'), vivo = true, ultimo = '';
    function pintarAhora() {
      var f = ahora(), s = sol(f, senda.casas[0].lat, senda.casas[0].lon), clave = Math.round(s.azimut * 4) + '/' + Math.round(s.altura * 4);
      txt.textContent = fraseCielo(f, senda.casas[0].lat, senda.casas[0].lon) + (s.altura > 0.5 ? ' Lo oscuro del plano es la sombra que echan ahora las montañas.' : '');
      if (clave === ultimo) return; ultimo = clave;
      if (s.altura <= -4) { lienzo.classList.add('es-noche'); lienzo.classList.remove('es-dia'); return; }
      lienzo.classList.remove('es-noche');
      cargarAlturas(escena.alturas.valle40).then(function (r) {
        var hFn = muestreador(r), hMax = escena.alturas.valle40.max;
        return sombraPorTandas(r, hFn, s.azimut, s.altura, hMax, function () { return !vivo; }).then(function (sh) {
          if (!vivo) return;
          // recorte de la rejilla al recuadro del plano, a un lienzo de su tamaño en celdas
          var i0 = (P.x0 - r.x0) / r.paso, j0 = (P.z0 - r.z0) / r.paso, cw = Math.round(W / r.paso), ch = Math.round(H / r.paso);
          lienzo.width = cw; lienzo.height = ch;
          var g = lienzo.getContext('2d'), img = g.createImageData(cw, ch);
          for (var j = 0; j < ch; j++) for (var i = 0; i < cw; i++) {
            var ii = lim(Math.round(i0 + i), 0, r.nx - 1), jj = lim(Math.round(j0 + j), 0, r.nz - 1), v = sh[jj * r.nx + ii], k4 = (j * cw + i) * 4;
            img.data[k4] = img.data[k4 + 1] = img.data[k4 + 2] = 0; img.data[k4 + 3] = Math.round((1 - v) * 255);
          }
          g.putImageData(img, 0, 0);
          lienzo.classList.add('es-dia');
        });
      }).catch(function () { /* sin alturas: queda el sombreado fijo */ });
    }
    pintarAhora();
    var reloj = setInterval(pintarAhora, 60000);
    return {
      el: raiz, poner: poner,
      destruir: function () { vivo = false; clearInterval(reloj); if (roMapa) roMapa.disconnect(); if (raiz.parentNode) raiz.parentNode.removeChild(raiz); },
    };
  }

  /* ============ montar ============ */
  var uidN = 0;
  function montar(el, opciones) {
    opciones = opciones || {};
    var original = el.innerHTML, clasesOriginales = el.className;
    var uid = ++uidN;
    var reduce = opciones.movimiento === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sobria = opciones.densidad === 'sobria';
    var movil = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer: coarse)').matches;
    var ahorro = !!(navigator.connection && navigator.connection.saveData);
    var forzar3d = PARAMS.get('lugar') === '3d';
    var automatizado = !!navigator.webdriver && !forzar3d;                         // Playwright: nunca pinta el 3D
    var ligera = PARAMS.has('ligera');
    var sinWebgl = opciones.webgl === false || PARAMS.has('sin-webgl');
    if (!sinWebgl && !forzar3d) { try { var cv0 = document.createElement('canvas'); sinWebgl = !cv0.getContext('webgl2'); } catch (e) { sinWebgl = true; } }
    var puede3d = !reduce && !sobria && !sinWebgl && !automatizado;
    var conBoton = puede3d && (movil || ahorro);
    var vivo = true, modo = 'cargando', escena3d = null, plano = null, senda = null, escena = null, S = null;
    var raiz = document.createElement('div');
    raiz.className = 'lugar-mod';
    el.innerHTML = ''; el.appendChild(raiz); el.classList.add('lugar-montado');

    var estado = { modo: modo, km: 0, hito: null, cargado: false, calidad: null, motivo: puede3d ? (conBoton ? 'boton' : '3d') : (reduce ? 'movimiento-reducido' : sobria ? 'sobria' : sinWebgl ? 'sin-webgl' : 'automatizado') };

    function creditos(texto) {
      var p = document.createElement('p'); p.className = 'lugar__creditos'; p.textContent = texto; return p;
    }
    function ponerPlano() {
      modo = 'plano'; estado.modo = modo;
      raiz.className = 'lugar-mod lugar-mod--plano';
      raiz.innerHTML = '';
      plano = planB(raiz, senda, escena, S, { uid: uid });
      if (puede3d && escena3d !== false) {          // si el 3D ya falló una vez, no se ofrece otra
        var b = document.createElement('button'); b.type = 'button'; b.className = 'lugar__boton3d';
        b.innerHTML = '<span>Ver el recorrido en 3D</span><small>Descarga unos ' + (movil || ligera || ahorro ? '1,5' : '5') + ' MB</small>';
        b.addEventListener('click', function () { ver3d(); });
        raiz.insertBefore(b, raiz.firstChild);
      }
      raiz.appendChild(creditos(escena.creditos));
    }
    function quitarPlano() { if (plano) { plano.destruir(); plano = null; } }

    function ver3d() {
      if (!puede3d || !vivo || modo === '3d' || modo === 'cargando3d') return Promise.resolve(false);
      quitarPlano();
      modo = 'cargando3d'; estado.modo = modo;
      raiz.className = 'lugar-mod lugar-mod--3d';
      raiz.innerHTML =
        '<div class="lugar__pista">' +
          '<div class="lugar__escenario">' +
            '<canvas class="lugar__lienzo" aria-hidden="true"></canvas>' +
            '<div class="lugar__rotulos" aria-hidden="true"></div>' +
            '<div class="lugar__espera"></div>' +
            '<div class="lugar__panel">' +
              '<p class="lugar__km"><span class="lugar__km-n">0,0</span><span class="lugar__km-de"> km de ' + coma(senda.kmTotal) + '</span></p>' +
              '<p class="lugar__cota"><span class="lugar__cota-n">' + miles(senda.casas[0].cota) + '</span> m</p>' +
              '<p class="lugar__donde" aria-live="polite"></p>' +
            '</div>' +
            '<div class="lugar__barra"></div>' +
            '<div class="lugar__acciones">' +
              '<button type="button" class="lugar__accion lugar__saltar">Saltar el recorrido</button>' +
              '<button type="button" class="lugar__accion lugar__verplano">Ver el plano</button>' +
            '</div>' +
            '<p class="lugar__cielo"></p>' +
          '</div>' +
        '</div>';
      raiz.appendChild(creditos(escena.creditos));
      // mientras carga: el plano compacto dentro del escenario (mismo hueco)
      var espera = raiz.querySelector('.lugar__espera');
      var planoEspera = planB(espera, senda, escena, S, { uid: uid + '-e', compacto: true });
      var saltar = raiz.querySelector('.lugar__saltar');
      saltar.addEventListener('click', function () {
        var pista = raiz.querySelector('.lugar__pista'), r = pista.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + r.bottom - 40, behavior: 'auto' });
        var sig = el.closest('section'); sig = sig && sig.nextElementSibling;
        var f = sig && sig.querySelector('a, button, [tabindex], h2, h3');
        if (f) { if (!f.hasAttribute('tabindex') && !/^(A|BUTTON)$/.test(f.tagName)) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
      });
      raiz.querySelector('.lugar__verplano').addEventListener('click', function () { verPlano(); });
      return import(URLS.modulo).then(function (mod) {
        if (!vivo || modo !== 'cargando3d') return false;
        return mod.crear({
          raiz: raiz, senda: senda, escena: escena, S: S, urls: URLS,
          ligera: ligera || movil || ahorro, movil: movil, movimiento: !reduce,
          fps: PARAMS.has('fps'),
          util: { sol: sol, luna: luna, cieloPara: cieloPara, fraseCielo: fraseCielo, ahora: ahora, cargarAlturas: cargarAlturas, muestreador: muestreador,
                  sombraPorTandas: sombraPorTandas, lectura: lectura, coma: coma, miles: miles, esc: esc, lim: lim, lerp: lerp, suave: suave, mezcla: mezcla, proyector: proyector },
          alPerder: function () { escena3d = false; verPlano(); },
          alEstado: function (e) { estado.km = e.km; estado.hito = e.hito; estado.calidad = e.calidad; estado.cargado = e.cargado; },
        }).then(function (sc) {
          if (!vivo || modo !== 'cargando3d') { sc.destruir(); return false; }
          escena3d = sc; modo = '3d'; estado.modo = modo; estado.cargado = true;
          planoEspera.destruir(); espera.remove();
          raiz.classList.add('lugar-mod--listo');
          return true;
        });
      }).catch(function (err) {
        if (window.console) console.warn('[lugar] el 3D no se pudo cargar; queda el plano.', err);
        escena3d = false; if (vivo) verPlano();
        return false;
      });
    }
    function verPlano() {
      var venia3d = modo === '3d' || modo === 'cargando3d';
      if (escena3d && escena3d.destruir) escena3d.destruir();
      if (escena3d) escena3d = null;
      if (senda) ponerPlano();
      // la pista del 3D desaparece: que no se quede la página lejos del plano
      if (venia3d && raiz.getBoundingClientRect().top < 0) raiz.scrollIntoView({ block: 'start' });
    }
    function irA(km) {
      km = lim(+km || 0, 0, S ? S.total : 0);
      if (modo === '3d' && escena3d && escena3d.irA) escena3d.irA(km);
      else if (plano) plano.poner(km);
    }

    // datos → plano o 3D
    var listo = Promise.all([json(URLS.senda), json(URLS.escena)]).then(function (r) {
      if (!vivo) return;
      senda = r[0]; escena = r[1]; S = senderista(senda);
      if (puede3d && !conBoton) return ver3d();
      ponerPlano();
    }).catch(function (err) {
      if (window.console) console.warn('[lugar] sin datos de la senda; queda el respaldo.', err);
      if (vivo) { raiz.remove(); el.innerHTML = original; el.className = clasesOriginales; }
      estado.modo = 'respaldo';
    });

    return {
      listo: listo,
      destruir: function () {
        vivo = false;
        if (escena3d && escena3d.destruir) escena3d.destruir();
        quitarPlano();
        el.innerHTML = original; el.className = clasesOriginales;
      },
      estado: function () {
        var e = Object.assign({}, estado, { modo: modo });
        if (modo === '3d' && escena3d && escena3d.estado) e.t3 = escena3d.estado();
        return e;
      },
      ver3d: ver3d, verPlano: verPlano, irA: irA,
    };
  }

  L.lugar = {
    montar: montar,
    // para las pruebas y para Web (sol de la casa, mismas fórmulas)
    _util: { sol: sol, luna: luna, cieloPara: cieloPara, fraseCielo: fraseCielo, senderista: senderista, lectura: lectura, sombraRelieve: sombraRelieve, muestreador: muestreador },
  };
})();
