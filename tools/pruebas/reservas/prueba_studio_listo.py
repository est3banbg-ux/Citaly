"""Citaly Studio, la pantalla de «¡Listo!» con el celular acostado: la hora, el detalle y los dos botones se ven enteros y ninguno tapa a otro.
En Portada la hora va suelta sobre la pantalla y, con poco alto, el detalle la tapaba. Se llega con el celular parado y ahí se acuesta, y al revés."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda_studio import *
from comun.base import Banco

MIRA = """()=>{const r=document.getElementById('cstudio').shadowRoot,d=r.querySelector('#done'),m=[],V=[];
  for(const e of d.querySelectorAll('#hi p,#hi b,#hi small,.hs span,.cta,.mas')){const s=getComputedStyle(e);if(!e.getClientRects().length||s.visibility=='hidden')continue;
    const g=document.createRange();g.selectNodeContents(e);let c=(e.matches('.cta,.mas')?e:g).getBoundingClientRect(),t=c.top,b=c.bottom;if(e.tagName=='B'){t+=c.height*.24;b-=c.height*.24}
    V.push([(e.className||e.tagName)+' '+e.textContent.trim().slice(0,14),c.left,t,c.right,b])}
  for(const [n,a,t,c,b] of V)if(a<-1||t<-1||c>innerWidth+1||b>innerHeight+1)m.push(n+' se sale');
  V.forEach((x,i)=>V.slice(i+1).forEach(y=>{if(x[1]<y[3]-2&&y[1]<x[3]-2&&x[2]<y[4]-2&&y[2]<x[4]-2)m.push(x[0]+' con '+y[0])}));
  return V.length<4?['faltan partes: '+V.length]:m}"""
D9 = (BASE + datetime.timedelta(days=1)).strftime("%Y-%m-%d"); PARADO, ACOSTADOS = (390, 844), [(844, 390), (844, 340), (740, 300), (640, 280)]

def llega_a_listo(b, tema, an, al):
    p = abre(b, studio({"tema": tema}, pros=equipo(2)), ancho=an, alto=al, reducir=True, espera=200); lista(p); persona(p, NOMBRES[0]); a_servicio(p); servicio(p, 0); dia_hora(p, D9, "10:30"); a_repaso(p); datos_cliente(p, nombre="María"); confirma(p, 1400); arriba(p, "done"); p.wait_for_timeout(500); return p

with Banco() as b:
    for tema in (sys.argv[1].split(",") if len(sys.argv) > 1 else "portada letrero franjas espejos cuadros abanico piedras tarjetas carpetas".split()):
        p = llega_a_listo(b, tema, *PARADO); mal = []; m = p.evaluate(MIRA); b.ok("%s: parado, todo se ve entero" % tema, not m, m)
        for w, h in ACOSTADOS:
            p.set_viewport_size({"width": w, "height": h}); p.wait_for_timeout(260); m = p.evaluate(MIRA)
            if m: mal.append((w, h, m))
        b.ok("%s: acostado también" % tema, not mal, mal)
        p.set_viewport_size({"width": PARADO[0], "height": PARADO[1]}); p.wait_for_timeout(300); m = p.evaluate(MIRA); b.ok("%s: y al volver a pararlo" % tema, not m, m); p.context.close()
    p = llega_a_listo(b, "portada", 740, 300); m = p.evaluate(MIRA); b.ok("portada: si toda la reserva se hizo acostado, también se lee", not m, m)
    p.set_viewport_size({"width": PARADO[0], "height": PARADO[1]}); p.wait_for_timeout(300); m = p.evaluate(MIRA); b.ok("portada: y al pararlo al final", not m, m); p.context.close()
