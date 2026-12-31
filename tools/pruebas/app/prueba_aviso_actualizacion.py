"""Aviso de actualización (15 dic 2026): una sesión abierta se entera de que hay una versión que obliga a recargar.

- La versión de la sesión (data-v en app/index.html) y la publicada (app/version.json) van iguales en el repo.
- Con la misma versión publicada no sale nada. Con una mayor, sale la franja «Hay una versión nueva» con «Actualizar» y ✕.
- No recarga sola. «Actualizar» recarga, pero nunca con un cobro en camino ni con escrituras sin confirmar. ✕ la esconde 15 minutos; una escritura negada por las reglas la vuelve a sacar.
- Revisa al abrir, al volver a la app y cuando Firestore niega una escritura; nunca más de una vez cada 5 minutos (30 s si fue negada).
- Si version.json no está, viene mal o no hay internet: no sale nada y no hay errores.
- No tapa la pantalla en celular (360 px) ni en compu, y le quita el lugar al aviso de novedades.
Para las capturas: CAPTURA=/ruta python3 tools/pruebas/app/prueba_aviso_actualizacion.py"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, dia, html_mal, PLANES, VIGIA

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
HTML = open(os.path.join(RAIZ, "app", "index.html"), encoding="utf-8").read()
CAPTURA = os.environ.get("CAPTURA")
D = dia(1, saltar_domingo=False)
# Reloj que la prueba puede adelantar (el aviso mide el tiempo con Date.now)
RELOJ = "window.__salto=0;(function(){var n=Date.now;Date.now=function(){return n()+window.__salto}})();"
NOABRE = "window.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a)e.preventDefault()},true);"
MIN = 60000


def datos():
    d, u = negocio()
    d["biz/U1/jobs/W1"] = {"id": "W1", "cli": "Ana Uno", "tel": "63204942", "items": ["Lavado básico"], "lines": [{"n": "Lavado básico", "p": 8000}], "date": D, "time": "09:00",
                           "dur": 60, "sub": 8000, "disc": 0, "fee": 0, "total": 8000, "st": "Por confirmar", "web": True, "src": "web", "at": 1}
    d["biz/U1/slots/%s_0900" % D] = {"date": D, "t": "0900", "job": "W1", "at": 1}
    return d, u


def abrir(b, publicada, clasica=False, **kw):
    """Abre la app con version.json respondiendo lo que diga `publicada` (dict con 'modo'); cuenta las veces que se pidió."""
    d, u = datos()
    if clasica:
        d["subs/U1"] = PLANES["prueba"]
        p = b.abrir("/app/?entrada=0&sencilla=0", d, u, antes=VIGIA + RELOJ + NOABRE,
                    espera=2200, sin_sw=True, **kw)
    else:
        p = abrir_app(b, d, u, antes=RELOJ + NOABRE, sin_sw=True, **kw)

    def responde(r):
        publicada["n"] += 1
        m = publicada["modo"]
        if m == "caida":
            return r.abort()
        if m == "404":
            return r.fulfill(status=404, body="no")
        cuerpo = {"mal": "<html>", "texto": '{"v":"%d"}' % (V + 1), "menor": '{"v":%d}' % (V - 1), "igual": '{"v":%d}' % V, "nueva": '{"v":%d}' % (V + 1), "vacia": "{}"}[m]
        r.fulfill(status=200, content_type="application/json", body=cuerpo)
    p.route("**/app/version.json", responde)
    return p


def franja(p):
    return p.evaluate("()=>{var e=document.getElementById('vBan');return e?{on:e.classList.contains('on'),t:e.textContent,n:document.querySelectorAll('#vBan').length}:null}")


def adelanta(p, minutos):
    p.evaluate("m=>{window.__salto+=m*60000}", minutos)


def mira(p, negado=False, espera=350):
    p.evaluate("n=>citalyVersion.mira(n)", negado)
    p.wait_for_timeout(espera)


with Banco() as b:
    # ---------- En el repo: una sola etiqueta, y las dos versiones iguales ----------
    tags = re.findall(r'<script defer src="version\.js\?v=\d+" data-v="(\d+)"></script>', HTML)
    vj = json.load(open(os.path.join(RAIZ, "app", "version.json"), encoding="utf-8"))
    V = int(tags[0]) if tags else 0
    b.ok("app/index.html carga version.js una sola vez, con su versión (data-v)", len(tags) == 1 and V >= 1 and HTML.count("version.js") == 1, tags)
    b.ok("app/version.json trae solo {\"v\": N} y es IGUAL al data-v de app/index.html (se suben juntas)", vj == {"v": V}, (vj, V))

    # ---------- 1 · La misma versión publicada: no sale nada; cuándo revisa ----------
    pub = {"modo": "igual", "n": 0}
    p = abrir(b, pub)
    b.ok("1 la sesión sabe su versión", p.evaluate("()=>window.citalyVersion&&citalyVersion.yo") == V)
    p.wait_for_timeout(7000)  # la primera revisión es a los 8 segundos de abrir
    b.ok("1 revisa sola al abrir (una vez) y con la misma versión no sale nada", pub["n"] == 1 and franja(p) is None, (pub["n"], franja(p)))
    for _ in range(4):
        mira(p, espera=60)
    mira(p, True, 60)
    b.ok("1 no vuelve a pedir el archivo antes de 5 minutos (ni por una escritura negada antes de 30 segundos)", pub["n"] == 1, pub["n"])
    adelanta(p, 0.6); mira(p, True)
    b.ok("1 por una escritura negada sí revisa pasados 30 segundos", pub["n"] == 2, pub["n"])
    adelanta(p, 1); mira(p)
    b.ok("1 una revisión normal sigue esperando sus 5 minutos", pub["n"] == 2, pub["n"])
    adelanta(p, 5); mira(p)
    b.ok("1 y pasados los 5 minutos revisa", pub["n"] == 3 and franja(p) is None, pub["n"])
    # al volver a la app (y nunca con la app escondida)
    adelanta(p, 6)
    p.evaluate("()=>{Object.defineProperty(document,'hidden',{configurable:true,get:function(){return true}});document.dispatchEvent(new Event('visibilitychange'))}")
    mira(p)
    b.ok("1 con la app escondida no revisa", pub["n"] == 3, pub["n"])
    p.evaluate("()=>{Object.defineProperty(document,'hidden',{configurable:true,get:function(){return false}});document.dispatchEvent(new Event('visibilitychange'))}")
    p.wait_for_timeout(350)
    b.ok("1 al volver a la app revisa", pub["n"] == 4, pub["n"])
    # el archivo no está, viene mal o no hay internet
    n = pub["n"]
    for modo in ("404", "mal", "vacia", "texto", "menor", "caida"):
        pub["modo"] = modo
        adelanta(p, 6); mira(p)
    b.ok("1 si version.json no está, viene mal, trae texto en vez de número, una versión menor o no hay internet: no sale nada", pub["n"] == n + 6 and franja(p) is None, (pub["n"] - n, franja(p)))
    b.ok("1 y no deja errores de JS", not p.errs, p.errs[:2])
    # errEs sigue diciendo lo mismo que siempre
    b.ok("1 los mensajes de error de la app no cambian", p.evaluate("()=>[errEs({code:'permission-denied'}),errEs({code:'unavailable'}),errEs({}),errEs(null)]")
         == ["No tienes permiso para hacer eso.", "Sin conexión. Revisa tu internet.", "Algo salió mal. Intenta otra vez.", "Algo salió mal. Intenta otra vez."])
    # ahora sí publican una versión nueva
    pub["modo"] = "nueva"
    p.evaluate("()=>{var x=document.createElement('div');x.id='nBan';x.className='nban on';x.textContent='Hay novedades';document.body.appendChild(x)}")
    adelanta(p, 16); mira(p, espera=600)
    f = franja(p)
    b.ok("1 publican una versión mayor: en la siguiente revisión sale la franja", f and f["on"] and "Hay una versión nueva" in f["t"] and "Actualizar" in f["t"], f)
    b.ok("1 la franja le quita el lugar al aviso de novedades (no se enciman)", p.evaluate("()=>!document.getElementById('nBan')"))
    p.context.close()

    # ---------- 2 · Ya hay una versión nueva cuando la sesión abre ----------
    for clasica in (False, True):
        vista = "2 clásica · " if clasica else "2 sencilla · "
        pub = {"modo": "nueva", "n": 0}
        p = abrir(b, pub, ancho=360, clasica=clasica)
        p.evaluate("()=>{window.__misma=1}")
        p.wait_for_timeout(7200)
        f = franja(p)
        b.ok(vista + "al abrir, sola, sale la franja con «Actualizar» y ✕", f and f["on"] and f["n"] == 1 and p.locator("#vBanV").is_visible() and p.locator("#vBanX").is_visible(), f)
        b.ok(vista + "no recarga sola", p.evaluate("()=>window.__misma") == 1)
        caja = p.evaluate("()=>{var r=document.getElementById('vBan').getBoundingClientRect(),t=document.querySelector('.tabs').getBoundingClientRect(),v=document.getElementById('vBanV').getBoundingClientRect();return {l:r.left,r:r.right,b:r.bottom,w:innerWidth,tabs:t.top,bv:v.right,sw:document.documentElement.scrollWidth}}")
        b.ok(vista + "en un celular de 360 px cabe a lo ancho, queda encima de las pestañas y no agranda la página", caja["l"] >= 0 and caja["r"] <= caja["w"] and caja["b"] <= caja["tabs"] + 1 and caja["bv"] <= caja["r"] and caja["sw"] <= caja["w"], caja)
        b.ok(vista + "el texto se lee entero (no se corta)", p.evaluate("()=>{var t=document.querySelector('#vBan .nbt');return t.scrollWidth<=t.clientWidth+1&&t.scrollHeight<=t.clientHeight+1}"))
        if CAPTURA:
            p.screenshot(path=os.path.join(CAPTURA, "aviso-clasica.png" if clasica else "aviso-celular.png"))
        p.click("#vBanX"); p.wait_for_timeout(450)
        n = pub["n"]
        mira(p); adelanta(p, 6); mira(p)
        b.ok(vista + "con ✕ se va, y no vuelve a salir ni a pedir el archivo en los siguientes minutos", franja(p) is None and pub["n"] == n, (franja(p), pub["n"] - n))
        adelanta(p, 10); mira(p)
        b.ok(vista + "a los 15 minutos vuelve a salir", (franja(p) or {}).get("on") is True)
        p.click("#vBanX"); p.wait_for_timeout(450)
        # una escritura que las reglas niegan (lo que le pasa a una sesión vieja): la saca de una vez
        p.evaluate("d=>{SEL=d;renderAg()}", D); p.wait_for_timeout(200)
        p.evaluate("()=>{window.__DENY.push('biz/U1/jobs')}")
        boton = '#dayList [data-cf="W1"]' if clasica else '#snAg [data-a="conf"][data-i="W1"]'
        b.ok(vista + "confirmación accesible en la agenda elegida", p.is_visible(boton)
             and p.is_visible("#snCab") != clasica and p.is_visible("#main .top") == clasica
             and p.evaluate("()=>window.__DB['biz/U1/jobs/W1'].st") == "Por confirmar")
        p.click(boton, timeout=5000)
        p.wait_for_timeout(1100)
        f = franja(p)
        b.ok(vista + "la app niega un guardado: dice «No tienes permiso…» y la franja vuelve aunque la habían cerrado", "No tienes permiso" in p.evaluate("()=>document.getElementById('toast').textContent") and f and f["on"] and f["n"] == 1, (p.evaluate("()=>document.getElementById('toast').textContent"), f))
        b.ok(vista + "ese guardado no entró", p.evaluate("()=>window.__DB['biz/U1/jobs/W1'].st") == "Por confirmar")
        b.ok(vista + "sin errores de JS ni HTML mal armado", not p.errs and not html_mal(p), (p.errs[:2], html_mal(p)[:1]))
        # nunca recarga con algo a medio guardar (decisión del 15 dic)
        p.evaluate("()=>{window.citalyOcupado=function(){return true}}"); p.click("#vBanV"); p.wait_for_timeout(500)
        b.ok(vista + "con un cobro en camino, «Actualizar» NO recarga y dice que se está guardando algo", p.evaluate("()=>window.__misma") == 1 and "Se está guardando algo" in (franja(p) or {}).get("t", "") and p.evaluate("()=>!document.getElementById('vBanV').disabled"), franja(p))
        p.evaluate("()=>{window.citalyOcupado=null;window.db.waitForPendingWrites=function(){return new Promise(function(){})}}"); p.click("#vBanV"); p.wait_for_timeout(9000)
        b.ok(vista + "con escrituras de Firestore sin confirmar 8 s, tampoco recarga", p.evaluate("()=>window.__misma") == 1 and "Se está guardando algo" in (franja(p) or {}).get("t", ""), franja(p))
        p.evaluate("()=>{window.db.waitForPendingWrites=function(){return Promise.resolve()}}")
        with p.expect_navigation(timeout=8000):
            p.click("#vBanV")
        p.wait_for_timeout(1500)
        b.ok(vista + "«Actualizar» recarga la app", p.evaluate("()=>window.__misma===undefined&&!!document.getElementById('toast')"))
        p.context.close()

    # ---------- 3 · En la compu ----------
    pub = {"modo": "nueva", "n": 0}
    p = abrir(b, pub, ancho=1200)
    p.wait_for_timeout(7200)
    caja = p.evaluate("()=>{var e=document.getElementById('vBan');if(!e)return null;var r=e.getBoundingClientRect();return {l:r.left,r:r.right,b:r.bottom,w:innerWidth,h:innerHeight,an:r.width}}")
    b.ok("3 en la compu sale abajo a la derecha, sin estirarse", caja and caja["r"] <= caja["w"] and caja["b"] <= caja["h"] and caja["an"] <= 440 and caja["l"] > caja["w"] / 2, caja)
    if CAPTURA:
        p.screenshot(path=os.path.join(CAPTURA, "aviso-compu.png"))
    b.ok("3 sin errores de JS", not p.errs, p.errs[:2])
