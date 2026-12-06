"""Prueba gratis: 7 días más para quien pone SUS servicios y comparte su link (5 dic 2026, «reto de la prueba»).
La app muestra el reto y le pide los días al Worker (POST /prueba/extra); el Worker escribe subs y est/ (aquí lo imita FALSO_WORKER,
y además lo que la app dejó guardado se pasa por el worker.js REAL con tools/pruebas/worker/valida_extra.mjs).
- Aviso de la prueba: «ganá 7 días más» y «Ver cómo» (id trR) solo si el negocio se registró solo (self), está en prueba, no los ganó ya,
  no venció hace más de 7 días y le quedan más de 2 días (en los últimos 2, el aviso vuelve a invitar a activar y el reto queda en
  «Elegí tu plan»). La hoja muestra los dos pasos con «Listo ✓» o su botón, y «Sumar mis 7 días» solo con los dos listos.
- Servicios de ejemplo del tipo (los que pone el registro) NO cuentan como «sus servicios»; cambiar uno sí.
- Compartir (o copiar) el link marca onb.share y, si ya tiene sus servicios, pide los días: UNA llamada, con el token de la sesión.
  Al llegar el subs nuevo: hoja «¡Ganaste 7 días más!», el aviso vuelve a ser el normal y no se pide otra vez.
- El Worker REAL acepta lo que dejó la app (dueña registrada sola: su uid es el negocio y no tiene own/). Revisión del 5 dic.
- Si al abrir ya cumplía los dos pasos, se piden solos (una vez). Guardar servicios propios con el link ya compartido también los pide.
- Un segundo pedido que llega mientras va el primero no se pierde: si el primero no ganó, se pide otra vez.
- Ya los ganó (ext), negocio hecho por el admin (sin self), plan pagado o vencida hace más de 7 días: nada de reto ni llamadas.
- Prueba vencida hace 3 días: la pantalla de «Tu prueba gratis terminó» trae el reto; al cumplirlo se suman los días y la app se abre sola.
- Errores al tocar «Sumar»: «ya» → «Ya ganaste tus días extra ✓» y el aviso vuelve al normal; «falta» → «Todavía falta un paso…»;
  sin internet u otro error → hoja con botón para escribirle a Citaly por WhatsApp. Pedido automático que falla: sin avisos."""
import json, os, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, html_mal, esperar, ts

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
# Los servicios de ejemplo del tipo detailing, tal como los pone el registro (createBiz), leídos de cfg.js
_svc = json.loads(subprocess.check_output(["node", "-e", "var vm=require('vm'),fs=require('fs');var c={};c.window=c;vm.createContext(c);"
                                           "vm.runInContext(fs.readFileSync(process.argv[1],'utf8'),c);console.log(JSON.stringify(c.CITALY.types.detailing.svc))",
                                           os.path.join(RAIZ, "cfg.js")]))
EJEMPLO = [dict({"id": "s%d" % (i + 1), "n": x[0], "p": x[1], "d": x[2], "ic": x[3]}, **({"vx": True} if len(x) > 4 and x[4] else {})) for i, x in enumerate(_svc)]

# Imita al Worker: anota cada pedido y lo que había guardado en ese momento (para pasarlo después por el Worker real).
# Respuesta: window.__EXTRA_SEQ (una por llamada, en orden) o window.__EXTRA_RESP; null = como el de verdad: suma 7 días (subs + est/).
# Con window.__EXTRA_YA_EXT, un «ya» también deja ext en subs (como en la realidad: el Worker solo dice «ya» si subs ya lo tiene).
FALSO_WORKER = r"""
window.__EXTRA=[];window.__EXTRA_DB=[];window.__EXTRA_RESP=null;window.__EXTRA_SEQ=null;
(function(){var f=window.fetch;window.fetch=function(u,o){if(!/\/prueba\/extra$/.test(String(u)))return f.apply(this,arguments);
  var b={};try{b=JSON.parse(o&&o.body||"{}")}catch(e){}window.__EXTRA.push(b);
  window.__EXTRA_DB.push(JSON.parse(JSON.stringify({"biz/U1":window.__DB["biz/U1"]||null,"pub/prueba":window.__DB["pub/prueba"]||null,"subs/U1":window.__DB["subs/U1"]||null})));
  var r=window.__EXTRA_SEQ&&window.__EXTRA_SEQ.length?window.__EXTRA_SEQ.shift():window.__EXTRA_RESP;
  return new Promise(function(ok,mal){setTimeout(function(){
    if(r==="red"){mal(new TypeError("Failed to fetch"));return}
    if(r&&r.error==="ya"&&window.__EXTRA_YA_EXT)window.__EXTERNO("subs/U1",{ext:7});
    if(!r){var s=window.__DB["subs/U1"]||{},u0=s.until?+s.until:0,nu=Math.max(u0,Date.now())+7*864e5;
      window.__EXTERNO("subs/U1",{until:{__ts:nu},ext:7,extAt:Date.now()});window.__EXTERNO("est/U1",{status:"trial",until:{__ts:nu}});r={ok:true,until:nu,dias:7}}
    ok(new Response(JSON.stringify(r),{status:r.ok?200:409,headers:{"content-type":"application/json"}}))},150)})}})();
"""


def abrir(b, sub=None, plan="prueba", antes="", **biz):
    d, u = negocio(**biz)
    if sub is not None:
        d["subs/U1"] = sub
        plan = None
    return abrir_app(b, d, u, plan=plan, espera=2600, antes=FALSO_WORKER + antes)


def pedidos(p):
    return p.evaluate("()=>window.__EXTRA.length")


def aviso(p):
    return p.evaluate("()=>{var e=document.querySelector('#trial .banner');return e?{id:e.id,t:e.innerText}:null}")


def hoja(p):
    return p.evaluate("()=>{var s=document.getElementById('shC');return s&&document.getElementById('sh').classList.contains('on')?s.innerText:''}")


def toast(p):
    return p.evaluate("()=>document.getElementById('toast').textContent")


def ganado(p):
    return esperar(p, "()=>{var s=document.getElementById('shC');return !!s&&s.innerText.indexOf('Ganaste 7 días más')>=0}", 4000)


def valida(p, i=0):
    """Pasa por el worker.js REAL lo que la app tenía guardado cuando pidió los días (dueña registrada sola: uid = U1, sin own/)."""
    est = p.evaluate("i=>window.__EXTRA_DB[i]", i)
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as fh:
        json.dump({"docs": est, "uid": "U1", "email": "dueno@prueba.test", "verificado": True}, fh)
    try:
        out = subprocess.run(["node", os.path.join(RAIZ, "tools", "pruebas", "worker", "valida_extra.mjs"), fh.name], capture_output=True, text=True, timeout=60)
        return json.loads(out.stdout or "{}")
    finally:
        os.unlink(fh.name)


def sin_errores(b, p, nombre):
    b.ok(nombre + ": sin errores de JS ni HTML roto", not p.errs and not html_mal(p), (p.errs[:2], html_mal(p)[:2]))


with Banco() as b:
    # 1. Recién registrado: servicios de ejemplo, sin compartir → el aviso invita, la hoja explica los dos pasos, nada de llamadas
    p = abrir(b, self=True, services=EJEMPLO, onb={"cuenta": True})
    a = aviso(p)
    b.ok("1: el aviso de la prueba invita a ganar 7 días más (trR, «Ver cómo»)", a and a["id"] == "trR" and "ganá 7 días más" in a["t"] and "Ver cómo" in a["t"], a)
    p.click("#trR"); p.wait_for_timeout(450)
    t = hoja(p)
    b.ok("1: la hoja explica los dos pasos", "Ganá 7 días más de prueba" in t and "Poné tus servicios y tus precios" in t and "Compartí tu link de reservas" in t, t[:300])
    hay = p.evaluate("()=>({sv:!!document.getElementById('rtSv'),sh:!!document.getElementById('rtSh'),go:!!document.getElementById('rtGo')})")
    b.ok("1: con los servicios de ejemplo, el paso 1 no está listo (botón «Ir») y no hay «Sumar»", hay == {"sv": True, "sh": True, "go": False}, hay)
    b.ok("1: no se le pidió nada al Worker", pedidos(p) == 0, pedidos(p))
    p.click("#rtSv"); p.wait_for_timeout(600)
    b.ok("1: «Ir» abre Servicios y precios", "Servicios" in hoja(p), hoja(p)[:80])
    sin_errores(b, p, "1")
    p.context.close()

    # 2. Con sus servicios, comparte desde la hoja → una llamada con el token → ganó, aviso normal, sin repetir
    p = abrir(b, self=True, onb={"cuenta": True})
    b.ok("2: al abrir sin haber compartido no se llama al Worker", pedidos(p) == 0, pedidos(p))
    p.click("#trR"); p.wait_for_timeout(450)
    t = hoja(p)
    b.ok("2: el paso 1 sale «Listo ✓» y el 2 con su botón", "Listo ✓" in t and p.evaluate("()=>!document.getElementById('rtSv')&&!!document.getElementById('rtSh')"), t[:300])
    p.click("#rtSh")
    b.ok("2: al compartir gana los días (hoja «¡Ganaste 7 días más!»)", ganado(p), hoja(p)[:200])
    b.ok("2: guardó que compartió (biz.onb.share)", p.evaluate("()=>window.__DB['biz/U1'].onb.share===true"))
    p.wait_for_timeout(1500)
    b.ok("2: se pidió UNA sola vez, con el token de la sesión", p.evaluate("()=>window.__EXTRA.length===1&&window.__EXTRA[0].idToken==='token-falso'"), p.evaluate("()=>window.__EXTRA"))
    v = valida(p)
    b.ok("2: el Worker REAL suma los días con lo que dejó la app (dueña sin own/)", v.get("status") == 200 and (v.get("j") or {}).get("ok") and (v.get("subs") or {}).get("ext") == 7, v)
    t = hoja(p)
    b.ok("2: la hoja dice hasta cuándo va la prueba ahora", "Tu prueba ahora termina el" in t, t[:200])
    a = aviso(p)
    b.ok("2: el aviso vuelve a ser el normal (12 días, sin «ganá»)", a and a["id"] == "trP" and "ganá" not in a["t"] and ("12 días" in a["t"] or "11 días" in a["t"]), a)
    b.ok("2: la app no escribe subs (los días los suma el Worker)", not b.escrituras(p, "subs/"), b.escrituras(p, "subs/"))
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(900)
    b.ok("2: cerrar la hoja de «¡Ganaste!» no abre otra (ni el reto ni los planes)", not hoja(p), hoja(p)[:80])
    sin_errores(b, p, "2")
    p.context.close()

    # 2b. Compartir y cerrar la hoja enseguida: si el pedido falla, la hoja del reto no se vuelve a abrir sola
    p = abrir(b, self=True, onb={"cuenta": True}, antes='window.__EXTRA_RESP={"error":"falta"};')
    p.click("#trR"); p.wait_for_timeout(450)
    p.click("#rtSh"); p.wait_for_timeout(100)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(1500)
    b.ok("2b: cerrada la hoja del reto, no se vuelve a abrir sola", not hoja(p), hoja(p)[:80])
    b.ok("2b: el pedido automático que falló no avisó nada", "días" not in toast(p), toast(p))
    sin_errores(b, p, "2b")
    p.context.close()

    # 3. Si al abrir ya cumplía los dos pasos, se piden solos, una vez
    p = abrir(b, self=True, onb={"cuenta": True, "share": True})
    b.ok("3: ya cumplía al abrir → gana los días solo", ganado(p), hoja(p)[:200])
    p.wait_for_timeout(1500)
    b.ok("3: una sola llamada", pedidos(p) == 1, pedidos(p))
    b.ok("3: subs quedó con 7 días más y ext", p.evaluate("()=>window.__DB['subs/U1'].ext===7"))
    v = valida(p)
    b.ok("3: el Worker REAL también los suma", v.get("status") == 200 and (v.get("j") or {}).get("ok"), v)
    sin_errores(b, p, "3")
    p.context.close()

    # 4. Casos sin reto: ya los ganó, negocio hecho por el admin, plan pagado, vencida hace más de 7 días
    for nombre, kw in (("4a ya los ganó", dict(sub={"status": "trial", "until": ts(5), "ext": 7}, self=True)),
                       ("4b hecho por el admin (sin self)", dict()),
                       ("4c plan pagado (Arranque)", dict(plan="arranque", self=True)),
                       ("4d vencida hace 8 días", dict(sub={"status": "trial", "until": ts(-8)}, self=True))):
        p = abrir(b, onb={"cuenta": True, "share": True}, **kw)
        p.wait_for_timeout(600)
        a = aviso(p)
        b.ok("%s: no hay reto en el aviso" % nombre, not a or (a["id"] != "trR" and "ganá" not in a["t"]), a)
        b.ok("%s: no se llama al Worker" % nombre, pedidos(p) == 0, pedidos(p))
        if nombre.startswith("4d"):
            b.ok("4d: la pantalla de prueba vencida no ofrece el reto", p.evaluate("()=>document.getElementById('pay').classList.contains('on')&&document.getElementById('payRt').innerHTML===''"))
        sin_errores(b, p, nombre[:2])
        p.context.close()

    # 5. Prueba vencida hace 3 días: el reto sale en la pantalla de pago; al compartir se suman los días y la app se abre
    p = abrir(b, sub={"status": "trial", "until": ts(-3)}, self=True, onb={"cuenta": True})
    vis = p.evaluate("()=>({pay:document.getElementById('pay').classList.contains('on'),t:document.getElementById('payRt').innerText,"
                     "sv:!!document.getElementById('payRtSv'),sh:!!document.getElementById('payRtSh')})")
    b.ok("5: «Tu prueba gratis terminó» trae «¿Te faltó tiempo? Ganá 7 días más»", vis["pay"] and "Te faltó tiempo" in vis["t"] and "7 días más" in vis["t"], vis)
    b.ok("5: con sus servicios ya puestos solo pide compartir", vis["sh"] and not vis["sv"], vis)
    p.click("#payRtSh")
    b.ok("5: al compartir gana los días", ganado(p), hoja(p)[:200])
    b.ok("5: la app se abre sola (se va la pantalla de pago)", esperar(p, "()=>document.getElementById('main').classList.contains('on')&&!document.getElementById('pay').classList.contains('on')", 3000))
    nu = p.evaluate("()=>window.__DB['subs/U1'].until.toMillis()-Date.now()")
    b.ok("5: vence dentro de 7 días contados desde hoy (no desde la fecha vieja)", 6.9 * 864e5 < nu <= 7 * 864e5, nu / 864e5)
    v = valida(p)
    b.ok("5: el Worker REAL también los suma a una prueba vencida hace 3 días", v.get("status") == 200 and (v.get("j") or {}).get("ok"), v)
    sin_errores(b, p, "5")
    p.context.close()

    # 6. Copiar el link también cuenta como compartir
    p = abrir(b, self=True, onb={"cuenta": True})
    p.evaluate("()=>{closeSheet(true);document.getElementById('lCopy').click()}")
    b.ok("6: copiar el link también gana los días", ganado(p), hoja(p)[:200])
    sin_errores(b, p, "6")
    p.context.close()

    # 7. Ya compartió pero tenía los servicios de ejemplo: al guardar los suyos se piden los días
    p = abrir(b, self=True, services=EJEMPLO, onb={"cuenta": True, "share": True})
    p.wait_for_timeout(500)
    b.ok("7: con los de ejemplo no se pide nada al abrir", pedidos(p) == 0, pedidos(p))
    p.evaluate("()=>{var s=JSON.parse(JSON.stringify(B.services));s[0].p=42000;return saveBiz({services:s})}")
    b.ok("7: al guardar sus precios gana los días", ganado(p), hoja(p)[:200])
    b.ok("7: una sola llamada", pedidos(p) == 1, pedidos(p))
    sin_errores(b, p, "7")
    p.context.close()

    # 8. Errores al tocar «Sumar mis 7 días» (el pedido automático al abrir falla callado)
    for nombre, resp, que in (("8a ya", {"error": "ya"}, "toast:Ya ganaste tus días extra ✓"),
                              ("8b falta", {"error": "falta"}, "toast:Todavía falta un paso"),
                              ("8c sin internet", "red", "hoja:Puede ser el internet"),
                              ("8d otro error", {"error": "negocio"}, "hoja:Escribinos por WhatsApp y te los sumamos")):
        p = abrir(b, self=True, onb={"cuenta": True, "share": True}, antes="window.__EXTRA_RESP=%s;" % json.dumps(resp))
        p.wait_for_timeout(500)
        b.ok("%s: el pedido automático falló sin avisar nada" % nombre, pedidos(p) == 1 and not hoja(p) and "días" not in toast(p), (pedidos(p), hoja(p)[:80], toast(p)))
        if nombre.startswith("8a"):
            p.evaluate("()=>{window.__EXTRA_YA_EXT=true}")
        p.click("#trR"); p.wait_for_timeout(450)
        p.click("#rtGo"); p.wait_for_timeout(800)
        tipo, txt = que.split(":", 1)
        if tipo == "toast":
            b.ok("%s: al tocar «Sumar» explica qué pasó" % nombre, txt in toast(p), toast(p))
        else:
            h = hoja(p)
            wa = p.evaluate("()=>{var a=document.getElementById('rtWa');return a?decodeURIComponent(a.href):''}")
            b.ok("%s: al tocar «Sumar» sale una hoja que explica y ofrece escribirle a Citaly" % nombre, txt in h and "No se pudieron sumar los días" in h and "días extra" in wa, (h[:160], wa[:120]))
        a = aviso(p) or {}
        if nombre.startswith("8a"):
            b.ok("8a: con «ya» el aviso vuelve a ser el normal (llegó el subs con ext)", a.get("id") == "trP" and "ganá" not in a.get("t", ""), a)
        else:
            b.ok("%s: el aviso sigue invitando (no se ganó nada)" % nombre, a.get("id") == "trR", a)
        sin_errores(b, p, nombre[:2])
        p.context.close()

    # 9. Últimos 2 días: el aviso vuelve a invitar a activar; el reto queda en «Elegí tu plan»
    p = abrir(b, sub={"status": "trial", "until": ts(1.5)}, self=True, onb={"cuenta": True})
    a = aviso(p) or {}
    b.ok("9: con 2 días o menos el aviso no habla del reto (invita a activar)", a.get("id") == "trP" and "ganá" not in a.get("t", ""), a)
    p.evaluate("()=>{closeSheet(true);planSheet()}"); p.wait_for_timeout(400)
    b.ok("9: «Elegí tu plan» trae «¿Te falta tiempo? Ganá 7 días más de prueba»", "Te falta tiempo" in hoja(p), hoja(p)[:200])
    p.click("#psRt"); p.wait_for_timeout(700)
    b.ok("9: tocarlo abre la hoja del reto", "Ganá 7 días más de prueba" in hoja(p), hoja(p)[:120])
    sin_errores(b, p, "9")
    p.context.close()

    # 10. Dos pedidos seguidos: el primero sale «falta» (el link todavía no había llegado), el segundo no se pierde
    p = abrir(b, self=True, onb={"cuenta": True}, antes='window.__EXTRA_SEQ=[{"error":"falta"},null];')
    p.click("#trR"); p.wait_for_timeout(450)
    p.click("#rtSh"); p.wait_for_timeout(30)
    p.evaluate("()=>retoTry()")
    b.ok("10: el segundo pedido se hace cuando termina el primero y gana los días", ganado(p), (pedidos(p), hoja(p)[:120]))
    p.wait_for_timeout(1200)
    b.ok("10: fueron exactamente 2 llamadas", pedidos(p) == 2, pedidos(p))
    sin_errores(b, p, "10")
    p.context.close()
