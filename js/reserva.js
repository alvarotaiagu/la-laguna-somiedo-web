/* La Laguna Somiedo · «Elige fechas»: OCUPACIÓN REAL de su motor (MrPlan) + extras que suman + salto a su reserva.
   - Los días son los que devolvió su motor en la última lectura (scripts/disponibilidad.mjs → data/disponibilidad.json →
     <script id="datos-reserva">), con la fecha y la hora de esa lectura a la vista. Su motor da el estado de la CASA
     ENTERA (los ocho apartamentos juntos): «Libre», «Semiocupado» (hay apartamentos libres y otros no) o sin sitio.
     No dice cuál de los ocho queda: eso lo dice su web al buscar.
   - Temporada: la que marca su motor día a día (1 = baja; 2, 3 y 4 = alta, según su web).
   - Estancia mínima que se aplica: con noche de viernes o sábado, 2 noches (su regla de fin de semana). Puentes
     completos y una noche entre semana: se avisan, los comprueba su web.
   - El botón lleva a SU página de reservas (pestaña nueva). Su widget no lee las fechas de la dirección (no tiene el
     modo «getURL»), así que se dicen para elegirlas allí. Esta web no envía ni guarda nada.
   - Si no hay lectura, el módulo no monta y queda el respaldo (el enlace a su motor).
   Laguna.reserva.montar(el, op) → { destruir(), apto(id), estado(), elegir(a, b) } · Laguna.reserva.apto(id) */
(function (w) {
  'use strict';
  var L = (w.Laguna = w.Laguna || {});
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var DIA = 864e5;
  var utc = function (iso) { var p = iso.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); };
  var isoDe = function (t) { var d = new Date(t); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var euros = function (v) { return (Math.round(v * 100) / 100).toFixed(2).replace('.', ',').replace(/,00$/, ''); };
  var instancia = null, pendiente = null;

  L.reserva = {
    apto: function (id) { if (instancia) instancia.apto(id); else pendiente = id; },
    montar: function (el, op) {
      var nodo = document.getElementById('datos-reserva');
      if (!nodo) throw new Error('faltan los datos de la reserva');
      var D = JSON.parse(nodo.textContent), P = D.dispo;
      if (!P || !P.estado || !P.dias) throw new Error('sin lectura de ocupación: se queda el enlace a su motor');
      var respaldo = el.innerHTML;
      var t0 = utc(P.desde), N = P.dias;
      var m = L.madrid ? L.madrid() : null;
      var hoy = m ? Date.UTC(m.anio, m.mes - 1, m.dia) : utc(isoDe(Date.now()));
      var idx = function (t) { return Math.round((t - t0) / DIA); };
      var est = function (i) { return i >= 0 && i < N ? P.estado.charAt(i) : '-'; };
      var temp = function (i) { return i >= 0 && i < N ? +P.temporada.charAt(i) : 0; };
      var alta = function (i) { return temp(i) >= 2; };
      var libre = function (i) { var e = est(i); return e === 'L' || e === 'S'; };
      var ultimo = t0 + (N - 1) * DIA;
      var A = D.apartamentos;
      var estado = { apto: 'todos', llegada: null, salida: null, error: '', mes: null };
      var primerMes = function () { var d = new Date(Math.max(hoy, t0)); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); };
      var ultimoMes = function () { var d = new Date(ultimo); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); };
      var masMes = function (t, n) { var d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1); };
      estado.mes = primerMes();

      // por qué no valen las noches [a, b)
      function motivo(a, b) {
        var ia = idx(a), ib = idx(b), n = ib - ia;
        if (a < hoy || ia < 0 || ib > N) return 'fuera';
        for (var i = ia; i < ib; i++) if (!libre(i)) return 'completo';
        var finde = false;
        for (var j = ia; j < ib; j++) { var dsem = new Date(t0 + j * DIA).getUTCDay(); if (dsem === 5 || dsem === 6) finde = true; }
        if (finde && n < 2) return 'finde';
        if (n > 30) return 'max';
        return '';
      }
      var leido = new Date(P.leido);
      var leidoTxt = leido.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' }) + ' a las ' + leido.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
      var fechaLarga = function (t) { var d = new Date(t); return DIAS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()]; };
      var fechaCorta = function (t) { var d = new Date(t); return DIAS[d.getUTCDay()].slice(0, 3) + ' ' + d.getUTCDate() + '/' + (d.getUTCMonth() + 1); };

      el.innerHTML =
        '<p class="cal__leido"><b>Ocupación real.</b> Leída de su motor de reservas el <time datetime="' + esc(P.leido) + '">' + leidoTxt + '</time>. Es la de la casa entera, los ocho apartamentos juntos; puede haber cambiado desde entonces y la confirma su web al reservar.</p>' +
        '<div class="cal__quien"><p class="cal__quien-t" id="cal-quien-t">Apartamento</p><div class="chips" role="radiogroup" aria-labelledby="cal-quien-t">' +
          '<button class="chip chip--apto" type="button" role="radio" data-apto="todos" aria-checked="true">Cualquiera</button>' +
          A.map(function (a) { return '<button class="chip chip--apto" type="button" role="radio" data-apto="' + a.id + '" aria-checked="false">' + esc(a.nombre) + '</button>'; }).join('') +
        '</div></div>' +
        '<div class="cal__nav"><button type="button" id="cal-ant" aria-label="Mes anterior"><svg class="ico" width="22" height="22" aria-hidden="true" style="transform:scaleX(-1)"><use href="#i-flecha" width="22" height="22"/></svg></button><p id="cal-pista" aria-live="polite"></p><button type="button" id="cal-sig" aria-label="Mes siguiente"><svg class="ico" width="22" height="22" aria-hidden="true"><use href="#i-flecha" width="22" height="22"/></svg></button></div>' +
        '<div class="cal__meses" id="cal-meses"></div>' +
        '<ul class="leyenda" aria-hidden="true"><li><i class="l"></i>Libre</li><li><i class="s"></i>Semiocupado: quedan apartamentos</li><li><i class="c"></i>Sin sitio</li><li><i class="alta"></i>Temporada alta</li></ul>' +
        '<div class="cal__resumen" id="cal-resumen" aria-live="polite"></div>';
      el.classList.add('es-montado');
      var meses = el.querySelector('#cal-meses'), resumen = el.querySelector('#cal-resumen'), pista = el.querySelector('#cal-pista');
      var ant = el.querySelector('#cal-ant'), sig = el.querySelector('#cal-sig');
      var foco = null;
      // los extras que suman (fuera del módulo: el fieldset del aside)
      var suma = document.getElementById('extras-suma');
      if (suma) suma.hidden = false;

      function mesHtml(t) {
        var d = new Date(t), anio = d.getUTCFullYear(), mes = d.getUTCMonth(), n = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
        var hueco = (d.getUTCDay() + 6) % 7, h = '<div class="mes"><h4>' + MESES[mes] + ' de ' + anio + '</h4><div class="mes__dias">';
        ['L', 'M', 'X', 'J', 'V', 'S', 'D'].forEach(function (x) { h += '<span aria-hidden="true">' + x + '</span>'; });
        for (var k = 0; k < hueco; k++) h += '<span></span>';
        for (var dia = 1; dia <= n; dia++) {
          var tt = Date.UTC(anio, mes, dia), i = idx(tt), cl = 'dia', eti = fechaLarga(tt);
          var e = est(i);
          if (tt < hoy) { cl += ' es-pasado'; eti += ': ya pasó'; }
          else if (e === '-') { cl += ' es-no'; eti += ': fuera de lo que ofrece su motor'; }
          else {
            cl += e === 'L' ? ' es-l' : e === 'S' ? ' es-s' : ' es-c';
            eti += e === 'L' ? ': libre' : e === 'S' ? ': semiocupado, quedan apartamentos' : ': sin sitio';
            if (alta(i)) { cl += ' es-alta'; eti += ', temporada alta'; }
          }
          if (estado.llegada === tt) { cl += ' es-llegada'; eti += '. Llegada'; }
          if (estado.salida === tt) { cl += ' es-salida'; eti += '. Salida'; }
          if (estado.llegada && estado.salida && tt > estado.llegada && tt < estado.salida) cl += ' es-entre';
          h += '<button type="button" class="' + cl + '" data-f="' + isoDe(tt) + '" tabindex="-1" aria-label="' + esc(eti) + '">' + dia + '</button>';
        }
        return h + '</div></div>';
      }
      function pintar(conFoco) {
        meses.innerHTML = mesHtml(estado.mes) + (masMes(estado.mes, 1) <= ultimoMes() ? mesHtml(masMes(estado.mes, 1)) : '');
        ant.disabled = estado.mes <= primerMes();
        sig.disabled = masMes(estado.mes, 1) > ultimoMes();
        var b = (foco && meses.querySelector('[data-f="' + foco + '"]')) || meses.querySelector('.dia:not(.es-pasado):not(.es-no):not(.es-c)') || meses.querySelector('.dia');
        if (b) { b.tabIndex = 0; foco = b.getAttribute('data-f'); if (conFoco) b.focus({ preventScroll: true }); }
        el.querySelectorAll('[data-apto]').forEach(function (c) { c.setAttribute('aria-checked', String(c.dataset.apto === estado.apto)); });
        pista.textContent = !estado.llegada ? 'Elige el día de llegada' : !estado.salida ? 'Ahora, el día de salida' : '';
        pintarResumen();
      }
      function extrasTxt(noches) {
        if (!suma) return '';
        var total = 0, cuales = [];
        var mesesEstancia = {};
        for (var t = estado.llegada; t < estado.salida; t += DIA) mesesEstancia[new Date(t).getUTCMonth() + 1] = 1;
        var jacuzziCerrado = (D.jacuzziCerrado || []).some(function (mm) { return mesesEstancia[mm]; }) && Object.keys(mesesEstancia).every(function (mm) { return (D.jacuzziCerrado || []).indexOf(+mm) >= 0; });
        var conLena = Object.keys(mesesEstancia).some(function (mm) { mm = +mm; return mm >= 10 || mm <= 4; });
        suma.querySelectorAll('input[data-extra]').forEach(function (c) {
          var x = c.dataset.extra, no = '';
          if ((x === 'jacuzzi' || x === 'jacuzzi-cava') && jacuzziCerrado) no = 'cerrado en julio y agosto';
          if (x === 'lena' && !conLena) no = 'solo del 1 de octubre al 1 de mayo';
          if (x === 'mascota' && estado.apto !== 'todos' && estado.apto !== 'bogadeiro') no = 'solo en El Bogadeiro';
          c.disabled = !!no;
          if (no) c.checked = false;
          var lab = c.closest('label');
          var aviso = lab.querySelector('.extra-no');
          if (no && !aviso) { aviso = document.createElement('em'); aviso.className = 'extra-no'; lab.appendChild(aviso); }
          if (aviso) { aviso.textContent = no; aviso.hidden = !no; }
          if (!c.checked) return;
          var u = +c.dataset.euros, por = c.dataset.por, cant = por === 'noche' || (por === 'dia' && x === 'desayuno') ? noches : 1;
          total += u * cant;
          cuales.push(lab.querySelector('span').textContent + (cant > 1 ? ' × ' + cant : ''));
        });
        return cuales.length ? '<p class="cal__extras">Extras: ' + esc(cuales.join(', ')) + ' = <b class="cifra">' + euros(total) + ' €</b>, aparte del alojamiento.</p>' : '';
      }
      function pintarResumen() {
        var h = '';
        if (estado.error) h += '<p class="es-error">' + esc(estado.error) + '</p>';
        var aptoTxt = estado.apto === 'todos' ? '' : A.filter(function (a) { return a.id === estado.apto; })[0].nombre;
        if (estado.llegada && estado.salida) {
          var n = Math.round((estado.salida - estado.llegada) / DIA), semi = false, enAlta = false, entreSemana1 = false;
          for (var i = idx(estado.llegada); i < idx(estado.salida); i++) { if (est(i) === 'S') semi = true; if (alta(i)) enAlta = true; }
          if (n === 1) entreSemana1 = true;
          h += '<p class="cal__grande"><span class="cifra">' + n + '</span> ' + (n === 1 ? 'noche' : 'noches') + ', del ' + fechaCorta(estado.llegada) + ' al ' + fechaCorta(estado.salida) + '</p>' +
            '<p>' + (semi ? 'Hay sitio, pero alguna de esas noches la casa ya está semiocupada: su web dirá qué apartamentos quedan.' : 'Esas noches la casa está libre.') +
            (aptoTxt ? ' Pide <b>' + esc(aptoTxt) + '</b> al reservar.' : '') +
            (enAlta ? ' Caen en temporada alta.' : '') +
            (entreSemana1 ? ' Una sola noche entre semana solo vale en temporada baja y, según su motor, solo en El Cabano; es no reembolsable.' : '') + '</p>' +
            extrasTxt(n) +
            '<a class="btn btn--acento btn--grande" id="cal-ir" href="' + esc(D.reservar) + '" target="_blank" rel="noopener">Reservar en su web<span class="vh"> (se abre en otra pestaña)</span></a>' +
            '<p class="fino">Se abre su página de reservas: allí elige llegada el <b>' + fechaLarga(estado.llegada) + '</b> y salida el <b>' + fechaLarga(estado.salida) + '</b>. Su motor no deja pasarle las fechas desde aquí.</p>' +
            '<button type="button" class="cal__limpiar" id="cal-limpiar">Cambiar las fechas</button>';
        } else if (estado.llegada) {
          h += '<p>Llegada el <b>' + fechaLarga(estado.llegada) + '</b>. Con noche de viernes o sábado, como mínimo dos noches.</p><button type="button" class="cal__limpiar" id="cal-limpiar">Empezar de nuevo</button>';
        } else {
          h += '<p>Fines de semana, mínimo <span class="cifra">2</span> noches; puentes, completos. Entre semana en temporada baja, también una noche.</p>';
        }
        resumen.innerHTML = h;
      }
      var MOTIVO = { completo: 'Entre esas fechas hay noches sin sitio: prueba otra salida.', finde: 'Con noche de viernes o sábado, la estancia mínima es de dos noches.', max: 'Para más de 30 noches, mejor llamar.', fuera: 'Esas fechas quedan fuera de lo que ofrece su motor.' };
      function tocar(t) {
        estado.error = '';
        if (!estado.llegada || estado.salida || t <= estado.llegada) {
          if (t < hoy || !libre(idx(t))) { estado.error = t < hoy ? '' : 'Esa noche no hay sitio en su motor: elige otro día de llegada.'; if (estado.salida) estado.llegada = estado.salida = null; pintar(true); return; }
          estado.llegada = t; estado.salida = null;
        } else {
          var r = motivo(estado.llegada, t);
          if (r) estado.error = MOTIVO[r]; else estado.salida = t;
        }
        pintar(true);
      }
      var quitar = [];
      var oir = function (tg, ev, fn) { tg.addEventListener(ev, fn); quitar.push(function () { tg.removeEventListener(ev, fn); }); };
      oir(el, 'click', function (e) {
        var d = e.target.closest('.dia');
        if (d) { foco = d.getAttribute('data-f'); if (d.classList.contains('es-pasado') || d.classList.contains('es-no')) return; tocar(utc(foco)); return; }
        var c = e.target.closest('[data-apto]');
        if (c) { estado.apto = c.dataset.apto; pintar(); return; }
        if (e.target.closest('#cal-ant') && !ant.disabled) { estado.mes = masMes(estado.mes, -1); foco = null; pintar(); return; }
        if (e.target.closest('#cal-sig') && !sig.disabled) { estado.mes = masMes(estado.mes, 1); foco = null; pintar(); return; }
        if (e.target.closest('#cal-limpiar')) { estado.llegada = estado.salida = null; estado.error = ''; pintar(true); }
      });
      if (suma) oir(suma, 'change', function () { pintarResumen(); });
      oir(meses, 'keydown', function (e) {
        var d = e.target.closest('.dia');
        if (!d) return;
        var paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
        if (!paso) return;
        e.preventDefault();
        var t = utc(d.getAttribute('data-f')) + paso * DIA;
        if (t < Math.max(hoy, t0) || t > ultimo) return;
        var iso = isoDe(t);
        if (!meses.querySelector('[data-f="' + iso + '"]')) {
          var otro = masMes(estado.mes, paso > 0 ? 1 : -1);
          if (otro < primerMes() || otro > ultimoMes()) return;
          estado.mes = otro;
        }
        d.tabIndex = -1; foco = iso; pintar(true);
      });

      var api = {
        apto: function (id) { if (id && (id === 'todos' || A.some(function (a) { return a.id === id; }))) { estado.apto = id; estado.error = ''; pintar(); } },
        estado: function () { return { apto: estado.apto, llegada: estado.llegada ? isoDe(estado.llegada) : null, salida: estado.salida ? isoDe(estado.salida) : null, error: estado.error, mes: isoDe(estado.mes), leido: P.leido }; },
        elegir: function (a, b) { estado.llegada = null; estado.salida = null; estado.mes = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, 1); tocar(utc(a)); if (b) tocar(utc(b)); return api.estado(); },
        destruir: function () { quitar.forEach(function (f) { f(); }); el.classList.remove('es-montado'); el.removeAttribute('data-montado'); el.innerHTML = respaldo; if (suma) suma.hidden = true; instancia = null; },
      };
      instancia = api;
      pintar();
      if (pendiente) { api.apto(pendiente); pendiente = null; }
      el.setAttribute('data-montado', '');
      return api;
    },
  };
})(window);
