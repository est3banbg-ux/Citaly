"""ERROR (INC-2026-12-14, segunda parte): si el cliente tocaba «Usar mi ubicación actual» y el mapa devolvía un lugar que
no calza con ninguna zona del negocio, la página decía «Aún no llegamos a…» por su cuenta y no lo dejaba reservar, aunque
el que no entendía el lugar fuera el mapa. Además leía la respuesta del mapa aunque viniera con error.
Arreglo: la ubicación solo confirma una zona; si no la reconoce, dice dónde está el cliente y le pide elegirla en la lista.
Una respuesta que no es 200 no se lee. Datos inventados, sin red."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import *
from comun.base import Banco

Z = [{"n": "Provincia de San José", "fee": 0}, {"n": "Provincia de Heredia", "fee": 3000}]

def en_ubicacion(b, addr, status=200):
    datos, _ = negocio_cr(home=True, zones=Z)
    p = b.abrir("/r/?n=prueba", datos, antes=reloj()); activar_reglas(p)
    ir_a_servicios(p); elegir_servicios(p, [0]); siguiente(p)
    p.context.grant_permissions(["geolocation"]); p.context.set_geolocation({"latitude": 9.99, "longitude": -83.03})
    p.route("**/nominatim.openstreetmap.org/**", lambda r: r.fulfill(status=status, content_type="application/json", body=json.dumps({"address": addr})))
    p.click("#gps"); p.wait_for_timeout(1200)
    return p

zona = lambda p: p.eval_on_selector("#zsel", "e=>e.value")
paso = lambda p: p.evaluate("()=>STEPS[S.step]")

with Banco() as b:
    # 1) Un lugar que no calza con ninguna zona: no rechaza, pide elegir, y la reserva se completa
    p = en_ubicacion(b, {"town": "Bribrí", "county": "Talamanca", "province": "Limón"})
    b.ok("No reconoce la zona: no la marca «no aparece» por su cuenta", zona(p) == "-1" and "Aún no llegamos" not in txt(p, "#zok"), [zona(p), txt(p, "#zok")])
    b.ok("No reconoce la zona: dice dónde está y pide elegirla", "Talamanca" in txt(p, "#gpsM") and "Elige tu zona" in txt(p, "#gpsM"), txt(p, "#gpsM"))
    siguiente(p)
    b.ok("Sin elegir zona no avanza", paso(p) == "loc" and "elige tu zona" in txt(p, "#er"), [paso(p), txt(p, "#er")])
    p.select_option("#zsel", "1"); p.wait_for_timeout(150); siguiente(p, 600)
    elegir_dia_hora(p, dia(1), "10:00"); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p)
    j = (list(jobs(p).values()) or [{}])[0]
    b.ok("Elige su zona y la reserva se completa, con su costo y su ubicación", j.get("zone") == Z[1]["n"] and j.get("fee") == 3000 and j.get("ubic"), {k: j.get(k) for k in ("zone", "fee", "ubic")})
    b.ok("Reglas y sin errores de JS", not negado(p) and not p.errs, [negado(p), p.errs[:2]])

    # 2) El cliente sí puede decir que su zona no está: ahí se le ofrece WhatsApp y no reserva
    p = en_ubicacion(b, {"town": "Bribrí", "county": "Talamanca", "province": "Limón"})
    p.select_option("#zsel", "-2"); p.wait_for_timeout(150); siguiente(p)
    b.ok("«Mi zona no aparece», elegida por él: ofrece WhatsApp y no avanza", paso(p) == "loc" and p.locator("#zok a").count() == 1 and not jobs(p), [paso(p), txt(p, "#zok")])

    # 3) Una zona que sí calza se sigue detectando sola
    p = en_ubicacion(b, {"town": "Santo Domingo", "county": "Santo Domingo", "province": "Heredia"})
    b.ok("Zona conocida: la detecta sola", zona(p) == "1" and "detectamos tu zona" in txt(p, "#gpsM"), [zona(p), txt(p, "#gpsM")])

    # 4) El mapa contesta con error, aunque traiga un lugar: no se lee
    p = en_ubicacion(b, {"town": "Santo Domingo", "county": "Santo Domingo", "province": "Heredia"}, status=503)
    b.ok("Respuesta con error: no se lee y el cliente elige", zona(p) == "-1" and "detectamos" not in txt(p, "#gpsM") and not p.errs, [zona(p), txt(p, "#gpsM"), p.errs[:2]])
    b.resumen()
