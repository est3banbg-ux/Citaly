"""Plan anual y promo de Arranque de 1 mes en la app del dueño (5 dic 2026).
- «Elegí tu plan» trae Mensual / «Anual · 2 meses gratis». En mensual, Arranque dice ₡500 el primer mes y después ₡4.900/mes (nada de «3 meses»).
- En anual: ₡49.000 / ₡99.000 / ₡199.000 al año, «Ahorrás» 2 meses, botones «Elegir … anual» y sin precio de promo.
- Elegir un anual abre el pago del año: SINPE por el monto del año, «activamos tu año», WhatsApp con «plan … anual» y botón de tarjeta
  con el link del producto anual de Polar (yr.payLink, desde el 6 dic), con el correo y el negocio. «Cambiar de plan» vuelve a la hoja en anual.
- Quien venía con la promo vieja (1 mes pagado, sin promoMeses) sigue viendo «₡500/mes x3 meses»; con promoMeses: 1 y un mes pagado, ya no hay promo.
- Plan anual activo: la hoja abre en Anual con «Tu plan» en su tarjeta, en Mensual su plan se puede elegir, y Ajustes dice « · anual».
- Negocio de otro país: dólares (US$1 el primer mes, después US$11; US$110/año, Ahorrás US$22) y sin SINPE.
- Prueba vencida: «Activá el plan Arranque por solo ₡500 el primer mes»."""
import os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, texto_hoja, html_mal, ts


def plano(t):
    """«₡49 000» (con espacio duro) → «₡49000», para comparar montos sin depender del separador de miles."""
    return re.sub(r"(?<=\d)[\s  .](?=\d{3}\b)", "", t or "")


def abrir(b, sub=None, plan="prueba", **biz):
    d, u = negocio(**biz)
    if sub is not None:
        d["subs/U1"] = sub
        plan = None
    return abrir_app(b, d, u, plan=plan, espera=2400)


def planes(p, cy=None):
    p.evaluate("cy=>{closeSheet(true);planSheet(cy||undefined)}", cy)
    p.wait_for_timeout(350)
    return plano(texto_hoja(p))


def chips(p):
    return p.evaluate("()=>[...document.querySelectorAll('#psC [data-cy]')].map(b=>b.dataset.cy+':'+b.getAttribute('aria-pressed'))")


def tarjeta(p, k):
    """Texto de la tarjeta del plan k en la hoja de planes."""
    return plano(p.evaluate("k=>{var c=[...document.querySelectorAll('#psP .pcard')].find(x=>x.innerText.indexOf(CITALY.plans[k].n)>=0);return c?c.innerText:''}", k))


def pagar(p, k, yr):
    p.evaluate("([k,yr])=>{closeSheet(true);payInfo(k,yr)}", [k, yr])
    p.wait_for_timeout(350)
    return plano(texto_hoja(p))


def wa(p):
    return p.evaluate("()=>{var a=document.querySelector('#shC a.btn.wa');return a?decodeURIComponent(a.href):''}")


def sin_errores(b, p, nombre):
    b.ok(nombre + ": sin errores de JS ni HTML roto", not p.errs and not html_mal(p), (p.errs[:2], html_mal(p)[:2]))


with Banco() as b:
    # A. Prueba gratis en Costa Rica
    p = abrir(b)
    t = planes(p)
    b.ok("A: la hoja trae Mensual (marcado) y Anual", chips(p) == ["mes:true", "anual:false"], chips(p))
    b.ok("A: la promo dice «₡500 el primer mes»", "te sale a ₡500 el primer mes" in t, t[:400])
    ar = tarjeta(p, "arranque")
    b.ok("A: la tarjeta de Arranque: ₡500 el primer mes, después ₡4900/mes", "₡500 el primer mes" in ar and "después ₡4900/mes" in ar, ar[:200])
    b.ok("A: en ningún lado dice «3 meses» ni «x3»", "3 meses" not in t and "x3" not in t, t[:400])
    p.click('#psC [data-cy="anual"]'); p.wait_for_timeout(250)
    t = plano(texto_hoja(p))
    b.ok("A: al tocar Anual queda marcado", chips(p) == ["mes:false", "anual:true"], chips(p))
    b.ok("A: precios del año ₡49000 / ₡99000 / ₡199000", all(x in t for x in ("₡49000/año", "₡99000/año", "₡199000/año")), t[:500])
    b.ok("A: dice cuánto ahorra (2 meses): ₡9800, ₡19800 y ₡39800", all(x in t for x in ("Ahorrás ₡9800 (2 meses gratis)", "Ahorrás ₡19800", "Ahorrás ₡39800")), t[:500])
    b.ok("A: en anual no hay precio de promo", "₡500" not in t, t[:400])
    bts = p.evaluate("()=>[...document.querySelectorAll('#psP [data-pk]')].map(x=>x.textContent)")
    b.ok("A: botones «Elegir … anual»", bts == ["Elegir Arranque anual", "Elegir Turbo anual", "Elegir Nitro anual"], bts)
    p.click('#psP [data-pk="turbo"]'); p.wait_for_timeout(600)
    if p.evaluate("()=>!!document.getElementById('lsGo')"):
        p.click("#lsGo"); p.wait_for_timeout(600)
    t = plano(texto_hoja(p))
    b.ok("A: elegir Turbo anual abre su pago: ₡99000 al año, 12 meses", "Activá Citaly Turbo anual" in t and "₡99000 al año" in t and "12 meses" in t, t[:300])
    b.ok("A: SINPE por el monto del año y «activamos tu año»", "Enviá ₡99000" in t and "activamos tu año" in t, t[:500])
    b.ok("A: botón de tarjeta del anual: «US$220/año»", "Pagar con tarjeta · US$220/año" in t and "Se cobra una vez al año" in t, t[:400])
    hr = p.evaluate("()=>{var a=[...document.querySelectorAll('#shC a.btn')].find(x=>/Pagar con tarjeta/.test(x.textContent));return a?a.href:''}")
    yl = p.evaluate("()=>CITALY.plans.turbo.yr.payLink")
    b.ok("A: la tarjeta abre el link anual de Turbo en Polar, con correo y negocio", bool(yl) and hr.startswith(yl + "?customer_email=") and "&reference_id=U1" in hr
         and yl != p.evaluate("()=>CITALY.plans.turbo.payLink"), (hr, yl))
    b.ok("A: el WhatsApp dice «plan Turbo anual»", "plan Turbo anual" in wa(p), wa(p)[:160])
    p.click("#piCh"); p.wait_for_timeout(600)
    b.ok("A: «Cambiar de plan» vuelve a la hoja en Anual", chips(p) == ["mes:false", "anual:true"], chips(p))
    t = pagar(p, "arranque", False)
    b.ok("A: pago mensual de Arranque: «Solo ₡500 el primer mes. Después ₡4900 al mes»", "Solo ₡500 el primer mes. Después ₡4900 al mes" in t, t[:300])
    b.ok("A: SINPE de la promo: ₡500 y «activamos tu mes»", "Enviá ₡500 " in t and "activamos tu mes" in t, t[:500])
    b.ok("A: el botón de tarjeta de Arranque dice «US$1 el primer mes»", "Pagar con tarjeta · US$1 el primer mes" in t, t[:400])
    sin_errores(b, p, "A")
    p.context.close()

    # B. Promo vieja: ya pagó 1 mes con la promo de 3 meses (sin promoMeses) → la conserva
    p = abrir(b, sub={"plan": "mensual", "tier": "arranque", "status": "active", "months": 1, "price": 500, "until": ts(20)})
    planes(p)
    ar = tarjeta(p, "arranque")
    b.ok("B: con la promo vieja sigue viendo «₡500/mes x3 meses»", "₡500/mes x3 meses" in ar, ar[:200])
    t = pagar(p, "arranque", False)
    b.ok("B: y paga ₡500 por SINPE", "Enviá ₡500 " in t, t[:400])
    b.ok("B: con tarjeta dice «US$1 el primer mes» (el descuento del link de Polar dura 1 mes)", "Pagar con tarjeta · US$1 el primer mes" in t, t[:400])
    sin_errores(b, p, "B")
    p.context.close()

    # C. Promo nueva ya gastada: promoMeses 1 y un mes pagado → precio normal
    p = abrir(b, sub={"plan": "mensual", "tier": "arranque", "status": "active", "months": 1, "promoMeses": 1, "price": 500, "until": ts(20)})
    t = planes(p)
    ar = tarjeta(p, "arranque")
    b.ok("C: después del primer mes ya no hay promo (₡4900/mes)", "₡4900/mes" in ar and "₡500" not in ar, ar[:200])
    b.ok("C: tampoco sale la línea de la promo", "Promo:" not in t, t[:300])
    t = pagar(p, "arranque", False)
    b.ok("C: el pago pide ₡4900", "₡4900 al mes" in t and "Enviá ₡4900" in t, t[:400])
    sin_errores(b, p, "C")
    p.context.close()

    # D. Plan anual activo (Turbo)
    p = abrir(b, sub={"plan": "mensual", "ciclo": "anual", "tier": "turbo", "status": "active", "months": 12, "price": 99000, "until": ts(300)})
    t = planes(p)
    b.ok("D: la hoja abre en Anual", chips(p) == ["mes:false", "anual:true"], chips(p))
    b.ok("D: «Tenés el plan Turbo anual»", "Tenés el plan Turbo anual" in t, t[:300])
    tu = tarjeta(p, "turbo")
    b.ok("D: su tarjeta dice «Tu plan» y no tiene botón", "Tu plan" in tu and "Elegir" not in tu, tu[:200])
    p.click('#psC [data-cy="mes"]'); p.wait_for_timeout(250)
    tu = tarjeta(p, "turbo")
    b.ok("D: en Mensual, Turbo se puede elegir (es otro ciclo)", "Elegir Turbo" in tu and "Tu plan" not in tu, tu[:200])
    p.evaluate("()=>{closeSheet(true);go('set')}"); p.wait_for_timeout(500)
    pn = p.evaluate("()=>document.getElementById('planN').textContent")
    b.ok("D: Ajustes → Mi plan dice «Turbo · anual»", pn.endswith("Turbo · anual"), pn)
    sin_errores(b, p, "D")
    p.context.close()

    # D2. Plan anual por vencer: el aviso dice «plan anual», no «mensualidad»
    p = abrir(b, sub={"plan": "mensual", "ciclo": "anual", "tier": "turbo", "status": "active", "months": 12, "price": 99000, "until": ts(3)})
    av = p.evaluate("()=>{var e=document.querySelector('#trial .banner');return e?e.innerText:''}")
    b.ok("D2: «Tu plan anual vence en 3 días»", "Tu plan anual vence en" in av and "mensualidad" not in av, av)
    sin_errores(b, p, "D2")
    p.context.close()

    # E. Negocio de otro país: dólares y sin SINPE
    p = abrir(b, country="MX")
    planes(p)
    ar = tarjeta(p, "arranque")
    b.ok("E: en dólares: US$1 el primer mes, después US$11/mes", "US$1 el primer mes" in ar and "después US$11/mes" in ar, ar[:200])
    p.click('#psC [data-cy="anual"]'); p.wait_for_timeout(250)
    t = plano(texto_hoja(p))
    b.ok("E: anual en dólares: US$110 / US$220 / US$450 y Ahorrás US$22", all(x in t for x in ("US$110/año", "US$220/año", "US$450/año", "Ahorrás US$22 (2 meses gratis)")), t[:500])
    t = pagar(p, "nitro", True)
    b.ok("E: pago anual de Nitro: US$450 al año con tarjeta y sin SINPE", "US$450 al año" in t and "Pagar con tarjeta · US$450/año" in t and "SINPE" not in t, t[:400])
    sin_errores(b, p, "E")
    p.context.close()

    # F. Prueba vencida: la pantalla de pago habla de la promo nueva
    p = abrir(b, sub={"status": "trial", "until": ts(-2)})
    ps = plano(p.evaluate("()=>document.getElementById('pay').classList.contains('on')?document.getElementById('payS').innerText:''"))
    b.ok("F: «Activá el plan Arranque por solo ₡500 el primer mes»", "por solo ₡500 el primer mes" in ps, ps)
    sin_errores(b, p, "F")
    p.context.close()
