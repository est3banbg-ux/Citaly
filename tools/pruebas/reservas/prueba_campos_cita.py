"""La cita que crea un cliente sin sesión solo puede traer las claves que escribe la página de reservas (seguridad del 30 nov).
firestore.rules (citaWebOk) = keys().hasOnly([...]) + tipos y tamaños sanos; la imitación del banco (REGLAS_JS) repite lo mismo.
1. Cada camino de la página pasa: un servicio, varios carros con precio por vehículo, domicilio con zona (también la de
   «consultar»), referido, «Elegir con quién», «Por cotizar», otra persona con nombre, y el segundo intento sin link de
   «Mi cita» (sin tk). Ninguna cita trae claves fuera de la lista.
2. Una cita con una clave de más, un texto enorme, un tipo raro o una lista larga se rechaza.
3. La lista de firestore.rules es la misma de la imitación del banco."""
import os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import *
from comun.base import Banco, RAIZ

D1 = dia(1)
CLAVES = ["id", "cli", "tel", "items", "lines", "date", "time", "dur", "sub", "disc", "fee", "total", "veh", "ubic", "addr", "zone", "zask", "how", "note", "st", "web", "src", "at", "who", "wk", "tk", "webLanes"]
# Le cambia la cita que la página escribe (como haría alguien que arma la petición a mano): {clave: valor}; valor null = quitarla
METER = """(o)=>{var ob=db.batch;db.batch=function(){var bt=ob(),s=bt.set;bt.set=function(r,d,x){if(/\\/jobs\\//.test(r.path)){d=Object.assign({},d);Object.keys(o).forEach(function(k){if(o[k]===null)delete d[k];else d[k]=o[k]})}return s.call(bt,r,d,x)};return bt}}"""

reglas = open(os.path.join(RAIZ, "firestore.rules"), encoding="utf-8").read()
m = re.search(r"function citaWebOk\(jid, d\) \{.*?hasOnly\(\[(.*?)\]\)", reglas, re.S)
lista = re.findall(r"'(\w+)'", m.group(1)) if m else []


def una(p):
    J = jobs(p)
    return (list(J.items()) or [(None, {})])[0]


def revisar(b, p, nombre, cond=True, det=None):
    jid, j = una(p)
    fuera = sorted(set(j) - set(CLAVES))
    b.ok(nombre + ": la cita queda creada y las reglas no niegan nada", jid and not negado(p) and cond, det or [negado(p), j])
    b.ok(nombre + ": solo trae claves de la lista", jid and not fuera, fuera)
    return j


with Banco() as b:
    b.ok("firestore.rules: la lista de citaWebOk es la misma de la imitación del banco", lista == CLAVES, lista)
    b.ok("firestore.rules: el create del cliente llama a citaWebOk", "&& citaWebOk(jid, request.resource.data)" in reglas)

    # 1) Caminos de la página
    d, _ = negocio_cr()
    p = b.abrir("/r/?n=prueba", d, antes=reloj()); activar_reglas(p)
    reservar(p, [0], D1, "09:00")
    j = revisar(b, p, "Un servicio")
    b.ok("Un servicio: trae id = el del documento, at número y el tk del link de «Mi cita»", j.get("id") == una(p)[0] and isinstance(j.get("at"), int) and len(j.get("tk", "")) == 24, j)

    svc = [{"id": "a", "n": "Lavado", "p": 8000, "d": 60, "vx": True}, {"id": "b", "n": "Cerámico", "p": 20000, "d": 90, "vx": True, "vp": [{"n": "SUV", "p": 30000}]}, {"id": "c", "n": "Focos", "p": 10000, "d": 30}]
    d, _ = negocio_cr(mods={"vehiculo": True}, veh=[{"n": "Sedán o hatchback", "x": 0}, {"n": "SUV", "x": 5000}], services=svc)
    p = b.abrir("/r/?n=prueba", d, antes=reloj()); activar_reglas(p)
    ir_a_servicios(p); p.fill("#vmod", "Toyota RAV4 2020"); p.wait_for_timeout(200); siguiente(p); elegir_servicios(p, [0, 1, 2])
    p.click("#addCarB"); p.wait_for_timeout(300); p.click('#vehs [data-v="0"]'); p.wait_for_timeout(100); siguiente(p); elegir_servicios(p, [0])
    siguiente(p, 600); elegir_dia_hora(p, D1, "08:00"); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p)
    j = revisar(b, p, "Dos carros con precio por vehículo")
    b.ok("Dos carros: veh, 4 líneas y 4 h", j.get("veh", "").startswith("SUV") and len(j.get("lines", [])) == 4 and j.get("dur") == 240, [j.get("veh"), j.get("dur")])

    zonas = [{"n": "Heredia", "fee": 0}, {"n": "Cartago", "fee": 3000}, {"n": "Grecia", "ask": True}]
    for i, zn in ((1, "Cartago"), (2, "Grecia")):
        d, _ = negocio_cr(home=True, zones=zonas)
        p = b.abrir("/r/?n=prueba", d, antes=reloj()); activar_reglas(p)
        ir_a_servicios(p); elegir_servicios(p, [0]); siguiente(p)
        p.select_option("#zsel", str(i)); p.fill("#ad", "Del parque 200 m norte"); p.wait_for_timeout(150)
        siguiente(p, 600); elegir_dia_hora(p, D1, "11:00"); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p)
        j = revisar(b, p, "Domicilio en %s" % zn)
        b.ok("Domicilio en %s: zona, dirección y zask" % zn, j.get("zone") == zn and j.get("addr") and j.get("zask") is (zn == "Grecia"), [j.get("zone"), j.get("zask")])

    d, _ = negocio_cr()
    p = b.abrir("/r/?n=prueba&ref=amigo123", d, antes=reloj()); activar_reglas(p)
    reservar(p, [1], D1, "10:00")
    j = revisar(b, p, "Referido")
    b.ok("Referido: queda en how", j.get("how") == "Referido: amigo123", j.get("how"))

    SVC = [{"id": "a", "n": "Corte", "p": 6000, "d": 30, "ic": "img:tijeras"}, {"id": "b", "n": "Barba", "p": 4000, "d": 30, "ic": "img:navaja"}]
    PROS = [{"k": 0, "n": "Carlos", "sv": [], "days": []}, {"k": 3, "n": "Luis", "sv": [], "days": []}]
    d, _ = negocio_cr(type="barberia", services=SVC, quien=True, quienAt=ms_cr(BASE) - 86400000, pros=PROS, lanes=4)
    p = b.abrir("/r/?n=prueba", d, antes=reloj()); activar_reglas(p)
    ir_a_servicios(p); elegir_servicios(p, [0]); siguiente(p, 700)
    p.click('#who [data-w] >> text="Luis"'); p.wait_for_timeout(250)
    elegir_dia_hora(p, D1, "09:00"); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p)
    j = revisar(b, p, "Elegir con quién")
    b.ok("Elegir con quién: who = Luis y wk = 3", j.get("who") == "Luis" and j.get("wk") == 3, [j.get("who"), j.get("wk")])

    d, _ = negocio_cr(services=[{"id": "q", "n": "Revisión de aire", "p": 0, "d": 60}])
    p = b.abrir("/r/?n=prueba", d, antes=reloj()); activar_reglas(p)
    reservar(p, [0], D1, "09:00")
    j = revisar(b, p, "Por cotizar")
    b.ok("Por cotizar: total 0", j.get("total") == 0, j.get("total"))

    d, _ = negocio_cr(type="barberia", unit="persona", services=SVC)
    p = b.abrir("/r/?n=prueba", d, antes=reloj()); activar_reglas(p)
    ir_a_servicios(p); elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(300)
    if p.locator("#unom").is_visible():
        p.fill("#unom", "Daniel")
    elegir_servicios(p, [1]); siguiente(p, 700); elegir_dia_hora(p, D1, "09:00"); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p)
    revisar(b, p, "Otra persona")

    d, _ = negocio_cr()
    p = b.abrir("/r/?n=prueba", d, antes=reloj(), negar=["biz/U1/mine/"]); activar_reglas(p)
    reservar(p, [0], D1, "09:00")
    j = revisar(b, p, "Sin link de «Mi cita» (segundo intento)")
    b.ok("Segundo intento: la cita va sin tk", "tk" not in j, j)

    # 2) Lo que la página nunca escribe: se rechaza
    malas = [
        ("una clave de más (precio pagado)", {"pagado": True}, "claves que la página no escribe"),
        ("estado distinto («Confirmada»)", {"st": "Confirmada"}, "web/st"),
        ("una nota de 401 letras", {"note": "x" * 401}, "note"),
        ("un vehículo de 201 letras", {"veh": "x" * 201}, "veh"),
        ("una dirección de 301 letras", {"addr": "x" * 301}, "addr"),
        ("una zona de 101 letras", {"zone": "x" * 101}, "zone"),
        ("«cómo nos conoció» de 61 letras", {"how": "x" * 61}, "how"),
        ("un nombre de persona de 61 letras", {"who": "x" * 61}, "who"),
        ("ubicación de 61 letras", {"ubic": "x" * 61}, "ubic"),
        ("origen de 21 letras", {"src": "x" * 21}, "src"),
        ("11 servicios", {"items": ["a"] * 11}, "items"),
        ("11 líneas", {"lines": [{"n": "a", "p": 1}] * 11}, "lines"),
        ("lines que no es lista", {"lines": "a"}, "lines"),
        ("duración en texto", {"dur": "60"}, "dur"),
        ("duración absurda", {"dur": 99999}, "dur"),
        ("subtotal en texto", {"sub": "8000"}, "sub"),
        ("cupo de persona 10", {"wk": 10}, "wk"),
        ("cupo de persona en texto", {"wk": "1"}, "wk"),
        ("zask en texto", {"zask": "si"}, "zask"),
        ("at en texto", {"at": "hoy"}, "at"),
        ("tk corto (fácil de adivinar)", {"tk": "abc"}, "tk"),
        ("id distinto del documento", {"id": "123456789"}, "id distinto"),
        ("total en texto", {"total": "8000"}, "total"),
        ("marca de WhatsApp", {"waC": 1}, "marcas de WhatsApp"),
    ]
    for nombre, cambio, motivo in malas:
        d, _ = negocio_cr()
        p = b.abrir("/r/?n=prueba", d, antes=reloj()); activar_reglas(p)
        p.evaluate(METER, cambio)
        reservar(p, [0], D1, "09:00")
        n = negado(p)
        b.ok("Rechaza %s y no queda ninguna cita" % nombre, not jobs(p) and any(motivo in x for g in n for x in g), n[:1])
        p.context.close()
