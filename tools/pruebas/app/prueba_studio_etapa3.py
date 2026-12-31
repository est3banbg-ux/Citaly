"""Lo que encontró la revisión de Opus de la etapa 3: quitar Studio y cambiar de cuenta, dos pestañas con el mismo borrador, la fila de
Ajustes que decía «Encendido» sin estarse viendo, y las copias que quedaban sin una foto."""
import json
from ayuda_studio_editor import *
from comun import base as BASE_

ST = {"v": 1, "on": True, "tema": "cuadros", "pal": "vitral", "eq": {"0": {"at": 11, "foto": "s0_a"}}}
COPIAS = """()=>new Promise(ok=>{var r=indexedDB.open('citaly_studio',1);r.onupgradeneeded=()=>r.result.createObjectStore('d');r.onsuccess=()=>{var d=r.result,s=d.transaction('d').objectStore('d'),q=s.getAllKeys(),v=s.getAll();v.onsuccess=()=>{d.close();ok(q.result.map((k,i)=>[k.split(':')[0],v.result[i].n||'',v.result[i].w.tema,Object.keys(v.result[i].fotos||{})]).sort())}}})"""
OTRA = "()=>{firebase.auth().createUserWithEmailAndPassword('otro@x.test','123456')}"
CUELGA = "()=>{window.__SUELTA=[];var o=db.batch;window.__ob=o;db.batch=function(){var x=o.apply(db,arguments),c=x.commit;x.commit=function(){return new Promise(function(ok,no){window.__SUELTA.push(function(si){if(si===false)no(new Error('permission-denied'));else c.call(x).then(ok,no)})})};return x}}"


def otra_pestana(b, p, datos, usuario):
    """Otra pestaña del mismo navegador: comparten los borradores."""
    q = p.context.new_page(); q.errs = []; q.on("pageerror", lambda e: q.errs.append(str(e))); local = "127.0.0.1:%d" % b.puerto
    js = "window.__DATA=%s;window.__USER=%s;window.__DENY=[];%s" % (json.dumps(datos), json.dumps(usuario), BASE_.FALSO)
    q.route("**/*", lambda r: r.continue_() if local in r.request.url else r.abort()); q.route("**/firebase-app-compat.js", lambda r: r.fulfill(body=js, content_type="text/javascript"))
    for x in ("auth", "firestore", "messaging", "storage", "functions"):
        q.route("**/firebase-%s-compat.js" % x, lambda r: r.fulfill(body="", content_type="text/javascript"))
    q.goto(b.base + "/app/"); q.wait_for_function("()=>typeof B!=='undefined'&&!!B&&!!SUB", timeout=9000); q.wait_for_timeout(400); return q


def sale(p):
    p.click(E + "#sale"); p.wait_for_function("()=>!StudioEd.abierto"); p.wait_for_timeout(350)


def borrador(p, tema):
    return any(x[0] == "d" and x[2] == tema for x in p.evaluate(COPIAS))


def personas(p):
    return p.locator("#cstudio .pole.cuadros > button.st").evaluate_all("L=>L.map(x=>x.getAttribute('aria-label').split(',')[0])")


with Banco() as b:
    # quitar Studio, cambiar de cuenta y que el guardado se rechace: el diseño del primero no puede quedar en el segundo
    d, u = barberia(ST, {"s0_a": PIXEL}, mods={}); d2, _ = barberia(name="Salón Otro", slug="otro", type="salon")
    d["biz/UNUEVO"] = d2["biz/U1"]; d["pub/otro"] = dict(d2["pub/prueba"], biz="UNUEVO"); d["subs/UNUEVO"] = PLANES["prueba"]
    p = abrir_app(b, d, u, espera=1200, sin_sw=True); p.evaluate("()=>{C.studio.abierto=false;render();openSet('stu')}"); p.wait_for_timeout(300); p.evaluate(CUELGA); p.click("#stX"); p.wait_for_timeout(200)
    p.evaluate(OTRA); p.wait_for_function("()=>BID==='UNUEVO'&&!!B&&B.slug==='otro'", timeout=6000); p.wait_for_timeout(300); p.evaluate("()=>{db.batch=window.__ob;window.__SUELTA.forEach(f=>f(false))}"); p.wait_for_timeout(300)
    r = p.evaluate("()=>(B.web||{}).studio||null"); p.evaluate("()=>saveBiz({web:Object.assign({},B.web,{cover:''})},true)"); p.wait_for_timeout(300)
    r2 = p.evaluate("()=>[(window.__DB['biz/UNUEVO'].web||{}).studio||null,(window.__DB['pub/otro'].web||{}).studio||null]"); b.ok("El diseño de un negocio no pasa a otro si se cambia de cuenta", [r] + r2 == [None] * 3, [r, r2]); p.context.close()
    # si sigue en la misma cuenta, sí vuelve a lo de antes
    d, u = barberia(ST, {"s0_a": PIXEL}, mods={}); p = abrir_app(b, d, u, espera=1200, sin_sw=True); p.evaluate("()=>{C.studio.abierto=false;render();openSet('stu')}"); p.wait_for_timeout(300); p.evaluate(CUELGA); p.click("#stX"); p.wait_for_timeout(200); p.evaluate("()=>window.__SUELTA.forEach(f=>f(false))"); p.wait_for_timeout(300)
    b.ok("En la misma cuenta, un guardado rechazado vuelve a lo de antes", p.evaluate("()=>B.web.studio.on") is True and p.is_enabled("#stX")); p.context.close()

    # dos pestañas: la que no tocó nada no borra el borrador de la otra, ni al cerrar ni al pasar por ella
    for nombre, cerrar in (("cerrar", 1), ("pasar por", 0)):
        d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True); d["subs/U1"] = PLANES["prueba"]; q = otra_pestana(b, p, d, u); abre_editor(q); p.bring_to_front(); abre_editor(p)
        p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(800); sale(p); q.bring_to_front()
        if cerrar:
            sale(q)
        else:
            q.evaluate("()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))}"); q.wait_for_timeout(500)
        b.ok(f"{nombre.capitalize()} otra pestaña sin cambios no borra el borrador", borrador(q, "espejos"), q.evaluate(COPIAS)); p.context.close()
    # y el propio sí se borra al devolverse a lo publicado
    d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True); abre_editor(p); p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(800); a = borrador(p, "espejos"); p.click(E + "#des"); p.wait_for_timeout(800); sale(p)
    b.ok("Devolverse a lo publicado sí quita el borrador propio", a and not [x for x in p.evaluate(COPIAS) if x[0] == "d"], [a, p.evaluate(COPIAS)]); p.context.close()

    # Con dos personas activas, Studio muestra solo a quienes tienen algún servicio vigente.
    # Sin ninguna elegible o con precios por vehículo, el cliente vuelve a la página clásica.
    for nombre, kw, dice, equipo, aviso_falta in (
        ("Luis solo hacía un servicio que ya no está", dict(pros=[dict(PROS[0]), dict(PROS[1], sv=["zz"])]), "Encendido", ["Carlos"], None),
        ("Nadie ofrece los servicios actuales", dict(pros=[dict(p, sv=["zz"]) for p in PROS[:2]]), "Revisá tu equipo y sus servicios", [], "#stQ"),
        ("Precio según vehículo", dict(mods={"studio": True, "vehiculo": True}, veh=[{"n": "Sedán", "x": 0}]), "vehículo", [], "#stV"),
        ("Todo en orden", {}, "Encendido", ["Carlos", "Luis", "Ana"], None),
    ):
        d, u = barberia(ST, {"s0_a": PIXEL}, **kw)
        p = abrir_app(b, d, u, espera=1200, sin_sw=True)
        p.evaluate("()=>go('ajustes')")
        p.click("#ajHub [data-g=web]")
        p.wait_for_selector("#ajPg-web.on #stuRow:visible")
        f = fila(p)
        p.evaluate("()=>saveBiz({promo:''})")
        pub = p.evaluate("()=>window.__DB['pub/prueba']")
        q = b.abrir("/r/?n=prueba", {**d, "pub/prueba": pub}, espera=2500)
        if equipo:
            q.wait_for_selector("#cstudio .pie > .cta:visible", timeout=12000)
        ve = q.evaluate("()=>!!(window.CitalyStudio&&CitalyStudio.abierto)")
        b.ok(f"{nombre}: la fila visible dice lo que ve el cliente",
             ("Encendido" in f["texto"]) == ve == bool(equipo) and dice in f["texto"] and not f["candado"], [f, ve])
        if equipo:
            b.ok(f"{nombre}: Cuadros solo ofrece a {', '.join(equipo)}", personas(q) == equipo, personas(q))
            if len(equipo) == 1:
                q.click("#cstudio .pie > .cta:enabled", timeout=12000)
                q.wait_for_selector("#cstudio #book.up #hero .t b:visible", timeout=12000)
                b.ok("Al continuar queda Carlos y se conserva su cupo de equipo",
                     q.inner_text("#cstudio #hero .t b") == "Carlos" and q.evaluate("()=>S.who===0 && P.quien===true")
                     and not b.escrituras(q), b.escrituras(q))
        else:
            b.ok(f"{nombre}: se puede reservar por la página clásica", q.is_visible("#land #go1") and q.is_enabled("#go1"))
        b.ok(f"{nombre}: página de reservas sin errores", not q.errs, q.errs)
        q.context.close()

        p.click("#stuRow")
        if equipo:
            p.wait_for_selector(E + ".tm:visible")
            lista = personas(marco(p)) if espera_vista(p) else None
            b.ok(f"{nombre}: el editor abre con las mismas personas",
                 abierto(p) and tema_visto(p) == "cuadros" and lista == equipo and not p.errs, [lista, p.errs])
        else:
            p.wait_for_selector(aviso_falta + ":visible")
            b.ok(f"{nombre}: el editor explica qué falta y no abre",
                 not abierto(p) and abierta(p) and p.is_enabled(aviso_falta) and not p.errs, [texto_hoja(p), p.errs])
        p.context.close()

    # una copia lleva las fotos: la que no bajó al abrir se busca otra vez, y si no se consigue lo dice
    for falla in (True, False):
        d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True, negar=["pub/prueba/fotos"]); abre_editor(p)
        if not falla:
            p.evaluate("()=>{window.__DENY.length=0}")
        tab(p, "borr"); p.wait_for_selector(E + "#bGua"); p.fill(E + "#bNom", "Mía"); p.click(E + "#bGua"); p.wait_for_timeout(600); k, a = p.evaluate(COPIAS), aviso(p)
        b.ok("Copia sin internet para la foto: avisa a quién le falta" if falla else "Copia cuando la foto ya baja: la lleva adentro", ("sin la foto de Carlos" in a and ["c", "Mía", "cuadros", []] in k) if falla else (a == "Guardada: Mía" and ["c", "Mía", "cuadros", ["s0_a"]] in k), [a, k]); p.context.close()
