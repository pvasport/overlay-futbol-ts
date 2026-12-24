<!-- Sección "Música de fondo": temas por perfil, reproducir/detener, loop o completo, bajar para hablar,
     volumen, medidor estilo OBS, música automática con la tanda y estado de OBS. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { estado, cambiar, panel } from '../panel/contexto.svelte';
  import { motorMusica, medidorApagado, monitoreoFondo } from '../panel/motor-musica';
  import { musicaReproducirDetener, musicaHablar } from '../panel/acciones';
  import { ui, guardarUI } from '../estado.svelte';
  const S = $derived(estado());
  const musicaDe = (S: Estado): Musica => S.music || (S.music = MUS_DEF());
  const m = $derived(S ? musicaDe(S) : null);
  const ahoraMs = () => panel()?.ahora() ?? Date.now();

  // reloj de la sección (barra de avance y estado de OBS) y lo que antes hacía el panel cada 250 ms
  let tic = $state(0);
  let offAt = 0, nivelPrevio = 1;
  function vigilar(): void {
    const c = panel(); if (!c) return;
    tic++;
    const m = musicaDe(c.S), t = c.ahora();
    if (m.on && musPos(m, t).ended) { m.on = false; c.commit(); return; }   // modo completo: terminó el tema
    // música de la tanda: el medidor del panel baja igual que OBS, y al terminar el desvanecido se apaga
    const tl = musTandaLevel(m, c.S, c.TA, t), F = Math.max(1, +m.fade || 4);
    try { motorMusica().setTandaLevel(tl, tl === 0 && c.S.tanda && !c.S.tanda.on ? F : 0); } catch { /* sin audio */ }
    if (m.on && m.byTanda && tl === 0) {
      if (!offAt) offAt = Date.now() + (c.S.tanda && !c.S.tanda.on && nivelPrevio > 0.05 ? F * 1000 + 600 : 600);   // si ya venía desvanecida (fin de la tanda), se apaga enseguida
      else if (Date.now() > offAt) { offAt = 0; m.on = false; m.byTanda = 0; c.commit(); return; }
    } else offAt = 0;
    nivelPrevio = tl;
  }

  // el motor local sigue cada cambio del estado de la música
  $effect(() => { void S; const c = panel(); if (c) try { motorMusica().apply(musicaDe(c.S), c.ahora()); } catch (e) { console.error('música:', e); } });

  const P = $derived.by(() => { void tic; return m ? musPos(m, ahoraMs()) : null; });
  const sonando = $derived(!!(m && P && m.on && !P.ended));
  const elegidos = $derived(Object.assign({ ini: 'ini1', ent: 'ent1', fin: 'fin1' }, m?.ptrack || {}) as Record<string, string>);

  // resumen del título y punto rojo de la pestaña
  $effect(() => {
    if (!m || !P) return;
    const t = P.t, sum = sonando ? '🔊 ' + t.name + ' · ' + (m.mode === 'loop' ? 'loop' : 'completo') + (m.duck ? ' · bajada para hablar' : '') : 'En silencio · ' + t.name;
    const se = document.getElementById('sum-musica'); if (se && se.textContent !== sum) se.textContent = sum;
    document.querySelector('.tabs [data-tab="musica"]')?.classList.toggle('air', sonando);
  });

  // ---- órdenes ----
  function nuevaOrden(m: Musica, c: ContextoPanel): void { m.seq = (m.seq || 0) + 1; m.at = c.ahora(); m.pos = 0; c.ordenMusica(m.seq); }
  const reproducirDetener = musicaReproducirDetener;
  function elegir(id: string): void {
    cambiar((S, c) => {
      const m = musicaDe(S); if (m.track === id && m.on) return false;
      m.track = id;
      if (m.on) nuevaOrden(m, c);   // cambio de tema: entra con fundido cruzado
    });
  }
  function estrella(id: string): void { cambiar(S => { const m = musicaDe(S), t = musTrack(id); m.ptrack = Object.assign({ ini: 'ini1', ent: 'ent1', fin: 'fin1' }, m.ptrack || {}, { [t.prof]: t.id }); }); }
  function modo(mode: 'loop' | 'full'): void {
    cambiar((S, c) => {
      const m = musicaDe(S); if (m.mode === mode) return false;
      if (m.on) {
        const P = musPos(m, c.ahora());
        if (P.ended) { m.on = false; m.mode = mode; return; }
        if (mode === 'loop' && !musCanLoop(P.t, P.p)) { c.toast('El tema ya pasó la parte que se repite: terminará con su final'); return false; }
        m.pos = P.p; m.at = c.ahora();   // sigue desde donde va: no se reinicia
      }
      m.mode = mode;
    });
  }
  function escucharAqui(on: boolean): void { ui.muMon = on; guardarUI(); const E = motorMusica(); E.setMuted(!on); if (on) E.despertar(); monitoreoFondo(on); }
  if (ui.muMon) monitoreoFondo(true);

  // ---- estado del overlay de OBS (se revisa con el reloj de la sección) ----
  const estadoObs = $derived.by(() => {
    void tic; const c = panel(); if (!c || !m) return null;
    const MST = c.conexion().obs, mu = c.musica();
    const all = Object.values(MST || {}).filter(x => Date.now() - x.at < 8000).map(x => x.st);
    const blocked = all.filter(x => x.state === 'blocked' || (x.ctx === 'suspended' && m.on));
    const playing = all.filter(x => x.state === 'playing' && x.ctx === 'running' && x.track);
    const err = all.find(x => x.state === 'error'), loading = all.some(x => x.state === 'loading');
    const n = all.length > 1 ? ` (${all.length} overlays abiertos)` : '';
    let txt: string, cls = '';
    if (!all.length) { txt = '⚪ Sin noticias del overlay de OBS. Ábrelo en OBS (o en otra pestaña) para que suene.'; cls = 'w'; }
    else if (err) { txt = '⚠ El overlay no pudo cargar el tema: ' + (err.err || 'error') + n; cls = 'e'; }
    else if (playing.length) {
      txt = '🔊 Overlay de OBS sonando: ' + musTrack(playing[0].track).name + n; cls = 'ok';
      if (blocked.length) { txt += ' · ⚠ ' + (blocked.length === 1 ? 'otro overlay abierto en una pestaña tiene' : blocked.length + ' overlays tienen') + ' el sonido bloqueado: haz clic en esa pestaña'; cls = 'e'; }
    }
    else if (blocked.length) { txt = '⚠ El navegador del overlay bloqueó el sonido. En OBS no pasa; si lo abriste en una pestaña, haz clic en ella una vez.' + n; cls = 'e'; }
    else if (loading) txt = '⏳ El overlay está cargando el tema…';
    else txt = m.on ? '⏳ Esperando que el overlay empiece a sonar…' : '✔ Overlay de OBS conectado · en silencio' + n;
    const rd = all.filter(x => x.total).map(x => x.ready), mx = rd.length ? Math.min(...rd) : -1, tot = MUS_TRACKS.length;
    if (all.length && mx >= 0) txt += mx >= tot ? ` · ✔ ${tot}/${tot} temas listos en OBS` : ` · ⏳ OBS preparando temas ${mx}/${tot}`;
    // respuesta: OBS en línea, su tiempo de respuesta y el de este panel
    const last = Math.max(0, ...Object.values(MST || {}).map(x => x.at)), age = last ? (Date.now() - last) / 1000 : Infinity;
    const ortt = all.map(x => x.rtt).filter(x => x >= 0);
    return {
      txt, cls,
      obs: !isFinite(age) ? '⚪ OBS: sin datos todavía' : age < 6 ? '🟢 OBS en línea' + (ortt.length ? ` · responde en ${Math.min(...ortt)} ms` : '') : age < 10 ? `🟡 OBS sin noticias hace ${Math.round(age)} s` : `🔴 OBS sin conexión desde hace ${Math.round(age)} s`,
      obsCls: !isFinite(age) ? '' : age < 6 ? 'ok' : age < 10 ? 'w' : 'e',
      yo: mu.enLinea ? `🖥 Este panel: ${mu.rtt >= 0 ? mu.rtt + ' ms' : 'midiendo…'}` : '🔴 Este panel sin conexión',
      orden: mu.orden,
    };
  });

  // ---- medidor de nivel estilo mezclador de OBS ----
  let cv: HTMLCanvasElement;
  let db = $state('-inf dB'), dbCls = $state(''), medidorSt = $state('');
  const MTR = { lvl: [-Infinity, -Infinity], hold: [-Infinity, -Infinity], holdAt: [0, 0], last: performance.now() };
  const M_MIN = -60, COL = { bgG: '#267f26', bgY: '#7f7f26', bgR: '#7f2626', fgG: '#4cff4c', fgY: '#ffff4c', fgR: '#ff4c4c' };
  function dibujarMedidor(): void {
    const c = panel(); if (!c || !cv || !cv.offsetWidth) return;
    const E = motorMusica(), dpr = window.devicePixelRatio || 1, W = cv.offsetWidth, H = 44;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const t = performance.now(), dt = Math.min(0.1, (t - MTR.last) / 1000); MTR.last = t;
    const nv = c.musica().nivel, m = musicaDe(c.S), on = m.on && !musPos(m, c.ahora()).ended;
    const live = nv ? nv.map(peak => ({ peak })) : E.meter();   // lo que sale de OBS; si no llega, la copia local del panel
    const x = (d: number) => Math.max(0, Math.min(1, (d - M_MIN) / -M_MIN)) * W;
    const xY = x(-20), xR = x(-9), barH = 9;
    for (let k = 0; k < 2; k++) {
      const pk = on ? live[k].peak : -Infinity;
      // caída como OBS (rápida): el nivel sube al instante y baja ~24 dB por segundo
      MTR.lvl[k] = pk >= MTR.lvl[k] ? pk : Math.max(pk, MTR.lvl[k] - 23.53 * dt);
      if (pk >= MTR.hold[k]) { MTR.hold[k] = pk; MTR.holdAt[k] = t; } else if (t - MTR.holdAt[k] > 1500) MTR.hold[k] = Math.max(pk, MTR.hold[k] - 20 * dt);
      const y = 2 + k * (barH + 3), lx = x(MTR.lvl[k]);
      // fondo oscuro de las tres zonas y nivel encendido encima
      ([[0, xY, COL.bgG, COL.fgG], [xY, xR, COL.bgY, COL.fgY], [xR, W, COL.bgR, COL.fgR]] as [number, number, string, string][]).forEach(([a, b, bg, fg]) => {
        g.fillStyle = bg; g.fillRect(a, y, b - a, barH);
        if (lx > a) { g.fillStyle = fg; g.fillRect(a, y, Math.min(lx, b) - a, barH); }
      });
      if (MTR.hold[k] > M_MIN) { const hx = x(MTR.hold[k]); g.fillStyle = MTR.hold[k] >= -9 ? COL.fgR : MTR.hold[k] >= -20 ? COL.fgY : COL.fgG; g.fillRect(Math.max(0, hx - 2), y, 2, barH); }
    }
    // escala en dB como en OBS: 0, -5, -10 … -60
    g.fillStyle = '#8fa1ad'; g.font = '10px Poppins, Arial'; g.textBaseline = 'top';
    for (let d = 0; d >= M_MIN; d -= 5) {
      const px = x(d); g.fillRect(Math.round(px) - (d === 0 ? 1 : 0), 26, 1, 4);
      const tx = String(d), w = g.measureText(tx).width; g.fillText(tx, Math.max(0, Math.min(W - w, px - w / 2)), 31);
    }
    const top = Math.max(MTR.hold[0], MTR.hold[1]);
    db = top > M_MIN ? top.toFixed(1) + ' dB' : '-inf dB';
    dbCls = top >= -0.5 ? 'clip' : top >= -9 ? 'r' : top >= -20 ? 'y' : '';
    medidorSt = !on ? '' : nv ? '📡 Nivel real de OBS' : medidorApagado() ? '⚠ Sin nivel de OBS: revisa que el overlay esté abierto' : E.ctxState !== 'running' ? '⚠ Sin nivel de OBS · toca el panel para ver la copia local' : E.playing ? '⚠ Sin nivel de OBS · copia local del panel' : '⏳ cargando…';
  }
  onMount(() => {
    const iv = setInterval(vigilar, 250);
    let raf = 0;
    const ciclo = () => { try { if (ui.tab === 'musica' || ui.tab === 'all') dibujarMedidor(); } catch { /* */ } raf = requestAnimationFrame(ciclo); };
    raf = requestAnimationFrame(ciclo);
    return () => { clearInterval(iv); cancelAnimationFrame(raf); };
  });

  const vol = $derived(Math.round((m?.vol ?? 0.8) * 100));
  const tema = $derived(P?.t ?? null);
  const pct = (v: number) => (tema ? (v / tema.dur) * 100 : 0);
</script>

<div id="muk">
  <div id="muSt" class="must {estadoObs?.cls ?? ''}">{estadoObs?.txt ?? '⚪ Esperando noticias del overlay de OBS…'}</div>
  <div id="muNet" class="munet"><span id="muNetObs" class={estadoObs?.obsCls ?? ''}>{estadoObs?.obs ?? '⚪ OBS: sin datos'}</span><span id="muNetMe">{estadoObs?.yo ?? ''}</span><span id="muNetOrd">{estadoObs?.orden ?? ''}</span></div>
  <div class="mucols">
    <div id="muTrks">
      {#if m}
        {#each MUS_PROFS as [k, n, ic] (k)}
          <div class="mugrp">{ic} {n}</div>
          {#each MUS_TRACKS.filter(t => t.prof === k) as t (t.id)}
            {@const es = elegidos[t.prof] === t.id}
            <div class="mutw"><button class="mut{t.id === m.track ? ' sel' : ''}" data-mut={t.id} onclick={() => elegir(t.id)}><span class="ic">{t.ic}</span><span class="nm"><b>{t.name}</b><small>{t.by} · {t.desc} · {musFmt(t.dur)}</small></span>{#if t.id === m.track && sonando}<span class="pl">▶</span>{/if}</button><button class="must2{es ? ' on' : ''}" data-mustar={t.id} title={es ? 'Tema de la tanda para este perfil' : 'Usar este tema cuando se encienda la tanda de este perfil'} onclick={() => estrella(t.id)}>{es ? '★' : '☆'}</button></div>
          {/each}
        {/each}
      {/if}
    </div>
    <div class="muctl">
      <div class="museg" id="muModes">{#each [['loop', '🔁 Loop sin fin'], ['full', '🏁 Completo con final']] as const as [k, txt] (k)}<button data-mumode={k} class:on={m?.mode === k} onclick={() => modo(k)}>{txt}</button>{/each}</div>
      <div class="row mubig"><button id="muPlay" class={sonando ? 'warn' : 'go'} onclick={reproducirDetener}>{sonando ? '⏹ Detener' : '▶ Reproducir'}</button><button id="muDuck" class:on={!!m?.duck} title="Baja la música al 25 % mientras hablas" onclick={musicaHablar}>🎙 Bajar para hablar</button></div>
      <div id="muMeter" title="Nivel de la música que sale por OBS (dBFS), como el mezclador de audio de OBS"><canvas id="muCv" bind:this={cv}></canvas><div class="mmrow"><span id="muDb" class={dbCls}>{db}</span><span id="muMeterSt">{medidorSt}</span></div></div>
      <div id="muProg"><span id="muLp" style={m?.mode === 'loop' && tema ? `left:${pct(tema.ls)}%;width:${pct(tema.le) - pct(tema.ls)}%` : 'display:none'}></span><i style:width={P && sonando ? pct(P.p) + '%' : '0%'}></i></div>
      <div id="muMarks" class:off={m?.mode !== 'loop'}>{#if tema}<span class="mk" id="muA" title="Inicio del loop · {musFmt(tema.ls)}" style:left={pct(tema.ls) + '%'}><i></i><b>{musFmt(tema.ls)}</b></span><span class="mk" id="muB" title="Final del loop · {musFmt(tema.le)} (vuelve a {musFmt(tema.ls)})" style:left={pct(tema.le) + '%'}><i></i><b>{musFmt(tema.le)}</b></span>{/if}</div>
      <div id="muTm"><span id="muNow">{P ? musFmt(sonando ? P.p : 0) : '0:00'}</span><span id="muInfo">{m ? (m.mode === 'loop' ? '🔁 loop' : '🏁 completo') : ''}</span><span id="muEnd">{tema ? musFmt(tema.dur) : '0:00'}</span></div>
      <div class="row muvol"><span>Volumen</span><input type="range" id="muVol" min="0" max="100" value={vol} oninput={e => { const v = +e.currentTarget.value / 100; cambiar(S => { musicaDe(S).vol = v; }, false); }}><b id="muVolV">{vol}%</b></div>
      <div class="mutd">
        <label class="tdchk"><input type="checkbox" id="muAuto" checked={m ? m.auto !== false : false} onchange={e => { const v = e.currentTarget.checked; cambiar(S => { musicaDe(S).auto = v; }); }}> 🔗 Música automática con la tanda</label>
        <p class="hint solopc" style="margin:2px 0 6px">La de Entretiempo entra siempre con su tanda. El himno no entra solo: se toca con su botón (suena una vez).</p>
        <div class="row" id="muAutoRow" style:opacity={m && m.auto === false ? '.45' : '1'}><span>Desvanecer al final</span><span class="museg2" id="muFade">{#each [2, 4, 6, 8] as f (f)}<button data-mufade={f} class:on={(+(m?.fade ?? 0) || 4) === f} onclick={() => cambiar(S => { musicaDe(S).fade = f; })}>{f} s</button>{/each}</span></div>
        <div class="hint solopc" style="margin-top:4px">Al encender la tanda suena el tema marcado con ★ de ese perfil, y se desvanece en los últimos segundos de la tanda (en modo manual, durante la cortina de salida) o al apagarla. Toca ★ en un tema para elegirlo para su perfil.</div>
      </div>
      <label class="tdchk"><input type="checkbox" id="muNp" checked={m ? m.np !== false : false} onchange={e => { const v = e.currentTarget.checked; cambiar(S => { musicaDe(S).np = v; }); }}> Mostrar "Ahora suena" en pantalla</label>
      <label class="tdchk"><input type="checkbox" id="muMon" checked={!!ui.muMon} onchange={e => escucharAqui(e.currentTarget.checked)}> 🎧 Escuchar aquí también (en este equipo)</label>
      <div class="hint solopc"><b>El sonido sale del overlay de OBS</b>, igual que los gráficos. En la fuente de navegador de OBS activa <b>"Controlar audio mediante OBS"</b> para mezclarlo con tu micrófono. Este panel queda en silencio para que no se escuche doble (activa "Escuchar aquí" si quieres oírla en este equipo). El medidor muestra el nivel con el volumen y "Bajar para hablar" aplicados: <b class="lv-v">verde</b> hasta −20 dB, <b class="lv-a">amarillo</b> hasta −9 dB y <b class="lv-r">rojo</b> cerca de 0 dB (saturación).<br><br>
      <b>Loop sin fin:</b> toca la intro una vez y luego repite la parte entre los triángulos amarillos, sin cortes. <b>Completo con final:</b> toca el tema entero y termina con su cierre; si lo eliges mientras suena el loop, sigue desde donde va.<br>
      Música de Pixabay: uso gratis, también comercial, sin obligación de dar crédito. El himno del Campeonato Nacional es de la ANFP (con derechos de autor: YouTube o Facebook podrían silenciarlo).</div>
    </div>
  </div>
</div>
