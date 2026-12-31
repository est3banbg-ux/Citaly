"""Asistente con IA: topes y subir de plan, modos, Worker viejo, sin C.iaUrl y que todo quepa (360 px, oscuro, Laca, Perla).
10. «limite» → pantalla de subir de plan: lo que el asistente hizo esta semana (solo si hay algo), los planes de arriba con sus
    pedidos por día y el precio SACADO de cfg.js, «Subir a …» y «Comparar los planes» (Mi plan). Arranque ve el asistente con 5
    (sin candado) y los textos de los planes dicen «Asistente con IA: N pedidos al día» con el mismo N que IA_MAX.
11. «Solo cuando lo busque»: ni acceso ni tarjeta en la Agenda, ni ✨ arriba, ni botón en la barra lateral; el ajuste guarda en
    biz.iaUi (merge) y en localStorage. «Avisos» apagado o «Ahora no» esconden la tarjeta; en «Primeros pasos» no sale.
    Con C.iaUrl vacío todo queda como antes; con el Worker viejo («vacio» u «ok» sin content) cae al menú de antes; si ia.js no
    carga, también. Los flujos de antes (portada, preguntas) siguen con sus modos desc/faq.
12. A 360 px el acceso cabe, no tapa el «+ Nueva cita» ni la última cita; el chat, una ficha y el ajuste no tienen defectos de
    estilo (repaso_estilo.js) en claro, oscuro, Laca y Perla."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ia_ayuda import valida_worker, Banco, demo, abrir, chat, manda, toca, cola, resultado, pedidos, mal, conversacion, R, T, U, HOY, MAN, cita, html_mal, esperar, fecha
from ia_ayuda import WORKER, CUERPOS
from ayuda import PLANES, VIGIA

REVISA = open(os.path.join(os.path.dirname(__file__), "repaso_estilo.js"), encoding="utf-8").read()
MAN_PC = cita("m1", "Laura Mora", "88112207", MAN, "08:00", "Encerado", "Por confirmar", dur=60, web=True, src="web")

SIMPLE = '#snCab [data-a="ia"]'
AGREGAR = 'nav.tabs .mb-cb:visible, #fab:visible'

def clasica(b, d, u, antes="", ancho=400, alto=850):
    p = b.abrir("/app/?sencilla=0", dict(d, **{"subs/U1": PLANES["prueba"]}), u, espera=2200,
                ancho=ancho, alto=alto, antes=VIGIA + WORKER + antes)
    p.expose_function("__iaGuarda", lambda raw: CUERPOS.append(raw))
    if p.is_visible(".nban.on .nbx"):
        p.click(".nban.on .nbx")  # el acceso inferior se oculta mientras se ve el aviso
    return p

def mas(p):
    boton = '#snAg [data-a="mas"]'
    if p.get_attribute(boton, "aria-expanded") == "false":
        p.click(boton)
    p.wait_for_selector("#v-agenda > .agA", state="visible")

def card(p):
    return p.inner_text("#iaCard") if p.is_visible("#iaCard") else ""

def pill(p):
    return p.is_visible("#iaPill")

def hoja(p):
    return p.evaluate("()=>document.getElementById('shC').innerText")

def defectos(p, solo_ia=True):
    if not p.evaluate("()=>!!window.REV"):
        p.add_script_tag(content=REVISA)
    r = p.evaluate("()=>REV.hoja()")
    out = []
    for k, v in r["mal"].items():
        for x in v:
            if k == "desliza" and "iaS" in x:  # la fila de sugerencias de abajo se desliza a propósito (como en la propuesta aprobada)
                continue
            out.append(k + ": " + x)
    return out

with Banco() as b:
    # ---------- 10) Arranque: el asistente con 5 al día, sin candado ----------
    d, u = demo()
    p = abrir(b, d, u, "arranque")
    b.ok("[10] Arranque: la fila «Asistente con IA» de Ajustes no tiene candado", p.evaluate("()=>!document.querySelector('.set[data-s=\"ia\"] .lk')"))
    p.evaluate("()=>openSet('ia')"); p.wait_for_timeout(500)
    t = hoja(p)
    b.ok("[10] Arranque: el ajuste abre (no ofrece subir de plan) y dice 5 pedidos al día y que con Turbo son 40",
         p.evaluate("()=>!document.getElementById('upGo')") and "Tenés 5 pedidos al día" in t and "Plan Arranque" in t and "Con Turbo tenés 40 al día" in t, t[:400])
    planes = p.evaluate("()=>({max:IA_MAX,inc:{arranque:C.plans.arranque.inc,turbo:C.plans.turbo.inc,nitro:C.plans.nitro.inc}})")
    ok = all(("Asistente con IA: %d pedidos al día" % planes["max"][k]) in planes["inc"][k] for k in ("arranque", "turbo", "nitro"))
    b.ok("[10] cfg.js: los tres planes dicen «Asistente con IA: N pedidos al día» con el mismo N de IA_MAX (5, 40, 150)", ok and planes["max"] == {"prueba": 40, "arranque": 5, "turbo": 40, "nitro": 150}, planes)
    b.ok("[10] ya no queda el texto viejo de usos", not any("usos al día" in x for k in planes["inc"] for x in planes["inc"][k]))
    # una cita confirmada esta semana y después se acaban los pedidos
    p.evaluate("()=>{C.plans.turbo.crc=12345}")  # el precio sale de cfg.js, no de un texto fijo
    cola(p, R(U("c1", "proponer_cita", cliente_nombre="Ana Nueva", servicios=["Encerado"], dia=MAN, hora="10:00"), max=5, left=4), R(T("Listo."), max=5, left=4),
         {"__st": 429, "error": "limite", "max": 5, "left": 0})
    chat(p)
    manda(p, "Agendá a Ana Nueva mañana a las 10, encerado")
    toca(p, '[data-f="ok"]')
    manda(p, "¿A quién le escribo para llenar el jueves?")
    t = conversacion(p)
    pt, pn = p.evaluate("()=>[planPrice('turbo'),planPrice('nitro')]")
    b.ok("[10] «limite»: «Hoy ya usaste tus 5 pedidos» y que mañana se renuevan", "Hoy ya usaste tus 5 pedidos." in t and "Mañana se renuevan" in t, t[-500:])
    b.ok("[10] …los planes de arriba con sus pedidos por día y el precio de cfg.js", "40 pedidos al día" in t and "150 pedidos al día" in t and (pt + " al mes") in t and (pn + " al mes") in t and "12" in pt, (pt, pn, t[-400:]))
    b.ok("[10] …lo que el asistente hizo esta semana (1 cita agendada)", "Esta semana con tu asistente" in t and "1\ncita agendada" in t, t[-500:])
    b.ok("[10] …arriba dice «Quedan 0 hoy» y el campo queda con la pregunta y bloqueado hasta mañana",
         p.evaluate("()=>[document.getElementById('iaQ').textContent,document.getElementById('iaT').disabled,document.getElementById('iaT').value,document.getElementById('iaT').placeholder]")
         == ["Quedan 0 hoy", True, "¿A quién le escribo para llenar el jueves?", "Mañana se renuevan tus pedidos"])
    b.ok("[10] …la pregunta no quedó como enviada (no se cobró)", t.count("¿A quién le escribo para llenar el jueves?") == 0, t[-300:])
    toca(p, '[data-l="up"]'); p.wait_for_timeout(300)
    b.ok("[10] «Subir a Turbo» abre la activación de Turbo", "Activá Citaly Turbo" in hoja(p), hoja(p)[:100])
    p.evaluate("()=>{closeSheet(true);iaOpen()}"); p.wait_for_timeout(400)
    p.evaluate("()=>document.querySelector('#iaL [data-l=\"plan\"]').click()"); p.wait_for_timeout(300)
    b.ok("[10] «Comparar los planes» abre «Mi plan»", "Turbo" in hoja(p) and "Nitro" in hoja(p) and p.evaluate("()=>!!document.querySelector('#shC .pcard')"))
    b.ok("[10] sin errores", not p.errs and not mal(p) and not html_mal(p), (p.errs, mal(p)))
    p.context.close()
    # Nitro sin nada hecho esta semana: no hay planes de arriba ni «Esta semana»
    p = abrir(b, d, u, "nitro")
    cola(p, {"__st": 429, "error": "limite", "max": 150, "left": 0})
    chat(p)
    manda(p, "Hola")
    t = conversacion(p)
    b.ok("[10] Nitro: «Hoy ya usaste tus 150 pedidos. Mañana se renuevan.» sin ofrecer planes ni «Esta semana» vacía", "Hoy ya usaste tus 150 pedidos." in t and "Subir a" not in t and "Esta semana" not in t, t)
    p.context.close()

    # ---------- 11) modos ----------
    d, u = demo()
    d["biz/U1/jobs/m1"] = MAN_PC
    for vista, acceso in (("sencilla", SIMPLE), ("clásica", "#iaPill")):
        p = abrir(b, d, u) if acceso == SIMPLE else clasica(b, d, u)
        p.set_default_timeout(6000)
        if p.is_visible(".nban.on .nbx"):
            p.click(".nban.on .nbx")
        prefijo = "[11 · %s] " % vista
        if acceso == SIMPLE:
            b.ok(prefijo + "de fábrica, la tarjeta espera a «Semana, mes y más»", not p.is_visible("#iaCard") and not pill(p))
            mas(p)
        b.ok(prefijo + "«Siempre a mano»: acceso y tarjeta en la Agenda", p.is_visible(acceso) and "Tu asistente" in card(p))
        p.evaluate("()=>openSet('ia')")
        p.click('#iaMo [data-mo="busca"]')
        w = p.evaluate("""()=>__WRITES.map((x,i)=>[x,__WOPTS[i]]).filter(([x])=>x[1]==='biz/U1' && x[2]?.iaUi)""")
        b.ok(prefijo + "«Solo cuando lo busque» guarda biz.iaUi (con merge) y localStorage",
             w and w[-1][0][2]["iaUi"]["modo"] == "busca" and w[-1][1].get("merge") is True
             and p.evaluate("()=>JSON.parse(localStorage.getItem('citaly_ia')).modo") == "busca", w)
        p.evaluate("()=>{closeSheet(true);go('agenda')}")
        if acceso == SIMPLE:
            mas(p)
        b.ok(prefijo + "«Solo cuando lo busque»: ni acceso, ni tarjeta, ni ✨ arriba",
             not any(p.is_visible(s) for s in (SIMPLE, "#aiTop", "#iaPill", "#iaCard"))
             and p.evaluate("()=>!document.getElementById('iaCard').textContent&&document.getElementById('aiTop').hidden"))
        b.ok(prefijo + "…y la Agenda no se alarga (sin espacio extra abajo)", p.evaluate("()=>!document.getElementById('main').classList.contains('iaOn')"))
        p.evaluate("()=>openSet('ia')")
        p.wait_for_selector('#iaMo [data-mo="mano"]')
        b.ok(prefijo + "…pero sigue en Ajustes", "¿Cómo lo querés?" in hoja(p))
        p.click('#iaMo [data-mo="mano"]')
        p.click('#iaTgs [data-pr="avisos"] + span')
        p.evaluate("()=>{closeSheet(true);go('agenda')}")
        if acceso == SIMPLE:
            mas(p)
        b.ok(prefijo + "«Avisos» apagado: el acceso vuelve, la tarjeta no",
             p.is_visible(acceso) and card(p) == "" and not p.text_content("#iaCard"))
        p.evaluate("()=>openSet('ia')")
        p.click('#iaTgs [data-pr="avisos"] + span')
        p.evaluate("()=>{closeSheet(true);go('agenda')}")
        if acceso == SIMPLE:
            mas(p)
        b.ok(prefijo + "con avisos, la tarjeta vuelve", "Tu asistente" in card(p))
        p.click('#iaCard [data-iac="no"]', timeout=5000)
        b.ok(prefijo + "«Ahora no» la esconde por hoy", card(p) == "" and p.evaluate("()=>localStorage.getItem('citaly_ia_no')") == HOY)
        b.ok(prefijo + "sin errores", not p.errs and not html_mal(p), p.errs)
        p.context.close()
    p = abrir(b, d, u, "prueba", ancho=1280, antes="localStorage.setItem('citaly_ia',JSON.stringify({modo:'busca'}));")
    b.ok("[11] compu con «Solo cuando lo busque»: sin botón «Asistente IA» en la barra lateral", p.evaluate("()=>document.querySelector('nav.tabs .sbtn.ai').hidden"))
    p.context.close()
    # buscador de Ajustes
    p = abrir(b, d, u, "prueba")
    p.evaluate("()=>{go('ajustes');var q=document.getElementById('ajQ');q.value='dictar';q.dispatchEvent(new Event('input'))}"); p.wait_for_timeout(200)
    b.ok("[11] el buscador de Ajustes encuentra «Asistente con IA» (por ejemplo con «dictar»)", "Asistente con IA" in p.evaluate("()=>document.getElementById('ajRes').innerText"))
    p.context.close()
    # «Primeros pasos» a la vista: sin tarjeta
    dp, up = demo(onb={}, self=True)
    dp["biz/U1/jobs/m1"] = MAN_PC
    p = clasica(b, dp, up)
    b.ok("[11] con «Primeros pasos» a la vista no sale la tarjeta", p.is_visible("#onb") and p.evaluate("()=>!!document.getElementById('onb').innerHTML") and card(p) == "")
    p.context.close()
    # espacios libres mañana + clientes que no vienen hace más de 2 meses
    dn, un = demo()
    p = clasica(b, dn, un)
    t = card(p)
    b.ok("[11] tarjeta: espacios libres mañana + 3 clientes que no vienen hace más de 2 meses, con «Ver a quién escribirle»",
         "Mañana tenés varias horas libres, desde las 7:00 am." in t and "Hay 3 clientes que no vienen hace más de 2 meses." in t and "Ver a quién escribirle" in t, t)
    p.context.close()
    # sin nada útil que decir: sin tarjeta
    for k in ("p2", "p3", "p4"):
        del dn["biz/U1/jobs/" + k]
    p = clasica(b, dn, un)
    b.ok("[11] sin nada útil que decir (mañana libre pero nadie para reactivar): sin tarjeta", card(p) == "" and pill(p), card(p))
    p.context.close()

    # C.iaUrl vacío: todo como antes
    p = clasica(b, d, u)
    p.evaluate("()=>{C.iaUrl='';render()}"); p.wait_for_timeout(200)
    b.ok("[11] C.iaUrl vacío: ni acceso ni tarjeta; el ✨ de arriba sigue", not pill(p) and card(p) == "" and not p.evaluate("()=>document.getElementById('aiTop').hidden"))
    p.click("#aiTop"); p.wait_for_timeout(300)
    b.ok("[11] …y abre lo de antes («Se activa muy pronto») sin bajar ia.js", "Se activa muy pronto" in hoja(p) and not p.evaluate("()=>!!window.IA"), hoja(p))
    p.evaluate("()=>{closeSheet(true);openSet('ia')}"); p.wait_for_timeout(300)
    b.ok("[11] …igual desde Ajustes", "Se activa muy pronto" in hoja(p))
    p.context.close()

    # Worker viejo
    for nombre, resp in (("«vacio»", {"__st": 400, "error": "vacio"}), ("«ok» sin content", {"ok": True, "text": "Hola", "max": 30, "left": 29})):
        p = clasica(b, d, u)
        cola(p, resp)
        chat(p)
        manda(p, "Hola")
        p.wait_for_timeout(300)
        t = hoja(p)
        b.ok("[11] Worker viejo (%s): cae al asistente de antes (menú de 5 opciones)" % nombre, "Armar mi página completa" in t and "Pedir otra cosa" in t and not p.evaluate("()=>!!document.getElementById('iaL')"), t[:200])
        p.evaluate("()=>{closeSheet(true);go('agenda')}"); p.wait_for_timeout(300)
        b.ok("[11] …y la Agenda vuelve a como estaba (sin acceso ni tarjeta)", not pill(p) and card(p) == "")
        p.click("#aiTop"); p.wait_for_timeout(300)
        b.ok("[11] …y el ✨ abre directo el de antes", "Pedir otra cosa" in hoja(p) and len(pedidos(p)) == 1)
        b.ok("[11] sin errores", not p.errs, p.errs)
        p.context.close()

    # dictado por voz: el botón solo sale si el navegador lo tiene y el dueño no lo apagó
    vis = "id=>{var e=document.getElementById(id);return !!e&&getComputedStyle(e).display!=='none'}"
    p = abrir(b, d, u, "prueba")
    chat(p)
    con = p.evaluate("()=>!!(window.SpeechRecognition||window.webkitSpeechRecognition)")
    b.ok("[voz] con reconocimiento de voz en el navegador sale el micrófono (con aria-label); «Conversación nueva» no sale en el chat vacío",
         p.evaluate(vis, "iaMic") == con and p.evaluate("()=>document.getElementById('iaMic').getAttribute('aria-label')") == "Dictar por voz" and not p.evaluate(vis, "iaNw"))
    p.evaluate("()=>{closeSheet(true);openSet('ia')}"); p.wait_for_timeout(300)
    p.evaluate("()=>{var c=document.querySelector('#iaTgs [data-pr=\"voz\"]');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}))}"); p.wait_for_timeout(200)
    chat(p)
    b.ok("[voz] «Dictarle por voz» apagado: sin micrófono", not p.evaluate(vis, "iaMic"))
    p.context.close()
    p = abrir(b, d, u, "prueba", antes="try{delete window.SpeechRecognition;delete window.webkitSpeechRecognition}catch(e){};")
    chat(p)
    b.ok("[voz] navegador sin reconocimiento de voz: sin micrófono y sin el interruptor en el ajuste", not p.evaluate(vis, "iaMic") and (p.evaluate("()=>{closeSheet(true);openSet('ia');return 1}") and p.wait_for_timeout(300) is None and "Dictarle por voz" not in hoja(p)))
    b.ok("[voz] sin errores", not p.errs, p.errs)
    p.context.close()

    # ia.js no carga
    # (sin service worker: si no, él baja el archivo y el bloqueo del banco no lo ve)
    p = clasica(b, d, u, antes="try{navigator.serviceWorker.register=function(){return Promise.reject(new Error('sin sw'))}}catch(e){};")
    p.route("**/app/ia.js*", lambda r: r.abort())
    p.click("#iaPill"); p.wait_for_timeout(600)
    b.ok("[11] si ia.js no carga: abre el asistente de antes", "Pedir otra cosa" in hoja(p) and not p.evaluate("()=>!!document.getElementById('iaL')"), hoja(p)[:100])
    p.evaluate("()=>{closeSheet(true)}"); p.wait_for_timeout(300)
    b.ok("[11] …y la Agenda queda como antes (sin acceso ni tarjeta)", not pill(p) and card(p) == "")
    p.context.close()

    # flujos de antes desde el chat (modos desc / faq)
    p = abrir(b, d, u, "prueba")
    cola(p, {"ok": True, "text": '{"tagline":"Brillo total","blurb":"Tu carro como nuevo."}', "max": 40, "left": 39})
    chat(p)
    p.evaluate("()=>document.querySelector('#iaL [data-old=\"desc\"]').click()"); p.wait_for_timeout(600)
    rq = pedidos(p)
    b.ok("[11] «Mejorar mi portada» sigue con su modo desc (el pedido de antes, sin messages)", rq and rq[-1]["mode"] == "desc" and "messages" not in rq[-1] and "Brillo total" in hoja(p) and "Usar en mi página" in hoja(p), (rq[-1:], hoja(p)[:200]))
    p.context.close()

    # ---------- 12) cabe a 360 px y en los temas ----------
    d, u = demo()
    for i in range(6):
        d["biz/U1/jobs/t%d" % i] = cita("t%d" % i, "Cliente de hoy %d" % i, "8800000%d" % i, HOY, "%02d:00" % (7 + i), "Encerado", dur=60)
    d["biz/U1/jobs/m1"] = MAN_PC
    for tema, js in (("claro", "localStorage.setItem('citaly_mode','light');"), ("oscuro", "localStorage.setItem('citaly_mode','dark');"),
                     ("color", "localStorage.setItem('citaly_ap',JSON.stringify({acc:'#d4a017'}));")):
        # En sencilla el acceso se desplaza con el encabezado. El panel de la próxima cita
        # queda fijo. Medir las filas de esta vista, antes de desplegar la agenda completa.
        p = abrir(b, d, u, "prueba", ancho=360, alto=740, antes=js)
        if p.is_visible(".nban.on .nbx"):
            p.click(".nban.on .nbx")
        p.wait_for_timeout(300)
        agregar = p.locator(AGREGAR).element_handle(timeout=5000)
        g = p.evaluate("""([s,agregar])=>{
          const rect=q=>document.querySelector(q).getBoundingClientRect(),e=document.querySelector(s);
          const separa=(a,b)=>!b.width||!b.height||a.left>=b.right||a.right<=b.left||a.bottom<=b.top||a.top>=b.bottom;
          const libre=r=>separa(r,agregar.getBoundingClientRect())&&['nav.tabs','#snPx'].every(q=>separa(r,rect(q)));
          window.scrollTo(0,0);
          const a=rect(s),dentro=a.left>=0&&a.top>=0&&a.right<=innerWidth&&a.bottom<=innerHeight;
          const tocable=e.contains(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2))&&libre(a);
          window.scrollTo(0,document.documentElement.scrollHeight);
          const l=[...document.querySelectorAll('#snAg .sn-fi')].pop().getBoundingClientRect();
          return {dentro,tocable,alto:a.height,ancho:a.width,corta:e.scrollWidth>e.clientWidth+1,
                  ultima:l.height>0&&l.top>=0&&l.bottom<=innerHeight&&libre(l)&&separa(l,rect(s))};
        }""", [SIMPLE, agregar])
        b.ok("[12 · %s · 360 · sencilla] acceso visible de 44 px, sin superposición" % tema,
             g["dentro"] and g["tocable"] and g["ancho"] >= 44 and g["alto"] >= 44 and not g["corta"], g)
        b.ok("[12 · %s · 360 · sencilla] la última cita queda visible y libre al bajar" % tema, g["ultima"], g)
        mas(p)
        b.ok("[12 · %s · 360 · sencilla] tarjeta desplegada, sin errores de JS ni HTML roto" % tema,
             "Tu asistente" in card(p) and not p.errs and not html_mal(p), (p.errs, html_mal(p)[:2]))
        p.context.close()
        p = clasica(b, d, u, ancho=360, alto=740, antes=js)
        p.wait_for_timeout(300)
        agregar = p.locator(AGREGAR).element_handle(timeout=5000)
        g = p.evaluate("""agregar=>{var a=document.getElementById('iaPill').getBoundingClientRect(),f=agregar.getBoundingClientRect(),n=document.querySelector('nav.tabs').getBoundingClientRect(),e=document.getElementById('iaPill');
          function x(r,s){return Math.max(0,Math.min(r.right,s.right)-Math.max(r.left,s.left))*Math.max(0,Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top))}
          window.scrollTo(0,document.documentElement.scrollHeight);var L=[...document.querySelectorAll('#dayList .jc')].pop().getBoundingClientRect();
          const fila=[...document.querySelectorAll('#dayList .jc')].pop();
          fila.scrollIntoView({block:'center',behavior:'instant'});
          const c=fila.getBoundingClientRect();
          return {dentro:a.left>=0&&a.right<=innerWidth&&a.bottom<=innerHeight,fab:x(a,f),nav:x(a,n),corta:e.scrollWidth>e.clientWidth+1,
                  ultima:L.height>0&&L.bottom<=a.top-4,alto:a.height,alFondo:[L.top,L.bottom],centrada:[c.top,c.bottom],limite:a.top,
                  legible:c.height>0&&c.top>=0&&c.bottom<=a.top-4&&!x(c,f)&&!x(c,n)}}""", agregar)
        # El resumen y el cierre están debajo de la lista. Puede haberse desplazado
        # por encima del borde superior al llegar al fondo. Comprobar ambos puntos.
        print("[12 · %s · 360 · clásica] geometría" % tema, g)
        b.ok("[12 · %s · 360 · clásica] al centrarla se ve la última cita completa, libre de controles" % tema, g["legible"], g)
        b.ok("[12 · %s · 360] el acceso cabe entero, mide 44 px y no se monta en «+ Nueva cita» ni en la barra" % tema, g["dentro"] and g["fab"] == 0 and g["nav"] == 0 and not g["corta"] and g["alto"] >= 44, g)
        b.ok("[12 · %s · 360] al bajar hasta el final, la última cita no queda tapada por el acceso" % tema, g["ultima"], g)
        p.add_script_tag(content=REVISA)
        r = p.evaluate("()=>{window.scrollTo(0,0);return REV.vista(document.getElementById('v-agenda'))}")
        malos = [k + ": " + x for k, v in r["mal"].items() for x in v if "ia" in x.lower() or k in ("ancho", "barra")]
        b.ok("[12 · %s · 360] la Agenda con la tarjeta y el acceso no tiene defectos de estilo" % tema, not malos and "Tu asistente" in card(p), malos)
        chat(p)
        cola(p, R(T("Encontré a Carlos Jiménez. Mañana a las 2:00 pm estás libre."), U("f1", "proponer_cita", cliente_nombre="Carlos Jiménez", servicios=["Lavado completo"], dia=MAN, hora="14:00")))
        b.ok("[12 · %s · 360] chat vacío sin defectos de estilo" % tema, not defectos(p), defectos(p))
        manda(p, "Agendame a Carlos mañana a las 2, lavado completo")
        b.ok("[12 · %s · 360] chat con la ficha sin defectos de estilo (botones enteros, nada encima)" % tema, not defectos(p), defectos(p))
        geo = p.evaluate("()=>{var go=document.getElementById('iaGo').getBoundingClientRect(),pn=document.querySelector('#sh .pn');return {der:go.right,ancho:pn.scrollWidth<=pn.clientWidth+1,abajo:go.bottom<=innerHeight}}")
        b.ok("[12 · %s · 360] el campo y el botón de enviar caben y se ven abajo" % tema, geo["der"] <= 360 and geo["ancho"] and geo["abajo"], geo)
        p.evaluate("()=>{closeSheet(true);openSet('ia')}"); p.wait_for_timeout(500)
        b.ok("[12 · %s · 360] el ajuste sin defectos de estilo" % tema, not defectos(p), defectos(p))
        b.ok("[12 · %s · 360] sin errores de JS ni HTML roto" % tema, not p.errs and not html_mal(p) and not mal(p), (p.errs, html_mal(p)[:2]))
        p.context.close()
    valida_worker(b, "modos")
