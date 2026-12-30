// Vista del banner CAMPEÓN (franjas del equipo, título, escudos, nombre y franja inferior, papel picado).
// Todos los archivos del overlay comparten el mismo ámbito global (se cargan en orden en overlay.html).
/** Colores del equipo (paletaDe); cuando termina de leer los de su escudo, vuelve a dibujar. Los usan el campeón, el
 *  marcador, la formación y el estadio 3D. */
const PAL_ESPERA = new Set<string>();
function paletaEquipo(n: number): ColoresEquipo {
  const cr = teamLogo(S, L, n as Lado), p = paletaDe(L, eqS(n).name, cr);
  if (!p.listo && !PAL_ESPERA.has(cr)) { PAL_ESPERA.add(cr); coloresDelLogo(cr).then(() => { if (S) render(); }); }
  return p;
}
/** Colores del campeón por camiseta (b1/b2 bandas, ac acento, dk oscuro, fg letra, conf papel picado). */
interface ColoresCampeon { b1: string; b2: string; ac: string; dk: string; fg: string; conf: string[] }
let champTeam = 0, champKey = '', champTimers: ReturnType<typeof setTimeout>[] = [], champHide: ReturnType<typeof setTimeout> | undefined;
const CH_ANIMS: Animation[] = [];
function chAnim(el: Element, kf: Keyframe[], opt: KeyframeAnimationOptions) { try { const a = el.animate(kf, opt); CH_ANIMS.push(a); return a; } catch (e) { return null; } }
function champStop() { champTimers.forEach(t => { clearInterval(t); clearTimeout(t); }); champTimers = []; CH_ANIMS.splice(0).forEach(a => { try { a.cancel(); } catch (e) {} }); }
/** Banner CAMPEÓN (motion design "C3"): franjas con los colores del equipo barren la pantalla, el título cruza y se
 *  frena al centro, los escudos caen como sellos con una onda, y aparecen el nombre y la franja inferior (acepta
 *  {llaves}); papel picado y un destello que se repite mientras está al aire. Sale con las franjas al revés. */
function paintChamp(n: number, info?: { name: string; line: string } | null) {   // info (solo desde la tanda): { name, line } = nombre del campeón y resultado
  const box = $('champ'), t = eqS(n), p = paletaEquipo(n);
  // con fondo verde (chroma), un verde vivo se oscurece para que no se borre
  const v = (x: string): string => { const [r, g, b] = colRgb(x); return VERDE && g > r + 40 && g > b + 40 ? colSombra(x, .35) : x; };
  const c: ColoresCampeon = { b1: v(p.c), b2: v(p.c2), ac: v(p.ac), dk: colSombra(p.c, .4), fg: p.fg, conf: [p.c, p.ac, '#ffffff', p.c2].map(v) };
  const cr = teamLogo(S, L, n as Lado), title = (S!.champTitle || 'CAMPEÓN').trim(), sub = (S!.champSub || '').trim();
  const nom = info === null ? '' : (info ? info.name : t.name) || '', linea = info?.line || '';   // (tanda con «Nada»: sin nombre)
  clearTimeout(champHide); champStop(); box.classList.remove('out'); box.innerHTML = '';
  (['b1', 'b2', 'ac', 'dk', 'fg'] as const).forEach(k => box.style.setProperty('--' + k, c[k]));
  const esc1 = cr ? `<img src="${escHtml(cr)}" alt="">` : '';
  box.innerHTML = `<div class="ch-in"><i class="fr f1"></i><i class="fr f2"></i><i class="fr f3"></i>
    <div class="tt">${esc(title)}</div><i class="onda"></i>${esc1 ? `<div class="sl l">${esc1}</div><div class="sl r">${esc1}</div>` : ''}
    ${nom ? `<div class="nm">${esc(nom)}</div>` : ''}${sub ? `<div class="sb">${esc(sub)}</div>` : ''}${linea ? `<div class="ln">${esc(linea)}</div>` : ''}
    <i class="lz"></i></div><div class="cfx"></div>`;
  // título, nombre y franja: se achican si no caben en la pantalla
  box.querySelectorAll<ElementoUI>('.tt, .nm, .sb, .ln').forEach(x => { let fs = parseFloat(getComputedStyle(x).fontSize); while (x.offsetWidth > 1500 && fs > 20) { fs -= 4; x.style.fontSize = fs + 'px'; } });
  // papel picado a pantalla completa (desde que caen los escudos)
  const fx = box.querySelector<ElementoUI>('.cfx'), cnt = S!.lite ? 30 : 110;
  for (let i = 0; i < cnt; i++) {
    const e = document.createElement('i'), d = 4 + Math.random() * 3;
    e.className = 'cf'; e.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;width:${(9 + Math.random() * 7).toFixed(0)}px;height:${(13 + Math.random() * 9).toFixed(0)}px;background:${c.conf[i % 4]}`;
    fx!.appendChild(e);
    chAnim(e, [{ transform: 'translate(0,0) rotate(0deg) rotateY(0deg)' }, { transform: `translate(${(Math.random() * 160 - 80).toFixed(0)}px,1150px) rotate(${(Math.random() * 900 - 450).toFixed(0)}deg) rotateY(1000deg)` }],
      { duration: d * 1000, iterations: Infinity, delay: 1500 + Math.random() * 1600 });
  }
  champTeam = n;
}
function hideChamp() {
  const box = $('champ'); if (!champTeam) return;
  champTeam = 0; box.classList.add('out'); champTimers.forEach(t => { clearInterval(t); clearTimeout(t); }); champTimers = [];
  clearTimeout(champHide); champHide = setTimeout(() => { if (!champTeam) { champStop(); box.innerHTML = ''; box.classList.remove('out'); } }, 900);   // (las franjas salen barriendo)
}
function renderChamp() {
  const n = S!.show.champ || 0; if (!n) { if (!tChampN) hideChamp(); champKey = ''; return; }   // si la tanda muestra el campeón, no se oculta
  const t = eqS(n), key = [n, JSON.stringify(paletaEquipo(n)), t.logo, t.name, S!.champTitle, S!.champSub, !!S!.lite, teamLogo(S, L, n as Lado).length].join('|');
  if (key !== champKey || !champTeam) { champKey = key; paintChamp(n); }
}
