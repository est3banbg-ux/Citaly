"""Las hojas también se van con animación (dic 2026, estilo iPhone): al cerrar, la hoja deja de contar como abierta
EN EL ACTO (sin «on», la página vuelve a desplazarse, no se puede tocar ni enfocar: inert) y solo se ve bajar ~.3 s
(clase «off»). Al terminar queda escondida como siempre (#sh es un solo nodo fijo: no se borra, se esconde).
Revisa: cerrar normal, abrir otra mientras baja, el «atrás» del celular, tocar el fondo, abrir/cerrar rápido,
la compu y «reducir movimiento» (se cierra de una, como antes)."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, abierta, texto_hoja

ESTADO = """()=>{var s=document.getElementById('sh'),c=getComputedStyle(s),r=document.querySelector('#sh .pn').getBoundingClientRect(),
  hit=document.elementFromPoint(innerWidth/2,innerHeight-60);
  return {on:s.classList.contains('on'),off:s.classList.contains('off'),inert:!!s.inert,display:c.display,pe:c.pointerEvents,
    over:document.body.style.overflow,tapa:!!(hit&&hit.closest('#sh')),hist:!!(history.state&&history.state.sh)}}"""


def estado(p):
    return p.evaluate(ESTADO)


with Banco() as b:
    datos, usuario = negocio()
    p = abrir_app(b, datos, usuario, "nitro", ancho=390)
    p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click()}")

    # 1) cerrar: deja de contar como abierta de una vez y se ve bajar
    p.evaluate("()=>openSet('svc')"); p.wait_for_timeout(600)
    b.ok("Abrir: la hoja está abierta y se puede tocar", abierta(p) and estado(p)["tapa"] and not estado(p)["inert"])
    p.evaluate("()=>closeSheet()")
    e = estado(p)
    b.ok("Cerrar: en el acto ya no cuenta como abierta (sin «on») y la página vuelve a desplazarse", not e["on"] and e["over"] == "", e)
    b.ok("Cerrar: mientras baja no se puede tocar ni enfocar (inert, sin toques) pero se ve", e["off"] and e["inert"] and e["pe"] == "none" and e["display"] == "block" and not e["tapa"], e)
    p.wait_for_timeout(160)
    b.ok("A mitad de la salida la hoja va bajando", p.evaluate("()=>{var r=document.querySelector('#sh .pn').getBoundingClientRect();return r.top>innerHeight-r.height+20}"))
    p.wait_for_timeout(350)
    e = estado(p)
    b.ok("Al terminar queda escondida como antes (sin «off», display none, sin inert)", not e["off"] and e["display"] == "none" and not e["inert"], e)
    b.ok("…y el historial no queda con la entrada de la hoja", not e["hist"], e)

    # 2) abrir otra mientras la anterior baja (la app lo hace así: closeSheet();setTimeout(abrir otra, 50 o 250 ms))
    for ms in (50, 250):
        p.evaluate("()=>openSet('svc')"); p.wait_for_timeout(500)
        p.evaluate("ms=>{closeSheet();setTimeout(function(){openSet('hor')},ms)}", ms); p.wait_for_timeout(ms + 40)
        e = estado(p)
        b.ok("Abrir otra %d ms después de cerrar (todavía bajando): queda la nueva abierta, sin «off», se puede tocar y la página bloqueada" % ms,
             e["on"] and not e["off"] and not e["inert"] and e["tapa"] and e["over"] == "hidden", e)
        b.ok("…muestra la hoja nueva (Horario)", "Horario" in texto_hoja(p), texto_hoja(p)[:60])
        p.wait_for_timeout(500)
        e = estado(p)
        b.ok("…y la salida de la anterior no la cierra ni la esconde después", e["on"] and not e["off"] and e["display"] == "block" and not e["inert"] and e["hist"], e)
        p.evaluate("()=>closeSheet()"); p.wait_for_timeout(500)
        b.ok("…y al cerrarla queda todo limpio", (lambda e: not e["on"] and not e["off"] and e["display"] == "none" and not e["hist"])(estado(p)), estado(p))

    # 3) «atrás» del celular
    p.evaluate("()=>openSet('svc')"); p.wait_for_timeout(500)
    p.go_back(); p.wait_for_timeout(40)
    e = estado(p)
    b.ok("«Atrás»: cierra en el acto y se ve bajar", not e["on"] and e["off"] and e["inert"], e)
    p.wait_for_timeout(500)
    e = estado(p)
    b.ok("«Atrás»: al terminar queda escondida y la app sigue en su vista", not e["off"] and e["display"] == "none" and p.evaluate("()=>!document.getElementById('main').hidden"), e)

    # 4) tocar el fondo
    p.evaluate("()=>openSet('svc')"); p.wait_for_timeout(500)
    p.mouse.click(195, 40); p.wait_for_timeout(40)
    e = estado(p)
    b.ok("Tocar el fondo: cierra y se ve bajar", not e["on"] and e["off"], e)
    p.wait_for_timeout(500)
    b.ok("…y queda escondida sin fondo pegado", estado(p)["display"] == "none")
    b.ok("Con la hoja ya cerrada, la barra de abajo responde (nada encima)", p.evaluate("()=>{var t=document.querySelector('.mb-mi[data-i=\"1\"]')||document.querySelector('nav.tabs button[data-v=clientes]'),r=t.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!h&&!!h.closest('nav.tabs')}"))

    # 5) abrir/cerrar muy rápido
    for i in range(6):  # toques seguidos (~80 ms entre uno y otro)
        p.evaluate("k=>openSet(k)", "svc" if i % 2 else "hor"); p.wait_for_timeout(80)
        p.evaluate("()=>closeSheet()"); p.wait_for_timeout(80)
    p.evaluate("()=>openSet('svc')"); p.wait_for_timeout(600)
    e = estado(p)
    b.ok("Abrir/cerrar rápido varias veces: termina abierta, una sola y usable", e["on"] and not e["off"] and not e["inert"] and e["tapa"] and e["over"] == "hidden", e)
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(500)
    e = estado(p)
    b.ok("…y al cerrar queda todo limpio", not e["on"] and not e["off"] and e["display"] == "none" and e["over"] == "", e)

    # 6) guardar algo (código que cierra la hoja él mismo) sigue cerrando y la app sigue funcionando
    p.evaluate("()=>openSet('neg')"); p.wait_for_timeout(500)
    btn = p.evaluate("()=>{var x=[].find.call(document.querySelectorAll('#shC button'),y=>/Guardar/.test(y.textContent));if(x){x.click();return true}return false}")
    p.wait_for_timeout(700)
    b.ok("Guardar «Mi negocio» cierra la hoja como antes", btn and not abierta(p) and estado(p)["display"] == "none", estado(p))
    b.ok("Sin errores de JS", not p.errs, p.errs)

    # 7) compu: también sale con animación y termina escondida
    w = abrir_app(b, datos, usuario, "nitro", ancho=1280)
    w.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click();openSet('svc')}"); w.wait_for_timeout(500)
    w.evaluate("()=>closeSheet()")
    e = estado(w)
    b.ok("[compu] cerrar: deja de contar como abierta y se apaga", not e["on"] and e["off"] and e["inert"], e)
    w.wait_for_timeout(450)
    b.ok("[compu] al terminar queda escondida", estado(w)["display"] == "none" and not estado(w)["off"])

    # 8) «reducir movimiento»: se cierra de una, como antes
    r = abrir_app(b, datos, usuario, "nitro", ancho=390)
    r.emulate_media(reduced_motion="reduce")
    r.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click();openSet('svc')}"); r.wait_for_timeout(400)
    r.evaluate("()=>closeSheet()")
    e = estado(r)
    b.ok("[reducir movimiento] cierra de una: sin «off», escondida y sin inert", not e["on"] and not e["off"] and e["display"] == "none" and not e["inert"], e)
    b.ok("Sin errores de JS (compu y reducir movimiento)", not w.errs and not r.errs, (w.errs, r.errs))
