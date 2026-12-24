<!-- Sección "Tanda comercial de entretiempo": perfiles (Comienzo · Entretiempo · Final), Control, Editar bloques y General.
     Lógica: src/ui/panel/tanda.svelte.ts. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import TandaControl from './tanda/TandaControl.svelte';
  import TandaEditor from './tanda/TandaEditor.svelte';
  import TandaGeneral from './tanda/TandaGeneral.svelte';
  import { panel } from '../panel/contexto.svelte';
  import { td, tandaFoto, estado, perfil, perfilAlAire, sugerido, cambiarPerfil, aviso, avisoAccion, iniciarSeguimiento } from '../panel/tanda.svelte';
  onMount(iniciarSeguimiento);
  const S = $derived(estado());
  const Tt = $derived(tandaFoto());
  const perfiles = $derived.by(() => {
    void td.tic; if (!Tt || !S) return [];
    const t = panel()?.ahora() ?? Date.now(), TA = panel()?.TA, aire = S.tanda?.on && TA ? !TND_plan(TA, S, t).ended : false   /* (la que está al aire: la del partido activo) */, sug = sugerido(S);
    return TND_PROFS.map(([k, n, ic]) => ({ k, n, ic, aire: aire && perfilAlAire(S) === k, sug: k === sug, bloques: Tt.profiles[k].blocks.length, total: TND_fmt(TND_total(TND_useProf(Object.create(Tt), k), S).total) }));
  });
  const PESTANAS = [['ctl', '📺 Control'], ['ed', '✏️ Editar bloques'], ['gen', '⚙️ General']] as const;
</script>

<div id="tdk">
  <div class="tdprofs" id="tdProfs">
    {#each perfiles as x (x.k)}<button data-tdprof={x.k} class="{x.k === perfil() ? 'on' : ''}{x.aire ? ' onair' : ''}" onclick={() => cambiarPerfil(x.k)}><span class="air"></span>{x.ic} {x.n}<small>{x.bloques} bloques · {x.total}{#if x.sug} · <span class="sug">★ sugerido</span>{/if}</small></button>{/each}
  </div>
  <div class="tdtabs">{#each PESTANAS as [k, txt] (k)}<button data-tds={k} class:on={td.sub === k} onclick={() => (td.sub = k)}>{txt}</button>{/each}</div>
  <div class="tdpane" class:on={td.sub === 'ctl'} id="tdp-ctl"><TandaControl /></div>
  <div class="tdpane" class:on={td.sub === 'ed'} id="tdp-ed"><TandaEditor /></div>
  <div class="tdpane" class:on={td.sub === 'gen'} id="tdp-gen"><TandaGeneral /></div>
  <div id="tdToast" class:show={aviso.visible}><span>{aviso.msg}</span><button style:display={aviso.btn ? null : 'none'} onclick={avisoAccion}>{aviso.btn}</button></div>
</div>
