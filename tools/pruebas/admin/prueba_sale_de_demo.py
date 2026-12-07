"""7 dic 2026: una cuenta de Demo vence en 100 años. Al pasarla a «Mensual» en «Tipo de cuenta (avanzado)» se le
quedaba esa fecha: salía «Prueba · 36494 d», no se le vencía nunca y no había cómo cobrarle sin corregir la fecha a mano.
(A) Demo → Mensual: vence hoy a las 11:59 p. m., en prueba (a la espera del pago), y el estado público queda igual.
(B) Demo → Prueba gratis: los días de prueba desde hoy.
(C) Una cuenta que YA quedó con la fecha de demo: se ve («Fecha por corregir» y aviso en Hoy) y, al registrarle la mensualidad,
    el mes cuenta desde hoy, no desde dentro de 100 años.
(D) Entre Prueba y Mensual de una cuenta normal no se toca la fecha ni el estado (como antes).
(E) Una demo pausada sigue pausada.
(C3) La que quedó así pero YA pagó no se toca desde el selector. (C4) Una fecha larga puesta a mano no cuenta como fecha de demo.
(F) Una demo que se guarda sin tocar el tipo de cuenta sigue siendo demo, con su fecha."""
from ayuda import Banco, nuevo, errores, datos, ts, T0, DIA

SET = """window.__set=function(sel,v){var e=document.querySelector(sel);e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}))};"""
FIN_HOY = T0 + 11 * 3600000 + 59 * 60000          # T0 es mediodía en Costa Rica
ANIO = 365 * DIA


def sub(p, i, col="subs"):
    return p.evaluate("(k)=>{var x=window.__DB[k];if(!x)return null;var o={};Object.keys(x).forEach(function(c){o[c]=x[c]&&x[c].toMillis?x[c].toMillis():x[c]});return o}", "%s/%s" % (col, i))


def pill(p, i):
    """La etiqueta de estado del negocio en la lista de Negocios."""
    p.evaluate("()=>{location.hash='#negocios'}"); p.wait_for_timeout(600)
    return p.evaluate("(i)=>{var a=document.querySelector('#list [href=\"#negocio/'+i+'\"]');return a?a.textContent:''}", i)


def guardar(p):
    p.evaluate("()=>document.getElementById('eGo').click()"); p.wait_for_timeout(1500)


with Banco() as b:
    # A. Demo → Mensual
    p = nuevo(b, hash_="negocio/b_demo", espera=2200, antes=SET)
    b.ok("A: en una demo, el aviso dice qué pasa al sacarla de Demo", "vence hoy" in (p.text_content("#pDemoH") or ""), p.text_content("#pDemoH"))
    p.evaluate("()=>{__set('#eE','demo-brillo@ejemplo.test');__set('#pPl','mensual')}"); guardar(p)
    s, e = sub(p, "b_demo"), sub(p, "b_demo", "est")
    b.ok("A: queda Mensual y ya no es demo", s.get("plan") == "mensual" and s.get("demo") is False, s)
    b.ok("A: vence hoy a las 11:59 p. m. (no en 100 años)", s.get("until") == FIN_HOY, (s.get("until"), FIN_HOY))
    b.ok("A: en prueba, a la espera del pago", s.get("status") == "trial", s.get("status"))
    b.ok("A: el estado público queda igual que subs", e == {"status": "trial", "until": FIN_HOY}, e)
    b.ok("A: en la lista sale «Prueba · hoy»", "Prueba · hoy" in pill(p, "b_demo"), pill(p, "b_demo"))
    b.ok("A: sin errores", not errores(p), errores(p)[:3])
    p.context.close()

    # B. Demo → Prueba gratis
    p = nuevo(b, hash_="negocio/b_demo", espera=2200, antes=SET)
    dias = p.evaluate("()=>CITALY.trialDays||7")
    p.evaluate("()=>{__set('#eE','demo-brillo@ejemplo.test');__set('#pPl','trial')}"); guardar(p)
    s, e = sub(p, "b_demo"), sub(p, "b_demo", "est")
    b.ok("B: queda en Prueba gratis, sin demo", s.get("plan") == "trial" and s.get("demo") is False and s.get("status") == "trial", s)
    b.ok("B: los días de prueba cuentan desde hoy", s.get("until") == T0 + dias * DIA, (s.get("until"), T0 + dias * DIA))
    b.ok("B: el estado público queda igual que subs", e == {"status": "trial", "until": T0 + dias * DIA}, e)
    b.ok("B: sin errores", not errores(p), errores(p)[:3])
    p.context.close()

    # C. Una cuenta que ya quedó pegada con la fecha de demo (plan mensual, en prueba, vence en 100 años)
    d = datos()
    d["biz/b_demo"]["email"] = "demo-brillo@ejemplo.test"
    d["subs/b_demo"] = {"name": "Demo Brillo Total", "email": "demo-brillo@ejemplo.test", "plan": "mensual", "total": 0, "demo": False, "status": "trial", "until": ts(36500)}
    p = nuevo(b, d, espera=2200, antes=SET)
    b.ok("C: Hoy avisa de la cuenta con fecha de demo", "fecha de demo" in p.text_content("#hoyL"), p.text_content("#hoyL")[:200])
    b.ok("C: la etiqueta dice «Fecha por corregir»", "Fecha por corregir" in pill(p, "b_demo"), pill(p, "b_demo"))
    b.ok("C: el negocio del modelo viejo (también con fecha lejana) NO sale así", "Fecha por corregir" not in pill(p, "b_viejo"), pill(p, "b_viejo"))
    p.evaluate("()=>{location.hash='#negocio/b_demo'}"); p.wait_for_timeout(1800)
    p.evaluate("()=>{window.__PQ=['1','500'];document.querySelector('#ed [data-u=\"pay\"]').click()}"); p.wait_for_timeout(1500)
    s = sub(p, "b_demo")
    b.ok("C: al registrar la mensualidad queda activo", s.get("status") == "active" and s.get("tier") == "arranque", s)
    b.ok("C: el mes cuenta desde hoy (entre 27 y 32 días), no desde dentro de 100 años", T0 + 27 * DIA < s.get("until", 0) < T0 + 32 * DIA, (s.get("until", 0) - T0) / DIA)
    b.ok("C: sin errores", not errores(p), errores(p)[:3])
    p.context.close()

    # C2. La misma cuenta pegada: si se le cambia el tipo a Prueba gratis, también se corrige
    p = nuevo(b, d, hash_="negocio/b_demo", espera=2200, antes=SET)
    p.evaluate("()=>__set('#pPl','trial')"); guardar(p)
    s = sub(p, "b_demo")
    b.ok("C2: cuenta pegada → Prueba gratis: fecha real y en prueba", s.get("plan") == "trial" and s.get("status") == "trial" and s.get("until") == T0 + dias * DIA, s)
    b.ok("C2: el estado público queda igual que subs", sub(p, "b_demo", "est") == {"status": "trial", "until": T0 + dias * DIA}, sub(p, "b_demo", "est"))
    p.context.close()

    # C3. Cuenta pegada que YA pagó (activa, 1 mes, vence en 100 años + 1 mes): tocar el tipo de cuenta NO le quita la fecha ni el estado
    d3 = datos()
    d3["biz/b_demo"]["email"] = "demo-brillo@ejemplo.test"
    d3["subs/b_demo"] = {"name": "Demo Brillo Total", "email": "demo-brillo@ejemplo.test", "plan": "mensual", "tier": "arranque", "price": 500, "months": 1, "total": 0, "demo": False, "status": "active", "until": ts(36530)}
    p = nuevo(b, d3, espera=2200, antes=SET)
    b.ok("C3: la que ya pagó también sale en Hoy y como «Fecha por corregir»", "fecha de demo" in p.text_content("#hoyL") and "Fecha por corregir" in pill(p, "b_demo"), pill(p, "b_demo"))
    p.evaluate("()=>{location.hash='#negocio/b_demo'}"); p.wait_for_timeout(1800)
    a = sub(p, "b_demo")
    p.evaluate("()=>__set('#pPl','trial')"); guardar(p)
    s = sub(p, "b_demo")
    b.ok("C3: tocar el tipo de cuenta no la manda a prueba ni le recorta la fecha", s.get("status") == "active" and s.get("until") == a.get("until") and s.get("tier") == "arranque", s)
    p.context.close()

    # C4. Una fecha larga puesta a propósito (10 años, p. ej. una alianza) NO es «fecha de demo»
    d4 = datos()
    d4["subs/b_paga"]["until"] = ts(3650)
    p = nuevo(b, d4, espera=2200, antes=SET)
    b.ok("C4: 10 años puestos a mano: ni aviso en Hoy ni «Fecha por corregir»", "fecha de demo" not in p.text_content("#hoyL") and "Fecha por corregir" not in pill(p, "b_paga"), pill(p, "b_paga"))
    p.evaluate("()=>{location.hash='#negocio/b_paga'}"); p.wait_for_timeout(1800)
    p.evaluate("()=>{window.__PQ=['1','4900'];document.querySelector('#ed [data-u=\"pay\"]').click()}"); p.wait_for_timeout(1500)
    s = sub(p, "b_paga")
    b.ok("C4: al registrarle un mes se suma a su fecha (no se le recorta a hoy)", s.get("until", 0) > T0 + 3650 * DIA, (s.get("until", 0) - T0) / DIA)
    p.context.close()

    # D. Cuenta normal en prueba → Mensual: ni la fecha ni el estado cambian
    p = nuevo(b, hash_="negocio/b_tend", espera=2200, antes=SET)
    a = sub(p, "b_tend")
    p.evaluate("()=>__set('#pPl','mensual')"); guardar(p)
    s = sub(p, "b_tend")
    b.ok("D: cuenta normal: cambia el plan y nada más", s.get("plan") == "mensual" and s.get("until") == a.get("until") and s.get("status") == a.get("status"), s)
    p.context.close()

    # D2. Cuenta que paga (activa, vence en 25 días) → Prueba gratis: no pierde su fecha ni su estado
    p = nuevo(b, hash_="negocio/b_paga", espera=2200, antes=SET)
    a = sub(p, "b_paga")
    p.evaluate("()=>__set('#pPl','trial')"); guardar(p)
    s = sub(p, "b_paga")
    b.ok("D2: la que paga conserva fecha, estado y plan pagado", s.get("until") == a.get("until") and s.get("status") == "active" and s.get("tier") == "arranque", s)
    p.context.close()

    # E. Demo pausada → Mensual: sigue pausada, con fecha real
    d = datos()
    d["biz/b_demo"]["email"] = "demo-brillo@ejemplo.test"
    d["subs/b_demo"]["status"] = "suspended"
    p = nuevo(b, d, hash_="negocio/b_demo", espera=2200, antes=SET)
    p.evaluate("()=>__set('#pPl','mensual')"); guardar(p)
    s = sub(p, "b_demo")
    b.ok("E: demo pausada sigue pausada y con fecha real", s.get("status") == "suspended" and s.get("until") == FIN_HOY and s.get("demo") is False, s)
    b.ok("E: el estado público queda igual que subs", sub(p, "b_demo", "est") == {"status": "suspended", "until": FIN_HOY}, sub(p, "b_demo", "est"))
    p.context.close()

    # F. Demo guardada sin tocar el tipo de cuenta: sigue demo con su fecha
    p = nuevo(b, hash_="negocio/b_demo", espera=2200, antes=SET)
    p.evaluate("()=>__set('#eA','Zona demo')"); guardar(p)
    s = sub(p, "b_demo")
    b.ok("F: demo sin tocar el plan sigue demo, con su fecha de 100 años", s.get("demo") is True and s.get("until", 0) > T0 + 50 * ANIO and p.evaluate("()=>window.__DB['biz/b_demo'].addr") == "Zona demo", s)
    b.ok("F: sin errores", not errores(p), errores(p)[:3])
