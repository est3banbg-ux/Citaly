"""«Confirmar» y «Rechazar» de las reservas de la página (video de Esteban, 30 nov):
- «Confirmar» de la TARJETA de la agenda deja la cita en Confirmada sola (antes solo abría WhatsApp; el detalle sí la marcaba);
- «Rechazar» (tarjeta y detalle) solo sale en reservas de la página por confirmar: abre WhatsApp con un mensaje amable,
  la cita pasa a Cancelada y sus horas quedan libres; si el dueño dice que no en la pregunta, no pasa nada;
- el mensaje de confirmación lleva el total y, solo con los recordatorios encendidos y cita de la página, avisa del recordatorio;
- la tarjeta dice POR QUÉ no salió el WhatsApp automático y da un toque para corregir el número;
- la tarjeta trae el mapita de la ubicación del cliente con «Abrir»;
- el teléfono se muestra con espacio (6320 4942)."""
import os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, dia, html_mal, PLANES, VIGIA

D = dia(1, saltar_domingo=False)  # MAÑANA de verdad: con dia(1) un sábado daba lunes y los textos de «mañana» fallaban (5 dic 2026)


def cita(i, **k):
    x = {"id": i, "cli": "Ana " + i, "tel": "63204942", "items": ["Lavado básico"], "lines": [{"n": "Lavado básico", "p": 8000}], "date": D, "time": "09:00",
         "dur": 60, "sub": 8000, "disc": 0, "fee": 0, "total": 20000, "st": "Por confirmar", "web": True, "src": "web", "at": 1}
    x.update(k)
    return x


def datos(**kw):
    d, u = negocio(**kw)
    d["biz/U1/jobs/W1"] = cita("W1", waC=5)  # marca del Worker: la app no la puede pisar
    d["biz/U1/jobs/W2"] = cita("W2", time="11:00", ubic="9.9981,-84.1198", waE="tel")
    d["biz/U1/jobs/M1"] = cita("M1", time="14:00", web=False, src="app")  # a mano: no lleva «Rechazar»
    for j, t in (("W1", "0900"), ("W1", "0930"), ("W2", "1100"), ("W2", "1130"), ("M1", "1400"), ("M1", "1430")):
        d["biz/U1/slots/%s_%s" % (D, t)] = {"date": D, "t": t, "job": j, "at": 1}
    return d, u


def job(p, i):
    return p.evaluate("i=>window.__DB['biz/U1/jobs/'+i]||null", i)


def slots(p, i):
    return sorted(k.split("/")[-1] for k, v in p.evaluate("()=>window.__DB").items() if k.startswith("biz/U1/slots/") and v.get("job") == i)


def ir(p):
    p.evaluate("d=>{SEL=d;renderAg()}", D)
    p.wait_for_timeout(150)


def txt(p, sel):
    return urllib.parse.unquote(p.evaluate("s=>{var a=document.querySelector(s);return a?a.getAttribute('href'):''}", sel) or "")



NOABRE = "window.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a)e.preventDefault()},true);"


def agenda(b, sencilla):
    d, u = datos()
    if sencilla:
        p = abrir_app(b, d, u, antes=NOABRE, espera=3900)
    else:
        d["subs/U1"] = PLANES["prueba"]
        p = b.abrir("/app/?entrada=0&sencilla=0", d, u, antes=VIGIA + NOABRE, espera=2200)
    p.set_default_timeout(8000)
    ir(p)
    if p.is_visible(".nban.on .nbx"):
        p.click(".nban.on .nbx")
    return p


def ficha(p, i):
    p.click('#snAg .sn-fi[data-i="%s"] b' % i)
    p.locator("#sh.on #snH").wait_for()


def tarjetas(b, sencilla):
    p = agenda(b, sencilla)
    vista = "Sencilla" if sencilla else "Clásica"
    confirmar = '#snAg [data-a="conf"][data-i="W1"]' if sencilla else '#dayList [data-cf="W1"]'
    rechazar = '#snH [data-a="rechazar"][data-i="W2"]' if sencilla else '#dayList [data-rj="W2"]'
    b.ok(vista + ": botón visible en la agenda correspondiente",
         p.is_visible(confirmar) and p.is_visible("#snCab") == sencilla and p.is_visible("#dayList .ja") != sencilla)
    # 1) Confirmar desde la tarjeta
    m = txt(p, confirmar)
    b.ok("Tarjeta: «Confirmar» abre WhatsApp al número del cliente", "phone=50663204942" in m, m[:80])
    b.ok("Mensaje de confirmación: lleva el total", "Total: ₡20" in m, m)
    b.ok("Mensaje de confirmación: sin recordatorios encendidos no promete recordatorio", "recordatorio" not in m, m)
    p.click(confirmar)
    p.wait_for_timeout(900)
    b.ok("Tarjeta: «Confirmar» deja la cita en Confirmada sola", job(p, "W1")["st"] == "Confirmada", job(p, "W1")["st"])
    b.ok("Confirmar no toca las horas apartadas", slots(p, "W1") == [D + "_0900", D + "_0930"], slots(p, "W1"))
    b.ok("Confirmar conserva la marca de WhatsApp del Worker y no escribe otras", [k for k in job(p, "W1") if k.startswith("wa")] == ["waC"] and job(p, "W1")["waC"] == 5, job(p, "W1"))
    # 2) Rechazar: el primer toque abre una hoja; el «Sí» de la hoja es el enlace a WhatsApp (sin confirm() nativo)
    if sencilla:
        for i in ("M1", "W1"):
            ficha(p, i)
            b.ok("Sencilla: no permite rechazar " + i, i in p.inner_text("#snH h3") and not p.locator('#snH [data-a="rechazar"]').count())
            p.evaluate("()=>closeSheet(true)")
        ficha(p, "W2")
        mapa = p.locator("#snH .mapc")
        b.ok("Sencilla: la ubicación abre las coordenadas de W2 sin salirse de la hoja",
             mapa.is_visible() and "9.9981,-84.1198" in mapa.get_attribute("href") and "Abrir" in mapa.inner_text()
             and mapa.evaluate("e=>{const m=e.getBoundingClientRect(),h=e.closest('#snH').getBoundingClientRect();return m.left>=h.left-.5&&m.right<=h.right+.5}"))
    else:
        b.ok("«Rechazar» NO sale en la cita hecha a mano ni en la ya confirmada", p.locator('#dayList [data-rj="M1"]').count() == 0 and p.locator('#dayList [data-rj="W1"]').count() == 0)
    b.ok("«Rechazar» sale en la reserva de la página por confirmar", p.locator(rechazar).count() == 1 and p.is_visible(rechazar))
    p.evaluate("()=>{window.__CONF=0;window.confirm=function(){window.__CONF++;return true}}")
    p.click(rechazar)
    p.wait_for_timeout(500)
    b.ok("Rechazar: abre una hoja con el mensaje y NO usa el confirm() del navegador", p.locator("#shC #rejGo").is_visible() and p.evaluate("()=>window.__CONF") == 0)
    r = txt(p, "#shC #rejGo")
    b.ok("Rechazar: el botón «Sí» es el enlace a WhatsApp del cliente, con mensaje amable y el link para reservar otro día",
         "phone=50663204942" in r and "no vamos a poder atenderte" in r and "/prueba/reservar" in r, r)
    b.ok("Rechazar: el mensaje no dice «el mañana»", "para mañana, " in r and "el mañana" not in r, r)
    b.ok("Rechazar: la hoja muestra el mismo mensaje que se va a mandar", "no vamos a poder atenderte" in p.inner_text("#shC #rejM"))
    b.ok("Rechazar: abrir la hoja todavía no cambia nada", job(p, "W2")["st"] == "Por confirmar" and len(slots(p, "W2")) == 2)
    p.click("#shC #rejNo")
    p.wait_for_timeout(900)
    b.ok("Rechazar: «No, dejarla» cierra la hoja y la cita sigue igual", job(p, "W2")["st"] == "Por confirmar" and len(slots(p, "W2")) == 2 and not p.evaluate("()=>document.getElementById('sh').classList.contains('on')"), job(p, "W2")["st"])
    if sencilla:
        ficha(p, "W2")
    p.click(rechazar)
    p.wait_for_timeout(500)
    p.dblclick("#shC #rejGo")
    p.wait_for_timeout(1300)
    b.ok("Rechazar: la cita pasa a Cancelada", job(p, "W2")["st"] == "Cancelada", job(p, "W2")["st"])
    b.ok("Rechazar: la hora queda libre", slots(p, "W2") == [], slots(p, "W2"))
    b.ok("Rechazar: no toca las horas de las otras citas", len(slots(p, "W1")) == 2 and len(slots(p, "M1")) == 2)
    b.ok("Rechazar: no borra la marca de WhatsApp que anotó el Worker", job(p, "W2").get("waE") == "tel", job(p, "W2"))
    b.ok("Rechazar: con doble toque se guarda una sola vez", len([x for x in b.escrituras(p, "biz/U1/jobs/W2") if x[1] == "biz/U1/jobs/W2"]) == 1, b.escrituras(p, "biz/U1/jobs/W2"))
    b.ok("Sin HTML roto ni errores de JavaScript", not html_mal(p) and not p.errs, [html_mal(p)[:2], p.errs[:2]])
    p.context.close()


with Banco() as b:
    tarjetas(b, sencilla=True)
    tarjetas(b, sencilla=False)

    # 3) Detalle de la cita: mismos botones, mismo resultado
    d, u = datos()
    p = abrir_app(b, d, u, antes=NOABRE)
    p.evaluate("()=>openJob(JOBS.filter(x=>x._id==='W1')[0])")
    p.wait_for_timeout(400)
    b.ok("Detalle: trae «Rechazar» junto a «Confirmar»", p.locator("#shC #jRej").count() == 1 and p.locator('#shC [data-wa="conf"]').count() == 1)
    p.click("#shC #jRej")
    p.wait_for_timeout(500)
    p.click("#shC #rejGo")
    p.wait_for_timeout(1300)
    b.ok("Detalle: «Rechazar» cancela y libera la hora", job(p, "W1")["st"] == "Cancelada" and slots(p, "W1") == [], [job(p, "W1")["st"], slots(p, "W1")])
    p.evaluate("()=>{closeSheet(true);openJob(JOBS.filter(x=>x._id==='M1')[0])}")
    p.wait_for_timeout(400)
    b.ok("Detalle: la cita hecha a mano no trae «Rechazar»", p.locator("#shC #jRej").count() == 0)
    p.click('#shC [data-wa="conf"]')
    p.wait_for_timeout(900)
    b.ok("Detalle: «Confirmar» sigue marcando la cita", job(p, "M1")["st"] == "Confirmada", job(p, "M1")["st"])
    p.evaluate("()=>closeSheet(true)")

    # 3c) Detalle abierto con la cita vieja (hallazgos de la revisión del 30 nov)
    d, u = datos()
    p = abrir_app(b, d, u, antes=NOABRE)
    D2 = dia(3)
    p.evaluate("()=>openJob(JOBS.filter(x=>x._id==='W1')[0])")
    p.wait_for_timeout(400)
    # el cliente la mueve desde su link mientras el dueño tiene el detalle abierto
    p.evaluate("""([d,d2])=>{var b=db.batch();b.delete(db.doc('biz/U1/slots/'+d+'_0900'));b.delete(db.doc('biz/U1/slots/'+d+'_0930'));
        b.set(db.doc('biz/U1/slots/'+d2+'_1000'),{date:d2,t:'1000',job:'W1',at:2});b.set(db.doc('biz/U1/slots/'+d2+'_1030'),{date:d2,t:'1030',job:'W1',at:2});
        b.update(db.doc('biz/U1/jobs/W1'),{date:d2,time:'10:00'});return b.commit()}""", [D, D2])
    p.wait_for_timeout(500)
    p.click("#shC #jRej")
    p.wait_for_timeout(500)
    b.ok("Detalle viejo: la hoja de Rechazar habla de la fecha NUEVA", "10 am" in p.inner_text("#shC") or "10:00" in p.inner_text("#shC"), p.inner_text("#shC")[:160])
    p.click("#shC #rejGo")
    p.wait_for_timeout(1300)
    j = job(p, "W1")
    b.ok("Detalle viejo: Rechazar cancela la cita en su fecha nueva (no la devuelve a la vieja)", j["st"] == "Cancelada" and j["date"] == D2 and j["time"] == "10:00", j)
    b.ok("Detalle viejo: no deja bloques apartados en la hora nueva", slots(p, "W1") == [], slots(p, "W1"))
    # el cliente cancela desde su link mientras el dueño tiene el detalle abierto
    p.evaluate("()=>{closeSheet(true);openJob(JOBS.filter(x=>x._id==='W2')[0])}")
    p.wait_for_timeout(400)
    p.evaluate("""d=>{var b=db.batch();b.delete(db.doc('biz/U1/slots/'+d+'_1100'));b.delete(db.doc('biz/U1/slots/'+d+'_1130'));b.update(db.doc('biz/U1/jobs/W2'),{st:'Cancelada'});return b.commit()}""", D)
    p.wait_for_timeout(500)
    if p.locator('#shC [data-wa="conf"]').count():
        p.click('#shC [data-wa="conf"]')
        p.wait_for_timeout(900)
    b.ok("Detalle viejo: «Confirmar» NO revive una cita que el cliente ya canceló", job(p, "W2")["st"] == "Cancelada", job(p, "W2")["st"])
    p.evaluate("()=>closeSheet(true)")
    b.ok("Detalle viejo: sin errores de JavaScript", not p.errs, p.errs[:3])

    # 5) y 8) motivo en la tarjeta, corregir número y mapita
    p = agenda(b, sencilla=True)
    p.click('#snAg [data-a="mas"]')
    p.locator('#dayList .job[data-id="W2"] .wfix').wait_for()
    b.ok("Sencilla ampliada: motivo y acción para el teléfono de W2",
         "ese número no tiene WhatsApp" in p.inner_text('#dayList .job[data-id="W2"]'))
    p.click('#dayList .job[data-id="W2"] .wfix')
    p.wait_for_timeout(800)
    b.ok("Sencilla ampliada: al corregir se enfoca el teléfono", p.is_visible("#jT") and p.evaluate("()=>document.activeElement.id==='jT'"))
    p.context.close()
    p = agenda(b, sencilla=False)
    t = p.evaluate("()=>document.querySelector('#dayList .job[data-id=\"W2\"]').innerText")
    b.ok("Tarjeta: dice el motivo cuando no salió el WhatsApp", "ese número no tiene WhatsApp" in t, t)
    b.ok("Tarjeta: «Corregir el número» abre la cita con el teléfono listo para editar",
         (p.click('#dayList .job[data-id="W2"] .wfix') or True) and (p.wait_for_timeout(800) or True) and p.evaluate("()=>document.activeElement&&document.activeElement.id") == "jT")
    p.evaluate("()=>closeSheet(true)")
    p.wait_for_timeout(350)
    mp = p.evaluate("()=>{var j=document.querySelector('#dayList .job[data-id=\"W2\"]').parentNode,m=j.querySelector('.mapc'),o=document.querySelector('#dayList .job[data-id=\"M1\"]').parentNode.querySelector('.mapc');var r=m&&m.getBoundingClientRect(),c=j.getBoundingClientRect();return {hay:!!m,href:m&&m.getAttribute('href'),abrir:m&&m.innerText,dentro:!!r&&r.left>=c.left&&r.right<=c.right+0.5,otra:!!o}}")
    b.ok("Tarjeta: mapita de la ubicación del cliente con «Abrir»", mp["hay"] and "9.9981,-84.1198" in (mp["href"] or "") and "Abrir" in (mp["abrir"] or ""), mp)
    b.ok("Mapita: cabe dentro de la tarjeta y no sale en citas sin ubicación", mp["dentro"] and not mp["otra"], mp)
    b.ok("Sin desborde a los lados en 400 px", p.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"))

    # 3b) el mensaje avisa del recordatorio solo si de verdad va a salir: recordatorios encendidos, WhatsApp conectado
    #     para este negocio (biz.waLive), cita de la página y de pasado mañana en adelante (sale el día antes, de 4 a 8 p. m.)
    D3 = dia(3)
    d, u = datos(waAuto={"on": True, "conf": True, "rem": True}, waLive=True)
    d["biz/U1/jobs/W3"] = cita("W3", date=D3, time="09:00")
    d["biz/U1/jobs/M3"] = cita("M3", date=D3, time="13:00", web=False, src="app")
    p = abrir_app(b, d, u)
    m = p.evaluate("()=>msgFor('conf',JOBS.filter(x=>x._id==='W3')[0])")
    b.ok("Con recordatorios encendidos y WhatsApp conectado: la confirmación de una reserva de la página avisa del recordatorio", "El día antes te llega un recordatorio" in m, m)
    m1 = p.evaluate("()=>msgFor('conf',JOBS.filter(x=>x._id==='W1')[0])")
    b.ok("…pero no si la cita es mañana (el recordatorio ya pudo haber pasado)", "recordatorio" not in m1 and "tu cita en Lavacar Prueba mañana, " in m1.replace(p.evaluate("()=>B.name"), "Lavacar Prueba"), m1)
    m2 = p.evaluate("()=>msgFor('conf',JOBS.filter(x=>x._id==='M3')[0])")
    b.ok("…ni en una cita hecha a mano (esas no reciben nada automático)", "recordatorio" not in m2, m2)
    b.ok("La página pública sabe que la confirmación sale sola: pub.waC queda guardado en la base", p.evaluate("()=>pubOf(B).waC") is True and (p.wait_for_timeout(600) or True) and p.evaluate("()=>(window.__DB['pub/prueba']||{}).waC") is True, p.evaluate("()=>(window.__DB['pub/prueba']||{}).waC"))
    d, u = datos(waAuto={"on": True, "conf": True, "rem": True})
    d["biz/U1/jobs/W3"] = cita("W3", date=D3, time="09:00")
    p = abrir_app(b, d, u)
    m = p.evaluate("()=>msgFor('conf',JOBS.filter(x=>x._id==='W3')[0])")
    b.ok("Sin saber que WhatsApp está conectado (salida por etapas): no promete recordatorio ni publica waC", "recordatorio" not in m and p.evaluate("()=>pubOf(B).waC") is False, m)
    b.ok("Teléfono con espacio: 6320 4942", p.evaluate("()=>[telF('63204942'),telF('+506 6320-4942'),telF('123')]") == ["6320 4942", "6320 4942", "123"])
    b.ok("Sin errores de JavaScript", not p.errs, p.errs[:3])
