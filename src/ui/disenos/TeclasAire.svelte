<!-- Teclas de los gráficos (como un switcher de TV): 1er toque = PREVIO (amarillo, se ve en la VISTA PREVIA),
     TOMAR o 2º toque = AL AIRE (verde). Lo que está al aire se saca con un toque. -->
<script lang="ts">
  import { estado } from '../panel/contexto.svelte';
  import { pre, alAire, cuenta } from '../panel/previsualizacion.svelte';
  import { TECLAS, tocarTecla } from '../panel/acciones';
  import { equipo } from '../panel/util';
  import Mando3D from '../componentes/Mando3D.svelte';
  let { ids = null, clase = '' }: { ids?: string[] | null; clase?: string } = $props();
  const S = $derived(estado());
  const lista = $derived((ids ? TECLAS.filter(t => ids!.includes(t.id)) : TECLAS).filter(t => !S || botonHabilitado(S, t.id)));
</script>

<div class="dz-teclas {clase}">
  {#each lista as t (t.id)}
    {@const on = !!S && alAire(S, t.id)}
    <button class="dz-tecla" class:on class:pv={pre.id === t.id} data-tecla={t.id} aria-pressed={on} onclick={() => tocarTecla(t.id)}>
      <span class="dz-tt">{t.txt}</span>
      {#if t.equipo && S}<span class="dz-te">{equipo(S, t.equipo).abbr || equipo(S, t.equipo).name}</span>{/if}
      {#if pre.id === t.id}<span class="dz-cuenta">toca de nuevo · {cuenta.s} s</span>{/if}
    </button>
  {/each}
</div>
<Mando3D />
