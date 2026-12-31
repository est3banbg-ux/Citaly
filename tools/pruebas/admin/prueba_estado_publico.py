"""Admin nuevo y el estado público est/{id} (seguridad del 30 nov).
- Más → Enlaces: «Revisar estado público» solo lee; «Sincronizar estado público» escribe SOLO en est/ lo que falta o no calza,
  dice cuántos creó / corrigió / ya estaban bien, y la segunda vez no escribe nada.
- Un negocio sin subs recibe est {null, null} (su página sale cerrada, como antes).
- Pausar, reactivar, registrar mensualidad, plan/fecha y borrar escriben est en el MISMO lote que subs.
- Con las reglas viejas (est sin regla todavía) esas acciones se hacen igual, sin est."""
import datetime, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, nuevo, datos, errores, T0, ADMIN, RELOJ

CLICK = "s=>{var e=document.querySelector(s);if(!e)throw new Error('no encontré '+s);e.click()}"
EST = "()=>Object.keys(window.__DB).filter(function(k){return k.indexOf('est/')===0}).sort()"
WR = "()=>window.__WRITES.map(function(x){return [x[0],x[1]]})"


def est(p, id_):
    return p.evaluate("i=>{var e=window.__DB['est/'+i],s=window.__DB['subs/'+i];function m(u){return u&&u.toMillis?u.toMillis():u}return {e:e?[Object.keys(e).sort().join(),e.status,m(e.until)]:null,s:s?[s.status==null?null:s.status,m(s.until)]:null}}", id_)


def calza(p, id_):
    x = est(p, id_)
    return bool(x["e"]) and x["e"][0] == "status,until" and (x["s"] or [None, None]) == x["e"][1:]


with Banco() as b:
    p = nuevo(b, datos(), hash_="mas/enlaces", espera=2000)
    p.evaluate("()=>{window.__WRITES.length=0}")
    p.evaluate(CLICK, '#masEnl [data-l="est"]'); p.wait_for_timeout(800)
    t = p.inner_text("#estRes")
    b.ok("Revisar: dice cuántos faltan (todos, todavía no hay est)", "10 por arreglar" in t and "10 faltan" in t, t)
    b.ok("Revisar: nombra a los que no tienen mensualidad", "Uñas Bella" in t, t)
    b.ok("Revisar: no escribe nada", not p.evaluate(WR), p.evaluate(WR))

    p.evaluate(CLICK, '#masEnl [data-l="sync"]'); p.wait_for_timeout(1000)
    t = p.inner_text("#estRes")
    w = p.evaluate(WR)
    b.ok("Sincronizar: Creados 10 · Corregidos 0 · bien 0", "Creados: 10" in t and "Corregidos: 0" in t and "bien: 0" in t, t)
    b.ok("Sincronizar: solo escribe en est/", w and all(x[1].startswith("est/") and x[0] == "set" for x in w), w)
    ids = [k.split("/")[1] for k in datos() if k.startswith("biz/") and k.count("/") == 1]
    b.ok("Sincronizar: cada negocio queda con su est igual a su subs", all(calza(p, i) for i in ids if i != "b_nosub"), [(i, est(p, i)) for i in ids if not calza(p, i)][:3])
    b.ok("Negocio sin subs: est {null, null} (su página sale cerrada, como antes)", est(p, "b_nosub")["e"] == ["status,until", None, None], est(p, "b_nosub"))

    p.evaluate("()=>{window.__WRITES.length=0}")
    p.evaluate(CLICK, '#masEnl [data-l="sync"]'); p.wait_for_timeout(1000)
    t = p.inner_text("#estRes")
    b.ok("Sincronizar otra vez: no escribe nada (Creados 0 · Corregidos 0 · 10 bien)", not p.evaluate(WR) and "Creados: 0" in t and "Corregidos: 0" in t and "bien: 10" in t, [t, p.evaluate(WR)])

    # Un est que no calza (p. ej. un pago que entró con el Worker viejo)
    p.evaluate("()=>{window.__DB['est/b_paga']={status:'trial',until:firebase.firestore.Timestamp.fromMillis(1)};window.__DB['est/b_full']={status:'active',until:window.__DB['subs/b_full'].until,x:1}}")
    p.evaluate(CLICK, '#masEnl [data-l="est"]'); p.wait_for_timeout(800)
    t = p.inner_text("#estRes")
    b.ok("Revisar: encuentra los 2 que no calzan (fecha vieja y una clave de más)", "2 por arreglar" in t and "2 no calzan" in t and "Polarizados Sol" in t, t)
    p.evaluate("()=>{window.__WRITES.length=0}")
    p.evaluate(CLICK, '#masEnl [data-l="sync"]'); p.wait_for_timeout(1000)
    t = p.inner_text("#estRes")
    b.ok("Sincronizar: corrige esos 2 y nada más", "Corregidos: 2" in t and sorted(x[1] for x in p.evaluate(WR)) == ["est/b_full", "est/b_paga"] and calza(p, "b_paga") and calza(p, "b_full"), [t, p.evaluate(WR)])
    b.ok("Sin errores de JS", not errores(p), errores(p)[:3])

    # Acciones de la ficha: est en el MISMO lote que subs
    def ficha(id_, d=None, negar=None):
        if negar:  # como nuevo(), pero con colecciones que responden permission-denied
            p = b.abrir("/admin/nuevo/#negocio/" + id_, d or datos(), ADMIN, espera=2000, antes=RELOJ % T0 + ";", negar=negar)
        else:
            p = nuevo(b, d or datos(), hash_="negocio/" + id_, espera=2000)
        p.evaluate("()=>{window.__WRITES.length=0}")
        return p
    p = ficha("b_paga")
    p.evaluate(CLICK, '#ed [data-u="off"]'); p.wait_for_timeout(1000)
    w = p.evaluate(WR)
    b.ok("Pausar: subs y est juntos (mismo lote)", w[:2] == [["update", "subs/b_paga"], ["set", "est/b_paga"]] and est(p, "b_paga")["e"][1] == "suspended" and calza(p, "b_paga"), [w, est(p, "b_paga")])
    p = ficha("b_pausa")
    p.evaluate(CLICK, '#ed [data-u="on"]'); p.wait_for_timeout(1000)
    b.ok("Reactivar: est pasa a «active» con la misma fecha de subs", est(p, "b_pausa")["e"][1] == "active" and calza(p, "b_pausa"), est(p, "b_pausa"))
    p = ficha("b_tend")
    p.evaluate("()=>{window.__PQ=['2','9900']}")
    p.evaluate(CLICK, '#ed [data-u="pay"]'); p.wait_for_timeout(1000)
    w = p.evaluate(WR)
    b.ok("Registrar mensualidad: subs, est y el pago en el mismo lote; est = active con la fecha nueva", [x[1] for x in w[:2]] == ["subs/b_tend", "est/b_tend"] and est(p, "b_tend")["e"][1] == "active" and calza(p, "b_tend"), [w, est(p, "b_tend")])
    p = ficha("b_full")
    # El reloj T0 sigue el día de ejecución. Vencer en 45 días, a las 23:59 de Costa Rica.
    cr = datetime.timezone(datetime.timedelta(hours=-6))
    vence = (datetime.datetime.fromtimestamp(T0 / 1000, cr) + datetime.timedelta(days=45)).replace(hour=23, minute=59)
    p.evaluate("fecha=>{window.__PQ=['3',fecha]}", vence.date().isoformat())
    p.evaluate(CLICK, '#ed [data-u="pf"]'); p.wait_for_timeout(1000)
    estado = est(p, "b_full")
    b.ok("Plan y fecha: vencimiento exacto en est y subs, plan Nitro y escrituras consecutivas",
         calza(p, "b_full") and estado["e"][2] == int(vence.timestamp() * 1000) > T0 + 30 * 864e5
         and p.evaluate("()=>window.__DB['subs/b_full'].tier") == "nitro"
         and p.evaluate(WR)[:2] == [["set", "subs/b_full"], ["set", "est/b_full"]], [estado, p.evaluate(WR)])
    p = ficha("b_demo")
    p.evaluate("()=>{window.__PQ=['BORRAR']}")
    p.evaluate("()=>{window.__DB['est/b_demo']={status:'active',until:null}}")
    p.evaluate(CLICK, '#ed [data-u="del"]'); p.wait_for_timeout(1800)
    b.ok("Borrar negocio: también borra su est", not p.evaluate("()=>!!window.__DB['est/b_demo']") and not p.evaluate("()=>!!window.__DB['subs/b_demo']"))

    # Reglas viejas: est todavía no tiene regla → las acciones se hacen igual (sin est)
    p = ficha("b_paga", negar=["est/"])
    p.evaluate(CLICK, '#ed [data-u="off"]'); p.wait_for_timeout(1000)
    b.ok("Reglas viejas: Pausar funciona igual (subs suspended, sin est)", p.evaluate("()=>window.__DB['subs/b_paga'].status") == "suspended" and not p.evaluate("()=>!!window.__DB['est/b_paga']"))
    p = ficha("b_tend", negar=["est/"])
    p.evaluate("()=>{window.__PQ=['1','500']}")
    p.evaluate(CLICK, '#ed [data-u="pay"]'); p.wait_for_timeout(1000)
    b.ok("Reglas viejas: Registrar mensualidad funciona igual (con su pago)", p.evaluate("()=>window.__DB['subs/b_tend'].status") == "active" and p.evaluate("()=>Object.keys(window.__DB).some(function(k){return k.indexOf('payments/auto')===0})"))
    b.ok("Reglas viejas: sin errores de JS", not errores(p), errores(p)[:3])
