<!-- Pestaña Tanda: la tanda del partido activo (las de los demás partidos no se muestran; si no hay activo, todas).
     No se crean ni se borran aquí: nacen y se van con su partido (Pre-Live). Solo la del partido activo sale al aire.
     Imágenes, videos y {datos} se guardan en Recursos. El contenido de la tanda está en Tanda.svelte. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { estado, panel } from '../panel/contexto.svelte';
  import { ui, guardarUI } from '../estado.svelte';
  import { iniciarSeguimiento } from '../panel/tanda.svelte';
  import Seccion from '../componentes/Seccion.svelte';
  import FilaPlegable from '../componentes/FilaPlegable.svelte';
  import Tanda from './Tanda.svelte';
  onMount(iniciarSeguimiento);   // (sigue la tanda al aire aunque no haya ninguna fila abierta)
  const S = $derived(estado());
  /** Fila abierta: el id de un partido, o '' (ninguna). La primera vez, la tanda del partido activo. */
  const abierta = $derived(ui.tdPartido === undefined ? S?.partidoActivo ?? '' : (ui.tdPartido as string) || '');
  function abrir(k: string): void {
    ui.tdPartido = k; guardarUI();
    if (k) panel()?.elegirTanda(k);
  }
  // solo se ve la tanda del partido activo: si la que se editaba era la de otro, pasa a la del activo
  let visto = '';
  $effect(() => { const a = S?.partidoActivo; if (a && a !== visto) { visto = a; untrack(() => { if (ui.tdPartido !== a) abrir(a); }); } });
</script>

<section class="wide ptsec" data-sec="tandas">
  {#each (S?.partidos ?? []).filter(p => !S!.partidoActivo || p.id === S!.partidoActivo) as p, i (p.id)}
    {@const activa = p.id === S!.partidoActivo}
    {@const es = abierta === p.id || !!S!.partidoActivo}
    <FilaPlegable abierta={es} activo={activa} fila={{ 'data-tdfila': i }} cab={{ 'data-tdabrir': i }} alternar={() => abrir(es ? '' : p.id)}>
      {#snippet cabecera()}<span class="ptnom">📺 Tanda · {#if p.def}<span class="ptdef">DEFAULT</span> {/if}{nombrePartido(datosDe(S!, p.id)!)}</span>
        {#if activa}<span class="ptbadge">● Activa</span>{:else}<span class="ptbadge off">sin activar</span>{/if}{/snippet}
      <Seccion clave="tanda" titulo="Tanda comercial" clase="wide"><Tanda /></Seccion>
    </FilaPlegable>
  {/each}
  <div class="hint solopc">Cada partido tiene su tanda (se crea y se borra con el partido, en Pre-Live; un partido nuevo parte con una copia de la tanda DEFAULT). Solo la tanda del partido activo sale al aire; las demás se pueden preparar y revisar en la Pre-visualización. Las imágenes, videos y datos que usan se guardan en Recursos.</div>
</section>
