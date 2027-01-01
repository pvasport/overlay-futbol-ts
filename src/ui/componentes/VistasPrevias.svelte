<!-- Columna derecha: vista previa en vivo (lo que está al aire) y pre-visualización.
     Ocultar una vista le quita la dirección al iframe, así no consume recursos. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { ui, guardarUI, vistas } from '../estado.svelte';
  import { panel } from '../panel/contexto.svelte';
  import { EQUIPO_LIVIANO } from '../panel/motor-musica';

  // revisión de un bloque de la tanda en VISTA PREVIA: solo el botón para cerrarla, debajo (nada encima de la imagen;
  // un botón preparado ya se ve amarillo, con su cuenta regresiva)
  let ahora = $state(Date.now());
  onMount(() => { const t = setInterval(() => (ahora = Date.now()), 500); return () => clearInterval(t); });
  const revision = $derived.by(() => { void ahora; return !!panel()?.revisionTanda(); });

  // En celulares y tablets parten ocultas (cada una es un overlay completo: videos, 3D…, y con la tanda al aire
  // el teléfono se quedaba sin memoria). Si las muestras, se recuerda; ahí van sin videos y de a una.
  const oculta = (v: boolean | undefined) => v === false || (v === undefined && EQUIPO_LIVIANO);
  const oculta1 = $derived(oculta(ui.pv));
  const oculta2 = $derived(oculta(ui.pv2) || (EQUIPO_LIVIANO && !oculta1));

  // en el celular, una sola a la vez: abrir una cierra la otra
  function alternar(k: 'pv' | 'pv2'): void {
    if ((ui[k] = oculta(ui[k])) && EQUIPO_LIVIANO) ui[k === 'pv' ? 'pv2' : 'pv'] = false;
    guardarUI();
  }

  /** Cambiar el ancho arrastrando la esquina izquierda (cada ventana por separado). */
  function arrastrar(e: PointerEvent, n: 1 | 2): void {
    const g = e.currentTarget as HTMLElement, caja = g.parentElement!, k = n === 1 ? 'pvw1' : 'pvw2';
    const x0 = e.clientX, w0 = caja.offsetWidth;
    g.setPointerCapture(e.pointerId); e.preventDefault();
    const mover = (ev: PointerEvent) => { ui[k] = Math.round(Math.min(Math.min(960, innerWidth * .6), Math.max(260, w0 + (x0 - ev.clientX)))); };
    const soltar = () => { g.removeEventListener('pointermove', mover); g.removeEventListener('pointerup', soltar); g.removeEventListener('pointercancel', soltar); guardarUI(); };
    g.addEventListener('pointermove', mover); g.addEventListener('pointerup', soltar); g.addEventListener('pointercancel', soltar);
  }
  const ancho = (w: number | undefined) => (w ? w + 'px' : null);
</script>

<aside class="colpv">
  <div class="pvbox" id="pvBox1" class:off={oculta1} style:width={ancho(ui.pvw1)}>
    <div class="pvhead"><b><i class="pvdot live"></i>AL AIRE</b><button id="pvTg" onclick={() => alternar('pv')}>{oculta1 ? 'Mostrar' : 'Ocultar'}</button></div>
    <div class="preview" id="pv"><iframe id="pvf" title="preview" src={!oculta1 && vistas[1] ? vistas[1] : undefined}></iframe></div>
    <div class="pvoff hint" id="pvOff">AL AIRE oculta (ahorra memoria).</div>
    <div class="pvgrip" data-grip="1" title="Arrastra para cambiar el tamaño" role="separator" aria-orientation="vertical" onpointerdown={e => arrastrar(e, 1)}>⋮</div>
  </div>
  <div class="pvbox pvw" id="pvBox2" class:off={oculta2} style:width={ancho(ui.pvw2)}>
    <div class="pvhead"><b><i class="pvdot pre"></i>VISTA PREVIA</b><button id="pvTg2" onclick={() => alternar('pv2')}>{oculta2 ? 'Mostrar' : 'Ocultar'}</button></div>
    <div class="preview" id="pv2"><iframe id="pvf2" title="vista previa" src={!oculta2 && vistas[2] ? vistas[2] : undefined}></iframe></div>
    {#if revision}<div class="row pvrev"><span>👁 Vista Previa de un bloque de la tanda (no sale al aire)</span><button id="tdRevX" class="mini">✕ Apagar Vista Previa</button></div>{/if}
    <div class="pvoff hint" id="pvOff2">Vista previa oculta.</div>
    <div class="hint pvwhelp"><b>Mostrar en pantalla</b>: 1er toque = se ve aquí (amarillo). 2º toque antes de 10 s = pasa a AL AIRE. Ocultar: un toque.</div>
    <div class="pvgrip" data-grip="2" title="Arrastra para cambiar el tamaño" role="separator" aria-orientation="vertical" onpointerdown={e => arrastrar(e, 2)}>⋮</div>
  </div>
</aside>
