"""Asistente con IA: lo que encontró la segunda revisión (1 dic). P1 ya se arregló el 1 dic (el botón solo sale si la cita sigue en el estado que dejó la ficha); P2 sigue pendiente (menor). Pendiente = error conocido sin arreglar (correr.py no lo corre).
P1. «Avisarle por WhatsApp» de una ficha de estado ya guardada sigue saliendo aunque la cita haya cambiado después:
    se canceló (mensaje de «Rechazar»: «no vamos a poder atenderte»), luego el dueño la volvió a confirmar, y el botón
    sigue ahí con el mensaje de rechazo armado con la cita como está ahora. Debería salir solo si la cita sigue en el estado
    que dejó la ficha (Cancelada para «rej», Confirmada para «conf»).
P2. «Deshacer» de una cita del asistente borra la cita aunque el dueño ya le haya cambiado algo que no es día/hora/estado
    (precio, nota, servicios). Queda el «Deshacer» del aviso por 6 s, pero los cambios del dueño se van con ella.
    Debería salir solo si la cita sigue IGUAL a como se creó (p. ej. comparando `upd`)."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ia_ayuda import Banco, demo, abrir, chat, manda, toca, cola, escrituras_citas, R, T, U, HOY, MAN

NOABRE = "window.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a)e.preventDefault()},false);"
TK = "tk_" + "x" * 22


def db(p, ruta):
    return p.evaluate("r=>window.__DB[r]||null", ruta)


with Banco() as b:
    # ---------- P1 ----------
    d, u = demo()
    d["biz/U1/jobs/h3"]["tk"] = TK
    d["biz/U1/mine/" + TK] = {"date": HOY, "time": "15:00", "st": "activa", "upd": 1}
    p = abrir(b, d, u, "prueba", antes=NOABRE)
    cola(p, R(U("e1", "ver_agenda", desde=HOY, hasta=HOY)),
         "function(b){var r=JSON.parse(window.__TR(b,'e1'));var c=r.citas.filter(function(x){return x.cliente==='Laura Mora'})[0];return {ok:true,content:[{type:'tool_use',id:'e2',name:'proponer_estado_cita',input:{cita_id:c.id,estado:'Cancelada'}}],stop:'tool_use',max:40,left:38,vuelta:2}}",
         R(T("Listo, cancelada.")))
    chat(p)
    manda(p, "Rechazá la reserva de Laura de hoy")
    toca(p, '[data-f="ok"]')
    b.ok("[P1] cancelada por la ficha y sale «Avisarle por WhatsApp»", db(p, "biz/U1/jobs/h3")["st"] == "Cancelada" and p.evaluate("()=>!!document.querySelector('#iaL a[data-fw]')"))
    # el dueño se arrepiente y la vuelve a confirmar a mano (selector de la tarjeta = writeJob)
    p.evaluate("()=>{var j=jNow('h3'),d=Object.assign({},j);delete d._id;d.id='h3';d.st='Confirmada';return writeJob(d,j)}")
    p.wait_for_timeout(400)
    p.evaluate("()=>{closeSheet(true)}"); p.wait_for_timeout(400)
    p.evaluate("()=>iaOpen()"); p.wait_for_timeout(600)
    a = p.evaluate("()=>{var a=document.querySelector('#iaL a[data-fw]');return a?decodeURIComponent(a.getAttribute('href')):null}")
    b.ok("[P1] con la cita otra vez Confirmada, la ficha vieja NO ofrece mandarle el mensaje de rechazo",
         db(p, "biz/U1/jobs/h3")["st"] == "Confirmada" and not (a and "no vamos a poder atenderte" in a), a)
    p.context.close()

    # ---------- P2 ----------
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("c1", "proponer_cita", cliente_nombre="Ana Nueva", servicios=["Encerado"], dia=MAN, hora="10:00")), R(T("Agendada.")))
    chat(p)
    manda(p, "Agendá a Ana Nueva mañana a las 10, encerado")
    toca(p, '[data-f="ok"]')
    jid = [w[1].split("/")[-1] for w in escrituras_citas(b, p) if "/jobs/" in w[1] and (w[2] or {}).get("cli") == "Ana Nueva"][0]
    # el dueño le sube el precio y le pone una nota desde la agenda (sigue Confirmada, mismo día y hora, sin cobros)
    p.evaluate("id=>db.doc('biz/U1/jobs/'+id).update({sub:20000,total:20000,note:'Trae las llaves de repuesto',upd:Date.now()})", jid)
    p.wait_for_timeout(300)
    hay = p.evaluate("()=>!!document.querySelector('#iaL [data-f=\"undo\"]')")
    if hay:
        toca(p, '[data-f="undo"]')
    b.ok("[P2] la cita que el dueño ya editó no se borra con «Deshacer» de la ficha (o el botón ya no sale)",
         db(p, "biz/U1/jobs/" + jid) is not None, {"boton": hay, "cita": db(p, "biz/U1/jobs/" + jid)})
    p.context.close()
