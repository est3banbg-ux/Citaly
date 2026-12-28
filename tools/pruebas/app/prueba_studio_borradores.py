"""Borradores del editor de Studio: viven en el aparato y vuelven al abrir, copias con nombre, dos aparatos editando a la vez,
«volver a lo publicado» y quitar Studio sin perder el diseño."""
from ayuda_studio_editor import *

ST = {"v": 1, "on": True, "tema": "cuadros", "pal": "vitral", "eq": {"0": {"at": 11, "foto": "s0_a"}}}
EL = "document.getElementById('stuEd').shadowRoot"


def sale(p):
    p.click(E + "#sale"); p.wait_for_function("()=>!StudioEd.abierto"); p.wait_for_timeout(350)


def recarga(p):
    p.reload(); p.wait_for_function("()=>typeof B!=='undefined'&&!!B&&!!SUB", timeout=8000); p.wait_for_timeout(500)


with Banco() as b:
    d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1500, sin_sw=True); quitafondos(p); abre_editor(p)
    b.ok("Abre con lo publicado, con su foto, y no hay nada que publicar", llega(p, "cuadros") and visto(p, "!!r.querySelector('.st img')") and boton_pub(p) == ["Publicado", True], [tema_visto(p), boton_pub(p)])
    p.click(E + '.tm[data-t="espejos"]'); sube(p, 2); p.wait_for_timeout(1500); w = len(b.escrituras(p)); sale(p); b.ok("Al salir sin publicar no se guarda nada en Firebase", len(b.escrituras(p)) == w)
    recarga(p); abre_editor(p); b.ok("Al volver otro rato, el borrador sigue, con todo y foto", llega(p, "espejos") and visto(p, "r.querySelectorAll('.st img').length") == 2 and boton_pub(p) == ["Publicar", False], [tema_visto(p), visto(p, "r.querySelectorAll('.st img').length"), boton_pub(p)])

    # copias con nombre
    tab(p, "borr"); p.wait_for_selector(E + "#bGua"); p.fill(E + "#bNom", "Navidad <b>"); p.click(E + "#bGua"); p.wait_for_selector(E + ".bo"); b.ok("Guardar una copia con nombre", p.inner_text(E + ".bo>.mi+div b") == "Navidad <b>", p.inner_text(E + ".bo>.mi+div b"))
    tab(p, "tema"); p.click(E + '.tm[data-t="franjas"]'); p.wait_for_timeout(300); tab(p, "borr"); p.wait_for_selector(E + ".bo"); p.click(E + '.bo [data-a="abre"]'); p.wait_for_timeout(500); b.ok("Abrirla la devuelve", llega(p, "espejos"), tema_visto(p))
    p.click(E + "#des"); p.wait_for_timeout(400); b.ok("…y Deshacer regresa a lo que había", llega(p, "franjas"), tema_visto(p))
    p.wait_for_selector(E + "#bPub"); p.click(E + "#bPub"); b.ok("«Volver a lo publicado» pide un segundo toque", tema_visto(p) == "franjas"); p.click(E + "#bPub"); p.wait_for_timeout(500); b.ok("…y vuelve", llega(p, "cuadros") and boton_pub(p) == ["Publicado", True], [tema_visto(p), boton_pub(p)])
    sale(p); recarga(p); abre_editor(p); b.ok("Sin cambios no queda borrador", boton_pub(p) == ["Publicado", True]); tab(p, "borr"); p.wait_for_selector(E + ".bo"); p.click(E + '.bo [data-a="borra"]'); b.ok("Borrar una copia pide un segundo toque", p.query_selector(E + ".bo") is not None); p.click(E + '.bo [data-a="borra"]'); p.wait_for_timeout(400); b.ok("…y la borra", p.query_selector(E + ".bo") is None)

    # quitar Studio
    p.click(E + "#bApa"); p.wait_for_timeout(200); b.ok("Quitar Studio pregunta primero", "página de reservas de siempre" in pregunta(p)); responde(p, "no"); w = len(b.escrituras(p)); p.click(E + "#bApa"); responde(p, "si"); p.wait_for_timeout(600); s, sp = guardado(b, p)
    b.ok("Al quitarlo queda apagado y con el diseño guardado", len(b.escrituras(p)) > w and s == sp and s["on"] is False and s["tema"] == "cuadros" and s["eq"]["0"]["foto"] == "s0_a" and not [x for x in b.escrituras(p, "pub/prueba/fotos") if x[0] == "delete"], s)
    b.ok("Se puede volver a poner", boton_pub(p) == ["Publicar", False], boton_pub(p)); pub = ultima(b, p, "pub/prueba", "web"); sale(p); b.ok("La fila ya no dice encendido", "Encendido" not in fila(p)["texto"]); b.ok("Sin errores", not p.errs, p.errs); p.context.close()
    q = b.abrir("/r/?n=prueba", {**d, "pub/prueba": pub}, espera=1200); b.ok("La página de reservas vuelve a la de siempre", not q.evaluate("()=>!!window.CitalyStudio")); q.context.close()

    # ---------- dos aparatos ----------
    d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1500, sin_sw=True); quitafondos(p); abre_editor(p); p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(300)
    otro = dict(ST, tema="tarjetas", eq={}); p.evaluate("(s)=>{var w={web:{studio:s}};return Promise.all([db.doc('biz/'+BID).update(w),db.doc('pub/prueba').update(w),db.doc('pub/prueba/fotos/s0_a').delete()])}", otro); p.wait_for_timeout(500); w = len(b.escrituras(p))
    p.click(E + "#pub"); p.wait_for_timeout(300); b.ok("Si otro aparato publicó mientras tanto, pregunta", "Tu página cambió" in pregunta(p), pregunta(p)); responde(p, "no"); b.ok("«Mejor no» no guarda nada", len(b.escrituras(p)) == w)
    p.click(E + "#pub"); p.wait_for_timeout(200); responde(p, "si"); p.wait_for_function("()=>!%s.getElementById('dlg').hidden" % EL); W = b.escrituras(p)[w:]; b.ok("«Publicar el mío» vuelve a subir la foto que el otro borró", ["set", "pub/prueba/fotos/s0_a"] in [x[:2] for x in W] and guardado(b, p)[0]["tema"] == "espejos", [x[:2] for x in W]); responde(p, "ok")
    # borrador viejo contra algo publicado después
    tab(p, "tema"); p.click(E + '.tm[data-t="franjas"]'); p.wait_for_timeout(300); sale(p); p.evaluate("(s)=>db.doc('biz/'+BID).update({web:{studio:s}})", otro); p.wait_for_timeout(300)
    p.evaluate("()=>{openSet('stu')}"); p.wait_for_function("()=>window.StudioEd&&StudioEd.abierto&&!%s.getElementById('dlg').hidden" % EL, timeout=9000); b.ok("Un borrador más viejo que lo publicado: pregunta con cuál seguir", "borrador viejo" in pregunta(p)); responde(p, "borr"); espera_vista(p); p.wait_for_timeout(300)
    b.ok("Con «Mi borrador» sigue el borrador", llega(p, "franjas"), tema_visto(p)); b.ok("Sin errores en todo el recorrido", not p.errs, p.errs)
