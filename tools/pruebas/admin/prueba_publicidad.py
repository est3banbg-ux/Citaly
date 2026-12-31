"""Plata → Publicidad. Firestore local, sin tarjeta, Meta ni datos reales."""
from datetime import datetime
import os
from ayuda import Banco, errores, nuevo, OTRO

INI = int(datetime.fromisoformat("2026-12-31T00:00:00-05:00").timestamp()*1000)
DIA = 86400000
HOY = INI + DIA*14
CAP = os.environ.get("CAPTURAS")


def altas():
    d = {}
    def negocio(i, src="pa-esteban", fecha=INI, pais="PA", **sub):
        d["biz/"+i] = dict(name=i, slug=i.lower(), type="unas", country=pais, self=True,
                           created={"__ts": fecha}, src=src)
        d["subs/"+i] = dict(plan="mensual", status="active", tier="nitro", until={"__ts": HOY+DIA}, **sub)
    def pagar(i, suffix="", at=INI+DIA*8, **datos):
        p = dict(src="polar", biz=i, at=at, type="mes", usd=14, amt=6300, what="Polar · Citaly Turbo")
        p.update(datos)
        d["payments/polar_"+i+suffix] = p
    negocio("Unas")
    pagar("Unas", tier="arranque", currency="USD", charged=1, metaStatus="sent", firstSubscription=True)
    d["biz/Unas"]["name"] = "<img src=x onerror=window.ejecuto=1>"
    pagar("Unas", "2", INI+DIA*9, charged=67, currency="USD", billingReason="subscription_cycle")
    negocio("Sala", "pa-codex", INI+DIA)
    pagar("Sala", tier="nitro", charged=45, refunded=1, currency="USD", metaStatus="browser")
    negocio("Taller", "pa-codex")
    pagar("Taller")  # formato anterior sin tier, se toma Turbo del concepto, no Nitro del plan actual
    negocio("Organico", "pa-organico")
    pagar("Organico", charged=499, currency="CRC")
    negocio("Ninguno", "")
    pagar("Ninguno")
    negocio("Interno", "", pais="CR")
    pagar("Interno")
    negocio("Noentra", "pa-esteban", INI-1)
    pagar("Noentra")
    negocio("Muestra", demo=True)
    pagar("Muestra")
    negocio("Gratis")
    d["subs/Gratis"].update(plan="trial", status="trial")
    pagar("Gratis", charged=0, currency="USD")
    for i,opts in enumerate([{"billingReason":"subscription_cycle"},{"what":"Polar · Arranque (cambio de plan)"},{"firstSubscription":False},
                             {"type":"anual"},{"src":"manual"},{"refunded":14},{"billingReason":"subscription_update"}]):
        k = "Excluido"+str(i)
        negocio(k)
        pagar(k, **opts)
        pagar(k, "2", INI+DIA*10)
    pagar("Perdido", biz="")
    for i in range(250):  # sacar las ventas válidas de la lista general PAYS
        pagar("Relleno"+str(i), at=INI+13*DIA, type="extra")
    return d


def leer(p, sel):
    return " ".join(p.locator(sel).inner_text().split())


with Banco() as b:
    p = nuevo(b, altas(), hash_="plata/publicidad", t0=HOY, ancho=360, alto=780, zona="Europe/Madrid", espera=1000)
    p.set_default_timeout(2400)
    a, c = leer(p, "#pa-esteban"), leer(p, "#pa-codex")
    t = leer(p, "#pa-resultado")
    b.ok("una mensualidad para Esteban pese a renovación, demos, bajas, cambio de plan y reembolsos", "1 venta" in a and "US$1,00" in a, a)
    b.ok("dos cobros para Codex con devolución parcial y formato anterior sin tier", "2 ventas" in c and "US$58,00" in c, c)
    b.ok("fecha en hora de Panamá, objetivos por plan del primer pago y 250 registros posteriores", "3 / 25 ventas" in t and t.count("1 de 10")==2 and "1 de 5" in t, t)
    b.ok("separados orgánicos, sin etiqueta y cobros sin cuenta", "Orgánico" in t and "₡499,00" in t and "Sin atribuir" in t and "sin cuenta (1)" in t, t)
    b.ok("botón para copiar el enlace etiquetado de Esteban", p.locator('#pa-esteban button').is_visible())
    p.click("#pa-esteban button")
    b.ok("el destino lleva la etiqueta del video",p.evaluate("window.__COPIADO.at(-1)")== "https://citalyapp.com/app/?nuevo=1&desde=pa-esteban")
    p.click("#pa-ventas summary")
    b.ok("estado de Meta y nombres escapados", "confirmados por el servidor · 1 de 5" in leer(p,"#pa-ventas") and "Solo píxel" in leer(p,"#pa-ventas") and not p.evaluate("window.ejecuto"), leer(p,"#pa-ventas"))
    p.locator("#publicidad details").filter(has_text="Gasto en Meta").locator("summary").click()
    p.fill("#pa-c1","10000")
    b.ok("sin mezclar divisas", "Falta el cambio" in leer(p,"#pa-codex"))
    p.fill("#pa-c2","500")
    b.ok("ROAS sobre primeros cobros y gasto real", "2,90×" in leer(p,"#pa-codex"))
    b.ok("sin escrituras",p.evaluate("window.__WRITES.length")==0)
    for ancho in [320,360,1280]:
        p.set_viewport_size({"width":ancho, "height":960})
        b.ok("sin desborde a %s px"%ancho,p.evaluate("()=>document.querySelector('#publicidad').scrollWidth<=document.querySelector('#publicidad').clientWidth"))
        if CAP and ancho != 320:
            p.screenshot(path=os.path.join(CAP,"pa-%s.png"%ancho),full_page=True)
    p.fill("#pa-hasta","2026-12-31")
    p.click("#pa-fechas button")
    b.ok("filtro de altas incluye el día final y los cobros siguientes, sin reaplicar el gasto anterior", "1 venta" in leer(p,"#pa-codex") and "US$14,00" in leer(p,"#pa-codex") and not p.input_value("#pa-c1"))
    p.evaluate("()=>db.doc('payments/polar_Taller').update({refunded:14})")
    p.wait_for_function("()=>document.querySelector('#pa-codex strong').textContent==='0'")
    b.ok("resta una devolución recibida en vivo sin recargar", "0 ventas" in leer(p,"#pa-codex"))
    p.click("#plTabs [data-s=cobros]")
    b.ok("sale de la pestaña y limpia las ventas",p.evaluate("()=>!document.querySelector('#publicidad').firstChild"))
    b.ok("sin errores de consola", not errores(p), errores(p))
    p.context.close()
    p = nuevo(b, altas(), usuario=OTRO, hash_="plata/publicidad", t0=HOY, espera=700)
    b.ok("otras cuentas no ven los datos",p.evaluate("()=>!document.querySelector('#publicidad').firstChild"))
    p.context.close()
