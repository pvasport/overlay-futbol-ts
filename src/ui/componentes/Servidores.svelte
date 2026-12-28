<!-- Servidores: públicos y/o privado (EMQX con usuario y clave). Se aplica recargando el panel (src/ui/panel/red.ts). -->
<script lang="ts">
  import { aplicarRed, credencialesPanel } from '../panel/red';
  import { confirmar } from '../panel/confirmacion.svelte';
  const cp = credencialesPanel();
  let pub = $state(RED !== 'privado'), priv = $state(RED !== 'publico');
  let usu = $state(cp?.u ?? 'panel'), clave = $state(cp?.p ?? '');
  const red = $derived<Red | null>(pub && priv ? 'ambos' : priv ? 'privado' : pub ? 'publico' : null);
  const faltaClave = $derived(priv && (!usu.trim() || !clave));
  const cambio = $derived(red !== RED || (priv && (usu !== (cp?.u ?? '') || clave !== (cp?.p ?? ''))));
  async function aplicar(): Promise<void> {
    if (!red || faltaClave) return;
    if (!await confirmar('¿Cambiar los servidores?\n\nEl panel se recargará. Después copia de nuevo el link del overlay (Sistema → Sala y links) y pégalo en OBS: el link lleva los servidores elegidos. Mejor hacerlo fuera de un partido.', { si: 'Aplicar' })) return;
    aplicarRed(red, priv ? { u: usu.trim(), p: clave } : null);
  }
</script>

<div class="srvsel" id="cxRed">
  <b>Servidores en uso</b>
  <label class="chk"><input type="checkbox" id="redPub" bind:checked={pub}> Públicos <span class="hint">(gratis y abiertos: cualquiera que sepa la sala puede escuchar o escribir)</span></label>
  <label class="chk"><input type="checkbox" id="redPriv" bind:checked={priv}> Privado <span class="hint">(EMQX: pide usuario y clave)</span></label>
  {#if priv}
    <div class="srvcred">
      <label>Usuario del panel<input id="privUsu" autocomplete="username" bind:value={usu}></label>
      <label>Clave del panel<input id="privClave" type="password" autocomplete="current-password" bind:value={clave}></label>
    </div>
    <div class="hint">La clave del panel queda en este navegador (y en tu cuenta). OBS no necesita clave: entra con su usuario de solo lectura «{OBS_LECTOR.u}», que debe existir en EMQX.</div>
  {/if}
  {#if !red}<div class="hint warnbox">Elige al menos uno.</div>{:else if faltaClave}<div class="hint warnbox">Completa usuario y clave del panel.</div>{/if}
  <button id="redAplicar" disabled={!red || faltaClave || !cambio} onclick={aplicar}>Aplicar (recarga el panel)</button>
</div>
