"""Las 7 provincias de Costa Rica en la detección de zona (protocolo de incidentes; INC-2026-12-14).
El mapa (Nominatim) puede mandar la provincia en `state`, `province`, `region` o `state_district`, con o sin tildes y con
o sin «Provincia de». Con zonas por provincia y por cantón, cada provincia tiene que caer en su zona, y una que no está en la
lista no puede caer en otra. Datos ficticios, sin red."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import *
from comun.base import Banco

PROVINCIAS = [("San José", "Desamparados"), ("Alajuela", "Grecia"), ("Cartago", "Paraíso"), ("Heredia", "Santo Domingo"),
              ("Guanacaste", "Liberia"), ("Puntarenas", "Esparza"), ("Limón", "Pococí")]
SIN_TILDE = {"San José": "San Jose", "Limón": "Limon"}
CLAVES = ["state", "province", "region", "state_district"]

with Banco() as b:
    # 1) zonas «Provincia de X»: cada provincia en cada clave posible, con y sin tilde
    zp = [{"n": "Provincia de " + p, "fee": 0} for p, _ in PROVINCIAS]
    datos, _ = negocio_cr(home=True, zones=zp)
    p = b.abrir("/r/?n=prueba", datos, antes=reloj()); p.wait_for_function("()=>P&&P.zones", timeout=8000)
    for i, (prov, canton) in enumerate(PROVINCIAS):
        for k in CLAVES:
            for nombre in sorted({prov, SIN_TILDE.get(prov, prov)}):
                r = p.evaluate("a=>zoneFor(a)", {"county": canton, "town": canton, k: nombre})
                b.ok("Provincia %s en «%s» (%s) → su zona" % (prov, k, nombre), r == i, r)
    # 2) zonas solo con el nombre de la provincia (sin «Provincia de»)
    datos2, _ = negocio_cr(home=True, zones=[{"n": p, "fee": 0} for p, _ in PROVINCIAS])
    p = b.abrir("/r/?n=prueba", datos2, antes=reloj()); p.wait_for_function("()=>P&&P.zones", timeout=8000)
    for i, (prov, canton) in enumerate(PROVINCIAS):
        r = p.evaluate("a=>zoneFor(a)", {"county": canton, "province": prov})
        b.ok("Zona «%s» sin «Provincia de» → su zona" % prov, r == i, r)
    # 3) una provincia que no está en la lista no cae en otra (negocio solo del Valle Central)
    datos3, _ = negocio_cr(home=True, zones=zp[:4])
    p = b.abrir("/r/?n=prueba", datos3, antes=reloj()); p.wait_for_function("()=>P&&P.zones", timeout=8000)
    for prov, canton in PROVINCIAS[4:]:
        for k in CLAVES:
            r = p.evaluate("a=>zoneFor(a)", {"county": canton, k: prov})
            b.ok("Fuera de zona: %s («%s») no cae en otra" % (prov, k), r == -1, r)
    # 4) zonas por cantón: el cantón manda aunque venga la provincia
    datos4, _ = negocio_cr(home=True, zones=[{"n": c, "fee": 0} for _, c in PROVINCIAS])
    p = b.abrir("/r/?n=prueba", datos4, antes=reloj()); p.wait_for_function("()=>P&&P.zones", timeout=8000)
    for i, (prov, canton) in enumerate(PROVINCIAS):
        r = p.evaluate("a=>zoneFor(a)", {"county": canton, "province": prov})
        b.ok("Zona por cantón: %s (%s) → su zona" % (canton, prov), r == i, r)
    b.ok("Sin errores de JS", not p.errs, p.errs[:2])
    b.resumen()
