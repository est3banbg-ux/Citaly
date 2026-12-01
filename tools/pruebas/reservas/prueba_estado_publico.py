"""Página de reservas y el estado público est/{negocio} (seguridad del 30 nov).
subs/{negocio} deja de leerse sin sesión; la página lee est (copia de status/until). Mientras se pasa de uno a otro:
- est falta o dice «cerrado» → mira subs si las reglas lo dejan (así nada se cierra antes de tiempo);
- ninguno se puede leer → abierta (Firebase igual frena la cita de un negocio que no está al día: subOk en las reglas).
Y una reserva completa sigue funcionando con subs cerrado a la lectura."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco
from reservas.ayuda import negocio_cr, reloj, ts_rel, activar_reglas, negado, reservar, jobs, dia, con_cita, abrir_cita, TK

ABIERTA = "()=>!document.getElementById('land').hidden&&document.getElementById('closed').hidden&&!document.getElementById('go1').hidden"
CERRADA = "()=>!document.getElementById('land').hidden&&!document.getElementById('closed').hidden"
ACTIVO = {"status": "active", "until": ts_rel(dias=20)}


def abrir(b, sub=None, est=None, negar=None, quitar_subs=False):
    d, _ = negocio_cr(sub=sub)
    if quitar_subs:
        del d["subs/U1"]
    if est is not None:
        d["est/U1"] = est
    p = b.abrir("/r/?n=prueba", d, None, antes=reloj(), espera=1500, negar=negar)
    return p


with Banco() as b:
    casos = [
        ("est al día y subs cerrado a la lectura (reglas finales) → abierta", dict(est=ACTIVO, sub=ACTIVO, negar=["subs/"]), ABIERTA),
        ("sin est y subs se puede leer (antes de sincronizar) → abierta", dict(sub=ACTIVO), ABIERTA),
        ("est viejo «vencido» pero subs al día y se puede leer → abierta", dict(est={"status": "trial", "until": ts_rel(dias=-3)}, sub=ACTIVO), ABIERTA),
        ("est no se puede leer (código nuevo, reglas viejas) y subs al día → abierta", dict(sub=ACTIVO, negar=["est/"]), ABIERTA),
        ("est «suspended» y subs cerrado a la lectura → cerrada", dict(est={"status": "suspended", "until": ts_rel(dias=20)}, sub=ACTIVO, negar=["subs/"]), CERRADA),
        ("est vencido y subs cerrado a la lectura → cerrada", dict(est={"status": "active", "until": ts_rel(dias=-1)}, sub=ACTIVO, negar=["subs/"]), CERRADA),
        ("est de un negocio sin mensualidad ({null, null}) → cerrada", dict(est={"status": None, "until": None}, quitar_subs=True, negar=["subs/"]), CERRADA),
        ("sin est y sin subs (como antes: no hay mensualidad) → cerrada", dict(quitar_subs=True), CERRADA),
        ("sin est y subs cerrado a la lectura → abierta (Firebase igual frena la cita si no está al día)", dict(sub=ACTIVO, negar=["subs/"]), ABIERTA),
        ("est y subs sin poder leerse → abierta", dict(sub=ACTIVO, negar=["subs/", "est/"]), ABIERTA),
    ]
    for nombre, kw, cond in casos:
        p = abrir(b, **kw)
        b.ok(nombre, p.evaluate(cond), p.evaluate("()=>[document.getElementById('land').hidden,document.getElementById('closed').hidden,document.getElementById('nf').hidden]"))
        con = [c for c in p.consola if "Failed to load resource" not in c]  # fotos/letras de internet: el banco no tiene internet
        b.ok("  …sin errores de JS ni en la consola", not p.errs and not con, [p.errs[:2], con[:2]])

    # Reserva completa con las reglas finales: est al día, subs NO se puede leer (la imitación de reglas sí lo revisa: subOk)
    p = abrir(b, est=ACTIVO, sub=ACTIVO, negar=["subs/"])
    activar_reglas(p)
    reservar(p, [0], dia(1), "09:00")
    J = jobs(p)
    b.ok("Reserva completa con subs cerrado a la lectura: la cita queda creada", len(J) == 1 and not negado(p), [list(J), negado(p)])

    # Negocio pausado pero est viejo dice «al día» (caso raro: una pausa sin est): la página abre, pero la cita se rechaza
    p = abrir(b, est=ACTIVO, sub={"status": "suspended", "until": ts_rel(dias=20)}, negar=["subs/"])
    activar_reglas(p)
    reservar(p, [0], dia(1), "09:00")
    b.ok("est viejo «al día» de un negocio pausado: la cita NO se crea (reglas: subOk)", not jobs(p) and negado(p), [list(jobs(p)), negado(p)])
    b.ok("  …y el cliente ve un aviso, no una pantalla rota", not p.errs and "No pudimos confirmar" in p.evaluate("()=>document.body.innerText"), p.errs[:2])

    # «Mi cita» abre igual con subs cerrado a la lectura
    d = con_cita(dia(3))
    d["est/U1"] = ACTIVO
    p = b.abrir("/r/?n=prueba&cita=" + TK, d, None, antes=reloj(), espera=1500, negar=["subs/"])
    b.ok("«Mi cita» abre con subs cerrado a la lectura", p.evaluate("()=>/Ana/.test(document.body.innerText)&&!/No encontramos/.test(document.body.innerText)") and not p.errs, p.errs[:2])
