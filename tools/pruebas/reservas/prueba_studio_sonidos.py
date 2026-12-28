"""Citaly Studio: con mala señal los sonidos no se piden una y otra vez. Antes, si no bajaban, cada toque y cada tecla los volvía a pedir todos:
286 pedidos en una sola reserva, que le quitaban campo a lo que sí importa (las horas libres y guardar la cita)."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda_studio import *
from comun.base import Banco

ESSON = lambda u: u.split("?")[0].endswith((".mp3", ".wav"))
D1 = (BASE + datetime.timedelta(days=1)).strftime("%Y-%m-%d")

with Banco() as b:
    # 1) Los sonidos no bajan: la reserva sigue y no insiste con todos
    p = b.abrir("/r/?n=nada", studio(), antes=reloj(), espera=150); L = []; corta = [True]
    p.on("request", lambda r: L.append(r.url.split("/studio/")[-1]) if ESSON(r.url) else None)
    p.route(lambda u: ESSON(u), lambda r: r.abort() if corta[0] else r.continue_())
    p.goto(b.base + "/r/?n=prueba"); activar_reglas(p); lista(p); p.mouse.click(5, 5); p.wait_for_timeout(600); n = len(L)
    b.ok("se adelantan una vez, con el primer toque (y aparte los que suenan en la entrada)", 5 <= n <= 30, (n, {x: L.count(x) for x in set(L) if L.count(x) > 1}))
    for _ in range(4): p.mouse.click(5, 5); p.wait_for_timeout(120)
    b.ok("cuatro toques en blanco no piden ninguno más", len(L) == n, len(L) - n)
    persona(p, "Luis"); a_servicio(p); servicio(p, 0); dia_hora(p, D1, "09:00"); a_repaso(p); n = len(L); p.focus("#cstudio #cli"); p.keyboard.type("Ana Pérez", delay=60); p.wait_for_timeout(400)
    b.ok("escribir el nombre pide, si acaso, el de cada tecla; no todos", len(L) - n <= 9, len(L) - n)
    p.fill("#s-you #tel", "8888 7777"); confirma(p); arriba(p, "done"); b.ok("sin un solo sonido la cita se guarda igual", p.evaluate("()=>Object.keys(__DB).filter(k=>/^biz.U1.jobs./.test(k)).length") == 1)
    b.ok("en toda la reserva fueron menos de 90 pedidos (antes, 286)", len(L) < 90, len(L)); p.context.close()

    # 2) Vuelve la señal: el toque que lo necesita lo pide otra vez, y ya queda
    corta[0] = True; p = b.abrir("/r/?n=nada", studio(), antes=reloj(), espera=150); L = []
    p.on("request", lambda r: L.append(r.url.split("/studio/")[-1]) if ESSON(r.url) else None); p.route(lambda u: ESSON(u), lambda r: r.abort() if corta[0] else r.continue_())
    p.goto(b.base + "/r/?n=prueba"); lista(p); p.mouse.click(5, 5); p.wait_for_timeout(500); corta[0] = False; n = len(L)
    persona(p, "Luis"); a_servicio(p); servicio(p, 0); p.wait_for_timeout(300); servicio(p, 0); p.wait_for_timeout(300); N = L[n:]
    b.ok("con la señal de vuelta, los que hacen falta bajan de nuevo, una vez cada uno", N and max(N.count(x) for x in set(N)) == 1, N[:8]); p.context.close()

    # 3) Con buena señal cada archivo se pide una sola vez
    p = b.abrir("/r/?n=nada", studio(), antes=reloj(), espera=150); L = []; p.on("request", lambda r: L.append(r.url.split("/studio/")[-1]) if ESSON(r.url) else None)
    p.goto(b.base + "/r/?n=prueba"); lista(p); p.mouse.click(5, 5); p.wait_for_timeout(700); persona(p, "Luis"); a_servicio(p); servicio(p, 0); dia_hora(p, D1, "09:00"); a_repaso(p); p.focus("#cstudio #cli"); p.keyboard.type("Ana", delay=60); p.wait_for_timeout(300)
    b.ok("con buena señal ninguno se pide dos veces", L and max(L.count(x) for x in set(L)) == 1, [x for x in set(L) if L.count(x) > 1])
