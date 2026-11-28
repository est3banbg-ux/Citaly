"""«¿Qué atiende tu negocio?» en la página de reservas (28 nov 2026).
Antes, un negocio de refrigeración o de tipo «otro» (un mariachi) decía «＋ Agregar otro carro» aunque no atendiera carros.
Ahora el dueño (o Esteban desde el admin) escoge qué atiende: pub.unit = carro, persona, mascota, equipo o nada.
- Sin contestar (todos los negocios de antes): exactamente lo de siempre, según el tipo.
- «equipo»: «Agregar otro equipo». «nada»: no sale el botón de agregar otro.
- Con «precio según vehículo» encendido, la página siempre habla de carros."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import *
from comun.base import Banco

D1 = dia(1)
SVC = [{"id": "a", "n": "Mantenimiento de aire", "p": 25000, "d": 60, "ic": "img:filtro"}, {"id": "b", "n": "Recarga de gas", "p": 18000, "d": 30, "ic": "img:filtro"}]
TXT = "()=>({boton:document.getElementById('addCarB').textContent,ayuda:document.querySelector('#addCar p').textContent,titulo:document.getElementById('sT').textContent,visible:!document.getElementById('addCar').hidden,paso:document.getElementById('s-svc').innerText})"


def abrir(b, **extra):
    datos, _ = negocio_cr(**extra)
    p = b.abrir("/r/?n=prueba", datos, antes=reloj()); activar_reglas(p)
    ir_a_servicios(p)
    return p


with Banco() as b:
    # 1) Negocios de antes (sin contestar): nada cambia
    for tipo in ("refri", "otro"):
        t = abrir(b, type=tipo, services=SVC).evaluate(TXT)
        b.ok("%s sin contestar: sigue igual que antes («Agregar otro carro»)" % tipo, t["visible"] and t["boton"] == "＋ Agregar otro carro" and t["titulo"] == "¿Qué te vas a hacer?", t)
    t = abrir(b, type="barberia", services=SVC).evaluate(TXT)
    b.ok("Barbería sin contestar: sigue con «otra persona»", t["boton"] == "＋ Agregar otra persona", t["boton"])

    # 2) Equipos
    p = abrir(b, type="refri", unit="equipo", name="Refrigeración Polo", services=SVC)
    t = p.evaluate(TXT)
    b.ok("Equipos: el botón dice «Agregar otro equipo» y nada habla de carros", t["visible"] and t["boton"] == "＋ Agregar otro equipo" and "carro" not in t["paso"].lower() and "equipo" in t["ayuda"].lower(), t)
    b.ok("Equipos: pregunta qué servicio necesita y, opcional, qué equipo es", t["titulo"] == "¿Qué servicio necesitas?" and p.evaluate("()=>!document.getElementById('unW').hidden&&document.getElementById('unL').textContent") == "¿Qué equipo es? (opcional)", t["titulo"])
    p.fill("#unom", "Aire del cuarto"); elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(300)
    b.ok("Equipos: después de agregar, pregunta por el equipo 2", txt(p, "#sT") == "¿Qué le hacemos al equipo 2?" and "Aire del cuarto" in txt(p, "#carsDone"), [txt(p, "#sT"), txt(p, "#carsDone")])
    elegir_servicios(p, [1]); siguiente(p, 600)
    b.ok("Equipos: al escoger el día avisa «Son 2 equipos»", txt(p, "#whenN").startswith("Son 2 equipos"), txt(p, "#whenN"))
    elegir_dia_hora(p, D1, "09:00"); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p)
    j = (list(jobs(p).values()) or [{}])[0]
    b.ok("Equipos: la cita guarda cada servicio con su equipo y las reglas la aceptan", j.get("items") == ["Mantenimiento de aire · Aire del cuarto", "Recarga de gas · Equipo 2"] and j.get("total") == 43000 and not negado(p) and not p.errs, [j.get("items"), j.get("total"), negado(p), p.errs[:2]])
    b.ok("Equipos: el WhatsApp de aviso no menciona carros", "Carro" not in (p.get_attribute("#okWa", "href") or "") and "%F0%9F%9A%99" not in (p.get_attribute("#okWa", "href") or ""))

    # 3) No aplica: sin botón de agregar otro
    p = abrir(b, type="otro", unit="nada", name="Mariachi Sol", services=[{"id": "a", "n": "Serenata", "p": 60000, "d": 60, "ic": "✨"}])
    t = p.evaluate(TXT)
    b.ok("No aplica: no sale el botón de agregar otro ni la palabra «carro»", not t["visible"] and "carro" not in t["paso"].lower(), t["paso"][:120])
    b.ok("No aplica: no pide nombre de nada", p.evaluate("()=>document.getElementById('unW').hidden"))
    elegir_servicios(p, [0]); siguiente(p, 600); elegir_dia_hora(p, D1, "10:00"); siguiente(p); llenar_datos(p); siguiente(p)
    res = p.evaluate("()=>document.getElementById('sum').innerText")
    b.ok("No aplica: el resumen no trae renglón de carro ni de unidad", "Carro" not in res and "🚙" not in res and "Cita 1" not in res, res[:200])
    confirmar(p)
    j = (list(jobs(p).values()) or [{}])[0]
    b.ok("No aplica: la reserva sale completa (₡60 000, sin vehículo) y las reglas la aceptan", j.get("items") == ["Serenata"] and j.get("total") == 60000 and j.get("veh", "") == "" and not negado(p) and not p.errs, [j.get("items"), negado(p), p.errs[:2]])

    # 4) El dueño manda sobre el tipo
    t = abrir(b, type="otro", unit="persona", services=SVC).evaluate(TXT)
    b.ok("Tipo «otro» que atiende personas: «otra persona»", t["boton"] == "＋ Agregar otra persona", t["boton"])
    t = abrir(b, type="barberia", unit="carro", services=SVC).evaluate(TXT)
    b.ok("Una barbería que eligiera «Carros» vería «otro carro»", t["boton"] == "＋ Agregar otro carro", t["boton"])
    t = abrir(b, type="otro", unit="mascota", services=SVC).evaluate(TXT)
    b.ok("Tipo «otro» que atiende mascotas: «otra mascota»", t["boton"] == "＋ Agregar otra mascota", t["boton"])

    # 5) Con precio según vehículo, siempre carros (aunque diga otra cosa)
    veh = dict(type="detailing", unit="nada", mods={"vehiculo": True}, veh=[{"n": "Sedán", "x": 0}, {"n": "SUV", "x": 5000}],
               services=[{"id": "a", "n": "Lavado", "p": 8000, "d": 60, "ic": "✨", "vx": True}])
    p = abrir(b, **veh)
    b.ok("Con precio según vehículo: pregunta el vehículo y deja «Agregar otro carro»", p.evaluate("()=>document.getElementById('s-veh').classList.contains('on')&&!document.getElementById('addCar').hidden&&document.getElementById('addCarB').textContent") == "＋ Agregar otro carro" and not p.errs, p.errs[:2])

    # 6) Valores raros: se ignoran y manda el tipo
    for raro in ("__proto__", "constructor", "CARRO", 7, None, ""):
        p = abrir(b, type="salon", unit=raro, services=SVC)
        b.ok("unit=%r: se ignora (salón sigue con «otra persona») y no da error" % (raro,), p.evaluate("()=>document.getElementById('addCarB').textContent") == "＋ Agregar otra persona" and not p.errs, p.errs[:2])
