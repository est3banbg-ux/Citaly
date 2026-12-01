"""Estado público est/{negocio} (seguridad del 30 nov): copia de status/until de subs que leen las páginas sin sesión.
- La app del dueño (y su equipo) lo escribe si falta o no calza con subs, y solo una copia exacta (la imitación de las reglas
  en comun/reglas-dueno.js rechaza lo demás, como firestore.rules).
- El registro lo escribe en el mismo lote que subs; si las reglas todavía no conocen est (paso 1 sin pegar), registra igual sin él.
- Si est no se puede leer ni escribir (reglas viejas), la app sigue igual, sin errores."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, ts, abrir_app, PLANES, VIGIA, esperar

ESTW = "()=>window.__WRITES.filter(function(w){return w[1]==='est/U1'})"
EST = "()=>{var x=window.__DB['est/U1'];return x?{k:Object.keys(x).sort(),status:x.status,until:x.until&&x.until.toMillis?x.until.toMillis():x.until}:null}"
SUBU = "()=>{var s=window.__DB['subs/U1'];return s&&s.until&&s.until.toMillis?s.until.toMillis():null}"
NEG = "()=>window.__NEGADO_REGLAS||[]"


def doc(p, ruta):
    return p.evaluate("r=>window.__DB[r]?JSON.parse(JSON.stringify(window.__DB[r])):null", ruta)


with Banco() as b:
    # 1) Sin est: la app lo crea igual a subs
    datos, u = negocio()
    p = abrir_app(b, datos, u, plan="arranque")
    esperar(p, "()=>!!window.__DB['est/U1']")
    e = p.evaluate(EST)
    b.ok("Sin est: la app lo escribe con el status y el until de subs", e and e["k"] == ["status", "until"] and e["status"] == "active" and e["until"] == p.evaluate(SUBU), e)
    b.ok("…las reglas (imitación) lo aceptan y no hay errores", not p.evaluate(NEG) and not p.errs, [p.evaluate(NEG), p.errs[:2]])

    # 2) est viejo (de la prueba): se corrige
    datos, u = negocio()
    datos["est/U1"] = {"status": "trial", "until": ts(-2)}
    p = abrir_app(b, datos, u, plan="nitro")
    esperar(p, "()=>window.__DB['est/U1'].status==='active'")
    e = p.evaluate(EST)
    b.ok("est viejo (prueba vencida): la app lo corrige a lo que dice subs", e and e["status"] == "active" and e["until"] == p.evaluate(SUBU), e)

    # 3) est ya calza: no escribe nada
    datos, u = negocio()
    datos["subs/U1"] = dict(PLANES["turbo"])
    datos["est/U1"] = {"status": "active", "until": PLANES["turbo"]["until"]}
    p = abrir_app(b, datos, u, plan=None)
    p.wait_for_timeout(600)
    b.ok("est que ya calza: la app no lo vuelve a escribir", not p.evaluate(ESTW), p.evaluate(ESTW))

    # 4) El admin pausa con la app abierta: est se pone al día solo
    p.evaluate("()=>db.doc('subs/U1').update({status:'suspended'})")
    ok = esperar(p, "()=>window.__DB['est/U1'].status==='suspended'")
    b.ok("Cambia subs con la app abierta (pausa): est pasa a «suspended»", ok, p.evaluate(EST))

    # 5) Reglas viejas: est no se puede leer ni escribir → la app sigue normal, sin errores
    datos2, u2 = negocio()
    p2 = b.abrir("/app/", dict(datos2, **{"subs/U1": PLANES["prueba"]}), u2, espera=2500, antes=VIGIA, negar=["est/"])
    b.ok("Reglas viejas (est negado): la app abre la agenda igual", p2.evaluate("()=>document.getElementById('main').classList.contains('on')"))
    b.ok("…sin errores de JS ni avisos de permiso", not p2.errs and "permiso" not in (p2.evaluate("()=>document.getElementById('toast').textContent") or ""), [p2.errs[:2], p2.evaluate("()=>document.getElementById('toast').textContent")])
    b.ok("…y no quedó nada escrito en est", not p2.evaluate("()=>window.__DB['est/U1']||null"))

    # 6) Persona del equipo (otro uid, entra por own/): también lo mantiene
    datos, u = negocio()
    datos["subs/U1"] = dict(PLANES["nitro"])
    datos["own/ayuda@prueba.test"] = {"biz": "U1", "rol": "equipo", "name": "Taller Prueba"}
    p = b.abrir("/app/", datos, {"uid": "U2", "email": "ayuda@prueba.test"}, espera=2500, antes=VIGIA)
    esperar(p, "()=>!!window.__DB['est/U1']")
    e = p.evaluate(EST)
    b.ok("Equipo: la persona del equipo también deja est igual a subs", e and e["status"] == "active" and e["until"] == p.evaluate(SUBU), e)

    # 7) Sin subs (negocio sin mensualidad): no inventa nada
    datos, u = negocio()
    del datos["subs/U1"]
    p = b.abrir("/app/", datos, u, espera=2000, antes=VIGIA)
    b.ok("Sin subs: la app no escribe est", not p.evaluate(ESTW))

    # 8) La imitación de las reglas rechaza lo que no es una copia exacta (lo mismo que estFiel en firestore.rules)
    datos, u = negocio()
    p = abrir_app(b, datos, u, plan="arranque")
    esperar(p, "()=>!!window.__DB['est/U1']")
    r = p.evaluate("""async()=>{var o=[],T=firebase.firestore.Timestamp,s=window.__DB['subs/U1'];
      async function t(v){try{await db.doc('est/U1').set(v);return 'ok'}catch(e){return e.code}}
      o.push(await t({status:'active',until:T.fromMillis(s.until.toMillis()+864e5*30)}));
      o.push(await t({status:'trial',until:s.until}));
      o.push(await t({status:'active',until:s.until,extra:1}));
      o.push(await t({status:'active'}));
      o.push(await t({status:'active',until:s.until}));
      try{await db.doc('est/U1').delete();o.push('ok')}catch(e){o.push(e.code)}
      return o}""")
    b.ok("Reglas: el dueño no puede alargar su fecha, cambiar el estado, agregar claves ni borrar est", r == ["permission-denied"] * 4 + ["ok", "permission-denied"], r)

    # 9) Registro: est va en el mismo lote que subs, con los mismos valores
    def registrar(negar=None):
        p = b.abrir("/app/?nuevo=1", {}, None, espera=1500, antes=VIGIA, negar=negar)
        p.evaluate("""()=>{document.querySelector('#suT [data-k="lavacar"]').click();
          document.getElementById('suN').value='Lavacar Estado';document.getElementById('suP').value='Dueña de Prueba';
          document.getElementById('suW').value='8888 7777';document.getElementById('suE').value='estado@prueba.test';document.getElementById('suK').value='secreta123';
          document.getElementById('suGo').click()}""")
        p.wait_for_timeout(2500)
        return p
    p = registrar()
    w = p.evaluate("()=>window.__WRITES.map(function(x){return x[1]})")
    sub, est = doc(p, "subs/UNUEVO"), doc(p, "est/UNUEVO")
    b.ok("Registro: escribe biz, pub, subs y est en el mismo lote", w[:4] == ["biz/UNUEVO", "pub/lavacar-estado", "subs/UNUEVO", "est/UNUEVO"], w[:6])
    b.ok("Registro: est = {status: trial, until de subs}", est and sorted(est) == ["status", "until"] and est["status"] == "trial" and sub and est["until"] == sub["until"], [est, sub and sub.get("until")])
    b.ok("Registro: entra a la app, sin errores ni rechazos", p.evaluate("()=>document.getElementById('main').classList.contains('on')") and not p.errs and not p.evaluate(NEG), [p.errs[:2], p.evaluate(NEG)])
    # con reglas viejas (est no existe en las reglas): el lote falla y se repite sin est
    p = registrar(negar=["est/"])
    b.ok("Registro con reglas viejas: igual crea biz, pub y subs (sin est) y entra a la app",
         doc(p, "biz/UNUEVO") and doc(p, "pub/lavacar-estado") and doc(p, "subs/UNUEVO") and not doc(p, "est/UNUEVO") and p.evaluate("()=>document.getElementById('main').classList.contains('on')"),
         p.evaluate("()=>Object.keys(window.__DB)"))
    b.ok("…sin errores de JS", not p.errs, p.errs[:2])
