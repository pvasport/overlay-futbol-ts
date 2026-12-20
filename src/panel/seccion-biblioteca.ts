// Biblioteca: selector de imagen para la tanda (📚) y sugerencias de {llaves} al escribir en cualquier texto.
// Tipado (TypeScript estricto). Usa las funciones del panel heredado (S, L, commit, toast…).
// La lógica de datos está en comun/biblioteca.ts (BibliotecaRecursos).

type ItemGaleria = { id: string; n: string; src: Url };
const bibLogos = (): ItemGaleria[] => { const l = L as Logos; if (!Array.isArray(l.lib)) l.lib = []; return l.lib as ItemGaleria[]; };
const bibImgs = (): ItemGaleria[] => { const l = L as Logos & { bimg?: ItemGaleria[] }; if (!Array.isArray(l.bimg)) l.bimg = []; return l.bimg; };

// (pestaña Biblioteca: src/ui/secciones/BibDatos, BibLogos, BibImagenes y BibVideos.svelte)

/** Selector de imagen de la Biblioteca (botón 📚 en los campos de imagen de la tanda). */
function bibPick(btn: HTMLElement, elegir: (src: Url, ref: string) => void): void {
  document.querySelectorAll('.bibpick').forEach(x => x.remove());
  const items: ItemGaleria[] = [...bibImgs(), ...(L.eq || []), ...(L.tor || []), ...bibLogos()];   // imágenes, logos de equipos, de asociaciones y sin clasificar
  const box = document.createElement('div'); box.className = 'bibpick';
  box.innerHTML = `<div class="x"><button class="mini">✕</button></div>` + (items.length ? items.map((x, i) => `<img src="${TND_esc(x.src)}" title="${TND_esc(x.n)}" data-bibpk="${i}">`).join('') : '<div class="hint" style="grid-column:1/-1">Recursos no tiene imágenes ni logos todavía.</div>');
  const r = btn.getBoundingClientRect(); box.style.left = Math.max(8, r.left + scrollX - 120) + 'px'; box.style.top = (r.bottom + scrollY + 6) + 'px';
  document.body.appendChild(box);
  box.addEventListener('click', ev => {
    const im = (ev.target as HTMLElement).closest<HTMLElement>('[data-bibpk]');
    if (im) { const x = items[+(im.dataset.bibpk || 0)]; elegir(x.src, 'lib:' + x.id); }
    box.remove();
  });
}

// ---------- sugerencias de {llaves} al escribir en cualquier campo de texto ----------
let bibSugBox: HTMLDivElement | null = null, bibSugFor: Element | null = null;
function bibSugClose(): void { if (bibSugBox) { bibSugBox.remove(); bibSugBox = null; } bibSugFor = null; }
document.addEventListener('input', ev => {
  const t = ev.target as HTMLInputElement | HTMLTextAreaElement;
  if (!t || !('value' in t) || t.type === 'file' || t.closest('#bibDatos, .bibadd')) return bibSugClose();
  const pos = t.selectionStart || 0, antes = t.value.slice(0, pos), m = antes.match(/\{([a-z0-9_]*)$/);
  const d = BibliotecaRecursos.datos(S), ks = m ? Object.keys(d).filter(k => k.startsWith(m[1])).sort() : [];
  if (!m || !ks.length) return bibSugClose();
  bibSugClose();
  const box = bibSugBox = document.createElement('div'); box.className = 'bibsug'; bibSugFor = t;
  box.innerHTML = ks.map(k => `<div data-k="${TND_esc(k)}">{${TND_esc(k)}}<small>${TND_esc(d[k])}</small></div>`).join('');
  const r = t.getBoundingClientRect(); box.style.left = (r.left + scrollX) + 'px'; box.style.top = (r.bottom + scrollY + 4) + 'px';
  document.body.appendChild(box);
  box.addEventListener('mousedown', e2 => {
    e2.preventDefault();
    const it = (e2.target as HTMLElement).closest<HTMLElement>('[data-k]'); if (!it) return;
    const ini = pos - m[0].length, txt = '{' + it.dataset.k + '}';
    t.value = t.value.slice(0, ini) + txt + t.value.slice(pos);
    t.setSelectionRange(ini + txt.length, ini + txt.length);
    t.dispatchEvent(new Event('input', { bubbles: true })); bibSugClose();
  });
});
document.addEventListener('focusout', () => setTimeout(() => { if (document.activeElement !== bibSugFor) bibSugClose(); }, 150));   // solo si el foco salió del campo
/** Imágenes guardadas dentro de las tandas (versiones anteriores) → Biblioteca; los bloques pasan a nombrarlas. */
function tdImagenesALib(): boolean {
  if (!TS) return false;
  let n = 0;
  const pasar = (o: Record<string, unknown>) => {
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (typeof v === 'string' && v.startsWith('data:image/')) { let x = BibliotecaRecursos.imagenes(L).find(y => y.src === v);   // (si ya está, la misma)
        if (!x) { x = { id: 'img' + TND_id(), n: 'Imagen de la tanda', src: v }; bibImgs().push(x); }
        o[k] = 'lib:' + x.id; n++; }
      else if (Array.isArray(v)) v.forEach(x => { if (x && typeof x === 'object') pasar(x); });
    }
  };
  for (const T of Object.values(TS.tandas)) { pasar(T.g as unknown as Record<string, unknown>); for (const [p] of TND_PROFS) T.profiles[p].blocks.forEach(b => pasar(b as unknown as Record<string, unknown>)); }   // (marca de agua y bloques)
  TS.tpl.forEach(b => pasar(b as unknown as Record<string, unknown>));
  return n > 0;
}
/** Con las bibliotecas ya recibidas: pasa las imágenes de las tandas a la Biblioteca y lo envía. */
function tdRevisarImagenes() { if (ready && logosVistos && tdImagenesALib()) { commitLogos(); tdPublish(); } }
