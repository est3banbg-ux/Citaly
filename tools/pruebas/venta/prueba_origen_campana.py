"""De dónde llega cada negocio (campañas), 28 nov 2026.
- El enlace de un anuncio trae ?desde=<clave> (p. ej. /para/barberia/?desde=meta-barberia). La página lo guarda 7 días en
  el aparato y lo pone en todos los botones de registro, sin perder el rubro (&tipo=).
- Sin clave, un clic de Facebook, TikTok o Google se reconoce por su marca (fbclid, ttclid, gclid).
- Una clave rara no se usa ni da errores. Sin nada, las páginas /para/ siguen diciendo de qué página vino (para-<rubro>).
- Las páginas /para/ traen el píxel de Meta: PageView al abrir y «Lead» al tocar un botón de registro."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco

CTAS = "()=>[...document.querySelectorAll('a[href*=\"app/?nuevo=1\"]')].map(a=>a.getAttribute('href'))"
GUARDADO = "()=>{try{return JSON.parse(localStorage.getItem('citaly_desde')||'null')}catch(e){return 'roto'}}"
LIMPIA = "()=>{try{localStorage.removeItem('citaly_desde')}catch(e){}}"


def toca(p):
    """Toca el primer botón de registro sin salir de la página y devuelve su enlace ya armado."""
    return p.evaluate("""()=>{const a=document.querySelector('a[href*="app/?nuevo=1"]');a.addEventListener('click',e=>e.preventDefault());a.click();return a.getAttribute('href')}""")


with Banco() as b:
    # 1) Página de venta con la clave del anuncio
    p = b.abrir("/?desde=meta-general", espera=2200)
    c = p.evaluate(CTAS)
    b.ok("Venta con ?desde=meta-general: todos los botones de registro la llevan", len(c) >= 5 and all("nuevo=1&desde=meta-general" in h and h.count("desde=") == 1 for h in c), c[:3])
    g = p.evaluate(GUARDADO)
    b.ok("…y queda guardada en el aparato (solo la clave y la fecha)", isinstance(g, dict) and sorted(g) == ["d", "t"] and g["d"] == "meta-general", g)
    p.evaluate("()=>document.querySelector('#rub1 .chip[data-rb=\"barberia\"]').click()"); p.wait_for_timeout(500)
    h = toca(p)
    b.ok("Al elegir un rubro el botón lleva las dos cosas: origen y rubro", h.endswith("&tipo=barberia") and "desde=meta-general" in h and h.count("desde=") == 1 and h.count("tipo=") == 1, h)
    c = p.evaluate(CTAS)
    b.ok("…también los botones de los planes, que se vuelven a pintar", all("desde=meta-general" in x and x.count("tipo=") == 1 for x in c), [x for x in c if "desde=meta-general" not in x][:3])
    b.ok("Sin errores de JS", not p.errs, p.errs[:2])

    # 2) Se acuerda dentro de 7 días y lo olvida después
    p.goto(b.base + "/para/salon/"); p.wait_for_timeout(1500)
    c = p.evaluate(CTAS)
    b.ok("Otra página sin clave, minutos después: sigue contando para el anuncio y conserva el rubro", len(c) >= 4 and all(h == "/app/?nuevo=1&desde=meta-general&tipo=salon" for h in c), c[:3])
    p.evaluate("()=>localStorage.setItem('citaly_desde',JSON.stringify({d:'meta-general',t:Date.now()-8*864e5}))")
    p.goto(b.base + "/para/salon/"); p.wait_for_timeout(1500)
    c = p.evaluate(CTAS)
    b.ok("Pasados 7 días ya no cuenta: vuelve a decir de qué página vino", all(h == "/app/?nuevo=1&desde=para-salon&tipo=salon" for h in c), c[:3])

    # 3) Página de un rubro con la clave del anuncio (Meta le pega su fbclid)
    p = b.abrir("/para/barberia/?desde=meta-barberia&fbclid=IwAR0abc123", espera=1800)
    c = p.evaluate(CTAS)
    b.ok("/para/barberia/ con ?desde=meta-barberia: los botones cambian «para-barberia» por la del anuncio", len(c) >= 4 and all(h == "/app/?nuevo=1&desde=meta-barberia&tipo=barberia" for h in c), c[:3])
    b.ok("Sin errores de JS en /para/", not p.errs, p.errs[:2])
    p = b.abrir("/para/barberia/", espera=1500)
    c = p.evaluate(CTAS)
    b.ok("/para/barberia/ sin nada: igual que antes (para-barberia)", all(h == "/app/?nuevo=1&desde=para-barberia&tipo=barberia" for h in c) and p.evaluate(GUARDADO) is None, c[:3])
    p = b.abrir("/para/?desde=tiktok-video3", espera=1500)
    c = p.evaluate(CTAS)
    b.ok("El índice /para/ también lo pasa", len(c) >= 1 and all("desde=tiktok-video3" in h and h.count("desde=") == 1 for h in c), c[:3])

    # 4) Sin clave: se reconoce por la marca del clic
    for q, esperado in (("fbclid=IwAR0xyz", "facebook"), ("ttclid=E.C.P.abc", "tiktok"), ("gclid=Cj0abc", "google"), ("utm_source=x&fbclid=1", "facebook")):
        p = b.abrir("/?" + q, espera=1800)
        c = p.evaluate(CTAS)
        b.ok("Clic con %s: queda como «%s»" % (q.split("=")[0] if "&" not in q else q, esperado), len(c) >= 5 and all("desde=" + esperado in h for h in c), c[:2])

    p = b.abrir("/?desde=meta-salon", espera=1500)
    p.goto(b.base + "/para/salon/?fbclid=IwAR0compartido"); p.wait_for_timeout(1500)
    c = p.evaluate(CTAS)
    b.ok("Llegó por un anuncio y después abre un link compartido en Facebook: sigue contando el anuncio", all(h == "/app/?nuevo=1&desde=meta-salon&tipo=salon" for h in c) and p.evaluate(GUARDADO)["d"] == "meta-salon", [c[:2], p.evaluate(GUARDADO)])
    p.goto(b.base + "/?desde=tiktok-video3&fbclid=x"); p.wait_for_timeout(1500)
    b.ok("Una clave nueva en el enlace sí reemplaza a la guardada", p.evaluate(GUARDADO)["d"] == "tiktok-video3" and all("desde=tiktok-video3" in h for h in p.evaluate(CTAS)), p.evaluate(GUARDADO))

    # 5) Claves raras: no se usan
    for raro in ("%3Cscript%3Ealert(1)%3C/script%3E", "A", "MAYUS", "a" * 60, "-malo", "x%22onclick%3D1", "", "meta%20barberia"):
        p = b.abrir("/?desde=" + raro, espera=1800)
        c = p.evaluate(CTAS)
        b.ok("Clave rara %r: no se usa, no se guarda y no da error" % raro[:24], all("desde=" not in h for h in c) and p.evaluate(GUARDADO) is None and not p.errs, [c[:2], p.errs[:2]])
    p = b.abrir("/", espera=1500)
    p.evaluate("()=>localStorage.setItem('citaly_desde','{mal json')")
    p.goto(b.base + "/"); p.wait_for_timeout(1500)
    b.ok("Si lo guardado está dañado, la página abre normal", not p.errs and all("desde=" not in h for h in p.evaluate(CTAS)), p.errs[:2])
    p.evaluate("()=>localStorage.setItem('citaly_desde',JSON.stringify({d:'<img src=x onerror=alert(1)>',t:Date.now()}))")
    p.goto(b.base + "/"); p.wait_for_timeout(1500)
    b.ok("Si alguien guardó una clave rara en el aparato, tampoco se usa", not p.errs and all("desde=" not in h for h in p.evaluate(CTAS)) and p.evaluate("()=>!document.querySelector('img[src=x]')"), p.evaluate(CTAS)[:2])

    # 6) Sin nada: la página de venta queda igual que siempre
    p = b.abrir("/", espera=2000)
    c = p.evaluate(CTAS)
    b.ok("Venta sin clave: botones sin origen, igual que antes", len(c) >= 5 and all(h in ("app/?nuevo=1", "/app/?nuevo=1") for h in c) and p.evaluate(GUARDADO) is None and not p.errs, c[:3])

    # 7) Píxel de Meta en las páginas por rubro
    for ruta in ("/para/", "/para/barberia/", "/para/detailing/", "/para/mascotas/", "/para/consultorio/"):
        p = b.abrir(ruta, espera=1500)
        cola = p.evaluate("()=>window.fbq&&window.fbq.queue?[].map.call(window.fbq.queue,a=>[].slice.call(a)):null")
        b.ok("%s: trae el píxel (init + PageView)" % ruta, cola is not None and ["init", "1670659898178288"] in cola and ["track", "PageView"] in cola, cola)
        if ruta != "/para/":
            toca(p)
            cola = p.evaluate("()=>[].map.call(window.fbq.queue,a=>[].slice.call(a))")
            b.ok("%s: tocar «Probar gratis» manda «Lead»" % ruta, any(x[:2] == ["track", "Lead"] for x in cola), cola[-2:])
    ids = set()
    raiz = os.path.join(os.path.dirname(__file__), "..", "..", "..")
    import re
    for carpeta, _, archivos in os.walk(os.path.join(raiz, "para")):
        for a in archivos:
            if a == "index.html":
                t = open(os.path.join(carpeta, a), encoding="utf-8").read()
                ids.add((len(re.findall(r"fbq\('init','(\d+)'\)", t)), tuple(sorted(set(re.findall(r"fbq\('init','(\d+)'\)", t))))))
    venta = re.findall(r"fbq\('init','(\d+)'\)", open(os.path.join(raiz, "index.html"), encoding="utf-8").read())
    b.ok("Las 13 páginas /para/ traen UN píxel cada una, el mismo de la página de venta", ids == {(1, (venta[0],))}, ids)
