"""Citaly Studio: lo que encontró la revisión independiente del 26 dic 2026, para que no vuelva.
Barra vieja destapada, qué pasa si algo falla con la reserva empezada, zonas con días propios, píxel, foco del teclado, fotos lentas y hora vencida."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda_studio import *
from comun.base import Banco

D1 = dia(1); PX = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
DOS = [{"k": 0, "n": "Carlos", "sv": [], "days": []}, {"k": 1, "n": "Luis", "sv": [], "days": []}]
hasta_repaso = lambda p: (lista(p), persona(p, "Luis"), a_servicio(p), servicio(p, 0), dia_hora(p, D1, "10:00"), a_repaso(p), datos_cliente(p))
foco = "()=>{var a=document.getElementById('cstudio').shadowRoot.activeElement;return a?(a.dataset.i||a.dataset.s||a.dataset.t||a.id||a.tagName):''}"

with Banco() as b:
    # 1) La barra vieja nunca queda destapada: antes se podía guardar una cita a ciegas desde la portada
    p = abre(b, studio(pros=DOS)); hasta_repaso(p); poner(p, "biz/U1/slots/%s_1000_1" % D1, {"date": D1, "t": "1000", "job": "OTRA9"}); confirma(p)
    p.click(Q + '#hrs button[data-t="10:30"]'); p.click(Q + "#bk"); p.wait_for_timeout(500); p.click(Q + ".inf"); p.wait_for_timeout(400)
    b.ok("De una hora ocupada a «Más del negocio»: la barra vieja no sale", not p.is_visible("#nx") and p.is_visible("#go1") and not jobs(p))
    p.click("#go1"); lista(p); persona(p, "Luis"); a_servicio(p); p.click(Q + '#hrs button[data-t="11:00"]'); a_repaso(p); confirma(p); arriba(p, "done"); b.ok("Al volver sigue donde iba y se reserva una sola", len(jobs(p)) == 1 and not p.errs, [jobs(p), p.errs]); p.context.close()

    # 2) Algo falla con la reserva empezada: sigue la página de siempre
    p = abre(b, studio(pros=DOS), espera=700); p.wait_for_function("()=>window.CitalyStudio&&CitalyStudio.abierto"); p.evaluate("()=>{window.__f=crc;crc=function(){if(CitalyStudio.abierto)throw new Error('a propósito');return __f.apply(null,arguments)}}"); p.wait_for_timeout(3000)
    b.ok("Falla en la entrada: sale el paso de servicios de siempre, sin panel encima", not se_ve(p) and p.is_visible("#s-svc") and p.is_visible("#nx"))
    elegir_servicios(p, [0]); siguiente(p, 600); elegir_dia_hora(p, D1, "09:00"); siguiente(p); llenar_datos(p); siguiente(p); confirmar(p); b.ok("…y ahí se reserva", len(jobs(p)) == 1 and p.is_visible("#ok"), jobs(p)); p.context.close()
    p = abre(b, studio(pros=DOS)); lista(p); persona(p, "Luis"); a_servicio(p); p.evaluate("()=>{window.__o=gOf;gOf=function(s){if(CitalyStudio.abierto)throw new Error('a propósito');return __o(s)}}"); servicio(p, 0); p.wait_for_timeout(300)
    b.ok("Falla al marcar un servicio: sigue en la página de siempre con el servicio marcado", not se_ve(p) and p.is_visible("#s-svc") and p.evaluate("()=>S.pick") == [0], p.evaluate("()=>S.pick")); p.context.close()
    p = abre(b, studio(pros=DOS)); hasta_repaso(p); p.evaluate("()=>{Element.prototype.animate=function(){throw new Error('a propósito')}}"); confirma(p)
    b.ok("Falla al celebrar: la cita quedó y sale el «¡Listo!» de siempre", len(jobs(p)) == 1 and p.is_visible("#ok") and p.is_visible("#mylink") and not se_ve(p), jobs(p)); p.context.close()

    # 3) Domicilio con una zona que solo atiende un día que ya no cabe
    d = studio(pros=DOS, home=True, ahead=1, zones=[{"n": "Centro", "fee": 0}, {"n": "Lejos", "fee": 3000, "days": [4]}])
    p = abre(b, d); lista(p); persona(p, "Carlos"); a_servicio(p); servicio(p, 0); p.select_option("#zsel", "1"); p.fill("#ad", "Casa"); p.wait_for_timeout(200); p.click(Q + "#c2"); p.wait_for_timeout(300)
    b.ok("Dirección muy corta: dice qué falta", "dirección" in p.inner_text(Q + "#faltaL"), p.inner_text(Q + "#faltaL")); p.fill("#ad", "Casa verde, portón blanco"); p.wait_for_timeout(200)
    b.ok("La zona sin campo se explica con sus días", "Lejos atendemos jueves" in p.inner_text(Q + "#vacio"), p.inner_text(Q + "#vacio"))
    p.click(Q + "#bk"); p.wait_for_timeout(400); p.evaluate("()=>loadBusy()"); p.wait_for_timeout(400); b.ok("Al volver no queda atrapado: se puede entrar otra vez a cambiar la zona", not p.is_disabled(Q + "#pick .pie>.cta"), cta(p))
    a_servicio(p); p.select_option("#zsel", "0"); p.wait_for_timeout(300); dia_hora(p, D1, "09:00"); b.ok("Con la otra zona ya hay horas", p.evaluate("()=>S.t") == "09:00"); p.context.close()

    # 4) El píxel del negocio cuenta «empezó a reservar» solo cuando empieza
    p = abre(b, studio(pros=DOS, px="123456789012345"), antes="window.__ev=[];"); p.evaluate("()=>{window.__p=pxEv;pxEv=function(e){__ev.push(e);return __p.apply(null,arguments)}}"); lista(p); a = p.evaluate("()=>[PXI,__ev]"); persona(p, "Carlos"); a_servicio(p)
    b.ok("InitiateCheckout no sale con solo abrir; sale al pasar a servicios, una vez", a == [False, []] and p.evaluate("()=>__ev") == ["InitiateCheckout"], [a, p.evaluate("()=>__ev")])

    # 5) Teclado: el foco no se pierde
    b.ok("Al abrir servicios el foco está en el título", p.evaluate(foco) == "qs", p.evaluate(foco)); p.focus(Q + '#svs .sv[data-i="1"]'); p.keyboard.press("Enter"); p.wait_for_timeout(250); f1 = p.evaluate(foco)
    p.focus(Q + '#days button[data-s="%s"]' % D1); p.keyboard.press("Enter"); p.wait_for_timeout(200); f2 = p.evaluate(foco); p.focus(Q + '#hrs button[data-t="09:00"]'); p.keyboard.press("Enter"); p.wait_for_timeout(200)
    b.ok("Al marcar servicio, día y hora con el teclado, sigue en el mismo botón", [f1, f2, p.evaluate(foco)] == ["1", D1, "09:00"], [f1, f2, p.evaluate(foco)])
    a_repaso(p); p.focus(Q + '#frase [data-ir="hora"]'); p.keyboard.press("Space"); p.wait_for_timeout(500); b.ok("La frase del repaso sirve con la barra espaciadora", not p.evaluate("()=>document.getElementById('cstudio').shadowRoot.getElementById('rev').classList.contains('up')")); p.context.close()

    # 6) Fotos que llegan mientras tapa el panel
    p = abre(b, studio({"eq": {"0": {"at": 0, "foto": "f0"}}}, pros=DOS, fotos={"f0": PX}), antes="window.__suelta=null;(function(){var t=setInterval(function(){if(!window.firebase)return;clearInterval(t);var o=firebase.firestore().doc;firebase.firestore().doc=function(r){var d=o(r);if(r.indexOf('/fotos/')>0){var g=d.get;d.get=function(){return new Promise(function(ok){__suelta=function(){g().then(ok)}})}}return d}},1)})();")
    lista(p); persona(p, "Carlos"); frenada = p.evaluate("()=>!!__suelta"); p.click(Q + "#pick .pie>.cta"); p.wait_for_timeout(150); p.evaluate("()=>__suelta&&__suelta()"); arriba(p, "book"); p.wait_for_timeout(300)
    b.ok("La foto que llegó durante el barrido sale", frenada and p.locator(Q + "#hero img").count() == 1, [frenada, p.inner_html(Q + "#hero")[:80]]); p.context.close()

    # 7) Una hora que ya pasó no se guarda; pasar a otra persona sin esa hora lo dice
    p = abre(b, studio(pros=DOS)); lista(p); persona(p, "Luis"); a_servicio(p); servicio(p, 0); dia_hora(p, dia(0), "08:00"); a_repaso(p); datos_cliente(p); p.evaluate("()=>__AVANZAR(3*3600e3)"); confirma(p)
    b.ok("Repaso abierto tres horas: la hora de hoy ya pasó, no se guarda y se avisa", not jobs(p) and "ya no está libre" in p.inner_text(Q + "#choque"), [jobs(p), p.inner_text(Q + "#choque")]); p.context.close()
    d = studio(pros=DOS, wa=""); d["biz/U1/slots/%s_0900" % D1] = {"date": D1, "t": "0900", "job": "OTRA1"}
    p = abre(b, d); lista(p); persona(p, "Luis"); a_servicio(p); servicio(p, 0); dia_hora(p, D1, "09:00"); p.click(Q + "#bk"); p.wait_for_timeout(400); persona(p, "Carlos"); a_servicio(p)
    b.ok("Carlos no tiene libre esa hora: se dice", "9:00 am" in p.inner_text(Q + "#choque"), p.inner_text(Q + "#choque")); p.click(Q + '#hrs button[data-t="10:00"]'); a_repaso(p); datos_cliente(p); confirma(p); arriba(p, "done")
    b.ok("Negocio sin WhatsApp: no sale un botón que no lleva a nadie", not p.is_visible(Q + "#c3") and p.is_visible(Q + "#c5")); p.context.close()

    # 8) Celular viejo, sin lo que el diseño necesita
    p = abre(b, studio(), espera=600, reglas=False, antes="(function(){var o=CSS.supports.bind(CSS);CSS.supports=function(a,v){return /cqh|color-mix/.test(a+v)?false:o.apply(null,arguments)}})();")
    b.ok("Un iPhone que no entiende el diseño ve la página de siempre", not se_ve(p) and p.is_visible("#go1")); p.context.close()
