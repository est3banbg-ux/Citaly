"""Asistente con IA: los demás arreglos de la revisión aparte del 30 nov.
F. Fuera de horario NO es error (el dueño puede agendar ahí a mano): si la cita cae en el descanso, en el cierre parcial del día,
   después de la última reserva o termina después del cierre, la ficha dice «Ojo: queda fuera de tu horario…» y la IA recibe
   «confirmado (fuera de horario)». Empezar fuera del horario del día y el choque de horas siguen siendo error.
G. proponer_estado_cita deja la cita igual que los botones de la app: «Por confirmar → Confirmada» = «Confirmar» de la tarjeta
   (solo el estado), «Cancelada» de una reserva de la página = «Rechazar» (writeJob: libera bloques, «Mi cita» queda cancelada),
   «No vino» = el selector de estado. Donde el botón manual abre WhatsApp, la ficha lo avisa y, ya guardado, deja
   «Avisarle por WhatsApp» con el MISMO mensaje.
H. ctx.ficha lleva «Link de reservas: …» con el link real (el mismo de «Mi link»).
I. Reintentar después de una falla de red conserva el turn (el Worker no cobra dos veces); con otro texto, turn nuevo.
J. Cerrar sesión o cambiar de negocio con una llamada en curso: se borra la conversación de ese negocio y el asistente no queda trabado.
K. Un cliente con un teléfono dentro del nombre: el número no sale hacia el Worker.
L. Alguien del equipo (rol «equipo») usa el asistente: las citas y notas van al negocio, con el teléfono que pone la app.
M. Negocio a domicilio: la cita del asistente queda igual que «Nueva cita» (con la ubicación del cliente) y la ubicación no sale.
N. «Responder a un cliente»: solo escribe «Respondele a este cliente: » en el campo, sin mandar nada.
O. proponer_horas_fijas con lista vacía vuelve a las horas «cada X» que el negocio ya tenía (no 30 a la fuerza) y el texto lo dice.
Al final, todos los pedidos que mandó la app pasan por el validador del Worker real (valida_pedidos.mjs)."""
import json, os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from ia_ayuda import (valida_worker, Banco, demo, abrir, chat, manda, toca, cola, resultado, pedidos, mal, conversacion, escrituras_citas, espera,
                      R, T, U, HOY, MAN, PRIVADO, TELS, cita, fecha, html_mal, esperar)

SIN = lambda w: {k: v for k, v in w.items() if k not in ("id", "at", "upd")}
NOABRE = "window.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a)e.preventDefault()},false);"
PASADO = fecha(2)


def db(p, ruta):
    return p.evaluate("r=>window.__DB[r]||null", ruta)


def ultima_ficha(p):
    return p.evaluate("()=>{var L=document.querySelectorAll('#iaL [data-fid]');return L.length?L[L.length-1].innerText:''}")


def sin_ficha(p):
    return p.evaluate("()=>!document.querySelector('#iaL [data-f=\"ok\"]')")


def norm(W):
    """escrituras comparables: sin las horas de guardado de los bloques ni de «Mi cita»"""
    return [(x[0], x[1], {k: v for k, v in (x[2] or {}).items() if not (("/slots/" in x[1] or "/mine/" in x[1]) and k in ("at", "upd"))}) for x in W]


def citas_y_mine(b, p):
    return [w for w in b.escrituras(p, "biz/U1/") if any(s in w[1] for s in ("/jobs/", "/slots/", "/mine/", "/holds/"))]


with Banco() as b:
    # ---------- F) fuera de horario: aviso, no error ----------
    d, u = demo(brk={"a": "12:00", "b": "13:00"}, last="17:30", cierre={PASADO: 14})
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("f1", "proponer_cita", cliente_nombre="Ana Uno", servicios=["Lavado completo"], dia=MAN, hora="11:00")), R(T("Listo, ojo que toca el descanso.")),
         R(U("f2", "proponer_cita", cliente_nombre="Luis Dos", servicios=["Encerado"], dia=fecha(3), hora="17:45"),
           U("f3", "proponer_cita", cliente_nombre="Eva Tres", servicios=["Lavado completo"], dia=MAN, hora="17:00"),
           U("f4", "proponer_cita", cliente_nombre="Sol Cuatro", servicios=["Lavado completo"], dia=PASADO, hora="13:00"),
           U("f5", "proponer_cita", cliente_nombre="Max Cinco", servicios=["Encerado"], dia=MAN, hora="19:00"),
           U("f6", "proponer_cita", cliente_nombre="Ivo Seis", servicios=["Encerado"], dia=MAN, hora="08:00")), R(T("Ok.")))
    chat(p)
    manda(p, "Agendá a Ana Uno mañana a las 11, lavado completo")
    t = ultima_ficha(p)
    b.ok("[F] cita que cae en el descanso: sale la ficha con «Ojo: Queda fuera de tu horario: cae en el descanso (12:00 pm a 1:00 pm)»",
         "Ojo:" in t and "Queda fuera de tu horario: cae en el descanso (12:00 pm a 1:00 pm)" in t and "Confirmar cita" in t, t)
    toca(p, '[data-f="ok"]')
    J = [w[2] for w in escrituras_citas(b, p) if "/jobs/" in w[1]]
    b.ok("[F] …Confirmar la agenda igual (el dueño puede) y la IA recibe «confirmado (fuera de horario)»", len(J) == 1 and J[0]["time"] == "11:00" and resultado(p, "f1") == "confirmado (fuera de horario)", (J, resultado(p, "f1")))
    manda(p, "Y los demás")
    F = p.evaluate("()=>[...document.querySelectorAll('#iaL [data-fid]')].slice(-4).map(function(e){return e.innerText})")
    b.ok("[F] después de la última reserva (5:30 pm): aviso", len(F) == 4 and "después de la última reserva (5:30 pm)" in F[0], F[:1])
    b.ok("[F] termina después del cierre (6:00 pm): aviso", "termina después del cierre (6:00 pm)" in F[1], F[1:2])
    b.ok("[F] ese día cierra a las 2 (cierre parcial): aviso", "ese día cerrás a las 2:00 pm" in F[2], F[2:3])
    b.ok("[F] una cita normal (8:00 am) no lleva aviso", "Ojo" not in F[3] and "Ivo Seis" in F[3], F[3:])
    sin5 = "Max Cinco" not in conversacion(p)
    for _ in range(4):
        toca(p, '[data-f="ok"]', 0)
    r5 = resultado(p, "f5") or ""  # los resultados van juntos cuando se resuelven todas las fichas de esa vuelta
    b.ok("[F] empezar fuera del horario del día (7:00 pm) sigue siendo «error: …» y sin ficha", r5.startswith("error:") and "fuera del horario" in r5 and sin5, r5)
    b.ok("[F] las tres de aviso dan «confirmado (fuera de horario)» y la normal «confirmado»",
         [resultado(p, x) for x in ("f2", "f3", "f4", "f6")] == ["confirmado (fuera de horario)"] * 3 + ["confirmado"], [resultado(p, x) for x in ("f2", "f3", "f4", "f6")])
    cola(p, R(U("f7", "proponer_cita", cliente_nombre="Otra Vez", servicios=["Encerado"], dia=MAN, hora="11:30")), R(T("Ahí no hay campo.")),
         "function(b){return {ok:true,content:[{type:'tool_use',id:'m0',name:'ver_agenda',input:{desde:'" + HOY + "',hasta:'" + HOY + "'}}],stop:'tool_use',max:40,left:30,vuelta:1}}",
         "function(b){var r=JSON.parse(window.__TR(b,'m0'));var c=r.citas.filter(function(x){return x.cliente==='José Vargas'})[0];return {ok:true,content:[{type:'tool_use',id:'m1',name:'proponer_mover_cita',input:{cita_id:c.id,dia:'" + MAN + "',hora:'13:00'}}],stop:'tool_use',max:40,left:30,vuelta:2}}",
         R(T("Movida.")))
    manda(p, "Otra a las 11 y media")
    r7 = resultado(p, "f7") or ""
    b.ok("[F] el choque con otra cita sigue siendo «error: … no hay espacio»", r7.startswith("error:") and "espacio" in r7, r7)
    manda(p, "Pasá lo de José a mañana a la 1")
    t = ultima_ficha(p)
    b.ok("[F] mover a la 1:00 pm (justo después del descanso): ficha sin aviso", "Mover cita" in t and "Ojo" not in t, t)
    toca(p, '[data-f="ok"]')
    b.ok("[F] mover: «confirmado» (1:00 a 3:00 pm no toca el descanso)", resultado(p, "m1") == "confirmado", resultado(p, "m1"))
    b.ok("[F] sin errores y pedidos válidos", not p.errs and not mal(p) and not html_mal(p), (p.errs, mal(p), html_mal(p)[:1]))
    p.context.close()
    # mover dentro del descanso: aviso y «confirmado (fuera de horario)»
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("m0", "ver_agenda", desde=HOY, hasta=HOY)),
         "function(b){var r=JSON.parse(window.__TR(b,'m0'));var c=r.citas.filter(function(x){return x.cliente==='José Vargas'})[0];return {ok:true,content:[{type:'tool_use',id:'m1',name:'proponer_mover_cita',input:{cita_id:c.id,dia:'" + MAN + "',hora:'11:30'}}],stop:'tool_use',max:40,left:30,vuelta:2}}",
         R(T("Movida.")))
    chat(p)
    manda(p, "Pasá lo de José a mañana a las 11 y media")
    t = ultima_ficha(p)
    b.ok("[F] mover a una hora que toca el descanso: la ficha avisa", "Mover cita" in t and "cae en el descanso" in t, t)
    toca(p, '[data-f="ok"]')
    j = db(p, "biz/U1/jobs/h2")
    b.ok("[F] …y se mueve; la IA recibe «confirmado (fuera de horario)»", j["date"] == MAN and j["time"] == "11:30" and resultado(p, "m1") == "confirmado (fuera de horario)", (j["date"], j["time"], resultado(p, "m1")))
    p.context.close()

    # ---------- G) estado: igual que los botones de la app ----------
    TK = "tk_" + "x" * 22

    def datos_g():
        d, u = demo()
        d["biz/U1/jobs/h3"]["tk"] = TK
        d["biz/U1/mine/" + TK] = {"date": HOY, "time": "15:00", "st": "activa", "upd": 1}
        for t in ("1500", "1530", "1600", "1630"):
            d["biz/U1/slots/%s_%s" % (HOY, t)] = {"date": HOY, "t": t, "job": "h3", "at": 1}
        return d, u

    d, u = datos_g()
    p = abrir(b, d, u, "prueba", antes=NOABRE)
    REF_WA = p.evaluate("()=>{rejSheet(jNow('h3'));return document.getElementById('rejGo').getAttribute('href')}")
    p.evaluate("()=>document.getElementById('rejGo').click()"); p.wait_for_timeout(900)
    REF = citas_y_mine(b, p)
    b.ok("[G] referencia: «Rechazar» cancela la reserva, libera sus 4 bloques y deja «Mi cita» cancelada",
         db(p, "biz/U1/jobs/h3")["st"] == "Cancelada" and not [k for k in p.evaluate("()=>Object.keys(window.__DB)") if "/slots/" in k] and db(p, "biz/U1/mine/" + TK)["st"] == "cancelada", REF)
    p.context.close()
    p = abrir(b, d, u, "prueba", antes=NOABRE)
    cola(p, R(U("e1", "ver_agenda", desde=HOY, hasta=HOY)),
         "function(b){var r=JSON.parse(window.__TR(b,'e1'));var c=r.citas.filter(function(x){return x.cliente==='Laura Mora'})[0];return {ok:true,content:[{type:'tool_use',id:'e2',name:'proponer_estado_cita',input:{cita_id:c.id,estado:'Cancelada'}}],stop:'tool_use',max:40,left:38,vuelta:2}}",
         R(T("Listo, cancelada. Avisale a Laura con el botón.")))
    chat(p)
    manda(p, "Rechazá la reserva de Laura de hoy")
    t = ultima_ficha(p)
    b.ok("[G] la ficha de cancelar una reserva de la página avisa que después deja el mensaje para WhatsApp (como «Rechazar»)", "Por confirmar → Cancelada" in t and "WhatsApp" in t and "Rechazar" in t, t)
    toca(p, '[data-f="ok"]')
    W = citas_y_mine(b, p)
    b.ok("[G] Confirmar escribe lo mismo que «Rechazar» (la cita, los bloques que se liberan y «Mi cita»)", norm(W) == norm(REF), [(x, y) for x, y in zip(norm(W), norm(REF)) if x != y] or (len(W), len(REF)))
    wa = p.evaluate("()=>{var a=document.querySelector('#iaL a[data-fw]');return a?[a.textContent,a.getAttribute('href')]:null}")
    b.ok("[G] ya cancelada: «Avisarle por WhatsApp» con el MISMO mensaje de «Rechazar» (al número de Laura)", wa and wa[0] == "Avisarle por WhatsApp" and wa[1] == REF_WA and "phone=50688112207" in wa[1], (wa, REF_WA))
    b.ok("[G] la IA recibe «confirmado» con el aviso de que falta avisarle al cliente", (resultado(p, "e2") or "").startswith("confirmado (falta avisarle al cliente"), resultado(p, "e2"))
    p.evaluate("()=>document.querySelector('#iaL a[data-fw]').click()"); p.wait_for_timeout(200)
    b.ok("[G] tocarlo cuenta como mensaje preparado y el botón queda «Abrir WhatsApp otra vez»", "Abrir WhatsApp otra vez" in ultima_ficha(p) and p.evaluate("()=>JSON.parse(localStorage.getItem('citaly_ia_sem:U1')).msg") == 1)
    p.context.close()
    # «No vino» = el selector de estado de la tarjeta
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    p.evaluate("()=>{var s=document.querySelector('#dayList [data-st=\"h1\"]');s.value='No vino';s.dispatchEvent(new Event('change',{bubbles:true}))}"); p.wait_for_timeout(600)
    REF = citas_y_mine(b, p)
    p.context.close()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("e1", "ver_agenda", desde=HOY, hasta=HOY)),
         "function(b){var r=JSON.parse(window.__TR(b,'e1'));var c=r.citas.filter(function(x){return x.cliente==='María Rodríguez'})[0];return {ok:true,content:[{type:'tool_use',id:'e2',name:'proponer_estado_cita',input:{cita_id:c.id,estado:'No vino'}}],stop:'tool_use',max:40,left:38,vuelta:2}}",
         R(T("Listo.")))
    chat(p)
    manda(p, "María no vino")
    t = ultima_ficha(p)
    b.ok("[G] «No vino»: la ficha no habla de WhatsApp (el selector tampoco lo abre)", "Confirmada → No vino" in t and "WhatsApp" not in t, t)
    toca(p, '[data-f="ok"]')
    W = citas_y_mine(b, p)
    b.ok("[G] «No vino»: escribe lo mismo que el selector de la tarjeta y la IA recibe «confirmado»", norm(W) == norm(REF) and resultado(p, "e2") == "confirmado" and not p.evaluate("()=>!!document.querySelector('#iaL a[data-fw]')"), (norm(W), norm(REF)))
    p.context.close()

    # ---------- H) link de reservas real ----------
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    cola(p, R(T("Hola.")))
    chat(p)
    manda(p, "Pasame mi link")
    ficha = pedidos(p)[-1]["ctx"]["ficha"]
    real = p.evaluate("()=>link()")
    b.ok("[H] ctx.ficha lleva «Link de reservas: …» con el link real (el mismo de «Mi link»)", real == "https://citalyapp.com/detailing-demo/reservar" and ("Link de reservas: " + real) in ficha, (real, ficha[-400:]))
    b.ok("[H] …y la ficha no pasa de 3.000 caracteres", len(ficha) <= 3000)

    # ---------- I) reintentar conserva el turn ----------
    cola(p, "red", R(T("Ahora sí.")), R(T("Otra.")))
    manda(p, "¿Cuánto llevo?")
    b.ok("[I] falla de red: «Sin conexión» y lo escrito vuelve al campo", "Sin conexión" in conversacion(p) and p.evaluate("()=>document.getElementById('iaT').value") == "¿Cuánto llevo?")
    toca(p, '[data-r="send"]')
    rq = pedidos(p)
    b.ok("[I] «Reintentar» manda el MISMO turn que el pedido que falló (el Worker no lo cobra dos veces)", "Ahora sí." in conversacion(p) and rq[-1]["turn"] == rq[-2]["turn"], [x["turn"] for x in rq[-3:]])
    manda(p, "Y la semana")
    rq = pedidos(p)
    b.ok("[I] el pedido siguiente lleva un turn nuevo", rq[-1]["turn"] != rq[-2]["turn"])
    cola(p, "red", R(T("Bueno.")))
    manda(p, "Uno")
    p.evaluate("()=>{var e=document.getElementById('iaT');e.value='Dos';e.dispatchEvent(new Event('input',{bubbles:true}))}")
    toca(p, '[data-r="send"]')
    rq = pedidos(p)
    b.ok("[I] si después de la falla el dueño escribe otra cosa, es otro pedido (turn nuevo)", rq[-1]["turn"] != rq[-2]["turn"] and "Bueno." in conversacion(p), [x["turn"] for x in rq[-2:]])
    b.ok("[I] pedidos válidos y sin errores", not mal(p) and not p.errs, (mal(p), p.errs))
    p.context.close()

    # ---------- J) cerrar sesión / cambiar de negocio con una llamada en curso ----------
    d, u = demo()
    p = abrir(b, d, u, "prueba", antes="window.__IALAT=1500;")
    chat(p)
    cola(p, R(T("Esta respuesta llega tarde.")))
    p.evaluate("()=>{var e=document.getElementById('iaT');e.value='Hola';document.getElementById('iaFm').requestSubmit()}")
    p.wait_for_timeout(200)
    b.ok("[J] hay una llamada en curso (botón de enviar deshabilitado) y la conversación está guardada", p.evaluate("()=>document.getElementById('iaGo').disabled") and p.evaluate("()=>!!sessionStorage.getItem('citaly_ia_chat:U1')"))
    p.evaluate("()=>{closeSheet(true);stop()}")
    b.ok("[J] al salir (stop) se borra la conversación de ese negocio y el asistente se olvida de ella", not p.evaluate("()=>sessionStorage.getItem('citaly_ia_chat:U1')") and p.evaluate("()=>IA._estado()===null"))
    p.evaluate("()=>enter(auth.currentUser)"); p.wait_for_timeout(2200)
    p.wait_for_timeout(600)  # la respuesta vieja llega mientras tanto: se ignora
    chat(p)
    b.ok("[J] al volver a entrar: conversación vacía y el asistente NO quedó trabado (se puede enviar)", "¿Qué hacemos hoy?" in conversacion(p) and not p.evaluate("()=>document.getElementById('iaGo').disabled"), conversacion(p)[:100])
    cola(p, R(T("Aquí estoy.")))
    manda(p, "¿Estás?")
    b.ok("[J] …y responde normal; la respuesta vieja no apareció", "Aquí estoy." in conversacion(p) and "llega tarde" not in conversacion(p) and not p.errs, (conversacion(p)[-120:], p.errs))
    p.context.close()

    # ---------- K) cliente con un teléfono dentro del nombre ----------
    d, u = demo()
    d["biz/U1/jobs/k9"] = cita("k9", "Pedro 8812 3344", "88990011", fecha(-70), "10:00", "Encerado", "Lista", dur=60)
    d["biz/U1/jobs/k8"] = cita("k8", "Pedro 8812 3344", "88990011", MAN, "15:00", "Encerado", dur=60)
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("k1", "buscar_cliente", texto="Pedro"), U("k2", "ver_agenda", desde=HOY, hasta=MAN), U("k3", "clientes_para_reactivar", dias=30)),
         "function(b){var r=JSON.parse(window.__TR(b,'k1'));return {ok:true,content:[{type:'tool_use',id:'k4',name:'proponer_cita',input:{cliente_ref:r.clientes[0].ref,servicios:['Encerado'],dia:'" + MAN + "',hora:'08:00'}},{type:'tool_use',id:'k5',name:'preparar_whatsapp',input:{cliente_ref:r.clientes[0].ref,mensaje:'Hola'}}],stop:'tool_use',max:40,left:38,vuelta:2}}",
         R(T("Listo.")))
    chat(p)
    manda(p, "Buscá a Pedro y agendalo mañana a las 8")
    toca(p, '[data-f="ok"]')
    raw = "\n".join(p.evaluate("()=>window.__IARAW"))
    dig = "".join(ch for ch in raw if ch.isdigit())
    hall = [x for x in ("8812 3344", "88123344", "88990011", "8899 0011") if x in raw or x.replace(" ", "") in dig]
    b.ok("[K] el número escrito dentro del nombre del cliente NO sale hacia el Worker (va «(número)»), ni su WhatsApp", not hall and "Pedro (número)" in raw, hall)
    J = [w[2] for w in escrituras_citas(b, p) if "/jobs/" in w[1]]
    b.ok("[K] la cita se agenda igual con el nombre y el teléfono que tiene la app", J and J[0]["cli"] == "Pedro 8812 3344" and J[0]["tel"] == "88990011" and resultado(p, "k4") == "confirmado", J)
    b.ok("[K] sin errores", not p.errs and not mal(p), (p.errs, mal(p)))
    p.context.close()

    # ---------- L) alguien del equipo usa el asistente ----------
    d, u = demo()
    d["own/ayuda@correo-falso.cr"] = {"biz": "U1", "rol": "equipo", "name": "Detailing Demo"}
    p = abrir(b, d, {"uid": "U2", "email": "ayuda@correo-falso.cr"}, "prueba")
    b.ok("[L] la persona del equipo entra al negocio U1", p.evaluate("()=>BID==='U1'&&ROL==='equipo'"))
    cola(p, R(U("q1", "buscar_cliente", texto="Carlos")),
         "function(b){var r=JSON.parse(window.__TR(b,'q1'));return {ok:true,content:[{type:'tool_use',id:'q2',name:'proponer_cita',input:{cliente_ref:r.clientes[0].ref,servicios:['Encerado'],dia:'" + MAN + "',hora:'09:00'}},{type:'tool_use',id:'q3',name:'guardar_nota',input:{texto:'Carlos prefiere temprano'}}],stop:'tool_use',max:40,left:38,vuelta:2}}",
         R(T("Listo.")))
    chat(p)
    manda(p, "Agendá a Carlos mañana a las 9 y acordate de que prefiere temprano")
    toca(p, '[data-f="ok"]', 0)
    toca(p, '[data-f="ok"]', 0)
    J = [w for w in escrituras_citas(b, p) if "/jobs/" in w[1]]
    N = [w[2] for w in b.escrituras(p, "biz/U1") if w[1] == "biz/U1" and "iaNotas" in (w[2] or {})]
    b.ok("[L] la cita va al negocio (biz/U1) con el teléfono de Carlos que pone la app", J and J[0][1].startswith("biz/U1/jobs/") and J[0][2]["tel"] == "88112201" and resultado(p, "q2") == "confirmado", J)
    b.ok("[L] la nota va a biz/U1 (la ve también el dueño)", N and N[-1]["iaNotas"] == ["Carlos prefiere temprano"], N)
    b.ok("[L] la conversación se guarda bajo el negocio (citaly_ia_chat:U1) y sin errores", p.evaluate("()=>!!sessionStorage.getItem('citaly_ia_chat:U1')") and not p.errs and not mal(p), (p.errs, mal(p)))
    p.context.close()

    # ---------- M) negocio a domicilio ----------
    dm, um = demo(home=True, zones=[{"n": "Curridabat", "fee": 2000}])
    p = abrir(b, dm, um, "prueba")
    p.evaluate("()=>openJob(null,{})"); p.wait_for_timeout(250)
    p.evaluate("()=>{var c=document.getElementById('jC');c.value='Carlos';c.dispatchEvent(new Event('input',{bubbles:true}))}"); p.wait_for_timeout(100)
    p.evaluate("()=>{var L=[...document.querySelectorAll('#jCs button[data-k]')].filter(x=>/Carlos Jiménez/.test(x.textContent));L[0].click()}")
    p.evaluate("()=>{var c=document.querySelector('#jS .chip[data-n=\"Lavado completo\"]');if(c.getAttribute('aria-pressed')!=='true')c.click()}")
    p.evaluate("d=>{var e=document.getElementById('jD');e.value=d;e.dispatchEvent(new Event('change',{bubbles:true}))}", MAN)
    p.evaluate("()=>{var e=document.getElementById('jH');e.value='14:00';e.dispatchEvent(new Event('change',{bubbles:true}))}")
    p.evaluate("()=>document.getElementById('jSave').click()"); p.wait_for_timeout(700)
    J0 = [w[2] for w in escrituras_citas(b, p) if "/jobs/" in w[1]]
    p.context.close()
    p = abrir(b, dm, um, "prueba")
    cola(p, R(U("d1", "buscar_cliente", texto="Carlos"), U("d0", "ver_ajustes")),
         "function(b){var r=JSON.parse(window.__TR(b,'d1'));return {ok:true,content:[{type:'tool_use',id:'d2',name:'proponer_cita',input:{cliente_ref:r.clientes[0].ref,servicios:['Lavado completo'],dia:'" + MAN + "',hora:'14:00'}}],stop:'tool_use',max:40,left:38,vuelta:2}}",
         R(T("Listo.")))
    chat(p)
    manda(p, "Agendá a Carlos mañana a las 2, lavado completo, a domicilio")
    toca(p, '[data-f="ok"]')
    J1 = [w[2] for w in escrituras_citas(b, p) if "/jobs/" in w[1]]
    b.ok("[M] a domicilio: la cita del asistente es igual a «Nueva cita» (con la ubicación del cliente)", J0 and J1 and SIN(J1[0]) == SIN(J0[0]) and J1[0]["ubic"],
         [(k, J1[0].get(k), J0[0].get(k)) for k in set(J1[0]) | set(J0[0]) if k not in ("id", "at", "upd") and J1[0].get(k) != J0[0].get(k)] if J0 and J1 else (J0, J1))
    raw = "\n".join(p.evaluate("()=>window.__IARAW"))
    aj = json.loads(resultado(p, "d0") or "{}")
    b.ok("[M] ver_ajustes dice que atiende a domicilio y en qué zonas; la ubicación del cliente NO sale", aj.get("domicilio") is True and aj.get("zonas") == ["Curridabat"] and not [x for x in PRIVADO if x in raw] and J1[0]["ubic"] not in raw, aj)
    p.context.close()

    # ---------- N) «Responder a un cliente» ----------
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    chat(p)
    p.evaluate("()=>document.querySelector('#iaL [data-w=\"resp\"]').click()"); p.wait_for_timeout(100)
    b.ok("[N] en el chat vacío, «Responder a un cliente» deja «Respondele a este cliente: » en el campo, con el cursor al final, sin mandar nada",
         p.evaluate("()=>document.getElementById('iaT').value") == "Respondele a este cliente: " and p.evaluate("()=>document.activeElement.id") == "iaT" and p.evaluate("()=>window.__IAREQ.length") == 0)
    cola(p, R(T("Pegame lo que te escribió.")))
    manda(p, "Respondele a este cliente: ¿cuánto cuesta el pulido?")
    p.evaluate("()=>document.querySelector('#iaS [data-w=\"resp\"]').click()"); p.wait_for_timeout(100)
    b.ok("[N] con la conversación empezada también está como acceso rápido abajo (primero de la fila)", p.evaluate("()=>document.getElementById('iaT').value") == "Respondele a este cliente: "
         and p.evaluate("()=>document.querySelector('#iaS .chip').dataset.w") == "resp" and len(pedidos(p)) == 1)
    p.context.close()

    # ---------- O) horas fijas: lista vacía vuelve al «cada X» que tenía ----------
    do, uo = demo(fixed=["08:00", "10:00"], slot=60)
    p = abrir(b, do, uo, "prueba")
    p.evaluate("()=>openSet('res')"); p.wait_for_timeout(250)
    p.evaluate("()=>{var r=document.getElementById('rP');r.value='60';r.dispatchEvent(new Event('change',{bubbles:true}))}")
    p.evaluate("()=>document.getElementById('rS').click()"); p.wait_for_timeout(500)
    REF = [w[2] for w in b.escrituras(p, "biz/U1") if w[1] == "biz/U1" and w[0] == "update"][-1]
    p.context.close()
    p = abrir(b, do, uo, "prueba")
    cola(p, R(U("h1", "proponer_horas_fijas", horas=[])), R(T("Listo.")))
    chat(p)
    manda(p, "Quitá las horas fijas")
    t = ultima_ficha(p)
    b.ok("[O] la ficha dice la verdad: vuelve a «cada hora» (lo que tenía), no «cada 30 minutos»", "cada hora, como antes" in t and "30 minutos" not in t, t)
    toca(p, '[data-f="ok"]')
    W = [w[2] for w in b.escrituras(p, "biz/U1") if w[1] == "biz/U1" and w[0] == "update"][-1]
    b.ok("[O] …y guarda lo mismo que elegir «Cada hora» en Reglas de reserva (slot 60, sin horas fijas)", W == REF and W["slot"] == 60 and W["fixed"] == [], (W, REF))
    p.context.close()

    valida_worker(b, "arreglos")
