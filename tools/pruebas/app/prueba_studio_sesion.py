"""El editor de Studio cuando la sesión se cierra o cambia de cuenta con él abierto (en otra pestaña): el diseño de un negocio nunca pasa a otro.
También: atrás del celular después de publicar, hojas que se abren solas y Studio encendido con el módulo apagado."""
from ayuda_studio_editor import *

ST = {"v": 1, "on": True, "tema": "cuadros", "pal": "vitral", "eq": {"0": {"at": 11, "foto": "s0_a"}}}
EL = "document.getElementById('stuEd').shadowRoot"
OTRA = "()=>{firebase.auth().createUserWithEmailAndPassword('otro@x.test','123456')}"
CAJA = """()=>new Promise(ok=>{var r=indexedDB.open('citaly_studio',1);r.onupgradeneeded=()=>r.result.createObjectStore('d');r.onsuccess=()=>{var d=r.result,s=d.transaction('d').objectStore('d'),q=s.getAllKeys(),v=s.getAll();v.onsuccess=()=>{d.close();var o={};q.result.forEach((k,i)=>o[k]=v.result[i].w);ok(o)}}})"""


def dos_negocios():
    d, u = barberia(); d2, _ = barberia(name="Salón Otro", slug="otro", type="salon")
    d["biz/UNUEVO"] = d2["biz/U1"]; d["pub/otro"] = dict(d2["pub/prueba"], biz="UNUEVO"); d["subs/UNUEVO"] = PLANES["prueba"]
    return d, u


def sale(p):
    p.click(E + "#sale"); p.wait_for_function("()=>!StudioEd.abierto"); p.wait_for_timeout(350)


with Banco() as b:
    # ---------- entra otra cuenta ----------
    d, u = dos_negocios(); p = abrir_app(b, d, u, espera=1200, sin_sw=True); quitafondos(p); abre_editor(p); tab(p, "textos"); p.fill(E + "#tLem", "Lema de la barbería"); p.wait_for_timeout(300); sube(p, 0); p.wait_for_timeout(1200)
    p.evaluate(OTRA); p.wait_for_function("()=>BID==='UNUEVO'&&!!B&&B.slug==='otro'", timeout=6000); p.wait_for_timeout(500); w = len(b.escrituras(p))
    b.ok("Si entra otra cuenta, el editor se cierra solo", not abierto(p) and p.evaluate("()=>document.getElementById('stuEd').hidden&&!document.querySelector('body>[inert]:not(#sh)')&&document.body.style.overflow!=='hidden'"))
    p.evaluate("()=>{%s.getElementById('pub').click()}" % EL); p.wait_for_timeout(500); b.ok("…y ya no puede publicar en el otro negocio", len(b.escrituras(p)) == w, b.escrituras(p)[w:])
    K = p.evaluate(CAJA); b.ok("El borrador quedó a nombre del primero, con su foto, y nada a nombre del segundo", K.get("d:U1", {}).get("lema") == "Lema de la barbería" and "foto" in K["d:U1"]["eq"].get("0", {}) and "d:UNUEVO" not in K, K)
    abre_editor(p); tab(p, "textos"); b.ok("El segundo negocio abre su propio diseño, limpio", p.input_value(E + "#tLem") == "" and p.evaluate("()=>%s.querySelector('.tit')&&StudioEd.abierto" % EL) and visto(p, "!r.querySelector('img[src^=\"data:image/webp\"]')"))
    tab(p, "borr"); p.wait_for_selector(E + "#bGua"); b.ok("…y tampoco ve copias del otro", p.query_selector(E + ".bo") is None); tab(p, "tema"); p.click(E + '.tm[data-t="franjas"]'); p.wait_for_timeout(300); publica(p)
    W = [x[1] for x in b.escrituras(p)[w:]]; b.ok("Lo que publica el segundo va solo al segundo", "pub/otro" in W and "biz/UNUEVO" in W and not [x for x in W if "prueba" in x or "U1" in x], W); b.ok("Sin errores", not p.errs, p.errs); p.context.close()

    # ---------- la otra cuenta entra a media publicación ----------
    d, u = dos_negocios(); p = abrir_app(b, d, u, espera=1200, sin_sw=True); quitafondos(p); abre_editor(p); sube(p, 0); p.wait_for_timeout(1200)
    p.evaluate("()=>{var o=db.doc;db.doc=function(x){var r=o.call(db,x);if(/fotos/.test(x)){var s=r.set;r.set=function(){var a=arguments;return new Promise(k=>setTimeout(()=>k(s.apply(r,a)),900))}}return r}}")
    p.click(E + "#pub"); p.wait_for_timeout(250); p.evaluate(OTRA); p.wait_for_function("()=>BID==='UNUEVO'&&!!B", timeout=6000); p.wait_for_timeout(1300)
    S = p.evaluate("()=>[(window.__DB['pub/otro'].web||{}).studio||null,(window.__DB['biz/UNUEVO'].web||{}).studio||null,(window.__DB['pub/prueba'].web||{}).studio||null]"); b.ok("Una publicación a medias se corta: no llega a ningún negocio", S == [None, None, None], S)
    abre_editor(p); b.ok("…y el editor abre bien para el segundo", p.evaluate("()=>!%s.getElementById('app').classList.contains('ocupa')" % EL) and boton_pub(p) == ["Publicar", False], boton_pub(p)); p.context.close()

    # ---------- la sesión solo se cierra ----------
    d, u = barberia(); p = abrir_app(b, d, u, espera=1200, sin_sw=True); abre_editor(p); p.click(E + '.tm[data-t="franjas"]'); p.evaluate("()=>{firebase.auth().signOut()}"); p.wait_for_timeout(700)
    b.ok("Si la sesión se cierra, el editor no tapa la entrada", not abierto(p) and p.evaluate("()=>document.getElementById('auth').classList.contains('on')&&!document.getElementById('auth').closest('[inert]')")); K = p.evaluate(CAJA); b.ok("…y el borrador se guardó, aunque el cambio fuera de hace un instante", K.get("d:U1", {}).get("tema") == "franjas", K); b.ok("Sin errores", not p.errs, p.errs); p.context.close()
    for cual, prep in (("bajando el editor", None), ("bajando las fotos", "()=>{var o=db.doc;db.doc=function(x){var r=o.call(db,x);if(/fotos/.test(x)){var g=r.get;r.get=function(){return new Promise(k=>setTimeout(()=>k(g.call(r)),1500))}}return r}}")):
        d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True, lento={} if prep else {"**/app/studio/editor.css*": 1200})
        if prep: p.evaluate(prep)
        p.evaluate("()=>{openSet('stu')}"); p.wait_for_timeout(700); p.evaluate("()=>{firebase.auth().signOut()}"); p.wait_for_timeout(1700)
        b.ok("Si la sesión se cierra " + cual + ", no aparece sobre la entrada", not abierto(p) and p.evaluate("()=>{var h=document.getElementById('stuEd');return (!h||h.hidden)&&!document.getElementById('auth').closest('[inert]')}") and not p.errs, p.errs); p.context.close()

    # ---------- atrás después de publicar ----------
    d, u = barberia(); p = abrir_app(b, d, u, espera=1200, sin_sw=True); abre_editor(p); publica(p, seguir=False); p.go_back(); p.wait_for_timeout(500); b.ok("Atrás en «¡Tu página ya tiene Studio!» cierra el editor", not abierto(p)); abre_editor(p)
    p.click(E + '.tm[data-t="franjas"]', timeout=3000); p.wait_for_timeout(400); b.ok("…y al volver a abrirlo todo se puede tocar", llega(p, "franjas"), tema_visto(p))

    # ---------- una hoja que se abre sola ----------
    p.evaluate("()=>{window.__h=0;whenFree(function(){window.__h=1;sheet('<h2>¡Ganaste días!</h2>')})}"); p.wait_for_timeout(1200); b.ok("Una hoja automática espera a que se cierre el editor", p.evaluate("()=>window.__h") == 0); sale(p); p.wait_for_function("()=>window.__h===1", timeout=4000); b.ok("…y sale después", "Ganaste" in texto_hoja(p)); b.ok("Sin errores", not p.errs, p.errs); p.context.close()

    # ---------- módulo apagado con Studio publicado ----------
    d, u = barberia(ST, {"s0_a": PIXEL}, mods={}); p = abrir_app(b, d, u, espera=1200, sin_sw=True); p.evaluate("()=>{C.studio.abierto=false;render()}"); f = fila(p); b.ok("Con el módulo apagado y Studio puesto, la fila sigue para poder quitarlo", not f["oculta"] and "quitar" in f["texto"].lower(), f)
    p.evaluate("()=>openSet('stu')"); p.wait_for_timeout(400); b.ok("…no abre el editor, ofrece quitarlo", not abierto(p) and p.query_selector("#stX") is not None, texto_hoja(p)); clic(p, "#stX"); p.wait_for_timeout(600); s, sp = guardado(b, p)
    b.ok("…y lo quita sin borrar el diseño", s == sp and s["on"] is False and s["tema"] == "cuadros" and s["eq"]["0"]["foto"] == "s0_a" and fila(p)["oculta"], [s, fila(p)]); b.ok("Sin errores", not p.errs, p.errs); p.context.close()
    d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True); p.evaluate("()=>{C.studio.on=false;stuRow()}"); a = fila(p)["oculta"]; p.evaluate("()=>{openSet('stu')}"); p.wait_for_timeout(300); b.ok("Con el apagado general la fila se esconde: la página ya no lo muestra y no hay nada que quitar", a and not abierto(p) and p.query_selector("#stX") is None, a)
