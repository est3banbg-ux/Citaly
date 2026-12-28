"""Admin nuevo · Plata → Pronóstico (28 nov 2026).
Para cada negocio en prueba: probabilidad de que pague, plan más probable y plata esperada, con las señales de su
cuenta (servicios, logo, fotos, link compartido, avisos) y de su actividad durante la prueba (citas por su link, citas a
mano, días de uso). El cálculo se ajusta solo con las pruebas que ya terminaron (pagó / no pagó).
Reglas que se revisan aquí: no escribe NADA en Firestore, no lee nada hasta que se toca «Calcular», lo leído queda
guardado en el aparato, los números de arriba son la suma de las filas, y los precios son los vigentes."""
import json, re
from ayuda import Banco, nuevo, datos, errores, ts, T0, DIA, H_REG, H_PROPIO, LOGO1

FETCH = """window.__FOTOS={"barberia-el-legado":2,"salon-quieto":0};
window.fetch=function(u){var m=/documents\\/pub\\/([^\\/?]+)\\/fotos/.exec(String(u));if(!m)return Promise.reject(new Error("bloqueado"));
  var k=decodeURIComponent(m[1]);if(!(k in window.__FOTOS))return Promise.resolve({ok:false,json:function(){return Promise.resolve({})}});
  var n=window.__FOTOS[k],docs=[];for(var i=0;i<n;i++)docs.push({name:"f"+i,fields:{i:{integerValue:String(i)}}});docs.push({name:"s0_equipo"},{name:"s1_equipo"});/* las dos últimas: fotos del equipo de Citaly Studio, que no son trabajos */return Promise.resolve({ok:true,json:function(){return Promise.resolve({documents:docs})}})};"""
SVC_BARB = [{"id": "s1", "n": "Corte clásico", "p": 7000, "d": 30, "ic": "img:tijeras"}, {"id": "s2", "n": "Barba", "p": 4000, "d": 30, "ic": "img:navaja"}]


def sub_trial(nombre, hasta):
    return {"name": nombre, "email": "x@ejemplo.test", "plan": "trial", "status": "trial", "total": 0, "demo": False, "until": ts(hasta)}


def caso():
    d = datos()
    def neg(i, biz, sub):
        d["biz/" + i] = biz; d["subs/" + i] = sub
        d["pub/" + biz["slug"]] = {"biz": i, "name": biz["name"], "services": biz.get("services", [])}
    # activa: servicios propios, logo, compartió su link, avisos, domicilio (Turbo), 5 reservas por su link y 2 a mano en 4 días distintos
    neg("t_act", {"name": "Barbería El Legado", "slug": "barberia-el-legado", "type": "barberia", "wa": "88001111", "email": "legado@ejemplo.test", "self": True, "owner": "Carlos Vega",
                  "created": ts(-5), "hours": H_PROPIO, "services": SVC_BARB, "logo": LOGO1, "home": True, "zones": [{"n": "Heredia", "fee": 0}], "src": "meta-barberia",
                  "tagline": "Cortes sin fila en Heredia", "blurb": "Reservá tu campo.", "web": {"estilo": "glass"}, "onb": {"cuenta": True, "hor": True, "svc": True, "look": True, "share": True},
                  "clis": [{"n": "A"}, {"n": "B"}, {"n": "C"}]}, sub_trial("Barbería El Legado", 2))
    for n in range(5):
        d["biz/t_act/jobs/w%d" % n] = {"id": "w%d" % n, "cli": "Cliente %d" % n, "web": True, "st": "Lista" if n < 2 else "Confirmada", "total": 7000, "date": "2030-01-01", "time": "09:00", "at": T0 - (4 - n % 3) * DIA + n * 1000}
    for n in range(2):
        d["biz/t_act/jobs/a%d" % n] = {"id": "a%d" % n, "cli": "Mano %d" % n, "web": False, "st": "Confirmada", "total": 4000, "date": "2030-01-02", "time": "10:00", "at": T0 - DIA + n * 1000}
    d["biz/t_act/jobs/viejo"] = {"id": "viejo", "cli": "Fuera", "web": True, "st": "Lista", "total": 99000, "date": "2020-01-01", "time": "09:00", "at": T0 - 60 * DIA}   # antes de registrarse: no cuenta
    d["biz/t_act/push/p1"] = {"t": "tok", "d": "Android", "at": T0 - 3600000}
    # quieta: se registró hace 5 días, todo de fábrica, sin movimiento
    import re
    from ayuda import CFG
    neg("t_dead", {"name": "Salón Quieto", "slug": "salon-quieto", "type": "salon", "wa": "88002222", "email": "quieto@ejemplo.test", "self": True, "owner": "Ana",
                   "created": ts(-5), "hours": H_REG, "onb": {"cuenta": True}, "web": {"estilo": "glass"}, "tagline": "", "blurb": "",
                   "services": [{"id": "s1", "n": "Corte y secado", "p": 10000, "d": 60, "ic": "img:secador"}, {"id": "s2", "n": "Tinte", "p": 25000, "d": 120, "ic": "img:tinte"},
                                {"id": "s3", "n": "Peinado", "p": 12000, "d": 60, "ic": "img:peine"}, {"id": "s4", "n": "Tratamiento capilar", "p": 15000, "d": 60, "ic": "img:crema"}]},
        sub_trial("Salón Quieto", 2))
    # con HTML en el nombre
    neg("t_xss", {"name": "<img src=x onerror=window.__XSS=1>Peludos", "slug": "peludos-x", "type": "mascotas", "wa": "88003333", "email": "p@ejemplo.test", "self": True,
                  "created": ts(-1), "hours": H_REG, "services": [{"id": "s1", "n": "Baño", "p": 9000, "d": 60, "ic": "img:tina_mascota"}], "src": "<b id=zz>meta</b>", "onb": {"cuenta": True}},
        sub_trial("Peludos", 6))
    # tres pruebas perdidas (vencieron hace 20 días sin pagar): entran a la historia como «no pagó»
    for n in range(3):
        neg("t_perd%d" % n, {"name": "Perdida %d" % n, "slug": "perdida-%d" % n, "type": "lavacar", "wa": "8800444%d" % n, "email": "l%d@ejemplo.test" % n, "self": True,
                             "created": ts(-27), "hours": H_REG, "services": [], "onb": {"cuenta": True}}, sub_trial("Perdida %d" % n, -20))
    # ya paga, se registró sola y su semana de prueba ya terminó: entra a la historia como «pagó». Hoy tiene logo, link compartido,
    # domicilio y clientes, pero nadie guardó cómo estaba en su prueba: eso no se le cuenta (pudo ponerlo después de pagar)
    neg("t_pago", {"name": "Spa Ya Paga", "slug": "spa-ya-paga", "type": "spa", "wa": "88005551", "email": "spa@ejemplo.test", "self": True, "created": ts(-20), "hours": H_PROPIO,
                   "services": [{"id": "s1", "n": "Masaje relajante", "p": 22000, "d": 60, "ic": "img:loto"}], "logo": LOGO1, "home": True, "onb": {"cuenta": True, "hor": True, "svc": True, "share": True},
                   "tagline": "Calma de verdad", "clis": [{"n": "A"}, {"n": "B"}, {"n": "C"}, {"n": "D"}]},
        {"name": "Spa Ya Paga", "email": "spa@ejemplo.test", "plan": "mensual", "tier": "arranque", "status": "active", "price": 500, "months": 1, "total": 0, "demo": False, "until": ts(17)})
    d["biz/t_pago/jobs/w0"] = {"id": "w0", "cli": "X", "web": True, "st": "Lista", "total": 22000, "date": "2030-01-01", "time": "09:00", "at": T0 - 18 * DIA}
    # pagó a media prueba (se registró hace 3 días): no entra a la historia hasta que termine su semana
    neg("t_pagoT", {"name": "Uñas Pagó Temprano", "slug": "unas-pago-temprano", "type": "unas", "wa": "88005552", "email": "u@ejemplo.test", "self": True, "created": ts(-3), "hours": H_PROPIO,
                    "services": [{"id": "s1", "n": "Manicure", "p": 9000, "d": 60, "ic": "img:esmalte"}], "onb": {"cuenta": True, "svc": True}},
        {"name": "Uñas Pagó Temprano", "email": "u@ejemplo.test", "plan": "mensual", "tier": "arranque", "status": "active", "price": 500, "months": 1, "total": 0, "demo": False, "until": ts(27)})
    # prueba sin fecha de fin guardada (documento viejo o a medio guardar): cuenta 7 días desde que se registró
    neg("t_sinu", {"name": "Tatuajes Sin Fecha", "slug": "tatuajes-sin-fecha", "type": "tatuajes", "wa": "88005553", "email": "t@ejemplo.test", "self": True, "created": ts(-2), "hours": H_REG,
                   "services": [{"id": "s1", "n": "Tatuaje pequeño", "p": 25000, "d": 60, "ic": "img:maquina_tatuar"}], "onb": {"cuenta": True}},
        {"name": "Tatuajes Sin Fecha", "email": "t@ejemplo.test", "plan": "trial", "status": "trial", "total": 0, "demo": False})
    return d


M = "()=>{var m=PRON.modelo();return {open:m.open.map(r=>({id:r.id,g:r.g,p:r.p,t:r.pl,dia:r.t,e1:r.e1,eF:r.eF,band:r.band,top:r.top,S:r.S,x:r.x,up:r.up,upB:r.upB,si:r.why.si,no:r.why.no})),tot:m.tot,hist:m.hist,conf:m.conf,m:m.m,sh:m.sh,ori:m.ori,rub:m.rub,pal:m.pal.map(p=>({k:p.k,c:p.c,g:p.g})),cal:m.cal}}"

with Banco() as b:
    p = nuevo(b, caso(), hash_="plata/pronostico", espera=2200, antes=FETCH)
    b.ok("Plata tiene la pestaña Pronóstico y queda seleccionada", p.evaluate("()=>{var a=document.querySelector('#plTabs a[data-s=pronostico]');return !!a&&a.getAttribute('aria-selected')==='true'&&!document.getElementById('pron').hidden&&document.getElementById('t-cob').hidden}"))
    b.ok("Antes de calcular: explica qué hace y ofrece «Calcular pronóstico», sin filas", "Calcular pronóstico" in p.inner_text("#pron") and p.locator("#pron .p-row").count() == 0, p.inner_text("#pron")[:120])
    b.ok("Abrir la pestaña no guarda nada en el aparato todavía", p.evaluate("()=>localStorage.getItem('cz_adm_pron')") is None)
    p.click('#pron [data-p="calc"]'); p.wait_for_timeout(1500)
    b.ok("Calcular no escribe NADA en Firestore", p.evaluate("()=>window.__WRITES.length") == 0, p.evaluate("()=>window.__WRITES.slice(0,3)"))
    b.ok("Sin errores de JS", not errores(p), errores(p)[:2])
    r = p.evaluate(M); R = {x["id"]: x for x in r["open"]}
    ids = sorted(R)
    b.ok("Entran las pruebas abiertas y la vencida reciente; fuera pagados, demo, pausado, modelo viejo y sin plan", ids == ["b_nuevo", "b_tend", "b_tvenc", "t_act", "t_dead", "t_sinu", "t_xss"], ids)
    b.ok("Historia: solo registros propios con la semana terminada (3 perdidas, 1 vencida que cuenta menos y 1 que pagó)", r["hist"]["n"] == 5 and r["hist"]["pay"] == 1 and abs(r["hist"]["ef"] - 4.65) < 1e-9 and r["conf"] == "baja", r["hist"])
    todos = {x["id"]: x for x in p.evaluate("()=>PRON.modelo().all.map(r=>({id:r.id,g:r.g,t:r.t,x:r.x,self:!!r.b.self,fin:r.win.end<=Date.now()}))")}
    b.ok("Los que ya pagan pero los creaste vos (no se registraron solos) no entran a la historia", all(todos[i]["g"] == "pago" and not todos[i]["self"] for i in ("b_full", "b_paga", "b_late")))
    b.ok("El que pagó a media prueba no entra a la historia hasta que termine su semana", todos["t_pagoT"]["g"] == "pago" and not todos["t_pagoT"]["fin"])
    xp = todos["t_pago"]["x"]
    b.ok("Al que ya paga no se le cuenta el perfil de hoy (logo, link, clientes, domicilio): pudo ponerlo después de pagar", todos["t_pago"]["fin"] and not xp["logo"] and not xp["share"] and xp["clis"] == 0 and xp["nT"] == 0 and xp["fot"] is None and xp["push"] is None and xp["web"] == 1, xp)
    b.ok("Una prueba sin fecha de fin guardada cuenta 7 días desde el registro (no se da por perdida)", R["t_sinu"]["g"] == "prueba" and R["t_sinu"]["dia"] == 2, [R["t_sinu"]["g"], R["t_sinu"]["dia"]])
    b.ok("Cada prueba abierta sabe por qué día va (1 a 7)", R["t_act"]["dia"] == 5 and R["b_nuevo"]["dia"] == 1 and R["b_tvenc"]["dia"] == 7, [R["t_act"]["dia"], R["b_nuevo"]["dia"], R["b_tvenc"]["dia"]])
    a = R["t_act"]["x"]
    b.ok("Negocio activo: 5 reservas por su link, 2 a mano, 4 días con movimiento, avisos, 2 fotos; la cita de antes de registrarse no cuenta", a["web"] == 5 and a["app"] == 2 and a["days"] == 4 and a["push"] == 1 and a["fot"] == 2 and a["rev"] == 5 * 7000 + 2 * 4000, a)
    b.ok("Negocio activo: detecta que usa una función de Turbo (domicilio) y nada de Nitro", a["nT"] == 1 and a["nN"] == 0 and a["prem"] == ["servicio a domicilio"], [a["nT"], a["nN"], a["prem"]])
    dq = R["t_dead"]["x"]
    b.ok("Negocio quieto: servicios de fábrica, sin logo, sin fotos, sin citas y marcado sin movimiento", not dq["svc"] and not dq["logo"] and dq["fot"] == 0 and dq["web"] == 0 and dq["dead"] and dq["push"] == 0, dq)
    b.ok("Orden lógico: activo > a medias > quieto", R["t_act"]["p"] > R["b_tend"]["p"] > R["t_dead"]["p"], [R["t_act"]["p"], R["b_tend"]["p"], R["t_dead"]["p"]])
    b.ok("El activo queda en banda alta y el quieto en baja", R["t_act"]["band"] == "alta" and R["t_dead"]["band"] == "baja", [R["t_act"]["p"], R["t_dead"]["p"]])
    b.ok("Todas las probabilidades entre 0 y 1 y los planes suman 100 %", all(0 < x["p"] < 1 and abs(sum(x["t"].values()) - 1) < 1e-9 for x in r["open"]))
    b.ok("La prueba vencida se cuenta a un tercio (nunca pasa de 35 %)", R["b_tvenc"]["g"] == "vencida" and R["b_tvenc"]["p"] <= 0.35)
    b.ok("Usar funciones de Turbo sube la probabilidad de Turbo frente a un negocio que no las usa", R["t_act"]["t"]["turbo"] > R["t_dead"]["t"]["turbo"] and R["t_dead"]["top"] == "arranque", [R["t_act"]["t"], R["t_dead"]["t"]])
    tot = r["tot"]
    b.ok("Los totales son la suma de las filas", abs(tot["e1"] - sum(x["e1"] for x in r["open"])) < 1e-6 and abs(tot["eF"] - sum(x["eF"] for x in r["open"])) < 1e-6 and abs(tot["pay"] - sum(x["p"] for x in r["open"])) < 1e-9 and tot["n"] == 7)
    b.ok("El primer cobro esperado usa la promo de Arranque (₡500) y el mensual el precio normal", all(x["e1"] < x["eF"] for x in r["open"]) and abs(R["t_dead"]["e1"] - R["t_dead"]["p"] * (R["t_dead"]["t"]["arranque"] * 500 + R["t_dead"]["t"]["turbo"] * 9900 + R["t_dead"]["t"]["nitro"] * 19900)) < 1e-6)
    b.ok("«Si hace X» siempre sube la probabilidad", all(u["p"] > x["p"] for x in r["open"] for u in x["up"]) and all(x["upB"] >= max([u["p"] for u in x["up"]] or [0]) for x in r["open"]))
    b.ok("Al activo no se le pide lo que ya hizo; al quieto sí se le pide servicios, logo, fotos, link y avisos", [u["k"] for u in R["t_act"]["up"]] == [] and sorted(u["k"] for u in R["t_dead"]["up"]) == ["fot", "logo", "push", "share", "svc", "txt"], [R["t_act"]["up"], [u["k"] for u in R["t_dead"]["up"]]])
    # pantalla
    txt = p.inner_text("#pron")
    b.ok("Arriba: primer cobro esperado, rango, cuántos pagarían e ingreso fijo proyectado", all(s in txt for s in ("Se espera cobrar de las pruebas", "Rango probable", "Pagarían", "Cuando se les acabe la promo", "Ingreso fijo")), txt[:260])
    b.ok("Dice qué tan confiable es y con cuántas pruebas se ajustó", "Confianza baja" in txt and "5 pruebas que ya terminaron" in txt and "ha pagado 1" in txt and "3 días o menos" in txt, txt[260:620])
    b.ok("Secciones: cuándo entra la plata, qué plan pagarían, dónde ganar más, negocio por negocio y de dónde vienen", all(s.lower() in txt.lower() for s in ("Cuándo entraría la plata", "Qué plan pagarían", "Dónde ganar más", "Negocio por negocio", "por rubro", "por origen")))
    filas = p.evaluate("()=>[...document.querySelectorAll('#pron .p-row')].map(e=>({n:e.querySelector('.t').textContent,pct:e.querySelector('.p-pct').textContent,t:e.innerText}))")
    b.ok("Una fila por negocio, la más probable primero", len(filas) == 7 and filas[0]["n"] == "Barbería El Legado", [f["n"] for f in filas])
    b.ok("La fila del activo dice por qué (reservas por su link) y cuánto se espera", "5 reservas por su link" in filas[0]["t"] and "Se espera" in filas[0]["t"] and "Si paga" in filas[0]["t"], filas[0]["t"][:300])
    quieta = [f for f in filas if f["n"] == "Salón Quieto"][0]
    b.ok("La fila del quieto dice qué le falta y cuánto subiría", "Sin movimiento" in quieta["t"] and "→" in quieta["t"], quieta["t"][:300])
    b.ok("Un nombre o un origen con HTML sale como texto", p.evaluate("()=>!window.__XSS&&!document.getElementById('zz')&&!document.querySelector('#pron img')") and any("<img" in f["n"] for f in filas))
    b.ok("Origen: el negocio que llegó por el anuncio sale con su etiqueta", any(o["k"] == "meta-barberia" and o["n"] == 1 for o in r["ori"]) and any(o["k"].startswith("Sin dato") for o in r["ori"]), r["ori"])
    b.ok("Nada se sale de la pantalla del celular", not p.evaluate("()=>document.documentElement.scrollWidth>innerWidth+1"))
    # filtros y palancas
    p.click('#pF [data-f="baja"]'); p.wait_for_timeout(200)
    b.ok("Filtro «Baja» deja solo las de probabilidad baja que no están vencidas", p.locator("#pron .p-row").count() == sum(1 for x in r["open"] if x["band"] == "baja" and x["g"] != "vencida"))
    p.click('#pF [data-f="vencida"]'); p.wait_for_timeout(200)
    b.ok("Filtro «Vencidas» deja la prueba vencida", p.evaluate("()=>[...document.querySelectorAll('#pron .p-row .t')].map(e=>e.textContent)") == ["Barbería Corte Fino"])
    p.click('#pron [data-p="pal"][data-k="logo"]'); p.wait_for_timeout(200)
    sin_logo = sorted(x["id"] for x in r["open"] if any(u["k"] == "logo" for u in x["up"]))
    b.ok("Tocar una palanca («Subir su logo») filtra a los que les falta", p.locator("#pron .p-row").count() == len(sin_logo) and "Falta: subir su logo" in p.inner_text("#pF"), [p.locator("#pron .p-row").count(), sin_logo])
    p.click('#pF [data-f="todos"]'); p.wait_for_timeout(200)
    p.select_option("#pOrd", "d"); p.wait_for_timeout(200)
    orden = p.evaluate("()=>[...document.querySelectorAll('#pron .p-row .t')].map(e=>e.textContent)")
    b.ok("Ordenar por «Vence primero» pone arriba la que ya venció y luego las que vencen en 2 días", orden[0] == "Barbería Corte Fino" and set(orden[1:4]) == {"Barbería El Legado", "Salón Quieto", "Refri y Aire Pura"}, orden)
    p.select_option("#pOrd", "p"); p.wait_for_timeout(200)
    # mensajes
    p.evaluate("()=>{window.__COPIADO.length=0}")
    p.click('#pron .p-row >> nth=0 >> [data-p="cp"]'); p.wait_for_timeout(200)
    msg = (p.evaluate("()=>window.__COPIADO") or [""])[-1]
    b.ok("Mensaje para el activo: lo saluda por su nombre, menciona sus 5 reservas y el precio vigente (₡500 el primer mes, desde el 5 dic 2026)", "Carlos" in msg and "5 reservas" in msg and "500" in msg and "el primer mes" in msg and "Mi plan" in msg, msg)
    b.ok("El mensaje no trae precios del modelo viejo", not any(s in msg for s in ("150.000", "250.000", "30.000", "instalación")))
    p.evaluate("()=>{window.__COPIADO.length=0;var r=[...document.querySelectorAll('#pron .p-row')].find(e=>e.querySelector('.t').textContent==='Salón Quieto');r.querySelector('[data-p=cp]').click()}"); p.wait_for_timeout(200)
    msg2 = (p.evaluate("()=>window.__COPIADO") or [""])[-1]
    b.ok("Mensaje para el quieto: le ofrece dejarle listos los servicios, sin costo", "servicios de ejemplo" in msg2 and "sin costo" in msg2 and "termina en 2 días" in msg2, msg2)
    todos = p.evaluate("()=>PRON.modelo().open.map(r=>PRON._.mensaje(r)).join(' | ')")
    b.ok("Ningún mensaje promete plazos («hoy») ni usa precios o nombres del modelo viejo", not any(x in todos for x in ("lista hoy", "150.000", "250.000", "30.000", "Citali ", "instalación")), todos[:300])
    tope = p.evaluate("()=>{var m=PRON.modelo();return {cap:m.cap,conf:m.conf,max:Math.max.apply(null,m.open.map(r=>r.p)),up:Math.max.apply(null,m.open.map(r=>Math.max(r.upB,...r.up.map(u=>u.p),0))),sube:m.open.every(r=>r.up.every(u=>u.p>r.p))}}")
    b.ok("Con poca historia ninguna probabilidad pasa de 50 % (ni las de «si sube su logo…»)", tope["conf"] == "baja" and tope["cap"] == 0.5 and tope["max"] <= 0.5 + 1e-9 and tope["up"] <= 0.5 + 1e-9, tope)
    b.ok("Con confianza baja la pantalla dice que los porcentajes son una suposición, no un dato de Citaly", "suposición razonable" in p.inner_text("#pron"))
    b.ok("«Si hace tal cosa: X → Y» solo sale cuando de verdad sube", tope["sube"] and all(re.search(r"(\d+) % → (\d+) %", t) is None or int(re.search(r"(\d+) % → (\d+) %", t).group(2)) > int(re.search(r"(\d+) % → (\d+) %", t).group(1)) for t in p.evaluate("()=>[...document.querySelectorAll('#pron .p-up')].map(e=>e.textContent)")), tope)
    p.evaluate("()=>{window.__OPENED.length=0;document.querySelector('#pron .p-row [data-p=wa]').click()}"); p.wait_for_timeout(200)
    b.ok("«Escribirle» abre WhatsApp con el número del negocio y el mensaje", any("50688001111" in u and "text=" in u for u in p.evaluate("()=>window.__OPENED")), p.evaluate("()=>window.__OPENED"))
    p.click('#pron [data-p="como"]'); p.wait_for_timeout(200)
    b.ok("«Cómo se calcula» lo explica en una hoja y dice que es una estimación", "estimación" in p.inner_text(".shOv") and "reservas por su link" in p.inner_text(".shOv"))
    p.keyboard.press("Escape"); p.wait_for_timeout(100)
    # guardado en el aparato: resumen por negocio, sin datos de clientes
    cache = json.loads(p.evaluate("()=>localStorage.getItem('cz_adm_pron')"))
    b.ok("Lo leído queda guardado en el aparato, solo números por negocio (ningún nombre de cliente)", "t_act" in cache["acts"] and "Cliente" not in json.dumps(cache) and "Mano" not in json.dumps(cache) and cache["acts"]["t_act"]["web"] == 5, list(cache["acts"])[:4])
    b.ok("Las pruebas que ya terminaron quedan marcadas para no volver a leerlas", cache["acts"]["t_perd0"]["fin"] is True and cache["acts"]["t_act"]["fin"] is False)
    # Hoy y ficha
    p.evaluate("()=>{location.hash='#hoy'}"); p.wait_for_timeout(400)
    b.ok("«Hoy» muestra el pronóstico con enlace a la pestaña", p.locator("#hoyPlata .p-hoy").count() == 1 and "Pronóstico de 7 pruebas" in p.inner_text("#hoyPlata"), p.inner_text("#hoyPlata")[-120:])
    p.evaluate("()=>{location.hash='#negocio/t_act'}"); p.wait_for_timeout(900)
    b.ok("La ficha del negocio muestra su pronóstico", p.locator("#fPron").count() == 1 and "de que pague" in p.inner_text("#fPron"), p.inner_text("#fPlan")[-160:])
    p.evaluate("()=>{location.hash='#negocio/b_full'}"); p.wait_for_timeout(900)
    b.ok("La ficha de un negocio que ya paga no muestra pronóstico", p.locator("#fPron").count() == 0)
    b.ok("Nada de todo esto escribió en Firestore ni dio errores", p.evaluate("()=>window.__WRITES.length") == 0 and not errores(p), [p.evaluate("()=>window.__WRITES.slice(0,2)"), errores(p)[:2]])
    # al recargar se ve lo guardado sin volver a leer
    p.evaluate("()=>{location.hash='#plata/pronostico'}"); p.reload(); p.wait_for_timeout(2000)
    b.ok("Al recargar se ve el pronóstico guardado (dice hace cuánto se calculó) y ofrece «Actualizar»", p.locator("#pron .p-row").count() == 7 and "Calculado" in p.inner_text("#pron") and "Actualizar" in p.inner_text("#pron"))

    # el cálculo se ajusta con la historia
    aj = p.evaluate("""()=>{var f=PRON._.ajustar,P=PRON._.PRIOR,l=x=>Math.log(x/(1-x)),s=z=>1/(1+Math.exp(-z));
      var nada=f([],0),mal=[],bien=[],mix=[];for(var i=0;i<40;i++){mal.push({S:1,y:0});bien.push({S:1,y:i%2});mix.push({S:i<20?4:0,y:i<20?1:0})}
      return {prior:[s(nada.a),nada.b],b0:P.b,act:s(l(P.base)+P.b*(3.5-P.S0)),mal:s(f(mal,1).a),bien:s(f(bien,1).a),pend:f(mix,2).b,pocas:s(f([{S:1,y:1}],1).a)}}""")
    b.ok("Sin historia arranca en 8 % para la cuenta promedio", abs(aj["prior"][0] - 0.08) < 1e-9 and abs(aj["prior"][1] - aj["b0"]) < 1e-9, aj["prior"])
    b.ok("…y una cuenta ya activada (unos 3,5 puntos) sale en unas 3 veces la promedio, no más", 0.2 < aj["act"] < 0.28, aj["act"])
    b.ok("Si 40 pruebas terminan sin pagar, la base baja; si paga la mitad, sube mucho", aj["mal"] < 0.03 and aj["bien"] > 0.35, [aj["mal"], aj["bien"]])
    b.ok("Con una sola prueba pagada casi no se mueve (no se confía en un dato)", 0.08 < aj["pocas"] < 0.2, aj["pocas"])
    b.ok("Si los de puntaje alto pagan y los de bajo no, el puntaje pasa a pesar más", aj["pend"] > 0.7, aj["pend"])
    mono = p.evaluate("""()=>{var _=PRON._,x={svc:false,hor:false,logo:false,fot:0,txt:false,share:false,push:0,web:0,app:0,days:0,done:0,clis:0,nT:0,nN:0,dead:false},S0=_.puntaje(x),out=[];
      [["svc",true],["logo",true],["fot",3],["share",true],["push",1],["web",1],["web",3],["web",8],["app",4],["days",3]].forEach(function(c){var y=Object.assign({},x);y[c[0]]=c[1];out.push(_.puntaje(y)>S0)});
      var d=Object.assign({},x,{dead:true});out.push(_.puntaje(d)<S0);return out}""")
    b.ok("Cada señal buena sube el puntaje y «sin movimiento» lo baja", all(mono), mono)

    # ---- lo que pidió la revisión de Opus (28 nov) ----
    # 1) la historia recuerda el perfil que el negocio tenía EN SU PRUEBA
    pf = p.evaluate("()=>JSON.parse(localStorage.getItem('cz_adm_pron')).acts.t_act.pf")
    b.ok("Al leer una prueba abierta se guarda una copia de su perfil (logo, link, servicios, funciones de Turbo)", pf and pf["logo"] and pf["share"] and pf["svc"] and pf["nT"] == 1 and pf["clis"] == 3, pf)
    snap = p.evaluate("""()=>{var acts=JSON.parse(localStorage.getItem('cz_adm_pron')).acts,B0=BIZ.t_act,S0=SUBS.t_act,now=Date.now();
      BIZ.t_act=Object.assign({},B0,{logo:"",home:false,clis:[],onb:{cuenta:true},created:{toMillis:function(){return now-9*864e5}}});
      SUBS.t_act={plan:"mensual",tier:"turbo",status:"active",until:{toMillis:function(){return now+20*864e5}}};
      var r=PRON.modelo(now,acts).all.filter(function(q){return q.id==="t_act"})[0],o={g:r.g,logo:r.x.logo,share:r.x.share,clis:r.x.clis,nT:r.x.nT,h:PRON.modelo(now,acts).hist};
      BIZ.t_act=B0;SUBS.t_act=S0;return o}""")
    b.ok("Cuando ese negocio paga, la historia usa la copia de su prueba, no el perfil de hoy", snap["g"] == "pago" and snap["logo"] and snap["share"] and snap["clis"] == 3 and snap["nT"] == 1 and snap["h"]["pay"] == 2, snap)
    ciego = p.evaluate("""()=>{var M=PRON.modelo(),r=M.all.filter(function(q){return q.id==="t_pago"})[0],per=M.all.filter(function(q){return q.id==="t_perd0"})[0];
      return {ciego:r.x.ciego,perdCiego:!!per.x.ciego,medio:M.perfMedio,S:r.S}}""")
    b.ok("Al pago sin copia se le supone el perfil promedio de los demás (no cero); a una perdida sin copia se le deja el suyo", ciego["ciego"] is True and ciego["perdCiego"] is False and ciego["medio"] >= 0, ciego)
    medio = p.evaluate("""()=>{var acts=JSON.parse(localStorage.getItem('cz_adm_pron')).acts,now=Date.now(),B0=BIZ,S0=SUBS,B=Object.assign({},BIZ),S=Object.assign({},SUBS),i,f=function(){return PRON.modelo(now,acts)};
      var a=f().m.Sm;                       /* historia de hoy: 3 perdidas vacías, 1 vencida, 1 pago sin copia */
      for(i=0;i<3;i++){B["h"+i]={name:"Con copia "+i,slug:"con-copia-"+i,type:"spa",self:true,created:{toMillis:function(){return now-30*864e5}},hours:[],services:[]};
        S["h"+i]={plan:"trial",status:"trial",until:{toMillis:function(){return now-23*864e5}}};
        acts["h"+i]={web:0,app:0,done:0,days:0,rev:0,last:0,push:1,fot:2,fin:true,z:now-23*864e5,at:now,dw:[0,0,0,0,0,0,0],da:[0,0,0,0,0,0,0],dd:[0,0,0,0,0,0,0],pf:{svc:true,hor:true,logo:true,txt:true,share:true,clis:5,nT:1,nN:0,L:[]}}}
      BIZ=B;SUBS=S;var M=f(),o={antes:a,despues:M.m.Sm,medio:M.perfMedio,W:PRON._.W};BIZ=B0;SUBS=S0;return o}""")
    Wm = medio["W"]; lleno = Wm["logo"] + Wm["fot"] + Wm["txt"] + Wm["share"] + Wm["push"] + Wm["clis"] + Wm["prem"]
    b.ok("Ese perfil promedio sale de la historia que sí tiene copia (aquí 3 perdidas con el perfil completo + 4 vacías)", abs(medio["medio"] - 3 * lleno / 7) < 1e-9, [medio["medio"], 3 * lleno / 7])
    pausa = p.evaluate("""()=>{var c=JSON.parse(localStorage.getItem('cz_adm_pron'));Object.keys(c.acts).forEach(function(k){c.acts[k].at=0});PRON._.st.cache=c;var S0=SUBS.t_act;
      SUBS.t_act=Object.assign({},S0,{status:"suspended"});
      return PRON.calcular().then(function(){var n=JSON.parse(localStorage.getItem('cz_adm_pron')).acts,o={pf:!!(n.t_act&&n.t_act.pf&&n.t_act.pf.logo),fuera:!PRON.modelo().open.some(function(q){return q.id==="t_act"})};SUBS.t_act=S0;
        Object.keys(n).forEach(function(k){n[k].at=0});PRON._.st.cache={v:c.v,at:Date.now(),acts:n};return PRON.calcular().then(function(){o.vuelve=PRON.modelo().open.some(function(q){return q.id==="t_act"});o.pf2=!!JSON.parse(localStorage.getItem('cz_adm_pron')).acts.t_act.pf;return o})})}""")
    b.ok("Un negocio pausado sale del pronóstico pero conserva la copia de su perfil, y al reactivarlo vuelve", pausa["pf"] and pausa["fuera"] and pausa["vuelve"] and pausa["pf2"], pausa)
    # 2) registros nuevos no le suben el número a los demás
    drift = p.evaluate("""()=>{var acts=JSON.parse(localStorage.getItem('cz_adm_pron')).acts,now=Date.now(),B0=BIZ,S0=SUBS,p0=PRON.modelo(now,acts).open.filter(function(q){return q.id==="t_act"})[0].p,i;
      var B=Object.assign({},BIZ),S=Object.assign({},SUBS);
      for(i=0;i<30;i++){B["z"+i]={name:"Nuevo "+i,slug:"nuevo-"+i,type:"lavacar",self:true,created:{toMillis:function(){return now-864e5/2}},hours:[],services:[],onb:{cuenta:true}};
        S["z"+i]={plan:"trial",status:"trial",until:{toMillis:function(){return now+6*864e5}}};acts["z"+i]={web:0,app:0,done:0,days:0,rev:0,last:0,push:0,fot:0,fin:false,z:now,at:now,dw:[0,0,0,0,0,0,0],da:[0,0,0,0,0,0,0],dd:[0,0,0,0,0,0,0]}}
      BIZ=B;SUBS=S;var p1=PRON.modelo(now,acts).open.filter(function(q){return q.id==="t_act"})[0].p;BIZ=B0;SUBS=S0;return [p0,p1]}""")
    b.ok("Que se registren 30 negocios nuevos y vacíos no le cambia la probabilidad a los que ya estaban", abs(drift[0] - drift[1]) < 1e-12, drift)
    # 3) una prueba que va por el día 2 se compara con las demás en su día 2
    at = p.evaluate("""()=>{var A=PRON._.actAt,w={a:0,z:3*864e5,end:7*864e5},act={web:6,app:2,done:1,days:3,last:0,dw:[0,2,0,0,4,0,0],da:[1,0,0,0,0,1,0],dd:[0,1,0,0,0,0,0]};
      return [A(act,w,1),A(act,w,2),A(act,w,5),A(act,w,7),A({web:6,app:2,days:3,done:1,last:0},w,2),A({dw:[0,0,0,0,0,0,0],da:[0,0,0,0,0,0,0]},w,4),A({dw:[1,0,0,0,0,0,0],da:[0,0,0,0,0,0,0]},w,4),A({dw:[0,1,0,0,0,0,0],da:[0,0,0,0,0,0,0]},w,4)]}""")
    b.ok("Actividad hasta el día 1, 2 y 5: solo cuenta lo de esos días", [at[0]["web"], at[0]["app"], at[0]["days"]] == [0, 1, 1] and [at[1]["web"], at[1]["app"], at[1]["days"], at[1]["done"]] == [2, 1, 2, 1] and [at[2]["web"], at[2]["app"], at[2]["days"]] == [6, 1, 3], at[:3])
    b.ok("Con la semana completa (o sin conteos por día) usa los totales", at[3]["web"] == 6 and at[3]["app"] == 2 and at[4]["web"] == 6, at[3:5])
    b.ok("«Sin movimiento»: al día 4 sin nada o con la última cita en el día 1; no si la tuvo en el día 2", at[5]["dead"] and at[6]["dead"] and not at[7]["dead"], at[5:])
    anc = p.evaluate("()=>{var A=PRON._.ancla,P=PRON._.PRIOR,H=[];for(var i=0;i<10;i++)H.push({S:3,y:0});return [A([],7),A([],1),A([{S:3,y:1}],7),A(H,7),A(H,2),P.S0]}")
    b.ok("Cuenta promedio: sin historia es el punto de partida (menor a media prueba); con 5 o más pruebas, el promedio de la historia", anc[0] == anc[5] and anc[1] < anc[0] and anc[0] < anc[2] < 3 and anc[3] == 3 and anc[4] == 3, anc)
    # 4) pesos: una vencida reciente cuenta menos que una perdida, y 3 que pagan no disparan la base si su tanda no pagó
    pes = p.evaluate("""()=>{var _=PRON._,f=function(R){var m=_.ajustar(R,1);return 1/(1+Math.exp(-m.a))},P=[{S:1,y:1},{S:1,y:1},{S:1,y:1}],V=[],L=[],i;
      for(i=0;i<20;i++){V.push({S:1,y:0,w:.65});L.push({S:1,y:0})}return [f(P),f(P.concat(V)),f(P.concat(L)),f([{S:1,y:0,w:0}])]}""")
    b.ok("3 que pagan solos suben mucho la base; con las 20 de su tanda que no pagaron queda cerca de lo real (3 de 23)", pes[0] > 0.25 and 0.08 < pes[2] < pes[1] < 0.2 and abs(pes[3] - 0.08) < 1e-6, pes)
    # 5) datos raros no tumban la pestaña
    raro = p.evaluate("""()=>{var _=PRON._,w={a:Date.now()-2*864e5,z:Date.now(),end:Date.now()+5*864e5},out=[];
      [{type:"barberia",self:true,hours:{lun:{on:true}},services:{a:{n:"x"}},team:"x",clis:{a:1},ins:"x",web:{videos:{},reviews:"x"}},{},{type:"nada",web:null,hours:null,services:null,onb:null},{type:"salon",services:[null,{n:""},7],hours:[null,1]}]
        .forEach(function(b){try{var x=_.senales("x",b,null,w,"prueba",2),S=_.puntaje(x);_.perfil(b,0);_.nivel(b,0);out.push(isFinite(S))}catch(e){out.push(String(e))}});
      out.push(_.grupo({created:"ayer"},{plan:"trial",status:"trial"},Date.now()));out.push(_.grupo({created:{toMillis:function(){return Date.now()-864e5}}},{plan:"trial",status:"trial",until:"mañana"},Date.now()));
      out.push(_.grupo({created:{toMillis:function(){return Date.now()-30*864e5}}},{plan:"trial",status:"trial"},Date.now()));return out}""")
    b.ok("Horario, servicios, equipo o clientes con forma rara no dan error", raro[:4] == [True, True, True, True], raro[:4])
    b.ok("Registro sin fecha válida queda fuera; prueba sin fecha de fin usa 7 días desde el registro (abierta o perdida según toque)", raro[4] is None and raro[5] == "prueba" and raro[6] == "perdida", raro[4:])
    # 6) no se vuelve a leer lo que se leyó hace menos de 15 minutos
    antes = p.evaluate("()=>JSON.parse(localStorage.getItem('cz_adm_pron')).at")
    p.evaluate("()=>{location.hash='#plata/pronostico'}"); p.wait_for_timeout(500)
    p.click('#pron [data-p="calc"]'); p.wait_for_timeout(800)
    b.ok("«Actualizar» dos veces seguidas no vuelve a leer: avisa que ya está al día", p.evaluate("()=>JSON.parse(localStorage.getItem('cz_adm_pron')).at") == antes and "Ya está al día" in p.inner_text("#toast") and p.locator("#pron .p-row").count() == 7, p.inner_text("#toast"))
    # 7) si a una prueba vencida se le alarga la fecha, se vuelve a leer
    ext = p.evaluate("""()=>{var c=JSON.parse(localStorage.getItem('cz_adm_pron')),o=c.acts.b_tvenc,z0=o.z,fin0=o.fin;Object.keys(c.acts).forEach(function(k){c.acts[k].at=Date.now()-3600e3});
      localStorage.setItem('cz_adm_pron',JSON.stringify(c));PRON._.st.cache=c;var now=Date.now();SUBS.b_tvenc=Object.assign({},SUBS.b_tvenc,{until:{toMillis:function(){return now+3*864e5}}});
      return PRON.calcular().then(function(){var n=JSON.parse(localStorage.getItem('cz_adm_pron')).acts;return {fin0:fin0,fin1:n.b_tvenc.fin,z0:z0,z1:n.b_tvenc.z,perd:n.t_perd0.at<Date.now()-3000e3,g:PRON.modelo().open.filter(function(q){return q.id==="b_tvenc"})[0].g}})}""")
    b.ok("Prueba vencida que se alarga a mano: se vuelve a leer con su ventana nueva; las que ya terminaron no", ext["fin0"] is True and ext["fin1"] is False and ext["z1"] > ext["z0"] and ext["perd"] and ext["g"] == "prueba", ext)
    # 8) doble toque mientras lee
    dbl = p.evaluate("""()=>{var c=JSON.parse(localStorage.getItem('cz_adm_pron'));Object.keys(c.acts).forEach(function(k){c.acts[k].at=0});PRON._.st.cache=c;
      var a=PRON.calcular(),ocupado=PRON._.st.busy,b=PRON.calcular();return Promise.all([a,b]).then(function(){return {ocupado:ocupado,busy:PRON._.st.busy,n:PRON.modelo().open.length,w:window.__WRITES.length}})}""")
    b.ok("Doble toque en «Actualizar» mientras lee: la segunda no hace nada y todo termina bien", dbl["ocupado"] and not dbl["busy"] and dbl["n"] == 7 and dbl["w"] == 0 and not errores(p), [dbl, errores(p)[:2]])
    foco = p.evaluate("""()=>{var s=document.getElementById('pOrd');s.focus();var antes=document.activeElement===s;render();return [antes,document.activeElement===document.getElementById('pOrd'),document.getElementById('pOrd')===s]}""")
    b.ok("Si llega un cambio y no hay nada nuevo que mostrar, la pestaña no se redibuja (no se pierde el foco)", foco == [True, True, True], foco)

    # si un negocio no se puede leer, se avisa y lo demás sigue
    p = nuevo(b, caso(), hash_="plata/pronostico", espera=2200, antes=FETCH + "window.__DENY=['biz/t_dead/jobs'];")
    p.click('#pron [data-p="calc"]'); p.wait_for_timeout(1500)
    b.ok("Si falla la lectura de un negocio: avisa cuántos y muestra el resto", "No se pudo leer 1 negocio" in p.inner_text("#pron") and p.locator("#pron .p-row").count() == 7 and "sin revisar" in p.inner_text("#pron"), p.inner_text("#pron")[:400])

    # sin pruebas abiertas
    d0 = {k: v for k, v in datos().items() if not any(k.startswith(x) for x in ("biz/b_nuevo", "subs/b_nuevo", "biz/b_tend", "subs/b_tend", "biz/b_tvenc", "subs/b_tvenc"))}
    p = nuevo(b, d0, hash_="plata/pronostico", espera=2200, antes=FETCH)
    p.click('#pron [data-p="calc"]'); p.wait_for_timeout(1200)
    b.ok("Sin pruebas abiertas: lo dice y no da errores", "No hay pruebas abiertas" in p.inner_text("#pron") and not errores(p), [p.inner_text("#pron")[:200], errores(p)[:2]])

    # compu
    p = nuevo(b, caso(), hash_="plata/pronostico", espera=2200, antes=FETCH, ancho=1280, alto=900, movil=False)
    p.click('#pron [data-p="calc"]'); p.wait_for_timeout(1500)
    b.ok("En la compu también se ve completo y sin errores", p.locator("#pron .p-row").count() == 7 and not errores(p) and not p.evaluate("()=>document.documentElement.scrollWidth>innerWidth+1"))
