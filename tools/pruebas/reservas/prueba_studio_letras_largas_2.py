"""Citaly Studio: la otra mitad de prueba_studio_letras_largas.py (Abanico, Piedras, Tarjetas, Carpetas) y Portada, donde el nombre va gigante."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda_studio import *
from comun.base import Banco

POSTER = """()=>{var r=document.getElementById('cstudio').shadowRoot,s=r.querySelector('.st.ve'),b=s.querySelector('.gig b'),q=b.getBoundingClientRect(),m=r.querySelector('.marco').getBoundingClientRect(),i=r.querySelector('.cabe .inf').getBoundingClientRect(),
 x=document.createElement('canvas').getContext('2d'),f=parseFloat(getComputedStyle(b).fontSize),R=b.textContent.toUpperCase().split('\\n'),L=parseFloat(getComputedStyle(b).lineHeight);x.font=f+'px PortadaL';var M=x.measureText('H'),a=M.fontBoundingBoxAscent,d=M.fontBoundingBoxDescent,base=q.top+(L-a-d)/2+a;
 return {cabe:q.left>=m.left-1&&q.right<=m.right+1,alto:M.actualBoundingBoxAscent,arriba:base-x.measureText(R[0]).actualBoundingBoxAscent,abajo:base+L*(R.length-1),cabeza:s.querySelector('ellipse').getBoundingClientRect().top,botones:i.left<m.right?i.top+i.height/2+10:0,renglones:R.length}}"""


with Banco() as b:
    revisa_largos(b, ("abanico", "piedras", "tarjetas", "carpetas"))

    # Portada: el nombre largo va en dos renglones y la cabeza no lo tapa; una tilde no se monta sobre los botones de arriba
    for w, h in ((320, 568), (390, 760), (844, 390), (1280, 800)):
        N = [LARGOS[0], LARGOS[2], "José", "Lucía"]; p = con_fecha_larga(b, "portada", [{"k": i, "n": x, "sv": [], "days": []} for i, x in enumerate(N)], w, h); lista(p); mal = []
        for x in N:
            persona(p, x); p.wait_for_timeout(700); v = p.evaluate(POSTER)
            if not v["cabe"] or v["arriba"] < v["botones"] or (len(x) > 20 and (v["renglones"] != 2 or v["cabeza"] < v["abajo"] or v["alto"] < 26)): mal.append((x, v))
        b.ok("Portada en %d px: los nombres largos se ven enteros y las tildes no tapan los botones" % w, not mal, mal); p.context.close()
