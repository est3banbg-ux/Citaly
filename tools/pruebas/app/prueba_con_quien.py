"""«Elegir con quién» en la app del dueño (28 nov 2026).
Ajustes → Elegir con quién: el dueño apunta a las personas que atienden, qué servicios hace cada una y qué días, y lo
enciende. Lo que se guarda (biz.quien, biz.pros) se publica en pub para la página de reservas. Cada persona usa siempre
el mismo cupo (k), y biz.lanes se sube para que las reglas de Firestore acepten ese cupo.
En la cita, «¿Quién atiende?» pone los bloques en el cupo de esa persona; si ya está ocupada, la cita se guarda igual
pero en un cupo de sobra (del 10 en adelante), sin pisar la otra cita.
Va de Turbo en adelante (5 personas; Nitro 10). Con la función apagada, nada cambia."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, dia, html_mal, escribir, clic, texto_hoja, abierta

D = dia(2)
SVC = [{"id": "a", "n": "Corte", "p": 6000, "d": 30, "ic": "✨"}, {"id": "b", "n": "Barba", "p": 4000, "d": 30, "ic": "✨"}, {"id": "c", "n": "Tinte", "p": 20000, "d": 60, "ic": "✨"}]
PROS = [{"k": 0, "n": "Carlos", "sv": [], "days": []}, {"k": 1, "n": "Luis", "sv": ["a", "b"], "days": []}]
DB = "()=>JSON.parse(JSON.stringify(window.__DB))"


def barberia(**extra):
    kw = dict(type="barberia", name="Barbería El Legado", services=SVC)
    kw.update(extra)
    return negocio(**kw)


def slots(p, job=None):
    db = p.evaluate(DB)
    return sorted(k.split("/")[-1] for k, v in db.items() if k.startswith("biz/U1/slots/") and (job is None or str(v.get("job")) == str(job)))


def cita(p, cliente, hora, quien=None, svc=0):
    """Nueva cita desde la app. quien: None = no tocar el selector, o el valor del selector («-1» cualquiera, «1» Luis…)."""
    p.evaluate("""([c,h,w,s,d])=>{openJob(null,{date:d,time:h});document.getElementById('jC').value=c;document.querySelectorAll('#jS .chip')[s].click();
      document.getElementById('jH').value=h;if(w!=null)document.getElementById('jWho').value=String(w)}""", [cliente, hora, quien, svc, D])
    p.wait_for_timeout(200)
    p.evaluate("()=>document.getElementById('jSave').click()"); p.wait_for_timeout(800)
    db = p.evaluate(DB)
    js = [v for k, v in db.items() if k.startswith("biz/U1/jobs/") and v.get("cli") == cliente]
    return js[-1] if js else {}


with Banco() as b:
    # 1) Arranque: es de Turbo
    datos, usuario = barberia()
    p = abrir_app(b, datos, usuario, "arranque")
    b.ok("Ajustes tiene la fila «Elegir con quién»", p.evaluate("()=>!!document.querySelector('#v-ajustes .set[data-s=quien]')&&!document.getElementById('quienRow').hidden"))
    p.evaluate("()=>openSet('quien')"); p.wait_for_timeout(400)
    b.ok("En Arranque abre la invitación a Turbo (no el editor)", "Turbo" in texto_hoja(p) and not p.evaluate("()=>!!document.getElementById('qS')"), texto_hoja(p)[:120])
    b.ok("La lista de Turbo ya menciona elegir con quién", "eligen con quién" in texto_hoja(p))

    # 2) Turbo: armar la lista y encender
    p = abrir_app(b, datos, usuario, "turbo")
    p.evaluate("()=>{go('ajustes');openSet('quien')}"); p.wait_for_timeout(400)
    b.ok("Turbo: abre el editor, vacío y apagado", p.evaluate("()=>!!document.getElementById('qS')&&!document.getElementById('qOn').checked&&document.querySelectorAll('#qL > .qr').length===0") and "hasta 5 personas" in texto_hoja(p), texto_hoja(p)[:200])
    p.evaluate("()=>{document.getElementById('qOn').click();document.getElementById('qS').click()}"); p.wait_for_timeout(300)
    b.ok("No deja encenderlo sin al menos 2 personas", "al menos 2 personas" in p.inner_text("#qE") and abierta(p), p.inner_text("#qE"))
    clic(p, "#qAdd"); escribir(p, '#qL input[data-k="n"]', "Carlos", 0)
    clic(p, "#qAdd"); p.evaluate("()=>document.getElementById('qS').click()"); p.wait_for_timeout(200)
    b.ok("No deja guardar una fila sin nombre", "nombre de cada persona" in p.inner_text("#qE"), p.inner_text("#qE"))
    escribir(p, '#qL input[data-k="n"]', "carlos", 1); p.evaluate("()=>document.getElementById('qS').click()"); p.wait_for_timeout(200)
    b.ok("No deja dos personas con el mismo nombre", "mismo nombre" in p.inner_text("#qE"), p.inner_text("#qE"))
    escribir(p, '#qL input[data-k="n"]', "  Luis  ", 1)
    clic(p, '#qL > .qr:nth-child(2) [data-sv="2"]')          # Luis no hace Tinte
    b.ok("Las filas son hijas directas de la lista y el HTML está bien armado", p.evaluate("()=>document.querySelectorAll('#qL > .qr').length") == 2 and not html_mal(p), html_mal(p)[:1])
    p.evaluate("()=>document.getElementById('qS').click()"); p.wait_for_timeout(800)
    db = p.evaluate(DB); bz, pb = db["biz/U1"], db["pub/prueba"]
    b.ok("Guarda encendido y las 2 personas, cada una con su cupo", bz.get("quien") is True and [(x["k"], x["n"], x["sv"]) for x in bz.get("pros", [])] == [(0, "Carlos", []), (1, "Luis", ["a", "b"])], bz.get("pros"))
    b.ok("Sube los cupos del negocio a 2 (lo piden las reglas) y recuerda los de antes", bz.get("lanes") == 2 and bz.get("lanes0") == 1 and bz.get("quienAt", 0) > 0, [bz.get("lanes"), bz.get("lanes0"), bz.get("quienAt")])
    b.ok("Lo publica para la página de reservas", pb.get("quien") is True and [x["n"] for x in pb.get("pros", [])] == ["Carlos", "Luis"] and pb.get("lanes") == 2 and pb.get("quienAt") == bz.get("quienAt"), [pb.get("quien"), pb.get("pros"), pb.get("lanes")])
    b.ok("La hoja se cierra, sin errores de JS", not abierta(p) and not p.errs, p.errs[:2])
    b.ok("La fila de Ajustes dice que está encendido", "Encendido · 2 personas" in p.inner_text("#quienN"), p.inner_text("#quienN"))

    # 3) Reabrir: se ve lo guardado; días, pausa y límite del plan
    p.evaluate("()=>openSet('quien')"); p.wait_for_timeout(400)
    v = p.evaluate("()=>({n:[...document.querySelectorAll('#qL input[data-k=n]')].map(e=>e.value),on:document.getElementById('qOn').checked,tinte:document.querySelector('#qL > .qr:nth-child(2) [data-sv=\"2\"]').getAttribute('aria-pressed')})")
    b.ok("Al reabrir muestra lo guardado (Luis sin Tinte)", v == {"n": ["Carlos", "Luis"], "on": True, "tinte": "false"}, v)
    clic(p, '#qL > .qr:nth-child(2) [data-d="1"]')           # Luis no atiende los lunes
    for nombre in ("Ana", "Beto", "Caro"):
        clic(p, "#qAdd"); n = p.evaluate("()=>document.querySelectorAll('#qL > .qr').length"); escribir(p, '#qL input[data-k="n"]', nombre, n - 1)
    b.ok("Turbo: con 5 personas ya no deja agregar más y avisa", p.evaluate("()=>document.getElementById('qAdd').hidden&&!document.getElementById('qFull').hidden") and "Nitro" in p.inner_text("#qFull"), p.inner_text("#qFull"))
    clic(p, '#qL > .qr:nth-child(3) [data-off]')             # Ana en pausa
    clic(p, '#qL > .qr:nth-child(4) [data-rm]')              # se quita a Beto (cupo 3)
    p.evaluate("()=>document.getElementById('qS').click()"); p.wait_for_timeout(800)
    db = p.evaluate(DB); bz, pb = db["biz/U1"], db["pub/prueba"]
    b.ok("Guarda días, pausa y la fila quitada; nadie cambia de cupo", [(x["k"], x["n"], x.get("off", False)) for x in bz["pros"]] == [(0, "Carlos", False), (1, "Luis", False), (2, "Ana", True), (4, "Caro", False)] and bz["pros"][1]["days"] == [0, 2, 3, 4, 5, 6], bz["pros"])
    b.ok("Los cupos alcanzan para el cupo más alto (5)", bz.get("lanes") == 5 and pb.get("lanes") == 5 and bz.get("lanes0") == 1, [bz.get("lanes"), pb.get("lanes"), bz.get("lanes0")])
    p.evaluate("()=>openSet('quien')"); p.wait_for_timeout(300); clic(p, "#qAdd")
    escribir(p, '#qL input[data-k="n"]', "Dani", 4); p.evaluate("()=>document.getElementById('qS').click()"); p.wait_for_timeout(800)
    bz = p.evaluate(DB)["biz/U1"]
    b.ok("Una persona nueva estrena cupo (5): no hereda el 3 de Beto, que puede tener citas pendientes", sorted((x["k"], x["n"]) for x in bz["pros"]) == [(0, "Carlos"), (1, "Luis"), (2, "Ana"), (4, "Caro"), (5, "Dani")] and bz.get("lanes") == 6 and bz.get("prosN") == 6, [bz["pros"], bz.get("lanes"), bz.get("prosN")])
    pb = p.evaluate(DB)["pub/prueba"]
    b.ok("…y la página publica a los 5 con 6 cupos", [x["k"] for x in pb.get("pros", [])] == [0, 1, 2, 4, 5] and pb.get("lanes") == 6, [pb.get("pros"), pb.get("lanes")])

    # 4) Reglas de reserva: los cupos son la gente
    p.evaluate("()=>openSet('res')"); p.wait_for_timeout(300)
    b.ok("Reglas de reserva: el selector de cupos queda bloqueado y lo explica", p.evaluate("()=>document.getElementById('rC').disabled") and "cada persona de tu lista" in texto_hoja(p))
    p.evaluate("()=>document.getElementById('rS').click()"); p.wait_for_timeout(700)
    b.ok("Guardar las reglas no toca los cupos", p.evaluate(DB)["biz/U1"].get("lanes") == 6 and p.evaluate(DB)["pub/prueba"].get("lanes") == 6, p.evaluate(DB)["biz/U1"].get("lanes"))

    # 5) La cita: quién atiende
    datos, usuario = barberia(quien=True, quienAt=1, pros=PROS, lanes=2)
    p = abrir_app(b, datos, usuario, "turbo")
    p.evaluate("([d])=>openJob(null,{date:d,time:'09:00'})", [D]); p.wait_for_timeout(300)
    op = p.evaluate("()=>[...document.querySelectorAll('#jWho option')].map(o=>[o.value,o.textContent])")
    b.ok("La cita nueva pregunta «¿Quién atiende?» con Cualquiera, Carlos y Luis", [o[0] for o in op] == ["-1", "0", "1"] and op[0][1].startswith("Cualquiera") and p.evaluate("()=>document.getElementById('jWho').value") == "-1", op)
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(300)
    j1 = cita(p, "Ana Uno", "09:00", 1)
    b.ok("Con Luis: la cita guarda who/wk y su bloque va en el cupo de Luis", j1.get("who") == "Luis" and j1.get("wk") == 1 and slots(p, j1.get("id")) == [D + "_0900_1"], [j1.get("who"), slots(p)])
    j2 = cita(p, "Beto Dos", "09:00")
    b.ok("«Cualquiera» a la misma hora: le toca a Carlos, que está libre", j2.get("who") == "Carlos" and j2.get("wk") == 0 and slots(p, j2.get("id")) == [D + "_0900"], [j2.get("who"), slots(p)])
    j3 = cita(p, "Caro Tres", "09:00")
    b.ok("«Cualquiera» con todos ocupados: se guarda sin asignar, en un cupo de sobra", j3.get("who") == "" and j3.get("wk") == -1 and slots(p, j3.get("id")) == [D + "_0900_10"], [j3.get("who"), j3.get("wk"), slots(p, j3.get("id"))])
    j4 = cita(p, "Dani Cuatro", "09:00", 1)
    b.ok("Si el dueño insiste en Luis a una hora ocupada: la cita es de Luis, pero no pisa la otra", j4.get("who") == "Luis" and slots(p, j4.get("id")) == [D + "_0900_11"] and slots(p, j1.get("id")) == [D + "_0900_1"], [slots(p, j4.get("id")), slots(p, j1.get("id"))])
    b.ok("La agenda muestra quién atiende cada cita y marca la que está sin asignar", p.evaluate("()=>[...document.querySelectorAll('#dayList .job .jwho, .job .jwho')].map(e=>e.textContent.trim())").count("👤 Luis") >= 2 and p.evaluate("()=>!!document.querySelector('.job .jwho.no')"), p.evaluate("()=>[...document.querySelectorAll('.job .jwho')].map(e=>e.textContent)"))
    b.ok("Sin errores de JS ni HTML mal armado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]])
    # 5b) El aviso de choque mira a la persona, no a todo el negocio
    p.evaluate("([d])=>openJob(null,{date:d,time:'09:00'})", [D]); p.wait_for_timeout(300)
    def choque(w):
        return p.evaluate("""(w)=>{var e=document.getElementById('jWho');e.value=String(w);e.dispatchEvent(new Event('change',{bubbles:true}));
          var o=[...document.getElementById('jH').options].find(x=>x.value==='09:00');return {ocupado:/ocupado/.test(o.textContent),aviso:document.getElementById('jW').innerText}}""", w)
    c1, c0, cx = choque(1), choque(0), choque(-1)
    b.ok("Con Luis a las 9:00 (ya tiene cita): avisa el choque y marca la hora ocupada", c1["ocupado"] and "Choca con" in c1["aviso"], c1)
    b.ok("«Cualquiera» a las 9:00 con Carlos y Luis ocupados: también avisa", cx["ocupado"] and "Choca con" in cx["aviso"], cx)
    p.evaluate("()=>{document.getElementById('jH').value='10:00';document.getElementById('jH').dispatchEvent(new Event('change',{bubbles:true}))}")
    b.ok("A las 10:00, libre para todos: ni choque ni «ocupado»", p.evaluate("()=>document.getElementById('jW').innerText") == "" and not p.evaluate("()=>/ocupado/.test([...document.getElementById('jH').options].find(x=>x.value==='10:00').textContent)"))
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(300)

    # 6) Editar: pasar la cita sin asignar a Carlos a otra hora, y cambiar de persona
    p.evaluate("([id])=>openJob(JOBS.filter(x=>x._id===id)[0])", [j3.get("id")]); p.wait_for_timeout(300)
    b.ok("La cita sin asignar lo dice en el selector", p.evaluate("()=>document.getElementById('jWho').value") == "-2" and "Sin asignar" in p.evaluate("()=>document.getElementById('jWho').selectedOptions[0].textContent"))
    p.evaluate("()=>{document.getElementById('jWho').value='0';document.getElementById('jH').value='10:00';document.getElementById('jSave').click()}"); p.wait_for_timeout(800)
    x = p.evaluate(DB)["biz/U1/jobs/" + j3["id"]]
    b.ok("Pasarla a Carlos a las 10:00 mueve su bloque al cupo de Carlos y suelta el de sobra", x.get("who") == "Carlos" and x.get("wk") == 0 and slots(p, j3["id"]) == [D + "_1000"], [x.get("who"), slots(p, j3["id"])])
    p.evaluate("([id])=>openJob(JOBS.filter(x=>x._id===id)[0])", [j2.get("id")]); p.wait_for_timeout(300)
    b.ok("Al abrir una cita ya asignada, el selector muestra a su persona", p.evaluate("()=>document.getElementById('jWho').value") == "0")
    p.evaluate("()=>{document.getElementById('jE').value='Cancelada';document.getElementById('jSave').click()}"); p.wait_for_timeout(800)
    b.ok("Cancelar una cita libera el cupo de su persona", slots(p, j2["id"]) == [] and D + "_0900" not in slots(p), slots(p))

    # 7) Cambiar el estado desde la lista del día no cambia de persona ni de cupo
    datos, usuario = barberia(quien=True, quienAt=1, pros=PROS, lanes=2)
    datos["biz/U1/jobs/W1"] = {"id": "W1", "cli": "Ana Web", "tel": "88881111", "items": ["Corte"], "lines": [{"n": "Corte", "p": 6000}], "date": D, "time": "11:00", "dur": 30,
                               "sub": 6000, "disc": 0, "fee": 0, "total": 6000, "st": "Por confirmar", "web": True, "src": "web", "at": 5, "who": "Luis", "wk": 1}
    datos["biz/U1/slots/%s_1100_1" % D] = {"date": D, "t": "1100", "job": "W1", "at": 5}
    p = abrir_app(b, datos, usuario, "turbo")
    p.evaluate("()=>{var j=JOBS.filter(x=>x._id==='W1')[0],d=Object.assign({},j);delete d._id;d.st='Confirmada';return writeJob(d,j)}"); p.wait_for_timeout(700)
    x = p.evaluate(DB)["biz/U1/jobs/W1"]
    b.ok("Confirmar una reserva web con Luis la deja con Luis, en su mismo cupo", x.get("st") == "Confirmada" and x.get("who") == "Luis" and x.get("wk") == 1 and slots(p, "W1") == [D + "_1100_1"], [x.get("who"), slots(p, "W1")])

    # 8) Apagar: vuelven los cupos de antes y la página deja de ofrecerlo
    p.evaluate("()=>openSet('quien')"); p.wait_for_timeout(300)
    p.evaluate("()=>{document.getElementById('qOn').click();document.getElementById('qS').click()}"); p.wait_for_timeout(800)
    db = p.evaluate(DB); bz, pb = db["biz/U1"], db["pub/prueba"]
    b.ok("Apagarlo conserva la lista pero deja de publicarla", bz.get("quien") is False and len(bz.get("pros", [])) == 2 and pb.get("quien") is False and pb.get("pros") == [], [bz.get("quien"), pb.get("quien"), pb.get("pros")])
    b.ok("…y los cupos vuelven a 1 (los de antes de encenderlo)", bz.get("lanes") == 1 and pb.get("lanes") == 1, [bz.get("lanes"), pb.get("lanes")])
    p.evaluate("([d])=>openJob(null,{date:d,time:'12:00'})", [D]); p.wait_for_timeout(300)
    b.ok("Apagado: la cita ya no pregunta quién atiende", p.evaluate("()=>!document.getElementById('jWho')"))

    # 8b) Encendido pero con una sola persona activa (las demás en pausa): la página queda con 1 cupo, no con los de la lista
    datos, usuario = barberia(quien=True, quienAt=1, pros=[PROS[0], dict(PROS[1], off=True), {"k": 2, "n": "Ana", "sv": [], "off": True}], lanes=3)
    p = abrir_app(b, datos, usuario, "turbo"); p.evaluate("()=>saveBiz({tagline:'Hola'})"); p.wait_for_timeout(600)
    pb = p.evaluate(DB)["pub/prueba"]
    b.ok("Con una sola persona activa se publica apagado y con 1 cupo (no 3)", pb.get("quien") is False and pb.get("lanes") == 1, [pb.get("quien"), pb.get("lanes")])

    # 9) Negocio de siempre: nada nuevo en la cita ni en lo que se guarda
    datos, usuario = barberia()
    p = abrir_app(b, datos, usuario, "turbo")
    j = cita(p, "Eva Cinco", "09:00")
    b.ok("Sin la función: la cita no lleva who ni wk y el cupo es el de siempre", "who" not in j and "wk" not in j and slots(p, j.get("id")) == [D + "_0900"], [j.get("who"), slots(p)])
    b.ok("Sin la función: la agenda no marca nada «sin asignar»", p.evaluate("()=>!document.querySelector('.job .jwho')"))

    # 10) Si el plan baja a Arranque, la página deja de ofrecerlo sola
    datos, usuario = barberia(quien=True, quienAt=1, pros=PROS, lanes=2)
    p = abrir_app(b, datos, usuario, "arranque"); p.wait_for_timeout(600)
    pb = p.evaluate(DB)["pub/prueba"]
    b.ok("En Arranque se publica apagado y con 1 cupo, sin borrar la lista del dueño", pb.get("quien") is False and pb.get("pros") == [] and pb.get("lanes") == 1 and len(p.evaluate(DB)["biz/U1"]["pros"]) == 2, [pb.get("quien"), pb.get("pros"), pb.get("lanes")])
    p.evaluate("([d])=>openJob(null,{date:d,time:'12:00'})", [D]); p.wait_for_timeout(300)
    b.ok("En Arranque la cita no pregunta quién atiende", p.evaluate("()=>!document.getElementById('jWho')"))

    # 11) Nitro: hasta 10 personas; el equipo de la app (correos) no cuenta aquí
    datos, usuario = barberia()
    p = abrir_app(b, datos, usuario, "nitro")
    p.evaluate("()=>openSet('quien')"); p.wait_for_timeout(300)
    for i in range(10):
        clic(p, "#qAdd"); escribir(p, '#qL input[data-k="n"]', "Persona %d" % (i + 1), i)
    b.ok("Nitro: deja 10 personas y ahí se detiene", "hasta 10 personas" in texto_hoja(p) and p.evaluate("()=>document.querySelectorAll('#qL > .qr').length===10&&document.getElementById('qAdd').hidden"))
    p.evaluate("()=>{document.getElementById('qOn').click();document.getElementById('qS').click()}"); p.wait_for_timeout(800)
    bz = p.evaluate(DB)["biz/U1"]
    b.ok("Nitro: los 10 cupos van del 0 al 9 y el negocio queda con 10 cupos", [x["k"] for x in bz.get("pros", [])] == list(range(10)) and bz.get("lanes") == 10, [bz.get("lanes")])

    # 12) El nombre siempre sale como texto
    malo = [{"k": 0, "n": "<img src=x onerror=window.__XSS=1>", "sv": []}, {"k": 1, "n": "Luis\"><b id=zz>", "sv": []}]
    datos, usuario = barberia(quien=True, quienAt=1, pros=malo, lanes=2)
    p = abrir_app(b, datos, usuario, "turbo")
    cita(p, "Fea Seis", "09:00", 0); p.evaluate("()=>openSet('quien')"); p.wait_for_timeout(300)
    b.ok("Un nombre con HTML no se ejecuta ni en la agenda, ni en la cita, ni en el editor", p.evaluate("()=>!window.__XSS&&!document.getElementById('zz')&&!document.querySelector('img[src=x]')") and not html_mal(p), html_mal(p)[:1])

    # ===== Casos que encontró la revisión de Opus (28 nov) =====
    def con_citas(extra_jobs, pros=PROS, lanes=2, plan="turbo", **kw):
        datos, usuario = barberia(quien=True, quienAt=1, pros=pros, lanes=lanes, **kw)
        for jid, t, wk, who, sid in extra_jobs:
            datos["biz/U1/jobs/" + jid] = {"id": jid, "cli": "Cliente " + jid, "tel": "8888%04d" % (abs(hash(jid)) % 10000), "items": ["Corte"], "lines": [{"n": "Corte", "p": 6000}], "date": D, "time": t, "dur": 30,
                                           "sub": 6000, "disc": 0, "fee": 0, "total": 6000, "st": "Confirmada", "web": False, "src": "app", "at": 5, "who": who, "wk": wk}
            datos["biz/U1/slots/%s_%s" % (D, sid)] = {"date": D, "t": sid[:4], "job": jid, "at": 5}
        return abrir_app(b, datos, usuario, plan)
    ESTADO = "([id,st])=>{var j=JOBS.filter(x=>x._id===id)[0],d=Object.assign({},j);delete d._id;d.st=st;return writeJob(d,j).then(()=>'ok',e=>'error:'+(e&&e.code))}"

    # 13) Sin poder leer la agenda (sin internet) no se guarda ni se borra a ciegas: antes pisaba el bloque de Carlos
    p = con_citas([("C1", "09:00", 0, "Carlos", "0900"), ("L1", "09:00", 1, "Luis", "0900_1"), ("C2", "10:00", 0, "Carlos", "1000")])
    p.evaluate("()=>{slotDocs=function(){return Promise.reject(new Error('sin red'))}}")
    r = p.evaluate(ESTADO, ["L1", "Cancelada"]); p.wait_for_timeout(400)
    b.ok("Sin red: cancelar la cita de Luis no se guarda y lo dice", r == "error:citaly/sin-agenda" and p.evaluate(DB)["biz/U1/jobs/L1"]["st"] == "Confirmada", r)
    b.ok("Sin red: nadie pierde su bloque (ni Carlos ni Luis)", slots(p) == [D + "_0900", D + "_0900_1", D + "_1000"], slots(p))
    r = p.evaluate("()=>{var j=JOBS.filter(x=>x._id==='L1')[0],d=Object.assign({},j);delete d._id;d.time='10:00';return writeJob(d,j).then(()=>'ok',e=>'error:'+(e&&e.code))}"); p.wait_for_timeout(400)
    b.ok("Sin red: mover a Luis a las 10:00 tampoco pisa la cita de Carlos de las 10:00", r == "error:citaly/sin-agenda" and p.evaluate(DB)["biz/U1/slots/%s_1000" % D]["job"] == "C2" and slots(p) == [D + "_0900", D + "_0900_1", D + "_1000"], [r, slots(p)])
    r = p.evaluate("()=>delJob(JOBS.filter(x=>x._id==='L1')[0]).then(()=>'ok',e=>'error:'+(e&&e.code))"); p.wait_for_timeout(400)
    b.ok("Sin red: borrar tampoco, y el mensaje es claro", r == "error:citaly/sin-agenda" and "biz/U1/jobs/L1" in p.evaluate(DB) and "Sin conexión" in p.evaluate("()=>errEs({code:'citaly/sin-agenda'})"), r)
    datos, usuario = barberia(lanes=1)
    p = abrir_app(b, datos, usuario, "turbo"); p.evaluate("()=>{slotDocs=function(){return Promise.reject(new Error('sin red'))}}")
    j = cita(p, "Sin Red", "09:00")
    b.ok("Sin red y sin la función: se guarda como siempre, en el primer cupo", j.get("cli") == "Sin Red" and slots(p, j.get("id")) == [D + "_0900"] and "wk" not in j, [j.get("cli"), slots(p)])

    # 14) Una cita sin asignar sigue sin asignar al cambiarle el estado o al deshacer su borrado
    p = con_citas([("S1", "09:00", -1, "", "0900_10")])
    r = p.evaluate(ESTADO, ["S1", "Por confirmar"]); p.wait_for_timeout(500)
    x = p.evaluate(DB)["biz/U1/jobs/S1"]
    b.ok("Cambiar el estado de una cita sin asignar no se la da a nadie", r == "ok" and x.get("wk") == -1 and x.get("who") == "" and slots(p, "S1") == [D + "_0900_10"], [r, x.get("wk"), x.get("who"), slots(p, "S1")])
    p.evaluate("()=>{var j=JOBS.filter(x=>x._id==='S1')[0];window.__cp=Object.assign({},j);return delJob(j)}"); p.wait_for_timeout(500)
    p.evaluate("()=>restoreJob(window.__cp)"); p.wait_for_timeout(700)
    x = p.evaluate(DB).get("biz/U1/jobs/S1") or {}
    b.ok("Deshacer el borrado la devuelve sin asignar, en un cupo de sobra", x.get("wk") == -1 and slots(p, "S1") == [D + "_0900_10"], [x.get("wk"), slots(p, "S1")])

    # 15) «Cualquiera» no le da la cita a quien no hace ese servicio: queda sin asignar
    p = con_citas([("C1", "09:00", 0, "Carlos", "0900")])          # Carlos (hace todo) ocupado; Luis no hace Tinte
    j = cita(p, "Tina Tinte", "09:00", -1, 2)
    b.ok("Tinte con «Cualquiera» y solo Luis libre: no se le asigna a Luis", j.get("wk") == -1 and j.get("who") == "" and all(s.split("_")[-1] in ("10", "11") for s in slots(p, j.get("id"))), [j.get("who"), slots(p, j.get("id"))])

    # 16) Ya se usaron los 10 cupos: una persona nueva no hereda el cupo de alguien con citas pendientes
    nueve = [{"k": k, "n": "Persona %d" % k, "sv": [], "at": 1} for k in range(10) if k != 3]
    p = con_citas([("B1", "13:00", 3, "Beto", "1300_3")], pros=nueve, lanes=10, plan="nitro", prosN=10)
    p.evaluate("()=>{go('ajustes');openSet('quien')}"); p.wait_for_timeout(400)
    clic(p, "#qAdd"); p.wait_for_timeout(200)
    b.ok("Cupo 3 con una cita pendiente de Beto: no deja agregar a nadie ahí y explica qué hacer", p.evaluate("()=>document.querySelectorAll('#qL > .qr').length") == 9 and "citas pendientes" in p.inner_text("#qE"), p.inner_text("#qE"))
    nueve_at = nueve + [{"k": 3, "n": "Nueva", "sv": [], "at": 999}]
    p = con_citas([("B1", "13:00", 3, "Beto", "1300_3")], pros=nueve_at, lanes=10, plan="nitro", prosN=10)
    r = p.evaluate(ESTADO, ["B1", "Por confirmar"]); p.wait_for_timeout(500)
    x = p.evaluate(DB)["biz/U1/jobs/B1"]
    b.ok("Cambiarle el estado no la convierte en cita de «Nueva»: queda sin asignar y recuerda a Beto", r == "ok" and x.get("wk") == -1 and x.get("who") == "Beto" and slots(p, "B1") == [D + "_1300_10"], [x.get("wk"), x.get("who"), slots(p, "B1")])
    p.evaluate("([d])=>{SEL=d;renderAg()}", [D]); p.wait_for_timeout(300)
    b.ok("La agenda la marca «Sin asignar (antes: Beto)»", "Sin asignar (antes: Beto)" in (p.evaluate("()=>(document.querySelector('.job .jwho.no')||{}).textContent||''")), p.evaluate("()=>[...document.querySelectorAll('.job .jwho')].map(e=>e.textContent)"))

    # 17) Con más personas de las que deja el plan, la hoja dice cuáles no salen en la página
    siete = [{"k": k, "n": "Persona %d" % k, "sv": []} for k in range(7)]
    p = con_citas([], pros=siete, lanes=7)
    p.evaluate("()=>{go('ajustes');openSet('quien')}"); p.wait_for_timeout(400)
    b.ok("Turbo con 7 personas: las 2 últimas avisan que no salen en la página", p.evaluate("()=>[...document.querySelectorAll('#qL > .qr')].map(r=>!!r.querySelector('.qno'))") == [False] * 5 + [True] * 2 and not html_mal(p))
    b.ok("…y la página publica solo 5, con cupos suficientes", len(p.evaluate(DB)["pub/prueba"].get("pros", [])) in (0, 5))

    # 18) Al encender con citas ya agendadas, avisa que quedaron sin asignar
    datos, usuario = barberia(pros=PROS)
    datos["biz/U1/jobs/V1"] = {"id": "V1", "cli": "Vieja Cita", "tel": "88880001", "items": ["Corte"], "lines": [{"n": "Corte", "p": 6000}], "date": D, "time": "15:00", "dur": 30, "sub": 6000, "disc": 0, "fee": 0, "total": 6000, "st": "Confirmada", "web": False, "src": "app", "at": 5}
    datos["biz/U1/slots/%s_1500" % D] = {"date": D, "t": "1500", "job": "V1", "at": 5}
    p = abrir_app(b, datos, usuario, "turbo"); p.evaluate("()=>{go('ajustes');openSet('quien')}"); p.wait_for_timeout(400)
    p.evaluate("()=>{document.getElementById('qOn').click();document.getElementById('qS').click()}"); p.wait_for_timeout(600)
    b.ok("Encender con una cita pendiente: el aviso dice que quedó sin asignar", "sin asignar" in p.inner_text("#toast"), p.inner_text("#toast"))

    # ===== Segunda vuelta de la revisión =====
    # 19) Una cita vieja que el dueño le asigna a alguien que acaba de entrar a la lista se queda con esa persona
    recien = [{"k": 0, "n": "Carlos", "sv": [], "at": 1}, {"k": 1, "n": "Luis", "sv": [], "at": 9000}]       # Luis entró después de crearse la cita (at=5)
    p = con_citas([("V1", "09:00", -1, "", "0900_10")], pros=recien)
    p.evaluate("()=>openJob(JOBS.filter(x=>x._id==='V1')[0])"); p.wait_for_timeout(300)
    p.evaluate("()=>{document.getElementById('jWho').value='1';document.getElementById('jSave').click()}"); p.wait_for_timeout(800)
    x = p.evaluate(DB)["biz/U1/jobs/V1"]
    b.ok("Asignarla a Luis la deja con Luis y anota cuándo se asignó", x.get("wk") == 1 and x.get("who") == "Luis" and x.get("wkAt", 0) > 9000 and slots(p, "V1") == [D + "_0900_1"], [x.get("wk"), x.get("wkAt"), slots(p, "V1")])
    r = p.evaluate(ESTADO, ["V1", "Por confirmar"]); p.wait_for_timeout(500)
    x = p.evaluate(DB)["biz/U1/jobs/V1"]
    b.ok("Cambiarle el estado después NO la desasigna (antes se iba a «sin asignar»)", r == "ok" and x.get("wk") == 1 and x.get("who") == "Luis" and slots(p, "V1") == [D + "_0900_1"], [x.get("wk"), x.get("who"), slots(p, "V1")])

    # 20) Cupo heredado: la cita vieja de Beto no se abre como si fuera de «Nueva», ni se le pasa al guardar una nota
    p = con_citas([("B1", "13:00", 3, "Beto", "1300_3")], pros=nueve_at, lanes=10, plan="nitro", prosN=10)
    p.evaluate("([d])=>{SEL=d;renderAg()}", [D]); p.wait_for_timeout(300)
    b.ok("La agenda dice «Sin asignar (antes: Beto)», no «Beto» ni «Nueva»", "Sin asignar (antes: Beto)" in (p.evaluate("()=>(document.querySelector('.job .jwho')||{}).textContent||''")), p.evaluate("()=>[...document.querySelectorAll('.job .jwho')].map(e=>e.textContent)"))
    p.evaluate("()=>openJob(JOBS.filter(x=>x._id==='B1')[0])"); p.wait_for_timeout(300)
    b.ok("El editor la abre «Sin asignar (antes: Beto)», no con «Nueva» marcada", p.evaluate("()=>document.getElementById('jWho').value") == "-2" and "antes: Beto" in p.evaluate("()=>document.getElementById('jWho').selectedOptions[0].textContent"))
    p.evaluate("()=>{document.getElementById('jN').value='Trae foto';document.getElementById('jSave').click()}"); p.wait_for_timeout(800)
    x = p.evaluate(DB)["biz/U1/jobs/B1"]
    b.ok("Guardar solo una nota no se la pasa a «Nueva» y sigue recordando a Beto", x.get("note") == "Trae foto" and x.get("wk") == -1 and x.get("who") == "Beto", [x.get("wk"), x.get("who")])
    p.evaluate("([d])=>openJob(null,{date:d,time:'13:00'})", [D]); p.wait_for_timeout(300)
    c3 = p.evaluate("""()=>{var e=document.getElementById('jWho');e.value='3';e.dispatchEvent(new Event('change',{bubbles:true}));return document.getElementById('jW').innerText}""")
    b.ok("…y esa cita vieja no cuenta como choque de «Nueva»", "Choca" not in c3, c3)

    # ===== Tercera vuelta de la revisión =====
    # 21) La cita de alguien en pausa: abrirla y guardar una nota no la desasigna ni suelta su cupo
    enpausa = [{"k": 0, "n": "Carlos", "sv": []}, {"k": 1, "n": "Luis", "sv": [], "off": True}, {"k": 2, "n": "Ana", "sv": []}]
    p = con_citas([("L1", "09:00", 1, "Luis", "0900_1")], pros=enpausa, lanes=3)
    p.evaluate("()=>openJob(JOBS.filter(x=>x._id==='L1')[0])"); p.wait_for_timeout(300)
    b.ok("Cita de alguien en pausa: el selector la abre con esa persona, marcada «(en pausa)»", p.evaluate("()=>document.getElementById('jWho').value") == "1" and "Luis (en pausa)" in p.evaluate("()=>document.getElementById('jWho').selectedOptions[0].textContent"), p.evaluate("()=>[...document.querySelectorAll('#jWho option')].map(o=>o.textContent)"))
    p.evaluate("()=>{document.getElementById('jN').value='Llega tarde';document.getElementById('jSave').click()}"); p.wait_for_timeout(800)
    x = p.evaluate(DB)["biz/U1/jobs/L1"]
    b.ok("…y guardar una nota la deja con Luis, en su cupo", x.get("note") == "Llega tarde" and x.get("wk") == 1 and x.get("who") == "Luis" and slots(p, "L1") == [D + "_0900_1"], [x.get("wk"), x.get("who"), slots(p, "L1")])

    # 22) Reserva web hecha desde un celular con el reloj atrasado: confirmarla no la desasigna
    reloj = [{"k": 0, "n": "Carlos", "sv": [], "at": 1}, {"k": 1, "n": "Luis", "sv": [], "at": 9000}]
    p = con_citas([("W9", "10:00", 1, "Luis", "1000_1")], pros=reloj)          # la cita trae at=5 (reloj atrasado) y Luis at=9000
    r = p.evaluate(ESTADO, ["W9", "Por confirmar"]); p.wait_for_timeout(500)
    x = p.evaluate(DB)["biz/U1/jobs/W9"]
    b.ok("La cita dice «Luis» y el cupo es de Luis: sigue con Luis aunque los relojes no calcen", r == "ok" and x.get("wk") == 1 and x.get("who") == "Luis" and slots(p, "W9") == [D + "_1000_1"], [x.get("wk"), x.get("who"), slots(p, "W9")])
