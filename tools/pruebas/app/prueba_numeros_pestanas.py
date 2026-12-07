"""Números por pestañas (7 dic 2026): Resumen · Agenda · Clientes · Reservas · Ganancia (app/numeros.js).

Con el reloj congelado el lunes 7 dic 2026 a mediodía (hora de Costa Rica), así los números se calculan a mano aquí:
- las pestañas cambian (clic y flechas del teclado), se recuerdan al cambiar de mes y al salir y volver a Números;
- no se perdió nada de lo de antes (ids, cifras, meta editable, gastos, ¿cómo te conocieron?, referidos, servicios estrella);
- comparación pareja: el mes en curso compara del 1 al 7 contra el 1 al 7 del mes pasado (antes: contra el mes completo),
  y un mes pasado, completo contra completo; con el texto que lo dice;
- proyección: no sale sin historia; con historia da exactamente hecho + agendado + ritmo, y el día en que se pasa la meta;
- meta sugerida = mes pasado + 10 % redondeado, y se acepta con un toque;
- por tipo de negocio: barbería con equipo ve «Por barbero» y NUNCA zonas; lavacar a domicilio ve zonas y vehículos;
  taller ve «Por cotizar» y dice «trabajos»; «otro» solo lo común y dice «citas»;
- celular: tarjetas secundarias cerradas (aria-expanded) y se abren al tocar; compu: todas abiertas;
- negocio vacío y datos viejos: sin errores, sin NaN/Infinity/undefined; 360 px sin desbordes; Resumen corto en el celular
  y en una pantalla en la compu."""
import datetime, os, re, sys, time, zlib
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, html_mal, VIGIA
from numeros_muestra import muestra

HOY = datetime.date(2026, 12, 7)
T0 = int(datetime.datetime(2026, 12, 7, 18, 0, tzinfo=datetime.timezone.utc).timestamp() * 1000)  # 12:00 en Costa Rica
RELOJ = """(function(){var F=%d,_D=Date;function D(a,b,c,d,e,f,g){var n=arguments.length,x=n===0?new _D(F):n===1?new _D(a):new _D(a,b,c===undefined?1:c,d||0,e||0,f||0,g||0);if(!(this instanceof D))return x.toString();return x}
D.prototype=_D.prototype;D.now=function(){return F};D.UTC=_D.UTC;D.parse=_D.parse;window.Date=D})();""" % T0


def num(t):
    return int(re.sub(r"[^\d-]", "", t) or 0)


def job(i, fecha, st, total, **x):
    j = {"id": i, "cli": "Cliente " + i, "tel": "8%07d" % (zlib.crc32(i.encode()) % 9999999), "items": ["Lavado básico"], "lines": [{"n": "Lavado básico", "p": total}],
         "date": fecha, "time": x.pop("time", "09:00"), "dur": x.pop("dur", 60), "sub": total, "disc": 0, "fee": 0, "total": total, "st": st, "at": 1}
    j.update(x)
    return j


def abrir(b, datos, usuario, ancho=390, plan="nitro", alto=844):
    p = abrir_app(b, datos, usuario, plan, ancho=ancho, antes=RELOJ)
    p.set_viewport_size({"width": ancho, "height": alto})
    p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click();go('numeros')}")
    p.wait_for_timeout(300)
    return p


def stats(p):
    return p.evaluate("()=>{var o={};document.querySelectorAll('#stats .stat').forEach(s=>{o[s.querySelector('span').textContent]=[s.querySelector('b').textContent,(s.querySelector('em')||{}).textContent||'']});return o}")


def tab(p, t):
    p.evaluate("t=>NUM.show(t)", t)
    p.wait_for_timeout(150)


def claves(p, t):
    return p.evaluate("t=>[...document.querySelectorAll('#np-'+t+' .ncd[data-k]')].filter(e=>!e.hidden).map(e=>e.dataset.k)", t)


def malo(p):
    t = p.evaluate("()=>document.getElementById('v-numeros').innerText")
    return [w for w in ("NaN", "Infinity", "undefined", "null", "[object") if w in t]


with Banco() as b:
    # ---------- 1. comparación pareja, meta sugerida, proyección sin historia ----------
    datos, usuario = negocio()
    for i, (f, t) in enumerate([("2026-12-02", 10000), ("2026-12-05", 20000), ("2026-12-07", 5000), ("2026-11-03", 8000), ("2026-11-06", 12000),
                                ("2026-11-07", 5000), ("2026-11-15", 50000), ("2026-10-10", 60000)]):
        datos["biz/U1/jobs/L%d" % i] = job("L%d" % i, f, "Lista", t)
    datos["biz/U1/jobs/C1"] = job("C1", "2026-12-20", "Confirmada", 7000)
    datos["biz/U1/jobs/N1"] = job("N1", "2026-12-03", "No vino", 9000)
    for i, (f, a) in enumerate([("2026-12-01", 4000), ("2026-11-02", 5000), ("2026-11-20", 30000)]):
        datos["biz/U1/exp/E%d" % i] = {"desc": "Gasto %d" % i, "amt": a, "date": f, "cat": "Materiales", "at": 1}
    p = abrir(b, datos, usuario)
    s = stats(p)
    b.ok("Resumen: las 8 cifras de siempre siguen en #stats", all(k in s for k in ("Ganancia del mes", "Ingresos", "Gastos", "Citas atendidas", "Ticket promedio", "Clientes nuevos", "Por cobrar (agendado)", "No llegaron")), list(s))
    b.ok("Cifras del mes: ingresos 35 000, gastos 4 000, ganancia 31 000, 3 citas, por cobrar 7 000, 1 no llegó",
         [num(s["Ingresos"][0]), num(s["Gastos"][0]), num(s["Ganancia del mes"][0]), num(s["Citas atendidas"][0]), num(s["Por cobrar (agendado)"][0]), num(s["No llegaron"][0])] == [35000, 4000, 31000, 3, 7000, 1], s)
    b.ok("Comparación pareja: ingresos ▲ 40 % (35 000 del 1 al 7 contra 25 000 del 1 al 7 de nov; antes daba ▼ 53 % contra el mes completo)", s["Ingresos"][1] == "▲ 40 %", s["Ingresos"])
    b.ok("Comparación pareja: gastos ▼ 20 % (4 000 contra 5 000) y en verde (gastar menos es bueno)", s["Gastos"][1] == "▼ 20 %" and p.evaluate("()=>[...document.querySelectorAll('#stats .stat')].find(x=>x.textContent.indexOf('Gastos')===0).querySelector('em').className") == "up", s["Gastos"])
    b.ok("Comparación pareja: ganancia ▲ 55 % (31 000 contra 20 000) y citas «= igual» (3 contra 3)", s["Ganancia del mes"][1] == "▲ 55 %" and s["Citas atendidas"][1] == "= igual", [s["Ganancia del mes"], s["Citas atendidas"]])
    nota = p.evaluate("()=>document.getElementById('nCmpN').textContent")
    b.ok("El texto dice qué se compara: «del 1 al 7 con los mismos días de noviembre»", nota == "El ▲▼ compara del 1 al 7 con los mismos días de noviembre.", nota)
    g = p.evaluate("()=>document.getElementById('goalC').innerText").replace("\u202f", " ").replace("\u00a0", " ")
    b.ok("Sin historia suficiente no hay proyección (y lo dice)", "A este ritmo" not in g and "4 semanas" in g, g)
    b.ok("Meta sugerida: noviembre (75 000) + 10 % = 82 500 → ₡85 000", "85 000" in g and "noviembre + 10" in g and p.evaluate("()=>document.querySelector('[data-act=metaok]').dataset.v") == "85000", g)
    p.evaluate("()=>document.querySelector('[data-act=metaok]').click()"); p.wait_for_timeout(500)
    b.ok("Aceptar la meta sugerida la guarda en el negocio (goal 85000)", p.evaluate("()=>window.__DB['biz/U1'].goal") == 85000)
    g = p.evaluate("()=>document.getElementById('goalC').innerText")
    b.ok("Con meta: dice cuánto falta y por día, y se puede cambiar", "Te faltan ₡50 000" in g.replace(" ", " ").replace(" ", " ") and "Cambiar meta" in g, g)
    p.evaluate("()=>{document.querySelector('[data-act=meta]').click()}"); p.wait_for_timeout(100)
    vis = p.evaluate("()=>!document.getElementById('gEd').hidden&&document.querySelector('[data-act=meta]').getAttribute('aria-expanded')")
    p.evaluate("()=>{var i=document.getElementById('goalIn');i.value='120000';document.getElementById('gSv').click()}"); p.wait_for_timeout(500)
    b.ok("Editar la meta (abre con aria-expanded, se guarda 120 000) y quitarla", vis == "true" and p.evaluate("()=>window.__DB['biz/U1'].goal") == 120000, vis)
    p.evaluate("()=>{document.querySelector('[data-act=meta]').click();document.querySelector('[data-act=metano]').click()}"); p.wait_for_timeout(500)
    b.ok("…«Quitar meta» la deja en 0", p.evaluate("()=>window.__DB['biz/U1'].goal") == 0)
    # mes pasado: completo contra completo
    p.evaluate("()=>document.getElementById('mP').click()"); p.wait_for_timeout(200)
    s = stats(p)
    nota = p.evaluate("()=>document.getElementById('nCmpN').textContent")
    b.ok("Noviembre (pasado): completo contra completo de octubre: ingresos 75 000 ▲ 25 %", num(s["Ingresos"][0]) == 75000 and s["Ingresos"][1] == "▲ 25 %" and nota == "El ▲▼ compara todo noviembre con todo octubre.", [s["Ingresos"], nota])
    b.ok("Mes pasado: no sale «Qué hacer hoy» (es del mes en curso)", p.evaluate("()=>document.getElementById('nHoy').hidden"))
    p.evaluate("()=>{document.getElementById('mN').click();document.getElementById('mN').click()}"); p.wait_for_timeout(200)
    s = stats(p)
    b.ok("Enero (mes que viene): sin ▲▼ y lo dice", all(v[1] == "" for v in s.values()) and "todavía no hay nada que comparar" in p.evaluate("()=>document.getElementById('nCmpN').textContent"), s)
    p.evaluate("()=>document.getElementById('mP').click()"); p.wait_for_timeout(200)

    # ---------- 2. pestañas: clic, teclado, se recuerdan; nada de lo viejo se perdió ----------
    ids = p.evaluate("()=>['mP','mN','mT','goalC','stats','bars','top','srcs','refcard','refb','exps','addExp'].filter(i=>!document.getElementById(i))")
    b.ok("Siguen todos los ids de antes (mP, mN, mT, goalC, stats, bars, top, srcs, refcard, refb, exps, addExp)", not ids, ids)
    tl = p.evaluate("()=>{var t=document.getElementById('nTabs');return [t.getAttribute('role'),[...t.querySelectorAll('[role=tab]')].map(x=>x.textContent+':'+x.getAttribute('aria-selected')+':'+x.tabIndex)]}")
    b.ok("Pestañas con role=tablist y aria-selected (Resumen elegida)", tl[0] == "tablist" and tl[1] == ["Resumen:true:0", "Agenda:false:-1", "Clientes:false:-1", "Reservas:false:-1", "Ganancia:false:-1"], tl)
    p.evaluate("()=>document.getElementById('nt-gan').click()"); p.wait_for_timeout(150)
    r = p.evaluate("()=>[document.getElementById('np-gan').hidden,document.getElementById('np-res').hidden,document.getElementById('nt-gan').getAttribute('aria-selected'),document.getElementById('np-gan').getAttribute('aria-labelledby')]")
    b.ok("Tocar «Ganancia» muestra su panel y esconde Resumen", r == [False, True, "true", "nt-gan"], r)
    p.evaluate("()=>document.getElementById('nt-gan').focus()"); p.keyboard.press("ArrowRight"); p.wait_for_timeout(150)
    b.ok("Flecha → desde Ganancia vuelve a Resumen (y lo enfoca)", p.evaluate("()=>NUM.tab==='res'&&document.activeElement.id==='nt-res'"))
    p.keyboard.press("ArrowLeft"); p.wait_for_timeout(100); p.keyboard.press("ArrowLeft"); p.wait_for_timeout(100)
    b.ok("Flecha ← dos veces: Reservas", p.evaluate("()=>NUM.tab") == "rsv")
    t = p.evaluate("()=>[document.getElementById('srcs').innerText,!document.getElementById('refcard').hidden]")
    b.ok("Reservas: «¿Cómo te conocieron?» sigue (sin datos, su aviso) y Referidos sale escondido si no se usan", "Cómo nos conoció" in t[0] and t[1] is False, t)
    p.evaluate("()=>{document.querySelector('[data-go]')}")
    tab(p, "res")
    p.evaluate("()=>document.querySelector('#nMini [data-go=cli]').click()"); p.wait_for_timeout(200)
    b.ok("«Ver más ›» de Clientes abre la pestaña Clientes", p.evaluate("()=>NUM.tab==='cli'&&!document.getElementById('np-cli').hidden"))
    p.evaluate("()=>document.getElementById('mP').click()"); p.wait_for_timeout(150)
    b.ok("Cambiar de mes mantiene la pestaña", p.evaluate("()=>NUM.tab==='cli'&&document.getElementById('mT').textContent==='noviembre 2026'"))
    p.evaluate("()=>{go('agenda');go('numeros')}"); p.wait_for_timeout(150)
    b.ok("Salir a la Agenda y volver: sigue en Clientes (se recuerda en la sesión)", p.evaluate("()=>NUM.tab==='cli'&&sessionStorage.getItem('citaly_num_tab')==='cli'"))
    b.ok("Sin errores de JS, HTML roto ni NaN", not p.errs and not html_mal(p) and not malo(p), [p.errs[:2], html_mal(p)[:1], malo(p)])
    p.context.close()

    # ---------- 3. proyección exacta y día en que se pasa la meta ----------
    datos, usuario = negocio(hours=[{"on": True, "a": "08:00", "b": "17:00"} for _ in range(7)], goal=300000)
    d = HOY - datetime.timedelta(days=56)
    while d < HOY:
        datos["biz/U1/jobs/H" + d.isoformat()] = job("H" + d.isoformat(), d.isoformat(), "Lista", 10000)
        d += datetime.timedelta(days=1)
    datos["biz/U1/jobs/A1"] = job("A1", "2026-12-10", "Confirmada", 4000)
    datos["biz/U1/jobs/A2"] = job("A2", "2026-12-12", "Por confirmar", 15000)
    p = abrir(b, datos, usuario)
    g = p.evaluate("()=>document.getElementById('goalC').innerText").replace(" ", " ").replace(" ", " ")
    leg = p.evaluate("()=>[...document.querySelectorAll('#goalC .nlg b')].map(x=>x.textContent)")
    b.ok("Proyección: hecho 60 000 + agendado 19 000 + ritmo 236 000 = ₡315 000", "₡315 000" in g and [num(x) for x in leg] == [60000, 19000, 236000], [g[:120], leg])
    b.ok("…y pasa la meta de ₡300 000 cerca del día 30", "cerca del día 30" in g, g)
    b.ok("La barra de la proyección tiene texto para lectores de pantalla", "Ya hecho ₡60" in (p.evaluate("()=>document.querySelector('#goalC .nbar').getAttribute('aria-label')") or "").replace(" ", " "))
    p.context.close()

    # ---------- 4. por tipo de negocio ----------
    def rubro(nombre, tipo, extra, jobs_extra, plan="nitro"):
        dd, uu = negocio(type=tipo, **extra)
        for k, v in jobs_extra.items():
            dd["biz/U1/jobs/" + k] = v
        q = abrir(b, dd, uu, plan=plan)
        r = {"txt": ""}
        for t in ("res", "age", "cli", "rsv", "gan"):
            tab(q, t)
            r[t] = claves(q, t)
            r["txt"] += q.evaluate("()=>document.getElementById('v-numeros').innerText") + "\n"
        tab(q, "res")
        r["stats"] = list(stats(q))
        r["errs"] = q.errs[:2] + [x["mal"] for x in html_mal(q)[:1]] + malo(q)
        q.context.close()
        return r

    pros = [{"k": 0, "n": "Josué", "sv": [], "days": []}, {"k": 1, "n": "Randall", "sv": [], "days": []}, {"k": 2, "n": "Kevin", "sv": [], "days": []}]
    jb = {}
    for i in range(9):
        jb["B%d" % i] = job("B%d" % i, "2026-12-0%d" % (1 + i % 6), "Lista", 6000, wk=i % 3, who=pros[i % 3]["n"], wkAt=1, zone="Heredia", time="%02d:00" % (9 + i % 6))
    r = rubro("barbería", "barberia", dict(quien=True, quienAt=1, pros=pros, lanes=3, home=True, zones=[{"n": "Heredia", "fee": 2000}],
                                           services=[{"id": "s1", "n": "Corte de cabello", "p": 6000, "d": 30}, {"id": "s2", "n": "Barba", "p": 4000, "d": 20}]), jb)
    b.ok("Barbería con equipo: ve «Por barbero» primero en Ganancia", r["gan"][:1] == ["persona"] and "Por barbero" in r["txt"], r["gan"])
    b.ok("Barbería: NUNCA ve zonas ni vehículos (aunque tenga domicilio y citas con zona)", "zonas" not in r["gan"] and "veh" not in r["gan"], r["gan"])
    b.ok("Barbería: habla de «cortes» (Cortes atendidos)", "Cortes atendidos" in r["stats"] and "Citas atendidas" not in r["stats"], r["stats"])
    b.ok("Barbería: sin errores ni NaN", not r["errs"], r["errs"])

    jl = {}
    for i in range(6):
        jl["W%d" % i] = job("W%d" % i, "2026-12-0%d" % (1 + i), "Lista", 12000 + 2000 * (i % 2), zone=["Heredia", "Grecia"][i % 2], fee=2000 * (i % 2), veh=["SUV", "Sedán o hatchback"][i % 2])
    r = rubro("lavacar", "lavacar", dict(home=True, zones=[{"n": "Heredia", "fee": 0}, {"n": "Grecia", "fee": 2000}], mods={"vehiculo": True}, veh=[{"n": "Sedán o hatchback", "x": 0}, {"n": "SUV", "x": 3000}]), jl)
    b.ok("Lavacar a domicilio con zonas: ve «Zonas» y «Por tipo de vehículo»", "zonas" in r["gan"] and "veh" in r["gan"], r["gan"])
    b.ok("Lavacar: no ve «Por cotizar» ni «Por persona» (no tiene equipo)", "cotiza" not in r["gan"] and "persona" not in r["gan"], r["gan"])
    b.ok("Lavacar: sin errores ni NaN", not r["errs"], r["errs"])

    jt = {"T1": job("T1", "2026-12-02", "Lista", 45000, items=["Reparación general"], lines=[{"n": "Reparación general", "p": 0}]),
          "T2": job("T2", "2026-12-09", "Confirmada", 0, items=["Reparación general"], lines=[{"n": "Reparación general", "p": 0}]),
          "T3": job("T3", "2026-12-03", "Lista", 25000, items=["Cambio de aceite"], lines=[{"n": "Cambio de aceite", "p": 25000}])}
    r = rubro("taller", "taller", dict(services=[{"id": "s1", "n": "Cambio de aceite", "p": 25000, "d": 60}, {"id": "s2", "n": "Reparación general", "p": 0, "d": 180}]), jt)
    b.ok("Taller: ve «Por cotizar» primero (1 sin precio, 1 cotizado este mes)", r["gan"][:1] == ["cotiza"] and "Sin precio todavía\n1" in r["txt"] and "Cotizados en diciembre\n1" in r["txt"], [r["gan"], r["txt"][r["txt"].find("Por cotizar"):][:160]])
    b.ok("Taller: habla de «trabajos» (Trabajos hechos) y no ve zonas", "Trabajos hechos" in r["stats"] and "zonas" not in r["gan"], r["stats"])
    b.ok("Taller: sin errores ni NaN", not r["errs"], r["errs"])

    r = rubro("otro", "otro", dict(home=False), {"O1": job("O1", "2026-12-02", "Lista", 10000), "O2": job("O2", "2026-12-04", "Lista", 10000, items=["Cita", "Extra"], lines=[{"n": "Cita", "p": 6000}, {"n": "Extra", "p": 4000}])})
    b.ok("«Otro»: solo lo común (sin persona, zonas, vehículos ni cotizar) y dice «Citas atendidas»", not set(r["gan"]) & {"persona", "zonas", "veh", "cotiza", "mat"} and "Citas atendidas" in r["stats"], [r["gan"], r["stats"]])
    r = rubro("tipo que ya no existe", "barberia-vieja", {}, {"V1": job("V1", "2026-12-02", "Lista", 10000)})
    b.ok("Un tipo desconocido cae en lo común sin errores", "Citas atendidas" in r["stats"] and not r["errs"], [r["stats"], r["errs"]])
    r = rubro("uñas", "unas", {}, {"U1": job("U1", "2026-09-02", "Lista", 10000, cli="Ana", tel="88880001"), "U2": job("U2", "2026-10-02", "Lista", 10000, cli="Ana", tel="88880001")})
    b.ok("Uñas: «ya les toca retoque» con su palabra", "ya les toca retoque" in r["txt"], r["txt"][:300])

    # ---------- 5. celular: tarjetas cerradas; compu: abiertas ----------
    datos, usuario = muestra("lavacar", HOY)
    datos["biz/U1"]["ins"] = []  # sin el aviso de insumos arriba, para medir el largo del Resumen
    p = abrir(b, datos, usuario)
    alto = p.evaluate("()=>document.documentElement.scrollHeight")
    b.ok("Celular 390 px: el Resumen mide %.2f pantallas de 844 px (meta ~1,6; tope 1,7)" % (alto / 844.0), alto / 844.0 <= 1.7, alto)
    est = {}
    for t in ("age", "cli", "rsv", "gan"):
        tab(p, t)
        est[t] = p.evaluate("t=>[...document.querySelectorAll('#np-'+t+' .ncd')].filter(e=>!e.hidden).map(e=>{var bt=e.querySelector('.nch'),bd=e.querySelector('.ncb');return [e.dataset.k,e.classList.contains('nmain'),bt?bt.getAttribute('aria-expanded'):'-',bd?bd.hidden:null]})", t)
    ok = all(x[0][1] and x[0][3] is False for x in est.values()) and all(c[2] == "false" and c[3] is True for x in est.values() for c in x[1:])
    b.ok("Celular: en cada pestaña la primera tarjeta abierta y las demás cerradas (aria-expanded=false)", ok, est)
    tab(p, "gan")
    p.evaluate("()=>document.querySelector('#np-gan .ncd[data-k=bars] .nch').click()"); p.wait_for_timeout(100)
    r = p.evaluate("()=>{var c=document.querySelector('#np-gan .ncd[data-k=bars]');return [c.querySelector('.nch').getAttribute('aria-expanded'),c.querySelector('.ncb').hidden,c.querySelectorAll('#bars i').length]}")
    b.ok("Tocar el título abre la tarjeta (Ingresos por día: 31 barritas)", r == ["true", False, 31], r)
    p.evaluate("()=>{NUM.render()}"); p.wait_for_timeout(100)
    b.ok("…y sigue abierta si llegan datos nuevos", p.evaluate("()=>document.querySelector('#np-gan .ncd[data-k=bars] .nch').getAttribute('aria-expanded')") == "true")
    p.wait_for_timeout(400)  # que termine el giro de la flechita de la tarjeta que se abrió
    anima = p.evaluate("()=>{NUM.render();return document.getAnimations().filter(a=>a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('#v-numeros')).map(a=>a.animationName||a.transitionProperty)}")
    b.ok("Volver a dibujar Números no re-anima nada", not anima, anima)
    b.ok("Celular con datos de muestra: sin errores ni NaN", not p.errs and not html_mal(p) and not malo(p), [p.errs[:2], malo(p)])
    p.context.close()
    p = abrir(b, datos, usuario, ancho=1440, alto=900)
    alto = p.evaluate("()=>document.documentElement.scrollHeight")
    b.ok("Compu 1440×900: el Resumen cabe en una pantalla (%d px)" % alto, alto <= 930, alto)
    col = p.evaluate("()=>getComputedStyle(document.getElementById('np-res')).gridTemplateColumns.split(' ').length")
    b.ok("Compu: el Resumen va en 3 columnas", col == 3, col)
    cerr = {}
    for t in ("age", "cli", "rsv", "gan"):
        tab(p, t)
        cerr[t] = p.evaluate("t=>[...document.querySelectorAll('#np-'+t+' .ncd')].filter(e=>!e.hidden&&e.querySelector('.ncb').hidden).map(e=>e.dataset.k)", t)
    b.ok("Compu: todas las tarjetas abiertas", not any(cerr.values()), cerr)
    cols = p.evaluate("()=>getComputedStyle(document.querySelector('#np-gan .ngr')).columnCount")
    b.ok("Compu: Ganancia en columnas", cols in ("3", "2"), cols)
    b.ok("Compu: sin errores ni NaN", not p.errs and not html_mal(p) and not malo(p), [p.errs[:2], malo(p)])
    p.context.close()

    # ---------- 6. negocio vacío, datos viejos y 360 px ----------
    for nombre, (datos, usuario) in (("vacío", negocio()), ("vacío sin horario", negocio(hours=None, services=[]))):
        for ancho in (360, 1280):
            p = abrir(b, datos, usuario, ancho=ancho)
            mal = []
            for t in ("res", "age", "cli", "rsv", "gan"):
                tab(p, t)
                w = p.evaluate("()=>[document.documentElement.scrollWidth,innerWidth]")
                if w[0] > w[1]:
                    mal.append((t, w))
            b.ok("Negocio %s a %d px: las 5 pestañas sin errores, sin NaN y sin desbordes" % (nombre, ancho), not mal and not p.errs and not html_mal(p) and not malo(p), [mal, p.errs[:2], malo(p), html_mal(p)[:1]])
            p.context.close()
    VIEJO = {"name": "Lavacar Viejo", "slug": "viejo", "type": "lavacar", "wa": "88887777", "color": "#2f8cff", "goal": "abc", "hours": [{"on": True}, {}, {"on": True, "a": "08:00"}],
             "services": [{"n": "Lavado", "p": "8000", "d": "60"}, {"n": "Pulido sin precio"}], "clis": [{"n": "Cliente suelto"}, {"id": "c1", "n": "Fijo", "cada": "30"}], "cierre": None, "brk": {"a": "x"}}
    datos = {"biz/U1": VIEJO, "pub/viejo": {"biz": "U1", "name": "Lavacar Viejo"},
             "biz/U1/jobs/J1": {"cli": "Sin datos", "date": "2026-12-08", "time": "10:00"},
             "biz/U1/jobs/J2": {"cli": "Vieja lista", "tel": "88880000", "date": "2026-11-17", "time": "08:00", "st": "Lista", "total": "9000", "items": ["Lavado"]},
             "biz/U1/jobs/J3": {"id": "J3", "cli": "Sin hora", "date": "2026-12-02"},
             "biz/U1/jobs/J4": {"cli": "Fecha rota", "date": "ayer", "st": "Lista", "total": 5000},
             "biz/U1/jobs/J5": {"cli": "Pagos raros", "date": "2026-12-01", "time": "9:5x", "st": "Lista", "total": None, "pays": [{"a": "x"}], "lines": [{"n": None}], "dur": "mucho", "at": "hoy"},
             "biz/U1/exp/E1": {"desc": "Algo", "amt": "1500"}, "biz/U1/exp/E2": {"desc": "Sin monto", "date": "2026-12-01"}}
    for ancho in (360, 1280):
        p = abrir(b, datos, {"uid": "U1", "email": "viejo@prueba.test"}, ancho=ancho, plan="prueba")
        mal = []
        for t in ("res", "age", "cli", "rsv", "gan"):
            n0 = len(p.errs)
            tab(p, t)
            if p.errs[n0:]:
                mal.append((t, p.errs[n0:][:1]))
        b.ok("Datos viejos o rotos a %d px: las 5 pestañas sin errores ni NaN" % ancho, not mal and not p.errs and not html_mal(p) and not malo(p), [mal, p.errs[:2], malo(p)])
        p.context.close()
    # 360 px con datos de verdad y nombres largos
    datos, usuario = muestra("barberia", HOY)
    datos["biz/U1"]["name"] = "Barbería y Estética Masculina Los Hermanos Rodríguez de Alajuela"
    datos["biz/U1"]["pros"][0]["n"] = "Josué Fernando de los Ángeles"
    p = abrir(b, datos, usuario, ancho=360)
    mal = []
    for t in ("res", "age", "cli", "rsv", "gan"):
        tab(p, t)
        p.evaluate("()=>document.querySelectorAll('#v-numeros .nch[aria-expanded=false]').forEach(x=>x.click())")
        p.wait_for_timeout(100)
        w = p.evaluate("""()=>{var o=[document.documentElement.scrollWidth,innerWidth];var t=[...document.querySelectorAll('#nTabs [role=tab]')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent);
            var c=[...document.querySelectorAll('#v-numeros .card,#v-numeros .nhero,#v-numeros .nmi')].filter(x=>x.offsetParent&&x.scrollWidth>x.clientWidth+1).map(x=>x.dataset.k||x.className);return [o,t,c]}""")
        if w[0][0] > w[0][1] or w[1] or w[2]:
            mal.append((t, w))
    b.ok("360 px con todas las tarjetas abiertas: nada se sale de lado y las 5 pestañas se leen enteras", not mal, mal)
    b.ok("360 px: sin errores de JS", not p.errs, p.errs[:2])
    malc = [m for m in p.consola if "Failed to load resource" not in m and "net::" not in m]
    b.ok("Sin errores en la consola (fuera de las fuentes que el banco no deja bajar)", not malc, malc[:3])
    p.context.close()
