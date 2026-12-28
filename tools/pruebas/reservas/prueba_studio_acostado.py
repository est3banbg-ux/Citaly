"""Citaly Studio con el celular acostado: ninguna letra cortada ni tapada al escoger. Apilada, a la gente del equipo le quedaban 190 px de alto:
en Abanico, Piedras y Carpetas un nombre tapaba al otro. Ahora va en dos partes, como en la computadora: a la izquierda el equipo y a la derecha lo que se lee."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda_studio import *
from comun.base import Banco

TAM = [(844, 390), (844, 340), (740, 300), (640, 280), (568, 320)]      # con la barra del navegador, de los 360 a 390 px quedan de 280 a 340
BOTON = """()=>{var r=document.getElementById('cstudio').shadowRoot,b=r.querySelector('#pick .pie>.cta').getBoundingClientRect(),h=r.querySelector('#pick h1').getBoundingClientRect(),m=r.querySelector('#pick .marco').getBoundingClientRect();
  return {cabe:b.top>=0&&b.bottom<=innerHeight&&b.right<=innerWidth&&b.height>=44,titulo:h.height<3||h.top>=0&&h.right<=innerWidth,equipo:Math.round(m.height)}}"""

with Banco() as b:
    for tema in "portada letrero franjas espejos cuadros abanico piedras tarjetas carpetas".split():
        for n, p in [(n, con_fecha_larga(b, tema, equipo(n), 844, 390)) for n in ((3, 5, 6) if tema == "carpetas" else (4, 6))]:
            lista(p); mal = []; otro = []
            for w, h in TAM:
                p.set_viewport_size({"width": w, "height": h}); p.wait_for_timeout(220); m = p.evaluate(LETRAS, "#pick"); t = p.evaluate(BOTON)
                if m: mal.append((w, m[:4]))
                if not (t["cabe"] and t["titulo"]) or tema != "portada" and t["equipo"] < h - 2: otro.append((w, t))
            b.ok("%s, %d personas: acostado, ninguna letra cortada ni tapada" % (tema, n), not mal, mal); b.ok("%s, %d personas: el botón y el título caben, y el equipo usa todo el alto" % (tema, n), not otro, otro)
            persona(p, NOMBRES[0]); p.set_viewport_size({"width": 740, "height": 300}); p.wait_for_timeout(300); m = p.evaluate(LETRAS, "#pick")
            b.ok("%s, %d personas: con alguien escogido tampoco" % (tema, n), not m, m); p.context.close()
