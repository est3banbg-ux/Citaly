"""Admin nuevo · prender el asistente de WhatsApp a un negocio (subs.asist, 26 dic 2026).
Viene apagado; se prende y se quita desde la ficha, preguntando antes; escribe solo ese campo; Cancelar no escribe;
una demo no lo ofrece; y cambiar el plan, activar el extra o guardar la ficha no lo apagan."""
from ayuda import Banco, nuevo, datos, errores

B = '#ed [data-asis]'
W = "()=>window.__WRITES.filter(w=>/^(subs|biz|pub|est)\\//.test(w[1]))"
A = "()=>(window.__DB['subs/b_full']||{}).asist"

with Banco() as b:
    p = nuevo(b, hash_="negocio/b_full", espera=2200)
    b.ok("De fábrica está apagado", "Sin habilitar" in p.text_content("#fAsis") and p.text_content(B) == "Prender asistente", p.text_content("#fAsis"))
    p.evaluate("()=>{window.__CQ=[false]}"); p.evaluate("s=>document.querySelector(s).click()", B); p.wait_for_timeout(700)
    b.ok("Cancelar no escribe nada", p.evaluate(W) == [] and p.evaluate(A) is None, p.evaluate(W))
    p.evaluate("s=>document.querySelector(s).click()", B); p.wait_for_timeout(1000)
    b.ok("Prender: escribe solo subs.asist, sin tocar lo demás", [list(x)[:3] for x in p.evaluate(W)] == [["set", "subs/b_full", {"asist": True}]] and p.evaluate("()=>{var s=window.__DB['subs/b_full'];return s.status==='active'&&!!s.until&&!!s.tier}"), p.evaluate(W))
    b.ok("Sin Worker nunca confirma", "no confirmó" in p.text_content("#fAsis") and p.text_content(B) == "Reintentar confirmación", p.text_content("#fAsis"))
    p.evaluate("s=>document.querySelector(s).click()", '#ed [data-u="waa"]'); p.wait_for_timeout(1000)
    p.evaluate("()=>{window.__PQ=['3','']}"); p.evaluate("s=>document.querySelector(s).click()", '#ed [data-u="pf"]'); p.wait_for_timeout(1000)
    b.ok("El extra y el cambio de plan no lo apagan", p.evaluate(A) is True and p.evaluate("()=>window.__DB['subs/b_full'].tier") == "nitro", p.evaluate("()=>window.__DB['subs/b_full']"))
    p.evaluate("()=>{var e=document.getElementById('eA');e.value+=' x';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}"); p.wait_for_timeout(200)
    p.evaluate("()=>document.getElementById('eGo').click()"); p.wait_for_timeout(1500)
    b.ok("Guardar la ficha tampoco", p.evaluate(A) is True and any(x[1] == "biz/b_full" for x in p.evaluate(W)), p.evaluate(A))
    p.evaluate("()=>{location.hash='#negocio/b_full'}"); p.wait_for_timeout(900)
    p.evaluate("s=>document.querySelector(s).click()", B); p.wait_for_timeout(1000)
    b.ok("El reintento sin Worker no invierte el estado guardado", p.evaluate(A) is True and "no confirmó" in p.text_content("#fAsis"), p.evaluate(A))
    b.ok("Sin errores de JS", not errores(p), errores(p)[:2])
    p = nuevo(b, hash_="negocio/b_demo", espera=2200)
    b.ok("Una demo no lo ofrece", p.locator(B).count() == 0)
