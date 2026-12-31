"""Asistente de WhatsApp en el número del negocio · cupo del mes, otro WhatsApp con código y «guardada» (26 dic 2026).
Contrato 2, punto 10. El Worker es de mentira.
U. «Usaste X de Y respuestas este mes»: Y sale siempre de uso.tope. Aviso al 80 % y, al llegar, contesta el dueño. Ningún número escrito en la app.
C. El otro WhatsApp del dueño no vale hasta comprobarlo: la pantalla enseña el código y no dice «guardado» antes de tiempo.
G. «Guardada» solo si el Worker lo dice."""
import os, re, sys, time
sys.path.insert(0, os.path.dirname(__file__))
from asistente_ayuda import *

VISTA = "()=>{var a=document.getElementById('awa');return a?a.innerText:''}"
C1 = '#awa .awC[data-n="0"] '
AVISOS = "()=>{if(!window.__T){window.__T=[];var t=toast;toast=function(x){__T.push(String(x));return t.apply(this,arguments)}}return __T}"
TEL = "50670000001"


def det(p, k):
    p.evaluate("k=>{var d=document.querySelector('#awA details[data-k=\"'+k+'\"]');if(d&&!d.open)d.open=true}", k); p.wait_for_timeout(150)


def hay(p, s):
    return p.query_selector(s) is not None


def txt(p, s):
    e = p.query_selector(s); return re.sub(r"\s+", " ", e.inner_text()) if e else ""


def uso(w, b):
    p = None
    # los topes son inventados a propósito: ninguno es 500, 900 ni 1.000
    for n, t, que in ((0, 37, "nada"), (29, 37, "nada"), (30, 37, "ocho"), (36, 37, "ocho"), (37, 37, "tope"), (40, 37, "tope"), (559, 700, "nada"), (560, 700, "ocho"), (4, 5, "ocho"), (1, 1, "tope")):
        if p: p.evaluate("()=>closeSheet()"); p.wait_for_timeout(420)
        w.nuevo(b, **con(uso={"n": n, "tope": t}))
        p = p or abrir(b, w); panel(p); esperar(p, "()=>!!document.getElementById('awU')")
        v = "tope" if hay(p, "#awTope") else "ocho" if hay(p, "#awOch") else "nada"
        b.ok("U %d de %d: lo dice, y avisa «%s»" % (n, t, que), txt(p, "#awU") == "Usaste %d de %d respuestas este mes" % (n, t) and v == que, [txt(p, "#awU"), v])
        if (n, t) == (30, 37): b.ok("U al 80 % dice cuántas van y cuántas quedan", all(x in txt(p, "#awOch") for x in ("30 de 37", "quedan 7")), txt(p, "#awOch"))
        if (n, t) == (36, 37): b.ok("U si queda una, lo dice en singular", "queda 1" in txt(p, "#awOch") and "quedan" not in txt(p, "#awOch"), txt(p, "#awOch"))
        if (n, t) == (37, 37): b.ok("U al llegar: se acabaron, y sigue contestando el dueño", "Se acabaron las de este mes" in txt(p, "#awTope") and "seguís contestando vos" in txt(p, "#awTope") and "mes que viene" in txt(p, "#awTope"), txt(p, "#awTope"))
        if (n, t) == (37, 37): v1 = p.evaluate(VISTA)
    b.ok("U el panel no trae ningún tope escrito", not re.search(r"\b(300|400|500|600|900|1[ .\u00a0\u202f]?000)\b", v1), v1[:300])
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(420)
    # se pasa del 80 % contestando desde aquí
    w.nuevo(b, **con(uso={"n": 7, "tope": 10}, modo="directo")); panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2"); a = hay(p, "#awOch")
    p.fill(C1 + "textarea", "Hola"); p.click(C1 + '[data-a="env"]'); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===1")
    b.ok("U la que lo lleva al 80 % hace salir el aviso ahí mismo", not a and "8 de 10" in txt(p, "#awOch") and "8 de 10" in txt(p, "#awU"), [a, txt(p, "#awOch")])
    # el Worker dice «tope» y la pantalla todavía no lo sabía
    w.pide(hacer="negocio", pone={"uso": {"n": 10, "tope": 10}}); p.fill(C1 + "textarea", "Otra"); p.click(C1 + '[data-a="env"]'); esperar(p, "()=>!!document.getElementById('awTope')", 3000)
    b.ok("U si el Worker contesta «tope», la pantalla se pone al día y no borra lo escrito", hay(p, "#awTope") and "10 de 10" in txt(p, "#awU") and p.input_value(C1 + "textarea") == "Otra", [txt(p, "#awU"), txt(p, C1 + ".err")])
    # pausado y con aviso: salen los dos; apagado en Citaly: solo eso
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(420); w.nuevo(b, **con(uso={"n": 9, "tope": 10}, activo=False)); panel(p); esperar(p, "()=>!!document.getElementById('awPau')")
    b.ok("U en pausa y casi sin respuestas: dice las dos cosas", hay(p, "#awPau") and hay(p, "#awOch"))
    # sin tope o sin cuenta no se inventa ningún número
    for u, dice_ in (({"n": 5}, "Usaste 5 respuestas este mes"), ({"n": 5, "tope": 0}, "Usaste 5 respuestas este mes"), ({"n": 5, "tope": "muchas"}, "Usaste 5 respuestas este mes"), (None, "No se pudo contar las respuestas de este mes"), ({"tope": 50}, "No se pudo contar las respuestas de este mes")):
        p.evaluate("()=>closeSheet()"); p.wait_for_timeout(420); w.nuevo(b, **con(uso=u)); panel(p); esperar(p, "()=>!!document.getElementById('awU')")
        b.ok("U uso %r: «%s»" % (u, dice_), txt(p, "#awU") == dice_ and not hay(p, "#awTope") and not hay(p, "#awOch"), txt(p, "#awU"))
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(420); w.nuevo(b); panel(p); t = p.evaluate(VISTA)
    b.ok("U antes de conectar: dice que se detiene, sin prometer un número", "tope de respuestas al mes" in t and not re.search(r"\b(300|400|500|600|900|1[ .\u00a0\u202f]?000)\b", t), t[-500:])
    b.ok("U sin errores de JS y el HTML bien cerrado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]]); p.context.close()


def codigo(w, b):
    w.nuevo(b, **con()); p = abrir(b, w); panel(p); p.evaluate(AVISOS); det(p, "avi")
    p.fill("#awTl", TEL); p.click("#awTs"); esperar(p, "()=>!!document.getElementById('awPd')", 3000)
    n = w.ver()["N"]["U1"]; cod = (n["pendiente"] or {}).get("codigo", "?"); v = txt(p, "#awPd")
    b.ok("C al guardarlo enseña el código, desde qué teléfono y a qué número", txt(p, "#awCo") == cod and "0001" in v and "4321" in v and TEL not in p.content(), v)
    b.ok("C dice hasta qué hora sirve", re.search(r"hasta las \d{1,2}:\d\d", v) is not None, v)
    b.ok("C y no dice «Guardado» ni que ya avisa ahí", not any("Guardado" in x for x in p.evaluate("()=>__T")) and "A otro WhatsApp" not in p.evaluate(VISTA) and not hay(p, "#awTq"), p.evaluate("()=>__T"))
    b.ok("C mientras se ve, el código no queda guardado en el teléfono ni en Firebase", cod not in p.evaluate("()=>JSON.stringify(localStorage)+JSON.stringify(sessionStorage)+location.href+JSON.stringify(window.__DB)"))
    p.evaluate("()=>{__T.length=0}"); p.click("#awPv"); p.wait_for_timeout(350)
    b.ok("C «Ya lo mandé» sin que haya llegado: lo dice y el código sigue", "no llega" in txt(p, "#awPe") and txt(p, "#awCo") == cod, txt(p, "#awPe"))
    w.pide(hacer="escribe", tel=TEL, texto=cod); p.click("#awPv"); esperar(p, "()=>!document.getElementById('awPd')", 3000)
    b.ok("C cuando llega: «Listo» y queda ese número", any("Listo ✓" in x for x in p.evaluate("()=>__T")) and hay(p, "#awTq") and "0001" in p.get_attribute("#awTl", "placeholder"), p.evaluate("()=>__T"))
    # cambiarlo por otro: el de antes sigue hasta que el nuevo se compruebe
    det(p, "avi"); p.fill("#awTl", "50670000002"); p.click("#awTs"); esperar(p, "()=>!!document.getElementById('awPd')", 3000)
    b.ok("C al cambiarlo, dice que mientras tanto avisa al de antes", "0002" in txt(p, "#awPd") and "0001" in txt(p, "#awPd") and hay(p, "#awTq"), txt(p, "#awPd"))
    # otro ajuste guardado mientras tanto no borra el código
    p.evaluate("()=>{var x=document.getElementById('awOn');x.checked=false;x.onchange()}"); p.wait_for_timeout(350)
    b.ok("C guardar otro ajuste no quita el código de la pantalla", hay(p, "#awPd"))
    # si se comprueba mientras el dueño guarda otra cosa, el código viejo no se queda a la vista
    w.pide(hacer="escribe", tel="50670000002", texto=txt(p, "#awCo")); p.evaluate("()=>{var x=document.getElementById('awOn');x.checked=true;x.onchange()}"); p.wait_for_timeout(350)
    b.ok("C si ya se comprobó, al guardar otro ajuste el código se va", not hay(p, "#awPd") and "0002" in p.get_attribute("#awTl", "placeholder"), txt(p, "#awPd"))
    det(p, "avi"); p.fill("#awTl", TEL); p.click("#awTs"); esperar(p, "()=>!!document.getElementById('awPd')", 3000); w.pide(hacer="escribe", tel=TEL, texto=txt(p, "#awCo")); p.click("#awPv"); esperar(p, "()=>!document.getElementById('awPd')", 3000)
    det(p, "avi"); p.fill("#awTl", "50670000002"); p.click("#awTs"); esperar(p, "()=>!!document.getElementById('awPd')", 3000)
    # cinco malos lo anulan
    p.evaluate("()=>{__T.length=0}")
    for i in range(5): w.pide(hacer="escribe", tel="50670000002", texto="000000x")
    det(p, "avi"); p.click("#awPv"); esperar(p, "()=>!document.getElementById('awPd')", 3000)
    b.ok("C anulado: no dice «Listo», explica cómo pedir otro y el de antes sigue", not any("Listo" in x for x in p.evaluate("()=>__T")) and "ya no sirve" in txt(p, "#awTe") and "0001" in p.get_attribute("#awTl", "placeholder"), [p.evaluate("()=>__T"), txt(p, "#awTe")])
    # quitar
    p.click("#awTq"); esperar(p, "()=>!document.getElementById('awTq')"); b.ok("C se quita", w.ver()["N"]["U1"]["avisoTel"] == "" and any("Número quitado" in x for x in p.evaluate("()=>__T")))
    # respuestas raras: nunca «guardado» ni un código que no es
    for da in ({"avisoTel": "", "avisoPendiente": {"tel": "9999", "codigo": "123456", "vence": 9e12}}, {"avisoTel": "", "avisoPendiente": {"tel": "0001", "codigo": "<b>1</b>", "vence": 9e12}}, {"avisoTel": "", "avisoPendiente": {"tel": "0001"}}, {"avisoTel": "", "avisoPendiente": None}, {"avisoTel": "", "avisoPendiente": "123456"}):
        p.evaluate("()=>{__T.length=0}"); det(p, "avi"); p.fill("#awTl", TEL); w.falla("ajustes", da=da, st=200, veces=1); p.click("#awTs"); p.wait_for_timeout(350)
        b.ok("C respuesta rara %r: no lo da por bueno" % (da["avisoPendiente"],), "No quedó guardado" in txt(p, "#awTe") and not any("✓" in x for x in p.evaluate("()=>__T")) and p.input_value("#awTl") == TEL, [txt(p, "#awTe"), p.evaluate("()=>__T")])
    b.ok("C el código no queda en el teléfono ni en la dirección", cod not in p.evaluate("()=>JSON.stringify(localStorage)+JSON.stringify(sessionStorage)+location.href") and cod not in p.evaluate("()=>JSON.stringify(window.__DB)"))
    b.ok("C sin errores de JS y el HTML bien cerrado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]]); p.context.close()
    # solo, sin tocar nada: la revisión de cada 30 s
    w.nuevo(b, **con()); p = abrir(b, w); p.clock.install(); panel(p); p.evaluate(AVISOS); det(p, "avi"); p.fill("#awTl", TEL); p.click("#awTs"); esperar(p, "()=>!!document.getElementById('awPd')", 3000)
    cod = (w.ver()["N"]["U1"]["pendiente"] or {}).get("codigo", "?"); p.fill("#awTl", "5067"); w.pide(hacer="escribe", tel=TEL, texto=cod)
    p.clock.fast_forward(30000); esperar(p, "()=>!document.getElementById('awPd')", 3000)
    b.ok("C sin tocar nada, la pantalla se entera y lo dice una vez", sum("Listo ✓" in x for x in p.evaluate("()=>__T")) == 1 and not hay(p, "#awPd"), p.evaluate("()=>__T"))
    b.ok("C y no borra lo que estaba escribiendo ahí", p.input_value("#awTl") == "5067", p.input_value("#awTl"))
    # Sin código, cada revisión igualmente actualiza cupo y estado. Exigir una sola
    # lectura de cada ruta por vuelta, sin otra consulta específica del código.
    k = len(w.pedidos())
    for n in (29, 30, 37):
        w.pide(hacer="negocio", pone={"uso": {"n": n, "tope": 37}})
        p.clock.fast_forward(30000)
        ok = esperar(p, "()=>document.getElementById('awU').textContent==='Usaste %d de 37 respuestas este mes'" % n)
        b.ok("C sin código, la revisión actualiza el cupo a %d de 37" % n, ok and hay(p, "#awOch") == (n == 30)
             and hay(p, "#awTope") == (n == 37), txt(p, "#awU"))
    r = w.pedidos()[k:]
    b.ok("C sin código, tres revisiones sin consultas extra ni escrituras",
         [(x["m"], x["r"], x["st"]) for x in r] == [("GET", "/negocio/pendientes", 200), ("GET", "/negocio/estado", 200)] * 3
         and all(x["pide"] == {"negocio": "U1"} for x in r), [x["r"] for x in r])
    b.ok("C al revisar de nuevo no repite «Listo», no vuelve el código y conserva el borrador",
         sum("Listo ✓" in x for x in p.evaluate("()=>__T")) == 1 and not hay(p, "#awPd") and p.input_value("#awTl") == "5067")
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(450); b.ok("C al cerrar no queda nada en la página", "0001" not in p.evaluate("()=>{var a=document.getElementById('awa');return a?a.innerHTML:''}"))
    p.clock.fast_forward(30000); p.wait_for_timeout(250)
    b.ok("C sin panel no hay consultas de estado ni de pendientes", len(w.pedidos()) == k + len(r), [x["r"] for x in w.pedidos()[k+len(r):]])
    p.context.close()
    # abre el panel y ya había un código esperando
    w.nuevo(b, **con(pendiente={"tel": "50670000003", "codigo": "004217", "vence": int(time.time() * 1000) + 300000, "malos": 0})); p = abrir(b, w); panel(p); det(p, "avi")
    b.ok("C al volver a abrir, el código sigue ahí con sus ceros", txt(p, "#awCo") == "004217" and "Falta el código" in p.evaluate("()=>document.querySelector('#awA details[data-k=\"avi\"] summary').innerText"), txt(p, "#awPd")); p.context.close()
    # ¿le puede avisar ahora? El Worker lo dice
    for v, si, no in (("cerrado", "Ahora no te puede avisar ahí", "sí te puede avisar"), ("abierto", "Ahora mismo sí te puede avisar", "Ahora no te puede"), ("", "últimas 24 horas", "Ahora"), ("raro", "últimas 24 horas", "Ahora")):
        w.nuevo(b, **con(avisoTel=TEL, avisoWhatsapp=v)); p = abrir(b, w); panel(p); det(p, "avi"); t = txt(p, '#awA details[data-k="avi"]')
        b.ok("C avisoWhatsapp «%s»" % v, si in t and no not in t.replace("Por ahora", ""), t[-300:]); p.context.close()


def guardada(w, b):
    w.nuevo(b, **con()); p = abrir(b, w); panel(p); p.evaluate(AVISOS)
    def una(guardar, da=None, directo=False):
        p.evaluate("()=>{closeSheet();__T.length=0}"); p.wait_for_timeout(420); w.nuevo(b, **con(modo="directo" if directo else "confirmar")); panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2")
        p.fill(C1 + "textarea", "Sí hacemos")
        if guardar: p.check(C1 + "[data-g]")
        if da is not None: w.falla("responder" if directo else "aprobar", da=dict({"estado": "salio", "texto": "x", "huella": "y"}, **da), st=200, veces=1)
        p.click(C1 + '[data-a="env"]')
        if not directo: esperar(p, "()=>!!document.querySelector('#awa [data-a=\"si\"]')"); p.click(C1 + '[data-a="si"]')
        esperar(p, "()=>__T.length>0", 3000); return " ".join(p.evaluate("()=>__T"))
    for d in (False, True):
        m = "directo" if d else "confirmar"
        t = una(True, directo=d); b.ok("G %s: pidió guardarla y quedó" % m, "Enviada ✓ y guardada" in t, t)
        t = una(False, directo=d); b.ok("G %s: no la pidió guardar: solo «Enviada»" % m, t == "Enviada ✓", t)
        t = una(True, {"guardada": False}, d); b.ok("G %s: salió pero NO quedó guardada: lo dice" % m, "Enviada ✓" in t and "no quedó guardada" in t, t)
        t = una(True, {}, d); b.ok("G %s: el Worker no dice si la guardó: no se afirma" % m, "Enviada ✓" in t and "y guardada" not in t and "Lo que aprendió" in t, t)
        t = una(True, {"guardada": "true"}, d); b.ok("G %s: «true» en texto no cuenta" % m, "y guardada" not in t, t)
    b.ok("G sin errores de JS", not p.errs, p.errs[:2]); p.context.close()


PARTES = {"U": uso, "C": codigo, "G": guardada}
with WorkerMentira() as w, Banco() as b:
    for k in (sys.argv[1:] or list(PARTES)):
        PARTES[k](w, b)
