"""Si el dueño mueve, cancela o elimina desde la app una cita que el cliente reservó por la web, el link
«Mi cita» del cliente (mine/{tk}) se actualiza. Antes la app nunca tocaba mine/ y el cliente seguía viendo
la fecha vieja como activa (arreglado el 26 nov 2026). Y si mine/ no existe, la cita igual se guarda."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, dia

D, D2 = dia(2), dia(4)
TK = "tok" + "a" * 21


def datos_con_cita(con_mine=True):
    datos, usuario = negocio()
    datos["biz/U1/jobs/J1"] = {"id": "J1", "cli": "Ana Web", "tel": "88887777", "items": ["Lavado básico"], "lines": [{"n": "Lavado básico", "p": 8000}],
                               "date": D, "time": "09:00", "dur": 60, "sub": 8000, "disc": 0, "total": 8000, "st": "Por confirmar", "web": True, "tk": TK, "at": 1}
    for t in ("0900", "0930"):
        datos["biz/U1/slots/%s_%s" % (D, t)] = {"date": D, "t": t, "job": "J1"}
    if con_mine:
        datos["biz/U1/mine/" + TK] = {"job": "J1", "cli": "Ana Web", "tel": "88887777", "date": D, "time": "09:00", "dur": 60, "items": ["Lavado básico"], "total": 8000, "st": "activa", "at": 1}
    return datos, usuario


def mine(p):
    return p.evaluate("k=>window.__DB['biz/U1/mine/'+k]||null", TK)


def abrir_cita(p):
    p.evaluate("()=>{closeSheet(true);openJob(JOBS.filter(x=>x._id==='J1')[0])}"); p.wait_for_timeout(300)


def poner(p, sel, val):
    p.evaluate("([s,v])=>{var e=document.getElementById(s);e.value=v;e.dispatchEvent(new Event('change'))}", [sel, val])


with Banco() as b:
    datos, usuario = datos_con_cita()
    p = abrir_app(b, datos, usuario)
    abrir_cita(p); poner(p, "jD", D2); poner(p, "jH", "14:00"); p.evaluate("()=>document.getElementById('jSave').click()"); p.wait_for_timeout(800)
    j = p.evaluate("()=>window.__DB['biz/U1/jobs/J1']")
    b.ok("La cita se movió en la agenda", j["date"] == D2 and j["time"] == "14:00", j)
    m = mine(p)
    b.ok("El link del cliente muestra el día y la hora nuevos", m["date"] == D2 and m["time"] == "14:00" and m["st"] == "activa", m)
    b.ok("No se pierden los demás datos del link", m["cli"] == "Ana Web" and m["job"] == "J1" and m["total"] == 8000, m)

    abrir_cita(p); poner(p, "jE", "Cancelada"); p.evaluate("()=>document.getElementById('jSave').click()"); p.wait_for_timeout(800)
    b.ok("Al cancelar en la app, el link del cliente queda cancelado", mine(p)["st"] == "cancelada", mine(p))
    abrir_cita(p); poner(p, "jE", "Confirmada"); p.evaluate("()=>document.getElementById('jSave').click()"); p.wait_for_timeout(800)
    b.ok("Al reactivarla, el link vuelve a estar activo", mine(p)["st"] == "activa", mine(p))
    b.ok("Sin errores", not p.errs, p.errs[:3])

    datos, usuario = datos_con_cita()
    p = abrir_app(b, datos, usuario)
    p.evaluate("()=>delJob(JOBS.filter(x=>x._id==='J1')[0])"); p.wait_for_timeout(800)
    b.ok("Al eliminar la cita, el link del cliente queda cancelado", p.evaluate("()=>!window.__DB['biz/U1/jobs/J1']") and mine(p)["st"] == "cancelada", mine(p))

    datos, usuario = datos_con_cita(con_mine=False)
    p = abrir_app(b, datos, usuario)
    abrir_cita(p); poner(p, "jD", D2); poner(p, "jH", "14:00"); p.evaluate("()=>document.getElementById('jSave').click()"); p.wait_for_timeout(800)
    j = p.evaluate("()=>window.__DB['biz/U1/jobs/J1']")
    b.ok("Si el link no existe, la cita igual se guarda y no se crea nada raro", j["date"] == D2 and mine(p) is None and not p.errs, [j, mine(p), p.errs])

    # 8 dic: si el dueño cambia los servicios, el total o la duración, el link del cliente también lo muestra
    datos, usuario = datos_con_cita()
    p = abrir_app(b, datos, usuario)
    abrir_cita(p)
    p.evaluate("()=>{J.pick=['Lavado básico','Pulido de focos'];jApplyPick()}"); p.wait_for_timeout(200)
    poner(p, "jP", "23000"); poner(p, "jDu", "150")
    p.evaluate("()=>document.getElementById('jSave').click()"); p.wait_for_timeout(900)
    j = p.evaluate("()=>window.__DB['biz/U1/jobs/J1']"); m = mine(p)
    b.ok("Servicios nuevos en la cita", j["items"] == ["Lavado básico", "Pulido de focos"], j.get("items"))
    b.ok("El link del cliente muestra los servicios nuevos", m["items"] == ["Lavado básico", "Pulido de focos"], m)
    b.ok("El link del cliente muestra el total nuevo", m["total"] == j["total"] == 23000, [m.get("total"), j.get("total")])
    b.ok("El link del cliente muestra la duración nueva", m["dur"] == j["dur"] == 150, [m.get("dur"), j.get("dur")])
    b.ok("Sigue activa y con sus datos", m["st"] == "activa" and m["cli"] == "Ana Web" and m["job"] == "J1", m)
    b.ok("Sin errores (servicios)", not p.errs, p.errs[:3])

    # Con las reglas de antes (todavía sin publicar las del 8 dic): servicios/total no pasan, pero día y hora sí
    datos, usuario = datos_con_cita()
    p = abrir_app(b, datos, usuario)
    p.evaluate("""()=>{var od=db.doc.bind(db);db.doc=function(x){var r=od(x);if(String(x).indexOf('/mine/')>0){var ou=r.update.bind(r);
      r.update=function(v){if('items' in v||'total' in v||'dur' in v)return Promise.reject({code:'permission-denied'});return ou(v)}}return r}}""")
    abrir_cita(p); poner(p, "jD", D2); poner(p, "jH", "14:00"); poner(p, "jP", "20000")
    p.evaluate("()=>document.getElementById('jSave').click()"); p.wait_for_timeout(900)
    j = p.evaluate("()=>window.__DB['biz/U1/jobs/J1']"); m = mine(p)
    b.ok("Reglas viejas: la cita se guarda completa", j["date"] == D2 and j["total"] == 20000, j)
    b.ok("Reglas viejas: el link igual tiene el día y la hora nuevos", m["date"] == D2 and m["time"] == "14:00" and m["st"] == "activa", m)
    b.ok("Reglas viejas: el total del link queda como estaba, sin romper nada", m["total"] == 8000 and not p.errs, [m, p.errs[:3]])

    # Al cancelar no se manda el segundo paso
    abrir_cita(p); poner(p, "jE", "Cancelada"); p.evaluate("()=>document.getElementById('jSave').click()"); p.wait_for_timeout(800)
    w = p.evaluate("()=>window.__WRITES.filter(x=>x[1].indexOf('/mine/')>0).slice(-1)[0]")
    b.ok("Al cancelar solo se cambia el estado del link", mine(p)["st"] == "cancelada" and "items" not in (w[2] or {}), w)

# Los topes de mineExtra (app) calzan con mineOwnerOk (firestore.rules): si no, el segundo paso fallaría callado siempre
import re as _re
_raiz = os.path.join(os.path.dirname(__file__), "..", "..", "..")
_reglas = open(os.path.join(_raiz, "firestore.rules"), encoding="utf-8").read()
_app = open(os.path.join(_raiz, "app", "index.html"), encoding="utf-8").read()
_f = _reglas[_reglas.index("function mineOwnerOk"):]; _f = _f[:_f.index("\n    }\n")]
_m = _app[_app.index("function mineExtra"):]; _m = _m[:_m.index("return x}")]
with Banco() as b:
    b.ok("Reglas: mineOwnerOk deja items, total, dur, zone y upd", "['items', 'total', 'dur', 'zone', 'upd']" in _f, _f)
    b.ok("Tope de servicios igual (30)", "size() <= 30" in _f and "slice(0,30)" in _m)
    b.ok("Tope de duración igual (1440)", "<= 1440" in _f and "1440" in _m and "Math.max(1," in _m)
    b.ok("Tope de zona igual (60)", "str(n.zone, 60)" in _f and "slice(0,60)" in _m)
    b.ok("Las reglas del cliente no cambiaron", "affectedKeys().hasOnly(['date', 'time', 'st', 'upd'])" in _reglas)
