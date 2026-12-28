"""Citaly Studio en la página de reservas (26 dic 2026): la cara es otra, la reserva es la misma.
Horas, precios, cupos y guardado los sigue haciendo r/index.html. Aquí: a quién le sale, la reserva completa, y qué pasa si algo falla."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda_studio import *
from comun.base import Banco

D1, D2 = dia(1), dia(2)
pide = lambda p: p.evaluate("()=>performance.getEntriesByType('resource').some(r=>r.name.indexOf('/studio/')>=0)")

with Banco() as b:
    # 1) A quién NO le sale: ni siquiera se baja
    base = studio(); sin = studio(); sin["pub/prueba"]["web"] = {}
    for nombre, d in [("Sin web.studio", sin), ("Apagado por el negocio (on:false)", studio({"on": False})), ("Encendido a medias (on:\"si\")", studio({"on": "si"})),
                      ("Plan Arranque", studio(tier="arranque")), ("Sin plan guardado", studio(tier="")), ("Detailing", studio(type="detailing")), ("Taller", studio(type="taller")),
                      ("Una sola persona", studio(pros=PROS[:1])), ("Con quién apagado", studio(quien=False)),
                      ("Con precio por vehículo", studio(mods={"vehiculo": True}, veh=[{"n": "Sedán", "p": 0}])), ("web.studio dañado", studio())]:
        if nombre == "web.studio dañado":
            d["pub/prueba"]["web"]["studio"] = "roto"
        p = abre(b, d, espera=500, reglas=False)
        b.ok(nombre + ": sale la página de siempre y no se baja nada de Studio", not se_ve(p) and not pide(p) and p.is_visible("#go1") and not p.errs, p.errs)
        p.context.close()
    p = abre(b, studio(), espera=500, reglas=False, antes="Object.defineProperty(window,'CITALY',{configurable:true,set:function(v){this._c=v},get:function(){if(this._c&&this._c.studio)this._c.studio.on=false;return this._c}});")
    b.ok("Con el interruptor general apagado (cfg.js) no sale para nadie", not se_ve(p) and p.is_visible("#go1"), p.errs); p.context.close()
    d = studio(); d["pub/prueba"]["open"] = False
    p = abre(b, d, espera=500, reglas=False); b.ok("Con las reservas en pausa sale el aviso de siempre", not se_ve(p) and p.is_visible("#closed")); p.context.close()

    # 2) La reserva completa
    d = studio(tier="turbo", dep={"tel": "60000000", "name": "Negocio Inventado", "amt": 2000}); d["biz/U1/slots/%s_0900" % D1] = {"date": D1, "t": "0900", "job": "OTRA1"}
    p = abre(b, d); lista(p)
    b.ok("Sale Studio y la página de atrás no se puede tocar", se_ve(p) and p.evaluate("()=>document.querySelector('.wrap').inert"))
    b.ok("El primero libre es Carlos a las 8:00", "Carlos" in cta(p) and "8:00 am" in cta(p), cta(p))
    persona(p, "Ana"); b.ok("Ana solo trabaja jueves: su primera hora es el jueves 10", "jue 10" in cta(p), cta(p))
    persona(p, "Carlos"); a_servicio(p)
    b.ok("Sin marcar servicio no se puede seguir", p.is_disabled(Q + "#c2"))
    servicio(p, 0); p.click(Q + '#days button[data-s="%s"]' % D1); p.wait_for_timeout(200); h = horas(p)
    b.ok("Las 9:00 de Carlos están ocupadas y no salen; 8:30 y 9:30 sí", "09:00" not in h and "08:30" in h and "09:30" in h, h[:5])
    p.click(Q + '#hrs button[data-t="08:30"]'); servicio(p, 1); p.wait_for_timeout(200)
    b.ok("Con dos servicios ya no cabe a las 8:30: pasa a la que sí cabe y lo dice", "no cabe" in p.inner_text(Q + "#choque") and p.evaluate("()=>S.t") == "09:30", [p.inner_text(Q + "#choque"), p.evaluate("()=>S.t")])
    a_repaso(p); fr = txt(p, Q + "#frase")
    b.ok("El repaso dice día, hora, servicios, persona y total", all(x in fr for x in ("9:30 am", "Corte y barba", "con Carlos", "10")) and "adelanto" in fr, fr)
    p.evaluate("()=>{T0=0}"); p.click(Q + "#c4"); p.wait_for_timeout(300); m1 = p.inner_text(Q + "#malo"); datos_cliente(p, tel="8888 777"); p.click(Q + "#c4"); p.wait_for_timeout(300)
    b.ok("Sin nombre o con el WhatsApp incompleto no guarda y dice qué falta, de usted", "su nombre" in m1 and "su WhatsApp (8 dígitos)" in p.inner_text(Q + "#malo") and not jobs(p), [m1, p.inner_text(Q + "#malo")])
    datos_cliente(p, nota="Llego 5 minutos tarde"); p.evaluate("()=>{T0=Date.now()}"); p.click(Q + "#c4"); p.wait_for_timeout(300)
    b.ok("El freno anti-robots de siempre sigue: pide esperar un momento y no guarda", "momento" in p.inner_text(Q + "#malo") and not jobs(p), p.inner_text(Q + "#malo"))
    confirma(p); arriba(p, "done"); j = list(jobs(p).values())
    b.ok("Queda UNA cita, con persona, cupo, hora, duración, nota y total", len(j) == 1 and [j[0].get(k) for k in ("who", "wk", "time", "dur", "total", "note", "st", "web")] == ["Carlos", 0, "09:30", 60, 10000, "Llego 5 minutos tarde", "Por confirmar", True], j)
    b.ok("Aparta sus dos bloques y las reglas no rechazan nada", slots_de(p, j[0]["id"]) == ["%s_0930" % D1, "%s_1000" % D1] and not negado(p), [slots_de(p), negado(p)])
    b.ok("La pantalla final saluda y manda al WhatsApp del negocio", "Ana" in p.inner_text(Q + "#hi") and "whatsapp" in (p.get_attribute(Q + "#c3", "href") or ""), p.get_attribute(Q + "#c3", "href"))
    p.click(Q + "#c5"); p.wait_for_timeout(500)
    b.ok("En los detalles están el adelanto, «Mi cita» y el calendario", p.is_visible("#okDep") and p.is_visible("#mylink") and p.is_visible("#okCal") and "cita=" in p.input_value("#mlv"))
    b.ok("Sin errores de JavaScript", not p.errs, p.errs)
    link = p.input_value("#mlv").split("/r/")[1]; est = estado(p); p.context.close()
    p = abre(b, est, "/r/" + link, espera=1000)
    b.ok("El link «Mi cita» de esa reserva abre como siempre", not se_ve(p) and p.is_visible("#mcMove") and "9:30" in p.inner_text("#mc"), p.inner_text("#mc")[:200]); p.context.close()

    # 3) Dos clientes, la misma hora
    p = abre(b, studio()); lista(p); persona(p, "Luis"); a_servicio(p); servicio(p, 0); dia_hora(p, D1, "10:00"); a_repaso(p); datos_cliente(p)
    poner(p, "biz/U1/slots/%s_1000_1" % D1, {"date": D1, "t": "1000", "job": "OTRA9"}); confirma(p)
    b.ok("Si alguien tomó la hora, vuelve a las horas, lo dice y no guarda la cita", not jobs(p) and "libre" in p.inner_text(Q + "#choque") and "10:00" not in horas(p) and p.evaluate("()=>S.t") is None, [p.inner_text(Q + "#choque"), horas(p)[:6]])
    p.click(Q + '#hrs button[data-t="10:30"]'); a_repaso(p); confirma(p); arriba(p, "done"); j = list(jobs(p).values())
    b.ok("Escoge otra y ahí sí queda, con sus datos puestos", len(j) == 1 and j[0]["time"] == "10:30" and j[0]["wk"] == 1, j); p.context.close()
    p = abre(b, studio()); lista(p); persona(p, "Luis"); a_servicio(p); servicio(p, 0); dia_hora(p, D1, "10:00"); a_repaso(p); datos_cliente(p)
    p.evaluate("()=>{T0=0}"); p.evaluate("()=>{var c=document.getElementById('cstudio').shadowRoot.getElementById('c4');c.click();c.click();c.click()}"); p.wait_for_timeout(1500)
    b.ok("Tres toques seguidos en Confirmar: una sola cita", len(jobs(p)) == 1, jobs(p)); p.context.close()

    # 4) Si Studio falla, la reserva sigue
    for nombre, patron, cuerpo in [("studio.js no baja", "**/studio/studio.js*", None), ("studio.js viene dañado", "**/studio/studio.js*", "esto no es javascript ("), ("los estilos no bajan", "**/studio/studio.css*", None)]:
        p = b.abrir("/r/?n=nada", studio(), antes=reloj(), espera=100)
        p.route(patron, (lambda c: lambda r: r.abort() if c is None else r.fulfill(body=c, content_type="text/javascript"))(cuerpo))
        p.goto(b.base + "/r/?n=prueba"); p.wait_for_timeout(1200); activar_reglas(p)
        visible = p.is_visible("#go1") and not se_ve(p); reservar(p, [0], D1, "09:00")
        b.ok("Si %s, sale la página de siempre y se reserva igual" % nombre, visible and len(jobs(p)) == 1, [visible, p.errs]); p.context.close()
    p = abre(b, studio(), "/r/?n=prueba&go=1", espera=500); lista(p); b.ok("Con &go=1 también abre Studio", se_ve(p))
    p.click(Q + ".inf"); p.wait_for_timeout(400); b.ok("«Más del negocio» muestra la portada de siempre, que se puede tocar", p.is_visible("#toWeb") and not se_ve(p) and not p.evaluate("()=>document.querySelector('.wrap').inert"))
    p.click("#go1"); lista(p); b.ok("Y «Agendar» vuelve a Studio", se_ve(p) and not p.errs, p.errs); p.context.close()
