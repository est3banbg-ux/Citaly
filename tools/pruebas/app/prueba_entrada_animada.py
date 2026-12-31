"""Entrada animada de C2. Por defecto usa Cintas. Una opción entrada inválida vuelve al acceso clásico.
Comprueba #auth, #signup, el registro en dos pasos y los botones del acceso."""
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
    # Una clave exacta, si se especifica, debe aparecer una sola vez y valer 1.
    for u in ("/app/?entrada", "/app/?entrada=", "/app/?entrada=0", "/app/?entrada=11",
              "/app/?entrada=1&entrada=1", "/app/?entrada=1&entrada=0", "/app/?entrada=0&entrada=1",
              "/app/?entrada=0&estilo=aros", "/app/?entrada=0&sencilla=0"):
        p = b.abrir(u, {}, None, espera=900)
        b.ok("Acceso clásico con " + u, not p.evaluate(ENT) and not p.evaluate(PIDIO)
             and p.locator("#entF").count() == 0 and p.is_visible("#auth.on #aGo")
             and p.is_visible("#aE") and not p.errs, p.errs[:2])
        p.context.close()

    # Los nombres parecidos, el fragmento y el contenido de otro parámetro no son opciones de entrada.
    for u in ("/app/", "/app/?ENTRADA=1", "/app/?volver=/app/?entrada=1", "/app/?x=1;entrada=1",
              "/app/#entrada=1", "/app/?xentrada=1", "/app/?acceso=1", "/app/?volver=/app/?entrada=0",
              "/app/?xentrada=0", "/app/#entrada=0", "/app/?estilo=aros&estilo=aros",
              "/app/?entrada=%31", "/app/?acceso=1&entrada=1", "/app/?entrada=1"):
        p = b.abrir(u, {}, None, ancho=390, alto=844, espera=3900)
        b.ok("Cintas y acceso listo con " + u, p.evaluate(ENT) and p.evaluate(PIDIO)
             and p.evaluate(EST) == "entrar" and p.evaluate(LISTO) and p.is_visible("#auth.on #aGo")
             and p.locator("#entF").count() == 1 and p.locator("#entF linearGradient").count() == 5
             and p.locator("#entF .aros").count() == 0 and not p.errs, [p.evaluate(EST), p.errs[:2]])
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
    b.ok("Mientras sale, la capa recibe los toques: no pasan a la agenda", not p.evaluate(TOCA) and p.evaluate("()=>getComputedStyle(document.getElementById('entF')).pointerEvents") == "auto")
    p.wait_for_timeout(1500)
    b.ok("A los 2 segundos ya se quitó sola y la app queda como siempre", not p.evaluate(CAP) and not p.evaluate(ENT) and p.evaluate("()=>getComputedStyle(document.getElementById('entF')).display") == "none" and p.evaluate(TOCA) and p.evaluate("()=>!!B&&B.name") == "Taller Prueba" and not p.errs, p.errs[:2])
    p.reload(); p.wait_for_timeout(500)
    b.ok("Al recargar en la misma apertura no vuelve a salir", not p.evaluate(CAP) and not p.evaluate(ENT) and p.evaluate("()=>getComputedStyle(document.body).visibility") == "visible", p.errs[:2])
    p.context.close()
    p = b.abrir("/app/?entrada=1", datos, dueno, ancho=390, alto=844, espera=450)
    antes = p.evaluate(CAP); p.mouse.click(195, 300); p.wait_for_timeout(450)
    b.ok("Un toque la quita de una vez", antes and not p.evaluate(CAP) and not p.errs, [antes, p.errs[:2]])
    p.context.close()
    # dictamen 16c152d, 1: el toque para saltársela no aprieta lo que está debajo (confirmaba una cita sin verla)
    import datetime, json as _j
    hoy = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-6))).date().isoformat()
    d2 = _j.loads(_j.dumps(datos)); bid = [k for k in d2 if k.startswith("biz/") and k.count("/") == 1][0]
    for i, h in (("A", "21:00"), ("B", "22:00")):
        d2[bid + "/jobs/" + i] = {"id": i, "cli": "Cliente " + i, "tel": "88880001", "items": ["Lavado"], "lines": [{"n": "Lavado", "p": 8000}], "date": hoy, "time": h, "dur": 60, "sub": 8000, "disc": 0, "fee": 0, "total": 8000, "st": "Por confirmar", "web": True, "at": 1, "src": "web"}
    ESPIA = "window.__AB=[];window.open=function(u){__AB.push('open')};addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('#main a,#main button,#fab,nav.tabs button');if(a){__AB.push((a.textContent||a.id).trim().slice(0,24));if(a.href)e.preventDefault()}},true);(function(){var s=document.createElement('style');s.textContent='#onb,.nban{display:none!important}';document.documentElement.appendChild(s)})();"
    p = b.abrir("/app/", d2, dueno, ancho=390, alto=1500, espera=2500, antes=ESPIA)
    PUNTOS = p.evaluate("()=>[].slice.call(document.querySelectorAll('#main button,#main a,#fab,nav.tabs button')).filter(function(e){var r=e.getBoundingClientRect();if(!r.width||r.top<0||r.bottom>innerHeight)return false;var t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return t&&e.contains(t)}).map(function(e){var r=e.getBoundingClientRect();return [(e.textContent||e.id).trim().slice(0,24),Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]})")
    p.context.close()
    b.ok("Hay botones de verdad debajo para probar el toque (confirmar, rechazar, nueva cita…)", len(PUNTOS) >= 6 and any("Confirmar" in x[0] for x in PUNTOS), [x[0] for x in PUNTOS])
    mal = []
    for nom, x, y in PUNTOS[:14]:
        p = b.abrir("/app/?entrada=1", d2, dueno, ancho=390, alto=1500, espera=500, antes=ESPIA)
        tapado = p.evaluate(CAP); w0 = p.evaluate("()=>__WRITES.length"); p.mouse.click(x, y); p.wait_for_timeout(700)
        r = [p.evaluate("()=>__AB"), p.evaluate("(n)=>__WRITES.length-n", w0), p.evaluate("()=>!!document.querySelector('.sheet.on')"), p.evaluate(CAP)]
        if not tapado or r[0] or r[1] or r[2] or r[3] or p.errs:
            mal.append((nom, tapado, r, p.errs[:1]))
        p.context.close()
    b.ok("El toque que quita la entrada corta no aprieta nada de lo que tapa (%d botones)" % len(PUNTOS[:14]), not mal, mal[:3])
    p = b.abrir("/app/?entrada=1", d2, dueno, ancho=390, alto=1500, espera=500, antes=ESPIA)
    x = [q for q in PUNTOS if "Confirmar" in q[0]][0]; p.mouse.click(x[1], x[2]); p.wait_for_timeout(700); p.mouse.click(x[1], x[2]); p.wait_for_timeout(600)
    b.ok("Ya sin la capa, el segundo toque sí llega al botón", any("Confirmar" in t for t in p.evaluate("()=>__AB")), p.evaluate("()=>__AB"))
    p.context.close()
    # dictamen fd8e654: con DEDO (no ratón). En táctil el clic nace al soltar; con el dedo puesto más de 0,24 s el toque llegaba al botón.
    xc = [q for q in PUNTOS if "Confirmar" in q[0]][0]; mal = []; vistos = []
    CASOS = [("apenas sale", h) for h in (40, 100, 180, 240, 300, 400, 500, 800, 1400, 2200)] + [("cuando ya se va", h) for h in (60, 200, 350, 700)]
    for cuando, sol in CASOS:
        p = b.abrir("/app/?entrada=1", d2, dueno, ancho=390, alto=1500, espera=100, antes=ESPIA)
        p.wait_for_function(CAP)
        if cuando == "apenas sale":
            p.wait_for_timeout(200)
        else:
            p.wait_for_function("()=>document.getElementById('entF').classList.contains('fuera')")
        c = p.context.new_cdp_session(p); w0 = p.evaluate("()=>__WRITES.length")
        c.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": xc[1], "y": xc[2]}]}); p.wait_for_timeout(sol)
        c.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); p.wait_for_timeout(900)
        r = [p.evaluate("()=>__AB"), p.evaluate("(n)=>__WRITES.length-n", w0), p.evaluate("()=>!!document.querySelector('.sheet.on')"), p.evaluate(CAP)]
        vistos.append(r)
        if r[0] or r[1] or r[2] or r[3] or p.errs:
            mal.append((cuando, sol, r, p.errs[:1]))
        p.context.close()
    b.ok("Con dedo: puesto de 0,04 a 2,2 s, al salir y cuando ya se va, el primer toque nunca llega a la agenda (%d casos)" % len(CASOS), not mal, mal[:4])
    # después de ese toque la app queda normal: el siguiente toque con dedo sí confirma
    p = b.abrir("/app/?entrada=1", d2, dueno, ancho=390, alto=1500, espera=100, antes=ESPIA); p.wait_for_function(CAP); p.wait_for_timeout(200)
    c = p.context.new_cdp_session(p)
    for espera in (400, 0):
        c.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": xc[1], "y": xc[2]}]}); p.wait_for_timeout(espera or 80)
        c.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); p.wait_for_timeout(1100)
    b.ok("Con dedo: el segundo toque, ya sin capa, sí llega al botón", any("Confirmar" in t for t in p.evaluate("()=>__AB")) and not p.evaluate(CAP), p.evaluate("()=>__AB"))
    p.context.close()
    # Dictamen 31e8da1. Los tres casos usan el circuito táctil de Chromium.
    def pone(c, x, y):
        c.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})

    def levanta(c):
        c.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

    def sobre_confirmar():
        p = b.abrir("/app/?entrada=1", d2, dueno, ancho=390, alto=1500, espera=100, antes=ESPIA)
        p.wait_for_function(CAP)
        p.wait_for_timeout(200)
        c = p.context.new_cdp_session(p)
        w = p.evaluate("()=>__WRITES.length")
        pone(c, xc[1], xc[2])
        p.wait_for_timeout(100)
        return p, c, w

    # A. El cierre tardío de la capa no puede borrar la pantalla que la reemplazó.
    for momento in ("con el dedo puesto", "justo después de soltar"):
        p, c, _ = sobre_confirmar()
        if momento == "justo después de soltar":
            levanta(c)
        p.evaluate("()=>auth.signOut()")
        p.wait_for_selector("#auth.on")
        if momento == "con el dedo puesto":
            levanta(c)
        p.wait_for_timeout(1100)
        saludo = p.evaluate("""()=>{const e=document.querySelector('#entD-entrar');
            return e && e.getAttribute('aria-hidden')==='false' && getComputedStyle(e).opacity==='1'}""")
        b.ok("Sesión caída " + momento + ": conserva el saludo y la cinta en su sitio",
             saludo and p.evaluate(EST) == "entrar" and p.evaluate(LISTO) and not p.evaluate(CAP)
             and not p.evaluate("()=>__AB.length") and not p.errs, [p.evaluate(EST), saludo, p.errs[:2]])
        p.context.close()

    # B. Retener solo el script hasta escribir en el formulario de siempre (sin alterar el HTML).
    demora = """(()=>{const append=Node.prototype.appendChild;
      Node.prototype.appendChild=function(n){
        if(n.tagName==='SCRIPT' && new URL(n.src,location.href).pathname==='/app/entrada.js'){
          Node.prototype.appendChild=append;
          window.__entTarde=()=>new Promise((ok,fail)=>{
            n.addEventListener('load',()=>ok(true));n.addEventListener('error',()=>fail(Error('entrada.js')));
            append.call(this,n)});
          return n;
        }
        return append.call(this,n);
      }})();"""
    p = b.abrir("/app/?nuevo=1&entrada=1", {}, None, ancho=390, alto=844, espera=1800, antes=demora)
    p.wait_for_selector("#signup.on #suN")
    campo = p.locator("#suN")
    campo.scroll_into_view_if_needed()
    r = campo.bounding_box()
    c = p.context.new_cdp_session(p)
    pone(c, r["x"] + r["width"]/2, r["y"] + r["height"]/2)
    levanta(c)
    p.wait_for_function("()=>document.activeElement.id==='suN'")
    c.send("Input.insertText", {"text": "Negocio"})
    llego = p.evaluate("()=>window.__entTarde()")
    p.wait_for_timeout(400)
    c.send("Input.insertText", {"text": " ficticio"})
    b.ok("Crear cuenta en curso: la llegada tardía conserva campo, foco y escritura",
         llego and campo.is_visible() and campo.input_value() == "Negocio ficticio"
         and p.evaluate("()=>document.activeElement.id==='suN' && !document.querySelector('#signup.entP1')")
         and not p.errs, [p.evaluate(EST), campo.input_value(), p.errs[:2]])
    p.context.close()

    # C. Pasar el límite de 4 s y soltar encima de Confirmar. Solo vale un toque posterior.
    p, c, w = sobre_confirmar()
    p.wait_for_timeout(5000)
    retenida = p.evaluate(CAP)
    levanta(c)
    p.wait_for_timeout(500)
    r = [p.evaluate("()=>__AB.slice()"), p.evaluate("(n)=>__WRITES.length-n", w),
         p.evaluate("()=>!!document.querySelector('.sheet.on')"), p.evaluate(CAP)]
    pone(c, xc[1], xc[2])
    levanta(c)
    p.wait_for_timeout(500)
    b.ok("Cinco segundos sobre Confirmar: soltar no confirma y un toque nuevo sí llega",
         retenida and r == [[], 0, False, False] and any("Confirmar" in t for t in p.evaluate("()=>__AB"))
         and not p.errs, [retenida, r, p.errs[:2]])
    p.context.close()
    # dedo que nunca avisa que se levantó: la capa igual se quita sola a los 4 s y la app no queda trabada
    p = b.abrir("/app/?entrada=1", d2, dueno, ancho=390, alto=1500, espera=100, antes=ESPIA); p.wait_for_function(CAP); p.wait_for_timeout(200)
    p.evaluate("()=>document.getElementById('entF').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:%d,clientY:%d}))" % (xc[1], xc[2])); p.wait_for_timeout(4600)
    p.mouse.click(xc[1], xc[2]); p.wait_for_timeout(500)
    b.ok("Si el teléfono nunca avisa que se levantó el dedo, la capa se va sola y la app responde", not p.evaluate(CAP) and any("Confirmar" in t for t in p.evaluate("()=>__AB")), [p.evaluate(CAP), p.evaluate("()=>__AB")])
    p.context.close()
    # dictamen 16c152d, 2: con la sesión y la mensualidad llegando tarde (como en un teléfono) también sale
    import comun.base as CB
    v = "SUBS.push(s);setTimeout(s.fire,0);"; viejo = CB.FALSO
    b.ok("El Firebase de mentira se deja atrasar (si no, esta parte no prueba nada)", v in CB.FALSO)
    CB.FALSO = CB.FALSO.replace(v, "SUBS.push(s);setTimeout(s.fire,/^subs\\//.test(p)?(window.__SUBMS||0):0);", 1)
    VIO = "window.__VIO=0;new MutationObserver(function(){if(document.documentElement.classList.contains('entCap'))window.__VIO=1}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});"
    for fb, sm in ((0, 0), (30, 0), (300, 0), (300, 150), (800, 300), (1200, 0)):
        p = b.abrir("/app/?entrada=1", datos, dueno, ancho=390, alto=844, espera=fb + sm + 2600, sin_sw=True, antes=VIO + "window.__AUTH_DELAY=%d;window.__SUBMS=%d;" % (fb, sm))
        b.ok("Sesión a los %d ms y mensualidad %d ms después: sale la entrada corta, se quita sola y queda la agenda" % (fb, sm),
             p.evaluate("()=>window.__VIO") == 1 and not p.evaluate(CAP) and not p.evaluate(ENT) and p.evaluate("()=>document.getElementById('main').classList.contains('on')") and p.evaluate(TOCA) and not p.errs, [p.evaluate("()=>window.__VIO"), p.evaluate("()=>document.documentElement.className"), p.errs[:2]])
        p.context.close()
    # cuenta pausada de verdad: no hay agenda; la entrada se quita y se ve la pantalla de pago, sin capa encima
    d3 = _j.loads(_j.dumps(datos))
    for k in list(d3):
        if k.startswith("subs/"):
            d3[k] = {"status": "expired", "until": {"__ts": 1}}
    p = b.abrir("/app/?entrada=1", d3, dueno, ancho=390, alto=844, espera=3200, sin_sw=True, antes=VIO + "window.__AUTH_DELAY=300;window.__SUBMS=150;")
    en_pago = p.evaluate("()=>{var s=document.querySelector('.screen.on');return s?s.id:''}")
    b.ok("Si la cuenta de verdad está pausada, la entrada se quita y queda su pantalla, sin capa", (en_pago == "main" or (not p.evaluate(ENT) and not p.evaluate(CAP) and p.evaluate("()=>getComputedStyle(document.getElementById('entF')).display") == "none")) and not p.errs, [en_pago, p.evaluate("()=>document.documentElement.className"), p.errs[:2]])
    p.context.close()
    CB.FALSO = viejo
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
