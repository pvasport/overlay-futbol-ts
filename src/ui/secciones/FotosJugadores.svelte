<!-- Fotos de los jugadores de un equipo (formación en estadio 3D): una por jugador, o varias juntas por el número del archivo. -->
<script lang="ts">
  import { seguir, panel } from '../panel/contexto.svelte';
  import { guardarFotos, encuadrar, quitarFotos } from '../panel/fotos';
  let { n, eq, lista }: { n: Lado; eq: string; lista: Jugador[] } = $props();
  let abierto = $state('');
  const fotos = $derived(seguir(c => lista.map(p => ({ p, src: urlSegura(c.L[claveFoto(eq, p.name)]), e: encuadreFoto(c.L[claveFoto(eq, p.name) + '#']) }))) ?? []);
  const con = $derived(fotos.filter(f => f.src));
  function archivos(e: Event): File[] { const i = e.currentTarget as HTMLInputElement, f = [...(i.files || [])]; i.value = ''; return f; }
  async function varias(e: Event): Promise<void> {
    const fs = archivos(e), pares: [string, File][] = [], mal: string[] = [];
    for (const f of fs) { const num = /\d+/.exec(f.name)?.[0], p = lista.find(x => !!num && +x.num === +num); if (p) pares.push([p.name, f]); else mal.push(f.name); }
    const ok = await guardarFotos(eq, pares);
    panel()?.toast(`${ok} foto${ok === 1 ? '' : 's'} asignada${ok === 1 ? '' : 's'}` + (mal.length ? ` · sin jugador con ese número: ${mal.slice(0, 3).join(', ')}` : ''), !mal.length);
  }
</script>

<div class="fj3" data-fj3={n}>
  {#each fotos as { p, src, e } (p.name)}
    <div class="f3">
      {#if src}<button class="cara" style:background-image="url({src})" aria-label="Encuadrar la foto de {p.name}" aria-expanded={abierto === p.name} onclick={() => (abierto = abierto === p.name ? '' : p.name)}></button>
      {:else}<label class="cara" title="Subir foto de {p.name}">＋<input type="file" accept="image/*" hidden data-f3={n + '-' + p.num} onchange={async x => { const [f] = archivos(x); if (f) await guardarFotos(eq, [[p.name, f]]); }}></label>{/if}
      <small>{p.num} {p.name.split(' ').pop()}</small>
      {#if src && abierto === p.name}
        <div class="aj">
          <label>Acercar<input type="range" min=".6" max="2.6" step=".05" value={e.z} data-f3z onchange={x => encuadrar(eq, p.name, +x.currentTarget.value, e.y)}></label>
          <label>Subir o bajar<input type="range" min="-.6" max=".6" step=".02" value={e.y} data-f3y onchange={x => encuadrar(eq, p.name, e.z, +x.currentTarget.value)}></label>
          <button class="mini warn" data-f3x onclick={() => { abierto = ''; quitarFotos(eq, [p.name]); }}>Quitar foto</button>
        </div>
      {/if}
    </div>
  {:else}<span class="hint">Carga primero el plantel.</span>{/each}
</div>
{#if lista.length}<div class="row"><label class="mini filebtn">Subir varias<input type="file" accept="image/*" multiple hidden data-f3v={n} onchange={varias}></label>
  {#if con.length}<button class="mini warn" onclick={() => quitarFotos(eq, con.map(f => f.p.name))}>Quitar las {con.length}</button>{/if}</div>{/if}
