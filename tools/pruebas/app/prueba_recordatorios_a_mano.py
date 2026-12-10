"""Recordatorios por WhatsApp también para las citas que el dueño mete a mano (9 dic, pedido de SuSalud).
- Hoja de Recordatorios automáticos: interruptor «También para las citas que metés a mano» (apagado de fábrica) con la línea de permiso
  (el cliente dio su número y está de acuerdo; sale con el nombre del negocio). Encenderlo guarda waAuto.mano = true y biz.waManAt
  (hora del servidor, para que el Worker relea las citas de mañana) en UNA escritura; apagarlo guarda mano = false.
  Sin tocarlo, waAuto queda igual que antes (sin la clave mano).
- Con el ajuste, los textos de la hoja dejan de decir «solo las que reservan en tu página».
- waManPing: con el ajuste, guardar una cita de estos días (nueva, movida o con otro número) anota biz.waManAt; editar una nota,
  marcarla «Lista» o una cita de la otra semana no; sin el ajuste nunca escribe en biz al guardar una cita. La cita nunca recibe wa*.
- msgFor("conf"): «El día antes te llega un recordatorio por WhatsApp» también en citas a mano con el ajuste (y un número que sirva).
- Las marcas del Worker (enviado, motivo, «Corregir el número») salen igual en una cita a mano."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, dia, html_mal, esperar, texto_hoja

USO = {"ok": True, "live": True, "plan": "nitro", "max": 150, "n": 12, "on": True}
VIEJO = "Sale para las citas que tus clientes reservan en tu página."
NUEVO = "Los recordatorios salen para las citas que reservan en tu página y para las que metés a mano. La confirmación, solo para las de tu página."
MAN = dia(1)          # mañana (o pasado si mañana es domingo): dentro de «estos días»
LEJOS = dia(8)        # la otra semana
EN3 = dia(3)


def cita(i, **k):
    j = {"id": i, "cli": "Paciente " + i, "tel": "8811 22" + i[-2:], "items": ["Consulta general"], "lines": [{"n": "Consulta general", "p": 20000}],
         "date": MAN, "time": "%02d:00" % (8 + int(i[-1])), "dur": 60, "sub": 20000, "disc": 0, "fee": 0, "total": 20000, "veh": "", "ubic": "", "addr": "",
         "zone": "", "how": "", "note": "", "st": "Confirmada", "web": False, "src": "app", "at": 1, "upd": 1}
    j.update(k)
    return j


def consultorio(**biz):
    svc = [{"id": "s1", "n": "Consulta general", "p": 20000, "d": 60, "ic": "img:calendario"}, {"id": "s2", "n": "Control", "p": 12000, "d": 30, "ic": "img:calendario"}]
    return negocio(name="SuSalud", slug="susalud", type="salud", unit="persona", services=svc, waLive=True, **biz)


def abrir_hoja(p):
    p.evaluate("()=>{closeSheet(true);openSet('waa')}")
    p.wait_for_timeout(500)


def worker(p):
    p.route("**/wa/uso", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(USO)))


def biz_w(b, p):
    return [x for x in b.escrituras(p, "biz/U1") if x[1] == "biz/U1" and x[2]]


def pings(b, p):
    return [x for x in biz_w(b, p) if "waManAt" in x[2]]


with Banco() as b:
    # ---------- 1) La hoja: apagado de fábrica, encender, apagar ----------
    d, u = consultorio(waAuto={"on": True, "conf": True, "rem": True})
    p = abrir_app(b, d, u, "nitro")
    worker(p); abrir_hoja(p)
    t = texto_hoja(p)
    b.ok("[hoja] trae «También para las citas que metés a mano», apagado de fábrica",
         p.evaluate("()=>{var x=document.getElementById('waaM');return !!x&&!x.checked&&!x.disabled}") and "También para las citas que metés a mano" in t, t[-900:])
    b.ok("[hoja] con la línea de permiso: número, de acuerdo con WhatsApp y nombre del negocio",
         "Tu cliente tiene que haberte dado su número y estar de acuerdo con que le escriban por WhatsApp. Sale con el nombre de tu negocio." in t, t[-900:])
    b.ok("[hoja] apagado: sigue diciendo «Sale para las citas que tus clientes reservan en tu página.»", p.evaluate("()=>document.getElementById('waaWeb').textContent") == VIEJO)
    n0 = len(biz_w(b, p))
    p.evaluate("()=>{var s=document.getElementById('waaA');s.value='30';s.dispatchEvent(new Event('change'))}"); p.wait_for_timeout(400)
    w = biz_w(b, p)[n0:]
    b.ok("[hoja] tocar otra cosa sin tocar el interruptor no escribe la clave mano (waAuto igual que antes)", len(w) == 1 and w[0][2] == {"waAuto": {"on": True, "conf": True, "rem": True, "antes": 30}}, w)
    b.ok("[hoja] mismo día apagado de «a mano»: dice «no si el cliente reservó hace menos de 1 hora»", "no si el cliente reservó hace menos de 1 hora" in texto_hoja(p), texto_hoja(p)[-900:])
    p.evaluate("()=>document.getElementById('waaM').click()"); p.wait_for_timeout(500)
    w = biz_w(b, p)[n0 + 1:]
    b.ok("[hoja] encender guarda waAuto.mano = true y biz.waManAt (hora del servidor) en UNA escritura con merge",
         len(w) == 1 and w[0][0] == "set" and w[0][2].get("waAuto") == {"on": True, "conf": True, "rem": True, "antes": 30, "mano": True} and (w[0][2].get("waManAt") or {}).get("__fv") == "ts", w)
    b.ok("[hoja] y queda en la base (waManAt como fecha del servidor)", p.evaluate("()=>window.__DB['biz/U1'].waAuto.mano===true&&!!window.__DB['biz/U1'].waManAt"))
    b.ok("[hoja] encendido: el texto de arriba ya no dice «solo las que reservan en tu página»", p.evaluate("()=>document.getElementById('waaWeb').textContent") == NUEVO,
         p.evaluate("()=>document.getElementById('waaWeb').textContent"))
    b.ok("[hoja] encendido: el del mismo día dice «no si la cita se agendó hace menos de 1 hora»", "no si la cita se agendó hace menos de 1 hora" in texto_hoja(p), texto_hoja(p)[-900:])
    b.ok("[hoja] encendido: el interruptor queda marcado y avisa", p.evaluate("()=>document.getElementById('waaM').checked") and esperar(p, "()=>/también salen para tus citas a mano/.test(document.getElementById('toast').textContent)"),
         p.evaluate("()=>document.getElementById('toast').textContent"))
    b.ok("[hoja] la vista previa sigue igual (mismo mensaje para las de a mano)", "te recordamos tu cita en SuSalud" in texto_hoja(p) and "↩ Confirmo" in texto_hoja(p))
    b.ok("[hoja] la confirmación sigue diciendo «Apenas reserva en tu página»", "Apenas reserva en tu página" in texto_hoja(p))
    p.evaluate("()=>document.getElementById('waaR').click()"); p.wait_for_timeout(400)
    w = biz_w(b, p)[-1]
    b.ok("[hoja] con el ajuste ya tocado, cambiar otra cosa lo conserva (y no vuelve a anotar waManAt)", w[2] == {"waAuto": {"on": True, "conf": True, "rem": False, "antes": 30, "mano": True}}, w)
    p.evaluate("()=>document.getElementById('waaR').click()"); p.wait_for_timeout(400)
    p.evaluate("()=>document.getElementById('waaM').click()"); p.wait_for_timeout(500)
    w = biz_w(b, p)[-1]
    b.ok("[hoja] apagarlo guarda mano = false, sin waManAt", w[2] == {"waAuto": {"on": True, "conf": True, "rem": True, "antes": 30, "mano": False}}, w)
    b.ok("[hoja] apagado otra vez: vuelve el texto de siempre", p.evaluate("()=>document.getElementById('waaWeb').textContent") == VIEJO)
    p.evaluate("()=>document.getElementById('waaOn').click()"); p.wait_for_timeout(400)
    b.ok("[hoja] con los recordatorios apagados, el interruptor no sale", p.evaluate("()=>!document.getElementById('waaM')"))
    b.ok("[hoja] el buscador de Ajustes la encuentra por «citas a mano»", p.evaluate("()=>CITALY.fz('citas a mano',window.SET_AL.waa)>0||CITALY.fz('a mano',window.SET_AL.waa)===true||/a mano/.test(window.SET_AL.waa)"))
    b.ok("[hoja] sin errores de JS ni HTML roto", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]])
    p.context.close()

    # ---------- 2) waManPing al guardar citas ----------
    d, u = consultorio(waAuto={"on": True, "conf": True, "rem": True, "mano": True})
    d["biz/U1/jobs/901"] = cita("901")
    d["biz/U1/jobs/902"] = cita("902", date=LEJOS)
    d["biz/U1/jobs/903"] = cita("903", date=MAN, time="11:00")
    p = abrir_app(b, d, u, "nitro")
    k0 = len(pings(b, p))
    p.evaluate("""([f])=>{openJob(null,{date:f});document.getElementById('jC').value='Ana Rojas';document.getElementById('jT').value='88887777';
      document.querySelector('#jS [data-n="Consulta general"]').click();var h=document.getElementById('jH'),o=[].filter.call(h.options,x=>!x.disabled&&x.value);h.value=o[o.length-1].value;h.dispatchEvent(new Event('change'));
      document.getElementById('jSave').click()}""", [MAN]); p.wait_for_timeout(900)
    nuevo = [v for k, v in p.evaluate("()=>window.__DB").items() if k.startswith("biz/U1/jobs/") and v.get("cli") == "Ana Rojas"]
    b.ok("[ping] agendar a mano una cita para mañana: se guarda (web false) y anota biz.waManAt UNA vez", len(nuevo) == 1 and nuevo[0].get("web") is False and len(pings(b, p)) - k0 == 1, [nuevo[:1], pings(b, p)[k0:]])
    b.ok("[ping] el aviso solo lleva waManAt (no toca nada más del negocio)", pings(b, p)[-1][2].keys() == {"waManAt"}, pings(b, p)[-1])
    k1 = len(pings(b, p))
    p.evaluate("()=>{closeSheet(true);openJob(JOBS.find(x=>x._id==='901'))}"); p.wait_for_timeout(400)
    p.evaluate("()=>{document.getElementById('jN').value='Trae exámenes';document.getElementById('jSave').click()}"); p.wait_for_timeout(800)
    b.ok("[ping] cambiar solo la nota de una cita de mañana: no avisa", len(pings(b, p)) == k1 and p.evaluate("()=>window.__DB['biz/U1/jobs/901'].note") == "Trae exámenes")
    p.evaluate("()=>{closeSheet(true);openJob(JOBS.find(x=>x._id==='901'))}"); p.wait_for_timeout(400)
    p.evaluate("()=>{var t=document.getElementById('jT');t.value='88112299';t.dispatchEvent(new Event('input'));document.getElementById('jSave').click()}"); p.wait_for_timeout(800)
    b.ok("[ping] corregir el número de una cita de mañana: avisa (para que le salga con el número bueno)", len(pings(b, p)) == k1 + 1, pings(b, p)[k1:])
    k1 = len(pings(b, p))
    p.evaluate("()=>{closeSheet(true);openJob(JOBS.find(x=>x._id==='902'))}"); p.wait_for_timeout(400)
    p.evaluate("()=>{document.getElementById('jN').value='x';document.getElementById('jSave').click()}"); p.wait_for_timeout(800)
    b.ok("[ping] una cita de la otra semana: no avisa", len(pings(b, p)) == k1)
    p.evaluate("()=>{closeSheet(true);openJob(JOBS.find(x=>x._id==='902'))}"); p.wait_for_timeout(400)
    p.evaluate("""([f])=>{var e=document.getElementById('jD');e.value=f;e.dispatchEvent(new Event('change'));var h=document.getElementById('jH'),o=[].filter.call(h.options,x=>!x.disabled&&x.value);h.value=o[0].value;h.dispatchEvent(new Event('change'));document.getElementById('jSave').click()}""", [MAN]); p.wait_for_timeout(900)
    b.ok("[ping] moverla para mañana: avisa", len(pings(b, p)) == k1 + 1 and p.evaluate("()=>window.__DB['biz/U1/jobs/902'].date") == MAN, pings(b, p)[k1:])
    k1 = len(pings(b, p))
    p.evaluate("d=>{closeSheet(true);SEL=d;go('agenda');renderAg()}", MAN); p.wait_for_timeout(400)
    p.evaluate("()=>{var s=document.querySelector('#dayList [data-st=\"903\"]');s.value='Lista';s.dispatchEvent(new Event('change'))}"); p.wait_for_timeout(900)
    b.ok("[ping] marcarla «Lista»: no avisa", len(pings(b, p)) == k1 and p.evaluate("()=>window.__DB['biz/U1/jobs/903'].st") == "Lista")
    wj = [x for x in b.escrituras(p, "biz/U1/jobs") if x[2] and any(re.match(r"^wa[A-Z]", k) for k in x[2])]
    b.ok("[ping] la app sigue sin escribir ninguna clave wa* en las citas", not wj, wj[:2])
    b.ok("[ping] sin errores de JS", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]])
    p.context.close()

    for nombre, wa in (("sin el ajuste", {"on": True, "conf": True, "rem": True}), ("con el ajuste pero sin el recordatorio del día antes", {"on": True, "rem": False, "mano": True}), ("recordatorios apagados", {"on": False, "mano": True})):
        d, u = consultorio(waAuto=wa)
        d["biz/U1/jobs/901"] = cita("901", date=LEJOS)
        p = abrir_app(b, d, u, "nitro")
        n0 = len(biz_w(b, p))
        p.evaluate("""([f])=>{openJob(null,{date:f});document.getElementById('jC').value='Ana Rojas';document.getElementById('jT').value='88887777';
          document.querySelector('#jS [data-n="Consulta general"]').click();var h=document.getElementById('jH'),o=[].filter.call(h.options,x=>!x.disabled&&x.value);h.value=o[0].value;h.dispatchEvent(new Event('change'));
          document.getElementById('jSave').click()}""", [MAN]); p.wait_for_timeout(900)
        p.evaluate("""([f])=>{closeSheet(true);openJob(JOBS.find(x=>x._id==='901'));var e=document.getElementById('jD');e.value=f;e.dispatchEvent(new Event('change'));var h=document.getElementById('jH'),o=[].filter.call(h.options,x=>!x.disabled&&x.value);h.value=o[0].value;h.dispatchEvent(new Event('change'));document.getElementById('jSave').click()}""", [MAN]); p.wait_for_timeout(900)
        guardadas = sum(1 for k, v in p.evaluate("()=>window.__DB").items() if k.startswith("biz/U1/jobs/") and v.get("date") == MAN)
        b.ok("[ping · %s] agendar y mover citas para mañana no escribe nada en el negocio" % nombre, guardadas == 2 and len(biz_w(b, p)) == n0, [guardadas, biz_w(b, p)[n0:]])
        p.context.close()

    # ---------- 2b) waManPing según qué recordatorio está encendido y si quedan mensajes (revisión del 9 dic) ----------
    HOY0 = dia(0, saltar_domingo=False)
    d, u = consultorio(waAuto={"on": True, "conf": True, "rem": False, "antes": 30, "mano": True})
    d["biz/U1/jobs/961"] = cita("961", date=HOY0, time="09:40", tel="12")
    p = abrir_app(b, d, u, "nitro")
    PING = """([wa,f,extra])=>{B.waAuto=Object.assign({on:true,mano:true},wa);Object.assign(B,extra||{});var n=window.__WRITES.filter(x=>x[1]==='biz/U1'&&x[2]&&'waManAt' in x[2]).length;
      waManPing({id:'x',date:f,time:'10:00',tel:'88887777',st:'Confirmada'},{});return window.__WRITES.filter(x=>x[1]==='biz/U1'&&x[2]&&'waManAt' in x[2]).length-n}"""
    MAN2 = p.evaluate("()=>addD(ymd(new Date()),1)")
    TOPE = p.evaluate("()=>ymd(new Date()).slice(0,7)+'|'+waMax(waPlan())")  # sin mensajes este mes en su plan
    HOYJ = p.evaluate("()=>ymd(new Date())")
    for que, wa, f, extra, esp in (
        ("solo el del mismo día encendido, cita de HOY: avisa", {"rem": False, "antes": 30}, HOYJ, None, 1),
        ("solo el del mismo día encendido, cita de MAÑANA: no avisa", {"rem": False, "antes": 30}, MAN2, None, 0),
        ("solo el del día antes encendido, cita de HOY: no avisa", {"rem": True, "antes": 0}, HOYJ, None, 0),
        ("solo el del día antes encendido, cita de MAÑANA: avisa", {"rem": True, "antes": 0}, MAN2, None, 1),
        ("los dos apagados, cita de HOY: no avisa", {"rem": False, "antes": 0}, HOYJ, None, 0),
        ("los dos apagados, cita de MAÑANA: no avisa", {"rem": False, "antes": 0}, MAN2, None, 0),
        ("mismo día encendido pero negocio de México (no sale ahí), cita de HOY: no avisa", {"rem": False, "antes": 30}, HOYJ, {"country": "MX"}, 0),
        ("los dos encendidos pero sin mensajes este mes (waTope), cita de HOY: no avisa", {"rem": True, "antes": 30}, HOYJ, {"country": "CR", "waTope": TOPE}, 0),
        ("los dos encendidos pero sin mensajes este mes (waTope), cita de MAÑANA: no avisa", {"rem": True, "antes": 30}, MAN2, {"waTope": TOPE}, 0),
        ("con el tope de un mes pasado: avisa otra vez", {"rem": True, "antes": 30}, MAN2, {"waTope": "2020-01|150"}, 1),
    ):
        n = p.evaluate(PING, [wa, f, extra])
        b.ok("[ping] %s" % que, n == esp, n)
    # el caso de la revisión: número corregido a las 9:06 en una cita a mano de hoy a las 9:40, con solo el aviso de 30 min encendido
    p.evaluate("()=>{B.waAuto={on:true,conf:true,rem:false,antes:30,mano:true};B.country='CR';delete B.waTope}")
    k = len(pings(b, p))
    p.evaluate("()=>{var j=JOBS.find(x=>x._id==='961'),d=Object.assign({},j,{tel:'88112299'});delete d._id;d.id='961';return writeJob(d,j)}"); p.wait_for_timeout(800)
    b.ok("[ping] corregir el número de una cita a mano de HOY con solo el del mismo día: avisa (si no, el de hoy podía no salir nunca)", len(pings(b, p)) == k + 1 and p.evaluate("()=>window.__DB['biz/U1/jobs/961'].tel") == "88112299", pings(b, p)[k:])
    b.ok("[ping] sin errores de JS", not p.errs, p.errs[:2])
    p.context.close()

    # ---------- 3) Mensaje de confirmación por WhatsApp (botón de la cita) ----------
    d, u = consultorio(waAuto={"on": True, "conf": True, "rem": True})
    p = abrir_app(b, d, u, "nitro")
    SI = "El día antes te llega un recordatorio por WhatsApp."
    J = "{date:'%s',time:'10:00',cli:'Ana',items:['Consulta general'],total:20000,st:'Confirmada'" % EN3
    msg = lambda extra: p.evaluate("()=>msgFor('conf',%s%s})" % (J, extra))
    b.ok("[conf] sin el ajuste: la cita a mano NO promete el recordatorio (como antes)", SI not in msg(",web:false,tel:'88887777'"))
    b.ok("[conf] sin el ajuste: la reservada en la página sí (como antes)", SI in msg(",web:true,tel:'88887777'"))
    p.evaluate("()=>{B.waAuto=Object.assign({},B.waAuto,{mano:true})}")
    b.ok("[conf] con el ajuste: la cita a mano promete el recordatorio", SI in msg(",web:false,tel:'88887777'"), msg(",web:false,tel:'88887777'"))
    b.ok("[conf] con el ajuste: también con el número con 506 y espacios", SI in msg(",web:false,tel:'+506 8888 7777'"))
    b.ok("[conf] con el ajuste pero un número que no sirve (o de otro país): no lo promete", SI not in msg(",web:false,tel:'12345'") and SI not in msg(",web:false,tel:'+1 305 555 1234'") and SI not in msg(",web:false,tel:''"))
    b.ok("[conf] con el ajuste: una cita de mañana no lo promete (ya pudo haber salido)", p.evaluate("()=>!/El día antes te llega/.test(msgFor('conf',{date:addD(ymd(new Date()),1),time:'10:00',cli:'Ana',items:[],total:0,web:false,tel:'88887777'}))"))
    p.evaluate("()=>{B.waAuto=Object.assign({},B.waAuto,{rem:false})}")
    b.ok("[conf] con el ajuste pero el recordatorio del día antes apagado: no lo promete", SI not in msg(",web:false,tel:'88887777'"))
    p.evaluate("()=>{B.waAuto=Object.assign({},B.waAuto,{rem:true});B.waLive=false}")
    b.ok("[conf] con el ajuste pero WhatsApp todavía sin conectar (waLive): no lo promete", SI not in msg(",web:false,tel:'88887777'"))
    p.evaluate("()=>{B.waLive=true;B.waTope=ymd(new Date()).slice(0,7)+'|150'}")
    b.ok("[conf] con el ajuste pero sin mensajes este mes (waTope): no lo promete", SI not in msg(",web:false,tel:'88887777'"))
    p.context.close()

    # ---------- 4) Marcas del Worker en una cita a mano ----------
    d, u = consultorio(waAuto={"on": True, "rem": True, "mano": True})
    HOY = dia(0, saltar_domingo=False)
    d["biz/U1/jobs/951"] = cita("951", date=HOY, time="09:00", waR=1700000100000, waRd=HOY)
    d["biz/U1/jobs/952"] = cita("952", date=HOY, time="10:00", waRt=HOY, waE="tel", waRn=1, tel="12")
    d["biz/U1/jobs/953"] = cita("953", date=HOY, time="11:00", waR=1700000100000, waRd=HOY, waA="si", waAt=1700000200000, waAd=HOY + " 11:00")
    d["biz/U1/jobs/954"] = cita("954", date=HOY, time="12:00", waP=1700000300000, waPd=HOY + " 12:00")
    p = abrir_app(b, d, u, "nitro")
    p.evaluate("d=>{SEL=d;go('agenda');renderAg()}", HOY); p.wait_for_timeout(400)
    K = """(id)=>[].map.call(document.querySelectorAll('.job[data-id="'+id+'"] .wamk'),x=>x.textContent)"""
    b.ok("[marcas] cita a mano con el recordatorio enviado: «✓ Recordatorio automático enviado» en la tarjeta", p.evaluate(K, "951") == ["✓ Recordatorio automático enviado"], p.evaluate(K, "951"))
    b.ok("[marcas] cita a mano con el número malo: el motivo y «✏️ Corregir el número»", p.evaluate(K, "952") == ["No salió el WhatsApp automático: ese número no tiene WhatsApp", "✏️ Corregir el número"], p.evaluate(K, "952"))
    b.ok("[marcas] cita a mano en la que el cliente tocó «Confirmo»: «✅ Confirmó que llega»", p.evaluate(K, "953") == ["✅ Confirmó que llega"], p.evaluate(K, "953"))
    b.ok("[marcas] cita a mano con el del mismo día: «✓ Recordatorio de hoy enviado»", p.evaluate(K, "954") == ["✓ Recordatorio de hoy enviado"], p.evaluate(K, "954"))
    p.evaluate("()=>document.querySelector('.job[data-id=\"952\"] .wfix').click()"); p.wait_for_timeout(700)
    b.ok("[marcas] «Corregir el número» abre la cita con el número listo para cambiar", p.evaluate("()=>document.activeElement&&document.activeElement.id==='jT'") and "No salió el WhatsApp automático" in p.evaluate("()=>(document.getElementById('jWa')||{}).innerText||''"))
    b.ok("[marcas] sin errores de JS ni HTML roto", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]])
    p.context.close()
