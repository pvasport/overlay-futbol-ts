# Servidor de pruebas con soporte de rangos (como GitHub Pages): permite saltar dentro de los videos
import http.server, os, sys, re
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    # Las pruebas usan js/panel.debug.js y js/overlay.debug.js (iguales, más el puente que expone los nombres internos);
    # una página abierta con &prod recibe el archivo que se publica.
    def translate_path(self, path):
        p=super().translate_path(path)
        if re.search(r'[\\/]js[\\/](panel|overlay)\.js$',p) and not re.search(r'[?&]prod(&|$)',self.headers.get('Referer') or ''):
            d=p[:-3]+'.debug.js'
            if os.path.isfile(d): return d
        return p
    def send_head(self):
        rng=self.headers.get('Range'); path=self.translate_path(self.path)
        if not rng or not os.path.isfile(path): return super().send_head()
        m=re.match(r'bytes=(\d*)-(\d*)',rng); size=os.path.getsize(path)
        a=int(m[1]) if m[1] else 0; b=int(m[2]) if m[2] else size-1; b=min(b,size-1)
        f=open(path,'rb'); f.seek(a); self._len=b-a+1
        self.send_response(206); self.send_header('Content-Type',self.guess_type(path)); self.send_header('Accept-Ranges','bytes')
        self.send_header('Content-Range',f'bytes {a}-{b}/{size}'); self.send_header('Content-Length',str(self._len)); self.end_headers()
        return f
    def copyfile(self, src, dst):
        n=getattr(self,'_len',None)
        if n is None: return super().copyfile(src,dst)
        while n>0:
            buf=src.read(min(65536,n))
            if not buf: break
            dst.write(buf); n-=len(buf)
        self._len=None
    def end_headers(self):
        if not self.headers.get('Range'): self.send_header('Accept-Ranges','bytes')
        super().end_headers()
os.chdir(sys.argv[1]); http.server.ThreadingHTTPServer(('',int(sys.argv[2])),H).serve_forever()
