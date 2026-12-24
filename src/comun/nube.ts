// =====================================================================================
// Nube (Firebase): inicio de sesión con correo y contraseña, y copia permanente de lo que el
// servidor MQTT "retiene" (estado, logos, listas, tanda). Sin la librería de Firebase (pesa ~50 KB):
// se usan directo sus servicios web. La transmisión en vivo sigue por MQTT; la nube guarda y entrega.
// Permisos (reglas de Firestore): cada usuario solo lee y escribe lo suyo; el catálogo compartido
// (asociaciones, equipos y sus logos) lo leen todos y solo lo edita el administrador.
// =====================================================================================

interface SesionNube { uid: string; email: string; rt: string }

class Nube {
  static readonly CLAVE = 'AIzaSyDR2GPob5WXnPvhwTFhkaJ0Osbj_S8u068';   // pública (identifica el proyecto, no da permisos)
  static readonly PROYECTO = 'projects/pva-marcador/databases/(default)/documents';
  static readonly ADMIN = 'vGNzNwbkZnYahwAnwt4jqUTEM3h1';
  static readonly PARTE = 300000;   // caracteres por documento (Firestore admite 1 MB por documento)
  static readonly ESPERA = 3000;    // junta los cambios seguidos en una sola escritura
  /** En la web publicada siempre; en pruebas locales solo con ?nube. */
  static activa(): boolean { return !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || new URLSearchParams(location.search).has('nube'); }

  private s = Almacen.leer<SesionNube>('nube_sesion');
  // la llave de acceso (dura 1 hora) se recuerda solo mientras la pestaña esté abierta: al recargar no hay que pedirla de nuevo
  private tk = '';
  private vence = 0;
  constructor() {
    try { const k = JSON.parse(sessionStorage.getItem('pva2_nube_tk') || 'null'); if (k && this.s && k.uid === this.s.uid) { this.tk = k.tk; this.vence = k.vence; } } catch (e) { /* sin llave guardada */ }
  }
  private readonly pend = new Map<string, string>();
  private t: ReturnType<typeof setTimeout> | 0 = 0;
  /** Por tema: cuándo quedó guardado en la nube (ms) y el último error. */
  readonly guardadoAt: Record<string, number> = {}; readonly errorDe: Record<string, string> = {};
  /** El tema tiene algo por subir (o subiendo). */
  pendiente(tema: string): boolean { return this.pend.has(tema) || this.subiendo.has(tema); }
  private readonly subiendo = new Set<string>();
  /** Estado del guardado en la nube (texto para la cabecera). */
  alCambiar: (texto: string, ok: boolean) => void = () => {};
  /** La sesión ya no sirve (clave cambiada, usuario deshabilitado): hay que volver a entrar. */
  alVencer: () => void = () => {};

  get sesion(): SesionNube | null { return this.s; }
  get admin(): boolean { return !!this.s && this.s.uid === Nube.ADMIN; }

  async entrar(email: string, clave: string): Promise<void> {
    const d = await this.pedir('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + Nube.CLAVE,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: clave, returnSecureToken: true }) });
    this.s = { uid: d.localId, email: d.email, rt: d.refreshToken }; this.usar(d.idToken, d.expiresIn);
    Almacen.guardar('nube_sesion', this.s);
  }
  salir(): void { this.s = null; this.tk = ''; this.pend.clear(); Almacen.borrar('nube_sesion'); sessionStorage.removeItem('pva2_nube_tk'); }

  /** Lee temas guardados (texto tal como lo publicó el panel, o null si no existe) en una sola consulta; si alguno es
   *  largo y está repartido en varios documentos, sus partes van todas juntas en una segunda consulta. */
  async leer(temas: readonly string[]): Promise<(string | null)[]> {
    const rutas = temas.map(t => this.ruta(t)), docs = await this.lote(rutas), n = docs.map(d => +(d?.n?.integerValue || 1));
    const partes = await this.lote(rutas.flatMap((r, i) => Array.from({ length: n[i] - 1 }, (_, k) => r + '~' + (k + 1))));
    let j = 0;
    return docs.map((d, i) => d ? (d.t?.stringValue || '') + Array.from({ length: n[i] - 1 }, () => partes[j++]?.t?.stringValue || '').join('') : null);
  }
  /** Guarda un tema (unos segundos después: los cambios seguidos van en una sola escritura). */
  guardar(tema: string, raw: string): void {
    if (!this.s) return;
    this.pend.set(tema, raw); this.alCambiar('☁ Guardando…', true);
    clearTimeout(this.t); this.t = setTimeout(() => this.escribir(), Nube.ESPERA);
  }
  /** Escribe ya lo pendiente (si falla, se reintenta en 15 s). */
  async escribir(): Promise<void> {
    clearTimeout(this.t); this.t = 0;
    const lote = [...this.pend]; if (!lote.length || !this.s) return;
    this.pend.clear(); lote.forEach(([k]) => this.subiendo.add(k));
    try {
      // cada tema en uno o más documentos (si es largo); todo en una sola operación: o se guarda completo o nada
      const writes = lote.flatMap(([tema, raw]) => {
        const ruta = this.ruta(tema), n = Math.max(1, Math.ceil(raw.length / Nube.PARTE));
        return Array.from({ length: n }, (_, k) => ({ update: { name: Nube.PROYECTO + '/' + ruta + (k ? '~' + k : ''),
          fields: Object.assign({ t: { stringValue: raw.slice(k * Nube.PARTE, (k + 1) * Nube.PARTE) } }, k ? {} : { n: { integerValue: String(n) } }) } }));
      });
      await this.pedir('https://firestore.googleapis.com/v1/' + Nube.PROYECTO + ':commit', { method: 'POST', body: JSON.stringify({ writes }) }, true);
      const t = Date.now(); for (const [k] of lote) { this.guardadoAt[k] = t; delete this.errorDe[k]; this.subiendo.delete(k); }
      if (!this.pend.size) this.alCambiar('☁ Guardado en la nube', true);
    } catch (e) {
      for (const [k] of lote) { this.errorDe[k] = Nube.mensaje(e); this.subiendo.delete(k); }
      for (const [k, v] of lote) if (!this.pend.has(k)) this.pend.set(k, v);   // lo más nuevo gana
      this.alCambiar('☁ Sin guardar en la nube: ' + Nube.mensaje(e) + ' · se reintenta', false);
      this.t = setTimeout(() => this.escribir(), 15000);
    }
  }

  /** Ajustes de la cuenta (servidores, claves del servidor privado, llave de GitHub): en usuarios/{uid}/privado/ajustes,
   *  que las reglas dejan leer solo a su dueño. Si las reglas aún no lo permiten, van con los temas (sinReglaPrivada). */
  sinReglaPrivada = false;
  private rutaAjustes(): string { return 'usuarios/' + this.s!.uid + (this.sinReglaPrivada ? '/temas/ajustes' : '/privado/ajustes'); }
  async leerAjustes(): Promise<string | null> {
    try { const [d] = await this.lote([this.rutaAjustes()]); return d ? d.t?.stringValue || null : null; }
    catch (e) { if (!this.sinReglaPrivada && /PERMISSION_DENIED|403/.test(String((e as Error).message))) { this.sinReglaPrivada = true; return this.leerAjustes(); } throw e; }
  }
  async guardarAjustes(raw: string): Promise<void> {
    const w = () => this.pedir('https://firestore.googleapis.com/v1/' + Nube.PROYECTO + ':commit', { method: 'POST', body: JSON.stringify({ writes: [{ update: { name: Nube.PROYECTO + '/' + this.rutaAjustes(), fields: { t: { stringValue: raw } } } }] }) }, true);
    try { await w(); } catch (e) { if (!this.sinReglaPrivada && /PERMISSION_DENIED|403/.test(String((e as Error).message))) { this.sinReglaPrivada = true; await w(); } else throw e; }
  }

  /** Cada usuario guarda lo suyo (Mis equipos incluido); asociaciones y clubes están en el código. */
  private ruta(tema: string): string { return 'usuarios/' + this.s!.uid + '/temas/' + tema.slice(1); }
  private usar(tk: string, seg: string | number): void {
    this.tk = tk; this.vence = Date.now() + (+seg - 60) * 1000;
    if (this.s) sessionStorage.setItem('pva2_nube_tk', JSON.stringify({ uid: this.s.uid, tk, vence: this.vence }));
  }
  /** Varios documentos en una sola consulta (batchGet): sus campos, o null si no existe. */
  private async lote(rutas: string[]): Promise<(Record<string, { stringValue?: string; integerValue?: string }> | null)[]> {
    if (!rutas.length) return [];
    const r: { found?: { name: string; fields?: Record<string, { stringValue?: string; integerValue?: string }> } }[] =
      await this.pedir('https://firestore.googleapis.com/v1/' + Nube.PROYECTO + ':batchGet', { method: 'POST', body: JSON.stringify({ documents: rutas.map(x => Nube.PROYECTO + '/' + x) }) }, true);
    const m = new Map(r.filter(x => x.found).map(x => [x.found!.name, x.found!.fields || {}]));
    return rutas.map(x => m.get(Nube.PROYECTO + '/' + x) || null);
  }
  private async token(): Promise<string> {
    if (!this.s) throw new Error('SIN_SESION');
    if (!this.tk || Date.now() >= this.vence) {
      const d = await this.pedir('https://securetoken.googleapis.com/v1/token?key=' + Nube.CLAVE, { method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(this.s.rt) });
      this.usar(d.id_token, d.expires_in);
      if (this.s && d.refresh_token !== this.s.rt) { this.s.rt = d.refresh_token; Almacen.guardar('nube_sesion', this.s); }
    }
    return this.tk;
  }
  /** Pedido a Firebase. Error con el código de Firebase (o SIN_RED). */
  private async pedir(url: string, o: RequestInit, conToken = false): Promise<any> {
    if (conToken) o.headers = Object.assign({ Authorization: 'Bearer ' + await this.token() }, o.headers);
    let r: Response;
    try { r = await fetch(url, o); } catch (e) { throw new Error('SIN_RED'); }
    const d = await r.json().catch(() => ({}));
    if (r.ok) return d;
    const cod = String((d.error && (d.error.message || d.error.status)) || r.status);
    if (/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/.test(cod)) { this.salir(); this.alVencer(); }
    throw new Error(cod);
  }
  /** Mensaje en palabras para un error de Firebase. */
  static mensaje(e: unknown): string {
    const c = String((e as Error)?.message || e);
    return /INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_EMAIL/.test(c) ? 'Correo o contraseña incorrectos'
      : /USER_DISABLED/.test(c) ? 'Este usuario está deshabilitado'
      : /TOO_MANY_ATTEMPTS/.test(c) ? 'Demasiados intentos: espera unos minutos'
      : /SIN_RED/.test(c) ? 'Sin conexión a internet'
      : /PERMISSION_DENIED|403/.test(c) ? 'Sin permiso'
      : 'Error de la nube (' + c.slice(0, 40) + ')';
  }
}
