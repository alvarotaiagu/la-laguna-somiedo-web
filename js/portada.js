/* La Laguna Somiedo · «La montaña y su laguna» · el agua de la portada.
   Laguna.portada.montar(el, { movimiento, densidad }) → { destruir(), estado() }
   - El respaldo (sin JS, con movimiento reducido o en la versión sobria) es el reflejo QUIETO en SVG: el mismo dibujo
     (<g id="dibujo">) dado la vuelta bajo la orilla. Con movimiento, encima va un <canvas> 2D (sin WebGL) donde el
     reflejo se ondula de verdad:
       · una lámina de agua simulada (ecuación de onda en una rejilla de 2 px) que mueve los píxeles del reflejo;
       · con el cursor: una onda donde pasa (si pasa por la montaña, donde caería su reflejo); en táctil, al tocar;
       · con el scroll: la superficie se agita y el reflejo se rompe, más cuanto más deprisa;
       · sola, muy despacio: un vaivén suave y, de tarde en tarde, una gota.
   - Tinta + agua: el reflejo se pinta en el azul del lago, con rayas horizontales de grabado que también se ondulan, y
     las ondas se ven aunque no haya dibujo debajo (luz y sombra de la pendiente).
   - Presupuesto: resolución interna con tope (1200 px de ancho y DPR ≤ 1,5), el bucle para fuera de pantalla y con la
     pestaña oculta, y si un fotograma pasa de 9 ms de media se baja la resolución (calidad automática).
   El gesto no roba el scroll: touch-action: pan-y en la portada. */
(function (w) {
  'use strict';
  var L = (w.Laguna = w.Laguna || {});

  L.portada = {
    montar: function (el, op) {
      op = op || {};
      var agua = el.querySelector('.portada__agua');
      var dibujo = document.getElementById('dibujo');
      var escena = el.querySelector('.portada__escena');
      if (!agua || !dibujo || !escena) throw new Error('falta la escena de la portada');
      el.setAttribute('data-montado', '');
      if (!op.movimiento) {                       // reflejo quieto: el respaldo ya está
        el.classList.add('es-quieta');
        return { destruir: function () { el.classList.remove('es-quieta'); el.removeAttribute('data-montado'); }, estado: function () { return { modo: 'quieta' }; } };
      }

      var cs = getComputedStyle(document.documentElement);
      var COLOR = (cs.getPropertyValue('--agua-oscura') || '#4481AD').trim();
      var vb = escena.viewBox.baseVal;
      var canvas = document.createElement('canvas');
      canvas.className = 'portada__canvas';
      canvas.setAttribute('aria-hidden', 'true');
      agua.insertBefore(canvas, agua.querySelector('.portada__velo'));
      var ctx = canvas.getContext('2d', { alpha: true });
      var fuente = null, fuentePix = null;          // el reflejo pintado (Uint32), a la resolución interna
      var Wi = 0, Hi = 0, escala = 1, calidad = 1;  // calidad: 1, 0,75, 0,56… (baja sola si va lento)
      var G = 2, gw = 0, gh = 0, a = null, b = null; // la lámina de agua
      var img = null, out = null;
      var activo = false, raf = 0, t0 = performance.now(), ultimo = t0;
      var energia = 0, vaiven = 0, ultimaGota = t0, cuadros = 0, msMedia = 0, bajadas = 0;
      var imgDibujo = null, listo = false, destruido = false;

      // el dibujo como imagen independiente (sus trazados, del mismo <g id="dibujo">)
      var svgTxt = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb.x + ' ' + vb.y + ' ' + vb.width + ' ' + vb.height + '"><g fill="' + COLOR + '">' +
        Array.prototype.map.call(dibujo.querySelectorAll('path'), function (p) { return '<path transform="' + (p.getAttribute('transform') || '') + '" d="' + p.getAttribute('d') + '"/>'; }).join('') + '</g></svg>';
      var url = URL.createObjectURL(new Blob([svgTxt], { type: 'image/svg+xml' }));
      imgDibujo = new Image();
      imgDibujo.decoding = 'async';
      imgDibujo.onload = function () { if (destruido) return; listo = true; medir(); el.classList.add('es-agua'); arrancar(); };
      imgDibujo.onerror = function () { el.classList.add('es-quieta'); };
      imgDibujo.src = url;

      // números al azar con semilla fija: las rayas del agua salen siempre iguales
      var semilla = 7;
      var azar = function () { semilla = (semilla * 16807) % 2147483647; return (semilla - 1) / 2147483646; };

      function medir() {
        var r = agua.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var dpr = Math.min(1.5, w.devicePixelRatio || 1);
        escala = Math.min(dpr, 1200 / r.width) * calidad;
        Wi = Math.max(80, Math.round(r.width * escala)); Hi = Math.max(40, Math.round(r.height * escala));
        canvas.width = Wi; canvas.height = Hi;
        // el reflejo: el dibujo dado la vuelta sobre la orilla (que es el borde de arriba del agua)
        var anchoDibujo = escena.getBoundingClientRect().width * escala;
        var altoDibujo = anchoDibujo * vb.height / vb.width;
        var off = document.createElement('canvas'); off.width = Wi; off.height = Hi;
        var o = off.getContext('2d');
        o.save(); o.translate((Wi - anchoDibujo) / 2, 0); o.scale(1, -1); o.translate(0, -altoDibujo);
        o.drawImage(imgDibujo, 0, 0, anchoDibujo, altoDibujo);
        o.restore();
        // rayas de grabado: el agua dibujada a plumilla (más juntas cerca de la orilla)
        semilla = 7;
        o.strokeStyle = COLOR; o.lineCap = 'round';
        for (var y = 6 * escala; y < Hi; y += (5 + 9 * Math.pow(y / Hi, 1.4)) * escala) {
          var x = azar() * Wi * 0.3 - Wi * 0.1;
          while (x < Wi) {
            var largo = (18 + azar() * 90) * escala;
            o.globalAlpha = 0.10 + 0.16 * azar();
            o.lineWidth = Math.max(1, 0.9 * escala);
            o.beginPath(); o.moveTo(x, y + (azar() - 0.5) * 2 * escala); o.lineTo(x + largo, y + (azar() - 0.5) * 2 * escala); o.stroke();
            x += largo + (20 + azar() * 120) * escala;
          }
        }
        o.globalAlpha = 1;
        fuente = o.getImageData(0, 0, Wi, Hi);
        fuentePix = new Uint32Array(fuente.data.buffer);
        img = ctx.createImageData(Wi, Hi);
        out = new Uint32Array(img.data.buffer);
        gw = Math.ceil(Wi / G) + 2; gh = Math.ceil(Hi / G) + 2;
        a = new Float32Array(gw * gh); b = new Float32Array(gw * gh);
        pintar(performance.now());
      }

      // una gota en (x, y) del agua, en píxeles CSS; fuerza ~ 0..1
      function gota(x, y, fuerza, radio) {
        if (!a) return;
        var gx = Math.round(x * escala / G) + 1, gy = Math.round(y * escala / G) + 1;
        var r = Math.max(2, Math.round((radio || 7) * escala / G));
        for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) {
          var xx = gx + i, yy = gy + j;
          if (xx < 1 || yy < 1 || xx >= gw - 1 || yy >= gh - 1) continue;
          var d = (i * i + j * j) / (r * r);
          if (d <= 1) a[yy * gw + xx] += fuerza * 220 * (1 - d) * (1 - d);
        }
        energia = Math.min(400, energia + fuerza * 40);
      }

      function paso() {
        var amort = 0.982, e = 0;
        for (var y = 1; y < gh - 1; y++) {
          var f = y * gw;
          for (var x = 1; x < gw - 1; x++) {
            var i = f + x;
            var n = ((a[i - 1] + a[i + 1] + a[i - gw] + a[i + gw]) * 0.5 - b[i]) * amort;
            b[i] = n;
            e += n < 0 ? -n : n;
          }
        }
        var t = a; a = b; b = t;
        energia = e / (gw * gh);
      }

      var TINTA = 0;
      (function () { var c = COLOR.replace('#', ''); var r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), bb = parseInt(c.slice(4, 6), 16); TINTA = (bb << 16) | (g << 8) | r; })();
      function pintar(ahora) {
        if (!fuentePix) return;
        var t = (ahora - t0) / 1000;
        var amp = (0.9 + vaiven) * escala;          // vaivén: px de desplazamiento
        var K = 0.055 * escala;                      // de pendiente a desplazamiento
        for (var y = 0; y < Hi; y++) {
          var hondo = y / Hi;
          var sx = Math.sin(y * 0.11 / escala - t * 0.9) * amp * (0.35 + hondo) + Math.sin(y * 0.031 / escala + t * 0.37) * amp * 0.6;
          var gy = (y / G | 0) + 1, fila = gy * gw, base = y * Wi;
          for (var x = 0; x < Wi; x++) {
            var i = fila + (x / G | 0) + 1;
            var dx = a[i + 1] - a[i - 1], dy = a[i + gw] - a[i - gw];
            var xs = (x + sx + dx * K) | 0, ys = (y + dy * K * 0.8) | 0;
            if (xs < 0) xs = 0; else if (xs >= Wi) xs = Wi - 1;
            if (ys < 0) ys = 0; else if (ys >= Hi) ys = Hi - 1;
            var p = fuentePix[ys * Wi + xs];
            // la onda se ve también donde no hay dibujo: un brillo de tinta según la pendiente
            var luz = dx + dy;
            if (luz > 6 || luz < -6) {
              var al = Math.min(110, (luz < 0 ? -luz : luz) * 2.2) | 0;
              if (al > (p >>> 24)) p = (al << 24) | TINTA;
            }
            out[base + x] = p;
          }
        }
        ctx.putImageData(img, 0, 0);
      }

      function frame(ahora) {
        raf = 0;
        if (!activo || destruido) return;
        var dt = ahora - ultimo;
        // quieta y sin nadie tocando: 20 fotogramas por segundo bastan para el vaivén lento
        var calma = energia < 0.05 && vaiven < 0.05;
        if (calma && dt < 48) { raf = requestAnimationFrame(frame); return; }
        ultimo = ahora;
        if (ahora - ultimaGota > 4200 + Math.random() * 3000) { ultimaGota = ahora; gota(Math.random() * agua.clientWidth, (0.25 + Math.random() * 0.6) * agua.clientHeight, 0.35, 5); }
        var t1 = performance.now();
        paso();
        if (!calma) paso();
        pintar(ahora);
        var ms = performance.now() - t1;
        msMedia = msMedia ? msMedia * 0.92 + ms * 0.08 : ms;
        cuadros++;
        vaiven *= 0.965;
        // calidad automática: si el fotograma tarda, se baja la resolución (nunca la mitad de la web)
        if (cuadros > 40 && msMedia > 9 && calidad > 0.4) { calidad *= 0.75; bajadas++; cuadros = 0; msMedia = 0; medir(); }
        raf = requestAnimationFrame(frame);
      }
      function arrancar() { if (!listo || activo || document.hidden) return; activo = true; ultimo = performance.now(); if (!raf) raf = requestAnimationFrame(frame); }
      function parar() { activo = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

      // ---- el cursor, el dedo y el scroll
      var portada = el.closest('.portada') || el;
      var px = null, py = null;
      function enAgua(cx, cy) {
        var r = agua.getBoundingClientRect();
        var x = cx - r.left, y = cy - r.top;
        if (y < 0) y = -y;                         // sobre la montaña: donde cae su reflejo
        if (x < 0 || x > r.width || y > r.height) return null;
        return [x, y];
      }
      function mover(e) {
        if (e.pointerType === 'touch' && e.type === 'pointermove' && !e.isPrimary) return;
        var p = enAgua(e.clientX, e.clientY);
        if (!p) { px = null; return; }
        var v = px === null ? 0 : Math.hypot(p[0] - px, p[1] - py);
        px = p[0]; py = p[1];
        if (v > 1.5) gota(p[0], p[1], Math.min(1, 0.18 + v / 40), 6);
        arrancar();
      }
      function tocar(e) {
        var p = enAgua(e.clientX, e.clientY);
        if (!p) return;
        gota(p[0], p[1], e.pointerType === 'touch' ? 1.4 : 1, 9);
        arrancar();
      }
      var yAnt = w.scrollY;
      function alScroll() {
        var d = w.scrollY - yAnt; yAnt = w.scrollY;
        if (!activo || !d) return;
        var v = Math.min(80, Math.abs(d));
        vaiven = Math.min(7, vaiven + v * 0.05);
        var n = Math.min(5, Math.ceil(v / 18));
        for (var k = 0; k < n; k++) gota(Math.random() * agua.clientWidth, Math.random() * agua.clientHeight, 0.25 + v / 120, 5 + Math.random() * 6);
      }
      portada.addEventListener('pointermove', mover, { passive: true });
      portada.addEventListener('pointerdown', tocar, { passive: true });
      w.addEventListener('scroll', alScroll, { passive: true });
      var ro = 'ResizeObserver' in w ? new ResizeObserver(function () { if (listo) medir(); }) : null;
      var anchoAnt = 0;
      if (ro) ro.observe(agua);
      var io = 'IntersectionObserver' in w ? new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) arrancar(); else parar(); }); }) : null;
      if (io) io.observe(agua);
      function visib() { if (document.hidden) parar(); else arrancar(); }
      document.addEventListener('visibilitychange', visib);

      return {
        destruir: function () {
          destruido = true; parar();
          portada.removeEventListener('pointermove', mover);
          portada.removeEventListener('pointerdown', tocar);
          w.removeEventListener('scroll', alScroll);
          document.removeEventListener('visibilitychange', visib);
          if (ro) ro.disconnect(); if (io) io.disconnect();
          canvas.remove(); URL.revokeObjectURL(url);
          el.classList.remove('es-agua'); el.removeAttribute('data-montado');
        },
        estado: function () { return { modo: listo ? 'agua' : 'cargando', activo: activo, energia: energia, vaiven: vaiven, calidad: calidad, bajadas: bajadas, ms: msMedia, interna: [Wi, Hi] }; },
        gota: gota,
      };
    },
  };
})(window);
