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
from ayuda import Banco, negocio, abrir_app, dia, html_mal

D = dia(1)


def cita(i, **k):
    x = {"id": i, "cli": "Ana " + i, "tel": "63204942", "items": ["Lavado básico"], "lines": [{"n": "Lavado básico", "p": 8000}], "date": D, "time": "09:00",
         "dur": 60, "sub": 8000, "disc": 0, "fee": 0, "total": 20000, "st": "Por confirmar", "web": True, "src": "web", "at": 1}
    x.update(k)
    return x


def datos(**kw):
    d, u = negocio(**kw)
    d["biz/U1/jobs/W1"] = cita("W1")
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



with Banco() as b:
    d, u = datos()
    p = abrir_app(b, d, u, antes="document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a&&!e.defaultPrevented)window.__NAV=(window.__NAV||[]).concat(a.getAttribute('href'));if(a)setTimeout(function(){},0)},false);window.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a)e.preventDefault()},false);")
    ir(p)
    # 1) Confirmar desde la tarjeta
    m = txt(p, '#dayList [data-cf="W1"]')
    b.ok("Tarjeta: «Confirmar» abre WhatsApp al número del cliente", "phone=50663204942" in m, m[:80])
    b.ok("Mensaje de confirmación: lleva el total", "Total: ₡20" in m, m)
    b.ok("Mensaje de confirmación: sin recordatorios encendidos no promete recordatorio", "recordatorio" not in m, m)
    p.click('#dayList [data-cf="W1"]')
    p.wait_for_timeout(900)
    b.ok("Tarjeta: «Confirmar» deja la cita en Confirmada sola", job(p, "W1")["st"] == "Confirmada", job(p, "W1")["st"])
    b.ok("Confirmar no toca las horas apartadas", slots(p, "W1") == [D + "_0900", D + "_0930"], slots(p, "W1"))
    b.ok("Confirmar no escribe marcas de WhatsApp", not any(k.startswith("wa") for k in job(p, "W1")), job(p, "W1"))
    # 2) Rechazar
    b.ok("«Rechazar» sale en la reserva de la página por confirmar", p.locator('#dayList [data-rj="W2"]').count() == 1)
    b.ok("«Rechazar» NO sale en la cita hecha a mano ni en la ya confirmada", p.locator('#dayList [data-rj="M1"]').count() == 0 and p.locator('#dayList [data-rj="W1"]').count() == 0)
    r = txt(p, '#dayList [data-rj="W2"]')
    b.ok("Rechazar: mensaje amable con el link para reservar otro día", "no vamos a poder atenderte" in r and "/prueba/reservar" in r, r)
    p.evaluate("()=>{window.confirm=function(){return false}}")
    p.click('#dayList [data-rj="W2"]')
    p.wait_for_timeout(900)
    b.ok("Rechazar: si el dueño dice que no, la cita sigue igual", job(p, "W2")["st"] == "Por confirmar" and len(slots(p, "W2")) == 2, job(p, "W2")["st"])
    p.evaluate("()=>{window.confirm=function(){return true}}")
    p.click('#dayList [data-rj="W2"]')
    p.wait_for_timeout(1100)
    b.ok("Rechazar: la cita pasa a Cancelada", job(p, "W2")["st"] == "Cancelada", job(p, "W2")["st"])
    b.ok("Rechazar: la hora queda libre", slots(p, "W2") == [], slots(p, "W2"))
    b.ok("Rechazar: no toca las horas de las otras citas", len(slots(p, "W1")) == 2 and len(slots(p, "M1")) == 2)
    b.ok("Sin HTML roto ni errores de JavaScript", not html_mal(p) and not p.errs, [html_mal(p)[:2], p.errs[:2]])

    # 3) Detalle de la cita: mismos botones, mismo resultado
    d, u = datos()
    p = abrir_app(b, d, u, antes="window.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a)e.preventDefault()},false);")
    p.evaluate("()=>openJob(JOBS.filter(x=>x._id==='W1')[0])")
    p.wait_for_timeout(400)
    b.ok("Detalle: trae «Rechazar» junto a «Confirmar»", p.locator("#shC #jRej").count() == 1 and p.locator('#shC [data-wa="conf"]').count() == 1)
    p.click("#shC #jRej")
    p.wait_for_timeout(1300)
    b.ok("Detalle: «Rechazar» cancela y libera la hora", job(p, "W1")["st"] == "Cancelada" and slots(p, "W1") == [], [job(p, "W1")["st"], slots(p, "W1")])
    p.evaluate("()=>{closeSheet(true);openJob(JOBS.filter(x=>x._id==='M1')[0])}")
    p.wait_for_timeout(400)
    b.ok("Detalle: la cita hecha a mano no trae «Rechazar»", p.locator("#shC #jRej").count() == 0)
    p.click('#shC [data-wa="conf"]')
    p.wait_for_timeout(900)
    b.ok("Detalle: «Confirmar» sigue marcando la cita", job(p, "M1")["st"] == "Confirmada", job(p, "M1")["st"])
    p.evaluate("()=>closeSheet(true)")

    # 5) y 8) motivo en la tarjeta, corregir número y mapita
    ir(p)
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

    # 3b) con los recordatorios encendidos y cita de la página, el mensaje avisa del recordatorio
    d, u = datos(waAuto={"on": True, "conf": True, "rem": True})
    p = abrir_app(b, d, u)
    ir(p)
    m = txt(p, '#dayList [data-cf="W1"]')
    b.ok("Con recordatorios encendidos: la confirmación de una reserva de la página avisa del recordatorio", "El día antes te llega un recordatorio" in m, m)
    m2 = p.evaluate("()=>msgFor('conf',JOBS.filter(x=>x._id==='M1')[0])")
    b.ok("…pero no en una cita hecha a mano (esas no reciben nada automático)", "recordatorio" not in m2, m2)
    b.ok("La página pública sabe que la confirmación sale sola (pub.waC)", p.evaluate("()=>pubOf(B).waC") is True)
    b.ok("Teléfono con espacio: 6320 4942", p.evaluate("()=>[telF('63204942'),telF('+506 6320-4942'),telF('123')]") == ["6320 4942", "6320 4942", "123"])
    b.ok("Sin errores de JavaScript", not p.errs, p.errs[:3])
