"""Cobros, paso 1 (9 dic 2026) · «Te deben» a la vista y cierre de caja por persona.

«Te deben» (todos los planes, también Arranque):
- En la Agenda, la tarjeta de hoy lleva «⏳ Te deben ₡X · N clientes» (palabra del rubro: «pacientes» en salud) SOLO si alguien
  debe; sin deudas no aparece nada (ni en el día libre).
- Abre la hoja «Te deben»: una tarjetita por cliente (agrupado por teléfono, el que más debe primero), «💬 Cobrar» es un enlace a
  WhatsApp con el saldo; con varias citas, cada una con su «Abonar». «Abonar» abre el cobro de ESA cita y «Listo» vuelve a la lista.
  Abonar parcial baja el saldo; pagar completo lo saca de la lista y vuelve sola a «Te deben».
- Números: «Cobrar los N pendientes» y el cuadrito «Por cobrar» abren la misma hoja (en Arranque ya no manda a un solo cobro).
- El Cierre de caja (Turbo) sigue con su sección «⏳ Te deben» (la misma lista).
Cierre por persona:
- Con «Elegir con quién» y citas asignadas ese día: «Por barbero» con lo cobrado por cada quien (también el abono de hoy a una
  cita de otro día de esa persona) y cuántos atendió, más «Sin asignar». También en el texto que se comparte por WhatsApp.
- Sin «Elegir con quién» (aunque las citas tengan nombre), o con «Elegir con quién» pero nada asignado ese día: no hay sección.
"""
import os, re, sys
from urllib.parse import unquote
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, abrir_app, html_mal, esperar
from cobros_ayuda import VIGIA_COBROS, negocio_cobros, cita, HOY, dia, PROS


def num(s):
    return int(re.sub(r"\D", "", s or "") or 0)


def hoja(p):
    return p.evaluate("()=>document.getElementById('sh').classList.contains('on')?document.getElementById('shC').innerText:''")


with Banco() as b:
    # ---------- sin deudas: nada nuevo en la Agenda ----------
    for nombre, extra in (("con citas hoy", True), ("día libre", False)):
        d, u = negocio_cobros("barberia")
        if extra:
            d.update(cita("A1", "Ana Pagada", "88881111", HOY, [("Corte", 8000)], pays=[{"m": "SINPE", "a": 8000, "at": 1}]))
            d.update(cita("A2", "Vieja Sin Pagos", "88882222", dia(-2), [("Corte", 8000)]))  # «Lista» sin pagos = pagada (como siempre)
        p = abrir_app(b, d, u, "arranque", antes=VIGIA_COBROS)
        b.ok("[sin deudas · %s] la tarjeta de hoy no dice «Te deben»" % nombre, p.evaluate("()=>!document.getElementById('hDebe')&&document.getElementById('hero').innerText.indexOf('Te deben')<0"))
        p.context.close()

    # ---------- con deudas (Arranque) ----------
    d, u = negocio_cobros("barberia")
    d.update(cita("D1", "Kevin Rojas", "85456789", dia(-3), [("Corte degradado", 7000)], pays=[{"m": "Efectivo", "a": 2000, "at": 1}]))
    d.update(cita("D2", "Kevin Rojas", "85456789", HOY, [("Corte", 6000), ("Cejas", 1500)], pays=[{"m": "SINPE", "a": 3000, "at": 1}], time="11:00"))
    d.update(cita("D3", "Fabián Castro", "81890123", dia(-6), [("Corte", 6000)], pays=[]))
    d.update(cita("D4", "Sin Teléfono Debe", "", dia(-1), [("Barba", 3500)], pays=[]))
    d.update(cita("D5", "Ana Pagada", "88881111", HOY, [("Corte", 8000)], pays=[{"m": "SINPE", "a": 8000, "at": 1}], time="09:00"))
    p = abrir_app(b, d, u, "arranque", antes=VIGIA_COBROS)
    p.evaluate("()=>{go('agenda');renderAg()}")
    t = p.evaluate("()=>(document.getElementById('hDebe')||{}).textContent||''")
    b.ok("Agenda (Arranque): «⏳ Te deben ₡19 000 · 3 clientes» en la tarjeta de hoy", t.startswith("⏳ Te deben") and num(t.split("·")[0]) == 19000 and "3 clientes" in t, t)
    p.evaluate("()=>document.getElementById('hDebe').click()"); p.wait_for_timeout(300)
    h = hoja(p)
    nombres = p.evaluate("()=>[...document.querySelectorAll('#shC .dbI .dbN b')].map(x=>x.textContent)")
    b.ok("Hoja «Te deben» (Arranque, sin candado): total y quién, el que más debe primero", h.startswith("⏳ Te deben") and "entre 3 clientes" in h and nombres == ["Kevin Rojas", "Fabián Castro", "Sin Teléfono Debe"], (h[:80], nombres))
    k = p.evaluate("()=>{var c=document.querySelectorAll('#shC .dbI')[0];return {j:c.querySelectorAll('.dbJ').length,ab:c.querySelectorAll('[data-dj]').length,a:(c.querySelector('a.btn.wa')||{}).getAttribute?c.querySelector('a.btn.wa').getAttribute('href'):''}}")
    b.ok("Kevin (2 citas): cada cita con su «Abonar» y un «Cobrar» que es enlace con el saldo de ₡9 500", k["j"] == 2 and k["ab"] == 2 and "phone=50685456789" in k["a"] and re.search(r"₡9\D500", unquote(k["a"])), k)
    b.ok("Sin teléfono: «📋 Copiar cobro» en vez del enlace", p.evaluate("()=>{var c=document.querySelectorAll('#shC .dbI')[2];return !c.querySelector('a.btn.wa')&&!!c.querySelector('[data-dc]')}"))
    p.evaluate("()=>document.querySelectorAll('#shC .dbI')[2].querySelector('[data-dc]').click()"); p.wait_for_timeout(200)
    b.ok("Copiar cobro: copia el mensaje con el saldo", "₡3" in p.evaluate("()=>window.__COPIA.slice(-1)[0]||''") and "Sin" in p.evaluate("()=>window.__COPIA.slice(-1)[0]||''"))
    # abonar la cita vieja de Kevin (₡5 000 pendientes): primero ₡2 000, después el resto
    p.evaluate("()=>document.querySelector('#shC [data-dj=\"0.0\"]').click()")
    esperar(p, "()=>!!document.getElementById('pyG')", 3000)
    b.ok("Abonar (cita del rubro con fecha vieja): abre el cobro de ESA cita", "Le falta pagar" in hoja(p) and num(p.evaluate("()=>document.getElementById('pyA').value")) == 5000, hoja(p)[:160])
    p.evaluate("()=>{document.getElementById('pyA').value='2000';document.querySelector('#pyM [data-m=\"Efectivo\"]').click();document.getElementById('pyG').click()}"); p.wait_for_timeout(700)
    pays = p.evaluate("()=>window.__DB['biz/U1/jobs/D1'].pays.map(x=>[x.m,x.a])")
    b.ok("Abono parcial: se guarda y la hoja sigue con lo que falta (₡3 000) y «Listo»", pays == [["Efectivo", 2000], ["Efectivo", 2000]] and num(p.evaluate("()=>document.getElementById('pyA').value")) == 3000 and p.evaluate("()=>!!document.getElementById('pyOk')"), pays)
    p.evaluate("()=>document.getElementById('pyOk').click()")
    esperar(p, "()=>!!document.querySelector('#shC .dbI')", 3000)
    b.ok("«Listo» vuelve a «Te deben» con el saldo nuevo (Kevin ₡7 500)", num(p.evaluate("()=>document.querySelector('#shC .dbI .dbM').textContent")) == 7500, hoja(p)[:120])
    p.evaluate("()=>document.querySelector('#shC [data-dj=\"0.0\"]').click()")
    esperar(p, "()=>!!document.getElementById('pyG')", 3000)
    p.evaluate("()=>{document.getElementById('pyA').value='3000';document.getElementById('pyG').click()}"); p.wait_for_timeout(700)
    # pagada completa: la hoja se cierra sola y vuelve sola a «Te deben» (ajuste del 9 dic), sin tocar «Listo»
    esperar(p, "()=>document.getElementById('sh').classList.contains('on')&&!!document.querySelector('#shC .dbI')", 3000)
    k2 = p.evaluate("()=>[...document.querySelectorAll('#shC .dbI')].map(c=>({n:c.querySelector('.dbN b').textContent,m:c.querySelector('.dbM').textContent,j:c.querySelectorAll('.dbJ').length}))")
    kv = [x for x in k2 if x["n"] == "Kevin Rojas"]
    b.ok("Pagar completo esa cita: Kevin queda con una sola (₡4 500, sin filas por cita) y pasa detrás de Fabián (₡6 000)", kv and num(kv[0]["m"]) == 4500 and kv[0]["j"] == 0 and k2[0]["n"] == "Fabián Castro", k2)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)
    p.evaluate("()=>{go('agenda');renderAg()}")
    t = p.evaluate("()=>(document.getElementById('hDebe')||{}).textContent||''")
    b.ok("La tarjeta de hoy se actualiza: ₡14 000", num(t.split("·")[0]) == 14000, t)
    # Números (Arranque): «Cobrar» y el cuadrito abren «Te deben»
    p.evaluate("()=>{go('numeros');NUM.show('gan')}"); p.wait_for_timeout(400)
    p.evaluate("()=>{var c=document.querySelector('[data-k=\"cobros\"] .nch');if(c&&c.getAttribute('aria-expanded')!=='true')c.click()}"); p.wait_for_timeout(200)
    b.ok("Números → Cobros: el cuadrito «Por cobrar» se puede tocar", p.evaluate("()=>!!document.querySelector('.ntl.ntap[data-act=\"hoy-cobrar\"]')"))
    p.evaluate("()=>document.querySelector('.ntl.ntap').click()"); p.wait_for_timeout(300)
    b.ok("Números → cuadrito «Por cobrar»: abre «Te deben» (Arranque)", hoja(p).startswith("⏳ Te deben"), hoja(p)[:60])
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)
    p.evaluate("()=>document.querySelector('[data-k=\"cobros\"] [data-act=\"hoy-cobrar\"].btn').click()"); p.wait_for_timeout(300)
    b.ok("Números → «Cobrar los pendientes»: abre «Te deben» (Arranque)", hoja(p).startswith("⏳ Te deben"), hoja(p)[:60])
    b.ok("«Te deben»: sin errores ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()

    # salud: «pacientes»
    d, u = negocio_cobros("salud")
    d.update(cita("H1", "Paciente Uno", "88880000", dia(-1), [("Consulta", 30000)], pays=[]))
    d.update(cita("H2", "Paciente Dos", "88880001", dia(-2), [("Consulta", 30000)], pays=[]))
    p = abrir_app(b, d, u, "turbo", antes=VIGIA_COBROS)
    t = p.evaluate("()=>(document.getElementById('hDebe')||{}).textContent||''")
    b.ok("Salud: «Te deben ₡60 000 · 2 pacientes»", "2 pacientes" in t and num(t.split("·")[0]) == 60000, t)
    p.context.close()
    # numeros.js (donde está la palabra del rubro) llega tarde: la tarjeta se vuelve a dibujar con «pacientes»
    from ayuda import VIGIA
    d["subs/U1"] = {"status": "active", "tier": "turbo", "until": {"__ts": 4102444800000}}
    p = b.abrir("/app/", d, u, espera=3500, antes=VIGIA + VIGIA_COBROS, lento={"**/numeros.js*": 1500})
    t = p.evaluate("()=>(document.getElementById('hDebe')||{}).textContent||''")
    b.ok("Salud con numeros.js lento: igual dice «2 pacientes»", "2 pacientes" in t, t)
    p.context.close()

    # ---------- cierre por persona ----------
    def cierre_datos(quien=True, asignadas=True):
        extra = dict(quien=True, quienAt=1, lanes=2, pros=PROS) if quien else dict(pros=PROS, lanes=2)
        d, u = negocio_cobros("barberia", **extra)
        wk = (lambda k, n: {"wk": k, "who": n}) if asignadas else (lambda k, n: {})
        d.update(cita("C1", "Luis", "88123456", HOY, [("Corte", 6000)], pays=[{"m": "SINPE", "a": 6000, "at": 0}], time="08:00", **wk(0, "Carlos")))
        d.update(cita("C2", "Daniel", "87234567", HOY, [("Corte", 6000), ("Barba", 3500)], pays=[{"m": "Efectivo", "a": 9500, "at": 0}], time="09:00", **wk(1, "Mario")))
        d.update(cita("C3", "José", "86345678", HOY, [("Corte", 7000)], pays=[{"m": "Tarjeta", "a": 7000, "at": 0}], time="10:00", **wk(0, "Carlos")))
        d.update(cita("C4", "Sebastián", "84567890", HOY, [("Barba", 3500)], pays=[{"m": "Efectivo", "a": 3500, "at": 0}], time="11:00"))
        d.update(cita("C5", "Marco", "82789012", HOY, [("Corte", 6000)], st="Confirmada", time="15:00", **wk(1, "Mario")))
        return d, u

    # abono de HOY a una cita de otro día de Carlos: cuenta para Carlos hoy (no como atendido de hoy)
    d, u = cierre_datos()
    d.update(cita("C6", "Ricardo", "80901234", dia(-2), [("Corte", 6000)], pays=[{"m": "SINPE", "a": 1000, "at": 1}], wk=0, who="Carlos"))
    p = abrir_app(b, d, u, "turbo", antes=VIGIA_COBROS)
    p.evaluate("()=>{var j=JOBS.find(x=>x._id==='C6');j.pays=j.pays.concat([{m:'Efectivo',a:2000,at:Date.now()}])}")
    per = p.evaluate("()=>cierreTxt(ymd(new Date())).per")
    b.ok("Cierre: «Por persona» = Carlos ₡15 000 (2 atendidos, con el abono de otro día), Mario ₡9 500 (1), Sin asignar ₡3 500 (1)",
         per == [{"n": "Carlos", "a": 15000, "c": 2}, {"n": "Mario", "a": 9500, "c": 1}, {"n": "Sin asignar", "a": 3500, "c": 1, "sa": 1}], per)
    p.evaluate("()=>cierreSheet(ymd(new Date()))"); p.wait_for_timeout(300)
    h = hoja(p)
    b.ok("Cierre (hoja): sección «👤 Por barbero» con cada quien y «Sin asignar»", "Por barbero" in h and re.search(r"Carlos\s*2 cortes atendidos\s*₡15\D000", h) and re.search(r"Sin asignar\s*1 corte atendido\s*₡3\D500", h), h)
    txt = p.evaluate("()=>decodeURIComponent(document.querySelector('#shC a.btn.wa').getAttribute('href').split('text=')[1])")
    b.ok("Cierre (texto de WhatsApp): también va «Por barbero»", "👤 Por barbero" in txt and re.search(r"• Carlos: ₡15\D000 · 2 cortes atendidos", txt) and "• Sin asignar: ₡3" in txt, txt)
    b.ok("Cierre (texto): barbería no dice 🚗", "🚗" not in txt and "👥 Atendidos" in txt, txt)
    b.ok("Cierre: conserva «⏳ Te deben» (misma lista, con Ricardo)", "⏳ Te deben" in h and "Ricardo" in h and "Abonar" in h, h[-200:])
    b.ok("Cierre: sin errores ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()

    for nombre, q, a in (("sin «Elegir con quién»", False, True), ("con «Elegir con quién» pero nada asignado hoy", True, False)):
        d, u = cierre_datos(q, a)
        p = abrir_app(b, d, u, "turbo", antes=VIGIA_COBROS)
        p.evaluate("()=>cierreSheet(ymd(new Date()))"); p.wait_for_timeout(300)
        h = hoja(p)
        txt = p.evaluate("()=>decodeURIComponent(document.querySelector('#shC a.btn.wa').getAttribute('href').split('text=')[1])")
        b.ok("[%s] el cierre no tiene sección por persona (hoja ni texto)" % nombre, p.evaluate("()=>cierreTxt(ymd(new Date())).per") is None and "Por barbero" not in h and "Por barbero" not in txt and "👤" not in txt, txt)
        p.context.close()

    # detailing (de carros): el texto del cierre sigue con 🚗
    d, u = negocio_cobros("detailing")
    d.update(cita("T1", "Cliente", "88881111", HOY, [("Lavado", 8000)], pays=[{"m": "SINPE", "a": 8000, "at": 1}]))
    p = abrir_app(b, d, u, "turbo", antes=VIGIA_COBROS)
    p.evaluate("()=>cierreSheet(ymd(new Date()))"); p.wait_for_timeout(300)
    txt = p.evaluate("()=>decodeURIComponent(document.querySelector('#shC a.btn.wa').getAttribute('href').split('text=')[1])")
    b.ok("Detailing: el texto del cierre sigue con «🚗 Atendidos» (como antes)", "🚗 Atendidos: 1" in txt, txt)
    p.context.close()
