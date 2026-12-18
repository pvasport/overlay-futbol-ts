// Overlay inferior "Lower": un solo gráfico con 6 diseños (data-d en #lower, estilos en overlay.css). Los datos son del
// partido (datosLower: lo cambiado para el partido o lo heredado). Se oculta solo mientras sale una tanda (tOn).
let lowerVisto = false;
function lowerSync() {
  if (!S) return;
  const el = $('lower'), x = datosLower(S!), on = !!S!.show.lower && !tOn;
  if (el.dataset.d !== String(x.d)) el.dataset.d = String(x.d);
  const pon = (id: string, v: string) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  pon('lwCamp', x.camp); pon('lwDiv', x.div); pon('lwN1', x.n1); pon('lwN2', x.n2); pon('lwPie', x.pie);
  // colores de cada equipo (diseños 3 y 5): el elegido para el partido o el del escudo; sin ninguno, los de la paleta
  ([1, 2] as const).forEach(n => el.style.setProperty('--c' + n, (n === 1 ? x.c1 : x.c2) || colorEscudo(teamLogo(S, L, n), lowerSync) || `var(--${n === 1 ? 'main' : 'dark'})`));
  toggle(el, on, lowerVisto); lowerVisto = on;
  if (on) el.querySelectorAll<HTMLElement>('.nm, .cmp, .dv').forEach(lowerAjustar);
}
/** Achica el texto que no cabe en su espacio (nombres largos). */
function lowerAjustar(e: HTMLElement) {
  e.style.fontSize = '';
  for (let f = parseFloat(getComputedStyle(e).fontSize); e.scrollWidth > e.clientWidth + 1 && f > 14; f -= 2) e.style.fontSize = f + 'px';
}
