"""Números por pestañas: lo que encontró la revisión aparte de Opus (7 dic 2026). Cada caso habría fallado antes del arreglo.

- Cliente fijo al que se le corrió la fecha («prox» en el futuro): Números lo contaba como «ya le toca» aunque Clientes y la
  Agenda dicen que todavía no. Ahora queda «al día»; el fijo atrasado sí cuenta.
- «Extras y combos»: dos carros con el mismo servicio («Lavado · Carro 2») no es una cita «con extra».
- Palabras del rubro con su género: «unos 15 cortes», «cuántos cortes», «Cobrar los 2 pendientes», «1 corte por atender».
- Proyección con días cerrados (domingo): solo suma los días que abre.
- Mapa de calor de un negocio que cierra a medianoche: «a 12 am», no «a 12 pm».
- El 31 contra un mes de 30 días: «con todo noviembre», no «con los mismos días».
- Gastos viejos con monto o fecha rotos: nunca «₡NaN» ni «NaN».
- Mes que viene en la Agenda: «tenés … abiertas», no «abriste».
- Nombres con HTML (clientes, servicios, zonas, personas, «cómo te conoció», gastos, insumos): se ven como texto, nada se ejecuta.
- «Les toca volver» en Números cuenta a todos los clientes (no solo los fijos, como la tarjeta de la Agenda) y lo dice."""
import datetime, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, html_mal


def reloj(y, m, d, hh=12, mi=0):
    t0 = int(datetime.datetime(y, m, d, hh + 6, mi, tzinfo=datetime.timezone.utc).timestamp() * 1000)  # hora de Costa Rica (UTC−6)
    return """(function(){var F=%d,_D=Date;function D(a,b,c,d,e,f,g){var n=arguments.length,x=n===0?new _D(F):n===1?new _D(a):new _D(a,b,c===undefined?1:c,d||0,e||0,f||0,g||0);if(!(this instanceof D))return x.toString();return x}
D.prototype=_D.prototype;D.now=function(){return F};D.UTC=_D.UTC;D.parse=_D.parse;window.Date=D})();""" % t0


def job(i, fecha, st, total, **x):
    j = {"id": i, "cli": x.pop("cli", "Cliente " + i), "tel": x.pop("tel", ""), "items": ["Lavado"], "lines": [{"n": "Lavado", "p": total}],
         "date": fecha, "time": x.pop("time", "09:00"), "dur": x.pop("dur", 60), "sub": total, "disc": 0, "fee": 0, "total": total, "st": st, "at": 1}
    j.update(x)
    return j


def abrir(b, datos, u, fecha=(2026, 12, 7), ancho=390, plan="nitro"):
    p = abrir_app(b, datos, u, plan, ancho=ancho, antes=reloj(*fecha))
    p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click();go('numeros')}")
    p.wait_for_timeout(300)
    return p


def texto(p, t):
    p.evaluate("t=>NUM.show(t)", t)
    p.evaluate("()=>document.querySelectorAll('#v-numeros .nch[aria-expanded=false]').forEach(x=>x.click())")
    p.wait_for_timeout(80)
    return p.evaluate("t=>document.getElementById('np-'+t).innerText", t).replace(" ", " ").replace(" ", " ")


def malo(p):
    t = p.evaluate("()=>document.getElementById('v-numeros').innerText")
    return [w for w in ("NaN", "Infinity", "undefined", "[object") if w in t]


with Banco() as b:
    # ---------- 1. fijo con la fecha corrida: al día; fijo atrasado: le toca ----------
    datos, u = negocio(type="barberia", clis=[{"id": "c1", "n": "Fijo Pospuesto", "tel": "88880001", "cada": 30, "svc": "", "prox": "2026-12-17", "at": 1},
                                              {"id": "c2", "n": "Fijo Atrasado", "tel": "88880002", "cada": 30, "svc": "", "prox": "", "at": 1}])
    datos["biz/U1/jobs/F1"] = job("F1", "2026-10-18", "Lista", 6000, cli="Fijo Pospuesto", tel="88880001")
    datos["biz/U1/jobs/F2"] = job("F2", "2026-10-28", "Lista", 6000, cli="Fijo Atrasado", tel="88880002")
    p = abrir(b, datos, u)
    r = p.evaluate("""()=>{var c=NUM.ctx(),cr=NUM.cartera(clients(),c),k=function(L){return L.map(function(o){return o.c.cli})};
        return {dia:k(cr.dia),toca:k(cr.toca),riesgo:k(cr.riesgo),agenda:clients().filter(function(x){return x.rdue!=null}).map(function(x){return x.cli})}}""")
    b.ok("Fijo con la fecha corrida al 17 dic: Números lo deja «al día» (como Clientes y la Agenda)", r["dia"] == ["Fijo Pospuesto"] and r["agenda"] == ["Fijo Atrasado"], r)
    b.ok("Fijo atrasado 10 días: «le toca»", r["toca"] == ["Fijo Atrasado"] and not r["riesgo"], r)
    t = texto(p, "res")
    b.ok("Resumen: «1 ya les toca corte» (solo el atrasado)", "1 ya les toca corte" in t, t[t.find("Qué hacer"):][:200])
    t = texto(p, "cli")
    b.ok("Clientes: la cartera aclara que cuenta fijos y no fijos", "fijos o no" in t, t[t.find("Cómo están"):][:200])
    b.ok("Sin errores ni NaN (fijos)", not p.errs and not malo(p), [p.errs[:2], malo(p)])
    p.context.close()

    # ---------- 2. combos: dos carros con el mismo servicio no es «con extra» ----------
    datos, u = negocio(type="lavacar", services=[{"id": "s1", "n": "Lavado", "p": 6000, "d": 45}, {"id": "s2", "n": "Encerado", "p": 9000, "d": 45}])
    L2 = [{"n": "Lavado", "p": 6000}, {"n": "Lavado · Carro 2", "p": 6000}]
    LX = [{"n": "Lavado", "p": 6000}, {"n": "Encerado", "p": 9000}]
    for i, ls in enumerate([L2, L2, LX, LX, [{"n": "Lavado", "p": 6000}]]):
        datos["biz/U1/jobs/K%d" % i] = job("K%d" % i, "2026-12-0%d" % (1 + i), "Lista", sum(x["p"] for x in ls), lines=ls, items=[x["n"] for x in ls])
    p = abrir(b, datos, u)
    t = texto(p, "gan")
    i = t.find("Extras y combos")
    b.ok("Combos: solo las 2 citas con Lavado + Encerado cuentan «con extra» (las de 2 carros no)", i >= 0 and "Ticket con extra\n₡15 000\n2 de 5 citas" in t and "Ticket sin extra\n₡10 000\n3 de 5 citas" in t, t[i:i + 260])
    b.ok("Combos: lo que más se llevan junto es «Encerado + Lavado»", "Encerado + Lavado" in t and "Lavado + Lavado" not in t, t[i:i + 400])
    p.context.close()

    # ---------- 3. palabras del rubro con su género (barbería: «cortes», masculino) ----------
    datos, u = negocio(type="barberia", services=[{"id": "s1", "n": "Corte de cabello", "p": 6000, "d": 30}])
    datos["biz/U1/jobs/D1"] = job("D1", "2026-12-02", "Lista", 6000, tel="88881111", pays=[])
    datos["biz/U1/jobs/D2"] = job("D2", "2026-12-03", "Lista", 6000, tel="88881112", pays=[])
    datos["biz/U1/jobs/P1"] = job("P1", "2026-12-08", "Confirmada", 6000, tel="88881113")
    p = abrir(b, datos, u)
    tg, ta = texto(p, "gan"), texto(p, "age")
    b.ok("Barbería: «Cobrar los 2 pendientes» (no «las»)", "Cobrar los 2 pendientes" in tg, tg[tg.find("Cobros"):][:300])
    b.ok("Barbería: «te digo cuántos cortes los cubren» (no «cuántas cortes»)", "cuántos cortes los cubren" in tg and "cuántas cortes" not in tg, tg[tg.find("Punto"):][:200])
    b.ok("Barbería: «Con unos 15 cortes más…» (no «unas 15 cortes»)", "Con unos 15 cortes más" in ta and "unas 15 cortes" not in ta, ta[ta.find("Cuándo"):][:200])
    b.ok("Barbería: «1 corte por atender» (no «1 cortes»)", "1 corte por atender" in ta, ta[ta.find("Próximos"):][:200])
    p.context.close()
    datos, u = negocio(type="salon")
    datos["biz/U1/jobs/D1"] = job("D1", "2026-12-02", "Lista", 6000, tel="88881111", pays=[])
    p = abrir(b, datos, u)
    tg = texto(p, "gan")
    b.ok("Salón (citas): «Cobrar la pendiente» y «cuántas citas»", "Cobrar la pendiente" in tg and "cuántas citas los cubren" in tg, tg[tg.find("Cobros"):][:300])
    p.context.close()

    # ---------- 4. proyección con domingos cerrados ----------
    hrs = [{"on": False, "a": "08:00", "b": "17:00"}] + [{"on": True, "a": "08:00", "b": "17:00"} for _ in range(6)]
    datos, u = negocio(type="otro", hours=hrs)
    d = datetime.date(2026, 12, 7) - datetime.timedelta(days=56)
    while d < datetime.date(2026, 12, 7):
        if d.weekday() != 6:
            datos["biz/U1/jobs/H" + d.isoformat()] = job("H" + d.isoformat(), d.isoformat(), "Lista", 10000)
        d += datetime.timedelta(days=1)
    datos["biz/U1/jobs/HOY1"] = job("HOY1", "2026-12-07", "Lista", 4000, time="08:00")
    datos["biz/U1/jobs/HOY2"] = job("HOY2", "2026-12-07", "Confirmada", 3000, time="15:00")
    p = abrir(b, datos, u)
    leg = p.evaluate("()=>[...document.querySelectorAll('#goalC .nlg b')].map(x=>+x.textContent.replace(/\\D/g,''))")
    # hecho = 1–5 dic (5 días × 10 000) + 4 000 de hoy; agendado 3 000 de hoy; a tu ritmo: hoy 10 000 − 4 000 − 3 000 = 3 000 + 21 días de lunes a sábado (8–31 dic) × 10 000
    b.ok("Proyección con domingos cerrados: hecho 54 000 + agendado 3 000 + ritmo 213 000 (sin contar domingos ni dos veces lo de hoy)", leg == [54000, 3000, 213000], leg)
    p.context.close()

    # ---------- 5. mapa de calor de un negocio que cierra a medianoche ----------
    hrs = [{"on": True, "a": "06:00", "b": "23:59"} for _ in range(7)]
    datos, u = negocio(type="otro", hours=hrs)
    for k in range(1, 40):
        f = (datetime.date(2026, 12, 7) - datetime.timedelta(days=k)).isoformat()
        datos["biz/U1/jobs/N%d" % k] = job("N%d" % k, f, "Lista", 5000, time="21:00", dur=170)
    p = abrir(b, datos, u)
    t = texto(p, "age")
    i = t.find("Cuándo se llena")
    b.ok("Mapa de calor: la franja de la noche termina «a 12 am» (medianoche), no «12 pm»", "a 12 am" in t[i:] and "a 12 pm" not in t[i:], t[i:i + 400])
    p.context.close()

    # ---------- 6. el 31 contra un mes de 30 días ----------
    datos, u = negocio()
    datos["biz/U1/jobs/A"] = job("A", "2026-12-31", "Lista", 1000)
    datos["biz/U1/jobs/B"] = job("B", "2026-11-30", "Lista", 2000)
    p = abrir(b, datos, u, fecha=(2026, 12, 31))
    nota = p.evaluate("()=>document.getElementById('nCmpN').textContent")
    b.ok("31 de diciembre: «compara del 1 al 31 con todo noviembre»", nota == "El ▲▼ compara del 1 al 31 con todo noviembre.", nota)
    p.context.close()

    # ---------- 7. gastos con monto o fecha rotos; mes que viene en la Agenda ----------
    datos, u = negocio()
    datos["biz/U1/exp/E1"] = {"desc": "Monto roto", "amt": "abc", "date": "2026-12-02", "cat": "Materiales"}
    datos["biz/U1/exp/E2"] = {"desc": "Fecha a medias", "amt": 1500, "date": "2026-12", "cat": "Otros"}
    datos["biz/U1/exp/E3"] = {"amt": 2000, "date": "2026-12-03"}
    datos["biz/U1/jobs/J1"] = job("J1", "2027-01-05", "Confirmada", 8000)
    p = abrir(b, datos, u)
    t = texto(p, "gan")
    b.ok("Gastos con monto o fecha rotos: sin «₡NaN» ni «NaN» (₡0, «Sin fecha», «Gasto»)", not malo(p) and "Sin fecha" in t and "Gasto\n" in t, [malo(p), t[t.find("Gastos"):][:300]])
    p.evaluate("()=>document.getElementById('mN').click()")
    p.wait_for_timeout(150)
    t = texto(p, "age")
    b.ok("Agenda de enero (mes que viene): «En enero tenés … abiertas y … ya agendadas»", "En enero tenés" in t and "ya agendadas" in t and "abriste" not in t, t[:200])
    b.ok("Sin errores ni NaN (datos rotos y mes que viene)", not p.errs and not html_mal(p) and not malo(p), [p.errs[:2], malo(p)])
    p.context.close()

    # ---------- 8. nombres con HTML en todo lo que sale de datos ----------
    X = '<img src=x onerror=alert(1)>"><b>x</b>'
    pros = [{"k": 0, "n": X, "sv": [], "days": []}, {"k": 1, "n": "Ana" + X, "sv": [], "days": []}]
    datos, u = negocio(type="mascotas", home=True, zones=[{"n": X, "fee": 2000}], quien=True, quienAt=1, pros=pros, lanes=2, mods={"insumos": True},
                       ins=[{"id": "i1", "n": X, "q": 1, "u": X, "min": 2}], clis=[{"id": "c1", "n": X, "tel": "88880001", "cada": 30, "svc": X, "at": 1}],
                       services=[{"id": "s1", "n": X, "p": 5000, "d": 30}, {"id": "s2", "n": "Baño", "p": 10000, "d": 60}, {"id": "s3", "n": "Cot" + X, "p": 0, "d": 60}], ref={"on": True, "amt": 1000})
    d, i = datetime.date(2026, 8, 1), 0
    while d < datetime.date(2026, 12, 20):
        i += 1
        st = "No vino" if i % 9 == 0 else "Lista" if d < datetime.date(2026, 12, 7) else "Confirmada"
        datos["biz/U1/jobs/J%d" % i] = {"id": "J%d" % i, "cli": X if i % 2 else "Otro " + X, "tel": "8888000%d" % (i % 3), "items": [X, "Baño"], "lines": [{"n": X, "p": 5000}, {"n": "Baño", "p": 10000}],
                                        "date": d.isoformat(), "time": "%02d:00" % (8 + i % 8), "dur": 90, "total": 15000 if i % 5 else 0, "st": st, "how": X if i % 3 else "", "zone": X, "web": i % 2 == 0,
                                        "at": int(datetime.datetime(d.year, d.month, d.day, 3).timestamp() * 1000) - 86400000, "wk": i % 2, "who": "x", "wkAt": 1,
                                        "pays": [{"m": X, "a": 15000, "at": int(datetime.datetime(d.year, d.month, d.day, 17).timestamp() * 1000)}] if st == "Lista" else []}
        d += datetime.timedelta(days=1)
    datos["biz/U1/exp/E1"] = {"desc": X, "amt": 5000, "date": "2026-12-01", "cat": X}
    datos["biz/U1/jobs/V1"] = {"id": "V1", "cli": "Viejo " + X, "tel": "88887766", "items": ["Baño"], "lines": [{"n": "Baño", "p": 10000}], "date": "2026-09-01", "time": "09:00",
                               "dur": 60, "total": 10000, "st": "Lista", "at": 1}  # le toca volver: abre la hoja «Ya les toca»
    for ancho in (390, 1440):
        p = abrir(b, datos, u, ancho=ancho)
        mal = []
        for t in ("res", "age", "cli", "rsv", "gan"):
            texto(p, t)
            r = p.evaluate("()=>[document.querySelectorAll('#v-numeros img').length,[...document.querySelectorAll('#v-numeros b')].filter(x=>x.textContent==='x').length]")
            if r != [0, 0]:
                mal.append((t, r))
        vis = p.evaluate("()=>document.getElementById('v-numeros').innerText.indexOf('<img src=x')>=0")
        for a in ("cartera", "hoy-como"):
            p.evaluate("a=>{var t=a==='cartera'?'cli':'rsv';NUM.show(t);document.querySelectorAll('#v-numeros .nch[aria-expanded=false]').forEach(x=>x.click());var b=document.querySelector('#v-numeros [data-act='+a+']');if(b)b.click()}", a)
            p.wait_for_timeout(450)
            r = p.evaluate("()=>[document.querySelectorAll('#shC img').length,[...document.querySelectorAll('#shC b')].filter(x=>x.textContent==='x').length,(document.getElementById('shC')||{}).innerText.indexOf('<img src=x')>=0]")
            if r != [0, 0, True]:
                mal.append((a, r))
            p.evaluate("()=>closeSheet()")
            p.wait_for_timeout(350)
        b.ok("HTML en nombres a %d px: se ve como texto en las 5 pestañas y en las hojas, nada se ejecuta" % ancho, not mal and vis and not p.evaluate("()=>window.__ALERTS||[]"), mal)
        b.ok("…sin errores de JS ni HTML roto (%d px)" % ancho, not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]])
        p.context.close()

    # ---------- 9. «Nuevos y los que vuelven»: nunca contra un mes en 0 (el primer mes de historia son todos nuevos) ----------
    datos, u = negocio(type="barberia")
    def vis(k, f, c):
        datos["biz/U1/jobs/" + k] = job(k, f, "Lista", 6000, cli="Cli " + c, tel="8877%04d" % (ord(c) * 7))
    for c in "ABCDE":
        vis("jul" + c, "2026-07-10", c)            # julio: todos nuevos
    for c in "AB":
        vis("ago" + c, "2026-08-10", c)            # agosto: 2 vuelven
    vis("agoF", "2026-08-11", "F")
    for c in "ABCF":
        vis("nov" + c, "2026-11-10", c)            # noviembre: 4 vuelven
    vis("novG", "2026-11-11", "G")
    vis("dicH", "2026-12-02", "H")
    p = abrir(b, datos, u)
    t = texto(p, "cli")
    i = t.find("Nuevos y los que vuelven")
    b.ok("Nuevos y los que vuelven: compara noviembre contra agosto (primer mes con gente que vuelve), no contra julio en 0",
         "4 en noviembre contra 2 en agosto" in t and "contra 0 en" not in t, t[i:i + 300])
    p.context.close()
    datos, u = negocio(type="barberia")
    for c in "ABC":
        vis("oct" + c, "2026-10-10", c)
    for c in "AB":
        vis("nov" + c, "2026-11-10", c)
    p = abrir(b, datos, u)
    t = texto(p, "cli")
    i = t.find("Nuevos y los que vuelven")
    b.ok("…con solo 2 meses de datos sale la gráfica pero no la frase (no hay base razonable)", i >= 0 and "gente que ya te conoce" not in t, t[i:i + 300])
    p.context.close()

    # ---------- 10. recordatorios: etiquetas cortas que no se parten feo ----------
    datos, u = negocio(type="barberia")
    for k in range(4):
        f = "2026-12-0%d" % (1 + k)
        datos["biz/U1/jobs/R%d" % k] = job("R%d" % k, f, "Lista", 6000, web=True, waR=1, waC=1, waRd=f, waA="no" if k == 0 else "si", tel="8866%04d" % k)
    p = abrir(b, datos, u, ancho=1440)
    t = texto(p, "rsv")
    b.ok("Recordatorios: «Confirmaron» y «Dijeron que no pueden» (sin «Tocaron «No puedo ir»»)", "Confirmaron\n3 de 4" in t and "Dijeron que no pueden\n1 de 4" in t and "Tocaron" not in t, t[t.find("Recordatorios"):][:300])
    p.context.close()
