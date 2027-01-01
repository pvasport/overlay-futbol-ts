<!-- Sistema → Versión: la que tiene este panel, la publicada y el botón para traer la última. -->
<script lang="ts">
  import { version, hayNueva, revisarVersion, actualizar } from '../panel/version.svelte';
  import { registro, descargarRegistro, borrarRegistro } from '../panel/registro.svelte';
  const nueva = $derived(hayNueva());
  $effect(() => { const e = document.getElementById('sum-version'); if (e) e.textContent = version.actual + (nueva ? ' · hay una nueva' : ''); });
</script>

<div class="row verrow">
  <span>Este panel: <b id="verActual">{version.actual}</b></span>
  {#if version.publicada}<span>Publicada: <b id="verPub" class:nueva>{version.publicada}</b></span>{/if}
</div>
{#if nueva}
  <div class="row"><button id="verAct" class="go" onclick={actualizar}>⬇ Actualizar a la {version.publicada}</button></div>
{:else}
  <div class="row"><button id="verBuscar" disabled={version.revisando} onclick={() => revisarVersion(true)}>{version.revisando ? 'Revisando…' : '🔄 Buscar actualización'}</button>
    {#if version.publicada && !version.revisando}<span class="hint" style="margin:0">✔ Es la última</span>{/if}</div>
{/if}
<div class="hint solopc">El panel revisa solo cada 15 minutos y al volver a la página. "Actualizar" baja la última versión sin borrar tus datos, música ni videos.</div>
<div class="row" id="regRow"><span>Registro del panel: <b id="regN">{registro.n}</b> notas · {registro.r} reinicios</span>
  <button id="regBaja" class="go" onclick={descargarRegistro}>⬇ Descargar</button><button id="regBorra" onclick={borrarRegistro}>Borrar</button></div>
