"""«Elegir con quién» en la página de reservas (28 nov 2026).
El dueño apunta a las personas que atienden (pub.pros) y enciende pub.quien. El cliente escoge a una persona o «Cualquiera»
y solo ve las horas libres de esa persona. Cada persona usa SIEMPRE su propio cupo (k: 0 = dia_HHMM, k>0 = dia_HHMM_k), así
dos clientes pueden reservar la misma hora con personas distintas y nunca la misma hora con la misma persona.
Con la función apagada (o con menos de 2 personas activas) la página queda exactamente como estaba."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import *
from comun.base import Banco

D1, D2, D3 = dia(1), dia(2), dia(3)      # miércoles 9, jueves 10 y viernes 11 de enero de 2030
SVC = [{"id": "a", "n": "Corte", "p": 6000, "d": 30, "ic": "img:tijeras"}, {"id": "b", "n": "Barba", "p": 4000, "d": 30, "ic": "img:navaja"},
       {"id": "c", "n": "Tinte", "p": 20000, "d": 60, "ic": "img:tinte"}]
PROS = [{"k": 0, "n": "Carlos", "sv": [], "days": []}, {"k": 1, "n": "Luis", "sv": ["a", "b"], "days": []}, {"k": 2, "n": "Ana", "sv": ["c"], "days": [4]}]
ANTES = ms_cr(BASE) - 86400000          # la función se encendió ayer
QUIEN = "()=>({visible:!document.getElementById('whoW').hidden,fichas:[...document.querySelectorAll('#who [data-w]')].map(b=>b.textContent),elegido:(document.querySelector('#who [aria-pressed=true]')||{}).textContent||'',nota:document.getElementById('whoN').innerText})"
HORAS = "()=>[...document.querySelectorAll('#hrs button')].map(b=>b.dataset.t)"


def barberia(**extra):
    kw = dict(type="barberia", name="Barbería El Legado", services=SVC, quien=True, quienAt=ANTES, pros=PROS, lanes=3)
    kw.update(extra)
    return negocio_cr(**kw)[0]


def ocupar(datos, d, hhmm, k, job="OTRA1"):
    sid = "%s_%s%s" % (d, hhmm, "_%d" % k if k else "")
    datos["biz/U1/slots/" + sid] = {"date": d, "t": hhmm, "job": job}


def al_dia(b, datos, servicios):
    p = b.abrir("/r/?n=prueba", datos, antes=reloj()); activar_reglas(p)
    ir_a_servicios(p); elegir_servicios(p, servicios); siguiente(p, 700)
    return p


def con(p, nombre):
    p.click('#who [data-w] >> text="%s"' % nombre); p.wait_for_timeout(250)


with Banco() as b:
    # 1) El selector: quién puede con ese servicio
    datos = barberia(); ocupar(datos, D1, "0900", 0)          # Carlos ya tiene una cita el miércoles a las 9:00
    p = al_dia(b, datos, [0])
    q = p.evaluate(QUIEN)
    b.ok("Con «Corte» se puede escoger entre Cualquiera, Carlos y Luis (Ana solo hace tinte)", q["visible"] and q["fichas"] == ["Cualquiera", "Carlos", "Luis"] and q["elegido"] == "Cualquiera", q)
    b.ok("De fábrica va «Cualquiera» y lo explica", "quien esté libre" in q["nota"], q["nota"])
    p.click('#days button[data-d="%s"]' % D1); p.wait_for_timeout(250)
    b.ok("Cualquiera: las 9:00 siguen libres porque Luis está libre", "09:00" in p.evaluate(HORAS))
    con(p, "Carlos"); p.click('#days button[data-d="%s"]' % D1); p.wait_for_timeout(250)
    h = p.evaluate(HORAS)
    b.ok("Con Carlos: las 9:00 no salen (ya tiene cita) y las 9:30 sí", "09:00" not in h and "09:30" in h and "08:30" in h, h[:6])
    b.ok("Con Carlos: la nota dice que son sus horas", "Carlos" in p.evaluate(QUIEN)["nota"])
    con(p, "Luis"); p.click('#days button[data-d="%s"]' % D1); p.wait_for_timeout(250)
    b.ok("Con Luis: las 9:00 sí salen", "09:00" in p.evaluate(HORAS))
    p.click('#hrs button[data-t="09:00"]'); siguiente(p); llenar_datos(p); siguiente(p)
    b.ok("El resumen dice quién atiende", "Luis" in txt(p, "#sumWho"), txt(p, "#sum")[:200])
    confirmar(p)
    j = (list(jobs(p).values()) or [{}])[0]
    b.ok("La cita guarda a Luis (who y su cupo wk=1)", j.get("who") == "Luis" and j.get("wk") == 1, [j.get("who"), j.get("wk")])
    b.ok("El bloque queda en el cupo de Luis (…_0900_1), no en el de Carlos", slots_de(p, j.get("id")) == [D1 + "_0900_1"], slots_de(p))
    b.ok("Las reglas reales aceptan la reserva y no hay errores de JS", not negado(p) and not p.errs, [negado(p), p.errs[:2]])
    b.ok("La pantalla de listo y el WhatsApp dicen con quién", "Luis" in txt(p, "#okWho") and "Con%20Luis" in (p.get_attribute("#okWa", "href") or ""), txt(p, "#okS"))

    # 2) Otro cliente, misma hora: ya no puede con Luis ni con Carlos, y «Cualquiera» ya no ofrece las 9:00
    est = estado(p)
    p = al_dia(b, est, [0])
    p.click('#days button[data-d="%s"]' % D1); p.wait_for_timeout(250)
    b.ok("Con los dos ocupados a las 9:00, «Cualquiera» ya no ofrece esa hora", "09:00" not in p.evaluate(HORAS) and "09:30" in p.evaluate(HORAS), p.evaluate(HORAS)[:5])

    # 3) «Cualquiera» reparte: le toca a quien tiene menos citas ese día
    datos = barberia(); ocupar(datos, D1, "1400", 0); ocupar(datos, D1, "1430", 0, "OTRA2")     # Carlos tiene 2 bloques; Luis, ninguno
    p = al_dia(b, datos, [0]); elegir_dia_hora(p, D1, "10:00"); siguiente(p); llenar_datos(p); siguiente(p)
    b.ok("Cualquiera: el resumen no promete a nadie en particular", "Quien esté libre" in txt(p, "#sumWho"), txt(p, "#sumWho"))
    confirmar(p)
    j = (list(jobs(p).values()) or [{}])[0]
    b.ok("Cualquiera: se la lleva Luis, que tiene menos citas ese día", j.get("who") == "Luis" and slots_de(p, j.get("id")) == [D1 + "_1000_1"], [j.get("who"), slots_de(p, j.get("id"))])
    b.ok("Cualquiera: reglas y JS sin problema, y al cliente se le dice quién lo atiende", not negado(p) and not p.errs and "Luis" in txt(p, "#okWho"), [negado(p), p.errs[:2]])

    # 4) Servicios que solo hace una persona, y sus días
    p = al_dia(b, barberia(), [2])                 # Tinte: solo Ana, que atiende los jueves
    q = p.evaluate(QUIEN)
    b.ok("Tinte: se ofrece Carlos (hace todo) y Ana; Luis no", q["fichas"] == ["Cualquiera", "Carlos", "Ana"], q["fichas"])
    con(p, "Ana")
    dias = p.evaluate("()=>[...document.querySelectorAll('#days button')].filter(b=>!b.disabled).map(b=>b.dataset.d)")
    b.ok("Con Ana: solo se pueden escoger sus jueves", dias and all(d in (D2, dia(9)) for d in dias) and D2 in dias, dias)

    # 5) Servicios que nadie hace juntos: lo dice y no ofrece horas
    solo2 = [{"k": 1, "n": "Luis", "sv": ["a", "b"]}, {"k": 2, "n": "Ana", "sv": ["c"]}]
    p = al_dia(b, barberia(pros=solo2), [0, 2])
    q = p.evaluate(QUIEN)
    b.ok("Corte + Tinte sin nadie que haga los dos: avisa que son personas distintas y manda al WhatsApp", q["visible"] and q["fichas"] == [] and "personas distintas" in q["nota"] and p.locator("#whoN a").count() == 1, q)
    b.ok("…y no ofrece ningún día", p.evaluate("()=>[...document.querySelectorAll('#days button')].every(b=>b.disabled)"))

    # 6) Carrera: otro cliente toma a Luis mientras este llena sus datos
    p = al_dia(b, barberia(), [0]); con(p, "Luis"); elegir_dia_hora(p, D1, "11:00"); siguiente(p); llenar_datos(p); siguiente(p)
    poner(p, "biz/U1/slots/%s_1100_1" % D1, {"date": D1, "t": "1100", "job": "OTRA9"})
    confirmar(p, 1500)
    b.ok("Si alguien toma a Luis a esa hora, no se guarda la cita y se le pide otra hora", not jobs(p) and "Elige otra" in txt(p, "#er"), [list(jobs(p)), txt(p, "#er")])
    b.ok("…y vuelve al paso de día y hora, ya sin las 11:00 para Luis", p.evaluate("()=>document.getElementById('s-when').classList.contains('on')") and "11:00" not in p.evaluate(HORAS))
    p = al_dia(b, barberia(), [0]); elegir_dia_hora(p, D1, "11:00"); siguiente(p); llenar_datos(p); siguiente(p)
    poner(p, "biz/U1/slots/%s_1100" % D1, {"date": D1, "t": "1100", "job": "OTRA9"})     # le ganan el cupo de Carlos (el que iba a tocarle)
    confirmar(p, 1800)
    j = (list(jobs(p).values()) or [{}])[0]
    b.ok("Con «Cualquiera», si le ganan a Carlos la cita pasa sola a Luis", j.get("who") == "Luis" and slots_de(p, j.get("id")) == [D1 + "_1100_1"], [j.get("who"), slots_de(p), txt(p, "#er")])

    # 7) Varias personas en la misma visita: una después de la otra, todas con la misma persona
    p = al_dia(b, barberia(), [0]); p.click("#bk"); p.wait_for_timeout(300)
    p.click("#addCarB"); p.wait_for_timeout(300); elegir_servicios(p, [0, 1]); siguiente(p, 700)
    con(p, "Luis"); elegir_dia_hora(p, D1, "13:00"); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p)
    j = (list(jobs(p).values()) or [{}])[0]
    b.ok("Dos personas con Luis: 1 h 30 seguida, los 3 bloques en su cupo", j.get("dur") == 90 and j.get("who") == "Luis" and slots_de(p, j.get("id")) == [D1 + "_1300_1", D1 + "_1330_1", D1 + "_1400_1"] and not negado(p), [j.get("dur"), slots_de(p), negado(p)])

    # 8) Horas que no caen en punto: la cita de 8:45 de Luis tapa sus 9:00, pero no las de Carlos
    datos = barberia(fixed=["08:45", "09:00", "10:00"]); ocupar(datos, D1, "0845", 1)
    p = al_dia(b, datos, [0]); con(p, "Luis"); p.click('#days button[data-d="%s"]' % D1); p.wait_for_timeout(250)
    hl = p.evaluate(HORAS)
    con(p, "Carlos"); p.click('#days button[data-d="%s"]' % D1); p.wait_for_timeout(250)
    hc = p.evaluate(HORAS)
    b.ok("Luis con cita a las 8:45: no se le ofrecen ni 8:45 ni 9:00; a Carlos sí", hl == ["10:00"] and hc == ["08:45", "09:00", "10:00"], [hl, hc])

    # 9) Apagado, en pausa o con una sola persona: todo como siempre
    for nombre, extra in [("apagado", dict(quien=False)), ("sin lista", dict(pros=[])), ("una sola persona activa", dict(pros=[PROS[0], dict(PROS[1], off=True)])),
                          ("negocio de siempre (sin los campos)", None)]:
        datos = negocio_cr(type="barberia", services=SVC)[0] if extra is None else barberia(**extra)
        ocupar(datos, D1, "0900", 0)
        p = al_dia(b, datos, [0])
        b.ok("%s: no sale «¿Con quién?»" % nombre, not p.evaluate(QUIEN)["visible"])
        p.click('#days button[data-d="%s"]' % D1); p.wait_for_timeout(250)
        cupos = (datos["pub/prueba"].get("lanes") or 1)
        b.ok("%s: las 9:00 se ofrecen solo si quedan cupos (%d), como antes" % (nombre, cupos), ("09:00" in p.evaluate(HORAS)) == (cupos > 1), p.evaluate(HORAS)[:4])
        elegir_dia_hora(p, D1, "10:00"); siguiente(p); llenar_datos(p); siguiente(p)
        b.ok("%s: el resumen no habla de quién atiende" % nombre, p.locator("#sumWho").count() == 0)
        confirmar(p)
        j = (list(jobs(p).values()) or [{}])[0]
        b.ok("%s: la cita no lleva who ni wk y el cupo es el de siempre" % nombre, "who" not in j and "wk" not in j and slots_de(p, j.get("id")) == [D1 + "_1000"] and not negado(p) and not p.errs, [j.get("who"), slots_de(p), negado(p), p.errs[:2]])

    # 10) Una persona en pausa no sale; las demás siguen
    tres = [PROS[0], dict(PROS[1], off=True), {"k": 2, "n": "Ana", "sv": [], "days": []}]
    p = al_dia(b, barberia(pros=tres), [0])
    b.ok("Luis en pausa: solo salen Cualquiera, Carlos y Ana", p.evaluate(QUIEN)["fichas"] == ["Cualquiera", "Carlos", "Ana"], p.evaluate(QUIEN)["fichas"])

    # 11) El nombre de la persona siempre sale como texto
    malo = [{"k": 0, "n": "<img src=x onerror=window.__XSS=1>", "sv": []}, {"k": 1, "n": "Luis\"><b id=zz>", "sv": []}]
    p = al_dia(b, barberia(pros=malo, lanes=2), [0]); p.click('#who [data-w="0"]'); p.wait_for_timeout(250)
    elegir_dia_hora(p, D1, "10:00"); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p)
    b.ok("Un nombre con HTML se ve como texto en el selector, el resumen y la pantalla de listo", p.evaluate("()=>!window.__XSS&&!document.getElementById('zz')&&!document.querySelector('img[src=x]')") and "<img" in txt(p, "#okWho"), txt(p, "#okWho"))

    # 12a) El servicio genérico del banco («Lavado básico») no figura en la barbería ni lo atiende Luis.
    datos = con_cita(D2, "09:00", 30, carril="_1", mine_extra={"at": ms_cr(BASE)}, type="barberia", services=SVC, quien=True, quienAt=ANTES, pros=PROS, lanes=3)
    p = abrir_cita(b, datos); p.wait_for_timeout(500)
    p.click("#mcMove"); p.wait_for_timeout(700)
    b.ok("No ofrece el servicio ausente a una persona con catálogo restringido", p.locator("#mdays button").count() > 0 and not p.locator("#mdays button:enabled").count() and not p.errs)
    # Para probar que conserva a la misma persona, usar una cita de su catálogo.
    # 12) Mi cita: dice quién atiende y, al cambiar la hora, sigue con la misma persona
    datos = con_cita(D2, "09:00", 30, carril="_1", mine_extra={"at": ms_cr(BASE), "items": ["Corte"]}, job_extra={"items": ["Corte"]}, type="barberia", services=SVC, quien=True, quienAt=ANTES, pros=PROS, lanes=3)
    ocupar(datos, D3, "1000", 1)                  # Luis ocupado el viernes a las 10:00; Carlos, libre
    p = abrir_cita(b, datos); p.wait_for_timeout(500)
    b.ok("Mi cita: dice «Te atiende Luis»", p.locator("#mcWho").count() == 1 and "Luis" in txt(p, "#mcWho"), txt(p, "#mcb")[:200])
    p.click("#mcMove"); p.wait_for_timeout(700); p.click('#mdays button[data-d="%s"]' % D3); p.wait_for_timeout(300)
    hm_ = p.evaluate("()=>[...document.querySelectorAll('#mhrs button')].map(b=>b.dataset.t)")
    b.ok("Mi cita: al cambiar solo ve las horas libres de Luis (el viernes a las 10:00 no)", "10:00" not in hm_ and "10:30" in hm_ and "09:30" in hm_, hm_[:6])
    p.click('#mhrs button[data-t="11:00"]'); p.wait_for_timeout(150); p.click("#mGo"); p.wait_for_timeout(900)
    b.ok("Mi cita: la cita movida sigue en el cupo de Luis y las reglas la aceptan", slots_de(p, JOB) == [D3 + "_1100_1"] and not negado(p) and not p.errs, [slots_de(p, JOB), negado(p), p.errs[:2]])

    # 13) Mi cita de una reserva hecha ANTES de encender la función: no inventa quién atiende y se mueve como siempre
    datos = con_cita(D2, "09:00", 30, mine_extra={"at": ANTES - 3600000}, type="barberia", services=SVC, quien=True, quienAt=ANTES, pros=PROS, lanes=3)
    p = abrir_cita(b, datos); p.wait_for_timeout(500)
    b.ok("Cita de antes de encenderlo: no dice quién atiende", p.locator("#mcWho").count() == 0)
    mover(p, D3, "11:00")
    b.ok("Cita de antes: se puede cambiar de hora igual que siempre", len(slots_de(p, JOB)) == 1 and slots_de(p, JOB)[0].startswith(D3 + "_1100") and not negado(p) and not p.errs, [slots_de(p, JOB), negado(p), p.errs[:2]])

    # ===== Casos que encontró la revisión de Opus (28 nov) =====
    MH = "()=>[...document.querySelectorAll('#mhrs button')].map(b=>b.dataset.t)"

    def a_mover(p, d):
        p.click("#mcMove"); p.wait_for_timeout(700); p.click('#mdays button[data-d="%s"]' % d); p.wait_for_timeout(300)
        return p.evaluate(MH)

    # 14) Cita de antes de encender la función: al moverla no puede caer en el cupo de alguien que no trabaja ese día
    dos = [{"k": 0, "n": "Carlos", "sv": []}, {"k": 1, "n": "Luis", "sv": [], "days": [4]}]          # Luis solo los jueves
    datos = con_cita(D2, "09:00", 30, mine_extra={"at": ANTES - 3600000}, type="barberia", services=SVC, quien=True, quienAt=ANTES, pros=dos, lanes=2)
    ocupar(datos, D1, "1000", 0)                       # el miércoles a las 10:00 Carlos ya tiene cita, y Luis no trabaja
    p = abrir_cita(b, datos); p.wait_for_timeout(400)
    h = a_mover(p, D1)
    b.ok("Cita vieja: el miércoles a las 10:00 no se ofrece (Carlos ocupado y Luis no trabaja ese día)", "10:00" not in h and "11:00" in h, h[:6])
    p.click('#mhrs button[data-t="11:00"]'); p.wait_for_timeout(150); p.click("#mGo"); p.wait_for_timeout(900)
    b.ok("Cita vieja: al moverla queda en el cupo de quien sí trabaja ese día (Carlos)", slots_de(p, JOB) == [D1 + "_1100"] and not negado(p) and not p.errs, [slots_de(p, JOB), negado(p), p.errs[:2]])

    # 15) La persona de la cita quedó en pausa: no se ofrece una hora en que los demás están ocupados
    pausa = [{"k": 0, "n": "Carlos", "sv": []}, {"k": 1, "n": "Luis", "sv": [], "off": True}, {"k": 2, "n": "Ana", "sv": []}]
    datos = con_cita(D2, "09:00", 30, carril="_1", mine_extra={"at": ms_cr(BASE)}, type="barberia", services=SVC, quien=True, quienAt=ANTES, pros=pausa, lanes=3)
    ocupar(datos, D1, "1000", 0); ocupar(datos, D1, "1000", 2, "OTRA2")
    p = abrir_cita(b, datos); p.wait_for_timeout(500)
    h = a_mover(p, D1)
    b.ok("Persona en pausa: no ofrece las 10:00 del miércoles (Carlos y Ana ocupados)", "10:00" not in h and "10:30" in h, h[:6])
    p.click('#mhrs button[data-t="10:30"]'); p.wait_for_timeout(150); p.click("#mGo"); p.wait_for_timeout(900)
    b.ok("Persona en pausa: la cita movida va al cupo de alguien activo, nunca al de quien está en pausa", slots_de(p, JOB) in ([D1 + "_1030"], [D1 + "_1030_2"]) and not negado(p) and not p.errs, [slots_de(p, JOB), negado(p), p.errs[:2]])

    # 16) Citas que el dueño dejó «sin asignar» (cupos de sobra, del 10 en adelante): también ocupan a alguien
    par = [{"k": 0, "n": "Carlos", "sv": []}, {"k": 1, "n": "Luis", "sv": []}]
    datos = barberia(pros=par, lanes=2); ocupar(datos, D1, "0900", 10, "SIN1"); ocupar(datos, D1, "0900", 11, "SIN2")
    ocupar(datos, D1, "1300", 10, "SIN3")
    p = al_dia(b, datos, [0]); p.click('#days button[data-d="%s"]' % D1); p.wait_for_timeout(250)
    h = p.evaluate(HORAS)
    b.ok("Dos citas sin asignar a las 9:00 con 2 personas: las 9:00 ya no se ofrecen", "09:00" not in h and "09:30" in h, h[:5])
    b.ok("Una cita sin asignar a la 1:00 con 2 personas: queda un espacio", "13:00" in h)
    con(p, "Carlos"); p.click('#days button[data-d="%s"]' % D1); p.wait_for_timeout(250)
    b.ok("…y tampoco se ofrecen las 9:00 escogiendo a una persona", "09:00" not in p.evaluate(HORAS))
    p.click('#hrs button[data-t="13:00"]'); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p, 1500)
    est = estado(p)
    b.ok("La 1:00 con Carlos se aparta bien", slots_de(p) .count(D1 + "_1300") == 1 and not negado(p), [slots_de(p), negado(p)])
    p = al_dia(b, est, [0]); p.click('#days button[data-d="%s"]' % D1); p.wait_for_timeout(250)
    b.ok("…y ya no queda espacio a la 1:00 (Luis tiene que atender la que está sin asignar)", "13:00" not in p.evaluate(HORAS), p.evaluate(HORAS)[8:14])

    # 17) Una persona que entró a la lista DESPUÉS de la reserva no aparece como quien atiende esa cita
    nuevo = [{"k": 0, "n": "Carlos", "sv": []}, {"k": 1, "n": "Pedro", "sv": [], "at": ms_cr(BASE) + 60000}]
    datos = con_cita(D2, "09:00", 30, carril="_1", mine_extra={"at": ms_cr(BASE)}, type="barberia", services=SVC, quien=True, quienAt=ANTES, pros=nuevo, lanes=2)
    p = abrir_cita(b, datos); p.wait_for_timeout(500)
    b.ok("Cupo heredado: «Mi cita» no dice que atiende Pedro, que llegó después de la reserva", p.locator("#mcWho").count() == 0, txt(p, "#mcb")[:160])

    # 18) Una persona con un cupo que las reglas rechazarían (k >= cupos del negocio) no se ofrece
    datos = barberia(pros=[{"k": 0, "n": "Carlos", "sv": []}, {"k": 1, "n": "Luis", "sv": []}, {"k": 4, "n": "Fuera", "sv": []}], lanes=2)
    p = al_dia(b, datos, [0])
    b.ok("Cupo fuera de los del negocio: esa persona no sale en el selector", p.evaluate(QUIEN)["fichas"] == ["Cualquiera", "Carlos", "Luis"], p.evaluate(QUIEN)["fichas"])

    # 19) Cupos raros en la lista (null, true, vacío) no se cuelan como el cupo 0
    raros = [{"k": None, "n": "Nulo"}, {"k": True, "n": "Cierto"}, {"k": "", "n": "Vacío"}, {"k": "0", "n": "Cero", "sv": []}, {"k": 1, "n": "Uno", "sv": []}]
    p = al_dia(b, barberia(pros=raros, lanes=2), [0])
    b.ok("Cupos raros: solo quedan «Cero» y «Uno»", p.evaluate(QUIEN)["fichas"] == ["Cualquiera", "Cero", "Uno"] and not p.errs, [p.evaluate(QUIEN)["fichas"], p.errs[:2]])

    # 20) Cancelar desde «Mi cita» libera el cupo de la persona
    datos = con_cita(D2, "09:00", 60, carril="_1", mine_extra={"at": ms_cr(BASE)}, type="barberia", services=SVC, quien=True, quienAt=ANTES, pros=PROS, lanes=3)
    p = abrir_cita(b, datos); p.wait_for_timeout(500); cancelar(p)
    b.ok("Cancelar: se borran los dos bloques del cupo de Luis y las reglas lo aceptan", slots_de(p, JOB) == [] and not negado(p) and not p.errs, [slots_de(p), negado(p), p.errs[:2]])

    # ===== Segunda vuelta de la revisión =====
    SIN_RED = """()=>{var c=db.collection.bind(db);db.collection=function(x){var r=c(x);if(/slots$/.test(x)){var w=r.where.bind(r);r.where=function(){var q=w.apply(null,arguments);var w2=q.where.bind(q);
      q.where=function(){var q2=w2.apply(null,arguments);q2.get=function(){return Promise.reject(new Error('red'))};return q2};return q}}return r}}"""

    # 21) Si al confirmar no se puede volver a leer lo ocupado, no se aparta a ciegas
    p = al_dia(b, barberia(pros=par, lanes=2), [0]); elegir_dia_hora(p, D1, "10:00"); siguiente(p); llenar_datos(p); siguiente(p)
    p.evaluate(SIN_RED); confirmar(p, 1800)
    b.ok("Sin poder releer la agenda: no guarda la cita, lo dice y deja el botón listo para reintentar", not jobs(p) and "internet" in txt(p, "#er") and p.evaluate("()=>{var n=document.getElementById('nx');return !n.disabled&&n.textContent==='Confirmar cita'}") and not p.errs, [list(jobs(p)), txt(p, "#er"), p.errs[:2]])

    # 22) Mi cita sin persona conocida: al moverla se prefiere a quien hace ese servicio
    tinte = [{"k": 0, "n": "Carlos", "sv": ["a", "b"]}, {"k": 1, "n": "Ana", "sv": ["c"]}]                 # el tinte solo lo hace Ana (cupo 1)
    datos = con_cita(D2, "09:00", 60, mine_extra={"at": ANTES - 3600000, "items": ["Tinte"]}, job_extra={"items": ["Tinte"]}, type="barberia", services=SVC, quien=True, quienAt=ANTES, pros=tinte, lanes=2)
    p = abrir_cita(b, datos); p.wait_for_timeout(400)
    mover(p, D1, "10:00")
    b.ok("Cita vieja de Tinte: al moverla va al cupo de Ana, que es quien tiñe", slots_de(p, JOB) == [D1 + "_1000_1", D1 + "_1030_1"] and not negado(p) and not p.errs, [slots_de(p, JOB), negado(p), p.errs[:2]])
