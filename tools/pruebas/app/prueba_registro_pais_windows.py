"""ERROR (27 dic 2026): quien se registra desde una PC con Windows en Costa Rica nacía en Guatemala (+502, quetzales, cobro en dólares).
Windows usa una sola zona horaria para Centroamérica y el navegador la puede dar como America/Guatemala; el registro le creía.
Ahora, solo en ese caso, el país se le pregunta a la misma página (/cdn-cgi/trace, aquí simulado); si no contesta, lo escoge la persona.
El servidor de esta prueba contesta /cdn-cgi/trace de verdad (no una ruta de Playwright), para que también pase por el service worker."""
import os, sys, time
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, VIGIA, esperar, html_mal
from comun import base

UA = {"windows": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
      "android": "Mozilla/5.0 (Linux; Android 14; SM-A155M) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36",
      "mac": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36"}
TR = {"loc": "CR", "ms": 0, "n": 0}  # lo que contesta el servidor: loc (None = 404), cuánto tarda y cuántas veces le preguntaron


def do_GET(self):
    if self.path.split("?")[0] != "/cdn-cgi/trace":
        return base.http.server.SimpleHTTPRequestHandler.do_GET(self)
    TR["n"] += 1
    TR["inicio"] = time.monotonic()
    loc, ms = TR["loc"], TR["ms"]
    time.sleep(ms / 1000.0)
    try:
        if loc is None:
            return self.send_error(404)
        t = (loc if "\n" in loc else "fl=1f1\nh=citalyapp.com\nip=192.0.2.7\nts=1.0\nvisit_scheme=https\ncolo=MIA\nloc=%s\ntls=TLSv1.3\n" % loc).encode()
        self.send_response(200)
        self.send_header("content-type", "text/plain")
        self.send_header("content-length", str(len(t)))
        self.end_headers()
        self.wfile.write(t)
    except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError) as exc:
        # Al superar los 2,5 s el navegador aborta. En Windows se recibe también 10053.
        if ms != 4500:
            raise
        print("Consulta tardía cerrada por el navegador:", type(exc).__name__, flush=True)
    if ms == 4500:
        TR["tardia"] = time.monotonic() - TR["inicio"]


base._Silencio.do_GET = do_GET


def abrir(b, loc="CR", ms=0, zona="America/Guatemala", ua="windows"):
    TR.update(loc=loc, ms=ms, n=0, inicio=None, tardia=None)
    poner = "Object.defineProperty(navigator,'userAgent',{get:function(){return %r}});" % UA[ua]
    # La consulta arranca en el paso 1. Solo para interactuar antes de la respuesta
    # demorada usamos la preferencia de movimiento reducido, en el mismo registro.
    p = b.abrir("/app/?nuevo=1", {}, None, espera=0, antes=VIGIA + poner, zona=zona,
                movil=ua == "android", ancho=400 if ua == "android" else 1280, reducir=ms > 0)
    p.set_default_timeout(8000)
    p.locator("html.ent.entListo[data-ent=crear] #signup.entP1 #entCont").wait_for()
    p.fill("#suE", "nuevo@prueba.test")
    p.fill("#suK", "secreta123")
    p.click("#entCont")
    p.locator("#signup.entP2 #suW").wait_for()
    p.locator("#suC").wait_for()
    p.wait_for_function("()=>document.getElementById('suC').options.length>0")
    if not ms:
        p.wait_for_function("()=>!/Buscando/.test(document.getElementById('suMon').textContent)")
    return p


def ver(p):
    return p.evaluate("()=>({cc:document.getElementById('suC').value,linea:document.getElementById('suMon').textContent,err:document.getElementById('suErr').textContent})")


def antes_de_responder(b, accion):
    b.ok(accion + " ocurrió antes de la respuesta simulada",
         TR["n"] == 1 and time.monotonic() - TR["inicio"] < TR["ms"] / 1000, TR["n"])


def crear(p, wa=None):
    """Llena lo demás y toca «Crear cuenta gratis». Con `wa`, escribe ese WhatsApp."""
    p.click("#entG1")
    p.click("#suT [data-k=barberia]")
    p.fill("#suN", "Barbería Inventada")
    p.fill("#suP", "Dueño de Prueba")
    if wa is not None:
        p.fill("#suW", wa)
    p.click("#suGo")
    p.wait_for_timeout(1500)
    return p.evaluate("()=>window.__DB['biz/UNUEVO']||null")


def datos(z):
    return z and {k: z.get(k) for k in ("country", "wa", "cur")}


with Banco() as b:
    # 1) Windows en Costa Rica: el error
    p = abrir(b, "CR")
    v = ver(p)
    b.ok("Windows, contesta Costa Rica: sale Costa Rica y colones", v["cc"] == "CR" and "Costa Rica" in v["linea"] and "colones" in v["linea"], v)
    z = crear(p, "8888 7777")
    b.ok("Windows, contesta Costa Rica: el negocio nace en Costa Rica, sin 506 ni otra moneda", z and z["country"] == "CR" and z["wa"] == "88887777" and "cur" not in z, datos(z))
    b.ok("Windows, contesta Costa Rica: le preguntó a la página una sola vez", TR["n"] == 1, TR["n"])
    b.ok("Windows, contesta Costa Rica: sin errores ni HTML roto", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])

    # 2) Windows en Guatemala de verdad
    p = abrir(b, "GT")
    v = ver(p)
    z = crear(p, "5555 1234")
    b.ok("Windows, contesta Guatemala: sale Guatemala y quetzales, después de preguntar", v["cc"] == "GT" and "quetzales" in v["linea"] and TR["n"] == 1, [v, TR["n"]])
    b.ok("Windows, contesta Guatemala: nace con 502 y quetzales", z and z["country"] == "GT" and z["wa"] == "50255551234" and z["cur"] == "GTQ", datos(z))

    # 3) Windows en otro país de la lista (misma zona)
    p = abrir(b, "SV")
    b.ok("Windows, contesta El Salvador: sale El Salvador", ver(p)["cc"] == "SV", ver(p))

    # 4) Un país que no está en la lista, un aviso sin país y una página que no lo tiene: escoge la persona
    for nombre, loc in (("Japón, que no está en la lista", "JP"), ("sin país (Tor)", "T1"), ("una página cualquiera", "<!doctype html>\n<p>loc=CR</p>\n"), ("con 404", None)):
        p = abrir(b, loc)
        v = ver(p)
        z = crear(p, "8888 7777")
        w = ver(p)
        b.ok("Windows, contesta %s: no escoge por la persona y le pide el país" % nombre, v["cc"] == "" and "Escogé tu país" in v["linea"], v)
        b.ok("Windows, contesta %s: sin país no crea nada y dice qué falta" % nombre, z is None and "Falta tu país" in w["err"] and not p.evaluate("()=>window.__WRITES.length"), [datos(z), w["err"]])
    p = abrir(b, None)
    p.select_option("#suC", "CR")
    v = ver(p)
    z = crear(p, "8888 7777")
    b.ok("Windows, sin respuesta: al escoger Costa Rica sigue y nace ahí", "colones" in v["linea"] and z and z["country"] == "CR" and z["wa"] == "88887777", [v, datos(z)])

    # 5) No contesta nunca: el límite de espera es corto y lo que llegue tarde no cambia nada
    p = abrir(b, "CR", ms=4500)
    v = ver(p)
    b.ok("Windows, no contesta: mientras espera no enseña ningún país", v["cc"] == "" and "Buscando" in v["linea"], v)
    b.ok("Windows, no contesta: mientras espera no deja crear la cuenta", crear(p, "8888 7777") is None and "Falta tu país" in ver(p)["err"], ver(p))
    limite = TR["inicio"] + 3 - time.monotonic()
    b.ok("Windows, no contesta: a los 3 segundos ya le pide que lo escoja",
         limite > 0 and esperar(p, "()=>/Escogé tu país/.test(document.getElementById('suMon').textContent)", max(1, int(limite * 1000))), ver(p))
    p.wait_for_timeout(2600)
    b.ok("Windows, contesta tarde: el servidor intentó responder después del límite",
         TR["n"] == 1 and TR["tardia"] is not None and TR["tardia"] >= 4.5, TR["tardia"])
    b.ok("Windows, contesta tarde: ya no cambia nada", ver(p)["cc"] == "", ver(p))

    # 6) Nunca le cambia el país a quien ya lo escogió o ya escribió su «+»
    p = abrir(b, "CR", ms=1200)
    p.select_option("#suC", "PA")
    antes_de_responder(b, "Elegir Panamá")
    p.wait_for_timeout(1700)
    b.ok("Escogió Panamá antes de que contestara: queda Panamá", ver(p)["cc"] == "PA" and TR["n"] == 1, [ver(p), TR["n"]])
    p = abrir(b, "CR", ms=1200)
    p.fill("#suW", "+503 7777 1234")
    antes_de_responder(b, "Escribir +503")
    p.wait_for_timeout(1700)
    v = ver(p)
    z = crear(p)
    b.ok("«+503» antes de que conteste: queda El Salvador", v["cc"] == "SV" and TR["n"] == 1 and z and z["country"] == "SV" and z["wa"] == "50377771234", [v, TR["n"], datos(z)])
    p = abrir(b, "CR")
    antes = ver(p)["cc"]
    p.fill("#suW", "+503 7777 1234")
    b.ok("«+503» después de que contestó: pasa a El Salvador", antes == "CR" and ver(p)["cc"] == "SV", [antes, ver(p)])
    p = abrir(b, "CR", ms=1000)
    p.fill("#suW", "+1 787 555 0123")
    antes_de_responder(b, "Escribir +1")
    p.wait_for_timeout(1500)
    v = ver(p)
    b.ok("«+1» (lo usan tres países): no le pone Costa Rica, le pide que escoja", v["cc"] == "" and "Escogé tu país" in v["linea"], v)
    p.fill("#suW", "8888 7777")
    b.ok("Si después lo borra y escribe sin «+», sale el país que contestó la página", ver(p)["cc"] == "CR", ver(p))

    # 7) Todo lo demás, igual que antes y sin preguntarle nada a la página
    for nombre, ua, zona, cc in (("Celular en Costa Rica", "android", "America/Costa_Rica", "CR"), ("Celular en Guatemala", "android", "America/Guatemala", "GT"),
                                 ("Mac en Guatemala", "mac", "America/Guatemala", "GT"), ("Windows con la zona de Costa Rica", "windows", "America/Costa_Rica", "CR"),
                                 ("Windows en México", "windows", "America/Mexico_City", "MX")):
        p = abrir(b, "PA", zona=zona, ua=ua)
        v = ver(p)
        b.ok("%s: igual que antes (%s) y sin preguntar" % (nombre, cc), v["cc"] == cc and TR["n"] == 0 and p.evaluate("()=>document.getElementById('suC').options.length===CITALY.countries.length"), [v, TR["n"]])

    # 8) No se guarda: ni en el teléfono ni en la copia del service worker (la respuesta trae la IP)
    p = abrir(b, "CR")
    p.wait_for_function("()=>!!navigator.serviceWorker.controller")
    p.evaluate("""async()=>{for(const url of ['/cdn-cgi/trace','/cfg.js?prueba=1']){
      const r=await fetch(url,{signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error(url);await r.text()}}""")
    p.wait_for_timeout(700)
    g = p.evaluate("""async()=>{var o=[];for(var k of await caches.keys())for(var r of await (await caches.open(k)).keys())o.push(new URL(r.url).pathname);
      return {sw:!!navigator.serviceWorker.controller,copia:o.indexOf('/cfg.js')>=0,trace:o.filter(x=>x.indexOf('cdn-cgi')>=0),ls:JSON.stringify(Object.assign({},localStorage,sessionStorage))}}""")
    b.ok("La respuesta no queda guardada en ningún lado", g["sw"] and g["copia"] and not g["trace"] and "192.0.2.7" not in g["ls"], g)
