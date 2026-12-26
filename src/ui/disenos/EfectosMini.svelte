<!-- Efectos en pequeño (Consola en teléfono/iPad y Táctil): los ambientes (un toque enciende o cruza, otro apaga), los
     volúmenes de ambiente y de efectos con − y + (de a 5 %) y la botonera de efectos (un toque lanza, otro detiene).
     Usa las mismas acciones que la pestaña Efectos. -->
<script lang="ts">
  import { estado } from '../panel/contexto.svelte';
  import { efectoTocar, efectoVolumen, ambienteAlternar, ambienteVolumen } from '../panel/acciones';
  import { ahoraVivo } from './vivo.svelte';
  const S = $derived(estado());
  const t = $derived(ahoraVivo());
  const suena = $derived(S?.fx && fxPos(S.fx, t) >= 0 ? S.fx.id : '');
  const vols = $derived([['Ambiente', S?.amb?.vol ?? FX_VOL, ambienteVolumen, 'amb'], ['Efectos', S?.fx?.vol ?? FX_VOL, efectoVolumen, 'fx']] as const);
</script>

<div class="dz-efx">
  <div class="dz-k3 dz-amb3">{#each AMB_LISTA as a (a.id)}{@const on = S?.amb?.id === a.id}<button class="dz-k3b" class:on data-amb-c={a.id} aria-pressed={on} onclick={() => ambienteAlternar(a.id)}><span class="dz-k3i">{a.ic}</span>{a.name.replace('Ambiente n', 'N').replace('Barra con bombo', 'Bombo')}<small>{on ? 'sonando' : 'loop'}</small></button>{/each}</div>
  {#each vols as [n, v, fijar, k] (k)}{@const p = Math.round(v * 100)}
    <div class="dz-vol" data-vol={k}><span>{n}</span><button aria-label="Bajar {n.toLowerCase()}" disabled={p <= 0} onclick={() => fijar(p - 5)}>−</button><b><i style:width="{p}%"></i>{p}%</b><button aria-label="Subir {n.toLowerCase()}" disabled={p >= 100} onclick={() => fijar(p + 5)}>+</button></div>
  {/each}
  {#each FX_LISTA as f (f.id)}<button class="dz-fxb" class:on={suena === f.id} data-fx-c={f.id} onclick={() => efectoTocar(suena === f.id ? '' : f.id)}>{suena === f.id ? '■ Detener ' + f.name : f.ic + ' ' + f.name}</button>{/each}
</div>
