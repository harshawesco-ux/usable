import http.server, socketserver, threading, sys
APP='http://localhost:3000'
def page(body, head=''): return ('<!doctype html><meta charset="utf-8"><title>Customer site</title>'+head+'<body>'+body+'</body>').encode()
SNIP=lambda proj: '<script async src="%s/usable.js" data-project="%s"></script>'%(APP,proj)
PAGES={
 '/good.html': (page('<h1>Customer app</h1><p id="ok">hello</p>', SNIP('p1')), {}),
 '/none.html': (page('<h1>No script here</h1>'), {}),
 '/other.html': (page('<h1>Other project</h1>', SNIP('zzz-other')), {}),
 '/coop.html': (page('<h1>COOP</h1>', SNIP('p1')), {'Cross-Origin-Opener-Policy':'same-origin'}),
 '/csp.html': (page('<h1>CSP</h1>', SNIP('p1')), {'Content-Security-Policy':"script-src 'self'"}),
 '/p2.html': (page('<h1>Project two</h1>', SNIP('p2')), {}),
 '/spa.html': (page('<h1>SPA</h1><script>history.pushState({}, "", "/spa/step-2"); history.pushState({}, "", "/spa/step-3");</script>', SNIP('p1')), {}),
 '/hash.html': (page('<h1>Hash page</h1><script>window.__h=location.hash</script>', SNIP('p1')), {}),
 '/evil.html': (page('<h1>Evil opener</h1><script>window.got=[];window.addEventListener("message",function(e){window.got.push(e.data)});window.w=window.open("http://localhost:4100/good.html#usable-check=abcdefgh1234&usable-origin="+encodeURIComponent("http://localhost:4200"));</script>'), {}),
}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_GET(self):
        path=self.path.split('?')[0]
        if path=='/redir': self.send_response(302); self.send_header('Location','/none.html'); self.end_headers(); return
        if path.startswith('/spa/'): path='/spa.html'
        if path in PAGES:
            body,hdrs=PAGES[path]; self.send_response(200); self.send_header('Content-Type','text/html; charset=utf-8')
            for k,v in hdrs.items(): self.send_header(k,v)
            self.send_header('Content-Length',str(len(body))); self.end_headers(); self.wfile.write(body); return
        self.send_response(404); self.end_headers()
class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads=True; allow_reuse_address=True
for port in (4100,4200): threading.Thread(target=S(('127.0.0.1',port),H).serve_forever,daemon=True).start()
print('sites up',flush=True)
import time
while True: time.sleep(60)
