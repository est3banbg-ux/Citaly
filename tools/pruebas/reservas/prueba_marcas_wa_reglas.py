"""Las marcas de los WhatsApp automáticos (waA, waAt, waAd, waC, waR, waRd, waE, waRt, waRn) las escribe SOLO el Worker.
Un cliente sin sesión no puede crear su cita ya «confirmada por WhatsApp» (revisión del 30 nov): firestore.rules niega el
create de jobs que traiga cualquiera de esas claves. Aquí se prueba con la imitación de las reglas del banco (REGLAS_JS,
que repite la lista) y se revisa que firestore.rules tenga exactamente la misma lista. Una reserva normal sigue pasando
(con y sin «Elegir con quién»; varios carros y «Por cotizar» los cubren prueba_reserva_completa y prueba_con_quien)."""
import os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import *
from comun.base import Banco, RAIZ

D1 = dia(1)
MARCAS = ["waA", "waAt", "waAd", "waC", "waR", "waRd", "waE", "waRt", "waRn"]
VAL = {"waA": "si", "waAt": 1, "waAd": D1 + " 09:00", "waC": 1, "waR": 1, "waRd": D1, "waE": "", "waRt": D1, "waRn": 0}
# Le agrega una clave a la cita que la página escribe (como haría alguien que arma la petición a mano)
METER = """([k,v])=>{var ob=db.batch;db.batch=function(){var bt=ob(),s=bt.set;bt.set=function(r,d,o){if(/\\/jobs\\//.test(r.path)){d=Object.assign({},d);d[k]=v}return s.call(bt,r,d,o)};return bt}}"""

reglas = open(os.path.join(RAIZ, "firestore.rules"), encoding="utf-8").read()
m = re.search(r"match /jobs/\{jid\} \{.*?allow create:(.*?)\);", reglas, re.S)
lista = re.findall(r"'(wa\w+)'", re.search(r"hasAny\(\[([^\]]*)\]\)", m.group(1)).group(1)) if m and "hasAny" in m.group(1) else []

with Banco() as b:
    b.ok("firestore.rules: el create de jobs niega las 9 marcas de WhatsApp (misma lista que la imitación del banco)", sorted(lista) == sorted(MARCAS), lista)
    b.ok("firestore.rules: la condición va negada (!…hasAny) dentro del create del cliente", bool(m) and "!request.resource.data.keys().hasAny([" in m.group(1))

    for k in MARCAS:
        datos, _ = negocio_cr()
        p = b.abrir("/r/?n=prueba", datos, antes=reloj()); activar_reglas(p)
        p.evaluate(METER, [k, VAL[k]])
        reservar(p, [0], D1, "09:00")
        n = negado(p)
        b.ok("reserva que trae «%s»: las reglas la niegan y no queda ninguna cita" % k, any(("marcas de WhatsApp" in x and k in x) for g in n for x in g) and not jobs(p), (n, list(jobs(p))))
        p.context.close()

    datos, _ = negocio_cr()
    p = b.abrir("/r/?n=prueba", datos, antes=reloj()); activar_reglas(p)
    reservar(p, [0], D1, "09:00")
    js = jobs(p)
    b.ok("reserva normal: pasa las reglas y la cita no trae ninguna marca wa*", len(js) == 1 and not negado(p) and not any(re.match(r"^wa[A-Z]", c) for j in js.values() for c in j), (negado(p), js))
    p.context.close()

    SVC = [{"id": "a", "n": "Corte", "p": 6000, "d": 30, "ic": "img:tijeras"}, {"id": "b", "n": "Barba", "p": 4000, "d": 30, "ic": "img:navaja"}]
    PROS = [{"k": 0, "n": "Carlos", "sv": [], "days": []}, {"k": 1, "n": "Luis", "sv": [], "days": []}]
    datos, _ = negocio_cr(type="barberia", services=SVC, quien=True, quienAt=ms_cr(BASE) - 86400000, pros=PROS, lanes=2)
    p = b.abrir("/r/?n=prueba", datos, antes=reloj()); activar_reglas(p)
    ir_a_servicios(p); elegir_servicios(p, [0]); siguiente(p, 700)
    p.click('#who [data-w] >> text="Luis"'); p.wait_for_timeout(250)
    elegir_dia_hora(p, D1, "09:00"); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p)
    js = jobs(p)
    b.ok("reserva con «Elegir con quién» (Luis): pasa las reglas", len(js) == 1 and list(js.values())[0].get("who") == "Luis" and not negado(p), (negado(p), js))
    b.ok("sin errores de JS", not p.errs, p.errs[:2])
