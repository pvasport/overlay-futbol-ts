<!-- Mezclador del ambiente, como una columna del mezclador de audio de OBS: estado, pico en dB, fader y medidor estéreo con
     el nivel real que sale de OBS. Un solo volumen para los tres ambientes. El fader muestra el volumen que suena de verdad
     (baja solo al 30 % con el himno y vuelve de a poco); moverlo cambia el volumen del ambiente. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { estado, cambiar, panel } from '../panel/contexto.svelte';
  import { ui } from '../estado.svelte';
  import { Medidor, textoDb, gananciaDb } from '../panel/medidor';
  const S = $derived(estado());
  let cv: HTMLCanvasElement;
  let real = $state<number | null>(null), moviendo = $state(false), pico = $state('-inf dB'), picoCls = $state('');
  const on = $derived(!!S?.amb?.id), base = $derived(S?.amb?.vol ?? FX_VOL);
  const nivel = $derived(moviendo || real == null ? base : real);   // lo que suena en OBS; sin noticias de OBS, el volumen elegido
  const pct = $derived(Math.round(nivel * 100)), bajado = $derived(!moviendo && real != null && real < base - 0.02);
  const MED = new Medidor();
  function volumen(v: number): void { cambiar(S => { S.amb = Object.assign({ id: '' }, S.amb, { vol: Math.max(0, Math.min(100, v)) / 100 }); }, false); }
  onMount(() => {
    let raf = 0;
    const ciclo = () => {
      try {
        if (ui.tab === 'fx' || ui.tab === 'all') {
          const a = panel()?.musica().ambiente ?? null; real = a ? a.g : null;
          if (cv && cv.offsetWidth) ({ txt: pico, cls: picoCls } = textoDb(MED.dibujar(cv, a && on ? a.lv : [], true)));
        }
      } catch { /* sin panel aún */ }
      raf = requestAnimationFrame(ciclo);
    };
    raf = requestAnimationFrame(ciclo);
    return () => cancelAnimationFrame(raf);
  });
</script>

<div class="mez" class:on id="ambMez">
  <div class="mezh">{on ? 'Activo' : 'Apagado'}</div>
  <div class="mezn">Ambiente</div>
  <div class="mezdb {picoCls}" id="ambDb">{pico}</div>
  <div class="mezc">
    <input type="range" id="ambVol" class="mezf" min="0" max="100" value={pct} aria-label="Volumen del ambiente (los tres)"
      onpointerdown={() => (moviendo = true)} onpointerup={() => (moviendo = false)} onpointercancel={() => (moviendo = false)} onblur={() => (moviendo = false)}
      oninput={e => volumen(+e.currentTarget.value)}>
    <canvas class="mezm" bind:this={cv}></canvas>
  </div>
  <div class="mezv" id="ambPct"><b>{pct}%</b><span>{gananciaDb(nivel)}</span></div>
  {#if bajado}<div class="mezb" id="ambBajado">🇨🇱 Himno: al {pct}% · vuelve al {Math.round(base * 100)}%</div>{/if}
</div>
