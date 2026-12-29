<!-- Formación en estadio 3D: pausar, siguiente línea y cierre mientras está al aire, y las cortinas con logo.
     Solo aparece si la vista elegida en Formaciones es "Estadio 3D". -->
<script lang="ts">
  import { estado, cadaSegundo, panel } from '../panel/contexto.svelte';
  import { lineupMando, lanzarCortina, tocarTecla } from '../panel/acciones';
  import { equipo, LADOS } from '../panel/util';
  const S = $derived(estado());
  const va = $derived.by(() => { cadaSegundo(); return S && S.show.lineup ? vaAlineacion(S.show, panel()?.ahora() ?? Date.now()) : null; });
  const completa = $derived(!!va && va.t >= LU3D_PARADAS[3] - .1);
</script>

{#if S && S.lineupMode === '3d' && botonHabilitado(S, 'tLu')}
  <div class="m3d" data-m3d>
    {#if va}
      {#if !completa}
        {#if S.show.luHasta}<button class="go" data-m3="seguir" onclick={() => lineupMando('seguir')}>▶ Que siga sola</button>
        {:else}<button data-m3="pausar" onclick={() => lineupMando('pausar')}>❚❚ Pausar</button>{/if}
        <button data-m3="linea" onclick={() => lineupMando('linea')}>Siguiente línea ›</button>
      {/if}
      <button class="warn cie" data-m3="cierre" onclick={() => tocarTecla('tLu' + S.show.lineup)}>Cierre con logo</button>
    {/if}
    <span class="hint">Cortina</span>
    <button data-m3="c0" onclick={() => lanzarCortina(0)}>PVA</button>
    {#each LADOS as n (n)}<button data-m3="c{n}" onclick={() => lanzarCortina(n)}>{equipo(S, n).abbr || equipo(S, n).name}</button>{/each}
  </div>
{/if}
