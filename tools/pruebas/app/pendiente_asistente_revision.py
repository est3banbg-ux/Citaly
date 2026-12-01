"""PENDIENTE (revisión independiente del 30 nov, rama asistente-ia): errores del asistente que todavía NO están arreglados.
Cada revisión de abajo FALLA hoy y tiene que pasar cuando se arregle (ahí se renombra a prueba_*.py).
A. Ficha «Cambiar estado» vieja: el cliente canceló la cita después de que salió la ficha («Por confirmar → Confirmada»);
   al tocar Confirmar la app re-valida contra la cita ACTUAL y la reactiva (Cancelada → Confirmada) sin que el dueño lo vea.
B. «Deshacer» de una cita del asistente la borra aunque después se haya marcado «Lista» y cobrado (sin preguntar ni poder recuperarla).
C. Dos fichas de cita a la misma hora (1 cupo): tocar Confirmar en las dos seguido escribe las dos (citas encimadas).
D. Después de un «Deshacer», la «Nota de la app» se repite en TODOS los mensajes siguientes (S.nota nunca se limpia).
E. Con «precio según vehículo», proponer_cita no tiene vehículo: el total sale del primer tipo (B.veh[0]) y la ficha no lo muestra."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ia_ayuda import Banco, demo, abrir, chat, manda, toca, cola, resultado, pedidos, conversacion, escrituras_citas, R, T, U, HOY, MAN, SERV

with Banco() as b:
    # ---------- A) ficha de estado vieja ----------
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("e1", "ver_agenda", desde=HOY, hasta=HOY)),
         "function(b){var r=JSON.parse(window.__TR(b,'e1'));var c=r.citas.filter(function(x){return x.cliente==='Laura Mora'})[0];return {ok:true,content:[{type:'tool_use',id:'e2',name:'proponer_estado_cita',input:{cita_id:c.id,estado:'Confirmada'}}],stop:'tool_use',max:40,left:38,vuelta:2}}",
         R(T("Listo.")))
    chat(p)
    manda(p, "Confirmá la cita de Laura de hoy")
    b.ok("[A] la ficha dice «Por confirmar → Confirmada»", "Por confirmar → Confirmada" in conversacion(p), conversacion(p)[-200:])
    p.evaluate("()=>db.doc('biz/U1/jobs/h3').update({st:'Cancelada'})")  # el cliente la cancela desde «Mi cita»
    p.wait_for_timeout(300)
    n0 = len(escrituras_citas(b, p))
    toca(p, '[data-f="ok"]')
    W = [w for w in escrituras_citas(b, p)[n0:] if w[1] == "biz/U1/jobs/h3"]
    b.ok("[A] PENDIENTE: una cita que el cliente canceló después de la ficha NO se reactiva al confirmar una ficha que decía «Por confirmar»",
         not any((w[2] or {}).get("st") == "Confirmada" for w in W), W)
    p.context.close()

    # ---------- B) Deshacer después de cobrarla ----------
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("c1", "proponer_cita", cliente_nombre="Ana Nueva", servicios=["Encerado"], dia=MAN, hora="10:00")), R(T("Agendada.")),
         R(T("Hola.")), R(T("Chau.")))
    chat(p)
    manda(p, "Agendá a Ana Nueva mañana a las 10, encerado")
    toca(p, '[data-f="ok"]')
    jid = [w[1].split("/")[-1] for w in escrituras_citas(b, p) if "/jobs/" in w[1] and (w[2] or {}).get("cli") == "Ana Nueva"]
    b.ok("[B] la cita del asistente se agendó", len(jid) == 1, jid)
    p.evaluate("id=>db.doc('biz/U1/jobs/'+id).update({st:'Lista',pays:[{m:'SINPE',a:12000,t:Date.now()}],doneAt:Date.now()})", jid[0])
    p.wait_for_timeout(300)
    n0 = len(b.escrituras(p, "biz/U1/jobs/"))
    toca(p, '[data-f="undo"]')
    borro = [w for w in b.escrituras(p, "biz/U1/jobs/")[n0:] if w[0] == "delete"]
    b.ok("[B] PENDIENTE: «Deshacer» NO borra una cita que ya se marcó «Lista» y se cobró", not borro, borro)

    # ---------- D) la nota del Deshacer se repite ----------
    manda(p, "Hola")
    manda(p, "Otra cosa")
    rq = pedidos(p)
    ult = json.dumps(rq[-1]["messages"][-1], ensure_ascii=False)
    b.ok("[D] PENDIENTE: la «Nota de la app» del Deshacer va UNA vez, no en cada mensaje siguiente", "Nota de la app" not in ult, ult[:300])
    p.context.close()

    # ---------- C) dos fichas a la misma hora, Confirmar seguido ----------
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("x1", "proponer_cita", cliente_nombre="Ana Uno", servicios=["Encerado"], dia=MAN, hora="10:00"),
              U("x2", "proponer_cita", cliente_nombre="Luis Dos", servicios=["Encerado"], dia=MAN, hora="10:00")), R(T("Listo.")))
    chat(p)
    manda(p, "Agendá a Ana Uno y a Luis Dos mañana a las 10, encerado")
    b.ok("[C] salen dos fichas (cada una cabe sola)", p.evaluate("()=>document.querySelectorAll('#iaL [data-f=\"ok\"]').length") == 2)
    p.evaluate("()=>{document.querySelectorAll('#iaL [data-f=\"ok\"]')[0].click();var L=document.querySelectorAll('#iaL [data-f=\"ok\"]');if(L.length)L[L.length-1].click()}")
    p.wait_for_timeout(1200)
    J = [w for w in escrituras_citas(b, p) if "/jobs/" in w[1] and (w[2] or {}).get("date") == MAN and (w[2] or {}).get("time") == "10:00"]
    b.ok("[C] PENDIENTE: con 1 cupo, tocar Confirmar en las dos seguido NO deja dos citas encimadas", len({w[1] for w in J}) <= 1, [(w[1], w[2].get("cli")) for w in J])
    p.context.close()

    # ---------- E) precio según vehículo: la IA no puede elegirlo y la ficha no lo dice ----------
    sv = [dict(SERV[0], vx=True), dict(SERV[3], vx=True)]
    d, u = demo(mods={"vehiculo": True}, veh=[{"n": "Sedán", "x": 0}, {"n": "SUV", "x": 5000}], services=sv)
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("v1", "proponer_cita", cliente_nombre="Pedro Mora", servicios=["Encerado"], dia=MAN, hora="10:00")), R(T("Listo.")))
    chat(p)
    manda(p, "Agendá a Pedro mañana a las 10, encerado de su SUV")
    t = p.evaluate("()=>{var f=document.querySelector('#iaL [data-fid]');return f?f.innerText:''}")
    b.ok("[E] sale la ficha con el total del primer tipo (Sedán: ₡12 000)", "12" in t, t)
    b.ok("[E] PENDIENTE: con «precio según vehículo», la ficha dice para qué vehículo es el total (hoy usa el primero, Sedán, sin mostrarlo)", "Sedán" in t or "SUV" in t or "Vehículo" in t, t)
    p.context.close()
