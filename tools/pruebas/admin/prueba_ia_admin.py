"""Admin nuevo · Plata → Asistente IA (10 dic 2026, pedido de Esteban): cuánto gasta el asistente con IA y lo que cobró Anthropic.
Se revisa: solo lee (no escribe NADA en Firestore), le pide al Worker solo los negocios con prueba o plan vigente, lo que cobró Anthropic
manda sobre el estimado, avisos de tope, cupo por día igual al del Worker, nombres con HTML que no se ejecutan y, con el Worker viejo, que falta pegarlo."""
import json, os, sys, time
from ayuda import Banco, nuevo, datos, errores, ts

HOY = time.strftime("%Y-%m-%d", time.gmtime(time.time() - 6 * 3600))
YM = HOY[:7]
CAP = os.environ.get("CAPTURAS")


def dias():
    return [time.strftime("%Y-%m-%d", time.gmtime(time.time() - 6 * 3600 - i * 86400)) for i in range(14)]


def meses():
    y, m = int(YM[:4]), int(YM[5:7]); out = []
    for _ in range(6):
        out.append("%d-%02d" % (y, m)); m -= 1
        if not m: m, y = 12, y - 1
    return out


def caso():
    d = datos()
    def neg(i, nombre, sub):
        d["biz/" + i] = {"name": nombre, "slug": i.replace("_", "-"), "type": "barberia", "country": "CR"}
        d["subs/" + i] = dict({"name": nombre, "email": i + "@ejemplo.test", "plan": "mensual", "status": "active", "total": 0, "demo": False, "until": ts(20)}, **sub)
    neg("ia_arr", "Barbería Arranque", {"tier": "arranque"})
    neg("ia_nit", "Spa Nitro", {"tier": "nitro"})
    neg("ia_pru", "Uñas en Prueba", {"plan": "trial", "status": "trial", "tier": None})
    neg("ia_pau", "Taller en Pausa", {"tier": "nitro", "status": "suspended"})
    neg("ia_ven", "Lavacar Vencido", {"tier": "turbo", "until": ts(-3)})
    neg("ia_viejo", "Vencido hace un mes", {"tier": "turbo", "until": ts(-30)})
    neg("ia_xss", "<img src=x onerror=window.__XSS=1>Peludos", {"tier": "turbo"})
    return d


def resp(real=None, u=12_340_000, up=2_000_000, llave=False):
    D, M = dias(), meses()
    neg = {"ia_arr": {D[0]: {"n": 5, "a": 1, "ti": 20000, "to": 3000}, D[3]: {"n": 2, "a": 0, "ti": 5000, "to": 500}},
           "ia_nit": {D[0]: {"n": 12, "a": 0, "ti": 90000, "to": 9000}},
           "ia_xss": {D[1]: {"n": 1, "a": 0, "ti": 100, "to": 10}}}
    return {"ok": True, "at": int(time.time() * 1000), "meses": M, "dias": D, "tc": 505,
            "mes": {M[0]: {"u": u, "up": up, "n": 140}, M[1]: {"u": 3_000_000, "up": 0, "n": 30}},
            "neg": neg, "tope": 90_000_000, "topeP": 36_000_000, "lim": {"trial": 40, "arranque": 5, "turbo": 40, "nitro": 150, "ayuda": 20},
            "real": real, "llave": llave, "precio": [0.10, 0.50]}


def fetch_js(r):
    return """window.__IAREQ=[];window.__IARESP=%s;(function(f){window.fetch=function(u,o){if(/\\/ia\\/admin$/.test(String(u))){window.__IAREQ.push(JSON.parse(o.body));
      var x=window.__IARESP;return Promise.resolve({status:x.__st||200,json:function(){return x.__txt?Promise.reject(new Error("no json")):Promise.resolve(x)}})}return f.apply(this,arguments)}})(window.fetch);""" % json.dumps(r)

T = lambda p: p.evaluate("()=>document.getElementById('iaAdm').innerText").replace("\xa0", " ")
LIMPIO = "try{localStorage.removeItem('cz_adm_ia')}catch(e){}"

with Banco() as b:
    p = nuevo(b, caso(), hash_="plata/ia", espera=2400, antes=fetch_js(resp()) + LIMPIO)
    p.wait_for_timeout(600)
    t = T(p)
    b.ok("la pestaña «Asistente IA» existe en Plata y se abre", p.evaluate("()=>!!document.querySelector('#plTabs a[data-s=\"ia\"]')&&!document.getElementById('iaAdm').hidden"))
    req = p.evaluate("()=>window.__IAREQ")
    b.ok("pide los datos una sola vez, con la sesión, los negocios vigentes y los que vencieron o se pausaron hace menos de 14 días", len(req) == 1 and req[0]["idToken"] and set(req[0]["ids"]) >= {"ia_arr", "ia_nit", "ia_pru", "ia_xss", "ia_ven", "ia_pau"} and "ia_viejo" not in req[0]["ids"], req)
    b.ok("arriba: gasto estimado del mes en dólares y colones, llamadas y tope", "Gasto del asistente este mes (estimado)" in t and "US$12,34" in t and "₡6" in t and "140 llamadas a Claude" in t and "14 % del tope del mes (US$90,00)" in t, t[:600])
    b.ok("pruebas gratis contra su parte del tope", "Pruebas gratis: US$2,00 de US$36,00" in t, t[:600])
    b.ok("por negocio: pedidos de hoy contra su cupo (Arranque 5/5 en rojo, Nitro 12/150)", "5 / 5" in t and "12 / 150" in t and p.evaluate("()=>[].some.call(document.querySelectorAll('#iaAdm .bar i'),function(i){return /var\\(--bad\\)/.test(i.getAttribute('style'))})"), t)
    b.ok("por negocio: plan, pedidos de 14 días, tokens y costo aproximado", "Spa Nitro" in t and "Nitro · 12 pedidos · 99 mil tokens · ≈ US$0,01 en 14 días" in t and "Arranque · 8 pedidos" in t, t)
    b.ok("el nombre con HTML se muestra como texto y no se ejecuta", "<img src=x onerror=window.__XSS=1>Peludos" in t and not p.evaluate("()=>window.__XSS"), t)
    b.ok("por mes: el actual y el anterior", "(va)" in t and "US$3,00 · 30 llamadas" in t, t)
    b.ok("sin la llave dice qué falta para ver lo de Anthropic", "falta la llave de administrador ANTHROPIC_ADMIN_KEY" in t, t[-700:])
    b.ok("no escribe NADA en Firestore", p.evaluate("()=>window.__WRITES.length") == 0)
    b.ok("guardó la respuesta en el aparato", p.evaluate("()=>JSON.parse(localStorage.getItem('cz_adm_ia')).mes[%s].n" % json.dumps(YM)) == 140)
    if CAP: p.set_viewport_size({"width": 390, "height": 2600}); p.wait_for_timeout(300); p.screenshot(path=CAP + "/ia_estimado.png", full_page=True)
    p.evaluate("()=>document.querySelector('#iaAdm [data-i=\"cargar\"]').click()"); p.wait_for_timeout(500)
    b.ok("«Actualizar» vuelve a pedir los datos", len(p.evaluate("()=>window.__IAREQ")) == 2)
    b.ok("sin errores de JS", not errores(p), errores(p)[:3])
    p.context.close()

    # ---------- con lo que cobró Anthropic ----------
    D = dias()
    p = nuevo(b, caso(), hash_="plata/ia", espera=2400, antes=fetch_js(resp({"usd": 9.87, "dias": {D[1]: 4.5}, "mes": YM, "desde": YM + "-01", "hasta": HOY if HOY > YM + "-01" else YM + "-02"}, llave=True)) + LIMPIO)
    p.wait_for_timeout(600)
    t = T(p)
    b.ok("con la llave, arriba sale lo que cobró Anthropic y abajo el estimado para comparar", "Anthropic cobró este mes (hasta ayer)" in t and "US$9,87" in t and "Estimado de Citaly (hasta hoy): US$12,34" in t, t[:600])
    b.ok("lo que cobró Anthropic por día sale en los últimos 14 días", "US$4,50" in t, t)
    if CAP: p.set_viewport_size({"width": 390, "height": 2600}); p.wait_for_timeout(300); p.screenshot(path=CAP + "/ia_real.png", full_page=True)
    p.context.close()

    # ---------- lo de Anthropic es de otro mes (UTC ya cambió) o no tiene días completos: manda el estimado ----------
    p = nuevo(b, caso(), hash_="plata/ia", espera=2400, antes=fetch_js(resp({"usd": 0, "dias": {}, "mes": "2099-01", "desde": "2099-01-01", "hasta": "2099-01-01"}, llave=True)) + LIMPIO)
    p.wait_for_timeout(600)
    t = T(p)
    b.ok("si lo de Anthropic es de otro mes o todavía no tiene días completos, arriba va el estimado y lo explica", "Gasto del asistente este mes (estimado)" in t and "US$12,34" in t and "todavía no sale" in t and "Anthropic cobró" not in t.split("Cómo se calcula")[0], t[:700])
    p.context.close()

    # ---------- sesión vencida ----------
    p = nuevo(b, caso(), hash_="plata/ia", espera=2400, antes=fetch_js({"ok": False, "error": "sesion", "__st": 401}) + LIMPIO)
    p.wait_for_timeout(600)
    b.ok("con la sesión vencida dice que vuelva a entrar (no «el Worker falló»)", "La sesión se cerró" in T(p) and "falló" not in T(p), T(p))
    p.context.close()

    # ---------- avisos ----------
    p = nuevo(b, caso(), hash_="plata/ia", espera=2400, antes=fetch_js(resp({"error": "invalid x-api-key"}, u=70_000_000, up=36_000_000, llave=True)) + LIMPIO)
    p.wait_for_timeout(600)
    t = T(p)
    b.ok("al 70 % del tope avisa", "Ya se gastó el 78 % del tope" in t, t[:900])
    b.ok("pruebas gratis en su tope: lo dice", "Las pruebas gratis ya llegaron a su parte del tope" in t, t[:900])
    b.ok("si la llave no sirve, lo dice y qué revisar", "invalid x-api-key" in t and "organización «Citaly»" in t, t[:900])
    p.context.close()
    p = nuevo(b, caso(), hash_="plata/ia", espera=2400, antes=fetch_js(resp(None, u=95_000_000)) + LIMPIO)
    p.wait_for_timeout(600)
    b.ok("al 100 %: el asistente está en pausa y cómo subir el tope", "Se llegó al tope del mes" in T(p) and "IA_MES_USD" in T(p), T(p)[:600])
    p.context.close()

    # ---------- Worker viejo ----------
    p = nuevo(b, caso(), hash_="plata/ia", espera=2400, antes="""(function(f){window.fetch=function(u,o){if(/\\/ia\\/admin$/.test(String(u)))return Promise.reject(new TypeError("Failed to fetch"));return f.apply(this,arguments)}})(window.fetch);""" + LIMPIO)
    p.wait_for_timeout(600)
    t = T(p)
    b.ok("con el Worker viejo (el navegador corta la llamada) dice que falta pegarlo y el botón no se queda pegado", "Si todavía no pegaste el Worker nuevo en Cloudflare" in t and "Leyendo" not in t, t)
    p.context.close()
    p = nuevo(b, caso(), hash_="plata/ia", espera=2400, antes=fetch_js({"ok": False, "error": "admin", "__st": 403}) + LIMPIO)
    p.wait_for_timeout(600)
    b.ok("si el Worker dice que no es el admin, lo explica", "Solo el admin puede ver esto" in T(p))
    p.context.close()

    # ---------- las otras pestañas siguen igual ----------
    p = nuevo(b, caso(), hash_="plata/whatsapp", espera=2000, antes=fetch_js(resp()))
    b.ok("en WhatsApp la pestaña del asistente está escondida y no le pide nada al Worker", p.evaluate("()=>document.getElementById('iaAdm').hidden&&window.__IAREQ.length===0&&!document.getElementById('waAdm').hidden"))
    p.context.close()
