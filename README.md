# La Laguna Somiedo · «La montaña y su laguna»

Propuesta de web para **Apartamentos Rurales La Laguna Somiedo y La Casina del Fontán** (Valle de Lago s/n, 33840
Somiedo, Asturias): dos casas de piedra a escasos metros una de otra, ocho apartamentos y un jacuzzi exterior en cada
jardín. No la han encargado. Una sola página (`index.html`) más legales y 404. **En local, sin publicar y sin commits.**
`noindex, nofollow` en todas las páginas. Solo castellano.

Encargo: `ENCARGO.md`. Datos: `ref/DATOS-LAGUNA.md` → `data/laguna.json` (lo que no está ahí, en
[`PENDIENTES.md`](PENDIENTES.md)). El 3D («De casa al Lago del Valle») y `data/lugar-senda.json` son del agente Lugar 3D:
sus notas, en [`LUGAR.md`](LUGAR.md).

## El concepto: tinta sobre papel + agua

**Su nombre y su logo hechos literales.** El logo es una montaña a plumilla, negra sobre blanco, y el nombre es «la
laguna». La web es eso: la montaña dibujada con tinta y, debajo, su laguna.

- **Portada** (`js/portada.js`): la montaña del logo **redibujada en vector** (`scripts/montana.py`: cada trazo de
  pluma reducido a su línea central y vuelto a dibujar con el ancho que tenía la tinta en cada punto; las rayitas del
  sombreado salen afiladas en la punta y gruesas en la cresta. IoU 0,92 contra el original, comprobado sin navegador en
  `ref/raw/montana-prueba.png`). Debajo, «LA LAGUNA SOMIEDO» en trazados (Italiana ×1,1, `scripts/rotulo.py`) de pie
  sobre la orilla. Bajo la orilla, **el mismo dibujo dado la vuelta, en el azul del lago**, con rayas de grabado de agua.
  Con movimiento, el reflejo va en un `<canvas>` 2D (sin WebGL): una lámina de agua simulada (ecuación de onda) que
  mueve los píxeles del reflejo.
  - **Cursor**: onda donde pasa; si pasa por la montaña, donde caería su reflejo.
  - **Scroll**: la superficie se agita y el reflejo se rompe, más cuanto más deprisa.
  - **Sola**: un vaivén muy lento y, de tarde en tarde, una gota.
  - **Táctil**: onda al tocar y estela al arrastrar en horizontal (`touch-action: pan-y`: el vertical sigue bajando).
  - **Movimiento reducido, sin JS o versión sobria**: el reflejo quieto en SVG (el mismo `<g id="dibujo">`).
- **El pie lo cierra** (§5 bis): la misma montaña con su reflejo **perfecto, sin una onda**. «Valle de Lago, Somiedo.»
- El sistema sigue por la web: las fachadas se reflejan en el agua (versión «Laguna»), los titulares llevan una orilla
  con una onda, el foco del teclado son **dos ondas** (anillo + aro separado por papel), los días libres del calendario
  y las rutas del mapa van en el azul del agua, y el mapa de «Desde casa» son **curvas de nivel a plumilla** con los
  lagos y ríos en azul.

Lectura de diseño (`design-taste-frontend`): web de alojamiento rural para parejas y familias que deciden y reservan;
lenguaje de marca tinta + agua; diales **7 / 5 / 4**. Un tema claro (papel); el jacuzzi y el 3D son los dos tramos de
noche (el encargo los pide así). Un radio (4 px) para fotos y cajas; botones, chips y mandos, píldora. Sin GSAP ni Lenis.

### Las letras (autoalojadas en `fuentes/`, SIL OFL; `scripts/fuentes.py`)

- **Italiana**: la libre más parecida a las mayúsculas del logo (alto contraste, sin remates, la A con el travesaño
  bajo; comparada con 16 candidatas). Titulares y el rótulo de la portada (en trazados). **No tiene «€»**: ningún
  precio va en Italiana (lo comprueba `verificar.mjs`).
- **Urbanist**: el palo seco geométrico y fino de «APARTAMENTOS RURALES». Texto, datos y cifras (tabulares).

### Los colores (`css/base.css`; `node scripts/paleta.mjs`: todas las parejas llegan a su mínimo)

| Uso | Color |
|---|---|
| Papel / tramo alterno / fichas | `#F1F0EA` · `#E7E6DF` · `#FAF9F6` |
| Tinta (texto y marca: el logo no tiene color) / secundario | `#15181A` · `#4A5055` |
| Agua del lago, **medida** en su foto del Lago del Valle (mediana de 35.000 píxeles de agua) | `#6398C5`; cuartil oscuro `#4481AD` (reflejos, ríos) |
| Botón principal (texto blanco, 6,4:1; APCA Lc 86) / enlaces y foco | `#2B6491` · `#285C86` |
| Noche (jacuzzi y `#lugar`) | fondo `#0E171E`, texto `#ECEFF0`, enlaces `#9CC6E6` |

Ningún texto se apaga con opacidad: se apaga con color (el elector apaga lo que no encaja con borde discontinuo, foto
en gris y el nombre en el color secundario).

## Las secciones

1. **Portada** «La montaña y su laguna» (arriba). Una frase con los km reales al lago y «Ver fechas».
2. **Las dos casas**: las dos fachadas de primavera, grandes, una junto a otra (las más nítidas: cociente de detalle
   0,77 y 0,72; las de lluvia daban 0,48). Materiales reales y «Las cuidan Plácido y Selene».
3. **¿Cuál vas a elegir?**: el elector (con perro, para cuatro, con bañera, chimenea de leña, salida al jardín, dos
   alturas, estudio para dos; se combinan) y las **ocho fichas** agrupadas por casa: cifras grandes (camas, plazas
   «por confirmar», baño), servicios con icono, plantas, y su **galería por estancias** (salón, cocina, dormitorio,
   baño, detalles; sin marcos, alturas iguales). El visor abre por NOMBRE. Debajo, «En los ocho».
4. **El jacuzzi** (de noche): 38 °C, 45/55 € la pareja, 60 min, los **tres turnos dibujados en la franja de las 24 h**
   con la noche real de hoy (salida y puesta calculadas), «Hoy el sol se pone a las HH:MM» y la **luna de las 21:00**
   (fase, % iluminada y si está sobre el horizonte), `js/cielo.js`. En julio y agosto, «cerrado» arriba. Normas en una
   línea. Todo admite `?fecha=` y `?hora=`.
5. **Para completar**: seis fichas a su tamaño (desayuno grande con lo que lleva la cesta, pack romántico, cumpleaños,
   leña con «hoy se puede pedir» o «vuelve el 1 de octubre» según la fecha, mascota, bono regalo).
6. **De casa al Lago del Valle** (`#lugar`, Lugar 3D). Respaldo de la Web: el perfil real de la senda y sus hitos.
7. **Desde casa** (`js/distancias.js`): mapa propio de curvas de nivel (MDT25 del IGN) y agua (OSM), con las dos casas.
   Al elegir un sitio se dibuja su camino real (coche OSRM, a pie OSM) y la ficha da km, minutos, carreteras y perfil.
   Doce sitios: Lago del Valle a pie (la senda del 3D), Pola de Somiedo, su centro de salud, el supermercado Casa
   Julia, la gasolinera, el Centro de Interpretación del Parque, Lagos de Saliencia (coche al Alto de La Farrapona y a
   pie), Braña de Mumián (coche a El Llamardal y a pie), Braña de La Pornacal (coche a Villar de Vildas y a pie),
   Puerto de Somiedo, Oviedo y el aeropuerto (estos dos, en el mapa grande). Teclado: flechas. Sin JS, la tabla.
8. **Somiedo con calma**: las tres rutas que citan (PR-AS 15.1, 15 y 11) con km, tiempo y dificultad **de los folletos
   del parque** (`ref/raw/parque/`) y la diferencia de cota medida en el MDT; de dónde salen desde casa; la nota del oso.
9. **Libro de visitas**: nueve notas literales de su web, con nombre y fecha (la del colchón, fuera). Sin nota ni
   recuento.
10. **Reservar** (`js/reserva.js`): **ocupación real** de su MrPlan con la fecha y hora de la lectura a la vista,
    temporada alta marcada por día, la regla de fin de semana (2 noches) aplicada, condiciones, extras como casillas que
    suman al resumen, y «Reservar en su web» (su /reservar/, pestaña nueva) diciendo qué fechas elegir allí.
11. **Cómo llegar** (tiempos OSRM desde Oviedo, el aeropuerto y Pola), contacto y Google Maps solo al pulsar. Pie.

Legales (`scripts/legales.mjs`) con el titular de DATOS y lo que falta «por confirmar». 404 «Aquí no hay laguna» (la
montaña sin su reflejo).

## Reservas: la ocupación de MrPlan es REAL

Una sola prueba con Playwright cargando su `/reservar/` (script en `ref/raw/mrplan-captura-playwright.mjs`, peticiones
en `ref/raw/mrplan-peticiones.txt`): el calendario del widget pide
`accion.TExpCalendario.php?id_casa=585091&id_elemento=585091&tipo=1&Filtros={"desdeTaquilla":0}&accion=1&id_punto_venta=0…`.
El intento a mano anterior daba «Array» porque llevaba `id_punto_venta=9280`. Con eso, `scripts/disponibilidad.mjs`
hace **una** petición GET y guarda un año de días (`data/disponibilidad.json`): «Libre» / «Semiocupado» para la
**casa entera** (su motor no da los apartamentos uno a uno) y el código de temporada de cada día. Tardó unos 25 minutos
de los 45 de tope. Las fechas no se pueden pasar a su motor por la dirección (su widget no está en modo «getURL»).

## Datos (cómo se rehacen)

```
node scripts/disponibilidad.mjs        # UNA petición GET a su MrPlan → data/disponibilidad.json
node scripts/distancias-rutas.mjs      # sitios (OSM por id), rutas OSRM y senderos PR-AS → ref/raw/rutas*.json
node scripts/distancias-agua.mjs       # lagos y ríos de OSM → ref/raw/osm-agua.json
python -I -X utf8 scripts/relieve.py   # MDT del IGN → img/relieve/*.svg, data/distancias.json, data/senderos.json
python -I -X utf8 scripts/montana.py   # la montaña del logo → partes/montana.svg (y su prueba en ref/raw/)
python -I -X utf8 scripts/rotulo.py    # «LA LAGUNA SOMIEDO» en trazados → partes/rotulo.svg
python -I -X utf8 scripts/fotos.py     # img/fotos/ (AVIF, WebP y JPG a 800 y 1600, nunca amplía) + img/og.jpg
python -I -X utf8 scripts/fuentes.py   # fuentes/ + css/fuentes.css
python -I -X utf8 scripts/marca.py     # favicons, marca/montana.svg y manifest
node scripts/iconos.mjs                # Phosphor «light» (MIT) → partes/iconos.html
node scripts/legales.mjs               # *.src.html de las legales y el 404
node scripts/paleta.mjs                # contraste (sale con 1 si algo no llega)
node construir.mjs                     # partes + datos → *.html; versionar.mjs pone ?v=<huella>
node verificar.mjs                     # Playwright, puerto 8993 (PUERTO=… si está ocupado)
```

- **Las casas**: las de `data/lugar-senda.json` (Lugar 3D, comprobadas sobre el Catastro: La Laguna en el barrio de
  arriba y La Casina del Fontán en el de abajo, a 595 m; la web no da esa cifra, dice «a escasos metros», que es su
  frase). Antes de que llegara, el marcador de su web (schema.org de su portada).
- **La senda al lago**: la de Lugar 3D, **los mismos km y minutos** en la portada, «Desde casa» y el 3D
  (`verificar.mjs` lo comprueba). No hizo falta `data/senda-provisional.json`: la senda llegó antes.
- **Distancias: solo OSRM y OSM.** Sitios comprobados en OSM el 2026-11-26 (`ref/raw/osm-busqueda-pola.txt`).
- **Rutas de montaña**: folletos del Parque Natural de Somiedo (PDF y texto en `ref/raw/parque/`).
- **Fotos**: cada foto va con el apartamento que dice su web (sale bajo su nombre en «Aptos.» o el fichero lleva su
  nombre). Estancia, por lo que se ve. Nada de bonos, precios, logos de pago ni paisajes `Foto_*`.

## Módulos y contrato con Lugar 3D

| Módulo | Agente | Hueco | Ficheros |
|---|---|---|---|
| `portada` | Web | `.portada__lago[data-modulo="portada"]` (respaldo: el reflejo quieto) | `js/portada.js`, `partes/montana.svg`, `partes/rotulo.svg` |
| `lugar` | Lugar 3D | `#lugar [data-modulo="lugar"]` (respaldo: el perfil de la senda) | `js/lugar.js`, `css/lugar.css`, `img/lugar/`, `data/lugar*.json` |
| `distancias` | Web | `[data-modulo="distancias"]` (respaldo: la tabla) | `js/distancias.js`, `img/relieve/` |
| `reserva` | Web | `[data-modulo="reserva"]` (respaldo: el enlace a su motor) | `js/reserva.js` |

`Laguna.<mod>.montar(el, { movimiento, densidad, webgl })` → `{ destruir() }`. `main.js` monta la portada al cargar y
el resto al acercarse (900 px); si un módulo falla, vuelve su respaldo. `js/ahora.js` va el primero:
`Laguna.ahora()` con `?fecha=` y `?hora=`. `js/cielo.js` (sol y luna) lo puede usar también Lugar. Eventos:
`laguna:resize` (resizes de verdad, no la barra del móvil) y `laguna:densidad`. La Web no carga Three.js.
Puerto local de la Web: **8993**.

## Mando de densidades (solo con `?revision`)

`index.html?revision` enseña «Versión: **Laguna** / **Sobria**» abajo a la izquierda (se aparta mientras está el aviso
de cookies). Sin `?revision` no existe.

- **Laguna** (cargada): el agua que se ondula, las fachadas reflejadas y la orilla bajo los titulares.
- **Sobria**: el agua quieta (el reflejo sigue, sin onda), sin reflejos en las fachadas ni orillas, y **añade** la
  tabla «Los ocho, de un vistazo» (camas, plazas, baño, fuego, jardín, alturas, mascota).

### Receta de borrado (antes de enseñársela al cliente como web suya)

1. `partes/cabeza.html`: borrar desde `// MANDO DE MAQUETA` hasta `// fin del MANDO DE MAQUETA`.
2. `partes/pie.html`: borrar desde `<!-- MANDO DE MAQUETA` hasta `<!-- fin del MANDO DE MAQUETA -->`.
3. `js/main.js`: borrar el bloque `/* ============ 12. MANDO DE MAQUETA` … `/* fin del MANDO DE MAQUETA */`.
4. `css/estilos.css`: borrar desde `/* ============ MANDO DE MAQUETA` hasta `/* fin del MANDO DE MAQUETA */`.
5. `node construir.mjs && node verificar.mjs` (el bloque 1 comprueba esta receta sobre copias en memoria).

## Nivel (§5 bis) y «no repetir» (§3 bis)

- **Fórmula rota**: sin cortina, sin pila sticky, sin marquesina, sin cursor propio, sin letra a letra, sin botones
  magnéticos, sin GSAP ni Lenis. **Pieza propia**: el reflejo de su propio logo en un agua que responde.
- **Gesto táctil del hero**: tocar el agua hace la onda; arrastrar en vertical sigue bajando (probado con toques reales
  por CDP, bloque 13).
- **El objeto se completa en el pie**: la misma montaña con su reflejo perfecto.
- **Foco con forma propia**: dos ondas (anillo y aro).
- **Menú §5 bis**: rótulo del hero en trazados SVG, y dato real más allá del horario (la ocupación de su motor, la
  puesta de sol y la luna de esta noche).

`node ../plantillas-negocios-web/scripts/repeticion.mjs ../la-laguna-somiedo-web` (2026-11-26): en las últimas diez
webs no domina ninguna pieza. «la-laguna-somiedo-web usa: serif editorial (Italiana)» → **Repite 0 de las dominantes
(tope 2).** La Italiana no es «porque queda bonito»: es la letra de su logo.

## Rendimiento

Medido el 2026-11-27 en `verificar.mjs` (bloque 12: 412×915, escala 1, CPU ×4, 4G lenta 1,6 Mb/s y 150 ms, 3D vacío,
con movimiento): **LCP 1,32 s** (el texto de la portada; la montaña y el rótulo son trazados en línea), **CLS 0** y dos
tareas largas al cargar, de **137 y 63 ms**. **INP sin medir.**
- **El agua**: 5,9 ms por fotograma de media con la CPU ×4 (lienzo interno 387×142). Tope de resolución: 1.200 px de
  ancho y DPR ≤ 1,5. Quieta y sin nadie tocando, 20 fotogramas por segundo. El bucle para fuera de pantalla y con la
  pestaña oculta. **Calidad automática**: si la media pasa de 9 ms, baja la resolución del lienzo (×0,75 cada vez); en
  la prueba no hizo falta.
- `index.html` pesa unos 260 KB (51 KB de la montaña en línea, 34 de iconos, 37 de datos del mapa). Las fotos van en
  AVIF con WebP y JPG de respaldo, perezosas salvo las que se ven al entrar.

## Verificación

`node verificar.mjs` (2026-11-27, puerto 8993, una pasada completa): **186 bien, 0 mal** (`ref/raw/verificar-final.log`).
Antes, por bloques, salieron 4 fallos y se arreglaron: las fichas se ensanchaban en el móvil por la tira de fotos
(faltaba `min-width: 0`), las horas de la franja del jacuzzi no llegaban a AA sobre el azul (ahora van debajo), y el
foco se medía a mitad de una transición de 0,01 ms del modo «movimiento reducido» (ahora es 0 s).
Trece bloques: archivos, textos, fotos y contrato; portada a seis tamaños; las casas, el elector (diez combinaciones)
y el visor (cada miniatura); el jacuzzi con cuatro fechas; mapa y cookies; el hueco del 3D; «Desde casa» (los doce
sitios); rutas y libro; reservar (ocupación real, fin de semana, extras, salto); móvil (menú, anchos, barra del
navegador); sin JS, legales y 404; foco, contraste, mando y rendimiento; y, con movimiento, el agua con ratón, rueda y
dedo. Cada punto de la lista de trampas que aplica lleva su número entre corchetes ([1], [3], [4], [6], [7], [9],
[10], [11], [12], [14]); los de cortina, pila sticky, GSAP y titulares partidos no aplican (no los hay).

## Qué mirar en Chrome

**Nadie ha visto la web pintada**: las pruebas miden comportamiento, no aspecto (sin capturas, por las reglas del PC).
Lo único mirado a ojo: la prueba de la montaña vectorizada (`ref/raw/montana-prueba.png`, sin navegador).

1. **La portada**: que la montaña se parezca a la del logo a tamaño grande; que «LA LAGUNA SOMIEDO» se lea fino y
   bien separado de la montaña; que el reflejo del lienzo **case con la orilla** (sin un salto respecto al dibujo de
   arriba) y que el velo de papel lo funda bien hacia abajo.
2. **El agua**: pasar el ratón por el agua y por la montaña, bajar con la rueda deprisa y despacio, dejarla quieta un
   rato; en el móvil, tocar y arrastrar. ¿Se lee como agua o como ruido? Si es demasiado, `js/portada.js`: `amort`
   (0,982), `K` (0,055) y la fuerza de `gota()`.
3. **Las fachadas reflejadas** (Chrome y Safari; Firefox no tiene `box-reflect`): que el reflejo no pise el pie de foto.
4. **Las fichas**: el elector (tocar «Con perro», «Para cuatro»…), cómo queda lo que no encaja, la tira de fotos por
   estancias y el visor.
5. **El jacuzzi**: la franja de 24 h con la noche de hoy y los turnos (el de las 21:00 va algo desplazado para que
   quepa), la luna. Probar `?fecha=2027-07-15` (cerrado) y `?fecha=2027-06-21`.
6. **Desde casa**: el mapa de curvas de nivel (¿demasiado cargado?), elegir Saliencia, Pornacal y Oviedo.
7. **El calendario**: elegir fechas, marcar extras y pulsar «Reservar en su web».
8. `?revision` → **Sobria**. Y el **foco** con Tab.

## Decisiones tomadas (y por qué)

- **Sin WhatsApp**: el número de su botón no se sabe (el plugin lleva «Dany Williams» de ejemplo).
- **Condiciones de su web, no de su motor**: donde se contradicen (entrada hasta las 21 o las 22, cancelación, 19 o
  19,50 €), la web usa lo de su web (DATOS) y la lista va a PENDIENTES. Del motor sí se usa: las temporadas del
  calendario y el aviso de «una noche entre semana, solo El Cabano, no reembolsable».
- **Plazas «por confirmar»** en las ocho fichas y en la tabla.
- **El Forno sin chimenea** (su web no la cita), aunque una foto enseñe una estufa: a PENDIENTES.
- **Puesta de sol astronómica**, dicha así («detrás de las montañas se va antes»). No hay dato del horizonte real en la
  parte de la Web; el 3D de Lugar sí calcula el relieve.
- **Sin galería de paisaje**: las fotos `Foto_*` no tienen autoría; el paisaje lo pone el 3D.
- **Sin control de paleta**: el logo es negro; el acento es el agua medida.
- **Sin modo oscuro del sistema**: el concepto es tinta sobre papel (el encargo); la noche está donde significa algo.
