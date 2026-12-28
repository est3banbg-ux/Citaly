"""El editor de Studio con internet malo: una respuesta que llega tarde nunca borra fotos que se están usando, y si otro aparato publica
mientras suben las fotos se vuelve a preguntar. Todo inventado."""
from ayuda_studio_editor import *

ST = {"v": 1, "on": True, "tema": "cuadros", "pal": "vitral", "eq": {"0": {"at": 11, "foto": "s0_a"}}}
EL = "document.getElementById('stuEd').shadowRoot"
RAPIDO = "(function(){var s=window.setTimeout;window.setTimeout=function(f,t){return s.call(window,f,window.__RAP&&t>=25000&&t<40000?300:t)}})();"
CUELGA = "()=>{window.__RAP=1;window.__SUELTA=[];var o=db.batch;window.__ob=o;db.batch=function(){var x=o.apply(db,arguments),c=x.commit;x.commit=function(){return new Promise(function(ok,no){window.__SUELTA.push(function(si){if(si===false)no(new Error('permission-denied'));else c.call(x).then(ok,no)})})};return x}}"
LIBRE = "()=>{db.batch=window.__ob;window.__RAP=0}"
# las fotos se guardan al momento en la copia local (como Firestore) y se confirman cuando se sueltan
LENTA = "()=>{window.__F=[];var o=db.doc;db.doc=function(x){var r=o.apply(db,arguments);if(/\\/fotos\\//.test(x)){var s=r.set;r.set=function(){return s.apply(r,arguments).then(function(){return new Promise(function(ok){window.__F.push(ok)})})}}return r}}"
FOTOS = "()=>Object.keys(window.__DB).filter(k=>k.indexOf('pub/prueba/fotos/')===0).map(k=>k.split('/').pop())"
ROTAS = "()=>{var e=window.__DB['pub/prueba'].web.studio.eq;return Object.keys(e).filter(k=>e[k].foto&&!window.__DB['pub/prueba/fotos/'+e[k].foto])}"


def abre(p):
    p.evaluate("()=>{openSet('stu')}"); p.wait_for_function("()=>window.StudioEd&&StudioEd.abierto", timeout=9000); p.wait_for_timeout(450)


def persona(p, k):
    tab(p, "equipo")
    if p.query_selector(E + "#eAtras"): p.click(E + "#eAtras"); p.wait_for_timeout(150)
    p.click(E + '.pe[data-k="%d"]' % k)


def suelta(p, js, ms=500):
    p.evaluate("()=>{%s}" % js); p.wait_for_timeout(ms)


def listo(p):
    p.wait_for_function("()=>/reservar/.test(%s.getElementById('dlg').innerText)" % EL, timeout=6000)


with Banco() as b:
    # ---------- la confirmación de la primera llega mientras suben las fotos de la segunda ----------
    for deshace in (False, True):
        n = " (después de Deshacer)" if deshace else ""; d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True, antes=RAPIDO); quitafondos(p); abre_editor(p)
        if deshace: sube(p, 0); p.wait_for_timeout(1100)
        else: p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(300)
        p.evaluate(CUELGA); p.click(E + "#pub"); p.wait_for_timeout(1100); b.ok("La primera queda sin confirmar" + n, "No pudimos confirmar" in aviso(p) and boton_pub(p) == ["Publicar", False], [aviso(p), boton_pub(p)])
        while deshace and not p.evaluate("()=>%s.getElementById('des').disabled" % EL): p.click(E + "#des"); p.wait_for_timeout(200)
        persona(p, 2); sube(p, 2); p.wait_for_timeout(1100); p.evaluate(LIBRE); p.evaluate(LENTA); p.click(E + "#pub"); p.wait_for_function("()=>window.__F.length>0", timeout=5000)
        suelta(p, "window.__SUELTA.forEach(f=>f())", 400); suelta(p, "window.__F.forEach(f=>f())", 100)
        for _ in range(8):      # si faltaba otra foto, también espera su turno
            if pregunta(p): break
            suelta(p, "window.__F.forEach(f=>f())", 250)
        listo(p); s, _ = guardado(b, p); b.ok("La segunda publica y ninguna foto queda rota" + n, p.evaluate(ROTAS) == [] and "foto" in s["eq"]["0"] and "foto" in s["eq"]["2"], [p.evaluate(ROTAS), s["eq"], p.evaluate(FOTOS)])
        responde(p, "ok"); b.ok("…y no sobra ninguna" + n, sorted(p.evaluate(FOTOS)) == sorted(e["foto"] for e in s["eq"].values() if e.get("foto")) and boton_pub(p) == ["Publicado", True], [p.evaluate(FOTOS), s["eq"], boton_pub(p)]); b.ok("Sin errores" + n, not p.errs, p.errs); p.context.close()

    # ---------- otro aparato publica mientras suben las fotos ----------
    d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True); quitafondos(p); abre_editor(p); sube(p, 2); p.wait_for_timeout(1100); p.evaluate(LENTA); p.click(E + "#pub"); p.wait_for_function("()=>window.__F.length>0", timeout=5000)
    p.evaluate("(s)=>{var w={web:{studio:s}};return Promise.all([db.doc('biz/'+BID).update(w),db.doc('pub/prueba').update(w),db.doc('pub/prueba/fotos/s0_a').delete()])}", dict(ST, tema="tarjetas", eq={})); p.wait_for_timeout(300); w = len(b.escrituras(p, "biz/U1")); suelta(p, "window.__F.forEach(f=>f())", 500)
    b.ok("Si otro publicó mientras subían las fotos, pregunta antes de poner lo suyo encima", "Tu página cambió" in pregunta(p) and len(b.escrituras(p, "biz/U1")) == w, pregunta(p)); responde(p, "si")
    for _ in range(12):
        if pregunta(p): break
        suelta(p, "window.__F.forEach(f=>f())", 250)
    listo(p); b.ok("…y al seguir quedan todas las fotos", p.evaluate(ROTAS) == [] and "foto" in guardado(b, p)[0]["eq"]["0"], [p.evaluate(ROTAS), p.evaluate(FOTOS)]); b.ok("Sin errores", not p.errs, p.errs); p.context.close()

    # ---------- el rechazo llega con el editor cerrado y vuelto a abrir ----------
    d, u = barberia(ST, {"s0_a": PIXEL}); p = abrir_app(b, d, u, espera=1200, sin_sw=True, antes=RAPIDO); abre_editor(p); p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(300); p.evaluate(CUELGA); p.click(E + "#pub"); p.wait_for_timeout(900)
    p.click(E + "#sale"); p.wait_for_function("()=>!StudioEd.abierto"); p.wait_for_timeout(350); abre(p); p.evaluate(LIBRE); suelta(p, "window.__SUELTA.forEach(f=>f(false))"); b.ok("Rechazo tardío con el editor reabierto: lo dice y la app vuelve a lo publicado", "No se pudo guardar" in aviso(p) and p.evaluate("()=>B.web.studio.tema") == "cuadros" and boton_pub(p) == ["Publicar", False], [aviso(p), boton_pub(p)])
    p.click(E + "#pub"); p.wait_for_timeout(500); b.ok("…y al publicar otra vez no le echa la culpa a otro aparato", "Tu página ya" in pregunta(p) or pregunta(p).startswith("Publicado"), pregunta(p)); b.ok("Sin errores", not p.errs, p.errs)
