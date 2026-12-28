"""Entrada animada (app/entrada.js): solo con ?entrada=1. Sin eso no se baja ni cambia nada.
Con eso: viste #auth y #signup, «crear cuenta» va en dos pasos y los botones de siempre siguen llamando a lo mismo."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco, negocio

ENT = "()=>document.documentElement.classList.contains('ent')"
EST = "()=>document.documentElement.getAttribute('data-ent')"
LISTO = "()=>document.documentElement.classList.contains('entListo')"
PIDIO = "()=>performance.getEntriesByType('resource').some(function(r){return /entrada\\.js/.test(r.name)})"
TAPADOS = """(sel)=>[].slice.call(document.querySelectorAll(sel+' button,'+sel+' input,'+sel+' select')).filter(function(e){return e.offsetParent!==null}).map(function(e){
  e.scrollIntoView({block:'nearest'});var r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return [e.id,!!h&&(h===e||e.contains(h))]}).filter(function(x){return !x[1]}).map(function(x){return x[0]})"""
CORRIDA = "()=>[document.scrollingElement.scrollLeft,document.documentElement.scrollWidth<=innerWidth+1]"

with Banco() as b:
    # 1. Sin el parámetro, o con enlaces raros, no pasa nada
    for u in ["/app/", "/app/?entrada", "/app/?entrada=", "/app/?entrada=0", "/app/?entrada=11", "/app/?ENTRADA=1", "/app/?entrada=1&entrada=1", "/app/?volver=/app/?entrada=1", "/app/?x=1;entrada=1", "/app/#entrada=1", "/app/?xentrada=1", "/app/?acceso=1"]:
        p = b.abrir(u, {}, None, espera=900)
        b.ok("Apagada con " + u, not p.evaluate(ENT) and not p.evaluate(PIDIO) and p.evaluate("()=>!document.getElementById('entF')") and p.evaluate("()=>document.getElementById('auth').classList.contains('on')") and not p.errs, p.errs[:2])
        p.context.close()

    # 2. Con el parámetro: entrada completa y pantalla de entrar
    for u in ["/app/?entrada=%31", "/app/?acceso=1&entrada=1", "/app/?entrada=1"]:
        p = b.abrir(u, {}, None, ancho=390, alto=844, espera=3900)
        b.ok("Prendida con " + u, p.evaluate(ENT) and p.evaluate(PIDIO) and p.evaluate(EST) == "entrar" and p.evaluate(LISTO), [p.evaluate(EST), p.errs[:2]])
        if u != "/app/?entrada=1": p.context.close()
    b.ok("Sin errores de JavaScript", not p.errs, p.errs[:3])
    b.ok("Entrar: ningún botón ni campo tapado", p.evaluate(TAPADOS, "#auth") == [], p.evaluate(TAPADOS, "#auth"))
    b.ok("La pantalla no se corre de lado", p.evaluate(CORRIDA) == [0, True], p.evaluate(CORRIDA))
    ids = p.evaluate("()=>['gIn','fIn','aE','aP','aErr','aGo','aLink','aMode','aReset','aNewAcc','suGoo','suFb','suT','suN','suP','suE','suC','suW','suMon','suK','suErr','suGo','suLogin','suOut'].filter(function(i){return document.querySelectorAll('#'+i).length!==1})")
    b.ok("Los id de siempre siguen, una sola vez cada uno", ids == [], ids)
    p.click("#aGo"); p.wait_for_timeout(200)
    b.ok("Iniciar sesión vacío: el aviso de siempre", p.inner_text("#aErr") == "Escribe tu correo.", p.inner_text("#aErr"))
    p.click("#aMode"); p.wait_for_timeout(100)
    b.ok("Primera vez: el botón dice «Crear contraseña»", p.inner_text("#aGo") == "Crear contraseña")
    p.click("#aMode")
    p.click("#entOjo-aP")
    b.ok("El ojo enseña la contraseña", p.get_attribute("#aP", "type") == "text")
    p.click("#entOjo-aP")

    # 3. Crear cuenta en dos pasos, con correo
    p.click("#aNewAcc"); p.wait_for_timeout(1300)
    b.ok("Crear cuenta abre en el paso 1", p.evaluate(EST) == "crear" and p.inner_text("#entPasoN") == "Paso 1 de 2")
    b.ok("Paso 1: se ven correo y contraseña, no el negocio", p.is_visible("#suE") and p.is_visible("#suK") and not p.is_visible("#suN") and not p.is_visible("#suGo") and not p.is_visible("#suW"))
    b.ok("Paso 1: nada tapado", p.evaluate(TAPADOS, "#signup") == [], p.evaluate(TAPADOS, "#signup"))
    p.click("#entCont"); p.wait_for_timeout(150)
    b.ok("Continuar sin correo avisa y se queda", p.inner_text("#suErr") == "Escribí tu correo." and p.evaluate(EST) == "crear")
    p.fill("#suE", "nueva@ejemplo.test"); p.fill("#suK", "123"); p.click("#entCont"); p.wait_for_timeout(150)
    b.ok("Continuar con contraseña corta avisa y se queda", "6 caracteres" in p.inner_text("#suErr") and p.evaluate(EST) == "crear")
    b.ok("Hasta aquí no se creó nada", p.evaluate("()=>(window.__WRITES||[]).length") == 0 and p.evaluate("()=>!window.U"))
    p.fill("#suK", "secreta1"); p.click("#entCont"); p.wait_for_timeout(1300)
    b.ok("Pasa al paso 2", p.evaluate(EST) == "negocio" and p.inner_text("#entPasoN") == "Paso 2 de 2")
    b.ok("Paso 2: se ve el negocio, no el correo", p.is_visible("#suN") and p.is_visible("#suW") and p.is_visible("#suGo") and not p.is_visible("#suE") and not p.is_visible("#suK") and not p.is_visible("#entCont"))
    b.ok("Paso 2: nada tapado", p.evaluate(TAPADOS, "#signup") == [], p.evaluate(TAPADOS, "#signup"))
    b.ok("Todavía no se creó nada", p.evaluate("()=>(window.__WRITES||[]).length") == 0)
    p.click("#entG1"); p.wait_for_timeout(150)
    b.ok("Pestaña Belleza: salen sus tipos y no los de carros", p.is_visible("#suT [data-k=barberia]") and not p.is_visible("#suT [data-k=lavacar]"))
    p.click("#suT [data-k=barberia]")
    p.click("#entAtras"); p.wait_for_timeout(900)
    b.ok("Atrás vuelve al paso 1 sin perder lo escrito", p.evaluate(EST) == "crear" and p.input_value("#suE") == "nueva@ejemplo.test" and p.input_value("#suK") == "secreta1")
    p.click("#entCont"); p.wait_for_timeout(900)
    b.ok("Y el tipo elegido sigue marcado", p.get_attribute("#suT [data-k=barberia]", "aria-pressed") == "true")
    p.click("#suGo"); p.wait_for_timeout(200)
    b.ok("Crear cuenta sin nombre: el aviso de siempre", p.inner_text("#suErr") == "Escribí el nombre de tu negocio.", p.inner_text("#suErr"))
    p.fill("#suN", "Barbería de Prueba"); p.fill("#suP", "Ana Prueba"); p.fill("#suW", "88887777")
    p.click("#suGo"); p.wait_for_timeout(3500)
    esc = p.evaluate("()=>(window.__WRITES||[]).map(function(w){return String(w.path||w[0]||JSON.stringify(w)).slice(0,60)})")
    b.ok("Crea la cuenta y el negocio con el código de siempre", p.evaluate("()=>!!window.B&&B.name") == "Barbería de Prueba" and p.evaluate("()=>B.type") == "barberia", [esc[:6], p.errs[:2], p.inner_text("#suErr")])
    b.ok("Ya adentro, la app queda como siempre", not p.evaluate(ENT) and p.evaluate("()=>!document.getElementById('main').hidden&&document.getElementById('main').classList.contains('on')") and p.evaluate("()=>getComputedStyle(document.getElementById('entF')).display") == "none", p.errs[:2])
    b.ok("Sin errores en todo el recorrido", not p.errs, p.errs[:3])
    p.context.close()

    # 4. Con sesión abierta no hay entrada
    datos, dueno = negocio()
    p = b.abrir("/app/?entrada=1", datos, dueno, espera=2600)
    b.ok("Con sesión: entra directo a la agenda", p.evaluate("()=>!!B&&B.name") == "Taller Prueba" and not p.evaluate(ENT) and p.evaluate("()=>document.getElementById('main').classList.contains('on')") and not p.errs, p.errs[:2])
    p.context.close()

    # 5. ?nuevo=1 cae en crear cuenta; el tipo del enlace sigue llegando
    p = b.abrir("/app/?nuevo=1&tipo=barberia&entrada=1", {}, None, ancho=390, alto=844, espera=3900)
    b.ok("?nuevo=1 abre en el paso 1 de crear cuenta", p.evaluate(EST) == "crear" and p.evaluate(LISTO), p.evaluate(EST))
    p.fill("#suE", "otra@ejemplo.test"); p.fill("#suK", "secreta1"); p.click("#entCont"); p.wait_for_timeout(900)
    b.ok("El tipo del enlace llega marcado y en su pestaña", p.get_attribute("#suT [data-k=barberia]", "aria-pressed") == "true" and p.is_visible("#suT [data-k=barberia]"))
    p.context.close()

    # 6. Un toque adelanta; con «reducir movimiento» sale quieta
    p = b.abrir("/app/?entrada=1", {}, None, ancho=390, alto=844, espera=500)
    antes = p.evaluate(LISTO); p.mouse.click(195, 400); p.wait_for_timeout(900)
    b.ok("Un toque adelanta la entrada", not antes and p.evaluate(LISTO) and p.evaluate(EST) == "entrar")
    p.context.close()
    p = b.abrir("/app/?entrada=1", {}, None, ancho=390, alto=844, espera=700, reducir=True)
    b.ok("Con «reducir movimiento» sale quieta y lista", p.evaluate(LISTO) and p.evaluate(EST) == "entrar" and not p.errs, p.errs[:2])
    p.context.close()

    # 7. Pantallas chicas y computadora
    for (an, al, mov) in [(360, 640, True), (412, 915, True), (1280, 800, False)]:
        p = b.abrir("/app/?entrada=1", {}, None, ancho=an, alto=al, espera=3900, movil=mov)
        ok1 = p.evaluate(TAPADOS, "#auth") == [] and p.evaluate(CORRIDA) == [0, True]
        p.click("#aNewAcc"); p.wait_for_timeout(1100); ok2 = p.evaluate(TAPADOS, "#signup") == []
        p.fill("#suE", "a@ejemplo.test"); p.fill("#suK", "secreta1"); p.click("#entCont"); p.wait_for_timeout(1100); ok3 = p.evaluate(TAPADOS, "#signup") == [] and p.evaluate(CORRIDA) == [0, True]
        b.ok("%d×%d: nada tapado ni corrido en las tres pantallas" % (an, al), ok1 and ok2 and ok3 and not p.errs, [ok1, ok2, ok3, p.errs[:2]])
        p.context.close()


    # 9. Lo que encontró el dictamen ab9891c
    g = {"uid": "UG", "email": "google@ejemplo.test", "emailVerified": True, "displayName": "Ana Google", "providerData": [{"providerId": "google.com"}]}
    p = b.abrir("/app/?entrada=1", {}, g, ancho=390, alto=844, espera=3900)
    b.ok("Con Google y sin negocio: solo el paso del negocio, sin pedir correo ni contraseña", p.evaluate(EST) == "negocio" and p.is_visible("#suN") and not p.is_visible("#suE") and not p.is_visible("#suK") and not p.is_visible("#entCont") and not p.is_visible("#entAtras") and p.inner_text("#entPasoN") == "Falta un paso", [p.evaluate(EST), p.errs[:2]])
    p.click("#suOut"); p.wait_for_timeout(1200)
    b.ok("«Usar otro correo» deja la pantalla de entrar a la vista", p.evaluate(EST) == "entrar" and p.is_visible("#aGo") and p.evaluate(TAPADOS, "#auth") == [], p.evaluate(EST))
    p.click("#aNewAcc"); p.wait_for_timeout(1200)
    b.ok("Y crear cuenta vuelve a abrir en el paso 1", p.evaluate(EST) == "crear" and p.inner_text("#entPasoN") == "Paso 1 de 2" and p.is_visible("#suE") and p.is_visible("#suK") and not p.is_visible("#suGo"), [p.evaluate(EST), p.inner_text("#entPasoN")])
    b.ok("Sin errores con Google", not p.errs, p.errs[:3])
    p.context.close()

    p = b.abrir("/app/?nuevo=1&entrada=1", {}, None, ancho=390, alto=844, espera=3900, antes="window.__LOGIN_ERR='auth/email-already-in-use';")
    p.fill("#suE", "ya@ejemplo.test"); p.fill("#suK", "secreta1"); p.click("#entCont"); p.wait_for_timeout(900)
    p.click("#suT [data-k=lavacar]"); p.fill("#suN", "Lavacar de Prueba"); p.fill("#suP", "Ana Prueba"); p.fill("#suW", "88887777")
    p.click("#suGo"); p.wait_for_timeout(1500)
    b.ok("«Ese correo ya tiene cuenta» regresa al paso 1, con el aviso y sin perder lo escrito", p.evaluate(EST) == "crear" and "ya tiene cuenta" in p.inner_text("#suErr") and p.is_visible("#suE") and p.input_value("#suN") == "Lavacar de Prueba", [p.evaluate(EST), p.inner_text("#suErr")])
    p.evaluate("()=>{document.getElementById('suErr').textContent='Falta tu país: escogelo en la lista, al lado del WhatsApp.';document.getElementById('suC').value='CR';document.getElementById('suMon').textContent='Costa Rica · tus precios en colones'}")
    p.wait_for_timeout(200)
    b.ok("«Falta tu país» no se queda pegado cuando el país ya está", p.inner_text("#suErr") == "", p.inner_text("#suErr"))
    p.context.close()

    datos, dueno = negocio()
    p = b.abrir("/app/?entrada=1", datos, dueno, ancho=390, alto=844, espera=2600, lento={"entrada.js": 2500})
    b.ok("Con sesión y el archivo lento: la agenda no espera", p.evaluate("()=>document.getElementById('main').classList.contains('on')&&getComputedStyle(document.body).visibility==='visible'") and not p.evaluate(ENT), p.errs[:2])
    p.wait_for_timeout(1500); p.evaluate("()=>auth.signOut()"); p.wait_for_timeout(1300)
    b.ok("Al cerrar sesión aparece la pantalla de entrar, sin tocar nada", p.evaluate(ENT) and p.evaluate(EST) == "entrar" and p.evaluate(LISTO) and p.is_visible("#aGo") and p.evaluate(TAPADOS, "#auth") == [] and not p.errs, [p.evaluate(EST), p.errs[:2]])
    p.context.close()

    # 10. Entrada corta al abrir la app con sesión (pedido de Esteban, 27 dic, 6:27 p. m.)
    CAP = "()=>document.documentElement.classList.contains('entCap')"
    TOCA = "()=>{var e=document.elementFromPoint(innerWidth/2,innerHeight/2);return !!e&&!!e.closest('#main')}"
    datos, dueno = negocio()
    p = b.abrir("/app/?entrada=1", datos, dueno, ancho=390, alto=844, espera=600, sin_sw=True)
    b.ok("Con sesión sale la entrada corta encima de la agenda", p.evaluate(CAP) and p.evaluate("()=>getComputedStyle(document.getElementById('entF')).display") == "block" and p.evaluate("()=>document.getElementById('main').classList.contains('on')"), p.errs[:2])
    b.ok("Mientras sale no estorba: los toques pasan a la agenda", p.evaluate(TOCA) and p.evaluate("()=>getComputedStyle(document.getElementById('entF')).pointerEvents") == "none")
    p.wait_for_timeout(1500)
    b.ok("A los 2 segundos ya se quitó sola y la app queda como siempre", not p.evaluate(CAP) and not p.evaluate(ENT) and p.evaluate("()=>getComputedStyle(document.getElementById('entF')).display") == "none" and p.evaluate(TOCA) and p.evaluate("()=>!!B&&B.name") == "Taller Prueba" and not p.errs, p.errs[:2])
    p.reload(); p.wait_for_timeout(500)
    b.ok("Al recargar en la misma apertura no vuelve a salir", not p.evaluate(CAP) and not p.evaluate(ENT) and p.evaluate("()=>getComputedStyle(document.body).visibility") == "visible", p.errs[:2])
    p.context.close()
    p = b.abrir("/app/?entrada=1", datos, dueno, ancho=390, alto=844, espera=450)
    antes = p.evaluate(CAP); p.mouse.click(195, 300); p.wait_for_timeout(450)
    b.ok("Un toque la quita de una vez", antes and not p.evaluate(CAP) and not p.errs, [antes, p.errs[:2]])
    p.context.close()
    p = b.abrir("/app/?entrada=1", datos, dueno, ancho=390, alto=844, espera=500, reducir=True)
    b.ok("Con «reducir movimiento» no sale", not p.evaluate(CAP) and p.evaluate("()=>document.getElementById('main').classList.contains('on')") and not p.errs, p.errs[:2])
    p.context.close()
    p = b.abrir("/app/?entrada=1", datos, dueno, ancho=1280, alto=800, espera=600, movil=False)
    ok = p.evaluate(CAP) and p.evaluate("()=>{var r=document.getElementById('entF').getBoundingClientRect();return r.width>=innerWidth-1&&r.height>=innerHeight-1}")
    p.wait_for_timeout(1500)
    b.ok("En computadora cubre toda la pantalla y se quita igual", ok and not p.evaluate(CAP) and not p.errs, [ok, p.errs[:2]])
    p.context.close()

# 8. Si entrada.js no llega, la app se ve como hoy (se sirve una copia del sitio sin ese archivo)
import tempfile
from comun.base import RAIZ
with tempfile.TemporaryDirectory() as t:
    for n in os.listdir(RAIZ):
        if n not in ("app", ".git"): os.symlink(os.path.join(RAIZ, n), os.path.join(t, n))
    os.mkdir(os.path.join(t, "app"))
    for n in os.listdir(os.path.join(RAIZ, "app")):
        if n != "entrada.js": os.symlink(os.path.join(RAIZ, "app", n), os.path.join(t, "app", n))
    with Banco(raiz=t, nombre="prueba_entrada_animada.py (sin el archivo)") as b:
        p = b.abrir("/app/?entrada=1", {}, None, espera=1800)
        b.ok("Sin el archivo, queda la pantalla de siempre", not p.evaluate(ENT) and p.evaluate("()=>getComputedStyle(document.body).visibility") == "visible" and p.is_visible("#aGo"), p.errs[:2])
