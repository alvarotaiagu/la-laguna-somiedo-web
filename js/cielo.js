/* La Laguna Somiedo · el cielo de verdad para el jacuzzi: a qué hora se pone el sol y cómo está la luna.
   Cálculo astronómico (fórmulas de SunCalc, © Vladimir Agafonkin, licencia BSD-2-Clause, reducidas a lo que hace falta).
   Laguna.cielo.puesta(fecha, lat, lon) → Date de la puesta de sol (altura −0,833°, sobre el horizonte del mar: no cuenta
   las montañas, que la adelantan).
   Laguna.cielo.salida(fecha, lat, lon) → Date de la salida del sol (para pintar la noche en la franja de los turnos).
   Laguna.cielo.luna(fecha, lat, lon) → { fraccion: 0..1 iluminada, fase: 0..1 (0 nueva, 0,5 llena), creciente: bool,
   altura: grados sobre el horizonte en ese instante }. Sin dependencias; lo puede usar también Lugar 3D. */
(function (w) {
  'use strict';
  var L = (w.Laguna = w.Laguna || {});
  var PI = Math.PI, rad = PI / 180, dia = 864e5, J1970 = 2440588, J2000 = 2451545, e = rad * 23.4397;
  var aJuliano = function (d) { return d.valueOf() / dia - 0.5 + J1970; };
  var deJuliano = function (j) { return new Date((j + 0.5 - J1970) * dia); };
  var dias = function (d) { return aJuliano(d) - J2000; };
  var ascRecta = function (l, b) { return Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)); };
  var declinacion = function (l, b) { return Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)); };
  var tiempoSid = function (d, lw) { return rad * (280.16 + 360.9856235 * d) - lw; };
  var altura = function (H, phi, dec) { return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)); };
  var anomaliaSol = function (d) { return rad * (357.5291 + 0.98560028 * d); };
  var longEcliptica = function (M) { var C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)); return M + C + rad * 102.9372 + PI; };
  var coordSol = function (d) { var M = anomaliaSol(d), Lg = longEcliptica(M); return { dec: declinacion(Lg, 0), ra: ascRecta(Lg, 0) }; };
  var J0 = 0.0009;
  function puesta(fecha, lat, lon) {
    var lw = rad * -lon, phi = rad * lat, d = dias(fecha);
    var n = Math.round(d - J0 - lw / (2 * PI));
    var ds = J0 + lw / (2 * PI) + n;
    var M = anomaliaSol(ds), Lg = longEcliptica(M), dec = declinacion(Lg, 0);
    var Jnoon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * Lg);
    var h0 = -0.833 * rad;
    var wH = Math.acos((Math.sin(h0) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));
    var a = J0 + (wH + lw) / (2 * PI) + n;
    var Jset = J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * Lg);
    return deJuliano(Jset);
  }
  function salida(fecha, lat, lon) {   // la salida es simétrica de la puesta respecto al mediodía solar
    var lw = rad * -lon, d = dias(fecha);
    var n = Math.round(d - J0 - lw / (2 * PI)), ds = J0 + lw / (2 * PI) + n;
    var M = anomaliaSol(ds), Lg = longEcliptica(M);
    var Jnoon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * Lg);
    return deJuliano(Jnoon - (aJuliano(puesta(fecha, lat, lon)) - Jnoon));
  }
  function coordLuna(d) {
    var Lg = rad * (218.316 + 13.176396 * d), M = rad * (134.963 + 13.064993 * d), F = rad * (93.272 + 13.22935 * d);
    var l = Lg + rad * 6.289 * Math.sin(M), b = rad * 5.128 * Math.sin(F), dt = 385001 - 20905 * Math.cos(M);
    return { ra: ascRecta(l, b), dec: declinacion(l, b), dist: dt };
  }
  function luna(fecha, lat, lon) {
    var d = dias(fecha), s = coordSol(d), m = coordLuna(d), sdist = 149598000;
    var phi = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
    var inc = Math.atan2(sdist * Math.sin(phi), m.dist - sdist * Math.cos(phi));
    var ang = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
    var fase = 0.5 + 0.5 * inc * (ang < 0 ? -1 : 1) / PI;
    var H = tiempoSid(d, rad * -lon) - m.ra;
    return { fraccion: (1 + Math.cos(inc)) / 2, fase: fase, creciente: fase < 0.5, altura: altura(H, rad * lat, m.dec) / rad };
  }
  function nombreFase(f) {
    if (f < 0.03 || f > 0.97) return 'luna nueva';
    if (f < 0.22) return 'luna creciente';
    if (f < 0.28) return 'cuarto creciente';
    if (f < 0.47) return 'creciente, casi llena';
    if (f < 0.53) return 'luna llena';
    if (f < 0.72) return 'menguante, recién pasada la llena';
    if (f < 0.78) return 'cuarto menguante';
    return 'luna menguante';
  }
  L.cielo = { puesta: puesta, salida: salida, luna: luna, nombreFase: nombreFase };
})(window);
