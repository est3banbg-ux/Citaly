"""Citaly Studio, Abanico: el brillo blanco de cada muestra va detrás de la persona. Antes le pasaba por encima del pelo.
Se pinta de fucsia todo el cuadro de la foto y se buscan píxeles de fucsia aclarado: si hay, el brillo está encima (se perdona el borde blanco de cada muestra)."""
import io, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda_studio import *
from comun.base import Banco
from PIL import Image


def cuantos(p, color):
    i = Image.open(io.BytesIO(p.screenshot())).convert("RGB"); return sum(n for n, c in i.getcolors(i.width * i.height) if all(abs(x - y) < 7 for x, y in zip(c, color)))


with Banco() as b:
    for w, h in ((390, 760), (1280, 800)):
        p = con_fecha_larga(b, "abanico", equipo(4), w, h); lista(p); p.wait_for_timeout(300)
        k = p.evaluate("()=>{var r=document.getElementById('cstudio').shadowRoot,s=document.createElement('style');s.textContent='.abanico .ft{background:#f0f!important}';r.append(s);return r.querySelector('.pole .st').style.getPropertyValue('--k')}"); p.wait_for_timeout(150)
        aclara = lambda c: tuple(round(v + (255 - v) * .4) for v in c); fondo = tuple(int(k.strip()[i:i + 2], 16) for i in (1, 3, 5)); foto = cuantos(p, (255, 0, 255))
        b.ok("a %d px el brillo no pasa por encima de la persona" % w, foto > 5000 and cuantos(p, aclara((255, 0, 255))) < foto / 100, (foto, cuantos(p, aclara((255, 0, 255)))))
        b.ok("a %d px el brillo sigue en el color de fondo" % w, cuantos(p, aclara(fondo)) > 60, cuantos(p, aclara(fondo))); p.context.close()
