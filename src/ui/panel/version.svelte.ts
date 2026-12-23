// Versión del panel y búsqueda de actualizaciones. La versión publicada se lee de control.html (el ?v= de js/panel.js),
// siempre desde internet. Se revisa sola al abrir el panel, cada 15 minutos y al volver a la página; si hay una nueva,
// avisa. "Actualizar" pide la versión nueva al service worker, borra la copia guardada de páginas y código (no la de
// música, videos e imágenes) y recarga.
import { panel } from './contexto.svelte';

export const version = $state({ actual: STATE_VERSION, publicada: '', revisando: false, error: false });
export const hayNueva = (): boolean => !!version.publicada && version.publicada !== version.actual;

let avisada = '';
export async function revisarVersion(manual = false): Promise<void> {
  if (version.revisando) return;
  version.revisando = true; version.error = false;
  try {
    const r = await fetch('control.html', { cache: 'no-store' });
    const v = r.ok ? ((await r.text()).match(/panel\.js\?v=([\w-]+)/) || [])[1] || '' : '';
    if (!v) throw new Error('sin versión');
    version.publicada = v;
    if (hayNueva() && (manual || avisada !== v)) { avisada = v; panel()?.toast(`Hay una versión nueva del panel (${v}): Sistema → Versión → Actualizar`); }
    else if (manual) panel()?.toast('Tienes la última versión', true);
  } catch { version.error = true; if (manual) panel()?.toast('No se pudo revisar (¿sin internet?)'); }
  finally { version.revisando = false; }
}

export async function actualizar(): Promise<void> {
  try { for (const r of (await navigator.serviceWorker?.getRegistrations()) || []) await r.update(); } catch { /* sin service worker */ }
  try { for (const k of await caches.keys()) if (k.startsWith('pva2-app-')) await caches.delete(k); } catch { /* sin caché */ }
  location.reload();
}

if (typeof window !== 'undefined' && !new URLSearchParams(location.search).has('nover')) {
  setTimeout(() => revisarVersion(), 8000);
  setInterval(() => { if (document.visibilityState === 'visible') revisarVersion(); }, 15 * 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') revisarVersion(); });
}
