<!-- Sección "Sala y links": código de sala, links para OBS y para el panel, crear sala nueva o mover todo a una. -->
<script lang="ts">
  import { acceso } from '../panel/acceso.svelte';   // (con la nube, los datos son del usuario: no hay sala vacía)
  import { seguir, panel } from '../panel/contexto.svelte';
  import BotonConfirmar from '../componentes/BotonConfirmar.svelte';
  import { moverSala } from '../panel/sala';
  const sala = $derived(seguir(c => c.sala) ?? '');
  import { credencialesObs } from '../panel/red';
  const dir = location.href.split('?')[0].replace(/[^/]*$/, '');
  const obs = credencialesObs(), red = paramsRed(obs);
  // el link de OBS lleva los servidores elegidos y, si va el privado, el usuario de OBS (después de #); el del panel, sin claves
  const links = $derived(sala ? { overlay: dir + 'overlay.html?sala=' + sala + red.q + red.h, panel: dir + 'control.html' + (Nube.activa() ? red.q.replace(/^&/, '?') : '?sala=' + sala + red.q) } : { overlay: '', panel: '' });

  let copiado = $state<'' | 'overlay' | 'panel'>('');
  function copiar(k: 'overlay' | 'panel', e: MouseEvent): void {
    const inp = (e.currentTarget as HTMLElement).previousElementSibling as HTMLInputElement; inp.select();
    const listo = () => { copiado = k; setTimeout(() => { if (copiado === k) copiado = ''; }, 1500); };
    (navigator.clipboard ? navigator.clipboard.writeText(inp.value) : Promise.reject()).then(listo)
      .catch(() => { try { document.execCommand('copy'); listo(); } catch (er) { /* sin portapapeles */ } });
  }
  function nueva(): void {
    panel()?.cambiarSala(randomRoom());
  }
</script>

<div class="row"><span>Código de sala:</span><span class="room" id="roomCode">{sala}</span></div>
{#if sala && sala.length < 8}<div class="hint warnbox" id="salaDebil">⚠ Este código es corto y fácil de adivinar: cualquiera que lo adivine controla el marcador. Usa <b>Recrear sala</b> (código seguro de 8 caracteres).</div>{/if}
<label>Overlay → pégalo en OBS como Fuente de navegador (1920×1080)</label>
<div class="link"><input type="text" id="lnkOverlay" readonly value={links.overlay}><button data-copy="lnkOverlay" onclick={e => copiar('overlay', e)}>{copiado === 'overlay' ? '¡Copiado!' : 'Copiar'}</button></div>
{#if RED !== 'publico'}<div class="hint" id="lnkPriv">{obs ? '🔒 Este link incluye la clave de OBS del servidor privado: pégalo solo en OBS y no lo compartas.' : '⚠ Falta el usuario de OBS del servidor privado (Sistema → Conexión con OBS): sin él, OBS no se conecta al privado.'}</div>{/if}
<label>Panel de control → ábrelo en cualquier navegador, celular o tablet</label>
<div class="link"><input type="text" id="lnkPanel" readonly value={links.panel}><button data-copy="lnkPanel" onclick={e => copiar('panel', e)}>{copiado === 'panel' ? '¡Copiado!' : 'Copiar'}</button></div>
<div class="row" style="margin-top:6px"><button id="moverSala" onclick={moverSala}>Recrear sala (código nuevo)</button>{#if !acceso.usuario}<BotonConfirmar id="newRoom" class="warn" accion={nueva}>Crear sala nueva (vacía)</BotonConfirmar>{/if}
<span class="hint" style="margin:0">{acceso.usuario ? 'El link del panel es el mismo para todos: cada uno entra con su cuenta y abre su propia sala.' : 'Todos los que abran el panel con este link controlan el mismo marcador. No compartas el link del panel con quien no deba controlarlo.'}</span></div>
