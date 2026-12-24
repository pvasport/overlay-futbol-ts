// Base del panel: utilidades, aviso de versión y avisos (toast).
// Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
/** Elemento de la página por id (existe en el HTML). Tipo amplio: campos, imágenes, videos e iframes. */
const $ = (id: string): ElementoUI => document.getElementById(id) as ElementoUI;
if (typeof STATE_VERSION === 'undefined' || STATE_VERSION !== '20261224-05') {
  const w = document.createElement('div');
  w.style.cssText = 'position:sticky;top:0;z-index:20;background:#c0392b;color:#fff;font-weight:700;padding:10px 16px;text-align:center';
  w.textContent = '⚠ Versión antigua en caché. Recarga la página con Ctrl+F5 (o Cmd+Shift+R en Mac).';
  document.body.prepend(w);
}

function toast(msg: string, good?: boolean) {
  let t = $('toast');
  if (!t) { t = document.createElement('div') as unknown as ElementoUI; t.id = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); t.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:#c0392b;color:#fff;padding:10px 16px;border-radius:8px;font-weight:700;z-index:9;transition:opacity .3s;pointer-events:none'; document.body.appendChild(t); }
  t.style.background = good ? '#1f8f45' : '#c0392b';
  t.textContent = msg; t.style.opacity = '1'; clearTimeout(t._h); t._h = setTimeout(() => t.style.opacity = '0', 2500);
}
// Errores no previstos (OWASP A10): se avisan una vez por minuto en vez de fallar en silencio; quedan en la consola.
let ultimoFallo = 0;
function avisarFallo(m: unknown) {
  const txt = String((m as Error)?.message || m || '');
  if (/ResizeObserver loop/.test(txt)) return;   // aviso inofensivo del navegador
  console.error(m);
  if (Date.now() - ultimoFallo < 60000) return; ultimoFallo = Date.now();
  toast('Error en el panel: ' + (txt || 'desconocido').slice(0, 80) + '. Si algo no responde, recarga la página.');
}
const eqS = (n: number): Equipo => (n === 2 ? S.team2 : S.team1);   // equipo 1 o 2
addEventListener('error', e => avisarFallo(e.error || e.message));
addEventListener('unhandledrejection', e => avisarFallo(e.reason));

// (modo noche / día: ahora en la interfaz Svelte, src/ui/componentes/BotonTema.svelte)
