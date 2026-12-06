"""Cobros en el admin nuevo con el plan anual y la promo de 1 mes (5 dic 2026). El clásico escribe lo mismo (prueba_diferencial.py).
- «¿Qué plan pagó?» ofrece 1-3 mensual y 4-6 anual con su precio (Arranque ₡49.000, Turbo ₡99.000, Nitro ₡199.000).
- Anual: monto sugerido = precio del año; suma 12 meses (desde el vencimiento si todavía no venció), ciclo «anual», months +12,
  sin promoMeses; est/ con el mismo vencimiento; el pago queda como «anual» / «Plan anual».
- Primera mensualidad de Arranque: sugiere ₡500 y anota promoMeses: 1 (la promo nueva es solo el primer mes).
- Quien ya venía con la promo vieja (1 mes pagado, sin promoMeses): sigue con ₡500 y le queda anotado promoMeses: 3.
- Con promoMeses: 1 y un mes pagado: sugiere ₡4.900 y no toca promoMeses.
- Quien paga el año: «¿Qué plan pagó?» sugiere su anual (dar Enter no lo pasa a mensual con el precio del año). Revisión del 5 dic.
- Un número que no está en la lista (7, 0, «abc») no registra nada (antes un 7 se volvía Nitro anual)."""
from ayuda import Banco, nuevo, errores, datos, T0, DIA

MES = 28 * DIA


def pagar(b, id_, plan, d=None):
    """Registra el pago desde la ficha contestando solo «qué plan»: el monto queda el que sugiere el admin."""
    p = nuevo(b, d, hash_="negocio/" + id_, espera=2200)
    p.evaluate("pq=>{window.__PQ=pq;window.__PROMPTS.length=0}", [plan] if plan is not None else [])  # None: Enter en las dos preguntas (lo sugerido)
    p.evaluate("()=>document.querySelector('#ed [data-u=\"pay\"]').click()")
    p.wait_for_timeout(1200)
    s = p.evaluate("id=>JSON.parse(JSON.stringify(window.__DB['subs/'+id]||null))", id_)
    e = p.evaluate("id=>JSON.parse(JSON.stringify(window.__DB['est/'+id]||null))", id_)
    pg = [w[2] for w in b.escrituras(p, "payments/")]
    return p, s, e, pg, p.evaluate("()=>window.__PROMPTS")


def ms(x):
    return (x or {}).get("_ms", 0)


with Banco() as b:
    # 0. Lo que el admin cuenta como plata del mes (MRR) antes de cobrar
    p = nuevo(b, hash_="negocio/b_tend", espera=2200)
    mrr0 = p.evaluate("()=>AX.mrrNow()")
    p.context.close()

    # 1. Prueba que vence en 2 días paga Turbo anual
    p, s, e, pg, pr = pagar(b, "b_tend", "5")
    p.wait_for_timeout(300)
    mrr1 = p.evaluate("()=>AX.mrrNow()")
    b.ok("1: la plata del mes suma 1/12 del año (₡8250), no el año entero", mrr1 - mrr0 == 8250, (mrr0, mrr1))
    p.evaluate("()=>{location.hash='#hoy'}"); p.wait_for_timeout(400)
    p.evaluate("()=>{location.hash='#negocio/b_tend'}"); p.wait_for_timeout(900)
    fila = p.evaluate("()=>{var x=[...document.querySelectorAll('#ed .a-ln b')].map(e=>e.textContent).find(t=>t.indexOf('Turbo')>=0);return x||''}")
    b.ok("1: el texto del plan dice «Turbo anual · ₡99 000/año» (no «/mes»)", fila.startswith("Turbo anual · ₡99") and fila.endswith("/año"), fila)
    b.ok("1: «¿Qué plan pagó?» ofrece los tres anuales con su precio", len(pr) >= 2 and all(x in pr[0] for x in ("4 = Arranque anual", "5 = Turbo anual", "6 = Nitro anual")), pr[:1])
    b.ok("1: el monto se pregunta «por el año»", len(pr) >= 2 and "por el año" in pr[1], pr[1:2])
    b.ok("1: subs: Turbo, activo, ciclo anual, ₡99000, 12 meses", s and s.get("tier") == "turbo" and s.get("status") == "active" and s.get("ciclo") == "anual" and s.get("price") == 99000 and s.get("months") == 12 and s.get("plan") == "mensual", s)
    dt = ms(s.get("until")) - (T0 + 2 * DIA)
    b.ok("1: vence 12 meses después de su fecha (no de hoy)", 365 * DIA <= dt <= 366 * DIA, dt / DIA)
    b.ok("1: sin promoMeses (el anual no lleva promo)", "promoMeses" not in s, s)
    b.ok("1: est/ con el mismo vencimiento", e and e.get("status") == "active" and ms(e.get("until")) == ms(s.get("until")), e)
    b.ok("1: el pago queda como anual de ₡99000", len(pg) == 1 and pg[0].get("type") == "anual" and pg[0].get("what") == "Plan anual" and pg[0].get("amt") == 99000, pg)
    b.ok("1: sin errores", not errores(p), errores(p)[:3])
    p.context.close()

    # 2. Prueba paga su primera mensualidad de Arranque: ₡500 y promoMeses 1
    p, s, e, pg, pr = pagar(b, "b_tend", "1")
    b.ok("2: sugiere ₡500 (precio de promo) y lo dice", s and s.get("price") == 500 and "precio de promo" in (pr[1] if len(pr) > 1 else ""), (s, pr[1:2]))
    b.ok("2: anota promoMeses: 1, ciclo mensual, 1 mes", s.get("promoMeses") == 1 and s.get("ciclo") == "mensual" and s.get("months") == 1 and s.get("tier") == "arranque", s)
    dt = ms(s.get("until")) - (T0 + 2 * DIA)
    b.ok("2: vence un mes después", MES <= dt <= 31 * DIA, dt / DIA)
    b.ok("2: sin errores", not errores(p), errores(p)[:3])
    p.context.close()

    # 3. Venía con la promo vieja (b_paga: 1 mes pagado a ₡500, sin promoMeses): sigue con promo y queda anotado 3
    p, s, e, pg, pr = pagar(b, "b_paga", "1")
    b.ok("3: con la promo vieja sugiere ₡500 otra vez", s and s.get("price") == 500, s)
    b.ok("3: queda anotado promoMeses: 3 y 2 meses pagados", s.get("promoMeses") == 3 and s.get("months") == 2, s)
    b.ok("3: sin errores", not errores(p), errores(p)[:3])
    p.context.close()

    # 4. Promo nueva ya usada (promoMeses 1, 1 mes pagado): sugiere ₡4.900 y no toca promoMeses
    d = datos()
    d["subs/b_paga"] = dict(d["subs/b_paga"], promoMeses=1)
    p, s, e, pg, pr = pagar(b, "b_paga", "1", d)
    b.ok("4: después del primer mes sugiere ₡4900", s and s.get("price") == 4900 and "precio de promo" not in (pr[1] if len(pr) > 1 else ""), (s, pr[1:2]))
    b.ok("4: promoMeses sigue en 1", s.get("promoMeses") == 1 and s.get("months") == 2, s)
    b.ok("4: sin errores", not errores(p), errores(p)[:3])
    p.context.close()

    # 5. Plan pago de Arranque se pasa al anual: ₡49000, 13 meses, sin promoMeses
    p, s, e, pg, pr = pagar(b, "b_paga", "4")
    b.ok("5: Arranque anual: ₡49000, ciclo anual, 13 meses pagados", s and s.get("price") == 49000 and s.get("ciclo") == "anual" and s.get("months") == 13 and s.get("tier") == "arranque", s)
    b.ok("5: sin promoMeses", "promoMeses" not in s, s)
    dt = ms(s.get("until")) - (T0 + 25 * DIA)
    b.ok("5: el año se cuenta desde su vencimiento (le quedaban 25 días)", 365 * DIA <= dt <= 366 * DIA, dt / DIA)
    b.ok("5: sin errores", not errores(p), errores(p)[:3])
    p.context.close()

    # 6. Renovar a quien paga el año: Enter en las dos preguntas → su anual otra vez (no mensual con ₡99.000)
    d = datos()
    d["subs/b_paga"] = dict(d["subs/b_paga"], ciclo="anual", tier="turbo", months=12, price=99000, leftPromo=True)
    p, s, e, pg, pr = pagar(b, "b_paga", None, d)
    b.ok("6: con Enter queda Turbo anual: ₡99000, ciclo anual, 24 meses pagados", s and s.get("tier") == "turbo" and s.get("ciclo") == "anual" and s.get("price") == 99000 and s.get("months") == 24, s)
    dt = ms(s.get("until")) - (T0 + 25 * DIA)
    b.ok("6: un año más desde su vencimiento", 365 * DIA <= dt <= 366 * DIA, dt / DIA)
    b.ok("6: sin errores", not errores(p), errores(p)[:3])
    p.context.close()

    # 7. Un número fuera de la lista no registra nada
    for malo in ("7", "0", "abc"):
        p = nuevo(b, hash_="negocio/b_tend", espera=2200)
        antes = p.evaluate("()=>JSON.stringify(window.__DB['subs/b_tend'])")
        p.evaluate("pq=>{window.__PQ=pq}", [malo, "99000"])
        p.evaluate("()=>document.querySelector('#ed [data-u=\"pay\"]').click()")
        p.wait_for_timeout(900)
        b.ok("7: «%s» no registra pago ni cambia la mensualidad" % malo, p.evaluate("()=>JSON.stringify(window.__DB['subs/b_tend'])") == antes and not b.escrituras(p, "payments/"), b.escrituras(p)[:2])
        b.ok("7: «%s» avisa que no se registró nada" % malo, "no se registró nada" in p.evaluate("()=>(document.getElementById('toast')||{}).textContent||''"), p.evaluate("()=>(document.getElementById('toast')||{}).textContent||''"))
        p.context.close()
