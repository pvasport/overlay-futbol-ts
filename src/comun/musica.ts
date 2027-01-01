// =====================================================================================
// Música de fondo (compartido por panel y overlay).
// El panel solo guarda en el estado QUÉ suena y DESDE CUÁNDO; el overlay (la fuente de OBS) es el que reproduce.
// Temas de Pixabay (licencia de contenido Pixabay: uso gratis, también comercial). ls/le = parte que se repite en loop,
// encontrada por análisis (dos momentos que suenan igual), dur = duración total.
// =====================================================================================

/** unaVez: suena una sola vez, solo cuando se pide (nunca en loop ni con la música automática de la tanda).
 *  empalmado: el archivo ya trae el loop unido (lo que sigue a "le" es igual a lo que sigue a "ls"): va sin MUS_XF, que lo subiría 3 dB. */
interface TemaMusica { id: IdTema; prof: PerfilTanda; ic: string; name: string; by: string; desc: string; file: Url; ls: number; le: number; dur: number; unaVez?: true; empalmado?: true }
const MUS_TRACKS: readonly TemaMusica[] = [
  { id: 'ini1', prof: 'ini', ic: '🏟️', name: 'Epic Sport', by: 'Tunetank', desc: 'Épico orquestal', file: 'musica/epic-sport.mp3', ls: 45.9523, le: 135.4068, dur: 149.4988 },
  { id: 'ini2', prof: 'ini', ic: '🎺', name: 'Sport Motivational', by: 'The_Mountain', desc: 'Orquestal motivador', file: 'musica/sport-motivational.mp3', ls: 10.24, le: 100.24, dur: 111.4645 },
  { id: 'ini3', prof: 'ini', ic: '🇨🇱', name: 'Himno del Campeonato Nacional', by: 'ANFP', desc: 'Himno oficial (derechos de la ANFP)', file: 'musica/himno-campeonato-nacional.mp3', ls: 0.5, le: 96.0, dur: 96.5486, unaVez: true },
  { id: 'ini4', prof: 'ini', ic: '📺', name: 'Cortina CDF', by: 'CDF', desc: 'Electrónica', file: 'musica/cortina-cdf.mp3', ls: 2, le: 70.788753, dur: 106.1831, empalmado: true },
  { id: 'ent1', prof: 'ent', ic: '⚡', name: 'Energetic Action Sport', by: 'AlexGrohl', desc: 'Rock de acción', file: 'musica/energetic-action-sport.mp3', ls: 24.0327, le: 91.2327, dur: 106.24 },
  { id: 'ent2', prof: 'ent', ic: '🎸', name: 'Action Rock', by: 'The_Mountain', desc: 'Hard rock', file: 'musica/action-rock.mp3', ls: 21.4785, le: 107.7706, dur: 124.7608 },
  { id: 'fin1', prof: 'fin', ic: '🏆', name: 'Winner Champions Victory', by: 'MFCC', desc: 'Triunfal alegre', file: 'musica/winner-champions-victory.mp3', ls: 25.1008, le: 110.9955, dur: 121.7045 },
  { id: 'fin2', prof: 'fin', ic: '🔥', name: 'Motivation Epic Rock', by: 'AlexGrohl', desc: 'Rock épico', file: 'musica/motivation-epic-rock.mp3', ls: 26.0992, le: 88.8685, dur: 119.1184 },
];
const MUS_PROFS: readonly [PerfilTanda, string, string][] = [['ini', 'Comienzo', '🟢'], ['ent', 'Entretiempo', '⏸️'], ['fin', 'Final', '🏁']];
const MUS_DEF = (): Musica => ({ on: false, track: 'ini1', mode: 'loop', seq: 0, at: 0, pos: 0, duck: false, vol: 0.8, np: true,
  auto: true, fade: 4, ptrack: { ini: 'ini1', ent: 'ent1', fin: 'fin1' }, byTanda: 0 });   // auto: la música entra y sale con la tanda
const MUS_XF = 0.25;      // cruce horneado en la unión del loop (s)
const MUS_FADE = 1.2;     // fundido de entrada/salida (s)
const MUS_DUCK = 0.25;    // nivel con "Bajar para hablar"
/** El himno (suena una vez; mientras suena, el ambiente baja a AMB_HIMNO). */
const MUS_HIMNO: IdTema = 'ini3';
/** Tema de la música automática de un perfil: el elegido, salvo que sea de los que suenan una sola vez. */
const musAuto = (m: Partial<Musica>, prof: PerfilTanda): IdTema => {
  const t = MUS_TRACKS.find(x => x.id === (m.ptrack && m.ptrack[prof]));
  return (t && !t.unaVez ? t : MUS_TRACKS.find(x => x.prof === prof && !x.unaVez)!).id;
};
const musTrack = (id: IdTema): TemaMusica => MUS_TRACKS.find(t => t.id === id) || MUS_TRACKS[0];
const musFmt = (s: number): string => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0');
/** ¿Puede pasar a loop desde la posición p? (si ya pasó la parte que se repite, termina con su final) */
const musCanLoop = (t: TemaMusica, p: number): boolean => p < t.le - MUS_XF - 0.22;
interface PosMusica { p: number; ended: boolean; loop: boolean; t: TemaMusica }
/** Posición (segundos del tema) según el estado, en el instante "now" (ms, reloj ya corregido). */
/** Detiene la música dejando guardado dónde quedó (así la barra queda quieta en ese punto). */
function musParar(m: Musica, now: number): void { m.pos = musPos(m, now).p; m.at = now; m.on = false; }
/** Posición para mostrar: detenida, la que quedó guardada (no sigue avanzando). */
const musPosVista = (m: Partial<Musica>, now: number): PosMusica => musPos(m, m.on ? now : (m.at || now));
function musPos(m: Partial<Musica>, now: number): PosMusica {
  const t = musTrack(m.track || 'ini1');
  let p = (m.pos || 0) + Math.max(0, (now - (m.at || now)) / 1000);
  const loop = m.mode === 'loop' && !t.unaVez && (m.pos || 0) < t.le;
  if (loop && p >= t.le) p = t.ls + ((p - t.le) % (t.le - t.ls));
  return { p: Math.min(p, t.dur), ended: !loop && p >= t.dur, loop, t };
}

/**
 * Nivel de la música según la tanda (0 a 1). Solo aplica si la música la lanzó la tanda que está corriendo
 * (m.byTanda = instante en que se encendió esa tanda = S.tanda.run; avanzar o retroceder bloques no la cambia).
 * Se desvanece en los últimos "fade" segundos: en modo automático según lo que le queda a toda la tanda; en manual
 * durante la cortina de salida; y si se apaga la tanda, baja a 0. Es una cuenta a partir de la hora: el overlay de
 * OBS y el medidor del panel bajan exactamente igual.
 */
function musTandaLevel(m: Musica | undefined, S: Estado | null | undefined, T: Tanda | null | undefined, now: number): number {
  const c = S ? S.tanda : undefined, run = c && (c.run || c.at);   // c.run = la tanda encendida (no cambia al pasar de un bloque a otro)
  if (!m || !m.on || !m.byTanda || !c || run !== m.byTanda) return m && m.byTanda && c && run !== m.byTanda ? 0 : 1;
  if (!c.on) return 0;
  const F = Math.max(1, +m.fade || 4), Tp = T && T.profiles ? T : null;
  const p = TND_plan(Tp, S, now);
  if (p.ended || p.idx < 0) return 0;
  let left = Infinity;
  if (c.mode === 'auto' && p.total != null) left = (p.total - p.elapsed!) / 1000;
  else if (Tp) {
    const P = Tp.profiles[c.prof || 'ent'], b = P && P.blocks[p.idx];
    if (b && b.type === 'close') left = TND_segDur(b) / 1000 - (now - p.start!) / 1000;
  }
  return Math.max(0, Math.min(1, left / F));
}

// ===================== Efectos de la botonera =====================
// Suenan en OBS por encima de la música y la tanda, con su propio volumen (no los bajan "Bajar para hablar" ni la tanda).
// Cada audio se deja al mismo nivel al agregarlo (loudnorm: -16 LUFS, pico -1,5 dB) y el volumen general (fx.vol) es uno solo.
// video (opcional, WebM con transparencia): se ve a pantalla completa en el overlay a la par del audio, durante los mismos "dur" segundos.
interface Efecto { id: string; ic: string; name: string; audio: Url; video?: Url; dur: number }
const FX_LISTA: readonly Efecto[] = [
  { id: 'piro', ic: '🎆', name: 'Pirotecnia', audio: 'efectos/pirotecnia.mp3', video: 'efectos/pirotecnia.webm', dur: 8 },
  { id: 'piroreal', ic: '🎇', name: 'Pirotecnia real', audio: 'efectos/pirotecnia-real.mp3', dur: 18 },
];
const FX_VOL = 0.8;   // volumen de efectos por omisión
const fxDe = (id: string): Efecto | undefined => FX_LISTA.find(f => f.id === id);
/** Pirotecnia con cada ¡GOL!: parte FX_GOL_MS después (la orden va con el gol, así OBS la dispara exacta). */
const FX_GOL_MS = 2000;
function fxConGol(S: Estado, now: number): void {
  if (S.fxGol === false || !fxDe('piro')) return;
  const o = S.fx || ({ vol: FX_VOL } as Estado['fx']);
  S.fx = { id: 'piro', seq: (o.seq || 0) + 1, at: now + FX_GOL_MS, vol: o.vol ?? FX_VOL, gol: true };
}
/** Si se quitó el gol antes de que partiera su pirotecnia, no sale. */
function fxQuitarGol(S: Estado, now: number): void {
  const o = S.fx; if (o && o.gol && o.id && o.at > now) S.fx = { id: '', seq: o.seq + 1, at: now, vol: o.vol };
}
/** Segundos que lleva el efecto pedido (o -1 si no hay ninguno sonando a esta hora). */
function fxPos(e: Partial<Estado['fx']> | undefined, now: number): number {
  const f = e && e.id ? fxDe(e.id) : undefined; if (!f) return -1;
  const p = (now - (e!.at || 0)) / 1000; return p >= 0 && p < f.dur ? p : -1;
}

// ===================== Ambiente de estadio (loop, en Efectos) =====================
// Canal propio: suena junto con la música y los efectos, con su volumen. Se enciende y apaga solo a mano; la única excepción
// es encender la tanda Entretiempo: se desvanece encima de la música que entra y no vuelve solo.
// ls/le = vuelta del loop (s). El archivo ya viene empalmado (lo que sigue a "le" es igual a lo que sigue a "ls"): sin cruce.
interface Ambiente { id: string; ic: string; name: string; c: string; audio: Url; ls: number; le: number }   // (c: nombre corto, para los botones)
const AMB_LISTA: readonly Ambiente[] = [
  { id: 'neutro1', ic: '🏟️', name: 'Ambiente neutro 1', c: 'Neutro 1', audio: 'efectos/ambiente-neutro-1.mp3', ls: 3, le: 83 },
  { id: 'neutro2', ic: '🏟️', name: 'Ambiente neutro 2', c: 'Neutro 2', audio: 'efectos/ambiente-neutro-2.mp3', ls: 3, le: 83 },
  { id: 'barra', ic: '🥁', name: 'Barra con bombo', c: 'Bombo', audio: 'efectos/ambiente-barra.mp3', ls: 3.184, le: 128.297 },   // lleva el neutro 2 debajo: el público no desaparece al cambiar
  { id: 'leon', ic: '📣', name: 'Sale León', c: 'Sale León', audio: 'efectos/ambiente-sale-leon.mp3', ls: 3, le: 122.063991 },
];
const AMB_FADE = 1.5, AMB_CRUCE = 6, AMB_FADE_TANDA = 4;
/** Video del túnel con "🔊 Con ambiente" (en cualquier tanda): al empezar a reproducirse entra este ambiente, a este volumen. */
const AMB_TUNEL = { id: 'neutro1', vol: 0.5, clip: 'pva-tunel' } as const;
/** El bloque es un video del túnel que enciende el ambiente (por omisión sí; el interruptor lo apaga). */
const ambTunel = (b: BloqueTanda | null | undefined): boolean => !!b && TND_VTYPES.includes(b.type) && b.clip === AMB_TUNEL.clip && b.amb !== false;
/** Con el himno sonando el ambiente baja a este nivel (en ~1,5 s) y al terminar vuelve a su volumen de a poco (~4 s). */
const AMB_HIMNO = 0.3;   // encender o apagar, pasar de un ambiente a otro, y al encender la tanda Entretiempo (s)
/** Cuarto de onda de 0 a v (fase 0) o de v a 0 (fase 1): sumadas, la energía no cambia. */
const curvaCruce = (v: number, fase: 0 | 1): Float32Array<ArrayBuffer> => Float32Array.from({ length: 65 }, (_, i) => v * Math.sin((i / 64 + fase) * Math.PI / 2));
const ambDe = (id?: string): Ambiente | undefined => AMB_LISTA.find(a => a.id === id);
/** Enciende un ambiente ('' = apagar). tanda: lo apaga una tanda al encenderse (salida larga, sobre su música). at: cuándo
 *  (hora de OBS): entre esto y el video del túnel, manda lo más reciente (ambEfectivo). */
function ambPoner(S: Estado, id: string, tanda?: boolean): void { S.amb = { id, vol: S.amb?.vol ?? FX_VOL, at: Date.now() - clockSkew, ...(tanda && { tanda }) }; }
/** Se encendió una tanda (cualquiera): el ambiente que sonaba sale; si la tanda trae un túnel "Con ambiente", vuelve con su video. */
function ambConTanda(S: Estado): void { if (S.amb?.id) { ambPoner(S, '', true); S.amb!.at = (S.tanda.at || S.amb!.at!) - 1; } }   // (justo antes: un túnel al comienzo de la tanda manda)
// Ambiente que suena: el del estado, salvo que después empezó (en la tanda que corre) un video del túnel con ambiente.
// OBS y cada panel lo calculan igual con la hora: el ambiente entra justo con el video aunque el panel esté dormido; el
// panel además lo deja guardado en el estado, para que siga hasta que algo más nuevo lo cambie.
let ambTunelVisto = { run: 0, at: 0 };
function ambEfectivo(S: Estado, T: Tanda | null | undefined, now: number): Estado['amb'] {
  const a = S.amb, c = S.tanda, run = c ? c.run || c.at : 0;
  if (ambTunelVisto.run !== run) ambTunelVisto = { run, at: 0 };
  if (c && c.on && T) {
    const p = TND_plan(T, S, now), P = T.profiles[c.prof || 'ent'], b = p.idx >= 0 && P ? P.blocks[p.idx] : null;
    if (ambTunel(b) && p.start! <= now) ambTunelVisto.at = Math.max(ambTunelVisto.at, p.start!);
  }
  const t = ambTunelVisto.at;
  return t && t > (a?.at || 0) ? { id: AMB_TUNEL.id, vol: AMB_TUNEL.vol, at: t } : a;
}

// ===================== Motor de audio (solo en el overlay) =====================
interface OpcionesMotor {
  visual?: boolean;          // no reproduce ni descarga audio (vista previa del panel): solo informa qué debería sonar
  muted?: boolean;
  fromStart?: boolean;       // una orden nueva entra desde el comienzo aunque la carga tarde (si llegó con < 5 s)
  now?: () => number;        // reloj corregido
  onChange?: () => void;
  /** ¿Dejar listo el tema elegido mientras la música está apagada? (el overlay sí; el panel solo si se escucha ahí) */
  precargar?: () => boolean;
  /** Celular o tablet ("Escuchar aquí"): audio a 24 kHz (la mitad de memoria), un solo tema de reserva y los efectos se sueltan al terminar. */
  liviano?: boolean;
}
interface Son { id: string; s: AudioBufferSourceNode; g: GainNode }   // efecto o ambiente sonando
interface Sonando { t: TemaMusica; s: AudioBufferSourceNode; g: GainNode; when: number; off: number; loop: boolean; seq: number; fadeStart?: number }
interface EstadoMotor { state: 'idle' | 'loading' | 'playing' | 'blocked' | 'error'; err: string; loadMs?: number }
interface Corrimiento { seq: number; s: number; at: number }

/** Audio dormido por el navegador: "suspended" o, en iPhone al salir de Safari, "interrupted". */
const dormido = (c: BaseAudioContext): boolean => c.state !== 'running' && c.state !== 'closed';

class MotorMusica {
  private readonly o: Required<Pick<OpcionesMotor, 'visual' | 'muted'>> & OpcionesMotor;
  private ctx: AudioContext | null = null;
  private oyeToque = false;
  private master!: GainNode; private duckG!: GainNode; private tandaG!: GainNode; private outG!: GainNode;
  private fxG: GainNode | null = null; private fxSon: Son | null = null; private fxGen = 0;
  private ambG: GainNode | null = null; private ambSon: Son | null = null; private ambGen = 0; private ambE: Estado['amb'];
  private fxVol = FX_VOL;
  private readonly fxBufs = new Map<string, Promise<AudioBuffer>>();
  private an: AnalyserNode | null = null; private anL: AnalyserNode | null = null; private anR: AnalyserNode | null = null;
  private anAL: AnalyserNode | null = null; private anAR: AnalyserNode | null = null;   // medidor propio del ambiente
  private live: Sonando | null = null;
  private cfg: Musica = MUS_DEF();
  private want: number | null = null;
  private cargando: IdTema | null = null;   // tema que se está preparando para la orden actual
  private gen = 0;
  private preT = 0;
  private tLvl = 1;
  private _shift: Corrimiento | null = null;   // cuántos segundos se corrió el inicio por la carga (lo ajusta el panel)
  private readonly bufs = new Map<IdTema, AudioBuffer>();
  private readonly loopBufs = new Map<IdTema, AudioBuffer>();
  private readonly loading = new Map<IdTema, Promise<AudioBuffer>>();
  private readonly raw = new Map<IdTema, ArrayBuffer>();              // MP3 comprimidos ya descargados (~3 MB c/u)
  private readonly rawLoading = new Map<IdTema, Promise<ArrayBuffer>>();
  private preAll = false;
  readonly status: EstadoMotor = { state: 'idle', err: '' };

  constructor(opts?: OpcionesMotor) {
    this.o = Object.assign({ muted: false, visual: false }, opts || {});
    // los métodos quedan enlazados (el código heredado los pasa como funciones sueltas)
    for (const k of ['apply', 'preloadAll', 'warm', 'setTandaLevel', 'setMuted', 'meter', 'position', 'levels', 'rms'] as const)
      (this as Record<string, unknown>)[k] = (this[k] as (...a: unknown[]) => unknown).bind(this);
  }

  private ahora(): number { return this.o.now ? this.o.now() : Date.now(); }
  private avisar() { this.o.onChange && this.o.onChange(); }

  private audio(): AudioContext {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    let ctx: AudioContext; try { ctx = new AC(this.o.liviano ? { sampleRate: 24000 } : undefined); } catch { ctx = new AC(); }
    this.ctx = ctx;
    this.master = ctx.createGain(); this.duckG = ctx.createGain(); this.tandaG = ctx.createGain(); this.outG = ctx.createGain();
    const an = this.an = ctx.createAnalyser(); an.fftSize = 128;
    this.master.gain.value = this.cfg.vol; this.duckG.gain.value = this.cfg.duck ? MUS_DUCK : 1; this.tandaG.gain.value = this.tLvl; this.outG.gain.value = this.o.muted ? 0 : 1;
    this.duckG.connect(this.tandaG); this.tandaG.connect(this.master); this.master.connect(an); an.connect(this.outG); this.outG.connect(ctx.destination);
    // medidor estéreo (después del volumen y de "Bajar para hablar", antes del silencio de monitoreo)
    const sp = ctx.createChannelSplitter(2); this.anL = ctx.createAnalyser(); this.anR = ctx.createAnalyser(); this.anL.fftSize = this.anR.fftSize = 2048;
    this.master.connect(sp); sp.connect(this.anL, 0); sp.connect(this.anR, 1);
    const fxG = this.fxG = ctx.createGain(); fxG.gain.value = this.fxVol; fxG.connect(this.outG); fxG.connect(sp);   // efectos: su propio volumen; el medidor los incluye
    const amG = this.ambG = ctx.createGain(); amG.gain.value = this.ambX = this.ambBajo ? Math.min(this.ambE?.vol ?? FX_VOL, AMB_HIMNO) : this.ambE?.vol ?? FX_VOL; amG.connect(this.outG); amG.connect(sp);   // ambiente: igual
    const spA = ctx.createChannelSplitter(2); this.anAL = ctx.createAnalyser(); this.anAR = ctx.createAnalyser(); this.anAL.fftSize = this.anAR.fftSize = 2048;
    amG.connect(spA); spA.connect(this.anAL, 0); spA.connect(this.anAR, 1);
    if (!this.oyeToque) {   // un toque despierta el audio (iPhone solo acepta touchend o click como gesto)
      this.oyeToque = true; const wake = () => { const c = this.ctx; if (c && dormido(c)) c.resume().catch(() => {}); };
      for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, wake, { passive: true });
    }
    // si el navegador tenía el sonido bloqueado y se desbloquea, se vuelve a alinear con el momento correcto
    ctx.addEventListener('statechange', () => {
      this.avisar();
      const live = this.live;
      if (ctx.state !== 'running' || !live || !this.cfg.on) return;
      const P = musPos(this.cfg, this.ahora()), buf = this.bufs.get(live.t.id);
      if (!buf || P.ended || live.t.id !== P.t.id) return;
      if (Math.abs(this.headAt(live, ctx.currentTime) - P.p) > 0.5) { this.live = this.start(live.t, buf, P.loop, P.p, 0, 0.35); this.fadeOut(live, 0.2); }
    });
    return ctx;
  }
  /** Descarga el MP3 una sola vez y lo guarda comprimido: después ya no depende de internet. */
  private fetchRaw(t: TemaMusica): Promise<ArrayBuffer> {
    const hit = this.raw.get(t.id); if (hit) return Promise.resolve(hit);
    const enCurso = this.rawLoading.get(t.id); if (enCurso) return enCurso;
    const pr = fetch(t.file).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(ab => { this.raw.set(t.id, ab); this.rawLoading.delete(t.id); this.avisar(); return ab; })
      .catch(e => { this.rawLoading.delete(t.id); throw e; });
    this.rawLoading.set(t.id, pr); return pr;
  }
  private load(t: TemaMusica): Promise<AudioBuffer> {
    const hit = this.bufs.get(t.id); if (hit) return Promise.resolve(hit);
    const enCurso = this.loading.get(t.id); if (enCurso) return enCurso;
    const pr = this.fetchRaw(t)
      .then(ab => this.audio().decodeAudioData(ab.slice(0)))   // copia: decodificar consume el original
      .then(b => {
        this.bufs.set(t.id, b); this.loading.delete(t.id);
        // como máximo 3 temas decodificados (1 en el celular; cada uno ocupa bastante memoria); nunca se descarta el que suena ni el elegido
        while (this.bufs.size > (this.o.liviano ? 1 : 3)) {
          const keep = new Set([this.live && this.live.t.id, this.cfg.track]);
          const k = [...this.bufs.keys()].find(k => !keep.has(k)); if (!k) break;
          this.bufs.delete(k); this.loopBufs.delete(k);
        }
        return b;
      })
      .catch(e => { this.loading.delete(t.id); throw e; });
    this.loading.set(t.id, pr); return pr;
  }
  private loopBuffer(t: TemaMusica, buf: AudioBuffer): AudioBuffer {
    if (t.empalmado) return buf;
    const hit = this.loopBufs.get(t.id); if (hit) return hit;
    const b = this.ctx!.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate), sr = buf.sampleRate;
    const a = Math.round(t.ls * sr), e = Math.round(t.le * sr), f = Math.round(MUS_XF * sr);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const s = buf.getChannelData(c), d = b.getChannelData(c); d.set(s);
      for (let i = 0; i < f; i++) { const r = i / f; d[e - f + i] = s[e - f + i] * Math.sqrt(1 - r) + s[a - f + i] * Math.sqrt(r); }
    }
    this.loopBufs.set(t.id, b); return b;
  }
  private start(t: TemaMusica, buf: AudioBuffer, loop: boolean, offset: number, at: number, fade: number, prevFadeStart?: number): Sonando {
    const ctx = this.ctx!, g = ctx.createGain(), s = ctx.createBufferSource(), sr = buf.sampleRate;
    s.buffer = loop ? this.loopBuffer(t, buf) : buf; s.connect(g); g.connect(this.duckG);
    if (loop) { s.loop = true; s.loopStart = Math.round(t.ls * sr) / sr; s.loopEnd = Math.min(buf.length, Math.round(t.le * sr)) / sr; }
    const when = at || ctx.currentTime + 0.06;
    if (fade) { g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(1, when + fade); }
    else if (prevFadeStart !== undefined && when < prevFadeStart + MUS_FADE) {
      g.gain.setValueAtTime(0.0001 * Math.pow(1e4, (when - prevFadeStart) / MUS_FADE), when); g.gain.exponentialRampToValueAtTime(1, prevFadeStart + MUS_FADE);
    } else g.gain.setValueAtTime(1, when);
    s.start(when, Math.max(0, offset));
    const L: Sonando = { t, s, g, when, off: Math.max(0, offset), loop, seq: this.cfg.seq, fadeStart: fade ? when : prevFadeStart };
    s.onended = () => { if (this.live === L) { this.live = null; this.status.state = 'idle'; this.avisar(); } };
    return L;
  }
  private headAt(L: Sonando, T: number): number {
    let p = L.off + Math.max(0, T - L.when);
    if (L.loop) { const a = L.s.loopStart, b = L.s.loopEnd; if (p >= b) p = a + ((p - b) % (b - a)); }
    return p;
  }
  private fadeOut(L: Sonando | null, sec: number) {
    if (!L) return; const now = this.ctx!.currentTime;
    L.g.gain.cancelScheduledValues(now); L.g.gain.setValueAtTime(Math.max(L.g.gain.value, 0.0001), now);
    L.g.gain.exponentialRampToValueAtTime(0.0001, now + sec);
    L.s.onended = null; try { L.s.stop(now + sec + 0.05); } catch (e) { /* ya detenido */ }
  }
  /** Cambio de modo sin reiniciar: corte en la misma muestra. */
  private switchMode(loop: boolean) {
    const L = this.live!, t = L.t, buf = this.bufs.get(t.id), ctx = this.ctx!; if (!buf) return;
    let T = ctx.currentTime + 0.08, ph = this.headAt(L, T);
    const zone = t.le - MUS_XF - 0.02;
    if (loop && !musCanLoop(t, ph)) return;
    if (!loop && L.loop && ph >= zone && ph < t.le) T += (t.le - ph) + 0.03;
    T = Math.round(T * ctx.sampleRate) / ctx.sampleRate; ph = this.headAt(L, T);
    if (ph >= buf.duration - 0.05) return;
    this.live = this.start(t, buf, loop, ph, T, 0, L.fadeStart);
    L.s.onended = null; try { L.s.stop(T); } catch (e) { /* ya detenido */ }
  }
  private stopAll(sec: number) { if (this.live) { this.fadeOut(this.live, sec); this.live = null; } }

  /** Aplica el estado que llega del panel. now = ms con el reloj corregido. */
  async apply(m: Partial<Musica> | undefined, now: number): Promise<void> {
    const prev = this.cfg, cfg = this.cfg = Object.assign(MUS_DEF(), m || {});
    if (this.o.visual) return;
    this.ambNivel();   // (el himno baja el ambiente)
    const ctx0 = this.ctx;
    if (ctx0) {
      const n = ctx0.currentTime;
      if (prev.vol !== cfg.vol) this.master.gain.setTargetAtTime(cfg.vol, n, 0.05);
      if (prev.duck !== cfg.duck) { const d = this.duckG.gain; d.cancelScheduledValues(n); d.setValueAtTime(d.value, n); d.linearRampToValueAtTime(cfg.duck ? MUS_DUCK : 1, n + 0.6); }
    }
    const t = musTrack(cfg.track);
    if (!cfg.on) {   // apagada: deja listo el tema elegido casi al instante (0,3 s)
      if (ctx0) this.stopAll(MUS_FADE); this.want = null; this.status.state = 'idle';
      clearTimeout(this.preT);
      if (!this.o.precargar || this.o.precargar()) this.preT = setTimeout(() => { if (!this.cfg.on && this.cfg.track === t.id) this.load(t).catch(() => {}); }, 300);
      return;
    }
    const P = musPos(cfg, now);
    if (P.ended) { if (ctx0) this.stopAll(0.4); this.status.state = 'idle'; return; }
    const live = this.live;
    // mismo tema y misma "reproducción": solo puede haber cambiado el modo
    if (live && ctx0 && live.t.id === t.id && live.seq === cfg.seq) {
      if (live.loop !== P.loop) { this.switchMode(P.loop); return; }
      // si quedó desfasado más de 0,4 s respecto de lo que dice el panel, se realinea con un cruce corto
      const sh = this._shift, pend = sh && sh.seq === cfg.seq && sh.at === cfg.at ? sh.s : 0;   // el panel aún no corrió su barra
      const want2 = musPos(Object.assign({}, cfg, { pos: (cfg.pos || 0) - pend }), this.ahora());
      const buf = this.bufs.get(t.id), here = this.headAt(live, ctx0.currentTime);
      let d = Math.abs(here - want2.p); if (live.loop) d = Math.min(d, (t.le - t.ls) - d);
      if (buf && d > 0.4 && !want2.ended && want2.p >= 0) { this.live = this.start(t, buf, want2.loop, want2.p, 0, 0.25, undefined); this.live.seq = cfg.seq; this.fadeOut(live, 0.25); }
      return;
    }
    // la misma orden repetida mientras el tema se prepara (p. ej. el estado completo que llega después): se sigue con la carga en curso
    if (this.status.state === 'loading' && this.want === cfg.seq && this.cargando === t.id) return;
    const arrived = musPos(cfg, this.ahora()).p, t0 = performance.now();   // dónde iba el tema al llegar la orden
    this.cargando = t.id;
    const my = ++this.gen; this.want = cfg.seq;
    this.status.state = 'loading'; this.avisar();
    let buf: AudioBuffer;
    try { this.audio(); buf = await this.load(t); }
    catch (e) { if (my === this.gen) { this.status.state = 'error'; this.status.err = String((e as Error).message || e); this.avisar(); } return; }
    const c = this.cfg, ctx = this.ctx!;
    if (my !== this.gen || !c.on || c.seq !== this.want) return;   // llegó otra orden mientras cargaba
    if (dormido(ctx)) ctx.resume().catch(() => {});      // sin esperar: si está bloqueado, sigue al desbloquearse
    const P2 = musPos(c, this.ahora());
    if (P2.ended) return;
    const old = this.live;
    // orden nueva (no una conexión tardía): aunque la carga haya tardado, el tema entra desde donde iba al llegar la orden,
    // sin saltarse el inicio; el retraso se informa al panel para que corra su barra y todos queden sincronizados
    const isNew = !(c.pos > 0) && arrived < 5 && !!this.o.fromStart;
    const off = isNew ? Math.min(arrived, P2.p) : P2.p;
    if (isNew && P2.p - off > 0.15) this._shift = { seq: c.seq, s: +(P2.p - off).toFixed(3), at: c.at }; else if (isNew) this._shift = null;
    const fresh = off < 2;   // recién iniciado: entra con fundido largo; si es una conexión tardía, entra rápido
    this.live = this.start(t, buf, P2.loop, off, 0, fresh ? MUS_FADE : 0.35);
    this.status.loadMs = Math.round(performance.now() - t0);
    if (old) this.fadeOut(old, MUS_FADE * 1.6);
    this.status.state = ctx.state === 'running' ? 'playing' : 'blocked'; this.status.err = '';
    this.avisar();
  }
  /** Apaga el motor y libera la memoria del audio (temas decodificados y descargados). */
  cerrar(): void {
    this.gen++; clearTimeout(this.preT);
    if (this.live) { try { this.live.s.onended = null; this.live.s.stop(); } catch (e) { /* ya detenido */ } this.live = null; }
    this.bufs.clear(); this.loopBufs.clear(); this.raw.clear(); this.loading.clear(); this.rawLoading.clear();
    this.fxGen++; this.soltarFx();
    const ctx = this.ctx; this.ctx = null; this.an = this.anL = this.anR = null;
    if (ctx) ctx.close().catch(() => {});
    this.status.state = 'idle';
  }
  /** Deja los 6 temas descargados en segundo plano, uno tras otro (el elegido primero), reintentando sin rendirse. */
  preloadAll(delay?: number) {
    if (this.preAll || this.o.visual) return; this.preAll = true;
    setTimeout(async () => {
      const order = [musTrack(this.cfg.track), ...MUS_TRACKS.filter(t => t.id !== this.cfg.track)];
      for (const t of order) {
        for (let k = 0; ; k++) { try { await this.fetchRaw(t); break; } catch (e) { await new Promise(r => setTimeout(r, Math.min(3000 * (k + 1), 15000))); } }
      }
    }, delay || 0);
  }
  /** Audio siempre despierto: el motor se enciende al abrir el overlay y se reactiva si se suspende. */
  warm() {
    if (this.o.visual) return;
    this.despertar();
    setInterval(() => this.despertar(), 5000);
  }
  get shift() { return this._shift; }
  get seq() { return this.live ? this.live.seq : null; }
  /** Temas descargados (cantidad). */
  get ready() { return this.raw.size; }
  /** Temas descargados. */
  get rawIds() { return [...this.raw.keys()]; }
  /** Temas listos para sonar (decodificados). */
  get decIds() { return [...this.bufs.keys()]; }
  /** Nivel que impone la tanda (desvanecer al final); se llama seguido con el valor de musTandaLevel. */
  setTandaLevel(v: number, slow?: number) {
    v = Math.max(0, Math.min(1, v)); if (Math.abs(v - this.tLvl) < 0.002 && !slow) return; this.tLvl = v;
    const ctx = this.ctx;
    if (this.tandaG && ctx) { const n = ctx.currentTime; this.tandaG.gain.cancelScheduledValues(n); this.tandaG.gain.setTargetAtTime(v, n, slow ? slow / 4 : 0.12); }
  }
  get tandaLevel() { return this.tLvl; }
  setMuted(v: boolean) { this.o.muted = !!v; const ctx = this.ctx; if (this.outG && ctx) this.outG.gain.setTargetAtTime(v ? 0 : 1, ctx.currentTime, 0.03); }
  get muted() { return this.o.muted; }
  /** Reactiva el audio si el navegador lo suspendió (iPhone al bloquear la pantalla o cambiar de app). */
  despertar() { const c = this.o.visual ? null : this.ctx || this.audio(); if (c && dormido(c)) c.resume().catch(() => {}); }
  /** Audio nuevo, al volver al navegador después de salir (iPhone puede dejar el anterior mudo aunque diga "running"):
   *  conserva los MP3 descargados y vuelve a sonar donde va el tema, sin detener ni volver a Reproducir. */
  renovar(): void {
    if (this.o.visual || !this.ctx) return;
    this.gen++; const c = this.ctx;
    if (this.live) { try { this.live.s.onended = null; } catch { /* */ } this.live = null; }
    this.bufs.clear(); this.loopBufs.clear(); this.loading.clear(); this.soltarFx(); this.ctx = null; this.an = this.anL = this.anR = null;
    c.close().catch(() => {}); this.status.state = 'idle';
    void this.apply(this.cfg, this.ahora());
    const e = this.ambE; this.ambE = undefined; this.ambiente(e);
  }
  private soltarFx() { this.fxBufs.clear(); this.fxSon = this.ambSon = this.fxG = this.ambG = null; this.ambGen++; }
  /** Deja el efecto descargado y listo (una sola vez). */
  fxCargar(f: Efecto | Ambiente): Promise<AudioBuffer> {
    let pr = this.fxBufs.get(f.id);
    if (!pr) {
      pr = fetch(f.audio).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(ab => this.audio().decodeAudioData(ab));
      this.fxBufs.set(f.id, pr); pr.catch(() => this.fxBufs.delete(f.id));
    }
    return pr;
  }
  /** Toca el efecto desde "off" segundos (así entra a la par con el video y con lo que muestra el panel). Reemplaza al anterior. */
  async fx(f: Efecto, off: number): Promise<void> {
    this.fxParar(0.08); if (this.o.visual) return;
    const my = ++this.fxGen, b = await this.fxCargar(f), ctx = this.ctx!;
    if (my !== this.fxGen || !this.fxG) return;   // llegó otra orden mientras cargaba
    if (dormido(ctx)) ctx.resume().catch(() => {});
    const o = Math.max(0, off); if (o >= b.duration - 0.05) return;
    const son = this.fxSon = this.nuevoSon(f.id, b, this.fxG), s = son.s; s.start(ctx.currentTime, o);
    s.onended = () => { if (this.o.liviano) this.fxBufs.delete(f.id); if (this.fxSon === son) { this.fxSon = null; this.avisar(); } };
    this.avisar();
  }
  /** Corta el efecto con un desvanecido corto. */
  fxParar(sec = 0.3): void {
    this.fxGen++; const f = this.fxSon; if (!f) return;
    this.fxSon = null; this.cortar(f, sec);
  }
  private nuevoSon(id: string, b: AudioBuffer, a: GainNode, gain = 1): Son {
    const s = this.ctx!.createBufferSource(), g = new GainNode(this.ctx!, { gain }); s.buffer = b; s.connect(g); g.connect(a); return { id, s, g };
  }
  /** Desvanece y detiene un efecto o ambiente, desde el volumen que lleva. cruce: curva que, con la de entrada, mantiene parejo el total. */
  private cortar({ s, g: { gain } }: Son, sec: number, cruce = false): void {
    const n = this.ctx!.currentTime, v = gain.value;
    gain.cancelScheduledValues(n);
    if (cruce) gain.setValueCurveAtTime(curvaCruce(v, 1), n, sec); else { gain.setValueAtTime(v, n); gain.linearRampToValueAtTime(0, n + sec); }
    try { s.stop(n + sec + 0.02); } catch { /* ya detenido */ }
    this.avisar();
  }
  /** Ambiente en loop: sigue lo que dice el estado (repetir la misma orden no hace nada; al recargar OBS vuelve a entrar). */
  ambiente(e: Estado['amb']): void {
    const P = this.ambE, id = e?.id || ''; this.ambE = e; if (this.o.visual) return;
    this.ambNivel();
    if (id === (P?.id || '')) return;   // mismo ambiente (o apagado): nada que cambiar
    const my = ++this.ambGen, f = ambDe(id), t0 = Date.now();
    const salir = (sec: number, cruce = false) => { const a = this.ambSon; if (a) { this.ambSon = null; this.fxBufs.delete(a.id); this.cortar(a, sec, cruce); } return !!a; };   // decodificado ocupa ~30 MB: se suelta
    if (!f) {   // con la tanda: empieza a bajar cuando su música ya suena (espera 2,5 s como máximo)
      const ir = () => { if (my !== this.ambGen) return; if (e?.tanda && this.status.state === 'loading' && Date.now() - t0 < 2500) setTimeout(ir, 60); else salir(e?.tanda ? AMB_FADE_TANDA : AMB_FADE); };
      ir(); return;
    }
    this.fxCargar(f).then(b => {
      if (my !== this.ambGen || !this.ambG) return;
      const sec = salir(AMB_CRUCE, true) ? AMB_CRUCE : AMB_FADE; this.despertar();
      const { s, g } = this.ambSon = this.nuevoSon(id, b, this.ambG, 0), n = this.ctx!.currentTime;
      s.loop = true; s.loopStart = f.ls; s.loopEnd = f.le; g.gain.setValueCurveAtTime(curvaCruce(1, 0), n, sec); s.start(n, f.ls);
      this.avisar();
    }).catch(() => setTimeout(() => { if (my === this.ambGen) { this.ambE = undefined; this.ambiente(e); } }, 3000));   // sin red: reintenta
  }
  /** Nivel del ambiente: su volumen, o AMB_HIMNO mientras suena el himno (baja en ~1,5 s; vuelve de a poco, ~4 s). */
  private ambBajo = false; private ambBajoT: ReturnType<typeof setTimeout> | 0 = 0; private ambX = -1;
  private ambNivel(): void {
    const m = this.cfg, P = m && m.on && m.track === MUS_HIMNO ? musPos(m, this.ahora()) : null, bajo = !!(P && !P.ended);
    clearTimeout(this.ambBajoT); if (bajo) this.ambBajoT = setTimeout(() => this.ambNivel(), (P!.t.dur - P!.p) * 1000 + 150);   // al terminar
    const v = this.ambE?.vol ?? FX_VOL, x = bajo ? Math.min(v, AMB_HIMNO) : v, cambio = bajo !== this.ambBajo; this.ambBajo = bajo;
    if (!this.ambG || !this.ctx || (x === this.ambX && !cambio)) return;   // (misma meta: no se interrumpe la subida o bajada en curso)
    this.ambX = x;
    this.ambG.gain.setTargetAtTime(x, this.ctx.currentTime, cambio ? (bajo ? 0.45 : 1.3) : 0.05);
  }
  get ambNivelActual(): number { return this.ambG ? this.ambG.gain.value : 0; }
  get ambId(): string { return this.ambSon ? this.ambSon.id : ''; }
  /** Volumen general de los efectos (0 a 1), con un cambio suave. */
  fxVolumen(v: number): void {
    const x = Math.max(0, Math.min(1, +v)); if (!isFinite(x) || x === this.fxVol) return; this.fxVol = x;
    if (this.fxG && this.ctx) this.fxG.gain.setTargetAtTime(x, this.ctx.currentTime, 0.05);
  }
  /** Lo que tarda el sonido en salir por los parlantes (s): el video se atrasa lo mismo para verse a la par. */
  get fxLatencia(): number { const c = this.ctx as (AudioContext & { outputLatency?: number }) | null; return c ? (c.outputLatency || 0) + (c.baseLatency || 0) : 0; }
  get fxId(): string { return this.fxSon ? this.fxSon.id : ''; }
  get ctxState(): AudioContextState | 'none' { return this.ctx ? this.ctx.state : 'none'; }
  get playing() { return this.o.visual ? !!(this.cfg.on && !musPos(this.cfg, this.ahora()).ended) : !!this.live; }
  get trackId() { return this.o.visual ? (this.cfg.on ? this.cfg.track : null) : this.live ? this.live.t.id : null; }
  /** Nivel de cada canal en dBFS: pico y promedio (RMS) de los últimos ~46 ms. */
  meter() { return this.medir(this.anL, this.anR); }
  /** Lo mismo, solo del ambiente (después de su volumen y de la bajada con el himno). */
  ambMeter() { return this.medir(this.anAL, this.anAR); }
  private medir(l: AnalyserNode | null, r: AnalyserNode | null) {
    const out: { peak: number; rms: number }[] = [], ctx = this.ctx;
    for (const a of [l, r]) {
      if (!a || !ctx || ctx.state !== 'running') { out.push({ peak: -Infinity, rms: -Infinity }); continue; }
      const b = new Float32Array(a.fftSize); a.getFloatTimeDomainData(b);
      let pk = 0, sq = 0; for (let i = 0; i < b.length; i++) { const v = Math.abs(b[i]); if (v > pk) pk = v; sq += v * v; }
      out.push({ peak: 20 * Math.log10(pk || 1e-9), rms: 20 * Math.log10(Math.sqrt(sq / b.length) || 1e-9) });
    }
    return out;
  }
  position() { return this.live && this.ctx ? this.headAt(this.live, this.ctx.currentTime) : 0; }
  levels() { if (!this.an) return null; const d = new Uint8Array(this.an.frequencyBinCount); this.an.getByteFrequencyData(d); return d; }
  rms() { if (!this.an) return 0; const b = new Float32Array(this.an.fftSize); this.an.getFloatTimeDomainData(b); return Math.sqrt(b.reduce((a, v) => a + v * v, 0) / b.length); }
  _debug() { return { live: this.live, ctx: this.ctx, bufs: this.bufs, loopBufs: this.loopBufs, headAt: (L: Sonando, T: number) => this.headAt(L, T) }; }
}
/** Crea el motor (compatibilidad con el código que aún no usa la clase directamente). */
function MusicEngine(opts?: OpcionesMotor): MotorMusica { return new MotorMusica(opts); }
