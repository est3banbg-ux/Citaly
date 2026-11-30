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
    siguiente(p, 600)
    b.ok("Barbería: al escoger el día avisa «Son 2 personas», no carros", txt(p, "#whenN").startswith("Son 2 personas: necesitamos unas 1 h 30 min"), txt(p, "#whenN"))
    elegir_dia_hora(p, D1, "09:00"); siguiente(p); llenar_datos(p); siguiente(p)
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

    elegir_servicios(p, [0]); siguiente(p, 600)
    b.ok("Mascotas: al escoger el día avisa «Son 2 mascotas»", txt(p, "#whenN").startswith("Son 2 mascotas: necesitamos unas 2 h"), txt(p, "#whenN"))
    elegir_dia_hora(p, D1, "10:00"); siguiente(p); llenar_datos(p); siguiente(p)
    res = p.evaluate("()=>document.getElementById('sum').innerText")
    b.ok("Mascotas: el resumen separa «Mascota 1» y «Mascota 2»", "🐾 Mascota 1" in res and "🐾 Mascota 2" in res and "Carro" not in res, res[:200])
    confirmar(p)
    j = (list(jobs(p).values()) or [{}])[0]
    b.ok("Mascotas: la cita guarda los dos baños con su mascota, ₡20 000 y 2 h, y las reglas la aceptan", j.get("items") == ["Baño · Mascota 1", "Baño · Mascota 2"] and j.get("total") == 20000 and j.get("dur") == 120 and j.get("veh", "") == "" and not negado(p) and not p.errs, [j.get("items"), j.get("total"), j.get("dur"), negado(p), p.errs[:2]])

    # 2b) Quitar a una persona: las demás se renumeran y el total baja
    p = abrir(b, type="barberia", services=SVC)
    elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(250)      # persona 1: corte (6 000)
    elegir_servicios(p, [1]); p.click("#addCarB"); p.wait_for_timeout(250)      # persona 2: barba (4 000)
    elegir_servicios(p, [0, 1])                                                  # persona 3: corte + barba (10 000)
    b.ok("3 personas: total ₡20 000 y lo dice", txt(p, "#tot") == "₡20 000" and "3 personas" in txt(p, "#tl"), [txt(p, "#tot"), txt(p, "#tl")])
    p.click('#carsDone [data-rc="0"]'); p.wait_for_timeout(250)
    fichas = p.evaluate("()=>[...document.querySelectorAll('#carsDone [data-rc]')].map(e=>e.textContent)")
    b.ok("Quitar a la primera: queda una ficha «Persona 1» (la que era la 2), ₡14 000 y «2 personas»", len(fichas) == 1 and "Persona 1" in fichas[0] and "₡4 000" in fichas[0].replace("\xa0", " ") and txt(p, "#tot") == "₡14 000" and "2 personas" in txt(p, "#tl") and txt(p, "#sT") == "¿Qué se va a hacer la persona 2?", [fichas, txt(p, "#tot"), txt(p, "#tl"), txt(p, "#sT")])
    b.ok("Quitar a una persona: sin errores de JS", not p.errs, p.errs[:2])

    # 2c) El cliente trae guardado el carro de otra reserva (la memoria es de todo citalyapp.com): en una barbería no pinta nada
    MEM = "localStorage.setItem('citaly_cli',JSON.stringify({n:'Ana Pérez',t:'88887777',m:'Toyota Hilux 2020'}));"
    datos, _ = negocio_cr(type="barberia", name="Barbería El Legado", services=SVC)
    p = b.abrir("/r/?n=prueba", datos, antes=reloj() + MEM); activar_reglas(p)
    ir_a_servicios(p); elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(250); elegir_servicios(p, [1])
    b.ok("Carro guardado + barbería: la ficha dice «Persona 1», no el carro", "Persona 1" in txt(p, "#carsDone") and "Hilux" not in txt(p, "#carsDone"), txt(p, "#carsDone"))
    siguiente(p, 600); elegir_dia_hora(p, D1, "11:00"); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p)
    j = (list(jobs(p).values()) or [{}])[0]
    wa = p.get_attribute("#okWa", "href") or ""
    b.ok("Carro guardado + barbería: ni la cita ni el WhatsApp mencionan el carro", j.get("items") == ["Corte de cabello · Persona 1", "Barba · Persona 2"] and j.get("veh", "") == "" and "Hilux" not in wa and "%F0%9F%9A%99" not in wa and not p.errs, [j.get("items"), j.get("veh"), wa[:160]])
    datos, _ = negocio_cr(type="detailing", services=SVC)
    p = b.abrir("/r/?n=prueba", datos, antes=reloj() + MEM); activar_reglas(p)
    ir_a_servicios(p); elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(250)
    b.ok("Carro guardado + negocio de carros: sigue usando el modelo guardado, como antes", "Toyota Hilux 2020" in txt(p, "#carsDone"), txt(p, "#carsDone"))

    # 2e) Nombre opcional: el de la mascota desde la primera, y el de la segunda persona en adelante
    VIS = "()=>!document.getElementById('unW').hidden"
    MASC = [{"id": "a", "n": "Baño", "p": 10000, "d": 60, "ic": "img:tina_mascota"}, {"id": "b", "n": "Corte de uñas", "p": 3000, "d": 30, "ic": "img:cortaunas"}]
    p = abrir(b, type="mascotas", name="Peludos Grooming", services=MASC)
    b.ok("Mascotas: pregunta el nombre desde la primera («¿Cómo se llama? (opcional)», ej. Rocky)", p.evaluate(VIS) and txt(p, "#unL") == "¿Cómo se llama? (opcional)" and p.get_attribute("#unom", "placeholder") == "Ej: Rocky", [p.evaluate(VIS), txt(p, "#unL")])
    p.fill("#unom", "  Rocky  "); elegir_servicios(p, [0]); siguiente(p, 600)
    elegir_dia_hora(p, D1, "09:00"); siguiente(p); llenar_datos(p); siguiente(p)
    res = p.evaluate("()=>document.getElementById('sum').innerText")
    b.ok("Una mascota con nombre: el resumen dice «🐾 Rocky»", "🐾 Rocky" in res and "Mascota 1" not in res, res[:160])
    confirmar(p)
    j = (list(jobs(p).values()) or [{}])[0]
    wa = p.get_attribute("#okWa", "href") or ""
    b.ok("Una mascota con nombre: la cita dice «Baño · Rocky» y el WhatsApp lleva la huella, no el carro", j.get("items") == ["Baño · Rocky"] and j.get("veh") == "Rocky" and "%F0%9F%90%BE%20Rocky" in wa and "%F0%9F%9A%99" not in wa and not negado(p) and not p.errs, [j.get("items"), j.get("veh"), wa[:200], negado(p), p.errs[:2]])
    p = abrir(b, type="mascotas", services=MASC)
    p.fill("#unom", "Rocky"); elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(250)
    b.ok("Al agregar otra mascota la pregunta del nombre queda vacía y la ficha dice «🐾 Rocky»", p.input_value("#unom") == "" and "🐾 Rocky" in txt(p, "#carsDone"), [p.input_value("#unom"), txt(p, "#carsDone")])
    elegir_servicios(p, [1]); siguiente(p, 600); elegir_dia_hora(p, D1, "10:00"); siguiente(p); llenar_datos(p, tel="8888 6666"); siguiente(p); confirmar(p)
    j = (list(jobs(p).values()) or [{}])[0]
    b.ok("Dos mascotas, una con nombre y otra sin: «Baño · Rocky» y «Corte de uñas · Mascota 2»", j.get("items") == ["Baño · Rocky", "Corte de uñas · Mascota 2"] and j.get("veh") == "Rocky + Mascota 2" and not negado(p), [j.get("items"), j.get("veh"), negado(p)])
    p = abrir(b, type="mascotas", services=MASC)
    p.fill("#unom", '<img src=x onerror="window.__XSS=1"><b>Luna</b>'); elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(250); elegir_servicios(p, [1]); siguiente(p, 600)
    elegir_dia_hora(p, D1, "13:00"); siguiente(p); llenar_datos(p, tel="8888 5555"); siguiente(p); p.wait_for_timeout(300)
    b.ok("Un nombre con HTML se muestra como texto, no se ejecuta ni mete etiquetas (y se corta a 30 letras)", p.evaluate("()=>!window.__XSS&&!document.querySelector('#carsDone img,#sum img[src=x],#sum b b')") and len(p.input_value("#unom")) == 0 and "<img" in p.evaluate("()=>document.getElementById('sum').innerText") and not p.errs, p.errs[:2])
    p = abrir(b, type="barberia", services=SVC)
    b.ok("Barbería: a la primera persona no se le pregunta el nombre (ya lo da al final)", not p.evaluate(VIS))
    elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(250)
    b.ok("Barbería: a la segunda sí («¿Para quién es? (opcional)»)", p.evaluate(VIS) and txt(p, "#unL") == "¿Para quién es? (opcional)", [p.evaluate(VIS), txt(p, "#unL")])
    p.fill("#unom", "Daniel"); elegir_servicios(p, [1]); siguiente(p, 600); elegir_dia_hora(p, D1, "14:00"); siguiente(p); llenar_datos(p, tel="8888 4444"); siguiente(p)
    res = p.evaluate("()=>document.getElementById('sum').innerText")
    confirmar(p)
    j = (list(jobs(p).values()) or [{}])[0]
    b.ok("Barbería: la cita dice «Corte de cabello · Persona 1» y «Barba · Daniel»", j.get("items") == ["Corte de cabello · Persona 1", "Barba · Daniel"] and "👤 Daniel" in res and "👤 Persona 1" in res and not negado(p) and not p.errs, [j.get("items"), res[:160], negado(p)])
    p = abrir(b, type="barberia", services=SVC)
    elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(250); p.fill("#unom", "Daniel"); elegir_servicios(p, [1])
    p.click('#carsDone [data-rc="0"]'); p.wait_for_timeout(250)
    siguiente(p, 600); elegir_dia_hora(p, D1, "15:00"); siguiente(p); llenar_datos(p, tel="8888 3333"); siguiente(p); confirmar(p)
    j = (list(jobs(p).values()) or [{}])[0]
    b.ok("Barbería: si se quita a la primera, queda una sola persona y la cita va sin nombres ni etiquetas", j.get("items") == ["Barba"] and j.get("veh", "") == "" and not p.errs, [j.get("items"), j.get("veh")])
    for tipo in ("detailing", "refri", "otro"):
        p = abrir(b, type=tipo, services=SVC)
        elegir_servicios(p, [0]); p.click("#addCarB"); p.wait_for_timeout(250)
        b.ok("%s: nunca se pregunta ese nombre" % tipo, not p.evaluate(VIS) and not p.errs, p.errs[:2])

    # 2d) A domicilio con zonas: en personas y mascotas no se habla del vehículo
    zonas = [{"n": "Heredia", "fee": 0}, {"n": "Cartago", "fee": 3000}]
    for tipo, ph, ic in (("mascotas", "Elige tu zona…", "🏠 Domicilio"), ("spa", "Elige tu zona…", "🏠 Domicilio"), ("detailing", "Elige dónde está tu vehículo…", "🚗 Domicilio"), ("refri", "Elige dónde está tu vehículo…", "🚗 Domicilio")):
        datos, _ = negocio_cr(type=tipo, services=SVC, home=True, zones=zonas)
        p = b.abrir("/r/?n=prueba", datos, antes=reloj())
        d = p.evaluate("()=>({ph:(document.querySelector('#zsel option')||{}).textContent||'',t:document.body.innerText,ico:(document.querySelector('#pk use')||{getAttribute(){return ''}}).getAttribute('href')})")
        b.ok("%s a domicilio: la zona pide %r y la lista dice %r" % (tipo, ph, ic), d["ph"] == ph and ic in d["t"] and (tipo in ("detailing", "refri") or "🚗" not in d["t"]) and not p.errs, [d["ph"], p.errs[:2]])
        b.ok("%s a domicilio: «Vamos donde estés» lleva %s" % (tipo, "el carro, como siempre" if tipo in ("detailing", "refri") else "el pin, no un carro"), d["ico"] == ("#i-car" if tipo in ("detailing", "refri") else "#i-pin"), d["ico"])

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
