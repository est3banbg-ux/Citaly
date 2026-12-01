"""Asistente con IA: lo que encontró la revisión aparte del 30 nov (antes pendiente_asistente_revision.py, casos A–E), ya arreglado.
A. Una ficha vieja NO se ejecuta sobre la cita como está ahora: al confirmar se compara con la foto de lo que mostró la ficha.
   - «Por confirmar → Confirmada» y el cliente la cancela desde «Mi cita» antes del Confirmar: no se revive ni ocupa bloques.
   - «Mover cita» y el cliente la movió (o la canceló) mientras tanto: no se mueve.
   - «Nueva cita» y cambió el precio del servicio mientras tanto: no se guarda con el precio viejo.
   La IA recibe «error: la cita cambió mientras tanto» (o el motivo) y la ficha dice «No se hizo».
B. «Deshacer» solo mientras la cita siga como se creó (Confirmada, mismo día y hora, sin cobros ni «Lista») y por 10 minutos;
   usa el camino de «Eliminar cita» (delJob + su «Deshacer» del aviso = restoreJob).
C. Dos fichas a la misma hora (1 cupo): una sola ficha se guarda a la vez; la segunda queda deshabilitada mientras tanto y, después,
   al confirmarla, se revisa contra la agenda nueva («no hay espacio»). Nunca dos citas encimadas.
D. La «Nota de la app» de un Deshacer va UNA vez (con el mensaje siguiente) y no se pierde si ese pedido falla.
E. Precio según vehículo: proponer_cita lleva «vehiculo»; sin él (y con servicios que cambian por vehículo) la IA tiene que preguntar;
   la ficha muestra el vehículo y el total sale IGUAL que en «Nueva cita» (extra del tipo o precio propio); la ficha del negocio
   publica los tipos. proponer_servicio sobre un servicio con precios propios por vehículo avisa que solo cambia el precio base.
Al final, todos los pedidos que mandó la app pasan por el validador del Worker real (valida_pedidos.mjs)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ia_ayuda import (valida_worker, Banco, demo, abrir, chat, manda, toca, cola, resultado, pedidos, mal, conversacion, escrituras_citas,
                      R, T, U, HOY, MAN, SERV, html_mal, esperar)

SIN = lambda w: {k: v for k, v in w.items() if k not in ("id", "at", "upd")}
PROP_LAURA = "function(b){var r=JSON.parse(window.__TR(b,'e1'));var c=r.citas.filter(function(x){return x.cliente==='Laura Mora'})[0];return {ok:true,content:[{type:'tool_use',id:'e2',name:'proponer_estado_cita',input:{cita_id:c.id,estado:'Confirmada'}}],stop:'tool_use',max:40,left:38,vuelta:2}}"


def mover_jose(dia, hora):
    return ("function(b){var r=JSON.parse(window.__TR(b,'m0'));var c=r.citas.filter(function(x){return x.cliente==='José Vargas'})[0];"
            "return {ok:true,content:[{type:'tool_use',id:'m1',name:'proponer_mover_cita',input:{cita_id:c.id,dia:'%s',hora:'%s'}}],stop:'tool_use',max:40,left:38,vuelta:2}}" % (dia, hora))


def db(p, ruta):
    return p.evaluate("r=>window.__DB[r]||null", ruta)


def fichas_ok(p):
    return p.evaluate("()=>[...document.querySelectorAll('#iaL [data-f=\"ok\"]')].map(function(b){return b.disabled})")


def nueva_cita(p, cli, svc, hora="10:00", veh=None):
    """Referencia: la misma cita hecha a mano en «Nueva cita»."""
    p.evaluate("()=>openJob(null,{})"); p.wait_for_timeout(250)
    p.evaluate("c=>{var e=document.getElementById('jC');e.value=c;e.dispatchEvent(new Event('input',{bubbles:true}))}", cli)
    if veh is not None:
        p.evaluate("v=>{var e=document.getElementById('jV');e.value=String(v);e.dispatchEvent(new Event('change',{bubbles:true}))}", veh)
    p.evaluate("s=>document.querySelector('#jS .chip[data-n=\"'+s+'\"]').click()", svc)
    p.evaluate("d=>{var e=document.getElementById('jD');e.value=d;e.dispatchEvent(new Event('change',{bubbles:true}))}", MAN)
    p.evaluate("h=>{var e=document.getElementById('jH');e.value=h;e.dispatchEvent(new Event('change',{bubbles:true}))}", hora)
    p.evaluate("()=>document.getElementById('jSave').click()"); p.wait_for_timeout(700)


with Banco() as b:
    # ---------- A) ficha «Cambiar estado» vieja: el cliente canceló después ----------
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("e1", "ver_agenda", desde=HOY, hasta=HOY)), PROP_LAURA, R(T("Uy, ya no se pudo.")))
    chat(p)
    manda(p, "Confirmá la cita de Laura de hoy")
    b.ok("[A] la ficha dice «Por confirmar → Confirmada»", "Por confirmar → Confirmada" in conversacion(p), conversacion(p)[-200:])
    p.evaluate("()=>db.doc('biz/U1/jobs/h3').update({st:'Cancelada',chg:'cancelada'})")  # el cliente la cancela desde «Mi cita»
    p.wait_for_timeout(300)
    n0 = len(escrituras_citas(b, p))
    toca(p, '[data-f="ok"]')
    W = escrituras_citas(b, p)[n0:]
    b.ok("[A] Confirmar NO revive la cita que el cliente canceló (ni escribe la cita ni ocupa bloques)", not W and db(p, "biz/U1/jobs/h3")["st"] == "Cancelada", W)
    b.ok("[A] la IA recibe «error: la cita cambió mientras tanto» y la ficha lo dice", resultado(p, "e2") == "error: la cita cambió mientras tanto" and "No se hizo: la cita cambió mientras tanto" in conversacion(p),
         (resultado(p, "e2"), conversacion(p)[-200:]))
    p.context.close()

    # ---------- A) ficha «Mover cita» vieja: el cliente la movió / la canceló ----------
    for que, cambio in (("la movió", "{date:'%s',time:'08:00',chg:'movida',st:'Por confirmar'}" % MAN), ("la canceló", "{st:'Cancelada',chg:'cancelada'}")):
        d, u = demo()
        p = abrir(b, d, u, "prueba")
        cola(p, R(U("m0", "ver_agenda", desde=HOY, hasta=MAN)), mover_jose(MAN, "16:00"), R(T("No se pudo.")))
        chat(p)
        manda(p, "Pasá lo de José a mañana a las 4")
        b.ok("[A] mover (%s): sale la ficha «Mover cita»" % que, "Mover cita" in conversacion(p) and "4:00 pm" in conversacion(p), conversacion(p)[-200:])
        antes = db(p, "biz/U1/jobs/h2")
        p.evaluate("()=>db.doc('biz/U1/jobs/h2').update(" + cambio + ")")
        p.wait_for_timeout(300)
        despues = db(p, "biz/U1/jobs/h2")
        n0 = len(escrituras_citas(b, p))
        toca(p, '[data-f="ok"]')
        W = escrituras_citas(b, p)[n0:]
        r = resultado(p, "m1") or ""
        b.ok("[A] mover: el cliente %s mientras tanto → no se mueve, no se escribe nada y la IA recibe «error: …»" % que,
             not W and db(p, "biz/U1/jobs/h2") == despues and despues != antes and r.startswith("error:") and "No se hizo" in conversacion(p), (W, r))
        p.context.close()

    # ---------- A) ficha «Nueva cita» vieja: cambió el precio del servicio ----------
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("c1", "proponer_cita", cliente_nombre="Ana Nueva", servicios=["Encerado"], dia=MAN, hora="10:00")), R(T("Ok.")))
    chat(p)
    manda(p, "Agendá a Ana Nueva mañana a las 10, encerado")
    b.ok("[A] nueva cita: la ficha muestra el total de ese momento (₡12 000)", "12" in p.evaluate("()=>document.querySelector('#iaL [data-fid]').innerText"))
    p.evaluate("()=>{var L=B.services.map(function(s){return Object.assign({},s,s.n==='Encerado'?{p:14000}:{})});return db.doc('biz/U1').update({services:L})}")
    p.wait_for_timeout(300)
    toca(p, '[data-f="ok"]')
    b.ok("[A] nueva cita: el precio cambió entre la ficha y el Confirmar → no se guarda (ni con el precio viejo ni con el nuevo)",
         not escrituras_citas(b, p) and resultado(p, "c1") == "error: la cita cambió mientras tanto", (escrituras_citas(b, p), resultado(p, "c1")))
    p.context.close()

    # ---------- B) Deshacer: solo si la cita sigue como se creó ----------
    for que, cambio in (("se marcó «Lista» y se cobró", "{st:'Lista',pays:[{m:'SINPE',a:12000,t:Date.now()}],doneAt:Date.now()}"),
                        ("se movió a otra hora", "{time:'13:00'}"),
                        ("se le registró un adelanto", "{pays:[{m:'SINPE',a:5000,t:Date.now()}]}")):
        d, u = demo()
        p = abrir(b, d, u, "prueba")
        cola(p, R(U("c1", "proponer_cita", cliente_nombre="Ana Nueva", servicios=["Encerado"], dia=MAN, hora="10:00")), R(T("Agendada.")))
        chat(p)
        manda(p, "Agendá a Ana Nueva mañana a las 10, encerado")
        toca(p, '[data-f="ok"]')
        jid = [w[1].split("/")[-1] for w in escrituras_citas(b, p) if "/jobs/" in w[1] and (w[2] or {}).get("cli") == "Ana Nueva"]
        b.ok("[B] (%s) la cita del asistente se agendó y sale «Deshacer»" % que, len(jid) == 1 and p.evaluate("()=>!!document.querySelector('#iaL [data-f=\"undo\"]')"), jid)
        p.evaluate("([id,c])=>db.doc('biz/U1/jobs/'+id).update(eval('('+c+')'))", [jid[0], cambio])
        p.wait_for_timeout(300)
        n0 = len(b.escrituras(p, "biz/U1/"))
        toca(p, '[data-f="undo"]')
        W = b.escrituras(p, "biz/U1/")[n0:]
        b.ok("[B] (%s): «Deshacer» NO borra la cita (ni sus bloques), avisa y el botón desaparece" % que,
             not W and db(p, "biz/U1/jobs/" + jid[0]) and not p.evaluate("()=>!!document.querySelector('#iaL [data-f=\"undo\"]')") and "ya cambió" in p.evaluate("()=>document.getElementById('toast').textContent"),
             (W, p.evaluate("()=>document.getElementById('toast').textContent")))
        p.context.close()

    # ---------- B) Deshacer como «Eliminar cita» (con su «Deshacer» del aviso) y D) la nota va una vez ----------
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("c1", "proponer_cita", cliente_nombre="Ana Nueva", servicios=["Encerado"], dia=MAN, hora="10:00")), R(T("Agendada.")),
         "red", R(T("Hola.")), R(T("Dale.")))
    chat(p)
    manda(p, "Agendá a Ana Nueva mañana a las 10, encerado")
    toca(p, '[data-f="ok"]')
    jid = [w[1].split("/")[-1] for w in escrituras_citas(b, p) if "/jobs/" in w[1] and (w[2] or {}).get("cli") == "Ana Nueva"][0]
    slots = sorted(w[1] for w in escrituras_citas(b, p) if "/slots/" in w[1])
    n0 = len(b.escrituras(p, "biz/U1/"))
    toca(p, '[data-f="undo"]')
    W = b.escrituras(p, "biz/U1/")[n0:]
    b.ok("[B] «Deshacer» recién agendada: borra la cita y sus bloques, igual que «Eliminar cita» (delJob)",
         sorted(w[1] for w in W if w[0] == "delete") == sorted(["biz/U1/jobs/" + jid] + slots) and "Deshecha" in conversacion(p), (W, slots))
    t = p.evaluate("()=>{var e=document.getElementById('toast');return [e.textContent,!!e.querySelector('.ub'),e.classList.contains('on')]}")
    b.ok("[B] …y deja el aviso «Cita eliminada» con su «Deshacer» (6 s), como al eliminar una cita a mano", t[0].startswith("Cita eliminada") and t[1] and t[2], t)
    # D) la nota del Deshacer: el primer pedido falla (sin conexión) → la nota sigue para el reintento; después va UNA vez
    manda(p, "Hola")
    b.ok("[D] pedido que falla: «Sin conexión»", "Sin conexión" in conversacion(p))
    toca(p, '[data-r="send"]')
    rq = pedidos(p)
    b.ok("[D] el reintento lleva la «Nota de la app» del Deshacer (no se perdió con la falla)", "Nota de la app" in json.dumps(rq[-1]["messages"][-1], ensure_ascii=False), rq[-1]["messages"][-1])
    manda(p, "Otra cosa")
    rq = pedidos(p)
    b.ok("[D] el mensaje siguiente ya NO la lleva (va una sola vez)", "Nota de la app" not in json.dumps(rq[-1]["messages"][-1], ensure_ascii=False), rq[-1]["messages"][-1])
    b.ok("[D] la nota aparece una sola vez en todo lo que se mandó", json.dumps(rq[-1]["messages"], ensure_ascii=False).count("Nota de la app") == 1)
    p.context.close()

    # B) el «Deshacer» del aviso recupera la cita (restoreJob) y la ficha vuelve a «Agendada»
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("c1", "proponer_cita", cliente_nombre="Ana Nueva", servicios=["Encerado"], dia=MAN, hora="10:00")), R(T("Agendada.")), R(T("Ok.")))
    chat(p)
    manda(p, "Agendá a Ana Nueva mañana a las 10, encerado")
    toca(p, '[data-f="ok"]')
    jid = [w[1].split("/")[-1] for w in escrituras_citas(b, p) if "/jobs/" in w[1] and (w[2] or {}).get("cli") == "Ana Nueva"][0]
    toca(p, '[data-f="undo"]')
    p.evaluate("()=>document.querySelector('#toast .ub').click()"); p.wait_for_timeout(600)
    j = db(p, "biz/U1/jobs/" + jid)
    b.ok("[B] el «Deshacer» del aviso vuelve a poner la cita (restoreJob) y la ficha dice «Agendada» otra vez", j and j["cli"] == "Ana Nueva" and j["time"] == "10:00"
         and "Agendada" in conversacion(p) and "Deshecha" not in conversacion(p), (j, conversacion(p)[-150:]))
    manda(p, "Gracias")
    b.ok("[D] recuperada antes de mandar nada: la nota del Deshacer ya no va", "Nota de la app" not in json.dumps(pedidos(p)[-1], ensure_ascii=False))
    p.context.close()

    # B) pasados 10 minutos el «Deshacer» ya no sale
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("c1", "proponer_cita", cliente_nombre="Ana Nueva", servicios=["Encerado"], dia=MAN, hora="10:00")), R(T("Agendada.")))
    chat(p)
    manda(p, "Agendá a Ana Nueva mañana a las 10, encerado")
    toca(p, '[data-f="ok"]')
    p.evaluate("()=>{IA._estado().v.forEach(function(x){if(x.k==='f')x.ut=Date.now()-11*60e3});closeSheet(true)}"); p.wait_for_timeout(400)
    p.evaluate("()=>iaOpen()"); p.wait_for_timeout(500)
    b.ok("[B] más de 10 minutos después, la ficha ya no ofrece «Deshacer»", "Agendada" in conversacion(p) and not p.evaluate("()=>!!document.querySelector('#iaL [data-f=\"undo\"]')"))
    p.context.close()

    # ---------- C) dos fichas a la misma hora, Confirmar seguido ----------
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("x1", "proponer_cita", cliente_nombre="Ana Uno", servicios=["Encerado"], dia=MAN, hora="10:00"),
              U("x2", "proponer_cita", cliente_nombre="Luis Dos", servicios=["Encerado"], dia=MAN, hora="10:00")), R(T("Listo.")))
    chat(p)
    manda(p, "Agendá a Ana Uno y a Luis Dos mañana a las 10, encerado")
    b.ok("[C] salen dos fichas (cada una cabe sola)", fichas_ok(p) == [False, False], fichas_ok(p))
    dis = p.evaluate("()=>{document.querySelectorAll('#iaL [data-f=\"ok\"]')[0].click();var L=[...document.querySelectorAll('#iaL [data-f]')].filter(function(e){return e.closest('[data-fid]')});"
                     "var r=L.map(function(e){return e.disabled});var o=document.querySelectorAll('#iaL [data-f=\"ok\"]');if(o.length)o[o.length-1].click();return r}")
    b.ok("[C] mientras se guarda la primera, TODOS los botones de la otra ficha quedan deshabilitados", dis and all(dis), dis)
    p.wait_for_timeout(1200)
    J = {w[1] for w in escrituras_citas(b, p) if "/jobs/" in w[1] and (w[2] or {}).get("date") == MAN and (w[2] or {}).get("time") == "10:00"}
    b.ok("[C] tocar Confirmar en las dos seguido guarda UNA sola cita", len(J) == 1, J)
    b.ok("[C] la segunda ficha sigue esperando (no se perdió el toque en silencio: se puede confirmar o cancelar)", fichas_ok(p) == [False], fichas_ok(p))
    toca(p, '[data-f="ok"]')
    J = {w[1] for w in escrituras_citas(b, p) if "/jobs/" in w[1] and (w[2] or {}).get("date") == MAN and (w[2] or {}).get("time") == "10:00"}
    r2 = resultado(p, "x2") or ""
    b.ok("[C] al confirmarla después, se revisa contra la agenda nueva: «no hay espacio» y sigue habiendo una sola cita", len(J) == 1 and r2.startswith("error:") and "espacio" in r2 and resultado(p, "x1") == "confirmado", (J, r2))
    b.ok("[C] sin errores y pedidos válidos", not p.errs and not mal(p) and not html_mal(p), (p.errs, mal(p)))
    p.context.close()

    # ---------- E) precio según vehículo ----------
    sv = [dict(SERV[0], vx=True, vp=[{"n": "SUV", "p": 22000}]), dict(SERV[1]), dict(SERV[3], vx=True)]
    VEH = dict(mods={"vehiculo": True}, veh=[{"n": "Sedán", "x": 0}, {"n": "SUV", "x": 5000}], services=sv)
    d, u = demo(**VEH)
    p = abrir(b, d, u, "prueba")
    nueva_cita(p, "Pedro Mora", "Encerado", veh=1)
    REF = [w[2] for w in escrituras_citas(b, p) if "/jobs/" in w[1]]
    b.ok("[E] referencia: «Nueva cita» a mano con SUV y Encerado da ₡17 000 y veh «SUV»", len(REF) == 1 and REF[0]["total"] == 17000 and REF[0]["veh"] == "SUV", REF)
    p.context.close()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("v1", "proponer_cita", cliente_nombre="Pedro Mora", servicios=["Encerado"], dia=MAN, hora="10:00"),
              U("v2", "proponer_cita", cliente_nombre="Pedro Mora", servicios=["Encerado"], dia=MAN, hora="10:00", vehiculo="Bus")), R(T("¿Qué carro es?")),
         R(U("v3", "proponer_cita", cliente_nombre="Pedro Mora", servicios=["Encerado"], dia=MAN, hora="10:00", vehiculo="suv")), R(T("Listo.")))
    chat(p)
    manda(p, "Agendá a Pedro mañana a las 10, encerado")
    r1, r2 = resultado(p, "v1") or "", resultado(p, "v2") or ""
    b.ok("[E] sin vehículo (y el encerado cambia por vehículo): «error: preguntá el tipo de vehículo (opciones: Sedán, SUV)» y sin ficha",
         r1 == "error: preguntá el tipo de vehículo (opciones: Sedán, SUV)" and not p.evaluate("()=>!!document.querySelector('#iaL [data-f=\"ok\"]')"), r1)
    b.ok("[E] un tipo que no existe: «error: …» con las opciones", r2.startswith("error: no hay un tipo de vehículo «Bus»") and "Sedán, SUV" in r2, r2)
    ficha = json.loads(p.evaluate("()=>JSON.stringify(window.__IAREQ[0].ctx)"))["ficha"]
    b.ok("[E] la ficha del negocio publica los tipos de vehículo (con su extra) y marca con * los servicios que cambian", "Tipos de vehículo" in ficha and "SUV (+₡5000)" in ficha and "Encerado*" in ficha and "Pulido de focos ·" in ficha, ficha)
    manda(p, "Es una SUV")
    t = p.evaluate("()=>{var L=document.querySelectorAll('#iaL [data-fid]');return L[L.length-1].innerText}")
    b.ok("[E] con vehiculo «suv»: la ficha dice «Vehículo SUV» y el total con el extra (₡17 000)", "Vehículo" in t and "SUV" in t and "17" in t and "000" in t, t)
    toca(p, '[data-f="ok"]')
    W = [w[2] for w in escrituras_citas(b, p) if "/jobs/" in w[1]]
    b.ok("[E] Confirmar escribe lo mismo que «Nueva cita» con SUV (veh, lines, sub y total)", len(W) == 1 and SIN(W[0]) == SIN(REF[0]),
         [(k, W[0].get(k), REF[0].get(k)) for k in set(W[0]) | set(REF[0]) if k not in ("id", "at", "upd") and W[0].get(k) != REF[0].get(k)] if W else W)
    cola(p, R(U("v4", "proponer_cita", cliente_nombre="Rosa Vega", servicios=["Lavado completo"], dia=MAN, hora="14:00", vehiculo="SUV"),
              U("v5", "proponer_cita", cliente_nombre="Rosa Vega", servicios=["Pulido de focos"], dia=MAN, hora="07:00")), R(T("Listo.")))
    manda(p, "Y a Rosa: lavado completo de su SUV a las 2, y pulido de focos a las 7")
    t = p.evaluate("()=>[...document.querySelectorAll('#iaL [data-fid]')].slice(-2).map(function(e){return e.innerText})")
    b.ok("[E] precio propio por vehículo (Lavado completo SUV = ₡22 000), igual que «Nueva cita» (C.vprice)", "22" in t[0] and "SUV" in t[0], t[0])
    b.ok("[E] un servicio que NO cambia por vehículo no obliga a preguntar: sale con el primer tipo, como «Nueva cita»", "Sedán" in t[1] and "18" in t[1], t[1])
    p.context.close()

    # E) proponer_servicio sobre un servicio con precios propios por vehículo
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("s1", "proponer_servicio", servicio="Lavado completo", precio=16000)), R(T("Ok.")))
    chat(p)
    manda(p, "Subí el lavado completo a 16 mil")
    t = p.evaluate("()=>document.querySelector('#iaL [data-fid]').innerText")
    b.ok("[E] cambiar el precio de un servicio con precios propios por vehículo: la ficha avisa que esos no cambian, solo el base", "Ojo:" in t and "precios propios por vehículo" in t and "solo el precio base" in t, t)
    toca(p, '[data-f="ok"]')
    w = [x for x in b.escrituras(p, "biz/U1") if x[1] == "biz/U1" and "services" in (x[2] or {})]
    s = [x for x in w[-1][2]["services"] if x["n"] == "Lavado completo"][0] if w else {}
    b.ok("[E] …y guarda el precio base nuevo sin tocar el precio propio de la SUV", s.get("p") == 16000 and s.get("vp") == [{"n": "SUV", "p": 22000}], s)
    b.ok("[E] sin errores", not p.errs and not mal(p) and not html_mal(p), (p.errs, mal(p)))
    p.context.close()

    valida_worker(b, "revisión")
