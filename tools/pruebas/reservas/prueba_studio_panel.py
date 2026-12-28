"""Citaly Studio: la frase del panel que tapa la pantalla (la entrada con el nombre del negocio, «Con …» y «Cita apartada») se lee entera en los nueve diseños.
El renglón la recortaba al ras: en Cuadros, Abanico y Piedras a la «g» de «Jorge» y a la «p» de «apartada» les faltaba la punta, y en Letrero un pedazo del acento.
Se detiene el panel y se compara la pantalla con la misma sin ese recorte: no puede haber ni un punto distinto."""
import io, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageChops
from ayuda_studio import *
from comun.base import Banco

NUEVE = "portada letrero franjas espejos cuadros abanico piedras tarjetas carpetas".split()
R = "document.getElementById('cstudio').shadowRoot"
# mientras el panel está puesto, las pausas largas quedan esperando hasta que la prueba las suelte
FRENO = "(()=>{const st=window.setTimeout,L=window.__PARADAS=[];window.setTimeout=function(f,ms,...a){const h=document.getElementById('cstudio'),b=h&&h.shadowRoot&&h.shadowRoot.getElementById('barre');if(ms>=500&&ms<4000&&b&&b.classList.contains('ve')){L.push(()=>f(...a));return 0}return st.call(window,f,ms,...a)}})();"
PON = "t=>{const r=%s;let s=r.getElementById('sinr');if(!s){s=document.createElement('style');s.id='sinr';r.append(s)}s.textContent=t}" % R
GENTE = [{"k": i, "n": n, "sv": [], "days": []} for i, n in enumerate(["Jorge", "Ángela", "Peggy"])]      # letras que bajan (g, j, p, q, y) y tildes en mayúscula


def frase(p):
    """Con el panel detenido: cuántos puntos de la frase tapa el recorte, la caja de lo pintado y dónde está la raya."""
    p.wait_for_function("()=>window.__PARADAS.length>0", timeout=15000); p.wait_for_timeout(230)
    f = lambda: Image.open(io.BytesIO(p.screenshot())).convert("RGB")
    dif = lambda a, b: ImageChops.difference(a, b).convert("L").point(lambda v: 255 if v > 40 else 0)
    a = f(); p.evaluate(PON, ".txt *{overflow:visible!important;clip-path:none!important}"); c = f(); p.evaluate(PON, ".txt b{visibility:hidden!important}"); n = f(); p.evaluate(PON, "")
    raya = p.evaluate("()=>{const e=%s.querySelector('#barre .raya');return e.offsetWidth?e.getBoundingClientRect().top:0}" % R)
    return dif(a, c).histogram()[255], dif(c, n).getbbox() or (0, 0, 0, 0), raya


def suelta(p):
    p.evaluate("()=>window.__PARADAS.splice(0).forEach(f=>f())")


with Banco() as b:
    for an, al in ((390, 780), (1280, 800)):
        for grupo in (NUEVE[:3], NUEVE[3:6], NUEVE[6:]):
            H = [(t, abre(b, studio({"tema": t, "lema": "Con cita"}, name="Peluquería Jiménez y Ñoño", pros=GENTE), antes=FRENO, espera=0, ancho=an, alto=al, reducir=True, movil=an < 900)) for t in grupo]      # se abren juntas: la entrada corre a la vez
            for t, p in H:
                V = [("la entrada", *frase(p))]; suelta(p); lista(p); persona(p, "Jorge"); p.evaluate("()=>%s.querySelector('#pick .pie>.cta').click()" % R)
                V.append(("«Con Jorge»", *frase(p))); suelta(p); arriba(p, "book"); servicio(p, 0)
                p.evaluate("()=>[...%s.querySelectorAll('#days button:not([disabled])')].at(-1).click()" % R); p.wait_for_timeout(150); p.evaluate("()=>%s.querySelector('#hrs button:not([disabled])').click()" % R); p.wait_for_timeout(150)
                a_repaso(p); datos_cliente(p); p.evaluate("()=>{document.activeElement.blur();T0=0;%s.getElementById('c4').click()}" % R)
                V.append(("«Cita apartada»", *frase(p))); suelta(p); arriba(p, "done")
                cort = ["%s: le faltan %d puntos" % (d, n) for d, n, q, y in V if n]; b.ok("%s, %d px: ninguna letra del panel sale recortada" % (t, an), not cort, cort)
                mal = ["%s: %s" % (d, q) for d, n, q, y in V if q[2] - q[0] < 60 or q[0] < 4 or q[1] < 4 or q[2] > an - 4 or q[3] > al - 4 or abs(q[0] + q[2] - an) > an * .06]; b.ok("%s, %d px: la frase cabe y queda al centro" % (t, an), not mal, mal)
                q, y = V[0][2], V[0][3]; b.ok("%s, %d px: el nombre no toca la raya de abajo" % (t, an), y - q[3] >= 5, (round(y), q[3])); b.ok("%s, %d px: sin errores" % (t, an), not p.errs, p.errs[:2]); p.context.close()
