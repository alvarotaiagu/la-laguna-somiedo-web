/* Genera los *.src.html de las páginas legales y el 404 con una plantilla común (receta de ../camin-de-muniellos-web).
   Uso: node scripts/legales.mjs  (después, node construir.mjs)
   Titular: el de ref/DATOS-LAGUNA.md (data/laguna.json): «Apartamentos Rurales La Laguna I», NIF 71657498D (persona
   física). El nombre de la persona titular y el registro de turismo están POR CONFIRMAR y así se dice.
   Su privacidad actual tiene un párrafo copiado de otra web (lanavazuela.com, Euroserver, Redsys): aquí no se copia
   nada de ella. Solo castellano; noindex en todas. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/laguna.json'), 'utf8'));
const T = D.titular, C = D.contacto;
const TEL = `<a href="tel:${C.telefono.tel}">${C.telefono.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const MOTOR = `<a href="${D.reservar}">lalagunasomiedo.com/reservar</a>`;

const TITULAR = `<dl>
  <dt>Titular</dt><dd>${T.nombre} (persona física; nombre por confirmar)</dd>
  <dt>NIF</dt><dd>${T.nif}</dd>
  <dt>Domicilio</dt><dd>${D.lugar.calle}, ${D.lugar.cp} ${D.lugar.municipio} (${D.lugar.provincia})</dd>
  <dt>Nombre comercial</dt><dd>${D.nombreLargo}</dd>
  <dt>Teléfono</dt><dd>${TEL}</dd>
  <dt>Correo</dt><dd>${CORREO}</dd>
  <dt>Registro de turismo</dt><dd>Por confirmar</dd>
</dl>
<p class="aviso">Por confirmar con la casa antes de publicar: el nombre de la persona titular y el número de registro de turismo del Principado de Asturias. Esta web es una propuesta que nadie ha encargado todavía; el titular y el NIF son los de la política de privacidad de su web actual.</p>`;

const paginas = {
  'aviso-legal': {
    titulo: 'Aviso legal',
    cuerpo: `
<p>En cumplimiento del artículo 10 de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), estos son los datos del titular de esta web:</p>
${TITULAR}
<h2>Uso de la web</h2>
<p>Esta web informa sobre ${D.nombreLargo}: ocho apartamentos rurales en dos casas de Valle de Lago (Somiedo, Asturias). Los precios de los extras son los que publica la casa; el precio del alojamiento, la disponibilidad y las condiciones de cada reserva los confirma su motor de reservas.</p>
<p>El calendario de «Elige fechas» enseña la ocupación que devolvió el motor de reservas de la casa (MrPlan) en la última lectura, con su fecha y su hora a la vista. No reserva nada: «Reservar en su web» abre la página de reservas de ${MOTOR}, donde se contrata y se paga. La reserva existe cuando esa web la confirma.</p>
<h2>Propiedad intelectual</h2>
<p>Los textos son de esta web y de la casa. La montaña de la portada está redibujada a partir del logotipo de La Laguna Somiedo, que es de sus titulares. Las fotos de las casas, de los apartamentos, del jacuzzi y de los extras son las que la casa publica en su web.</p>
<p class="aviso">Por confirmar con la casa: el uso de sus fotos y del logotipo redibujado.</p>
<p>El relieve, las alturas y la foto aérea salen del Instituto Geográfico Nacional (MDT y PNOA): «© Instituto Geográfico Nacional», CC BY 4.0. Los caminos, las carreteras, el agua y los sitios son de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL, <a href="https://www.openstreetmap.org/copyright">openstreetmap.org/copyright</a>), con el enrutador OSRM. Las rutas de montaña, de los folletos del Parque Natural de Somiedo. Las parcelas de las casas, de la Dirección General del Catastro.</p>
<p>Las letras Italiana y Urbanist se usan con su licencia libre (SIL Open Font License) y van alojadas en esta misma web. Los iconos son de Phosphor Icons (licencia MIT). El cálculo del sol y de la luna sigue las fórmulas de SunCalc (licencia BSD).</p>
<h2>Responsabilidad</h2>
<p>Los enlaces a otras webs (el motor de reservas de la casa, el mapa de Google, sus redes) llevan a servicios de terceros con sus propias condiciones. Los tiempos por carretera y a pie son orientativos. La hora de la puesta de sol es la astronómica: detrás de las montañas el sol se va antes.</p>
<h2>Ley aplicable</h2>
<p>Estas condiciones se rigen por la ley española.</p>`,
  },
  privacidad: {
    titulo: 'Política de privacidad',
    cuerpo: `
<h2>Responsable</h2>
${TITULAR}
<h2>Qué datos tratamos y para qué</h2>
<p>Los que nos das al escribirnos o al llamarnos: nombre, teléfono, correo, las fechas, cuántos venís y lo que quieras contarnos. Los usamos para contestarte y gestionar tu reserva.</p>
<p>Al alojarte, la ley obliga a registrar los datos de los viajeros y comunicarlos a las autoridades (Real Decreto 933/2021).</p>
<h2>El calendario de la web</h2>
<p>El calendario no pide, no guarda ni envía ningún dato tuyo: funciona en tu navegador con una copia de la ocupación. Los extras que marcas solo suman en pantalla. El botón «Reservar en su web» abre ${MOTOR}; los datos de la reserva y del pago los recoge esa web, con su propia política de privacidad.</p>
<h2>Base legal y plazos</h2>
<p>La base es tu consentimiento al escribirnos, la gestión de la reserva que pides y, para el registro de viajeros, una obligación legal. Los datos se guardan mientras dura la relación y, después, el tiempo que exige la ley.</p>
<h2>Con quién se comparten</h2>
<p>Con nadie, salvo lo que obliga la ley (el registro de viajeros).</p>
<h2>Tus derechos</h2>
<p>Puedes pedir el acceso, la rectificación, la supresión, la oposición, la limitación o la portabilidad de tus datos escribiendo a ${CORREO} o llamando al ${TEL}. Si crees que no se han respetado, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es">aepd.es</a>).</p>
<h2>Lo que guarda esta web en tu navegador</h2>
<p>Una sola cosa: <code>laguna-cookies</code> en el almacenamiento local, para recordar que ya has visto el aviso de cookies. Más detalles en <a href="cookies.html">cookies</a>.</p>`,
  },
  cookies: {
    titulo: 'Política de cookies',
    cuerpo: `
<p>Esta web no usa cookies propias de análisis ni de publicidad.</p>
<h2>Lo que se guarda en tu navegador</h2>
<ul>
  <li><b>laguna-cookies</b> (almacenamiento local): recuerda que has visto el aviso, para no enseñártelo en cada visita. Es técnica y no caduca sola; puedes borrarla desde tu navegador.</li>
</ul>
<h2>Servicios de terceros</h2>
<ul>
  <li><b>Google Maps</b>: el mapa de «Cómo llegar» solo se carga si pulsas «Ver el mapa». A partir de ese momento, Google puede poner sus cookies.</li>
  <li><b>El motor de reservas de la casa</b>: «Reservar en su web» abre ${MOTOR} en otra pestaña, con sus propias cookies.</li>
  <li><b>Redes sociales</b>: los enlaces a Instagram, Facebook y TikTok abren esas webs; hasta que los pulsas, no se carga nada suyo.</li>
</ul>
<h2>Las letras, los dibujos, los mapas y el 3D</h2>
<p>Las letras, la montaña y el agua de la portada, el mapa de «Desde casa», el calendario y la escena en 3D se sirven desde esta misma web y se dibujan en tu navegador: no ponen cookies ni llaman a otros servidores.</p>
<p>Puedes volver a ver el aviso desde «Preferencias de cookies», en el pie de la página.</p>`,
  },
  accesibilidad: {
    titulo: 'Declaración de accesibilidad',
    cuerpo: `
<p>El titular se compromete a que esta web sea accesible conforme a la norma UNE-EN 301 549 (nivel AA de las WCAG 2.1).</p>
<h2>Situación de cumplimiento</h2>
<p class="aviso">Por completar tras la revisión de accesibilidad previa a la publicación.</p>
<p>La web se ha construido para poder usarse entera con el teclado y con lector de pantalla: contrastes de al menos 4,5:1 en el texto, foco visible, textos alternativos en las fotos, el calendario y la lista de sitios con flechas, y animaciones que se quitan si tu sistema pide reducir el movimiento (el agua de la portada se queda quieta). La montaña, el mapa y el 3D son un apoyo: la información está también en el texto y en tablas.</p>
<h2>Contenido de terceros</h2>
<p>El mapa de Google y el motor de reservas de la casa no dependen de esta web: su accesibilidad es la de sus servicios.</p>
<h2>Contacto</h2>
<p>Si encuentras una barrera, llama al ${TEL} o escribe a ${CORREO}. Te daremos la información en un formato accesible.</p>`,
  },
};

const cabeza = (titulo) => `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} · La Laguna Somiedo</title>
<link rel="stylesheet" href="css/fuentes.css">
<link rel="stylesheet" href="css/base.css">
<link rel="stylesheet" href="css/estilos.css">
<link rel="stylesheet" href="css/legal.css">
<link rel="icon" href="marca/favicon.svg" type="image/svg+xml">
<link rel="icon" href="marca/favicon-32.png" sizes="32x32" type="image/png">
</head>`;
const MARCA = `<a class="legal-marca" href="./" aria-label="La Laguna Somiedo, a la portada"><img src="marca/montana.svg" alt="" width="1000" height="598"><span>La Laguna Somiedo</span></a>`;

for (const [nombre, p] of Object.entries(paginas)) {
  fs.writeFileSync(path.join(RAIZ, `${nombre}.src.html`), `${cabeza(p.titulo)}
<body>
<header class="legal-cab">
  <div class="env">
    ${MARCA}
    <a class="volver" href="./">Volver a la portada</a>
  </div>
</header>
<main class="legal">
  <div class="env">
    <h1>${p.titulo}</h1>
${p.cuerpo}
  </div>
</main>
<footer class="legal-pie">
  <div class="env">
    <a href="aviso-legal.html">Aviso legal</a>
    <a href="privacidad.html">Privacidad</a>
    <a href="cookies.html">Cookies</a>
    <a href="accesibilidad.html">Accesibilidad</a>
  </div>
</footer>
</body>
</html>
`);
  console.log(`${nombre}.src.html`);
}
// el 404: la montaña sin su reflejo (el agua se ha ido) y el camino de vuelta
fs.writeFileSync(path.join(RAIZ, '404.src.html'), `${cabeza('Página no encontrada')}
<body class="no-hay">
  <main class="no">
    <img class="no__dibujo" src="marca/montana.svg" alt="" width="1000" height="598">
    <div class="no__orilla" aria-hidden="true"></div>
    <h1>Aquí no hay laguna</h1>
    <p>La página que buscas no existe o ha cambiado de sitio. Las dos casas siguen en Valle de Lago, a la puerta de la senda del lago.</p>
    <p class="no__acc"><a class="btn btn--acento" href="./#reservar">Ver fechas</a><a class="btn btn--linea" href="./">Volver a la portada</a></p>
  </main>
</body>
</html>
`);
console.log('404.src.html');
