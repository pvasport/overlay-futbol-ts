// =====================================================================================
// Conexion: sincronización en tiempo real entre el panel y el overlay de OBS a través de
// tres servidores MQTT públicos a la vez. Todos los que usan el mismo código de "sala"
// ven y controlan el mismo marcador.
// =====================================================================================

// ---- tipos mínimos del cliente MQTT (src/mqtt/mqtt.ts → js/mqtt.min.js) ----
interface MqttCliente {
  connected: boolean; reconnecting: boolean;
  on(ev: 'connect' | 'reconnect' | 'offline' | 'close', f: () => void): void;
  on(ev: 'error', f: (e: Error) => void): void;
  on(ev: 'message', f: (topic: string, payload: { toString(): string }, packet: { retain?: boolean }) => void): void;
  subscribe(t: string | string[], o: { qos: 0 | 1 }): void;
  publish(t: string, m: string, o: { qos: 0 | 1; retain?: boolean }, cb?: (err?: Error) => void): void;
  end(force: boolean, cb?: () => void): void;
  reconnect(): void;
}
declare const mqtt: { connect(url: string, o: Record<string, unknown>): MqttCliente } | undefined;

/** Tema de MQTT (dentro de la sala). */
type Tema = '/state' | '/delta' | '/logos' | '/logoseq' | '/logostor' | '/tick' | '/rosters' | '/tanda' | '/musicst' | '/ack' | '/cuenta';
/** Cambio liviano del estado: solo las claves que cambiaron, encadenado al mensaje anterior (base). */
interface Delta { base: string; d: Record<string, unknown> }
type TemaGuardado = '/state' | '/logos' | '/logoseq' | '/logostor' | '/rosters' | '/tanda';
type Confirmacion = Partial<Record<'state' | 'logos' | 'rosters' | 'tanda', number>>;

interface InfoServidor { name: string; url: string; connected: boolean; rtt: number; error?: string }
interface EventosConexion {
  onState?(s: Estado, retained: boolean, sentAt: number): void;
  onLogos?(l: Logos, sentAt: number): void;
  /** Biblioteca de logos de equipos / de asociaciones y torneos (cada una en su propio tema). */
  /** antigua: la biblioteca viene de una versión anterior a la separación (se descarta: los logos de equipos se suben de nuevo). */
  onLogosEq?(items: LogoBib[], sentAt: number, antigua: boolean, vacia: boolean): void;
  onLogosTor?(items: LogoBib[], sentAt: number): void;
  onRosters?(r: Planteles, sentAt: number): void;
  onTanda?(t: ConjuntoTandas | Tanda | null, sentAt: number): void;
  onMusicSt?(st: any, from: string, sentAt: number): void;
  onAck?(a: Confirmacion | null, from: string, sentAt: number): void;
  /** Otro panel de la misma cuenta cambió sus ajustes (servidores, claves, llave de GitHub): hay que leerlos de la nube. */
  onCuenta?(from: string): void;
  onApplied?(k: string, sentAt: number, retained: boolean): void;
  /** Llegó un cambio de otro dispositivo (dev: su identificador persistente; guardado: venía retenido). */
  onAjeno?(sub: string, dev: string, sentAt: number, guardado: boolean): void;
  onStatus?(texto: string, ok: boolean): void;
  onBrokers?(b: InfoServidor[]): void;
  onRtt?(ms: number, i: number): void;
}
interface Servidor {
  i: number; url: string; name: string; client: MqttCliente | null;
  connected: boolean; lastPong: number; rtt: number; got: Partial<Record<TemaGuardado, number>>; error?: string;
}
/** Mensaje grande que llega en partes (ver Conexion.PARTE). */
interface Armado { n: number; partes: (string | undefined)[]; listas: number; aviso?: { b: Servidor; topic: string; retain: boolean }; t: number }
interface Mensaje { sentAt?: number; m?: number; from?: string; mid?: string; dev?: string; [k: string]: unknown }
/** Orden de un mensaje: su marca (m), o la hora de envío si viene de una versión anterior. */
const marcaDe = (d: Mensaje): number => (typeof d.m === 'number' && d.m) || d.sentAt || 0;

/** ¿Es un objeto simple (no lista, no null)? */
function esObjeto(v: unknown): v is Record<string, any> { return !!v && typeof v === 'object' && !Array.isArray(v); }
/** Límites de lo que llega por la red: textos (las imágenes data:image pueden ser más largas), listas y profundidad. */
const LIM_TEXTO = 20000, LIM_IMAGEN = 3 * 1024 * 1024, LIM_LISTA = 500, LIM_NIVELES = 10;
/** Copia recortada a los límites (textos, listas y niveles); lo demás pasa igual. */
function limitarDatos(v: unknown, nivel = 0): unknown {
  if (typeof v === 'string') return v.length <= (v.startsWith('data:image/') ? LIM_IMAGEN : LIM_TEXTO) ? v : v.slice(0, LIM_TEXTO);
  if (!v || typeof v !== 'object') return v;
  if (nivel >= LIM_NIVELES) return Array.isArray(v) ? [] : {};
  if (Array.isArray(v)) return v.slice(0, LIM_LISTA).map(x => limitarDatos(x, nivel + 1));
  const o: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v as Record<string, unknown>).slice(0, 2000)) o[k] = limitarDatos(x, nivel + 1);
  return o;
}
/** Biblioteca de logos recibida: solo elementos con id, nombre y dirección de texto (máx. 100). */
function logosValidos(v: unknown): LogoBib[] {
  if (!Array.isArray(v)) return [];
  return v.filter(x => esObjeto(x) && typeof x.id === 'string' && typeof x.src === 'string' && (x.n === undefined || typeof x.n === 'string')).slice(0, 100) as LogoBib[];
}

class Conexion {
  /** Tamaño máximo aceptado de un mensaje (las bibliotecas de logos son lo más pesado). */
  static readonly MAX_MENSAJE = 8 * 1024 * 1024;
  /** Los mensajes más largos que esto salen en partes (el servidor privado acepta hasta 1 MB por mensaje).
   *  250 000 caracteres son a lo más 750 KB aunque todo fueran letras con tilde. */
  static readonly PARTE = 250000;
  /** Temas que cambian lo que se ve (para el aviso de intrusos). */
  static readonly CAMBIOS: ReadonlySet<string> = new Set(['/state', '/delta', '/logos', '/logoseq', '/logostor', '/rosters', '/tanda']);
  /** Al leer JSON de la red: descarta claves que podrían alterar prototipos (__proto__, constructor, prototype). */
  static sinClavesPeligrosas(k: string, v: unknown): unknown { return k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v; }
  static readonly TEMAS: readonly Tema[] = ['/state', '/delta', '/logos', '/logoseq', '/logostor', '/tick', '/rosters', '/tanda', '/musicst', '/ack', '/cuenta'];
  /** Espera antes de mandar el estado completo (guardado en el servidor) después de un cambio liviano. */
  static readonly ESPERA_COMPLETO = 1000;
  static readonly GUARDADOS: readonly TemaGuardado[] = ['/state', '/logos', '/logoseq', '/logostor', '/rosters', '/tanda'];   // los que el servidor retiene
  /** Copia permanente de lo guardado (la nube del panel: src/comun/nube.ts). */
  static alGuardar: ((tema: string, raw: string) => void) | null = null;

  readonly me = 'ofb_' + Math.random().toString(16).slice(2, 10);
  private readonly base: string;
  private readonly B: Servidor[];
  private n = 0;
  private readonly seen = new Map<string, number>();                                  // mensajes ya procesados (id → hora)
  private readonly newest: Partial<Record<TemaGuardado, { sentAt: number; raw: string }>> = {};   // lo más nuevo conocido por tema
  private readonly held = new Map<string, number>();                                  // copias del respaldo esperando a la del principal
  private readonly onCon: ((i: number) => void)[] = [];
  private lastSt = '';
  private readonly armando = new Map<string, Armado>();                                // mensajes en partes, por id
  private readonly maxPartes: Record<string, number> = {};                             // partes guardadas conocidas por tema (para borrar las que sobran)
  // ---- avisos livianos (redes 3G/4G) ----
  private enviadoPrevio: Estado | null = null;   // último estado que este equipo envió (para calcular el cambio)
  private baseEnvio = '';                         // id del último mensaje de estado enviado (la cadena de cambios)
  private completoT: ReturnType<typeof setTimeout> | 0 = 0;
  private completoPend: Estado | null = null;
  private completoAt = 0;                         // hora del cambio que contiene el estado completo pendiente
  private recibidoAt = 0;                         // hora del último estado aplicado (no se aplica uno más antiguo)
  private recibido: Estado | null = null;         // último estado recibido (completo o con cambios aplicados)
  private baseRecibida = '';                      // id del último mensaje de estado aplicado

  constructor(room: string, private readonly cb: EventosConexion) {
    this.base = TOPIC_BASE + room;
    this.B = BROKERS.map((url, i) => ({ i, url, name: BROKER_NAMES[i], client: null, connected: false, lastPong: Date.now(), rtt: -1, got: {} }));
    // los métodos públicos quedan enlazados a esta conexión: el código heredado los copia y los envuelve
    for (const k of ['onConnect', 'brokers', 'rtt', 'resync', 'publishState', 'publishLogos', 'publishLogosEq', 'publishLogosTor', 'publishRosters', 'publishTanda', 'publishMusicSt', 'publishCuenta', 'publishAck', 'tick', 'flush'] as const)
      (this as Record<string, unknown>)[k] = (this[k] as (...a: unknown[]) => unknown).bind(this);
    this.B.forEach(b => this.conectar(b));
    // Vigilancia propia: cada 4 s un "ping" a sí mismo por cada servidor. Si no vuelve en 12 s,
    // esa conexión quedó colgada (pasa con servidores públicos) y se fuerza su reconexión.
    setInterval(() => this.vigilar(), 4000);
    this.status('Conectando…', false);
  }

  /** Cliente del servidor principal (compatibilidad). */
  get client(): MqttCliente | null { return this.B[0].client; }

  private status(t: string, ok: boolean) { this.cb.onStatus && this.cb.onStatus(t, ok); }
  private any() { return this.B.some(b => b.connected); }
  private report() {
    const B = this.B, ok = this.any();
    const t = ok ? (B.length > 1 && !B.every(b => b.connected) ? 'Conectado (' + B.filter(b => b.connected).length + ' de ' + B.length + ' servidores)' : 'Conectado')
      : (B.some(b => b.client && b.client.reconnecting) ? 'Reconectando…' : 'Sin conexión');
    if (t !== this.lastSt) { this.lastSt = t; this.status(t, ok); }   // solo avisa cuando cambia
    this.cb.onBrokers && this.cb.onBrokers(this.brokers());
  }
  private remember(id: string) {
    const seen = this.seen;
    seen.set(id, Date.now());
    if (seen.size > 600) { const cut = Date.now() - 120000; for (const [k, t] of seen) { if (t < cut || seen.size > 600) seen.delete(k); else break; } }
  }

  private conectar(b: Servidor) {
    const priv = b.url === SERVIDOR_PRIVADO && CREDENCIALES_PRIVADO;   // el privado pide usuario y clave
    const c = b.client = mqtt!.connect(b.url, {
      clientId: this.me + '_' + b.i,
      keepalive: 10, reconnectPeriod: 1000, connectTimeout: 6000, clean: true,   // detecta cortes en ~10 s y reintenta cada 1 s
      ...(priv ? { username: priv.u, password: priv.p } : {})
    });
    c.on('connect', () => {
      b.connected = true; b.error = undefined; b.lastPong = Date.now(); this.subscribeAll(b); this.report(); this.catchUp(b);
      this.onCon.forEach(f => { try { f(b.i); } catch (e) { console.error(e); } });
    });
    c.on('reconnect', () => { b.connected = false; this.report(); });
    c.on('offline', () => { b.connected = false; this.report(); });
    c.on('close', () => { b.connected = false; this.report(); });
    c.on('error', (e: Error & { codigo?: number }) => {
      if (e && (e.codigo === 4 || e.codigo === 5)) { b.error = b.url === SERVIDOR_PRIVADO && !CREDENCIALES_PRIVADO ? 'Falta el usuario y la clave' : 'Usuario o clave incorrectos'; this.report(); }
      if (!this.any()) this.status(b.error ? 'Servidor ' + b.name + ': ' + b.error : 'Error de conexión', false);
    });
    c.on('message', (topic, payload, packet) => this.handle(b, topic, payload, packet));
  }
  private subscribeAll(b: Servidor) {
    b.got = {};
    b.client!.subscribe(Conexion.TEMAS.map(t => this.base + t).concat(this.base + '/ping/' + this.me, this.base + '/+/parte/+'), { qos: 1 });
  }
  private vigilar() {
    this.B.forEach(b => {
      const c = b.client; if (!c) return;
      if (!c.connected) { b.lastPong = Date.now(); return; }
      if (Date.now() - b.lastPong > 12000) {
        b.lastPong = Date.now(); b.connected = false; b.rtt = -1; this.report();
        try { c.end(true, () => { try { c.reconnect(); } catch (e) { /* sigue intentando */ } }); } catch (e) { /* idem */ }
        return;
      }
      try { c.publish(this.base + '/ping/' + this.me, JSON.stringify({ t: Date.now() }), { qos: 0 }); } catch (e) { /* idem */ }
    });
  }

  /** Una parte de un mensaje grande: "id\nk\nn\n" + el pedazo. Cuando están todas y el aviso, se procesa entero. */
  private parte(b: Servidor, topic: string, txt: string) {
    const m = /^([^\n]{1,80})\n(\d{1,2})\n(\d{1,2})\n/.exec(txt); if (!m) return;
    const id = m[1], k = +m[2], n = +m[3], t = topic.slice(this.base.length, topic.lastIndexOf('/parte/'));
    this.maxPartes[t] = Math.max(this.maxPartes[t] || 0, n);
    if (n < 2 || n > 40 || k >= n || this.seen.has(id) || id.startsWith(this.me + ':')) return;   // (las propias no se arman)
    const a = this.armar(id, n); if (!a || a.partes[k] !== undefined) return;
    a.partes[k] = txt.slice(m[0].length); a.listas++;
    this.completar(id, a);
  }
  private armar(id: string, n: number): Armado | null {
    let a = this.armando.get(id);
    if (!a) {
      const cut = Date.now() - 60000; for (const [k, x] of this.armando) if (x.t < cut) this.armando.delete(k);   // partes huérfanas
      if (this.armando.size > 20) return null;
      a = { n, partes: new Array(n).fill(undefined), listas: 0, t: Date.now() }; this.armando.set(id, a);
    }
    return a.n === n ? a : null;
  }
  private completar(id: string, a: Armado) {
    if (!a.aviso || a.listas < a.n) return;
    this.armando.delete(id);
    const raw = a.partes.join('');
    this.handle(a.aviso.b, a.aviso.topic, { toString: () => raw }, { retain: a.aviso.retain });
  }

  private handle(b: Servidor, topic: string, payload: { toString(): string }, packet: { retain?: boolean }) {
    let data: Mensaje; const raw = payload.toString();
    if (raw.length > Conexion.MAX_MENSAJE) return;   // seguridad: un mensaje enorme podría colgar la página
    if (topic.includes('/parte/')) { this.parte(b, topic, raw); return; }
    try { data = JSON.parse(raw, Conexion.sinClavesPeligrosas); } catch (e) { return; }
    // aviso de un mensaje en partes: se espera a que lleguen todas
    if (data && typeof data.partes === 'number' && typeof data.mid === 'string') {
      const sub = topic.slice(this.base.length);
      if ((Conexion.GUARDADOS as readonly string[]).includes(sub)) b.got[sub as TemaGuardado] = Math.max(b.got[sub as TemaGuardado] || 0, marcaDe(data));
      if (this.seen.has(data.mid) || data.from === this.me) return;   // ya procesado, o eco propio
      const a = this.armar(data.mid, data.partes);
      if (a && !a.aviso) { a.aviso = { b, topic, retain: !!(packet && packet.retain) }; this.completar(data.mid, a); }
      return;
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    data = limitarDatos(data) as Mensaje;   // textos, listas y niveles dentro de límites razonables
    const sub = topic.slice(this.base.length);
    if (sub === '/ping/' + this.me) {
      b.lastPong = Date.now(); b.rtt = Math.max(0, Date.now() - ((data.t as number) || Date.now()));
      this.cb.onRtt && this.cb.onRtt(b.rtt, b.i); this.cb.onBrokers && this.report(); return;
    }
    const retained = !!(packet && packet.retain), guardado = (Conexion.GUARDADOS as readonly string[]).includes(sub);
    if (guardado) b.got[sub as TemaGuardado] = Math.max(b.got[sub as TemaGuardado] || 0, marcaDe(data));   // lo más nuevo que tiene este servidor
    const id = data.mid || (data.from + ':' + data.sentAt + ':' + sub);
    if (this.seen.has(id)) return;          // misma orden llegando por el otro servidor
    // Orden único para todos: los datos guardados siguen el orden del servidor principal.
    // La copia del respaldo solo se usa si el principal está caído o no la entrega en 1,5 s.
    if (guardado && b.i > 0 && this.B[0].connected) {
      if (!this.held.has(id)) this.held.set(id, setTimeout(() => { this.held.delete(id); if (!this.seen.has(id)) this.process(sub, data, raw, retained, id); }, 1500));
      return;
    }
    if (this.held.has(id)) { clearTimeout(this.held.get(id)); this.held.delete(id); }
    this.process(sub, data, raw, retained, id);
  }
  private process(sub: string, data: Mensaje, raw: string, retained: boolean, id: string) {
    // at = hora del cambio (el estado completo diferido trae aparte la hora en que ocurrió el cambio que contiene)
    const cb = this.cb, at = (data.cambio as number) || marcaDe(data);
    verMarca(at);   // (lo próximo de este equipo queda después)
    if ((Conexion.GUARDADOS as readonly string[]).includes(sub)) {
      const t = sub as TemaGuardado, nw = this.newest[t];
      // más viejo que lo ya conocido (guardado en un servidor que estuvo caído, o un mensaje atrasado de un equipo que
      // se reconecta): se ignora, llegue retenido o en vivo
      if (nw && at < nw.sentAt) return;
      this.newest[t] = { sentAt: at, raw };
    }
    this.remember(id);
    if (data.from && data.from === this.me) return;   // eco de un mensaje propio: lo local ya está más nuevo
    if (Conexion.CAMBIOS.has(sub) && cb.onAjeno) cb.onAjeno(sub, typeof data.dev === 'string' && /^[a-z0-9]{8}$/.test(data.dev) ? data.dev : '', data.sentAt || Date.now(), retained);   // (hora real, para el registro)
    if (sub === '/state') {
      if (!esObjeto(data.state)) return;   // estructura inválida: se ignora
      if (at && at < this.recibidoAt) return;   // estado más antiguo que el ya aplicado (otro panel cambió algo después)
      this.recibidoAt = Math.max(this.recibidoAt, at);
      const st = withDefaults(data.state as Partial<Estado>);
      // el estado completo diferido suele traer lo mismo que ya llegó con los cambios livianos: solo se anota
      const igual = !!this.recibido && JSON.stringify(this.recibido) === JSON.stringify(st);
      this.recibido = st; this.baseRecibida = id;
      if (igual && !retained) { this.enviadoPrevio = st; this.baseEnvio = id; cb.onApplied && cb.onApplied('state', at, retained); return; }
      if (!retained || !this.enviadoPrevio) { this.enviadoPrevio = st; this.baseEnvio = id; }   // los próximos cambios propios parten de aquí
      cb.onState && cb.onState(structuredClone(st), retained, at);   // copia: el panel modifica su estado en el lugar
    }
    else if (sub === '/delta') {
      // cambio liviano: solo se aplica sobre el mismo estado del que partió quien lo envió; si no, se espera el completo
      const dl = data as unknown as Delta & Mensaje;
      if (!esObjeto(dl.d)) return;
      if (!this.recibido || dl.base !== this.baseRecibida) return;
      const st = Conexion.aplicarCambio(this.recibido, dl.d);
      this.recibido = st; this.baseRecibida = id; this.recibidoAt = Math.max(this.recibidoAt, at);
      this.enviadoPrevio = st; this.baseEnvio = id;
      cb.onState && cb.onState(structuredClone(st), false, at);
      cb.onApplied && cb.onApplied('state', at, false);
      return;
    }
    else if (sub === '/logos') { if (esObjeto(data.logos)) cb.onLogos && cb.onLogos(Object.assign({}, DEFAULT_LOGOS, data.logos), at); }
    else if (sub === '/logoseq') cb.onLogosEq && cb.onLogosEq(logosValidos(data.items), at, data.v !== VERSION_LOGOS_EQ, data.vacia === true);
    else if (sub === '/logostor') cb.onLogosTor && cb.onLogosTor(logosValidos(data.items), at);
    else if (sub === '/rosters') cb.onRosters && cb.onRosters(esObjeto(data.rosters) ? data.rosters as Planteles : {}, at);
    else if (sub === '/tanda') { const t = data.tanda as ConjuntoTandas | Tanda | null; if (t === null || t === undefined || (esObjeto(t) && (esObjeto((t as ConjuntoTandas).tandas) || esObjeto((t as Tanda).profiles)))) cb.onTanda && cb.onTanda(t || null, at); }   // (una sola tanda: versión anterior)
    else if (sub === '/musicst') cb.onMusicSt && cb.onMusicSt(data.st || null, data.from || '', data.sentAt || 0);
    else if (sub === '/ack') cb.onAck && cb.onAck((data.ack as Confirmacion) || null, data.from || '', at);
    else if (sub === '/cuenta') cb.onCuenta && cb.onCuenta(data.from || '');
    if ((Conexion.GUARDADOS as readonly string[]).includes(sub)) cb.onApplied && cb.onApplied(sub.slice(1), at, retained);
  }
  /** Un servidor que vuelve puede tener datos viejos guardados: se le reenvía la versión más nueva conocida. */
  private catchUp(b: Servidor) {
    setTimeout(() => {
      if (!b.connected) return;
      for (const sub of Conexion.GUARDADOS) {
        const nw = this.newest[sub];
        if (nw && (b.got[sub] || 0) < nw.sentAt) { try { this.enviar(b, sub, nw.raw, true); } catch (e) { /* se reintenta en la próxima */ } }
      }
    }, 2500);
  }
  /** Publica por todos los servidores. done(err) se llama con la primera confirmación (o si todos fallan). */
  private pub(sub: Tema, obj: Record<string, unknown>, retain: boolean, done?: (err?: unknown) => void): string {
    const mid = this.me + ':' + (++this.n);
    const raw = JSON.stringify(Object.assign({ sentAt: Date.now(), m: marca(), from: this.me, mid, dev: DISPOSITIVO }, obj));   // sentAt: hora real (cronómetro); m: orden de los cambios
    if (retain) { const d = JSON.parse(raw); this.newest[sub as TemaGuardado] = { sentAt: (d.cambio as number) || marcaDe(d), raw }; Conexion.alGuardar?.(sub, raw); }   // (marca: igual que al recibirlo)
    let fin = false, errs = 0; const B = this.B;
    B.forEach(b => {
      // lo guardado no se deja en cola en un servidor desconectado: al volver, la cola lo publicaría aunque ya sea viejo
      // (pisando lo de otro equipo). Queda pendiente; al reconectar se reenvía solo si sigue siendo lo más nuevo.
      if (retain && !b.connected) { if (++errs === B.length && !fin) { fin = true; done && done(new Error('sin conexión')); } return; }
      try {
        this.enviar(b, sub, raw, retain, err => {
          if (fin) return;
          if (!err) { fin = true; done && done(); } else if (++errs === B.length) { fin = true; done && done(err); }
        });
      } catch (e) { if (++errs === B.length && !fin) { fin = true; done && done(e); } }
    });
    if (retain) this.maxPartes[sub] = raw.length <= Conexion.PARTE ? 0 : Math.ceil(raw.length / Conexion.PARTE);
    return mid;
  }
  /** Publica en un servidor. Si es largo, primero las partes (temas …/parte/k) y al final un aviso corto en el tema. */
  private enviar(b: Servidor, sub: string, raw: string, retain: boolean, listo?: (err?: unknown) => void) {
    const P = Conexion.PARTE, n = raw.length <= P ? 0 : Math.ceil(raw.length / P);
    // partes guardadas de una versión anterior más larga: se borran (mensaje vacío retenido)
    if (retain) for (let k = n; k < (this.maxPartes[sub] || 0); k++) b.client!.publish(this.base + sub + '/parte/' + k, '', { qos: 1, retain: true });
    if (!n) { b.client!.publish(this.base + sub, raw, { qos: 1, retain }, listo); return; }
    const d = JSON.parse(raw) as Mensaje;
    for (let k = 0; k < n; k++) b.client!.publish(this.base + sub + '/parte/' + k, d.mid + '\n' + k + '\n' + n + '\n' + raw.slice(k * P, (k + 1) * P), { qos: 1, retain });
    const aviso: Mensaje = { sentAt: d.sentAt, m: d.m, from: d.from, mid: d.mid, dev: d.dev, partes: n };
    if (d.cambio) aviso.cambio = d.cambio;
    b.client!.publish(this.base + sub, JSON.stringify(aviso), { qos: 1, retain }, listo);
  }

  // ---- API pública (misma que la versión original) ----
  onConnect(f: (i: number) => void) { this.onCon.push(f); }
  brokers(): InfoServidor[] { return this.B.map(b => ({ name: b.name, url: b.url, connected: b.connected, rtt: b.rtt, error: b.error })); }
  /** El servidor más rápido (ms); -1 si aún no se mide. */
  rtt(): number { const r = this.B.filter(b => b.connected && b.rtt >= 0).map(b => b.rtt); return r.length ? Math.min(...r) : -1; }
  /** Vuelve a pedir a los servidores todo lo guardado (corrige cualquier cambio que se haya perdido). */
  /** Aplica un tema guardado que llegó por otra vía (la nube) como si lo entregara el servidor; si es más nuevo, los servidores lo reciben. */
  cargar(sub: TemaGuardado, raw: string) {
    let data: Mensaje; try { data = JSON.parse(raw, Conexion.sinClavesPeligrosas); } catch (e) { return; }
    const id = data.mid || (data.from + ':' + data.sentAt + ':' + sub);
    if (!this.seen.has(id)) this.process(sub, data, raw, true, id);
    this.B.forEach(b => { if (b.connected) this.catchUp(b); });
  }
  resync() { this.B.forEach(b => { if (b.connected) { try { b.client!.subscribe(Conexion.GUARDADOS.map(t => this.base + t), { qos: 1 }); } catch (e) { /* sigue */ } } }); }
  /**
   * Envía el estado. Si ya se envió uno antes, primero sale solo lo que cambió (/delta, liviano: llega rápido
   * aunque la red sea lenta) y, un segundo después, el estado completo que queda guardado en el servidor
   * para quien se conecte más tarde.
   */
  publishState(s: Estado, done?: (err?: unknown) => void) {
    const prev = this.enviadoPrevio, copia = structuredClone(s);
    if (prev && this.baseEnvio && !new URLSearchParams(location.search).has('sindelta')) {
      const d = Conexion.calcularCambio(prev, s), tam = JSON.stringify(d).length;
      if (!Object.keys(d).length) { done && done(); return; }
      if (tam < 6000) {
        this.baseEnvio = this.pub('/delta', { base: this.baseEnvio, d }, false, done);
        this.enviadoPrevio = copia; this.propio(copia);
        this.completoPend = copia; this.completoAt = ultimaMarca(); clearTimeout(this.completoT);   // (marca: la del cambio liviano recién enviado)
        this.completoT = setTimeout(() => this.flush(), Conexion.ESPERA_COMPLETO);
        return;
      }
    }
    clearTimeout(this.completoT); this.completoT = 0; this.completoPend = null;
    this.baseEnvio = this.pub('/state', { state: copia }, true, done);
    this.enviadoPrevio = copia; this.propio(copia);
  }
  /** El próximo envío del estado sale completo (y queda guardado), aunque no haya cambios. */
  completo() { this.enviadoPrevio = null; }
  /** Lo que este equipo envía también es el último estado conocido: los cambios de otros panels encadenan sobre él. */
  private propio(s: Estado) { this.recibido = s; this.baseRecibida = this.baseEnvio; this.recibidoAt = ultimaMarca(); }
  /** Envía ya el estado completo pendiente (al cerrar la página o si no se quiere esperar). */
  flush() {
    const s = this.completoPend; clearTimeout(this.completoT); this.completoT = 0; this.completoPend = null;
    // lleva la hora del cambio (no la del envío): así nunca pisa un cambio más nuevo hecho en otro panel
    if (s) this.baseEnvio = this.pub('/state', { state: s, cambio: this.completoAt }, true);
  }
  /** Claves que cambiaron entre dos estados (en los equipos, por campo). */
  static calcularCambio(a: Estado, b: Estado): Record<string, unknown> {
    const d: Record<string, unknown> = {}, A = a as unknown as Record<string, unknown>, B = b as unknown as Record<string, unknown>;
    for (const k of Object.keys(B)) {
      if (k === 'team1' || k === 'team2') {
        const ta = (A[k] || {}) as Record<string, unknown>, tb = B[k] as Record<string, unknown>, dt: Record<string, unknown> = {};
        for (const j of Object.keys(tb)) if (JSON.stringify(ta[j]) !== JSON.stringify(tb[j])) dt[j] = tb[j];
        if (Object.keys(dt).length) d[k] = dt;
      } else if (JSON.stringify(A[k]) !== JSON.stringify(B[k])) d[k] = B[k];
    }
    return d;
  }
  /** Aplica un cambio liviano sobre un estado (devuelve un estado nuevo). */
  static aplicarCambio(s: Estado, d: Record<string, unknown>): Estado {
    const o = structuredClone(s) as unknown as Record<string, unknown>;
    for (const [k, v] of Object.entries(d)) {
      if ((k === 'team1' || k === 'team2') && v && typeof v === 'object') Object.assign(o[k] as object, structuredClone(v));
      else o[k] = structuredClone(v);
    }
    return withDefaults(o as unknown as Estado);
  }
  /** Imágenes y logos sin clasificar (las bibliotecas de equipos y asociaciones van por su propio tema). */
  publishLogos(l: Logos, done?: (err?: unknown) => void) { const { eq: _e, tor: _t, ...resto } = l; this.pub('/logos', { logos: resto }, true, done); }
  /** vacia: la lista quedó vacía porque se borraron a propósito (sin esa marca, una lista vacía no borra lo que hay). */
  publishLogosEq(items: LogoBib[] & { vacia?: boolean }, done?: (err?: unknown) => void) { this.pub('/logoseq', items.vacia && !items.length ? { items, v: VERSION_LOGOS_EQ, vacia: true } : { items, v: VERSION_LOGOS_EQ }, true, done); }
  publishLogosTor(items: LogoBib[], done?: (err?: unknown) => void) { this.pub('/logostor', { items }, true, done); }
  publishRosters(r: Planteles, done?: (err?: unknown) => void) { this.pub('/rosters', { rosters: r }, true, done); }
  publishTanda(t: ConjuntoTandas, done?: (err?: unknown) => void) { this.pub('/tanda', { tanda: TND_paraGuardar(t) }, true, done); }
  /** El overlay de OBS informa si está sonando y qué tiene listo (no se guarda). */
  publishMusicSt(st: unknown) { this.pub('/musicst', { st }, false); }
  /** Aviso sin datos (nada secreto viaja por aquí): "cambié los ajustes de la cuenta, léelos de la nube". */
  /** Aviso (sin datos) de ajustes de la cuenta cambiados; se cumple al confirmarlo un servidor (máx. 2 s), para poder recargar después. */
  /** Marca de lo más nuevo conocido de un tema guardado (recibido o enviado por este equipo). */
  marcaConocida(sub: TemaGuardado): number { return (this.newest[sub] && this.newest[sub]!.sentAt) || 0; }
  publishCuenta(): Promise<void> { return new Promise(r => { const t = setTimeout(r, 2000); this.pub('/cuenta', {}, false, () => { clearTimeout(t); r(); }); }); }
  /** El overlay de OBS confirma que aplicó un cambio. */
  publishAck(ack: Confirmacion) { this.pub('/ack', { ack }, false); }
  tick() { this.pub('/tick', {}, false); }
}

/** Conecta a la sala (compatibilidad con el código que aún no usa la clase directamente). */
function connectRoom(room: string, cb: EventosConexion): Conexion | null {
  if (typeof mqtt === 'undefined') { cb.onStatus && cb.onStatus('No se pudo cargar la librería MQTT', false); return null; }
  return new Conexion(room, cb);
}
