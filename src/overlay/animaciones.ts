// Animaciones de tarjeta y gol, y el reloj del marcador.
// Todos los archivos del overlay comparten el mismo ámbito global (se cargan en orden en overlay.html).
let cardTimer: ReturnType<typeof setTimeout> | undefined;
function playCard(ev: { team: number; type: string; p?: Puesto }) {
  const n = $('cardNote'), t = ev.team === 2 ? S!.team2 : S!.team1, p = ev.p;
  n.classList.toggle('red', ev.type !== 'yellow');   // roja o doble amarilla (expulsión)
  $('cardTxt').textContent = ev.type === 'red' ? 'TARJETA ROJA' : ev.type === 'yellow2' ? 'DOBLE AMARILLA' : 'TARJETA AMARILLA';
  $('cardTeam').textContent = '· ' + (p && p.name ? (p.num ? p.num + ' ' : '') + p.name + ' · ' : '') + t.name;   // con jugador: desde Comentarista
  n.classList.remove('hidden', 'play'); void n.offsetWidth; n.classList.add('play');
  clearTimeout(cardTimer); cardTimer = setTimeout(() => { n.classList.add('hidden'); n.classList.remove('play'); }, 4900);
}

let subTimer: ReturnType<typeof setTimeout> | undefined;
/** SUSTITUCIÓN EN {equipo}: ▼ el que sale, ▲ el que entra; 10 s bajo el marcador (Comentarista). */
function playSub(ev: Estado['subEv']) {
  const n = $('subNote');
  $('subHead').textContent = 'SUSTITUCIÓN EN ' + (ev.team === 2 ? S!.team2 : S!.team1).name;
  $('subOn').textContent = ev.o.num; $('subO').textContent = ev.o.name; $('subIn').textContent = ev.i.num; $('subI').textContent = ev.i.name;
  n.classList.remove('hidden', 'play'); void n.offsetWidth; n.classList.add('play');
  clearTimeout(subTimer); subTimer = setTimeout(() => { n.classList.add('hidden'); n.classList.remove('play'); }, 10000);
}
let goalTimer: ReturnType<typeof setTimeout> | undefined;
function playGoal(team: number) {
  const t = team === 2 ? S!.team2 : S!.team1, g = $('goal');
  $('goalLogo').src = teamLogo(S, L, team === 2 ? 2 : 1);
  $('goalName').textContent = t.name;
  g.classList.remove('hidden', 'play'); void g.offsetWidth; g.classList.add('play');
  clearTimeout(goalTimer); goalTimer = setTimeout(() => { g.classList.add('hidden'); g.classList.remove('play'); }, 5800);
}
function tick() {
  if (S) {
    const r = relojVisible(S!), c = $('clock'); if (c.textContent !== r.txt) c.textContent = r.txt;   // solo cuando cambia el segundo
    // descuento automático: el reloj quedó congelado al final del tiempo y el cuadro bajo el reloj muestra +mm:ss
    // (si el operador puso el tiempo agregado a mano, ese cuadro es suyo: lo maneja vista-marcador)
    if (!(S!.added > 0)) {
      const ad = $('added');
      if (r.desc) { if (ad.textContent !== r.desc) ad.textContent = r.desc; if (!descAuto) { descAuto = true; ad.classList.remove('hidden'); ad.classList.add('show'); } }
      else if (descAuto) { descAuto = false; ad.classList.add('hidden'); ad.classList.remove('show'); }
    } else descAuto = false;
  }
  requestAnimationFrame(tick);
}
