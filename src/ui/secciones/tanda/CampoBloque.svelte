<!-- Un campo del editor de bloques (texto, número, área, color, lista de opciones, imagen o lista de ítems).
     Los cambios los atiende el contenedor #tdFields por data-tdp (ruta del dato en el bloque). -->
<script lang="ts">
  import CampoBloque from './CampoBloque.svelte';
  import ImagenTanda from './ImagenTanda.svelte';
  import AvisoLlaves from '../../componentes/AvisoLlaves.svelte';
  let { f, v, ruta }: { f: CampoTanda; v: any; ruta: string } = $props();
  const k = $derived(f[0]), etiqueta = $derived(f[1]), tipo = $derived(f[2]), p = $derived(ruta + f[0]);
  const icono = (k: string) => `icons/${k === 'ig' ? 'instagram' : 'whatsapp'}.png`;
</script>

{#if tipo === 'text' && (k === 'ig' || k === 'wa')}
  <div class="tdf soc"><label><img src={icono(k)} alt="">{etiqueta}</label><div class="socin"><img src={icono(k)} alt=""><input type="text" data-tdp={p} value={v ?? ''} placeholder={k === 'ig' ? '@cuenta' : '+56 9 0000 0000'}></div></div>
{:else if tipo === 'text'}
  <div class="tdf"><label>{etiqueta}</label><input type="text" data-tdp={p} value={v ?? ''}><AvisoLlaves texto={v} /></div>
{:else if tipo === 'num'}
  {@const [mn, mx] = (f[3] as [number, number] | undefined) ?? [3, 60]}
  <div class="tdf"><label>{etiqueta}</label><input type="number" min={mn} max={mx} data-tdp={p} value={v ?? ''}></div>
{:else if tipo === 'area'}
  <div class="tdf"><label>{etiqueta}</label><textarea data-tdp={p} value={v ?? ''}></textarea><AvisoLlaves texto={v} /></div>
{:else if tipo === 'color'}
  <div class="tdf inl"><label>{etiqueta}</label><input type="color" data-tdp={p} value={v || '#ffffff'}></div>
{:else if tipo === 'sel'}
  {@const ops = f[3] as [string, string][]}
  <div class="tdf"><label>{etiqueta}</label><select data-tdp={p} value={v || ops[0][0]}>{#each ops as [val, txt] (val)}<option value={val}>{txt}</option>{/each}</select>{#if k === 'media'}<div class="hint">🎬 Video: {TND_VIDEOS.length} repeticiones optimizadas (720p, sin audio) que se reproducen una tras otra en bucle, solo mientras el bloque está al aire.</div>{/if}</div>
{:else if tipo === 'img'}
  <div class="tdf"><label>{etiqueta}</label><ImagenTanda valor={v} ruta={p} /></div>
{:else if tipo === 'list'}
  {@const sub = f[3] as CampoTanda[]}
  {@const max = f[4] as number}
  {@const arr = (v || []) as Record<string, unknown>[]}
  <div class="tdf"><label>{etiqueta}</label><div class="lst">
    {#each arr as it, j (j)}
      <div class="it"><div class="ith">#{j + 1}<span><button class="mini" data-mv="{p}|{j}|-1">↑</button> <button class="mini" data-mv="{p}|{j}|1">↓</button> <button class="mini" data-rmi="{p}|{j}">✕</button></span></div>{#each sub as sf (sf[0])}<CampoBloque f={sf} v={it[sf[0]]} ruta="{p}.{j}." />{/each}</div>
    {/each}
    {#if arr.length < max}<button class="mini" data-addi={p}>＋ Agregar</button>{/if}
  </div></div>
{/if}
