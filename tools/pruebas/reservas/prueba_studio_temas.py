"""Citaly Studio: una reserva completa en cada uno de los nueve diseños, y nada se sale de la pantalla en celular pequeño, normal ni computadora."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda_studio import *
from comun.base import Banco

SE_SALE = """()=>{var r=document.getElementById('cstudio').shadowRoot,W=innerWidth,H=innerHeight,m=[];[...r.querySelectorAll('.sc2.up .cta,#pick .cta,.hrs button,.sv,.frase p')].forEach(e=>{var q=e.getBoundingClientRect();if(!q.width||getComputedStyle(e).visibility==='hidden')return;if(q.left<-1||q.right>W+1)m.push(e.id||e.className);if(e.matches('.cta')&&(q.bottom>H+1||q.top<0))m.push('alto '+(e.id||e.className))});
 if(document.documentElement.scrollWidth>W)m.push('ancho');return m}"""
TAM = [(320, 568), (390, 780), (1280, 800)]

with Banco() as b:
    for i, tema in enumerate("portada letrero franjas espejos cuadros abanico piedras tarjetas carpetas".split()):
        w, h = TAM[i % 3]
        p = abre(b, studio({"tema": tema}), ancho=w, alto=h, reducir=True, espera=300); lista(p); mal = p.evaluate(SE_SALE); persona(p, "Luis"); elegida = "Luis" in cta(p)
        a_servicio(p); servicio(p, 0); servicio(p, 1); dia_hora(p, dia(1), "09:00"); mal += p.evaluate(SE_SALE); a_repaso(p); datos_cliente(p); mal += p.evaluate(SE_SALE); confirma(p, 300); arriba(p, "done"); mal += p.evaluate(SE_SALE); j = list(jobs(p).values())
        b.ok("%s (%d×%d): se escoge, se reserva y queda" % (tema, w, h), elegida and p.get_attribute(Q + "main#tel", "data-m") == tema and len(j) == 1 and j[0]["who"] == "Luis" and j[0]["total"] == 10000 and not p.errs, [elegida, p.errs, j])
        b.ok("%s: nada se sale" % tema, not mal, mal); p.context.close()
