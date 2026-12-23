<!-- Recursos → Videos: videos propios para la tanda. Se suben al repositorio de GitHub con una llave
     que, por omisión, solo se recuerda mientras la página esté abierta (OWASP A04); OBS los descarga y guarda solo. -->
<script lang="ts" module>
  let llaveMemoria = '';   // llave sin "Recordar": vive solo en esta página abierta (no queda en el disco)
</script>
<script lang="ts">
  import { confirmar } from '../panel/confirmacion.svelte';
  import { estado, cambiar, panel } from '../panel/contexto.svelte';
  import { videosBib, nombreArchivo } from '../panel/biblioteca';
  const S = $derived(estado());
  const videos = $derived(S ? videosBib(S) : []);
  $effect(() => { if (!S) return; const e = document.getElementById('sum-bibvideos'); if (e) e.textContent = videos.length + ' videos'; });

  // ---- conexión con GitHub ----
  const REPO_DEF = (() => { const m = location.hostname.match(/^([^.]+)\.github\.io$/), seg = location.pathname.split('/').filter(Boolean)[0]; return m && seg ? m[1] + '/' + seg : ''; })();
  const llaveActual = (): string => Almacen.leerTexto('gh_token') || llaveMemoria;
  let repo = $state(Almacen.leerTexto('gh_repo') || REPO_DEF), llave = $state(''), recordar = $state(false);
  let guardada = $state(!!Almacen.leerTexto('gh_token')), hayLlave = $state(!!llaveActual());
  let repoGuardado = $state(Almacen.leerTexto('gh_repo') || REPO_DEF);
  let gh: HTMLDetailsElement;
  function guardarGh(): void {
    const c = panel(); const r = repo.trim(), t = llave.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(r)) { c?.toast('Escribe el repositorio como usuario/repositorio'); return; }
    Almacen.guardar('gh_repo', r);
    if (t) { if (recordar) Almacen.guardar('gh_token', t); else { llaveMemoria = t; Almacen.borrar('gh_token'); } }
    llave = ''; repoGuardado = r; guardada = !!Almacen.leerTexto('gh_token'); hayLlave = !!llaveActual();
    panel()?.ajustesGuardar({ ghRepo: r, ghToken: Almacen.leerTexto('gh_token') || '' });   // con la cuenta: en todos sus equipos
    c?.toast(guardada ? 'Conexión con GitHub guardada en este navegador' : 'Llave lista mientras esta página esté abierta', true);
  }
  function olvidarLlave(): void {
    Almacen.borrar('gh_token'); llaveMemoria = ''; guardada = hayLlave = false;
    panel()?.ajustesGuardar({ ghToken: '' });   // también en los otros equipos de la cuenta
    panel()?.toast('Llave de GitHub borrada de este navegador', true);
  }

  // ---- subir ----
  let estadoSubida = $state('');
  const duracion = (f: File): Promise<number> => new Promise(res => {
    const v = document.createElement('video'), u = URL.createObjectURL(f);
    v.preload = 'metadata'; v.onloadedmetadata = () => { URL.revokeObjectURL(u); res(v.duration || 0); }; v.onerror = () => { URL.revokeObjectURL(u); res(0); }; v.src = u;
  });
  const base64 = (f: File): Promise<string> => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = () => rej(fr.error); fr.readAsDataURL(f); });
  async function subir(e: Event): Promise<void> {
    const inp = e.currentTarget as HTMLInputElement, f = (inp.files || [])[0]; inp.value = ''; if (!f) return;
    const c = panel(); if (!c) return;
    const r = Almacen.leerTexto('gh_repo') || REPO_DEF, tok = llaveActual();
    if (!tok || !r) { gh.open = true; c.toast('Primero guarda la conexión con GitHub (abajo)'); return; }
    if (f.size > 45 * 1024 * 1024) { c.toast('El video pesa más de 45 MB: redúcelo (1080p, sin audio) y vuelve a intentar'); return; }
    const dur = await duracion(f);
    const nombre = nombreArchivo(f), id = Date.now().toString(36), archivo = 'videos/usuario/' + BibliotecaRecursos.normalizarClave(nombre).replace(/_/g, '-') + '-' + id + '.mp4';
    estadoSubida = '⏳ Subiendo ' + nombre + '…';
    try {
      const resp = await fetch(`https://api.github.com/repos/${r}/contents/${archivo}`, {
        method: 'PUT', headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json' },
        body: JSON.stringify({ message: 'Recursos: video ' + nombre, content: await base64(f) }),
      });
      if (!resp.ok) throw new Error(resp.status === 401 ? 'la llave no es válida' : resp.status === 403 || resp.status === 404 ? 'la llave no tiene permiso sobre ' + r : 'GitHub respondió ' + resp.status);
      cambiar(S => {
        if (!S.bib) S.bib = { datos: {}, videos: [] };
        if (!S.bib.videos) S.bib.videos = [];
        S.bib.videos.push({ id, tipo: 'video', nombre, src: archivo, dur: Math.round(dur * 10) / 10, creado: Date.now() });
      });
      estadoSubida = `✔ ${nombre} subido. Estará disponible en 1–2 minutos (GitHub publica el cambio); OBS lo descargará solo.`;
    } catch (er) { estadoSubida = '⚠ No se pudo subir: ' + ((er as Error).message || er); }
  }
  async function quitar(i: number): Promise<void> {
    const c = panel(); if (!c) return;
    const v = videosBib(c.S)[i]; if (!v) return;
    const k = 'u_' + v.id, usos: string[] = [], T0 = c.TT;
    if (T0) for (const [p, n] of TND_PROFS) (T0.profiles[p].blocks || []).forEach((b, j) => { if (b.type === 'vUser' && b.clip === k) usos.push(`Tanda ${n} · bloque ${j + 1}`); });
    if (!await confirmar(`¿Quitar "${v.nombre}" de Recursos?${usos.length ? '\n\nSe usa en:\n· ' + usos.join('\n· ') + '\n(esos bloques quedarán sin video)' : ''}\n\nEl archivo queda en tu repositorio de GitHub.`, { si: 'Quitar' })) return;
    cambiar(S => { const L = videosBib(S), j = L.findIndex(z => z.id === v.id); if (j < 0) return false; L.splice(j, 1); });   // (por id: la lista pudo cambiar mientras se confirmaba)
  }
</script>

<div class="hint" style="margin-top:0">Videos propios (comerciales, presentaciones) para la tanda: agrega el bloque <b>📚 Video de Recursos</b> y elige el video. Se suben a tu repositorio de GitHub; OBS los descarga y guarda solo. Recomendado: MP4 (H.264), 1080p, sin audio, menos de 40 MB.</div>
<div id="bibVids" class="bibvids">
  {#each videos as v, i (v.id)}
    <div class="it">🎬<span><b>{v.nombre}</b><small>{v.src} · {Math.round(v.dur || 0)} s</small></span><button data-bibviddel={i} class="warn mini" onclick={() => quitar(i)}>✕</button></div>
  {:else}
    {#if S}<div class="hint">Aún no hay videos propios.</div>{/if}
  {/each}
</div>
<div class="row"><label class="filebtn">＋ Subir video<input type="file" id="bibVidUp" accept="video/mp4,video/webm" hidden onchange={subir}></label><span id="bibVidSt" class="hint" style="margin:0">{estadoSubida}</span></div>
<details class="bibgh" bind:this={gh}><summary>🔑 Conexión con GitHub (para subir videos)</summary>
  <div class="hint">Se necesita una llave de acceso de GitHub limitada a este repositorio, con permiso <b>Contents: Read and write</b> (GitHub → Settings → Developer settings → Fine-grained tokens), <b>con vencimiento</b>. Por seguridad, solo se recuerda mientras esta página esté abierta, salvo que marques <b>Recordar</b>.</div>
  <div class="row"><input id="ghRepo" placeholder="usuario/repositorio" class="grow" bind:value={repo}><input id="ghTok" type="password" placeholder="llave (github_pat_…)" class="grow" bind:value={llave}><label class="mini"><input type="checkbox" id="ghRec" bind:checked={recordar}> Recordar</label><button id="ghSave" onclick={guardarGh}>Guardar</button></div>
  <div id="ghSt" class="hint">{hayLlave ? `✔ Llave ${guardada ? 'guardada en este navegador' : 'lista mientras esta página esté abierta'} · repositorio ${repoGuardado || '(sin definir)'}` : 'Sin llave: no se pueden subir videos desde este navegador.'}
    {#if hayLlave}<button id="ghOlvidar" class="mini warn" onclick={olvidarLlave}>Olvidar llave</button>{/if}</div>
</details>
