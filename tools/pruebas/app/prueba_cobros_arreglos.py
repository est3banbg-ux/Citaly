"""Cobros, paso 1 · arreglos de la revisión independiente (9 dic 2026, rama cobros-arreglos-revision).

Cada bloque es un error que la revisión encontró en lo publicado (01e55b3) y que esta prueba habría detectado:
- [nc] «¿Ya no la vas a cobrar?» abierta desde «¿Cómo te pagó?» justo después de marcar «Lista» decía «Ya te pagó ₡7 000 · Ya no la
  vas a cobrar ₡0» (la copia de la hoja no trae pays y paidOf la tomaba por pagada). Lo pagado se calcula como ncSet: sin arreglo pays
  ni en la copia ni en JOBS = ₡0.
- [imagen] Compartir el recibo en IMAGEN marcaba rv (la imagen no lleva el link de reseñas). Solo el texto con B.rev lo marca.
- [aviso] toast() no quitaba la clase act de «¡Pagado completo!»/«Deshacer»: con otro aviso antes de 6 s el viejo quedaba invisible y
  tocable encima del saludo y la lupa (#srTop).
- [resguardo] «Mandarle el cobro» (debe) y «Quedó debiendo todo» escribían pays: [] aunque otro teléfono ya hubiera anotado un pago; y
  savePays (set con merge) volvía a crear una cita borrada con solo los pagos. Ahora: leen la cita como está AHORA (jNow) y usan update;
  una cita borrada da un aviso amable y no se recrea.
- [píxel] El píxel de Meta de la app del dueño no apagaba autoConfig (los enlaces de WhatsApp llevan datos del cliente en el href).
- [ncBy] Quién marcó «Ya no la voy a cobrar»: ncBy (correo de quien del equipo lo marcó; «dueño» si fue el dueño). «Marcada por X» en
  la tarjeta, el detalle y «Pagos de la cita» solo si no fue el dueño; «Volver a cobrarla» lo borra; writeJob lo conserva; la página
  de reservas no puede crearlo (citaWebOk es lista blanca).
- [menores] historial del cliente con lo cobrado y «Sin cobrar ₡X»; el asistente (ver_agenda) sabe que la cita no se va a cobrar, sin
  teléfonos; reciboJs() deja reintentar si el archivo cargó sin RECIBO; recibo.js no parte un nombre en medio de un par sustituto.
"""
import json, os, re, sys, time
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, abrir_app, html_mal, esperar
from comun.base import RAIZ
from cobros_ayuda import VIGIA_COBROS, negocio_cobros, cita, HOY, dia
from ia_ayuda import abrir as abrir_ia, cola, R, U, T, chat, manda, resultado

REV = "https://g.page/r/legado/review"
EQUIPO = "ayuda@correo-falso.cr"
AHORA = int(time.time() * 1000)


def num(s):
    return int(re.sub(r"\D", "", s or "") or 0)


def hoja(p):
    return p.evaluate("()=>document.getElementById('sh').classList.contains('on')?document.getElementById('shC').innerText:''")


def db(p, jid):
    return p.evaluate("id=>window.__DB['biz/U1/jobs/'+id]||null", jid)


def marcar_lista(p, jid, nombre):
    p.evaluate("id=>{SEL=ymd(new Date());go('agenda');renderAg();var s=document.querySelector('#dayList [data-st=\"'+id+'\"]');s.value='Lista';s.dispatchEvent(new Event('change'))}", jid)
    return esperar(p, "()=>document.getElementById('sh').classList.contains('on')&&!!document.getElementById('pyG')&&document.getElementById('shC').innerText.indexOf(%s)>=0" % json.dumps(nombre), 4000)


def otro_telefono(p, jid, pays):
    """Lo que hace otro teléfono del negocio: anota pagos en la cita (llega a JOBS por la escucha, como en Firestore real)."""
    p.evaluate("([id,P])=>db.doc('biz/U1/jobs/'+id).update({pays:P})", [jid, pays])
    esperar(p, "()=>{var j=JOBS.find(x=>x._id===%s);return !!j&&Array.isArray(j.pays)&&j.pays.length===%d}" % (json.dumps(jid), len(pays)), 2000)


def tarjeta(p, jid):
    return p.evaluate("id=>{var e=document.querySelector('#dayList .job[data-id=\"'+id+'\"]');return e?e.closest('.jc').innerText:''}", jid)


with Banco() as b:
    # ====================================================================================================
    # [nc] montos de «¿Ya no la vas a cobrar?» al terminar · [ncBy] del dueño · [menores] historial
    # ====================================================================================================
    d, u = negocio_cobros("barberia", noAskFijo=True)
    d.update(cita("J1", "José Mora", "86345678", HOY, [("Corte", 7000)], st="Confirmada", time="09:00"))
    d.update(cita("J2", "Luisa Brenes", "87345678", HOY, [("Corte", 6000), ("Cejas", 1000)], st="Confirmada", time="10:00"))
    d.update(cita("H1", "José Mora", "86345678", dia(-20), [("Barba", 4000)], pays=[{"m": "Efectivo", "a": 4000, "at": 1}]))
    p = abrir_app(b, d, u, "turbo", antes=VIGIA_COBROS)

    b.ok("Al terminar («¿Cómo te pagó?»), la cita todavía no tiene pays (es la copia de la hoja)", marcar_lista(p, "J1", "José Mora") and "pays" not in db(p, "J1"))
    p.evaluate("()=>document.getElementById('pyNc').click()"); p.wait_for_timeout(300)
    h = hoja(p)
    b.ok("[nc] Recién marcada «Lista» sin pagos: «Ya no la vas a cobrar ₡7 000» y NO «Ya te pagó»",
         "¿Ya no la vas a cobrar?" in h and re.search(r"Ya no la vas a cobrar\s*₡7\D000", h) and "Ya te pagó" not in h and "sí sigue contando" not in h, h)
    p.evaluate("()=>document.getElementById('ncOk').click()"); p.wait_for_timeout(500)
    j1 = db(p, "J1")
    b.ok("[nc] …y al confirmar queda nc: 1 con pays: [] (lo que la hoja prometió)", j1.get("nc") == 1 and j1.get("pays") == [], j1)
    b.ok("[ncBy] Lo marcó el dueño: ncBy = «dueño»", j1.get("ncBy") == "dueño", j1)
    h = hoja(p)
    b.ok("[ncBy] Del dueño: «Pagos de la cita» dice «Marcaste…» y no «Marcada por»", "Marcaste que ya no la vas a cobrar" in h and "Marcada por" not in h, h)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)
    p.evaluate("()=>{SEL=ymd(new Date());renderAg()}"); p.wait_for_timeout(150)
    b.ok("[ncBy] Del dueño: la tarjeta no dice «Marcada por»", "Sin cobrar" in tarjeta(p, "J1") and "Marcada por" not in tarjeta(p, "J1").replace("marcada por", "Marcada por"), tarjeta(p, "J1"))

    # con un abono antes: la hoja dice lo que de verdad pagó
    b.ok("Luisa: al terminar sale «¿Cómo te pagó?»", marcar_lista(p, "J2", "Luisa Brenes"))
    p.evaluate("()=>{document.getElementById('pyA').value='3000';document.getElementById('pyG').click()}"); p.wait_for_timeout(500)
    p.evaluate("()=>document.getElementById('pyNc').click()"); p.wait_for_timeout(300)
    h = hoja(p)
    b.ok("[nc] Con un abono de ₡3 000 hecho en la misma hoja: «Ya te pagó ₡3 000» y «Ya no la vas a cobrar ₡4 000»",
         re.search(r"Ya te pagó\s*₡3\D000", h) and re.search(r"Ya no la vas a cobrar\s*₡4\D000", h), h)
    p.evaluate("()=>document.getElementById('ncNo').click()"); p.wait_for_timeout(300)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)

    # [menores] historial del cliente: lo cobrado y «Sin cobrar»
    p.evaluate("()=>{go('clientes');openCli(clients().find(c=>c.cli==='José Mora'))}"); p.wait_for_timeout(400)
    h = hoja(p)
    hist = h[h.find("Historial"):] if "Historial" in h else ""
    b.ok("[menores] Historial: la cita marcada dice ₡0 cobrado y «Sin cobrar ₡7 000» (no ₡7 000 como si se hubiera cobrado)",
         re.search(r"₡0\s*\n?\s*Sin cobrar ₡7\D000", hist) is not None and not re.search(r"Corte\s*\n?\s*₡7\D000", hist), hist)
    b.ok("[menores] Historial: la cita pagada normal sigue con su total (₡4 000)", re.search(r"Barba\s*\n?\s*₡4\D000", hist) is not None, hist)
    p.evaluate("()=>{closeSheet(true);go('agenda')}"); p.wait_for_timeout(300)
    b.ok("[nc/menores] sin errores ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()

    # ====================================================================================================
    # [ncBy] marcada por alguien del equipo · writeJob la conserva · «Volver a cobrarla» la borra · reglas
    # ====================================================================================================
    rules = open(os.path.join(RAIZ, "firestore.rules"), encoding="utf-8").read()
    web = re.search(r"function citaWebOk\(jid, d\) \{\s*return d\.keys\(\)\.hasOnly\(\[([^\]]*)\]\)", rules)
    self_ = re.search(r"function selfEdit\(\) \{[\s\S]*?affectedKeys\(\)\.hasOnly\(\[([^\]]*)\]\)", rules)
    claves_web = re.findall(r"'(\w+)'", web.group(1)) if web else []
    b.ok("[ncBy] Reglas: la página de reservas NO puede crear ncBy (citaWebOk es lista blanca y no la trae)", web and claves_web and "ncBy" not in claves_web, claves_web)
    b.ok("[ncBy] Reglas: el cliente con su link tampoco (selfEdit)", self_ and "ncBy" not in self_.group(1), self_ and self_.group(1))
    imit = open(os.path.join(RAIZ, "tools/pruebas/reservas/ayuda.py"), encoding="utf-8").read()
    jc = re.search(r"var J_CLAVES=\[([^\]]*)\]", imit)
    b.ok("[ncBy] Imitación del banco (REGLAS_JS): tampoco la deja", jc and '"ncBy"' not in jc.group(1), jc and jc.group(1))

    d, u = negocio_cobros("barberia", noAskFijo=True)
    d["own/" + EQUIPO] = {"biz": "U1", "rol": "equipo", "name": "Barbería El Legado"}
    d.update(cita("E1", "Kevin Rojas", "85456789", HOY, [("Corte degradado", 7000)], pays=[{"m": "Efectivo", "a": 2000, "at": AHORA}], time="11:00"))
    p = abrir_app(b, d, {"uid": "U2", "email": EQUIPO}, "turbo", antes=VIGIA_COBROS)
    b.ok("[ncBy] Entra alguien del equipo", p.evaluate("()=>ROL") == "equipo")
    p.evaluate("()=>debeSheet()"); p.wait_for_timeout(300)
    p.evaluate("()=>document.querySelector('#shC [data-dn]').click()"); p.wait_for_timeout(300)
    p.evaluate("()=>document.getElementById('ncOk').click()"); p.wait_for_timeout(500)
    e1 = db(p, "E1")
    b.ok("[ncBy] Marcada por el equipo: nc: 1, ncAt y ncBy = su correo", e1.get("nc") == 1 and e1.get("ncAt") and e1.get("ncBy") == EQUIPO, e1)
    p.evaluate("()=>{closeSheet(true);SEL=ymd(new Date());go('agenda');renderAg()}"); p.wait_for_timeout(300)
    t = tarjeta(p, "E1")
    b.ok("[ncBy] Tarjeta: «Sin cobrar ₡5 000» y «Marcada por %s»" % EQUIPO, "Sin cobrar ₡5" in t.replace(" ", " ").replace("\xa0", " ") and ("arcada por " + EQUIPO) in t, t)
    p.evaluate("()=>openJob(JOBS.find(x=>x._id==='E1'))"); p.wait_for_timeout(400)
    b.ok("[ncBy] Detalle de la cita: «Marcada por …»", ("arcada por " + EQUIPO) in hoja(p), hoja(p)[:300])
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)
    p.evaluate("()=>paySheet(JOBS.find(x=>x._id==='E1'))"); p.wait_for_timeout(300)
    h = hoja(p)
    b.ok("[ncBy] «Pagos de la cita»: dice quién la marcó (no «Marcaste»)", ("arcada por " + EQUIPO) in h and "Marcaste" not in h, h)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)

    # writeJob la conserva: editar la nota, pasar a Confirmada y volver a «Lista»
    p.evaluate("()=>openJob(JOBS.find(x=>x._id==='E1'))"); p.wait_for_timeout(400)
    p.evaluate("()=>{document.getElementById('jN').value='Se fue sin pagar';document.getElementById('jSave').click()}"); p.wait_for_timeout(800)
    e1 = db(p, "E1")
    b.ok("[ncBy] Editar la cita (writeJob) conserva nc y ncBy", e1.get("note") == "Se fue sin pagar" and e1.get("nc") == 1 and e1.get("ncBy") == EQUIPO, e1)
    for st in ("Confirmada", "Lista"):
        p.evaluate("st=>{closeSheet(true);SEL=ymd(new Date());go('agenda');renderAg();var s=document.querySelector('#dayList [data-st=\"E1\"]');s.value=st;s.dispatchEvent(new Event('change'))}", st)
        esperar(p, "st=>(window.__DB['biz/U1/jobs/E1']||{}).st===st", 3000)
        p.wait_for_timeout(600)
    e1 = db(p, "E1")
    b.ok("[ncBy] Pasar a Confirmada y volver a «Lista» conserva la marca (nc y ncBy)", e1.get("st") == "Lista" and e1.get("nc") == 1 and e1.get("ncBy") == EQUIPO, e1)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)

    # «Volver a cobrarla» la borra
    p.evaluate("()=>paySheet(JOBS.find(x=>x._id==='E1'))"); p.wait_for_timeout(300)
    p.evaluate("()=>document.getElementById('pyNcU').click()"); p.wait_for_timeout(500)
    e1 = db(p, "E1")
    loc = p.evaluate("()=>{var j=JOBS.find(x=>x._id==='E1');return {tiene:'ncBy' in j,tipo:typeof j.ncBy}}")
    b.ok("[ncBy] «Volver a cobrarla»: nc: 0 y ncBy se borra (en Firestore y en la copia de la app)", e1.get("nc") == 0 and "ncBy" not in e1 and not loc["tiene"], (e1, loc))
    b.ok("[ncBy] …y la hoja vuelve a cobrar sin «Marcada por»", p.evaluate("()=>!!document.getElementById('pyG')") and "arcada por" not in hoja(p), hoja(p))
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)
    b.ok("[ncBy] Las citas no reciben wa*", not [w for w in b.escrituras(p, "biz/U1/jobs/") if w[2] and [k for k in w[2] if re.match(r"^wa[A-Z]", k)]])
    b.ok("[ncBy] sin errores ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()

    # ====================================================================================================
    # [imagen] compartir la imagen no marca rv · [aviso] toast() suelta los toques
    # ====================================================================================================
    d, u = negocio_cobros("barberia", rev=REV, noAskFijo=True)
    d.update(cita("R1", "Ana Pérez", "88881111", HOY, [("Corte", 8000)], pays=[{"m": "SINPE", "a": 8000, "at": 1}]))
    d.update(cita("R2", "Luis Mora", "87772222", HOY, [("Corte", 8000)], pays=[{"m": "Efectivo", "a": 8000, "at": 1}], time="10:00"))
    p = abrir_app(b, d, u, "arranque", antes=VIGIA_COBROS)
    p.evaluate("()=>paySheet(JOBS.find(x=>x._id==='R1'))"); p.wait_for_timeout(300)
    p.evaluate("()=>{window.__PUEDE_COMPARTIR=true;document.getElementById('pyRI').click()}")
    esperar(p, "()=>!!document.getElementById('rcI')&&!document.getElementById('rcS').disabled", 8000)
    p.evaluate("()=>document.getElementById('rcS').click()"); p.wait_for_timeout(400)
    b.ok("[imagen] Compartir la imagen del recibo: se comparte el PNG", len(p.evaluate("()=>window.__SHARE")) == 1)
    b.ok("[imagen] …y NO marca rv (la imagen no lleva el link de reseñas)", "rv" not in db(p, "R1"), db(p, "R1"))
    p.evaluate("()=>document.getElementById('rcB').click()"); p.wait_for_timeout(300)
    p.evaluate("()=>document.getElementById('pyRW').click()"); p.wait_for_timeout(300)
    b.ok("[imagen] Control: el recibo en TEXTO (lleva la reseña) sí marca rv", db(p, "R1").get("rv") == 1)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(400)

    def lupa():
        return p.evaluate("()=>{var s=document.getElementById('srTop').getBoundingClientRect(),e=document.elementFromPoint(s.left+s.width/2,s.top+s.height/2);return !!e&&(e.id==='srTop'||document.getElementById('srTop').contains(e))}")

    p.evaluate("()=>{go('agenda');renderAg()}"); p.wait_for_timeout(200)
    b.ok("[aviso] Control: sin avisos, la lupa se toca", lupa())
    for nombre, js in (("«¡Pagado completo!» (Enviar recibo)", "()=>pagoToast(JOBS.find(x=>x._id==='R2'))"), ("«Deshacer»", "()=>undoToast('Cita borrada',function(){})")):
        p.evaluate(js); p.wait_for_timeout(400)
        p.evaluate("()=>toast('Día abierto otra vez ✓')"); p.wait_for_timeout(2900)  # el aviso corto se va a los 2,4 s; el de 6 s ya no
        st = p.evaluate("()=>{var t=document.getElementById('toast');return {cls:t.className,pe:getComputedStyle(t).pointerEvents,boton:!!t.querySelector('.ub')}}")
        b.ok("[aviso] %s + otro aviso antes de 6 s: el aviso que se fue no queda tocable (sin act ni botón)" % nombre, "act" not in st["cls"].split() and st["pe"] == "none" and not st["boton"], st)
        b.ok("[aviso] %s + otro aviso: la lupa (#srTop) sigue recibiendo el toque" % nombre, lupa())
    # «Deshacer» y «Enviar recibo» siguen funcionando solos
    p.evaluate("()=>{window.__UNDO=0;undoToast('Cita borrada',function(){window.__UNDO=1})}"); p.wait_for_timeout(300)
    p.evaluate("()=>document.querySelector('#toast .ub').click()"); p.wait_for_timeout(200)
    b.ok("[aviso] «Deshacer» sigue funcionando", p.evaluate("()=>window.__UNDO") == 1)
    p.evaluate("()=>pagoToast(JOBS.find(x=>x._id==='R2'))"); p.wait_for_timeout(300)
    st = p.evaluate("()=>{var t=document.getElementById('toast');return {cls:t.className,pe:getComputedStyle(t).pointerEvents,a:(t.querySelector('a.ub')||{}).href||''}}")
    b.ok("[aviso] «🧾 Enviar recibo» sigue tocable mientras se ve", "act" in st["cls"] and st["pe"] == "auto" and "whatsapp" in st["a"], st)
    p.evaluate("()=>document.querySelector('#toast .ub').click()"); p.wait_for_timeout(300)
    b.ok("[aviso] …y abre WhatsApp con el recibo", len(p.evaluate("()=>window.__WA")) >= 2)
    b.ok("[imagen/aviso] sin errores ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()

    # ====================================================================================================
    # [resguardo] debe() y «Quedó debiendo todo» no pisan un pago de otro teléfono · cita borrada no se recrea
    # ====================================================================================================
    d, u = negocio_cobros("barberia", noAskFijo=True)
    d.update(cita("D1", "Pedro Solís", "84001122", HOY, [("Corte", 8000)], st="Confirmada", time="09:00"))
    d.update(cita("D2", "Marta Chaves", "84003344", HOY, [("Corte", 8000)], st="Confirmada", time="10:00"))
    d.update(cita("D3", "Rafa Quesada", "84005566", HOY, [("Corte", 8000)], st="Confirmada", time="11:00"))
    d.update(cita("D4", "Sofía Arias", "84007788", HOY, [("Corte", 8000)], pays=[{"m": "Efectivo", "a": 3000, "at": AHORA}], time="12:00"))
    d.update(cita("D5", "Iván Rojas", "84009900", HOY, [("Corte", 8000)], st="Confirmada", time="13:00"))
    p = abrir_app(b, d, u, "turbo", antes=VIGIA_COBROS)

    # debe(): «Mandarle el cobro» con un pago que otro teléfono anotó mientras la hoja estaba abierta
    marcar_lista(p, "D1", "Pedro Solís")
    otro_telefono(p, "D1", [{"m": "SINPE", "a": 5000, "at": AHORA}])
    p.evaluate("()=>document.getElementById('pyW').click()"); p.wait_for_timeout(700)
    d1 = db(p, "D1")
    b.ok("[resguardo] «Mandarle el cobro» no borra el pago de ₡5 000 que anotó otro teléfono", [x["a"] for x in d1.get("pays", [])] == [5000], d1)
    h = hoja(p)
    b.ok("[resguardo] …y la hoja se pone al día (Pagado ₡5 000, le falta ₡3 000)", re.search(r"Pagado\s*₡5\D000", h) and re.search(r"Le falta pagar\s*₡3\D000", h), h)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)
    # control: sin pago de otro teléfono, debe() sí anota pays: [] (queda en «Te deben»), con update
    marcar_lista(p, "D5", "Iván Rojas")
    n0 = len(b.escrituras(p, "biz/U1/jobs/D5"))
    p.evaluate("()=>document.getElementById('pyW').click()"); p.wait_for_timeout(600)
    w = b.escrituras(p, "biz/U1/jobs/D5")[n0:]
    b.ok("[resguardo] Control: sin pagos de otro lado, «Mandarle el cobro» anota pays: [] con update (no set)", db(p, "D5").get("pays") == [] and w and all(x[0] == "update" for x in w), w)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)

    # «Quedó debiendo todo» con un pago de otro teléfono
    marcar_lista(p, "D2", "Marta Chaves")
    otro_telefono(p, "D2", [{"m": "Efectivo", "a": 8000, "at": AHORA}])
    p.evaluate("()=>document.getElementById('pyD').click()"); p.wait_for_timeout(600)
    d2 = db(p, "D2")
    b.ok("[resguardo] «Quedó debiendo todo» no borra el pago completo que anotó otro teléfono", [x["a"] for x in d2.get("pays", [])] == [8000], d2)
    b.ok("[resguardo] …y avisa que ya tenía un pago anotado", "otro teléfono" in p.evaluate("()=>document.getElementById('toast').textContent"), p.evaluate("()=>document.getElementById('toast').textContent"))
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)

    # cita borrada desde otro teléfono con la hoja abierta: no se recrea
    marcar_lista(p, "D3", "Rafa Quesada")
    p.evaluate("()=>db.doc('biz/U1/jobs/D3').delete()"); p.wait_for_timeout(300)
    p.evaluate("()=>{document.getElementById('pyA').value='8000';document.getElementById('pyG').click()}"); p.wait_for_timeout(600)
    b.ok("[resguardo] Registrar un pago en una cita borrada desde otro teléfono NO la vuelve a crear", db(p, "D3") is None, db(p, "D3"))
    b.ok("[resguardo] …y avisa amable que la cita ya no existe", "ya no existe" in p.evaluate("()=>(document.getElementById('pyE')||{}).textContent||''"), p.evaluate("()=>(document.getElementById('pyE')||{}).textContent||''"))
    p.evaluate("()=>document.getElementById('pyD')&&document.getElementById('pyD').click()"); p.wait_for_timeout(500)
    p.evaluate("()=>document.getElementById('pyW')&&document.getElementById('pyW').click()"); p.wait_for_timeout(500)
    b.ok("[resguardo] «Quedó debiendo todo» y «Mandarle el cobro» tampoco la recrean", db(p, "D3") is None)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)
    # quitar un pago (✕) de una cita borrada
    p.evaluate("()=>paySheet(JOBS.find(x=>x._id==='D4'))"); p.wait_for_timeout(300)
    p.evaluate("()=>db.doc('biz/U1/jobs/D4').delete()"); p.wait_for_timeout(300)
    p.evaluate("()=>document.querySelector('#shC [data-rp]').click()"); p.wait_for_timeout(600)
    b.ok("[resguardo] Quitar un pago de una cita borrada no la recrea y avisa", db(p, "D4") is None and "ya no existe" in p.evaluate("()=>(document.getElementById('pyE')||{}).textContent||''"))
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)
    sets = [x for x in b.escrituras(p, "biz/U1/jobs/") if x[0] == "set" and x[2] and set(x[2].keys()) <= {"pays", "st"}]
    b.ok("[resguardo] Los pagos ya no se guardan con set (que puede crear la cita)", not sets, sets[:2])
    b.ok("[resguardo] sin errores (las promesas rechazadas tienen quien las atienda) ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()

    # ====================================================================================================
    # [píxel] autoConfig apagado antes del init, en el HTML y en la cola real
    # ====================================================================================================
    app = open(os.path.join(RAIZ, "app/index.html"), encoding="utf-8").read()
    b.ok("[píxel] app/index.html: fbq('set','autoConfig',false,…) justo antes del init del mismo píxel",
         re.search(r"fbq\('set','autoConfig',false,'(\d+)'\);fbq\('init','\1'\)", app) is not None and app.count("fbq('init'") == 1, re.findall(r"fbq\([^)]*\)", app)[:4])

    # ====================================================================================================
    # [menores] asistente (ver_agenda) · reciboJs() reintenta · nombres con pares sustitutos
    # ====================================================================================================
    d, u = negocio_cobros("barberia", noAskFijo=True)
    d.update(cita("A1", "Fabián Castro", "81890123", HOY, [("Corte", 6000)], pays=[{"m": "SINPE", "a": 1000, "at": AHORA}], nc=1, ncAt=AHORA, ncBy="dueño", time="09:00"))
    d.update(cita("A2", "Paula Vargas", "84567890", HOY, [("Corte", 5000)], pays=[{"m": "SINPE", "a": 5000, "at": AHORA}], time="10:00"))
    p = abrir_ia(b, d, u, "turbo", antes=VIGIA_COBROS)
    cola(p, R(U("v1", "ver_agenda", desde=HOY, hasta=HOY)), R(T("Listo.")))
    chat(p)
    manda(p, "¿Qué tengo hoy?")
    r1 = json.loads(resultado(p, "v1") or "{}")
    cs = {c["cliente"]: c for c in r1.get("citas", [])}
    fa, pa = cs.get("Fabián Castro", {}), cs.get("Paula Vargas", {})
    b.ok("[menores] Asistente (ver_agenda): la cita marcada trae lo cobrado (₡1 000) y lo que ya no se cobra (₡5 000)", fa.get("cobrado") == 1000 and fa.get("sin_cobrar") == 5000 and fa.get("total") == 6000, fa)
    b.ok("[menores] …una cita normal no trae esos campos", pa and "sin_cobrar" not in pa and "cobrado" not in pa, pa)
    raw = resultado(p, "v1") or ""
    b.ok("[menores] …y nunca un teléfono del cliente", not re.search(r"8189\s?0123|8456\s?7890", raw), raw[:200])
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)

    # La primera vez recibo.js llega «cargado» pero sin RECIBO (archivo cortado, otra versión en caché…): se cambia ese <script> por uno
    # que carga sin definir RECIBO (con el service worker de la app, page.route no ve el pedido). La segunda vez, el de verdad.
    p.evaluate("""()=>{window.__VACIO=0;var ap=document.body.appendChild;document.body.appendChild=function(x){
      if(x&&x.tagName==='SCRIPT'&&/recibo\\.js/.test(x.src)&&!window.__VACIO){window.__VACIO=1;x.src='data:text/javascript,window.__RECIBO_VACIO%3D1'}return ap.call(this,x)}}""")
    r = p.evaluate("()=>reciboJs().then(()=>'ok',()=>'falló')")
    r2 = p.evaluate("()=>reciboJs().then(X=>typeof X.blob,()=>'falló')")
    b.ok("[menores] reciboJs(): si recibo.js carga sin RECIBO falla esa vez, y la siguiente vuelve a intentar y funciona",
         r == "falló" and r2 == "function" and p.evaluate("()=>window.__VACIO===1&&window.__RECIBO_VACIO===1"), (r, r2))

    # anchos y letras de todos los textos del recibo: con «𝐌𝐨𝐫𝐚» (letras de 2 unidades UTF-16) el código de antes cortaba a veces entre
    # las dos. Se revisa en el navegador: al pasar a Python un carácter roto se convierte en «�» y ya no se ve.
    ROTO = "/[\\ud800-\\udbff](?![\\udc00-\\udfff])|(^|[^\\ud800-\\udbff])[\\udc00-\\udfff]/"
    lin = p.evaluate("""()=>{var c=document.createElement('canvas').getContext('2d'),out=[],R=%s;
      ['500 34px system-ui','800 54px system-ui','600 32px system-ui','500 27px system-ui'].forEach(function(f){c.font=f;
        for(var w=40;w<900;w+=7)for(var n=1;n<=3;n++)['𝐌𝐨𝐫𝐚'.repeat(40),'Ana '+'𝐌𝐨𝐫𝐚'.repeat(40)+' Pérez','𝐌𝐨𝐫𝐚 𝐌𝐨𝐫𝐚 '.repeat(20)].forEach(function(t){out=out.concat(RECIBO.lineas(c,t,w,n))})});
      return {n:out.length,roto:out.filter(function(l){return R.test(l)}).length,mora:out.filter(function(l){return l.indexOf('𝐌')>=0}).length}}""" % ROTO)
    b.ok("[menores] recibo.js: «𝐌𝐨𝐫𝐚» repetido se parte sin cortar un par sustituto (%d renglones, ninguno roto)" % lin["n"], lin["n"] > 1000 and lin["mora"] > 1000 and lin["roto"] == 0, lin)
    v = p.evaluate("""async ()=>{var X=await reciboJs(),o=CanvasRenderingContext2D.prototype.fillText,L=[],R=%s;
      CanvasRenderingContext2D.prototype.fillText=function(t){L.push(String(t));return o.apply(this,arguments)};
      try{await X.dibujar(Object.assign(reciboVista(JOBS.find(x=>x._id==='A2')),{neg:'𝐌𝐨𝐫𝐚'.repeat(30),cli:'𝐌𝐨𝐫𝐚'.repeat(30)}))}finally{CanvasRenderingContext2D.prototype.fillText=o}
      return {n:L.length,roto:L.filter(function(l){return R.test(l)}).length,corte:L.some(function(l){return l.indexOf('𝐌')>=0&&/…$/.test(l)})}}""" % ROTO)
    b.ok("[menores] La imagen del recibo con negocio y cliente «𝐌𝐨𝐫𝐚…» no dibuja caracteres rotos", v["n"] > 5 and v["roto"] == 0 and v["corte"], v)
    b.ok("[menores] sin errores ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()
