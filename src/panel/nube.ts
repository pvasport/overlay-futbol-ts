// Nube: inicio de sesión y copia permanente en Firebase (src/comun/nube.ts).
// Cada vez que el panel guarda algo en el servidor MQTT, también va a la nube; al entrar, lo de la nube
// se aplica como si lo entregara el servidor (gana lo más nuevo). La sala queda ligada al usuario:
// en cualquier navegador, al entrar se abre la misma sala (los links de OBS no cambian).
// Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
const NUBE = conn && Nube.activa() ? new Nube() : null;
let nubeLista = false;
if (NUBE) {
  Conexion.alGuardar = (t, raw) => { if (nubeLista) NUBE.guardar(t, raw); };
  NUBE.alCambiar = (texto, ok) => PVA_UI.acceso({ nube: texto, nubeOk: ok });
  NUBE.alVencer = () => { nubeLista = false; PVA_UI.acceso({ ver: true, usuario: '', error: 'La sesión ya no es válida: vuelve a entrar.' }); };
  addEventListener('pagehide', () => { NUBE.escribir(); });   // lo pendiente sale antes de cerrar
  if (NUBE.sesion) nubeIniciar(); else PVA_UI.acceso({ ver: true });
}
/** Inicio de sesión (pantalla de acceso). Devuelve el error en palabras, o '' si entró. */
async function nubeEntrar(email: string, clave: string): Promise<string> {
  if (!NUBE) return '';
  try { await NUBE.entrar(email.trim(), clave); } catch (e) { return Nube.mensaje(e); }
  nubeIniciar(); return '';
}
async function nubeSalir(): Promise<void> {
  if (!NUBE) return;
  await NUBE.escribir(); NUBE.salir(); nubeLista = false;
  PVA_UI.acceso({ ver: true, usuario: '', nube: '' });
}
async function nubeIniciar(): Promise<void> {
  const N = NUBE!;
  PVA_UI.acceso({ ver: false, usuario: N.sesion!.email, admin: N.admin, error: '' });
  try {
    // sala del usuario: la guardada gana, salvo que se acabe de elegir una (Sala nueva / Mover todo)
    const p = await N.leer('/perfil'), sala = p ? String(JSON.parse(p).room || '') : '';
    const elegida = sessionStorage.getItem('pva2_salaelegida') === room;
    if (sala && sala !== room && !elegida) {
      Almacen.guardar('room', sala);
      const q = new URLSearchParams(location.search); q.set('sala', sala); location.replace('?' + q.toString()); return;
    }
    sessionStorage.removeItem('pva2_salaelegida');
    const temas = await Promise.all(Conexion.GUARDADOS.map(async t => [t, await N.leer(t)] as const));
    nubeLista = true;
    if (sala !== room) N.guardar('/perfil', JSON.stringify({ room }));
    if (!temas.some(([t, raw]) => raw && t === '/state')) {
      // primera vez: se sube todo lo de este panel (cuando ya tenga lo del servidor MQTT)
      const subir = () => { if (!ready) { setTimeout(subir, 500); return; } conn!.completo(); SYNC_KEYS.forEach(resend); toast('Tus datos se copiaron a la nube', true); };
      subir();
    } else for (const [t, raw] of temas) if (raw) conn!.cargar(t, raw);
    NUBE!.alCambiar('☁ Guardado en la nube', true);
  } catch (e) {
    if (!NUBE!.sesion) return;   // la sesión venció (ya se pidió entrar de nuevo)
    NUBE!.alCambiar('☁ No se pudo leer la nube: ' + Nube.mensaje(e) + ' · se reintenta', false);
    setTimeout(nubeIniciar, 15000);
  }
}
