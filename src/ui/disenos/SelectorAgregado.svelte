<!-- Tiempo agregado con una mano: un cuadro que muestra un solo número; se desliza a los lados y,
     al detenerse, se confirma ese tiempo (0 = sin tiempo agregado). Las flechas avanzan de a uno. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { estado } from '../panel/contexto.svelte';
  import { tiempoAgregado } from '../panel/acciones';
  const MAX = 15, NUMS = Array.from({ length: MAX + 1 }, (_, i) => i);
  const S = $derived(estado());
  const actual = $derived(S ? S.added : 0);
  let caja: HTMLDivElement | undefined = $state();
  let visto = $state(0);          // número centrado ahora (mientras se desliza)
  let tocando = false, tParo = 0, propio = 0, meta = 0;
  const pos = () => caja ? Math.max(0, Math.min(MAX, Math.round(caja.scrollLeft / Math.max(1, caja.clientWidth)))) : 0;
  /** Lleva el cuadro a un número sin confirmar nada (cambios que llegan de otro dispositivo, o la propia flecha). */
  function ir(n: number, suave = false): void {
    if (!caja) return;
    if (!suave) propio = Date.now();
    visto = n; caja.scrollTo({ left: n * caja.clientWidth, behavior: suave ? 'smooth' : 'instant' });
  }
  /** Se detuvo: confirma el número que quedó al centro. */
  function programar(): void { clearTimeout(tParo); tParo = window.setTimeout(() => { tParo = 0; if (tocando || !caja) return; const n = pos(); visto = n; if (n !== untrack(() => actual)) tiempoAgregado(n); }, 450); }
  function alDeslizar(): void { visto = pos(); if (Date.now() - propio > 120 && !tocando) programar(); }
  function paso(d: number): void { meta = Math.max(0, Math.min(MAX, (tParo ? meta : pos()) + d)); ir(meta, true); programar(); }
  // sigue al estado (otro dispositivo o deshacer) si nadie está deslizando
  $effect(() => { const a = actual; untrack(() => { if (caja && !tocando && !tParo && pos() !== a) ir(a); }); });
  $effect(() => { if (!caja) return; untrack(() => ir(actual)); const r = () => ir(untrack(() => actual)); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r); });
</script>

<div class="dz-agr" data-dz="agregado">
  <div class="dz-tit">Tiempo agregado</div>
  <div class="dz-agr-fila">
    <button class="dz-agr-f" aria-label="Menos un minuto agregado" disabled={visto <= 0} onclick={() => paso(-1)}>‹</button>
    <div class="dz-agr-caja" bind:this={caja} role="slider" tabindex="0" aria-label="Tiempo agregado" aria-valuemin={0} aria-valuemax={MAX} aria-valuenow={visto}
      onscroll={alDeslizar} ontouchstart={() => { tocando = true; clearTimeout(tParo); tParo = 0; }} ontouchend={() => { tocando = false; programar(); }}
      onkeydown={(e) => { if (e.key === 'ArrowRight') paso(1); else if (e.key === 'ArrowLeft') paso(-1); }}>
      {#each NUMS as n (n)}<span class:on={n === actual} data-agr={n}>{n ? '+' + n : '0'}<small>{n ? (n === 1 ? 'minuto' : 'minutos') : 'sin agregado'}</small></span>{/each}
    </div>
    <button class="dz-agr-f" aria-label="Más un minuto agregado" disabled={visto >= MAX} onclick={() => paso(1)}>›</button>
  </div>
</div>
