// Puente con la interfaz en Svelte: al terminar de cargar, el panel entrega su contexto
// (ver src/contrato-panel.d.ts). Las secciones que ya están en Svelte usan solo esto.
// Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
PVA_UI.conectar({
  get S() { return S; },
  get L() { return L; },
  get LIB() { return LIB; },
  get TT() { return TT; },
  get TA() { return tdActiva(); },
  get tandaPid() { return tdPid; },
  elegirTanda: (pid: string) => { UI.tdPartido = pid; tdElegir(); },
  publicarListas: () => { if (conn) conn.publishRosters(LIB); paint(); },
  commit,
  repintar: paint,
  commitLogos,
  commitLogosEq,
  commitLogosTor,
  reiniciarTodo: resetAllData,
  aplicarPaleta: applyPalette,
  publish,
  toast,
  ahora: now,
  bloqueado: lockOn,
  bloquear: lockSet,
  sinBloqueo: NOLOCK,
  sala: room!,
  fijarConfig: lockSync,
  conexion: () => ({ sync: SY, ack: CXACK, desde: CX_T0, claves: SYNC_KEYS, red: CXRED.resumen, obs: MST, servidores: conn ? conn.brokers() : [] }),
  reenviarTodo: resendAll,
  musica: () => ({ orden: MUORD, rtt: conn ? conn.rtt() : -1, enLinea: online }),
  ordenMusica: (seq, conAviso = true) => { if (conAviso) muOrden(seq); else MUP[seq] = performance.now(); },
  avisarSiFaltaEnOBS: (t, bloques) => { try { obsWarn(t, bloques); } catch (e) { /* sin datos de OBS */ } },
  publicarTanda: alTiro => tdPublish(alTiro),
  reemplazarTanda: t => { if (!TS) return; delete (t as Partial<Tanda>).tpl; TS.tandas[tdPid] = t; tdElegir(); tdPublish(true); },
  revisarBloque: tdReview,
  terminarRevision: tdReviewEnd,
  revision: () => TD_REV,
  elegirDeBiblioteca: bibPick,
  previsualizar: pvSend,
  revisionTanda: () => {
    if (!TD_REV || !TT) return null;
    const b = TT!.blocks!.find(x => x.id === TD_REV!.id);
    return b ? `👁 Revisión de tanda: ${TD_REV.i + 1} · ${tdName(b)} — no sale al aire. Para emitir, enciende la tanda.` : null;
  },
  respaldoDatos: makeBackup,
  respaldoAplicar: applyBackup,
  entrar: nubeEntrar,
  salir: nubeSalir,
});
