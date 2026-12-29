<!-- Fotos de los jugadores de un equipo (formación en estadio 3D): una por jugador, o varias juntas por el número del archivo.
     Las que quedan sin jugador (nómina con otro nombre) se avisan para pasarlas a quien corresponda. -->
<script lang="ts">
  import { seguir, panel } from '../panel/contexto.svelte';
  import { guardarFotos, encuadrar, quitarFotos, pasarFoto } from '../panel/fotos';
  let { n, eq, lista }: { n: Lado; eq: string; lista: Jugador[] } = $props();
  let abierto = $state('');
  const fotos = $derived(seguir(c => [...new Map(lista.map(p => [claveFoto(c.L, eq, p.name), p])).entries()].map(([k, p]) => ({ k, p, src: urlSegura(c.L[k]), e: encuadreFoto(c.L[k + '#']) }))) ?? []);
  const con = $derived(fotos.filter(f => f.src));
  const sueltas = $derived(seguir(c => { const pre = 'jug:' + nombreJug(eq, ''); return Object.keys(c.L).filter(k => !k.endsWith('#') && k.startsWith(pre) && !fotos.some(f => f.k === k)).map(k => ({ k, nombre: k.slice(pre.length), src: urlSegura(c.L[k]) })); }) ?? []);
  function archivos(e: Event): File[] { const i = e.currentTarget as HTMLInputElement, f = [...(i.files || [])]; i.value = ''; return f; }
  async function varias(e: Event): Promise<void> {
    const fs = archivos(e), pares: [string, File][] = [], mal: string[] = [];
    for (const f of fs) { const num = /\d+/.exec(f.name)?.[0], p = lista.find(x => !!num && +x.num === +num); if (p) pares.push([p.name, f]); else mal.push(f.name); }
    const ok = await guardarFotos(eq, pares);
    panel()?.toast(`Fotos asignadas: ${ok}` + (mal.length ? ` · sin jugador con ese número: ${mal.slice(0, 3).join(', ')}` : ''), !mal.length);
  }
</script>

<div class="fj3" data-fj3={n}>
  {#each fotos as { k, p, src, e } (k)}
    <div class="f3">
      {#if src}<button class="cara" style:background-image="url({src})" aria-label="Encuadrar la foto de {p.name}" aria-expanded={abierto === p.name} onclick={() => (abierto = abierto === p.name ? '' : p.name)}></button>
      {:else}<label class="cara" aria-label="Subir foto de {p.name}">＋<input type="file" accept="image/*" hidden data-f3={n + '-' + p.num} onchange={async x => { const [f] = archivos(x); if (f) await guardarFotos(eq, [[p.name, f]]); }}></label>{/if}
      <small>{p.num} {p.name.split(' ').pop()}</small>
      {#if src && abierto === p.name}
        <div class="aj"><small>UID {k.slice(4)}</small>
          <label>Acercar<input type="range" min=".6" max="2.6" step=".05" value={e.z} onchange={x => encuadrar(k, +x.currentTarget.value, e.y)}></label>
          <label>Subir o bajar<input type="range" min="-.6" max=".6" step=".02" value={e.y} onchange={x => encuadrar(k, e.z, +x.currentTarget.value)}></label>
          <button class="mini warn" onclick={() => { abierto = ''; quitarFotos([k]); }}>Quitar foto</button>
        </div>
      {/if}
    </div>
  {:else}<span class="hint">Carga primero el plantel.</span>{/each}
</div>
{#if lista.length}<div class="row"><label class="mini filebtn">Subir varias<input type="file" accept="image/*" multiple hidden data-f3v={n} onchange={varias}></label>
  {#if con.length}<button class="mini warn" onclick={() => quitarFotos(con.map(f => f.k))}>Quitar las {con.length}</button>{/if}</div>{/if}
{#if sueltas.length}<div class="f3s" data-f3s={n}><b>Fotos sin jugador en este plantel: {sueltas.length}</b>
  {#each sueltas as { k, nombre, src } (k)}
    <div><span class="cara" style:background-image="url({src})"></span><span>{nombre}</span>
      <select aria-label="Pasar la foto de {nombre} a" value="" onchange={e => pasarFoto(k, eq, e.currentTarget.value)}><option value="">Es de…</option>{#each fotos.filter(f => !f.src) as f (f.k)}<option value={f.p.name}>{f.p.num} {f.p.name}</option>{/each}</select>
      <button class="mini warn" onclick={() => quitarFotos([k])}>Quitar</button></div>
  {/each}</div>{/if}
