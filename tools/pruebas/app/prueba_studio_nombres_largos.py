"""Editor de Studio: en la lista del equipo los nombres largos se leen completos. Antes «Maximiliano» salía «Maximilia…» y «Licda. Solano», «Licda. Sol…»."""
from ayuda_studio_editor import *

NOM = ["Maximiliano", "José Andrés", "Licda. Solano", "María Fernanda Rodríguez", "Ana"]
MIRA = """()=>{var r=document.querySelector('#stuEd');r=r.shadowRoot||r;var S=[...r.querySelectorAll('.panel .pe span')],q=S.map(function(s){var g=document.createRange();g.selectNodeContents(s);return g.getBoundingClientRect()}),m=[];
  S.forEach(function(s,i){var a=q[i],b=q[i+1];if(s.scrollWidth>s.clientWidth+1&&getComputedStyle(s).overflowX!='visible')m.push(s.textContent+' cortado');if(b&&a.top<b.bottom-1&&b.top<a.bottom-1&&a.right>b.left)m.push(s.textContent+' encima del que sigue')});return {n:S.length,mal:m}}"""

with Banco() as b:
    for ancho in (360, 390, 1366):
        d, u = barberia({"v": 1, "on": True, "tema": "cuadros", "pal": "vitral", "eq": {}}, pros=[{"k": i, "n": n, "sv": [], "days": [], "at": 11 * (i + 1)} for i, n in enumerate(NOM)], lanes=5, prosN=5)
        p = abrir_app(b, d, u, espera=1200, sin_sw=True, ancho=ancho); abre_editor(p); tab(p, "equipo"); p.wait_for_timeout(300); r = p.evaluate(MIRA)
        b.ok("A %d px los nombres largos se leen completos" % ancho, r["n"] >= 5 and not r["mal"], r); p.context.close()
