"""Asistente de WhatsApp en el número del negocio · el panel (26 dic 2026). El Worker del asistente es de mentira y sigue el contrato.
1. La lista: nombre, últimos cuatro, pregunta y propuesta, sin que un nombre raro meta HTML.
2. Contestar: en «confirmar» se ve antes lo que va a salir; en «directo» sale de una; «guardar»; cambiarla; borrar el chat.
3. Ajustes: pausa, modo, lo aprendido, cómo habla, otro número, uso del mes, desconectar.
4. El aviso del celular (/app/?asistente=1) abre el panel. Sin las rutas del Worker de cobros no hay aviso, y el panel no lo promete.
5. Nada que venga de WhatsApp se guarda en Firebase, en el teléfono, en la dirección ni en la consola; al cerrar tampoco queda en la página.
Lo que agregó el contrato 2 (huella, «cambio», por confirmar, apagado, aviso al celular) está en prueba_asistente_wa_contrato2.py."""
import base64, hashlib, os, sys, time
sys.path.insert(0, os.path.dirname(__file__))
from asistente_ayuda import *

VISTA = "()=>{var a=document.getElementById('awa');return a?a.innerText:''}"
CARTAS = "()=>document.querySelectorAll('#awa .awC').length"
C1, C2 = '#awa .awC[data-n="0"] ', '#awa .awC[data-n="1"] '
SECRETO = ("Clienta Inventada", "0011", "0022", "tinte de fantasía", "perro", "confirma Marta", "4321", "Respuesta mía")


def huella(t):
    return base64.urlsafe_b64encode(hashlib.sha256(t.encode()).digest()).decode()[:22]


def guardado(p):
    return p.evaluate("()=>JSON.stringify([window.__WRITES,window.__DB,Object.assign({},localStorage),Object.assign({},sessionStorage),location.href,history.state,document.title,window.name])") + str(p.consola)


with WorkerMentira() as w, Banco() as b:
    # 1. la lista
    w.nuevo(b, **con()); p = abrir(b, w); panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2")
    t = p.evaluate(VISTA)
    b.ok("La lista trae nombre, últimos cuatro, pregunta, hora y propuesta", all(x in t for x in ("Te esperan 2 preguntas", "Clienta Inventada", "···0011", "¿Hacen tinte de fantasía?", "hace 5 min")) and p.input_value(C1 + "textarea") == PEND[0]["propuesta"] and p.input_value(C2 + "textarea") == "", t[:400])
    b.ok("Un nombre o una pregunta con HTML salen como texto", "<img src=x" in t and "<b>perro</b>" in t and p.evaluate("()=>document.querySelectorAll('#awa .awC img').length") == 0 and not p.evaluate("()=>window.__ALERTS||null"), t[:300])
    b.ok("Recuerda que también se contesta desde WhatsApp Business", "También podés contestar desde tu WhatsApp Business" in t)
    b.ok("Dice el uso del mes", "Usaste 12 de 900 respuestas este mes" in t)
    # 2. confirmar
    p.fill(C1 + "textarea", ""); p.click(C1 + '[data-a="env"]')
    b.ok("Vacía no se manda", "Escribí la respuesta" in p.inner_text(C1 + ".err") and w.pedidos("responder") == [])
    p.fill(C1 + "textarea", "Respuesta mía"); p.check(C1 + "[data-g]"); p.click(C1 + '[data-a="env"]')
    esperar(p, "()=>!!document.querySelector('#awa [data-a=\"si\"]')")
    b.ok("«Confirmar»: enseña justo lo que va a salir y todavía no salió", p.inner_text(C1 + ".waB") == "Hola, Clienta Inventada. Respuesta mía" and w.ver()["saliente"] == [], p.evaluate(VISTA)[:300])
    b.ok("Al Worker le llega lo del contrato", w.pedidos("responder")[-1]["pide"] == {"negocio": "U1", "id": "p1", "texto": "Respuesta mía", "guardar": True}, w.pedidos("responder"))
    p.click(C1 + '[data-a="no"]'); esperar(p, "()=>!!document.querySelector('#awa .awC[data-n=\"0\"] textarea')")
    b.ok("«Cambiarla»: vuelve con lo que había escrito, y no salió nada", p.input_value(C1 + "textarea") == "Respuesta mía" and p.is_checked(C1 + "[data-g]") and w.ver()["saliente"] == [] and w.pedidos("aprobar")[-1]["pide"] == {"negocio": "U1", "id": "p1", "si": False, "huella": huella("Hola, Clienta Inventada. Respuesta mía")}, w.pedidos("aprobar"))
    p.click(C1 + '[data-a="env"]'); esperar(p, "()=>!!document.querySelector('#awa [data-a=\"si\"]')"); p.click(C1 + '[data-a="si"]')
    esperar(p, "()=>document.querySelectorAll('#awa .awC').length===1")
    b.ok("«Sí, enviar»: sale una vez, se va de la lista y sube el uso", w.ver()["saliente"] == ["Hola, Clienta Inventada. Respuesta mía"] and "13 de 900" in p.evaluate(VISTA) and "guardada" in p.inner_text("#toast") and w.pedidos("aprobar")[-1]["pide"] == {"negocio": "U1", "id": "p1", "si": True, "huella": huella("Hola, Clienta Inventada. Respuesta mía")}, [w.ver()["saliente"], p.inner_text("#toast")])
    # errores: no se pierde lo escrito ni se dice «enviada»
    p.fill(C1 + "textarea", "Otra respuesta")
    for k, d in (("fuera_de_24h", "Pasaron más de 24 horas"), ("tope", "Ya se usaron las respuestas"), ("demasiados", "muchos toques"), ("sesion", "Tu sesión venció"), ("no_salio", "no la dejó salir"), ("no_prendido", "no está activo"), ("apagado", "apagado en Citaly"), ("citaly_fallo", "No cambió nada"), ("pedido_invalido", "no se pudo leer"), ("algo_nuevo", "No se pudo. Probá"), ("__proto__", "No se pudo. Probá")):
        w.falla("responder", error=k, veces=1); p.click(C1 + '[data-a="env"]'); esperar(p, "()=>!document.querySelector('#awa [data-a=\"env\"]').disabled")
        b.ok("Si falla por «%s»: lo dice, y lo escrito sigue ahí" % k, d in p.inner_text(C1 + ".err") and p.input_value(C1 + "textarea") == "Otra respuesta", p.inner_text(C1 + ".err"))
    w.falla("responder", da={"ok": True}, st=200, veces=1); p.click(C1 + '[data-a="env"]'); p.wait_for_timeout(300)
    b.ok("Si el Worker contesta algo que no se entiende, no dice «enviada»", p.evaluate(CARTAS) == 1 and "Enviada" not in p.inner_text("#toast"), p.inner_text("#toast"))
    w.falla("responder", error="no_esta", veces=1); p.click(C1 + '[data-a="env"]'); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===0")
    b.ok("Si ya la contestaron desde el celular: lo dice y se va de la lista", "ya no está esperando" in p.inner_text("#toast"), p.inner_text("#toast"))
    b.ok("Nada de WhatsApp quedó en Firebase, el teléfono, la dirección ni la consola", not [x for x in SECRETO if x in guardado(p)], [x for x in SECRETO if x in guardado(p)])
    b.ok("No escribió nada en Firestore", b.escrituras(p, "biz/") == [] or not any("asis" in str(x) for x in b.escrituras(p)), b.escrituras(p))
    b.ok("HTML bien cerrado y sin errores", not html_mal(p) and not p.errs, [html_mal(p)[:1], p.errs[:2]])
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(500)
    b.ok("Al cerrar, la página ya no tiene nada del cliente", not [x for x in SECRETO if x in p.content()], [x for x in SECRETO if x in p.content()])
    p.context.close()

    # borrar el chat, directo, y que no se quite el teclado
    w.nuevo(b, **con()); p = abrir(b, w); panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2")
    p.click(C1 + '[data-a="bor"]')
    b.ok("Borrar el chat pide confirmar", "¿Seguro?" in p.inner_text(C1 + '[data-a="bor"]') and w.pedidos("borrar-chat") == [])
    p.click(C1 + '[data-a="bor"]'); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===1")
    b.ok("Y con el segundo toque lo borra", w.pedidos("borrar-chat")[-1]["pide"] == {"negocio": "U1", "id": "p1"} and "perro" in p.evaluate(VISTA))
    p.select_option("#awM", "directo"); esperar(p, "()=>document.querySelector('#awa [data-a=\"env\"]').textContent==='Enviar'")
    p.fill(C1 + "textarea", "Sí, claro"); p.click(C1 + '[data-a="env"]'); esperar(p, "()=>!!document.getElementById('awNada')")
    b.ok("«Directo»: sale con un toque, y sin marcar «guardar» no se aprende", len(w.ver()["saliente"]) == 1 and w.pedidos("responder")[-1]["pide"]["guardar"] is False and w.ver()["N"]["U1"]["apr"] == [] and w.pedidos("aprobar") == [] and w.pedidos("ajustes")[-1]["pide"] == {"negocio": "U1", "modo": "directo"}, w.ver()["saliente"])
    p.context.close()

    # preguntas nuevas mientras escribe
    w.nuevo(b, **con()); p = abrir(b, w, antes="window.__CADA=1;(function(){var s=window.setTimeout;window.setTimeout=function(f,t){return s.call(window,f,t===30000?250:t)}})();"); panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2")
    p.click(C2 + "textarea"); p.keyboard.type("A medio escr"); w.pide(hacer="negocio", pone=con(pend=PEND + [dict(PEND[0], id="p3", pregunta="¿Abren el feriado?")])); p.wait_for_timeout(700); p.keyboard.type("ibir")
    b.ok("Llega otra pregunta mientras escribe: no le quita el teclado ni el texto", p.input_value(C2 + "textarea") == "A medio escribir" and p.evaluate("()=>document.activeElement.tagName") == "TEXTAREA")
    p.evaluate("()=>document.activeElement.blur()"); ok = esperar(p, "()=>document.querySelectorAll('#awa .awC').length===3")
    b.ok("Al soltar, sale la nueva y lo escrito sigue ahí", ok and p.input_value(C2 + "textarea") == "A medio escribir", p.evaluate(CARTAS))
    n = len(w.pedidos("pendientes")); p.evaluate("()=>closeSheet()"); p.wait_for_timeout(700)
    b.ok("Con la pantalla cerrada deja de preguntar", len(w.pedidos("pendientes")) - n <= 1, len(w.pedidos("pendientes")) - n)
    p.context.close()

    # 3. ajustes
    faqs = {"web": {"faqs": [{"q": "¿Cómo puedo pagar?", "a": "SINPE o efectivo."}, {"q": "Sin respuesta", "a": ""}]}}
    w.nuevo(b, **con(pend=[], apr=[{"p": "¿Dan café?", "r": "Sí."}, {"p": "¿Hay parqueo?", "r": "Dos espacios."}])); p = abrir(b, w, extra=faqs); panel(p); esperar(p, "()=>!!document.getElementById('awNada')")
    p.evaluate("()=>document.getElementById('awOn').click()"); esperar(p, "()=>!!document.getElementById('awPau')")
    b.ok("Pausar: manda solo lo que cambió y lo dice arriba", w.pedidos("ajustes")[-1]["pide"] == {"negocio": "U1", "activo": False} and "en pausa" in p.inner_text("#awCab"), p.inner_text("#awCab"))
    w.falla("ajustes", error="servidor", veces=1); p.evaluate("()=>document.getElementById('awOn').click()"); esperar(p, "()=>/no respondió/.test(document.getElementById('toast').textContent)"); p.wait_for_timeout(100)
    b.ok("Si no se pudo reanudar, el interruptor vuelve a pausa", not p.is_checked("#awOn") and w.ver()["N"]["U1"]["activo"] is False)
    p.evaluate("()=>document.getElementById('awOn').click()"); esperar(p, "()=>!document.getElementById('awPau')"); b.ok("Reanudar", w.ver()["N"]["U1"]["activo"] is True)
    p.click('#awa [data-k="apr"] summary'); esperar(p, "()=>document.querySelectorAll('#awR [data-o]').length===2")
    lid = p.get_attribute("#awR .awFx:first-child [data-o]", "data-o"); p.click("#awR .awFx:first-child [data-o]"); p.click("#awR .awFx:first-child [data-o]"); esperar(p, "()=>document.querySelectorAll('#awR [data-o]').length===1")
    b.ok("Lo aprendido: se ve y se borra una, con dos toques", "¿Hay parqueo?" in p.inner_text("#awR") and "café" not in p.inner_text("#awR") and w.pedidos("olvidar")[-1]["pide"] == {"negocio": "U1", "id": lid} and lid.startswith("l_"), p.inner_text("#awR"))
    w.falla("olvidar", error="no_esta", veces=1); p.click("#awR [data-o]"); p.click("#awR [data-o]"); esperar(p, "()=>/ya no estaba/.test(document.getElementById('toast').textContent)"); esperar(p, "()=>!!document.querySelector('#awR [data-o]:not([disabled])')")
    b.ok("Si esa ya no estaba: lo dice, vuelve a pedir la lista y no borra otra", "¿Hay parqueo?" in p.inner_text("#awR") and len(w.pedidos("aprendido")) == 2, p.inner_text("#awR"))
    p.click('#awa [data-k="hab"] summary'); p.fill("#awAt", "Marta"); p.select_option("#awTr", "vos"); p.fill("#awPg", " SINPE Móvil o efectivo "); p.click("#awFw")
    b.ok("Trae las preguntas de la página que sí tienen respuesta", p.evaluate("()=>document.querySelectorAll('#awF .awFx').length") == 1)
    p.click("#awFm"); p.click("#awHs")
    b.ok("Una fila vacía no estorba, y guarda quién atiende, el trato, cómo pagar y las preguntas", (esperar(p, "()=>/Guardado/.test(document.getElementById('toast').textContent)"), w.pedidos("ajustes")[-1]["pide"])[1] == {"negocio": "U1", "atiende": "Marta", "trato": "vos", "pagos": "SINPE Móvil o efectivo", "preguntas": [{"p": "¿Cómo puedo pagar?", "r": "SINPE o efectivo."}]}, w.pedidos("ajustes")[-1])
    b.ok("El grupo sigue abierto después de guardar", p.evaluate("()=>document.querySelector('#awa [data-k=\"hab\"]').open") and p.input_value("#awAt") == "Marta" and p.input_value("#awPg") == "SINPE Móvil o efectivo")
    w.falla("ajustes", da={"ok": True, "conectado": True}, st=200, veces=1); p.fill("#awPg", "Solo efectivo"); p.click("#awHs"); esperar(p, "()=>document.getElementById('awHe').textContent!==''")
    b.ok("Si el Worker no devuelve lo que se mandó, no dice «Guardado»", "no respondió bien" in p.inner_text("#awHe") and p.input_value("#awPg") == "Solo efectivo", p.inner_text("#awHe"))
    for k, d in (("ajuste_desconocido", "no se pudo guardar"), ("nada_que_cambiar", "nada que cambiar"), ("algo_nuevo", "No se pudo. Probá")):
        w.falla("ajustes", error=k, veces=1); p.click("#awHs"); p.wait_for_timeout(350)
        b.ok("Guardar falla por «%s»: lo dice y no pierde lo escrito" % k, d in p.inner_text("#awHe") and p.input_value("#awPg") == "Solo efectivo", p.inner_text("#awHe"))
    p.click("#awFm"); p.fill("#awF .awFx:last-child input", "¿Sola?"); p.click("#awHs"); b.ok("Una pregunta sin respuesta no se guarda", "sin respuesta" in p.inner_text("#awHe"))
    p.click('#awa [data-k="avi"] summary')
    for v, d in (("123", "número completo"), ("8888 8888", "número del negocio")):
        p.fill("#awTl", v); p.click("#awTs"); b.ok("Otro número «%s»: no se acepta" % v, d in p.inner_text("#awTe"), p.inner_text("#awTe"))
    for k, d in (("aviso_sin_codigo_de_pais", "código de su país"), ("aviso_es_el_numero_del_negocio", "número del negocio")):
        w.falla("ajustes", error=k, veces=1); p.fill("#awTl", "7000 0001"); p.click("#awTs"); p.wait_for_timeout(350); b.ok("El Worker dice «%s»: lo explica" % k, d in p.inner_text("#awTe"), p.inner_text("#awTe"))
    p.fill("#awTl", "7000 0001"); p.click("#awTs"); esperar(p, "()=>!!document.getElementById('awCo')")
    w.pide(hacer="escribe", tel="50670000001", texto=p.inner_text("#awCo")); p.click("#awPv"); esperar(p, "()=>!!document.getElementById('awTq')")  # punto 10: vale cuando se comprueba
    b.ok("Otro número: va con su código de país y solo se ven los últimos cuatro", w.pedidos("ajustes")[-1]["pide"] == {"negocio": "U1", "avisoTel": "50670000001"} and "0001" in p.get_attribute("#awTl", "placeholder") and "70000001" not in p.content(), w.pedidos("ajustes")[-1])
    p.click("#awTq"); esperar(p, "()=>!document.getElementById('awTq')"); b.ok("Y se quita", w.pedidos("ajustes")[-1]["pide"] == {"negocio": "U1", "avisoTel": ""})
    p.click('#awa [data-k="des"] summary'); p.click("#awDx"); b.ok("Desconectar pide confirmar", w.pedidos("desconectar") == [])
    p.click("#awDx"); esperar(p, "()=>!!document.getElementById('awGo')")
    b.ok("Desconectar: lo hace y vuelve a la pantalla de conectar", w.pedidos("desconectar")[-1]["pide"] == {"negocio": "U1"} and w.ver()["N"]["U1"]["conectado"] is False and "Lo desconectaste desde aquí" in p.inner_text("#awMot") and not p.query_selector("#awMeta"), p.evaluate(VISTA)[:300])
    b.ok("Ajustes: sin errores, HTML bien cerrado y ningún pedido fuera del contrato", not p.errs and not html_mal(p) and not [x for x in w.ver()["log"] if (x.get("da") or {}).get("error") == "contrato"], [p.errs[:2], html_mal(p)[:1]])
    p.context.close()

    # tope y desconexión a mitad
    w.nuevo(b, **con(uso={"n": 900, "tope": 900}, avisos=[{"clave": "inactivo", "ts": int(time.time() * 1000) - 2 * 86400000}])); p = abrir(b, w); panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2")
    b.ok("Con el tope del mes: dice que se detuvo y desde dónde contestar", "se detuvo" in p.inner_text("#awTope") and "mucho sin abrir la app" in p.inner_text("#awIna") and "hace 2 días" in p.inner_text("#awIna"), p.inner_text("#awIna"))
    w.falla("responder", error="no_conectado", veces=1); w.pide(hacer="negocio", pone={"conectado": False, "motivo": "PARTNER_REMOVED"}); p.fill(C1 + "textarea", "x"); p.click(C1 + '[data-a="env"]'); esperar(p, "()=>!!document.getElementById('awMot')")
    b.ok("Se desconectó mientras tenía el panel abierto: pasa a conectar y dice por qué", "Quitaste a Citaly" in p.inner_text("#awMot")); p.context.close()

    # 4. el aviso
    w.nuevo(b, **con()); p = abrir(b, w, ruta="/app/?asistente=1"); ok = esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2", 4000)
    b.ok("El aviso abre el panel, una vez, y limpia la dirección", ok and "asistente" not in p.evaluate("()=>location.search") and len(w.pedidos("estado")) == 1 and not p.errs, [p.evaluate("()=>location.href"), len(w.pedidos("estado"))]); p.context.close()
    p = abrir(b, w, ruta="/app/?asistente=1", asist=None)
    b.ok("Con el asistente apagado, ese enlace abre la app normal", not p.evaluate("()=>!!document.getElementById('awa')") and p.evaluate("()=>document.getElementById('main').classList.contains('on')") and not p.errs); p.context.close()
    # sin conexión
    w.nuevo(b, **con()); w.falla("estado", error="servidor"); p = abrir(b, w); p.evaluate("()=>openSet('awa')"); ok = esperar(p, "()=>!!document.getElementById('awOtra')", 4000)
    b.ok("Si el Worker no responde bien: lo dice, con botón de repetir", ok and "no respondió bien" in p.inner_text("#awErr")); p.context.close()

    # cabe en el celular: como viene y con lo que un negocio traía guardado de los temas retirados (se ignora)
    for tema in ("", "laca"):
        w.nuevo(b, **con(pend=[dict(PEND[0], nombre="N" * 60, pregunta="P" * 300)] + PEND[1:]))
        p = abrir(b, w, ancho=360, antes="localStorage.setItem('citaly_ap',JSON.stringify({pack:'%s'}));" % tema if tema else ""); panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2")
        p.evaluate("()=>document.querySelectorAll('#awa details').forEach(d=>d.open=true)"); p.wait_for_timeout(200)
        r = p.evaluate("()=>{var a=document.getElementById('awa'),m=a.getBoundingClientRect(),q=[];a.querySelectorAll('*').forEach(function(e){var x=e.getBoundingClientRect();if(x.width&&(x.right>m.right+1||x.left<m.left-1)&&!e.closest('.awDel')&&!/^(OPTION)$/.test(e.tagName))q.push(e.tagName+'.'+e.className)});return [q.slice(0,4),document.getElementById('sh').scrollWidth>innerWidth]}")
        ch = p.evaluate("()=>[...document.querySelectorAll('#awa button,#awa select,#awa summary')].filter(e=>e.offsetHeight&&e.offsetHeight<40).map(e=>e.id||e.className||e.tagName)")
        b.ok("A 360 px%s: nada se sale y los botones se pueden tocar" % (" con " + tema if tema else ""), r == [[], False] and ch == [] and not p.errs, [r, ch, p.errs[:1]])
        p.context.close()
