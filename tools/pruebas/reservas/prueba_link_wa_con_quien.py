"""Link corto de los WhatsApp automáticos (?wa=<slug>.<tk>) con «Elegir con quién» encendido (de la revisión del 30 nov):
«Mi cita» dice quién atiende, al moverla solo ofrece las horas libres de esa persona y la deja en su cupo, una cita de antes de
encender la función se mueve igual, cancelar libera los cupos de esa persona y ?wa=<slug> sin código abre reservas con el selector.
Todo igual que con ?n=<slug>&cita=<tk>, con la imitación de las reglas de Firestore puesta."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import *
from comun.base import Banco

D1, D2, D3 = dia(1), dia(2), dia(3)
SVC = [{"id": "a", "n": "Corte", "p": 6000, "d": 30, "ic": "img:tijeras"}, {"id": "b", "n": "Barba", "p": 4000, "d": 30, "ic": "img:navaja"},
       {"id": "c", "n": "Tinte", "p": 20000, "d": 60, "ic": "img:tinte"}]
PROS = [{"k": 0, "n": "Carlos", "sv": [], "days": []}, {"k": 1, "n": "Luis", "sv": ["a", "b"], "days": []}, {"k": 2, "n": "Ana", "sv": ["c"], "days": [4]}]
ANTES = ms_cr(BASE) - 86400000

def abrir(b, ruta, datos):
    p = b.abrir(ruta, datos, antes=reloj(), espera=1500); activar_reglas(p); p.wait_for_timeout(500); return p

def ocupar(datos, d, hhmm, k, job="OTRA1"):
    datos["biz/U1/slots/%s_%s%s" % (d, hhmm, "_%d" % k if k else "")] = {"date": d, "t": hhmm, "job": job}

with Banco() as b:
    for ruta in ("/r/?n=prueba&cita=" + TK, "/r/?wa=prueba." + TK):
        # El servicio debe figurar en la barbería y en el catálogo de Luis.
        datos = con_cita(D2, "09:00", 30, carril="_1", mine_extra={"at": ms_cr(BASE), "items": ["Corte"]}, job_extra={"items": ["Corte"]}, type="barberia", services=SVC, quien=True, quienAt=ANTES, pros=PROS, lanes=3)
        ocupar(datos, D3, "1000", 1)
        p = abrir(b, ruta, datos)
        b.ok(ruta + " · Mi cita dice «Te atiende Luis»", p.locator("#mcWho").count() == 1 and "Luis" in txt(p, "#mcWho"), txt(p, "#mcb")[:200])
        p.click("#mcMove"); p.wait_for_timeout(700); p.click('#mdays button[data-d="%s"]' % D3); p.wait_for_timeout(300)
        h = p.evaluate("()=>[...document.querySelectorAll('#mhrs button')].map(b=>b.dataset.t)")
        b.ok(ruta + " · al mover solo ve horas libres de Luis", "10:00" not in h and "10:30" in h, h[:6])
        p.click('#mhrs button[data-t="11:00"]'); p.wait_for_timeout(150); p.click("#mGo"); p.wait_for_timeout(900)
        b.ok(ruta + " · la cita movida queda en el cupo de Luis y las reglas la aceptan", slots_de(p, JOB) == [D3 + "_1100_1"] and not negado(p) and not p.errs, [slots_de(p, JOB), negado(p), p.errs[:2]])
    # cita de antes de encender la función, por ?wa=
    datos = con_cita(D2, "09:00", 30, mine_extra={"at": ANTES - 3600000}, type="barberia", services=SVC, quien=True, quienAt=ANTES, pros=PROS, lanes=3)
    p = abrir(b, "/r/?wa=prueba." + TK, datos)
    b.ok("?wa= · cita de antes: no dice quién atiende", p.locator("#mcWho").count() == 0)
    mover(p, D3, "11:00")
    b.ok("?wa= · cita de antes: se mueve igual", len(slots_de(p, JOB)) == 1 and slots_de(p, JOB)[0].startswith(D3 + "_1100") and not negado(p) and not p.errs, [slots_de(p, JOB), negado(p), p.errs[:2]])
    # cancelar por ?wa= libera el cupo de Luis
    datos = con_cita(D2, "09:00", 60, carril="_1", mine_extra={"at": ms_cr(BASE)}, type="barberia", services=SVC, quien=True, quienAt=ANTES, pros=PROS, lanes=3)
    p = abrir(b, "/r/?wa=prueba." + TK, datos); cancelar(p)
    b.ok("?wa= · cancelar libera los bloques de Luis", slots_de(p, JOB) == [] and not negado(p) and not p.errs, [slots_de(p), negado(p), p.errs[:2]])
    # «Reservar otra cita» desde Mi cita por ?wa= con Elegir con quién: el selector sale
    datos = con_cita(D2, "09:00", 30, carril="_1", mine_extra={"at": ms_cr(BASE)}, type="barberia", services=SVC, quien=True, quienAt=ANTES, pros=PROS, lanes=3)
    p = abrir(b, "/r/?wa=prueba", datos)
    ir_a_servicios(p); elegir_servicios(p, [0]); siguiente(p, 700)
    f = p.evaluate("()=>[...document.querySelectorAll('#who [data-w]')].map(b=>b.textContent)")
    b.ok("?wa=slug (sin código) · reservas con selector de persona", f[:1] == ["Cualquiera"] and "Luis" in f, f)
    b.ok("sin errores de JS", not p.errs, p.errs[:2])
