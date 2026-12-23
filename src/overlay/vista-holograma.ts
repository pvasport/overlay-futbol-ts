// Vista del holograma "Camino a la gloria" y jugador 3D.
// Todos los archivos del overlay comparten el mismo ámbito global (se cargan en orden en overlay.html).
// ---------- holograma ----------
const VERDE = new URLSearchParams(location.search).get('fondo') === 'verde';
if (VERDE) document.body.classList.add('verde');
let hgTeam = 0, hgTimer: ReturnType<typeof setTimeout> | undefined;
function fillHolo(n: number) {
  requestAnimationFrame(() => {   // si no cabe en pantalla, se compacta
    const el = $('hg'), pn = el.querySelector<ElementoUI>('.hg-panel'); if (!pn) return;
    const rw = $('hgRows'); rw.style.zoom = '';
    el.classList.remove('tight'); if (pn.offsetHeight > 860) el.classList.add('tight');
    if (pn.offsetHeight > 860) { const h = rw.offsetHeight, z = Math.max(.55, (h - (pn.offsetHeight - 860)) / h); rw.style.zoom = z.toFixed(3); }   // muchas rondas: se achica para caber
    pn.style.setProperty('--ph', pn.offsetHeight + 'px');
  });
  const t = eqS(n), H = t.holo || { path: [], scorers: [], staff: [] };
  $('hgLogo').src = teamLogo(S, L, n as Lado); $('hgName').textContent = t.name;
  $('hgSub').textContent = [S!.introTitle, S!.introSub].filter(Boolean).join(' · ');
  // filas en el orden elegido en el panel (Pre-partido → Holograma → Orden de las filas); las apagadas no se muestran
  const rows = (H.path || []).filter(r => (r.rival || '').trim() || r.gf !== '' || r.gc !== '');
  const sc = (H.scorers || []).filter(x => (x.name || '').trim()).slice(0, 5);
  const sf = (H.staff || []).filter(x => (x.name || '').trim());
  let d = 1.45;
  const SEC = {
    path: () => `<div class="hg-h">CAMINO A LA FINAL</div><div class="hg-path" id="hgPath">${rows.length ? rows.map((r, i) => {
      const pen = (r.pen || '').trim();
      return `<div class="hg-rw hg-rev" style="animation-delay:${(d + .1 + i * .15).toFixed(2)}s"><div class="hg-rd">${esc(r.round || '')}</div><div class="hg-rv">${esc((r.rival || '').toLocaleUpperCase('es-CL'))}</div><div class="hg-sc">${esc(r.gf === '' ? '-' : r.gf)} - ${esc(r.gc === '' ? '-' : r.gc)}</div><div class="hg-rs ${pen ? 'pen' : ''}">${pen ? 'PEN ' + esc(pen) : 'GANÓ'}</div></div>`;
    }).join('') : '<div class="hg-empty">Carga los resultados en el panel (sección Holograma)</div>'}</div>`,
    scorers: () => `<div class="hg-h">GOLEADORES</div><div class="hg-grid" id="hgScorers">${sc.length ? sc.map(x => `<div class="hg-li">⚽ <span class="nm">${esc(x.name.toLocaleUpperCase('es-CL'))}</span><span class="v">${esc(x.goals || 0)} ${Number(x.goals) === 1 ? 'GOL' : 'GOLES'}</span></div>`).join('') : '<div class="hg-empty">Sin goleadores cargados</div>'}</div>`,
    staff: () => `<div class="hg-h">CUERPO TÉCNICO</div><div class="hg-grid" id="hgStaff">${sf.length ? sf.map(x => `<div class="hg-li st"><span class="rl">${esc((x.role || '').toLocaleUpperCase('es-CL'))}</span><span class="nm">${esc(x.name.toLocaleUpperCase('es-CL'))}</span></div>`).join('') : '<div class="hg-empty">Sin cuerpo técnico cargado</div>'}</div>`
  };
  $('hgRows').innerHTML = holoRows(S).filter(r => r.on).map(r => {
    const h = `<div class="hg-sec hg-rev" data-row="${r.k}" style="animation-delay:${d.toFixed(2)}s">${SEC[r.k]()}</div>`;
    d += r.k === 'path' ? .3 + rows.length * .15 : .35; return h;
  }).join('');
}
// ---------- jugador 3D junto al holograma (módulo aparte, se carga solo al usarlo) ----------
let p3dW: { team: number; [k: string]: unknown } = { team: 0 }, p3dLoad: Promise<unknown> | null = null;
/** Colores sacados de cada logo (por logo), para lo que el equipo no definió. */
const p3dLogo = new Map<string, readonly [string, string]>();
/** Pose del jugador 3D en la formación de un equipo ('' = sin jugador): se elige en Formaciones, por equipo. */
function j3dDe(n: number): string { try { const v = (JSON.parse(String(L['cam:' + claveEquipo(eqS(n).name)] || '{}')) || {}).j3d; return v === 'celebra' || v === 'domina' ? v : ''; } catch { return ''; } }
function syncPlayer() {
  // uno a la vez: el del holograma (su ciclo) o, si no hay holograma, el de la formación (celebrando o dominando)
  const h = S!.show.holo || 0, hOn = !!h && S!.holoPlayer !== false, lu = hOn ? 0 : S!.show.lineup || 0, modo = lu ? j3dDe(lu) : '';
  const n = hOn ? h : modo ? lu : 0;
  if (n) {
    const x = colores3dDe(L, eqS(n).name), cr = teamLogo(S, L, n as Lado), a = p3dLogo.get(cr), side = hOn ? S!.holoPos || 'left' : 'formacion';
    if (!a && !(x.cam.c && x.det)) coloresDelLogo(cr).then(v => { p3dLogo.set(cr, v); if (S) syncPlayer(); });
    p3dW = { team: n, key: [n, side, modo || 'ciclo'].join('|'), modo: modo || 'ciclo', col: colores3dFinales(x, a || ['', '']), crest: cr, side, lite: !!S!.lite, verde: VERDE, delay: .55 };
  } else p3dW = { team: 0 };
  if (window.P3D) { window.P3D.set(p3dW); return; }
  if ((S!.holoPlayer === false && !n) || p3dLoad) return;
  if (n) loadPlayer();
  else if (!p3dPre) p3dPre = setTimeout(loadPlayer, 4000);   // precarga en segundo plano: listo antes de mostrar el holograma
}
let p3dPre = 0;
function loadPlayer() {
  if (p3dLoad || window.P3D) return;
  window.P3D_STATUS = 'cargando';
  p3dLoad = import(new URL('lib3d/player3d.js?v=' + STATE_VERSION, document.baseURI).href)   // ruta desde la página (el script vive en js/)
    .then(() => window.P3D && window.P3D.set(p3dW))
    .catch(e => { window.P3D_STATUS = 'error: ' + (e && e.message || e); console.warn('Jugador 3D no disponible:', e); });
}
function renderHolo(P: Estado | null) {
  const el = $('hg'), n = S!.show.holo || 0, pn = P ? (P.show.holo || 0) : 0;
  ['left', 'center', 'right'].forEach(k => el.classList.toggle('pos-' + k, (S!.holoPos || 'left') === k)); el.classList.toggle('solid', VERDE || S!.holoStyle === 'solid'); el.classList.toggle('glass', !(VERDE || S!.holoStyle === 'solid'));
  const enter = (k: number) => { clearTimeout(hgTimer); hgTeam = k; fillHolo(k); el.classList.remove('hidden', 'off', 'on', 'settled'); void el.offsetWidth; el.classList.add('on'); hgTimer = setTimeout(() => el.classList.add('settled'), 3000); };
  const leave = (then?: () => void) => { clearTimeout(hgTimer); el.classList.remove('on', 'settled'); void el.offsetWidth; el.classList.add('off'); hgTimer = setTimeout(() => { if (then) then(); else { el.classList.add('hidden'); el.classList.remove('off'); hgTeam = 0; } }, 1250); };
  if (n && !pn) enter(n);
  else if (!n && pn) leave();
  else if (n && pn && n !== pn) leave(() => enter(n));
  else if (n && n === hgTeam) fillHolo(n);            // datos editados mientras se muestra
}
