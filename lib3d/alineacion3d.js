// Alineación en estadio 3D y cortinas con logo (Formaciones → vista "Estadio 3D"). Se carga solo cuando se usa.
// El once, los colores, los escudos y las fotos llegan del marcador; aquí solo se dibuja, en un lienzo transparente 1920×1080.
// API: A3D.set(datos | null)  · muestra una alineación (o su cierre con logo) y la actualiza al aire
//      A3D.cortina({ logo, colores })  · cortina suelta: tapa, muestra el logo y se abre
//      A3D.precargar(datos)  · deja armado el estadio
// Todo se dibuja en función del tiempo de la alineación (ver tiempo()): OBS y las vistas previas van igual.
import * as T from './three.module.min.js';

const W = 1920, H = 1080, FU = 'Poppins,Arial,sans-serif';
const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mez = (a, b, k) => a + (b - a) * k;
const E = {
  sal: x => 1 - Math.pow(1 - x, 3), sal5: x => 1 - Math.pow(1 - x, 5), ent: x => x * x * x,
  io: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, suave: x => x * x * x * (x * (x * 6 - 15) + 10),
  reb: x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
  bote: x => { const n = 7.5625, d = 2.75; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + .75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + .9375 : n * (x -= 2.625 / d) * x + .984375; }
};
const tr = (t, a, dur, e = E.sal) => e(lim((t - a) / dur));
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgba = (h, a) => `rgba(${hexRgb(h)},${a})`;
const lumi = h => { const [r, g, b] = hexRgb(h).map(v => (v /= 255) <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
const sobre = (fondo, cl, os) => { const a = lumi(fondo), c = (x, y) => (Math.max(x, y) + .05) / (Math.min(x, y) + .05); return c(a, lumi(cl)) >= c(a, lumi(os)) ? cl : os; };
const cargarImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo leer la imagen')); i.src = src; });


/* --- Paleta automática a partir de un logo --- */
function analizarColores(img) {
  const c = lienzo(96, 96), g = c.getContext('2d', { willReadFrequently: true }), k = Math.min(96 / img.width, 96 / img.height);
  g.drawImage(img, 0, 0, img.width * k, img.height * k);
  const d = g.getImageData(0, 0, 96, 96).data, cub = {}; let tot = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue; tot++;
    const r = d[i], v = d[i + 1], b = d[i + 2], mx = Math.max(r, v, b), mn = Math.min(r, v, b), cr = mx - mn;
    let q; if (cr < 26 || cr / mx < .17 || mx < 45) q = mx < 80 ? 'negro' : mn > 185 ? 'blanco' : 'gris';
    else { let h = mx === r ? ((v - b) / cr + 6) % 6 : mx === v ? (b - r) / cr + 2 : (r - v) / cr + 4; q = 'h' + Math.round(h * 60 / 24) % 15; }
    const o = cub[q] || (cub[q] = { n: 0, w: 0, r: 0, v: 0, b: 0 }), w = .2 + cr / 255; o.n++; o.w += w; o.r += r * w; o.v += v * w; o.b += b * w;
  }
  const hx = o => '#' + [o.r, o.v, o.b].map(x => Math.round(x / o.w).toString(16).padStart(2, '0')).join('');
  return Object.entries(cub).map(([q, o]) => ({ q, color: hx(o), parte: o.n / tot, fuerza: q[0] === 'h' ? o.w / tot : 0 })).sort((a, b) => b.fuerza - a.fuerza || b.parte - a.parte);
}
function mezclar(a, b, k) { const x = hexRgb(a), y = hexRgb(b); return '#' + x.map((v, i) => Math.round(mez(v, y[i], k)).toString(16).padStart(2, '0')).join(''); }
const croma = h => { const c = hexRgb(h); return Math.max(...c) - Math.min(...c); };
function saturar(h) { const c = hexRgb(h), m = (c[0] + c[1] + c[2]) / 3; return '#' + c.map(v => Math.round(lim(m + (v - m) * 2.4, 0, 255)).toString(16).padStart(2, '0')).join(''); }
function paletaDesde(img) {
  const cs = analizarColores(img), cr = cs.filter(c => c.fuerza > .035), negro = (cs.find(c => c.q === 'negro') || { parte: 0 }).parte;
  const claro = '#f6f3ee';
  if (!cr.length) return { base: '#111114', medio: '#4a4d55', claro, acento: '#c9ccd2', colores: cs };
  const m = cr[0], hue = c => +c.q.slice(1), dist = (a, b) => { const x = Math.abs(hue(a) - hue(b)); return Math.min(x, 15 - x); };
  if (lumi(m.color) > .16 && m.fuerza < .3 && Math.max(...hexRgb(m.color)) - Math.min(...hexRgb(m.color)) < 90) m.color = mezclar(saturar(m.color), '#000000', .25);
  const s = cr.slice(1).find(c => dist(c, m) >= 2);
  let base = m.color, i = 0; while (lumi(base) > .022 && i++ < 30) base = mezclar(base, '#05060a', .12);
  if (lumi(m.color) > .3 || negro > .3) base = '#121214';
  let medio = m.color, acento = s ? s.color : null;
  if (!acento) acento = negro > .12 ? (lumi(m.color) > .3 ? '#ffffff' : '#0a0a0c') : mezclar(m.color, '#ffffff', .45);
  if (lumi(medio) < .03) medio = mezclar(medio, '#ffffff', .18);
  if (lumi(medio) > .3 && !s) { acento = medio; medio = '#3a3a3e'; }
  return { base, medio, claro, acento, colores: cs };
}

/* --- Logos: copia nítida, contorno claro y silueta para el canto 3D --- */
async function prepararLogo(l) {
  if (!l) return null;
  if (l === 'pva') {   // el de PVA va en capas (letras, punto y "Sport") para su propia animación
    const n = ['p', 'v', 'a', 'sport', 'punto'], im = await Promise.all(n.map(x => cargarImg(new URL('./alineacion/' + x + '.webp', import.meta.url).href))), c = lienzo(im[0].width, im[0].height), g = c.getContext('2d');
    im.forEach(x => g.drawImage(x, 0, 0)); return { img: c, w: c.width, h: c.height, capas: Object.fromEntries(n.map((x, i) => [x, im[i]])), canto: silueta(c, '#7e8088') };
  }
  const im = await cargarImg(l), t = 720, k = Math.min(3, t / Math.max(im.width, im.height)), w = im.width * k, h = im.height * k, b = 15;
  const c = lienzo(w + b * 2, h + b * 2), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  { const base = lienzo(w, h), bg = base.getContext('2d'); bg.imageSmoothingQuality = 'high'; bg.drawImage(im, 0, 0, w, h); const s = silueta(base, '#ffffff'); for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; g.drawImage(s, b + Math.cos(a) * (b - 2), b + Math.sin(a) * (b - 2)); } }
  g.drawImage(im, b, b, w, h);
  return { img: c, w: c.width, h: c.height, canto: silueta(c, '#8f939c') };
}
function silueta(c, col) { const o = lienzo(c.width, c.height), g = o.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, o.width, o.height); return o; }

/* --- Formas de tarjeta (coordenadas 0..360 × 0..450) --- */
const FORMAS = {
  escudo: (g, m) => { const x0 = 14 + m, x1 = 346 - m, y0 = 34 + m; g.moveTo(180, 12 + m); g.quadraticCurveTo(272, 14 + m, x1, y0 + 12); g.lineTo(x1, 312 - m * .4); g.quadraticCurveTo(338 - m, 366 - m, 180, 440 - m * 1.15); g.quadraticCurveTo(22 + m, 366 - m, x0, 312 - m * .4); g.lineTo(x0, y0 + 12); g.quadraticCurveTo(88, 14 + m, 180, 12 + m); },
  placa: (g, m) => { const s = 34; g.moveTo(14 + s + m, 20 + m); g.lineTo(350 - m, 20 + m); g.lineTo(346 - s * .35 - m, 432 - m); g.lineTo(10 + m, 432 - m); g.closePath(); },
  circulo: (g, m) => { const r = 164 - m; const a = .62; g.arc(180, 178, r, Math.PI - a + .0, a + Math.PI * 2 - Math.PI * 0, false); const yb = 178 + Math.sin(a) * r, xb = Math.cos(a) * r; g.lineTo(180 + xb + 18, yb); g.lineTo(180 + xb + 18, 410 - m); g.lineTo(180, 440 - m * 1.1); g.lineTo(180 - xb - 18, 410 - m); g.lineTo(180 - xb - 18, yb); g.closePath(); }
};
const mini = new URLSearchParams(location.search).has('preview');   // vista previa del panel: a la mitad
const TW = 360, TH = 450, TE = mini ? .8 : 1.35;
function trazo(g, forma, m) { g.beginPath(); FORMAS[forma](g, m); g.closePath(); }
function ajustar(g, txt, peso, max, ancho) { let s = max; do { g.font = `${peso} ${s}px ${FU}`; if (g.measureText(txt).width <= ancho) break; s -= 1; } while (s > 14); return s; }


/* Estadio 3D original (three.js): gradas con butacas del color del equipo, ciudad y luz. */
function crearEstadio(ancho, alto, liviano) {   // liviano: vistas previas del panel (mismo aspecto, mucha menos memoria)
  const r = new T.WebGLRenderer({ antialias: !liviano, alpha: false, powerPreference: 'high-performance' });
  r.setPixelRatio(1); r.setSize(ancho, alto, false);
  r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
  const cam = new T.PerspectiveCamera(32, 16 / 9, 1, 900);
  let esc = null, clave = '';
  const AMB = {
    atardecer: { cielo: '#d9a27c', sol: '#ffbf85', fs: 3.9, hc: '#b9c4e6', hs: '#6b4a38', fh: 1.35, exp: 1.16, dir: [-105, 78, 78], piso: '#5d5747' },
    dia: { cielo: '#b7cfe2', sol: '#fff3df', fs: 3.4, hc: '#dcebff', hs: '#6f6a55', fh: 1.7, exp: .98, dir: [-90, 140, 40], piso: '#6f7257' },
    noche: { cielo: '#0c1222', sol: '#e6efff', fs: 2.5, hc: '#5a71a8', hs: '#141a26', fh: .75, exp: 1.12, dir: [-60, 150, 30], piso: '#171c26' }
  };
  const HX = 53, HZ = 58, RC = 34;                       // borde interior de las gradas
  const LX = 2 * (HX - RC), LZ = 2 * (HZ - RC);
  // punto del contorno a distancia d hacia afuera; u en 0..1, sentido horario visto desde arriba
  function contorno(u, d) {
    const R = RC + d, q = Math.PI * RC / 2, tot = 2 * LX + 2 * LZ + 4 * q;
    let s = ((u % 1) + 1) % 1 * tot;
    const tr = [[LX, 0], [q, 1], [LZ, 0], [q, 1], [LX, 0], [q, 1], [LZ, 0], [q, 1]];
    let x = -LX / 2, z = -(HZ - RC), a = -Math.PI / 2;   // parte en el fondo, hacia +x
    for (const [l, curva] of tr) {
      if (curva) {
        if (s <= l) { const b = a + s / l * Math.PI / 2; return [x + Math.cos(b) * R, z + Math.sin(b) * R, b]; }
        a += Math.PI / 2;
      } else {
        const dx = -Math.sin(a), dz = Math.cos(a);
        if (s <= l) return [x + dx * s + Math.cos(a) * R, z + dz * s + Math.sin(a) * R, a];
        x += dx * l; z += dz * l;
      }
      s -= l;
    }
    return [x, z, a];
  }
  function azar(n) { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function lona(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }

  /** Suelta toda la memoria de video de la escena (también las sombras y los objetos repetidos, que no se liberan solos). */
  function vaciar() {
    if (esc) esc.traverse(o => { if (o.dispose) o.dispose(); if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    esc = null;
  }
  /** Se vuelve a armar solo si cambian los colores, el ambiente o el texto de las butacas. */
  function construir(pal, amb, texto) {
    const k = [pal.base, pal.medio, pal.claro, pal.acento, amb, texto].join(); if (k === clave) return; clave = k;
    vaciar();
    const A = AMB[amb] || AMB.atardecer; esc = new T.Scene();
    esc.background = new T.Color(A.cielo); esc.fog = new T.Fog(A.cielo, amb === 'noche' ? 150 : 190, 620);
    r.toneMappingExposure = A.exp;
    esc.add(new T.HemisphereLight(A.hc, A.hs, A.fh));
    const sol = new T.DirectionalLight(A.sol, A.fs); sol.position.set(...A.dir); sol.castShadow = true;
    sol.shadow.mapSize.setScalar(liviano ? 1024 : 2048); sol.shadow.bias = -.0006; sol.shadow.normalBias = .5;
    Object.assign(sol.shadow.camera, { left: -125, right: 125, top: 125, bottom: -125, near: 10, far: 420 }); esc.add(sol);
    const mat = (c, o) => new T.MeshLambertMaterial(Object.assign({ color: c }, o));
    const poner = (g, m, x, y, z, som) => { const k = new T.Mesh(g, m); k.position.set(x, y, z); k.receiveShadow = true; k.castShadow = !!som; esc.add(k); return k; };
    const plano = (w, h, m, y) => { const k = poner(new T.PlaneGeometry(w, h), m, 0, y, 0); k.rotation.x = -Math.PI / 2; return k; };
    // terreno con calles
    const rnd = azar(77);
    const tt = new T.CanvasTexture(lona(1024, 1024, (c, w, h) => {
      c.fillStyle = A.piso; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${rnd() < .5 ? '30,42,24' : '150,130,100'},${.05 + rnd() * .1})`; c.beginPath(); c.arc(rnd() * w, rnd() * h, 6 + rnd() * 34, 0, 7); c.fill(); }
      c.strokeStyle = amb === 'noche' ? '#2a3040' : '#8d8578'; c.lineWidth = 7;
      for (let i = 40; i < w; i += 78) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 30, h); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i - 26); c.stroke(); }
    })); tt.colorSpace = T.SRGBColorSpace; plano(1300, 1300, mat('#fff', { map: tt }), -.4);
    // césped con franjas de corte
    const tc = new T.CanvasTexture(lona(1024, 1024, (c, w, h) => {
      for (let i = 0; i < 18; i++) { c.fillStyle = i % 2 ? '#2f6a2b' : '#3a7a33'; c.fillRect(0, i * h / 18, w, h / 18 + 1); }
      for (let i = 0; i < 9; i++) if (i % 2) { c.fillStyle = 'rgba(12,40,10,.14)'; c.fillRect(i * w / 9, 0, w / 9, h); }
      const n = c.getImageData(0, 0, w, h), d = n.data; for (let i = 0; i < d.length; i += 4) { const k = (rnd() - .5) * 20; d[i] += k; d[i + 1] += k; d[i + 2] += k * .6; } c.putImageData(n, 0, 0);
    })); tc.colorSpace = T.SRGBColorSpace; tc.anisotropy = 8;
    plano(HX * 2 + 24, HZ * 2 + 24, mat('#7d4a36'), -.15); plano(100, 110, mat('#fff', { map: tc }), 0);
    // gradas: dos bandejas de hormigón + butacas
    const N = 200, per = 2 * LX + 2 * LZ + 2 * Math.PI * RC;
    const anillo = (pts, m, som) => {
      const v = [], ix = [];
      for (let i = 0; i <= N; i++) for (const [d, y] of pts) { const p = contorno(i / N * .999999, d); v.push(p[0], y, p[1]); }
      const k = pts.length; for (let i = 0; i < N; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = a + k; ix.push(a, b, a + 1, b, b + 1, a + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
      m.side = T.DoubleSide; const o = poner(g, m, 0, 0, 0, som); return o;
    };
    const B1 = { n: 17, d0: 3, y0: 1.8, dd: .95, dy: .5 }, B2 = { n: 19, d0: 22.5, y0: 13.4, dd: .95, dy: .72 };
    const horm = amb === 'noche' ? '#555b68' : '#b3a99c';
    anillo([[1.2, 0], [1.2, 1.7], [B1.d0 - .5, 1.6], [B1.d0 + B1.n * B1.dd, B1.y0 + B1.n * B1.dy - .3], [B1.d0 + B1.n * B1.dd + 2.6, B1.y0 + B1.n * B1.dy - .3]], mat(horm), true);
    anillo([[21.8, 8], [21.8, 13.6], [B2.d0 - .3, 13.2], [B2.d0 + B2.n * B2.dd, B2.y0 + B2.n * B2.dy - .4], [B2.d0 + B2.n * B2.dd + 2, B2.y0 + B2.n * B2.dy - .4], [B2.d0 + B2.n * B2.dd + 2.6, 0]], mat(horm), true);
    // cintas de color del equipo
    anillo([[1.05, .3], [1.05, 1.75]], mat(pal.acento)); anillo([[21.6, 11.4], [21.6, 13.7]], mat(pal.base));
    anillo([[B2.d0 + B2.n * B2.dd + 2.05, B2.y0 + B2.n * B2.dy - .4], [B2.d0 + B2.n * B2.dd + 2.05, B2.y0 + B2.n * B2.dy + 1.5]], mat(pal.claro));
    // mosaico de butacas: el texto se "escribe" con asientos en la bandeja alta
    const MW = 760, MH = B1.n;
    const mos = lona(MW, MH * 4, (c, w, h) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 ' + h * .92 + 'px Poppins,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const t = (texto || '').trim().toUpperCase(); if (!t) return; const pl = t.split(/\s+/), mitad = pl.length > 1 ? [pl.slice(0, Math.ceil(pl.length / 2)).join(' '), pl.slice(Math.ceil(pl.length / 2)).join(' ')] : [t, t], ce = LX / 2 / per;
      for (const [u, q, m] of [[ce - .077 + 1, mitad[0], .098], [ce - .077, mitad[0], .098], [ce + .077, mitad[1], .098], [.3, t, .17], [.55, t, .17], [.8, t, .17]]) { c.save(); c.translate(u * w, h * .55); const an = c.measureText(q).width; c.scale(Math.min(.32, w * m / an), 1); c.fillText(q, 0, 0); c.restore(); }
    }).getContext('2d').getImageData(0, 0, MW, MH * 4).data;
    const C = k => new T.Color(pal[k]), cl = C('claro'), me = C('medio'), le = Math.abs(lumi(pal.medio) - lumi(pal.claro)) > .45 ? me : C('base'), ac = C('acento'), ba = C('base').lerp(C('medio'), .3);
    const asientos = []; const col = new T.Color();
    [B1, B2].forEach((b, bi) => {
      for (let f = 0; f < b.n; f++) {
        const n = Math.floor(per * 1.18 / 1.02);
        for (let i = 0; i < n; i++) {
          const u = i / n, px = (Math.min(MH * 4 - 1, Math.floor((1 - (f + .5) / b.n) * MH * 4)) * MW + Math.floor(u * MW)) * 4, letra = !bi && mos[px] > 110;
          if ((u * 28) % 1 < .04 && !letra) continue;                        // pasillos
          const p = contorno(u, b.d0 + f * b.dd), sec = Math.floor(u * 28);
          if (!bi) col.copy(letra ? le : cl);
          else col.copy(sec % 4 === 0 ? ac : (f > 13 && (i * 7 + f * 13) % 5 < 2) ? cl : (sec % 2 ? me : ba));
          const k = .86 + rnd() * .2; asientos.push([p[0], b.y0 + f * b.dy, p[1], -p[2] + Math.PI / 2, col.r * k, col.g * k, col.b * k]);
        }
      }
    });
    const im = new T.InstancedMesh(new T.BoxGeometry(.8, .62, .55), new T.MeshLambertMaterial(), asientos.length), o = new T.Object3D();
    asientos.forEach((a, i) => { o.position.set(a[0], a[1], a[2]); o.rotation.y = a[3]; o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, col.setRGB(a[4], a[5], a[6])); });
    im.receiveShadow = true; esc.add(im);
    // arcos, bancas y torres de luz
    const bl = mat('#fff'); for (const s of [-1, 1]) { const z = s * 50; for (const x of [-4, 4]) poner(new T.CylinderGeometry(.13, .13, 2.7, 6), bl, x, 1.35, z, true); const t = poner(new T.CylinderGeometry(.13, .13, 8, 6), bl, 0, 2.7, z, true); t.rotation.z = Math.PI / 2; }
    for (const [x, z] of [[-86, -90], [86, -90], [-90, 80], [90, 80]]) {
      poner(new T.CylinderGeometry(.8, 1.4, 52, 8), mat('#8b8f98'), x, 26, z, true);
      const f = new T.Mesh(new T.BoxGeometry(11, 6.5, .8), new T.MeshBasicMaterial({ color: amb === 'dia' ? '#dfe6ee' : '#fffbe8', fog: false })); f.position.set(x, 53, z); f.lookAt(0, 0, 0); esc.add(f);
    }
    // ciudad y árboles
    const libre = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - 60), Math.max(0, Math.abs(z) - 64)) > 52;
    const casas = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial(), 1900), tch = ['#a5512f', '#b96a3f', '#d8cbb8', '#8c8f97', '#c9b192', '#7a3d2b', '#e6ddcf'];
    let i = 0; while (i < 1900) { const x = (rnd() - .5) * 860, z = -470 + rnd() * 900; if (!libre(x, z)) continue; const h = 3 + rnd() * rnd() * 16; o.position.set(x, h / 2 - .4, z); o.rotation.y = (rnd() < .5 ? 0 : Math.PI / 2) + .06; o.scale.set(6 + rnd() * 8, h, 6 + rnd() * 7); o.updateMatrix(); casas.setMatrixAt(i, o.matrix); casas.setColorAt(i, col.set(tch[Math.floor(rnd() * 7)]).multiplyScalar(.75 + rnd() * .3)); i++; }
    casas.castShadow = casas.receiveShadow = true; esc.add(casas);
    o.rotation.set(0, 0, 0); const arb = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial(), 2100);
    i = 0; while (i < 2100) { const x = (rnd() - .5) * 800, z = -450 + rnd() * 860; if (!libre(x * 1.03, z * 1.03)) continue; const s = 2 + rnd() * 3.4; o.position.set(x, s * .8, z); o.scale.set(s, s * 1.15, s); o.updateMatrix(); arb.setMatrixAt(i, o.matrix); arb.setColorAt(i, col.setHSL(.24 + rnd() * .1, .32, .14 + rnd() * .12)); i++; }
    arb.castShadow = true; esc.add(arb);
    // cerros en todo el horizonte
    for (let k = 0; k < 44; k++) { const an = k / 44 * Math.PI * 2, ra = 500 + rnd() * 50, m = poner(new T.IcosahedronGeometry(60 + rnd() * 60, 2), mat(amb === 'noche' ? '#141b28' : '#5d5a45'), Math.cos(an) * ra, -34, Math.sin(an) * ra); m.scale.y = .7 + rnd() * .5; }
    r.shadowMap.needsUpdate = true;
  }
  function dibujar(c) { cam.fov = c.fov; cam.position.set(...c.p); cam.up.set(0, 1, 0); cam.lookAt(...c.m); cam.updateProjectionMatrix(); r.render(esc, cam); return r.domElement; }
  return { construir, dibujar, perdido: () => r.getContext().isContextLost(), soltar() { vaciar(); r.dispose(); r.forceContextLoss(); } };
}

/* --- Motor --- */
const PUESTOS = {   // x (izquierda a derecha), y (0 = arco propio, al fondo); arquero, defensas, medios, delanteros
  '4-3-3': [[[.5, .06]], [[.1, .35], [.365, .33], [.635, .33], [.9, .35]], [[.2, .64], [.5, .6], [.8, .64]], [[.17, .92], [.5, .9], [.83, .92]]],
  '4-4-2': [[[.5, .06]], [[.1, .35], [.365, .33], [.635, .33], [.9, .35]], [[.1, .65], [.365, .62], [.635, .62], [.9, .65]], [[.33, .91], [.67, .91]]]
};
const P = { plegar: 2.05 }, PVA = { base: '#0d0d10', medio: '#8f1016', claro: '#f7f5f2', acento: '#d3161f' };
/** Paleta de un equipo: con sus colores propios si los definió; si no, los de su escudo. */
function paletaEquipo(img, propios) {
  if (!propios) return paletaDesde(img);
  const [c, d] = propios; if (!c) return { ...(img ? paletaDesde(img) : PVA), acento: d };
  let base = lumi(c) > .3 ? '#121214' : c, i = 0; while (lumi(base) > .022 && i++ < 30) base = mezclar(base, '#05060a', .12);
  return { base, medio: c, claro: '#f6f3ee', acento: d };
}

const CV = document.createElement('canvas'); CV.id = 'a3d';
Object.assign(CV.style, { position: 'absolute', left: 0, top: 0, width: W + 'px', height: H + 'px', pointerEvents: 'none', display: 'none', zIndex: 5 });
CV.width = mini ? W / 2 : W; CV.height = mini ? H / 2 : H;
document.body.appendChild(CV);

const motor = (() => {
  const g = CV.getContext('2d'); let est = null, pal = PVA, est3 = null, pedido = null, fallas = 0, vivo = 0; const L = {};
  function hacerTarjeta(j, ph) {
    const f = est.forma, fr = lienzo(TW * TE, TH * TE), a = fr.getContext('2d'); a.scale(TE, TE); a.imageSmoothingQuality = 'high';
    
    const gris = mezclar(pal.claro, '#8d93a0', .34), yb = f === 'circulo' ? 268 : 282;
    trazo(a, f, 0); a.fillStyle = pal.claro; a.fill();
    trazo(a, f, 6); a.fillStyle = pal.acento; a.fill();
    trazo(a, f, 11); a.fillStyle = pal.claro; a.fill();
    a.save(); trazo(a, f, 17); a.clip();
    const gr = a.createLinearGradient(0, 0, 0, yb); gr.addColorStop(0, mezclar(pal.claro, '#ffffff', .4)); gr.addColorStop(1, gris); a.fillStyle = gr; a.fillRect(0, 0, TW, TH);
    if (est.cortina === 'arco') for (const [r, c] of [[262, pal.acento], [206, pal.claro], [182, pal.medio], [146, gris]]) { a.fillStyle = c; a.beginPath(); a.arc((f === 'circulo' ? 92 : 78) + (r - 146) * .62, 250 + (r - 146) * .5, r, 0, 7); a.fill(); }
    else for (const [x, w, c] of [[300, 200, pal.acento], [262, 26, pal.medio], [226, 14, pal.acento]]) { a.fillStyle = c; a.beginPath(); a.moveTo(x + 40, 0); a.lineTo(x + 40 + w, 0); a.lineTo(x - 60 + w, 300); a.lineTo(x - 60, 300); a.fill(); }
    if (ph) {
      const top = 44, al = yb - top, k = Math.max((j.recorte ? 250 : TW - 24) / ph.width, al / ph.height) * j.zoom, pw = ph.width * k, pa = ph.height * k;
      a.save(); a.beginPath(); a.rect(0, 0, TW, yb + 2); a.clip(); if (j.recorte) { a.shadowColor = 'rgba(0,0,0,.35)'; a.shadowBlur = 16 * TE; }
      a.drawImage(ph, (TW - pw) / 2, (j.recorte ? 58 : top + Math.min(0, (al - pa) * .18)) + j.dy * al, pw, pa); a.restore();
    }
    if (!ph) { const q = a.createLinearGradient(0, 80, 0, yb); q.addColorStop(0, mezclar(pal.base, pal.medio, .5)); q.addColorStop(1, pal.base); a.fillStyle = q; a.beginPath(); a.ellipse(180, 142, 45, 55, 0, 0, 7); a.fill(); a.beginPath(); a.moveTo(66, yb + 4); a.bezierCurveTo(70, 214, 130, 212, 158, 200); a.lineTo(202, 200); a.bezierCurveTo(230, 212, 290, 214, 294, yb + 4); a.fill(); }
    a.fillStyle = pal.acento; a.fillRect(0, yb - 5, TW, 6);
    const gb = a.createLinearGradient(0, yb, 0, TH); gb.addColorStop(0, mezclar(pal.base, pal.medio, .22)); gb.addColorStop(1, pal.base); a.fillStyle = gb; a.fillRect(0, yb, TW, TH);
    a.restore();
    const tx = sobre(pal.base, pal.claro, '#0b0b0d'); a.textAlign = 'center'; a.textBaseline = 'alphabetic'; a.fillStyle = tx;
    const esc = f === 'escudo', pal2 = j.nombre.length > 11 ? j.nombre.split(' ') : [j.nombre], arriba = pal2.length > 1 ? pal2.shift() : '', nom = pal2.join(' ');   // nombre largo: el de pila arriba, en chico
    const sz = ajustar(a, nom, 800, arriba ? 44 : 52, esc ? 270 : 280); a.fillText(nom, 180, yb + (arriba ? 53 : 32) + sz * .36); if (arriba) { ajustar(a, arriba, 700, 21, 250); a.fillText(arriba, 180, yb + 24); }
    a.font = `500 ${arriba ? 20 : 25}px ${FU}`; a.fillStyle = mezclar(tx, pal.base, .12); a.fillText(j.pos, 180, yb + (esc ? 93 : 98) + (arriba ? 4 : 0));
    // número
    const nx = f === 'placa' ? 74 : f === 'circulo' ? 52 : 66, ny = f === 'placa' ? 70 : 84; a.beginPath(); a.arc(nx, ny, 33, 0, 7); a.fillStyle = '#fff'; a.shadowColor = 'rgba(0,0,0,.35)'; a.shadowBlur = 12; a.fill(); a.shadowBlur = 0; a.lineWidth = 4; a.strokeStyle = pal.base; a.stroke();
    a.fillStyle = pal.base; a.textBaseline = 'middle'; const ns = ajustar(a, String(j.num ?? ''), 800, 36, 50); a.fillText(String(j.num ?? ''), nx, ny + ns * .05);
    if (j.cap) { const cx = f === 'circulo' ? 306 : 294, cy = yb - 26; a.beginPath(); a.arc(cx, cy, 24, 0, 7); a.fillStyle = pal.acento; a.fill(); a.lineWidth = 4; a.strokeStyle = pal.claro; a.stroke(); a.fillStyle = sobre(pal.acento, '#ffffff', '#0b0b0d'); a.font = `800 28px ${FU}`; a.fillText('C', cx, cy + 2); }
    return fr;
  }
  let dorsoK = '', dorsoC;
  function dorso() {
    const k = [est.forma, pal.base, pal.medio, pal.claro, pal.acento, est.logoCortina, est.key].join();
    if (k === dorsoK) return dorsoC; const c = lienzo(TW * TE, TH * TE), a = c.getContext('2d'), f = est.forma; a.scale(TE, TE); a.imageSmoothingQuality = 'high';
    trazo(a, f, 0); a.fillStyle = pal.acento; a.fill(); trazo(a, f, 7); a.fillStyle = pal.claro; a.fill(); trazo(a, f, 17);
    const q = a.createLinearGradient(0, 0, TW, TH); q.addColorStop(0, mezclar(pal.base, pal.medio, .75)); q.addColorStop(1, pal.base); a.fillStyle = q; a.fill();
    const l = L.cort; if (l) { const s = Math.min(236 / l.w, 236 / l.h); a.drawImage(l.img, 180 - l.w * s / 2, 212 - l.h * s / 2, l.w * s, l.h * s); }
    dorsoK = k; return dorsoC = c;
  }
  // dibuja la tarjeta girada en 3D (franjas verticales con perspectiva)
  function carta(im, x, yBase, h, ang, brillo) {
    const w = h * TW / TH, co = Math.cos(ang), si = Math.sin(ang), y0 = yBase - h; const cara = co >= 0 ? im : dorso();
    if (Math.abs(si) < .02) g.drawImage(cara, x - w / 2, y0, w, h);
    else {
      const n = 26, f = 2.6; const px = q => { const X = (q - .5) * w * co, Z = (q - .5) * si * (co >= 0 ? 1 : 1); const k = f / (f + Z); return [X * k, k]; };
      if (Math.abs(co) < .5) { const e = h * .035 * Math.abs(si); g.fillStyle = pal.claro; g.beginPath(); g.ellipse(x, y0 + h * .5, Math.max(e, Math.abs(w * co) / 2 + e * .4), h * .485, 0, 0, 7); g.fill(); g.fillStyle = pal.acento; g.beginPath(); g.ellipse(x, y0 + h * .5, Math.max(e * .55, Math.abs(w * co) / 2), h * .475, 0, 0, 7); g.fill(); }
      for (let i = 0; i < n; i++) { const [a, ka] = px(i / n), [b, kb] = px((i + 1) / n), k = (ka + kb) / 2, si2 = co >= 0 ? i / n : 1 - (i + 1) / n, l = Math.min(a, b), an = Math.abs(b - a); if (an < .05) continue; const hh = h * k; g.drawImage(cara, si2 * cara.width, 0, cara.width / n, cara.height, x + l - .4, y0 + (h - hh) / 2, an + .8, hh); }
    }
    if (brillo > 0 && brillo < 1) { g.save(); g.translate(x - w / 2, y0); g.scale(w / TW, h / TH); trazo(g, est.forma, 0); g.clip(); const bx = mez(-260, 460, brillo), q = g.createLinearGradient(bx, 0, bx + 150, 60); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.5, 'rgba(255,255,255,.62)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, TW, TH); g.restore(); }
  }

  /* ---------- cámara y cancha ---------- */
  const AN = 92, LA = 100, FOV = 32;
  // Vistas: de dónde parte la cámara (arquero) y dónde termina (equipo completo). m = punto que mira, d = distancia,
  // e = altura y a = giro, en grados · p < 1: se aleja antes · esc = tamaño de las tarjetas · esp = refleja la cancha
  // (desde atrás del arco) · lado = se ve desde el costado: con el equipo a la derecha va en espejo.
  const FRENTE = { m1: [0, 0, -15.8], d1: 176, e1: 34.6 }, COSTADO = { m1: [14.6, 0, 0], d1: 178, e1: 50, a0: -90, a1: -90, lado: true };
  const VISTAS = {
    clasica: { m0: [0, 5, -61], d0: 113.6, e0: 19.5, ...FRENTE },
    orbita: { m0: [0, 5, -56], d0: 104, e0: 21, a0: -62, ...FRENTE },
    vuelta: { m0: [0, 12, -40], d0: 116, e0: 31, a0: -180, ...FRENTE },
    dron: { m0: [0, 5, -52], d0: 92, e0: 24, a0: 58, m1: [2, 0, -11], d1: 182, e1: 36, a1: 30 },
    cenital: { m0: [0, 0, -47], d0: 120, e0: 52, m1: [0, 0, -14], d1: 226, e1: 60, esc: 1.32 },
    arco: { m0: [0, 3, -34], d0: 92, e0: 32, a0: 180, m1: [0, 0, 19], d1: 184, e1: 40, a1: 180, esp: true },
    cesped: { m0: [0, 9, -46], d0: 58, e0: 5, p: .5, ...FRENTE },
    lateral: { m0: [15, 0, -35], d0: 110, e0: 38, p: .4, ...COSTADO },
    cespedLateral: { m0: [0, 9, -40], d0: 60, e0: 5, p: .26, ...COSTADO }
  };
  const vista = () => VISTAS[est.vista] || VISTAS.clasica;
  function camara(u) {
    const v = vista(), s = v.lado && est.derecha ? -1 : 1, k = Math.pow(u, v.p || 1), r = Math.PI / 180;
    const f = est.mueve && est.completa ? vivo - est.completa : 0, vaiven = 10 * Math.sin(f * .5);   // final en movimiento: se mece, un poco más lejos
    const d = mez(v.d0, v.d1, k) * (1 + .07 * tr(f, 0, 3, E.suave)), e = mez(v.e0, v.e1, k) * r, a = (s * mez(v.a0 || 0, v.a1 || 0, u) + vaiven + Math.sin(vivo * .5) * .5) * r;
    const m = v.m0.map((q, i) => mez(q, v.m1[i], k) * (i ? 1 : s));
    return { fov: FOV, m, p: [m[0] + d * Math.sin(a) * Math.cos(e), m[1] + d * Math.sin(e), m[2] + d * Math.cos(a) * Math.cos(e)] };
  }
  function proyector(c) {
    const sub = (a, b) => a.map((v, i) => v - b[i]), nor = v => { const l = Math.hypot(...v); return v.map(q => q / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = nor(sub(c.m, c.p)), x = nor(cr(z, [0, 1, 0])), y = cr(x, z), f = H / 2 / Math.tan(c.fov * Math.PI / 360);
    const cam = q => { const v = sub(q, c.p); return [dt(v, x), dt(v, y), dt(v, z)]; }, pan = q => [W / 2 + q[0] / q[2] * f, H / 2 - q[1] / q[2] * f, f / q[2]];
    const pr = (X, Y, Z) => { const q = cam([X, Y, Z]); return q[2] < 2 ? null : pan(q); };
    pr.plano = pts => { const q = pts.map(cam), o = []; q.forEach((a, i) => { const b = q[(i + 1) % q.length]; if (a[2] >= 2) o.push(a); if ((a[2] >= 2) !== (b[2] >= 2)) { const k = (2 - a[2]) / (b[2] - a[2]); o.push(a.map((v, n) => mez(v, b[n], k))); } }); return o.map(pan); };   // recorta lo que queda detrás de la cámara
    return pr;
  }
  const mund = (x, y) => [(x - .5) * AN, 0, (y - .5) * LA];
  function linea(pr, pts, k, an) {
    if (k <= 0) return; const n = pts.length - 1, m = n * k; g.beginPath(); let ini = true;
    for (let i = 0; i <= Math.ceil(m); i++) { let q = pts[Math.min(i, n)]; if (i > m) { const a = pts[i - 1], b = pts[i], f = m - i + 1; q = [mez(a[0], b[0], f), mez(a[1], b[1], f)]; } const p = pr(q[0], .05, q[1]); if (!p) { ini = true; continue; } ini ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); ini = false; }
    g.lineWidth = an; g.stroke();
  }
  const seg = (a, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => [mez(a[0], b[0], i / n), mez(a[1], b[1], i / n)]);
  const poli = (...p) => p.slice(1).flatMap((q, i) => seg(p[i], q).slice(i ? 1 : 0)), arco = (cz, r, a0, a1) => Array.from({ length: 41 }, (_, i) => { const a = mez(a0, a1, i / 40); return [Math.cos(a) * r, cz + Math.sin(a) * r]; });
  const X = AN / 2, Z = LA / 2, ang = Math.acos(5.6 / 11);
  const LINEAS = [[poli([-21, -Z], [-21, -Z + 17], [21, -Z + 17], [21, -Z]), .1], [poli([-10, -Z], [-10, -Z + 6], [10, -Z + 6], [10, -Z]), .25], [arco(-Z + 11.4, 11, Math.PI / 2 + ang, Math.PI / 2 - ang), .35], [poli([0, -Z], [-X, -Z], [-X, Z], [0, Z]), .2], [poli([0, -Z], [X, -Z], [X, Z], [0, Z]), .2], [seg([-X, 0], [X, 0]), .8], [arco(0, 11.5, -Math.PI / 2, Math.PI * 1.5), .8], [poli([-21, Z], [-21, Z - 17], [21, Z - 17], [21, Z]), 2], [poli([-10, Z], [-10, Z - 6], [10, Z - 6], [10, Z]), 2.1], [arco(Z - 11.4, 11, -Math.PI / 2 - ang, -Math.PI / 2 + ang), 2.2]];
  function cancha(pr, t) {
    const t1 = P.plegar + .25, k = tr(t, t1, 1.5, E.io); if (k <= 0) return;
    const cuad = (z0, z1) => { g.beginPath(); pr.plano([[-X, 0, z0], [X, 0, z0], [X, 0, z1], [-X, 0, z1]]).forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
    const lejos = -Z, cerca = mez(-Z, Z, k); cuad(lejos, cerca);
    const q = g.createLinearGradient(0, 200, 0, H); const al = est.fondo === 'nada' ? .82 : .78; q.addColorStop(0, rgba(mezclar(pal.base, pal.medio, .55), al * .8)); q.addColorStop(1, rgba(pal.base, al + .08)); g.fillStyle = q; g.fill();
    g.fillStyle = rgba(pal.claro, .055); for (let i = 0; i < 10; i += 2) { const a = -Z + i * LA / 10; if (a >= cerca) break; cuad(a, Math.min(cerca, a + LA / 10)); g.fill(); }
    g.strokeStyle = pal.claro; g.lineJoin = 'round'; g.lineCap = 'butt'; for (const [p, d] of LINEAS) linea(pr, p, tr(t, t1 + d, 1.25, E.io), 4.2);
  }
  function escena(t) {
    const F = est.tiempos, d = est.filas.map(f => Math.max(...f.map(q => q.y))); let u = 0;
    for (let i = 1; i < 4; i++) u = mez(u, Math.pow(lim((d[i] - .05) / .86), .9) * .86, tr(t, F[i] - .5, 1.05, E.suave));
    u = mez(u, 1, tr(t, F[3] + 1.5, 1.7, E.suave));
    if (t > F[3] + 3.2) est.completa = est.completa || vivo;
    const c = camara(u), pr = proyector(c), vis = vista(), cola = []; est.zonas = [];
    if (est.fondo !== 'nada') {
      if (est3 && est3.perdido()) { est3 = null; if (pedido) estadio(...pedido); }   // el equipo quitó la memoria de video: se arma de nuevo
      if (est3) g.drawImage(est3.dibujar(c), 0, 0, W, H);
      else { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, pal.medio); q.addColorStop(1, pal.base); g.fillStyle = q; g.fillRect(0, 0, W, H); }   // sin WebGL
      const v = g.createRadialGradient(W / 2, H * .5, 420, W / 2, H * .5, 1180); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, rgba(mezclar(pal.base, '#000000', .5), .5)); g.fillStyle = v; g.fillRect(0, 0, W, H);
    }
    cancha(pr, t); const hm = 17 * mez(1.24, 1, u) * (vis.esc || 1);
    est.filas.forEach((f, i) => f.forEach((j, n) => {
      const s = F[i] + n * .1, k = lim((t - s) / 1.05); if (k <= 0 || !j.carta) return; const m = mund(vis.esp ? 1 - j.x : j.x, j.y), p = pr(m[0], 0, m[2] + 3); if (!p) return;
      const pop = lim((t - s) / .55), h = hm * p[2] * mez(.15, 1, E.reb(pop)), sube = (1 - E.sal(pop)) * -h * .35, fl = k >= 1 ? Math.sin(vivo * 1.7 + n) * h * .006 : 0;
      const cam = lim((vivo - j.cambio) / .9), a = k < 1 ? (1 - E.sal5(k)) * -Math.PI * 3 : (1 - E.sal5(cam)) * -Math.PI * 2;   // un cambio al aire: esa tarjeta da una vuelta
      est.zonas.push([p[0], p[1], h]);
      cola.push([p[2], () => {
        g.fillStyle = `rgba(0,0,0,${.42 * pop})`; g.beginPath(); g.ellipse(p[0], p[1] + h * .015, h * .3 * (.35 + .65 * Math.abs(Math.cos(a))), h * .045, 0, 0, 7); g.fill();
        carta(cam < .25 && j.antes ? j.antes : j.carta, p[0], p[1] + sube + fl, h, a, lim((t - s - .8) / .6));
      }]);
    }));
    cola.sort((a, b) => a[0] - b[0]).forEach(q => q[1]());   // primero las de más atrás
  }

  /* ---------- cortina ---------- */
  // región "a la izquierda del borde e": arco, diagonal o barras
  function region(e, i, c) {
    g.beginPath(); const s = est.cortina, cy = c.cy, al = c.h;
    if (s === 'arco') { const rr = Math.max(0, e - c.cx); if (rr > 0) { g.arc(c.cx, cy + al * .16, rr, 0, 7); if (c.k) g.rect(-3000, cy - al, 3000 + c.cx, al * 2); } }
    else if (s === 'diagonal') { const k = al * .3; g.moveTo(-3000, cy - al); g.lineTo(e + k * 2, cy - al); g.lineTo(e - k * 2, cy + al); g.lineTo(-3000, cy + al); }
    else { const n = 6, b = al / n; for (let q = 0; q < n; q++) { const d = [0, .42, .16, .6, .3, .1][q] * c.esc; g.rect(-3000, cy - al / 2 + q * b - .5, Math.max(0, 3000 + e - d), b + 1); } }
  }
  const EST = [2700, 1660, 1440, 1270];                       // borde de cada capa en reposo: acento, claro, medio, base
  function capas() { return [pal.acento, pal.claro, pal.medio, pal.base]; }
  function relleno(col, i) { if (i !== 3) return col; const q = g.createRadialGradient(760, 520, 60, 760, 520, 1250); q.addColorStop(0, mezclar(pal.base, pal.medio, .34)); q.addColorStop(1, pal.base); return q; }
  const COMP = { cx: -560, cy: H / 2, h: H, esc: 420 };
  function cubrir(t) {                                         // entrada: las capas barren la pantalla
    capas().forEach((c, i) => { const k = tr(t, i * .1, .82, E.io); if (k <= 0) return; region(mez(-700, EST[i], k), i, COMP); g.fillStyle = relleno(c, i); g.fill(); });
  }
  function descubrir(t) {                                      // salida: vuelven a barrer y dejan transparente
    [pal.acento, pal.claro, pal.medio].forEach((c, i) => { const k = tr(t, i * .09, .85, E.io); if (k <= 0) return; region(mez(-700, 2900, k), i, COMP); g.fillStyle = c; g.fill(); });
    const k = tr(t, .27, .85, E.io); if (k > 0) { g.save(); g.globalCompositeOperation = 'destination-out'; region(mez(-700, 2900, k), 3, COMP); g.fillStyle = '#000'; g.fill(); g.restore(); }
  }
  function logoAnimado(l, t, cx, cy, max, sal = 9) {
    if (!l || t <= 0) return; const s = Math.min(max / l.w, max * (l.w > l.h * 1.4 ? .7 : 1) / l.h), w = l.w * s, h = l.h * s; g.save(); g.translate(cx, cy);
    if (sal < 9 && t > sal) { const k = tr(t, sal, .4, E.ent); g.scale(1 - k * .25, 1 - k * .25); g.globalAlpha = 1 - k; }
    const deriva = 1 + Math.min(t, 6) * .012; g.scale(deriva, deriva); let sh = .75;
    if (l.capas) { firmaPVA(l, t, s, w, h); sh = 1.35; }
    else {                                                     // giro 3D con canto
      const k = tr(t, 0, 1.15, E.sal5), a = (1 - k) * -Math.PI * 3, z = mez(.12, 1, tr(t, 0, .7, E.reb)); giro(l, a, w, h, z);
    }
    destello(l, t - sh, w, h); g.restore();
  }
  function giro(l, a, w, h, z) {
    const co = Math.cos(a), si = Math.sin(a); g.save(); g.scale(z, z); const gr = Math.min(w, h) * .075, n = Math.abs(si) > .02 ? 16 : 0;
    for (let i = n; i >= 0; i--) { const d = (i / 16 - .0) * gr * si * (co >= 0 ? 1 : -1); g.save(); g.translate(d, 0); const e = Math.abs(co) < .02 ? .02 : Math.abs(co); g.scale(e, 1); g.drawImage(i ? l.canto : l.img, -w / 2, -h / 2, w, h); if (!i && Math.abs(si) > .03) { g.globalAlpha *= Math.abs(si) * .45; g.drawImage(l.canto, -w / 2, -h / 2, w, h); } g.restore(); }
    g.restore();
  }
  // animación propia de PVA: cae el punto rojo, rebota, empuja las letras y se escribe "Sport"
  function firmaPVA(l, t, s, w, h) {
    const k = l.capas, d = (im, x, y, a = 1) => { g.save(); g.globalAlpha *= a; g.drawImage(im, -w / 2 + x, -h / 2 + y, w, h); g.restore(); };
    [['a', 0], ['v', .07], ['p', .14]].forEach(([c, r]) => { const q = tr(t, .42 + r, .5, E.sal5); if (q > 0) { g.save(); g.beginPath(); g.rect(-w / 2 - 20, -h, w * .92 + 20, h * 2); g.clip(); d(k[c], (1 - q) * w * .75, 0, lim(q * 2)); g.restore(); } });
    const y = tr(t, 0, .85, E.bote), px = w * .96 - w / 2, py = h * .555 - h / 2, ap = t > .3 && t < .42 ? .7 : 1;
    g.save(); g.translate(px, py + 40 * s); g.scale(2 - ap, ap); g.translate(-px, -py - 40 * s); d(k.punto, 0, -(1 - y) * (h + 420)); g.restore();
    const q = tr(t, .95, .75, E.io); if (q > 0) { g.save(); g.beginPath(); const x = -w / 2 + w * (.17 + .64 * q); g.moveTo(-w, -h); g.lineTo(x + 40, -h); g.lineTo(x - 10, h); g.lineTo(-w, h); g.clip(); d(k.sport, 0, 0); g.restore(); }
  }
  let tmp; function destello(l, t, w, h) {
    const k = t / .75; if (k <= 0 || k >= 1) return; tmp = tmp || lienzo(1, 1); if (tmp.width !== l.img.width || tmp.height !== l.img.height) { tmp.width = l.img.width; tmp.height = l.img.height; }
    const a = tmp.getContext('2d'), A = tmp.width, B = tmp.height; a.globalCompositeOperation = 'source-over'; a.clearRect(0, 0, A, B); a.drawImage(l.img, 0, 0); a.globalCompositeOperation = 'source-in'; const x = mez(-A * .5, A * 1.2, k), q = a.createLinearGradient(x, 0, x + A * .3, B * .22); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.5, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); a.fillStyle = q; a.fillRect(0, 0, A, B); g.drawImage(tmp, -w / 2, -h / 2, w, h);
  }
  const LOGO = [690, 540], CIERRE = 3.4;
  function cortina(t, tamLogo = 760) {
    const sale = 2.15; if (t < sale + 1.2) { g.save(); cubrir(t); logoAnimado(L.cort, t - .5, ...LOGO, tamDe(L.cort, tamLogo)); if (t > sale) descubrir(t - sale); g.restore(); }
  }
  const tamDe = (l, m) => l && l.w > l.h * 1.4 ? m * 1.12 : m * .76;

  /* ---------- cabecera ---------- */
  const CAB = { x: 60, y: 40, w: 1800, h: 122 };
  function cabecera(t) {
    const k = tr(t, P.plegar, .72, E.io), x = mez(0, CAB.x, k), y = mez(0, CAB.y, k), w = mez(W, CAB.w, k), h = mez(H, CAB.h, k);
    if (k >= 1) { g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 26; g.shadowOffsetY = 8; g.fillStyle = pal.base; g.fillRect(x, y, w, h); g.restore(); }
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    const cy = y + h / 2, c = { cx: mez(COMP.cx, 1010, k), cy, h, esc: mez(COMP.esc, 90, k), k }; const lw = L.marca && L.marca.w > L.marca.h * 1.4 ? 250 : 150, B = [1860 - lw - 14, 0, 0, 0]; B[1] = B[0] - 62; B[2] = B[1] - 66; B[3] = B[2] - 78;
    g.fillStyle = pal.base; g.fillRect(x, y, w, h); capas().forEach((q, i) => { region(mez(EST[i], B[i], k), i, c); g.fillStyle = k < 1 && i === 3 ? relleno(q, i) : q; g.fill(); });
    const l = L.cort, m = L.marca || l;
    if (k < 1) logoAnimado(l, Math.min(t - .5, 9), mez(LOGO[0], 1860 - lw / 2 - 12, k), mez(LOGO[1], cy, k), mez(tamDe(l, 760), l === m ? (lw > 200 ? 196 : 108) : 108, k));
    else if (m) { const s = Math.min((lw - 40) / m.w, 100 / m.h); g.drawImage(m.img, 1860 - lw / 2 - 12 - m.w * s / 2, cy - m.h * s / 2, m.w * s, m.h * s); }
    const a = P.plegar + .55; // banderín, escudo y textos
    if (t > a) [pal.acento, pal.claro, pal.medio].forEach((q, i) => { const z = tr(t, a + i * .06, .4); g.fillStyle = q; g.fillRect(CAB.x + 12 + i * 11, CAB.y + 12 + (1 - z) * CAB.h, 11, CAB.h - 24); });
    let tx = CAB.x + 74; const e = L.equipo; if (e && t > a + .1) { const z = tr(t, a + .1, .6, E.reb), s = Math.min(104 / e.w, 104 / e.h) * z; g.drawImage(e.img, tx + 54 - e.w * s / 2, CAB.y + 61 - e.h * s / 2, e.w * s, e.h * s); tx += 132; }
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; const cl = sobre(pal.base, pal.claro, '#0b0b0d'); g.fillStyle = cl;
    const T1 = (est.titulo || '').toUpperCase(), T2 = (est.equipo || '').toUpperCase(), T3 = est.subtitulo || est.formacion || '', max = B[3] - tx - 40;
    let s = 58; const an = () => { g.font = `800 ${s}px ${FU}`; const q = g.measureText(T1 + ' ').width; g.font = `500 ${s}px ${FU}`; return [q, g.measureText(T2).width]; }; let q = an(); while (q[0] + q[1] > max && s > 26) { s--; q = an(); }
    const li = (txt, peso, tam, X0, Y0, ini) => { const z = tr(t, ini, .55, E.sal5); if (z <= 0) return; g.save(); g.beginPath(); g.rect(X0 - 4, Y0 - tam, 1400, tam * 1.28); g.clip(); g.font = `${peso} ${tam}px ${FU}`; g.fillText(txt, X0, Y0 + (1 - z) * tam * 1.3); g.restore(); };
    li(T1, 800, s, tx, CAB.y + 68, a + .15); li(T2, 500, s, tx + q[0], CAB.y + 68, a + .27); li(T3, 700, 29, tx + 2, CAB.y + 106, a + .42); g.restore();
  }


  function estadio(p, amb, texto) {
    pedido = [p, amb, texto]; if (fallas > 2) return;   // tres fallas seguidas: queda el fondo de color
    try { if (est3 && est3.perdido()) est3 = null; if (!est3) { fallas++; est3 = crearEstadio(CV.width, CV.height, mini); } est3.construir(p, amb, texto); if (!est3.perdido()) setTimeout(() => { if (est3 && !est3.perdido()) fallas = 0; }, 5000); }
    catch (e) { est3 = null; console.warn('Estadio 3D no disponible (en OBS: Ajustes → Avanzado → Aceleración por hardware de la fuente de navegador):', e); }
  }
  const fijar = (e, p, marca, cort, equipo) => { est = e; pal = p; L.marca = marca; L.cort = cort; L.equipo = equipo; };
  return {
    g, escena, cabecera, cortina, cubrir: t => { cubrir(t); logoAnimado(L.cort, t - .5, ...LOGO, tamDe(L.cort, 760)); }, hacerTarjeta, fijar, CIERRE, reloj: v => { vivo = v; },
    estadio, soltar() { if (est3) est3.soltar(); est3 = pedido = null; fallas = 0; }
  };
})();

/* --- Lo que está al aire --- */
let D = null, E0 = null, lag = 0, base = 0, atVisto = -1, llegada = { at: -1 }, visto = '', libre = 0, salta = false, cierreAt = 0, fotoPrev = null, cort = null, corre = false, turno = 0, quietoK = '';
const seg = () => performance.now() / 1000, logos = new Map();
const logo = s => { let p = logos.get(s); if (!p) { p = prepararLogo(s); logos.set(s, p); p.catch(() => logos.delete(s)); } return p; };
/** Segundo de la alineación: avanza solo y se detiene en "hasta" (0 = no se detiene). Manda OBS: las vistas del panel
 *  descuentan la demora que informó OBS (D.entrada), no la propia, y así van en el mismo segundo; si difiere en más de
 *  3 s (OBS lento o con otra hora) vale la propia. Corre con el cronómetro de la página: el reloj solo se mira al partir. */
function tiempo() {
  const l = D.entrada(); let t = D.pos + Math.max(0, base + performance.now() - (l != null && Math.abs(l - lag) < 3000 ? l : lag)) / 1000; if (D.hasta) t = Math.min(t, Math.max(D.hasta, D.pos)); return t;
}
async function armar(d) {
  try { await Promise.all([800, 700, 500].map(p => document.fonts.load(p + ' 40px Poppins', 'ÁÑ'))); } catch { /* letra de respaldo */ }
  const [marca, equipo] = await Promise.all([logo('pva'), logo(d.logo).catch(() => null)]), pal = equipo || d.colores ? paletaEquipo(equipo && await cargarImg(d.logo), d.colores) : PVA;
  const e = { key: d.key, equipo: d.nombre, titulo: 'Formación', formacion: d.esquema, vista: d.vista, derecha: d.derecha, mueve: d.mueve && !d.lite, completa: E0 && E0.key === d.key ? E0.completa : 0, zonas: [], forma: d.forma, cortina: d.cortina, fondo: d.fondo === 'camara' ? 'nada' : 'estadio', logoCortina: d.logoCortina, tiempos: d.tiempos, pal, marca, escudo: equipo, cort: d.logoCortina === 'equipo' && equipo || marca, filas: [] };
  const previos = E0 && E0.key === d.key ? E0.filas : null, pl = [d.forma, d.cortina, pal.base, pal.medio, pal.claro, pal.acento].join();
  const igual = (p, i, n) => { const a = previos && previos[i] && previos[i][n]; return a && a.k === JSON.stringify([p, pl]) ? a : null; }, fotos = new Map();
  await Promise.all(d.filas.flatMap((f, i) => f.filter((p, n) => p.foto && !igual(p, i, n))).map(async p => fotos.set(p.foto, await cargarImg(p.foto).catch(() => null))));   // sin foto (o dañada): silueta
  usar(e);   // desde aquí, sin esperas: el dibujo en curso usa los colores de su propia alineación
  e.filas = d.filas.map((f, i) => f.map((p, n) => {
    const [x, y] = PUESTOS[d.esquema][i][n], cap = /\(C\)/i.test(p.nombre), nombre = p.nombre.replace(/\s*\(C\)\s*/i, ' ').trim(), k = JSON.stringify([p, pl]), a = previos && previos[i] && previos[i][n];
    if (a && a.k === k) return Object.assign(a, { x, y });
    const j = { ...p, nombre, cap, x, y, k, cambio: -9, antes: null, carta: null };
    if (nombre) j.carta = motor.hacerTarjeta(j, fotos.get(p.foto));
    if (a && a.carta && j.carta) { j.antes = a.carta; j.cambio = seg(); }
    return j;
  }));
  if (e.fondo !== 'nada') motor.estadio(pal, d.fondo, 'PVA SPORT');
  return e;
}
const usar = e => motor.fijar(e, e.pal, e.marca, e.cort, e.escudo);
function copia() { const c = lienzo(CV.width, CV.height); c.getContext('2d').drawImage(CV, 0, 0); return c; }

function cuadro() {
  const g = motor.g, ahora = seg(), t = D && E0 ? tiempo() : 0, tc = cierreAt ? ahora - cierreAt : -1; motor.reloj(D && D.lite ? 0 : ahora);
  if (tc > motor.CIERRE) { D = E0 = null; cierreAt = 0; }
  if (cort && ahora - cort.at > motor.CIERRE) cort = null;
  if (!E0 && !cort) { corre = false; fotoPrev = null; CV.style.display = 'none'; document.body.classList.remove('a3d'); if (mini) libre = setTimeout(motor.soltar, 4000); return; }
  requestAnimationFrame(cuadro); if (mini && (salta = !salta)) return;   // vistas del panel: la mitad de los cuadros
  // modo liviano: con el equipo completo y nada moviéndose, la imagen queda quieta (no se redibuja)
  const k = D && D.lite && !cort && tc < 0 && t > D.tiempos[3] + 3.4 && !E0.filas.some(f => f.some(j => ahora - j.cambio < 1.2)) ? 'q' + E0.n : ''; if (k && k === quietoK) return; quietoK = k;
  g.setTransform(CV.width / W, 0, 0, CV.height / H, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  if (E0) {
    usar(E0);
    if (fotoPrev && t < 1.25) g.drawImage(fotoPrev, 0, 0, W, H); else fotoPrev = null;   // cambio directo de un equipo al otro
    if (t < P.plegar) { if (tc < 0) motor.cubrir(t); } else if (tc < 1) { motor.escena(t); motor.cabecera(t); }
    if (tc >= 0) { if (t < P.plegar && tc < 1) motor.cubrir(t); motor.cortina(tc); }
  }
  if (cort) { usar(cort.e); motor.cortina(ahora - cort.at); }
  // el marcador se oculta mientras la cabecera de la alineación ocupa su lugar
  document.body.classList.toggle('a3d', !!E0 && t > .7 && tc < 1);
}
function andar() { clearTimeout(libre); CV.style.display = 'block'; quietoK = ''; if (!corre) { corre = true; requestAnimationFrame(cuadro); } }

let nArmado = 0;
/** Lo que tardó en llegar (y en armarse) no se descuenta: la alineación parte desde su primer cuadro. */
function partir(d) {
  if (d.at === atVisto) return; const x = d.ahora() - d.at; atVisto = d.at; base = x - performance.now();
  lag = llegada.fresco || x < 0 ? x : 0; d.partio(lag);   // (x < 0: este equipo tiene la hora atrasada; igual parte ahora)
}
async function set(d, fresco) {
  if (!d) { turno++; if (D && E0 && !cierreAt) { cierreAt = seg(); andar(); } else if (!E0) D = null; return; }
  if (d.at !== llegada.at) llegada = { at: d.at, fresco };   // si algo cambia mientras se arma, sigue siendo la misma salida al aire
  const { at, pos, hasta, ...resto } = d, k = JSON.stringify(resto), nueva = !D || D.key !== d.key || !!cierreAt || !E0;
  const mio = ++turno;   // (lo que se estuviera armando ya no vale)
  if (!nueva && k === visto) { partir(d); D = d; andar(); return; }   // solo pausar o seguir: no hay nada que armar
  clearTimeout(libre);
  let e; try { e = await armar(d); } catch (err) { console.error('alineación 3D:', err); return; }
  if (mio !== turno) return;
  if (nueva && E0) fotoPrev = copia();
  partir(d); visto = k; e.n = ++nArmado; D = d; E0 = e; cierreAt = 0; andar();
}
async function cortina({ logo: l, colores }) {
  const x = await logo(l).catch(() => null); if (!x) return;
  const pal = l === 'pva' ? PVA : paletaEquipo(await cargarImg(l), colores);
  cort = { at: seg(), e: { cortina: D ? D.cortina : 'arco', pal, marca: x, escudo: x, cort: x } }; andar();
}
async function precargar(d) { if (!D && d.fondo !== 'camara') { const im = await cargarImg(d.logo).catch(() => null); if (!D && im) motor.estadio(paletaEquipo(im, d.colores), d.fondo, 'PVA SPORT'); } logo('pva'); }
window.A3D = { set, cortina, precargar, estado: () => ({ n: D ? D.n : 0, t: D && E0 ? +tiempo().toFixed(2) : -1, cierre: !!cierreAt, cort: !!cort, corre, tarjetas: E0 ? E0.filas.map(f => f.filter(j => j.carta).length) : [], vista: E0 ? E0.vista : '', zonas: E0 ? E0.zonas : [], fondo: E0 ? E0.fondo : '', pal: E0 ? E0.pal : null, nombres: E0 ? E0.filas.flat().map(j => j.nombre) : [], fotos: E0 ? E0.filas.flat().filter(j => j.foto).length : 0 }) };
