// Música de fondo: lo que necesita el resto del panel (la tanda la enciende y la apaga).
// La sección Música (temas, botones, medidor, motor local y apagado automático) está en
// src/ui/secciones/Musica.svelte. Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
// El panel solo guarda en el estado qué suena y desde cuándo; el overlay de OBS reproduce.
const muM = () => { if (!S.music) S.music = MUS_DEF(); return S.music; };
var MST: Record<string, { st: any; at: number }> = {};   // último informe de cada overlay de OBS conectado (var: el panel puede pintarse antes de llegar aquí)
var MLV: { lv: number[]; at: number } | null = null;   // nivel de audio que informa el overlay de OBS (4 veces por segundo mientras suena)
var MALV: { lv: number[]; g: number; at: number } | null = null;   // lo mismo del ambiente, con su nivel real (g: con la bajada del himno)
var MUP: Record<number, number> = {}, MUSHIFT: Record<number, number> = {}, MUORD = '';   // hora en que se presionó cada orden · corrimientos ya aplicados · última confirmación
function muOnSt(st: any, from: string) {   // (el estado de música lo arma el overlay: forma libre)
  if (!st) return;
  if (Array.isArray(st.lv)) {
    const ok = (a: unknown): a is number[] => Array.isArray(a) && a.length === 2 && a.every(v => typeof v === 'number' && isFinite(v)), lim = (a: number[]) => a.map(v => Math.max(-99, Math.min(6, v)));
    if (ok(st.lv)) MLV = { lv: lim(st.lv), at: Date.now() };
    if (ok(st.alv) && typeof st.ag === 'number' && isFinite(st.ag)) MALV = { lv: lim(st.alv), g: Math.max(0, Math.min(1, st.ag)), at: Date.now() };
    return;
  }
  if (st.state === 'gone') delete MST[from || '?']; else MST[from || '?'] = { st, at: Date.now() };
  const m = muM();
  // OBS tardó en partir pero entró desde el inicio: se corre la barra del panel para seguir sincronizados
  if (st.shift && st.shift.seq === m.seq && st.shift.at === m.at && m.on && !MUSHIFT[m.seq]) { MUSHIFT[m.seq] = 1; m.at += st.shift.s * 1000; commit(); }
  // cuánto tardó OBS en sonar desde que presionaste el botón
  if (st.state === 'playing' && st.seq === m.seq && MUP[m.seq]) {
    MUORD = `▶ Última orden: OBS sonó en ${Math.round(performance.now() - MUP[m.seq])} ms` + (st.loadMs != null ? ` (preparar el tema: ${st.loadMs} ms)` : ''); delete MUP[m.seq];
  }
}
function muOrden(seq: number) { MUP[seq] = performance.now(); MUORD = '⏳ Orden enviada, esperando a OBS…'; }
