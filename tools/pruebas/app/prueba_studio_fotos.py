"""Las fotos del equipo en el editor de Studio: se suben solo al publicar, sin el campo «i» (no son trabajos), pesan poco, no queda
ninguna botada, y la de quien sale del equipo se borra. El quita-fondos es de mentira (ver ayuda): aquí se prueba lo que lo rodea."""
from ayuda_studio_editor import *

FOTOS = "pub/prueba/fotos/"


def hay_foto(p, i=0, ms=6000):
    try:
        p.wait_for_function("()=>!!document.getElementById('stuEd').shadowRoot.querySelector('#cFoto img,#cFoto canvas')", timeout=ms); p.wait_for_timeout(350); return True
    except Exception:
        return False


with Banco() as b:
    d, u = barberia(); p = abrir_app(b, d, u, espera=1500, sin_sw=True); quitafondos(p); abre_editor(p)
    sube(p, 0); b.ok("Al poner la foto se ve en la ficha", hay_foto(p)); b.ok("…y en la vista previa", visto(p, "!!r.querySelector('.st img')"))
    b.ok("Todavía no se subió nada", not b.escrituras(p, FOTOS))
    p.evaluate("()=>{var z=document.getElementById('stuEd').shadowRoot.getElementById('cZoom');z.value=1.4;z.dispatchEvent(new Event('input',{bubbles:true}))}"); p.wait_for_timeout(700)
    b.ok("Acercar la foto la vuelve a armar", hay_foto(p)); publica(p)
    W = b.escrituras(p); fw = [x for x in W if x[1].startswith(FOTOS)]; s, _ = guardado(b, p); fid = s["eq"]["0"]["foto"]
    b.ok("Al publicar sube solo la foto final, no las de los ajustes", len(fw) == 1 and fw[0][0] == "set" and fw[0][1] == FOTOS + fid, [x[:2] for x in fw])
    b.ok("Va sin el campo «i»: no sale en la galería de trabajos", list(fw[0][2]) == ["img"], list(fw[0][2])); img = fw[0][2]["img"]
    b.ok("Sin fondo va en webp y pesa poco", img.startswith("data:image/webp;base64,") and len(img) < 560000 and "marco" not in s["eq"]["0"], [img[:30], len(img), s["eq"]])
    b.ok("La foto se sube antes de guardar el diseño", W.index(fw[0]) < max(i for i, x in enumerate(W) if x[1] == "biz/U1"))
    pub = ultima(b, p, "pub/prueba", "web")

    # otra foto en su lugar: la vieja se borra, después de guardar
    p.click(E + '.ptab [data-t="equipo"]'); p.click(E + '.pe[data-k="0"]'); sube(p, 0, dibujo(500, 900)); p.wait_for_timeout(1500); n = len(b.escrituras(p)); publica(p)
    W = b.escrituras(p)[n:]; s2, _ = guardado(b, p); b.ok("Cambiar la foto borra la anterior, ya guardada la nueva", [x[0] for x in W if x[1].startswith(FOTOS)] == ["set", "delete"] and W[-1][1] == FOTOS + fid and s2["eq"]["0"]["foto"] != fid, [x[:2] for x in W])
    # sin foto
    p.click(E + '.ptab [data-t="equipo"]'); p.click(E + '.pe[data-k="0"]'); p.click(E + "#cSin"); p.wait_for_timeout(400); n = len(b.escrituras(p)); publica(p); W = b.escrituras(p)[n:]
    b.ok("«Sin foto» la quita y la borra", ["delete", FOTOS + s2["eq"]["0"]["foto"], None] in W and "foto" not in guardado(b, p)[0]["eq"].get("0", {}), [x[:2] for x in W])

    # el fondo no se pudo quitar: va con su fondo
    p.unroute("**/app/studio/recorte.js*"); p.click(E + "#sale"); p.wait_for_function("()=>!StudioEd.abierto"); p.wait_for_timeout(300); quitafondos(p, True); abre_editor(p); sube(p, 1); hay_foto(p); av = aviso(p); publica(p); s, _ = guardado(b, p)
    b.ok("Si no se puede quitar el fondo, queda con su fondo y lo dice", s["eq"]["1"].get("marco") is True and "con su fondo" in av, [s["eq"], av])
    # algo que no es una foto
    p.click(E + '.ptab [data-t="equipo"]'); p.click(E + '.pe[data-k="2"]'); sube(p, 2, b"esto no es una imagen"); p.wait_for_timeout(600); b.ok("Un archivo que no es foto: avisa y sigue", "No pude abrir" in aviso(p) and p.query_selector(E + "#cArch"), aviso(p))
    b.ok("Sin errores", not p.errs, p.errs); p.context.close()

    # ---------- la foto se ve en la página de verdad ----------
    q = b.abrir("/r/?n=prueba", {**d, "pub/prueba": pub, FOTOS + fid: {"img": img}}, espera=300); q.wait_for_function("()=>window.CitalyStudio&&CitalyStudio.abierto", timeout=15000); b.ok("La foto publicada sale en la página de reservas", esperar(q, "()=>{var i=document.getElementById('cstudio').shadowRoot.querySelector('.pole img');return !!i&&i.naturalWidth>100}", 8000)); q.context.close()

    # ---------- fallos al publicar ----------
    d, u = barberia(); p = abrir_app(b, d, u, espera=1500, sin_sw=True); quitafondos(p); abre_editor(p); sube(p, 0); hay_foto(p); n = len(b.escrituras(p))
    p.evaluate("()=>window.__DENY.push('pub/prueba/fotos')"); p.click(E + "#pub"); p.wait_for_timeout(900)
    b.ok("Si la foto no sube, no se guarda nada y lo dice", len(b.escrituras(p)) == n and "No se pudo publicar" in aviso(p) and boton_pub(p) == ["Publicar", False], [b.escrituras(p)[n:], aviso(p), boton_pub(p)])
    p.evaluate("()=>{window.__DENY.length=0;window.__DENY.push('biz/U1')}"); p.click(E + "#pub"); p.wait_for_timeout(900)
    b.ok("Si el negocio no se guarda, la app no cree que sí", not p.evaluate("()=>!!(B.web&&B.web.studio)") and boton_pub(p) == ["Publicar", False], boton_pub(p))
    p.evaluate("()=>{window.__DENY.length=0}"); publica(p); fw = [x for x in b.escrituras(p, FOTOS)]; b.ok("Al volver a intentar sale bien y la foto no se sube dos veces", len(fw) == 1 and guardado(b, p)[0]["eq"]["0"]["foto"] in fw[0][1], [x[:2] for x in fw]); p.context.close()

    # ---------- quien sale del equipo se lleva su foto ----------
    st = {"v": 1, "on": True, "tema": "cuadros", "pal": "vitral", "eq": {"0": {"at": 11, "foto": "s0_a"}, "1": {"at": 22, "foto": "s1_a", "x": "Barba"}, "2": {"at": 33, "foto": "s2_a"}}}
    d, u = barberia(st, {"s0_a": PIXEL, "s1_a": PIXEL, "s2_a": PIXEL}); p = abrir_app(b, d, u, espera=1500); p.evaluate("()=>openSet('quien')"); p.wait_for_timeout(200); p.click('#qL [data-rm="1"]'); p.click('#qL [data-off][data-i="1"]'); p.click('#qAdd'); p.fill('#qL [data-k="n"] >> nth=2', "Marta"); p.click("#qS"); p.wait_for_timeout(500)
    s, sp = guardado(b, p); W = b.escrituras(p, FOTOS); b.ok("Al quitar a alguien se quita de Studio y se borra su foto; al que se pausa no", s == sp and sorted(s["eq"]) == ["0", "2"] and [x[:2] for x in W] == [["delete", FOTOS + "s1_a"]], [s, W])
    b.ok("La persona nueva no hereda nada del que salió", all(str(x["k"]) not in s["eq"] for x in ultima(b, p, "biz/U1", "pros")["pros"] if x["n"] == "Marta")); p.context.close()
    d, u = barberia(); p = abrir_app(b, d, u, espera=1200); p.evaluate("()=>openSet('quien')"); p.wait_for_timeout(200); p.click('#qL [data-rm="1"]'); p.click("#qS"); p.wait_for_timeout(400)
    b.ok("Sin Studio, guardar el equipo escribe lo mismo de siempre", "web" not in [x for x in b.escrituras(p, "biz/U1") if x[2] and "pros" in x[2]][-1][2] and not b.escrituras(p, FOTOS))
