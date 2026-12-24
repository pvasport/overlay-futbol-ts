<!-- Sección "Botonera de efectos": un toque y el efecto suena (y, si tiene, se ve) en el overlay de OBS,
     por encima de la música y la tanda, sin cortarlas. El estado solo guarda QUÉ efecto y DESDE CUÁNDO.
     Debajo, el ambiente de estadio: en loop, en su propio canal, encendido y apagado a mano. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { estado, cambiar, panel } from '../panel/contexto.svelte';
  import { motorMusica } from '../panel/motor-musica';
  import { ui } from '../estado.svelte';
  const S = $derived(estado());
  const ahora = () => panel()?.ahora() ?? Date.now();
  let tic = $state(0);
  onMount(() => { const iv = setInterval(() => tic++, 200); return () => clearInterval(iv); });

  const fx = $derived(S?.fx);
  const pos = $derived.by(() => { void tic; return fxPos(fx, ahora()); });
  const actual = $derived(pos >= 0 && fx ? fxDe(fx.id) : undefined);

  function tocar(id: string): void { cambiar((S, c) => { const o = S.fx || { vol: FX_VOL } as Estado['fx']; S.fx = { id, seq: (o.seq || 0) + 1, at: c.ahora(), vol: o.vol ?? FX_VOL }; }); }
  const vol = $derived(Math.round((fx?.vol ?? FX_VOL) * 100));
  function volumen(v: number): void { cambiar(S => { S.fx = Object.assign({ id: '', seq: 0, at: 0 }, S.fx, { vol: v / 100 }); }, false); }
  $effect(() => { try { motorMusica().fxVolumen(vol / 100); } catch { /* sin audio */ } });
  const detener = (): void => tocar('');

  // la copia local del panel sigue cada toque (suena solo con "Escuchar aquí"; si no, alimenta el medidor de respaldo)
  let visto = -1;
  $effect(() => {
    const e = fx; if (!e || e.seq === visto) return;
    const nuevo = visto >= 0; visto = e.seq; if (!nuevo) return;   // al abrir el panel no repite el último efecto
    const tocarLocal = () => { try { const E = motorMusica(), f = fxDe(e.id), p = fxPos(e, ahora()); if (f && p >= 0) E.fx(f, p).catch(() => {}); else E.fxParar(); } catch { /* sin audio */ } };
    const falta = e.id ? e.at - ahora() : 0;   // programado: la pirotecnia del gol parte 2 s después
    if (falta > 0) setTimeout(() => { if (S?.fx?.seq === e.seq) tocarLocal(); }, falta); else tocarLocal();
  });

  // ---- ambiente en loop ----
  const amb = $derived(ambDe(S?.amb?.id));
  const ambVol = $derived(Math.round((S?.amb?.vol ?? FX_VOL) * 100));
  const ambiente = (id: string): void => cambiar(S => ambPoner(S, S.amb?.id === id ? '' : id));
  function ambVolumen(v: number): void { cambiar(S => { S.amb = Object.assign({ id: '' }, S.amb, { vol: v / 100 }); }, false); }
  $effect(() => { const e = ui.muMon ? S?.amb : undefined; try { motorMusica().ambiente(e && { ...e }); } catch { /* sin audio */ } });   // en este equipo, solo con "Escuchar aquí"

  // punto rojo de la pestaña y estado de OBS
  $effect(() => { document.querySelector('.tabs [data-tab="fx"]')?.classList.toggle('air', !!(actual || amb)); });
  const all = $derived.by(() => { void tic; return Object.values(panel()?.conexion().obs || {}).filter(x => Date.now() - x.at < 8000).map(x => x.st); });
  const obs = $derived.by(() => {
    if (!all.length) return { txt: '⚪ Sin noticias del overlay de OBS: ábrelo para que suenen los efectos', cls: 'w' };
    const suena = all.find(x => x.fx);
    if (suena) return { txt: '🔊 Sonando en OBS: ' + (fxDe(suena.fx)?.name || suena.fx), cls: 'ok' };
    return actual ? { txt: '⏳ Enviando a OBS…', cls: '' } : { txt: '✔ Overlay de OBS listo', cls: '' };
  });
</script>

<div id="fxk">
  <div id="fxObs" class="fxobs {obs.cls}">{obs.txt}</div>
  <div class="fxgrid">
    {#each FX_LISTA as f (f.id)}
      {@const on = actual?.id === f.id}
      <button class="fxb" class:on data-fx={f.id} onclick={() => tocar(f.id)} title="Toca para que suene en OBS (otro toque lo reinicia)">
        <span class="ic">{f.ic}</span><b>{f.name}</b><small>{f.video ? '🎬 video + audio' : '🔊 audio'} · {f.dur} s</small>
        <i style:width={on ? Math.min(100, pos / f.dur * 100) + '%' : '0'}></i>
      </button>
    {/each}
  </div>
  <div class="row"><button id="fxStop" class="warn" disabled={!actual} onclick={detener}>■ Detener{actual ? ' · ' + actual.name + ' ' + Math.ceil(actual.dur - pos) + ' s' : ''}</button></div>
  <label class="row fxgol"><input type="checkbox" id="fxGol" checked={S?.fxGol !== false} onchange={e => { const v = e.currentTarget.checked; cambiar(S => { S.fxGol = v; }); }}> 🎆 Pirotecnia con cada gol (2 s después del ¡GOL!)</label>
  <div class="row muvol"><span>Volumen de efectos</span><input type="range" id="fxVol" min="0" max="100" value={vol} oninput={e => volumen(+e.currentTarget.value)}><b>{vol}%</b></div>
  <div class="mugrp">Ambiente de estadio (en loop)</div>
  <div class="fxgrid">
    {#each AMB_LISTA as a (a.id)}
      {@const on = amb?.id === a.id}
      <button class="fxb" class:on data-amb={a.id} aria-pressed={on} onclick={() => ambiente(a.id)} title="Un toque lo enciende y otro lo apaga">
        <span class="ic">{a.ic}</span><b>{a.name}</b><small>{on ? (all.some(x => x.amb === a.id) ? '🔊 Sonando en OBS' : '⏳ Enviando a OBS…') : '🔁 loop sin fin'}</small>
        <i style:width={on ? '100%' : '0'}></i>
      </button>
    {/each}
  </div>
  <div class="row muvol"><span>Volumen del ambiente</span><input type="range" id="ambVol" min="0" max="100" value={ambVol} oninput={e => ambVolumen(+e.currentTarget.value)}><b>{ambVol}%</b></div>
  <div class="hint">Suena junto con la música, en su propio canal. Al tocar otro ambiente, los dos se cruzan en 6 s sin que baje el volumen. Al encender la tanda <b>Entretiempo</b> se desvanece en 4 s sobre la música que entra y queda apagado: vuelve a encenderlo cuando quieras.</div>
  <div class="hint">Los efectos salen por el overlay de OBS <b>encima de la música y la tanda, sin cortarlas</b>, con su propio volumen. Todos quedan al mismo nivel y este volumen vale para todos. El medidor de Música también los muestra.</div>
</div>
