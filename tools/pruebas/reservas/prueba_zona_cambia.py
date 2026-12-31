"""Reservas · I1 de Codex (auditoría 23, 16 dic 2026): cambiar la ubicación invalida la zona detectada, su tarifa y sus horas.
La sonda de Codex: GPS en Cartago (traslado ₡1.800), después en Limón con un mapa que no reconoce la localidad: la página pedía
elegir zona pero dejaba Cartago puesta y la reserva se guardaba con las coordenadas de Limón y el recargo de Cartago (preexistente).
Ahora: al aceptar otras coordenadas, la zona automática se quita hasta que el mapa diga la nueva o el cliente elija; una zona elegida
A MANO se respeta (decisión 48); y al confirmar se comprueba que la zona detectada sea de la ubicación vigente.
Datos ficticios, sin red (el mapa se simula)."""
import json, os, sys
from pathlib import Path
sys.path.insert(0, os.path.dirname(__file__))
exec(Path(__file__).with_name("prueba_proveedores.py").read_text().split("\nwith Banco() as b:")[0])

CARTAGO, LIMON = PROV[2], PROV[6]
Z = [dict(x, fee=1800 if i == 2 else 0) for i, x in enumerate(ZONAS)]
POS = """()=>{window.__POS=[[%f,%f],[%f,%f],[%f,%f]];navigator.geolocation.getCurrentPosition=function(ok){var x=window.__POS.shift();ok({coords:{latitude:x[0],longitude:x[1],accuracy:5}})}}""" % (CARTAGO[1], CARTAGO[2], LIMON[1], LIMON[2], CARTAGO[1], CARTAGO[2])


def mapa(*resp):
    cola = list(resp)
    def h(r):
        x = cola.pop(0) if cola else ("ok", {})
        if x[0] == "caido": return r.abort()
        return r.fulfill(status=200, content_type="application/json", body=json.dumps({"address": x[1]}))
    return h


def empezar(b, *resp):
    datos, _ = negocio_cr(home=True, zones=Z)
    p = b.abrir("/r/?n=prueba", datos, antes=reloj(), ancho=360); activar_reglas(p)
    hasta_ubicacion(p)
    p.evaluate(POS)
    p.route("**/nominatim.openstreetmap.org/**", mapa(*resp))
    return p


def toque(p, ms=1300):
    p.click("#gps"); p.wait_for_timeout(ms)


def zona(p):
    return p.evaluate("()=>[S.zone,S.ll,document.getElementById('gpsM').textContent,okStep(),missing()]")


with Banco() as b:
    # A · la sonda de Codex: Cartago (con traslado) → Limón sin reconocer
    p = empezar(b, ("ok", {"province": "Cartago"}), ("ok", {"town": "Zona sin resolver"}))
    toque(p)
    b.ok("A: en Cartago detecta su zona y su traslado", zona(p)[0] == 2 and "1" in txt(p, "#zok"), zona(p))
    toque(p)
    z = zona(p)
    b.ok("A: al cambiar a Limón sin que el mapa la reconozca, Cartago (y su ₡1.800) se QUITA y hay que elegir (antes: seguía Cartago)",
         z[0] == -1 and z[1].startswith("9.9907") and not z[3] and "elige tu zona" in z[4], z)
    siguiente(p, 600)
    b.ok("A: no se puede seguir con la zona vieja (antes: se guardaba Limón con la zona y el recargo de Cartago)", p.evaluate("()=>STEPS[S.step]") == "loc" and not jobs(p), p.evaluate("()=>STEPS[S.step]"))
    p.select_option("#zsel", "6"); p.wait_for_timeout(300)
    j = terminar(p, HORAS[0])
    b.ok("A: eligiendo Limón a mano, la reserva queda con Limón, sin el recargo de Cartago y con sus coordenadas",
         j and j.get("zone") == "Provincia de Limón" and not j.get("fee") and str(j.get("ubic", "")).startswith("9.9907"), j and {k: j.get(k) for k in ("zone", "fee", "ubic")})
    b.ok("A: reglas y sin errores", not negado(p) and not p.errs, [negado(p), p.errs[:2]])

    # B · cambia a una ubicación que el mapa sí reconoce: queda la zona nueva con su tarifa
    p = empezar(b, ("ok", {"province": "Cartago"}), ("ok", {"province": "Limón"}))
    toque(p); toque(p)
    j = terminar(p, HORAS[1])
    b.ok("B: Cartago → Limón reconocida: la reserva queda con Limón (gratis) y sus coordenadas", j and j.get("zone") == "Provincia de Limón" and not j.get("fee") and str(j.get("ubic", "")).startswith("9.9907"), j and {k: j.get(k) for k in ("zone", "fee", "ubic")})

    # C · el mapa falla en la segunda: no queda ninguna zona vieja, se elige
    p = empezar(b, ("ok", {"province": "Cartago"}), ("caido", None))
    toque(p); toque(p)
    z = zona(p)
    b.ok("C: con el mapa caído después de moverse, no queda la zona vieja; se pide elegir (el mapa nunca bloquea: la lista sirve)", z[0] == -1 and "elige tu zona" in z[4], z)

    # D · zona elegida A MANO y después «Actualizar mi ubicación»: se respeta, con el texto aprobado
    p = empezar(b, ("ok", {"province": "Cartago"}), ("ok", {"province": "Limón"}))
    p.select_option("#zsel", "2"); p.wait_for_timeout(300)
    toque(p); toque(p)
    z = zona(p)
    b.ok("D: la zona elegida a mano no la cambian ni la quitan las ubicaciones nuevas (decisión 48)", z[0] == 2 and z[3] and "Mantuvimos la zona que elegiste" in z[2], z)
    j = terminar(p, HORAS[2])
    b.ok("D: la reserva queda con la zona elegida a mano", j and j.get("zone") == "Provincia de Cartago", j and {k: j.get(k) for k in ("zone", "fee")})

    # E · comprobación final: la zona detectada para otra ubicación no se guarda aunque la vista se haya saltado el paso
    p = empezar(b, ("ok", {"province": "Cartago"}))
    toque(p)
    siguiente(p, 600)
    b.ok("E: con la zona de su ubicación, el paso de ubicación sí deja seguir", p.evaluate("()=>STEPS[S.step]") == "when")
    p.evaluate("()=>{S.ll='9.990700,-83.035900'}")   # la ubicación cambió por otro camino, sin volver a preguntar al mapa
    elegir_dia_hora(p, D1, HORAS[3]); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p)
    js = jobs(p); j = list(js.values())[0] if js else None
    b.ok("E: al confirmar, una zona detectada para otra ubicación no se guarda: vuelve a «elige tu zona»",
         j is None and p.evaluate("()=>STEPS[S.step]") == "loc" and p.evaluate("()=>S.zone") == -1, [j, p.evaluate("()=>[STEPS[S.step],S.zone]")])
    b.ok("sin errores", not p.errs, p.errs[:2])
