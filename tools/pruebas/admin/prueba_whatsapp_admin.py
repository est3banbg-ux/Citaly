"""Admin nuevo · Plata → WhatsApp (9 dic 2026, pedido de Esteban): mensajes automáticos de WhatsApp enviados y cuánta plata cuestan.
Reglas que se revisan aquí: solo lee (no escribe NADA en Firestore), le manda al Worker la sesión y los negocios que conoce, el cupo de cada
negocio es el mismo que usa el Worker (prueba 20; Arranque 30, Turbo 90, Nitro 150; el extra suma 150), lo que cobró Meta manda sobre el
estimado, los nombres con HTML no se ejecutan y, con el Worker viejo, dice que falta pegarlo."""
import json, time
from ayuda import Banco, nuevo, datos, errores, ts

HOY = time.strftime("%Y-%m-%d", time.gmtime(time.time() - 6 * 3600))
YM = HOY[:7]


def dias():
    return [time.strftime("%Y-%m-%d", time.gmtime(time.time() - 6 * 3600 - i * 86400)) for i in range(31)]


def meses():
    y, m = int(YM[:4]), int(YM[5:7]); out = []
    for _ in range(6):
        out.append("%d-%02d" % (y, m)); m -= 1
        if not m: m, y = 12, y - 1
    return out


def caso():
    d = datos()
    def neg(i, nombre, sub, on=True):
        d["biz/" + i] = {"name": nombre, "slug": i.replace("_", "-"), "type": "lavacar", "wa": "88001111", "country": "CR", "waAuto": {"on": on}}
        d["subs/" + i] = dict({"name": nombre, "email": i + "@ejemplo.test", "plan": "mensual", "status": "active", "total": 0, "demo": False, "until": ts(20)}, **sub)
    neg("wa_arr", "Lavacar Arranque", {"tier": "arranque"})
    neg("wa_tur", "Detailing Turbo con extra", {"tier": "turbo", "waauto": True})
    neg("wa_pru", "Barbería en Prueba", {"plan": "trial", "status": "trial", "tier": None})
    neg("wa_pau", "Spa en Pausa", {"tier": "nitro", "status": "suspended"})
    neg("wa_top", "Taller Sin Mensajes", {"tier": "arranque"})
    neg("wa_xss", "<img src=x onerror=window.__XSS=1>Peludos", {"tier": "nitro"})
    return d


def resp(meta=None):
    D, M = dias(), meses()
    n = {"wa_arr_" + YM: 12, "wa_tur_" + YM: 3, "wa_pru_prueba": 7, "wa_top_" + YM: 30, "wa_arr_" + M[1]: 25, "wa_xss_" + YM: 1,
         "_dia_" + D[0]: 5, "_diac_" + D[0]: 2, "_mdia_" + D[0]: 1, "_resp_" + YM: 1003, "_resp_" + M[1]: 40}
    if D[1][:7] == YM:
        n["_dia_" + D[1]] = 9; n["_diac_" + D[1]] = 4
    t0 = int(time.time() * 1000)
    return {"ok": True, "at": t0, "meses": M, "dias": D, "n": n, "tc": 505, "live": True, "solo": 1,
            "ult": [{"k": "pre", "bid": "wa_arr", "at": t0 - 60000}, {"k": "conf", "bid": "wa_xss", "at": t0 - 120000}, {"k": "muestra", "bid": "wa_tur", "at": t0 - 180000}],
            "meta": meta}


def fetch_js(r):
    return """window.__WAREQ=[];window.__WARESP=%s;(function(f){window.fetch=function(u,o){if(/\\/wa\\/admin$/.test(String(u))){window.__WAREQ.push(JSON.parse(o.body));
      var x=window.__WARESP;return Promise.resolve({status:x.__st||200,json:function(){return x.__txt?Promise.reject(new Error("no json")):Promise.resolve(x)}})}return f.apply(this,arguments)}})(window.fetch);""" % json.dumps(r)


with Banco() as b:
    # ---------- estimado (sin permiso en Meta) ----------
    r = resp({"error": "(#200) Permisos insuficientes"})
    p = nuevo(b, caso(), hash_="plata/whatsapp", espera=2400, antes=fetch_js(r))
    p.wait_for_timeout(600)
    t = p.evaluate("()=>document.getElementById('waAdm').innerText")
    b.ok("la pestaña WhatsApp existe en Plata y se abre", p.evaluate("()=>!!document.querySelector('#plTabs a[data-s=\"whatsapp\"]')&&!document.getElementById('waAdm').hidden"))
    req = p.evaluate("()=>window.__WAREQ")
    b.ok("al abrirla le pide los datos al Worker una sola vez, con la sesión y los negocios que conoce", len(req) == 1 and req[0]["idToken"] and {"wa_arr", "wa_tur", "wa_pru", "wa_pau", "wa_top", "wa_xss"} <= set(req[0]["ids"]), req)
    env_m = 5 + 1 + (9 if dias()[1][:7] == YM else 0)
    est = (env_m + 3) * 0.013
    b.ok("arriba: plata estimada del mes = (mensajes del mes + respuestas cobradas) × tarifa, en US$ y en colones",
         "Plata gastada este mes (estimado)" in t and ("US$" + ("%.2f" % est).replace(".", ",")) in t.replace("\xa0", " ") and "Mensajes este mes: %d" % env_m in t and "hoy: 6" in t, [t[:500], est])
    b.ok("respuestas de texto: 1003 de 1000 gratis → 3 ya se cobran", "1003 de 1000 gratis" in t.replace(".", "").replace("\xa0", "") and "3 ya se cobran" in t, t[:600])
    b.ok("avisa que WhatsApp está por etapas (WA_SOLO)", "Salida por etapas" in t and "solo 1 negocio manda" in t, t[:800])
    b.ok("hoy: 2 confirmaciones · 3 recordatorios · 1 muestra (en singular)", "2 confirmaciones · 3 recordatorios · 1 muestra" in t and "1 muestras" not in t, t)
    b.ok("cada día con mensajes trae su detalle debajo (se ve en el celular, sin tener que tocar)", "2 conf. · 3 rec. · 1 muestra" in t and "Tocá" not in t, t)
    b.ok("solo pide los negocios que pueden tener mensajes (los que tienen waAuto o waLive)", p.evaluate("()=>window.__WAREQ[0].ids.every(function(i){var b=BIZ[i]||{};return !!b.waAuto||b.waLive!==undefined})&&window.__WAREQ[0].ids.length<Object.keys(BIZ).length"))
    b.ok("por negocio: Arranque 12 / 30, Turbo con extra 3 / 240, prueba 7 / 20, el que llegó al tope 30 / 30", all(x in t for x in ("12 / 30", "3 / 240", "7 / 20", "30 / 30")), t)
    b.ok("el pausado sin mensajes no sale en la lista", "Spa en Pausa" not in t, t)
    b.ok("el que se quedó sin mensajes sale en rojo y se explica", p.evaluate("()=>[].some.call(document.querySelectorAll('#waAdm .bar i'),function(i){return /var\\(--bad\\)/.test(i.getAttribute('style'))})") and "En rojo: ya se le acabaron los mensajes del mes" in t, t)
    b.ok("últimos envíos con negocio y tipo, sin números de clientes", "Lavacar Arranque · Recordatorio del mismo día" in t and "Detailing Turbo con extra · Muestra que se mandó el dueño" in t and "8888" not in t, t)
    b.ok("el nombre con HTML se muestra como texto y no se ejecuta", "<img src=x onerror=window.__XSS=1>Peludos" in t and not p.evaluate("()=>window.__XSS"), t)
    b.ok("explica por qué no hay dato de Meta y qué permiso falta", "whatsapp_business_management" in t and "Permisos insuficientes" in t, t[-900:])
    b.ok("el mes pasado: 25 de planes pagos · 40 respuestas", "25 de planes pagos · 40 respuestas" in t, t)
    b.ok("el mes en curso de «Por mes» cuadra con lo de arriba (mismos mensajes y mismo estimado)", ("%d mensajes · 1003 respuestas (3 cobradas) · aprox. US$%s" % (env_m, ("%.2f" % est).replace(".", ","))) in t.replace("\xa0", " "), t)
    b.ok("no escribe NADA en Firestore", p.evaluate("()=>window.__WRITES.length") == 0, p.evaluate("()=>window.__WRITES.slice(0,3)"))
    b.ok("guardó la respuesta en el aparato", p.evaluate("()=>JSON.parse(localStorage.getItem('cz_adm_wa')).n['wa_arr_'+%s]" % json.dumps(YM)) == 12)
    # cambiar la tarifa
    p.evaluate("()=>{var i=document.getElementById('waTar');i.value='0.02';i.dispatchEvent(new Event('change',{bubbles:true}))}"); p.wait_for_timeout(300)
    t2 = p.evaluate("()=>document.getElementById('waAdm').innerText")
    b.ok("cambiar la tarifa recalcula el estimado y se recuerda", ("US$" + ("%.2f" % ((env_m + 3) * 0.02)).replace(".", ",")) in t2.replace("\xa0", " ") and p.evaluate("()=>localStorage.getItem('cz_adm_wa_tarifa')") == "0.02", t2[:300])
    # actualizar
    p.evaluate("()=>document.querySelector('#waAdm [data-w=\"cargar\"]').click()"); p.wait_for_timeout(500)
    b.ok("«Actualizar» vuelve a pedir los datos", len(p.evaluate("()=>window.__WAREQ")) == 2)
    b.ok("sin errores de JS", not errores(p), errores(p)[:3])
    p.context.close()

    # ---------- con lo que cobró Meta ----------
    import calendar
    ini = calendar.timegm(time.strptime(YM + "-01 06:00", "%Y-%m-%d %H:%M"))
    ini = calendar.timegm(time.strptime(YM + "-01 00:00", "%Y-%m-%d %H:%M"))   # Meta puede cortar los meses a la medianoche UTC: igual cae en este mes
    r = resp({"p": [{"s": ini, "e": ini + 28 * 86400, "cat": "UTILITY", "vol": 14, "cost": 0.18}, {"s": ini, "e": ini + 28 * 86400, "cat": "SERVICE", "vol": 3, "cost": 0.04}]})
    p = nuevo(b, caso(), hash_="plata/whatsapp", espera=2400, antes=fetch_js(r) + "try{localStorage.removeItem('cz_adm_wa')}catch(e){}")
    p.wait_for_timeout(600)
    t = p.evaluate("()=>document.getElementById('waAdm').innerText")
    b.ok("con el dato de Meta, arriba sale lo que Meta cobró (suma de categorías) y abajo el estimado para comparar", "Meta te cobró este mes" in t and "US$0,22" in t.replace("\xa0", " ") and "Estimado de Citaly" in t and "Meta contó 17" in t, t[:500])
    b.ok("en «Por mes», el mes actual dice lo de Meta", "Meta: US$0,22" in t.replace("\xa0", " "), t)
    b.ok("sin moneda de Meta se toma como dólares y lo dice", "en dólares, la moneda de la cuenta" in t, t[-900:])
    p.context.close()
    r = resp({"cur": "CRC", "p": [{"s": ini, "e": ini + 28 * 86400, "cat": "UTILITY", "vol": 14, "cost": 120}]})
    p = nuevo(b, caso(), hash_="plata/whatsapp", espera=2400, antes=fetch_js(r) + "try{localStorage.removeItem('cz_adm_wa')}catch(e){}")
    p.wait_for_timeout(600)
    t = p.evaluate("()=>document.getElementById('waAdm').innerText")
    b.ok("si la cuenta de Meta cobra en colones, lo muestra en colones (sin convertir ni decir US$)", "Meta te cobró este mes\n₡120" in t.replace("\xa0", " ") and "Meta: ₡120" in t.replace("\xa0", " ") and "en colones, la moneda de la cuenta" in t, t[:700])
    p.context.close()

    # ---------- Worker viejo de verdad: no contesta el permiso del navegador (CORS) y fetch falla ----------
    p = nuevo(b, caso(), hash_="plata/whatsapp", espera=2400, antes="""(function(f){window.fetch=function(u,o){if(/\\/wa\\/admin$/.test(String(u)))return Promise.reject(new TypeError("Failed to fetch"));return f.apply(this,arguments)}})(window.fetch);try{localStorage.removeItem('cz_adm_wa')}catch(e){}""")
    p.wait_for_timeout(600)
    t = p.evaluate("()=>document.getElementById('waAdm').innerText")
    b.ok("con el Worker viejo (el navegador corta la llamada), dice que puede faltar pegarlo y el botón no se queda pegado", "Si todavía no pegaste el Worker nuevo en Cloudflare" in t and "Leyendo" not in t, t)
    p.context.close()
    # ---------- sin sesión: el botón no se queda en «Leyendo…» ----------
    p = nuevo(b, caso(), hash_="plata/whatsapp", espera=2400, antes=fetch_js(resp(None)) + "try{localStorage.removeItem('cz_adm_wa')}catch(e){}")
    p.wait_for_timeout(600)
    p.evaluate("()=>{var a=window.auth;Object.defineProperty(a,'currentUser',{get:function(){return null},configurable:true});WAD.load()}")
    p.wait_for_timeout(300)
    t = p.evaluate("()=>document.getElementById('waAdm').innerText")
    b.ok("si la sesión se cerró, lo dice y el botón vuelve a quedar listo", "La sesión se cerró" in t and "Leyendo" not in t, t[:400])
    p.context.close()

    # ---------- Worker viejo (no conoce /wa/admin: responde texto, no JSON) ----------
    r = {"__st": 401, "__txt": True}
    p = nuevo(b, caso(), hash_="plata/whatsapp", espera=2400, antes=fetch_js(r) + "try{localStorage.removeItem('cz_adm_wa')}catch(e){}")
    p.wait_for_timeout(600)
    t = p.evaluate("()=>document.getElementById('waAdm').innerText")
    b.ok("con el Worker viejo dice que falta pegarlo", "Falta pegar el Worker nuevo" in t, t)
    r = {"ok": False, "error": "admin", "__st": 403}
    p.context.close()
    p = nuevo(b, caso(), hash_="plata/whatsapp", espera=2400, antes=fetch_js(r) + "try{localStorage.removeItem('cz_adm_wa')}catch(e){}")
    p.wait_for_timeout(600)
    t = p.evaluate("()=>document.getElementById('waAdm').innerText")
    b.ok("si el Worker dice que no es el admin, lo explica", "Solo el admin puede ver esto" in t, t)
    p.context.close()
    p = nuevo(b, caso(), hash_="plata/whatsapp", espera=2400, antes=fetch_js({"__st": 502, "__txt": True}) + "try{localStorage.removeItem('cz_adm_wa')}catch(e){}")
    p.wait_for_timeout(600)
    t = p.evaluate("()=>document.getElementById('waAdm').innerText")
    b.ok("si el Worker falla de otra forma (502 en HTML), no dice que falta pegarlo", "El Worker falló (error 502)" in t and "Falta pegar" not in t, t)
    p.context.close()

    # ---------- las otras pestañas de Plata siguen igual ----------
    p = nuevo(b, caso(), hash_="plata/cobros", espera=2000, antes=fetch_js(resp(None)))
    b.ok("en Cobros la pestaña WhatsApp está escondida y no le pide nada al Worker", p.evaluate("()=>document.getElementById('waAdm').hidden&&window.__WAREQ.length===0"))
    p.context.close()
