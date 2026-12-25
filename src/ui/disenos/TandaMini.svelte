<!-- Tanda en pequeño: encender/apagar el perfil elegido en la pestaña Tanda y qué bloque va.
     En teléfono/iPad (K3): un botón por tanda (un toque la enciende, cambia a ella o la apaga) con barra por bloques. -->
<script lang="ts">
  import { estado } from '../panel/contexto.svelte';
  import { tandaFoto, perfil, perfilAlAire, planCualquiera, nombre, encenderApagar, cambiarPerfil } from '../panel/tanda.svelte';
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
  /** K3: por tanda, sus bloques que corren; la que está al aire con el avance de cada uno (1 hecho, 0–1 el actual, 0 los que vienen). */
  const k3 = $derived.by(() => !Tt || !S ? [] : TND_PROFS.map(([k, n, ic]) => {
    const bs = Tt.profiles[k].blocks.map((b, i) => [b, i] as const).filter(([b]) => TND_corre(b, S)), aire = enc && prof === k;
    const ya = aire ? bs.findIndex(([, i]) => i === p.idx) : -1;
    return { k, n, ic, aire, info: aire && ya >= 0 ? `bloque ${ya + 1} de ${bs.length}` : TND_fmt(TND_total(TND_useProf(Object.create(Tt), k), S).total),
      segs: bs.map((_, j) => (!aire || ya < 0 || j > ya ? 0 : j < ya ? 1 : p.prog ?? 1)) };
  }));
  function tocar(k: PerfilTanda): void { if (perfil() !== k) cambiarPerfil(k); encenderApagar(); }
  const dur = (b: BloqueTanda) => ' · ' + TND_fmt(TND_secs(b));   // (la duración real: la cuenta regresiva, la cortina y los videos fijan la suya)
</script>

<div class="dz-tanda">
  <div class="dz-k3">{#each k3 as x (x.k)}<button class="dz-k3b" class:on={x.aire} data-tk={x.k} onclick={() => tocar(x.k)}><span class="dz-k3i">{x.ic}</span>{x.n}<small>{x.aire ? 'al aire · ' : ''}{x.info}</small><span class="dz-tsg">{#each x.segs as v, j (j)}<i style="--p:{v}"></i>{/each}</span></button>{/each}</div>
  <button class="dz-tpw" class:on={enc} data-dz="tanda" onclick={encenderApagar}>⏻ {enc ? `${TND_PNAME[prof]} al aire — apagar` : `Encender ${TND_PNAME[prof]}`}</button>
  {#if actual}<div class="dz-tl"><b>▶ {nombre(actual)}</b></div>{/if}
  <div class="dz-tl">{siguiente ? `${enc ? 'Siguiente' : 'Empieza con'}: ${nombre(siguiente)}${dur(siguiente)}` : enc ? 'Último bloque' : 'Sin bloques incluidos'}</div>
</div>
