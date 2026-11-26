/* ------------------------------------------------------------------
   La Laguna Somiedo · js/lugar/escena.js · la escena 3D de «De casa al Lago del Valle»
   Módulo ES: lo pide js/lugar.js con import() solo cuando va a enseñar el 3D.
   crear(o) → Promise<{ destruir(), irA(km), estado() }>

   - Relieve: MDT05 del IGN a 20 m (40 m en ligera o en calidad baja) en teselas
     de 1 km, el pueblo a 4 m y un anillo MDT25 de 40 × 40 km con una falda
     que tapa la costura. Ortofoto PNOA: base, bloques de 1 km junto a la senda
     (se piden al acercarse) y el pueblo a 0,4 m/px.
   - La luz del suelo va en los colores de los vértices (MeshBasicMaterial):
     N·L con el sol de ahora × la sombra que echa el relieve (marcha por las
     alturas, en el navegador, solo cuando cambia el sol). En el pueblo, los
     edificios entran en esa marcha y echan su sombra.
   - Las casas y el pueblo: plantas del Catastro extruidas, tejados a dos aguas
     sobre su rectángulo; el color de cada tejado vecino, medido en la ortofoto.
   - El lago: el polígono de OSM a la cota del agua del MDT05, con reflejo plano
     (cámara espejo a media resolución, solo cuando el lago está a la vista) y
     una ondulación muy lenta.
   - Sin transmission, sin RectAreaLight, sin bloom, sin mapa de sombras;
     colores en sRGB ('#hex'); DPR ≤ 1,5 con bajada automática; se pinta solo
     cuando algo cambia (o el agua se mueve a la vista).
   ------------------------------------------------------------------ */
import * as THREE from '../../vendor/three-0.160.0.module.min.js';

const RAD = Math.PI / 180;

export function crear(o) {
  const U = o.util, { lim, lerp, suave, coma, miles, esc } = U;
  const senda = o.senda, E = o.escena, S = o.S, URLS = o.urls;
  const raiz = o.raiz;
  const escenario = raiz.querySelector('.lugar__escenario');
  const pista = raiz.querySelector('.lugar__pista');
  const lienzo = raiz.querySelector('.lugar__lienzo');
  const capaRotulos = raiz.querySelector('.lugar__rotulos');
  const elKm = raiz.querySelector('.lugar__km-n'), elCota = raiz.querySelector('.lugar__cota-n'), elDonde = raiz.querySelector('.lugar__donde');
  const elCielo = raiz.querySelector('.lugar__cielo'), elBarra = raiz.querySelector('.lugar__barra');
  const pr = U.proyector(E.origen);
  const LAT = senda.casas[0].lat, LON = senda.casas[0].lon;
  const ligera = !!o.ligera;
  let vivo = true;
  const tirar = [];                     // cosas que liberar al destruir
  const css = getComputedStyle(raiz);
  const leeVar = (n, def) => { const v = css.getPropertyValue(n).trim(); return /^#[0-9a-f]{6}$/i.test(v) ? v : (/^#[0-9a-f]{3}$/i.test(v) ? '#' + v.slice(1).split('').map((c) => c + c).join('') : def); };
  const ACENTO = leeVar('--acento', '#4f8a97');
  const AGUA = leeVar('--agua', ACENTO);              // el agua medida del lago (Web), si no el acento
  const TINTA = leeVar('--texto', '#efe9de');

  /* ============ renderizador ============ */
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: !ligera, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor('#0b1020');
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(50, 16 / 9, 3, 120000);
  escena.fog = new THREE.Fog('#c8d4de', 7000, 42000);
  const NIVELES = [
    { dpr: 0.7, reflejo: 0 },
    { dpr: 0.85, reflejo: 0.25 },
    { dpr: 1, reflejo: 0.35 },
    { dpr: 1.5, reflejo: 0.5 },
  ];
  let calidad = ligera ? 1 : 3;
  const dprDe = () => Math.min(window.devicePixelRatio || 1, NIVELES[calidad].dpr);

  /* ============ alturas ============ */
  let rMalla = null, r40 = null, rPueblo = null, rLejos = null, hMalla = null, hPueblo = null;
  const PB = E.alturas.pueblo;
  const pueblo = { x0: PB.x0, z0: PB.z0, x1: PB.x0 + PB.paso * (PB.nx - 1), z1: PB.z0 + PB.paso * (PB.nz - 1) };
  // superficie EXACTA de una rejilla triangulada como la malla (diagonal de (i+1, j) a (i, j+1))
  function superficie(r) {
    const w = r.nx, a = r.h, ip = 1 / r.paso;
    return function (x, z) {
      const fx = lim((x - r.x0) * ip, 0, r.nx - 1.0001), fz = lim((z - r.z0) * ip, 0, r.nz - 1.0001);
      const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * w + i;
      const A = a[k], B = a[k + 1], C = a[k + w], D = a[k + w + 1];
      return u + v <= 1 ? A + (B - A) * u + (C - A) * v : D + (C - D) * (1 - u) + (B - D) * (1 - v);
    };
  }
  const BANDA = 20;               // m de fundido del pueblo con el valle
  function hAt(x, z) {            // la superficie que se ve (el pueblo encima del valle)
    if (hPueblo && x > pueblo.x0 && x < pueblo.x1 && z > pueblo.z0 && z < pueblo.z1) return hPueblo(x, z);
    return hMalla ? hMalla(x, z) : 0;
  }

  /* ============ texturas ============ */
  const cargador = new THREE.TextureLoader();
  function textura(nombre) {
    return new Promise((ok, mal) => cargador.load(URLS.img + nombre + URLS.ver, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      tirar.push(t); ok(t);
    }, undefined, mal));
  }
  function lienzoTex(lado, pintar, repetir) {
    const c = document.createElement('canvas'); c.width = c.height = lado;
    pintar(c.getContext('2d'), lado);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    tirar.push(t); return t;
  }
  function azar(s) { s = s >>> 0 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

  /* ============ el sol, la luz y el cielo ============ */
  let solAhora = null, cieloAhora = null, lunaAhora = null;
  const DIR_SOL = new THREE.Vector3(), DIR_LUNA = new THREE.Vector3();
  const dirDe = (az, alt, v) => v.set(Math.sin(az * RAD) * Math.cos(alt * RAD), Math.sin(alt * RAD), -Math.cos(az * RAD) * Math.cos(alt * RAD));
  function calcularCielo() {
    const f = U.ahora();
    solAhora = U.sol(f, LAT, LON); lunaAhora = U.luna(f, LAT, LON); cieloAhora = U.cieloPara(solAhora.altura);
    dirDe(solAhora.azimut, solAhora.altura, DIR_SOL); dirDe(lunaAhora.az, lunaAhora.alt, DIR_LUNA);
    elCielo.textContent = U.fraseCielo(f, LAT, LON);
  }
  calcularCielo();
  // reparto de luz: ambiente (cielo) + directa (sol, o luna de noche)
  function luces() {
    const alt = solAhora.altura, dia = suave(-8, 6, alt);
    const cAmb = new THREE.Color(cieloAhora.cenit).lerp(new THREE.Color('#ffffff'), 0.55);
    const amb = lerp(0.07, 0.46, dia);
    const cSol = new THREE.Color(cieloAhora.sol);
    const fuerzaSol = 0.9 * suave(-1.5, 4, alt);
    const noche = 1 - suave(-10, -3, alt);
    const fuerzaLuna = noche * (lunaAhora.alt > 0 ? 0.16 * lunaAhora.luz : 0);
    return { cAmb, amb, cSol, fuerzaSol, cLuna: new THREE.Color('#9fb3d8'), fuerzaLuna, dia, noche };
  }

  /* ============ geometría del relieve ============ */
  const grupoRelieve = new THREE.Group(); escena.add(grupoRelieve);
  const teselas = [];         // { mesh, x0, x1, z0, z1, i, j, bloque }
  let baseTex = null;
  function malla(r, i0, i1, j0, j1, bajarDentro) {
    const nx = i1 - i0 + 1, nz = j1 - j0 + 1, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
    const x0 = r.x0 + i0 * r.paso, z0 = r.z0 + j0 * r.paso, W = (i1 - i0) * r.paso, H = (j1 - j0) * r.paso;
    let k = 0, q = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = r.x0 + i * r.paso, z = r.z0 + j * r.paso;
      let y = r.h[j * r.nx + i];
      if (bajarDentro && bajarDentro(x, z)) y -= bajarDentro(x, z);
      pos[k++] = x; pos[k++] = y; pos[k++] = z;
      uv[q++] = (x - x0) / W; uv[q++] = 1 - (z - z0) / H;
    }
    const idx = new (nx * nz > 65535 ? Uint32Array : Uint16Array)((nx - 1) * (nz - 1) * 6); k = 0;
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nx * nz * 3).fill(1), 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return { g, x0, z0, x1: x0 + W, z1: z0 + H };
  }
  // dentro del pueblo (lejos del borde) la malla del valle se hunde: el pueblo va encima
  const hundir = (x, z) => (x > pueblo.x0 + BANDA && x < pueblo.x1 - BANDA && z > pueblo.z0 + BANDA && z < pueblo.z1 - BANDA ? 8 : 0);
  function construirValle(r) {
    for (const t of teselas) { grupoRelieve.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose(); }
    teselas.length = 0;
    const B = E.orto.base, BW = B.x1 - B.x0, BH = B.z1 - B.z0, paso1km = Math.round(1000 / r.paso);
    for (let j = 0; j * paso1km < r.nz - 1; j++) for (let i = 0; i * paso1km < r.nx - 1; i++) {
      const i0 = i * paso1km, j0 = j * paso1km, i1 = Math.min(i0 + paso1km, r.nx - 1), j1 = Math.min(j0 + paso1km, r.nz - 1);
      const m = malla(r, i0, i1, j0, j1, hundir);
      const tex = baseTex.clone(); tirar.push(tex);
      tex.repeat.set((m.x1 - m.x0) / BW, (m.z1 - m.z0) / BH);
      tex.offset.set((m.x0 - B.x0) / BW, 1 - (m.z0 - B.z0 + (m.z1 - m.z0)) / BH);
      const mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true });
      const mesh = new THREE.Mesh(m.g, mat); mesh.matrixAutoUpdate = false;
      grupoRelieve.add(mesh);
      const bloque = (E.orto.bloques || []).find((b) => Math.abs(b.x0 - m.x0) < 1 && Math.abs(b.z0 - m.z0) < 1) || null;
      teselas.push({ mesh, x0: m.x0, x1: m.x1, z0: m.z0, z1: m.z1, cx: (m.x0 + m.x1) / 2, cz: (m.z0 + m.z1) / 2, bloque, tex, detalle: null, pidiendo: false });
    }
    // falda: tapa la costura del borde con el anillo lejano
    const borde = [], x0 = r.x0, z0 = r.z0, x1 = r.x0 + (r.nx - 1) * r.paso, z1 = r.z0 + (r.nz - 1) * r.paso;
    for (let i = 0; i < r.nx; i++) borde.push([x0 + i * r.paso, z0]);
    for (let j = 1; j < r.nz; j++) borde.push([x1, z0 + j * r.paso]);
    for (let i = r.nx - 2; i >= 0; i--) borde.push([x0 + i * r.paso, z1]);
    for (let j = r.nz - 2; j >= 0; j--) borde.push([x0, z0 + j * r.paso]);
    const fp = new Float32Array(borde.length * 6);
    borde.forEach((p, n) => { const y = hMalla(p[0], p[1]); fp.set([p[0], y, p[1], p[0], y - 160, p[1]], n * 6); });
    const fi = [];
    for (let n = 0; n < borde.length - 1; n++) { const a = n * 2; fi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setIndex(fi);
    if (falda) { grupoRelieve.remove(falda); falda.geometry.dispose(); }
    falda = new THREE.Mesh(fg, matFalda); grupoRelieve.add(falda);
  }
  let falda = null; const matFalda = new THREE.MeshBasicMaterial({ color: '#4e5a48', side: THREE.DoubleSide }); tirar.push(matFalda);

  /* ============ edificios (Catastro) ============ */
  const grupoCasas = new THREE.Group(); escena.add(grupoCasas);
  const PISO = 2.85;
  function rectOrientado(pts) {          // rectángulo mínimo: { cx, cz, ux, uz (eje largo), L, A }
    let mejor = null;
    for (let g = 0; g < 180; g += 0.5) {
      const c = Math.cos(g * RAD), s = Math.sin(g * RAD);
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (const p of pts) { const u = p[0] * c + p[1] * s, v = -p[0] * s + p[1] * c; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
      const area = (u1 - u0) * (v1 - v0);
      if (!mejor || area < mejor.area - 1e-6) mejor = { area, g, u0, u1, v0, v1 };
    }
    let { g, u0, u1, v0, v1 } = mejor;
    if (v1 - v0 > u1 - u0) { g += 90; const c = Math.cos(g * RAD), s = Math.sin(g * RAD); u0 = 1e9; u1 = -1e9; v0 = 1e9; v1 = -1e9; for (const p of pts) { const u = p[0] * c + p[1] * s, v = -p[0] * s + p[1] * c; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; } }
    const c = Math.cos(g * RAD), s = Math.sin(g * RAD), uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
    return { cx: uc * c - vc * s, cz: uc * s + vc * c, ux: c, uz: s, vx: -s, vz: c, L: u1 - u0, A: v1 - v0 };
  }
  // un cuerpo de muros (planta extruida) en una geometría con uv en metros
  function muros(planta, y0, y1, uvEscala, out) {
    let acum = 0; const n = planta.length;
    for (let i = 0; i < n; i++) {
      const a = planta[i], b = planta[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const base = out.pos.length / 3;
      out.pos.push(a[0], y0, a[1], b[0], y0, b[1], a[0], y1, a[1], b[0], y1, b[1]);
      out.uv.push(acum / uvEscala, y0 / uvEscala, (acum + l) / uvEscala, y0 / uvEscala, acum / uvEscala, y1 / uvEscala, (acum + l) / uvEscala, y1 / uvEscala);
      // orientación: hacia fuera según el sentido de la planta
      out.idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      acum += l;
    }
  }
  const sentido = (pl) => { let s = 0; for (let i = 0; i < pl.length; i++) { const a = pl[i], b = pl[(i + 1) % pl.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; };
  // tejado a dos aguas sobre un rectángulo orientado; vuelo y vuelos distintos por lado (el corredor)
  function tejado(R, yAlero, pendiente, vuelo, vueloSur, outT, outH, colorV) {
    const hc = R.A / 2, sube = hc * Math.tan(pendiente * RAD);
    const L2 = R.L / 2 + vuelo;
    // lado +v y lado −v: ¿cuál mira al sur (z+)?
    const surEsMas = R.vz > 0;
    const vM = hc + (surEsMas ? vueloSur : vuelo), vm = hc + (surEsMas ? vuelo : vueloSur);
    const P = (u, v, y) => [R.cx + R.ux * u + R.vx * v, y, R.cz + R.uz * u + R.vz * v];
    const caida = (dv) => yAlero - (dv - hc) * Math.tan(pendiente * RAD);       // el alero baja con el vuelo
    const cumbre = yAlero + sube;
    const a1 = P(-L2, vM, caida(vM)), a2 = P(L2, vM, caida(vM)), c1 = P(-L2, 0, cumbre), c2 = P(L2, 0, cumbre);
    const b1 = P(-L2, -vm, caida(vm)), b2 = P(L2, -vm, caida(vm));
    const quad = (p, q, r, s, ancho, alto) => {
      const base = outT.pos.length / 3;
      outT.pos.push(...p, ...q, ...r, ...s);
      outT.uv.push(0, 0, ancho / 3, 0, 0, alto / 3, ancho / 3, alto / 3);
      outT.idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
      if (colorV) for (let k = 0; k < 4; k++) outT.col.push(colorV.r, colorV.g, colorV.b);
    };
    const faldon = Math.hypot(hc + vueloSur, sube);
    quad(a1, a2, c1, c2, 2 * L2, faldon);
    quad(b2, b1, c2, c1, 2 * L2, faldon);
    // hastiales (triángulos de muro bajo el tejado)
    if (outH) for (const su of [-1, 1]) {
      const u = su * R.L / 2, base = outH.pos.length / 3;
      const p1 = P(u, hc, yAlero), p2 = P(u, -hc, yAlero), p3 = P(u, 0, cumbre);
      outH.pos.push(...p1, ...p2, ...p3);
      outH.uv.push(0, yAlero / 3, R.A / 3, yAlero / 3, R.A / 6, cumbre / 3);
      outH.idx.push(base, base + 1, base + 2);
    }
    return { cumbre, P };
  }
  function geo(out, conColor) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
    if (out.uv && out.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
    if (conColor) g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
    g.setIndex(out.idx); g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  }
  const nuevo = () => ({ pos: [], uv: [], idx: [], col: [] });

  // texturas dibujadas de los materiales de verdad (piedra, pizarra, teja, revoco, madera)
  function texPiedra(semilla, claro) {
    return lienzoTex(256, (g, L) => {
      const r = azar(semilla);
      g.fillStyle = claro ? '#a69c8c' : '#7d7466'; g.fillRect(0, 0, L, L);
      for (let n = 0; n < 150; n++) {
        const x = r() * L, y = r() * L, w = 14 + r() * 34, h = 9 + r() * 18, t = r();
        const tono = claro ? [168 + t * 50, 160 + t * 42, 146 + t * 34] : [120 + t * 70, 112 + t * 60, 98 + t * 52];
        g.fillStyle = 'rgb(' + tono.map(Math.round).join(',') + ')';
        g.beginPath(); g.ellipse(x, y, w / 2, h / 2, (r() - 0.5) * 0.5, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(40,34,28,.45)'; g.lineWidth = 1.5; g.stroke();
      }
    }, true);
  }
  function texFilas(base, semilla, alto, var_) {
    return lienzoTex(256, (g, L) => {
      const r = azar(semilla); g.fillStyle = base; g.fillRect(0, 0, L, L);
      for (let y = 0; y < L; y += alto) for (let x = -(y / alto % 2) * 16; x < L; x += 32) {
        const t = (r() - 0.5) * var_; g.fillStyle = 'rgba(' + (t > 0 ? '255,255,255,' + t : '0,0,0,' + -t) + ')'; g.fillRect(x + 1, y + 1, 30, alto - 2);
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y + alto - 2, 32, 2);
      }
    }, true);
  }
  function texRevoco(base, semilla) {
    return lienzoTex(128, (g, L) => {
      const r = azar(semilla); g.fillStyle = base; g.fillRect(0, 0, L, L);
      for (let n = 0; n < 900; n++) { g.fillStyle = 'rgba(' + (r() > 0.5 ? '255,255,255,' : '0,0,0,') + (r() * 0.06).toFixed(3) + ')'; g.fillRect(r() * L, r() * L, 2 + r() * 5, 2 + r() * 5); }
    }, true);
  }
  const MAT = {};
  function materiales() {
    const lam = (opc) => { const m = new THREE.MeshLambertMaterial(opc); tirar.push(m); return m; };
    MAT.piedra = lam({ map: texPiedra(7), side: THREE.DoubleSide });
    MAT.piedraClara = lam({ map: texPiedra(11, true), side: THREE.DoubleSide });
    MAT.pizarra = lam({ map: texFilas('#4a4f56', 3, 16, 0.12), side: THREE.DoubleSide });
    MAT.teja = lam({ map: texFilas('#a4573f', 5, 20, 0.14), side: THREE.DoubleSide });
    MAT.revocoCasina = lam({ map: texRevoco('#b5583f', 9), side: THREE.DoubleSide });             // el ocre rojizo de la planta alta de la Casina (fotos)
    MAT.madera = lam({ color: '#6b4428' });
    MAT.maderaClara = lam({ color: '#8a5a36' });
    MAT.vecinoMuro = lam({ map: texRevoco('#bdb3a3', 13), side: THREE.DoubleSide });
    MAT.vecinoTejado = lam({ vertexColors: true, side: THREE.DoubleSide });
    MAT.chimenea = MAT.piedra;
  }
  const casas = {};        // nombre → { R, cumbre, alero, rotulo }
  function construirPueblo() {
    materiales();
    const porCasa = {}, vecinos = [];
    for (const e of E.edificios) (e.casa ? (porCasa[e.casa] = porCasa[e.casa] || []).push(e) : vecinos.push(e));
    // --- los vecinos: muros neutros y el tejado del color que tiene en la ortofoto
    const mV = nuevo(), tV = nuevo(), hV = nuevo();
    for (const e of vecinos) {
      let pl = e.planta.slice(); if (sentido(pl) > 0) pl = pl.reverse();
      const alero = e.suelo + 0.3 + e.pisos * PISO;
      muros(pl, e.suelo - 1.5, alero, 3, mV);
      const R = rectOrientado(pl), col = new THREE.Color(e.tejado).multiplyScalar(0.92);
      if (R.L * R.A < 9) { tejado(R, alero, 8, 0.25, 0.25, tV, hV, col); continue; }
      tejado(R, alero, R.A > 9 ? 24 : 28, 0.45, 0.45, tV, hV, col);
    }
    const mesh = (g, m) => { const x = new THREE.Mesh(g, m); x.matrixAutoUpdate = false; grupoCasas.add(x); tirar.push(g); return x; };
    mesh(geo(mV), MAT.vecinoMuro); mesh(geo(tV, true), MAT.vecinoTejado); mesh(geo(hV), MAT.vecinoMuro);

    // --- La Laguna: casa larga de piedra, pizarra y el corredor de madera al sur en su mitad este (fotos de su web)
    for (const nombre of Object.keys(porCasa)) {
      const partes = porCasa[nombre], esLaguna = nombre === 'La Laguna';
      const cuerpo = partes.filter((e) => e.pisos >= 2), anexos = partes.filter((e) => e.pisos < 2);
      const suelo = Math.min(...cuerpo.map((e) => e.suelo));
      const alero = suelo + (esLaguna ? 5.9 : 6.3);
      const ptsC = [].concat(...cuerpo.map((e) => e.planta));
      const R = rectOrientado(ptsC);
      const mP = nuevo(), mR = nuevo(), tT = nuevo(), hP = nuevo(), hR = nuevo();
      for (const e of cuerpo) {
        let pl = e.planta.slice(); if (sentido(pl) > 0) pl = pl.reverse();
        if (esLaguna) muros(pl, e.suelo - 1.5, alero, 2.6, mP);
        else { muros(pl, e.suelo - 1.5, suelo + 3.1, 2.6, mP); muros(pl, suelo + 3.1, alero, 2.6, mR); }
      }
      const t = tejado(R, alero, esLaguna ? 27 : 26, 0.5, esLaguna ? 2.1 : 0.5, tT, esLaguna ? hP : hR);
      mesh(geo(mP), MAT.piedra); if (mR.pos.length) mesh(geo(mR), MAT.revocoCasina);
      mesh(geo(tT), esLaguna ? MAT.pizarra : MAT.teja); mesh(geo(hP), MAT.piedra); if (hR.pos.length) mesh(geo(hR), MAT.revocoCasina);
      // anexos de una planta (la cuadra del norte y el cuartito del este en La Laguna; la caseta ocre de la Casina)
      for (const e of anexos) {
        let pl = e.planta.slice(); if (sentido(pl) > 0) pl = pl.reverse();
        const mA = nuevo(), tA = nuevo(), hA = nuevo(), al = e.suelo + 0.2 + PISO;
        muros(pl, e.suelo - 1.5, al, 2.6, mA);
        tejado(rectOrientado(pl), al, 22, 0.35, 0.35, tA, hA);
        mesh(geo(mA), esLaguna ? MAT.piedra : MAT.revocoCasina); mesh(geo(tA), esLaguna ? MAT.pizarra : MAT.teja); mesh(geo(hA), esLaguna ? MAT.piedra : MAT.revocoCasina);
      }
      const surSigno = R.vz > 0 ? 1 : -1;
      const enR = (u, v, y) => new THREE.Vector3(R.cx + R.ux * u + R.vx * v * surSigno, y, R.cz + R.uz * u + R.vz * v * surSigno);   // v>0 = hacia el sur
      // chimeneas sobre la cumbre (tres en La Laguna, como en sus fotos)
      if (esLaguna) {
        for (const u of [-R.L / 2 + 1.2, -R.L * 0.05, R.L / 2 - 1.2]) {
          const c = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.5, 0.75), MAT.chimenea);
          const p = enR(u, 0, t.cumbre + 0.35); c.position.copy(p); c.rotation.y = -Math.atan2(R.uz, R.ux); grupoCasas.add(c); tirar.push(c.geometry);
        }
        // el corredor: suelo de tablas, pies derechos, barandal y balaustres, en la mitad este de la fachada sur
        const piso = suelo + 2.85, fondo = 1.7, uA = R.L / 2 - 15.5, uB = R.L / 2 - 0.6, vF = R.A / 2;
        const rot = -Math.atan2(R.uz, R.ux);
        const caja = (l, h, a, u, v, y, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(l, h, a), m); b.position.copy(enR(u, v, y)); b.rotation.y = rot; grupoCasas.add(b); tirar.push(b.geometry); return b; };
        caja(uB - uA, 0.18, fondo, (uA + uB) / 2, vF + fondo / 2, piso, MAT.maderaClara);
        const nPies = 6;
        const yTecho = alero - (fondo - 0.12) * Math.tan(27 * RAD) - 0.08;        // el faldón baja sobre el corredor: los pies llegan hasta él
        for (let k = 0; k < nPies; k++) { const u = lerp(uA + 0.15, uB - 0.15, k / (nPies - 1)); caja(0.22, yTecho - suelo + 0.15, 0.22, u, vF + fondo - 0.12, suelo + (yTecho - suelo) / 2 - 0.075, MAT.madera); }
        caja(uB - uA, 0.09, 0.12, (uA + uB) / 2, vF + fondo - 0.06, piso + 1.0, MAT.madera);
        caja(uB - uA, 0.07, 0.1, (uA + uB) / 2, vF + fondo - 0.06, piso + 0.15, MAT.madera);
        const nB = Math.floor((uB - uA) / 0.14), bal = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), MAT.madera, nB);
        const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), uno = new THREE.Vector3(1, 1, 1);
        for (let k = 0; k < nB; k++) bal.setMatrixAt(k, m4.compose(enR(uA + 0.07 + k * 0.14, vF + fondo - 0.06, piso + 0.58), qq, uno));
        grupoCasas.add(bal); tirar.push(bal.geometry);
        // la escalera de piedra que sube al corredor, pegada a la fachada a su izquierda
        for (let k = 0; k < 10; k++) caja(0.3, 0.29 * (k + 1), 1.15, uA - 3.0 + k * 0.3, vF + 0.6, suelo + 0.145 * (k + 1), MAT.piedraClara);
      } else {
        // La Casina: la escalera exterior que sube por el hastial de la plaza (fotos de la fachada)
        const rot = -Math.atan2(R.uz, R.ux), uE = R.L / 2 + 0.6;
        for (let k = 0; k < 11; k++) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.27 * (k + 1), 0.3), MAT.piedraClara);
          b.position.copy(enR(uE, lerp(R.A / 2 - 0.6, -R.A / 2 + 2.2, k / 10) , suelo + 0.135 * (k + 1))); b.rotation.y = rot; grupoCasas.add(b); tirar.push(b.geometry);
        }
      }
      casas[nombre] = { R, alero, cumbre: t.cumbre, suelo, centro: new THREE.Vector3(R.cx, alero, R.cz), sur: enR(0, 1, 0).sub(enR(0, 0, 0)).normalize() };
    }
    // las alturas de los edificios, para la sombra del pueblo (sobre la rejilla del pueblo)
    const extra = new Float32Array(PB.nx * PB.nz);
    const pinta = (pl, alto) => {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const p of pl) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      for (let j = Math.max(0, Math.floor((z0 - PB.z0) / PB.paso)); j <= Math.min(PB.nz - 1, Math.ceil((z1 - PB.z0) / PB.paso)); j++)
        for (let i = Math.max(0, Math.floor((x0 - PB.x0) / PB.paso)); i <= Math.min(PB.nx - 1, Math.ceil((x1 - PB.x0) / PB.paso)); i++) {
          const x = PB.x0 + i * PB.paso, z = PB.z0 + j * PB.paso;
          let dentro = false;
          for (let a = 0, b = pl.length - 1; a < pl.length; b = a++) if ((pl[a][1] > z) !== (pl[b][1] > z) && x < (pl[b][0] - pl[a][0]) * (z - pl[a][1]) / (pl[b][1] - pl[a][1]) + pl[a][0]) dentro = !dentro;
          if (dentro) extra[j * PB.nx + i] = Math.max(extra[j * PB.nx + i], alto);
        }
    };
    for (const e of E.edificios) pinta(e.planta, e.suelo + 0.3 + (e.casa ? 2 : e.pisos) * PISO + 1.6);
    return extra;
  }

  /* ============ el pueblo: parche a 4 m encima del valle ============ */
  let parche = null, alturaEdificios = null;
  function construirParche(r) {
    // fundido del borde con la superficie del valle (para que no haya escalón)
    const h = new Float32Array(r.h);
    for (let j = 0; j < r.nz; j++) for (let i = 0; i < r.nx; i++) {
      const x = r.x0 + i * r.paso, z = r.z0 + j * r.paso, d = Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z);
      const t = suave(0, BANDA, d);
      h[j * r.nx + i] = lerp(hMalla(x, z), r.h[j * r.nx + i], t);
    }
    const rr = Object.assign({}, r, { h });
    hPueblo = superficie(rr); rPueblo = rr;
    const m = malla(rr, 0, r.nx - 1, 0, r.nz - 1, null);
    const mat = new THREE.MeshBasicMaterial({ map: puebloTex, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    tirar.push(mat, m.g);
    parche = new THREE.Mesh(m.g, mat); parche.matrixAutoUpdate = false; grupoRelieve.add(parche);
  }
  let puebloTex = null;

  /* ============ el anillo lejano ============ */
  let anillo = null;
  function construirAnillo(r, tex) {
    const c = E.alturas.valle20 || E.alturas.valle40, X0 = c.x0, Z0 = c.z0, X1 = c.x0 + c.paso * (c.nx - 1), Z1 = c.z0 + c.paso * (c.nz - 1);
    const dentro = (x, z) => (x > X0 - 150 && x < X1 + 150 && z > Z0 - 150 && z < Z1 + 150 ? 60 : 0);
    const m = malla(r, 0, r.nx - 1, 0, r.nz - 1, dentro);
    const mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true });
    tirar.push(mat, m.g);
    anillo = new THREE.Mesh(m.g, mat); anillo.matrixAutoUpdate = false; grupoRelieve.add(anillo);
  }

  /* ============ la luz del suelo (colores de los vértices) ============ */
  let sombraValle = null, sombraPueblo = null, claveSombra = '';
  function normalDe(hf, x, z, d) {
    const dx = (hf(x + d, z) - hf(x - d, z)) / (2 * d), dz = (hf(x, z + d) - hf(x, z - d)) / (2 * d);
    const n = 1 / Math.sqrt(dx * dx + dz * dz + 1);
    return [-dx * n, n, -dz * n];
  }
  function muestraSombra(sh, r, x, z) {
    if (!sh) return 1;
    const fx = lim((x - r.x0) / r.paso, 0, r.nx - 1.0001), fz = lim((z - r.z0) / r.paso, 0, r.nz - 1.0001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * r.nx + i;
    return (sh[k] * (1 - u) + sh[k + 1] * u) * (1 - v) + (sh[k + r.nx] * (1 - u) + sh[k + r.nx + 1] * u) * v;
  }
  function colorear(mesh, hf, paso, sombra) {
    const pos = mesh.geometry.attributes.position, col = mesh.geometry.attributes.color, Lz = luces();
    const sx = DIR_SOL.x, sy = DIR_SOL.y, sz = DIR_SOL.z, lx = DIR_LUNA.x, ly = DIR_LUNA.y, lz = DIR_LUNA.z;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), z = pos.getZ(k), n = normalDe(hf, x, z, paso);
      const nl = Math.max(0, n[0] * sx + n[1] * sy + n[2] * sz), sh = sombra(x, z);
      const ml = Math.max(0, n[0] * lx + n[1] * ly + n[2] * lz);
      const d = Lz.fuerzaSol * nl * sh, lu = Lz.fuerzaLuna * ml, a = Lz.amb * (0.78 + 0.22 * n[1]);
      col.setXYZ(k, Math.min(1.12, Lz.cAmb.r * a + Lz.cSol.r * d + Lz.cLuna.r * lu), Math.min(1.12, Lz.cAmb.g * a + Lz.cSol.g * d + Lz.cLuna.g * lu), Math.min(1.12, Lz.cAmb.b * a + Lz.cSol.b * d + Lz.cLuna.b * lu));
    }
    col.needsUpdate = true;
  }
  let calculando = null, luzLista = false;
  function recalcularLuz() {
    const clave = Math.round(solAhora.azimut * 3) + '/' + Math.round(solAhora.altura * 3) + '/' + Math.round(lunaAhora.alt);
    if (clave === claveSombra) return Promise.resolve(false);
    claveSombra = clave;
    const v = { cancelado: false }; if (calculando) calculando.cancelado = true; calculando = v;
    const alt = solAhora.altura, hMax = E.alturas.valle40.max;
    const hF40 = U.muestreador(r40);
    const conEdif = U.muestreador(Object.assign({}, rPueblo, { h: alturaEdificios }));
    // en el pueblo, el suelo más los edificios (para que echen su sombra); fuera, el valle a 40 m
    const hPueblo2 = (x, z) => (x > pueblo.x0 && x < pueblo.x1 && z > pueblo.z0 && z < pueblo.z1 ? hPueblo(x, z) + conEdif(x, z) : hF40(x, z));
    const prom = alt > -1
      ? Promise.all([U.sombraPorTandas(r40, hF40, solAhora.azimut, alt, hMax, () => v.cancelado), U.sombraPorTandas(rPueblo, hPueblo2, solAhora.azimut, alt, hMax, () => v.cancelado)])
      : Promise.resolve([null, null]);
    return prom.then(([sv, sp]) => {
      if (v.cancelado || !vivo) return false;
      sombraValle = sv; sombraPueblo = sp; luzLista = true;
      const fV = (x, z) => (sv ? muestraSombra(sv, r40, x, z) : 0);
      const fP = (x, z) => (sp ? muestraSombra(sp, rPueblo, x, z) : 0);
      for (const t of teselas) colorear(t.mesh, hMalla, rMalla.paso, fV);
      if (parche) colorear(parche, hPueblo, 4, fP);
      if (anillo) colorear(anillo, U.muestreador(rLejos), 200, () => 1);
      ponerLucesCasas(fP);
      pintarCielo();
      pedir();
      return true;
    }).catch(() => false);
  }

  /* ============ luces de los edificios ============ */
  const luzSol = new THREE.DirectionalLight('#ffffff', 1), luzCielo = new THREE.HemisphereLight('#b8c8dc', '#5a5040', 1);
  escena.add(luzSol, luzSol.target, luzCielo);
  function ponerLucesCasas(fP) {
    const Lz = luces();
    // la sombra del relieve en las casas: la media de las dos
    const sh = Object.values(casas).reduce((s, c) => s + fP(c.R.cx, c.R.cz), 0) / Math.max(1, Object.keys(casas).length);
    luzSol.color.copy(Lz.cSol); luzSol.intensity = Math.PI * (Lz.fuerzaSol * sh + 0.0001);
    luzSol.position.set(DIR_SOL.x * 1000 + 300, DIR_SOL.y * 1000 + 1230, DIR_SOL.z * 1000 + 120); luzSol.target.position.set(300, 1230, 120);
    if (solAhora.altura < -3) { luzSol.color.copy(Lz.cLuna); luzSol.intensity = Math.PI * Lz.fuerzaLuna; luzSol.position.set(DIR_LUNA.x * 1000 + 300, Math.max(0.05, DIR_LUNA.y) * 1000 + 1230, DIR_LUNA.z * 1000 + 120); }
    luzCielo.color.copy(Lz.cAmb); luzCielo.groundColor.set('#4b4636'); luzCielo.intensity = Math.PI * Lz.amb * 0.95;
    // las ventanas no se inventan: de noche la casa solo recibe la luna
  }

  /* ============ el cielo ============ */
  const cupulaG = new THREE.SphereGeometry(60000, 48, 24); tirar.push(cupulaG);
  cupulaG.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cupulaG.attributes.position.count * 3), 3));
  const cupula = new THREE.Mesh(cupulaG, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  cupula.renderOrder = -10; escena.add(cupula); tirar.push(cupula.material);
  const discoTex = lienzoTex(128, (g, L) => { const r = g.createRadialGradient(L / 2, L / 2, 0, L / 2, L / 2, L / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.16, 'rgba(255,255,255,1)'); r.addColorStop(0.22, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, L, L); });
  const disco = new THREE.Sprite(new THREE.SpriteMaterial({ map: discoTex, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
  disco.renderOrder = -9; escena.add(disco); tirar.push(disco.material);
  let lunaTex = null;
  const lunaSp = new THREE.Sprite(new THREE.SpriteMaterial({ fog: false, depthWrite: false, transparent: true }));
  lunaSp.renderOrder = -9; escena.add(lunaSp); tirar.push(lunaSp.material);
  const estrellasG = new THREE.BufferGeometry(); tirar.push(estrellasG);
  {
    const r = azar(42), n = 1800, p = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { const u = r() * 2 - 1, a = r() * Math.PI * 2, y = Math.abs(u) * 0.98 + 0.02, s = Math.sqrt(1 - y * y); p.set([Math.cos(a) * s * 55000, y * 55000, Math.sin(a) * s * 55000], k * 3); }
    estrellasG.setAttribute('position', new THREE.BufferAttribute(p, 3));
  }
  const estrellas = new THREE.Points(estrellasG, new THREE.PointsMaterial({ color: '#dfe6ff', size: 1.4, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
  estrellas.renderOrder = -9; escena.add(estrellas); tirar.push(estrellas.material);
  function pintarCielo() {
    const cz = new THREE.Color(cieloAhora.cenit), ch = new THREE.Color(cieloAhora.horizonte), suelo = ch.clone().multiplyScalar(0.55);
    const pos = cupulaG.attributes.position, col = cupulaG.attributes.color, tmp = new THREE.Color();
    // el lado del sol, más claro y cálido cerca del horizonte
    const cs = new THREE.Color(cieloAhora.sol), alt = solAhora.altura;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k) / 60000, y = pos.getY(k) / 60000, z = pos.getZ(k) / 60000;
      if (y >= 0) tmp.copy(ch).lerp(cz, Math.pow(y, 0.55)); else tmp.copy(ch).lerp(suelo, Math.min(1, -y * 6));
      const hacia = Math.max(0, x * DIR_SOL.x + z * DIR_SOL.z) * (1 - Math.min(1, Math.abs(y) * 3)) * suave(-8, 2, alt) * (1 - suave(10, 30, alt));
      tmp.lerp(cs, hacia * 0.45);
      col.setXYZ(k, tmp.r, tmp.g, tmp.b);
    }
    col.needsUpdate = true;
    escena.fog.color.copy(ch).lerp(cz, 0.15);
    renderer.setClearColor(escena.fog.color);
    const noche = 1 - suave(-12, -4, alt);
    estrellas.material.opacity = noche * 0.9; estrellas.visible = noche > 0.02;
    disco.visible = alt > -1.5; disco.material.color.set(cieloAhora.sol).lerp(new THREE.Color('#fff8ee'), suave(2, 25, alt));
    // la luna con su fase
    const L = lunaAhora;
    lunaSp.visible = L.alt > -1 && noche > 0.1;
    if (lunaSp.visible) {
      if (!lunaTex || lunaTex.fase !== Math.round(L.fase * 40)) {
        if (lunaTex) lunaTex.dispose();
        lunaTex = lienzoTex(128, (g, l) => {
          const r = l * 0.42, c = l / 2, f = L.fase;          // 0 nueva, 0,5 llena; creciente a la derecha (hemisferio norte)
          g.fillStyle = 'rgba(30,36,52,.35)'; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#f1ecdc'; g.beginPath();
          const k = Math.cos(f * 2 * Math.PI), dcha = f < 0.5;
          g.arc(c, c, r, -Math.PI / 2, Math.PI / 2, !dcha);
          g.ellipse(c, c, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === dcha);
          g.fill();
        });
        lunaTex.fase = Math.round(L.fase * 40);
        lunaSp.material.map = lunaTex; lunaSp.material.needsUpdate = true;
      }
    }
  }

  /* ============ el lago ============ */
  let agua = null, reflejo = null;
  function construirLago() {
    const forma = new THREE.Shape(E.lago.orilla.map((p) => new THREE.Vector2(p[0], -p[1])));
    if (E.lago.isla && E.lago.isla.length) forma.holes.push(new THREE.Path(E.lago.isla.map((p) => new THREE.Vector2(p[0], -p[1]))));
    const g = new THREE.ShapeGeometry(forma, 12); g.rotateX(-Math.PI / 2); tirar.push(g);
    const rt = new THREE.WebGLRenderTarget(16, 16); tirar.push(rt);
    const camEspejo = new THREE.PerspectiveCamera();
    const matTex = new THREE.Matrix4();
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tReflejo: { value: rt.texture }, matTex: { value: matTex }, tinte: { value: new THREE.Color(AGUA).multiplyScalar(0.42) },
        cielo: { value: new THREE.Color('#9fb0c0') }, tiempo: { value: 0 }, ondas: { value: 1 }, camPos: { value: new THREE.Vector3() }, conReflejo: { value: 1 },
      },
      vertexShader: /* glsl */`
        uniform mat4 matTex; varying vec4 vUvR; varying vec3 vPos;
        void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vPos = wp.xyz; vUvR = matTex * wp; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tReflejo; uniform vec3 tinte; uniform vec3 cielo; uniform float tiempo; uniform float ondas; uniform vec3 camPos; uniform float conReflejo;
        varying vec4 vUvR; varying vec3 vPos;
        float ola(vec2 p) { return sin(p.x * 0.09 + tiempo * 0.55) * 0.5 + sin(p.y * 0.13 - tiempo * 0.7 + p.x * 0.04) * 0.33 + sin((p.x + p.y) * 0.27 + tiempo * 1.1) * 0.17; }
        void main() {
          vec2 p = vPos.xz;
          vec2 d = vec2(ola(p), ola(p.yx + 17.0)) * 0.0045 * ondas;
          vec3 V = normalize(camPos - vPos);
          float fres = 0.25 + 0.75 * pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
          vec3 r = cielo;
          if (conReflejo > 0.5) { vec4 uv = vUvR; uv.xy += d * uv.w; r = texture2DProj(tReflejo, uv).rgb; }
          vec3 col = mix(tinte, r * 0.92, clamp(fres, 0.0, 0.94));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    tirar.push(mat);
    agua = new THREE.Mesh(g, mat); agua.position.y = E.lago.nivel + 0.15; agua.updateMatrixWorld(); escena.add(agua);
    agua.geometry.computeBoundingSphere();
    const esfera = agua.geometry.boundingSphere.clone(); esfera.center.y = E.lago.nivel;
    const N = new THREE.Vector3(0, 1, 0), Pw = new THREE.Vector3(), Cw = new THREE.Vector3(), vista = new THREE.Vector3(), objetivo = new THREE.Vector3(), mira = new THREE.Vector3();
    const rotM = new THREE.Matrix4(), plano = new THREE.Plane(), clip = new THREE.Vector4(), q4 = new THREE.Vector4();
    reflejo = {
      esfera, rt, activo: false,
      tam(w, h) { const s = NIVELES[calidad].reflejo; if (s > 0) rt.setSize(Math.max(64, Math.round(w * s)), Math.max(64, Math.round(h * s))); },
    };
    agua.onBeforeRender = (rnd, sc, cam) => {
      mat.uniforms.camPos.value.copy(cam.position);
      if (!reflejo.activo || NIVELES[calidad].reflejo === 0) { mat.uniforms.conReflejo.value = 0; mat.uniforms.cielo.value.copy(escena.fog.color); return; }
      mat.uniforms.conReflejo.value = 1;
      Pw.setFromMatrixPosition(agua.matrixWorld); Cw.setFromMatrixPosition(cam.matrixWorld);
      vista.subVectors(Pw, Cw); if (vista.dot(N) > 0) return;
      vista.reflect(N).negate(); vista.add(Pw);
      rotM.extractRotation(cam.matrixWorld);
      mira.set(0, 0, -1).applyMatrix4(rotM).add(Cw);
      objetivo.subVectors(Pw, mira).reflect(N).negate().add(Pw);
      camEspejo.position.copy(vista); camEspejo.up.set(0, 1, 0).applyMatrix4(rotM).reflect(N);
      camEspejo.lookAt(objetivo); camEspejo.far = cam.far; camEspejo.updateMatrixWorld(); camEspejo.projectionMatrix.copy(cam.projectionMatrix);
      matTex.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
      matTex.multiply(camEspejo.projectionMatrix).multiply(camEspejo.matrixWorldInverse).multiply(agua.matrixWorld);
      plano.setFromNormalAndCoplanarPoint(N, Pw).applyMatrix4(camEspejo.matrixWorldInverse);
      clip.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant);
      const pm = camEspejo.projectionMatrix.elements;
      q4.set((Math.sign(clip.x) + pm[8]) / pm[0], (Math.sign(clip.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]);
      clip.multiplyScalar(2 / clip.dot(q4));
      pm[2] = clip.x; pm[6] = clip.y; pm[10] = clip.z + 1; pm[14] = clip.w;
      agua.visible = false; ruta.hecha.visible = ruta.falta.visible = false;
      const antes = rnd.getRenderTarget();
      rnd.setRenderTarget(rt); rnd.state.buffers.depth.setMask(true); rnd.clear();
      rnd.render(sc, camEspejo);
      rnd.setRenderTarget(antes);
      agua.visible = true; ruta.hecha.visible = ruta.falta.visible = true;
    };
  }

  /* ============ la senda: cinta sobre el relieve ============ */
  const ruta = { hecha: null, falta: null, kmVertice: null };
  let puntos = null;           // la senda remuestreada cada ≤ 6 m: { x, z, y, km }
  function construirSenda() {
    const R = senda.ruta, pts = [];
    for (let i = 0; i < R.length - 1; i++) {
      const a = pr(R[i][1], R[i][0]), b = pr(R[i + 1][1], R[i + 1][0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 6));
      for (let k = 0; k < n; k++) { const t = k / n; pts.push({ x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), km: lerp(R[i][3], R[i + 1][3], t) }); }
    }
    const u = pr(R[R.length - 1][1], R[R.length - 1][0]); pts.push({ x: u[0], z: u[1], km: R[R.length - 1][3] });
    for (const p of pts) p.y = hAt(p.x, p.z);
    puntos = pts;
    const n = pts.length, pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), idx = [];
    const ANCHO = 2.6;
    let acum = 0;
    for (let k = 0; k < n; k++) {
      const p = pts[k], a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)];
      let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const ox = -dz * ANCHO, oz = dx * ANCHO;
      if (k) acum += Math.hypot(p.x - pts[k - 1].x, p.z - pts[k - 1].z);
      pos.set([p.x + ox, hAt(p.x + ox, p.z + oz) + 0.9, p.z + oz, p.x - ox, hAt(p.x - ox, p.z - oz) + 0.9, p.z - oz], k * 6);
      uv.set([acum / 14, 0, acum / 14, 1], k * 4);
      if (k < n - 1) { const q = k * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
    const g2 = new THREE.BufferGeometry();          // la que falta: los mismos atributos, otro rango
    g2.setAttribute('position', g.attributes.position); g2.setAttribute('uv', g.attributes.uv); g2.setIndex(g.index); g2.boundingSphere = g.boundingSphere;
    tirar.push(g, g2);
    const guiones = lienzoTex(64, (c, L) => { c.clearRect(0, 0, L, L); c.fillStyle = '#ffffff'; c.fillRect(0, L * 0.12, L * 0.55, L * 0.76); }, true);
    const mFalta = new THREE.MeshBasicMaterial({ color: TINTA, map: guiones, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, depthWrite: false });
    const mHecha = new THREE.MeshBasicMaterial({ color: new THREE.Color(ACENTO).lerp(new THREE.Color('#ffffff'), 0.25), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, depthWrite: false });
    tirar.push(mFalta, mHecha);
    ruta.falta = new THREE.Mesh(g2, mFalta); ruta.hecha = new THREE.Mesh(g, mHecha);
    ruta.falta.renderOrder = ruta.hecha.renderOrder = 2;
    escena.add(ruta.falta, ruta.hecha);
    ruta.kmVertice = pts.map((p) => p.km);
    ruta.ancho = ANCHO;
  }
  // vuelve a apoyar la cinta en la malla (al cambiar la malla del valle)
  function apoyarSenda() {
    const pos = ruta.hecha.geometry.attributes.position;
    for (let k = 0; k < puntos.length; k++) {
      puntos[k].y = hAt(puntos[k].x, puntos[k].z);
      pos.setY(k * 2, hAt(pos.getX(k * 2), pos.getZ(k * 2)) + 0.9); pos.setY(k * 2 + 1, hAt(pos.getX(k * 2 + 1), pos.getZ(k * 2 + 1)) + 0.9);
    }
    pos.needsUpdate = true;
  }
  function ponerAndado(km) {
    const kv = ruta.kmVertice; let a = 0, b = kv.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (kv[m] <= km) a = m; else b = m; }
    ruta.hecha.geometry.setDrawRange(0, a * 6);
    ruta.falta.geometry.setDrawRange(a * 6, Infinity);
  }

  // la marca de dónde vamos
  const marcaTex = lienzoTex(64, (g, L) => { g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.arc(L / 2, L / 2, L * 0.36, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(L / 2, L / 2, L * 0.16, 0, Math.PI * 2); g.fill(); });
  const marca = new THREE.Sprite(new THREE.SpriteMaterial({ map: marcaTex, color: new THREE.Color(ACENTO).lerp(new THREE.Color('#ffffff'), 0.35), sizeAttenuation: false, depthTest: false, transparent: true }));
  marca.scale.set(0.034, 0.034, 1); marca.renderOrder = 5; escena.add(marca); tirar.push(marca.material);

  /* ============ el raíl de la cámara ============ */
  const RAIL = { km: [], cx: [], cy: [], cz: [], lx: [], ly: [], lz: [] };
  function ptEn(km) {
    const kv = ruta.kmVertice; let a = 0, b = kv.length - 1;
    if (km <= kv[0]) return puntos[0]; if (km >= kv[b]) return puntos[b];
    while (b - a > 1) { const m = (a + b) >> 1; if (kv[m] <= km) a = m; else b = m; }
    const t = (km - kv[a]) / Math.max(kv[b] - kv[a], 1e-9), p = puntos[a], q = puntos[b];
    return { x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t), z: lerp(p.z, q.z, t), km };
  }
  function visible(ax, ay, az, bx, by, bz) {
    for (let k = 1; k < 18; k++) { const t = k / 18, x = lerp(ax, bx, t), y = lerp(ay, by, t), z = lerp(az, bz, t); if (hAt(x, z) > y - 3) return false; }
    return true;
  }
  function construirRail() {
    const T = S.total, paso = 0.01, n = Math.ceil(T / paso) + 1;
    const ang = [];
    for (let i = 0; i < n; i++) { const k = Math.min(T, i * paso), a = ptEn(Math.max(0, k - 0.25)), b = ptEn(Math.min(T, k + 0.25)); ang.push(Math.atan2(b.z - a.z, b.x - a.x)); }
    for (let i = 1; i < n; i++) { while (ang[i] - ang[i - 1] > Math.PI) ang[i] -= 2 * Math.PI; while (ang[i] - ang[i - 1] < -Math.PI) ang[i] += 2 * Math.PI; }
    const suav = (arr, r) => arr.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - r); j <= Math.min(arr.length - 1, i + r); j++) { s += arr[j]; c++; } return s / c; });
    const angS = suav(ang, 30);
    const cx = [], cy = [], cz = [];
    for (let i = 0; i < n; i++) {
      const k = Math.min(T, i * paso), p = ptEn(k), f = suave(0.55, 1.5, k);
      const atras = lerp(70, 260, f), alto = lerp(30, 120, f);
      let x = p.x - Math.cos(angS[i]) * atras, z = p.z - Math.sin(angS[i]) * atras, y = Math.max(p.y + alto, hAt(x, z) + 28);
      let tries = 0; while (!visible(x, y, z, p.x, p.y + 2, p.z) && tries++ < 40) y += 10;
      cx.push(x); cy.push(y); cz.push(z);
    }
    const sx = suav(cx, 14), sz = suav(cz, 14), sy0 = suav(cy, 14);
    // el suavizado no puede meter la cámara en el monte
    const sy = sy0.map((y, i) => Math.max(y, hAt(sx[i], sz[i]) + 22));
    for (let i = 0; i < n; i++) {
      const k = Math.min(T, i * paso), la = ptEn(Math.min(T, k + lerp(0.05, 0.38, suave(0.55, 1.5, k))));
      RAIL.km.push(k); RAIL.cx.push(sx[i]); RAIL.cy.push(sy[i]); RAIL.cz.push(sz[i]); RAIL.lx.push(la.x); RAIL.ly.push(la.y + 2); RAIL.lz.push(la.z);
    }
  }
  function raiEn(km, out) {
    const i = lim(km / 0.01, 0, RAIL.km.length - 1.0001), a = i | 0, t = i - a;
    out.c.set(lerp(RAIL.cx[a], RAIL.cx[a + 1], t), lerp(RAIL.cy[a], RAIL.cy[a + 1], t), lerp(RAIL.cz[a], RAIL.cz[a + 1], t));
    out.l.set(lerp(RAIL.lx[a], RAIL.lx[a + 1], t), lerp(RAIL.ly[a], RAIL.ly[a + 1], t), lerp(RAIL.lz[a], RAIL.lz[a + 1], t));
    return out;
  }
  // tramos del scroll: entrada (la fachada de La Laguna), el pueblo (hasta la Casina y el arranque), el valle, el lago
  const TRAMOS = { entrada: 0.07, pueblo: 0.25, valle: 0.86 };
  const KM_PUEBLO = 0.9;
  function kmDe(p) {
    if (p <= TRAMOS.entrada) return 0;
    if (p <= TRAMOS.pueblo) return lerp(0, KM_PUEBLO, (p - TRAMOS.entrada) / (TRAMOS.pueblo - TRAMOS.entrada));
    if (p <= TRAMOS.valle) return lerp(KM_PUEBLO, S.total, (p - TRAMOS.pueblo) / (TRAMOS.valle - TRAMOS.pueblo));
    return S.total;
  }
  function pDe(km) {
    if (km <= 0) return 0;
    if (km <= KM_PUEBLO) return lerp(TRAMOS.entrada, TRAMOS.pueblo, km / KM_PUEBLO);
    if (km < S.total) return lerp(TRAMOS.pueblo, TRAMOS.valle, (km - KM_PUEBLO) / (S.total - KM_PUEBLO));
    return 1;
  }
  const poseA = { c: new THREE.Vector3(), l: new THREE.Vector3() }, poseB = { c: new THREE.Vector3(), l: new THREE.Vector3() }, poseF = { c: new THREE.Vector3(), l: new THREE.Vector3() };
  const tmpPose = { c: new THREE.Vector3(), l: new THREE.Vector3() };
  function prepararPoses() {
    const c = casas['La Laguna'];
    // como la foto del jardín: delante de la fachada sur, un poco al este, a la altura de los ojos de alguien en la era
    const centro = new THREE.Vector3(c.R.cx, c.suelo, c.R.cz);
    const eje = new THREE.Vector3(c.R.ux, 0, c.R.uz);
    poseA.c.copy(centro).addScaledVector(c.sur, 30).addScaledVector(eje, -9); poseA.c.y = Math.max(hAt(poseA.c.x, poseA.c.z) + 4.5, c.suelo + 4.5);
    poseA.l.copy(centro).addScaledVector(eje, 3); poseA.l.y = c.suelo + 6;
    // final: en la orilla norte, bajos, mirando lago adentro hacia las cumbres del sur
    const d = pr(senda.destino.lat, senda.destino.lon), cc = pr(senda.destino.centro[1], senda.destino.centro[0]);
    const dir = new THREE.Vector3(cc[0] - d[0], 0, cc[1] - d[1]).normalize();
    poseF.c.set(d[0], E.lago.nivel + 11, d[1]).addScaledVector(dir, 70);
    poseF.l.set(cc[0], E.lago.nivel + 70, cc[1]).addScaledVector(dir, 900);
  }
  function pose(p) {
    if (p <= TRAMOS.entrada) {
      raiEn(0, poseB);
      const t = suave(0.02, TRAMOS.entrada, p);
      camara.position.lerpVectors(poseA.c, poseB.c, t); tmpPose.l.lerpVectors(poseA.l, poseB.l, t);
    } else if (p <= TRAMOS.valle) {
      raiEn(kmDe(p), tmpPose); camara.position.copy(tmpPose.c);
    } else {
      raiEn(S.total, poseB);
      const t = suave(TRAMOS.valle, 0.985, p);
      camara.position.lerpVectors(poseB.c, poseF.c, t); tmpPose.l.lerpVectors(poseB.l, poseF.l, t);
      camara.position.y = Math.max(camara.position.y, E.lago.nivel + 8);
    }
    camara.lookAt(tmpPose.l);
  }

  /* ============ rótulos ============ */
  const rotulos = S.hitos.map((h) => {
    const q = pr(h.lat, h.lon), d = document.createElement('span');
    d.className = 'lugar__hito lugar__hito--' + h.tipo; d.textContent = h.nombre; capaRotulos.appendChild(d);
    return { h, x: q[0], z: q[1], y: 0, el: d, ve: false };
  });
  const v3 = new THREE.Vector3();
  function ponerRotulos(km, p) {
    const W = escenario.clientWidth, H = escenario.clientHeight;
    let cuantos = 0; const max = W < 700 ? 3 : 5;
    // primero los más cercanos al km en que vamos (el hito de aquí siempre tiene sitio)
    const orden = rotulos.slice().sort((a, b) => Math.abs(a.h.km - km) - Math.abs(b.h.km - km));
    for (const r of orden) {
      const h = r.h; let ve = false;
      if (!r.y) {
        const c = h.tipo === 'casa' ? casas[h.nombre] : null;
        if (c) { r.x = c.R.cx; r.z = c.R.cz; r.y = c.cumbre + 4; } else r.y = (h.tipo === 'destino' ? E.lago.nivel : hAt(r.x, r.z)) + (h.tipo === 'destino' ? 30 : 10);
      }
      const enTramo = h.tipo === 'casa' ? p < TRAMOS.pueblo + 0.04 : h.tipo === 'destino' ? km > S.total - 1.6 && p < 0.95 : (h.km > km - 0.2 && h.km < km + 2.3);
      if (enTramo && cuantos < max) {
        v3.set(r.x, r.y, r.z).project(camara);
        if (v3.z < 1 && Math.abs(v3.x) < 0.92 && v3.y > -0.9 && v3.y < 0.9 && (h.tipo === 'casa' || visible(camara.position.x, camara.position.y, camara.position.z, r.x, r.y, r.z))) {
          ve = true; cuantos++;
          r.el.style.transform = 'translate(' + ((v3.x + 1) / 2 * W).toFixed(1) + 'px,' + ((1 - v3.y) / 2 * H).toFixed(1) + 'px)';
          r.el.classList.toggle('es-aqui', Math.abs(h.km - km) <= 0.12 && p > TRAMOS.entrada);
        }
      }
      if (ve !== r.ve) { r.el.classList.toggle('es-visible', ve); r.ve = ve; }
    }
  }

  /* ============ el contador y la barra ============ */
  let ultimoKm = -1;
  function ponerContador(km) {
    const k = Math.round(km * 2000);                 // cada medio metro
    if (k === ultimoKm) return; ultimoKm = k;
    const pt = S.en(km), h = S.hitoEn(km);
    elKm.textContent = coma(km); elCota.textContent = miles(pt.cota);
    let t;
    if (h.aqui) t = h.aqui.tipo === 'casa' ? h.aqui.nombre + (h.aqui.km > 0 ? ': la senda pasa por su puerta' : ': de aquí se sale') : h.aqui.tipo === 'destino' ? 'El Lago del Valle, a ' + miles(senda.destino.cotaAgua) + ' m' : h.aqui.nombre;
    else if (h.siguiente) t = 'Siguiente: ' + h.siguiente.nombre + ', a ' + coma(h.siguiente.km - km) + ' km';
    else t = '';
    elDonde.textContent = t;
    barraCursor.setAttribute('x2', (km / S.total * 1000).toFixed(1));
    o.alEstado({ km, hito: h.aqui ? h.aqui.nombre : null, calidad, cargado: true });
  }
  elBarra.innerHTML =
    '<svg viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true"><line class="lugar__barra-fondo" x1="0" x2="1000" y1="20" y2="20"/><line class="lugar__barra-hecha" x1="0" x2="0" y1="20" y2="20"/></svg>' +
    '<ol class="lugar__barra-hitos">' + S.hitos.map((h) => '<li style="left:' + (h.km / S.total * 100).toFixed(2) + '%"><button type="button" data-km="' + h.km + '" aria-label="Ir a ' + esc(h.nombre) + ', km ' + coma(h.km) + '"><span>' + esc(h.nombre) + '</span></button></li>').join('') + '</ol>';
  const barraCursor = elBarra.querySelector('.lugar__barra-hecha');
  elBarra.addEventListener('click', (e) => { const b = e.target.closest('button[data-km]'); if (b) irA(+b.dataset.km); });

  /* ============ scroll, bucle y calidad ============ */
  let pObj = 0, pAct = -1, raf = 0, enVista = false, tAgua = 0, tPrev = 0;
  const muestras = [];
  let fpsEl = null;
  if (o.fps) { fpsEl = document.createElement('div'); fpsEl.className = 'lugar__fps'; escenario.appendChild(fpsEl); }
  function progreso() {
    const r = pista.getBoundingClientRect(), arriba = parseFloat(getComputedStyle(escenario).top) || 0, alto = escenario.offsetHeight;
    return lim((arriba - r.top) / Math.max(1, r.height - alto), 0, 1);
  }
  function pedir() { if (!raf && vivo && enVista) raf = requestAnimationFrame(cuadro); }
  const frustum = new THREE.Frustum(), mPV = new THREE.Matrix4();
  let tPintado = 0;
  function cuadro(t) {
    raf = 0; if (!vivo) return;
    pObj = progreso();
    // si solo se mueve el agua (el scroll está quieto), a ~30 fps: el reflejo pinta la escena dos veces
    if (pAct >= 0 && Math.abs(pObj - pAct) < 0.00005 && t - tPintado < 30) { pedir(); return; }
    tPintado = t;
    const dt = tPrev ? Math.min(0.1, (t - tPrev) / 1000) : 0.016; tPrev = t;
    if (pAct < 0) pAct = pObj;
    const moviendo = Math.abs(pObj - pAct) > 0.00005;
    pAct += (pObj - pAct) * (1 - Math.exp(-dt * 7));
    if (Math.abs(pObj - pAct) < 0.00005) pAct = pObj;
    pose(pAct);
    const km = kmDe(pAct);
    const pt = ptEn(km); marca.position.set(pt.x, pt.y + 2.5, pt.z); marca.visible = pAct > TRAMOS.entrada * 0.6;
    ponerAndado(km);
    cupula.position.copy(camara.position); estrellas.position.copy(camara.position);
    disco.position.copy(camara.position).addScaledVector(DIR_SOL, 50000); disco.scale.setScalar(5200);
    lunaSp.position.copy(camara.position).addScaledVector(DIR_LUNA, 50000); lunaSp.scale.setScalar(2600);
    camara.updateMatrixWorld();
    mPV.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse); frustum.setFromProjectionMatrix(mPV);
    reflejo.activo = frustum.intersectsSphere(reflejo.esfera) && camara.position.distanceTo(reflejo.esfera.center) < 9000;
    const aguaViva = reflejo.activo && o.movimiento;
    if (aguaViva) { tAgua += dt; agua.material.uniforms.tiempo.value = tAgua; agua.material.uniforms.ondas.value = 0.6 + 0.8 * suave(TRAMOS.valle, 1, pAct); }
    pedirDetalle(camara.position);
    renderer.render(escena, camara);
    ponerRotulos(km, pAct); ponerContador(km);
    // calidad automática: si los cuadros pasan de ~30 ms de media, un escalón abajo
    // (solo con el scroll en marcha: con el agua sola el bucle va a 30 fps a propósito)
    if (moviendo && dt > 0 && dt < 0.1) { muestras.push(dt); if (muestras.length > 45) muestras.shift(); }
    if (muestras.length === 45) {
      const media = muestras.reduce((a, b) => a + b, 0) / 45;
      if (media > 0.031 && calidad > 0) { calidad--; muestras.length = 0; aplicarCalidad(); }
    }
    if (fpsEl) fpsEl.textContent = 'fps ' + (muestras.length ? Math.round(muestras.length / muestras.reduce((a, b) => a + b, 0)) : '–') + ' · calidad ' + calidad + ' · dpr ' + dprDe().toFixed(2) + ' · ' + Math.round(renderer.info.render.triangles / 1000) + 'k tri · cám ' + Math.round(camara.position.y - hAt(camara.position.x, camara.position.z)) + ' m · ' + (reflejo.activo ? 'reflejo' : '') + ' · sol ' + Math.round(solAhora.azimut) + '°/' + solAhora.altura.toFixed(1) + '°';
    if (Math.abs(pObj - pAct) > 0.00005 || aguaViva) pedir(); else tPrev = 0;
  }
  function aplicarCalidad() {
    renderer.setPixelRatio(dprDe());
    tam();
    if (calidad <= 1 && rMalla !== r40) { rMalla = r40; hMalla = superficie(r40); construirValle(r40); apoyarSenda(); claveSombra = ''; recalcularLuz(); }
    pedir();
  }
  function tam() {
    const w = escenario.clientWidth, h = escenario.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camara.aspect = w / h; camara.fov = w / h < 0.8 ? 62 : 50; camara.updateProjectionMatrix();
    if (reflejo) reflejo.tam(w * dprDe(), h * dprDe());
    pedir();
  }
  // detalle de la ortofoto: los bloques de 1 km a menos de 1,7 km de la cámara (de dos en dos)
  let pidiendo = 0;
  function pedirDetalle(c) {
    if (ligera || pidiendo >= 2) return;
    let mejor = null, dm = 1700;
    for (const t of teselas) {
      if (!t.bloque || t.detalle || t.pidiendo) continue;
      const d = Math.hypot(t.cx - c.x, t.cz - c.z);
      if (d < dm) { dm = d; mejor = t; }
    }
    if (!mejor) return;
    mejor.pidiendo = true; pidiendo++;
    textura(mejor.bloque.archivo).then((tx) => {
      pidiendo--; if (!vivo) return;
      renderer.initTexture(tx);
      for (const t of teselas) if (t.bloque === mejor.bloque) { t.detalle = tx; t.mesh.material.map = tx; t.mesh.material.needsUpdate = true; }
      pedir();
    }).catch(() => { pidiendo--; });
  }

  function irA(km) {
    const p = pDe(lim(km, 0, S.total));
    const r = pista.getBoundingClientRect(), arriba = parseFloat(getComputedStyle(escenario).top) || 0;
    window.scrollTo({ top: window.scrollY + r.top - arriba + p * (r.height - escenario.offsetHeight) + 1, behavior: o.movimiento ? 'smooth' : 'auto' });
  }

  /* ============ arranque ============ */
  const io = new IntersectionObserver((ents) => { enVista = ents[0].isIntersecting; if (enVista) pedir(); });
  const alScroll = () => pedir();
  const ro = new ResizeObserver(() => tam());
  let reloj = 0;
  function perder(e) { if (e) e.preventDefault(); if (vivo) { destruir(); o.alPerder(); } }
  lienzo.addEventListener('webglcontextlost', perder);

  const cuales = ligera ? 'baja' : 'alta';
  const infoMalla = ligera ? E.alturas.valle40 : E.alturas.valle20;
  return Promise.all([
    U.cargarAlturas(infoMalla),
    ligera ? null : U.cargarAlturas(E.alturas.valle40),
    U.cargarAlturas(E.alturas.pueblo),
    U.cargarAlturas(E.alturas.lejos),
    textura(E.orto.base[cuales]),
    textura(E.orto.pueblo[cuales]),
    textura(E.orto.lejos.archivo),
  ]).then(([rm, r4, rp, rl, tb, tp, tl]) => {
    if (!vivo) throw new Error('destruido');
    rMalla = rm; r40 = r4 || rm; rPueblo = rp; rLejos = rl;
    hMalla = superficie(rMalla);
    baseTex = tb; puebloTex = tp;
    construirValle(rMalla);
    construirParche(rp);
    construirAnillo(rl, tl);
    alturaEdificios = construirPueblo();
    construirLago();
    construirSenda();
    construirRail(); prepararPoses();
    renderer.setPixelRatio(dprDe()); tam();
    for (const t of [tb, tp, tl]) renderer.initTexture(t);
    return recalcularLuz();
  }).then(() => {
    if (!vivo) throw new Error('destruido');
    io.observe(pista); ro.observe(escenario);
    window.addEventListener('scroll', alScroll, { passive: true });
    reloj = setInterval(() => { calcularCielo(); recalcularLuz(); }, 60000);
    enVista = true; pedir();
    return { destruir, irA, estado };
  }).catch((err) => { destruir(); throw err; });

  // para las pruebas (scripts/lugar-prueba.mjs) y ?fps
  function estado() {
    let media = null;
    if (sombraValle) { let t = 0; for (let k = 0; k < sombraValle.length; k++) t += sombraValle[k]; media = t / sombraValle.length; }
    return {
      calidad, p: pAct, km: kmDe(Math.max(0, pAct)), reflejo: !!(reflejo && reflejo.activo), triangulos: renderer.info.render.triangles, llamadas: renderer.info.render.calls,
      cam: [camara.position.x, camara.position.y, camara.position.z], hCam: camara.position.y - hAt(camara.position.x, camara.position.z),
      luz: luzLista, bloques: teselas.filter((t) => t.detalle).length, conBloque: teselas.filter((t) => t.bloque).length, teselas: teselas.length, sombraMedia: media,
      sol: { azimut: solAhora.azimut, altura: solAhora.altura }, edificios: E.edificios.length, casas: Object.keys(casas),
      malla: rMalla ? rMalla.paso : null, marca: [marca.position.x, marca.position.y, marca.position.z],
      rotulos: rotulos.filter((r) => r.ve).map((r) => r.h.nombre),
    };
  }
  function destruir() {
    if (!vivo) return; vivo = false;
    cancelAnimationFrame(raf); clearInterval(reloj);
    io.disconnect(); ro.disconnect(); window.removeEventListener('scroll', alScroll);
    lienzo.removeEventListener('webglcontextlost', perder);
    if (calculando) calculando.cancelado = true;
    escena.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) (Array.isArray(x.material) ? x.material : [x.material]).forEach((m) => m.dispose()); });
    for (const t of tirar) { try { t.dispose(); } catch (e) { /* ya */ } }
    renderer.dispose();
    if (fpsEl) fpsEl.remove();
    capaRotulos.innerHTML = '';
  }
}
