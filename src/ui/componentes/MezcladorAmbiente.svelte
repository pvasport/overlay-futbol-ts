<!-- Mezclador del ambiente: medidor estéreo horizontal con el nivel real que sale de OBS, pico en dB y volumen con − y +
     (uno solo para todos los ambientes). El volumen muestra lo que suena de verdad (baja solo al 30 % con el himno y vuelve
     de a poco). -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { estado, panel } from '../panel/contexto.svelte';
  import { ui } from '../estado.svelte';
  import { Medidor, textoDb } from '../panel/medidor';
  import { ambienteVolumen as volumen } from '../panel/acciones';
  import VolumenPM from './VolumenPM.svelte';
  const S = $derived(estado());
  let cv: HTMLCanvasElement;
  let real = $state<number | null>(null), pico = $state('-inf dB'), picoCls = $state('');
  const on = $derived(!!S?.amb?.id), base = $derived(S?.amb?.vol ?? FX_VOL);
  const nivel = $derived(real == null ? base : real);   // lo que suena en OBS; sin noticias de OBS, el volumen elegido
  const pct = $derived(Math.round(nivel * 100)), bajado = $derived(real != null && real < base - 0.02);
  const MED = new Medidor();
  onMount(() => {
    let raf = 0;
    const ciclo = () => {
      try {
        if (ui.tab === 'fx' || ui.tab === 'all') {
          const a = panel()?.musica().ambiente ?? null; real = a ? a.g : null;
          if (cv && cv.offsetWidth) ({ txt: pico, cls: picoCls } = textoDb(MED.dibujar(cv, a && on ? a.lv : [], false)));
        }
      } catch { /* sin panel aún */ }
      raf = requestAnimationFrame(ciclo);
    };
    raf = requestAnimationFrame(ciclo);
    return () => cancelAnimationFrame(raf);
  });
</script>

<div class="mez" class:on id="ambMez">
  <div class="mezh"><span>{on ? '● Activo' : 'Apagado'}</span><span class="mezdb {picoCls}" id="ambDb">{pico}</span></div>
  <canvas class="mezm" bind:this={cv}></canvas>
  <VolumenPM etiqueta="Ambiente" k="amb" id="ambVol" valor={pct} fijar={volumen} />
  {#if bajado}<div class="mezb" id="ambBajado">🇨🇱 Himno: al {pct}% · vuelve al {Math.round(base * 100)}%</div>{/if}
</div>
