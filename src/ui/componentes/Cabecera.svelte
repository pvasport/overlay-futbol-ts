<!-- Cabecera: guardado, tema, bloqueo "Partido en curso", estado de OBS y de la conexión.
     El guardado, el candado y el estado de conexión los escribe el código del panel (por id); el indicador de OBS es Svelte. -->
<script lang="ts">
  import BotonTema from './BotonTema.svelte';
  import { vistaConexion } from '../panel/conexion.svelte';
  import { ui, guardarUI } from '../estado.svelte';
  import { acceso } from '../panel/acceso.svelte';
  import { panel } from '../panel/contexto.svelte';
  const cx = $derived(vistaConexion());
  /** Clic en el indicador de OBS: abre Sistema → Conexión con OBS. */
  function verConexion(): void {
    ui.tab = 'sys'; guardarUI(); window.scrollTo({ top: 0 });
    setTimeout(() => document.querySelector('[data-sec="conexion"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }
</script>

<header>
  <h1>⚽ Panel de control – Marcador</h1>
  <span id="syncSt" class="sy" title="Estado del guardado"></span>{#if acceso.usuario}<span class="accus" class:off={!acceso.nubeOk} id="accUsuario" title={acceso.nube}>{acceso.nubeOk ? '☁' : '⚠'} {acceso.usuario}{acceso.admin ? ' · admin' : ''}<button id="accSalir" onclick={() => panel()?.salir()}>Salir</button></span>{/if}<BotonTema /><button id="lockBtn" class="lockb" title={'Bloqueo "Partido en curso": protege equipos, logos, textos y colores de cambios por error'}>🔓 Pre-partido editable</button><button id="obsSt" class={cx?.boton.cls ?? 'obs'} title={cx?.boton.title ?? 'Estado del overlay de OBS y de los servidores (clic para ver detalles)'} onclick={verConexion}>{cx?.boton.txt ?? '⚪ OBS'}</button><span id="status" class="st">Conectando…</span>
</header>
