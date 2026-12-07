"""Números → «Servicios estrella» agrupa por servicio, sin la etiqueta de a quién se le hizo (28 nov 2026).
Error que encontró la revisión: una cita de reservas guarda «Baño · Rocky» (nombre de la mascota) o «Lavado · Carro 2»
(varios carros), y cada una salía en su propia fila en vez de sumarse al servicio."""
import datetime, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, html_mal

T = datetime.date.today().isoformat()


def job(i, lineas):
    tot = sum(p for _, p in lineas)
    return {"id": i, "cli": "Cliente " + i, "tel": "8888000" + i[-1], "items": [n for n, _ in lineas], "lines": [{"n": n, "p": p} for n, p in lineas],
            "date": T, "time": "09:00", "dur": 60, "sub": tot, "disc": 0, "fee": 0, "total": tot, "st": "Lista", "at": 1}


FILAS = "()=>[...document.querySelectorAll('#top .li')].map(e=>e.innerText.replace(/\\s+/g,' ').trim())"

with Banco() as b:
    datos, usuario = negocio(type="mascotas", name="Peludos Grooming")
    datos["biz/U1/jobs/J1"] = job("J1", [("Baño · Luna", 10000)])
    datos["biz/U1/jobs/J2"] = job("J2", [("Baño", 10000)])
    datos["biz/U1/jobs/J3"] = job("J3", [("Baño · Max", 10000), ("Corte de uñas · Mascota 2", 3000)])
    datos["biz/U1/jobs/J4"] = job("J4", [("Lavado · Carro 2", 8000), ("Lavado · Toyota Hilux 2020", 8000)])
    datos["biz/U1/jobs/J5"] = job("J5", [("__proto__", 500), ("constructor · x", 700), (" · sin nombre", 900)])
    p = abrir_app(b, datos, usuario, "turbo")
    p.evaluate("()=>{go('numeros');NUM.show('gan')}"); p.wait_for_timeout(500)  # «Servicios más vendidos» está en la pestaña Ganancia (7 dic)
    filas = p.evaluate(FILAS)
    b.ok("Servicios estrella: los tres baños se suman en una sola fila («Baño ×3», ₡30 000)", any(f.startswith("Baño ×3") and "30" in f for f in filas) and not any("Luna" in f or "Max" in f for f in filas), filas)
    b.ok("Servicios estrella: también junta los de varios carros («Lavado ×2»)", any(f.startswith("Lavado ×2") for f in filas) and not any("Carro 2" in f or "Hilux" in f for f in filas), filas)
    b.ok("Servicios estrella: «Corte de uñas» sale sin la etiqueta de la mascota", any(f.startswith("Corte de uñas ×1") for f in filas), filas)
    b.ok("Servicios estrella: nombres raros de servicio no rompen la lista", not p.errs and not html_mal(p) and len(filas) >= 4, [p.errs[:2], filas])

    # Un negocio cuyos servicios de verdad se llaman «Lavado · SUV» y «Lavado · Sedán»: no se mezclan
    svc = [{"id": "s1", "n": "Lavado · SUV", "p": 10000, "d": 60, "ic": "✨"}, {"id": "s2", "n": "Lavado · Sedán", "p": 8000, "d": 60, "ic": "✨"}]
    datos, usuario = negocio(services=svc)
    datos["biz/U1/jobs/K1"] = job("K1", [("Lavado · SUV", 10000)])
    datos["biz/U1/jobs/K2"] = job("K2", [("Lavado · Sedán", 8000)])
    datos["biz/U1/jobs/K3"] = job("K3", [("Lavado · SUV", 10000), ("Lavado · SUV · Carro 2", 10000)])
    p = abrir_app(b, datos, usuario, "turbo")
    p.evaluate("()=>{go('numeros');NUM.show('gan')}"); p.wait_for_timeout(500)  # «Servicios más vendidos» está en la pestaña Ganancia (7 dic)
    filas = p.evaluate(FILAS)
    b.ok("Servicios con « · » en su propio nombre se cuentan aparte, y el del segundo carro se suma al suyo («Lavado · SUV ×3», «Lavado · Sedán ×1»)", len(filas) == 2 and any(f.startswith("Lavado · SUV ×3") for f in filas) and any(f.startswith("Lavado · Sedán ×1") for f in filas) and not p.errs, filas)
