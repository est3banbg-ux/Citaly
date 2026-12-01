"""Página web del negocio y el estado público est/{negocio} (seguridad del 30 nov): igual que en reservas.
OPEN (botones «Reservar» que llevan a la página de reservas) sale de est; si falta o dice cerrado, de subs mientras se pueda leer;
si no se puede leer ninguno, abierta (como hacía antes cuando subs fallaba)."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco, ts
from ayuda_web import armar

with Banco() as b:
    def abrir(sub="active", est=None, negar=None):
        d = armar(sub=sub, sub_dias=20)
        if est is not None:
            d["est/U1"] = est
        p = b.abrir("/w/?n=prueba", d, None, espera=1500, negar=negar)
        return p, p.evaluate("()=>OPEN")

    casos = [
        ("est al día y subs cerrado a la lectura → se puede reservar", dict(est={"status": "active", "until": ts(20)}, negar=["subs/"]), True),
        ("sin est y subs al día (antes de sincronizar) → se puede reservar", dict(), True),
        ("est vencido pero subs al día y se puede leer → se puede reservar", dict(est={"status": "trial", "until": ts(-2)}), True),
        ("est pausado y subs cerrado a la lectura → solo WhatsApp", dict(est={"status": "suspended", "until": ts(20)}, negar=["subs/"]), False),
        ("negocio sin mensualidad: est {null, null} → solo WhatsApp", dict(sub=None, est={"status": None, "until": None}, negar=["subs/"]), False),
        ("sin est y sin subs (como antes) → solo WhatsApp", dict(sub=None), False),
        ("nada se puede leer → se puede reservar (como antes cuando subs fallaba)", dict(negar=["subs/", "est/"]), True),
    ]
    for nombre, kw, esperado in casos:
        p, op = abrir(**kw)
        b.ok(nombre, op is esperado and p.evaluate("()=>document.getElementById('nf').hidden"), op)
        b.ok("  …sin errores de JS", not p.errs, p.errs[:2])
    p, op = abrir(est={"status": "active", "until": ts(20)}, negar=["subs/"])
    b.ok("Con est al día los botones llevan a la página de reservas", p.evaluate("()=>[...document.querySelectorAll('a')].some(a=>/\\/r\\/\\?n=prueba&go=1/.test(a.getAttribute('href')||''))"))
