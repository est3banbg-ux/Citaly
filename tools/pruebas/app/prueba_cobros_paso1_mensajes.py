"""Cobros, paso 1 (9 dic 2026) · cobro por WhatsApp al terminar y SINPE del negocio.

- Mensaje de cobro (cobroMsg): saludo, negocio, servicios, lo que falta y cómo pagar. SINPE solo en Costa Rica y solo con un
  número guardado (biz.sinpe, o el del adelanto biz.dep); si el dueño lo quitó, o el negocio es de otro país, o no hay número:
  texto neutro (transferencia o efectivo). Nunca «undefined», «NaN» ni «null». Con abonos: «Ya pagaste» y «Falta»; sin abonos,
  «Total a pagar». Varias citas: el saldo junto.
- Hoja «¿Cómo te pagó?» al marcar «Lista»: el botón «Mandarle el cobro por WhatsApp» ES un enlace (<a href>) al teléfono del
  cliente, sin confirm() antes; al tocarlo queda anotado que le debe (pays: []) y desaparece «Quedó debiendo todo».
  Sin teléfono: «Copiar el mensaje de cobro» (copia el texto y también anota la deuda).
- SINPE en la hoja: «¿A qué número te hacen el SINPE?» (opcional) se guarda en biz.sinpe y NUNCA en pub/; con 3 dígitos no
  guarda; el enlace de WhatsApp pasa a llevar el número. Fuera de Costa Rica no se pregunta. Alguien del EQUIPO lo ve pero no
  lo puede cambiar (el número al que le pagan al negocio lo decide el dueño).
- La app no escribe claves nuevas en la cita (solo pays) y nunca wa*.
"""
import json, os, re, sys
from urllib.parse import unquote
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import abrir_app, html_mal
from prueba_cobros_paso1_aviso import ambas_agendas, marcar_lista, pago_detallado
from cobros_ayuda import VIGIA_COBROS, negocio_cobros, cita, HOY, dia

MAL = re.compile(r"undefined|NaN|null|\[object")


def wa_texto(h):
    m = re.search(r"[?&]text=([^&]*)", h or "")
    return unquote(m.group(1)) if m else ""


def revisar(b):
    # ---------- A. el mensaje, en todas sus formas ----------
    casos = [
        ("CR con SINPE guardado", dict(sinpe={"tel": "84561230", "name": "Andrés Mora"}), "SINPE Móvil al 84561230 (Andrés Mora)"),
        ("CR sin guardar: usa el SINPE del adelanto", dict(dep={"tel": "61234567", "name": "Brillo Total", "amt": 5000}), "SINPE Móvil al 61234567 (Brillo Total)"),
        ("CR que quitó el SINPE: no usa el del adelanto", dict(sinpe={"tel": "", "name": ""}, dep={"tel": "61234567"}), None),
        ("CR sin ningún número", {}, None),
        ("Panamá con SINPE guardado: no sale", dict(country="PA", wa="50761234567", sinpe={"tel": "84561230"}), None),
        ("Negocio viejo sin país con WhatsApp de otro país: no sale", dict(wa="50761234567", sinpe={"tel": "84561230"}), None),
    ]
    for nombre, extra, sinpe in casos:
        d, u = negocio_cobros("barberia", **extra)
        d.update(cita("J1", "Ana Pérez", "88881111", HOY, [("Corte", 8000), ("Barba", 4000)], pays=[{"m": "SINPE", "a": 4000, "at": 1}]))
        d.update(cita("J2", "Luis Mora", "87772222", dia(-3), [("Corte", 6000)], pays=[]))
        d.update(cita("J3", "Luis Mora", "87772222", dia(-1), [("Barba", 4000)], pays=[{"m": "Efectivo", "a": 1000, "at": 1}]))
        p = abrir_app(b, d, u, "arranque", antes=VIGIA_COBROS)
        m1 = p.evaluate("()=>cobroMsg(debts().find(x=>x.cli==='Ana Pérez'))")
        m2 = p.evaluate("()=>cobroMsg(debts().find(x=>x.cli==='Luis Mora'))")
        # Panamá cobra en USD, también si se infiere el país por el prefijo 507.
        usd = extra.get("wa") == "50761234567"
        total, pagado, falta, saldo = (("$12,000", "$4,000", "$8,000", "$9,000") if usd
                                         else ("₡12 000", "₡4 000", "₡8 000", "₡9 000"))
        uno, varios = (t.replace("\xa0", " ").replace("\u202f", " ") for t in (m1, m2))
        ok = ("¡Hola Ana! 👋 Te escribo de Barbería El Legado." in uno and "de hoy" in uno and "Corte + Barba" in uno
              and f"Total: {total}\nYa pagaste: {pagado}\n*Falta: {falta}*" in uno)
        b.ok("[%s] una cita: saludo, negocio, servicios, total, ya pagaste y falta" % nombre, ok, m1)
        b.ok("[%s] varias citas: saldo junto de 2 servicios" % nombre, f"saldo de *{saldo}* de 2 servicios" in varios and "¡Hola Luis!" in varios, m2)
        if sinpe:
            b.ok("[%s] cómo pagar: SINPE con el número" % nombre, sinpe in m1 and "comprobante" in m1 and sinpe in m2, m1)
        else:
            b.ok("[%s] cómo pagar: texto neutro, sin SINPE" % nombre, "SINPE" not in m1 and "SINPE" not in m2 and "transferencia o en efectivo" in m1, m1)
        b.ok("[%s] sin undefined/NaN/null" % nombre, not MAL.search(m1 + m2), m1 + m2)
        b.ok("[%s] sin errores" % nombre, not p.errs, p.errs[:2])
        p.context.close()

    # ---------- B. la hoja al marcar «Lista» (agenda), con teléfono ----------
    d, u = negocio_cobros("barberia")
    d.update(cita("L1", "Ana Pérez Solano", "88881111", HOY, [("Corte", 8000), ("Barba", 4000)], st="Confirmada", time="10:00"))
    d.update(cita("L2", "Sin Teléfono", "", HOY, [("Corte", 8000)], st="Confirmada", time="11:00"))
    p = abrir_app(b, d, u, "arranque", antes=VIGIA_COBROS)
    marcar_lista(p, "L1", "Ana Pérez Solano")
    p.locator("#sh.on #pyW").wait_for()
    info = p.evaluate("()=>{var a=document.getElementById('pyW');return a&&{tag:a.tagName,href:a.getAttribute('href'),tgt:a.target,txt:a.textContent,deb:!!document.getElementById('pyD'),sinpe:!!document.getElementById('snE')}}")
    b.ok("«¿Cómo te pagó?»: el botón de cobro es un enlace <a> a WhatsApp del cliente", info and info["tag"] == "A" and "phone=50688881111" in info["href"] and info["tgt"] == "_blank" and "Mandarle el cobro" in info["txt"], info)
    t = wa_texto(info and info["href"])
    b.ok("«¿Cómo te pagó?»: el enlace lleva el cobro completo (sin abonos: «Total a pagar ₡12 000»)", "Ana" in t and "Corte + Barba" in t and re.search(r"Total a pagar: ₡12\D000", t) and "transferencia o en efectivo" in t, t)
    b.ok("«¿Cómo te pagó?»: también «Quedó debiendo todo» y la pregunta del SINPE (opcional)", info and info["deb"] and info["sinpe"] and "opcional" in p.evaluate("()=>document.getElementById('snp').innerText"))
    conf0 = p.evaluate("()=>window.__CONF")
    p.click("#sh.on #pyW")
    p.wait_for_timeout(900)
    j = p.evaluate("()=>window.__DB['biz/U1/jobs/L1']")
    b.ok("Tocar el cobro: abre WhatsApp sin confirm() antes", p.evaluate("()=>window.__WA.length") == 1 and p.evaluate("()=>window.__CONF") == conf0)
    b.ok("Tocar el cobro: queda anotado que debe (Lista, pays: [])", j.get("st") == "Lista" and j.get("pays") == [], j)
    b.ok("Tocar el cobro: ya no ofrece «Quedó debiendo todo» y la hoja sigue abierta", p.evaluate("()=>!document.getElementById('pyD')&&!!document.getElementById('pyW')"))
    b.ok("La cita sale en «Te deben» por ₡12 000", p.evaluate("()=>debts().some(x=>x.cli==='Ana Pérez Solano'&&x.due===12000)"))

    # ---------- SINPE: preguntar, validar, guardar en biz (nunca en pub) ----------
    p.click("#sh.on #snE")
    p.wait_for_timeout(200)
    p.fill("#sh.on #snT", "123")
    p.click("#sh.on #snS")
    p.wait_for_timeout(300)
    b.ok("SINPE: con 3 dígitos avisa y no guarda", "8 dígitos" in p.evaluate("()=>document.getElementById('snR').textContent") and "sinpe" not in p.evaluate("()=>window.__DB['biz/U1']"))
    p.fill("#sh.on #snT", "8765 4321")
    p.fill("#sh.on #snN", "Andrés Mora")
    p.click("#sh.on #snS")
    p.wait_for_timeout(700)
    bz = p.evaluate("()=>window.__DB['biz/U1']")
    b.ok("SINPE: se guarda en biz.sinpe = {tel, name}", bz.get("sinpe") == {"tel": "87654321", "name": "Andrés Mora"}, bz.get("sinpe"))
    pubw = [w for w in b.escrituras(p, "pub/") if w[2] and "sinpe" in json.dumps(w[2])]
    b.ok("SINPE: nunca se escribe en pub/", not pubw and "sinpe" not in json.dumps(p.evaluate("()=>window.__DB['pub/prueba']")), pubw[:1])
    h2 = p.evaluate("()=>{var a=document.getElementById('pyW');return a&&a.getAttribute('href')}")
    b.ok("SINPE: el enlace de cobro ya lleva el número y el nombre", "SINPE Móvil al 87654321 (Andrés Mora)" in wa_texto(h2), wa_texto(h2))
    b.ok("SINPE: la fila ahora dice el número y «Cambiar»", "8765 4321" in p.evaluate("()=>document.getElementById('snp').innerText") and p.evaluate("()=>document.getElementById('snE').textContent") == "Cambiar")
    # quitarlo del mensaje
    p.click("#sh.on #snE"); p.wait_for_timeout(150)
    p.click("#sh.on #snX"); p.wait_for_timeout(600)
    b.ok("SINPE: «Quitar del mensaje» deja {tel:''} y el cobro vuelve al texto neutro", p.evaluate("()=>window.__DB['biz/U1'].sinpe.tel") == "" and "SINPE" not in wa_texto(p.evaluate("()=>document.getElementById('pyW').getAttribute('href')")))
    # registrar el pago completo: la hoja se cierra sola y el aviso trae «Enviar recibo» (ajuste del 9 dic)
    p.fill("#sh.on #pyA", "12000")
    p.click("#sh.on #pyG")
    p.locator("#sh").wait_for(state="hidden")
    j = p.evaluate("()=>window.__DB['biz/U1/jobs/L1']")
    av = p.evaluate("()=>{var t=document.getElementById('toast');return {on:t.classList.contains('on'),txt:t.textContent,rc:!!t.querySelector('a.ub'),abierta:document.getElementById('sh').classList.contains('on')}}")
    b.ok("Pago completo: se guarda, la hoja de cobro se cierra sola y sale «¡Pagado completo! 💸 · 🧾 Enviar recibo»", [x["a"] for x in j.get("pays", [])] == [12000] and av["on"] and "Pagado completo" in av["txt"] and av["rc"] and not av["abierta"] and not p.is_visible("#pyG") and not p.is_visible("#pyRW"), (j.get("pays"), av))
    # La pregunta de frecuencia de L1 aparece al cerrar. Resolverla antes de tocar L2.
    p.click("#sh.on #afNo")
    p.locator("#sh").wait_for(state="hidden")

    # ---------- sin teléfono: copiar ----------
    marcar_lista(p, "L2", "Sin Teléfono")
    p.locator("#sh.on #pyCp").wait_for()
    b.ok("Sin teléfono: no hay enlace de WhatsApp, hay «Copiar el mensaje de cobro»", p.evaluate("()=>!document.getElementById('pyW')&&document.getElementById('pyCp').tagName==='BUTTON'"))
    p.click("#sh.on #pyCp"); p.wait_for_timeout(700)
    cp = p.evaluate("()=>window.__COPIA.slice(-1)[0]||''")
    b.ok("Sin teléfono: copia el cobro y anota la deuda", "Te escribo de Barbería El Legado" in cp and p.evaluate("()=>JSON.stringify(window.__DB['biz/U1/jobs/L2'].pays)") == "[]", cp)
    # la cita no recibe claves nuevas (solo pays/st de siempre) ni wa*
    claves = set()
    for w in b.escrituras(p, "biz/U1/jobs/"):
        if w[2]:
            claves |= set(w[2].keys())
    viejas = set(json.loads(json.dumps(d["biz/U1/jobs/L1"])).keys()) | {"pays", "upd", "id", "st", "rv"}
    b.ok("La cita no recibe claves nuevas ni wa*", not (claves - viejas) and not [k for k in claves if re.match(r"^wa[A-Z]", k)], sorted(claves - viejas))
    b.ok("Hoja de cobro: sin errores ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()

    # ---------- fuera de Costa Rica: la hoja no pregunta SINPE ----------
    d, u = negocio_cobros("spa", country="PA", wa="50761234567", sinpe={"tel": "84561230"})
    d.update(cita("P1", "Lucía Gómez", "61234567", HOY, [("Masaje relajante", 25000)], pays=[{"m": "Tarjeta", "a": 5000, "at": 1}]))
    p = abrir_app(b, d, u, "turbo", antes=VIGIA_COBROS)
    p.evaluate("()=>paySheet(JOBS.find(x=>x._id==='P1'))"); p.wait_for_timeout(300)
    h = p.evaluate("()=>document.getElementById('pyW').getAttribute('href')")
    b.ok("Panamá: no pregunta SINPE y el cobro va neutro", p.evaluate("()=>!document.getElementById('snp')") and "SINPE" not in wa_texto(h) and "transferencia o en efectivo" in wa_texto(h), wa_texto(h))
    b.ok("Panamá: sin errores", not p.errs and not html_mal(p), p.errs[:2])

    p.context.close()

    # ---------- alguien del equipo: ve el SINPE, no lo cambia ----------
    for nombre, extra in (("con SINPE guardado", dict(sinpe={"tel": "84561230", "name": "Andrés Mora"})), ("sin SINPE", {})):
        d, u = negocio_cobros("barberia", **extra)
        d["own/ayuda@correo-falso.cr"] = {"biz": "U1", "rol": "equipo", "name": "Barbería El Legado"}
        d.update(cita("E1", "Ana", "88881111", HOY, [("Corte", 8000)], pays=[]))
        p = abrir_app(b, d, {"uid": "U2", "email": "ayuda@correo-falso.cr"}, "turbo", antes=VIGIA_COBROS)
        p.evaluate("()=>paySheet(JOBS.find(x=>x._id==='E1'))"); p.wait_for_timeout(300)
        pago_detallado(p, "E1", False)
        st = p.evaluate("()=>({rol:ROL,box:!!document.getElementById('snp'),btn:!!document.getElementById('snE'),txt:(document.getElementById('snp')||{}).innerText||'',wa:!!document.getElementById('pyW')})")
        if extra:
            b.ok("[equipo · %s] ve «SINPE en el mensaje» sin botón para cambiarlo, y sí puede mandar el cobro" % nombre, st["rol"] == "equipo" and st["box"] and not st["btn"] and "8456 1230" in st["txt"] and st["wa"], st)
        else:
            b.ok("[equipo · %s] no le pregunta el SINPE, y sí puede mandar el cobro" % nombre, st["rol"] == "equipo" and not st["box"] and st["wa"], st)
        b.ok("[equipo · %s] sin errores" % nombre, not p.errs, p.errs[:2])
        p.context.close()


if __name__ == "__main__":
    ambas_agendas(revisar)
