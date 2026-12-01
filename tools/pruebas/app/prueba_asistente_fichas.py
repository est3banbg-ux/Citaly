"""Asistente con IA: las fichas de proponer. Solo al tocar Confirmar se ejecuta, por el MISMO camino que el botón de siempre.
5. proponer_horas_fijas → queda guardado igual que desde la hoja «Reglas de reserva»; lista vacía vuelve a «cada 30 minutos».
6. proponer_servicio (cambiar precio = igual que «Servicios y precios»; nuevo con el ícono del rubro; tope del plan),
   proponer_mover_cita, proponer_estado_cita (igual que el selector de la tarjeta; «Lista» se rechaza) y guardar_nota (biz.iaNotas,
   vuelve en ctx.notas, se borra en el ajuste; sin teléfonos).
- Datos inválidos de la IA (servicio que no existe, hora fuera de horario, cita que no existe): NO sale ficha y la IA recibe «error: …».
- «Elegir con quién»: la cita propuesta con «quien» queda igual que elegir esa persona a mano en «Nueva cita» (mismo cupo).
- Conversación recargada: la ficha vieja ya no se puede confirmar y el pedido siguiente sigue cumpliendo las reglas del Worker."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ia_ayuda import valida_worker, Banco, demo, abrir, chat, manda, toca, cola, resultado, pedidos, mal, conversacion, escrituras_citas, R, T, U, HOY, MAN, html_mal, esperar, SERV

def ult_biz(b, p, op=None):
    w = [x for x in b.escrituras(p, "biz/U1") if x[1] == "biz/U1" and (op is None or x[0] == op)]
    return w[-1][2] if w else None

def sin_ficha(p):
    return p.evaluate("()=>!document.querySelector('#iaL [data-f=\"ok\"]')")

with Banco() as b:
    # ---------- 5) horas fijas: referencia desde la hoja «Reglas de reserva» ----------
    d, u = demo()
    p = abrir(b, d, u, "prueba")
    p.evaluate("()=>openSet('res')"); p.wait_for_timeout(250)
    p.evaluate("()=>{var r=document.getElementById('rP');r.value='fix';r.dispatchEvent(new Event('change',{bubbles:true}));var f=document.getElementById('rF');f.value='7:00, 9:00, 11:00, 1:00 pm'}")
    p.evaluate("()=>document.getElementById('rS').click()"); p.wait_for_timeout(500)
    REF_FIX = ult_biz(b, p, "update")
    p.evaluate("()=>openSet('res')"); p.wait_for_timeout(250)
    p.evaluate("()=>{var r=document.getElementById('rP');r.value='30';r.dispatchEvent(new Event('change',{bubbles:true}))}")
    p.evaluate("()=>document.getElementById('rS').click()"); p.wait_for_timeout(500)
    REF_30 = ult_biz(b, p, "update")
    b.ok("[5] referencia: la hoja guardó horas fijas y después cada 30 minutos", REF_FIX and REF_FIX["fixed"] == ["07:00", "09:00", "11:00", "13:00"] and REF_30 and REF_30["fixed"] == [] and REF_30["slot"] == 30, (REF_FIX, REF_30))
    p.context.close()

    p = abrir(b, d, u, "prueba")
    cola(p, R(T("Hoy tus clientes pueden reservar cada 30 minutos. Te lo dejo en horas fijas:"), U("h1", "proponer_horas_fijas", horas=["13:00", "07:00", "09:00", "11:00", "09:00"])), R(T("Listo.")),
         R(U("h2", "proponer_horas_fijas", horas=[])), R(T("Listo, cada 30 minutos.")),
         R(U("h3", "proponer_horas_fijas", horas=["07:00", "25:00"]), U("h4", "proponer_horas_fijas", horas=["06:00", "19:00"])), R(T("Perdón.")))
    chat(p)
    manda(p, "Que solo me agenden a las 7, 9, 11 y 1")
    t = conversacion(p)
    b.ok("[5] ficha «Cambiar Reglas de reserva» con las horas en orden y sin repetir", "Cambiar Reglas de reserva" in t and all(x in t for x in ("7:00 am", "9:00 am", "11:00 am", "1:00 pm")) and t.count("9:00 am") == 1 and "Abrir el ajuste" in t, t[-400:])
    b.ok("[5] antes de Confirmar no se guardó nada", ult_biz(b, p, "update") is None)
    toca(p, '[data-f="ok"]')
    W = ult_biz(b, p, "update")
    b.ok("[5] Confirmar guarda EXACTAMENTE lo mismo que la hoja «Reglas de reserva»", W == REF_FIX, (W, REF_FIX))
    pub = [x for x in b.escrituras(p, "pub/detailing-demo") if x[1] == "pub/detailing-demo"]
    b.ok("[5] …y la página de reservas recibe las horas fijas (pub)", pub and pub[-1][2]["fixed"] == ["07:00", "09:00", "11:00", "13:00"])
    b.ok("[5] la IA recibe «confirmado» y la ficha dice «Cambio guardado»", resultado(p, "h1") == "confirmado" and "Cambio guardado" in conversacion(p))
    manda(p, "Mejor como antes")
    b.ok("[5] lista vacía: la ficha dice que vuelve a cada 30 minutos", "cada 30 minutos" in conversacion(p))
    toca(p, '[data-f="ok"]')
    W = ult_biz(b, p, "update")
    b.ok("[5] …y guarda lo mismo que elegir «Cada 30 minutos» en la hoja", W == REF_30, (W, REF_30))
    manda(p, "Poneme a las 25 y a las 6 de la mañana")
    r3, r4 = resultado(p, "h3") or "", resultado(p, "h4") or ""
    b.ok("[5] horas mal escritas o fuera del horario: sin ficha y la IA recibe «error: …»", r3.startswith("error:") and r4.startswith("error:") and "fuera del horario" in r4 and sin_ficha(p), (r3, r4))
    b.ok("[5] pedidos válidos y sin errores", not mal(p) and not p.errs and not html_mal(p), (mal(p), p.errs))
    p.context.close()

    # ---------- 6) proponer_servicio: referencia desde «Servicios y precios» ----------
    p = abrir(b, d, u, "prueba")
    p.evaluate("()=>openSet('svc')"); p.wait_for_timeout(250)
    p.evaluate("()=>{var e=[...document.querySelectorAll('#sv input[data-k=\"n\"]')].filter(x=>x.value==='Encerado')[0];var i=e.dataset.i;var pr=document.querySelector('#sv input[data-k=\"p\"][data-i=\"'+i+'\"]');pr.value='13000';pr.dispatchEvent(new Event('input',{bubbles:true}))}")
    p.evaluate("()=>document.getElementById('svS').click()"); p.wait_for_timeout(500)
    REF_SV = ult_biz(b, p, "update")
    p.context.close()
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("s1", "proponer_servicio", servicio="encerado", precio=13000)), R(T("Listo.")),
         R(U("s2", "proponer_servicio", servicio="Lavado de motor", precio=9000, minutos=50)), R(T("Listo.")),
         R(U("s3", "proponer_servicio", servicio="Tapizado", minutos=60), U("s4", "proponer_servicio", servicio="Encerado", precio=13000)), R(T("Ok.")))
    chat(p)
    manda(p, "Subí el encerado a 13 mil")
    t = conversacion(p)
    b.ok("[6] servicio: ficha «Cambiar servicio» con el precio de antes y el nuevo", "Cambiar servicio" in t and "Encerado" in t and "→" in t, t[-300:])
    toca(p, '[data-f="ok"]')
    W = ult_biz(b, p, "update")
    b.ok("[6] servicio: Confirmar guarda lo mismo que «Servicios y precios»", W == REF_SV, (W, REF_SV))
    manda(p, "Agregá lavado de motor a 9 mil, 50 minutos")
    toca(p, '[data-f="ok"]')
    W = ult_biz(b, p, "update")
    nuevo = [s for s in (W or {}).get("services", []) if s["n"] == "Lavado de motor"]
    b.ok("[6] servicio nuevo: se agrega con su precio, la duración más cercana de la lista (45 min) y el ícono del rubro (no un emoji)",
         len(W["services"]) == 5 and nuevo and nuevo[0]["p"] == 9000 and nuevo[0]["d"] == 45 and nuevo[0]["ic"] == "img:pulidora", W)
    manda(p, "Agregá tapizado")
    b.ok("[6] servicio nuevo sin precio, o sin cambios: «error: …» y sin ficha", (resultado(p, "s3") or "").startswith("error: falta el precio") and (resultado(p, "s4") or "").startswith("error:") and sin_ficha(p), (resultado(p, "s3"), resultado(p, "s4")))
    p.context.close()
    d10, u10 = demo(services=[dict(SERV[0], id="x%d" % i, n="Servicio %d" % i) for i in range(10)])
    p = abrir(b, d10, u10, "arranque")
    cola(p, R(U("s5", "proponer_servicio", servicio="Uno más", precio=1000)), R(T("Tu plan no deja.")))
    chat(p)
    manda(p, "Agregá uno más")
    b.ok("[6] Arranque con 10 servicios: «error: el plan Arranque permite 10 servicios» y sin ficha", "permite 10" in (resultado(p, "s5") or "") and sin_ficha(p), resultado(p, "s5"))
    p.context.close()

    # ---------- 6) estado de una cita: referencia con «Confirmar» de la tarjeta (Laura es una reserva de la página por confirmar) ----------
    NOABRE = "window.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a)e.preventDefault()},false);"
    p = abrir(b, d, u, "prueba", antes=NOABRE)
    REF_WA = p.evaluate("()=>document.querySelector('#dayList [data-cf=\"h3\"]').getAttribute('href')")
    p.evaluate("()=>document.querySelector('#dayList [data-cf=\"h3\"]').click()"); p.wait_for_timeout(800)
    REF_ST = [w for w in escrituras_citas(b, p)]
    p.context.close()
    p = abrir(b, d, u, "prueba", antes=NOABRE)
    cola(p, R(U("e1", "ver_agenda", desde=HOY, hasta=HOY)),
         "function(b){var r=JSON.parse(window.__TR(b,'e1'));var c=r.citas.filter(function(x){return x.cliente==='Laura Mora'})[0];window.__IDL=c.id;window.__IDJ=r.citas.filter(function(x){return x.cliente==='José Vargas'})[0].id;return {ok:true,content:[{type:'tool_use',id:'e2',name:'proponer_estado_cita',input:{cita_id:c.id,estado:'Confirmada'}},{type:'tool_use',id:'e3',name:'proponer_estado_cita',input:{cita_id:c.id,estado:'Lista'}},{type:'tool_use',id:'e4',name:'proponer_estado_cita',input:{cita_id:'a99',estado:'Cancelada'}}],stop:'tool_use',max:40,left:38,vuelta:2}}",
         R(T("Listo, confirmada.")))
    chat(p)
    manda(p, "Confirmá la cita de Laura de hoy")
    t = conversacion(p)
    b.ok("[6] estado: una sola ficha (la de «Lista» y la de una cita que no existe no salen)", t.count("Cambiar estado") == 1 and "Por confirmar → Confirmada" in t, t[-300:])
    toca(p, '[data-f="ok"]')
    b.ok("[6] estado «Lista» → «error: …» (eso lo marca el dueño); cita que no existe → «error: …»", "Lista" in (resultado(p, "e3") or "") and (resultado(p, "e3") or "").startswith("error:") and (resultado(p, "e4") or "").startswith("error: no encuentro esa cita"),
         (resultado(p, "e3"), resultado(p, "e4")))
    W = escrituras_citas(b, p)
    sa = lambda L: [(x[0], x[1], {k: v for k, v in x[2].items() if not ("/slots/" in x[1] and k == "at")}) for x in L]
    b.ok("[6] estado: Confirmar escribe lo mismo que «Confirmar» de la tarjeta (solo el estado: las horas ya estaban apartadas)", sa(W) == sa(REF_ST) and W and W[0][2] == {"st": "Confirmada"}, [(x, y) for x, y in zip(W, REF_ST) if x != y] or (len(W), len(REF_ST), W[:2]))
    b.ok("[6] estado: la IA recibe confirmado con el aviso del WhatsApp pendiente, cada herramienta con su resultado en el mismo pedido",
         (resultado(p, "e2") or "").startswith("confirmado (falta avisarle al cliente") and not mal(p), (resultado(p, "e2"), mal(p)))
    wa = p.evaluate("()=>{var a=document.querySelector('#iaL a[data-fw]');return a?[a.textContent,a.getAttribute('href')]:null}")
    b.ok("[6] estado: ya confirmada, la ficha deja «Avisarle por WhatsApp» con el MISMO mensaje del botón «Confirmar» de la tarjeta", wa and wa[0] == "Avisarle por WhatsApp" and wa[1] == REF_WA, (wa, REF_WA))

    # ---------- 6) mover una cita ----------
    cola(p, "function(b){return {ok:true,content:[{type:'tool_use',id:'m1',name:'proponer_mover_cita',input:{cita_id:window.__IDJ,dia:'" + MAN + "',hora:'16:00'}},{type:'tool_use',id:'m2',name:'proponer_mover_cita',input:{cita_id:window.__IDJ,dia:'" + MAN + "',hora:'20:00'}}],stop:'tool_use',max:40,left:37,vuelta:1}}",
         R(T("Movida.")))
    n0 = len(escrituras_citas(b, p))
    manda(p, "Pasá lo de José a mañana a las 4")
    t = conversacion(p)
    b.ok("[6] mover: ficha «Mover cita» con antes y ahora (la de la hora fuera de horario no sale)", "Mover cita" in t and "4:00 pm" in t and t.count("Mover cita") == 1, t[-300:])
    toca(p, '[data-f="ok"]')
    b.ok("[6] mover a una hora fuera del horario → «error: …»", (resultado(p, "m2") or "").startswith("error:") and "fuera del horario" in resultado(p, "m2"), resultado(p, "m2"))
    W = escrituras_citas(b, p)[n0:]
    job = [x[2] for x in W if x[1] == "biz/U1/jobs/h2"]
    slots = sorted(x[1].split("/slots/")[1] for x in W if "/slots/" in x[1] and x[0] == "set")
    b.ok("[6] mover: la cita queda mañana a las 4 con los mismos datos y sus bloques nuevos", job and job[0]["date"] == MAN and job[0]["time"] == "16:00" and job[0]["cli"] == "José Vargas" and job[0]["tel"] == "88112206"
         and slots == [MAN + "_1600", MAN + "_1630", MAN + "_1700", MAN + "_1730"], (job, slots))
    b.ok("[6] mover: la IA recibe confirmado; sin errores", resultado(p, "m1") == "confirmado" and not p.errs and not mal(p), (p.errs, mal(p)))

    # ---------- 6) guardar una nota ----------
    cola(p, R(U("n1", "guardar_nota", texto="Los sábados cierro a las 2"), U("n2", "guardar_nota", texto="El cel de Carlos es 8811 2201")), R(T("Lo voy a recordar.")), R(T("Hola.")))
    manda(p, "Acordate de que los sábados cierro a las 2")
    b.ok("[6] nota: ficha «Recordar esto» (solo una)", conversacion(p).count("Recordar esto") == 1, conversacion(p)[-200:])
    toca(p, '[data-f="ok"]')
    b.ok("[6] nota: una nota con teléfono no se propone («error: …»)", (resultado(p, "n2") or "").startswith("error: no guardo teléfonos"), resultado(p, "n2"))
    w = [x for x in b.escrituras(p, "biz/U1") if x[1] == "biz/U1" and "iaNotas" in (x[2] or {})]
    b.ok("[6] nota: Confirmar guarda biz.iaNotas", w and w[-1][2]["iaNotas"] == ["Los sábados cierro a las 2"], w)
    manda(p, "Hola")
    b.ok("[6] nota: el pedido siguiente la manda en ctx.notas", pedidos(p)[-1]["ctx"]["notas"] == ["Los sábados cierro a las 2"])
    p.evaluate("()=>{closeSheet(true);openSet('ia')}"); p.wait_for_timeout(300)
    b.ok("[6] nota: sale en «Lo que tu asistente recuerda»", "Los sábados cierro a las 2" in p.evaluate("()=>document.getElementById('shC').innerText"))
    p.evaluate("()=>document.querySelector('#iaNs [data-nx=\"0\"]').click()"); p.wait_for_timeout(300)
    w = [x for x in b.escrituras(p, "biz/U1") if x[1] == "biz/U1" and "iaNotas" in (x[2] or {})]
    b.ok("[6] nota: se borra desde el ajuste", w[-1][2]["iaNotas"] == [] and "Todavía no le pediste" in p.evaluate("()=>document.getElementById('shC').innerText"))
    b.ok("[6] sin errores", not p.errs and not html_mal(p), (p.errs, html_mal(p)[:2]))
    p.context.close()

    # ---------- datos inválidos para una cita ----------
    p = abrir(b, d, u, "prueba")
    cola(p, R(U("c1", "proponer_cita", cliente_nombre="Ana", servicios=["Lavado de avión"], dia=MAN, hora="10:00"),
              U("c2", "proponer_cita", cliente_nombre="Ana", servicios=["Encerado"], dia=MAN, hora="21:00"),
              U("c3", "proponer_cita", cliente_ref="c77", servicios=["Encerado"], dia=MAN, hora="10:00"),
              U("c4", "proponer_cita", cliente_nombre="Ana", servicios=["Encerado"], dia="2020-01-01", hora="10:00"),
              U("c5", "horas_libres", dia=MAN, servicios=["Lavado de avión"])), R(T("Perdón, me equivoqué.")))
    chat(p)
    manda(p, "Agendá a Ana")
    rs = [resultado(p, x) or "" for x in ("c1", "c2", "c3", "c4", "c5")]
    b.ok("[inválidos] servicio que no existe, hora fuera de horario, cliente que no existe y día pasado: «error: …» con el motivo", all(r.startswith("error:") for r in rs) and "no existe el servicio" in rs[0] and "fuera del horario" in rs[1] and "no encuentro ese cliente" in rs[2] and "ya pasó" in rs[3], rs)
    b.ok("[inválidos] …y ninguna ficha", sin_ficha(p) and "Nueva cita" not in conversacion(p))

    # ---------- «Cambiar algo»: la ficha queda sin confirmar y el texto nuevo va con «cancelado» en el MISMO mensaje ----------
    cola(p, R(U("k1", "proponer_cita", cliente_nombre="Ana Nueva", servicios=["Encerado"], dia=MAN, hora="10:00")), R(T("Dale, a las 3 entonces.")))
    manda(p, "Agendá a Ana Nueva mañana a las 10")
    p.evaluate("()=>{var L=document.querySelectorAll('#iaL [data-f=\"cambia\"]');L[L.length-1].click()}"); p.wait_for_timeout(150)
    b.ok("[cambiar] «Cambiar algo» deja escribir qué cambiar", p.evaluate("()=>document.getElementById('iaT').placeholder") == "Decime qué cambiamos" and p.evaluate("()=>document.activeElement.id") == "iaT")
    manda(p, "Mejor a las 3")
    ult = pedidos(p)[-1]["messages"][-1]["content"]
    b.ok("[cambiar] el pedido siguiente lleva primero «cancelado» para esa ficha y después el texto", isinstance(ult, list) and ult[0].get("tool_use_id") == "k1" and ult[0]["content"] == "cancelado" and ult[-1] == {"type": "text", "text": "Mejor a las 3"} and not mal(p), ult)
    b.ok("[cambiar] la ficha queda «Sin confirmar» y sin botones", "Sin confirmar" in conversacion(p) and sin_ficha(p))

    # ---------- abrir_pantalla: botón «Abrir …» con una clave de la ficha ----------
    cola(p, R(T("El horario está en Ajustes."), U("o1", "abrir_pantalla", clave="hor"), U("o2", "abrir_pantalla", clave="borrar_todo")), R(T("Ahí está.")))
    manda(p, "¿Dónde cambio el horario?")
    b.ok("[pantalla] clave que no existe → «error: …»; la buena da «listo» y un botón «Abrir Horario»", (resultado(p, "o2") or "").startswith("error:") and (resultado(p, "o1") or "").startswith("listo") and "Abrir Horario" in conversacion(p), (resultado(p, "o1"), resultado(p, "o2")))
    p.evaluate("()=>document.querySelector('#iaL [data-p=\"hor\"]').click()"); p.wait_for_timeout(800)
    b.ok("[pantalla] el botón cierra el chat y abre la hoja Horario", "Marca los días que atiendes" in p.evaluate("()=>document.getElementById('shC').innerText") and not p.evaluate("()=>!!document.getElementById('iaL')"))
    p.evaluate("()=>{closeSheet(true)}"); p.wait_for_timeout(300)
    p.evaluate("()=>iaOpen()"); p.wait_for_timeout(600)
    b.ok("[pantalla] al volver, la conversación sigue ahí", "¿Dónde cambio el horario?" in conversacion(p))

    # ---------- conversación recargada: la ficha vieja no se confirma ----------
    cola(p, R(U("c6", "proponer_cita", cliente_nombre="Ana Nueva", servicios=["Encerado"], dia=MAN, hora="10:00")))
    manda(p, "Agendá a Ana Nueva mañana a las 10")
    b.ok("[recarga] ficha pendiente", p.evaluate("()=>!!document.querySelector('#iaL [data-f=\"ok\"]')"))
    # recargar la app (el service worker no pasa por el Firebase de mentira del banco: se quita antes)
    p.evaluate("()=>navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.map(function(r){return r.unregister()}))})")
    p.reload(); p.wait_for_timeout(2200)
    chat(p)
    b.ok("[recarga] la conversación sigue (sessionStorage) y la ficha dice que ya no se puede confirmar", "Ana Nueva" in conversacion(p) and "ya no se puede confirmar" in conversacion(p) and sin_ficha(p), conversacion(p)[-200:])
    cola(p, R(T("Dale, decime.")))
    manda(p, "Mejor otro día")
    b.ok("[recarga] el pedido siguiente lleva «cancelado» para la ficha vieja y cumple las reglas del Worker", resultado(p, "c6") == "cancelado" and not mal(p) and "Dale, decime." in conversacion(p), mal(p))
    b.ok("[recarga] no se escribió ninguna cita", not escrituras_citas(b, p))
    p.context.close()

    # ---------- «Elegir con quién»: igual que elegir la persona a mano ----------
    pros = {"quien": True, "pros": [{"k": 0, "n": "Carlos", "sv": [], "days": []}, {"k": 1, "n": "Ana", "sv": [], "days": []}], "lanes": 2, "quienAt": 1}
    dq, uq = demo(**pros)
    p = abrir(b, dq, uq, "nitro")
    p.evaluate("()=>openJob(null,{})"); p.wait_for_timeout(250)
    p.evaluate("()=>{var c=document.getElementById('jC');c.value='Ana Nueva';c.dispatchEvent(new Event('input',{bubbles:true}))}")
    p.evaluate("()=>document.querySelector('#jS .chip[data-n=\"Encerado\"]').click()")
    p.evaluate("()=>{var w=document.getElementById('jWho');w.value='1';w.dispatchEvent(new Event('change',{bubbles:true}))}")
    p.evaluate("d=>{var e=document.getElementById('jD');e.value=d;e.dispatchEvent(new Event('change',{bubbles:true}))}", MAN)
    p.evaluate("()=>{var e=document.getElementById('jH');e.value='10:00';e.dispatchEvent(new Event('change',{bubbles:true}))}")
    p.evaluate("()=>document.getElementById('jSave').click()"); p.wait_for_timeout(700)
    W0 = escrituras_citas(b, p)
    p.context.close()
    p = abrir(b, dq, uq, "nitro")
    cola(p, R(U("q1", "horas_libres", dia=MAN, servicios=["Encerado"], quien="Ana"), U("q2", "proponer_cita", cliente_nombre="Ana Nueva", servicios=["Encerado"], dia=MAN, hora="10:00", quien="Ana"),
              U("q3", "horas_libres", dia=MAN, quien="Pedro")), R(T("Listo.")))
    chat(p)
    manda(p, "Agendá a Ana Nueva mañana a las 10 con Ana")
    b.ok("[quién] la ficha dice quién atiende", "Atiende" in conversacion(p) and "Ana" in conversacion(p))
    toca(p, '[data-f="ok"]')
    b.ok("[quién] horas_libres con «quien»; persona que no existe → «error: …» con las personas", "10:00" in json.loads(resultado(p, "q1") or "{}").get("horas", []) and "Personas: Carlos, Ana" in (resultado(p, "q3") or ""), (resultado(p, "q1"), resultado(p, "q3")))
    W1 = escrituras_citas(b, p)
    norm = lambda W: sorted((x[1].split("/")[-1] if "/slots/" in x[1] else "job", {k: v for k, v in x[2].items() if k not in ("id", "at", "upd", "wkAt", "job")}) for x in W)
    b.ok("[quién] Confirmar escribe lo mismo que «Nueva cita» con Ana elegida (mismo cupo _1, who y wk)", norm(W1) == norm(W0) and any(x[1].endswith("_1") for x in W1 if "/slots/" in x[1]), (norm(W1), norm(W0)))
    b.ok("[quién] sin errores", not p.errs and not mal(p), (p.errs, mal(p)))
    p.context.close()
    valida_worker(b, "fichas")
