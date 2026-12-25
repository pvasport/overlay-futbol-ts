// Estado de la conexión con OBS, calculado cada medio segundo a partir de los datos del panel.
// Lo usan el indicador de la cabecera (#obsSt) y la sección Sistema → Conexión con OBS.
import { panel } from './contexto.svelte';

const reloj = $state({ n: 0 });
let iniciado = false;
function iniciar(): void { if (!iniciado) { iniciado = true; setInterval(() => reloj.n++, 500); } }

const ms = (v: number) => v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + ' s' : v + ' ms';
const punto = (v: number) => v < 500 ? '🟢' : v < 1500 ? '🟡' : '🔴';

export interface VistaConexion {
  boton: { txt: string; pts: string; cls: string; title: string };
  /** Un círculo por servidor MQTT: F = público, P = privado. */
  circ: { l: 'F' | 'P'; ok: boolean; t: string }[];
  servidores: string; obs: string; ack: string; ackError: boolean;
  lat: string | null; mus: string; vid: string; prep: string; cortes: string; disco: string;
  /** Último error del overlay de OBS (de los últimos 5 minutos), o ''. */
  fallo: string;
}

/** Textos de la conexión (reactivo). */
export function vistaConexion(): VistaConexion | null {
  iniciar(); void reloj.n;
  const c = panel(); if (!c) return null;
  const d = c.conexion(), ahora = Date.now();
  const todos = Object.values(d.obs || {}), ultimo = todos.length ? Math.max(...todos.map(x => x.at)) : 0, edad = ultimo ? (ahora - ultimo) / 1000 : Infinity;
  const obs = !isFinite(edad) ? 'none' : edad < 6 ? 'on' : edad < 10 ? 'slow' : 'off';
  // cambios propios que OBS aún no confirma
  let espera = 0;
  for (const k of d.claves) { const t = d.sync[k] && d.sync[k].t; if (t && t >= d.desde && !((d.ack.s[k] || 0) >= t)) espera = Math.max(espera, (ahora - t) / 1000); }
  const br = d.servidores, brOk = br.filter(b => b.connected).length, puntos = br.map(b => b.connected ? '●' : '○').join('');
  // error reciente en el overlay de OBS (5 min)
  const fl = todos.map(x => x.st && x.st.fallo).filter(f => f && ahora - f.at < 300000).sort((a, b) => b.at - a.at)[0] as { msg: string; at: number } | undefined;
  let txt: string, cls: string;
  if (obs !== 'none' && obs !== 'off' && fl) { txt = '⚠ Error en OBS'; cls = 'e'; }
  else if (obs === 'none') { txt = '⚪ OBS sin datos'; cls = ''; }
  else if (obs === 'off') { txt = '🔴 OBS desconectado'; cls = 'e'; }
  else if (espera > 3) { txt = `⚠ OBS no confirma (${Math.round(espera)} s)`; cls = 'e'; }
  else if (espera > 0) { txt = '⏳ OBS aplicando…'; cls = 'w'; }
  else { txt = obs === 'slow' ? '🟡 OBS lento' : '🟢 OBS al día'; cls = obs === 'slow' ? 'w' : 'ok'; }
  const title = `Overlay de OBS: ${obs === 'on' ? 'en línea' : obs === 'off' ? 'sin conexión' : obs === 'slow' ? 'responde lento' : 'sin datos'} · servidores conectados: ${brOk} de ${br.length} (clic para ver detalles)`;
  // medidor (último informe de OBS con datos de medición, de hace menos de 15 s)
  const o = todos.filter(x => x.st && x.st.med).sort((a, b) => b.at - a.at)[0], md = o && ahora - o.at < 15000 ? o.st.med : null;
  const sin = '— (sin datos de OBS)', nT = MUS_TRACKS.length, nOk = md ? (md.musOk || []).length : 0, nDec = md ? (md.musDec || []).length : 0;
  const rz = d.red;
  return {
    boton: { txt, pts: puntos, cls: 'obs ' + cls, title: fl ? `El overlay de OBS tuvo un error hace ${Math.round((ahora - fl.at) / 1000)} s: ${fl.msg}. Si algo no se ve bien, recarga la fuente de navegador en OBS.` : title },
    circ: br.map((b, i) => ({ l: b.name === 'privado' ? 'P' : 'F', ok: b.connected, t: `Servidor ${i + 1} ${b.name === 'privado' ? 'privado' : 'público (' + b.name + ')'}: ${b.connected ? 'conectado' : 'fuera de línea'}` })),
    fallo: fl ? `⚠ Hace ${Math.round((ahora - fl.at) / 1000)} s: ${fl.msg} — si algo no se ve bien, recarga la fuente de navegador en OBS` : '',
    servidores: br.map((b, i) => `${b.connected ? '🟢' : '🔴'} Servidor ${i + 1} (${b.name})${b.connected && b.rtt >= 0 ? ' · ' + b.rtt + ' ms' : b.connected ? '' : b.error ? ' · ' + b.error : ' · caído'}`).join('   ') + (brOk >= 1 && brOk < br.length ? '   → respaldo activo' : ''),
    obs: obs === 'none' ? '⚪ Sin datos todavía (ábrelo en OBS)' : obs === 'off' ? `🔴 Sin conexión desde hace ${Math.round(edad)} s` : obs === 'slow' ? `🟡 Sin noticias hace ${Math.round(edad)} s` : '🟢 En línea',
    ack: espera > 3 ? `⚠ OBS no ha confirmado el último cambio (hace ${Math.round(espera)} s). Prueba "Reenviar todo a OBS".` : espera > 0 ? '⏳ Enviado, esperando confirmación de OBS…' : d.ack.at ? `✔ OBS al día · última confirmación hace ${Math.max(0, Math.round((ahora - d.ack.at) / 1000))} s` : '—',
    ackError: espera > 3,
    lat: rz ? `${punto(rz.promedio)} Último ${ms(rz.ultimo)} · promedio ${ms(rz.promedio)} · peor ${ms(rz.peor)} (últimos ${rz.n})` : null,
    mus: md ? `${nOk >= nT ? '🟢' : '⏳'} ${nOk}/${nT} descargados · ${nDec} ${nDec === 1 ? 'listo' : 'listos'} para sonar` : sin,
    vid: md ? (md.vidOk >= md.vidTot ? `🟢 ${md.vidOk}/${md.vidTot} listos` : `⏳ ${md.vidOk}/${md.vidTot} · descargando: ${(md.vidMiss || []).join(', ')}`) : sin,
    prep: md ? (md.lastVid ? `Último video: ${ms(md.lastVid.ms)}` : 'Último video: —') + (o.st.loadMs != null ? ` · última música: ${ms(o.st.loadMs)}` : '') : sin,
    cortes: md ? (md.cuts ? `🟡 ${md.cuts} en la última hora (el más largo ${md.cutMax} s)` : '🟢 Sin cortes en la última hora') : sin,
    disco: md ? (md.disk != null ? `${String(md.disk).replace('.', ',')} MB guardados (versión ${md.ver})` : md.sw === false ? '— (no disponible en este OBS)' : '⏳ activándose…') : sin,
  };
}
