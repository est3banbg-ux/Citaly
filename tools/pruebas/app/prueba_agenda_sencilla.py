"""Agenda sencilla de C2 en teléfonos compatibles, con la opción de volver a la agenda clásica.
Revisa las dos vistas. En la sencilla salen
la cabecera con el día, cuánto falta para la próxima cita, el día en una línea, un renglón por cita, los espacios libres
con su mensaje, las atendidas juntas, la tarjeta fija con sus dos botones (y su ✕), la hoja de cada cita, la del día y la
de cobro en un toque; y que confirmar, cobrar, terminar, cambiar de estado, editar y borrar sigan pasando por la app."""
import os, sys, datetime, re
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, PLANES, VIGIA, abierta, html_mal


# Reloj congelado como en prueba_numeros_pestanas.py: un día fijo y la hora escrita en UTC, para que dé igual en una compu en Costa Rica
# que en una en UTC (el banco siempre le pone al navegador la hora de Costa Rica). Error arreglado: antes salía de la hora local de la compu
# y en UTC quedaba 6 horas corrido (83 de 89).
HOY = datetime.date(2026, 12, 7)                                   # lunes
HOY_S = HOY.isoformat()
RELOJ0 = """(function(){var F=%d,_D=Date;function D(a,b,c,d,e,f,g){var n=arguments.length,x=n===0?new _D(F):n===1?new _D(a):new _D(a,b,c===undefined?1:c,d||0,e||0,f||0,g||0);if(!(this instanceof D))return x.toString();return x}
D.prototype=_D.prototype;D.now=function(){return F};D.UTC=_D.UTC;D.parse=_D.parse;window.Date=D})();"""
def ms(h, m):
    """La hora h:m de Costa Rica (UTC−6, sin cambio de hora) de ese día, en milisegundos."""
    return int((datetime.datetime(HOY.year, HOY.month, HOY.day, h, m, tzinfo=datetime.timezone.utc) + datetime.timedelta(hours=6)).timestamp() * 1000)
# los enlaces a WhatsApp no abren otra pestaña en la prueba (el toque sí llega a la app)
SIN_SALIR = "document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[target=_blank]');if(a){e.preventDefault();window.__SALIO=a.getAttribute('href')}},true);"
def reloj(h, m): return (RELOJ0 % ms(h, m)) + SIN_SALIR + VIGIA
RELOJ = reloj(10, 18)

FILAS = [("08:00", "Luis Fernández", "Corte clásico", 6000, 45, "Carlos", "Lista", "Efectivo"), ("09:00", "Daniel Vargas", "Corte y barba", 9500, 60, "Mario", "Lista", "SINPE"),
         ("11:00", "Andrés Quesada", "Corte degradado y barba", 10500, 75, "Carlos", "Confirmada", None), ("13:30", "Marco Jiménez", "Corte clásico", 6000, 45, "Mario", "Por confirmar", None),
         ("15:00", "Kevin Rojas", "Barba", 3500, 30, "Andrés", "Confirmada", None), ("16:00", "Fabián Castro", "Corte clásico", 6000, 45, "Mario", "Confirmada", None)]


def datos_de(citas=True, todas=False):
    horas = [{"on": True, "a": "08:00", "b": "18:00"} for _ in range(7)]
    sv = [{"id": "s1", "n": "Corte clásico", "p": 6000, "d": 45}, {"id": "s2", "n": "Corte y barba", "p": 9500, "d": 60}, {"id": "s3", "n": "Barba", "p": 3500, "d": 30}, {"id": "s4", "n": "Corte degradado y barba", "p": 10500, "d": 75}]
    datos, u = negocio(name="Barbería El Legado", slug="barberia-el-legado", type="barberia", hours=horas, services=sv)
    datos = dict(datos); datos["subs/U1"] = PLANES["nitro"]
    if citas:
        for k, (t, cli, s, p, d, who, st, met) in enumerate(FILAS):
            j = {"id": "j%d" % k, "cli": cli, "tel": "8888111%d" % k, "items": [s], "date": HOY_S, "time": t, "dur": d, "total": p, "st": st, "web": st == "Por confirmar", "who": who, "at": 1}
            if todas and not met: j["st"], met = "Lista", ("SINPE" if k % 2 else "Tarjeta")
            if met: j["pays"] = [{"m": met, "a": p, "at": ms(9, 5)}]
            datos["biz/U1/jobs/j%d" % k] = j
    return datos, u


VE = """()=>{var v=function(e){return !!e&&e.getClientRects().length>0},q=function(s){return [].slice.call(document.querySelectorAll(s))},t=function(s){var e=document.querySelector(s);return e?e.textContent.replace(/\\s+/g,' ').trim():''},
  r=function(s){var e=document.querySelector(s);if(!e||!v(e))return null;var b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.right),Math.round(b.bottom)]};
  return {cl:document.documentElement.className,top:v(document.querySelector('#main .top')),cab:v(document.getElementById('snCab')),fe:t('#snCab .sn-fe'),gr:t('#snAg .sn-gr p'),h1:t('#snAg .sn-gr h1')||t('#snAg .sn-vac h1'),h2:t('#snAg .sn-gr h2'),
    viejo:q('#v-agenda>.agA>*,#v-agenda>.agB>*,#v-agenda>.agC>*').filter(v).length,
    blo:q('#snAg .sn-dia button').map(function(b){return [b.className,parseFloat(b.style.left),parseFloat(b.style.width)]}),ya:q('#snAg .sn-ya').length,
    tit:q('#snAg .sn-lis>h2').map(function(h){return h.textContent}),filas:q('#snAg .sn-fi').map(function(f){return [f.getAttribute('data-i'),(f.querySelector('.sn-pil,em')||{}).textContent||'',!!f.querySelector('.sn-hec')]}),
    hue:t('#snAg .sn-hue'),ab:t('#snAg .sn-ab:not(.sn-pm)'),px:t('#snPx'),pxv:v(document.getElementById('snPx')),bot:q('#snPx .sn-gra').map(function(b){return b.textContent.trim()}),
    rpx:r('#snPx'),rnav:r('nav.tabs'),rpm:r('#snAg .sn-pm'),ancho:document.documentElement.scrollWidth,vw:innerWidth,hoja:t('#snH'),hh:t('#snH h3')}}"""
def cierra(p):
    # cierra la hoja abierta y las que la app encadena después (¿cada cuánto vuelve?, ¿le pedís la reseña?)
    for _ in range(6):
        p.wait_for_timeout(450)
        if not abierta(p):
            p.wait_for_timeout(500)
            if not abierta(p): return
        p.evaluate("()=>closeSheet()")
def plata(s): return int(re.sub(r"[^0-9]", "", s) or 0)

with Banco() as b:
    datos, u = datos_de()
    # Sin una opción exacta prevalece la agenda sencilla. Un valor inválido o repetido la apaga.
    for q, sencilla in (("", True), ("?xsencilla=1", True), ("?xsencilla=0", True),
                        ("?sencilla=%31", True), ("?sencilla=10", False), ("?sencilla", False),
                        ("?sencilla=", False), ("?sencilla=0", False), ("?sencilla=1&sencilla=0", False),
                        ("?sencilla=1&sencilla=1", False)):
        p = b.abrir("/app/" + q, datos, u, espera=2400, ancho=390, alto=760, antes=RELOJ)
        e = p.evaluate("()=>({m:!!window.CITALY_SENCILLA,css:!!document.getElementById('sn-css'),ag:!!document.getElementById('snAg'),cl:document.documentElement.className,s:[].slice.call(document.scripts).filter(function(s){return /sencilla\\.js/.test(s.src)}).length,top:document.querySelector('#main .top').getClientRects().length>0,dl:document.querySelectorAll('#dayList .job').length})")
        if sencilla:
            v = p.evaluate(VE)
            b.ok("Agenda sencilla en /app/" + q, e["m"] and e["css"] and e["ag"]
                 and e["s"] == 1 and not e["top"] and v["cab"] and v["viejo"] == 0
                 and len(v["blo"]) == 6 and v["gr"] == "Andrés Quesada llega en"
                 and not p.errs, (e, v["gr"], p.errs))
        else:
            b.ok("Agenda clásica sin cargar sencilla.js en /app/" + q,
                 not e["m"] and not e["css"] and not e["ag"] and e["s"] == 0
                 and "sn-" not in e["cl"] and e["top"] and e["dl"] == 6
                 and p.is_visible("#dayList .job") and not p.errs, (e, p.errs))
        p.context.close()
    p = b.abrir("/app/?sencilla=1", datos, u, espera=2400, ancho=1280, alto=800, antes=RELOJ, movil=False)
    e = p.evaluate(VE)
    b.ok("En la compu (1280 px) la Agenda queda como siempre aunque venga el enlace", e["top"] and not e["cab"] and not e["pxv"] and e["viejo"] >= 2 and not p.errs, e)

    # teléfono viejo: sin color-mix() la pantalla nueva no se enciende (los rellenos saldrían sin fondo)
    VIEJO = "try{var _s=CSS.supports.bind(CSS);CSS.supports=function(a,b){return /color-mix/.test(String(a)+String(b))?false:_s.apply(null,arguments)}}catch(e){}"
    p = b.abrir("/app/?sencilla=1", datos, u, espera=2400, ancho=390, alto=760, antes=VIEJO + RELOJ)
    e = p.evaluate(VE)
    b.ok("Teléfono que no conoce color-mix(): aunque venga el enlace, queda la Agenda de siempre", not p.evaluate("()=>!!window.CITALY_SENCILLA") and "sn-on" not in e["cl"] and e["top"] and not e["cab"] and not e["pxv"] and e["viejo"] >= 2 and not p.errs, (e["cl"], e["top"], e["viejo"], p.errs))

    for ancho in (390, 360):
        n = "%d px · " % ancho
        ruta = "/app/" if ancho == 390 else "/app/?sencilla=1"
        p = b.abrir(ruta, datos, u, espera=2400, ancho=ancho, alto=760, antes=RELOJ)
        p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click()}")
        e = p.evaluate(VE)
        b.ok(n + "se enciende: cabecera nueva, la de siempre escondida y los bloques viejos fuera de la vista", "sn-on" in e["cl"] and "sn-ag" in e["cl"] and e["cab"] and not e["top"] and e["viejo"] == 0, e)
        b.ok(n + "arriba dice el día y la cita que sigue con cuánto falta", e["fe"].startswith("Hoy, ") and e["gr"] == "Andrés Quesada llega en" and e["h1"] == "42min", (e["fe"], e["gr"], e["h1"]))
        cls = [x[0] for x in e["blo"]]
        b.ok(n + "el día en una línea: 6 citas, 2 atendidas, la que sigue, una por confirmar y la marca de ahora", len(e["blo"]) == 6 and cls.count("sn-ls") == 2 and cls.count("sn-sig") == 1 and cls.count("sn-pe") == 1 and e["ya"] == 1 and all(x[1] >= 0 and x[1] + x[2] <= 100.01 for x in e["blo"]), e["blo"])
        b.ok(n + "«Después»: un renglón por cita, en orden; la reserva nueva trae «Confirmar» y las demás su precio", e["tit"] == ["Después"] and [f[0] for f in e["filas"]] == ["j3", "j4", "j5"] and e["filas"][0][1] == "Confirmar" and plata(e["filas"][1][1]) == 3500 and plata(e["filas"][2][1]) == 6000, (e["tit"], e["filas"]))
        b.ok(n + "las atendidas van juntas en un renglón, cerradas", e["ab"].startswith("2 atendidas") and plata(e["ab"]) == 215500, e["ab"])
        b.ok(n + "tarjeta fija: nombre, hora y precio, Cobrar y Recordarle (WhatsApp)", "Andrés Quesada" in e["px"] and "11:00 a. m." in e["px"] and e["bot"] == ["Cobrar", "Recordarle"] and "88881112" in (p.get_attribute('#snPx a.sn-gra', 'href') or ""), (e["px"], e["bot"], p.get_attribute('#snPx a.sn-gra', 'href')))
        b.ok(n + "nada se sale de la pantalla a lo ancho", e["ancho"] <= e["vw"], (e["ancho"], e["vw"]))
        p.evaluate("()=>window.scrollTo(0,99999)"); p.wait_for_timeout(250); e = p.evaluate(VE)
        b.ok(n + "bajando hasta el final, la tarjeta fija no tapa lo último de la lista", e["rpm"] and e["rpx"] and e["rpm"][3] <= e["rpx"][1] + 1, (e["rpm"], e["rpx"]))
        p.evaluate("()=>window.scrollTo(0,0)")
        # la ✕ de la tarjeta
        p.click("#snPx .sn-cer"); p.wait_for_timeout(300); e = p.evaluate(VE)
        b.ok(n + "la ✕ esconde la tarjeta y deja una pastilla con el nombre y la hora", e["bot"] == [] and "Andrés Quesada" in e["px"] and "11:00 a. m." in e["px"], e["px"])
        p.click("#snPx .sn-mini"); p.wait_for_timeout(300)
        b.ok(n + "tocar la pastilla devuelve la tarjeta", p.evaluate(VE)["bot"] == ["Cobrar", "Recordarle"])
        # otras pestañas quedan como siempre
        p.evaluate("()=>go('clientes')"); p.wait_for_timeout(400); e = p.evaluate(VE)
        b.ok(n + "en las otras pestañas vuelve la cabecera de siempre y no queda la tarjeta", e["top"] and not e["cab"] and not e["pxv"], e)
        p.evaluate("()=>go('agenda')"); p.wait_for_timeout(400); e = p.evaluate(VE)
        b.ok(n + "al volver a la Agenda está la pantalla nueva", e["cab"] and not e["top"] and e["pxv"])
        # modo oscuro: los colores salen del tema
        c0 = p.evaluate("()=>getComputedStyle(document.querySelector('#snPx .sn-prox')).backgroundColor")
        p.evaluate("()=>document.documentElement.setAttribute('data-mode','dark')"); p.wait_for_timeout(200)
        c1 = p.evaluate("()=>[getComputedStyle(document.querySelector('#snPx .sn-prox')).backgroundColor,getComputedStyle(document.querySelector('#snAg .sn-fi')).backgroundColor,getComputedStyle(document.documentElement).getPropertyValue('--card').trim()]")
        b.ok(n + "en oscuro la tarjeta y los renglones toman el color del tema", c1[0] != c0 and c1[0] == c1[1], (c0, c1))
        p.evaluate("()=>document.documentElement.removeAttribute('data-mode')"); p.wait_for_timeout(150)
        # atendidas
        p.click("#snAg .sn-ab:not(.sn-pm)"); p.wait_for_timeout(250); e = p.evaluate(VE)
        b.ok(n + "tocar «2 atendidas» las enseña, con su plata en verde", [f[0] for f in e["filas"]] == ["j3", "j4", "j5", "j0", "j1"] and e["filas"][3][2] and e["filas"][4][2], e["filas"])
        p.click("#snAg .sn-ab:not(.sn-pm)"); p.wait_for_timeout(200)
        # espacios libres
        libres = p.evaluate("()=>iaLibres(SEL,30).length")
        nh = int(re.match(r"\d+", e["hue"] or "0").group()) if e["hue"] else 0
        p.click("#snAg .sn-hue"); p.wait_for_timeout(500)
        o = p.evaluate("()=>({ch:[].slice.call(document.querySelectorAll('#snH .sn-chip')).map(function(c){return [c.textContent.trim(),c.getAttribute('aria-pressed')]}),msj:document.querySelector('#snH .sn-msj').textContent,wa:(document.querySelector('#snH a.sn-gra')||{getAttribute:function(){return ''}}).getAttribute('href')})")
        b.ok(n + "espacios libres: salen de las horas libres de la app, y la hoja trae uno por espacio, todos escogidos", libres > 0 and nh >= 1 and len(o["ch"]) == nh and all(c[1] == "true" for c in o["ch"]), (libres, nh, o["ch"]))
        b.ok(n + "el mensaje trae las horas, el link del negocio y un solo punto (error arreglado: «p. m..»)", "citalyapp.com/barberia-el-legado/reservar" in o["msj"] and ".." not in o["msj"] and "send?text=" in o["wa"] and "barberia-el-legado" in o["wa"] and all(c[0].split(" ")[0] in o["msj"] for c in o["ch"]), o["msj"])
        p.click("#snH .sn-chip"); p.wait_for_timeout(300)
        o2 = p.evaluate("()=>({pr:document.querySelector('#snH .sn-chip').getAttribute('aria-pressed'),msj:document.querySelector('#snH .sn-msj').textContent})")
        b.ok(n + "quitar un espacio lo saca del mensaje", o2["pr"] == "false" and len(o2["msj"]) < len(o["msj"]), o2)
        cierra(p)
        # hoja de la cita
        p.click('#snAg .sn-fi[data-i="j4"]'); p.wait_for_timeout(500)
        o = p.evaluate("()=>({h:document.querySelector('#snH h3').textContent,ac:[].slice.call(document.querySelectorAll('#snH .sn-ac>*')).map(function(x){return x.textContent.trim()}),ma:[].slice.call(document.querySelectorAll('#snH .sn-ma>*')).map(function(x){return x.textContent.trim()})})")
        b.ok(n + "tocar un renglón abre la hoja de esa cita: cuatro botones grandes y lo demás en lista", abierta(p) and o["h"] == "Kevin Rojas" and o["ac"] == ["Recordarle", "Llamar", "Cobrar", "Cambiar"] and "Editar la cita" in o["ma"] and "No vino" in o["ma"] and "Borrar la cita" in o["ma"] and "Rechazar la reserva" not in o["ma"], o)
        p.click('#snH [data-a="editar"]'); p.wait_for_timeout(500)
        b.ok(n + "«Cambiar» abre la cita de siempre para editarla", p.evaluate("()=>!!document.getElementById('jT')&&document.getElementById('jT').value.replace(/\\D/g,'')==='88881114'"))
        cierra(p)
        # confirmar la reserva nueva desde el renglón
        p.click('#snAg .sn-fi[data-i="j3"] .sn-pil'); p.wait_for_timeout(700)
        b.ok(n + "«Confirmar» del renglón confirma con la función de la app y abre el WhatsApp de ese cliente", p.evaluate("()=>jNow('j3').st") == "Confirmada" and "88881113" in (p.evaluate("()=>window.__SALIO||''")) and not abierta(p), p.evaluate("()=>[jNow('j3').st,window.__SALIO]"))
        # cobrar en un toque
        p.click('#snPx [data-a="cobrar"]'); p.wait_for_timeout(500)
        o = p.evaluate("()=>({h:(document.querySelector('#snH h3')||{}).textContent,to:(document.querySelector('#snH .sn-to')||{}).textContent,m:[].slice.call(document.querySelectorAll('#snH .sn-tre button')).map(function(x){return x.getAttribute('data-v')})})")
        b.ok(n + "«Cobrar» abre la hoja de la muestra: a quién, cuánto y tres formas de pago", o["h"] == "¿Cómo te pagó Andrés?" and plata(o["to"] or "") == 10500 and o["m"] == ["SINPE", "Efectivo", "Tarjeta"], o)
        p.click('#snH [data-v="Efectivo"]'); p.wait_for_timeout(350)
        b.ok(n + "un toque la deja pagada completa (guardado con la función de pagos de la app) y lo enseña", p.evaluate("()=>{var j=jNow('j2');return j.pays.length===1&&j.pays[0].m==='Efectivo'&&j.pays[0].a===10500&&j.st==='Confirmada'&&B.lastPay==='Efectivo'&&!!document.querySelector('#snH .sn-listo')}"), p.evaluate("()=>jNow('j2').pays"))
        p.wait_for_timeout(1500); e = p.evaluate(VE)
        b.ok(n + "la hoja se cierra sola y sale el aviso de siempre con «Enviar recibo»", not abierta(p) and "Pagado completo" in p.evaluate("()=>document.getElementById('toast').textContent"), p.evaluate("()=>document.getElementById('toast').textContent"))
        b.ok(n + "cita ya pagada sin atender: la tarjeta dice «ya pagó» y ofrece Terminar, no Cobrar otra vez (error arreglado)", "ya pagó" in e["px"] and e["bot"][0] == "Terminar", (e["px"], e["bot"]))
        p.click('#snPx [data-a="terminar"]'); p.wait_for_timeout(900)
        b.ok(n + "«Terminar» la marca Lista por el camino de siempre", p.evaluate("()=>jNow('j2').st") == "Lista")
        cierra(p); e = p.evaluate(VE)
        b.ok(n + "la que sigue pasa a ser la próxima y las atendidas suman", e["gr"] == "Marco Jiménez llega en" and e["h1"] == "3h12min" and e["ab"].startswith("3 atendidas") and plata(e["ab"]) == 326000, (e["gr"], e["h1"], e["ab"]))
        # terminar y cobrar desde la hoja, y el camino largo de cobros
        p.click('#snAg .sn-fi[data-i="j4"]'); p.wait_for_timeout(450); p.click('#snH [data-a="terminar"]'); p.wait_for_timeout(1000)
        b.ok(n + "«Terminar y cobrar»: queda Lista y pregunta cómo pagó, con el último método primero", p.evaluate("()=>jNow('j4').st") == "Lista" and p.evaluate("()=>(document.querySelector('#snH h3')||{}).textContent") == "¿Cómo te pagó Kevin?" and p.evaluate("()=>document.querySelector('#snH .sn-tre button').getAttribute('data-v')") == "Efectivo", p.evaluate("()=>(document.querySelector('#shC')||{}).textContent"))
        p.click('#snH [data-a="pagomas"]'); p.wait_for_timeout(500)
        b.ok(n + "«Pagó una parte o quedó debiendo» lleva a la hoja de pagos de siempre", p.evaluate("()=>!!document.getElementById('pyG')&&!!document.getElementById('pyD')"))
        cierra(p)
        # cambiar de estado y borrar
        p.click('#snAg .sn-fi[data-i="j5"]'); p.wait_for_timeout(450); p.click('#snH [data-v="No vino"]'); p.wait_for_timeout(900); cierra(p); e = p.evaluate(VE)
        b.ok(n + "«No vino» cambia el estado con el control de siempre y la cita pasa al renglón de terminadas", p.evaluate("()=>jNow('j5').st") == "No vino" and "1 sin atender" in e["ab"], e["ab"])
        p.once("dialog", lambda d: d.accept())
        p.click('#snPx .sn-qu span'); p.wait_for_timeout(450)   # j3 ya es «la que sigue»: su hoja se abre tocando el nombre en la tarjeta
        b.ok(n + "tocar el nombre en la tarjeta abre la hoja de esa cita", p.evaluate("()=>(document.querySelector('#snH h3')||{}).textContent") == "Marco Jiménez")
        p.click('#snH [data-a="borrar"]'); p.wait_for_timeout(900)
        b.ok(n + "«Borrar la cita» pregunta y borra por el camino de siempre, con su «Deshacer»", p.evaluate("()=>!jNow('j3')") and "Deshacer" in p.evaluate("()=>document.getElementById('toast').textContent"), p.evaluate("()=>document.getElementById('toast').textContent"))
        cierra(p)
        # ir a una cita atendida (aviso, buscador)
        p.evaluate("()=>goJob('j0')"); p.wait_for_timeout(450); e = p.evaluate(VE)
        b.ok(n + "ir a una cita ya atendida la enseña en la lista", "j0" in [f[0] for f in e["filas"]], e["filas"])
        # la hoja del día
        p.click("#snCab .sn-fe"); p.wait_for_timeout(500)
        o = p.evaluate("()=>[].slice.call(document.querySelectorAll('#snH .sn-sem button')).map(function(x){return [x.getAttribute('data-v'),x.getAttribute('aria-pressed'),x.querySelector('small').textContent]})")
        hoy = [x for x in o if x[0] == HOY_S]
        b.ok(n + "tocar el día abre la semana con cuántas citas hay cada día", len(o) == 7 and len(hoy) == 1 and hoy[0][1] == "true" and "citas" in hoy[0][2], o)
        p.click('#snH [data-a="mes"]'); p.wait_for_timeout(400)
        b.ok(n + "«Ver el mes completo» enseña el mes entero", p.evaluate("()=>document.querySelectorAll('#snH .sn-mes button').length") in (28, 29, 30, 31))
        p.click('#snH [data-a="fecha"]'); p.wait_for_timeout(350)
        man = p.evaluate("()=>addD(ymd(new Date()),1)")
        if p.evaluate("(d)=>!document.querySelector('#snH .sn-sem [data-v=\"'+d+'\"]')", man): p.click('#snH [data-a="sem"][data-v="7"]'); p.wait_for_timeout(300)
        p.click('#snH .sn-sem [data-v="%s"]' % man); p.wait_for_timeout(600); e = p.evaluate(VE)
        b.ok(n + "escoger mañana cambia el día: «Día libre» con el link y Agendar / Compartir", not abierta(p) and e["fe"].startswith("Mañana, ") and e["h1"] == "Día libre" and e["bot"] == ["Agendar", "Compartir mi link"] and "citalyapp.com/barberia-el-legado/reservar" in e["px"], (e["fe"], e["h1"], e["bot"]))
        p.click('#snPx [data-a="agendar"]'); p.wait_for_timeout(600)
        b.ok(n + "«Agendar» abre la cita nueva de siempre", abierta(p) and p.evaluate("()=>!!document.getElementById('jT')"))
        cierra(p)
        p.evaluate("()=>{SEL=ymd(new Date());renderAg()}"); p.wait_for_timeout(300)
        # lo demás de la Agenda de siempre, a un toque
        p.click("#snAg .sn-pm"); p.wait_for_timeout(500)
        b.ok(n + "«Semana, mes y más» enseña lo demás de la Agenda de siempre", p.evaluate(VE)["viejo"] >= 2)
        p.click("#snAg .sn-pm"); p.wait_for_timeout(300)
        b.ok(n + "y lo vuelve a guardar", p.evaluate(VE)["viejo"] == 0)
        b.ok(n + "sin errores ni HTML mal cerrado", not p.errs and not html_mal(p), (p.errs, html_mal(p)))

    # ---- con el menú de abajo ----
    p = b.abrir("/app/?sencilla=1", datos, u, espera=2400, ancho=390, alto=760, antes=RELOJ)   # el menú de abajo ya viene encendido para todos
    p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click()}"); e = p.evaluate(VE)
    mas = p.evaluate("()=>{var c=document.querySelector('nav.tabs .mb-cb');return c?Math.round(c.getBoundingClientRect().top):null}")
    b.ok("Con el menú de abajo (ya encendido para todos): la tarjeta queda encima de la barra y del «+», sin tocarlos", p.evaluate("()=>!!window.CITALY_SENCILLA&&!!window.CITALY_MENU") and e["rpx"] and mas is not None and e["rpx"][3] <= mas and not p.errs, (e["rpx"], e["rnav"], mas, p.errs))
    # ---- día cerrado: todas atendidas ----
    d3, u3 = datos_de(todas=True)
    p = b.abrir("/app/?sencilla=1", d3, u3, espera=2400, ancho=390, alto=760, antes=reloj(17, 40))
    e = p.evaluate(VE)
    o = p.evaluate("()=>({li:[].slice.call(document.querySelectorAll('#snAg .sn-cie li b')).map(function(x){return x.textContent}),seg:document.querySelectorAll('#snAg .sn-rep i').length,fp:(document.querySelector('#snAg .sn-fp')||{}).textContent||'',tot:cierreTxt(SEL).tot})")
    b.ok("Día terminado: «Hoy entraron» con lo cobrado y cuántas atendió, sin tarjeta", e["gr"] == "Hoy entraron" and plata(e["h1"]) == 41500 and e["h2"].startswith("6 citas atendidas") and not e["pxv"], (e["gr"], e["h1"], e["h2"]))
    b.ok("«De dónde salió»: un tramo por servicio y la suma calza con el cierre de la app (error arreglado: usaba otra cuenta)", o["seg"] == 4 and sum(plata(x) for x in o["li"]) == o["tot"] == 41500 and "SINPE" in o["fp"], o)
    b.ok("Día terminado sin errores", not p.errs and not html_mal(p), (p.errs, html_mal(p)))
    # ---- día sin citas ----
    d2, u2 = datos_de(citas=False)
    p = b.abrir("/app/?sencilla=1", d2, u2, espera=2400, ancho=390, alto=760, antes=RELOJ)
    e = p.evaluate(VE)
    b.ok("Día sin citas: «Día libre», el link listo para copiar y Agendar / Compartir mi link", e["h1"] == "Día libre" and e["bot"] == ["Agendar", "Compartir mi link"] and e["blo"] == [] and not p.errs, (e["h1"], e["bot"], p.errs))
    # ---- con menos movimiento ----
    p = b.abrir("/app/?sencilla=1", datos, u, espera=2400, ancho=390, alto=760, antes=RELOJ, reducir=True)
    p.click('#snPx [data-a="cobrar"]'); p.wait_for_timeout(400); p.click('#snH [data-v="SINPE"]'); p.wait_for_timeout(1100)
    b.ok("Con «reducir movimiento»: cobrar igual guarda y cierra la hoja", p.evaluate("()=>jNow('j2').pays.length") == 1 and not abierta(p) and not p.errs, p.errs)

    # Mismo horario, distinto profesional. El botón de cada cita conserva su destino.
    juntas, u = datos_de()
    juntas["biz/U1/jobs/j3"]["time"] = "11:00"
    p = b.abrir("/app/", juntas, u, espera=2400, ancho=360, alto=760, antes=RELOJ)
    p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click()}")
    p.wait_for_timeout(400)
    sel = '#snAg .sn-dia button[data-i="%s"]'
    a, z = [p.locator(sel % i).bounding_box() for i in ("j2", "j3")]
    b.ok("Dos citas a las 11 se alinean en filas distintas", a and z and abs(a["x"]-z["x"]) < 1
         and (a["y"]+a["height"] <= z["y"] or z["y"]+z["height"] <= a["y"]), (a, z))
    for i, esperado in (("j2", "Andrés Quesada"), ("j3", "Marco Jiménez")):
        p.locator(sel % i).click(timeout=4000)
        p.wait_for_timeout(450)
        b.ok("La barra abre la cita de " + esperado, abierta(p) and p.inner_text("#snH h3") == esperado and not p.errs, p.errs)
        cierra(p)
