"""Menú de abajo (opción apagada de fábrica, dic 2026): «Píldora líquida» con el «+» al centro. app/menus.js solo se
baja con el enlace de prueba ?menu=liquida. Revisa, a 390, 360 y 320 px: cambia de sección, sigue a go() cuando la
sección cambia por otro lado, conserva aria-current, copia los globitos con su letra, tocar la sección actual sube al
inicio como siempre, la página se sigue desplazando y midiendo igual (los estilos no caen sobre <html>), el abanico abre
Cita, Cliente y Gasto por encima del acceso del asistente, no se ejecuta dos veces, cerrado no existe para el teclado,
«reducir movimiento» salta al final, en la compu no hace nada y SIN el enlace la app queda idéntica."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, PLANES, VIGIA, abierta, html_mal, dia

EST = """()=>{var m=window.CITALY_MENU,h=document.querySelector('.mbh'),c=document.querySelector('nav.tabs>.mb-orig'),n=document.querySelector('nav.tabs').getBoundingClientRect(),
  a=[].slice.call(document.querySelectorAll('.mb-mis .mb-mi')),o=[].slice.call(document.querySelectorAll('nav.tabs>.mb-orig button[data-v]')),g=document.querySelector('.mb-gl:not([hidden])'),gc=g?getComputedStyle(g):null;
  return {hay:!!m,vista:VIEW,i:m?m.menu.actual():-1,orig:c?getComputedStyle(c).display:'',host:h?getComputedStyle(h).display:'',navR:Math.round(n.right),
    mio:a.map(function(b){return b.getAttribute('aria-current')||''}).join('|'),suyo:o.map(function(b){return b.getAttribute('aria-current')||''}).join('|'),
    act:a.map(function(b){return +b.classList.contains('mb-act')}).join(''),gl:a.map(function(b){var x=b.querySelector('.mb-gl');return x&&!x.hidden?x.textContent:''}).join('|'),
    bd:o.map(function(b){var x=b.querySelector('.badge');return x&&!x.hidden?x.textContent.trim():''}).join('|'),letra:gc?gc.fontSize+' '+gc.fontWeight+' '+gc.lineHeight:'',
    ancho:document.documentElement.scrollWidth,pend:m?m.reloj.lista.length:0,div:document.querySelectorAll('nav.tabs .mbh div,nav.tabs .mbh button').length}}"""
PAG = "()=>{var h=getComputedStyle(document.documentElement);return [h.overflow,h.paddingLeft,h.borderRadius,Math.round(document.querySelector('#main .wrap').getBoundingClientRect().width),document.documentElement.scrollHeight>900]}"


def abrir(b, ruta, **mas):
    datos, usuario = negocio()
    datos = dict(datos); datos["subs/U1"] = PLANES["nitro"]
    for k in range(12):
        datos["biz/U1/jobs/j%d" % k] = {"id": "j%d" % k, "cli": "Cliente %d" % k, "tel": "8888111%d" % (k % 10), "items": ["Lavado"], "date": dia(0), "time": "%02d:00" % (7 + k), "dur": 60, "total": 8000, "st": "Por confirmar", "web": True, "at": 1}
    p = b.abrir(ruta, datos, usuario, espera=2400, alto=760, antes=VIGIA, **mas)
    p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click()}"); p.wait_for_timeout(250)
    return p


with Banco() as b:
    # 1) sin el enlace: nada cambia
    p = abrir(b, "/app/", ancho=390)
    e = p.evaluate("()=>({m:!!window.CITALY_MENU,css:!!document.getElementById('mb-css'),h:!!document.querySelector('.mbh'),cl:document.documentElement.className,s:[].slice.call(document.scripts).filter(function(s){return /menus\\.js/.test(s.src)}).length})")
    b.ok("Sin el enlace: no hay menú nuevo, ni estilos, ni clases, ni se pide menus.js", not e["m"] and not e["css"] and not e["h"] and "mb-" not in e["cl"] and e["s"] == 0, e)
    ref = p.evaluate(PAG)
    p.evaluate("()=>scrollTo(0,400)"); p.click('nav.tabs button[data-v="agenda"]'); p.wait_for_timeout(400)
    sube = p.evaluate("()=>Math.round(scrollY)")
    p = abrir(b, "/app/?menu=central", ancho=390)
    b.ok("Con un menú que no existe tampoco cambia nada", not p.evaluate("()=>!!window.CITALY_MENU||!!document.querySelector('.mbh')"))

    for ancho in (390, 360, 320):
        p = abrir(b, "/app/?menu=liquida", ancho=ancho)
        e = p.evaluate(EST); n = "%d px: " % ancho
        b.ok(n + "se monta, esconde los botones de siempre y el «+» de siempre, y la barra ocupa el ancho", e["hay"] and e["orig"] == "none" and e["host"] == "block" and e["i"] == 0 and e["navR"] == ancho - 16 and p.evaluate("()=>getComputedStyle(document.getElementById('fab')).display") == "none", e)
        b.ok(n + "sin div ni button en la barra nueva y sin desbordar", e["div"] == 0 and e["ancho"] <= ancho, e)
        b.ok(n + "el globito es el de siempre (12), con letra de 10 px en negrita y sin cortarse", e["gl"] == e["bd"] and e["gl"].startswith("12") and e["letra"] == "10px 700 16px", e)
        if ancho == 390:
            b.ok(n + "la página mide y se desplaza igual que sin el menú (los estilos no caen sobre <html>)", p.evaluate(PAG) == ref, (p.evaluate(PAG), ref))
        p.mouse.move(ancho / 2, 300); p.mouse.wheel(0, 300); p.wait_for_timeout(300)
        b.ok(n + "la página se desplaza con el dedo", p.evaluate("()=>scrollY") > 100)
        p.evaluate("()=>scrollTo(0,400)"); p.click('.mb-mi[data-i="0"]'); p.wait_for_timeout(400)
        b.ok(n + "tocar la sección en la que ya se está sube al inicio, como siempre", p.evaluate("()=>Math.round(scrollY)") == sube, sube)
        p.click('.mb-mi[data-i="2"]'); p.wait_for_timeout(900)
        e = p.evaluate(EST)
        b.ok(n + "tocar la tercera lleva a Números, la marca en las dos barras y solo ella queda encendida", e["vista"] == "numeros" and e["mio"] == "||page|" and e["suyo"] == "||page|" and e["act"] == "0010" and e["pend"] == 0, e)
        for k in (3, 0, 1, 3, 2, 0, 1):
            p.click('.mb-mi[data-i="%d"]' % k); p.wait_for_timeout(90)
        p.wait_for_timeout(900)
        e = p.evaluate(EST)
        b.ok(n + "siete toques seguidos a medio movimiento: termina en la última, sin nada corriendo", e["vista"] == "clientes" and e["act"] == "0100" and e["pend"] == 0, e)
        p.evaluate("()=>go('ajustes')"); p.wait_for_timeout(900)
        e = p.evaluate(EST)
        b.ok(n + "si la app cambia de sección por otro lado, la barra la sigue y conserva aria-current", e["i"] == 3 and e["mio"] == "|||page" and e["act"] == "0001", e)
        p.focus('.mb-mi[data-i="0"]'); p.keyboard.press("Enter"); p.wait_for_timeout(900)
        b.ok(n + "con el teclado (Enter) también cambia", p.evaluate("()=>VIEW") == "agenda")
        # el abanico
        cerr = p.evaluate("()=>getComputedStyle(document.querySelector('.mb-fan')).visibility")
        p.click(".mb-cb"); p.wait_for_timeout(1300)
        e = p.evaluate("""()=>{var o=[].slice.call(document.querySelectorAll('.mb-op')).map(function(b){var r=b.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!(h&&h.closest('.mb-op')===b)&&r.left>=0&&r.right<=innerWidth});
          return {ab:CITALY_MENU.menu.abierto(),arriba:o,velo:getComputedStyle(document.querySelector('.mb-velo')).opacity,exp:document.querySelector('.mb-cb').getAttribute('aria-expanded')}}""")
        b.ok(n + "cerrado, el abanico no existe para el teclado ni el lector; abierto salen Cita, Cliente y Gasto, a la vista y sin que las tape el acceso del asistente", cerr == "hidden" and e["ab"] and len(e["arriba"]) == 3 and all(e["arriba"]) and e["velo"] == "1" and e["exp"] == "true", (cerr, e))
        p.focus('.mb-op[data-op="1"]'); p.keyboard.press("Escape"); p.wait_for_timeout(700)
        b.ok(n + "Esc lo cierra, el foco vuelve al «+» y la barra vuelve a su capa", p.evaluate("()=>!CITALY_MENU.menu.abierto()&&document.activeElement===document.querySelector('.mb-cb')&&!document.documentElement.classList.contains('mb-abre')&&getComputedStyle(document.querySelector('.mb-fan')).visibility==='hidden'"))
        p.click(".mb-cb"); p.wait_for_timeout(1200); p.click(".mb-velo", position={"x": 30, "y": 60}); p.wait_for_timeout(700)
        b.ok(n + "tocar afuera lo cierra", not p.evaluate("()=>CITALY_MENU.menu.abierto()"))
        p.evaluate("()=>{window.__n=0;document.getElementById('fab').addEventListener('click',function(){window.__n++})}")
        p.click(".mb-cb"); p.wait_for_timeout(1200)
        p.evaluate("()=>{var o=document.querySelector('.mb-op[data-op=\"0\"]');o.click();o.click()}"); p.wait_for_timeout(900)
        b.ok(n + "«Cita» abre la hoja de cita nueva, una sola vez aunque se toque dos veces", abierta(p) and p.evaluate("()=>window.__n") == 1, p.evaluate("()=>window.__n"))
        p.evaluate("()=>closeSheet()"); p.wait_for_timeout(500)
        p.click(".mb-cb"); p.wait_for_timeout(1200); p.evaluate("()=>{document.querySelector('.mb-op[data-op=\"0\"]').click();CITALY_MENU.menu.cerrar()}"); p.wait_for_timeout(700)
        b.ok(n + "cerrar justo después de escoger cancela: no abre nada", not abierta(p) and p.evaluate("()=>window.__n") == 1)
        p.click(".mb-cb"); p.wait_for_timeout(1200); p.click('.mb-op[data-op="1"]'); p.wait_for_timeout(900)
        b.ok(n + "«Cliente» va a Clientes y abre la hoja de cliente nuevo", abierta(p) and p.evaluate("()=>VIEW") == "clientes")
        p.evaluate("()=>closeSheet()"); p.wait_for_timeout(500)
        p.click(".mb-cb"); p.wait_for_timeout(1200); p.click('.mb-op[data-op="2"]'); p.wait_for_timeout(900)
        b.ok(n + "«Gasto» abre la hoja del gasto", abierta(p))
        b.ok(n + "sin errores ni HTML mal cerrado", not p.errs and not html_mal(p), (p.errs, html_mal(p)))

    # 2) plan sin gastos: «Gasto» ofrece el plan, como el botón de siempre
    datos, usuario = negocio(); datos = dict(datos); datos["subs/U1"] = PLANES["arranque"]
    p = b.abrir("/app/?menu=liquida", datos, usuario, espera=2400, ancho=390, alto=760, antes=VIGIA)
    p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click()}"); p.wait_for_timeout(250)
    p.click(".mb-cb"); p.wait_for_timeout(1200); p.click('.mb-op[data-op="2"]'); p.wait_for_timeout(900)
    b.ok("En Arranque, «Gasto» abre la oferta del plan y no el gasto", abierta(p) and p.evaluate("()=>!document.getElementById('eDesc')&&/Turbo/.test(document.getElementById('shC').innerText)"), p.evaluate("()=>document.getElementById('shC').innerText.slice(0,80)"))

    # 3) reducir movimiento
    p = abrir(b, "/app/?menu=liquida", ancho=390, reducir=True)
    p.click('.mb-mi[data-i="3"]')
    e = p.evaluate(EST)
    b.ok("«Reducir movimiento»: cambia en el acto, sin nada corriendo", e["vista"] == "ajustes" and e["act"] == "0001" and e["pend"] == 0, e)
    p.click(".mb-cb")
    b.ok("«Reducir movimiento»: cambiar de sección con el abanico abierto lo cierra", (p.click('.mb-mi[data-i="1"]'), p.evaluate("()=>VIEW==='clientes'&&!CITALY_MENU.menu.abierto()&&!document.querySelector('.mb-velo').classList.contains('mb-ve')"))[1])
    p.click(".mb-cb")
    b.ok("«Reducir movimiento»: el abanico abre de una", p.evaluate("()=>CITALY_MENU.menu.abierto()&&getComputedStyle(document.querySelector('.mb-op')).opacity==='1'"))

    # 3b) con el aviso de novedades a la vista, el abanico no queda tapado; y un valor parecido en el enlace no lo enciende
    datos, usuario = negocio(); datos = dict(datos); datos["subs/U1"] = PLANES["nitro"]
    p = b.abrir("/app/?menu=liquida", datos, usuario, espera=2400, ancho=390, alto=760, antes=VIGIA)
    p.evaluate("()=>{var n=document.querySelector('.nban');if(n)n.classList.add('on')}")
    p.click(".mb-cb"); p.wait_for_timeout(1300)
    e = p.evaluate("()=>[].slice.call(document.querySelectorAll('.mb-op')).map(function(b){var r=b.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!(h&&h.closest('.mb-op')===b)})")
    b.ok("Con un aviso abajo, las tres opciones del abanico siguen tocables", len(e) == 3 and all(e), e)
    p.click('.mb-mi[data-i="1"]'); p.wait_for_timeout(900)
    b.ok("Cambiar de sección con el abanico abierto lo cierra", p.evaluate("()=>VIEW==='clientes'&&!CITALY_MENU.menu.abierto()"))
    p = b.abrir("/app/?menu=liquida2", datos, usuario, espera=2000, ancho=390, alto=760, antes=VIGIA)
    b.ok("?menu=liquida2 no enciende nada", not p.evaluate("()=>!!window.CITALY_MENU"))

    # 4) compu
    p = abrir(b, "/app/?menu=liquida", ancho=1200, movil=False)
    e = p.evaluate("()=>({h:getComputedStyle(document.querySelector('.mbh')).display,o:getComputedStyle(document.querySelector('nav.tabs>.mb-orig')).display,f:getComputedStyle(document.getElementById('fab')).display,v:getComputedStyle(document.querySelector('.mb-velo')).display})")
    b.ok("En la compu no hace nada: barra lateral y «Nueva cita» de siempre", e["h"] == "none" and e["o"] != "none" and e["f"] != "none" and e["v"] == "none", e)
