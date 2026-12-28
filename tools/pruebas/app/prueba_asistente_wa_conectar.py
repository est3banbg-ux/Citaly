"""Asistente de WhatsApp en el número del negocio · «Conectar mi WhatsApp» (26 dic 2026). Meta y el Worker del asistente son de mentira.
1. Apagado de fábrica: sin subs.asist no hay fila, ni buscador, ni atajo, y no se baja nada. El equipo tampoco lo ve.
2. Prendido pero con los ajustes vacíos: dice «Próximamente» y no llama a nadie.
3. Antes de conectar dice lo que cambia, y pide «Entiendo». El programa de Meta se baja solo al tocar el botón.
4. El registro: opciones que documenta Meta, código y cuenta en cualquier orden, y al Worker le llega lo del contrato, una sola vez.
5. Cerrar, cancelar, fallar, tardar o recibir mensajes falsos: nada a medias, y se puede intentar otra vez.
6. Nada de esto se escribe en Firebase, en el teléfono ni en la consola.
7. Si se lo quitaron (subs.asist en false), la fila sigue, dice «Apagado» y no ofrece conectar."""
import re, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from asistente_ayuda import *

FILA = "()=>!!document.querySelector('.set[data-s=\"awa\"]')"
JS = "()=>[...document.scripts].map(s=>s.src).filter(s=>/asistente\\.js|facebook/.test(s)&&!/fbevents/.test(s))"
VISTA = "()=>{var a=document.getElementById('awa');return a?a.innerText:''}"
ERRW = "()=>{var a=document.getElementById('awE');return a?a.textContent:''}"

with WorkerMentira() as w, Banco() as b:
    # 1. apagado de fábrica
    w.nuevo(b)
    for nom, asist in (("sin el campo", None), ("con un texto", "true"), ("con un 1", 1)):
        p = abrir(b, w, asist=asist)
        p.evaluate("()=>{document.getElementById('ajQ').value='asistente whatsapp conectar numero';document.getElementById('ajQ').dispatchEvent(new Event('input'))}")
        b.ok("Apagado (%s): sin fila, sin buscador, sin atajo y sin bajar nada" % nom, not p.evaluate(FILA) and "Asistente de WhatsApp" not in p.inner_text("#ajRes") and not p.evaluate("()=>favAll().some(x=>x.k==='awa')") and p.evaluate(JS) == [] and not p.errs, [p.evaluate(JS), p.errs[:1]])
        p.evaluate("()=>awaOpen()"); esperar(p, "()=>!!document.getElementById('awa')")
        b.ok("Apagado (%s): aun forzando la pantalla, no ofrece conectar ni llama al Worker" % nom, "todavía no está activo" in p.evaluate(VISTA) and w.pedidos() == [], p.evaluate(VISTA))
        p.context.close()
    d2 = {"own/equipo@prueba.test": {"biz": "U1", "rol": "equipo"}}
    p = abrir(b, w, usuario={"uid": "E1", "email": "equipo@prueba.test", "emailVerified": True}, datos=d2, ruta="/app/?asistente=1")
    b.ok("El equipo no ve la fila, y el aviso le dice que contesta el dueño", p.evaluate("()=>ROL") == "equipo" and not p.evaluate(FILA) and "la contesta el dueño" in p.inner_text("#toast") and w.pedidos() == [], [p.evaluate("()=>ROL"), p.inner_text("#toast")])
    p.context.close()

    # 2. prendido, ajustes vacíos
    p = abrir(b, w, puesto=False)
    de = open(os.path.join(os.path.dirname(__file__), "..", "..", "..", "app", "asistente.js"), encoding="utf8").read()
    b.ok("Los tres datos públicos están puestos: el Worker de negocios, la app de Meta y su configuración, y nada que parezca un secreto",
         all(k in de for k in ('url:"https://citaly-asistente-negocios.citalyapp-cr.workers.dev",', 'appId:"2114379555874946",', 'configId:"2399225227495709",')) and not re.search(r"[0-9a-f]{32}|sk-ant|EAA[A-Za-z0-9]{20}", de))
    b.ok("Prendido: la fila sale en Avisos y conexiones, y hay buscador", p.evaluate("()=>{var r=document.querySelector('.set[data-s=\"awa\"]');return !!r&&r.closest('.ajPg').id==='ajPg-avi'}") and p.evaluate(JS) == [], p.evaluate(JS))
    panel(p)
    b.ok("Ajustes vacíos: dice «Próximamente», sin botón y sin llamar a nadie", "Próximamente" in p.evaluate(VISTA) and not p.query_selector("#awGo") and w.pedidos() == [] and p.meta == [], p.evaluate(VISTA))
    p.context.close()
    for falta in ("url", "appId", "configId"):
        p = abrir(b, w, llenos=dict({"url": w.url}, **{falta: ""})); panel(p)
        b.ok("Si falta solo «%s», también dice «Próximamente»" % falta, "Próximamente" in p.evaluate(VISTA) and w.pedidos() == [], p.evaluate(VISTA)); p.context.close()

    # 3 y 4. el camino bueno, con el código y la cuenta en los dos órdenes
    for orden in ("cuenta-codigo", "codigo-cuenta"):
        w.nuevo(b)
        p = abrir(b, w); panel(p); t = p.evaluate(VISTA)
        b.ok("%s: dice los cinco cambios antes de conectar" % orden, all(x in t for x in ("WhatsApp Business, no el WhatsApp normal", "mensajes temporales", "ubicación en tiempo real", "solo para leer", "WhatsApp para Windows no sirve", "al menos cada dos semanas", "tope de respuestas al mes")), t)
        b.ok("%s: sin «Entiendo» no se puede seguir, y Meta no se ha bajado" % orden, p.is_disabled("#awGo") and p.meta == [] and p.evaluate(JS) and "facebook" not in str(p.evaluate(JS)), [p.meta, p.evaluate(JS)])
        v = ventana(p)
        lo = p.evaluate("()=>[window.__FBLOGIN,window.__FBINIT,window.__FBGESTO,window.__FBN]")
        b.ok("%s: Meta se baja una vez, y la ventana se abre justo con el toque" % orden, len(p.meta) == 1 and lo[2] is True and lo[3] == 1, [p.meta, lo[2:]])
        b.ok("%s: las opciones son las que documenta Meta" % orden, lo[0] == {"config_id": "555566667777888", "response_type": "code", "override_default_response_type": True, "extras": {"version": "v5", "setup": {}}} and lo[1]["appId"] == "111122223333444" and lo[1]["autoLogAppEvents"] is False and lo[1]["version"] == "v25.0", lo[:2])
        if orden == "cuenta-codigo":
            dice(v, registro()); p.wait_for_timeout(150)
            b.ok("%s: con una sola de las dos cosas no llama a conectar" % orden, w.pedidos("conectar") == [])
            dice(v, {"__codigo": "codigo-bueno"})
        else:
            dice(v, {"__codigo": "codigo-bueno"}); p.wait_for_timeout(150)
            b.ok("%s: con una sola de las dos cosas no llama a conectar" % orden, w.pedidos("conectar") == [])
            dice(v, registro(phone_number_id="209900000000001"))
        esperar(p, "()=>!!document.getElementById('awNum')")
        c = w.pedidos("conectar")
        b.ok("%s: al Worker le llega justo lo del contrato, una vez" % orden, len(c) == 1 and c[0]["pide"] == dict({"negocio": "U1", "code": "codigo-bueno", "waba_id": "104200000000001"}, **({"phone_number_id": "209900000000001"} if orden != "cuenta-codigo" else {})), c)
        b.ok("%s: enseña conectado con los últimos cuatro" % orden, "4321" in p.evaluate(VISTA) and "quedó conectado" in p.evaluate(VISTA), p.evaluate(VISTA))
        dice(v, registro()); dice(v, {"__codigo": "codigo-bueno"}); p.wait_for_timeout(200)
        b.ok("%s: mensajes repetidos después no vuelven a conectar" % orden, len(w.pedidos("conectar")) == 1)
        p.click("#awPn"); esperar(p, "()=>!!document.getElementById('awNada')")
        b.ok("%s: pasa al panel" % orden, "terminado en 4321" in p.evaluate(VISTA), p.evaluate(VISTA)[:200])
        g = p.evaluate("()=>JSON.stringify([window.__WRITES,Object.assign({},localStorage),Object.assign({},sessionStorage),location.href,history.state])")
        b.ok("%s: ni el código ni la cuenta quedan en Firebase, en el teléfono, en la dirección ni en la consola" % orden, not any(x in g + str(p.consola) for x in ("codigo-bueno", "104200000000001", "4321")), g[:200])
        b.ok("%s: HTML bien cerrado y sin errores" % orden, not html_mal(p) and not p.errs, [html_mal(p)[:1], p.errs[:2]])
        p.context.close()

    # 5. lo que sale mal: siempre vuelve a la pantalla de conectar, se puede repetir y el Worker no queda conectado
    w.nuevo(b)
    p = abrir(b, w); panel(p)

    def otra(nom, hacer, dice_, llama=0):
        n = len(w.pedidos("conectar")); v = ventana(p); hacer(v)
        ok = esperar(p, "()=>{var e=document.getElementById('awE');return !!e&&e.textContent!==''}", 11000)
        e = p.evaluate(ERRW)
        b.ok("%s: lo explica y deja intentar otra vez" % nom, ok and dice_ in e and p.evaluate("()=>document.getElementById('awGo').textContent==='Conectar mi WhatsApp'&&!document.getElementById('awOk').checked"), e or p.evaluate(VISTA))
        b.ok("%s: nada a medias" % nom, len(w.pedidos("conectar")) - n == llama and not (w.ver()["N"].get("U1") or {}).get("conectado"), w.pedidos("conectar")[n:])
        if not v.is_closed():
            v.close()

    otra("Cierra la ventana", lambda v: v.close(), "Cerraste la ventana de Meta")
    otra("Cancela a mitad", lambda v: (dice(v, registro(event="CANCEL", waba="", current_step="PHONE_NUMBER_SETUP")), dice(v, {"__codigo": ""})), "Cerraste la ventana de Meta")
    otra("Meta da un error", lambda v: (dice(v, registro(event="CANCEL", waba="", error_message="algo", error_id="1")), dice(v, {"__codigo": ""})), "Meta no terminó la conexión")
    otra("Termina con un número que no es de la app", lambda v: (dice(v, registro(event="FINISH")), dice(v, {"__codigo": "codigo-bueno"})), "no está en la app WhatsApp Business")
    otra("Da el código pero nunca la cuenta", lambda v: dice(v, {"__codigo": "codigo-bueno"}), "Meta no terminó la conexión")
    otra("Cuenta con una forma rara", lambda v: (dice(v, registro(waba="abc")), dice(v, {"__codigo": "codigo-bueno"})), "Meta no terminó la conexión")
    otra("Código vencido", lambda v: (dice(v, registro()), dice(v, {"__codigo": "codigo-viejo"})), "venció antes de llegar", 1)
    for k, t in (("no_es_dueno", "Solo el dueño"), ("numero_no_esta_en_la_app", "no está en la app"), ("numero_de_otro_negocio", "conectado a otro negocio"), ("meta_fallo", "Meta no terminó"), ("falta_confirmar", "No es tu WhatsApp ni Meta"), ("demasiados", "muchos toques"), ("algo_nuevo", "No se pudo."), ("constructor", "No se pudo."), ("no_prendido", "no está activo"), ("origen", "desde citalyapp.com"), ("pedido_invalido", "no se pudo leer"), ("citaly_fallo", "No cambió nada"), ("sin_configurar", "de nuestro lado"), ("ya_tiene_otro_numero", "Desconectalo primero"), ("falta_numero", "varios números"), ("negocio_sin_pagina", "de tu página de Citaly")):
        w.falla("conectar", error=k, veces=1)
        otra("Worker dice «%s»" % k, lambda v: (dice(v, registro()), dice(v, {"__codigo": "codigo-bueno"})), t, 1)
    # mensajes que no son de Meta
    v = ventana(p); n = len(w.pedidos("conectar")); dice(v, {"__codigo": "codigo-bueno"}); p.wait_for_timeout(150)
    p.evaluate("d=>window.postMessage(d,'*')", registro(waba="666000000000666"))
    p.evaluate("""d=>['https://www.facebook.com.malo.test','https://malofacebook.com','http://www.facebook.com','null','https://facebook.com@malo.test'].forEach(function(o){window.dispatchEvent(new MessageEvent('message',{data:d,origin:o}))})""", registro(waba="666000000000666"))
    dice(v, "no es json"); dice(v, {"type": "otra cosa"}); p.wait_for_timeout(300)
    b.ok("Con el código ya en mano, una cuenta que manda otra página no conecta nada", w.pedidos("conectar")[n:] == [], w.pedidos("conectar")[n:])
    dice(v, registro())
    esperar(p, "()=>!!document.getElementById('awNum')")
    b.ok("Mensajes con otro origen o que no son del registro se ignoran", w.pedidos("conectar")[-1]["pide"]["waba_id"] == "104200000000001", w.pedidos("conectar")[-1])
    b.ok("Sin errores de JS en todo el recorrido", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]])
    p.context.close()

    # Cancelar en la app: lo que llegue después no conecta
    w.nuevo(b); p = abrir(b, w); panel(p); v = ventana(p); p.click("#awNo")
    dice(v, registro()); dice(v, {"__codigo": "codigo-bueno"}); p.wait_for_timeout(400)
    b.ok("«Cancelar» en la app: lo que llegue tarde no conecta nada", w.pedidos("conectar") == [] and "Cancelado" in p.evaluate(ERRW), p.evaluate(ERRW))
    v.close(); v = ventana(p); p.evaluate("()=>closeSheet()"); p.wait_for_timeout(200)
    dice(v, registro()); dice(v, {"__codigo": "codigo-bueno"}); p.wait_for_timeout(400)
    b.ok("Cerrar la hoja a mitad: tampoco conecta", w.pedidos("conectar") == [] and not p.errs, [w.pedidos("conectar"), p.errs[:1]])
    p.context.close()

    # se corta la conexión en el peor momento
    w.nuevo(b); p = abrir(b, w); panel(p); w.falla("conectar", corta=True, conecta=True, veces=1); v = ventana(p)
    dice(v, registro()); dice(v, {"__codigo": "codigo-bueno"}); ok = esperar(p, "()=>!!document.getElementById('awNum')", 5000)
    b.ok("Se cayó la respuesta pero sí conectó: pregunta y dice la verdad", ok and "4321" in p.evaluate(VISTA), p.evaluate(VISTA))
    p.context.close()
    w.nuevo(b); p = abrir(b, w); panel(p); w.falla("conectar", error="codigo_no_sirve", conecta=True); v = ventana(p)
    dice(v, registro()); dice(v, {"__codigo": "codigo-bueno"}); ok = esperar(p, "()=>!!document.getElementById('awNum')", 5000)
    b.ok("El navegador repitió el pedido y la segunda vez el código ya no servía: igual dice que conectó", ok and "4321" in p.evaluate(VISTA), p.evaluate(VISTA))
    p.context.close()
    w.nuevo(b); p = abrir(b, w); panel(p); w.falla("conectar", corta=True); v = ventana(p); w.falla("estado", corta=True)
    dice(v, registro()); dice(v, {"__codigo": "codigo-bueno"}); ok = esperar(p, "()=>!!document.getElementById('awOtra')", 5000)
    b.ok("Se cayó todo: dice que no se sabe, no que falló", ok and "no sabemos si tu número alcanzó" in p.evaluate(VISTA), p.evaluate(VISTA))
    p.context.close()

    # el programa de Meta no carga (bloqueador)
    w.nuevo(b); p = abrir(b, w, meta=False); panel(p); p.check("#awOk"); p.click("#awGo"); esperar(p, "()=>{var e=document.getElementById('awE');return !!e&&e.textContent!==''}")
    b.ok("Con un bloqueador: lo dice y deja repetir", "No se pudo cargar el programa de Meta" in p.evaluate(ERRW) and not p.errs, [p.evaluate(ERRW), p.errs[:1]])
    p.context.close()

    # volvió a quedar sin conexión, y dice por qué
    for m, t in (("PARTNER_REMOVED", "Quitaste a Citaly"), ("PRIMARY_INACTIVITY", "dos semanas"), ("ACCOUNT_OFFBOARDED", "se quitó de la app"), ("toString", "se desconectó"), ("dueno", "Lo desconectaste desde aquí"), ("apagado", "más de 30 días apagado")):
        w.nuevo(b, conectado=False, motivo=m); p = abrir(b, w); panel(p)
        b.ok("Se desconectó por %s: lo explica" % m, t in p.inner_text("#awMot"), p.inner_text("#awMot")); p.context.close()
    import time
    w.nuevo(b, conectado=False, motivo="", avisos=[{"clave": "desconectado", "ts": int(time.time() * 1000) - 2 * 864e5}]); p = abrir(b, w); panel(p)
    b.ok("Con el aviso de desconexión, aunque no venga el motivo: lo dice y dice cuándo", "se desconectó" in p.inner_text("#awMot") and "hace 2 días" in p.inner_text("#awMot"), p.inner_text("#awMot")); p.context.close()

    # 7. lo apagaron en Citaly y no hay número conectado: la fila sigue, lo dice y no ofrece conectar
    w.nuevo(b); p = abrir(b, w, asist=False); f = p.evaluate("()=>{var r=document.querySelector('.set[data-s=\"awa\"]');return r?r.textContent:''}"); panel(p)
    b.ok("Se lo quitaron: la fila dice «Apagado» y la pantalla no ofrece conectar", "Apagado por ahora" in f and "está apagado para tu negocio" in p.evaluate(VISTA) and not p.query_selector("#awGo") and p.meta == [] and not p.errs, [f, p.evaluate(VISTA)]); p.context.close()
    p = abrir(b, w, asist=False, puesto=False); n = len(w.pedidos()); panel(p)
    b.ok("Se lo quitaron y sin ajustes de Meta: tampoco llama a nadie", "está apagado" in p.evaluate(VISTA) and len(w.pedidos()) == n, p.evaluate(VISTA)); p.context.close()
    p = abrir(b, w, asist=False, usuario={"uid": "E1", "email": "equipo@prueba.test", "emailVerified": True}, datos=d2)
    b.ok("Se lo quitaron: el equipo sigue sin ver la fila", p.evaluate("()=>ROL") == "equipo" and not p.evaluate(FILA)); p.context.close()
