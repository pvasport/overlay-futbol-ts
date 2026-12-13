// Sala: código, links para OBS y crear sala nueva.
// Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
// ---- sala ----
// Con la nube (src/panel/nube.ts) la sala es de la cuenta: el panel tiene una sola URL y la sala se toma de la
// sesión (se guarda al entrar). Sin sesión, el panel espera el inicio de sesión sin conectarse a ninguna sala.
const NUBE_ACTIVA = Nube.activa(), SES0 = NUBE_ACTIVA ? Almacen.leer<{ uid: string }>('nube_sesion') : null;
let room: string | null = NUBE_ACTIVA ? SES0 && Almacen.leerTexto('nube_sala_' + SES0.uid) : roomFromUrl() || Almacen.leerTexto('room') || randomRoom();
/** Usuario de la nube que no es administrador: su catálogo (asociaciones, equipos, logos) es el del administrador. */
const CATALOGO_AJENO = !!SES0 && SES0.uid !== Nube.ADMIN;
/** Sin sala (con la nube, antes de entrar): no se conecta a nada. */
const ESPERA = !room;
if (!room) room = '';
if (!NUBE_ACTIVA) Almacen.guardar('room', room);
const qs = new URLSearchParams(location.search); if (NUBE_ACTIVA) qs.delete('sala'); else qs.set('sala', room);
history.replaceState(null, '', '?' + qs.toString());
const red = paramsRed(CREDENCIALES_PRIVADO);   // las vistas previas usan los mismos servidores (y usuario) que el panel
if (!ESPERA) {
  PVA_UI.ponerVista(1, 'overlay.html?preview&sala=' + room + red.q + red.h);         // la interfaz Svelte no carga la vista si está oculta
  PVA_UI.ponerVista(2, 'overlay.html?preview&pvw&sala=' + room + red.q + red.h);
}
// (código, links y sala nueva: src/ui/secciones/Sala.svelte)
