"""Recordatorios automáticos por WhatsApp (Ajustes → «Recordatorios automáticos», data-s="waa").
Los manda el Worker; la app solo guarda biz.waAuto {on,conf,rem}, muestra el uso (/wa/uso) y pide una prueba (/wa/prueba).
- Plan que no lo incluye (Arranque): candado «Viene incluido en Nitro», «Ver planes», «Pedir el extra» (salvo en la app de
  Play Store, donde no se muestran precios) y nada de interruptor. Ninguna llamada a /wa/.
- Nitro: se enciende, guarda waAuto correcto (set con merge), muestra «37 de 150» de /wa/uso, la prueba avisa con toast.
- /wa/uso con live:false: aviso «Muy pronto» y el interruptor y la prueba deshabilitados. Si falla la red: «—» sin errores.
- Prueba gratis: «Son 20 mensajes para que lo veás funcionar». Extra (subs.waauto) en Arranque: sin candado.
- En cada cita: marcas por waC / waR+waRd / waE y por lo que contestó el cliente con los botones del recordatorio (waA + waAd),
  y guardar la cita no borra esos campos.
- La app NUNCA escribe ninguna clave wa* (las escribe solo el Worker): ni al guardar la hoja, ni al cambiar el estado desde la tarjeta,
  ni al cobrar, ni al mover la cita. Si el Worker anotó algo que la app todavía no ve, no se pisa con la copia local.
  Única excepción: «Deshacer» un borrado vuelve a escribir la cita tal como estaba, con sus marcas (si no, volvía sin ellas).
- /wa/prueba: los códigos nuevos «limite_prueba» (3 muestras en total en la prueba gratis) y «ocupado» (tope del día de la plataforma) se explican.
- Con la función apagada (el caso de todos hoy) la app no llama nunca a /wa/.
- La hoja dice para qué citas sale (decisión del 30 nov): «Sale para las citas que tus clientes reservan en tu página.»"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, dia, html_mal, esperar, texto_hoja, PLANES, ts, VIGIA

HOY = dia(0, saltar_domingo=False)
OTRO = dia(1, saltar_domingo=False)
# guarda cada fetch (url y cuerpo) para saber si la app llamó al Worker
ESPIA = "window.__FETCH=[];(function(){var f=window.fetch;window.fetch=function(u,o){window.__FETCH.push([String(u),o&&o.body||''])" \
        ";return f.apply(this,arguments)}})();"
WA = "()=>window.__FETCH.filter(x=>/\\/wa\\//.test(x[0]))"


def cita(i, **k):
    j = {"id": i, "cli": "Cliente " + i, "tel": "8811 22" + i[-2:], "items": ["Lavado básico"], "lines": [{"n": "Lavado básico", "p": 8000}],
         "date": HOY, "time": "%02d:00" % (8 + int(i[-1])), "dur": 60, "sub": 8000, "disc": 0, "fee": 0, "total": 8000, "veh": "", "ubic": "", "addr": "",
         "zone": "", "how": "", "note": "", "st": "Confirmada", "web": True, "src": "web", "at": 1, "upd": 1}
    j.update(k)
    return j


def datos(**biz):
    d, u = negocio(**biz)
    return d, u


def worker(p, uso=None, prueba=None):
    """Simula el Worker. uso/prueba: dict de respuesta, o "red" para que falle la conexión."""
    def resp(x):
        return lambda r: r.abort() if x == "red" else r.fulfill(status=200, content_type="application/json", body=json.dumps(x))
    if uso is not None:
        p.route("**/wa/uso", resp(uso))
    if prueba is not None:
        p.route("**/wa/prueba", resp(prueba))


def abrir_hoja(p):
    p.evaluate("()=>{closeSheet(true);openSet('waa')}")
    p.wait_for_timeout(500)


def waauto(b, p):
    w = [x for x in b.escrituras(p, "biz/U1") if x[1] == "biz/U1" and x[2] and "waAuto" in x[2]]
    return w


USO = {"ok": True, "live": True, "plan": "nitro", "max": 150, "n": 37, "on": False}


def revisar_cobro(b, p, sencilla):
    """Una respuesta del cliente llega al servidor antes de actualizarse la pantalla."""
    ruta = "biz/U1/jobs/711"
    vista = "[sencilla] " if sencilla else "[clásica] "
    if sencilla:
        p.click('#snPx .sn-qu [data-a="abre"][data-i="711"]')
        p.locator('#snH [data-a="terminar"][data-i="711"]').wait_for()
    else:
        p.locator('#dayList [data-st="711"]').wait_for()
    inicial = len(b.escrituras(p, ruta))
    original = p.evaluate("()=>{var d=window.__DB['biz/U1/jobs/711'];d.waA='no';d.waAt=1700000300000;return d}")
    b.ok(vista + "la respuesta que ve la app todavía es la anterior",
         p.evaluate("()=>JOBS.find(x=>x._id==='711').waA") == "si" and original["waA"] == "no")
    if sencilla:
        p.click('#snH [data-a="terminar"][data-i="711"]')
        pagar = '#snH [data-a="pagar"][data-i="711"][data-v="Efectivo"]'
    else:
        p.select_option('#dayList [data-st="711"]', label="Lista")
        pagar = "#pyG"
    p.locator(pagar).wait_for()
    intermedia = p.evaluate("()=>window.__DB['biz/U1/jobs/711']")
    b.ok(vista + "el estado se guarda antes del cobro, con la respuesta nueva",
         intermedia["st"] == "Lista" and not intermedia.get("pays") and intermedia["waA"] == "no", intermedia)
    if not sencilla:
        p.fill("#pyA", "8000")
    p.click(pagar)
    p.wait_for_timeout(1100)
    j711 = p.evaluate("()=>window.__DB['biz/U1/jobs/711']")
    pagos = j711.get("pays") or []
    b.ok(vista + "cambiar el estado desde la tarjeta y cobrar: se guardan (Lista, pago de ₡8.000)",
         j711.get("st") == "Lista" and [x.get("a") for x in pagos] == [8000]
         and (not sencilla or pagos[0]["m"] == "Efectivo"), [j711.get("st"), pagos])
    b.ok(vista + "no se pisan las marcas que el Worker anotó entretanto",
         j711.get("waA") == "no" and j711.get("waAt") == 1700000300000 and j711.get("waC") == 1700000000000
         and j711.get("waRd") == HOY and marcas(j711) == marcas(original), j711)
    cambios = b.escrituras(p, ruta)[inicial:]
    b.ok(vista + "una escritura de estado y una de pago, sin claves wa*",
         len(cambios) == 2 and cambios[0][2].get("st") == "Lista" and cambios[1][2].get("pays") == pagos
         and all(not marcas(x[2]) for x in cambios), cambios)


def marcas(j):
    return {k: v for k, v in (j or {}).items() if k.startswith("wa")}


with Banco() as b:
    # ---------- 1) Plan pausado (o vencido): candado, sin interruptor, sin llamadas ----------
    # (desde el 8 dic todos los planes traen mensajes: Arranque 30, Turbo 90, Nitro 150; el candado queda solo para quien no tiene un plan activo)
    d, u = datos()
    d["subs/U1"] = dict(PLANES["arranque"], status="suspended")
    p = abrir_app(b, d, u, None, antes=ESPIA)
    b.ok("[pausado] la fila de Ajustes existe y trae el candado «Arranque»",
         p.evaluate("()=>{var r=document.querySelector('.set[data-s=\"waa\"]');return !!r&&/Arranque/.test((r.querySelector('.lk')||{}).textContent||'')}"))
    abrir_hoja(p)
    t = texto_hoja(p)
    b.ok("[pausado] la hoja explica y muestra la vista previa con el nombre del negocio",
         "Recordatorios automáticos por WhatsApp" in t and "te recordamos tu cita en Taller Prueba" in t and "↩ Confirmo" in t and "↩ No puedo ir" in t and "Ver mi cita" not in t, t[:400])
    b.ok("[pausado] la hoja dice para qué citas sale", "Sale para las citas que tus clientes reservan en tu página." in t, t[:500])
    b.ok("[pausado] candado «Viene en todos los planes» con los mensajes de cada plan y «Ver planes»",
         "Viene en todos los planes" in t and "Arranque 30" in t and "Turbo 90" in t and "Nitro 150" in t and p.evaluate("()=>!!document.getElementById('waPl')"), t[:500])
    b.ok("[pausado] no hay interruptor, botón de prueba ni «Pedir el extra»", p.evaluate("()=>!document.getElementById('waaOn')&&!document.getElementById('waaT')&&!document.getElementById('waEx')"))
    p.evaluate("()=>document.getElementById('waPl').click()"); p.wait_for_timeout(500)
    b.ok("[pausado] «Ver planes» abre los planes", p.evaluate("()=>/Turbo/.test(document.getElementById('shC').textContent)&&/Nitro/.test(document.getElementById('shC').textContent)&&!document.getElementById('waLk')"))
    b.ok("[pausado] ninguna llamada a /wa/", p.evaluate(WA) == [], p.evaluate(WA))
    b.ok("[pausado] sin errores de JS ni HTML roto", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]])
    p.context.close()

    # ---------- 1b) Arranque y Turbo sin el extra: ya lo tienen (30 y 90 al mes) ----------
    for plan, mx in (("arranque", 30), ("turbo", 90)):
        d, u = datos()
        p = abrir_app(b, d, u, plan, antes=ESPIA)
        worker(p, uso=dict(USO, plan=plan, max=mx, n=4))
        b.ok(f"[{plan}] la fila no trae candado", p.evaluate("()=>!document.querySelector('.set[data-s=\"waa\"] .lk')"))
        abrir_hoja(p); p.wait_for_timeout(400)
        t = texto_hoja(p)
        b.ok(f"[{plan}] tiene interruptor y botón de prueba", p.evaluate("()=>!!document.getElementById('waaOn')&&!!document.getElementById('waaT')&&!document.getElementById('waLk')"))
        b.ok(f"[{plan}] dice «4 de {mx} mensajes este mes» y que cada mensaje usa 1", f"4 de {mx} mensajes este mes" in t and "Cada mensaje que sale usa 1" in t, t[-600:])
        href = p.evaluate("()=>(document.getElementById('waEx')||{}).href||''")
        b.ok(f"[{plan}] ofrece el extra (150 más al mes, con su precio) y «Pedir el extra» abre WhatsApp a soporte con el mensaje listo",
             "150 más al mes" in t and "900" in t and "50661506610" in href and "quiero agregar el extra de recordatorios automáticos (150 mensajes más al mes). Mi negocio es Taller Prueba." in __import__("urllib.parse").parse.unquote(href), [t[-400:], href[:160]])
        b.ok(f"[{plan}] sin errores de JS ni HTML roto", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]])
        p.context.close()

    # Se acabaron los mensajes del mes (biz.waTope, lo anota el Worker): no se promete ningún WhatsApp automático (revisión de Opus, 9 dic)
    d, u = datos(waAuto={"on": True, "conf": True, "rem": True}, waLive=True)
    p = abrir_app(b, d, u, "arranque")
    MES = p.evaluate("()=>ymd(new Date()).slice(0,7)")
    J = "{date:addD(ymd(new Date()),3),time:'10:00',web:true,cli:'Ana',items:['Lavado'],total:8000,st:'Confirmada'}"
    b.ok("[tope] con mensajes: publica waC y la confirmación avisa del recordatorio", p.evaluate("()=>waPub(B)&&/El día antes te llega/.test(msgFor('conf',%s))" % J))
    p.evaluate("m=>{B.waTope=m+'|30'}", MES)
    b.ok("[tope] sin mensajes este mes: ya no publica waC ni promete el recordatorio", p.evaluate("()=>waTopeOn(B)&&!waPub(B)&&!/El día antes te llega/.test(msgFor('conf',%s))" % J))
    p.evaluate("()=>{B.waTope='2020-01|30'}")
    b.ok("[tope] el de un mes pasado no cuenta: vuelve a prometer", p.evaluate("()=>!waTopeOn(B)&&waPub(B)"))
    p.evaluate("m=>{B.waTope=m+'|30';SUB=Object.assign({},SUB,{waauto:true})}", MES)
    b.ok("[tope] si le activaron el extra (30 → 180), vuelve a prometer aunque el tope sea de este mes", p.evaluate("()=>waMax(waPlan())===180&&!waTopeOn(B)&&waPub(B)"))
    p.context.close()

    # Arranque en la app de Play Store: sin precio ni «Pedir el extra»
    d, u = datos()
    p = abrir_app(b, d, u, "arranque", antes=ESPIA + "try{localStorage.setItem('citaly_play','1')}catch(e){};")
    worker(p, uso=dict(USO, plan="arranque", max=30, n=4))
    abrir_hoja(p); p.wait_for_timeout(400)
    t = texto_hoja(p)
    b.ok("[arranque · Play Store] lo tiene, pero sin precio ni «Pedir el extra»",
         p.evaluate("()=>!!document.getElementById('waaOn')&&!document.getElementById('waEx')") and "₡" not in t and "Pedir el extra" not in t, t[-300:])
    p.context.close()

    # Arranque con el extra activado por el admin (subs.waauto): lo tiene, sin candado
    d, u = datos()
    d["subs/U1"] = dict(PLANES["arranque"], waauto=True)
    p = abrir_app(b, d, u, None, antes=ESPIA)
    worker(p, uso=dict(USO, plan="extra"))
    b.ok("[arranque + extra] la fila no trae candado", p.evaluate("()=>!document.querySelector('.set[data-s=\"waa\"] .lk')"))
    abrir_hoja(p)
    b.ok("[arranque + extra] hay interruptor y uso", p.evaluate("()=>!!document.getElementById('waaOn')&&!document.getElementById('waLk')") and esperar(p, "()=>/37 de 150/.test(document.getElementById('waaU').textContent)"))
    p.context.close()

    # ---------- 2) Nitro: apagado → encender → casillas → prueba ----------
    d, u = datos()
    p = abrir_app(b, d, u, "nitro", antes=ESPIA)
    worker(p, uso=USO, prueba={"ok": True, "to": "…8888"})
    b.ok("[nitro] al abrir la app no se llama a /wa/", p.evaluate(WA) == [], p.evaluate(WA))
    b.ok("[nitro] la fila no trae candado", p.evaluate("()=>!document.querySelector('.set[data-s=\"waa\"] .lk')"))
    abrir_hoja(p)
    b.ok("[nitro] apagado: interruptor sin marcar y sin casillas", p.evaluate("()=>{var x=document.getElementById('waaOn');return !!x&&!x.checked&&!x.disabled&&!document.getElementById('waaC')}"))
    b.ok("[nitro] muestra el uso que devuelve /wa/uso: «37 de 150 mensajes este mes»", esperar(p, "()=>document.getElementById('waaU').textContent==='37 de 150 mensajes este mes'"),
         p.evaluate("()=>document.getElementById('waaU').textContent"))
    c = p.evaluate(WA)
    b.ok("[nitro] /wa/uso se llama con el idToken de la sesión", len(c) == 1 and c[0][0].endswith("/wa/uso") and c[0][0].startswith("https://bitter-brook-9ee2") and json.loads(c[0][1]) == {"idToken": "token-falso"}, c)
    b.ok("[nitro] no dice nada de la prueba gratis", "En tu prueba" not in texto_hoja(p))
    b.ok("[nitro] la hoja dice para qué citas sale (las reservadas en la página)", p.evaluate("()=>(document.getElementById('waaWeb')||{}).textContent") == "Sale para las citas que tus clientes reservan en tu página.")
    p.evaluate("()=>document.getElementById('waaOn').click()"); p.wait_for_timeout(400)
    w = waauto(b, p)
    b.ok("[nitro] encender guarda waAuto {on:true, conf:true, rem:true} con set+merge", len(w) == 1 and w[0][0] == "set" and w[0][2] == {"waAuto": {"on": True, "conf": True, "rem": True, "antes": 0}}, w)
    b.ok("[nitro] y queda en la base y en B", p.evaluate("()=>JSON.stringify(window.__DB['biz/U1'].waAuto)+JSON.stringify(B.waAuto)") == '{"on":true,"conf":true,"rem":true,"antes":0}' * 2)
    b.ok("[nitro] el resto del negocio sigue igual", p.evaluate("()=>window.__DB['biz/U1'].name==='Taller Prueba'&&window.__DB['biz/U1'].services.length===2"))
    b.ok("[nitro] encendido: aparecen las dos casillas marcadas", p.evaluate("()=>document.getElementById('waaC').checked&&document.getElementById('waaR').checked"))
    p.evaluate("()=>document.getElementById('waaC').click()"); p.wait_for_timeout(400)
    b.ok("[nitro] quitar «Confirmación cuando reserva» guarda conf:false", waauto(b, p)[-1][2] == {"waAuto": {"on": True, "conf": False, "rem": True, "antes": 0}}, waauto(b, p)[-1])
    # Recordatorio del mismo día (8 dic): selector Apagado / 30 min / 1 hora / 2 horas antes
    b.ok("[nitro] mismo día: el selector arranca en Apagado y trae las 4 opciones", p.evaluate("()=>{var s=document.getElementById('waaA');return !!s&&s.value==='0'&&[].map.call(s.options,function(o){return o.textContent}).join('|')==='Apagado|30 minutos antes|1 hora antes|2 horas antes'}"))
    b.ok("[nitro] mismo día apagado: no muestra la vista previa de hoy", "El mismo día le llega" not in texto_hoja(p))
    p.evaluate("()=>{var s=document.getElementById('waaA');s.value='30';s.dispatchEvent(new Event('change'))}"); p.wait_for_timeout(400)
    b.ok("[nitro] elegir 30 minutos guarda antes:30 (número) con set+merge", waauto(b, p)[-1][2] == {"waAuto": {"on": True, "conf": False, "rem": True, "antes": 30}}, waauto(b, p)[-1])
    b.ok("[nitro] y muestra la vista previa con «hoy» y la hora de envío (9:30 a. m. para una cita a las 10:00)", "El mismo día le llega" in texto_hoja(p) and "hoy viernes 4 de diciembre a las 10:00 am" in texto_hoja(p) and "9:30 a. m." in texto_hoja(p), texto_hoja(p)[-400:])
    b.ok("[nitro] el renglón dice cuándo sale y cuándo no", "30 minutos antes de la cita. Sale entre 6 a. m. y 9 p. m., y no si el cliente reservó hace menos de 1 hora." in texto_hoja(p), texto_hoja(p)[-700:])
    p.evaluate("()=>{var s=document.getElementById('waaA');s.value='120';s.dispatchEvent(new Event('change'))}"); p.wait_for_timeout(400)
    b.ok("[nitro] elegir 2 horas guarda antes:120 y la vista previa dice 8:00 a. m.", waauto(b, p)[-1][2]["waAuto"]["antes"] == 120 and "8:00 a. m." in texto_hoja(p), waauto(b, p)[-1])
    p.evaluate("()=>{var s=document.getElementById('waaA');s.value='0';s.dispatchEvent(new Event('change'))}"); p.wait_for_timeout(400)
    b.ok("[nitro] volver a Apagado guarda antes:0", waauto(b, p)[-1][2]["waAuto"]["antes"] == 0, waauto(b, p)[-1])
    b.ok("[nitro] encendido ya no obliga a recomendar Nitro (desde el 8 dic viene en todos los planes)", p.evaluate("()=>!usedFeats().some(f=>/Recordatorios automáticos/.test(f.n))"))
    p.evaluate("()=>{B.country='MX';closeSheet(true);openSet('waa')}"); p.wait_for_timeout(500)
    b.ok("[nitro · México] el mismo día no sale en países con horario de verano o varias zonas: lo dice y no trae selector",
         "Todavía no está disponible en tu país." in texto_hoja(p) and p.evaluate("()=>!document.getElementById('waaA')"), texto_hoja(p)[-500:])
    p.evaluate("()=>{B.country='CR';closeSheet(true);openSet('waa')}"); p.wait_for_timeout(500)
    b.ok("[nitro] la fila de Ajustes dice «Encendidos»", "Encendidos" in p.evaluate("()=>document.getElementById('waaN').textContent"))
    p.evaluate("()=>document.getElementById('waaT').click()")
    b.ok("[nitro] «Enviarme una prueba» llama /wa/prueba y avisa a qué número", esperar(p, "()=>/te mandamos la prueba/.test(document.getElementById('toast').textContent)&&/8888/.test(document.getElementById('toast').textContent)"),
         p.evaluate("()=>document.getElementById('toast').textContent"))
    for err, frase in (("limite", "3 pruebas"), ("limite_prueba", "3 muestras que trae la prueba gratis"), ("ocupado", "no se pueden mandar más muestras"), ("tope", "mensajes de este mes"), ("tel", "Mi negocio"), ("no_config", "conectando"), ("wa", "no aceptó"), ("plan", "no incluye"), ("sesion", "sesión")):
        p.unroute("**/wa/prueba"); worker(p, prueba={"error": err})
        p.evaluate("()=>{document.getElementById('toast').textContent='';document.getElementById('waaT').click()}")
        b.ok("[nitro] prueba con error «%s»: lo explica" % err, esperar(p, "()=>document.getElementById('toast').textContent.indexOf(%s)>=0" % json.dumps(frase)),
             p.evaluate("()=>document.getElementById('toast').textContent"))
    p.unroute("**/wa/prueba"); worker(p, prueba="red")
    p.evaluate("()=>{document.getElementById('toast').textContent='';document.getElementById('waaT').click()}")
    b.ok("[nitro] prueba sin internet: «Sin conexión» y el botón vuelve", esperar(p, "()=>/Sin conexión/.test(document.getElementById('toast').textContent)&&!document.getElementById('waaT').disabled"))
    p.evaluate("()=>document.getElementById('waaOn').click()"); p.wait_for_timeout(400)
    b.ok("[nitro] apagar guarda on:false y conserva las casillas", waauto(b, p)[-1][2] == {"waAuto": {"on": False, "conf": False, "rem": True, "antes": 0}}, waauto(b, p)[-1])
    b.ok("[nitro] apagado ya no cuenta para la recomendación", p.evaluate("()=>!usedFeats().some(f=>/Recordatorios automáticos/.test(f.n))"))
    b.ok("[nitro] sin errores de JS ni HTML roto", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]])
    p.context.close()

    # Nitro: si /wa/uso falla, «—» y nada se rompe
    d, u = datos()
    p = abrir_app(b, d, u, "nitro", antes=ESPIA)
    worker(p, uso="red")
    abrir_hoja(p); p.wait_for_timeout(300)
    b.ok("[nitro · sin red] el uso muestra «—» y el interruptor sigue disponible",
         p.evaluate("()=>document.getElementById('waaU').textContent==='—'&&!document.getElementById('waaOn').disabled"))
    b.ok("[nitro · sin red] sin errores de JS", not p.errs, p.errs[:2])
    p.context.close()

    # ---------- 3) live:false: aviso y todo deshabilitado ----------
    d, u = datos()
    p = abrir_app(b, d, u, "nitro", antes=ESPIA)
    worker(p, uso=dict(USO, live=False, n=0))
    abrir_hoja(p)
    esperar(p, "()=>!!document.getElementById('waaLive')")
    b.ok("[live:false] aviso «Muy pronto: estamos terminando de conectar WhatsApp»", "Muy pronto: estamos terminando de conectar WhatsApp" in texto_hoja(p))
    b.ok("[live:false] interruptor y prueba deshabilitados", p.evaluate("()=>document.getElementById('waaOn').disabled&&document.getElementById('waaT').disabled"))
    p.evaluate("()=>document.getElementById('waaOn').click()"); p.wait_for_timeout(300)
    b.ok("[live:false] tocarlo no guarda nada", not waauto(b, p), waauto(b, p))
    p.context.close()

    # ---------- 4) Prueba gratis ----------
    d, u = datos()
    p = abrir_app(b, d, u, "prueba", antes=ESPIA)
    worker(p, uso=dict(USO, plan="prueba", max=20, n=3))
    abrir_hoja(p)
    b.ok("[prueba] «Son 20 mensajes para que lo veás funcionar»", "Son 20 mensajes para que lo veás funcionar" in texto_hoja(p), texto_hoja(p)[-300:])
    b.ok("[prueba] uso «3 de 20»", esperar(p, "()=>document.getElementById('waaU').textContent==='3 de 20 mensajes de tu prueba'"))
    p.context.close()

    # ---------- 4b) Plan vencido, pausado o demo: igual que el Worker, no lo tiene ----------
    for nombre, sub in (("prueba vencida", {"status": "trial", "until": ts(-1)}), ("plan pausado", {"status": "suspended", "tier": "nitro", "until": ts(20)}), ("cuenta demo", {"status": "active", "tier": "nitro", "demo": True, "until": ts(20)})):
        d, u = datos(waAuto={"on": True})
        d["subs/U1"] = sub
        p = abrir_app(b, d, u, "", antes=ESPIA)
        b.ok("[%s] waPlan() vacío: sin interruptor" % nombre, p.evaluate("()=>waPlan()===''"))
        p.context.close()
    # Arranque con el extra: la función no se cuenta como «de Nitro» al recomendar plan
    d, u = datos(waAuto={"on": True})
    d["subs/U1"] = {"status": "active", "tier": "arranque", "waauto": True, "until": ts(20)}
    p = abrir_app(b, d, u, "", antes=ESPIA)
    b.ok("[extra] Arranque con el extra: lo tiene y no se le dice que es de Nitro", p.evaluate("()=>waPlan()==='extra'&&!usedFeats().some(f=>/Recordatorios automáticos/.test(f.n))"))
    p.context.close()

    # ---------- 5) Marcas en la cita ----------
    d, u = datos(waAuto={"on": True})
    d["biz/U1/jobs/701"] = cita("701", waC=1700000000000)
    d["biz/U1/jobs/702"] = cita("702", waC=1700000000000, waR=1700000100000, waRd=HOY)
    d["biz/U1/jobs/703"] = cita("703", waR=1700000100000, waRd=OTRO)               # recordatorio de otra fecha (la movieron): no cuenta
    d["biz/U1/jobs/704"] = cita("704", waE="tope")
    d["biz/U1/jobs/705"] = cita("705", waC=1700000000000, waE="tel")
    d["biz/U1/jobs/706"] = cita("706", waC=1700000000000, waR=1700000100000, waRd=HOY, waE="error")  # ya salieron los dos: sin aviso
    d["biz/U1/jobs/707"] = cita("707", waE="error")
    d["biz/U1/jobs/708"] = cita("708", web=False, src="app")                       # cita de siempre: nada nuevo
    d["biz/U1/jobs/711"] = cita("711", waC=1700000000000, waR=1700000100000, waRd=HOY, waA="si", waAt=1700000200000, waAd=HOY + " 09:00")   # tocó «Confirmo»
    d["biz/U1/jobs/712"] = cita("712", waR=1700000100000, waRd=HOY, waA="no", waAt=1700000200000, waAd=HOY + " 10:00")                      # tocó «No puedo ir»
    d["biz/U1/jobs/713"] = cita("713", waR=1700000100000, waRd=HOY, waA="si", waAt=1700000200000, waAd=HOY + " 08:00")                      # confirmó, pero después le cambiaron la hora
    d["biz/U1/jobs/714"] = cita("714", waA="tal vez", waAd=HOY + " 12:00")                                                                 # dato raro: no se muestra
    d["biz/U1/jobs/715"] = cita("715", waR=1700000100000, waRd=HOY, waP=1700000300000, waPd=HOY + " 13:00")  # recordatorio del mismo día (8 dic), para su hora
    d["biz/U1/jobs/716"] = cita("716", waP=1700000300000, waPd=HOY + " 09:00")                                  # salió para otra hora (la movieron): no cuenta
    d["biz/U1/jobs/717"] = cita("717", waC=1700000000000, waPt=HOY + " 15:00", waE="tel", waPn=1)               # el de hoy no salió (número)
    d["biz/U1/jobs/718"] = cita("718", waR=1700000100000, waRd=HOY, waP=1700000300000, waPd=HOY + " 16:00")   # día antes + hoy, sin confirmación
    # Una sola cita pendiente para que sea la próxima a cualquier hora del día.
    simple = {k: v for k, v in d.items() if "/jobs/" not in k or k.endswith("/711")}
    p = abrir_app(b, simple, u, "nitro", antes=ESPIA, espera=3900)
    p.set_default_timeout(8000)
    b.ok("[sencilla] tarjeta de próxima cita y lista clásica oculta",
         p.is_visible("#snPx .sn-qu") and not p.is_visible('#dayList [data-st="711"]'))
    revisar_cobro(b, p, True)
    b.ok("[sencilla] sin llamadas a WhatsApp ni errores de página", not p.evaluate(WA) and not p.errs and not html_mal(p), p.errs[:2])
    p.context.close()

    d["subs/U1"] = PLANES["nitro"]
    p = b.abrir("/app/?entrada=0&sencilla=0", d, u, antes=VIGIA + ESPIA, espera=2200)
    p.set_default_timeout(8000)
    b.ok("[clásica] la lista y las marcas se ven en pantalla",
         p.is_visible('#dayList [data-st="711"]') and p.is_visible('#dayList .job[data-id="711"] .wamk'))
    M = """(id)=>waMarks(JOBS.find(x=>x._id===id)).map(m=>m[1])"""
    K = """(id)=>[].map.call(document.querySelectorAll('.job[data-id="'+id+'"] .wamk'),x=>x.textContent)"""
    b.ok("[cita] waC → «✓ Confirmación automática enviada»", p.evaluate(M, "701") == ["✓ Confirmación automática enviada"], p.evaluate(M, "701"))
    b.ok("[cita] waC + waR del mismo día → las dos marcas", p.evaluate(M, "702") == ["✓ Confirmación automática enviada", "✓ Recordatorio automático enviado"], p.evaluate(M, "702"))
    b.ok("[cita] recordatorio de otra fecha no cuenta", p.evaluate(M, "703") == [], p.evaluate(M, "703"))
    b.ok("[cita] waE tope → «se acabaron los mensajes»", p.evaluate(M, "704") == ["No salió el WhatsApp automático: se acabaron los mensajes"], p.evaluate(M, "704"))
    b.ok("[cita] waC + waE tel → marca y aviso «número no válido»", p.evaluate(M, "705") == ["✓ Confirmación automática enviada", "No salió el WhatsApp automático: el número del cliente no es válido o no tiene WhatsApp"], p.evaluate(M, "705"))
    b.ok("[cita] si ya salieron los dos, waE no se muestra", p.evaluate(M, "706") == ["✓ Confirmación automática enviada", "✓ Recordatorio automático enviado"], p.evaluate(M, "706"))
    b.ok("[cita] waE error → «WhatsApp no lo aceptó»", p.evaluate(M, "707") == ["No salió el WhatsApp automático: WhatsApp no lo aceptó"], p.evaluate(M, "707"))
    b.ok("[cita] una cita sin esos campos no muestra nada", p.evaluate(M, "708") == [] and p.evaluate(K, "708") == [])
    b.ok("[cita] el cliente tocó «Confirmo» → va primero «✅ El cliente confirmó que llega»", p.evaluate(M, "711") == ["✅ El cliente confirmó que llega", "✓ Confirmación automática enviada", "✓ Recordatorio automático enviado"], p.evaluate(M, "711"))
    b.ok("[cita] el cliente tocó «No puedo ir» → «⚠️ El cliente avisó que no puede llegar»", p.evaluate(M, "712") == ["⚠️ El cliente avisó que no puede llegar", "✓ Recordatorio automático enviado"], p.evaluate(M, "712"))
    b.ok("[cita] si después le cambiaron la hora, la respuesta vieja ya no se muestra", p.evaluate(M, "713") == ["✓ Recordatorio automático enviado"], p.evaluate(M, "713"))
    b.ok("[cita] recordatorio del mismo día para su hora → «✓ Recordatorio de hoy enviado»", p.evaluate(M, "715") == ["✓ Recordatorio automático enviado", "✓ Recordatorio de hoy enviado"], p.evaluate(M, "715"))
    b.ok("[cita] recordatorio del mismo día de otra hora no cuenta", p.evaluate(M, "716") == [], p.evaluate(M, "716"))
    b.ok("[cita] si el de hoy no salió, lo dice", p.evaluate(M, "717") == ["✓ Confirmación automática enviada", "No salió el recordatorio de hoy: el número del cliente no es válido o no tiene WhatsApp"], p.evaluate(M, "717"))
    b.ok("[tarjeta] día antes + hoy sin confirmación → «✓ Recordatorios enviados»", "✓ Recordatorios enviados" in p.evaluate("id=>waMarkS(JOBS.find(x=>x._id===id))", "718") and "Confirmación" not in p.evaluate("id=>waMarkS(JOBS.find(x=>x._id===id))", "718"), p.evaluate("id=>waMarkS(JOBS.find(x=>x._id===id))", "718"))
    b.ok("[tarjeta] el de hoy que no salió se dice corto", "No salió el recordatorio de hoy" in p.evaluate("id=>waMarkS(JOBS.find(x=>x._id===id))", "717"), p.evaluate("id=>waMarkS(JOBS.find(x=>x._id===id))", "717"))
    b.ok("[cita] una respuesta con un dato raro no se muestra", p.evaluate(M, "714") == [] and p.evaluate(K, "714") == [], p.evaluate(M, "714"))
    b.ok("[agenda] tarjeta: «✅ Confirmó que llega», sola y en verde", p.evaluate(K, "711") == ["✅ Confirmó que llega"] and p.evaluate("()=>!document.querySelector('.job[data-id=\"711\"] .wamk').classList.contains('wbad')"), p.evaluate(K, "711"))
    b.ok("[agenda] tarjeta: «⚠️ Avisó que no puede llegar», como aviso", p.evaluate(K, "712") == ["⚠️ Avisó que no puede llegar"] and p.evaluate("()=>document.querySelector('.job[data-id=\"712\"] .wamk').classList.contains('wbad')"), p.evaluate(K, "712"))
    b.ok("[agenda] tarjeta: marca corta de confirmación", p.evaluate(K, "701") == ["✓ Confirmación automática enviada"], p.evaluate(K, "701"))
    b.ok("[agenda] tarjeta: las dos en una línea", p.evaluate(K, "702") == ["✓ Confirmación y recordatorio enviados"], p.evaluate(K, "702"))
    b.ok("[agenda] tarjeta: aviso corto CON el motivo cuando no salió (30 nov), y «Corregir el número» si fue el número", p.evaluate(K, "704") == ["No salió el WhatsApp automático: se acabaron los mensajes de tu plan"] and p.evaluate(K, "705") == ["✓ Confirmación automática enviada", "No salió el WhatsApp automático: ese número no tiene WhatsApp", "✏️ Corregir el número"], [p.evaluate(K, "704"), p.evaluate(K, "705")])
    b.ok("[agenda] tarjeta: sin marca si el recordatorio era de otra fecha", p.evaluate(K, "703") == [])
    b.ok("[cita] siguen los botones manuales de WhatsApp", p.evaluate("()=>document.querySelector('.job[data-id=\"702\"]').closest('.jc').querySelector('.ja .btn.wa').textContent.indexOf('Recordar')>=0"))
    p.evaluate("()=>openJob(JOBS.find(x=>x._id==='705'))"); p.wait_for_timeout(400)
    b.ok("[cita · detalle] muestra las marcas", p.evaluate("()=>document.getElementById('jWa').innerText") == "✓ Confirmación automática enviada\nNo salió el WhatsApp automático: el número del cliente no es válido o no tiene WhatsApp",
         p.evaluate("()=>(document.getElementById('jWa')||{}).innerText"))
    b.ok("[cita · detalle] siguen los botones manuales", p.evaluate("()=>!!document.querySelector('#shC [data-wa=\"rec\"]')"))
    p.fill("#jN", "Nota nueva")
    p.click("#jSave"); p.wait_for_timeout(800)
    j = p.evaluate("()=>window.__DB['biz/U1/jobs/705']")
    b.ok("[cita] guardar la cita no borra waC ni waE", j.get("note") == "Nota nueva" and j.get("waC") == 1700000000000 and j.get("waE") == "tel", j)
    p.evaluate("()=>openJob(JOBS.find(x=>x._id==='708'))"); p.wait_for_timeout(400)
    b.ok("[cita · detalle] cita sin campos: sin marcas", p.evaluate("()=>!document.getElementById('jWa')"))
    p.evaluate("()=>closeSheet(true)")
    revisar_cobro(b, p, False)
    # 3) mover la cita a otro día desde su hoja
    p.evaluate("()=>{closeSheet(true);openJob(JOBS.find(x=>x._id==='702'))}"); p.wait_for_timeout(500)
    p.evaluate("d=>{var e=document.getElementById('jD');e.value=d;e.dispatchEvent(new Event('change'))}", OTRO); p.wait_for_timeout(300)
    p.evaluate("()=>{var h=document.getElementById('jH'),o=[].filter.call(h.options,x=>!x.disabled&&x.value);h.value=o[0].value;h.dispatchEvent(new Event('change'))}")
    p.click("#jSave"); p.wait_for_timeout(900)
    j702 = p.evaluate("()=>window.__DB['biz/U1/jobs/702']")
    b.ok("[cita] mover la cita a otro día: se guarda y conserva sus marcas (el recordatorio era del día de antes)", j702.get("date") == OTRO and j702.get("waC") == 1700000000000 and j702.get("waRd") == HOY, j702)
    p.evaluate("()=>closeSheet(true)")
    import re as _re
    wj = [x for x in b.escrituras(p, "biz/U1/jobs") if x[2] and any(_re.match(r"^wa[A-Z]", k) for k in x[2])]
    b.ok("[cita] la app nunca escribe ninguna clave wa* (guardar, cambiar el estado, cobrar, mover)", not wj and len(b.escrituras(p, "biz/U1/jobs")) >= 4, (wj[:2], len(b.escrituras(p, "biz/U1/jobs"))))
    # «Deshacer» un borrado: la cita vuelve con sus mismas marcas
    es_wa = lambda d: {k: v for k, v in (d or {}).items() if _re.match(r"^wa[A-Z]", k)}
    antes712 = es_wa(p.evaluate("()=>window.__DB['biz/U1/jobs/712']"))
    n0 = len(b.escrituras(p, "biz/U1/jobs"))
    p.evaluate("d=>{closeSheet(true);SEL=d;go('agenda');renderAg()}", HOY); p.wait_for_timeout(300)  # (mover la 702 dejó la agenda en el otro día)
    p.click('#dayList [data-dl="712"]'); p.wait_for_timeout(700)
    borrada = p.evaluate("()=>!window.__DB['biz/U1/jobs/712']")
    deshizo = p.is_visible("#toast button.ub")
    p.click("#toast button.ub"); p.wait_for_timeout(900)
    despues712 = es_wa(p.evaluate("()=>window.__DB['biz/U1/jobs/712']"))
    b.ok("[cita] borrar y «Deshacer»: la cita vuelve con las mismas marcas de WhatsApp (waR, waRd, waA, waAt, waAd)",
         borrada and deshizo and antes712 and despues712 == antes712 and set(antes712) >= {"waR", "waRd", "waA", "waAt", "waAd"}, [borrada, deshizo, antes712, despues712])
    p.select_option('#dayList [data-st="712"]', label="No vino"); p.wait_for_timeout(800)
    b.ok("[cita] después de deshacer, No vino se guarda con sus marcas",
         p.evaluate("()=>window.__DB['biz/U1/jobs/712'].st") == "No vino" and marcas(p.evaluate("()=>window.__DB['biz/U1/jobs/712']")) == antes712)
    p.select_option('#dayList [data-st="712"]', label="Confirmada"); p.wait_for_timeout(800)
    nuevas = b.escrituras(p, "biz/U1/jobs")[n0:]
    conwa = [x for x in nuevas if x[2] and any(_re.match(r"^wa[A-Z]", k) for k in x[2])]
    b.ok("[cita] solo «Deshacer» escribe marcas; cambiar el estado después sigue sin escribirlas",
         len(conwa) == 1 and conwa[0][1] == "biz/U1/jobs/712" and p.evaluate("()=>window.__DB['biz/U1/jobs/712'].st") == "Confirmada" and es_wa(p.evaluate("()=>window.__DB['biz/U1/jobs/712']")) == antes712, [x[1] for x in conwa])
    b.ok("[cita] sin errores de JS ni HTML roto", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]])
    p.context.close()

    # ---------- 6) Función apagada: la app no llama nunca a /wa/ ----------
    d, u = datos()
    d["biz/U1/jobs/801"] = cita("801")
    p = abrir_app(b, d, u, "nitro", antes=ESPIA)
    for v in ("agenda", "clientes", "numeros", "ajustes", "agenda"):
        p.evaluate("v=>{closeSheet(true);document.querySelector('nav.tabs [data-v=\"'+v+'\"]').click()}", v); p.wait_for_timeout(300)
    for k in ("neg", "svc", "ntf", "plan", "mode"):
        p.evaluate("k=>{closeSheet(true);openSet(k)}", k); p.wait_for_timeout(250)
    p.evaluate("()=>{closeSheet(true);openJob(JOBS.find(x=>x._id==='801'))}"); p.wait_for_timeout(400)
    p.evaluate("()=>document.getElementById('jSave').click()"); p.wait_for_timeout(800)
    b.ok("[apagado] usar la app (vistas, ajustes, citas) no hace ninguna llamada a /wa/", p.evaluate(WA) == [], p.evaluate(WA))
    b.ok("[apagado] no aparece waAuto en el negocio ni marcas en la agenda", p.evaluate("()=>!('waAuto' in window.__DB['biz/U1'])&&!document.querySelector('.wamk,#jWa')"))
    b.ok("[apagado] no cuenta para la recomendación de plan", p.evaluate("()=>!usedFeats().some(f=>/Recordatorios automáticos/.test(f.n))"))
    b.ok("[apagado] sin errores de JS", not p.errs, p.errs[:2])
    p.context.close()
