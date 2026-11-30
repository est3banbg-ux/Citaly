"""«Precio desde» de la portada del negocio (28 nov 2026).
Error: en celulares angostos, el recuadro de datos rápidos partía la cifra en dos renglones («₡35 0 / 00») en la plantilla
Pro; con la letra real pasaba hasta en 390 px. Ahora la cifra va siempre en un renglón y la letra se achica según el
ancho del recuadro y el largo de la cifra. En pantallas grandes queda del tamaño de siempre.
También: el pie «Hecho con Citaly» enlaza a la página /para/ de su rubro (incluidos los rubros nuevos) y no se rompe
con un tipo raro."""
import os
from ayuda_web import Banco, armar, abrir
from comun.base import RAIZ

MED = """()=>[...document.querySelectorAll('.pr-stat strong,.cl-facts strong')].map(e=>{const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect(),f=parseFloat(getComputedStyle(e).fontSize);
  const rg=document.createRange();rg.selectNodeContents(e);const t=rg.getBoundingClientRect();
  return {t:e.textContent,f:Math.round(f),renglones:Math.round(t.height/(f*1.05)),dentro:t.left>=p.left-1&&t.right<=p.right+1}})"""

with Banco() as b:
    for layout, tope in ((None, 44), ("clara", 34)):
        et = layout or "pro"
        for precio in (6000, 35000, 150000, 1250000):
            svc = [{"id": "a", "n": "Servicio", "p": precio, "d": 60, "ic": "img:tijeras"}, {"id": "b", "n": "Otro", "p": precio * 2, "d": 60, "ic": "img:navaja"}]
            for ancho in (320, 360, 390, 430):
                p = abrir(b, armar(layout=layout, services=svc), ancho=ancho, alto=800)
                m = p.evaluate(MED)
                cifra = m[0]
                b.ok("%s · %d px · %s: la cifra va en un solo renglón y dentro de su recuadro" % (et, ancho, cifra["t"].replace("\xa0", " ")), cifra["renglones"] == 1 and cifra["dentro"] and cifra["f"] >= 10 and not p.errs, cifra)
                b.ok("%s · %d px: los otros datos (días a la semana) también caben" % (et, ancho), all(x["dentro"] for x in m), m)
                p.context.close()
        p = abrir(b, armar(layout=layout, services=[{"id": "a", "n": "Servicio", "p": 35000, "d": 60}]), ancho=1280, alto=800, movil=False)
        m = p.evaluate(MED)
        b.ok("%s · compu: la cifra queda del tamaño de siempre (%d px)" % (et, tope), m[0]["f"] == tope and m[0]["renglones"] == 1, m[0])
        p.context.close()
        # un monto corto (₡35) y uno sin precio (sale la cantidad de servicios) tampoco se parten ni se salen
        for svc in ([{"id": "a", "n": "Servicio", "p": 35, "d": 60}], [{"id": "a", "n": "Cotización", "p": 0, "d": 60}, {"id": "b", "n": "Otra", "p": 0, "d": 30}]):
            p = abrir(b, armar(layout=layout, services=svc), ancho=320, alto=800)
            m = p.evaluate(MED)
            b.ok("%s · 320 px · «%s»: un renglón y dentro del recuadro" % (et, m[0]["t"].replace("\xa0", " ")), m[0]["renglones"] == 1 and m[0]["dentro"], m[0])
            p.context.close()
        css = open(os.path.join(RAIZ, "w", "index.html"), encoding="utf-8").read()
        b.ok("%s: la regla nueva va dentro de @supports (width:1cqi), para que los celulares viejos queden como antes" % et, css.count("@supports (width:1cqi){") == 2 and "strong.nw{white-space:nowrap" not in css.replace("@supports (width:1cqi){.pr-stat strong.nw{white-space:nowrap", "").replace("@supports (width:1cqi){.cl-facts strong.nw{white-space:nowrap", ""))

    # Pie «Hecho con Citaly»: cada rubro enlaza a su página /para/ (si existe); los demás, al inicio
    ESPERA = {"detailing": "detailing", "lavacar": "lavacar", "taller": "taller", "barberia": "barberia", "salon": "salon", "unas": "unas", "spa": "spa",
              "salud": "consultorio", "tatuajes": "tatuajes", "mascotas": "mascotas"}
    for tipo, carpeta in ESPERA.items():
        p = abrir(b, armar(type=tipo))
        h = p.evaluate("()=>hechoCon()")
        b.ok("Pie de %s: enlaza a /para/%s/ con el origen y esa página existe" % (tipo, carpeta), ('href="/para/%s/?desde=prueba"' % carpeta) in h and os.path.exists(os.path.join(RAIZ, "para", carpeta, "index.html")), h[:120])
        p.context.close()
    for tipo in ("refri", "otro", "autos", "inventado", "constructor", "__proto__", "toString", ""):
        p = abrir(b, armar(type=tipo))
        h = p.evaluate("()=>hechoCon()")
        b.ok("Pie de tipo %r: enlace simple al inicio, sin texto raro" % tipo, 'href="/?desde=prueba"' in h and "function" not in h and "/para/" not in h and not p.errs, h[:120])
        p.context.close()
