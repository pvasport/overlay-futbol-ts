<!-- Tanda en pequeño: encender/apagar el perfil elegido en la pestaña Tanda y qué bloque va. -->
<script lang="ts">
  import { estado } from '../panel/contexto.svelte';
  import { tandaFoto, perfil, perfilAlAire, planCualquiera, nombre, encenderApagar } from '../panel/tanda.svelte';
  import { ahoraVivo } from './vivo.svelte';
  const S = $derived(estado());
  const Tt = $derived(tandaFoto());
  const t = $derived(ahoraVivo());
  const p = $derived(planCualquiera(Tt, S, t));
  const enc = $derived(!!S?.tanda?.on && !p.ended);
  const prof = $derived(S && enc ? perfilAlAire(S) : perfil());
  const bloques = $derived(Tt && S ? Tt.profiles[prof]?.blocks ?? [] : []);
  const actual = $derived(enc && p.idx >= 0 ? bloques[p.idx] : null);
  const siguiente = $derived.by(() => {
    const en = bloques.map((b, i) => [b, i] as const).filter(([b]) => b.on);
    if (!en.length) return null;
    if (!enc || p.idx < 0) return en[0][0];
    return (en.find(([, i]) => i > p.idx) ?? null)?.[0] ?? null;
  });
  const dur = (b: BloqueTanda) => ' · ' + TND_fmt(TND_secs(b));   // (la duración real: la cuenta regresiva, la cortina y los videos fijan la suya)
</script>

<div class="dz-tanda">
  <button class="dz-tpw" class:on={enc} data-dz="tanda" onclick={encenderApagar}>⏻ {enc ? `${TND_PNAME[prof]} al aire — apagar` : `Encender ${TND_PNAME[prof]}`}</button>
  {#if actual}<div class="dz-tl"><b>▶ {nombre(actual)}</b></div>{/if}
  <div class="dz-tl">{siguiente ? `${enc ? 'Siguiente' : 'Empieza con'}: ${nombre(siguiente)}${dur(siguiente)}` : enc ? 'Último bloque' : 'Sin bloques incluidos'}</div>
</div>
