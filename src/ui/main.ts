// Arranque de la interfaz del panel en Svelte.
// Se carga como script normal después del código común (js/comun/*) y ANTES de js/panel.js: dibuja la
// página completa en el acto, así ese código encuentra todos los elementos por su id.
import { mount, flushSync } from 'svelte';
import App from './App.svelte';
import { ui, guardarUI, vistas } from './estado.svelte';
import { conectar, avisar } from './panel/contexto.svelte';
import { avisarTanda } from './panel/tanda.svelte';
import { confirmar } from './panel/confirmacion.svelte';
import { cambioAjeno } from './panel/intrusos.svelte';
import { acceso } from './panel/acceso.svelte';
import { EQUIPO_LIVIANO } from './panel/motor-musica';
import './panel/registro.svelte';   // caja negra: lo que pasa en el panel, guardado en el equipo

window.PVA_UI = {
  estado: ui,
  guardar: guardarUI,
  ponerVista(n, url) { vistas[n] = EQUIPO_LIVIANO ? url.replace('?preview', '?preview&liviano') : url; flushSync(); },   // celular: vistas sin videos
  conectar,
  avisar,
  avisarTanda,
  confirmar,
  cambioAjeno,
  acceso(c) { Object.assign(acceso, c); },
};

// Seguridad: el panel no funciona dentro de otro sitio (evita que una página ajena lo incruste y engañe los clics)
let incrustado = false;
try { incrustado = window.top !== window.self && window.top!.location.origin !== location.origin; } catch { incrustado = true; }
if (incrustado) {
  document.body.textContent = 'Por seguridad, el panel de control solo funciona abierto directamente en el navegador.';
  throw new Error('panel incrustado en otro sitio');
}
mount(App, { target: document.body, anchor: document.currentScript ?? undefined });
flushSync();
