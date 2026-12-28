<!-- Efectos en pequeño (Consola en teléfono/iPad y Táctil): los ambientes (un toque enciende o cruza, otro apaga), los
     volúmenes de ambiente y de efectos con − y + (de a 5 %) y la botonera de efectos (un toque lanza, otro detiene).
     Usa las mismas acciones que la pestaña Efectos. -->
<script lang="ts">
  import { estado } from '../panel/contexto.svelte';
  import { efectoTocar, efectoVolumen, ambienteAlternar, ambienteVolumen } from '../panel/acciones';
  import { ahoraVivo } from './vivo.svelte';
  import VolumenPM from '../componentes/VolumenPM.svelte';
  const S = $derived(estado());
  const t = $derived(ahoraVivo());
  const suena = $derived(S?.fx && fxPos(S.fx, t) >= 0 ? S.fx.id : '');
</script>

<div class="dz-efx">
  <div class="dz-k3 dz-amb3">{#each AMB_LISTA as a (a.id)}{@const on = S?.amb?.id === a.id}<button class="dz-k3b" class:on data-amb-c={a.id} aria-pressed={on} onclick={() => ambienteAlternar(a.id)}><span class="dz-k3i">{a.ic}</span>{a.c}<small>{on ? 'sonando' : 'loop'}</small></button>{/each}</div>
  <VolumenPM etiqueta="Ambiente" k="amb" valor={(S?.amb?.vol ?? FX_VOL) * 100} fijar={ambienteVolumen} />
  <VolumenPM etiqueta="Efectos" k="fx" valor={(S?.fx?.vol ?? FX_VOL) * 100} fijar={efectoVolumen} />
  {#each FX_LISTA as f (f.id)}<button class="dz-fxb" class:on={suena === f.id} data-fx-c={f.id} onclick={() => efectoTocar(suena === f.id ? '' : f.id)}>{suena === f.id ? '■ Detener ' + f.name : f.ic + ' ' + f.name}</button>{/each}
</div>
