"""Citaly Studio y la ficha del admin: el diseño lo cambia el dueño en su app. Si publica mientras la ficha está abierta, guardar la ficha
no puede devolver el diseño viejo (traía fotos que ya se borraron) ni quitarlo. En el admin nuevo y en el clásico."""
from ayuda import *

VIEJO = {"v": 1, "on": True, "tema": "cuadros", "pal": "vitral", "eq": {"0": {"at": 11, "foto": "s0_vieja"}}}
NUEVO = {"v": 1, "on": True, "tema": "espejos", "pal": "pitaya", "eq": {"0": {"at": 11, "foto": "s0_nueva"}}}
TOCA = """()=>{var e=document.getElementById('eA');e.value='Otra dirección';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}"""
PUBLICA = """(s)=>{var d=firebase.firestore(),w=Object.assign({},BIZ.b_full.web||{});if(s)w.studio=s;else delete w.studio;return Promise.all([d.doc('biz/b_full').update({web:w}),d.doc('pub/'+BIZ.b_full.slug).update({web:w})]).then(()=>true)}"""


def abre_ficha(b, cual, st):
    d = datos()
    if st:
        d["biz/b_full"]["web"]["studio"] = st
    if cual == "nuevo":
        return nuevo(b, d, hash_="negocio/b_full", espera=1500)
    p = clasico(b, d, espera=1300); p.evaluate("()=>openEd('b_full')"); p.wait_for_timeout(500)
    return p


def guarda(p):
    p.evaluate("()=>{window.__WRITES.length=0;document.getElementById('eGo').click()}"); p.wait_for_timeout(1300)
    ws = [w for w in p.evaluate("()=>window.__WRITES.map(w=>[w[0],w[1],w[2]])") if w[0] != "delete" and "/fotos/" not in w[1]]
    z = lambda pre: [w[2] for w in ws if w[1].startswith(pre) and "web" in w[2]]
    return [(x[-1]["web"].get("studio", "sin") if x else "no guardó") for x in (z("biz/"), z("pub/"))]


with Banco() as b:
    for cual in ("nuevo", "clasico"):
        for nombre, antes, despues in (("publicó otro diseño", VIEJO, NUEVO), ("lo publicó por primera vez", None, NUEVO), ("no hizo nada", VIEJO, VIEJO), ("nunca usó Studio", None, None), ("lo quitó", VIEJO, None)):
            p = abre_ficha(b, cual, antes); p.evaluate(TOCA)
            if despues != antes:
                p.evaluate(PUBLICA, despues); p.wait_for_timeout(300)
            r = guarda(p); b.ok("[%s] Ficha abierta y el dueño %s: queda lo del dueño" % (cual, nombre), r == [despues or "sin"] * 2, r); p.context.close()
        # publica en el ratito que tarda en guardarse la ficha (mientras se revisan los correos)
        p = abre_ficha(b, cual, VIEJO); p.evaluate(TOCA); p.evaluate("""()=>{var o=db.doc;db.doc=function(x){var r=o.call(db,x);if(/^own\\//.test(x)){var g=r.get;r.get=function(){return new Promise(k=>setTimeout(()=>k(g.call(r)),900))}}return r}}""")
        p.evaluate("()=>document.getElementById('eGo').click()"); p.wait_for_timeout(250); p.evaluate(PUBLICA, NUEVO); p.wait_for_timeout(2200)
        r = p.evaluate("()=>{var B=window.__DB['biz/b_full'],P=window.__DB['pub/'+B.slug];return [B.web.studio,P.web.studio,B.addr]}"); b.ok("[%s] El dueño publica mientras se está guardando la ficha: queda lo del dueño" % cual, r == [NUEVO, NUEVO, "Otra dirección"], r); p.context.close()
