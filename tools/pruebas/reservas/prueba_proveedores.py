"""Reserva completa cuando un proveedor externo falla (protocolo de incidentes; INC-2026-12-14).
El 14 dic el mapa (Nominatim) cambió el formato y la reserva a domicilio quedó bloqueada («Aún no llegamos a…») en San José y
Cartago. Regla desde entonces: un proveedor externo caído, lento o con una respuesta inesperada NUNCA impide reservar.
Aquí: las 7 provincias de punta a punta con el formato viejo y el nuevo, y cada falla del mapa, de los mosaicos, del píxel
y del backend. Datos ficticios, sin red (todo lo externo se simula)."""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import *
from comun.base import Banco

PROV = [("San José", 9.9281, -84.0907, "Desamparados"), ("Alajuela", 10.0163, -84.2116, "Grecia"), ("Cartago", 9.8644, -83.9194, "Paraíso"),
        ("Heredia", 9.9981, -84.1165, "Santo Domingo"), ("Guanacaste", 10.6346, -85.4377, "Liberia"), ("Puntarenas", 9.9763, -84.8384, "Esparza"),
        ("Limón", 9.9907, -83.0359, "Pococí")]
ZONAS = [{"n": "Provincia de " + p[0], "fee": 0} for p in PROV]
D1 = dia(1)
HORAS = ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"]

def nominatim(modo, addr=None):
    def h(r):
        if modo == "caido": return r.abort()
        if modo == "lento": time.sleep(8.0)  # la página espera 7 s y sigue
        if modo == "500": return r.fulfill(status=500, body="error")
        if modo == "html": return r.fulfill(status=200, content_type="text/html", body="<html><body>Mantenimiento</body></html>")
        if modo == "sin_address": return r.fulfill(status=200, content_type="application/json", body=json.dumps({"error": "Unable to geocode"}))
        return r.fulfill(status=200, content_type="application/json", body=json.dumps({"address": addr}))
    return h

def abrir(b, extra_rutas=None, px=False, zonas=None):
    datos, _ = negocio_cr(home=True, zones=zonas or ZONAS, **({"px": "123456789012345"} if px else {}))
    p = b.abrir("/r/?n=prueba", datos, antes=reloj()); activar_reglas(p)
    for pat, h in (extra_rutas or {}).items(): p.route(pat, h)
    return p

def hasta_ubicacion(p):
    ir_a_servicios(p); elegir_servicios(p, [0]); siguiente(p)

def gps(p, lat, lon, h, espera=1500):
    p.context.grant_permissions(["geolocation"]); p.context.set_geolocation({"latitude": lat, "longitude": lon})
    p.route("**/nominatim.openstreetmap.org/**", h)
    p.click("#gps"); p.wait_for_timeout(espera)

def terminar(p, hora):
    siguiente(p, 600); elegir_dia_hora(p, D1, hora); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p)
    js = jobs(p); return list(js.values())[0] if len(js) == 1 else None

with Banco() as b:
    # 1) Las 7 provincias de punta a punta, con la provincia en `state` (formato viejo) y en `province` (el nuevo)
    for i, (prov, lat, lon, canton) in enumerate(PROV):
        for clave in ("state", "province"):
            p = abrir(b); hasta_ubicacion(p)
            gps(p, lat, lon, nominatim("ok", {"town": canton, "county": canton, clave: prov}))
            sel = p.eval_on_selector("#zsel", "e=>e.value")
            b.ok("%s (%s): detecta su zona sola" % (prov, clave), sel == str(i), [sel, txt(p, "#gpsM")])
            j = terminar(p, HORAS[i])
            b.ok("%s (%s): la reserva se completa con su zona" % (prov, clave), j and j.get("zone") == ZONAS[i]["n"] and j.get("ubic"), j and {k: j.get(k) for k in ("zone", "st")})
            b.ok("%s (%s): reglas y sin errores" % (prov, clave), not negado(p) and not p.errs, [negado(p), p.errs[:2]])

    # 2) El mapa falla de todas las formas: nunca bloquea; la zona se elige en la lista y la reserva sigue
    FALLAS = [("caído", nominatim("caido"), 1500), ("lento (más de 7 s)", nominatim("lento"), 9500), ("error 500", nominatim("500"), 1500),
              ("responde HTML", nominatim("html"), 1500), ("sin dirección", nominatim("sin_address"), 1500),
              ("provincia en una clave nueva (como el 14 dic)", nominatim("ok", {"town": "Desamparados", "county": "Desamparados", "estado_nuevo": "San José"}), 1500),
              ("solo el país", nominatim("ok", {"country": "Costa Rica"}), 1500)]
    for n, (nombre, h, espera) in enumerate(FALLAS):
        p = abrir(b); hasta_ubicacion(p)
        gps(p, 9.9281, -84.0907, h, espera)
        sel = p.eval_on_selector("#zsel", "e=>e.value")
        b.ok("Mapa %s: no bloquea (no dice «Aún no llegamos»)" % nombre, sel != "-2" and "Aún no llegamos" not in txt(p, "#zok"), [sel, txt(p, "#zok")])
        siguiente(p)
        b.ok("Mapa %s: pide elegir la zona en la lista" % nombre, "elige tu zona" in txt(p, "#er"), txt(p, "#er"))
        p.select_option("#zsel", "0"); p.wait_for_timeout(150)
        j = terminar(p, HORAS[n])
        b.ok("Mapa %s: la reserva se completa" % nombre, j and j.get("zone") == ZONAS[0]["n"], j and j.get("zone"))
        b.ok("Mapa %s: sin errores de JS" % nombre, not p.errs, p.errs[:2])

    # 3) Fuera de zona de verdad (negocio solo del Valle Central): no bloquea; «Mi zona no aparece» lleva a WhatsApp
    p = abrir(b, zonas=ZONAS[:4]); hasta_ubicacion(p)
    gps(p, 9.9907, -83.0359, nominatim("ok", {"town": "Bribrí", "county": "Talamanca", "province": "Limón"}))
    b.ok("Fuera de zona: lo dice sin bloquear la lista", p.eval_on_selector("#zsel", "e=>e.value") != "-2" and "Talamanca" in txt(p, "#gpsM"), [txt(p, "#gpsM"), txt(p, "#zok")])
    p.select_option("#zsel", "-2"); p.wait_for_timeout(150); siguiente(p)
    b.ok("Fuera de zona: «Mi zona no aparece» ofrece WhatsApp y no deja reservar", "no la cubrimos" in txt(p, "#er") and p.locator("#zok a").count() > 0, txt(p, "#er"))

    # 4) Otros proveedores: mosaicos del mapa, píxel de Meta con respuesta rota y backend con error
    p = abrir(b, {"**/tile.openstreetmap.org/**": lambda r: r.fulfill(status=503, body=""),
                  "**/connect.facebook.net/**": lambda r: r.fulfill(status=200, content_type="text/javascript", body="throw new Error('pixel roto')"),
                  "**/*.workers.dev/**": lambda r: r.fulfill(status=500, body="error")}, px=True)
    hasta_ubicacion(p); gps(p, 9.9981, -84.1165, nominatim("ok", {"town": "Santo Domingo", "county": "Santo Domingo", "province": "Heredia"}))
    j = terminar(p, "12:00")
    b.ok("Mosaicos caídos, píxel roto y backend con error: la reserva se completa", j and j.get("zone") == "Provincia de Heredia", j and j.get("zone"))
    b.ok("…y el error del píxel no rompe la página", all("pixel roto" in e or "fbq" in e for e in p.errs), p.errs[:3])
    b.resumen()
