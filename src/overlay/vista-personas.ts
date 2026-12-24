// Overlay "Personas": nombre y rol de quienes participan en la transmisión (#per: 6 diseños por data-d, estilos en
// overlay.css). show.per = personas pedidas (una, o los presentes en rotación: de a dos en el diseño Dúo).
// Con segundos (seg) cada turno dura eso y al final se oculta solo; en Fijo una persona queda y la rotación cambia
// cada 8 s y deja al último. Los turnos corren desde que llega el pedido; uno viejo (OBS recién abierto) no vuelve a salir.
let perVisto = false, perClave = '', perT0 = 0, perK = -1, perTimer: ReturnType<typeof setTimeout> | undefined;
function perSync() {
  if (!S) return;
  clearTimeout(perTimer);
  const el = $('per'), x = ajustesPersonas(S), turnos = turnosPersonas(S), paso = (x.seg || (turnos.length > 1 ? 8 : 0)) * 1000;
  const clave = S.show.perAt + '|' + S.show.per;
  if (clave !== perClave) { perClave = clave; perK = -1; perT0 = x.seg && Date.now() - clockSkew - S.show.perAt > turnos.length * paso + 30000 ? 0 : Date.now(); }
  let k = perT0 && paso ? Math.floor((Date.now() - perT0) / paso) : 0;
  if (!x.seg) k = Math.min(k, turnos.length - 1);
  const g = perT0 ? turnos[k] : undefined, on = !!g && !tOn;
  if (el.dataset.d !== String(x.d)) el.dataset.d = String(x.d);
  el.classList.toggle('nf', !x.foto); el.classList.toggle('nrs', !x.red); el.classList.toggle('nnr', !x.nr);
  if (g) el.querySelectorAll<HTMLElement>('.pc').forEach((c, i) => {
    const p = g[i]; c.classList.toggle('vacia', !p); if (!p) return;
    const pon = (s: string, v: string) => { const e = c.querySelector(s)!; if (e.textContent !== v) e.textContent = v; };
    pon('.pn', p.n || ''); pon('.pr', p.r || ''); pon('.ps', p.red || ''); pon('.pf i', iniciales(p.n || ''));
    const im = c.querySelector('.pf img') as HTMLImageElement, u = urlSegura(L['per:' + p.id]);
    im.hidden = !u; if (u && im.getAttribute('src') !== u) im.src = u;
  });
  if (on && perVisto && k !== perK) { el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }   // cambio de turno: entra de nuevo
  perK = k; toggle(el, on, perVisto); perVisto = on;
  if (g && paso && (x.seg || k < turnos.length - 1)) perTimer = setTimeout(perSync, perT0 + (k + 1) * paso - Date.now() + 30);
}
