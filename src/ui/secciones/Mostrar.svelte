<!-- Sección "Mostrar en pantalla": cada botón pasa primero por la pre-visualización
     (lógica en src/ui/panel/previsualizacion.svelte.ts). -->
<script lang="ts">
  import { estado } from '../panel/contexto.svelte';
  import { equipo, LADOS } from '../panel/util';
  import { pre, presionar, alAire, cuenta } from '../panel/previsualizacion.svelte';
  const S = $derived(estado());
  const clase = (id: string) => 'grow' + (S ? (alAire(S, id) ? ' on' : ' off') : '') + (pre.id === id ? ' pv' : '');
  const SIMPLES = [['tBug', 'Marcador'], ['tIntro', 'Presentación'], ['tHalf', 'Entretiempo'], ['tResult', 'Resultado'], ['tPens', 'Penales'], ['tLower', 'Lower']] as const;
  const POR_EQUIPO = [['tLu', 'Formación'], ['tHg', 'Holograma'], ['tChM', '🏆 Campeón']] as const;
</script>

<div class="row">
  {#each SIMPLES.filter(([id]) => !S || botonHabilitado(S, id)) as [id, txt] (id)}<button {id} class={clase(id)} onclick={() => presionar(id)}>{txt}</button>{/each}
</div>
{#each POR_EQUIPO.filter(([base]) => !S || botonHabilitado(S, base)) as [base, txt] (base)}
  <div class="row">
    {#each LADOS as n (n)}
      {@const id = base + n}
      {@const nombre = S ? equipo(S, n).name || (n === 1 ? 'Local' : 'Visita') : ''}
      {@const lb = pre.id === id ? `👁 Toca otra vez para enviar (${cuenta.s} s)` : txt}
      <button {id} class={clase(id)} title={S ? lb + ' ' + nombre : undefined} onclick={() => presionar(id)}>{lb}{#if S}<span class="tn">{nombre}</span>{/if}</button>
    {/each}
  </div>
{/each}
<div class="hint">Verde = al aire. <b>1er toque:</b> el cambio se ve solo en la <b>Pre-visualización</b> y el botón queda amarillo. <b>2º toque antes de 10 s:</b> sale al aire. Si no lo vuelves a tocar, se cancela solo. <b>Ocultar</b> algo que está al aire es inmediato: un solo toque.</div>
