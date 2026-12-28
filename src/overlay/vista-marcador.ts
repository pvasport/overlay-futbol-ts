// Vista del marcador: dibujo general (render), tarjetas, penales y goles.
// Todos los archivos del overlay comparten el mismo ámbito global (se cargan en orden en overlay.html).
let lineupPal = '';   // colores con que se pintó la formación (si cambian, se repinta)
function render(fresh?: boolean) {
  const P = prev;
  const safe = (f: () => void) => { try { f(); } catch (e) { console.error('overlay:', e); } };
  safe(() => document.body.classList.toggle('lite', !!S!.lite));
  safe(() => { const b = document.body.classList, z = ['s','m','l'].includes(S!.bugSize) ? S!.bugSize : 'm', f = ['classic','pill','angular'].includes(S!.bugShape) ? S!.bugShape : 'classic';
    ['s','m','l'].forEach(k => b.toggle('bug-' + k, k === z)); ['classic','pill','angular'].forEach(k => b.toggle('shape-' + k, k === f)); });
  // 1. eventos primero (gol y tarjeta), así ningún otro error los puede bloquear
  safe(() => { if (fresh && P && S!.goal && S!.goal.id && S!.goal.id !== (P.goal || {}).id) playGoal(S!.goal.team); });
  safe(() => {   // expulsión con jugador (Comentarista): aviso grande aunque el marcador esté oculto; si no, el aviso chico con el marcador
    const e = S!.cardEv; if (!(fresh && P && e && e.id && e.id !== (P.cardEv || { id: 0 }).id)) return;
    if (e.p && e.p.name && e.type !== 'yellow') playExp(e); else if (S!.show.bug) playCard(e);
  });
  safe(() => { const e = S!.fx; if (fresh && P && e && e.seq !== (P.fx || { seq: 0 }).seq) playFx(e); });   // botonera de efectos
  safe(() => { const e = S!.subEv; if (fresh && P && e && e.id && e.id !== (P.subEv || { id: 0 }).id && e.o && e.i) playSub(e); });
  safe(paintLogos);
  // 2. cada parte se dibuja por separado
  safe(() => {
    const r = document.documentElement.style;
    r.setProperty('--main', S!.colors.main); r.setProperty('--dark', S!.colors.dark); r.setProperty('--accent', S!.colors.accent);
    document.querySelectorAll<ElementoUI>('[data-t]').forEach(e => {
      const v = String(get(S, e.dataset.t || '') ?? ''); e.textContent = v;
      if (e.classList.contains('abbr')) e.style.fontSize = v.length > 5 ? Math.max(20, Math.round(200 / v.length)) + 'px' : '';   // abreviaturas largas (hasta 12): más chicas, el marcador no se alarga
    });
  });
  safe(() => {
    if (P) { bump($('s1'), S!.team1.score); bump($('s2'), S!.team2.score); }
    else { $('s1').textContent = String(S!.team1.score); $('s2').textContent = String(S!.team2.score); }
    document.querySelectorAll<ElementoUI>('.r1').forEach(e => e.textContent = String(S!.team1.score));
    document.querySelectorAll<ElementoUI>('.r2').forEach(e => e.textContent = String(S!.team2.score));
  });
  safe(() => toggle($('bug'), S!.show.bug, P ? P.show.bug : false));
  safe(() => toggle($('intro'), S!.show.intro, P ? P.show.intro : false));
  safe(() => {
    const card = (s: Estado | null) => !!s && (s.show.result || s.show.half);
    $('resHead').textContent = S!.show.half ? S!.halfTitle : S!.resultTitle;
    toggle($('result'), card(S), card(P));
    // resultado final empatado con penales: se indican los penales junto al marcador
    const F = TND_final(S!, L), pe = $('resPen'), v = F.pen && !S!.show.half ? `PENALES ${F.m[0].pens} - ${F.m[1].pens}` : '';
    if (pe.textContent !== v) pe.textContent = v; pe.classList.toggle('hidden', !v);
  });
  safe(() => { paintCards(1); paintCards(2); });
  safe(() => $('led').classList.toggle('on', !!S!.clock.running));
  safe(() => { const foot = $('resFoot'); foot.textContent = S!.stadium || ''; foot.classList.toggle('hidden', !(S!.show.half && S!.stadium)); });
  safe(() => toggle($('pens'), !!S!.show.pens, P ? !!P.show.pens : false));
  safe(paintPens);
  safe(paintGoals);
  safe(() => {
    const lu = luClasica(S), plu = luClasica(P);
    if (lu && (lu !== plu || !P || JSON.stringify([eqS(lu).xi, eqS(lu).subs]) !== JSON.stringify([eqDe(P, lu)!.xi, eqDe(P, lu)!.subs]) || eqS(lu).name !== eqDe(P, lu)!.name || S!.lineupMode !== P.lineupMode || eqS(lu).formation !== eqDe(P, lu)!.formation || eqS(lu).logo !== eqDe(P, lu)!.logo || JSON.stringify(paletaEquipo(lu)) !== (lineupPal || ''))) { lineupPal = JSON.stringify(paletaEquipo(lu)); paintLineup(lu); }
    if (lu && plu && lu !== plu) { const el = $('lineup'); el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
    toggle($('lineup'), !!lu, !!plu);
    fotoLineup();
    safe(renderChamp);
  });
  safe(() => syncA3D(!!fresh, P));
  safe(() => renderHolo(P));
  safe(syncPlayer);
  safe(tandaSync);
  safe(lowerSync);
  safe(perSync);
  safe(() => {
    const ad = $('added'), was = P ? P.added : 0;
    if (S!.added > 0) { ad.textContent = '+' + S!.added; if (!(was > 0)) { ad.classList.remove('hidden', 'show'); void ad.offsetWidth; ad.classList.add('show'); } }
    else if (!descAuto) ad.classList.add('hidden');   // (el descuento automático lo maneja el reloj: animaciones.ts)
  });
  prev = structuredClone(S);
}

function paintCards(n: number) {
  const t = eqS(n), p = prev && eqDe(prev, n), box = $('c' + n);
  const items: [string, number, boolean][] = [];
  if (t.yellow > 0) items.push(['y', t.yellow, !p || t.yellow > (p.yellow || 0)]);
  if (t.red > 0) items.push(['r', t.red, !p || t.red > (p.red || 0)]);
  if (n === 2) items.reverse();
  box.innerHTML = '';
  items.forEach(([c, v, isNew]) => { const i = document.createElement('i'); i.className = c + (isNew && prev ? ' pop' : ''); i.textContent = String(v); box.appendChild(i); });
}

// colores de cada lado según la camiseta del equipo (Quillota azul, Los Placeres amarillo)
function penWinner(a: string[], b: string[], reg: number) {
  const ga = a.filter(x => x === 'g').length, gb = b.filter(x => x === 'g').length, na = a.length, nb = b.length;
  if (na <= reg && nb <= reg) {
    if (ga + (reg - na) < gb) return 2; if (gb + (reg - nb) < ga) return 1;
    if (na === reg && nb === reg && ga !== gb) return ga > gb ? 1 : 2; return 0;
  }
  if (na === nb && ga !== gb) return ga > gb ? 1 : 2; return 0;
}
function paintPens() {
  const P = S!.pens || { t1: [], t2: [], slots: 5 }, PP = prev && prev.pens, el = $('pens');
  const style = S!.pensStyle === 'bar' ? 'bar' : 'duel';
  el.classList.toggle('st-duel', style === 'duel'); el.classList.toggle('st-bar', style === 'bar');
  [1, 2].forEach(n => { const q = paletaEquipo(n), c = [q.c, q.c2, q.fg], k = n === 1 ? 'a' : 'b';
    el.style.setProperty('--p' + k, c[0]); el.style.setProperty('--p' + k + '2', c[1]); el.style.setProperty('--p' + k + 'fg', c[2]);
    $('pS' + n).classList.toggle('dk', c[2] !== '#fff'); });
  const a = P.t1 || [], b = P.t2 || [], w = penWinner(a, b, 5);
  const slots = w ? Math.max(P.slots || 5, a.length, b.length) : Math.max(P.slots || 5, a.length + (a.length <= b.length ? 1 : 0), b.length + (b.length < a.length ? 1 : 0));
  const next = w ? 0 : a.length < b.length ? 1 : b.length < a.length ? 2 : 0;   // a quién le toca (si no están parejos)
  [1, 2].forEach(n => {
    const arr = n === 1 ? a : b, old = PP ? (n === 1 ? PP.t1 : PP.t2) || [] : arr;
    const html = Array.from({ length: slots }, (_, i) => {
      const v = arr[i], cls = [v === 'g' ? 'g' : v === 'm' ? 'm' : '', !v && next === n && i === arr.length ? 'nx' : '', v && prev && old[i] !== v ? 'pop' : ''].filter(Boolean).join(' ');
      return `<i${cls ? ` class="${cls}"` : ''}>${v === 'g' ? '✓' : v === 'm' ? '✕' : ''}</i>`;
    }).join('');
    $('pd' + n).innerHTML = html; $('pb' + n).innerHTML = html;
    const goals = String(arr.filter(x => x === 'g').length), oldG = String(old.filter(x => x === 'g').length);
    [$('pc' + n), $('pn' + n)].forEach(e => { if (e.textContent !== goals) { e.textContent = goals; if (prev && goals !== oldG) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } } });
    $('pS' + n).classList.toggle('win', w === n); $('pT' + n).classList.toggle('win', w === n);
  });
  $('pbl').textContent = w ? 'GANA ' + (eqS(w).abbr || '') : 'PENALES';
}


const ESC_HTML: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function esc(x: unknown) { return String(x).replace(/[&<>"']/g, c => ESC_HTML[c]); }
function paintGoals() {
  [1, 2].forEach(n => {
    const g = (eqS(n).goals || []);
    $('gl' + n).innerHTML = g.map(x => `<div>⚽ <b>${esc(x.min || '')}${x.min ? "'" : ''}</b>${esc((x.name || '').replace(/^\s*\d{1,3}\s*[-.)·:]?\s+/, '').toLocaleUpperCase('es-CL'))}</div>`).join('');
  });
}
