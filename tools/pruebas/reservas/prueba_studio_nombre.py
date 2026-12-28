"""Citaly Studio: al escoger a la persona, la etiqueta con lo que hace («Dibujos a mano») no le tapa la punta a las letras que bajan (g, j, p, q, y).
En Cuadros, Abanico, Piedras y Espejos le quedaba encima: hasta 3 puntos en celular y 12 en computadora.
Se mide en la pantalla dónde termina el nombre y dónde empieza la etiqueta."""
import io, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageChops
from ayuda_studio import *
from comun.base import Banco

CON_ETIQUETA = "cuadros abanico piedras espejos tarjetas franjas carpetas".split()      # Portada y Letrero ponen el nombre en otro lado
R = "document.getElementById('cstudio').shadowRoot"
PON = "t=>{const r=%s;let s=r.getElementById('sinr');if(!s){s=document.createElement('style');s.id='sinr';r.append(s)}s.textContent=t}" % R
GENTE = [("Jorge", "Navaja y toalla caliente"), ("Peggy Quirós", "Peinados y maquillaje de fiesta"), ("Rosa", "Corte")]
SOLO = "#tel .pole,#tel .pole *{visibility:hidden!important}#tel .big b{text-shadow:none!important;color:#e000ff!important}#tel .big p{visibility:hidden!important}"


def aire(p):
    """Puntos libres entre la última letra pintada del nombre y la etiqueta, y el campo que se le guardó al nombre."""
    f = lambda: Image.open(io.BytesIO(p.screenshot())).convert("RGB")
    p.evaluate(PON, SOLO); a = f(); p.evaluate(PON, SOLO + "#tel .big b{visibility:hidden!important}"); b = f(); p.evaluate(PON, "")
    y, c, x0, y0, x1, y1 = p.evaluate("()=>{const B=%s.querySelector('.big:not(.va)'),q=B.getBoundingClientRect();return [B.querySelector('p span').getBoundingClientRect().top,parseFloat(getComputedStyle(B.querySelector('b')).paddingBottom),q.left,q.top,q.right,q.bottom]}" % R)
    k = (max(0, int(x0)), max(0, int(y0) - 30), min(a.width, int(x1)), min(a.height, int(y1))); q = ImageChops.difference(a.crop(k), b.crop(k)).convert("L").point(lambda v: 255 if v > 40 else 0).getbbox()
    return (y - k[1] - q[3] if q else -99), c


with Banco() as b:
    for an, al in ((390, 780), (1280, 800)):
        for grupo in (CON_ETIQUETA[:4], CON_ETIQUETA[4:]):
            eq = {str(i): {"at": 0, "x": x} for i, (n, x) in enumerate(GENTE)}
            H = [(t, abre(b, studio({"tema": t, "eq": eq}, pros=[{"k": i, "n": n, "sv": [], "days": []} for i, (n, x) in enumerate(GENTE)]), espera=0, ancho=an, alto=al, reducir=True, movil=an < 900)) for t in grupo]      # se abren juntas: la entrada corre a la vez
            for t, p in H:
                lista(p); V = {}
                for n, x in GENTE:
                    persona(p, n); V[n] = aire(p)
                mal = [(n, round(V[n][0], 1)) for n in ("Jorge", "Peggy Quirós") if V[n][0] < (3 if t != "carpetas" else 1)]
                b.ok("%s, %d px: la etiqueta no tapa las letras que bajan" % (t, an), not mal, mal)
                b.ok("%s, %d px: un nombre sin esas letras no sube de más" % (t, an), V["Rosa"][1] == 0 or V["Rosa"][0] < 9, V["Rosa"])
                b.ok("%s, %d px: sin errores" % (t, an), not p.errs, p.errs[:2]); p.context.close()
