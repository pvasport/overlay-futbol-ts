<!-- Sección "Mostrar en pantalla": cada botón pasa primero por la VISTA PREVIA
     (lógica en src/ui/panel/previsualizacion.svelte.ts). -->
<script lang="ts">
  import { estado, cambiar, panel } from '../panel/contexto.svelte';
  import { equipo, LADOS } from '../panel/util';
  import { pre, presionar, alAire, cuenta } from '../panel/previsualizacion.svelte';
  import Mando3D from '../componentes/Mando3D.svelte';
  const S = $derived(estado());
  const clase = (id: string) => 'grow' + (S ? (alAire(S, id) ? ' on' : ' off') : '') + (pre.id === id ? ' pv' : '');
  const SIMPLES = [['tBug', 'Marcador'], ['tIntro', 'Presentación'], ['tHalf', 'Entretiempo'], ['tResult', 'Resultado'], ['tPens', 'Penales'], ['tLower', 'Lower']] as const;
  const POR_EQUIPO = [['tLu', 'Formación'], ['tHg', 'Holograma'], ['tChM', '🏆 Campeón']] as const;
  const PRES = $derived(S ? S.gente.filter(p => p.on) : []);
  // personas con segundos: al terminar los turnos el overlay ya se ocultó solo; aquí se apaga el botón
  $effect(() => {
    if (!S || !S.show.per.length) return;
    const seg = ajustesPersonas(S).seg, at = S.show.perAt; if (!seg) return;
    const t = setTimeout(() => cambiar(S => { if (S.show.perAt !== at || !S.show.per.length) return false; S.show = Object.assign({}, S.show, { per: [] }); }),
      at + turnosPersonas(S).length * seg * 1000 + 500 - (panel()?.ahora() ?? Date.now()));
    return () => clearTimeout(t);
  });
</script>

<div class="row">
  {#each SIMPLES.filter(([id]) => !S || botonHabilitado(S, id)) as [id, txt] (id)}<button {id} class={clase(id)} onclick={() => presionar(id)}>{txt}</button>{/each}
</div>
<div class="row">
  {#each PRES as p (p.id)}
    {@const id = 'tPer:' + p.id}
    <button class={clase(id)} data-pers={p.id} onclick={() => presionar(id)}>{pre.id === id ? `👁 Toca otra vez (${cuenta.s} s)` : p.n}<span class="tn">{p.r}</span></button>
  {:else}
    {#if S}<span class="hint" style="margin:0">Personas: márcalas como presentes en Recursos → Personas.</span>{/if}
  {/each}
  {#if PRES.length > 1}<button id="tPerRot" class={clase('tPerRot')} onclick={() => presionar('tPerRot')}>↻ Rotar presentes</button>{/if}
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
<Mando3D />
<div class="hint">Verde = al aire. <b>1er toque:</b> el cambio se ve solo en la <b>VISTA PREVIA</b> y el botón queda amarillo. <b>2º toque antes de 10 s:</b> sale al aire. Si no lo vuelves a tocar, se cancela solo. <b>Ocultar</b> algo que está al aire es inmediato: un solo toque.</div>
