"""La página pública (pub/{slug}) no puede mostrar más de lo que el plan permite (seguridad del 30 nov).
firestore.rules (pubPlanOk) calcula el plan desde subs igual que tier() de la app y no deja que el dueño o su equipo escriban en
pub un plan, fotos, videos, servicios, reseñas, preguntas, estilos, cupos o personas por encima de ese plan, ni lo de Turbo en
Arranque. La imitación (comun/reglas-dueno.js) corre en TODAS las pruebas de la app; aquí se revisa a propósito:
1. Con un negocio «lleno» (50 servicios, 12 reseñas, estilo Elegante, pasos, domicilio, adelanto, 6 personas, 4 cupos…), la
   app guarda bien en Arranque, Turbo, Nitro, prueba gratis, prueba vencida, sin mensualidad y como persona del equipo.
2. Cambios de plan con la app abierta (bajar, subir, prueba que pasa a Arranque) y el caso de la copia vieja de subs.
3. Lo que un dueño «técnico» escribiría a mano (tier de más, más fotos, más servicios, estilo, cupos…) se rechaza."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, ts, abrir_app, PLANES, VIGIA, esperar

SVC = [{"id": "s%d" % i, "n": "Servicio %d" % i, "p": 1000 + i, "d": 30, "ic": "✨"} for i in range(50)]
REV = [{"t": "Muy bueno %d" % i, "n": "Cliente %d" % i, "src": "Google"} for i in range(12)]
FAQ = [{"q": "¿Pregunta %d?" % i, "a": "Respuesta %d." % i} for i in range(12)]
PROS = [{"k": k, "n": "Persona %d" % k, "sv": [], "days": []} for k in range(6)]
LLENO = dict(services=SVC, web={"estilo": "elegante", "reviews": REV, "faqs": FAQ, "steps": [{"q": "Paso", "a": "Uno"}], "why": [{"q": "Por qué", "a": "Sí"}],
                                "videos": [{"u": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"}] * 30},
             home=True, zones=[{"n": "Heredia", "fee": 0}], dep={"tel": "88887777", "amt": 5000}, quien=True, quienAt=1, pros=PROS, lanes=4)
PUB = "()=>{var x=window.__DB['pub/prueba'];return x?JSON.parse(JSON.stringify({tier:x.tier,cap:x.cap,svc:(x.services||[]).length,rev:((x.web||{}).reviews||[]).length,estilo:(x.web||{}).estilo,lanes:x.lanes,pros:(x.pros||[]).length,home:x.home,dep:x.dep,steps:'steps' in (x.web||{})})):null}"
NEG = "()=>window.__NEGADO_REGLAS||[]"
GUARDA = "async()=>{try{await saveBiz({promo:'Promo de prueba'});return 'ok'}catch(e){return e&&e.code||String(e)}}"


def caso(b, nombre, sub, esperado, usuario=None, extra=None):
    datos, u = negocio(**LLENO)
    if sub is None:
        del datos["subs/U1"]
    else:
        datos["subs/U1"] = sub
    datos.update(extra or {})
    p = b.abrir("/app/", datos, usuario or u, espera=2500, antes=VIGIA)
    p.wait_for_timeout(400)
    r = p.evaluate(GUARDA)
    pub = p.evaluate(PUB)
    b.ok("%s: guardar funciona y las reglas no niegan nada" % nombre, r == "ok" and not p.evaluate(NEG), [r, p.evaluate(NEG)])
    b.ok("%s: la página pública queda con los topes del plan %s" % (nombre, esperado[0]), pub and pub["tier"] == esperado[0] and pub["cap"] == esperado[1] and pub["svc"] == esperado[2] and pub["rev"] == esperado[3], pub)
    b.ok("%s: sin errores de JS" % nombre, not p.errs, p.errs[:2])
    return p


with Banco() as b:
    # 1) Cada plan guarda bien con un negocio «lleno»
    p = caso(b, "Arranque", PLANES["arranque"], ("arranque", {"fot": 3, "vid": 6}, 10, 3))
    pub = p.evaluate(PUB)
    b.ok("Arranque: sin estilo de pago, sin pasos, domicilio, adelanto, cupos ni personas", pub["estilo"] == "" and not pub["steps"] and pub["home"] is False and pub["dep"] is None and pub["lanes"] == 1 and pub["pros"] == 0, pub)
    p = caso(b, "Turbo", PLANES["turbo"], ("turbo", {"fot": 8, "vid": 12}, 40, 8))
    pub = p.evaluate(PUB)
    b.ok("Turbo: estilo Elegante no (es de Nitro), 5 personas", pub["estilo"] == "" and pub["pros"] == 5 and pub["home"] is True, pub)
    p = caso(b, "Nitro", PLANES["nitro"], ("nitro", {"fot": 12, "vid": 24}, 50, 12))
    b.ok("Nitro: estilo Elegante y 6 personas", p.evaluate(PUB)["estilo"] == "elegante" and p.evaluate(PUB)["pros"] == 6, p.evaluate(PUB))
    caso(b, "Prueba gratis", PLANES["prueba"], ("nitro", {"fot": 12, "vid": 6}, 50, 12))
    caso(b, "Prueba vencida", {"status": "trial", "until": ts(-3)}, ("nitro", {"fot": 12, "vid": 6}, 50, 12))
    caso(b, "Mensualidad sin tier (de antes)", {"status": "active", "plan": "mensual", "until": ts(20)}, ("arranque", {"fot": 3, "vid": 6}, 10, 3))
    caso(b, "Plan del modelo viejo (standard)", {"status": "active", "plan": "standard", "until": ts(9000)}, ("nitro", {"fot": 12, "vid": 24}, 50, 12))
    caso(b, "Pausado (Turbo)", {"status": "suspended", "tier": "turbo", "until": ts(20)}, ("turbo", {"fot": 8, "vid": 12}, 40, 8))
    caso(b, "Persona del equipo (Turbo)", PLANES["turbo"], ("turbo", {"fot": 8, "vid": 12}, 40, 8), usuario={"uid": "U2", "email": "ayuda@prueba.test"},
         extra={"own/ayuda@prueba.test": {"biz": "U1", "rol": "equipo", "name": "Taller Prueba"}})
    caso(b, "Sin mensualidad (sin subs)", None, ("arranque", {"fot": 3, "vid": 6}, 10, 3))

    # 2) Cambios de plan con la app abierta
    datos, u = negocio(**LLENO)
    p = abrir_app(b, datos, u, plan="nitro", espera=2500)
    p.evaluate("()=>db.doc('subs/U1').update({tier:'arranque'})")
    ok = esperar(p, "()=>window.__DB['pub/prueba'].tier==='arranque'")
    b.ok("Baja de Nitro a Arranque con la app abierta: la página pública se ajusta sola (syncPub) y las reglas la aceptan", ok and p.evaluate(PUB)["svc"] == 10 and not p.evaluate(NEG), [p.evaluate(PUB), p.evaluate(NEG)])
    b.ok("…y después guarda bien", p.evaluate(GUARDA) == "ok" and not p.evaluate(NEG), p.evaluate(NEG))

    datos, u = negocio(**LLENO)
    p = abrir_app(b, datos, u, plan="prueba", espera=2500)
    p.evaluate("()=>db.doc('subs/U1').update({status:'active',tier:'arranque',plan:'mensual'})")
    ok = esperar(p, "()=>window.__DB['pub/prueba'].tier==='arranque'")
    b.ok("La prueba gratis pasa a Arranque (pagó): la página baja a Arranque y se acepta", ok and not p.evaluate(NEG), [p.evaluate(PUB), p.evaluate(NEG)])

    datos, u = negocio(**LLENO)
    p = abrir_app(b, datos, u, plan="arranque", espera=2500)
    p.evaluate("()=>{var s=window.__DB['subs/U1'];s.tier='nitro'}")  # subs cambió en el servidor y a la app todavía no le llegó
    b.ok("Sube de plan y la app todavía tiene el plan de antes: guarda igual (el plan de abajo siempre se acepta)", p.evaluate(GUARDA) == "ok" and not p.evaluate(NEG), p.evaluate(NEG))

    datos, u = negocio(**LLENO)
    p = abrir_app(b, datos, u, plan="nitro", espera=2500)
    p.evaluate("()=>{var s=window.__DB['subs/U1'];s.tier='arranque'}")  # bajó en el servidor y a la app todavía no le llegó
    r1 = p.evaluate(GUARDA)
    neg = p.evaluate(NEG)
    b.ok("Baja de plan y la app todavía tiene el de antes: el primer intento se rechaza, la app lee subs otra vez y guarda con el plan nuevo",
         r1 == "ok" and len(neg) == 1 and p.evaluate(PUB)["tier"] == "arranque" and p.evaluate("()=>window.__DB['biz/U1'].promo") == "Promo de prueba", [r1, neg, p.evaluate(PUB)])
    b.ok("…sin aviso de error", "permiso" not in (p.evaluate("()=>document.getElementById('toast').textContent") or ""), p.evaluate("()=>document.getElementById('toast').textContent"))
    datos, u = negocio(**LLENO)
    p = abrir_app(b, datos, u, plan="arranque", espera=2500)
    r2 = p.evaluate("""async()=>{var o=pubOf;pubOf=function(b){var x=o(b);x.tier='nitro';return x};try{await saveBiz({promo:'x'});return 'ok'}catch(e){return e.code}finally{pubOf=o}}""")
    b.ok("Un rechazo que no es por cambio de plan no se reintenta: avisa como antes", r2 == "permission-denied" and len(p.evaluate(NEG)) == 1, [r2, p.evaluate(NEG)])

    # 3) Lo que se escribe a mano: se rechaza (Arranque, Turbo y prueba)
    MANO = """async([cambio,quitar])=>{var x=JSON.parse(JSON.stringify(window.__DB['pub/prueba']));Object.keys(cambio).forEach(function(k){
        var o=x,p=k.split('.');for(var i=0;i<p.length-1;i++){o[p[i]]=o[p[i]]||{};o=o[p[i]]}o[p[p.length-1]]=cambio[k]});
      (quitar||[]).forEach(function(k){var o=x,p=k.split('.');for(var i=0;i<p.length-1;i++)o=o[p[i]];delete o[p[p.length-1]]});
      try{await db.doc('pub/prueba').set(x);return 'ok'}catch(e){return e.code}}"""
    casos = [
        ("arranque", "tier nitro", {"tier": "nitro"}, None),
        ("arranque", "tier turbo", {"tier": "turbo"}, None),
        ("arranque", "tier inventado", {"tier": "platino"}, None),
        ("arranque", "12 fotos", {"cap.fot": 12}, None),
        ("arranque", "0 fotos (la web muestra 12)", {"cap.fot": 0}, None),
        ("arranque", "sin tope de fotos", None, ["cap.fot"]),
        ("arranque", "sin cap (la web muestra 12 fotos)", None, ["cap"]),
        ("arranque", "24 videos", {"cap.vid": 24}, None),
        ("arranque", "videos -1 (la web muestra todos)", {"cap.vid": -1}, None),
        ("arranque", "11 servicios", {"services": SVC[:11]}, None),
        ("arranque", "4 reseñas", {"web.reviews": REV[:4]}, None),
        ("arranque", "4 preguntas", {"web.faqs": FAQ[:4]}, None),
        ("arranque", "estilo glass", {"web.estilo": "glass"}, None),
        ("arranque", "pasos", {"web.steps": [{"q": "a", "a": "b"}]}, None),
        ("arranque", "por qué elegirnos", {"web.why": [{"q": "a", "a": "b"}]}, None),
        ("arranque", "domicilio", {"home": True}, None),
        ("arranque", "zonas", {"zones": [{"n": "Heredia"}]}, None),
        ("arranque", "adelanto", {"dep": {"tel": "88887777"}}, None),
        ("arranque", "3 cupos", {"lanes": 3}, None),
        ("arranque", "cupos en texto", {"lanes": "3"}, None),
        ("arranque", "Elegir con quién", {"quien": True}, None),
        ("arranque", "2 personas", {"pros": PROS[:2]}, None),
        ("turbo", "estilo elegante", {"web.estilo": "elegante"}, None),
        ("turbo", "6 personas", {"pros": PROS[:6]}, None),
        ("turbo", "11 cupos", {"lanes": 11}, None),
        ("turbo", "41 servicios", {"services": SVC[:41]}, None),
        ("turbo", "tier nitro", {"tier": "nitro"}, None),
        ("prueba", "24 videos en la prueba (son 6)", {"cap.vid": 24}, None),
        ("nitro", "13 fotos", {"cap.fot": 13}, None),
        ("nitro", "web que no es un mapa", {"web": "x"}, None),
    ]
    vistos = {}
    for plan, nombre, cambio, quitar in casos:
        if plan not in vistos:
            datos, u = negocio(**LLENO)
            vistos[plan] = abrir_app(b, datos, u, plan=plan, espera=2500)
        p = vistos[plan]
        r = p.evaluate(MANO, [cambio or {}, quitar])
        b.ok("%s: escribir a mano %s → rechazado" % (plan.capitalize(), nombre), r == "permission-denied", r)
    for plan, p in vistos.items():
        b.ok("%s: escribir a mano lo que la app escribe → aceptado (la imitación no rechaza de más)" % plan.capitalize(), p.evaluate(MANO, [{}, None]) == "ok", p.evaluate(NEG)[-1:])
