"""ERROR (14 dic 2026, reportado por Details Pro): con zonas por provincia («Provincia de San José», «Provincia de
Cartago»…), al tocar «Usar mi ubicación actual» en Desamparados, Coronado, Puriscal, Tres Ríos o Paraíso salía
«Aún no llegamos a Desamparados» y no dejaba reservar. El mapa (Nominatim) ahora manda la provincia de San José y
de Cartago en `province` en vez de `state`, y zoneFor() solo miraba `state`.
Arreglo: zoneFor() también mira `province` (y `region`)."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import *
from comun.base import Banco

Z = [{"n": "Provincia de San José", "fee": 0}, {"n": "Provincia de Alajuela", "fee": 0},
     {"n": "Provincia de Cartago", "fee": 0}, {"n": "Provincia de Heredia", "fee": 0}]
CASOS = [
    ("Desamparados (province)", {"town": "Desamparados", "county": "Desamparados", "province": "San José"}, 0),
    ("Coronado (province)", {"town": "San Isidro", "county": "Vázquez de Coronado", "province": "San José"}, 0),
    ("Tres Ríos (province)", {"town": "Tres Ríos", "county": "La Unión", "province": "Cartago"}, 2),
    ("Paraíso (province)", {"town": "Paraíso", "county": "Paraíso", "province": "Cartago"}, 2),
    ("Grecia (state, como antes)", {"town": "Grecia", "county": "Grecia", "state": "Alajuela"}, 1),
    ("Santo Domingo (state, como antes)", {"town": "Santo Domingo", "county": "Santo Domingo", "state": "Heredia"}, 3),
    ("Liberia (fuera de zona, como antes)", {"city": "Liberia", "county": "Liberia", "province": "Guanacaste"}, -1),
    ("Limón (fuera de zona, como antes)", {"city": "Limón", "county": "Limón", "state": "Limón"}, -1),
]

with Banco() as b:
    datos, _ = negocio_cr(home=True, zones=Z)
    p = b.abrir("/r/?n=prueba", datos, antes=reloj())
    p.wait_for_function("()=>P&&P.zones", timeout=8000)
    for nombre, addr, espera in CASOS:
        r = p.evaluate("a=>zoneFor(a)", addr)
        b.ok("Zona por ubicación: " + nombre, r == espera, r)
