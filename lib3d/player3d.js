// Jugador 3D (Mixamo) junto al holograma. Se carga solo cuando se usa.
// Pelota dibujada aquí: llega con un pase, se conduce (física simple con los pies) y hace dominadas.
// API: P3D.set({ team, key, col: { cam, det, sho, med } (cada prenda: { c color, c2 2.º color, g degradado, a ángulo }; det = cuello y puños), crest, side, modo, lite, verde })  ·  team 0 = ocultar
// modo: 'ciclo' (holograma: recepción → dominadas → celebración), 'celebra' (brazos arriba) o 'domina' (dominadas sin parar).
// key: si cambia (otro equipo, otro lugar u otra pose), sale y vuelve a entrar.
import * as THREE from './three.module.min.js';
import { GLTFLoader } from './GLTFLoader.js';

const W = 560, H = 800;              // tamaño del recuadro en el lienzo 1920×1080
const SIDE_X = { left: 1110, center: 1460, right: 250, formacion: 1300 };   // según la posición del holograma (el jugador va en el espacio libre); en la formación, a la derecha

const cv = document.createElement('canvas');
cv.id = 'p3d';
Object.assign(cv.style, { position: 'absolute', top: '200px', width: W + 'px', height: H + 'px', pointerEvents: 'none', display: 'none', zIndex: 2 });
document.body.appendChild(cv);

window.P3D_STATUS = 'cargando';
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
catch (e) { cv.remove(); throw new Error('sin WebGL: activa la aceleración por hardware del navegador (en OBS: Ajustes → Avanzado → Aceleración por hardware de la fuente de navegador)'); }
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.localClippingEnabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(26, W / H, .1, 60);
camera.position.set(6.1 * Math.sin(.32), 1.25, 6.1 * Math.cos(.32)); camera.lookAt(0, 1.02, 0);

scene.add(new THREE.HemisphereLight(0xeef3ff, 0x34503a, 1.4));
const key = new THREE.DirectionalLight(0xffffff, 2.8); key.position.set(2.5, 5.5, 4);
key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 4; key.shadow.bias = -0.0003;
Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 2.6, bottom: -.4, near: 1, far: 14 }); scene.add(key);
const rim = new THREE.DirectionalLight(0x9eeaff, 2.6); rim.position.set(-3, 3.2, -4); scene.add(rim);   // contraluz cian, como el holograma
const rim2 = new THREE.DirectionalLight(0xfff1c8, 1.0); rim2.position.set(4, 1.5, -3); scene.add(rim2);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: .38 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);
// prendas: color o degradado propio, medido sobre su forma en reposo (centro y tamaño en cm; las medias, igual en cada pierna)
const PRENDAS = { Shirt: ['cam', 0, 121.5, 40, 63, 0], Shorts: ['sho', 0, 77, 39, 40, 0], Socks: ['med', 14.5, 21.5, 11, 33, 1] };
const U = {}, uDet = { value: new THREE.Color(0xffffff) };

const root = new THREE.Group(); scene.add(root);
const mats = {};
let gltf;
try { gltf = await new GLTFLoader().loadAsync(new URL('./jugador.glb', import.meta.url).href); }
catch (e) { cv.remove(); throw new Error('no se pudo descargar el modelo 3D (lib3d/jugador.glb): ' + (e.message || e)); }
// Texturas que el navegador no pudo leer (el de OBS a veces falla con createImageBitmap y la piel queda gris):
// se vuelven a leer como imagen común, con los mismos ajustes que usa el cargador.
let texRecuperadas = 0;
{
  const P = gltf.parser, J = P.json, porNombre = new Map();
  gltf.scene.traverse(o => { if (o.isMesh && o.material) porNombre.set(o.material.name, [...(porNombre.get(o.material.name) || []), o.material]); });
  const leer = async (ti, srgb) => {
    const im = J.images[J.textures[ti].source], bv = await P.getDependency('bufferView', im.bufferView);
    const url = URL.createObjectURL(new Blob([bv], { type: im.mimeType || 'image/png' }));
    try { const t = await new THREE.TextureLoader().loadAsync(url); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
    finally { URL.revokeObjectURL(url); }
  };
  for (const d of J.materials || []) for (const m of porNombre.get(d.name) || []) {
    const b = d.pbrMetallicRoughness && d.pbrMetallicRoughness.baseColorTexture;
    try {
      if (b && !m.map) { m.map = await leer(b.index, true); m.needsUpdate = true; texRecuperadas++; }
      if (d.normalTexture && !m.normalMap) { m.normalMap = await leer(d.normalTexture.index, false); m.needsUpdate = true; texRecuperadas++; }
    } catch (e) { console.warn('Jugador 3D: textura sin leer', d.name, e); }
  }
}
const model = gltf.scene; model.scale.setScalar(.01); root.add(model);
model.traverse(o => {
  if (!o.isMesh) return;
  o.castShadow = true; o.frustumCulled = false;
  const m = o.material.clone(); m.clippingPlanes = [clip];
  if (/Hair|Eyelash/.test(o.name)) { m.transparent = false; m.alphaTest = .5; m.side = THREE.DoubleSide; }
  o.material = m;
  const pr = Object.keys(PRENDAS).find(k => o.name.includes(k));
  if (pr) {
    const [k, cx, cy, rx, ry, ab] = PRENDAS[pr], V2 = (x, y) => ({ value: new THREE.Vector2(x, y) });
    const u = U[k] = { uC2: { value: new THREE.Color(0xffffff) }, uG: { value: 0 }, uDir: V2(0, -1), uCen: V2(cx, cy), uRan: V2(rx, ry), uAbs: { value: ab }, uConDet: { value: k === 'cam' ? 1 : 0 }, uDet };
    mats[k] = m;
    m.onBeforeCompile = sh => {   // color o degradado hacia el 2.º color; la camiseta, además, cuello y puños con el color de detalles
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying vec3 vBind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
      sh.fragmentShader = 'varying vec3 vBind;\nuniform vec3 uC2, uDet;\nuniform float uG, uAbs, uConDet;\nuniform vec2 uDir, uCen, uRan;\n' + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );',
        `vec2 q = vec2(mix(vBind.x, abs(vBind.x), uAbs), vBind.y) - uCen;
         float t = clamp(dot(q, uDir) / (uRan.y * abs(uDir.y) + uRan.x * abs(uDir.x)) + 0.5, 0.0, 1.0);
         float det = uConDet * max(smoothstep(149.0, 150.5, vBind.y) * (1.0 - smoothstep(10.0, 12.0, abs(vBind.x))), smoothstep(66.5, 67.5, abs(vBind.x)));
         vec3 gc = pow(mix(pow(diffuse, vec3(0.4545)), pow(uC2, vec3(0.4545)), uG * t), vec3(2.2));   // mezcla como la ve el ojo
         vec4 diffuseColor = vec4( mix(gc, uDet, det), opacity );`);
    };
  }
});
// escudo sobre el pecho, pegado al hueso del torso
model.updateMatrixWorld(true);
let spine; model.traverse(o => { if (!spine && o.isBone && /Spine2$/.test(o.name)) spine = o; });
const crestMat = new THREE.MeshStandardMaterial({ transparent: true, alphaTest: .3, roughness: .6, clippingPlanes: [clip], polygonOffset: true, polygonOffsetFactor: -2 });
const crest = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), crestMat);
if (spine) {
  spine.add(crest); crest.position.copy(spine.worldToLocal(new THREE.Vector3(.118, 1.405, .146)));
  crest.quaternion.copy(spine.getWorldQuaternion(new THREE.Quaternion()).invert());
  crest.scale.setScalar(1 / spine.getWorldScale(new THREE.Vector3()).x * .01);
}
const texL = new THREE.TextureLoader();
let crestSrc = '';
const HEX = /^#[0-9a-f]{6}$/i, hex = (c, def) => HEX.test(c || '') ? c : def;
function prenda(k, p, def) {
  const m = mats[k], u = U[k]; if (!m) return;
  const c = hex(p && p.c, def), a = (+(p && p.a) || 0) * Math.PI / 180;
  m.color.set(c); u.uC2.value.set(hex(p && p.c2, c)); u.uG.value = p && p.g ? 1 : 0; u.uDir.value.set(Math.sin(a), -Math.cos(a));
}
/** Ángulo del degradado de una prenda (−1 = sin degradado). */
const ang = k => U[k] && U[k].uG.value ? Math.round(Math.atan2(U[k].uDir.value.x, -U[k].uDir.value.y) * 180 / Math.PI + 360) % 360 : -1;
const hexDe = m => m ? '#' + m.color.getHexString() : '';
function applyKit(col, src) {
  const c = col || {};
  uDet.value.set(hex(c.det, '#FFFFFF'));
  prenda('cam', c.cam, '#1E4FB8'); prenda('sho', c.sho, '#' + mats.cam.color.clone().multiplyScalar(.3).getHexString()); prenda('med', c.med, hexDe(mats.sho));
  if (src && src !== crestSrc) { crestSrc = src; texL.load(src, t => { t.colorSpace = THREE.SRGBColorSpace; crestMat.map = t; crestMat.needsUpdate = true; crest.visible = true; }, undefined, () => { crest.visible = false; }); }
  crest.visible = !!src && !!crestMat.map;
}

// animaciones: espera (Offensive Idle) y, cada pocos segundos, recepción → dominadas → celebración
const mixer = new THREE.AnimationMixer(model), acts = {};
for (const c of gltf.animations) acts[c.name] = mixer.clipAction(c);
const SEQ = ['receive', 'kick', 'victory'], KICKS = 3;
let cur = 'idle', T = 0, paso = 0, nextAt = 2.8, pend = null, modo = 'ciclo';
function go(name, fade = .5) {
  const a = acts[name], b = acts[cur];
  a.reset(); a.setLoop(THREE.LoopRepeat, name === 'idle' || (name === 'kick' && modo === 'domina') ? Infinity : name === 'kick' ? KICKS : 1); a.clampWhenFinished = true; a.play();
  if (b && b !== a) a.crossFadeFrom(b, fade, true);
  cur = name;
}
mixer.addEventListener('finished', () => { if (cur !== 'idle') { go('idle', .5); nextAt = T + (modo === 'celebra' ? 1.2 : 3.5); } });

// pelota: dibujada aquí (sin archivos), en el espacio del modelo (cm)
const R = 11, G = 980, v3 = () => new THREE.Vector3();
const ball = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d'); x.fillStyle = '#f4f4f4'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#151515';
  const f = (1 + Math.sqrt(5)) / 2;
  for (const [a, b, d] of [[0, 1, f], [0, -1, f], [0, 1, -f], [0, -1, -f], [1, f, 0], [-1, f, 0], [1, -f, 0], [-1, -f, 0], [f, 0, 1], [-f, 0, 1], [f, 0, -1], [-f, 0, -1]]) {
    const n = Math.hypot(a, b, d), lat = Math.asin(b / n), lon = Math.atan2(a, d);
    for (const off of [-2 * Math.PI, 0, 2 * Math.PI]) {   // pentágonos (también al cruzar el borde de la textura)
      const cx = (lon + off + Math.PI) / (2 * Math.PI) * 512, cy = (Math.PI / 2 - lat) / Math.PI * 256, rx = 26 / Math.max(.25, Math.cos(lat)), ry = 26;
      x.beginPath(); for (let i = 0; i < 5; i++) { const t = i * 2 * Math.PI / 5 - Math.PI / 2; x.lineTo(cx + rx * Math.cos(t), cy + ry * Math.sin(t)); } x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), new THREE.MeshStandardMaterial({ map: t, roughness: .45, clippingPlanes: [clip] }));
  m.castShadow = true; m.frustumCulled = false; m.visible = false; model.add(m); return m;
})();
const B = { st: 'off', p: v3(), v: v3(), t0: 0, a: v3(), b: v3(), rep: 0, kt: 0 };
const bone = re => { let r; model.traverse(o => { if (!r && o.isBone && re.test(o.name)) r = o; }); return r; };
const hips = bone(/Hips$/), toeL = bone(/LeftToeBase$/);
const SEGS = ['Left', 'Right'].flatMap(l => [[l + 'Leg$', l + 'Foot$', 6], [l + 'Foot$', l + 'ToeBase$', 5], [l + 'ToeBase$', l + 'Toe_End$', 4]])
  .map(([a, b, r]) => ({ a: bone(new RegExp(a)), b: bone(new RegExp(b)), r, pa: v3(), pb: v3(), va: v3(), vb: v3() })).filter(s => s.a && s.b);
const pos = (o, out) => model.worldToLocal(o.getWorldPosition(out));
const ON = new THREE.Vector3(0, 14, 3);   // pelota sobre el empeine
// puntos clave de cada animación (se miden una vez, al cargar)
function medir(name, ts) {
  const a = acts[name]; a.reset().play(); const out = ts.map(t => { mixer.setTime(t); model.updateMatrixWorld(true); return pos(toeL, v3()).add(ON); });
  a.stop(); return out;
}
const [K05, K07, K113, K12, K127] = medir('kick', [.533, .7, 1.133, 1.2, 1.267]);
const [RC] = medir('receive', [.333]);
const K0 = new THREE.Vector3(K05.x, R, K05.z);
const G127 = new THREE.Vector3(K127.x, R, K127.z + 8);
mixer.setTime(0); acts.idle.play();

const lerpV = (out, a, b, k) => out.copy(a).lerp(b, k), ss = k => k * k * (3 - 2 * k);
function vuelo(out, a, b, t0, t1, t) { const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))); lerpV(out, a, b, u); out.y += G / 2 * (t - t0) * (t1 - t); return out; }
function lanzar(st, desde, hasta, dur) { B.st = st; B.a.copy(desde); B.b.copy(hasta); B.t0 = T; B.kt = dur; B.p.copy(desde); ball.visible = true; }
const tmp = v3(), q = v3(), n = v3(), prev = v3();
const segsAhora = () => { for (const s of SEGS) { pos(s.a, s.pa); pos(s.b, s.pb); s.va.set(0, 0, 0); s.vb.set(0, 0, 0); } };
function fisica(dt, libre) {
  for (const s of SEGS) { pos(s.a, tmp); s.va.subVectors(tmp, s.pa).divideScalar(dt || 1); s.pa.copy(tmp); pos(s.b, tmp); s.vb.subVectors(tmp, s.pb).divideScalar(dt || 1); s.pb.copy(tmp); }
  const h = dt / 4;
  for (let i = 0; i < 4; i++) {
    B.v.y -= G * h; B.p.addScaledVector(B.v, h);
    for (const s of SEGS) {   // pies y canillas empujan la pelota
      n.subVectors(s.pb, s.pa); const L2 = n.lengthSq(); const k = L2 ? Math.min(1, Math.max(0, tmp.subVectors(B.p, s.pa).dot(n) / L2)) : 0;
      q.copy(s.pa).addScaledVector(n, k); n.subVectors(B.p, q); const d = n.length(), m = R + s.r;
      if (d < m && d > 1e-4) {
        n.divideScalar(d); B.p.copy(q).addScaledVector(n, m);
        const rel = tmp.copy(B.v).sub(lerpV(q, s.va, s.vb, k)).dot(n); if (rel < 0) B.v.addScaledVector(n, -1.3 * rel);
      }
    }
    if (B.p.y < R) { B.p.y = R; B.v.y = B.v.y < -60 ? -B.v.y * .35 : 0; }
    if (B.p.y <= R + .5) { const f = Math.exp(-2.2 * h); B.v.x *= f; B.v.z *= f; }
    if (!libre) {   // no se aleja del jugador (como al conducirla)
      pos(hips, tmp); tmp.y = B.p.y; n.subVectors(tmp, B.p); const d = n.length();
      if (d > 45) B.v.addScaledVector(n.divideScalar(d), 900 * h * (d - 45) / 30);
    }
    const sp = B.v.length(); if (sp > 900) B.v.multiplyScalar(900 / sp);
  }
}
function pelota(dt) {
  if (B.st === 'off') return;
  prev.copy(B.p); let t;
  model.updateMatrixWorld(true);
  if (B.st === 'pase') {   // llega por el aire desde fuera de cuadro hasta el empeine izquierdo
    vuelo(B.p, B.a, B.b, B.t0, B.t0 + B.kt, T);
    if (T >= B.t0 + B.kt) { B.st = 'pie'; B.v.set(0, 0, 0); segsAhora(); }
  } else if (B.st === 'kick' && cur === 'kick') {
    t = acts.kick.time; if (t < B.kt - .5) B.rep++; B.kt = t;
    if (t < .533) lerpV(B.p, B.a, K0, ss(t / .533));
    else if (t < .7) pos(toeL, B.p).add(ON);
    else if (B.rep >= KICKS - 1 && modo !== 'domina') { B.st = 'lejos'; B.v.set(260, 520, 430); B.t0 = T; segsAhora(); }   // la última la manda fuera de cuadro
    else if (t < 1.133) vuelo(B.p, K07, K113, .7, 1.133, t);
    else if (t < 1.2) pos(toeL, B.p).add(ON);
    else if (t < 1.267) { const u = (t - 1.2) / .067; lerpV(B.p, K12, G127, u); B.p.y = K12.y + (R - K12.y) * u * u; }
    else lerpV(B.p, G127, K0, ss((t - 1.267) / .066));
  } else {
    if (B.st === 'kick') { B.st = 'pie'; segsAhora(); }
    fisica(dt, B.st === 'lejos');
    if (B.st === 'lejos' && T - B.t0 > 1.6) { B.st = 'off'; ball.visible = false; return; }
  }
  if (B.st !== 'pie' && B.st !== 'lejos') B.v.subVectors(B.p, prev).divideScalar(dt || 1);
  ball.position.copy(B.p);
  const vx = B.p.x - prev.x, vz = B.p.z - prev.z, d = Math.hypot(vx, vz);   // gira al rodar
  if (d > 1e-3) ball.rotateOnWorldAxis(n.set(vz / d, 0, -vx / d), d / R);
}
function siguiente() {
  if (modo === 'celebra') { go('victory', .5); nextAt = Infinity; return; }   // solo la celebración, una y otra vez
  const name = modo === 'domina' && paso > 1 ? 'kick' : SEQ[paso++ % SEQ.length];
  if (name === 'receive') { pos(hips, tmp); lanzar('pase', q.set(tmp.x - 330, 150, tmp.z + 190), RC, .63); pend = { at: T + .3, name }; nextAt = Infinity; return; }
  if (name === 'kick') { if (B.st === 'off') return siguiente(); B.st = 'kick'; B.a.copy(B.p); B.rep = 0; B.kt = 0; }
  go(name, .5); nextAt = Infinity;
}

// entrada: portal de luz cian (se materializa de abajo hacia arriba); la salida es la misma en reversa
const ring = new THREE.Mesh(new THREE.RingGeometry(.32, .46, 64), new THREE.MeshBasicMaterial({ color: 0x5fe3ff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
ring.rotation.x = -Math.PI / 2; ring.position.y = .005; scene.add(ring);
const scan = new THREE.Mesh(new THREE.CircleGeometry(.42, 64), new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
scan.rotation.x = -Math.PI / 2; scene.add(scan);
const easeOut = k => 1 - Math.pow(1 - k, 3), easeInOut = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
let prog = 0, dir = 0, delay = 0, shadowOn = true;
const DUR = 1.3;
function applyFx(p) {
  root.visible = p > .001;
  const k = easeInOut(p); clip.constant = p >= 1 ? 99 : -.02 + k * 2.45;
  const g = Math.sin(Math.PI * Math.min(1, p * 1.05));
  ring.material.opacity = .95 * g; ring.scale.setScalar(.6 + .9 * easeOut(Math.min(1, p * 1.6)));
  scan.position.y = clip.constant; scan.material.opacity = p < .995 ? .45 * g : 0;
  ground.material.opacity = shadowOn ? .38 * k : 0;
}

// estado deseado (lo fija el overlay) y estado mostrado
let want = { team: 0 }, shown = { team: 0 }, running = false, last = 0;
function startLoop() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
function loop(now) {
  const real = Math.min(.25, (now - last) / 1000), dt = Math.min(.05, real); last = now; T += dt;
  if (delay > 0) delay -= real;
  else if (dir) {
    prog += dir * real / DUR;   // la entrada/salida dura siempre lo mismo, aunque el PC vaya lento
    if (prog >= 1) { prog = 1; dir = 0; }
    if (prog <= 0) { prog = 0; dir = 0; shown = { team: 0 }; reconcile(); }
  }
  if (cur === 'idle' && T > nextAt && prog === 1 && !pend) siguiente();
  if (pend && T >= pend.at) { go(pend.name, .35); pend = null; }
  mixer.update(dt); pelota(dt); applyFx(prog);
  renderer.render(scene, camera);
  if (prog === 0 && !dir && !shown.team) { running = false; cv.style.display = 'none'; return; }   // oculto: sin gastar GPU
  requestAnimationFrame(loop);
}
function reconcile() {
  const w = want;
  const k = w.team ? String(w.key ?? w.team) : '';
  if (shown.team && (!w.team || k !== shown.key)) { dir = -1; startLoop(); return; }   // primero sale (los colores cambian en el lugar)
  if (!shown.team && w.team) {
    modo = w.modo || 'ciclo'; applyKit(w.col, w.crest); place(w);
    shown = { team: w.team, key: k }; prog = 0; dir = 1; delay = w.delay || 0; T = 0; nextAt = modo === 'ciclo' ? 2.8 : 1.4; paso = 0; pend = null; B.st = 'off'; ball.visible = false; go('idle', 0);
    cv.style.display = 'block'; startLoop(); return;
  }
  if (shown.team && k === shown.key) { applyKit(w.col, w.crest); place(w); if (prog < 1 && dir <= 0) { dir = 1; startLoop(); } }
}
function place(w) {
  cv.style.left = (SIDE_X[w.side] ?? SIDE_X.left) + 'px';
  const lite = !!w.lite;
  shadowOn = !w.verde;
  renderer.shadowMap.enabled = !lite;
  key.castShadow = !lite; ball.castShadow = !lite;
  const dpr = lite ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  if (renderer.getPixelRatio() !== dpr || cv.width !== Math.round(W * dpr)) { renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); }
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);

const pielMat = () => { let m = null; model.traverse(o => { if (!m && o.isMesh && /body/i.test(o.material.name)) m = o.material; }); return m; };
export const P3D = {
  set(w) { want = { ...w }; reconcile(); },
  /** Salta a una jugada ('receive' | 'kick' | 'victory') sin esperar la secuencia (pruebas). */
  jugar(name) {
    if (!shown.team || prog < 1 || SEQ.indexOf(name) < 0) return false;
    if (name === 'kick' && B.st === 'off') { B.p.copy(K0); B.v.set(0, 0, 0); B.st = 'pie'; ball.visible = true; segsAhora(); }
    pend = null; paso = SEQ.indexOf(name); siguiente(); return true;
  },
  state: () => ({ piel: !!(model.getObjectByName && pielMat() && pielMat().map), texRecuperadas, shown: shown.team, prog, dir, anim: cur, ball: B.st, left: cv.style.left, display: cv.style.display, crest: crest.visible, shirt: hexDe(mats.cam), det: '#' + uDet.value.getHexString(), shorts: hexDe(mats.sho), socks: hexDe(mats.med), grad: ang('cam'), gsho: ang('sho'), gmed: ang('med'), c2: Object.fromEntries(Object.keys(U).map(k => [k, '#' + U[k].uC2.value.getHexString()])) })
};
window.P3D = P3D;
window.P3D_STATUS = 'listo';
