"""Admin nuevo · «Extra +300 respuestas» del asistente de WhatsApp (subs.asistMas, contrato 2, punto 11, 26 dic 2026).
Arranque 0, 1 o 2; Turbo 0 o 1; Nitro y la prueba gratis, sin botón. Sale junto a «Prender asistente», solo si está prendido o si ya tiene
extra. Pregunta antes, escribe solo ese campo de uno en uno, y ni el plan, ni el extra de recordatorios, ni guardar la ficha lo tocan.
Lo guardado que pase del máximo del plan no cuenta (igual que en el Worker) y la ficha lo dice."""
from ayuda import Banco, nuevo, datos, errores
from bot_falso import bot

A, X, Q = '#ed [data-asis]', '#ed [data-asismas="1"]', '#ed [data-asismas="-1"]'
W = "()=>window.__WRITES.filter(w=>/^(subs|biz|pub|est)\\//.test(w[1]))"
S = "()=>window.__DB['subs/b_full']||{}"
MAS = "Extra +300 respuestas"
toca = lambda p, s, t=1000: (p.evaluate("s=>{var b=document.querySelector(s);if(b)b.click()}", s), p.wait_for_timeout(t))
texto = lambda p, s: (p.text_content(s) or "") if p.locator(s).count() else "(no está)"
hay = lambda p: (p.locator(X).count(), p.locator(Q).count())
escrito = lambda p: [list(x)[:3] for x in p.evaluate(W)]
solo = lambda n: [["set", "subs/b_full", {"asistMas": n}]]
limpia = lambda p: p.evaluate("()=>{window.__WRITES.length=0;window.__CONF=[];window.__CQ=[]}")


def pon(p, **k):
    p.evaluate("k=>db.doc('subs/b_full').set(k,{merge:true})", k); p.wait_for_timeout(600); limpia(p)


with Banco() as b:
    p = nuevo(b, hash_="negocio/b_full", espera=2200)
    bot(p)  # con el 0017, la ficha espera a que el asistente confirme
    pon(p, status="active", plan="mensual", tier="arranque")
    b.ok("Con el asistente apagado y sin extra, no se ofrece", p.locator(A).count() == 1 and hay(p) == (0, 0))
    toca(p, A); b.ok("Al prenderlo sale «Extra +300 respuestas», justo después", texto(p, X) == MAS and hay(p) == (1, 0) and p.evaluate("s=>document.querySelector(s).nextElementSibling===document.querySelector('#ed [data-asismas]')", A), [texto(p, X), hay(p)])
    # Arranque: 0, 1 o 2
    limpia(p); p.evaluate("()=>{window.__CQ=[false]}"); toca(p, X, 700)
    b.ok("Cancelar no escribe nada", escrito(p) == [] and "asistMas" not in p.evaluate(S), escrito(p))
    toca(p, X)
    b.ok("Arranque, el primero: escribe solo asistMas en 1, sin tocar lo demás", escrito(p) == solo(1) and p.evaluate("()=>{var s=window.__DB['subs/b_full'];return s.asist===true&&s.status==='active'&&!!s.until&&s.tier==='arranque'}"), escrito(p))
    b.ok("La ficha dice 1 de 2, y ofrece otro más y quitar uno", "1 de 2" in texto(p, "#fAsis") and texto(p, X) == MAS and texto(p, Q) == "Quitar extra +300", [texto(p, "#fAsis"), hay(p)])
    limpia(p); toca(p, X); b.ok("Arranque, el segundo: asistMas en 2", escrito(p) == solo(2), escrito(p))
    b.ok("Con 2 de 2 ya no se ofrece otro, solo quitar", "2 de 2" in texto(p, "#fAsis") and hay(p) == (0, 1), [texto(p, "#fAsis"), hay(p)])
    limpia(p); toca(p, Q); b.ok("Quitar va de uno en uno: de 2 a 1", escrito(p) == solo(1) and hay(p) == (1, 1), [escrito(p), hay(p)])
    # Turbo: 0 o 1
    pon(p, tier="turbo", asistMas=0); b.ok("Turbo sin extra: se ofrece", hay(p) == (1, 0), hay(p))
    toca(p, X); b.ok("Turbo: escribe 1 y ya no ofrece otro", escrito(p) == solo(1) and "1 de 1" in texto(p, "#fAsis") and hay(p) == (0, 1), [escrito(p), texto(p, "#fAsis"), hay(p)])
    # nada más lo toca
    toca(p, '#ed [data-u="waa"]'); p.evaluate("()=>{window.__PQ=['3','']}"); toca(p, '#ed [data-u="pf"]')
    p.evaluate("()=>{var e=document.getElementById('eA');e.value+=' x';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}"); p.wait_for_timeout(200)
    p.evaluate("()=>document.getElementById('eGo').click()"); p.wait_for_timeout(1500)
    b.ok("Ni el otro extra, ni cambiar el plan, ni guardar la ficha lo tocan", p.evaluate(S).get("asistMas") == 1 and p.evaluate(S).get("tier") == "nitro", p.evaluate(S))
    p.evaluate("()=>{location.hash='#negocio/b_full'}"); p.wait_for_timeout(900)
    b.ok("Subió a Nitro con un extra guardado: sin botón, y dice que no cuenta", hay(p) == (0, 0) and "no cuenta" in texto(p, "#fAsis"), [texto(p, "#fAsis"), hay(p)])
    # apagado con extra
    pon(p, tier="arranque", asistMas=1, asist=True); toca(p, A)
    b.ok("Apagar el asistente no borra el extra: se puede quitar, no poner otro", p.evaluate(S).get("asist") is False and p.evaluate(S).get("asistMas") == 1 and hay(p) == (0, 1), [p.evaluate(S), hay(p)])
    limpia(p); toca(p, Q)
    b.ok("Quitarlo: escribe asistMas en 0, y como está apagado ya no se ofrece", escrito(p) == solo(0) and hay(p) == (0, 0) and "extra" not in texto(p, "#fAsis"), [escrito(p), hay(p)])
    # cuántos cuentan en cada plan: (estado, guardado, cuentan, botones, aviso «no cuenta»)
    ARR, TUR, NIT, PRU = dict(status="active", plan="mensual", tier="arranque"), dict(status="active", plan="mensual", tier="turbo"), dict(status="active", plan="mensual", tier="nitro"), dict(status="trial", plan="trial", tier="arranque")
    for que, st, v, n, bot, av in (("Arranque", ARR, 0, 0, (1, 0), 0), ("Arranque", ARR, 5, 2, (0, 1), 1), ("Arranque", ARR, 21, 2, (0, 1), 1), ("Turbo", TUR, 2, 1, (0, 1), 1), ("Nitro", NIT, 0, 0, (0, 0), 0), ("Nitro", NIT, 1, 0, (0, 0), 1),
                                 ("Prueba", PRU, 0, 0, (0, 0), 0), ("Prueba", PRU, 1, 0, (0, 0), 1), ("sin plan anotado, mensual = Arranque", dict(ARR, tier=""), 1, 1, (1, 1), 0), ("sin plan anotado ni mensual = Nitro", dict(ARR, tier="", plan="otro"), 1, 0, (0, 0), 1),
                                 ("Arranque", ARR, True, 0, (1, 0), 0), ("Arranque", ARR, "1", 0, (1, 0), 0), ("Arranque", ARR, -1, 0, (1, 0), 0), ("Arranque", ARR, 1.5, 0, (1, 0), 0)):
        pon(p, asist=True, asistMas=v, **st); t = texto(p, "#fAsis"); m = 2 if que.startswith(("Arr", "sin plan anotado, m")) else 1
        b.ok("%s con %r guardado: cuentan %d" % (que, v, n), hay(p) == bot and (("%d de %d" % (n, m)) in t) is bool(n) and ("no cuenta" in t) is bool(av), [t, hay(p)])
    pon(p, asist=True, asistMas=2, **TUR); toca(p, Q); b.ok("Turbo con 2 guardados: quitar uno lo deja en 0, no en otro que cuente", escrito(p) == solo(0), escrito(p))
    # el plan cambia con la pregunta abierta: no se pasa del máximo del plan de ahora
    pon(p, asist=True, asistMas=1, **ARR); p.evaluate("()=>{var c=window.confirm;window.confirm=function(){window.confirm=c;SUBS.b_full=Object.assign({},SUBS.b_full,{tier:'turbo'});return true}}"); toca(p, X, 700)
    b.ok("Si el plan bajó de máximo mientras preguntaba, no escribe", escrito(p) == [], escrito(p))
    b.ok("Nunca se escribió en lo público ni en el negocio por esto", not [x for x in p.evaluate("()=>window.__WRITES") if "asistMas" in str(x) and x[1] != "subs/b_full"])
    b.ok("En la ficha no queda ningún +400", "400" not in texto(p, "#fPlan"))
    b.ok("Sin errores de JS", not errores(p), errores(p)[:2])
    p.evaluate("()=>db.doc('subs/b_full').set({demo:true},{merge:true})"); p.wait_for_timeout(700)
    b.ok("Si pasa a demo con la ficha abierta, los botones se quitan", hay(p) == (0, 0) and p.locator(A).count() == 0)
    p = nuevo(b, hash_="negocio/b_demo", espera=2200)
    b.ok("Una demo no lo ofrece", hay(p) == (0, 0))
