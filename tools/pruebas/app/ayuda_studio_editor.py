"""Ayudas para probar el editor de Citaly Studio dentro de la app (app/studio/). Todo inventado: ningún negocio ni persona real.
El editor va en un Shadow DOM (#stuEd) y la vista previa es la página de reservas de verdad en un marco (/r/?vista=studio)."""
import base64, io
from ayuda import *

SVC = [{"id": "a", "n": "Corte", "p": 6000, "d": 30, "ic": "img:tijeras"}, {"id": "b", "n": "Barba", "p": 4000, "d": 30, "ic": "img:navaja"},
       {"id": "c", "n": "Tinte", "p": 20000, "d": 60, "ic": "img:tinte"}]
PROS = [{"k": 0, "n": "Carlos", "sv": [], "days": [], "at": 11}, {"k": 1, "n": "Luis", "sv": ["a", "b"], "days": [], "at": 22}, {"k": 2, "n": "Ana", "sv": ["c"], "days": [], "at": 33}]
E = "#stuEd "
PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="


def barberia(st=None, fotos=None, **extra):
    """(datos, usuario) de una barbería inventada con el módulo de Studio encendido. st = lo publicado en web.studio."""
    kw = dict(type="barberia", name="Barbería Inventada", services=SVC, quien=True, pros=PROS, lanes=3, prosN=3, mods={"studio": True}, web={"studio": st} if st else {})
    kw.update(extra)
    d, u = negocio(**kw)
    for fid, img in (fotos or {}).items():
        d["pub/prueba/fotos/" + fid] = {"img": img}
    return d, u


def fila(p):
    return p.evaluate("()=>{var r=document.getElementById('stuRow');return {oculta:r.hidden,texto:document.getElementById('stuN').textContent,candado:(r.querySelector('.lk')||{}).textContent||''}}")


def abierto(p):
    return p.evaluate("()=>!!(window.StudioEd&&StudioEd.abierto)")


def abre_editor(p, vista=True):
    p.evaluate("()=>openSet('stu')")
    p.wait_for_function("()=>window.StudioEd&&StudioEd.abierto", timeout=20000)
    if vista:
        espera_vista(p)


def marco(p, i=0):
    return [f for f in p.frames if "vista=studio" in f.url][i]


def espera_vista(p, cual="cel"):
    p.wait_for_selector(E + "iframe." + cual, state="attached", timeout=10000)
    for _ in range(80):
        F = [f for f in p.frames if "vista=studio" in f.url]
        if F and all(f.evaluate("()=>!!(window.CitalyStudio&&CitalyStudio.abierto)") for f in F):
            p.wait_for_timeout(250)
            return True
        p.wait_for_timeout(125)
    return False


def tema_visto(p, i=0):
    return marco(p, i).evaluate("()=>document.getElementById('cstudio').shadowRoot.getElementById('tel').dataset.m")


def llega(p, tema):
    """¿La vista previa termina mostrando ese diseño? Espera hasta 5 s: con la compu cargada tarda en repintar, y leer muy temprano hacía fallar la prueba sin que hubiera error."""
    for _ in range(50):
        if tema_visto(p) == tema:
            return True
        p.wait_for_timeout(100)
    return False


def visto(p, js, i=0):
    """Evalúa dentro de la vista previa; r = el Shadow DOM de Studio en la página de reservas."""
    return marco(p, i).evaluate("()=>{var r=document.getElementById('cstudio').shadowRoot;return " + js + "}")


def tab(p, k):
    p.click(E + '.ptab [data-t="%s"]' % k); p.wait_for_timeout(150)


def aviso(p):
    return p.evaluate("()=>{var a=document.getElementById('stuEd').shadowRoot.getElementById('aviso');return a.classList.contains('on')?a.textContent:''}")


def pregunta(p):
    return p.evaluate("()=>{var d=document.getElementById('stuEd').shadowRoot.getElementById('dlg');return d.hidden?'':d.innerText}")


def responde(p, v):
    p.click(E + '.dlg [data-v="%s"]' % v); p.wait_for_timeout(200)


def publica(p, seguir=True):
    p.click(E + "#pub")
    p.wait_for_function("()=>!document.getElementById('stuEd').shadowRoot.getElementById('dlg').hidden", timeout=8000)
    t = pregunta(p)
    if seguir:
        responde(p, "ok")
    return t


def guardado(b, p):
    """web.studio de la última vez que se guardó el negocio, en biz y en pub."""
    a, c = ultima(b, p, "biz/U1", "web"), ultima(b, p, "pub/prueba", "web")
    return (a or {}).get("web", {}).get("studio"), (c or {}).get("web", {}).get("studio")


def boton_pub(p):
    return p.evaluate("()=>{var b=document.getElementById('stuEd').shadowRoot.getElementById('pub');return [b.textContent,b.disabled]}")


def dibujo(ancho=700, alto=1000):
    """Una «foto» dibujada (PNG): un fondo y una silueta. No es nadie."""
    from PIL import Image, ImageDraw
    i = Image.new("RGB", (ancho, alto), "#7fa8c9"); g = ImageDraw.Draw(i)
    g.ellipse((ancho * .35, alto * .15, ancho * .65, alto * .4), fill="#d9a679"); g.rectangle((ancho * .2, alto * .42, ancho * .8, alto), fill="#8a2f3c")
    s = io.BytesIO(); i.save(s, "PNG"); return s.getvalue()


# Un quita-fondos de mentira, instantáneo: deja transparente la orilla y encuentra a la persona al centro. El de verdad pesa 600 KB y tarda segundos.
OBRERO = """onmessage=function(e){var m=e.data,d=new Uint8ClampedArray(m.datos.length);d.set(m.datos);for(var y=0;y<m.h;y++)for(var x=0;x<m.w;x++)if(x<m.w*.2||x>m.w*.8)d[(y*m.w+x)*4+3]=0;
postMessage(%s?{id:m.id,error:1}:{id:m.id,rgba:d,q:{cx:m.w/2,y0:m.h*.15,an:m.w*.8}})}"""


def quitafondos(p, falla=False):
    p.route("**/app/studio/recorte.js*", lambda r: r.fulfill(body=OBRERO % ("true" if falla else "false"), content_type="text/javascript"))


def sube(p, k, bytes_=None, nombre="foto.png"):
    if not p.query_selector(E + "#cArch"):
        tab(p, "equipo"); p.click(E + '.pe[data-k="%d"]' % k)
    p.set_input_files(E + "#cArch", {"name": nombre, "mimeType": "image/png", "buffer": bytes_ or dibujo()})
