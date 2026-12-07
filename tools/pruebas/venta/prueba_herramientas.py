"""Herramientas gratis (/herramientas/, generador de mensajes de WhatsApp y calculadora; las genera tools/gen-blog.mjs).
El generador de mensajes: usted/vos, cada tipo, huecos [día]…, «Abrir en WhatsApp», «Copiar», y que lo que se escribe no
salga de la página (sin píxel de Meta, sin <form>, sin localStorage). La calculadora: calcula con la misma cuenta de la
página de venta."""
import json, os, re, sys, urllib.parse
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco, RAIZ

CLIP = "Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:function(t){(window.__copias=window.__copias||[]).push(t);return Promise.resolve()}}});"
MSJ = "/herramientas/mensajes-whatsapp-para-citas/"
CALC = "/herramientas/calculadora-citas-perdidas/"

# Lo que tiene que salir con todos los campos llenos (cliente María, negocio Barbería La Esquina, …)
LLENO = {"negocio": "Barbería La Esquina", "cliente": "María", "servicio": "corte y barba", "dia": "sábado 14", "hora": "9:00 a. m.",
         "monto": "5000", "sinpe": "88887777", "titular": "Ana Rodríguez", "nueva": "el lunes a las 10:00 a. m.", "link": "https://g.page/r/abc"}
ESPERA = {
    ("confirmar", "usted"): "¡Hola, María! Le confirmamos su cita en Barbería La Esquina: corte y barba, el sábado 14 a las 9:00 a. m. Si necesita cambiarla, avísenos con tiempo. ¡Le esperamos!",
    ("confirmar", "vos"): "¡Hola, María! Te confirmamos tu cita en Barbería La Esquina: corte y barba, el sábado 14 a las 9:00 a. m. Si necesitás cambiarla, avisanos con tiempo. ¡Te esperamos!",
    ("antes", "usted"): "¡Hola, María! Le recordamos su cita de mañana en Barbería La Esquina: corte y barba a las 9:00 a. m. ¿Nos confirma que viene? Si no puede, avísenos para darle el campo a alguien más.",
    ("antes", "vos"): "¡Hola, María! Te recordamos tu cita de mañana en Barbería La Esquina: corte y barba a las 9:00 a. m. ¿Nos confirmás que venís? Si no podés, avisanos para darle el campo a alguien más.",
    ("hoy", "usted"): "¡Hola, María! Hoy le esperamos a las 9:00 a. m. en Barbería La Esquina para su cita de corte y barba. ¡Nos vemos!",
    ("hoy", "vos"): "¡Hola, María! Hoy te esperamos a las 9:00 a. m. en Barbería La Esquina para tu cita de corte y barba. ¡Nos vemos!",
    ("adelanto", "usted"): "¡Hola, María! Para apartar su cita del sábado 14 a las 9:00 a. m. le pedimos un adelanto de ₡5.000 por SINPE Móvil al 8888-7777, a nombre de Ana Rodríguez. Cuando lo haga, nos manda el comprobante y su cita queda confirmada. El adelanto se rebaja del total.",
    ("adelanto", "vos"): "¡Hola, María! Para apartar tu cita del sábado 14 a las 9:00 a. m. te pedimos un adelanto de ₡5.000 por SINPE Móvil al 8888-7777, a nombre de Ana Rodríguez. Cuando lo hagás, nos mandás el comprobante y tu cita queda confirmada. El adelanto se rebaja del total.",
    ("mover", "usted"): "¡Hola, María! Tuvimos un imprevisto y necesitamos mover su cita del sábado 14 a las 9:00 a. m. ¿Le sirve el lunes a las 10:00 a. m.? Disculpe la molestia.",
    ("mover", "vos"): "¡Hola, María! Tuvimos un imprevisto y necesitamos mover tu cita del sábado 14 a las 9:00 a. m. ¿Te sirve el lunes a las 10:00 a. m.? Disculpá la molestia.",
    ("nollego", "usted"): "¡Hola, María! Hoy le esperábamos a las 9:00 a. m. y no pudimos atenderle. ¿Todo bien? Si quiere, le buscamos otro campo esta semana.",
    ("nollego", "vos"): "¡Hola, María! Hoy te esperábamos a las 9:00 a. m. y no pudimos atenderte. ¿Todo bien? Si querés, te buscamos otro campo esta semana.",
    ("campo", "usted"): "¡Hola, María! Se nos liberó un campo el sábado 14 a las 9:00 a. m. ¿Lo quiere? Se lo aparto apenas me confirme.",
    ("campo", "vos"): "¡Hola, María! Se nos liberó un campo el sábado 14 a las 9:00 a. m. ¿Lo querés? Te lo aparto apenas me confirmés.",
    ("resena", "usted"): "¡Gracias por venir, María! Esperamos que le haya gustado su corte y barba. Si tiene un minuto, una reseña en Google nos ayuda muchísimo: https://g.page/r/abc",
    ("resena", "vos"): "¡Gracias por venir, María! Esperamos que te haya gustado tu corte y barba. Si tenés un minuto, una reseña en Google nos ayuda muchísimo: https://g.page/r/abc",
}
USA = {"confirmar": ["negocio", "cliente", "servicio", "dia", "hora"], "antes": ["negocio", "cliente", "servicio", "hora"], "hoy": ["negocio", "cliente", "servicio", "hora"],
       "adelanto": ["cliente", "dia", "hora", "monto", "sinpe", "titular"], "mover": ["cliente", "dia", "hora", "nueva"], "nollego": ["cliente", "hora"],
       "campo": ["cliente", "dia", "hora"], "resena": ["cliente", "servicio", "link"]}


def faltantes(p, carpeta):
    refs = p.evaluate("[...document.querySelectorAll('[href],[src],source[srcset]')].map(e=>e.getAttribute('href')||e.getAttribute('src')||e.getAttribute('srcset'))")
    mal = []
    for r in refs:
        if not r or re.match(r"^(https?:|#|data:|mailto:|tel:)", r):
            continue
        ruta = r.split("?")[0].split("#")[0]
        if not ruta:
            continue
        f = os.path.normpath(os.path.join(RAIZ, ruta.lstrip("/")) if ruta.startswith("/") else os.path.join(RAIZ, carpeta, ruta))
        if not (os.path.exists(f) or os.path.exists(os.path.join(f, "index.html"))):
            mal.append(r)
    return mal


def nodo(p, tipo):
    for x in p.evaluate("[...document.querySelectorAll('script[type=\"application/ld+json\"]')].map(s=>s.textContent)"):
        ld = json.loads(x)
        for n in ld.get("@graph", [ld]):
            if n.get("@type") == tipo:
                return n
    return None


def texto(p):
    return p.evaluate("CITALY_TEXTO(document.getElementById('m-texto'))")


def poner(p, k, v):
    """Escribe en un campo aunque esté escondido para el tipo de ahora (los valores se guardan entre tipos)."""
    p.evaluate("([k,v])=>{const e=document.getElementById('f-'+k);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}", [k, v])


def elegir(p, tipo, trato):
    """Marca el tipo y el trato como lo haría el dedo (cambia el radio y avisa con «change»). Con JS y no con un clic: la barra
    pegada de abajo o el menú pueden quedar encima del radio según dónde esté la página, y el clic caería en otro lado."""
    p.evaluate("""([t,r])=>{for(const [n,v] of [['tipo',t],['trato',r]]){const e=document.querySelector('input[name="'+n+'"][value="'+v+'"]');
      if(!e.checked){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}))}}}""", [tipo, trato])


with Banco() as b:
    # ---- comunes a las tres páginas
    for ruta, carpeta, desde in (("/herramientas/", "herramientas", "herr-inicio"), (MSJ, MSJ.strip("/"), "herr-mensajes"), (CALC, CALC.strip("/"), "herr-calculadora")):
        for nombre, ancho, alto, movil in (("390", 390, 844, True), ("360", 360, 740, True), ("compu", 1280, 900, False)):
            e = "%s (%s)" % (ruta, nombre)
            p = b.abrir(ruta, ancho=ancho, alto=alto, movil=movil, espera=1100)
            b.ok("%s: sin errores de JavaScript" % e, not p.errs, p.errs)
            b.ok("%s: nada se sale de la pantalla" % e, not p.evaluate("document.documentElement.scrollWidth>innerWidth"), p.evaluate("document.documentElement.scrollWidth"))
            if nombre != "390":
                p.context.close()
                continue
            b.ok("%s: archivos y enlaces locales existen" % e, not faltantes(p, carpeta), faltantes(p, carpeta))
            t, d = p.title(), p.get_attribute('meta[name="description"]', "content")
            b.ok("%s: title ≤ 60 y descripción entre 110 y 155" % e, len(t) <= 60 and 110 <= len(d) <= 155, [len(t), len(d)])
            b.ok("%s: canonical" % e, p.get_attribute('link[rel="canonical"]', "href") == "https://citalyapp.com" + ruta)
            b.ok("%s: un solo h1" % e, p.locator("h1").count() == 1)
            regs = p.evaluate("[...document.querySelectorAll('a[href*=\"app/?nuevo=1\"]')].map(a=>a.getAttribute('href'))")
            b.ok("%s: botones de registro con desde=%s" % (e, desde), len(regs) >= 4 and all(r == "/app/?nuevo=1&desde=" + desde for r in regs), regs)
            if ruta != "/herramientas/":
                w = nodo(p, "WebApplication")
                b.ok("%s: JSON-LD WebApplication gratis" % e, w and w["offers"]["price"] == "0" and w["isAccessibleForFree"] is True and w["url"] == "https://citalyapp.com" + ruta, w)
                m = nodo(p, "BreadcrumbList")
                b.ok("%s: migas Citaly › Herramientas › herramienta" % e, m and [x["name"] for x in m["itemListElement"]][:2] == ["Citaly", "Herramientas"] and len(m["itemListElement"]) == 3)
            else:
                b.ok("%s: enlaza a las dos herramientas y al blog" % e, all(p.locator('a[href="%s"]' % r).count() for r in (MSJ, CALC, "/blog/")))
            p.context.close()
        p = b.abrir(ruta + "?desde=meta-prueba", espera=800)
        regs = p.evaluate("[...document.querySelectorAll('a[href*=\"app/?nuevo=1\"]')].map(a=>a.getAttribute('href'))")
        b.ok("%s con ?desde=meta-prueba: los botones llevan meta-prueba" % ruta, regs and all(r == "/app/?nuevo=1&desde=meta-prueba" for r in regs), regs)
        p.context.close()

    # ---- generador de mensajes
    fuente = open(os.path.join(RAIZ, MSJ.strip("/"), "index.html"), encoding="utf-8").read()
    b.ok("mensajes: sin píxel de Meta (los campos traen datos de clientes)", "fbq(" not in fuente and "connect.facebook.net" not in fuente and "facebook.com/tr" not in fuente)
    b.ok("mensajes: sin <form> (nada se envía)", "<form" not in fuente)
    b.ok("mensajes: la reseña se pide a todos por igual (regla de Google), no «cuando está contento»", "Pedísela a todos por igual, sin dar nada a cambio." in fuente and "todavía está contento" not in fuente)
    calc_src = open(os.path.join(RAIZ, CALC.strip("/"), "index.html"), encoding="utf-8").read()
    b.ok("calculadora y /herramientas/: píxel con autoConfig apagado", all(re.search(r"fbq\('set','autoConfig',false,'(\d+)'\);fbq\('init','\1'\)", open(os.path.join(RAIZ, f), encoding="utf-8").read())
                                                                       for f in ("herramientas/index.html", CALC.strip("/") + "/index.html")))
    pedidos = []
    p = b.abrir(MSJ, espera=900)
    p.on("request", lambda r: pedidos.append(r.url))
    p.evaluate(CLIP)
    b.ok("mensajes: de entrada, confirmar de usted con los huecos entre corchetes y «¡Hola!» sin nombre",
         texto(p) == "¡Hola! Le confirmamos su cita en [negocio]: [servicio], el [día] a las [hora]. Si necesita cambiarla, avísenos con tiempo. ¡Le esperamos!", texto(p))
    b.ok("mensajes: los huecos se marcan", p.locator("#m-texto .hueco").count() == 4)
    b.ok("mensajes: 8 tipos de mensaje", p.locator('input[name="tipo"]').count() == 8)
    p.locator("label.opcion", has_text="De vos").click()   # un clic de verdad en una opción
    b.ok("mensajes: tocar «De vos» cambia el trato", texto(p).startswith("¡Hola! Te confirmamos tu cita"), texto(p))
    p.fill("#f-negocio", LLENO["negocio"])   # uno de verdad, con el teclado
    for k, v in LLENO.items():
        poner(p, k, v)
    for (tipo, trato), esp in ESPERA.items():
        elegir(p, tipo, trato)
        t = texto(p)
        b.ok("mensajes: %s de %s" % (tipo, trato), t == esp, t)
        vis = p.evaluate("[...document.querySelectorAll('[data-f]')].filter(f=>!f.hidden).map(f=>f.dataset.f)")
        if trato == "usted":
            b.ok("mensajes: %s muestra solo sus campos" % tipo, vis == USA[tipo], vis)
        href = p.get_attribute("#m-wa", "href")
        b.ok("mensajes: «Abrir en WhatsApp» lleva el texto (%s, %s)" % (tipo, trato), href == "https://wa.me/?text=" + urllib.parse.quote(esp, safe="-_.!~*'()"), href[:120])
    # sin día → [día]; sin cliente en la reseña → «¡Gracias por venir!»
    elegir(p, "confirmar", "usted")
    poner(p, "dia", "")
    b.ok("mensajes: sin día queda [día]", ", el [día] a las 9:00 a. m." in texto(p), texto(p))
    poner(p, "cliente", "  ")
    elegir(p, "resena", "vos")
    b.ok("mensajes: reseña sin nombre del cliente", texto(p).startswith("¡Gracias por venir! Esperamos que te haya gustado"), texto(p))
    elegir(p, "adelanto", "usted")
    poner(p, "monto", "la mitad")
    b.ok("mensajes: un monto que no es número se respeta tal cual", "adelanto de la mitad por SINPE" in texto(p), texto(p))
    # Un monto no se adivina: solo se le da forma a un número entero. «5000.00» salía «₡500.000» (100 veces más) antes del 7 dic.
    for escrito, sale in (("5000", "₡5.000"), ("₡ 5 000", "₡5.000"), ("15.000", "₡15.000"), ("1.250.000", "₡1.250.000"), ("5000.00", "5000.00"),
                          ("5000.5", "5000.5"), ("12.5", "12.5"), ("5,000", "5,000"), ("5.00", "5.00")):
        poner(p, "monto", escrito)
        t = texto(p)
        b.ok("mensajes: el monto «%s» sale «%s»" % (escrito, sale), ("adelanto de %s por SINPE" % sale) in t, t[:120])
    # un campo no deja pegar un texto larguísimo
    b.ok("mensajes: los campos tienen largo máximo", p.evaluate("[...document.querySelectorAll('#m-herr .fld input')].every(i=>i.maxLength>0&&i.maxLength<=300)"))
    poner(p, "monto", "la mitad")
    # Copiar copia lo mismo que se ve
    p.click(".salida .copiar-b")
    p.wait_for_timeout(150)
    b.ok("mensajes: «Copiar» copia el mensaje exacto", p.evaluate("window.__copias") == [texto(p)], p.evaluate("window.__copias"))
    b.ok("mensajes: «Copiado ✓»", p.inner_text(".salida .copiar-b") == "Copiado ✓")
    b.ok("mensajes: no guarda nada en el aparato", p.evaluate("localStorage.length") == 0 and p.evaluate("sessionStorage.length") == 0, p.evaluate("Object.keys(localStorage)"))
    b.ok("mensajes: escribir no hace ningún pedido a la red", not pedidos, pedidos[:3])
    b.ok("mensajes: sin errores de JavaScript", not p.errs, p.errs)
    p.context.close()
    # respaldo sin navigator.clipboard: execCommand('copy') con el texto exacto
    p = b.abrir(MSJ, espera=800)
    p.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined});document.execCommand=function(c){window.__exec=[c,document.activeElement&&document.activeElement.value];return true}")
    p.click(".salida .copiar-b")
    p.wait_for_timeout(150)
    b.ok("mensajes: sin portapapeles moderno, copia con el respaldo", p.evaluate("window.__exec") == ["copy", texto(p)] and p.inner_text(".salida .copiar-b") == "Copiado ✓", p.evaluate("window.__exec"))
    p.context.close()
    # en el celular, la barra pegada de abajo no tapa los campos mientras se usa la herramienta
    p = b.abrir(MSJ, ancho=390, alto=844, espera=900)
    p.locator("#f-hora").scroll_into_view_if_needed()
    p.wait_for_timeout(600)
    caja = p.evaluate("(()=>{const b=document.getElementById('pega').getBoundingClientRect();return [b.top,innerHeight]})()")
    b.ok("mensajes (celular): la barra de abajo se esconde mientras la herramienta está en pantalla", caja[0] >= caja[1], caja)
    p.locator(".pata").scroll_into_view_if_needed()
    p.wait_for_timeout(700)
    b.ok("mensajes (celular): y vuelve más abajo", "fuera" not in (p.get_attribute("#pega", "class") or ""))
    p.context.close()

    # ---- calculadora
    p = b.abrir(CALC, espera=1300)
    b.ok("calculadora: cfg.js cargó (el precio base sale de ahí)", p.evaluate("!!window.CITALY"))
    p.evaluate("(()=>{const r=document.getElementById('cR');r.value=10;r.dispatchEvent(new Event('input'));const c=document.getElementById('cP');c.value=20000;c.dispatchEvent(new Event('input'))})()")
    b.ok("calculadora: 10 citas por semana de ₡20.000 → ₡860.000 al mes", p.inner_text("#cT") == "₡860.000" and p.inner_text("#cN") == "10", p.inner_text("#cT"))
    b.ok("calculadora: dice cuántas citas pagan Citaly", p.inner_text("#cM") == "Con recuperar 1 cita al mes, Citaly ya se pagó.", p.inner_text("#cM"))
    p.evaluate("(()=>{const r=document.getElementById('cR');r.value=3;r.dispatchEvent(new Event('input'));const c=document.getElementById('cP');c.value=8000;c.dispatchEvent(new Event('input'))})()")
    b.ok("calculadora: el ejemplo del texto (3 × ₡8.000) da ₡103.000", p.inner_text("#cT") == "₡103.000" and "₡103.000" in p.inner_text(".explica"), p.inner_text("#cT"))
    for r in ("/blog/clientes-que-no-llegan-a-la-cita/", "/blog/adelanto-sinpe-apartar-cita/", MSJ):
        b.ok("calculadora: enlaza a %s" % r, p.locator('.explica a[href="%s"]' % r).count() >= 1)
    b.ok("calculadora: sin errores de JavaScript", not p.errs, p.errs)
    p.context.close()
