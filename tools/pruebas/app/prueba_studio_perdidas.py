"""El editor de Studio cuando algo falla a medias: nada de lo que hizo el dueño se pierde y la app nunca queda distinta de la página.
Borrador viejo, copias que no se pudieron leer, aparato sin espacio, guardado que tarda más de 30 segundos y fotos que no bajan."""
from ayuda_studio_editor import *

ST = {"v": 1, "on": True, "tema": "cuadros", "pal": "vitral", "eq": {"0": {"at": 11, "foto": "s0_a"}}}
EL = "document.getElementById('stuEd').shadowRoot"
COPIAS = """()=>new Promise(ok=>{var r=indexedDB.open('citaly_studio',1);r.onsuccess=()=>{var d=r.result,s=d.transaction('d').objectStore('d'),q=s.getAllKeys(),v=s.getAll();v.onsuccess=()=>{d.close();ok(q.result.map((k,i)=>[k.split(':')[0],v.result[i].n||'',v.result[i].w.tema]).sort())}}})"""
RAPIDO = "(function(){var s=window.setTimeout;window.setTimeout=function(f,t){return s.call(window,f,window.__RAP&&t>=25000&&t<40000?300:window.__T8&&t===8000?0:t)}})();"
NO_LEE = "()=>{var g=IDBObjectStore.prototype.get;window.__MAL=1;IDBObjectStore.prototype.get=function(k){if(window.__MAL&&String(k).indexOf('d:')===0)throw new Error('no se pudo leer');return g.apply(this,arguments)}}"
CUELGA = "()=>{window.__RAP=1;window.__SUELTA=[];var o=db.batch;window.__ob=o;db.batch=function(){var x=o.apply(db,arguments),c=x.commit;x.commit=function(){return new Promise(function(ok,no){window.__SUELTA.push(function(si){if(si===false)no(new Error('permission-denied'));else c.call(x).then(ok,no)})})};return x}}"
LIBRE = "()=>{db.batch=window.__ob;window.__RAP=0}"
TRES = "()=>[(window.__DB['biz/U1'].web.studio||{}),(window.__DB['pub/prueba'].web.studio||{}),(B.web.studio||{})].map(function(s){return [s.tema,s.on]})"


def sale(p):
    p.click(E + "#sale"); p.wait_for_function("()=>!StudioEd.abierto"); p.wait_for_timeout(350)


def reabre(p):
    p.evaluate("()=>{openSet('stu')}"); p.wait_for_function("()=>window.StudioEd&&StudioEd.abierto", timeout=9000); p.wait_for_timeout(450)


def recarga(p):
    p.reload(); p.wait_for_function("()=>typeof B!=='undefined'&&!!B&&!!SUB", timeout=8000); p.wait_for_timeout(500)


def copia(p, n):
    tab(p, "borr"); p.wait_for_selector(E + "#bGua"); p.fill(E + "#bNom", n); p.click(E + "#bGua"); p.wait_for_timeout(350)


with Banco() as b:
    # ---------- borrador viejo ----------
    otro = dict(ST, tema="tarjetas"); d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True); abre_editor(p); p.click(E + '.tm[data-t="franjas"]'); p.wait_for_timeout(300); sale(p)
    pon = lambda s: (p.evaluate("(s)=>{var w={web:{studio:s}};return Promise.all([db.doc('biz/'+BID).update(w),db.doc('pub/prueba').update(w)])}", s), p.wait_for_timeout(300)); pon(otro); reabre(p)
    b.ok("Pregunta con cuál seguir", "borrador viejo" in pregunta(p)); p.keyboard.press("Escape"); p.wait_for_timeout(500); espera_vista(p); b.ok("Escape no bota el borrador: sigue con él y lo dice", llega(p, "franjas") and "Deshacer" in aviso(p), [tema_visto(p), aviso(p)]); p.click(E + "#des"); p.wait_for_timeout(400); b.ok("…y Deshacer lleva a lo publicado", llega(p, "tarjetas"), tema_visto(p)); p.click(E + "#reh"); p.wait_for_timeout(500); sale(p)
    pon(dict(ST, tema="abanico")); reabre(p); p.mouse.click(5, 5) if pregunta(p) else None; p.wait_for_timeout(400); b.ok("Tocar afuera tampoco", pregunta(p) == "" and llega(p, "franjas"), [pregunta(p), tema_visto(p)]); p.wait_for_timeout(500); sale(p)
    pon(otro); reabre(p); p.go_back(); p.wait_for_timeout(500); b.ok("Atrás cierra y el borrador sigue guardado", not abierto(p) and ["d", "", "franjas"] in p.evaluate(COPIAS), p.evaluate(COPIAS)); reabre(p); responde(p, "pub"); p.wait_for_timeout(500)
    K = p.evaluate(COPIAS); b.ok("«Con lo publicado» deja el borrador entre las copias, no lo borra", llega(p, "tarjetas") and len(K) == 1 and K[0][0] == "c" and K[0][1].startswith("Borrador del") and K[0][2] == "franjas" and "Guardados" in aviso(p), [K, aviso(p)]); sale(p)

    # quitar a alguien del equipo no es «otro diseño»
    reabre(p); p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(300); sale(p); p.evaluate("()=>openSet('quien')"); p.wait_for_timeout(300); p.click('#qL [data-rm="0"]'); p.click("#qS"); p.wait_for_timeout(600); reabre(p); espera_vista(p)
    b.ok("Si sale alguien del equipo, el borrador sigue sin preguntar", pregunta(p) == "" and llega(p, "espejos"), [pregunta(p), tema_visto(p)]); b.ok("Sin errores", not p.errs, p.errs); p.context.close()

    # ---------- copias que no se pudieron leer ----------
    d, u = barberia(); p = abrir_app(b, d, u, espera=1200, sin_sw=True); abre_editor(p); [copia(p, n) for n in ("Uno", "Dos", "Tres")]; sale(p); recarga(p); abre_editor(p)
    p.evaluate("()=>{var g=IDBObjectStore.prototype.getAll,una=1;IDBObjectStore.prototype.getAll=function(){if(una){una=0;throw new Error('falla pasajera')}return g.apply(this,arguments)}}"); tab(p, "borr"); p.wait_for_selector(E + "#bLee")
    b.ok("Si no se pudieron leer las copias lo dice, y no deja guardar encima", "No se borró nada" in p.inner_text(E + "#pcu") and p.query_selector(E + "#bGua") is None); p.click(E + "#bLee"); p.wait_for_selector(E + ".bo"); b.ok("«Intentar otra vez» las trae", p.evaluate("()=>[...%s.querySelectorAll('.bo>.mi+div b')].map(x=>x.textContent)" % EL) == ["Tres", "Dos", "Uno"]); copia(p, "Cuatro"); b.ok("Guardar otra conserva las de antes", len([x for x in p.evaluate(COPIAS) if x[0] == "c"]) == 4, p.evaluate(COPIAS))
    # un borrador que no se pudo leer al abrir se aparta antes de guardar encima
    tab(p, "tema"); p.click(E + '.tm[data-t="franjas"]'); p.wait_for_timeout(600); sale(p); recarga(p); p.evaluate("()=>{var g=IDBObjectStore.prototype.get,una=1;IDBObjectStore.prototype.get=function(){if(una){una=0;throw new Error('falla pasajera')}return g.apply(this,arguments)}}"); reabre(p); b.ok("Borrador que no se pudo leer: avisa", "No se pudo leer el borrador" in aviso(p), aviso(p))
    p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(900); K = p.evaluate(COPIAS); b.ok("…y al guardar uno nuevo, el de antes pasa a las copias", ["d", "", "espejos"] in K and [x for x in K if x[0] == "c" and x[1].startswith("Borrador del") and x[2] == "franjas"], K)

    p.context.close()
    # …aunque la lectura falle varias veces y el dueño cierre y vuelva a abrir, que es lo que pide el aviso
    d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True, antes=RAPIDO); abre_editor(p); p.click(E + '.tm[data-t="franjas"]'); p.wait_for_timeout(600); sale(p); recarga(p); p.evaluate(NO_LEE); reabre(p); p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(650); sale(p); p.evaluate("()=>{window.__MAL=0}"); reabre(p)
    p.click(E + '.tm[data-t="tarjetas"]'); p.wait_for_timeout(800); K = p.evaluate(COPIAS); b.ok("Fallar, cerrar, abrir y editar tampoco pierde el de antes", ["d", "", "tarjetas"] in K and [x for x in K if x[0] == "c" and x[2] == "franjas"], K); sale(p); recarga(p)
    p.evaluate(NO_LEE); reabre(p); p.evaluate("()=>{window.__MAL=0;window.__T8=1}")
    for t in ("espejos", "abanico", "franjas", "cuadros", "espejos"): p.click(E + '.tm[data-t="%s"]' % t); p.wait_for_timeout(600)
    p.evaluate("()=>{window.__T8=0}"); K = p.evaluate(COPIAS); b.ok("En un aparato lento no se llena de copias iguales", len([x for x in K if x[0] == "c" and x[2] == "tarjetas"]) == 1, K); b.ok("Sin errores", not p.errs, p.errs); p.context.close()

    # ---------- sin espacio ----------
    d, u = barberia(); p = abrir_app(b, d, u, espera=1200, sin_sw=True); abre_editor(p); p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(600)
    p.evaluate("()=>{window.__put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new DOMException('lleno','QuotaExceededError')}}"); p.click(E + '.tm[data-t="cuadros"]'); p.wait_for_timeout(700); sale(p); t = p.inner_text("#toast"); b.ok("Sin espacio, al salir dice la verdad", "No se pudo guardar tu borrador" in t, t)
    reabre(p); espera_vista(p); b.ok("…y al reabrir está lo último, no lo viejo del disco", llega(p, "cuadros"), tema_visto(p)); b.ok("Sin errores", not p.errs, p.errs); p.context.close()

    # ---------- el guardado tarda más de 30 segundos ----------
    d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True, antes=RAPIDO); abre_editor(p); p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(300); p.evaluate(CUELGA); p.click(E + "#pub"); p.wait_for_timeout(900)
    b.ok("Si no hay respuesta en 30 s, dice que no se pudo confirmar y deja intentar otra vez", "No pudimos confirmar" in aviso(p) and boton_pub(p) == ["Publicar", False], [aviso(p), boton_pub(p)]); p.evaluate(LIBRE); p.evaluate("()=>window.__SUELTA.forEach(f=>f())"); p.wait_for_timeout(500); T3 = p.evaluate(TRES)
    b.ok("Cuando llega tarde, app y página quedan iguales y lo dice", T3 == [["espejos", True]] * 3 and boton_pub(p) == ["Publicado", True] and "ya quedó" in aviso(p), [T3, boton_pub(p), aviso(p)]); sale(p); p.evaluate("()=>saveBiz({promo:'2x1'})"); p.wait_for_timeout(300); b.ok("Guardar otra cosa después no devuelve el diseño viejo", p.evaluate(TRES) == [["espejos", True]] * 3, p.evaluate(TRES)); reabre(p); b.ok("…y al volver no pregunta nada", pregunta(p) == "" and boton_pub(p) == ["Publicado", True], [pregunta(p), boton_pub(p)])
    p.click(E + '.tm[data-t="franjas"]'); p.wait_for_timeout(300); p.evaluate(CUELGA); p.click(E + "#pub"); p.wait_for_timeout(900); p.evaluate(LIBRE); p.evaluate("()=>window.__SUELTA.forEach(f=>f(false))"); p.wait_for_timeout(500)
    b.ok("Si al final lo rechazan, vuelve a lo de antes y el borrador sigue", p.evaluate(TRES) == [["espejos", True]] * 3 and boton_pub(p) == ["Publicar", False] and llega(p, "franjas"), [p.evaluate(TRES), boton_pub(p), tema_visto(p)]); publica(p); b.ok("…y se puede publicar", p.evaluate(TRES) == [["franjas", True]] * 3, p.evaluate(TRES))
    tab(p, "borr"); p.wait_for_selector(E + "#bApa"); p.evaluate(CUELGA); p.click(E + "#bApa"); responde(p, "si"); p.wait_for_timeout(900); b.ok("Quitar Studio sin respuesta: lo dice y deja repetir", "No pudimos confirmar que se quitó" in aviso(p) and p.query_selector(E + "#bApa") is not None, aviso(p)); p.evaluate(LIBRE); p.evaluate("()=>window.__SUELTA.forEach(f=>f())"); p.wait_for_timeout(400); sale(p); p.evaluate("()=>saveBiz({promo:'3x2'})"); p.wait_for_timeout(300)
    b.ok("…y guardar otra cosa después no lo vuelve a encender", [x[1] for x in p.evaluate(TRES)] == [False] * 3, p.evaluate(TRES)); b.ok("Sin errores", not p.errs, p.errs); p.context.close()

    # ---------- fotos que no bajan ----------
    d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True, negar=["pub/prueba/fotos"]); abre_editor(p); a = aviso(p); b.ok("Si una foto no baja al abrir, dice de quién es", "Carlos" in a and "Tus clientes sí la ven" in a, a); p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(300); p.evaluate("()=>{window.__DENY.length=0}")
    p.evaluate("(s)=>{var w={web:{studio:s}};return Promise.all([db.doc('biz/'+BID).update(w),db.doc('pub/prueba').update(w),db.doc('pub/prueba/fotos/s0_a').delete()])}", dict(ST, tema="tarjetas", eq={})); p.wait_for_timeout(300); p.click(E + "#pub"); p.wait_for_timeout(250); responde(p, "si"); p.wait_for_timeout(400)
    b.ok("Si otro aparato la borró, dice de quién era y ofrece publicar sin ella", "Falta una foto" in pregunta(p) and "Carlos" in pregunta(p), pregunta(p)); responde(p, "si"); p.wait_for_function("()=>/reservar/.test(%s.getElementById('dlg').innerText)" % EL, timeout=5000); s, _ = guardado(b, p); b.ok("…y publica", s["tema"] == "espejos" and "foto" not in s["eq"].get("0", {}), s); p.context.close()
    d, u = barberia(ST); p = abrir_app(b, d, u, espera=1200, sin_sw=True); abre_editor(p); b.ok("Si la foto publicada ya no existe, pide ponerle otra", "La foto de Carlos ya no está" in aviso(p), aviso(p)); p.context.close()

    # ---------- fotos subidas que no quedaron en nada ----------
    d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True); quitafondos(p); abre_editor(p); sube(p, 2); p.wait_for_timeout(1200); p.evaluate("()=>{window.__ob=db.batch;db.batch=function(){var x=window.__ob.apply(db,arguments);x.commit=function(){return Promise.reject(new Error('no'))};return x}}"); p.click(E + "#pub"); p.wait_for_timeout(700); p.evaluate("()=>{db.batch=window.__ob}")
    F = "()=>Object.keys(window.__DB).filter(k=>k.indexOf('pub/prueba/fotos/')===0).length"; b.ok("Falló al publicar: la foto nueva ya había subido", "No se pudo publicar" in aviso(p) and p.evaluate(F) == 2, [aviso(p), p.evaluate(F)]); tab(p, "borr"); p.wait_for_selector(E + "#bPub"); p.click(E + "#bPub"); p.click(E + "#bPub"); p.wait_for_timeout(400); sale(p); b.ok("Al volver a lo publicado y salir, no queda botada en Firebase", p.evaluate(F) == 1 and p.evaluate("()=>!!window.__DB['pub/prueba/fotos/s0_a']"), p.evaluate(F)); b.ok("Sin errores de la página", not p.errs, p.errs)
