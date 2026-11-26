# Lugar 3D · «De casa al Lago del Valle»

## Avance (agente Lugar 3D)

Actualizado: 2026-11-26, al terminar. Todo el encargo de Lugar 3D está hecho; sin commit (lo hace el chat principal).

**Hecho**
- La senda: `data/lugar-senda.json` (6,8 km, 125 min MIDE, +342 m, 449 puntos, 13 hitos). Script `scripts/lugar-senda.py`.
- Las casas: La Laguna = Catastro `K00107100QH27D` + `K00104700QH27D` (marcador de su web a 14 m, uso hotelero, fotos).
  La Casina = `K00108700QH27D` (nodo OSM «El Fontán» encima, fotos). Detalle en «Dónde están las casas».
- Datos de la escena: `data/lugar-escena.json` e `img/lugar/` (30 ficheros). Script `scripts/lugar-datos.py`.
- Módulo: `js/lugar.js` (plan B, API, sol/luna), `js/lugar/escena.js` (3D), `css/lugar.css`, `vendor/three-0.160.0.module.min.js`.
- Pruebas: `scripts/lugar-prueba.mjs` + `scripts/lugar-prueba.html`. Última pasada: 95 bien, 0 mal.
- Este `LUGAR.md`.

**A medias**: nada.

**Siguiente paso**
1. Álvaro mira el 3D pintado en su Chrome (ver «Qué mirar»).
2. Corregir lo que vea. Volver a pasar `node scripts/lugar-prueba.mjs`.
3. Poner un `.gitignore` con `ref/raw/lugar-cache/` antes del commit.

**Decisiones tomadas**
- Fuentes: MDT05/MDT25 (WCS IGN), PNOA (WMTS IGN), Catastro INSPIRE, OSM por la API 0.6 (Overpass saturado).
- Senda: ramal de subida del PR-AS 15.1 (relation 5373211), desde la puerta de La Laguna.
- Caja MDT05: lat 43,020–43,096, lon −6,232 a −6,110. Malla 20 m (40 m ligera), pueblo 4 m, anillo MDT25 a 200 m.
- PNOA: base z15 (2048 px), bloques 1 km z17 junto a la senda, pueblo z19, anillo z11.
- Three.js r160 local, cargado con `import()`. Sin mapa de sombras: luz del suelo en colores de vértices.
- Calidad: niveles 3→0 (DPR 1,5/1/0,85/0,7; reflejo 0,5/0,35/0,25/no). `?ligera` empieza en 1.
- Minutos y desnivel medidos sobre la ruta publicada.

**Cómo retomar**
- Puerto de pruebas: 8994 (`python -m http.server 8994` en la carpeta; o lo levanta la prueba).
- Regenerar: `python -I -X utf8 scripts/lugar-senda.py`, luego `scripts/lugar-datos.py`. Caché en `ref/raw/lugar-cache/`.
- Probar: `node scripts/lugar-prueba.mjs` (una prueba a la vez; `--sin-navegador` solo Node).
- Procesos en marcha: ninguno.

La senda (`data/lugar-senda.json`) y el módulo `lugar` de la sección `#lugar` (agente Lugar 3D, 2026-11-26).
Ficheros: `js/lugar.js`, `js/lugar/escena.js`, `css/lugar.css`, `data/lugar-senda.json`, `data/lugar-escena.json`,
`img/lugar/` (30 ficheros, 4,9 MB), `vendor/three-0.160.0.module.min.js` (Three.js r160, MIT, copia de la de Muniellos),
`scripts/lugar-*` y `ref/raw/lugar-*` (`ref/raw/lugar-cache/` es la caché de descargas: **90 MB, no debe ir al repo**;
la carpeta no tiene `.gitignore`: que lo ponga quien haga el commit).

**Nadie ha visto el 3D pintado.** No se prueba con Playwright (reglas del PC): lo mira Álvaro en su Chrome (ver «Qué
mirar»). Lo comprobado, en «Pruebas».

## La senda (`data/lugar-senda.json`) · la usan «Desde casa», la portada de la sección y el 3D

| Dato | Valor | De dónde sale |
|---|---|---|
| `casas[0]` La Laguna | 43,074362, −6,204675 · **1.221 m** · `kmEnRuta` 0 | centro de las parcelas `K00107100QH27D` + `K00104700QH27D` del Catastro; cota del MDT05 |
| `casas[1]` La Casina del Fontán | 43,071982, −6,198114 · **1.233 m** · `kmEnRuta` **0,66** | centro de la parcela `K00108700QH27D`; la senda pasa a 5 m |
| `destino` Lago del Valle | 43,045114, −6,138594 · **1.559 m** (orilla norte); agua a **1.563 m** (`cotaAgua`) | fin del ramal de subida del PR-AS 15.1 en OSM, a 31 m del agua; nivel: MDT05 dentro del polígono del lago (relation 1275459) |
| `kmTotal` | **6,8 km** (6,757) desde La Laguna; **6,1** desde la Casina | suma de la geometría completa de OSM |
| `minutosAPie` | **125** (127,3, redondeado a 5) | método MIDE (4 km/h en llano, 400 m/h de subida, 600 de bajada); solo ida, sin paradas |
| `desnivel` | **+342 m** (bajada 7 m) | sobre la ruta publicada, cada 5 m, con histéresis de 3 m |
| `ruta` | 449 puntos `[lon, lat, cota, km]` | OSM adelgazado (Douglas-Peucker 0,5 m) con puntos intermedios: ningún tramo pasa de 25 m; su suma da 6,756 km (−1 m) |
| `hitos` | 13 | ver tabla |

**Cambió a media tarde**: la primera versión decía 130 min y +350 m (el desnivel medido antes de adelgazar). Ahora el
desnivel y los minutos se miden sobre la ruta publicada, para que cualquiera que la rehaga saque lo mismo. Web ya
regeneró `data/distancias.json` con 125 min (la prueba lo comprueba).

Campos de más (no los pide el contrato): `casas[].catastro`, `m2`, `kmEnRuta`, `aMetros`; `destino.centro`, `cotaAgua`,
`osm`; `bajada`, `cotaMin`, `cotaMax`; `lago.orilla` y `lago.isla` (`[lon, lat]`); `fuente`; y en cada hito `osm`,
`nombreOsm`, `aMetros`, `detalle`.

### Por dónde va

De la puerta de La Laguna por la calle del pueblo (unos 720 m: el camino más corto en el grafo de OSM) hasta el **arranque
del PR-AS 15.1 «Ruta del Vaḷḷe del Ḷḷagu»** (relation 5373211), junto a la Fuente La Toya, y por su **ramal de
subida** (la carretera hasta el aparcamiento, la pista del valle y el «Sendro del valle del lago») hasta la orilla norte
del lago: 6,03 km por el PR. El ramal de vuelta por la otra ladera (ways 328061096…360926647) queda fuera.

| km | cota | hito | tipo | fuente (OSM) |
|---|---|---|---|---|
| 0 | 1.221 | **La Laguna** | casa | Catastro |
| 0,37 | 1.224 | Valle de Lago | pueblo | `El Vaḷḷe` (name:es «Valle de Lago»), node/1019268840, a 13 m |
| 0,57 | 1.227 | Capilla Valle del Lago | capilla | way/360936795, a 15 m |
| 0,66 | 1.233 | **La Casina del Fontán** | casa | Catastro |
| 0,72 | 1.239 | Arranque del PR-AS 15.1 | senda | relation/5373211 · «Junto a la Fuente La Toya» (node/14087123491: da nombre al apartamento La Toya) |
| 1,20 | 1.251 | Aparcamiento del Valle del Lago | aparcamiento | `parking Valle del Lago`, way/194171858, a 3 m |
| 1,71 | 1.268 | Outeiro | pueblo | node/1019268359, a 5 m |
| 3,53 | 1.308 | Cruce del río del Valle | río | `Rio del Valle` (alcantarilla), way/1009670980 |
| 5,20 | 1.402 | La Pradera del Valle | paraje | node/1242853834, a 186 m |
| 5,85 | 1.465 | Vega Rionda | paraje | node/1242892105, a 105 m |
| 6,18 | 1.482 | El Texu | paraje | node/1242926347, a 9 m |
| 6,52 | 1.545 | Pornacéu | paraje | node/1242907916, a 189 m |
| 6,76 | 1.559 | **Lago del Valle** | destino | relation/1275459 |

- Los parajes (`place=locality`) de OSM vienen del nomenclátor del IGN (algunos llevan `source=Instituto Geográfico
  Nacional`); son un punto dentro de una zona, por eso se aceptan hasta 200 m. Los pueblos, hasta 120 m.
- Se ha puesto «Río» con tilde donde OSM pone «Rio del Valle»; ningún nombre inventado.
- El 26-nov Overpass estaba saturado en todos los espejos (502/504): los datos de OSM salen de la API principal
  (`/api/0.6/map`, una petición de 7 × 5,5 km), guardada en `ref/raw/lugar-cache/osm-map.xml`.

## Dónde están las casas (y lo que no está seguro)

**Están a 595 m una de otra** (0,66 km por la calle): La Laguna en el barrio de arriba (oeste, junto a la laguna que
hay a la entrada del pueblo, la de su foto `La-laguna-Somiedo1.jpeg`) y La Casina del Fontán en el de abajo (este,
donde arranca la senda). Su web dice «a escasos metros una de la otra»: **mejor no repetirlo con cifras**.

**La Laguna · barrio oeste.** Cuatro fuentes independientes caen en el mismo grupo de edificios:
1. El marcador de su propia web (`ref/raw/home.html`, JSON-LD `LocalBusiness`): 43,074454, −6,204736 → a **14 m** del
   centro del edificio `K00107100QH27D`.
2. La ficha de Booking repetida en gites.fr: 43,07410, −6,20457 → a 30 m.
3. El Catastro: `K00107100QH27D` («LG Valle de Lago 71») es el único edificio del barrio con uso **HOTELERO** (tres
   unidades de 43–47 m² más almacén).
4. Las fotos: casa larga de piedra con el corredor al sur y la peña caliza encima, como la que tiene detrás en la
   ortofoto; y la laguna del pueblo a 150 m da el nombre.

En la ortofoto el edificio de uso hotelero (`K001071`, tejado gris) está pegado por el este a `K001047` (1890; vivienda
y cuadras): juntos forman una fila de 36 m. Las fotos (sesión de 2025) enseñan una casa de unos 20 m con pizarra entera,
**pero la ortofoto del PNOA pinta `K001047` con teja roja**: o el tejado se rehízo después del vuelo, o la casa de las
fotos es solo una parte de esa fila. En el 3D van las dos parcelas como una casa de pizarra, con el corredor en la mitad
este de la fachada sur (donde lo enseñan las fotos). **Por confirmar con ellos**: qué parte es la casa y cuántos
apartamentos hay en cada edificio (el Catastro ve 3 unidades hoteleras; Turismo de Asturias tiene «La Laguna» AR0128
con 2 apartamentos y «La Laguna II» AR0423 con 3; su web, 4).

**La Casina del Fontán · barrio este.** `K00108700QH27D` («LG Valle de Lago 87», 1980, 306 m² en cinco unidades
pequeñas), con:
1. El nodo `El Fontán` (`tourism=apartment`, node/7810570186) de OSM **encima** del edificio (a 5 m). Su teléfono
   (985 76 36 88) no es el de ahora: es de cuando se llamaba «Apartamentos Rurales El Fontán», el cartel que aún tiene
   en la fachada (fotos) y el nombre de su registro en Turismo de Asturias (AR0250 «El Fontán / La Casina del Fontán»).
2. Las fotos: hastial a la plaza con la escalera exterior, teja roja y la planta alta en ocre rojizo; enfrente, la casa
   amarilla de tejado pardo (`K001088`) y el bloque largo de tejado gris (`K001013`), como en la ortofoto.
3. La Fuente La Toya (OSM) a 100 m: La Toya es uno de sus apartamentos.

Descartado: el GPS de Turismo de Asturias (43,0720811, −6,1994433) es **el mismo en las tres fichas** (La Laguna, La
Laguna II y La Casina): un punto del pueblo, no de cada casa.

**En el 3D**: plantas y número de plantas del Catastro (`BU:BuildingPart`); el tejado a dos aguas sobre el rectángulo
mínimo de cada cuerpo. La Laguna: piedra, pizarra, tres chimeneas, corredor de madera (suelo, seis pies derechos,
barandal y ~100 balaustres) en voladizo bajo el faldón sur y la escalera de piedra que sube a él. La Casina: planta
baja de piedra, planta alta en ocre rojizo (`#b5583f`, de sus fotos), teja y la escalera del hastial de la plaza; la
caseta de una planta es la caseta ocre de su foto. **Las alturas (5,9 y 6,3 m al alero), la pendiente y los colores
son a ojo de las fotos**; sin ventanas ni puertas (no se inventan). Los otros 179 cuerpos del pueblo, extruidos con su
número de plantas y el color de su tejado **medido en la ortofoto**.

## Qué hace el 3D

Recorrido con el scroll: escenario `position: sticky` dentro de una pista de 640 vh (520 en el móvil); sin GSAP ni
secuestro del scroll. **«Saltar el recorrido»** es lo primero que encuentra el teclado; «Ver el plano» pasa al plan B.

| Scroll | Cámara |
|---|---|
| 0 – 7 % | **La Laguna**: delante de la fachada sur, en el jardín, a la altura de los ojos (la vista de su foto); se eleva hacia el raíl |
| 7 – 25 % | **El pueblo** (km 0 → 0,9): por la calle a ~30 m de altura y 70 m por detrás: la capilla, **La Casina** (km 0,66: «la senda pasa por su puerta»), el arranque del PR |
| 25 – 86 % | **El valle** (km 0,9 → 6,76): 260 m por detrás y ~120 m sobre la senda, mirando 380 m por delante; trayectoria suavizada y levantada hasta que el relieve no tapa el punto de la senda en que vamos |
| 86 – 100 % | **El lago**: baja a la orilla norte, a 11 m sobre el agua, mirando lago adentro a las cumbres del circo, que se reflejan |

- **Relieve** a escala real (sin exagerar): MDT05 a 20 m en una caja de 8,8 × 7 km en 63 teselas de 1 km (40 m en
  `?ligera`, en el móvil y si la calidad baja a 1), el pueblo a 4 m en un parche encima (fundido 20 m con el valle) y
  un anillo MDT25 a 200 m de 40 × 40 km para las sierras del fondo, con una falda en el borde que tapa la costura.
  ~470.000 triángulos en escritorio, ~235.000 en ligera.
- **Ortofoto PNOA**: base a 4,3 m/px (8,6 en ligera); **19 bloques de 1 km a ~1 m/px** junto a la senda, que se piden
  de dos en dos al acercarse la cámara (no en ligera); el pueblo a 0,42 m/px.
- **La luz**: el sol de ahora (`Laguna.ahora()`, con `?fecha=` y `?hora=`): posición con las fórmulas de la NOAA, color
  del cielo y de la luz según su altura, disco del sol, luna con su fase y estrellas de noche. El suelo no usa luces de
  Three.js: su luz va en los colores de los vértices (N·L × **la sombra que echa el relieve**, calculada en el navegador
  marchando por las alturas hacia el sol, por tandas de 8 ms y solo cuando el sol cambia; en el pueblo, los edificios
  entran en la marcha y echan su sombra). Las casas: Lambert con el sol (por la sombra del relieve en el pueblo) y el
  cielo. Sin mapa de sombras.
- **El lago**: el polígono de OSM (con su isla) a 1.563 m, con **reflejo plano** (cámara espejo con plano de corte
  oblicuo, a media resolución, solo cuando el lago está en el encuadre y a menos de 9 km) y una ondulación muy lenta
  del reflejo; color del agua: `--agua` de Web (la medida en su foto del lago) oscurecido; fresnel: casi espejo al ras.
- **La senda** es una cinta de 5 m sobre la malla (no es su ancho real: es un trazo para verla desde el aire): lo andado
  en `--acento`, lo que falta en `--texto` a trazos; una marca en el punto en que vamos.
- **El contador**: km grande («3,5 km de 6,8»), la cota y el hito («Cruce del río del Valle» o «Siguiente: …, a 0,5
  km»), todo de `lugar-senda.json` (mismo `kmTotal` que «Desde casa»). Debajo, la barra con los 13 hitos como botones
  que llevan a su km. Rótulos de los hitos sobre el relieve (5 a la vez como mucho, 3 en el móvil; primero los más
  cercanos; solo si el relieve no los tapa).

### Plan B (en el mismo hueco)

**El plano de la senda a tinta**: cuatro cifras (6,8 km · 2 h 5 min · +342 m · 1.221 → 1.559 m), el mapa con las
**curvas de nivel** cada 20 m (maestras cada 100) y el sombreado del relieve como máscaras que pinta la CSS en
`--texto`, el lago en `--agua`, la senda a trazos con lo recorrido en `--acento`, las marcas de los hitos (rótulos que
se colocan solos sin pisarse), **la sombra que echan ahora las montañas** (la misma marcha por las alturas, sobre el
relieve a 40 m; de noche, velo de noche), el perfil de altura, **una regla «Recorre la senda»** (deslizador con teclado;
también se arrastra sobre el perfil) que dice «km 3,5 · 1.308 m · en Cruce del río del Valle», y la lista de hitos.

| Caso | Qué se ve |
|---|---|
| Escritorio con WebGL2 | la pista del 3D desde el principio; mientras carga, **el plano compacto dentro del escenario**; el 3D se enseña cuando han llegado el relieve, las ortofotos base y del pueblo y la primera luz |
| Móvil (≤ 820 px o puntero grueso) o ahorro de datos | plan B + botón **«Ver el recorrido en 3D · descarga unos 1,5 MB»** (Three.js y las imágenes no se piden hasta pulsar); al pulsar, versión ligera |
| `prefers-reduced-motion`, `movimiento: false`, `densidad: 'sobria'`, sin WebGL2, `?sin-webgl` | plan B, sin botón |
| `navigator.webdriver` (Playwright) | plan B; `?lugar=3d` lo fuerza (solo para pruebas; nunca con WebGL de verdad) |
| Falla la carga o se pierde el contexto | vuelve solo al plan B (sin ofrecer el 3D otra vez) |

### Calidad

Niveles 3 → 0 (DPR 1,5 / 1 / 0,85 / 0,7; reflejo a 0,5 / 0,35 / 0,25 / sin reflejo). Empieza en 3 (en ligera, en 1).
Media de 45 cuadros **con el scroll en marcha**: si pasa de 31 ms, un escalón abajo; en el 1, la malla del valle pasa a
40 m. Se pinta solo cuando algo cambia; con el scroll quieto y el lago a la vista, el agua se mueve a 30 fps. Fuera de
pantalla no pinta. `?fps` enseña fps, calidad, DPR, triángulos, altura de la cámara, reflejo y sol.

## Para Web

1. **Cargar** (ya está en `partes/cabeza.html` e `index.src.html`): `css/lugar.css` y `js/lugar.js` con `defer`,
   después de `js/ahora.js`. Three.js no lo cargas tú: `lugar.js` pide `js/lugar/escena.js` con `import()` y ese
   importa `vendor/three-0.160.0.module.min.js` (sin CDN ni import map).
2. **Montar**: `Laguna.lugar.montar(el, { movimiento, densidad, webgl })` → `{ destruir(), estado(), ver3d(),
   verPlano(), irA(km), listo }`. `irA(km)` lleva el recorrido (o la regla del plano) a ese km. `estado()` da
   `{ modo, km, hito, calidad, motivo, t3 }`. El HTML de `el` se guarda y se repone al destruir.
3. **A sangre**: el módulo ocupa todo el ancho de `[data-modulo="lugar"]` (déjalo sin padding ni ancho máximo). El plano
   y los créditos se alinean solos con tu titular (`width: var(--env)`).
4. **Sticky**: `top: var(--lugar-arriba, var(--cabecera))`. Ningún antepasado de `[data-modulo="lugar"]` puede llevar
   `overflow` (salvo el `overflow-x: clip` de `html` y `body`) ni `transform`/`filter`: se rompería el escenario.
5. **Variables que lee** (las de `#lugar`): `--fondo`, `--texto`, `--texto-suave`, `--acento`, `--linea`,
   `--letra-titular`, `--letra-texto`, `--letra-cifras`, `--env`, `--cabecera` y, si existe, `--agua` (el lago; si no,
   `--acento`). Dentro del escenario del 3D los colores del texto son fijos (claro con velos sobre la imagen).
6. **Clases**: todo lo mío cuelga de `.lugar-mod` con prefijo `lugar__`; tu `.lugar` y `.lugar__cab` no chocan.
7. **Los km**: `kmTotal` 6,8 y `minutosAPie` 125 (desde La Laguna); desde la Casina, `kmTotal − casas[1].kmEnRuta`
   = 6,1. Ya puedes quitar `data/senda-provisional.json` si lo tienes.
8. **Privacidad**: el módulo no pide nada fuera de la web. Créditos a la vista en su pie (IGN CC BY 4.0, OSM ODbL,
   Catastro): conviene repetirlos en el aviso legal.
9. **Caché**: los `fetch` de `lugar.js` (y el `import` de la escena) llevan la misma `?v=` que `versionar.mjs` le ponga
   a su `<script>`; esa huella es la de `lugar.js`: si se rehacen solo los datos o las imágenes, tocar `lugar.js`.
10. **Peso** (no entra nada en el LCP): plan B 333 KB · 3D ligero/móvil 1,2 MB · 3D escritorio 2,1 MB al enseñarse y
    4,9 MB con todos los bloques de ortofoto. `lugar.js` 37 KB, `escena.js` 63 KB, `lugar.css` 15 KB, sin minificar.

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/lugar-senda.py    # las casas (Catastro), OSM, el MDT → data/lugar-senda.json
python -I -X utf8 scripts/lugar-datos.py    # alturas, ortofotos, edificios, lago, curvas → data/lugar-escena.json, img/lugar/
node scripts/lugar-prueba.mjs               # pruebas (ver abajo); --sin-navegador: solo las de Node
```

`scripts/lugar-comun.py` es el utillaje (adaptado del de Muniellos). User-Agent genérico, sin datos personales.
Coordenadas locales en metros desde el centro de La Laguna: x al este, z al sur, y = cota. Alturas en PNG RGB:
`(R·256 + G) / 10 − 100` m. Si cambia la caja, borrar `ref/raw/lugar-cache/mdt*.tif` y `pnoa-*.png` (se guardan por
nombre). Copias de lo consultado para ubicar las casas: `ref/raw/lugar-turismoasturias-*.html`,
`ref/raw/lugar-osm-resumen.txt` y los `dnprc-*.xml` de la caché.

| Fuente | Servicio | Uso |
|---|---|---|
| MDT05 / MDT25 IGN | WCS `servicios.idee.es/wcs-inspire/mdt` | cotas de la senda, relieve, nivel del lago, curvas |
| PNOA | WMTS `www.ign.es/wmts/pnoa-ma` (z11, z15, z17, z19) | suelo; color de los tejados |
| Catastro | INSPIRE `wfsBU` (Building y BuildingPart), `Consulta_DNPRC` | las casas, su uso y los vecinos |
| OSM | API 0.6 `/map` | la senda (PR-AS 15.1), hitos, el lago |

## Pruebas

`node scripts/lugar-prueba.mjs` (servidor propio en el **8994**, un solo Chromium **con WebGL desactivado**, 1280×800 y
390×844, escala 1; se cierra al acabar; se niega a arrancar si hay otra prueba de Playwright en marcha). Página de
prueba: `scripts/lugar-prueba.html`. Última pasada (2026-11-26, con el código final): **95 bien, 0 mal**.

1. **Node**: el sol (21-jun a mediodía solar 70,36°, esperado 70,37°; 21-dic 23,52°), la luna (llena el 24-dic,
   nueva el 9-dic), la frase del cielo, la senda por km, el hito de cada km, la lectura y la sombra del relieve con un
   muro inventado.
2. **Datos**: el contrato; km crecientes; **suma de la ruta 6,756 km frente a 6,757 (−0,02 %)**, tramo más largo 25 m;
   desnivel y minutos rehechos desde la ruta (+342 m, MIDE 127 → 125 min); la ruta sale a 10 m de La Laguna, pasa a 5 m
   de la Casina y acaba a 31 m del agua; hitos en orden, sobre la ruta, con su elemento de OSM y la cota del perfil;
   189 cuerpos de edificio; `img/lugar` sin ficheros de más; pesos; y que «Desde casa» de Web dice lo mismo (6,8 km,
   125 min).
3. **Plan B** (escritorio y móvil, sin WebGL): sin JS se ve el respaldo; el plano con 13 hitos, cifras, curvas, perfil,
   rótulos sin pisarse (10 en escritorio, 3 en móvil), la sombra del 21-dic 15:30 pintada y el velo de noche a las
   23:00, la regla (con teclado) y la lista; créditos; sin scroll horizontal; no pide Three.js ni la escena; sin errores;
   `destruir()`.
4. **Escena con un `WebGLRenderer` falso** (Three.js real, no pinta): monta sin NaN ni índices fuera de rango (466.766
   triángulos, 126 llamadas, 63 teselas, 189 edificios); las dos casas; **en el km de cada uno de los 11 hitos
   intermedios el contador dice su km, la cota del JSON y su nombre**, la marca está sobre la senda y la barra en su
   sitio; al final km 6,8 y el reflejo del lago activo; la cámara entre 32 y 171 m sobre el suelo en el valle; 19
   bloques de ortofoto cargados por el camino; sol del 21-jun 13:30 (valle 100 % al sol) y del 21-dic 17:00 (32 %);
   «Saltar el recorrido» con teclado; fuera de pantalla no pinta; «Ver el plano»; `destruir()`; `?ligera` (malla 40 m,
   235.000 triángulos, sin ortofotos grandes); el móvil (plan B con botón, sin pedir nada; al pulsar, 3D ligero).
5. **Three.js de verdad contra un contexto WebGL de pega** (sin GPU, no pinta): el `WebGLRenderer` auténtico recorre la
   escena entera (12 programas, 20 shaders, el framebuffer del reflejo) sin errores ni avisos; el texto final del
   shader del agua (cabecera `#version 300 es`, `texture2DProj`, salida sRGB) y los de los demás se guardan en
   `ref/raw/lugar-cache/shaders/`; llaves, paréntesis y `#if` cuadran.

**No comprobado**: nada se ha pintado con WebGL. El shader del agua está revisado como texto pero **no compilado**; ni las
casas vistas, ni el reflejo, ni los colores, ni los fps. Un error de GLSL solo se vería en Chrome (consola:
`THREE.WebGLProgram: Shader Error`), con el lago negro o sin pintar.

## Qué mirar (Álvaro, en su Chrome)

Servidor en la carpeta de la web (`python -m http.server 8994`) y abrir
**`http://localhost:8994/scripts/lugar-prueba.html?fps`** (solo el módulo) o la página de Web. Lo primero:

1. **Que se pinte** y la consola sin `Shader Error`. Con `?fps`: si la calidad baja sola a 1 o 0, va justo.
2. **La Laguna** (el principio): la casa larga de piedra y pizarra, el corredor al sur con su barandilla y la escalera,
   la peña detrás. Si algo sale al revés (el corredor en la fachada que no es, el tejado partido raro), una captura.
3. **El pueblo**: la Casina con su ocre y su teja, y que los tejados del pueblo tengan colores creíbles (vienen de la
   ortofoto).
4. **El valle**: que la cámara siga la senda sin marear ni meterse en el monte, que la cinta no se hunda ni flote y que
   los rótulos caigan en su sitio. Que los bloques de ortofoto pasen de borroso a nítido sin rayas.
5. **El lago**: el reflejo de las cumbres en el agua, que no tenga costuras ni «doble horizonte», y la ondulación lenta.
6. **La luz**: `?fecha=2026-12-21&hora=17:00` (el valle casi en sombra, luz naranja), `?hora=13:00` y de noche
   `?hora=23:00` (estrellas, luna con su fase).
7. **Móvil real**: el plano, el botón «Ver el recorrido en 3D», que el scroll no se trabe y que el contador no tape la
   barra de hitos.
8. Si va a menos de 5 fps: Chrome sin aceleración por hardware (`chrome://settings/system`).

## Trampas (de esta vez)

- **El MDT05 de la senda depende de la caja**: el WCS se pide por teselas con nombre fijo; si se agranda la caja hay que
  borrar los `mdt*.tif` de la caché o se mezclan alturas de dos cajas.
- **Desnivel antes y después de adelgazar**: medido sobre la geometría densa daba +350 m; sobre la ruta publicada, +342.
  Se publica el segundo, que es el que puede rehacer cualquiera.
- **Máscaras CSS**: un PNG en escala de grises (`L`) como `mask-image` no enmascara nada (sin canal alfa es opaco
  entero): las máscaras van en WebP RGBA con el dibujo en el alfa.
- **Rótulos de un plano en SVG**: el tamaño de letra va en metros del plano; en 390 px de ancho, 118 m de letra son 6 px.
  En pantalla estrecha se agrandan y solo quedan los grandes; la colocación se mide con `getBBox()` y se repite al
  cambiar el ancho.
- **Contador «casi bien»**: si el texto del contador solo se refresca cada 10 m, la cota que enseña es la de 10 m antes y
  no cuadra con la del km que dice. Se refresca cada medio metro.
- **Bucle del agua y calidad automática**: con el agua sola el bucle va a 30 fps a propósito; si esos cuadros entran en
  la media, la calidad baja sin motivo. Solo cuentan los cuadros con el scroll en marcha.
- **El GPS de Turismo de Asturias** es el mismo para todas las fichas del pueblo: no sirve para ubicar casas.

## Pendiente

- Que Álvaro lo vea pintado (nadie lo ha visto).
- Preguntar a la casa: qué parte de la fila `K001071` + `K001047` es La Laguna (las fotos dicen pizarra; la ortofoto,
  teja en `K001047`) y cuántos apartamentos hay en cada edificio.
- Las alturas de las dos casas, la pendiente de los tejados y los colores son a ojo de sus fotos.
- «A escasos metros una de la otra» (su web): son 595 m. Lo decide Álvaro/Web.
- `ref/raw/lugar-cache/` (90 MB) fuera del repo: falta un `.gitignore` en la carpeta.
