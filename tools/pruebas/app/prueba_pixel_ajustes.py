"""Ajustes → Avisos y conexiones → «Píxel de Meta» (3 dic, todos los planes desde Arranque).
1. En prueba, Arranque, Turbo y Nitro: la hoja abre, rechaza lo que no es un número de píxel, guarda biz.px y publica pub.px
   (con las reglas imitadas del dueño), el renglón dice «Conectado ✓», y «Quitar el píxel» lo borra de los dos.
2. Un negocio que ya tenía biz.px lo publica al guardar cualquier cosa.
3. Guardar cualquier otra cosa no toca el píxel; el buscador de Ajustes lo encuentra."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, esperar, abierta, texto_hoja, escribir, html_mal

PX = "123456789012345"
PUB = "()=>{var x=window.__DB['pub/prueba']||{};return x.px===undefined?null:x.px}"
BIZ = "()=>{var x=window.__DB['biz/U1']||{};return x.px===undefined?null:x.px}"
NEG = "()=>window.__NEGADO_REGLAS||[]"
FILA = "()=>{var e=document.getElementById('pxN');return e?e.textContent:null}"
LK = "()=>{var r=document.querySelector('.set[data-s=\"px\"]');return !!(r&&r.querySelector('.lk'))}"

with Banco() as b:
    for plan in ("prueba", "arranque", "turbo", "nitro"):
        datos, u = negocio()
        p = abrir_app(b, datos, u, plan=plan, espera=2500)
        b.ok("%s: el renglón existe, sin candado" % plan, p.evaluate(FILA) is not None and not p.evaluate(LK), [p.evaluate(FILA), p.evaluate(LK)])
        p.evaluate("()=>openSet('px')"); esperar(p, "()=>!!document.getElementById('pxI')")
        b.ok("%s: abre la hoja del píxel" % plan, abierta(p) and "Píxel de Meta" in texto_hoja(p), texto_hoja(p)[:120])
        for malo in ("abc123", "12345", "1234567890123456789012", "<script>1</script>"):
            escribir(p, "#pxI", malo); p.click("#pxS"); p.wait_for_timeout(200)
            b.ok("%s: rechaza «%s»" % (plan, malo), "número del píxel" in p.inner_text("#pxE") and p.evaluate(BIZ) is None, [p.inner_text("#pxE"), p.evaluate(BIZ)])
        escribir(p, "#pxI", " 1234 5678 9012 345 "); p.click("#pxS")
        esperar(p, "()=>!document.getElementById('sh').classList.contains('on')")
        p.wait_for_timeout(300)
        b.ok("%s: guarda el número limpio en biz y en pub" % plan, p.evaluate(BIZ) == PX and p.evaluate(PUB) == PX, [p.evaluate(BIZ), p.evaluate(PUB)])
        b.ok("%s: el renglón dice Conectado" % plan, "Conectado" in (p.evaluate(FILA) or "") and PX in p.evaluate(FILA), p.evaluate(FILA))
        b.ok("%s: las reglas del dueño aceptan el guardado" % plan, not p.evaluate(NEG), p.evaluate(NEG))
        r = p.evaluate("async()=>{try{await saveBiz({promo:'Algo'});return 'ok'}catch(e){return String(e&&e.code||e)}}")
        b.ok("%s: guardar otra cosa deja el píxel publicado" % plan, r == "ok" and p.evaluate(PUB) == PX, [r, p.evaluate(PUB)])
        p.evaluate("()=>openSet('px')"); esperar(p, "()=>!!document.getElementById('pxX')")
        b.ok("%s: la hoja muestra el número guardado y avisa de la coincidencia avanzada" % plan, p.input_value("#pxI") == PX and "coincidencia avanzada" in p.evaluate("()=>document.getElementById('shC').textContent"))
        p.click("#pxX"); esperar(p, "()=>!document.getElementById('sh').classList.contains('on')"); p.wait_for_timeout(300)
        b.ok("%s: «Quitar el píxel» lo borra de biz y de pub" % plan, p.evaluate(BIZ) == "" and p.evaluate(PUB) == "", [p.evaluate(BIZ), p.evaluate(PUB)])
        b.ok("%s: HTML bien cerrado y sin errores de JS" % plan, not html_mal(p) and not p.errs, [html_mal(p)[:1], p.errs[:2]])

    # Un negocio que ya tenía biz.px (p. ej. puesto antes) lo publica al guardar cualquier cosa
    datos, u = negocio(px=PX)
    p = abrir_app(b, datos, u, plan="arranque", espera=2500)
    b.ok("Con biz.px: el renglón dice Conectado", "Conectado" in (p.evaluate(FILA) or ""), p.evaluate(FILA))
    r = p.evaluate("async()=>{try{await saveBiz({promo:'Algo'});return 'ok'}catch(e){return String(e&&e.code||e)}}")
    b.ok("Con biz.px: al guardar queda publicado en pub", r == "ok" and p.evaluate(PUB) == PX and not p.evaluate(NEG), [r, p.evaluate(PUB), p.evaluate(NEG)])
    b.ok("Con biz.px: sin errores de JS", not p.errs, p.errs[:2])

    # Si guardar falla al quitar, el botón vuelve a servir y se ve el error
    datos, u = negocio(px=PX)
    p = abrir_app(b, datos, u, plan="turbo", espera=2500)
    p.evaluate("()=>openSet('px')"); esperar(p, "()=>!!document.getElementById('pxX')")
    p.evaluate("()=>{window.__saveBiz0=saveBiz;saveBiz=function(){return Promise.reject({code:'unavailable'})}}")
    p.click("#pxX"); p.wait_for_timeout(300)
    b.ok("Quitar con error: el botón se puede tocar otra vez y se ve el error", not p.evaluate("()=>document.getElementById('pxX').disabled") and p.inner_text("#pxE") != "", p.inner_text("#pxE"))
    b.ok("Quitar con error: sin errores de JS sin atrapar", not p.errs, p.errs[:2])

    # Buscador de Ajustes
    datos, u = negocio()
    p = abrir_app(b, datos, u, plan="turbo", espera=2500)
    hay = p.evaluate("()=>{var L=(window.SET_AL||{}).px||'';return /facebook/.test(L)&&/anuncios/.test(L)}")
    b.ok("El buscador de Ajustes conoce el píxel (facebook, anuncios)", hay)
