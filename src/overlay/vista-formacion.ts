// Vista de la formación titular.
// Todos los archivos del overlay comparten el mismo ámbito global (se cargan en orden en overlay.html).
function paintLineup(n: number) {
  const t = eqS(n), el = $('lineup'), pitch = S!.lineupMode === 'pitch';
  $('luLogo').src = teamLogo(S, L, n as Lado); $('luName').textContent = t.name;
  el.classList.toggle('pm', pitch);
  const pl = paletaEquipo(n); el.style.setProperty('--kc', pl.c); el.style.setProperty('--kac', pl.ac);   // círculos con los colores del equipo
  const X = xiLines(t);
  const flat = XI_KEYS.flatMap(k => X[k].filter(p => p.name).map(p => Object.assign({ pos: XI_POS[k] }, p)));
  $('luList').innerHTML = flat.map((p, i) => `<div class="pl" style="animation-delay:${.35 + i * .06}s"><div class="n">${esc(p.num)}</div><span>${esc(p.name)}</span><div class="ps">${esc(p.pos)}</div></div>`).join('')
    || '<div class="pl"><span>Define el once titular en el panel</span></div>';
  if (pitch) {
    $('luForm').textContent = t.formation;
    const g = document.querySelector<ElementoUI>('#luPitch .stripes');
    if (!g!.childElementCount) g!.innerHTML = Array.from({ length: 10 }, (_, i) => `<rect class="${i % 2 ? 'g2' : 'g1'}" x="0" y="${i * 78}" width="1040" height="78" fill="${i % 2 ? '#2f8a3c' : '#38994a'}"/>`).join('');
    const rows = [X.fwd, X.mid, X.def, X.gk], Y = [16, 39, 63, 84];   // % de alto: delanteros, medios, defensas, arquero
    let k = 0;
    $('luPks').innerHTML = rows.map((ln, ri) => ln.map((p, i) => {
      const sp = 94 / (ln.length + 1), x = 3 + sp * (i + 1), edge = ln.length >= 4 && (i === 0 || i === ln.length - 1) && ri < 3 ? -3 : 0, mw = Math.min(230, Math.round(1040 * sp / 100) - 14);
      return `<div class="pk${ri === 3 ? ' gk' : ''}${p.name ? '' : ' vac'}" style="left:${x}%;top:${Y[ri] + edge}%;margin-top:-37px;animation-delay:${.4 + (k++) * .05}s"><div class="sh">${esc(p.num)}</div>${p.name ? `<div class="nm" style="max-width:${mw}px">${esc(p.name)}</div>` : ''}</div>`;
    }).join('')).join('');
  }
  fotoLineup();
  const subs = (t.subs || []).filter(p => p.name);
  $('luSubs').innerHTML = subs.length ? '<b>SUPLENTES</b>' + subs.map(p => esc((p.num ? p.num + ' ' : '') + p.name)).join(' · ') : '';
}
// Foto de jugador al costado (la imagen ya viene armada desde el panel: L['fj' + n], su diseño en L['fjd' + n]).
// La tarjeta se corre al otro lado para no taparse; la foto entra y sale con la formación.
let fjVisto = false;
function fotoLineup() {
  if (!S) return;
  // con jugador 3D (a la derecha) no va la foto: la tarjeta se corre a la izquierda
  const lu = S.show.lineup || 0, j = lu && !S.show.holo ? j3dDe(lu) : '', u = lu && !j ? urlSegura(L['fj' + lu]) : '', d = u ? String(L['fjd' + lu] || 1) : '', el = $('luFj'), im = el.querySelector('img')!;
  if (u) { el.dataset.d = d; if (im.getAttribute('src') !== u) im.src = u; }
  const lc = $('lineup').classList; lc.toggle('fjI', !!u && d !== '2'); lc.toggle('fjD', d === '2' || !!j);
  toggle(el, !!u, fjVisto); fjVisto = !!u;
}
