/* La Laguna Somiedo · «Desde casa»: mapa propio sobre el relieve real (curvas de nivel del MDT del IGN a plumilla y el
   agua de OSM en el azul del lago), con las dos casas en el centro. Al elegir un sitio se dibuja su camino REAL (OSRM en
   coche, OSM a pie) con km, minutos y su perfil de altura. Los datos: <script id="datos-distancias"> (construir.mjs).
   Con teclado (botones y flechas en la lista) y en táctil. Sin JS queda la tabla (el respaldo).
   Laguna.distancias.montar(el, { movimiento, densidad }) → { destruir(), elegir(id), estado() } */
(function (w) {
  'use strict';
  var L = (w.Laguna = w.Laguna || {});
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var num = function (v, d) { return (Math.round(v * Math.pow(10, d || 0)) / Math.pow(10, d || 0)).toString().replace('.', ','); };
  var kmTxt = function (v) { return v < 30 ? num(Math.round(v * 10) / 10, 1) : String(Math.round(v)); };
  var tTxt = function (m) { return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : m + ' min'; };
  var miles = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var ICONO = { lago: 'agua', pola: 'brana', salud: 'medico', super: 'tienda', gasolinera: 'gasolina', centro: 'info', saliencia: 'agua', mumian: 'brana', pornacal: 'brana', puerto: 'montana', oviedo: 'ciudad', aeropuerto: 'avion' };

  L.distancias = {
    montar: function (el, op) {
      var nodo = document.getElementById('datos-distancias');
      if (!nodo) throw new Error('sin datos de distancias');
      var D = JSON.parse(nodo.textContent);
      var respaldo = el.innerHTML;
      var mov = !!(op && op.movimiento);
      var ico = function (n, t) { return '<svg class="ico" width="' + t + '" height="' + t + '" aria-hidden="true"><use href="#i-' + n + '" width="' + t + '" height="' + t + '"/></svg>'; };
      var lista = D.orden.map(function (id) {
        var s = D.sitios[id];
        var c = s.coche ? kmTxt(s.coche.km) + ' km · ' + tTxt(s.coche.minutos) : kmTxt(s.pie.km) + ' km a pie';
        return '<li><button type="button" class="sitio" data-sitio="' + id + '" aria-pressed="false">' + ico(ICONO[id] || 'pin', 22) + '<span><b>' + esc(s.nombre) + '</b><small class="cifra">' + c + '</small></span></button></li>';
      });
      var grupos = Object.keys(D.grupos).map(function (g) {
        var ids = D.orden.filter(function (id) { return D.sitios[id].grupo === g; });
        if (!ids.length) return '';
        return '<div class="sitios__grupo"><p class="sitios__g">' + esc(D.grupos[g]) + '</p><ul>' + ids.map(function (id) { return lista[D.orden.indexOf(id)]; }).join('') + '</ul></div>';
      }).join('');
      el.innerHTML =
        '<div class="dmapa">' +
          '<div class="dmapa__lienzo" id="dmapa-lienzo"><svg class="dmapa__svg" id="dmapa-svg" role="img" aria-labelledby="dmapa-desc" preserveAspectRatio="xMidYMid meet"><title id="dmapa-desc">Mapa del relieve alrededor de Valle de Lago con el camino al sitio elegido</title>' +
            '<image id="dmapa-fondo" preserveAspectRatio="none"/><g id="dmapa-rutas"></g><g id="dmapa-puntos"></g><g id="dmapa-casas"></g></svg>' +
            '<p class="dmapa__escala cifra" id="dmapa-escala" aria-hidden="true"></p></div>' +
          '<div class="dmapa__lado"><div class="sitios" id="sitios" role="group" aria-label="Sitios">' + grupos + '</div>' +
          '<div class="dficha" id="dficha" aria-live="polite"></div></div>' +
        '</div>' +
        '<details class="dmapa__tabla"><summary>Ver todos en una tabla</summary>' + respaldo + '</details>';
      el.classList.add('es-montado');
      var svg = el.querySelector('#dmapa-svg'), fondo = el.querySelector('#dmapa-fondo');
      var gR = el.querySelector('#dmapa-rutas'), gP = el.querySelector('#dmapa-puntos'), gC = el.querySelector('#dmapa-casas');
      var ficha = el.querySelector('#dficha'), escalaP = el.querySelector('#dmapa-escala');
      var vista = null, elegido = null;
      var NS = 'http://www.w3.org/2000/svg';
      var mk = function (n, a) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e; };

      function ponerVista(cual, caja) {
        var M = D.mapas[cual];
        if (vista !== cual) {
          vista = cual;
          fondo.setAttribute('href', M.img);
          fondo.setAttribute('x', M.vb[0]); fondo.setAttribute('y', M.vb[1]); fondo.setAttribute('width', M.vb[2]); fondo.setAttribute('height', M.vb[3]);
          // los puntos de los sitios de esta vista
          gP.innerHTML = '';
          D.orden.forEach(function (id) {
            var s = D.sitios[id];
            var g = mk('g', { 'class': 'dpunto', 'data-sitio': id, transform: 'translate(' + s.x + ' ' + s.y + ')' });
            g.appendChild(mk('circle', { r: cual === 'cerca' ? 14 : 60, 'class': 'dpunto__onda' }));
            g.appendChild(mk('circle', { r: cual === 'cerca' ? 6 : 24, 'class': 'dpunto__c' }));
            gP.appendChild(g);
          });
          gC.innerHTML = '';
          (D.casas || []).forEach(function (c, i) {
            var g = mk('g', { 'class': 'dcasa', transform: 'translate(' + c.x + ' ' + c.y + ')' });
            var s = cual === 'cerca' ? 1 : 5;
            g.appendChild(mk('path', { d: 'M' + (-9 * s) + ' ' + (4 * s) + 'L0 ' + (-7 * s) + 'L' + (9 * s) + ' ' + (4 * s) + 'Z' }));
            if (i === 0) { var t = mk('text', { y: -14 * s, 'text-anchor': 'middle', 'font-size': 18 * s }); t.textContent = 'Casa'; g.appendChild(t); }
            gC.appendChild(g);
          });
        }
        var vb = caja || M.vb;
        svg.setAttribute('viewBox', vb.join(' '));
        // la escala: cuántos km mide el ancho del mapa a la vista
        escalaP.textContent = 'Ancho del mapa: ' + kmTxt(vb[2] * 10 / 1000) + ' km';
      }
      function cajaDe(s) {
        var xs = [0, s.x], ys = [0, s.y];
        (s.trazos || []).forEach(function (t) {
          var re = /([Ml])(-?\d+) (-?\d+)/g, m, x = 0, y = 0;
          while ((m = re.exec(t.d))) { if (m[1] === 'M') { x = +m[2]; y = +m[3]; } else { x += +m[2]; y += +m[3]; } xs.push(x); ys.push(y); }
        });
        var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
        var M = D.mapas[s.mapa].vb, pad = Math.max(60, (x1 - x0) * 0.18, (y1 - y0) * 0.18);
        var r = el.querySelector('#dmapa-lienzo').getBoundingClientRect(), asp = r.width && r.height ? r.width / r.height : 1.4;
        var w_ = x1 - x0 + 2 * pad, h_ = y1 - y0 + 2 * pad;
        if (w_ / h_ < asp) w_ = h_ * asp; else h_ = w_ / asp;
        var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        return [Math.round(Math.max(M[0], Math.min(cx - w_ / 2, M[0] + M[2] - w_))), Math.round(Math.max(M[1], Math.min(cy - h_ / 2, M[1] + M[3] - h_))), Math.round(Math.min(w_, M[2])), Math.round(Math.min(h_, M[3]))];
      }
      function perfilSvg(p, s) {
        if (!p || p.length < 2) return '';
        var W = 320, H = 90, km = p[p.length - 1][0] || 1;
        var zs = p.map(function (q) { return q[1]; }), z0 = Math.min.apply(null, zs), z1 = Math.max.apply(null, zs), dz = Math.max(50, z1 - z0);
        var d = p.map(function (q, i) { return (i ? 'L' : 'M') + (q[0] / km * W).toFixed(1) + ' ' + (H - 6 - (q[1] - z0) / dz * (H - 18)).toFixed(1); }).join('');
        return '<figure class="dficha__perfil"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Perfil de altura: de ' + miles(zs[0]) + ' m a ' + miles(zs[zs.length - 1]) + ' m, entre ' + miles(z0) + ' y ' + miles(z1) + ' m"><path class="dficha__area" d="' + d + 'L' + W + ' ' + H + 'L0 ' + H + 'Z"/><path class="dficha__linea" d="' + d + '"/></svg>' +
          '<figcaption class="cifra">Sale a ' + miles(zs[0]) + ' m · llega a ' + miles(zs[zs.length - 1]) + ' m · lo más alto, ' + miles(z1) + ' m</figcaption></figure>';
      }
      function elegir(id, conFoco) {
        var s = D.sitios[id];
        if (!s) return;
        elegido = id;
        el.querySelectorAll('.sitio').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.sitio === id)); });
        ponerVista(s.mapa, cajaDe(s));
        gR.innerHTML = '';
        (s.trazos || []).forEach(function (t) {
          gR.appendChild(mk('path', { d: t.d, 'class': 'druta__fondo', 'vector-effect': 'non-scaling-stroke' }));
          var p = mk('path', { d: t.d, 'class': 'druta druta--' + t.modo + (mov ? ' es-dibujando' : ''), pathLength: 1, 'vector-effect': 'non-scaling-stroke' });
          gR.appendChild(p);
          if (mov) requestAnimationFrame(function () { requestAnimationFrame(function () { p.classList.remove('es-dibujando'); }); });
        });
        gP.querySelectorAll('.dpunto').forEach(function (g) { g.classList.toggle('es-elegido', g.getAttribute('data-sitio') === id); });
        var filas = '';
        if (s.coche) filas += '<div><dt>' + ico('coche', 22) + 'En coche' + (s.partida ? ' hasta ' + esc(s.partida) : '') + '</dt><dd><b class="cifra">' + kmTxt(s.coche.km) + '</b> km · <b class="cifra">' + tTxt(s.coche.minutos) + '</b>' + (s.coche.carreteras && s.coche.carreteras.length ? '<small>por ' + esc(s.coche.carreteras.join(', ')) + '</small>' : '') + '</dd></div>';
        if (s.pie) filas += '<div><dt>' + ico('senda', 22) + 'A pie' + (s.partida ? ' desde ' + esc(s.partida) : ' desde la puerta') + '</dt><dd><b class="cifra">' + kmTxt(s.pie.km) + '</b> km · <b class="cifra">' + tTxt(s.pie.minutos) + '</b>' + (id === 'lago' ? '<small>de ida, a paso de montaña: la senda del 3D</small>' : '<small>a paso llano, sin contar la cuesta</small>') + '</dd></div>';
        ficha.innerHTML = '<p class="dficha__tipo">' + esc(s.tipo) + '</p><h3 class="dficha__nombre">' + esc(s.nombre) + '</h3><dl class="dficha__cifras">' + filas + '</dl>' + perfilSvg(s.perfil, s);
        if (conFoco) ficha.querySelector('.dficha__nombre').setAttribute('tabindex', '-1');
      }
      var quitar = [];
      var oir = function (tg, ev, fn) { tg.addEventListener(ev, fn); quitar.push(function () { tg.removeEventListener(ev, fn); }); };
      oir(el, 'click', function (e) {
        var b = e.target.closest('.sitio');
        if (b) { elegir(b.dataset.sitio); return; }
        var g = e.target.closest('.dpunto');
        if (g) elegir(g.getAttribute('data-sitio'));
      });
      oir(el.querySelector('#sitios'), 'keydown', function (e) {
        var bs = Array.prototype.slice.call(el.querySelectorAll('.sitio'));
        var i = bs.indexOf(document.activeElement);
        if (i < 0) return;
        var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        var b = bs[(i + d + bs.length) % bs.length];
        b.focus(); elegir(b.dataset.sitio);
      });
      var tRes = 0;
      var alRes = function () { clearTimeout(tRes); tRes = setTimeout(function () { if (elegido) elegir(elegido); }, 150); };
      document.addEventListener('laguna:resize', alRes);
      quitar.push(function () { document.removeEventListener('laguna:resize', alRes); });
      ponerVista('cerca');
      elegir('lago');
      el.setAttribute('data-montado', '');
      return {
        destruir: function () { quitar.forEach(function (f) { f(); }); el.classList.remove('es-montado'); el.removeAttribute('data-montado'); el.innerHTML = respaldo; },
        elegir: elegir,
        estado: function () { return { elegido: elegido, vista: vista, viewBox: svg.getAttribute('viewBox') }; },
      };
    },
  };
})(window);
