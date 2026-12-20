<!-- Sistema → Diseño del panel: Clásico, Consola o Táctil. Se guarda en este dispositivo. -->
<script lang="ts">
  import { diseno, disenoActivo, elegirDiseno, disenoAuto, ANCHO_CELULAR, type Diseno } from '../estado.svelte';
  const OPCIONES: { id: Diseno; letra: string; nombre: string; desc: string; ideal: string }[] = [
    { id: 'clasico', letra: 'Original', nombre: 'Clásico', desc: 'Pestañas por etapa (Pre-Live, OnLive, Tanda, Música…).', ideal: 'Para: aprender y preparar' },
    { id: 'consola', letra: 'Opción A', nombre: 'Consola', desc: 'Una pantalla tipo mesa de switcher: teclas PREVIO / TOMAR, marcador y reloj gigantes, tanda y música a mano.', ideal: 'Para: operar en vivo en notebook' },
    { id: 'tactil', letra: 'Opción B', nombre: 'Táctil', desc: 'Una columna con barra inferior de 4 accesos, botones grandes para el pulgar y la tanda se lanza deslizando.', ideal: 'Para: operar desde el celular' },
  ];
  const activo = $derived(disenoActivo());
</script>

<div class="dz-sel">
  {#each OPCIONES as o (o.id)}
    <button class="dz-opc" class:sel={diseno.d === o.id} data-opcion={o.id} aria-pressed={diseno.d === o.id} onclick={() => elegirDiseno(o.id)}>
      <span class="dz-letra">{o.letra}</span><span class="dz-onom">{o.nombre}</span><span class="dz-odesc">{o.desc}</span><span class="dz-oideal">{o.ideal}</span>
      <span class="dz-ochip">{diseno.d === o.id ? '✓ En uso' : 'Activar'}</span>
    </button>
  {/each}
</div>
<label class="dz-auto"><input type="checkbox" id="dzAuto" checked={diseno.auto} onchange={e => disenoAuto(e.currentTarget.checked)}> En pantallas angostas (celular) usar siempre <b>Táctil</b></label>
{#if activo !== diseno.d}<div class="hint">Ahora se ve <b>Táctil</b> porque esta pantalla mide menos de {ANCHO_CELULAR} px.</div>{/if}
<div class="hint">El marcador, la tanda, la música y el overlay funcionan igual en los tres diseños: solo cambia cómo se ven los botones. Se guarda en este equipo, así el celular puede usar uno y el notebook otro. El modo día/noche se combina con cualquiera.</div>
