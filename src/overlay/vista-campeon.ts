// Vista del banner CAMPEÓN (cinta, hinchas, papel picado, fuegos).
// Todos los archivos del overlay comparten el mismo ámbito global (se cargan en orden en overlay.html).
// ---- banner CAMPEÓN (cinta flameante, hinchas con banderas, papel picado, fuegos y gritos) ----
/** Colores del campeón por camiseta (b1/b2 bandas, ac acento, dk oscuro, fg letra, conf papel picado). */
interface ColoresCampeon { b1: string; b2: string; ac: string; dk: string; fg: string; conf: string[]; cheers?: string[] }
let champTeam = 0, champKey = '', champTimers: ReturnType<typeof setTimeout>[] = [], champHide: ReturnType<typeof setTimeout> | undefined;
const CH_ANIMS: Animation[] = [];
function chAnim(el: Element, kf: Keyframe[], opt: KeyframeAnimationOptions) { try { const a = el.animate(kf, opt); CH_ANIMS.push(a); return a; } catch (e) { return null; } }
function champStop() { champTimers.forEach(t => { clearInterval(t); clearTimeout(t); }); champTimers = []; CH_ANIMS.splice(0).forEach(a => { try { a.cancel(); } catch (e) {} }); }
function champWave(root: Element | null, dur: number, sh: number) {
  if (!root) return;
  if (S!.lite) return;
  root.querySelectorAll<HTMLElement>('.fs').forEach(st => {
    const a = Number(st.dataset.a), d = -Number(st.dataset.d) * 1000;
    chAnim(st, [{ transform: `translateY(${-a}px)` }, { transform: `translateY(${a}px)` }, { transform: `translateY(${-a}px)` }], { duration: dur, iterations: Infinity, easing: 'ease-in-out', delay: d });
    const f = st.querySelector('.fsh'); if (f) chAnim(f, [{ opacity: 0 }, { opacity: sh }, { opacity: 0 }], { duration: dur, iterations: Infinity, easing: 'ease-in-out', delay: d - dur * .23 });
  });
}
function champRibbon(W: number, H: number, c: ColoresCampeon, cr: string, title: string) {
  const N = 26, sw = W / N, id = 'chr' + (++flagUid), fs = Math.min(H * .43, (W - H * 1.2) / (Math.max(4, title.length) * .66));
  const content = `<g id="${id}"><rect width="${W}" height="${H}" fill="${c.b1}"/><rect width="${W}" height="${H * .09}" fill="${c.ac}"/><rect y="${H * .91}" width="${W}" height="${H * .09}" fill="${c.ac}"/>
    <image href="${escHtml(cr)}" x="34" y="${H * .2}" width="${H * .52}" height="${H * .6}"/><image href="${escHtml(cr)}" x="${W - 34 - H * .52}" y="${H * .2}" width="${H * .52}" height="${H * .6}"/>
    <text x="${W / 2}" y="${H * .52}" dy=".36em" text-anchor="middle" font-family="Poppins,system-ui,sans-serif" font-weight="800" font-style="italic" font-size="${fs.toFixed(1)}" fill="${c.ac}" stroke="${c.dk}" stroke-width="10" paint-order="stroke" letter-spacing="3">${esc(title)}</text></g>`;
  let s = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${content}</defs></svg>`;
  for (let i = 0; i < N; i++) {
    const a = 11 * Math.sin(i / (N - 1) * Math.PI) + 3;
    s += `<div class="fs" data-a="${a.toFixed(1)}" data-d="${(i * .07).toFixed(2)}" style="left:${(i * sw).toFixed(1)}px;width:${(sw + .8).toFixed(1)}px;height:${H}px"><svg width="${(sw + .8).toFixed(1)}" height="${H}" viewBox="${(i * sw).toFixed(1)} 0 ${(sw + .8).toFixed(1)} ${H}"><use href="#${id}"/></svg><i class="fsh"></i></div>`;
  }
  return s;
}
function paintChamp(n: number, info?: { name: string; line: string } | null) {   // info (solo desde la tanda): { name, line } = nombre del campeón y resultado bajo la cinta
  const box = $('champ'), t = eqS(n), p = paletaEquipo(n), nom = (t.name || '').toLocaleUpperCase('es-CL');
  // con fondo verde (chroma), un verde vivo se oscurece para que no se borre
  const v = (x: string): string => { const [r, g, b] = colRgb(x); return VERDE && g > r + 40 && g > b + 40 ? colSombra(x, .35) : x; };
  const c: ColoresCampeon = { b1: v(p.c), b2: v(p.c2), ac: v(p.ac), dk: colSombra(p.c, .4), fg: p.fg, conf: [p.c, p.ac, '#ffffff', p.c2].map(v), cheers: ['¡CAMPEONES!', nom ? `¡VAMOS ${nom}!` : '¡VAMOS!', '¡DALE CAMPEÓN!', '¡OLÉ, OLÉ!'] };
  const kit = fanKit(n), cr = teamLogo(S, L, n as Lado), title = (S!.champTitle || 'CAMPEÓN').trim(), sub = (S!.champSub || '').trim();
  clearTimeout(champHide); champStop(); box.classList.remove('out'); box.innerHTML = ''; fanUid = 0;
  (['b1', 'b2', 'ac', 'dk', 'fg'] as const).forEach(k => box.style.setProperty('--' + k, c[k]));
  const tail = `<svg viewBox="0 0 110 200" width="110" height="200"><path d="M110 15 L0 45 L38 100 L0 155 L110 185 Z" fill="${c.b2}" stroke="${c.ac}" stroke-width="8"/></svg>`;
  box.innerHTML = `<div class="ch-in"><div class="tails l">${tail}</div><div class="tails r">${tail}</div><div class="rib">${champRibbon(980, 260, c, cr, title)}</div><div class="shine"></div>
    ${sub ? `<div class="cband"><div class="band">${esc(sub)}</div></div>` : ''}
    ${info ? `<div class="cinfo${sub ? '' : ' up'}"><b>${esc(info.name)}</b>${info.line ? `<small>${esc(info.line)}</small>` : ''}</div>` : ''}</div><div class="cfx"></div>`;
  box.querySelectorAll<ElementoUI>('.cinfo b, .cinfo small').forEach(x => { let fs = parseFloat(getComputedStyle(x).fontSize); x.style.display = 'inline-block'; while (x.offsetWidth > 960 && fs > 20) { fs -= 2; x.style.fontSize = fs + 'px'; } x.style.display = ''; });   // nombres largos: se achican
  champWave(box.querySelector<ElementoUI>('.rib'), 1500, .16);
  // hinchas: 3 por lado, los de afuera con banderas grandes que flamean
  const ORDER = [[2, 1, 0], [3, 4, 5]], zone = 600;
  ORDER.forEach((ids, side) => ids.forEach((id, j) => {
    const fan = Object.assign({}, FANS[id], { jump: 1 });
    fan.prop = j === 0 ? 'pole' : (id === 0 || id === 1) ? 'wave' : 'cheer';   // todos con ambos brazos a la vista
    const sc = j === 1 ? .66 : .88, el = document.createElement('div'); el.className = 'fan rise';
    const w = 330 * sc, h = 470 * sc; el.style.width = w + 'px'; el.style.height = h + 'px';
    const x = j === 0 ? -10 : j === 1 ? zone * .5 - w / 2 : zone - w;
    el.style.left = (side ? 1920 - x - w : x) + 'px'; el.style.animationDelay = (.2 + j * .12 + side * .06) + 's'; el.style.zIndex = j === 1 ? '3' : '2';
    const fb = document.createElement('div'); fb.className = 'fb'; fb.style.animationDelay = (-Math.random() * .6).toFixed(2) + 's';
    fb.innerHTML = fanSVG(fan, kit, cr);
    const sv = fb.querySelector<ElementoUI>('svg'); sv!.classList.remove('fbob', 'fjump');
    if (j === 0) {
      if (side) sv!.style.transform = 'scaleX(-1)';
      const hx = side ? 330 - 262 : 262, FW = 250 * sc, FH = 150 * sc;
      const pole = document.createElement('div'); pole.className = 'pole'; pole.style.cssText = `left:${(hx - 5) * sc}px;top:${-130 * sc}px;width:${10 * sc}px;height:${320 * sc}px`;
      const fl = document.createElement('div'); fl.className = 'flg'; fl.style.cssText = `left:${(side ? hx - 4 - 250 : hx + 4) * sc}px;top:${-120 * sc}px;width:${FW}px;height:${FH}px`;
      fl.innerHTML = waveFlag(0, 0, FW, FH, kit, cr, title, 6, .86);
      if (side) fl.querySelectorAll<ElementoUI>('.fs').forEach((st, k, all) => st.dataset.a = (+all[all.length - 1 - k].dataset.a!).toFixed(2));   // ondula más en la punta (afuera)
      fb.append(pole, fl); champWave(fl, 1500, .15);
    }
    el.appendChild(fb); box.appendChild(el);
  }));
  // papel picado a pantalla completa
  const fx = box.querySelector<ElementoUI>('.cfx'), cnt = S!.lite ? 30 : 110;
  for (let i = 0; i < cnt; i++) {
    const e = document.createElement('i'), d = 4 + Math.random() * 3;
    e.className = 'cf'; e.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;width:${(9 + Math.random() * 7).toFixed(0)}px;height:${(13 + Math.random() * 9).toFixed(0)}px;background:${c.conf[i % 4]}`;
    fx!.appendChild(e);
    chAnim(e, [{ transform: 'translate(0,0) rotate(0deg) rotateY(0deg)' }, { transform: `translate(${(Math.random() * 160 - 80).toFixed(0)}px,1150px) rotate(${(Math.random() * 900 - 450).toFixed(0)}deg) rotateY(1000deg)` }],
      { duration: d * 1000, iterations: Infinity, delay: -Math.random() * d * 1000 * .7 });
  }
  // fuegos artificiales sobre toda la pantalla
  if (!S!.lite) {
    const burst = () => {
      const x = 120 + Math.random() * 1680, y = 110 + Math.random() * 320, up = 420 + Math.random() * 200;
      const col = c.conf[Math.floor(Math.random() * 3)], col2 = c.conf[Math.floor(Math.random() * 4)];
      const g = document.createElement('div'); g.style.cssText = `position:absolute;left:${x}px;top:${y}px`;
      g.innerHTML = `<i class="rk" style="background:${col}"></i>` + Array.from({ length: 30 }, (_, i) => `<i class="pp" style="background:${i % 3 ? col : col2}"></i>`).join('');
      fx!.appendChild(g);
      g.querySelector<ElementoUI>('.rk')!.animate([{ transform: `translateY(${up}px)`, opacity: 1 }, { transform: 'translateY(0)', opacity: 1, offset: .9 }, { transform: 'translateY(0)', opacity: 0 }], { duration: 550, easing: 'ease-out', fill: 'forwards' });
      g.querySelectorAll<ElementoUI>('.pp').forEach((p, i) => { const a = i / 30 * Math.PI * 2, r = 120 + Math.random() * 60, tx = Math.cos(a) * r, ty = Math.sin(a) * r;
        p.animate([{ opacity: 1, transform: 'translate(0,0) scale(1.3)' }, { opacity: 1, transform: `translate(${tx}px,${ty}px) scale(.9)`, offset: .75 }, { opacity: 0, transform: `translate(${tx}px,${ty + 60}px) scale(.4)` }], { duration: 1300, delay: 500, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' }); });
      setTimeout(() => g.remove(), 2000);
    };
    champTimers.push(setTimeout(burst, 300), setInterval(burst, 520));
  }
  // gritos de alegría junto a los hinchas de adentro
  let k = 0;
  const shout = () => {
    const ch = c.cheers || ['¡CAMPEONES!'], side = k % 2, txt = ch[k % ch.length]; k++;
    const s = document.createElement('div'); s.className = 'shout ' + (side ? 'r' : 'l');
    s.style.cssText = `background:${c.ac};color:${c.ac === '#F2DA45' ? c.dk : '#fff'};--sb:${c.ac}`;
    s.textContent = txt; fx!.appendChild(s); setTimeout(() => s.remove(), 1900);
  };
  champTimers.push(setTimeout(shout, 900), setInterval(shout, 1100));
  champTeam = n;
}
function hideChamp() {
  const box = $('champ'); if (!champTeam) return;
  champTeam = 0; box.classList.add('out'); champTimers.forEach(t => { clearInterval(t); clearTimeout(t); }); champTimers = [];
  clearTimeout(champHide); champHide = setTimeout(() => { if (!champTeam) { champStop(); box.innerHTML = ''; box.classList.remove('out'); } }, 550);
}
function renderChamp() {
  const n = S!.show.champ || 0; if (!n) { if (!tChampN) hideChamp(); champKey = ''; return; }   // si la tanda muestra el campeón, no se oculta
  const t = eqS(n), key = [n, JSON.stringify(paletaEquipo(n)), t.logo, t.name, S!.champTitle, S!.champSub, !!S!.lite, teamLogo(S, L, n as Lado).length].join('|');
  if (key !== champKey || !champTeam) { champKey = key; paintChamp(n); }
}
