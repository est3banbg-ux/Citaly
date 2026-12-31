"""Asistente de WhatsApp en el número del negocio · lo que encontró el dictamen 6b8dc62 (26 dic 2026). El Worker es de mentira.
F1. Una respuesta con error, o con un 500, no vale como «conectado» ni «desconectado», aunque traiga el estado bueno.
F2. «Guardado», «En pausa», «Borrada»: solo si el Worker devolvió lo que se le pidió. Sin «activo» no se dice «contestando».
F3. Si el texto de «Así le va a llegar» cambia mientras el dueño lo lee, se le avisa.
F4. Si cambia la cuenta o se cierra la sesión, el panel del negocio de antes se cierra y se borra.
R.  Cuando el panel ya no puede revisar, lo dice: ni «Nada por contestar» ni silencio.
P.  Lo que quedó a medio desconectar enseña el botón para terminar (contrato 2, punto 9)."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from asistente_ayuda import *

VISTA = "()=>{var a=document.getElementById('awa');return a?a.innerText:''}"
TODO = "()=>document.documentElement.outerHTML+' '+[].map.call(document.querySelectorAll('textarea,input'),function(x){return x.value}).join(' ')"
CARTAS = "()=>document.querySelectorAll('#awa .awC').length"
C1 = '#awa .awC[data-n="0"] '
RAPIDO = "(function(){var s=window.setTimeout;window.setTimeout=function(f,t){return s.call(window,f,t===30000?250:t)}})();"  # la revisión de cada 30 s, cada cuarto de segundo
AVISOS = "()=>{if(!window.__T){window.__T=[];var t=toast;toast=function(x){__T.push(String(x));return t.apply(this,arguments)}}return __T}"
APR = [{"id": "L1", "p": "¿Tienen parqueo?", "r": "Sí, al frente."}, {"id": "L2", "p": "¿Abren domingo?", "r": "No."}]


def otra(w, b, p, espera="()=>!!document.querySelector('#awP h3,#awPE')||!!document.getElementById('awGo')", **x):
    p.evaluate("()=>{closeSheet();window.__T&&(__T.length=0);document.getElementById('toast').textContent=''}"); p.wait_for_timeout(420)
    w.nuevo(b, **x); panel(p); esperar(p, espera); p.evaluate(AVISOS)


def det(p, k):
    p.evaluate("k=>{var d=document.querySelector('#awA details[data-k=\"'+k+'\"]');if(d&&!d.open)d.open=true}", k); p.wait_for_timeout(150)


def dos(p, sel):
    p.evaluate("s=>document.querySelector(s).click()", sel); p.wait_for_timeout(60); p.evaluate("s=>document.querySelector(s).click()", sel); p.wait_for_timeout(400)


def dijo(p):
    return p.evaluate(AVISOS)


def cab(p):
    return p.evaluate("()=>(document.getElementById('awCab')||{}).textContent||''")


def f1(w, b):
    for nom, da, st in (("con error y ok en falso", {"ok": False, "error": "citaly_fallo", "estado": "conectado", "numero": "4321"}, 200), ("con un 500", {"estado": "conectado", "numero": "4321"}, 500),
                        ("con ok en falso", {"ok": False, "estado": "conectado"}, 200)):
        w.nuevo(b); p = abrir(b, w); panel(p); v = ventana(p); w.falla("conectar", da=da, st=st, veces=1)
        dice(v, registro()); dice(v, {"__codigo": "codigo-bueno"}); esperar(p, "()=>!/Conectando|Seguí los pasos/.test(document.getElementById('awa').textContent)", 5000)
        b.ok("F1 conectar %s, y el Worker sigue desconectado: no dice «quedó conectado»" % nom, "quedó conectado" not in p.evaluate(VISTA) and bool(p.query_selector("#awGo")) and p.inner_text("#awE") != "", p.evaluate(VISTA)[:200]); p.context.close()
    w.nuevo(b); p = abrir(b, w); panel(p); v = ventana(p); w.falla("conectar", da={"estado": "conectado"}, st=500, veces=1); w.falla("estado", da={"error": "citaly_fallo", "conectado": True}, st=503, veces=1)
    dice(v, registro()); dice(v, {"__codigo": "codigo-bueno"}); esperar(p, "()=>!/Conectando|Seguí los pasos/.test(document.getElementById('awa').textContent)", 5000)
    b.ok("F1 si al preguntar cómo quedó también falla: dice que no se sabe", "no sabemos" in p.evaluate(VISTA) and "quedó conectado" not in p.evaluate(VISTA), p.evaluate(VISTA)[:200]); p.context.close()
    w.nuevo(b, **con()); p = abrir(b, w); panel(p); p.evaluate(AVISOS)
    for nom, da, st in (("con error", {"ok": False, "error": "meta_fallo", "estado": "desconectado"}, 200), ("con un 500", {"estado": "desconectado", "meta": "ok"}, 500), ("con ok en falso", {"ok": False, "estado": "desconectado"}, 200)):
        otra(w, b, p, **con()); det(p, "des"); w.falla("desconectar", da=da, st=st, veces=1); dos(p, "#awDx")
        b.ok("F1 desconectar %s: no dice «Desconectado ✓», lo explica y deja repetir" % nom, not any("Desconectado" in t for t in dijo(p)) and not p.query_selector("#awGo") and p.inner_text("#awDe") != "" and p.is_enabled("#awDx"), [dijo(p), p.evaluate(VISTA)[:120]])
    dos(p, "#awDx"); b.ok("F1 control: al repetir y salir bien, sí lo dice", any("Desconectado" in t for t in dijo(p)) and bool(p.query_selector("#awGo")))
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(420); w.nuevo(b, **con()); w.falla("estado", da={"ok": False, "error": "no_conectado", "conectado": True}, st=409, veces=1); p.evaluate("()=>openSet('awa')"); p.wait_for_timeout(500)
    b.ok("F1 estado con «no_conectado» y conectado en true a la vez: no abre como conectado", "Conectado al número" not in p.evaluate(VISTA) and bool(p.query_selector("#awGo")), p.evaluate(VISTA)[:150]); p.context.close()


def f2(w, b):
    w.nuevo(b, **con(apr=APR)); p = abrir(b, w); panel(p); p.evaluate(AVISOS); base = con(apr=APR)
    # Si el acuse contradice el pedido, el panel consulta el estado antes de afirmar el resultado.
    for activo, accion in ((True, "pausar"), (False, "reanudar")):
        if not activo:
            otra(w, b, p, **dict(base, activo=False))
        w.falla("ajustes", da={"activo": activo}, st=200, veces=1)
        inicio = len(w.pedidos())
        p.click("#awOn + span")  # el input mide cero, el interruptor visible es su etiqueta
        listo = esperar(p, "()=>__T.length && !document.getElementById('awOn').disabled")
        r = w.pedidos()[inicio:]
        b.ok("F2 %s: pidió el cambio y comprobó el estado real una sola vez" % accion,
             [(x["m"], x["r"], x["st"]) for x in r] == [("POST", "/negocio/ajustes", 200), ("GET", "/negocio/estado", 200)]
             and r[0]["pide"] == {"negocio": "U1", "activo": not activo} and r[1]["pide"] == {"negocio": "U1"}
             and r[1]["da"]["activo"] is activo, r)
        estado = "contestando" if activo else "en pausa"
        b.ok("F2 %s sin cambio: solo avisa que lo verifica, el interruptor y el panel siguen %s" % (accion, estado),
             listo and dijo(p) == ["Verificando si el cambio quedó guardado."] and p.is_visible("#awOn + span")
             and p.is_checked("#awOn") == activo and not p.eval_on_selector("#awOn", "e=>e.indeterminate")
             and cab(p).endswith(" · " + estado) and p.is_visible("#awPau") == (not activo), [dijo(p), cab(p)])
    otra(w, b, p, **base)
    w.falla("ajustes", da={"activo": True}, st=200, veces=1)
    w.falla("estado", error="servidor", st=503, veces=1)
    p.click("#awOn + span")
    sin_estado = esperar(p, "()=>document.getElementById('awOn').closest('.waRw').innerText.includes('Estado sin confirmar')")
    b.ok("F2 si falla la comprobación posterior, no confirma ningún estado y deja el interruptor inhabilitado",
         sin_estado and dijo(p) == ["Verificando si el cambio quedó guardado."] and "no sabemos" in cab(p)
         and p.is_disabled("#awOn") and p.eval_on_selector("#awOn", "e=>e.indeterminate")
         and w.pedidos("estado")[-1]["st"] == 503, [dijo(p), cab(p)])
    otra(w, b, p, **base); w.falla("ajustes", da={"modo": "confirmar"}, st=200, veces=1); p.select_option("#awM", "directo"); p.wait_for_timeout(350)
    b.ok("F2 «Enviar directo» y que siga en «Confirmar»: no dice «Guardado», y la pantalla enseña «Confirmar»", not any("✓" in t for t in dijo(p)) and any("No cambió" in t for t in dijo(p)) and p.input_value("#awM") == "confirmar", [dijo(p), p.input_value("#awM")])
    otra(w, b, p, **base); det(p, "hab"); buena = {"atiende": "Marta", "trato": "usted", "pagos": "SINPE Móvil", "preguntas": [{"p": "¿Hay parqueo?", "r": "Sí."}]}
    p.fill("#awAt", " Marta  "); p.select_option("#awTr", "usted"); p.fill("#awPg", "SINPE  Móvil"); p.click("#awFm"); p.fill("#awF input", "¿Hay parqueo?"); p.fill("#awF textarea", "Sí.")
    for k, v in (("atiende", ""), ("trato", "tu"), ("pagos", ""), ("preguntas", []), ("preguntas", [{"p": "¿Hay parqueo?", "r": "No."}]), ("preguntas", None)):
        p.evaluate(AVISOS + ""); p.evaluate("()=>{__T.length=0}"); w.falla("ajustes", da=dict(buena, **{k: v}), st=200, veces=1); p.click("#awHs"); p.wait_for_timeout(300)
        b.ok("F2 guardar y que «%s» vuelva como %r: no dice «Guardado», lo explica y no borra lo escrito" % (k, v), not any("✓" in t for t in dijo(p)) and "No quedó guardado" in p.inner_text("#awHe") and p.input_value("#awPg") == "SINPE  Móvil" and p.input_value("#awF textarea") == "Sí.", [dijo(p), p.inner_text("#awHe")])
    w.falla("ajustes", da=buena, st=200, veces=1); p.click("#awHs"); p.wait_for_timeout(300)
    b.ok("F2 control: si vuelve lo mismo, aunque con los espacios arreglados, sí dice «Guardado ✓»", any("Guardado ✓" in t for t in dijo(p)), [dijo(p), p.inner_text("#awHe")])
    otra(w, b, p, **base); det(p, "avi")
    for v in ("", "7777", None):
        p.evaluate("()=>{__T.length=0}"); p.fill("#awTl", "50670000001"); w.falla("ajustes", da={"avisoTel": v}, st=200, veces=1); p.click("#awTs"); p.wait_for_timeout(300)
        b.ok("F2 otro WhatsApp y que vuelva %r: no dice «Guardado»" % v, not any("✓" in t for t in dijo(p)) and "No quedó guardado" in p.inner_text("#awTe"), [dijo(p), p.inner_text("#awTe")])
    p.fill("#awTl", "50670000001"); w.falla("ajustes", da={"avisoTel": "0001"}, st=200, veces=1); p.click("#awTs"); p.wait_for_timeout(350); b.ok("F2 control: si vuelve con esos últimos 4, sí", any("Guardado ✓" in t for t in dijo(p)) and "0001" in p.evaluate("()=>document.getElementById('awTl').placeholder"), dijo(p))
    b.ok("F2 dice cuándo sale el aviso a ese número, sin prometer de más", "24 horas" in p.evaluate("()=>document.querySelector('#awA [data-k=avi]').textContent"))
    p.evaluate("()=>{__T.length=0}"); w.falla("ajustes", da={"avisoTel": "0001"}, st=200, veces=1); p.click("#awTq"); p.wait_for_timeout(300)
    b.ok("F2 quitar ese número y que siga: no dice «quitado»", not any("✓" in t for t in dijo(p)) and "No quedó" in p.inner_text("#awTe"), dijo(p))
    otra(w, b, p, **base); det(p, "apr"); esperar(p, "()=>document.querySelectorAll('#awR [data-o]').length===2")
    w.falla("olvidar", da={"aprendido": [dict(x, n=i + 1) for i, x in enumerate(APR)]}, st=200, veces=1); dos(p, "#awR [data-o]")
    b.ok("F2 borrar algo aprendido y que siga en la lista: no dice «Borrada», y sigue a la vista", not any("Borrada" in t for t in dijo(p)) and any("No se borró" in t for t in dijo(p)) and p.evaluate("()=>document.querySelectorAll('#awR .awFx').length") == 2, dijo(p))
    dos(p, "#awR [data-o]"); b.ok("F2 control: si ya no viene, sí", any("Borrada ✓" in t for t in dijo(p)) and p.evaluate("()=>document.querySelectorAll('#awR .awFx').length") == 1, dijo(p))
    for nom, quita in (("sin «activo»", {"conectado": True, "numero": "4321"}), ("con «activo» en null", {"conectado": True, "numero": "4321", "activo": None, "modo": "confirmar"}), ("con «activo» en texto", {"conectado": True, "numero": "4321", "activo": "no"})):
        p.evaluate("()=>closeSheet()"); p.wait_for_timeout(420); w.falla("estado", da=quita, st=200, veces=1); panel(p)
        b.ok("F2 estado %s: no dice «contestando» ni «en pausa», dice que no se sabe" % nom, "contestando" not in cab(p) and "en pausa" not in cab(p) and "no sabemos" in cab(p) and not p.is_checked("#awOn") and p.is_disabled("#awOn"), cab(p))
    b.ok("F2 si no vino el conteo, no dice «0 de 900»", "0 de 900" not in p.evaluate(VISTA), p.inner_text("#awU"))
    b.ok("Sin errores de JS y el HTML bien cerrado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]]); p.context.close()


def f3(w, b):
    x = con(); x["pend"][0]["sale"] = "Sí, a las 3 hay campo."; w.nuevo(b, **x); p = abrir(b, w, antes=RAPIDO); panel(p); esperar(p, "()=>!!document.querySelector('#awa [data-a=\"si\"]')"); p.wait_for_timeout(700)
    b.ok("F3 control: mientras no cambie, no avisa nada", not p.query_selector("#awa .awN") and "Sí, a las 3" in p.inner_text(C1 + ".waB"))
    y = con(); y["pend"][0]["sale"] = "No, ese día está cerrado."; w.pide(hacer="negocio", pone=y); esperar(p, "()=>/cerrado/.test((document.querySelector('#awa .waB')||{}).textContent||'')")
    b.ok("F3 la revisión trae otro texto: lo enseña y avisa que cambió", bool(p.query_selector(C1 + ".awN")) and "cambió" in p.inner_text(C1 + ".awN") and "cerrado" in p.inner_text(C1 + ".waB"), p.evaluate(VISTA)[:250])
    b.ok("F3 un toque que ya iba en camino no manda el texto nuevo: el botón espera un momento", p.is_disabled(C1 + '[data-a="si"]') and p.is_enabled(C1 + '[data-a="no"]'))
    p.wait_for_timeout(900); b.ok("F3 el aviso no se va solo en la vuelta siguiente", bool(p.query_selector(C1 + ".awN")))
    ok = esperar(p, "()=>!document.querySelector('#awa [data-a=\"si\"]').disabled", 3000); p.click(C1 + '[data-a="si"]'); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===1")
    b.ok("F3 ya leído, se puede mandar, y sale el nuevo", ok and w.ver()["saliente"] == ["No, ese día está cerrado."], w.ver()["saliente"]); p.context.close()


def f4(w, b):
    dos_n = negocio()[0]["biz/U1"]; datos = {"biz/U2": dict(dos_n, name="Negocio Dos", slug="dos"), "subs/U2": dict(PLANES["turbo"], asist=True), "pub/dos": dict(dos_n, biz="U2", slug="dos"), "own/otra@prueba.test": {"biz": "U2", "rol": "dueño"}}
    cosas = ("Clienta Inventada", "tinte de fantasía", "BORRADOR", "ATIENDE-UNO", "Texto por salir", "parqueo")
    def uno(reloj=False):
        x = con(atiende="ATIENDE-UNO", apr=APR); x["pend"][1]["sale"] = "Texto por salir"; w.nuevo(b, **x)
        p = abrir(b, w, datos=datos, antes="" if reloj else RAPIDO)
        if reloj:
            p.clock.install()
        panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2"); det(p, "apr"); det(p, "des"); p.wait_for_timeout(300); p.fill(C1 + "textarea", "BORRADOR"); return p
    entra = "()=>{delete window.__DB['biz/U1'];return auth.signInWithEmailAndPassword('otra@prueba.test','x')}"
    # Separar las lecturas ya iniciadas de las que empiezan después de salir.
    # Completar una revisión con el panel abierto y avanzar otras cuatro tras el cierre.
    p = uno(reloj=True); t = p.evaluate(TODO); b.ok("F4 control: el panel del negocio 1 enseña lo suyo", all(c in t for c in cosas), [c for c in cosas if c not in t])
    w.pide(hacer="negocio", pone={"uso": {"n": 13, "tope": 900}})
    p.clock.fast_forward(30000)
    b.ok("F4 antes de salir la revisión periódica sigue activa", esperar(p, "()=>document.getElementById('awU').textContent.includes('13 de 900')"))
    n = len(w.pedidos()); p.evaluate("()=>auth.signOut()"); p.wait_for_timeout(60); t = p.evaluate(TODO)
    b.ok("F4 cierra sesión con el panel abierto: se cierra y en la página no queda nada, ni escondido", not [c for c in cosas if c in t] and not p.evaluate("()=>document.getElementById('sh').classList.contains('on')"), [c for c in cosas if c in t])
    for _ in range(4):
        p.clock.fast_forward(30000); p.wait_for_timeout(300)
    b.ok("F4 y ya no le pide nada al Worker", len(w.pedidos()) == n, w.pedidos()[n:])
    w.pide(hacer="duenos", pone={"token-falso": "U2"}); p.evaluate(entra); p.wait_for_timeout(1200); t = p.evaluate(TODO)
    b.ok("F4 entra la cuenta del negocio 2: no tiene delante el panel del 1", p.evaluate("()=>BID") == "U2" and not p.query_selector("#awa .awC") and not [c for c in cosas if c in t])
    panel(p); b.ok("F4 al abrir el suyo, sale lo suyo y todo va a su nombre", bool(p.query_selector("#awGo")) and all((x["pide"] or {}).get("negocio") == "U2" for x in w.pedidos()[n:]) and not p.errs, [p.evaluate(VISTA)[:100], p.errs[:1]]); p.context.close()
    # la otra pestaña: la cuenta cambia de golpe, sin pasar por «sin sesión»
    p = uno(); n = len(w.pedidos()); w.pide(hacer="duenos", pone={"token-falso": "U2"}); p.evaluate(entra); p.wait_for_timeout(1500); t = p.evaluate(TODO)
    b.ok("F4 la cuenta cambia desde otra pestaña: el panel del 1 se cierra", p.evaluate("()=>BID") == "U2" and not p.evaluate("()=>document.getElementById('sh').classList.contains('on')") and not [c for c in cosas if c in t], [c for c in cosas if c in t])
    b.ok("F4 y no salió ninguna orden ni pregunta con lo del 1", not [x for x in w.pedidos()[n:] if x["m"] == "POST"] and not [x for x in w.pedidos()[n:] if (x["pide"] or {}).get("negocio") == "U1" and x["st"] == 200 and "Clienta" in str(x["da"])][1:], w.pedidos()[n:][:2]); p.context.close()
    # si el negocio cambia sin que Firebase avise, el primer toque no sale y el panel se cierra
    p = uno(); n = len(w.pedidos()); p.evaluate("()=>{BID='U2';document.getElementById('awDx').click();document.getElementById('awDx').click()}"); p.wait_for_timeout(400)
    b.ok("F4 aunque Firebase no avise, un toque desde el panel viejo no sale a nombre del otro", not [x for x in w.pedidos()[n:] if x["m"] == "POST"] and not p.query_selector("#awa .awC"), [x for x in w.pedidos()[n:] if x["m"] == "POST"]); p.context.close()
    # y si cambia mientras Firebase contesta con el permiso, tampoco
    p = uno(); n = len(w.pedidos()); p.evaluate("()=>{auth.currentUser.getIdToken=()=>new Promise(r=>setTimeout(()=>r('token-falso'),300));var d=document.getElementById('awDx');d.click();d.click();BID='U2'}"); p.wait_for_timeout(900)
    b.ok("F4 si la cuenta cambia mientras llega el permiso, el toque no sale", not [x for x in w.pedidos()[n:] if x["m"] == "POST"], [x for x in w.pedidos()[n:] if x["m"] == "POST"]); p.context.close()


def revisa(w, b):
    w.nuevo(b, **con(pend=[])); p = abrir(b, w, antes=RAPIDO); panel(p); esperar(p, "()=>!!document.getElementById('awNada')")
    b.ok("R control: revisa bien y no hay nada: «Nada por contestar»", "Nada por contestar" in p.evaluate(VISTA) and not p.query_selector("#awRv"))
    for nom, f in (("se corta la conexión", dict(corta=True)), ("contesta un 500", dict(da={}, st=500)), ("venció la sesión", dict(error="sesion", st=401)), ("manda algo que no es una lista", dict(da={"ok": True}, st=200))):
        w.falla("pendientes", **f); ok = esperar(p, "()=>!!document.getElementById('awRv')", 3000); t = p.evaluate(VISTA)
        b.ok("R %s con la lista vacía: avisa que no pudo revisar y quita «Nada por contestar»" % nom, ok and "No pudimos revisar" in t and "Nada por contestar" not in t, t[:250])
        w.pide(hacer="falla", ruta="pendientes", como=dict(veces=1, **f)); ok = esperar(p, "()=>!document.getElementById('awRv')&&!!document.getElementById('awNada')", 4000)
        b.ok("R %s: cuando vuelve, el aviso se quita solo" % nom, ok and "Nada por contestar" in p.evaluate(VISTA))
    w.pide(hacer="negocio", pone=con()); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2"); p.fill(C1 + "textarea", "Lo que estaba escribiendo"); w.falla("pendientes", corta=True); ok = esperar(p, "()=>!!document.getElementById('awRv')", 3000)
    b.ok("R con preguntas a la vista: avisa que puede haber nuevas y no borra lo que escribe", ok and "nuevas" in p.inner_text("#awRv") and p.evaluate(CARTAS) == 2 and p.input_value(C1 + "textarea") == "Lo que estaba escribiendo", p.evaluate(VISTA)[:250])
    w.pide(hacer="falla", ruta="pendientes", como=dict(corta=True, veces=1)); p.wait_for_timeout(400); p.evaluate("()=>{var b=document.getElementById('awRr');if(b)b.click()}"); b.ok("R «Revisar ahora» lo intenta otra vez", esperar(p, "()=>!document.getElementById('awRv')", 3000))
    w.falla("pendientes", error="no_es_dueno", st=403); ok = esperar(p, "()=>!document.querySelector('#awa .awC')", 3000); t = p.evaluate(TODO)
    b.ok("R deja de ser el dueño con el panel abierto: se quitan las preguntas y lo dice", ok and "Clienta Inventada" not in t and "Lo que estaba escribiendo" not in t and "Solo el dueño" in p.evaluate(VISTA), p.evaluate(VISTA)[:200])
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(420); w.nuevo(b, **con()); panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2"); p.evaluate("()=>document.activeElement.blur()")
    p.fill(C1 + "textarea", "Hola")
    p.evaluate("()=>{var s=window.setTimeout;window.setTimeout=function(f,t){return t===30000?0:s.apply(window,arguments)}}"); p.wait_for_timeout(600)  # ya no vuelve a revisar sola: lo tiene que hacer el toque
    for k in ("responder", "pendientes"):
        w.falla(k, error="no_es_dueno", st=403)
    p.evaluate("()=>document.querySelector('#awa .awC[data-n=\"0\"] [data-a=\"env\"]').click()"); ok = esperar(p, "()=>!document.querySelector('#awa .awC')", 3000)
    b.ok("R se entera al contestar: igual lo quita y lo dice, y no salió nada", ok and "Solo el dueño" in p.evaluate(VISTA) and w.ver()["saliente"] == [], p.evaluate(VISTA)[:200])
    b.ok("Sin errores de JS y el HTML bien cerrado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]]); p.context.close()
    # P: quedó algo por limpiar
    w.nuevo(b, conectado=False, porLimpiar=True, motivo="PARTNER_REMOVED"); p = abrir(b, w); panel(p); p.evaluate(AVISOS)
    b.ok("P quedó a medio desconectar: lo dice y enseña el botón", bool(p.query_selector("#awLi")) and "terminar de borrar" in p.inner_text("#awLi"), p.evaluate(VISTA)[:200])
    if p.query_selector("#awLb"):
        w.falla("desconectar", error="servidor", st=500, veces=1); p.click("#awLb"); p.wait_for_timeout(400); b.ok("P si falla, no dice que terminó y deja repetir", not any("✓" in t for t in dijo(p)) and p.is_enabled("#awLb"), dijo(p))
        w.falla("desconectar", da={"estado": "desconectado", "meta": "ok"}, st=200, veces=1); p.click("#awLb"); p.wait_for_timeout(500); b.ok("P el Worker dice que sí pero todavía falta: el botón sigue y no dice «listo»", bool(p.query_selector("#awLb")) and not any("✓" in t for t in dijo(p)), dijo(p))
        p.click("#awLb"); p.wait_for_timeout(500); b.ok("P al terminar, el botón se va y queda para conectar", not p.query_selector("#awLb") and bool(p.query_selector("#awGo")) and any("✓" in t for t in dijo(p)) and w.ver()["N"]["U1"]["porLimpiar"] is False, dijo(p))
    p.context.close()
    w.nuevo(b, conectado=False, porLimpiar=True); p = abrir(b, w, asist=False); panel(p); b.ok("P apagado en Citaly: también puede terminar de desconectar", bool(p.query_selector("#awLb")) and not p.query_selector("#awGo"), p.evaluate(VISTA)[:200]); p.context.close()


PARTES = {"F1": f1, "F2": f2, "F3": f3, "F4": f4, "R": revisa}
with WorkerMentira() as w, Banco() as b:
    for k in (sys.argv[1:] or PARTES):  # se puede correr una sola parte: prueba_asistente_wa_dictamen.py F3
        PARTES[k](w, b)
