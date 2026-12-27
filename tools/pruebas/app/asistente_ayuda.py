"""Ayudas para las pruebas del asistente de WhatsApp (solo para tools/pruebas/app/).
- WorkerMentira: levanta comun/asistente-de-mentira.mjs (sigue el contrato) y lo maneja.
- META_SDK / META_VENTANA: el programa de Meta de mentira y la ventana del registro, que contesta desde https://www.facebook.com de verdad
  (la dirección la atiende el banco, nada sale a internet).
- abrir(...): la app con el negocio prendido, los ajustes puestos y las dos cosas de mentira conectadas."""
import json, os, re, subprocess, sys, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import CHROME  # noqa: E402
from ayuda import Banco as _Banco, negocio, abrir_app, esperar, abierta, texto_hoja, escribir, html_mal, PLANES, ts  # noqa: F401

AQUI = os.path.dirname(os.path.abspath(__file__))
META_SDK = """window.__FBN=(window.__FBN||0)+1;window.FB={init:function(o){window.__FBINIT=o},login:function(cb,o){window.__FBLOGIN=o;window.__FBGESTO=navigator.userActivation?navigator.userActivation.isActive:null;
  var w=window.open("https://www.facebook.com/registro-de-mentira","_blank","width=500,height=600");window.__FBW=w;var ya=false;function fin(r){if(ya)return;ya=true;clearInterval(t);cb(r)}
  window.__FBFIN=fin;var t=setInterval(function(){if(!w||w.closed)fin({authResponse:null,status:"unknown"})},50);
  window.addEventListener("message",function(e){if(e.origin==="https://www.facebook.com"&&e.data&&e.data.__codigo!==undefined)fin(e.data.__codigo?{authResponse:{code:e.data.__codigo},status:"connected"}:{authResponse:null,status:"unknown"})})}};"""
META_VENTANA = "<!doctype html><title>Meta de mentira</title><p>Registro de mentira</p>"
FIN = "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING"


class Banco(_Banco):
    """El banco de siempre, pero con un Chrome que no puede salir de esta máquina: ni la ventana de Meta de mentira toca internet."""
    def __enter__(self):
        super().__enter__(); self.nav.close()
        self.nav = self.pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1"])
        return self


class WorkerMentira:
    def __enter__(self):
        self.p = subprocess.Popen(["node", os.path.join(AQUI, "..", "comun", "asistente-de-mentira.mjs")], stdout=subprocess.PIPE, text=True)
        self.puerto = json.loads(self.p.stdout.readline())["puerto"]
        self.url = "http://127.0.0.1:%d" % self.puerto
        return self

    def __exit__(self, *a):
        self.p.terminate(); self.p.wait()

    def pide(self, **c):
        r = urllib.request.urlopen(urllib.request.Request(self.url + "/__control", data=json.dumps(c).encode(), method="POST"))
        return json.loads(r.read())

    def nuevo(self, b, **pone):
        self.pide(hacer="nuevo", origen=b.base)
        if pone:
            self.pide(hacer="negocio", pone=pone)

    def falla(self, ruta, **como):
        self.pide(hacer="falla", ruta=ruta, como=como)

    def ver(self):
        return self.pide(hacer="ver")

    def pedidos(self, ruta=None):
        return [x for x in self.ver()["log"] if ruta is None or x["r"] == "/negocio/" + ruta]


def ajustes(url="", appId="111122223333444", configId="555566667777888"):
    """app/asistente.js con los tres ajustes puestos (vacíos o con los de verdad: la prueba nunca llama al Worker real). El archivo no trae ninguna puerta para las pruebas: se llena al servirlo."""
    t = open(os.path.join(AQUI, "..", "..", "..", "app", "asistente.js"), encoding="utf8").read()
    for k, v in (("url", url), ("appId", appId), ("configId", configId)):
        t, n = re.subn(r'(?m)^(\s+)' + k + r':"[^"]*",', lambda m: m.group(1) + k + ":" + json.dumps(v) + ",", t)  # vacíos o ya con los datos de verdad
        assert n == 1, k
    return t


PEND = [{"id": "p1", "nombre": "Clienta Inventada", "ultimos4": "0011", "pregunta": "¿Hacen tinte de fantasía?", "propuesta": "Sí, lo confirma Marta cuando venga.", "hora": 0},
        {"id": "p2", "nombre": "<img src=x onerror=alert(1)>", "ultimos4": "0022", "pregunta": "¿Puedo llevar a mi <b>perro</b>?", "propuesta": "", "hora": 0}]


def con(ahora=None, **mas):
    import time
    n = int((ahora or time.time()) * 1000)
    d = {"conectado": True, "activo": True, "numero": "4321", "pend": [dict(p, hora=n - (i + 1) * 300000) for i, p in enumerate(PEND)], "uso": {"n": 12, "tope": 900}}
    d.update(mas)
    return d


def abrir(b, w, plan="turbo", asist=True, ruta="/app/", puesto=True, llenos=None, usuario=None, datos=None, extra=None, ancho=400, meta=True, antes="", **mas):
    d, u = negocio(**(extra or {}))
    d.update(datos or {})
    d["subs/U1"] = dict(PLANES[plan], **({} if asist is None else {"asist": asist}))
    from ayuda import VIGIA
    mas.setdefault("sin_sw", True)  # el service worker pide asistente.js por su cuenta y se saltaría los ajustes puestos
    p = b.abrir(ruta, d, usuario or u, espera=0, ancho=ancho, antes=VIGIA + antes, **mas)
    p.meta = []
    vacios = {"url": "", "appId": "", "configId": ""}
    p.route("**/app/asistente.js*", lambda r: r.fulfill(body=ajustes(**((llenos or {"url": w.url}) if puesto else vacios)), content_type="text/javascript"))
    p.route("**/*", lambda r: (r.continue_() if r.request.url.startswith(w.url) else r.fallback()))
    if meta:
        p.route("https://connect.facebook.net/es_LA/sdk.js", lambda r: (p.meta.append(r.request.url), r.fulfill(body=META_SDK, content_type="text/javascript", headers={"access-control-allow-origin": "*"})))
        p.context.route("https://www.facebook.com/**", lambda r: r.fulfill(body=META_VENTANA, content_type="text/html"))
    p.wait_for_timeout(2300)
    return p


def panel(p):
    p.evaluate("()=>openSet('awa')")
    return esperar(p, "()=>{var a=document.getElementById('awa');if(!a)return false;var l=document.getElementById('awP')||a;return !/Cargando…/.test(l.textContent)&&a.textContent.length>20}", 4000)


def ventana(p):
    """Toca «Conectar», después «Abrir la ventana de Meta» y devuelve la ventana."""
    p.check("#awOk"); p.click("#awGo")
    esperar(p, "()=>{var b=document.getElementById('awGo');return b&&b.textContent==='Abrir la ventana de Meta'&&!b.disabled}")
    with p.expect_popup() as v:
        p.click("#awGo")
    v.value.wait_for_load_state()
    return v.value


def dice(v, dato):
    """Un mensaje de la ventana de Meta a la app, desde el origen de Meta."""
    v.evaluate("d=>window.opener.postMessage(d,'*')", dato)


def registro(waba="104200000000001", event=FIN, **mas):
    return json.dumps({"type": "WA_EMBEDDED_SIGNUP", "version": "3", "event": event, "data": dict({"waba_id": waba}, **mas)})


def registro5(cuentas=("104200000000001",), event="FINISH", app=True, **mas):
    """El final de la versión 5 de la ventana: la cuenta viene en una lista, y is_on_biz_app dice si el número es de la app. `None` = no viene."""
    d = dict({"phone_number_id": "209900000000001"}, **mas)
    if cuentas is not None:
        d["messaging_account_ids"] = list(cuentas) if isinstance(cuentas, (list, tuple)) else cuentas
    if app is not None:
        d["is_on_biz_app"] = app
    return json.dumps({"type": "WA_EMBEDDED_SIGNUP", "version": "v5", "event": event, "data": d})
