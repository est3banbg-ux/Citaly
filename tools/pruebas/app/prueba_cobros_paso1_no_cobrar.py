"""Cobros, paso 1 · ajuste del 9 dic (visto bueno de Esteban): «Ya no la voy a cobrar» (no se llama «perdonar»).

- Sale por cita en «Te deben» (también la de varias citas y la del Cierre de caja) y en «Pagos de la cita» cuando hay saldo.
- Pide confirmación con una hoja de la app (nunca confirm()) que dice claro que NO cuenta como plata cobrada. «Cancelar» no escribe
  nada y vuelve a donde estaba.
- Marca la cita con nc: 1 y ncAt. Esa cita deja de salir en «Te deben», en la pastilla #hDebe, en «por cobrar» del cierre y de
  Números, y lo que faltaba NO suma como plata en ningún lado: cobrado del cierre, ingresos de monthSums/Números, asistente (ia.js).
  Los abonos que ya hizo esa cita sí siguen contando como cobrados.
- La tarjeta de la cita dice «Sin cobrar ₡X» en vez de «⏳ Debe». «Volver a cobrarla» (en «Pagos de la cita») la devuelve.
- La marca sobrevive a editar la cita (writeJob guarda con merge). Marcada al terminar («¿Cómo te pagó?», sin pagos anotados) deja
  pays: [], así lo que no se cobró tampoco cuenta como cobrado.
- Reglas: el dueño y su equipo pueden escribir nc/ncAt (update de jobs sin lista de claves) y la página de reservas NO puede crearlas
  (citaWebOk es lista blanca; la imitación del banco tampoco las deja). firestore.rules no cambia.
"""
import json, os, re, sys, time
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import html_mal, esperar
from comun.base import RAIZ
from prueba_cobros_paso1_aviso import ambas_agendas, marcar_lista, abrir_ficha
from cobros_ayuda import VIGIA_COBROS, negocio_cobros, cita, HOY, dia
from ia_ayuda import abrir as abrir_ia, cola, R, U, T, chat, manda, resultado

AHORA = int(time.time() * 1000)


def num(s):
    return int(re.sub(r"\D", "", s or "") or 0)


def hoja(p):
    return p.evaluate("()=>document.getElementById('sh').classList.contains('on')?document.getElementById('shC').innerText:''")


def db(p, jid):
    return p.evaluate("id=>window.__DB['biz/U1/jobs/'+id]", jid)


def tocar_nc(p, nombre, k=0):
    """Toca «Ya no la voy a cobrar» de la k-ésima cita del cliente `nombre` en la lista abierta («Te deben» o el cierre)."""
    cliente = p.locator("#sh.on .dbI").filter(has=p.get_by_text(nombre, exact=True))
    cliente.locator("[data-dn]").nth(k).click()


def estrella(p, fecha, servicio):
    """Lo que suma `servicio` en «Servicios estrella» (Números → Ganancia) del mes de `fecha`."""
    return p.evaluate("""([f,s])=>{var d=pd(f);MON=new Date(d.getFullYear(),d.getMonth(),1);go('numeros');NUM.show('gan');
      var r=[...document.querySelectorAll('#top .li')].map(x=>[x.querySelector('span').firstChild.textContent.trim(),x.querySelector('b').textContent]).filter(x=>x[0]===s);
      MON=new Date();MON.setDate(1);go('agenda');return r.length?r[0][1]:''}""", [fecha, servicio])


def mes_inc(p, fecha):
    return p.evaluate("f=>{var d=pd(f);return monthSums(d.getFullYear(),d.getMonth()).inc}", fecha)


def revisar(b):
    # ---------- reglas (sin cambiar firestore.rules) ----------
    rules = open(os.path.join(RAIZ, "firestore.rules"), encoding="utf-8").read()
    web = re.search(r"function citaWebOk\(jid, d\) \{\s*return d\.keys\(\)\.hasOnly\(\[([^\]]*)\]\)", rules)
    self_ = re.search(r"function selfEdit\(\) \{[\s\S]*?affectedKeys\(\)\.hasOnly\(\[([^\]]*)\]\)", rules)
    jobs = re.search(r"match /jobs/\{jid\} \{([\s\S]*?)\n      \}", rules)
    claves_web = re.findall(r"'(\w+)'", web.group(1)) if web else []
    b.ok("Reglas: la página de reservas NO puede crear nc/ncAt (citaWebOk es lista blanca y no las trae)", web and claves_web and "nc" not in claves_web and "ncAt" not in claves_web, claves_web)
    claves_cliente = re.findall(r"'(\w+)'", self_.group(1)) if self_ else []
    b.ok("Reglas: el cliente con su link tampoco puede cambiarlas (selfEdit solo date, time, st, key, chg, chgAt)",
         set(claves_cliente) == {"date", "time", "st", "key", "chg", "chgAt"}, claves_cliente)
    # El dueño sigue siendo una alternativa independiente. El acceso con enlace exige
    # además que se valide el cambio y se liberen los bloques correspondientes.
    permisos = re.findall(r"allow\s+update:\s*if\s*([^;]+);", jobs.group(1)) if jobs else []
    esperado = ("isOwner(bid)||(selfEdit()&&cambioOk(jid,resource.data,request.resource.data)"
                "&&soltados(jid,resource.data,request.resource.data))")
    b.ok("Reglas: el dueño y su equipo (isOwner) actualizan la cita sin lista de claves",
         [re.sub(r"\s+", "", permiso) for permiso in permisos] == [esperado], permisos)
    imit = open(os.path.join(RAIZ, "tools/pruebas/reservas/ayuda.py"), encoding="utf-8").read()
    jc = re.search(r"var J_CLAVES=\[([^\]]*)\]", imit)
    b.ok("Imitación del banco (REGLAS_JS): tampoco deja nc/ncAt en una cita de la página", jc and '"nc"' not in jc.group(1) and '"ncAt"' not in jc.group(1), jc and jc.group(1))

    # ---------- datos ----------
    d, u = negocio_cobros("barberia", noAskFijo=True)
    d.update(cita("K1", "Kevin Rojas", "85456789", dia(-3), [("Corte degradado", 7000)], pays=[{"m": "Efectivo", "a": 2000, "at": 1}]))
    d.update(cita("K2", "Kevin Rojas", "85456789", HOY, [("Corte", 6000), ("Cejas", 1500)], pays=[{"m": "SINPE", "a": 3000, "at": AHORA}], time="10:00"))
    d.update(cita("F1", "Fabián Castro", "81890123", dia(-6), [("Corte", 6000)], pays=[]))
    d.update(cita("A1", "Ana Pérez", "88881111", HOY, [("Corte", 8000)], pays=[], time="11:00"))
    d.update(cita("J1", "José Mora", "86345678", HOY, [("Corte", 7000)], st="Confirmada", time="12:00"))
    d.update(cita("P1", "Paula Vargas", "84567890", HOY, [("Corte", 5000)], pays=[{"m": "SINPE", "a": 5000, "at": AHORA}], time="09:00"))
    p = abrir_ia(b, d, u, "turbo", antes=VIGIA_COBROS)
    p.evaluate("()=>{go('agenda');renderAg()}")
    if p.sencilla:
        mas = p.locator('#snAg [data-a="mas"]')
        mas.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
        mas.click()
    p.locator("#hDebe").wait_for()
    t0 = p.evaluate("()=>(document.getElementById('hDebe')||{}).textContent||''")
    b.ok("Antes: «Te deben ₡23 500 · 3 clientes»", num(t0.split("·")[0]) == 23500 and "3 clientes" in t0, t0)
    inc0 = {f: mes_inc(p, f) for f in (dia(-6), dia(-3), HOY)}
    top0 = num(estrella(p, dia(-6), "Corte"))
    c0 = p.evaluate("()=>{var c=cierreTxt(ymd(new Date()));return {tot:c.tot,due:c.due}}")
    b.ok("Antes: cierre de hoy cobrado ₡8 000 (Paula + abono de Kevin) y por cobrar ₡12 500", c0 == {"tot": 8000, "due": 12500}, c0)

    # ---------- «Te deben»: el botón en cada cita, Cancelar no escribe nada ----------
    p.locator("#hDebe").evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
    p.click("#hDebe"); p.wait_for_timeout(300)
    b.ok("«Te deben»: «Ya no la voy a cobrar» en CADA cita (también las 2 de Kevin)", p.evaluate("()=>document.querySelectorAll('#shC [data-dn]').length") == 4
         and p.evaluate("()=>[...document.querySelectorAll('#shC [data-dn]')].every(x=>x.textContent==='Ya no la voy a cobrar')"))
    conf0 = p.evaluate("()=>window.__CONF")
    tocar_nc(p, "Fabián Castro"); p.wait_for_timeout(300)
    h = hoja(p)
    b.ok("La confirmación es una hoja de la app (sin confirm()) y dice claro que no cuenta como plata cobrada",
         p.evaluate("()=>window.__CONF") == conf0 and "¿Ya no la vas a cobrar?" in h and "no cuentan como plata cobrada" in h and "Fabián Castro" in h and re.search(r"Ya no la vas a cobrar\s*₡6\D000", h), h)
    n0 = len(b.escrituras(p, "biz/U1/jobs/"))
    p.click("#sh.on #ncNo"); p.wait_for_timeout(300)
    b.ok("«Cancelar»: vuelve a «Te deben» y no escribe nada", hoja(p).startswith("⏳ Te deben") and "Fabián" in hoja(p) and len(b.escrituras(p, "biz/U1/jobs/")) == n0 and "nc" not in db(p, "F1"), hoja(p)[:80])

    # ---------- marcar: Fabián (sin abonos) y la cita vieja de Kevin (con abono de ₡2 000) ----------
    tocar_nc(p, "Fabián Castro"); p.wait_for_timeout(300)
    p.click("#sh.on #ncOk"); p.wait_for_timeout(500)
    f1 = db(p, "F1")
    b.ok("Confirmar: la cita queda con nc: 1 y ncAt", f1.get("nc") == 1 and isinstance(f1.get("ncAt"), (int, float)) and f1.get("ncAt") > 0 and f1.get("st") == "Lista" and f1.get("pays") == [], f1)
    h = hoja(p)
    b.ok("…vuelve a «Te deben» sin Fabián: ₡17 500 entre 2 clientes", h.startswith("⏳ Te deben") and "Fabián" not in h and re.search(r"₡17\D500 entre 2 clientes", h), h[:120])
    tocar_nc(p, "Kevin Rojas", 0); p.wait_for_timeout(300)
    h = hoja(p)
    b.ok("Cita con abono: la hoja dice lo que ya pagó (₡2 000) y que eso sí sigue contando", re.search(r"Ya te pagó\s*₡2\D000", h) and re.search(r"Ya no la vas a cobrar\s*₡5\D000", h) and "sí sigue contando" in h, h)
    p.click("#sh.on #ncOk"); p.wait_for_timeout(500)
    k = p.evaluate("()=>[...document.querySelectorAll('#shC .dbI')].map(c=>({n:c.querySelector('.dbN b').textContent,m:c.querySelector('.dbM').textContent,j:c.querySelectorAll('.dbJ').length}))")
    kv = [x for x in k if x["n"] == "Kevin Rojas"]
    b.ok("Kevin queda solo con la de hoy (₡4 500, sin filas por cita)", db(p, "K1").get("nc") == 1 and kv and num(kv[0]["m"]) == 4500 and kv[0]["j"] == 0, k)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)

    # ---------- dónde ya no sale y dónde no suma ----------
    p.evaluate("()=>{go('agenda');renderAg()}")
    t = p.evaluate("()=>(document.getElementById('hDebe')||{}).textContent||''")
    b.ok("Pastilla de hoy: «Te deben ₡12 500 · 2 clientes»", num(t.split("·")[0]) == 12500 and "2 clientes" in t, t)
    b.ok("debts(): ni Fabián ni la cita vieja de Kevin", p.evaluate("()=>debts().reduce((a,x)=>a+x.due,0)") == 12500 and not p.evaluate("()=>debts().some(x=>x.jobs.some(j=>j._id==='F1'||j._id==='K1'))"))
    b.ok("valOf: la cita vale lo que de verdad pagó (Fabián ₡0, Kevin ₡2 000)", p.evaluate("()=>[valOf(JOBS.find(x=>x._id==='F1')),valOf(JOBS.find(x=>x._id==='K1'))]") == [0, 2000])
    # lo que baja cada mes (Fabián ₡6 000 y la cita vieja de Kevin ₡5 000; pueden caer en el mismo mes o no)
    resta = {}
    for f, r in ((dia(-6), 6000), (dia(-3), 5000)):
        resta[f[:7]] = resta.get(f[:7], 0) + r
    ok_m = all(mes_inc(p, f) == inc0[f] - resta.get(f[:7], 0) for f in inc0)
    b.ok("monthSums (ingresos del mes): baja exactamente lo que ya no se va a cobrar (₡6 000 + ₡5 000)", ok_m, ({f: mes_inc(p, f) for f in inc0}, inc0, resta))
    top1 = num(estrella(p, dia(-6), "Corte"))
    b.ok("Números → «Servicios estrella»: el corte de Fabián (₡6 000, sin pagar) ya no suma", top0 > 0 and top1 == top0 - 6000, (top0, top1))
    p.evaluate("([f])=>{SEL=f;renderAg()}", [dia(-3)]); p.wait_for_timeout(200)
    if p.sencilla:
        p.click('#snAg [data-a="alterna"][aria-expanded="false"]')
        fila = p.locator('#snAg .sn-fi[data-i="K1"]')
        fila.wait_for()
        b.ok("Sencilla: la fila resumida de la cita sin cobrar ya no muestra deuda",
             "Kevin Rojas" in fila.inner_text() and "Debe" not in fila.inner_text(), fila.inner_text())
        grupo = p.locator('#snAg [data-a="alterna"]').inner_text()
        b.ok("Sencilla: el grupo de atendidas suma solo el abono de ₡2 000",
             "1 atendida" in grupo and num(grupo.split("·")[-1]) == 2000, grupo)
        print("K1. Grupo y fila resumida", grupo, " ".join(fila.inner_text().split()))
        importe = fila.locator("em:visible")
        marca = fila.locator("span small:visible").filter(has_text=re.compile(r"^Sin cobrar\s+₡5\s000$"))
        b.ok("Sencilla: K1 muestra el abono de ₡2 000 y «Sin cobrar ₡5 000» en la misma fila",
             importe.count() == 1 and " ".join(importe.inner_text().split()) == "₡2 000"
             and marca.count() == 1 and "₡7 000" not in " ".join(fila.inner_text().split()), fila.inner_text())
    detalle = p.locator('#dayList [data-py="K1"]')
    detalle.wait_for()
    bt = detalle.inner_text()
    b.ok("Tarjeta de la cita: «Sin cobrar ₡5 000» en vez de «⏳ Debe»", bt.startswith("Sin cobrar") and num(bt) == 5000 and "Debe" not in bt, bt)
    b.ok("Cierre de ese día: «por cobrar» ₡0 (la cita ya no se cobra)", p.evaluate("([f])=>cierreTxt(f).due", [dia(-3)]) == 0)
    # Números → Ganancia → Cobros
    p.evaluate("()=>{go('numeros');NUM.show('gan')}"); p.wait_for_timeout(400)
    cobros = p.locator('[data-k="cobros"] .nch')
    if cobros.get_attribute("aria-expanded") != "true":
        cobros.click()
    p.locator(".ntl.ntap").wait_for()
    tile = p.locator(".ntl.ntap").inner_text()
    b.ok("Números → «Por cobrar»: ₡12 500 (sin lo que ya no se cobra)", num(tile.split("\n")[1] if "\n" in tile else tile) == 12500, tile)
    p.evaluate("()=>go('agenda')"); p.wait_for_timeout(200)

    # ---------- «Pagos de la cita»: marcar con saldo y «Volver a cobrarla» ----------
    p.evaluate("()=>{SEL=ymd(new Date());renderAg()}")
    if p.sencilla:
        abrir_ficha(p, "K2")
        p.click('#sh.on #snH [data-a="cobrar"][data-i="K2"]')
    else:
        p.click('#dayList [data-py="K2"]')
    p.locator("#sh.on #pyNc").wait_for()
    b.ok("«Pagos de la cita» con saldo: trae «Ya no la voy a cobrar»", p.evaluate("()=>!!document.getElementById('pyNc')&&!!document.getElementById('pyG')"))
    p.click("#sh.on #pyNc"); p.wait_for_timeout(300)
    b.ok("…abre la misma confirmación", "¿Ya no la vas a cobrar?" in hoja(p) and re.search(r"Ya no la vas a cobrar\s*₡4\D500", hoja(p)), hoja(p))
    p.click("#sh.on #ncOk"); p.wait_for_timeout(500)
    h = hoja(p)
    b.ok("Al confirmar vuelve a «Pagos de la cita»: «Ya no la vas a cobrar ₡4 500», sin formulario de pago y con «Volver a cobrarla»",
         "Pagos de la cita" in h and re.search(r"Ya no la vas a cobrar\s*₡4\D500", h) and p.evaluate("()=>!document.getElementById('pyG')&&!!document.getElementById('pyNcU')") and db(p, "K2").get("nc") == 1, h)
    c1 = p.evaluate("()=>{var c=cierreTxt(ymd(new Date()));return {tot:c.tot,due:c.due}}")
    b.ok("Cierre de hoy: el abono de ₡3 000 sigue como cobrado (₡8 000) y por cobrar baja a ₡8 000", c1 == {"tot": 8000, "due": 8000}, c1)
    p.click("#sh.on #pyNcU"); p.wait_for_timeout(500)
    b.ok("«Volver a cobrarla»: nc: 0, vuelve el formulario de pago y la cita vuelve a «Te deben» (₡4 500)",
         db(p, "K2").get("nc") == 0 and p.evaluate("()=>!!document.getElementById('pyG')&&!!document.getElementById('pyNc')") and p.evaluate("()=>debts().some(x=>x.jobs.some(j=>j._id==='K2'&&dueOf(j)===4500))"))
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)

    # ---------- la marca sobrevive a editar la cita ----------
    p.evaluate("()=>openJob(JOBS.find(x=>x._id==='F1'))"); p.wait_for_timeout(400)
    p.fill("#sh.on #jN", "Le regalé el corte")
    p.click("#sh.on #jSave"); p.wait_for_timeout(800)
    f1 = db(p, "F1")
    b.ok("Editar la cita (writeJob) no borra la marca: sigue nc: 1 y fuera de «Te deben»", f1.get("note") == "Le regalé el corte" and f1.get("nc") == 1 and not p.evaluate("()=>debts().some(x=>x.jobs.some(j=>j._id==='F1'))"), f1)

    # ---------- al terminar («¿Cómo te pagó?», sin pagos anotados) ----------
    tot_hoy = p.evaluate("()=>cierreTxt(ymd(new Date())).tot")
    inc_hoy = mes_inc(p, HOY)
    marcar_lista(p, "J1", "José Mora")
    p.click("#sh.on #pyNc"); p.wait_for_timeout(300)
    p.click("#sh.on #ncOk"); p.wait_for_timeout(500)
    j1 = db(p, "J1")
    b.ok("Marcada al terminar: queda Lista con pays: [] y nc: 1 (lo que no se cobró no cuenta como cobrado)", j1.get("st") == "Lista" and j1.get("pays") == [] and j1.get("nc") == 1, j1)
    b.ok("…el cobrado de hoy no cambia y los ingresos del mes no suben", p.evaluate("()=>cierreTxt(ymd(new Date())).tot") == tot_hoy and mes_inc(p, HOY) == inc_hoy and not p.evaluate("()=>debts().some(x=>x.jobs.some(j=>j._id==='J1'))"), (tot_hoy, inc_hoy, mes_inc(p, HOY)))
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)

    # ---------- nunca pisa un pago anotado (la copia de la hoja puede venir sin pays y la de Firestore sí tenerlos) ----------
    p.evaluate("()=>db.doc('biz/U1/jobs/X1').set({id:'X1',cli:'Xinia Rojas',tel:'87001122',items:['Corte'],lines:[{n:'Corte',p:5000}],date:ymd(new Date()),time:'15:00',dur:60,sub:5000,disc:0,fee:0,total:5000,st:'Lista',at:1,src:'app',pays:[{m:'Efectivo',a:1000,at:1}]})")
    esperar(p, "()=>JOBS.some(x=>x._id==='X1')", 3000)
    x1 = p.evaluate("()=>{var o=JOBS.find(x=>x._id==='X1'),c=Object.assign({},o);delete c.pays;return ncSet(c,1).then(()=>window.__DB['biz/U1/jobs/X1'])}")
    b.ok("Marcar con una copia sin pays no borra el pago que ya estaba anotado (₡1 000)", x1.get("nc") == 1 and [y["a"] for y in x1.get("pays", [])] == [1000], x1)

    # ---------- cierre de caja: el botón también está y vuelve al cierre ----------
    p.evaluate("()=>cierreSheet(ymd(new Date()))"); p.wait_for_timeout(300)
    b.ok("Cierre de caja → «Te deben»: también trae «Ya no la voy a cobrar»", p.evaluate("()=>document.querySelectorAll('#shC [data-dn]').length") >= 2)
    tocar_nc(p, "Ana Pérez"); p.wait_for_timeout(300)
    p.click("#sh.on #ncNo"); p.wait_for_timeout(300)
    b.ok("…«Cancelar» vuelve al cierre", "Cierre de caja" in hoja(p), hoja(p)[:60])
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)

    # ---------- asistente (ia.js): ingresos y «te deben» sin lo que ya no se cobra ----------
    cola(p, R(U("n1", "resumen_numeros", periodo="hoy"), U("n2", "resumen_numeros", periodo="mes")), R(T("Listo.")))
    chat(p)
    manda(p, "¿Cómo voy hoy y este mes?")
    r1, r2 = json.loads(resultado(p, "n1") or "{}"), json.loads(resultado(p, "n2") or "{}")
    hoy_val = p.evaluate("()=>JOBS.filter(j=>j.date===ymd(new Date())&&j.st==='Lista').reduce((a,j)=>a+valOf(j),0)")
    deben = p.evaluate("()=>debts().reduce((a,x)=>a+x.due,0)")
    # hoy: Paula ₡5 000 + Kevin ₡7 500 (otra vez a cobrar) + Ana ₡8 000 + José ₡0 + Xinia ₡1 000 (lo que pagó)
    b.ok("Asistente, hoy: ingresos = lo que valen las citas (José ₡0, Xinia ₡1 000) y «te deben» sin lo marcado", r1.get("ingresos") == hoy_val and hoy_val == 5000 + 7500 + 8000 + 1000 and r1.get("te_deben") == deben, (r1, hoy_val, deben))
    b.ok("Asistente, mes: ingresos = monthSums (sin lo que ya no se cobra)", r2.get("ingresos") == mes_inc(p, HOY), (r2.get("ingresos"), mes_inc(p, HOY)))

    # ---------- claves y errores ----------
    claves = set()
    for w in b.escrituras(p, "biz/U1/jobs/"):
        if w[2]:
            claves |= set(w[2].keys())
    b.ok("Las citas no reciben wa* (y lo único nuevo es nc/ncAt/ncBy)", not [k for k in claves if re.match(r"^wa[A-Z]", k)] and not (claves - set(json.loads(json.dumps(d["biz/U1/jobs/K1"])).keys()) - {"pays", "upd", "id", "st", "nc", "ncAt", "ncBy", "doneAt", "rv"}
         # lo que «Guardar cambios» de la cita escribe desde siempre
         - {"addr", "how", "note", "ubic", "veh", "web", "zone"}), sorted(claves))
    b.ok("Sin errores ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()


if __name__ == "__main__":
    ambas_agendas(revisar)
