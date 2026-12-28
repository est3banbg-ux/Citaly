"""El editor de Studio: topes de Turbo, «Probar» sin guardar nada, botón atrás del celular, teclado, doble toque al publicar,
quién puede entrar, modo oscuro, vista de celular y compu, y que las demás hojas de «Mi página web» no borren el diseño."""
from ayuda_studio_editor import *

EL = "document.getElementById('stuEd').shadowRoot"

with Banco() as b:
    # ---------- Turbo ----------
    d, u = barberia(); p = abrir_app(b, d, u, plan="turbo", espera=1500, sin_sw=True); abre_editor(p)
    b.ok("Turbo: tres diseños abiertos y seis con candado", p.evaluate("()=>[...%s.querySelectorAll('.tm:not(.cerr)')].map(x=>x.dataset.t).sort().join()" % EL) == "cuadros,portada,tarjetas")
    p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(250); b.ok("Tocar uno de Nitro lo explica y no lo pone", "Nitro" in pregunta(p) and tema_visto(p) == "portada", [pregunta(p), tema_visto(p)]); responde(p, "no")
    tab(p, "son"); b.ok("Turbo: dos paquetes de sonidos abiertos", p.evaluate("()=>[...%s.querySelectorAll('.pq:not(.cerr)')].map(x=>x.dataset.p).sort().join()" % EL) == "casa,suave"); b.ok("…y sin cambiar sonido por sonido", p.query_selector(E + ".moms") is None)
    tab(p, "equipo"); p.click(E + '.pe[data-k="0"]'); b.ok("Turbo: la ficha no deja escoger el sonido de cada persona", p.query_selector(E + "#cSon") is None and p.query_selector(E + "#cNit")); p.click(E + "#cNit"); p.wait_for_timeout(200); responde(p, "ver"); p.wait_for_timeout(700)
    b.ok("«Ver el plan Nitro» cierra el editor y abre los planes", not abierto(p) and "Nitro" in texto_hoja(p) and abierta(p), [abierto(p), texto_hoja(p)[:80]]); b.ok("Turbo: sin errores", not p.errs, p.errs); p.context.close()

    # bajó de Nitro a Turbo: se ve lo que Turbo deja, y lo escogido no se pierde
    st = {"v": 1, "on": True, "tema": "abanico", "pal": "pitaya", "snd": {"p": "piano"}, "eq": {}}
    d, u = barberia(st); p = abrir_app(b, d, u, plan="turbo", espera=1500, sin_sw=True); abre_editor(p); t = tema_visto(p); b.ok("Bajar a Turbo: la vista previa muestra lo que el cliente ve", t in ("portada", "cuadros", "tarjetas"), t)
    tab(p, "color"); p.click(E + '.pl[data-k="papel"]'); p.wait_for_timeout(300); publica(p); s, _ = guardado(b, p); b.ok("…y al publicar no pierde el diseño de Nitro que tenía", s["tema"] == "abanico" and s["snd"]["p"] == "piano" and s["pal"] == "papel", s); p.context.close()

    # ---------- probar ----------
    d, u = barberia(); p = abrir_app(b, d, u, espera=1500, sin_sw=True, ancho=1300, alto=820, movil=False); abre_editor(p)
    b.ok("En la compu se ven las dos: celular y computadora", len([f for f in p.frames if "vista=studio" in f.url]) == 2); w = len(b.escrituras(p)); p.click(E + "#probar"); espera_vista(p); m = marco(p)
    m.wait_for_function("()=>{var r=document.getElementById('cstudio').shadowRoot;return !r.getElementById('barre').classList.contains('ve')&&r.querySelector('.pie .cta')&&!r.querySelector('.pie .cta').disabled}", timeout=12000); m.wait_for_timeout(400)
    R = "document.getElementById('cstudio').shadowRoot."; up = lambda i: m.wait_for_function("(i)=>{var r=document.getElementById('cstudio').shadowRoot;return r.getElementById(i).classList.contains('up')&&!r.getElementById('barre').classList.contains('ve')}", arg=i, timeout=12000)
    m.evaluate("()=>%squerySelector('.pie>.cta').click()" % R); up("book"); m.wait_for_timeout(300); m.evaluate("()=>{if(!S.pick.length)%squerySelector('#svs .sv').click()}" % R); m.wait_for_timeout(300)
    m.evaluate("()=>{var d=%squerySelector('#days button:not([disabled])');d&&d.click()}" % R); m.wait_for_timeout(300); m.evaluate("()=>{var h=%squerySelector('#hrs button');h&&h.click()}" % R); m.wait_for_timeout(300); m.evaluate("()=>%sgetElementById('c2').click()" % R); up("rev"); m.wait_for_timeout(300)
    m.evaluate("()=>{document.getElementById('cli').value='Ana Rojas';document.querySelector('#s-you #tel').value='88887777';T0=0}"); m.evaluate("()=>%sgetElementById('c4').click()" % R); up("done"); m.wait_for_timeout(500)
    b.ok("«Probar» deja hacer la reserva completa", True); b.ok("…y no guarda ninguna cita ni aviso, ni aquí ni en la página", m.evaluate("()=>window.__WRITES.length") == 0 and len(b.escrituras(p)) == w, m.evaluate("()=>window.__WRITES"))
    b.ok("…ni recuerda los datos de quien prueba", m.evaluate("()=>!Object.keys(localStorage).some(k=>/Ana Rojas/.test(localStorage[k]))")); p.click(E + "#probar"); espera_vista(p); b.ok("«Seguir editando» vuelve", llega(p, "portada"))
    p.keyboard.press("Escape"); p.wait_for_timeout(500); b.ok("Escape cierra el editor", not abierto(p)); b.ok("Compu: sin errores", not p.errs, p.errs)
    # por fuera de la app, el modo de vista previa no existe
    p.context.close(); q = b.abrir("/r/?n=prueba&vista=studio", d, espera=1200); b.ok("Abrir ese link suelto muestra la página normal, con la agenda de verdad", q.evaluate("()=>VISTA===false&&!!P&&!document.getElementById('land').hidden")); q.context.close()

    # ---------- celular: atrás, doble toque, teclado ----------
    d, u = barberia(); p = abrir_app(b, d, u, espera=1500, sin_sw=True); p.evaluate("()=>{go('ajustes');AJ.open('web')}"); p.wait_for_timeout(300); abre_editor(p); p.click(E + '.tm[data-t="franjas"]'); p.wait_for_timeout(200)
    p.go_back(); p.wait_for_timeout(600); b.ok("Atrás en el celular cierra el editor y deja en «Mi página web»", not abierto(p) and p.evaluate("()=>AJ.cur()") == "web", [abierto(p), p.evaluate("()=>AJ.cur()")]); b.ok("…y la app vuelve a servir", p.evaluate("()=>!document.getElementById('main').inert&&document.body.style.overflow===''"))
    abre_editor(p); b.ok("Al abrir otra vez sigue el borrador", llega(p, "franjas")); w = len([x for x in b.escrituras(p, "biz/U1")]); p.evaluate("()=>{var x=%s.getElementById('pub');x.click();x.click();x.click()}" % EL); p.wait_for_timeout(900); b.ok("Tocar «Publicar» varias veces guarda una sola vez", len([x for x in b.escrituras(p, "biz/U1")]) == w + 1, b.escrituras(p, "biz/U1")[w:]); responde(p, "ok")
    p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(200); p.keyboard.press("Control+z"); p.wait_for_timeout(300); b.ok("Ctrl+Z deshace", llega(p, "franjas"), tema_visto(p)); p.click(E + "#sale"); p.wait_for_timeout(500)
    # otra hoja de la página web no se lleva el diseño
    p.evaluate("()=>saveBiz({web:Object.assign({},B.web,{estilo:'glass'})})"); p.wait_for_timeout(300); s, sp = guardado(b, p); b.ok("Guardar otra cosa de «Mi página web» conserva Studio", s == sp and s["tema"] == "franjas", [s, sp]); b.ok("Celular: sin errores", not p.errs and not html_mal(p), [p.errs, html_mal(p)[:2]])
    p.evaluate("()=>{ROL='equipo';openSet('stu')}"); p.wait_for_timeout(300); b.ok("Una persona del equipo no entra", not abierto(p)); p.context.close()

    # ---------- sin internet, y navegador viejo ----------
    d, u = barberia(); p = abrir_app(b, d, u, espera=1500, sin_sw=True); p.route("**/app/studio/editor.js*", lambda r: r.abort()); p.evaluate("()=>openSet('stu')"); p.wait_for_timeout(600); b.ok("Sin internet: avisa y la app sigue", "No se pudo abrir Studio" in p.inner_text("#toast") and not abierto(p), p.inner_text("#toast"))
    p.unroute("**/app/studio/editor.js*"); abre_editor(p); b.ok("…y al volver el internet abre", abierto(p)); p.context.close()
