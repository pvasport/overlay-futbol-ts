// =====================================================================================
// CacheMedios: videos de la tanda guardados en memoria (solo el overlay de OBS) y su reproducción.
// Al salir al aire ya no se descarga nada: se usa la copia en memoria. Si aún no está, se usa internet como antes.
// =====================================================================================

type EstadoDescarga = 'baja' | 'ok' | 'error';
interface CacheVideos {
  url: Record<Url, string>;               // ruta original → copia en memoria (blob:)
  st: Record<Url, EstadoDescarga>;
  ms: Record<Url, number>;                // cuánto tardó en bajar
  last: { clip: string; ms: number } | null;   // último video que salió al aire y cuánto tardó en partir
  started?: boolean;
  again?: boolean;
  done?: boolean;
  /** Vista previa en un celular: los bloques con video muestran un cartel y no cargan el video (memoria). */
  sinVideo?: boolean;
}
const TND_MEDIA: CacheVideos = { url: {}, st: {}, ms: {}, last: null };
const TND_mediaAll = (): Url[] => [...Object.keys(TND_CLIPS).filter(c => !TND_UCLIPS[c]).map(c => 'videos/clips/' + c + '.mp4'), ...TND_VIDEOS, ...Object.values(TND_UCLIPS)];
const TND_src = (u: Url): string => TND_MEDIA.url[u] || u;
const nombreVideo = (u: string): string => (u.split('/').pop() || '').replace('.mp4', '');
const TND_vidMiss = (): string[] => TND_mediaAll().filter(u => TND_MEDIA.st[u] !== 'ok').map(nombreVideo);

/** Baja los videos uno tras otro, en segundo plano, reintentando sin rendirse (esperas de 3 a 15 s). */
async function TND_preload(onChange?: () => void): Promise<void> {
  if (TND_MEDIA.started) { TND_MEDIA.again = true; return; }   // ya está bajando: al terminar revisa si hay videos nuevos
  TND_MEDIA.started = true;
  do {
    TND_MEDIA.again = false;
    await TND_bajarTodos(onChange);
  } while (TND_MEDIA.again);
  TND_MEDIA.started = false; TND_MEDIA.done = true;
}
async function TND_bajarTodos(onChange?: () => void): Promise<void> {
  for (const u of TND_mediaAll()) {
    for (let k = 0; TND_MEDIA.st[u] !== 'ok'; k++) {
      TND_MEDIA.st[u] = 'baja'; onChange && onChange();
      try {
        const t0 = performance.now(), r = await fetch(u);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const bl = await r.blob();
        TND_MEDIA.url[u] = URL.createObjectURL(bl); TND_MEDIA.st[u] = 'ok'; TND_MEDIA.ms[u] = Math.round(performance.now() - t0);
        TND_swapSrc(u);
      } catch (e) {
        TND_MEDIA.st[u] = 'error'; onChange && onChange();
        await new Promise(r => setTimeout(r, Math.min(3000 * (k + 1), 15000)));
      }
    }
    onChange && onChange();
  }
}
/** Asigna un video a un reproductor; data-src guarda el nombre original del video. */
const TND_setV = (v: HTMLVideoElement, u: Url): void => { v.dataset.src = u; v.src = TND_src(u); };
/** Los videos ya dibujados que no están al aire pasan a usar la copia en memoria. */
function TND_swapSrc(u: Url): void {
  document.querySelectorAll<HTMLVideoElement>('#tanda video[data-src="' + u + '"]').forEach(v => { if (v.paused) { v.src = TND_MEDIA.url[u]; v.load(); } });
}

// ---- reproducción ----
type VideoClip = HTMLVideoElement & { _go?: number; _went?: number };
type CajaPromo = HTMLElement & { _init?: boolean; _k?: number };
/**
 * Reproduce (play = true) o pausa los videos de un bloque de la tanda:
 * · video a pantalla completa: parte desde el inicio cada vez que sale al aire, recién con el primer cuadro listo;
 *   si el bloque ya venía al aire (OBS se recargó a mitad), sigue desde el segundo que corresponde (desde);
 * · pantalla inclinada de la autopromoción: dos reproductores alternados en secuencia y bucle (sin cortes negros).
 */
function TND_vid(e: Element | null, play: boolean, desde = 0): void {
  if (TND_MEDIA.sinVideo) return;
  const cv = e && e.querySelector<VideoClip>('video.clipv');
  if (cv) {
    if (!play) { cv.pause(); cv._go = (cv._go || 0) + 1; return; }   // invalida un arranque pendiente (no vuelve a 0: si no, el próximo arranque se confunde con el anterior y el video queda detenido)
    const t0 = performance.now(), my = cv._go = (cv._go || 0) + 1;
    const go = () => {
      if (cv._go !== my || cv._went === my) return; cv._went = my;
      // desde > 1 s: el bloque ya estaba al aire (p. ej. OBS se recargó); se retoma donde iba (si el video es más corto, desde el inicio)
      const d = desde > 1 && isFinite(cv.duration) && desde + (performance.now() - t0) / 1000 < cv.duration - .5 ? desde + (performance.now() - t0) / 1000 : 0;
      try { cv.currentTime = d; } catch (x) { /* aún sin datos */ }
      cv.play().catch(() => {});
      TND_MEDIA.last = { clip: nombreVideo(cv.dataset.src || ''), ms: Math.round(performance.now() - t0) };
    };
    if (cv.readyState >= 2) go();   // primer cuadro listo: parte en 0 ms (sin pantallazo negro)
    else { cv.addEventListener('loadeddata', go, { once: true }); setTimeout(go, 1500); }   // espera como máximo 1,5 s
    return;
  }
  const box = e && e.querySelector<CajaPromo>('.mock.vid'); if (!box) return;
  const vs = box.querySelectorAll<HTMLVideoElement>('video'), list = TND_VIDEOS;
  if (!play) { vs.forEach(v => v.pause()); return; }
  if (!box._init) {
    box._init = true; box._k = 0;
    TND_setV(vs[0], list[0]); TND_setV(vs[1], list[1 % list.length]); vs[0].classList.add('show');
    vs.forEach((v, j) => v.addEventListener('ended', () => {
      const nxt = vs[1 - j]; box._k = ((box._k || 0) + 1) % list.length;
      nxt.currentTime = 0; nxt.play().catch(() => {}); nxt.classList.add('show'); v.classList.remove('show');
      setTimeout(() => { TND_setV(v, list[((box._k || 0) + 1) % list.length]); v.load(); }, 400);   // deja listo el siguiente
    }));
  }
  const cur = box.querySelector<HTMLVideoElement>('video.show') || vs[0]; cur.play().catch(() => {});
}
