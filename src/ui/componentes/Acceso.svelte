<!-- Pantalla de acceso: correo y contraseña de la nube (Firebase). Tapa el panel hasta entrar, y mientras cargan sus datos. -->
<script lang="ts">
  import { acceso } from '../panel/acceso.svelte';
  import { panel } from '../panel/contexto.svelte';
  let email = $state(''), clave = $state(''), ocupado = $state(false);
  async function entrar(e: Event): Promise<void> {
    e.preventDefault(); if (ocupado || !email || !clave) return;
    ocupado = true; acceso.error = '';
    const err = await panel()?.entrar(email, clave) ?? '';
    ocupado = false; if (err) acceso.error = err; else clave = '';
  }
</script>

{#if acceso.ver}
  <div class="dlgvelo accvelo">
    <form class="dlgbox accbox" id="acceso" onsubmit={entrar}>
      <h2>⚽ Panel de control</h2>
      <p>Entra con tu usuario para cargar tus partidos, logos y tandas en este navegador.</p>
      <label>Correo<input id="accEmail" type="email" autocomplete="username" bind:value={email} required></label>
      <label>Contraseña<input id="accClave" type="password" autocomplete="current-password" bind:value={clave} required></label>
      {#if acceso.error}<div class="accerr" id="accErr" role="alert">{acceso.error}</div>{/if}
      <button id="accEntrar" class="go" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
    </form>
  </div>
{:else if acceso.cargando}
  <div class="dlgvelo accvelo" id="accCargando" role="status">
    <div class="dlgbox accbox"><h2>☁ Cargando tus datos…</h2><p>Partidos, tandas, Biblioteca y catálogo desde la nube. Toma unos segundos.</p></div>
  </div>
{/if}
