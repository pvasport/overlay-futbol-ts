// =====================================================================================
// Biblioteca de recursos: datos con {llaves} usables en cualquier texto (whatsapp, instagram,
// teléfono…), logos, imágenes y videos que agrega el usuario.
// · Los datos y la lista de videos viajan dentro del estado (S.bib): son livianos.
// · Logos e imágenes viajan con los logos (tema /logos, ya reducidos a WebP).
// · Los videos se suben al repositorio de GitHub y OBS los descarga y guarda en disco.
// =====================================================================================

class BibliotecaRecursos {
  /** Nombre válido para un dato: minúsculas, números y guion bajo (ej. "whatsapp", "tel_local"). */
  static claveValida(k: string): boolean { return /^[a-z][a-z0-9_]{0,23}$/.test(k); }
  static normalizarClave(k: string): string {
    return k.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24);
  }
  static datos(S: Partial<Estado> | null | undefined): Record<string, string> { return (S && S.bib && S.bib.datos) || {}; }

  /** Reemplaza {llave} por su valor. Las llaves que no existen no se muestran (el editor avisa: faltantes). */
  static expandir(texto: unknown, S: Partial<Estado> | null | undefined): string {
    const t = String(texto ?? ''); if (t.indexOf('{') < 0) return t;
    const d = BibliotecaRecursos.datos(S);
    return t.replace(/\{([a-z][a-z0-9_]{0,23})\}/g, (m, k: string) => Object.prototype.hasOwnProperty.call(d, k) ? d[k] : '');
  }
  /** Copia del estado con las {llaves} reemplazadas en TODOS sus textos (marcador, partido, lower, formación,
   *  campeón…; solo para mostrar). Copia solo lo que cambia; los datos mismos (bib) no se tocan. */
  static expandirEstado(S: Estado): Estado {
    const re = /\{[a-z][a-z0-9_]{0,23}\}/;
    const ver = (v: unknown): unknown => {
      if (typeof v === 'string') return re.test(v) ? BibliotecaRecursos.expandir(v, S) : v;
      if (Array.isArray(v)) { let c = false; const o = v.map(x => { const y = ver(x); if (y !== x) c = true; return y; }); return c ? o : v; }
      if (v && typeof v === 'object') {
        let o: Record<string, unknown> | null = null;
        for (const k of Object.keys(v)) { if (k === 'bib') continue; const x = (v as Record<string, unknown>)[k], y = ver(x); if (y !== x) (o ||= Object.assign({}, v) as Record<string, unknown>)[k] = y; }
        return o || v;
      }
      return v;
    };
    return ver(S) as Estado;
  }
  /** Copia de un bloque de la tanda con las {llaves} reemplazadas en todos sus textos (incluidas las listas). */
  static expandirBloque<B extends BloqueTanda>(b: B, S: Partial<Estado> | null | undefined): B {
    const ex = (v: unknown): unknown => typeof v === 'string' ? BibliotecaRecursos.expandir(v, S)
      : Array.isArray(v) ? v.map(x => x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, ex(y)])) : ex(x)) : v;
    const o = {} as Record<string, unknown>;
    for (const [k, v] of Object.entries(b)) o[k] = k === 'id' || k === 'type' ? v : ex(v);
    return o as B;
  }
  /** Registra los videos de la biblioteca para la tanda (opciones del bloque "Video de la Biblioteca" y duraciones). */
  static sincronizarVideos(S: Partial<Estado> | null | undefined): boolean {
    // seguridad: solo videos con id y una dirección válida (lo demás se ignora)
    const vids = (S && S.bib && Array.isArray(S.bib.videos) ? S.bib.videos : []).filter(v => v && typeof v.id === 'string' && !!urlSegura(v.src)).map(v => ({ ...v, nombre: String(v.nombre ?? ''), src: urlSegura(v.src) }));
    const firma = JSON.stringify(vids.map(v => [v.id, v.nombre, v.src, v.dur]));
    if (firma === BibliotecaRecursos.firmaVideos) return false;
    BibliotecaRecursos.firmaVideos = firma;
    const op = TND_TYPES.vUser.f[0][3] as [string, string][];
    op.length = 0;
    for (const k of Object.keys(TND_UCLIPS)) { delete TND_UCLIPS[k]; delete TND_CLIPS[k]; }
    for (const v of vids) { const k = 'u_' + v.id; TND_UCLIPS[k] = v.src; TND_CLIPS[k] = Math.max(1, Math.round(v.dur || 5)); op.push([k, '🎬 ' + v.nombre]); }
    if (!op.length) op.push(['', '— Aún no hay videos en Recursos —']);
    return true;
  }
  private static firmaVideos = '';
  /** Llaves de un texto que no existen en Biblioteca → Datos (no se muestran: el editor avisa). */
  static faltantes(texto: unknown, S: Partial<Estado> | null | undefined): string[] {
    const d = BibliotecaRecursos.datos(S);
    return [...new Set([...String(texto ?? '').matchAll(/\{([a-z][a-z0-9_]{0,23})\}/g)].map(m => m[1]).filter(k => !Object.prototype.hasOwnProperty.call(d, k)))];
  }

  static ponerDato(S: Estado, clave: string, valor: string): { ok: boolean; msg?: string; clave?: string } {
    const k = BibliotecaRecursos.normalizarClave(clave);
    if (!BibliotecaRecursos.claveValida(k)) return { ok: false, msg: 'El nombre debe empezar con una letra (solo letras, números y _)' };
    if (!S.bib) S.bib = { datos: {}, videos: [] };
    if (!S.bib.datos) S.bib.datos = {};
    if (!(k in S.bib.datos) && Object.keys(S.bib.datos).length >= 60) return { ok: false, msg: 'Máximo 60 datos' };
    S.bib.datos[k] = String(valor).slice(0, 200);
    return { ok: true, clave: k };
  }
  static quitarDato(S: Estado, clave: string): void { if (S.bib && S.bib.datos) delete S.bib.datos[clave]; }

  /** Dónde se usa una llave (textos del estado y bloques de la tanda). */
  static usosDeDato(clave: string, S: Estado, T: Tanda | null): string[] {
    const out: string[] = [], busca = '{' + clave + '}';
    const enTexto = (v: unknown) => typeof v === 'string' && v.indexOf(busca) >= 0;
    for (const k of ['subtitle', 'introTitle', 'introSub', 'resultTitle', 'halfTitle', 'stadium', 'champTitle', 'champSub'] as const)
      if (enTexto(S[k])) out.push('Textos del partido');
    if (T) for (const [p, nombre] of TND_PROFS) (T.profiles[p].blocks || []).forEach((b, i) => {
      const hay = Object.values(b).some(v => enTexto(v) || (Array.isArray(v) && v.some(x => x && typeof x === 'object' && Object.values(x).some(enTexto))));
      if (hay) out.push(`Tanda ${nombre} · bloque ${i + 1}${b.label ? ' (' + b.label + ')' : ''}`);
    });
    return [...new Set(out)];
  }
  /** Dónde se usa un logo de la galería (por su imagen). */
  // ---- imágenes que la tanda nombra ("lib:<id>") en vez de copiarlas ----
  /** Todo lo que una tanda puede nombrar: imágenes de la Biblioteca y logos (equipos, asociaciones, incluidos, otros). */
  static imagenes(L: Logos | null | undefined): { id: string; n: string; src: Url }[] {
    const l = (L || {}) as Logos & { bimg?: LogoBib[]; lib?: LogoBib[] };
    return [...(l.bimg || []), ...(l.eq || []), ...(l.tor || []), ...LOGOS_INCLUIDOS, ...(l.lib || [])];
  }
  /** "lib:<id>" → su imagen; cualquier otro valor queda igual. */
  static resolver(v: unknown, L: Logos | null | undefined): unknown {
    if (typeof v !== 'string' || !v.startsWith('lib:')) return v;
    const x = BibliotecaRecursos.imagenes(L).find(y => y.id === v.slice(4)); return x ? urlSegura(x.src) : '';
  }
  /** Copia de un bloque con sus imágenes nombradas ya resueltas (también en las listas). */
  static resolverBloque<B extends BloqueTanda>(b: B, L: Logos | null | undefined): B {
    const r = (v: unknown): unknown => Array.isArray(v) ? v.map(x => x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, r(y)])) : r(x)) : BibliotecaRecursos.resolver(v, L);
    return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, r(v)])) as B;
  }
  static usosDeLogo(src: Url, S: Estado, L: Logos, T: Tanda | null, ref = ''): string[] {
    const out: string[] = []; if (!src) return out;
    if (teamLogo(S, L, 1) === src) out.push('Equipo local');
    if (teamLogo(S, L, 2) === src) out.push('Equipo visita');
    if (leagueLogo(S, L) === src) out.push('Logo del torneo');
    if (T) for (const [p, nombre] of TND_PROFS) (T.profiles[p].blocks || []).forEach((b, i) => {
      const es = (v: unknown) => v === src || (!!ref && v === ref);
      const hay = Object.values(b).some(v => es(v) || (Array.isArray(v) && v.some(x => x && typeof x === 'object' && Object.values(x).some(es))));
      if (hay) out.push(`Tanda ${nombre} · bloque ${i + 1}${b.label ? ' (' + b.label + ')' : ''}`);
    });
    return out;
  }
}
