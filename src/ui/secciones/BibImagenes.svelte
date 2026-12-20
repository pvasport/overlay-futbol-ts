<!-- Recursos → Imágenes: fotos para los bloques de la tanda (botón 📚 en el editor del bloque). -->
<script lang="ts">
  import { confirmar } from '../panel/confirmacion.svelte';
  import { estado, panel, cadaSegundo, seguir } from '../panel/contexto.svelte';
  import { reducirImagen } from '../panel/util';
  import { imagenesBib, IMGS_MAX, nombreArchivo, idNuevo, usoTxt } from '../panel/biblioteca';
  const S = $derived(estado());
  const items = $derived.by(() => { cadaSegundo(); void S; return seguir(c => imagenesBib(c.L).map(x => ({ x, uso: usoTxt(BibliotecaRecursos.usosDeLogo(x.src, c.S, c.L, c.TT, 'lib:' + x.id)) }))) ?? []; });
  $effect(() => { if (!S) return; const e = document.getElementById('sum-bibimgs'); if (e) e.textContent = items.length + ' imágenes'; });

  async function borrar(i: number): Promise<void> {
    const c = panel(); if (!c) return;
    const x = imagenesBib(c.L)[i]; if (!x) return;
    const us = BibliotecaRecursos.usosDeLogo(x.src, c.S, c.L, c.TT, 'lib:' + x.id);
    if (us.length && !await confirmar(`La imagen "${x.n}" está en uso:\n· ${us.join('\n· ')}\n\nDonde ya está puesta se mantiene. ¿Borrarla de Recursos?`, { si: 'Borrar' })) return;
    const j = imagenesBib(c.L).indexOf(x); if (j < 0) return;   // la lista pudo cambiar mientras se confirmaba
    imagenesBib(c.L).splice(j, 1); c.commitLogos();
  }
  async function subir(e: Event): Promise<void> {
    const inp = e.currentTarget as HTMLInputElement, fs = [...(inp.files || [])]; inp.value = '';
    const c = panel(); if (!c) return;
    if (imagenesBib(c.L).length + fs.length > IMGS_MAX) { c.toast(`Máximo ${IMGS_MAX} imágenes en Recursos`); return; }
    for (const f of fs) { try { const u = await reducirImagen(f, 640, 'webp'); imagenesBib(c.L).push({ id: idNuevo('im'), n: nombreArchivo(f), src: u }); c.commitLogos(); } catch { c.toast('No se pudo leer esa imagen'); } }
  }
</script>

<div class="hint" style="margin-top:0">Fotos de productos, auspiciadores o fondos para los bloques de la tanda que aceptan imagen: en el editor del bloque aparece el botón 📚 para elegir una.</div>
<div id="bibImgs" class="bibgrid">
  {#each items as { x, uso }, i (x.id)}
    <div class="it"><img src={x.src} alt=""><div class="nm">{x.n}</div><div class="us">{uso}</div><div class="bt"><button data-bibimgdel={i} class="warn" onclick={() => borrar(i)}>✕ Borrar</button></div></div>
  {:else}
    {#if S}<div class="hint">Aún no hay imágenes en Recursos.</div>{/if}
  {/each}
</div>
<div class="row"><label class="filebtn">＋ Subir imágenes<input type="file" id="bibImgUp" accept="image/*" multiple hidden onchange={subir}></label><span class="hint" style="margin:0">Se reducen a 640 px en WebP. Hasta 12.</span></div>
