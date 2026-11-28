"""«Agregar otro carro» en negocios que no son de carros (28 nov 2026).
Antes, la página de reservas de una barbería o un spa decía «＋ Agregar otro carro». Ahora las palabras salen de cfg.js
(C.unidad): otra persona en barbería, salón, uñas, spa, consultorio y tatuajes; otra mascota en mascotas.
Los negocios de carros, y los tipos sin palabras propias (refrigeración, otro), quedan exactamente como estaban."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import *
from comun.base import Banco

D1 = dia(1)
SVC = [{"id": "a", "n": "Corte de cabello", "p": 6000, "d": 30, "ic": "img:tijeras"}, {"id": "b", "n": "Barba", "p": 4000, "d": 30, "ic": "img:navaja"}]
TXT = "()=>({boton:document.getElementById('addCarB').textContent,ayuda:document.querySelector('#addCar p').textContent,titulo:document.getElementById('sT').textContent,visible:!document.getElementById('addCar').hidden})"


def abrir(b, **extra):
    datos, _ = negocio_cr(**extra)
    p = b.abrir("/r/?n=prueba", datos, antes=reloj()); activar_reglas(p)
    ir_a_servicios(p)
    return p


with Banco() as b:
    # 1) Barbería: otra persona
    p = abrir(b, type="barberia", name="Barbería El Legado", services=SVC)
    t = p.evaluate(TXT)
    b.ok("Barbería: el botón dice «Agregar otra persona»", t["visible"] and t["boton"] == "＋ Agregar otra persona", t)
    b.ok("Barbería: la ayuda habla de personas, no de carros", "carro" not in t["ayuda"].lower() and "persona" in t["ayuda"].lower(), t["ayuda"])
    b.ok("Barbería: en toda la página de servicios no sale la palabra «carro»", "carro" not in p.evaluate("()=>document.getElementById('s-svc').innerText").lower())
    elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(300)
    b.ok("Barbería: después de agregar, pregunta por la persona 2", txt(p, "#sT") == "¿Qué se va a hacer la persona 2?", txt(p, "#sT"))
    hecho = p.evaluate("()=>{const e=document.querySelector('#carsDone [data-rc]');return e?[e.textContent,e.getAttribute('aria-label')]:null}")
    b.ok("Barbería: la primera queda como «Persona 1» y se puede quitar", hecho and "Persona 1" in hecho[0] and "🚙" not in hecho[0] and hecho[1] == "Quitar a esta persona", hecho)
    b.ok("Barbería: el botón de no agregar más también habla de personas", txt(p, "#noMore") == "Ya no agrego más personas →", txt(p, "#noMore"))
    elegir_servicios(p, [0, 1])
    b.ok("Barbería: el total suma a las dos personas (₡16 000) y lo dice", txt(p, "#tot") == "₡16 000" and "2 personas" in txt(p, "#tl"), [txt(p, "#tot"), txt(p, "#tl")])
    siguiente(p, 600); elegir_dia_hora(p, D1, "09:00"); siguiente(p); llenar_datos(p); siguiente(p)
    res = p.evaluate("()=>document.getElementById('sum').innerText")
    b.ok("Barbería: el resumen separa «Persona 1» y «Persona 2», sin carros", "Persona 1" in res and "Persona 2" in res and "Carro" not in res and "🚙" not in res, res[:300])
    confirmar(p)
    js = jobs(p); jid, j = (list(js.items()) or [(None, {})])[0]
    b.ok("Barbería: la cita guarda los 3 servicios con su persona, ₡16 000 y 1 h 30", j.get("total") == 16000 and j.get("dur") == 90 and j.get("items") == ["Corte de cabello · Persona 1", "Corte de cabello · Persona 2", "Barba · Persona 2"], [j.get("total"), j.get("dur"), j.get("items")])
    b.ok("Barbería: no guarda nada en el campo de vehículo", j.get("veh", "") == "", j.get("veh"))
    b.ok("Barbería: las reglas reales aceptarían la reserva y no hay errores de JS", not negado(p) and not p.errs, [negado(p), p.errs[:2]])
    wa = p.get_attribute("#okWa", "href") or ""
    b.ok("Barbería: el WhatsApp de aviso no menciona carros", "%F0%9F%9A%99" not in wa and "Carro" not in wa, wa[:200])

    # 2) Mascotas: otra mascota
    p = abrir(b, type="mascotas", name="Peludos Grooming", services=[{"id": "a", "n": "Baño", "p": 10000, "d": 60, "ic": "img:tina_mascota"}])
    t = p.evaluate(TXT)
    b.ok("Mascotas: botón, ayuda y título hablan de la mascota", t["boton"] == "＋ Agregar otra mascota" and "mascota" in t["ayuda"].lower() and t["titulo"] == "¿Qué le hacemos a tu mascota?", t)
    elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(300)
    b.ok("Mascotas: pregunta por la mascota 2 y marca la primera con la huella", txt(p, "#sT") == "¿Qué le hacemos a la mascota 2?" and "🐾 Mascota 1" in txt(p, "#carsDone"), [txt(p, "#sT"), txt(p, "#carsDone")])
    b.ok("Mascotas: sin errores de JS", not p.errs, p.errs[:3])

    # 3) Los demás rubros de personas
    for tipo in ("salon", "unas", "spa", "salud", "tatuajes"):
        p = abrir(b, type=tipo, services=SVC)
        t = p.evaluate(TXT)
        b.ok("%s: «Agregar otra persona» y sin errores" % tipo, t["boton"] == "＋ Agregar otra persona" and t["titulo"] == "¿Qué te vas a hacer?" and not p.errs, [t, p.errs[:2]])

    # 4) Lo que NO cambia: negocios de carros, refrigeración y «otro»
    for tipo in ("detailing", "lavacar", "taller", "refri", "otro"):
        p = abrir(b, type=tipo, services=SVC)
        t = p.evaluate(TXT)
        b.ok("%s: sigue igual que antes («Agregar otro carro»)" % tipo, t["visible"] and t["boton"] == "＋ Agregar otro carro" and t["ayuda"].startswith("¿Tienes otro carro?") and t["titulo"] == "¿Qué te vas a hacer?", t)
    p = abrir(b, type="detailing", services=SVC)
    elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(300)
    b.ok("Detailing: el segundo sigue siendo «el carro 2»", txt(p, "#sT") == "¿Qué le hacemos al carro 2?" and "🚙 Carro 1" in txt(p, "#carsDone"), [txt(p, "#sT"), txt(p, "#carsDone")])

    # 5) Un tipo que no es de carros pero tiene encendido «precio según vehículo» (lo activa el admin): manda el vehículo
    p = abrir(b, type="spa", services=[dict(SVC[0], vx=True)], mods={"vehiculo": True}, veh=[{"n": "Sedán", "x": 0}, {"n": "SUV", "x": 5000}])
    b.ok("Con precio según vehículo encendido, las palabras siguen siendo de carro", p.evaluate("()=>document.getElementById('addCarB').textContent") == "＋ Agregar otro carro" and not p.errs, p.errs[:2])

    # 6) Un tipo raro o vacío en el negocio no rompe nada
    for tipo in ("__proto__", "constructor", "", "inventado"):
        p = abrir(b, type=tipo, services=SVC)
        b.ok("Tipo %r: la página abre, deja «otro carro» y no da error" % tipo, p.evaluate("()=>document.getElementById('addCarB').textContent") == "＋ Agregar otro carro" and not p.errs, p.errs[:2])
