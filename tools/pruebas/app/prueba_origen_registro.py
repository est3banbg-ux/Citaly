"""El negocio nuevo guarda de dónde llegó (biz.src), 28 nov 2026.
- /app/?nuevo=1&desde=meta-barberia → biz.src = "meta-barberia". Sirve para ver en el admin qué anuncio trae negocios que pagan.
- Sin clave no se guarda el campo (los negocios nacen igual que antes). Una clave rara tampoco se guarda.
- Si el enlace solo dice la página (para-<rubro>) pero la persona llegó antes por un anuncio, manda el anuncio.
- No se publica en pub/ (es un dato interno)."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, VIGIA, html_mal

DB = "()=>JSON.parse(JSON.stringify(window.__DB))"


def registrar(b, ruta, antes=""):
    p = b.abrir(ruta, {}, None, espera=1500, antes=antes + VIGIA)
    p.evaluate("""()=>{if(!document.querySelector('#suT [aria-pressed="true"]'))document.querySelector('#suT [data-k="barberia"]').click();
      document.getElementById('suN').value='Barbería Origen';document.getElementById('suP').value='Dueña de Prueba';
      document.getElementById('suW').value='8888 7777';document.getElementById('suE').value='nuevo@prueba.test';
      document.getElementById('suK').value='secreta123';document.getElementById('suGo').click()}""")
    p.wait_for_timeout(2500)
    db = p.evaluate(DB); biz = db.get("biz/UNUEVO") or {}
    return p, biz, db.get("pub/" + biz.get("slug", "")) or {}, db


def guardado(d, dias=0):
    return "try{localStorage.setItem('citaly_desde',JSON.stringify({d:%r,t:Date.now()-%d*864e5}))}catch(e){};" % (d, dias)


with Banco() as b:
    p, biz, pub, db = registrar(b, "/app/?nuevo=1&desde=meta-barberia&tipo=barberia")
    b.ok("Con ?desde=meta-barberia el negocio nace con src=meta-barberia", biz.get("src") == "meta-barberia" and biz.get("type") == "barberia" and not p.errs and not html_mal(p), [biz.get("src"), p.errs[:2]])
    b.ok("…y no se publica en su página (pub/ no lo trae)", "src" not in pub and "meta-barberia" not in str(pub), list(pub)[:8])
    b.ok("…ni cambia nada más: nace con su prueba gratis y su página", (db.get("subs/UNUEVO") or {}).get("plan") == "trial" and bool(pub.get("name")), db.get("subs/UNUEVO"))

    p, biz, pub, db = registrar(b, "/app/?nuevo=1")
    b.ok("Sin clave: el negocio nace sin el campo src, igual que antes", biz.get("name") == "Barbería Origen" and "src" not in biz and not p.errs, [biz.get("src"), p.errs[:2]])

    p, biz, pub, db = registrar(b, "/app/?desde=tiktok-video3&nuevo=1")
    b.ok("La clave vale en cualquier posición del enlace", biz.get("src") == "tiktok-video3", biz.get("src"))

    p, biz, pub, db = registrar(b, "/app/?nuevo=1&tipo=salon", antes=guardado("meta-salon"))
    b.ok("Sin clave en el enlace pero llegó por un anuncio hace poco: queda con la del anuncio", biz.get("src") == "meta-salon" and biz.get("type") == "salon", [biz.get("src"), biz.get("type")])

    p, biz, pub, db = registrar(b, "/app/?nuevo=1&desde=para-barberia&tipo=barberia", antes=guardado("meta-barberia", 2))
    b.ok("El enlace dice la página (para-barberia) y antes llegó por un anuncio: manda el anuncio", biz.get("src") == "meta-barberia", biz.get("src"))

    p, biz, pub, db = registrar(b, "/app/?nuevo=1&desde=para-barberia&tipo=barberia")
    b.ok("El enlace dice la página y no hay anuncio: queda la página", biz.get("src") == "para-barberia", biz.get("src"))

    p, biz, pub, db = registrar(b, "/app/?nuevo=1&desde=meta-unas", antes=guardado("meta-barberia", 1))
    b.ok("Dos anuncios: manda el del enlace con el que se registra", biz.get("src") == "meta-unas", biz.get("src"))

    p, biz, pub, db = registrar(b, "/app/?nuevo=1", antes=guardado("meta-viejo", 8))
    b.ok("Un anuncio de hace más de 7 días ya no cuenta", biz.get("name") == "Barbería Origen" and "src" not in biz, biz.get("src"))

    for raro in ("%3Cscript%3E", "A", "MAYUS", "a" * 60, "-malo", "x%22%3E", "meta%20x"):
        p, biz, pub, db = registrar(b, "/app/?nuevo=1&desde=" + raro)
        b.ok("Clave rara %r: el negocio se crea y no guarda src" % raro[:20], biz.get("name") == "Barbería Origen" and "src" not in biz and not p.errs and not html_mal(p), [biz.get("src"), p.errs[:2]])
    p, biz, pub, db = registrar(b, "/app/?nuevo=1", antes="try{localStorage.setItem('citaly_desde','{mal json')}catch(e){};")
    b.ok("Con lo guardado dañado: el negocio se crea normal, sin src", biz.get("name") == "Barbería Origen" and "src" not in biz and not p.errs, [biz.get("src"), p.errs[:2]])
    p, biz, pub, db = registrar(b, "/app/?nuevo=1", antes="try{localStorage.setItem('citaly_desde',JSON.stringify({d:'<b>x</b>',t:Date.now()}))}catch(e){};")
    b.ok("Con una clave rara guardada en el aparato: tampoco se guarda", biz.get("name") == "Barbería Origen" and "src" not in biz and not p.errs, [biz.get("src"), p.errs[:2]])
