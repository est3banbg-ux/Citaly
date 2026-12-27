"""Asistente de WhatsApp en el número del negocio · lo que agregó el contrato 2 (26 dic 2026). El Worker del asistente es de mentira.
1. Se aprueba con la huella del texto que se enseñó. Si cambió, no sale nada y se enseña el nuevo. Lo que quedó por confirmar sigue ahí al volver.
2. Una respuesta rara, cortada o a destiempo nunca se enseña como «enviada».
3. Apagado en Citaly no es desconectado: lo dice, y se puede desconectar. «No se pudo preguntar» nunca es apagado.
4. Al desconectar dice lo que Meta no confirmó.
5. Sin avisoCelular en true, no promete ningún aviso al celular."""
import base64, hashlib, os, sys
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


def otra(b, w, p, falla=None, **x):
    """Otra situación en la misma página (abrir una nueva tarda): cierra la hoja, pone el Worker de nuevo y vuelve a entrar al panel."""
    p.evaluate("()=>{closeSheet();document.getElementById('toast').textContent=''}"); p.wait_for_timeout(450)
    w.nuevo(b, **x)
    if falla:
        w.falla(falla[0], **falla[1])
    panel(p); esperar(p, "()=>!!document.querySelector('#awP h3,#awPE')||!!document.getElementById('awGo')")
    return p


with WorkerMentira() as w, Banco() as b:
    # contrato 2 · lo que quedó por confirmar y el texto que cambia
    w.nuevo(b, **con()); p = abrir(b, w); panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2")
    p.fill(C1 + "textarea", "Respuesta mía"); p.click(C1 + '[data-a="env"]'); esperar(p, "()=>!!document.querySelector('#awa [data-a=\"si\"]')")
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(500); panel(p); ok = esperar(p, "()=>!!document.querySelector('#awa [data-a=\"si\"]')")
    b.ok("Cerró la pantalla a medias: al volver sigue por confirmar, con el mismo texto", ok and p.inner_text(C1 + ".waB") == "Hola, Clienta Inventada. Respuesta mía" and w.ver()["saliente"] == [] and p.evaluate("()=>document.querySelectorAll('#awa [data-a=\"si\"]').length") == 1)
    nueva = con(); nueva["pend"][0]["sale"] = "Hola. Otra cosa distinta."; w.pide(hacer="negocio", pone=nueva)  # otra pantalla preparó otra respuesta
    p.click(C1 + '[data-a="si"]'); esperar(p, "()=>!!document.querySelector('#awa .awN')")
    b.ok("El texto cambió: no sale nada, se enseña el nuevo y vuelve a preguntar", w.ver()["saliente"] == [] and p.inner_text(C1 + ".waB") == "Hola. Otra cosa distinta." and "no salió nada" in p.inner_text(C1 + ".awN") and "Enviada" not in p.inner_text("#toast"), p.evaluate(VISTA)[:300])
    p.click(C1 + '[data-a="si"]'); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===1")
    b.ok("Al aprobar otra vez sale justo el texto nuevo", w.ver()["saliente"] == ["Hola. Otra cosa distinta."] and w.pedidos("aprobar")[-1]["pide"]["huella"] == huella("Hola. Otra cosa distinta."), w.ver()["saliente"])
    for nom, da, st in (("como error", {"error": "cambio", "texto": "Texto B", "huella": "hB"}, 409), ("sin texto", {"estado": "cambio"}, 200), ("algo que no se entiende", {"ok": True}, 200), ("ok en falso", {"ok": False}, 200), ("ok en falso aunque diga «salio»", {"ok": False, "estado": "salio"}, 200)):
        x = con(); x["pend"][0]["sale"] = "Texto A"; otra(b, w, p, **x); esperar(p, "()=>!!document.querySelector('#awa [data-a=\"si\"]')")
        w.falla("aprobar", da=da, st=st, veces=1); p.click(C1 + '[data-a="si"]'); p.wait_for_timeout(500)
        b.ok("«cambio» o respuesta rara (%s): nunca dice «enviada» ni quita la pregunta" % nom, w.ver()["saliente"] == [] and p.evaluate(CARTAS) == 2 and "Enviada" not in p.inner_text("#toast") and p.inner_text(C1 + ".waB") == ("Texto B" if "texto" in da else "Texto A"), [p.evaluate(VISTA)[:200], p.inner_text("#toast")])
    x = con(); x["pend"][0]["sale"] = "Texto A"; otra(b, w, p, **x); esperar(p, "()=>!!document.querySelector('#awa [data-a=\"si\"]')"); w.falla("aprobar", corta=True)
    p.click(C1 + '[data-a="si"]'); esperar(p, "()=>/no se sabe si salió/.test(document.getElementById('awa').textContent)", 5000)
    b.ok("Se corta la conexión al enviar: dice que no se sabe, y la pregunta sigue", "no se sabe si salió" in p.evaluate(VISTA) and p.evaluate(CARTAS) == 2 and "Enviada" not in p.inner_text("#toast"), p.evaluate(VISTA)[:200])
    b.ok("Nada de lo que quedó por confirmar se guarda en el teléfono ni en Firebase", "Texto A" not in guardado(p)); p.click(C1 + '[data-a="no"]'); p.wait_for_timeout(100)
    x = con(); x["pend"][0]["sale"] = "Texto A"; otra(b, w, p, **x); esperar(p, "()=>!!document.querySelector('#awa [data-a=\"si\"]')"); p.click(C1 + '[data-a="no"]'); esperar(p, "()=>!!document.querySelector('#awa .awC[data-n=\"0\"] textarea')")
    b.ok("«Cambiarla» al volver a abrir: parte del texto que ya estaba preparado", p.input_value(C1 + "textarea") == "Texto A" and w.ver()["saliente"] == [])
    otra(b, w, p, ("responder", dict(da={"estado": "por_confirmar", "texto": "Sin huella"}, st=200, veces=1)), **con()); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2")
    p.fill(C1 + "textarea", "Mi texto"); p.click(C1 + '[data-a="env"]'); p.wait_for_timeout(400)
    b.ok("Un texto por confirmar sin huella no se puede aprobar, y lo escrito sigue", not p.query_selector('#awa [data-a="si"]') and p.input_value(C1 + "textarea") == "Mi texto", p.evaluate(VISTA)[:200]); p.context.close()
    w.nuevo(b, **con()); p = abrir(b, w); fuera = []; p.on("request", lambda q: fuera.append(q.url)); panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2")
    w.falla("borrar-chat", da={"ok": True}, st=200, veces=1); p.click(C1 + '[data-a="bor"]'); p.click(C1 + '[data-a="bor"]'); p.wait_for_timeout(400)
    b.ok("Borrar un chat y que el Worker no lo confirme: no dice «borrado» y la pregunta sigue", p.evaluate(CARTAS) == 2 and "borrado" not in p.inner_text("#toast"), p.inner_text("#toast"))
    b.ok("El panel funciona entero sin tocar el Worker de cobros", fuera and not [u for u in fuera if "/asistente/" in u or "workers.dev" in u], fuera); p.context.close()
    # la lista que venía en camino cuando el dueño contestó ya es vieja: no pisa lo de ahora
    w.nuevo(b, **con()); p = abrir(b, w, antes="(function(){var f=window.fetch;window.fetch=function(u,o){var r=f.apply(this,arguments);return /pendientes/.test(u)&&window.__LENTA?r.then(function(x){return new Promise(function(k){setTimeout(function(){k(x)},900)})}):r};var s=window.setTimeout;window.setTimeout=function(f,t){return s.call(window,f,t===30000?200:t)}})();")
    panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2"); p.fill(C1 + "textarea", "Respuesta mía"); p.evaluate("()=>{document.activeElement.blur();window.__LENTA=1}"); p.wait_for_timeout(300)
    p.click(C1 + '[data-a="env"]'); esperar(p, "()=>!!document.querySelector('#awa [data-a=\"si\"]')"); mal = [0]
    for _ in range(12):
        p.wait_for_timeout(100); mal[0] += 0 if p.query_selector('#awa [data-a="si"]') else 1
    b.ok("Una lista vieja que llega tarde no borra lo que está por confirmar", mal[0] == 0, mal); p.context.close()

    # lo que está escribiendo en «Lo que les dice» no se pierde al tocar otro ajuste
    w.nuevo(b, **con(pend=[])); p = abrir(b, w); panel(p); p.click('#awa [data-k="hab"] summary'); p.click("#awFm"); p.fill("#awF input", "¿Hay parqueo?"); p.fill("#awF textarea", "Sí, al frente."); p.fill("#awPg", "Solo efectivo")
    p.select_option("#awM", "directo"); esperar(p, "()=>/Guardado/.test(document.getElementById('toast').textContent)"); w.falla("ajustes", error="servidor", veces=1); p.evaluate("()=>document.getElementById('awOn').click()"); p.wait_for_timeout(400)
    ok = p.input_value("#awPg") == "Solo efectivo" and p.input_value("#awF textarea") == "Sí, al frente." and p.input_value("#awM") == "directo" and p.is_checked("#awOn"); p.click("#awHs"); p.wait_for_timeout(400); n = w.ver()["N"]["U1"]
    b.ok("Tocar otro ajuste, salga bien o mal, no borra lo que estaba escribiendo, y después se guarda", ok and n["pagos"] == "Solo efectivo" and n["preguntas"] == [{"p": "¿Hay parqueo?", "r": "Sí, al frente."}] and p.evaluate("()=>document.querySelectorAll('#awa [data-k=hab]').length") == 1, [ok, n["pagos"], n["preguntas"]]); p.context.close()

    # contrato 2 · apagado en Citaly: no es lo mismo que desconectado
    for nom, asist, ap in (("lo dice el Worker", True, True), ("lo dice el negocio", False, False)):
        w.nuevo(b, **con(apagado=ap)); p = abrir(b, w, asist=asist); panel(p); esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2")
        t = p.evaluate(VISTA)
        b.ok("Apagado en Citaly (%s): lo dice, sigue conectado y no se ofrece conectar ni pausar" % nom, "está apagado en Citaly" in p.inner_text("#awOff") and "4321" in p.inner_text("#awCab") and "contestando" not in p.inner_text("#awCab") and p.is_disabled("#awOn") and not p.query_selector("#awGo"), t[:300])
        p.click('#awa [data-k="des"] summary'); p.click("#awDx"); p.click("#awDx"); p.wait_for_timeout(500)
        b.ok("Apagado (%s): igual puede desconectar su número" % nom, w.ver()["N"]["U1"]["conectado"] is False and bool(p.query_selector("#awGo")) == asist and not p.errs, p.evaluate(VISTA)[:200]); p.context.close()
    p = abrir(b, w); w.nuevo(b, **con()); w.falla("estado", error="citaly_fallo", veces=1); p.evaluate("()=>openSet('awa')"); esperar(p, "()=>!!document.getElementById('awOtra')", 4000)
    b.ok("«No se pudo preguntar» nunca se enseña como apagado ni como desconectado", "No cambió nada" in p.inner_text("#awErr") and "apagado" not in p.evaluate(VISTA) and not p.query_selector("#awGo"), p.evaluate(VISTA))
    for nom, da in (("ok en falso", {"ok": False}), ("vacía", {}), ("con texto en vez de sí o no", {"conectado": "si"})):
        p.evaluate("()=>closeSheet()"); p.wait_for_timeout(450); w.falla("estado", da=da, st=200, veces=1); p.evaluate("()=>openSet('awa')"); esperar(p, "()=>!!document.getElementById('awOtra')||!!document.getElementById('awGo')", 4000)
        b.ok("Estado con una respuesta que no se entiende (%s): lo dice, y no ofrece conectar" % nom, "no respondió bien" in p.evaluate(VISTA) and not p.query_selector("#awGo"), p.evaluate(VISTA))
    w.falla("pendientes", da={"ok": True}, st=200, veces=1); p.click("#awOtra"); esperar(p, "()=>!!document.getElementById('awPE')||!!document.getElementById('awNada')")
    b.ok("Una lista que no llegó no se enseña como «nada por contestar»", bool(p.query_selector("#awPE")) and "Nada por contestar" not in p.evaluate(VISTA), p.evaluate(VISTA)[:200]); p.click("#awPR")
    b.ok("Y se puede repetir", esperar(p, "()=>document.querySelectorAll('#awa .awC').length===2"))

    # contrato 2 · lo que dijo Meta al desconectar
    for m, d in (("sin_confirmar", "Meta no confirmó"), ("cuenta_compartida", "Otro negocio usa esa misma cuenta"), ("algo_nuevo", None)):
        otra(b, w, p, **con(meta=m)); p.click('#awa [data-k="des"] summary'); p.click("#awDx"); p.click("#awDx"); esperar(p, "()=>!!document.getElementById('awGo')"); q = p.query_selector("#awMeta")
        b.ok("Desconectar con meta «%s»: quedó desconectado y dice lo que falta" % m, (d in q.inner_text() and "ya no contesta" in q.inner_text()) if d else not q, p.evaluate(VISTA)[:200])
    otra(b, w, p, **con()); w.falla("desconectar", da={"ok": True}, st=200, veces=1); p.click('#awa [data-k="des"] summary'); p.click("#awDx"); p.click("#awDx"); p.wait_for_timeout(400)
    b.ok("Si el Worker no dice «desconectado», la app tampoco", "no respondió bien" in p.inner_text("#awDe") and "Desconectado" not in p.inner_text("#toast"), p.inner_text("#awDe"))

    # contrato 2 · el aviso al celular, sin prometer
    for v, si in ((False, False), (None, False), ("true", False), (True, True)):
        x = con(pend=[], avisoCelular=v); otra(b, w, p, **x); esperar(p, "()=>!!document.getElementById('awNada')"); p.click('#awa [data-k="avi"] summary'); t = p.evaluate(VISTA)
        b.ok("avisoCelular %r: %s" % (v, "lo dice" if si else "no promete ninguno"), ("te avisamos al celular" in t and "Por ahora no te llega" not in t) if si else ("Por ahora no te llega aviso al celular" in t and "te avisamos" not in t and "te llega un aviso" not in t), t[-900:])
    b.ok("Sin errores de JS, HTML bien cerrado y sin escribir en Firebase", not p.errs and not html_mal(p) and not any("asis" in str(x) for x in b.escrituras(p)), [p.errs[:2], html_mal(p)[:1]])
