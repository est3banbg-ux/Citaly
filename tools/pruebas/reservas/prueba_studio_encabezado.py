"""Citaly Studio: en el encabezado de los servicios, el nombre de la persona y su etiqueta terminan antes de la foto.
Con un nombre largo («Peggy Quirós») o con el pelo suelto, las últimas letras caían encima de la foto y no se leían.
La página mide la silueta de cada foto: se prueba con pelo corto, pelo suelto, foto con fondo y sin foto."""
import base64, io, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageChops, ImageDraw
from ayuda_studio import *
from comun.base import Banco

DISENOS = "portada espejos cuadros abanico piedras tarjetas franjas carpetas letrero".split()
PON = "t=>{const r=%s;let s=r.getElementById('sinr');if(!s){s=document.createElement('style');s.id='sinr';r.append(s)}s.textContent=t}" % R
TEXTO, FOTO = "#hero .t{visibility:hidden!important}", "#hero .px,#hero .px *{visibility:hidden!important}"


def retrato(ancho, fondo=None):
    """Una persona dibujada de 400×500: la cabeza con el pelo de ese ancho y los hombros. Con fondo, no tiene silueta."""
    i = Image.new("RGBA", (400, 500), fondo or (0, 0, 0, 0)); d = ImageDraw.Draw(i)
    d.ellipse((200 - ancho // 2, 34, 200 + ancho // 2, 34 + max(170, int(ancho * .8))), fill="#1b1310"); d.rounded_rectangle((60, 250, 340, 560), 90, fill="#efe8dc"); d.ellipse((140, 60, 260, 215), fill="#c98f6b")
    b = io.BytesIO(); i.save(b, "WEBP", quality=80); return "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()


def montados(p, an):
    """Puntos donde las letras caen encima de la foto, cuántos puntos de letra hay, y el aire entre «Cambiar» y el nombre."""
    def f(css): p.evaluate(PON, "#hero b,#hero small{text-shadow:none!important}" + css); return Image.open(io.BytesIO(p.screenshot(clip={"x": 0, "y": 0, "width": an, "height": 215}))).convert("RGB")
    m = lambda a, b: ImageChops.difference(a, b).convert("L").point(lambda v: 255 if v > 30 else 0)
    nada = f(TEXTO + FOTO); t, g = m(f(FOTO), nada), m(f(TEXTO), nada); p.evaluate(PON, ""); caja = t.getbbox()
    return ImageChops.darker(t, g).histogram()[255], t.histogram()[255], caja[1] if caja else 0


CORTO, SUELTO, FONDO, NADA = ("Peggy Quirós", retrato(132), {}), ("Daniela", retrato(270), {}), ("Jorge Quirós", retrato(150, "#7aa7c7"), {"marco": True}), ("Gaby Quirós", None, {})


def mira(b, an, al, disenos, gente, solo=None):
    datos = lambda t: studio({"tema": t, "eq": {str(i): dict({"at": 0, "x": "Peinados y maquillaje de fiesta"}, **({"foto": "f%d" % i} if f else {}), **mas) for i, (n, f, mas) in enumerate(gente)}},
                             pros=[{"k": i, "n": n, "sv": [], "days": []} for i, (n, f, mas) in enumerate(gente)], fotos={"f%d" % i: f for i, (n, f, mas) in enumerate(gente) if f})
    H = [(t, abre(b, datos(t), espera=0, ancho=an, alto=al, reducir=True), []) for t in disenos]      # van juntas: las esperas corren a la vez
    for t, p, mal in H: lista(p)
    for n, f, mas in solo or gente:
        for t, p, mal in H: toca(p, t, n)
        H[0][1].wait_for_timeout(500)
        for t, p, mal in H: p.click(Q + "#pick .pie>.cta")
        for t, p, mal in H: ya(p, True)
        H[0][1].wait_for_timeout(300)
        for t, p, mal in H:
            encima, letras, y = montados(p, an)
            if encima > 6 or letras < 300 or y < 37: mal.append((n, encima, letras, y))
            p.evaluate("()=>%s.getElementById('bk').click()" % R)
        for t, p, mal in H: ya(p, False)
        H[0][1].wait_for_timeout(250)
    for t, p, mal in H:
        b.ok("%s, %d px%s: el nombre y su etiqueta terminan antes de la foto" % (t, an, ", con fondo y sin foto" if FONDO in gente else ""), not mal, mal); b.ok("%s, %d px: sin errores" % (t, an), not p.errs, p.errs[:2]); p.context.close()


with Banco() as b:
    for g in (DISENOS[:3], DISENOS[3:6], DISENOS[6:]): mira(b, 390, 780, g, [CORTO, SUELTO])
    for g in (DISENOS[:5], DISENOS[5:]): mira(b, 390, 780, g, [FONDO, NADA])
    for g in (DISENOS[:5], DISENOS[5:]): mira(b, 360, 640, g, [CORTO, SUELTO], [SUELTO])
