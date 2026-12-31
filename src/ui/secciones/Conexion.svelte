<!-- Sección "Conexión con OBS": servidores, confirmaciones, medidor de red, disco de OBS y reenvío. -->
<script lang="ts">
  import { cambiar, panel } from '../panel/contexto.svelte';
  import { vistaConexion } from '../panel/conexion.svelte';
  import { confirmar } from '../panel/confirmacion.svelte';
  import { intrusos, olvidarDispositivos, nombreDispositivo } from '../panel/intrusos.svelte';
  import Servidores from '../componentes/Servidores.svelte';
  const hora = (t: number) => new Date(t).toLocaleString('es-CL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const v = $derived(vistaConexion());
  // resumen en el título de la sección
  $effect(() => { if (!v) return; const e = document.getElementById('sum-conexion'); if (e && e.textContent !== v.boton.txt) e.textContent = v.boton.txt; });
  async function borrarDisco(): Promise<void> {
    if (!await confirmar('¿Borrar los archivos guardados en el computador de OBS y volver a descargarlos?\n\nEl overlay de OBS se recargará (tarda unos segundos). Tus datos del panel NO se borran.', { si: '🗑 Borrar y descargar' })) return;
    cambiar((S, c) => { S.sys = Object.assign({}, S.sys, { purge: Date.now() }); c.toast('Orden enviada a OBS'); });
  }
</script>

<div id="cxk">
  <Servidores />
  <div class="cxrow"><b>Servidores</b><span id="cxBr">{v?.servidores ?? ''}</span></div>
  <div class="cxrow"><b>Overlay de OBS</b><span id="cxObs">{v?.obs ?? '⚪ sin datos todavía'}</span></div>
  {#if v?.fallo}<div class="cxrow"><b>Error en OBS</b><span id="cxFallo" class="e">{v.fallo}</span></div>{/if}
  <div class="cxrow"><b>Último cambio</b><span id="cxAck" class={v?.ackError ? 'e' : ''}>{v?.ack ?? '—'}</span></div>
  <div class="cxrow"><b>Retardo de avisos</b><span id="cxLat">{v?.lat ?? '— (aparece al hacer el primer cambio)'}</span></div>
  <div class="cxrow"><b>Música en OBS</b><span id="cxMus">{v?.mus ?? '—'}</span></div>
  <div class="cxrow"><b>Videos en OBS</b><span id="cxVid">{v?.vid ?? '—'}</span></div>
  <div class="cxrow"><b>Preparación al aire</b><span id="cxPrep">{v?.prep ?? '—'}</span></div>
  <div class="cxrow"><b>Cortes de conexión</b><span id="cxCut">{v?.cortes ?? '—'}</span></div>
  <div class="cxrow"><b>Guardado en disco de OBS</b><span id="cxDisk">{v?.disco ?? '—'}</span><button id="cxPurge" class="sm" onclick={borrarDisco}>🗑 Borrar y volver a descargar</button></div>
  <details class="cxreg" id="cxReg"><summary><b>Cambios de otros dispositivos</b> ({intrusos.registro.length})</summary>
    {#each intrusos.registro as r (r)}<div class="cxrow"><span>{hora(r.at)}</span><span>{nombreDispositivo(r.dev)} · {r.tema}{r.n > 1 ? ` ×${r.n}` : ''}{r.guardado ? ' (guardado antes)' : ''}</span></div>
    {:else}<div class="hint">Ninguno: solo este panel ha hecho cambios.</div>{/each}
    {#if intrusos.registro.length}<button id="cxOlvidar" class="sm" onclick={olvidarDispositivos}>Olvidar dispositivos y registro</button>{/if}
    <div class="hint">Si un dispositivo que no conoces cambia la sala, aparece un aviso arriba. Ojo: avisa, pero no impide el cambio; para impedirlo hace falta el servidor privado con cuentas.</div>
  </details>
  <div class="row" style="margin-top:8px"><button id="cxResend" onclick={() => panel()?.reenviarTodo()}>🔄 Reenviar todo a OBS</button>
  <span class="hint" style="margin:0">Vuelve a enviar marcador, logos, planteles y tanda. Úsalo si en OBS ves algo distinto a lo que muestra este panel.</span></div>
  <div class="hint">Cada cambio sale por todos los servidores en uso a la vez; si uno se cae, los otros siguen funcionando. OBS guarda la música y los videos en el disco de ese computador, así al aire no depende de la red; confirma cada cambio y, cada 3 minutos, vuelve a pedir todos los datos.</div>
</div>
