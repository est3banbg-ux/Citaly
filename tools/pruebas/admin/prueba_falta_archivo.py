"""Admin nuevo · con mala señal no baja uno de los archivos del panel. Antes quedaba en blanco («Hola / Para hoy»), con errores por dentro y sin decir nada;
ahora sale un aviso y con un toque se vuelve a cargar."""
from ayuda import Banco, nuevo, errores

AVISO = """()=>{const d=document.getElementById('falta');if(!d||d.hidden)return null;const r=d.getBoundingClientRect(),b=d.querySelector('button').getBoundingClientRect(),
  e=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return {cabe:r.left>=0&&r.right<=document.documentElement.clientWidth,alto:b.height,encima:!!e&&d.contains(e),dice:d.innerText}}"""
BARRA = "()=>{const a=document.querySelector('#nav a[aria-current=\"page\"]');return a&&a.dataset.v}"

with Banco() as b:
    for f in ("nucleo.js", "ui.js", "extra.js", "whatsapp.js", "cfg.js"):
        pat = "**/%s*" % f; p = nuevo(b, hash_="plata/cobros", ancho=360, alto=740, espera=1300, cae=[pat]); a = p.evaluate(AVISO)
        b.ok("Sin %s: avisa que no cargó completo" % f, a and "no cargó completo" in a["dice"], a)
        b.ok("Sin %s: el aviso cabe en 360 px y el botón se puede tocar" % f, a and a["cabe"] and a["alto"] >= 44 and a["encima"], a)
        p.unroute(pat); p.errs.clear(); p.consola.clear()
        with p.expect_navigation():
            p.click("#falta button")
        p.wait_for_timeout(1300)
        b.ok("Sin %s: vuelve la señal, un toque y queda bien" % f, p.evaluate(AVISO) is None and p.evaluate(BARRA) == "plata" and not errores(p), [p.evaluate(AVISO), p.evaluate(BARRA), errores(p)[:2]]); p.context.close()
    p = nuevo(b, hash_="hoy", ancho=360, alto=740, espera=1500); b.ok("Con todo en su lugar no sale el aviso", p.evaluate(AVISO) is None and not errores(p), errores(p)[:2])
    p.evaluate("()=>new Promise(r=>{const s=document.createElement('script');s.onerror=r;s.src='no-existe.js';document.body.append(s)})"); p.wait_for_timeout(200)
    b.ok("Algo que falla después de cargar (el inicio de sesión de Google, por ejemplo) no lo dispara", p.evaluate(AVISO) is None); p.context.close()
