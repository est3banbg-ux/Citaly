"""Citaly Studio: ninguna letra se corta ni queda tapada. Con el primer espacio en otro día la pastilla dice «dom 30, 10:00» y no cabía:
en Franjas, Espejos, Abanico, Tarjetas y Letrero la tapaba la persona de al lado. Se revisa letra por letra en los nueve diseños, con equipos de 4 a 6 y nombres largos."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda_studio import *
from comun.base import Banco

TAM = [(320, 568), (360, 640), (768, 1024), (1280, 800)]
LETRA = """()=>{var r=document.getElementById('cstudio').shadowRoot,t=e=>[...r.querySelectorAll(e)].filter(x=>x.offsetWidth).map(x=>parseFloat(getComputedStyle(x).fontSize));return [Math.min(99,...t('.pole .st>span b')),Math.min(99,...t('.pole .st>span em,.caras small'))]}"""


with Banco() as b:
    for tema in "portada letrero franjas espejos cuadros abanico piedras tarjetas carpetas".split():
        for n, p in [(n, con_fecha_larga(b, tema, equipo(n))) for n in ((4, 6) if tema in ("portada", "cuadros", "piedras") else (4, 5, 6))]:      # se abren juntas: la entrada corre a la vez
            lista(p); mal = []
            for w, h in TAM:
                p.set_viewport_size({"width": w, "height": h}); p.wait_for_timeout(240); m = p.evaluate(LETRAS, "#pick")
                if m: mal.append((w, m[:4]))
                if n == 4 and w == 360: nom, fec = p.evaluate(LETRA); b.ok("%s, 4 personas en un celular de 360: nombres y fechas se leen (12 y 11 px o más)" % tema, nom >= 12 and fec >= 11, (nom, fec))
            b.ok("%s, %d personas: ninguna letra cortada ni tapada, de 320 a 1280 px" % (tema, n), not mal, mal)
            persona(p, NOMBRES[n - 1]); p.set_viewport_size({"width": 360, "height": 640}); p.wait_for_timeout(300); m = p.evaluate(LETRAS, "#pick")
            b.ok("%s, %d personas: con alguien escogido tampoco" % (tema, n), not m, m); p.context.close()

    # el oficio que sale de los servicios: nunca a media palabra, y en Carpetas la pestaña lo muestra entero
    largos = [{"id": "a", "n": "Corte clásico con lavado y peinado", "p": 9000, "d": 60}, {"id": "b", "n": "Barba", "p": 4000, "d": 30}, {"id": "c", "n": "Decoloración completa con matiz y tratamiento", "p": 0, "d": 60}]
    p = con_fecha_larga(b, "carpetas", [{"k": 0, "n": "Kendall", "sv": ["a", "b"], "days": []}, {"k": 1, "n": "Daniela", "sv": ["b"], "days": []}, {"k": 2, "n": "Rafa", "sv": ["c"], "days": []}], 320, 568, services=largos); lista(p)
    T = p.evaluate("()=>[...document.getElementById('cstudio').shadowRoot.querySelectorAll('.tab')].map(e=>{var q=e.getBoundingClientRect();return [e.textContent,e.scrollWidth<=e.clientWidth+1&&q.left>=0&&q.right<=innerWidth]})")
    b.ok("el oficio largo se corta entre palabras, no a media palabra", [x[0] for x in T] == ["Corte clásico con lavado y peinado", "Barba", "Decoloración completa con matiz y…"], T)
    b.ok("en Carpetas la pestaña muestra el oficio entero", all(x[1] for x in T), T)
    m = p.evaluate(LETRAS, "#pick"); b.ok("Carpetas con oficios largos en 320 px: nada tapado", not m, m)
