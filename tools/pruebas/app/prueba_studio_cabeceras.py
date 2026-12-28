"""Studio con las cabeceras de seguridad de los otros dos sitios donde se va a ver: staging (tools/staging/armar.mjs) y la vista previa
con clave (tools/previa/worker.mjs). La vista previa del editor es un marco del mismo sitio: con «frame-src 'none'» salía en blanco."""
import re
from ayuda_studio_editor import *
from comun import base as BASE

GST = "https://www.gstatic.com/firebasejs/"


def politica(archivo, desde):
    s = open(os.path.join(BASE.RAIZ, archivo), encoding="utf-8").read(); i = s.index(desde)
    return "; ".join(x.strip() for x in re.findall(r'"([^"]*)"', re.sub(r"(?m)\s//.*$", "", s[i:s.index("].join(", i)])))


STAGING = politica("tools/staging/armar.mjs", "const csp = [").replace("script-src 'self'", "script-src 'self' " + GST)      # allá el SDK va en local; aquí el falso entra por la dirección de siempre
PREVIA = politica("tools/previa/worker.mjs", "const CSP = [")
OYE = "window.__CSP=[];addEventListener('securitypolicyviolation',function(e){__CSP.push([e.effectiveDirective,e.blockedURI,(e.sourceFile||'').split('/').pop()])});"
fin = BASE._Silencio.end_headers
ahora = {"csp": ""}


def con_cabecera(self):
    self.send_header("Content-Security-Policy", ahora["csp"]); fin(self)


BASE._Silencio.end_headers = con_cabecera


def frenado(p):
    """Lo de casa que la política frenó (lo de afuera, como las letras de Google, ya se sabe que no entra en staging)."""
    return [x for f in p.frames for x in f.evaluate("()=>window.__CSP||[]") if not x[1].startswith("http") or "127.0.0.1" in x[1]]


with Banco() as b:
    for nombre, csp in (("staging", STAGING), ("vista previa con clave", PREVIA)):
        ahora["csp"] = csp; obrero = "worker-src 'none'" not in csp
        b.ok("[%s] la política es de verdad la del archivo" % nombre, csp.startswith("default-src 'self'") and "frame-src 'self'" in csp and csp.count(";") > 8, csp)
        d, u = barberia(); p = abrir_app(b, d, u, espera=1500, sin_sw=True, antes=OYE); quitafondos(p); abre_editor(p, vista=False)
        b.ok("[%s] la vista previa del editor carga" % nombre, espera_vista(p)); p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(700)
        b.ok("[%s] cambiar el diseño se ve ahí" % nombre, llega(p, "espejos"), tema_visto(p))
        sube(p, 0)
        try:
            p.wait_for_function("()=>!!document.getElementById('stuEd').shadowRoot.querySelector('#cFoto img,#cFoto canvas')", timeout=9000); foto = True
        except Exception:
            foto = False
        b.ok("[%s] la foto entra%s" % (nombre, "" if obrero else ", con su fondo, porque ahí no hay quita-fondos"), foto and (obrero or "con su fondo" in aviso(p)), aviso(p))
        publica(p); s, _ = guardado(b, p); b.ok("[%s] publica" % nombre, s and s["tema"] == "espejos" and s["eq"]["0"].get("foto") and bool(s["eq"]["0"].get("marco")) != obrero, s)
        v = [x for x in frenado(p) if obrero or x[0] != "worker-src"]; b.ok("[%s] la política no frenó nada de Studio" % nombre, not v and not p.errs, [v, p.errs])
        pub = ultima(b, p, "pub/prueba", "web"); img = {x[1]: x[2] for x in b.escrituras(p, "pub/prueba/fotos/") if x[0] == "set"}; p.context.close()
        q = b.abrir("/r/?n=prueba", {**d, "pub/prueba": pub, **img}, espera=300, antes=OYE, sin_sw=True); q.wait_for_function("()=>window.CitalyStudio&&CitalyStudio.abierto", timeout=15000)
        try:
            q.wait_for_function("()=>[...document.getElementById('cstudio').shadowRoot.querySelectorAll('img')].some(i=>i.naturalWidth>100)", timeout=8000)
        except Exception:
            pass
        t = q.evaluate("()=>{var r=document.getElementById('cstudio').shadowRoot;return [r.getElementById('tel').dataset.m,[...r.querySelectorAll('img')].some(i=>i.naturalWidth>100),[...document.fonts].filter(f=>f.status==='error').length]}")
        b.ok("[%s] la reserva sale con el diseño, la foto y las letras" % nombre, t == ["espejos", True, 0] and not frenado(q) and not q.errs, [t, frenado(q), q.errs]); q.context.close()
