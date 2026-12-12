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
  /** Temas del catálogo compartido (fuera de la carpeta del usuario). */
  static readonly CATALOGO: readonly string[] = ['/logoseq', '/logostor'];
  static readonly PARTE = 300000;   // caracteres por documento (Firestore admite 1 MB por documento)
  static readonly ESPERA = 3000;    // junta los cambios seguidos en una sola escritura
  /** En la web publicada siempre; en pruebas locales solo con ?nube. */
  static activa(): boolean { return !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || new URLSearchParams(location.search).has('nube'); }

  private s = Almacen.leer<SesionNube>('nube_sesion');
  private tk = '';
  private vence = 0;
  private readonly pend = new Map<string, string>();
  private t: ReturnType<typeof setTimeout> | 0 = 0;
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
  salir(): void { this.s = null; this.tk = ''; this.pend.clear(); Almacen.borrar('nube_sesion'); }

  /** Lee un tema guardado (texto tal como lo publicó el panel) o null si no existe. */
  async leer(tema: string): Promise<string | null> {
    const ruta = this.ruta(tema), d = await this.doc(ruta);
    if (!d) return null;
    const n = +(d.n?.integerValue || 1), partes = n > 1 ? await Promise.all(Array.from({ length: n - 1 }, (_, k) => this.doc(ruta + '~' + (k + 1)))) : [];
    return (d.t?.stringValue || '') + partes.map(p => p?.t?.stringValue || '').join('');
  }
  /** Guarda un tema (unos segundos después: los cambios seguidos van en una sola escritura). */
  guardar(tema: string, raw: string): void {
    if (!this.s || (Nube.CATALOGO.includes(tema) && !this.admin)) return;   // el catálogo solo lo guarda el administrador
    this.pend.set(tema, raw); this.alCambiar('☁ Guardando…', true);
    clearTimeout(this.t); this.t = setTimeout(() => this.escribir(), Nube.ESPERA);
  }
  /** Escribe ya lo pendiente (si falla, se reintenta en 15 s). */
  async escribir(): Promise<void> {
    clearTimeout(this.t); this.t = 0;
    const lote = [...this.pend]; if (!lote.length || !this.s) return;
    this.pend.clear();
    try {
      // cada tema en uno o más documentos (si es largo); todo en una sola operación: o se guarda completo o nada
      const writes = lote.flatMap(([tema, raw]) => {
        const ruta = this.ruta(tema), n = Math.max(1, Math.ceil(raw.length / Nube.PARTE));
        return Array.from({ length: n }, (_, k) => ({ update: { name: Nube.PROYECTO + '/' + ruta + (k ? '~' + k : ''),
          fields: Object.assign({ t: { stringValue: raw.slice(k * Nube.PARTE, (k + 1) * Nube.PARTE) } }, k ? {} : { n: { integerValue: String(n) } }) } }));
      });
      await this.pedir('https://firestore.googleapis.com/v1/' + Nube.PROYECTO + ':commit', { method: 'POST', body: JSON.stringify({ writes }) }, true);
      if (!this.pend.size) this.alCambiar('☁ Guardado en la nube', true);
    } catch (e) {
      for (const [k, v] of lote) if (!this.pend.has(k)) this.pend.set(k, v);   // lo más nuevo gana
      this.alCambiar('☁ Sin guardar en la nube: ' + Nube.mensaje(e) + ' · se reintenta', false);
      this.t = setTimeout(() => this.escribir(), 15000);
    }
  }

  private ruta(tema: string): string { return (Nube.CATALOGO.includes(tema) ? 'catalogo/' : 'usuarios/' + this.s!.uid + '/temas/') + tema.slice(1); }
  private usar(tk: string, seg: string | number): void { this.tk = tk; this.vence = Date.now() + (+seg - 60) * 1000; }
  private async doc(ruta: string): Promise<Record<string, { stringValue?: string; integerValue?: string }> | null> {
    const d = await this.pedir('https://firestore.googleapis.com/v1/' + Nube.PROYECTO + '/' + ruta, {}, true, true);
    return d ? d.fields || {} : null;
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
  /** Pedido a Firebase. Error con el código de Firebase (o SIN_RED); null si no existe y se pidió así. */
  private async pedir(url: string, o: RequestInit, conToken = false, nuloSiFalta = false): Promise<any> {
    if (conToken) o.headers = Object.assign({ Authorization: 'Bearer ' + await this.token() }, o.headers);
    let r: Response;
    try { r = await fetch(url, o); } catch (e) { throw new Error('SIN_RED'); }
    if (r.status === 404 && nuloSiFalta) return null;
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
