"""Citaly Studio: el nombre del encabezado de los servicios se lee en todas las pantallas.
En compu y en celular acostado la foto llena la columna y el nombre va encima de ella, tan grande como siempre: un arreglo le buscaba campo a la izquierda de la foto, no lo había, y lo dejaba en 16 puntos.
En un celular de 320 con la etiqueta más larga (40 letras) ese mismo arreglo lo hacía desaparecer. Y en un celular bajito o acostado el nombre tapaba «Cambiar»."""
import base64, io, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageChops, ImageDraw
from ayuda_studio import *
from comun.base import Banco

DISENOS = "portada espejos cuadros abanico piedras tarjetas franjas carpetas letrero".split()
PIEL, PELO, ROPA = "#c98f6b", "#1b1310", "#efe8dc"
VER = "t=>{const r=%s;let s=r.getElementById('sinr');if(!s){s=document.createElement('style');s.id='sinr';r.append(s)}s.textContent=t}" % R
MIDE = """()=>{const r=%s,h=r.getElementById('hero'),z=h.getBoundingClientRect(),[b,s]=h.querySelector('.t').children,c=getComputedStyle(s),l=getComputedStyle(b),q=b.getBoundingClientRect();
 return {letra:parseFloat(l.fontSize),color:l.color,renglones:s.offsetHeight?Math.round((s.clientHeight-2*parseFloat(c.paddingTop))/parseFloat(c.lineHeight)):0,dentro:q.left>=z.left&&q.right<=z.right+1&&q.top>=z.top&&q.bottom<=z.bottom,caja:[z.left,z.top,z.width,z.height].map(Math.round)}}""" % R


def retrato(dibuja, fondo=None):
    i = Image.new("RGBA", (400, 500), fondo or (0, 0, 0, 0)); dibuja(ImageDraw.Draw(i)); b = io.BytesIO(); i.save(b, "WEBP", quality=80)
    return "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()


def busto(d): d.ellipse((130, 40, 270, 215), fill=PIEL); d.pieslice((125, 30, 275, 190), 180, 360, fill=PELO); d.rounded_rectangle((20, 235, 380, 600), 110, fill=ROPA)
def brazos(d): d.ellipse((150, 40, 250, 170), fill=PIEL); d.rectangle((0, 150, 400, 230), fill=ROPA); d.rectangle((120, 170, 280, 500), fill=ROPA)


def aire(p, caja):
    """Puntos libres entre lo de abajo de «Cambiar» y lo de arriba del nombre. En negativo, uno tapa al otro."""
    def f(css): p.evaluate(VER, "#hero small,#hero .px{visibility:hidden!important}#hero b{text-shadow:none!important}" + css); return Image.open(io.BytesIO(p.screenshot(clip=dict(zip(("x", "y", "width", "height"), caja))))).convert("RGB")
    B, K = "#hero b{visibility:hidden!important}", "#bk{visibility:hidden!important}"; nada = f(B + K)
    b, k = [ImageChops.difference(x, nada).convert("L").point(lambda v: 255 if v > 60 else 0).getbbox() for x in (f(K), f(B))]; p.evaluate(VER, "")
    return b[1] - k[3] if b and k else -99


L40, FONDO = "Especialista en barbas, cejas y pigmento", {"marco": True}
CORTO, LARGO, ABIERTO, BAJITO = "Jorge Quirós", "María de los Ángeles Rodríguez", "Gabriela Quirós", "Ágatha"
# quién, su etiqueta, su foto y en cuáles pantallas se ve, con la letra más pequeña que se acepta
GENTE = [(CORTO, L40, retrato(busto, "#7aa7c7"), FONDO, {(1366, 650): 44, (844, 390): 26, (320, 568): 14}), (LARGO, L40, retrato(busto, "#7aa7c7"), FONDO, {(1366, 650): 18, (844, 390): 18, (320, 568): 14}),
         (ABIERTO, L40, retrato(brazos), {}, {(320, 568): 14}), (BAJITO, "Peinados y maquillaje de fiesta", retrato(busto), {}, {(375, 553): 20, (667, 375): 24})]


def mira(b, disenos):
    datos = lambda t: studio({"tema": t, "eq": {str(i): dict({"at": 0, "x": x, "foto": "f%d" % i}, **mas) for i, (n, x, f, mas, z) in enumerate(GENTE)}},
                             pros=[{"k": i, "n": g[0], "sv": [], "days": []} for i, g in enumerate(GENTE)], fotos={"f%d" % i: g[2] for i, g in enumerate(GENTE)})
    H = [(t, abre(b, datos(t), espera=0, ancho=390, alto=780, reducir=True, reglas=False), {}) for t in disenos]; todas = lambda ms: H[0][1].wait_for_timeout(ms)      # van juntas: las esperas corren a la vez
    for t, p, V in H: lista(p)
    for n, x, f, mas, pantallas in GENTE:
        for t, p, V in H: toca(p, t, n)
        todas(500)
        for t, p, V in H: p.click(Q + "#pick .pie>.cta")
        for t, p, V in H: ya(p, True)
        for an, al in pantallas:
            for t, p, V in H: p.set_viewport_size({"width": an, "height": al})
            todas(350)
            for t, p, V in H: v = V[n, an] = p.evaluate(MIDE); v["aire"] = aire(p, v["caja"]) if an < 760 else 99
        for t, p, V in H: p.set_viewport_size({"width": 390, "height": 780})
        todas(350)
        for t, p, V in H: p.evaluate("()=>%s.getElementById('bk').click()" % R)
        for t, p, V in H: ya(p, False)
        todas(250)
    menor = {(g[0], an): m for g in GENTE for (an, al), m in g[4].items()}
    for t, p, V in H:
        def mal(quienes, anchos, *mas): return {k: v for k, v in V.items() if k[0] in quienes and k[1] in anchos and not (v["letra"] >= menor[k] and v["dentro"] and all(f(v) for f in mas))}
        rgb = lambda v: list(map(int, re.findall(r"\d+", v["color"])[:3])); claro = lambda v: min(rgb(v)) > 190
        m = mal([CORTO], (1366, 844)); b.ok("%s, en compu y acostado: con una foto con fondo el nombre sale igual de grande que siempre" % t, not m, m)
        m = mal([LARGO], (1366, 844), claro); b.ok("%s, en compu y acostado: un nombre de 30 letras se lee, y va en claro sobre la sombra de la foto" % t, not m, m)
        m = mal([CORTO, LARGO, ABIERTO], (320,), lambda v: 1 <= v["renglones"] <= 3, lambda v: v["aire"] >= 2); b.ok("%s, 320 px y etiqueta de 40 letras: el nombre se lee, la etiqueta no pasa de tres renglones y nada toca «Cambiar»" % t, not m, m)
        c = V[LARGO, 320]; b.ok("%s: al volver el celular a parado, el nombre recupera el color de siempre (oscuro sobre el amarillo; blanco con borde en tres diseños)" % t, claro(c) if t in ("cuadros", "tarjetas", "franjas") else max(rgb(c)) < 90, c)
        m = mal([BAJITO], (375, 667), lambda v: v["aire"] >= 2); b.ok("%s, celular bajito, parado y acostado: el nombre no tapa «Cambiar»" % t, not m, m)
        b.ok("%s: sin errores" % t, not p.errs, p.errs[:2]); p.context.close()


with Banco() as b:
    for g in (DISENOS[:3], DISENOS[3:6], DISENOS[6:]): mira(b, g)
