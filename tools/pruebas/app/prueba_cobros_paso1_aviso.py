"""Cobros, paso 1 · ajuste del 9 dic (visto bueno de Esteban): al quedar pagada completa, la hoja de cobro se CIERRA SOLA (como antes)
y sale el aviso «¡Pagado completo! 💸» con «🧾 Enviar recibo» unos 6 s (el mismo mecanismo de «Deshacer»).

- Abono parcial: la hoja sigue abierta con lo que falta y el aviso NO trae «Enviar recibo».
- Pago completo: la hoja se cierra; el aviso trae el botón. Con teléfono, el botón ES el enlace a WhatsApp con el recibo (un toque,
  sin confirm()); con B.rev marca rv. Sin teléfono, abre la hoja del recibo (imagen y copiar texto).
- Quien no manda recibos no toca nada más: el aviso se va solo y no se escribe nada aparte del pago.
- Si «¿Le pides la reseña?» de esa cita ya salió y se manda el recibo (que lleva el link de reseñas), esa hoja se cierra.
- Abierta desde «Te deben» (back): al quedar pagada vuelve a «Te deben» y el aviso sale igual; el botón se puede tocar encima de la
  hoja (celular y compu). Sin teléfono, «Volver» del recibo regresa a «Te deben».
- El recibo sigue siempre en «Pagos de la cita» de una cita pagada.
"""
import os, re, sys
from urllib.parse import unquote
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, abrir_app, html_mal, esperar
from cobros_ayuda import VIGIA_COBROS, negocio_cobros, cita, HOY, dia

REV = "https://g.page/r/legado/review"


def aviso(p):
    return p.evaluate("""()=>{var t=document.getElementById('toast'),a=t.querySelector('.ub');return {on:t.classList.contains('on'),txt:t.textContent,
      tag:a?a.tagName:'',href:a&&a.getAttribute('href')||'',tgt:a&&a.getAttribute('target')||'',hoja:document.getElementById('sh').classList.contains('on'),
      sheet:document.getElementById('sh').classList.contains('on')?document.getElementById('shC').innerText:''}}""")


# Las cinco pruebas de cobros comparten estas rutas de la agenda. Importar este
# archivo no inicia el banco. Cada apertura conserva el vigía y el Firebase falso.
class BancoCobros(Banco):
    sencilla = False

    def abrir(self, ruta, *args, **kwargs):
        if ruta == "/app/" and not self.sencilla:
            ruta += "?entrada=0&sencilla=0"
        p = super().abrir(ruta, *args, **kwargs)
        p.set_default_timeout(6000)
        p.sencilla = self.sencilla and p.viewport_size["width"] < 1024
        self.ok("La agenda esperada está visible",
                p.is_visible("#snAg") == p.sencilla and p.is_visible("#dayList") != p.sencilla)
        return p

    def ok(self, nombre, cond, detalle=""):
        return super().ok(("[de fábrica] " if self.sencilla else "[clásica] ") + nombre, cond, detalle)


def ambas_agendas(prueba):
    with BancoCobros() as b:
        for b.sencilla in (False, True):
            prueba(b)


def abrir_ficha(p, jid):
    """En sencilla la próxima cita tiene una tarjeta propia. El resto está en la lista."""
    tarjeta = p.locator(f'#snPx .sn-qu [data-a="abre"][data-i="{jid}"]')
    if tarjeta.is_visible():
        tarjeta.click()
    else:
        fila = p.locator(f'#snAg .sn-fi[data-i="{jid}"]')
        if not fila.is_visible():
            p.locator('#snAg [data-a="alterna"][aria-expanded="false"]').click()
        fila.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
        fila.click()
    p.locator(f'#sh.on #snH [data-a="cobrar"][data-i="{jid}"]').wait_for()


def pago_detallado(p, jid, recien):
    """En móvil se abre primero el pago rápido. Elegir explícitamente abono/deuda."""
    if p.sencilla:
        mas = p.locator(f'#sh.on #snH [data-a="pagomas"][data-i="{jid}"][data-v="{int(recien)}"]')
        mas.filter(has_text="Pagó una parte o quedó debiendo").click()
    p.locator("#sh.on #pyG").wait_for()


def marcar_lista(p, jid, nombre):
    p.evaluate("()=>{SEL=ymd(new Date());go('agenda');renderAg()}")
    if p.sencilla:
        abrir_ficha(p, jid)
        p.click(f'#sh.on #snH [data-a="terminar"][data-i="{jid}"]')
    else:
        p.select_option(f'#dayList [data-st="{jid}"]', label="Lista")
    pago_detallado(p, jid, True)
    p.locator("#sh.on #shC").filter(has_text=nombre).wait_for()
    p.locator("#sh.on h2").filter(has_text="¿Cómo te pagó?").wait_for()
    p.wait_for_function("id=>window.__DB['biz/U1/jobs/'+id].st==='Lista'", arg=jid)
    return True


def pagar(p, monto):
    p.fill("#sh.on #pyA", str(monto))
    p.click("#sh.on #pyG")
    p.wait_for_timeout(600)


def encima(p):
    """¿El botón del aviso es lo que de verdad se toca en su centro (no lo tapa la hoja)?"""
    return p.evaluate("()=>{var a=document.querySelector('#toast .ub');if(!a)return false;var r=a.getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!e&&(e===a||a.contains(e))}")


def revisar(b):
    # ---------- A. sin reseñas: abono, pago completo, el aviso se va solo y no se escribe nada más ----------
    d, u = negocio_cobros("barberia", noAskFijo=True)
    d.update(cita("A1", "Ana Pérez", "88881111", HOY, [("Corte", 8000), ("Barba", 4000)], st="Confirmada", time="10:00"))
    p = abrir_app(b, d, u, "arranque", antes=VIGIA_COBROS)
    marcar_lista(p, "A1", "Ana Pérez")
    pagar(p, 5000)
    a = aviso(p)
    b.ok("Abono parcial: la hoja sigue abierta con lo que falta y el aviso no trae «Enviar recibo»", a["hoja"] and p.evaluate("()=>!!document.getElementById('pyG')") and "Abono guardado" in a["txt"] and not a["tag"], a)
    n0 = len(b.escrituras(p, "biz/U1/jobs/A1"))
    p.set_viewport_size({"width": 360, "height": 780})  # el celular más angosto que se usa
    pagar(p, 7000)
    a = aviso(p)
    b.ok("Pago completo: la hoja de cobro se cierra sola", not a["hoja"], a)
    b.ok("Pago completo: aviso «¡Pagado completo! 💸» con «🧾 Enviar recibo»", a["on"] and "¡Pagado completo! 💸" in a["txt"] and "Enviar recibo" in a["txt"], a)
    t = unquote(a["href"])
    b.ok("«Enviar recibo» (con teléfono) ES un enlace <a> a WhatsApp del cliente con el recibo", a["tag"] == "A" and "phone=50688881111" in a["href"] and a["tgt"] == "_blank"
         and "*Recibo · Barbería El Legado*" in t and re.search(r"\*Total: ₡12\D000\*", t) and "✅ Pagado completo" in t and "reseña" not in t, (a["tag"], t))
    b.ok("El botón del aviso se puede tocar (nada lo tapa)", encima(p))
    caja = p.evaluate("()=>{var r=document.getElementById('toast').getBoundingClientRect();return {l:r.left,r:r.right,h:r.height,w:innerWidth}}")
    b.ok("A 360 px el aviso va en un renglón y cabe en la pantalla", caja["l"] >= 0 and caja["r"] <= caja["w"] and caja["h"] < 70, caja)
    p.wait_for_timeout(6200)
    a = aviso(p)
    w = [x for x in b.escrituras(p, "biz/U1/jobs/A1")][n0:]
    b.ok("Sin tocar nada: el aviso se va solo (~6 s) y no queda ninguna hoja abierta", not a["on"] and not a["hoja"], a)
    b.ok("Sin tocar nada: solo se escribió el pago (nada de rv ni claves nuevas)", w and all(set((x[2] or {}).keys()) <= {"pays", "st"} for x in w) and "rv" not in p.evaluate("()=>window.__DB['biz/U1/jobs/A1']"), w)
    b.ok("«Pagos de la cita» de la cita ya pagada sigue ofreciendo el recibo (texto e imagen)", p.evaluate("()=>{paySheet(JOBS.find(x=>x._id==='A1'));return !!document.getElementById('pyRW')&&!!document.getElementById('pyRI')}"))
    b.ok("A: sin errores ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()

    # ---------- B. con reseñas: tocar el aviso manda el recibo (rv) y cierra «¿Le pides la reseña?» si ya salió ----------
    d, u = negocio_cobros("barberia", rev=REV, noAskFijo=True)
    d.update(cita("B1", "Luis Mora", "87772222", HOY, [("Corte", 8000)], st="Confirmada", time="11:00"))
    d.update(cita("B2", "Marta Solís", "86663333", HOY, [("Corte", 8000)], st="Confirmada", time="12:00"))
    d.update(cita("B3", "Adelanto Completo", "85554444", dia(2), [("Corte", 8000)], st="Confirmada", time="09:00"))
    p = abrir_app(b, d, u, "turbo", antes=VIGIA_COBROS)
    marcar_lista(p, "B1", "Luis Mora")
    # Enviar apenas aparece el aviso. B2 cubre el envío tardío con reseña abierta.
    p.fill("#sh.on #pyA", "8000")
    p.click("#sh.on #pyG")
    p.locator("#toast.on a.ub").wait_for()
    a = aviso(p)
    b.ok("[reseñas] el recibo del aviso lleva el link de reseñas", a["tag"] == "A" and REV in unquote(a["href"]), unquote(a["href"])[-120:])
    conf0 = p.evaluate("()=>window.__CONF")
    p.click("#toast.on .ub")
    p.wait_for_timeout(300)
    b.ok("[reseñas] tocar «Enviar recibo»: abre WhatsApp en un toque (sin confirm()) y el aviso se va", p.evaluate("()=>window.__WA.length") == 1 and "Recibo" in unquote(p.evaluate("()=>window.__WA[0]")) and p.evaluate("()=>window.__CONF") == conf0 and not aviso(p)["on"])
    b.ok("[reseñas] …y marca rv (ya no hace falta pedir la reseña)", p.evaluate("()=>window.__DB['biz/U1/jobs/B1'].rv") == 1)
    b.ok("[reseñas] después no sale «¿Le pides la reseña?»",
         not esperar(p, "()=>!!document.querySelector('#sh.on #rvGo')", 3000))
    # la hoja de la reseña ya salió y entonces se manda el recibo desde el aviso: esa hoja se cierra
    marcar_lista(p, "B2", "Marta Solís")
    pagar(p, 8000)
    salio = esperar(p, "()=>!!document.querySelector('#sh.on #rvGo')", 4000)
    b.ok("[reseñas] sin tocar el aviso, «¿Le pides la reseña?» sale (como siempre) y es de esa cita", salio and p.evaluate("()=>document.getElementById('rvGo').getAttribute('data-j')") == "B2")
    b.ok("[reseñas] el aviso sigue a la vista y se puede tocar encima de esa hoja", aviso(p)["on"] and encima(p), aviso(p))
    p.click("#toast.on .ub")
    b.ok("[reseñas] mandar el recibo desde el aviso cierra «¿Le pides la reseña?» (el recibo ya lleva el link) y marca rv",
         esperar(p, "()=>!document.getElementById('sh').classList.contains('on')", 2000) and p.evaluate("()=>window.__DB['biz/U1/jobs/B2'].rv") == 1)
    # adelanto completo de una cita que todavía no se atendió: el recibo no pide reseña ni marca rv (si no, después no se pediría)
    p.evaluate("()=>paySheet(JOBS.find(x=>x._id==='B3'))"); p.wait_for_timeout(300)
    pago_detallado(p, "B3", False)
    pagar(p, 8000)
    a = aviso(p)
    b.ok("[reseñas] adelanto completo (cita sin atender): aviso con recibo, pero sin la reseña", a["on"] and a["tag"] == "A" and "Recibo" in unquote(a["href"]) and REV not in unquote(a["href"]), unquote(a["href"])[-160:])
    p.click("#toast.on .ub"); p.wait_for_timeout(300)
    b.ok("[reseñas] …y no marca rv (cuando la atienda, sí se le pide la reseña)", "rv" not in p.evaluate("()=>window.__DB['biz/U1/jobs/B3']") and p.evaluate("()=>window.__DB['biz/U1/jobs/B3'].st") == "Confirmada")
    b.ok("B: sin errores ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()

    # ---------- C. sin teléfono: el botón abre la hoja del recibo ----------
    d, u = negocio_cobros("barberia", noAskFijo=True)
    d.update(cita("C1", "Sin Teléfono", "", dia(-1), [("Corte", 8000)], pays=[]))
    p = abrir_app(b, d, u, "arranque", antes=VIGIA_COBROS)
    p.evaluate("()=>paySheet(JOBS.find(x=>x._id==='C1'))"); p.wait_for_timeout(300)
    pago_detallado(p, "C1", False)
    pagar(p, 8000)
    a = aviso(p)
    b.ok("[sin teléfono] la hoja se cierra y el aviso trae «🧾 Enviar recibo» como botón (no enlace)", not a["hoja"] and a["on"] and a["tag"] == "BUTTON", a)
    p.click("#toast.on .ub")
    b.ok("[sin teléfono] tocarlo abre la hoja del recibo (imagen y copiar el texto)", esperar(p, "()=>!!document.getElementById('rcV')&&!!document.getElementById('rcC')", 3000)
         and p.evaluate("()=>document.getElementById('rcB').textContent") == "Listo")
    b.ok("[sin teléfono] la imagen sale", esperar(p, "()=>!!document.getElementById('rcI')", 8000))
    p.click("#sh.on #rcB"); p.wait_for_timeout(400)
    b.ok("[sin teléfono] «Listo» cierra", not aviso(p)["hoja"])
    b.ok("C: sin errores ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()

    # ---------- D. desde «Te deben» (back), en celular y en compu ----------
    for ancho in ((400, 1280) if b.sencilla else (400,)):
        d, u = negocio_cobros("barberia", noAskFijo=True)
        d.update(cita("D1", "Kevin Rojas", "85456789", dia(-2), [("Corte", 7000)], pays=[{"m": "Efectivo", "a": 2000, "at": 1}]))
        d.update(cita("D2", "Sin Teléfono", "", dia(-3), [("Barba", 3500)], pays=[]))
        p = abrir_app(b, d, u, "arranque", ancho=ancho, antes=VIGIA_COBROS)
        p.evaluate("()=>debeSheet()"); p.wait_for_timeout(300)
        p.locator("#sh.on .dbI").filter(has_text="Kevin").locator("[data-dj]").click()
        pagar(p, 5000)
        ok = esperar(p, "()=>document.getElementById('sh').classList.contains('on')&&document.getElementById('shC').innerText.indexOf('Te deben')>=0", 2000)
        a = aviso(p)
        b.ok("[%d px] desde «Te deben»: al quedar pagada vuelve a «Te deben» (sin Kevin) y el aviso sale igual" % ancho,
             ok and "Kevin" not in a["sheet"] and "Sin Teléfono" in a["sheet"] and a["on"] and a["tag"] == "A" and "phone=50685456789" in a["href"], a)
        b.ok("[%d px] el botón del aviso se puede tocar encima de «Te deben»" % ancho, encima(p))
        p.click("#toast.on .ub"); p.wait_for_timeout(300)
        b.ok("[%d px] tocarlo abre WhatsApp y «Te deben» sigue ahí" % ancho, p.evaluate("()=>window.__WA.length") == 1 and "Te deben" in aviso(p)["sheet"])
        # sin teléfono desde «Te deben»: el recibo vuelve a «Te deben»
        p.locator("#sh.on .dbI").filter(has_text="Sin Teléfono").locator("[data-dj]").click()
        pagar(p, 3500)
        esperar(p, "()=>document.getElementById('sh').classList.contains('on')&&document.getElementById('shC').innerText.indexOf('Te deben')>=0", 2000)
        p.click("#toast.on .ub")
        esperar(p, "()=>!!document.getElementById('rcB')", 3000)
        b.ok("[%d px] sin teléfono: el recibo trae «Volver» y regresa a «Te deben» («Nadie te debe»)" % ancho,
             p.evaluate("()=>document.getElementById('rcB').textContent") == "Volver"
             and (p.click("#sh.on #rcB") or True) and esperar(p, "()=>document.getElementById('shC').innerText.indexOf('Nadie te debe')>=0", 2000))
        b.ok("[%d px] D: sin errores ni HTML desbalanceado" % ancho, not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
        p.context.close()


if __name__ == "__main__":
    ambas_agendas(revisar)
