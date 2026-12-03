"""Repaso de estilo de TODA la app del dueño (29 nov, después del estilo tipo iPhone y de los videos del celular de Esteban).

Para cada pantalla (Agenda, Clientes, Números, Ajustes y cada grupo, y cada hoja que se puede abrir) revisa:
- ancho:       la página o la hoja se ensancha más que la pantalla
- desliza:     una fila que hay que deslizar de lado (salvo las pocas que son así a propósito: PERMITIDO_DESLIZAR)
- cortado:     texto que no cabe dentro de un botón, ficha, etiqueta o píldora (sin «…» a propósito)
- encima:      dos cosas tocables montadas una sobre otra
- barra:       al llegar al final, lo último queda debajo de la barra de abajo o del «+»
- velo:        la franja de abajo (por donde pasa el contenido bajo la barra) no está tapada por el velo del fondo
- principal:   en una hoja, el botón principal no se alcanza al bajar hasta el final
- encabezado:  el encabezado fijo de una hoja (título + ✕) sin fondo propio: la lista se leía por debajo (Novedades)
- grupo:       al volver a Ajustes con un grupo abierto, la página del grupo no tapa toda la pantalla
- dias:        los 7 días de la semana no caben en un renglón
- entrada:     texto de un campo que no cabe (se corta)
- cero:        un botón con texto que mide 0
- js:          errores de JavaScript
Además anota, sin hacer fallar, botones de menos de 40 px y textos con contraste < 4,5:1 (informe al final).

Muestrea: negocio nuevo y vacío, negocio con mucho (nombres largos, 40 citas, 300 clientes, 40 servicios, notas largas,
montos grandes), planes Prueba/Arranque/Turbo/Nitro, módulos vehículo e insumos, «Elegir con quién», a domicilio;
360/390/412/430 px y compu 1280; claro, oscuro, 4 temas de temas.js (con foto, con vidrio, muy claro, muy oscuro), Laca y Perla.
Con TEMA=laca|perla solo corre el muestreo corto con ese tema puesto.
"""
import datetime, json, os, sys, time
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, html_mal

HOY = datetime.date.today()
TEMA = os.environ.get("TEMA")
CLAVES = "neg svc veh hor look res web dom ref fot vid est ia stp why dep mode gcal help inst ntf px rev faq plan nov welcome quien unit".split()
EXTRAS = [("equipo", "()=>document.getElementById('teamRow').click()"), ("insumos", "()=>document.getElementById('insRow').click()"),
          ("cierre de caja", "()=>cierreSheet(ymd(new Date()))"), ("nuevo cliente", "()=>cliForm(null)"), ("varios clientes", "()=>cliBulk()"),
          ("nueva cita", "()=>openJob(null,{})"), ("editar cita", "()=>{var j=JOBS.filter(j=>j.st==='Por confirmar')[0]||JOBS[0];if(j)openJob(j)}"),
          ("cobrar", "()=>{var j=JOBS.filter(j=>j.st==='Lista')[0]||JOBS[0];if(j)paySheet(j)}"), ("nuevo gasto", "()=>document.getElementById('addExp').click()"),
          ("atajos", "()=>favSheet()"), ("plan", "()=>planSheet()"), ("cliente", "()=>{go('clientes');var c=document.querySelector('#cList .cl');c&&c.click()}"),
          ("apariencia: fondos", "()=>APA.sheet('f')"), ("apariencia: extras", "()=>APA.sheet('e')")]
PERMITIDO_DESLIZAR = ".cvL, .tl, .mapc, pre, textarea"  # carrusel de portadas, mapa y textos largos


def mucho():
    """Negocio con mucho de todo."""
    svcs = [{"id": "s%d" % i, "n": ("Lavado premium con encerado y aspirado profundo %d" % i) if i % 5 == 0 else "Servicio %d" % i,
             "p": 125000 + i * 1000, "d": 60, "ic": "✨"} for i in range(40)]
    pros = [{"k": i, "n": n, "sv": [], "days": []} for i, n in enumerate(["Carlos", "Luis Fernando", "Ana", "María José"])]
    d, u = negocio(name="Detailing y Lavado Profesional Hermanos Rodríguez de Cartago", services=svcs, home=True, rev="https://g.page/r/x",
                   mods={"vehiculo": True, "insumos": True}, veh=[{"n": "Sedán o hatchback", "x": 0}, {"n": "SUV o pick-up", "x": 5000}],
                   zones=[{"n": "Alajuela centro", "mode": 0, "days": []}, {"n": "Heredia", "mode": 1, "fee": 2000, "days": [1, 3, 5]}],
                   quien=True, quienAt=1, pros=pros, lanes=4, cierre={}, ins=[{"n": "Polímero líquido", "q": 3, "u": "botellas", "min": 1}])
    sts = ["Por confirmar", "Confirmada", "Lista", "Confirmada", "No vino", "Cancelada"]
    for k in range(40):
        f = (HOY + datetime.timedelta(days=k % 4)).isoformat()
        jid = "J%02d" % k
        d["biz/U1/jobs/" + jid] = {"id": jid, "cli": "María Fernanda de los Ángeles Rodríguez Solano %d" % k if k % 3 == 0 else "Cliente %d" % k,
                                   "tel": "8%07d" % (1000 + k), "items": ["Lavado premium con encerado y aspirado profundo 0"], "lines": [{"n": "Lavado premium", "p": 1250000}],
                                   "date": f, "time": "%02d:%s" % (7 + (k // 2) % 10, "00" if k % 2 else "30"), "dur": 60, "sub": 1250000, "disc": 0, "fee": 0,
                                   "total": 1250000, "st": sts[k % 6], "at": 1, "src": "app", "web": k % 6 == 0, "who": "Ana" if k % 2 else "", "wk": 2 if k % 2 else -1,
                                   "note": "Nota larga: el cliente pide revisar los focos traseros y el techo, trae el carro muy sucio de barro" if k % 4 == 0 else "",
                                   "ubic": "9.9%d,-84.1%d" % (k % 9, k % 7) if k % 2 else "", "pays": [{"m": "SINPE", "a": 50000, "at": 1}] if sts[k % 6] == "Lista" else None}
    for k in range(300):
        d["biz/U1/jobs/H%03d" % k] = {"id": "H%03d" % k, "cli": "Cliente histórico %d" % k, "tel": "7%07d" % k, "items": ["Servicio 1"], "lines": [{"n": "Servicio 1", "p": 9000}],
                                      "date": (HOY - datetime.timedelta(days=5 + k % 200)).isoformat(), "time": "09:00", "dur": 60, "total": 9000, "st": "Lista", "at": 1}
    for k in range(6):
        d["biz/U1/exp/E%d" % k] = {"n": "Gasto de materiales %d" % k, "a": 35000 + k, "d": HOY.isoformat(), "at": 1}
    for x in list(d):
        if x.startswith("biz/U1/jobs/") and d[x].get("pays") is None:
            d[x].pop("pays", None)
    return d, u


def vacio():
    d, u = negocio(name="Barbería Nueva", services=[], onb={}, type="barberia")
    return d, u


def tema_js(t):
    if TEMA:
        return ""
    o = {"claro": ("light", None), "oscuro": ("dark", None), "laca": (None, {"pack": "laca"}), "perla": (None, {"pack": "perla"}),
         "foto": ("light", {"bg": "playa", "glass": 1}), "vidrio": (None, {"pack": "pacifico", "glass": 1}), "muy claro": (None, {"pack": "marmol"}),
         "muy oscuro": (None, {"pack": "carbono"}), "neón": (None, {"pack": "neon"})}[t]
    s = ""
    if o[0]:
        s += "localStorage.setItem('citaly_mode',%s);" % json.dumps(o[0])
    if o[1]:
        s += "localStorage.setItem('citaly_ap',%s);" % json.dumps(json.dumps(o[1]))
    return "try{" + s + "}catch(e){};"


# (nombre, datos, plan, tema, ancho, hojas: "todas" | "algunas" | "")
if TEMA:
    ESCENAS = [("mucho", mucho, "nitro", TEMA, 390, "todas"), ("vacío", vacio, "prueba", TEMA, 360, "algunas")]
else:
    ESCENAS = [("mucho", mucho, "nitro", "claro", 360, "todas"), ("mucho", mucho, "nitro", "perla", 390, "todas"),
               ("mucho", mucho, "turbo", "laca", 412, "algunas"), ("mucho", mucho, "nitro", "foto", 430, "algunas"),
               ("mucho", mucho, "nitro", "oscuro", 1280, "algunas"), ("vacío", vacio, "prueba", "oscuro", 360, "algunas"),
               ("vacío", vacio, "arranque", "muy claro", 390, "algunas"), ("mucho", mucho, "arranque", "vidrio", 360, ""),
               ("mucho", mucho, "nitro", "muy oscuro", 390, ""), ("mucho", mucho, "nitro", "neón", 360, "")]
if os.environ.get("REPASO_SOLO"):  # para depurar: REPASO_SOLO=0,3 corre solo esas escenas
    ESCENAS = [ESCENAS[int(i)] for i in os.environ["REPASO_SOLO"].split(",")]
ALGUNAS = ["neg", "svc", "veh", "hor", "dom", "quien", "mode", "nov", "ia", "web", "nueva cita", "editar cita", "cobrar", "cliente", "atajos", "insumos"]

REVISA = open(os.path.join(os.path.dirname(__file__), "repaso_estilo.js"), encoding="utf-8").read()

with Banco() as b:
    t0 = time.time()
    poco_toque, poco_contraste = {}, {}
    for nombre, fdatos, plan, tema, ancho, hojas in ESCENAS:
        d, u = fdatos()
        p = abrir_app(b, d, u, plan, ancho=ancho, antes=tema_js(tema) + "window.__REV=1;")
        p.add_script_tag(content=REVISA)
        p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click()}")
        p.wait_for_timeout(300)
        et = "[%s · %s · %s · %d px]" % (nombre, plan, tema, ancho)
        mal = []

        def anota(donde, r):
            for k, v in r["mal"].items():
                mal.extend("%s · %s: %s" % (donde, k, x) for x in v)
            for x in r["toque"]:
                poco_toque.setdefault(x, set()).add(tema)
            for x in r["contraste"]:
                poco_contraste.setdefault(x, set()).add(tema)

        # vistas
        for v in ("agenda", "clientes", "numeros", "ajustes"):
            p.evaluate("v=>{closeSheet(true);go(v);window.scrollTo(0,0)}", v); p.wait_for_timeout(350)
            anota(v, p.evaluate("()=>REV.vista()"))
        if ancho < 1024:
            for g in ("neg", "res", "web", "avi", "app", "pln"):
                ok = p.evaluate("g=>{var b=document.querySelector('#ajHub [data-g=\"'+g+'\"]');if(!b||b.hidden)return false;AJ.open(g);return true}", g)
                if ok:
                    p.wait_for_timeout(650)
                    anota("ajustes/" + g, p.evaluate("()=>REV.vista(document.querySelector('.ajPg.on'))"))
            # volver a Ajustes con un grupo abierto (Laca/Perla animan la vista al entrar)
            p.evaluate("()=>{AJ.open('neg')}"); p.wait_for_timeout(600)
            p.evaluate("()=>go('numeros')"); p.wait_for_timeout(300)
            anota("ajustes al volver", p.evaluate("()=>{go('ajustes');document.getAnimations().forEach(a=>{try{a.pause();a.currentTime=30}catch(e){}});return REV.grupo()}"))
            p.evaluate("()=>{document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});AJ.close();go('agenda')}"); p.wait_for_timeout(400)
        # hojas
        lista = []
        if hojas:
            lista = [(k, "k=>openSet(k)") for k in CLAVES] + [(n, js) for n, js in EXTRAS]
            if hojas == "algunas":
                lista = [x for x in lista if x[0] in ALGUNAS]
        for k, js in lista:
            p.evaluate("()=>{closeSheet(true);go('agenda')}"); p.wait_for_timeout(120)
            if js.startswith("k=>"):
                p.evaluate(js, k)
            else:
                p.evaluate(js)
            p.wait_for_timeout(550)
            if not p.evaluate("()=>document.getElementById('sh').classList.contains('on')"):
                continue
            anota("hoja " + k, p.evaluate("()=>REV.hoja()"))
        # buscador
        p.evaluate("()=>{closeSheet(true);document.getElementById('srTop').click()}"); p.wait_for_timeout(400)
        p.evaluate("()=>{var i=document.getElementById('srI');i.value='ho';i.dispatchEvent(new Event('input'))}"); p.wait_for_timeout(200)
        anota("buscador", p.evaluate("()=>REV.vista(document.querySelector('#srch .spn'))"))
        p.keyboard.press("Escape")
        for x in mal:
            print("   ⚠️ " + x)
        b.ok("%s %d pantallas sin defectos de estilo" % (et, 4 + len(lista)), not mal, "%d defectos (lista arriba, con ⚠️)" % len(mal))
        b.ok("%s sin errores de JS ni HTML roto" % et, not p.errs and not html_mal(p), (p.errs[:3], html_mal(p)[:1]))
        p.context.close()

    print("\nInforme (no hace fallar): botones de menos de 40 px")
    for x, ts in sorted(poco_toque.items())[:40]:
        print("   ·", x, "—", ", ".join(sorted(ts)))
    print("Informe (no hace fallar): contraste de texto < 4,5:1 (por tema)")
    for x, ts in sorted(poco_contraste.items())[:60]:
        print("   ·", x, "—", ", ".join(sorted(ts)))
    print("(%d s)" % (time.time() - t0))
