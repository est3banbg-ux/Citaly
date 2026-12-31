"""Página de venta abierta a más rubros (28 nov 2026).
- De entrada es la misma página de carros de siempre. El selector de rubro cambia titular, mensajes, montos, demo y tablero.
- La portada 50/50 cuenta la historia: preguntan, nadie contesta, «Se fue con otro»; con Citaly «Reservó solo» y lo que se ganó.
- Los servicios y precios que muestra cada rubro son los de cfg.js (no pueden quedar distintos a los que nacen en el registro).
- El botón de registro lleva el rubro elegido a la app (&tipo=barberia). En las páginas /para/ el mismo guion no rompe nada."""
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco

RUBROS = ["carros", "barberia", "salon", "unas", "spa", "salud", "tatuajes", "mascotas"]
EST = """()=>({dos:document.querySelector('.portada h1 .dos').textContent,baj:document.querySelector('.portada .bajada').textContent,
  ms:[...document.querySelectorAll('#carro .chat .msj')].map(e=>e.firstChild.nodeValue),pierde:document.getElementById('pierde').textContent,
  gana:document.getElementById('ganaN').textContent,res:document.querySelector('#carro .aviso .tarj span').textContent,
  hora:document.querySelector('#carro .aviso .fila .hora').textContent.replace(/\\s+/g,' '),cli:document.querySelector('#carro .aviso .fila b').textContent,
  planes:[...document.querySelectorAll('#plans li')].map(e=>e.textContent),dudas:[...document.querySelectorAll('#dudas details')].filter(e=>e.offsetParent!==null).map(e=>e.innerText).join(' '),
  wa:(document.querySelector('.wa-demo')||{}).href||'',pie:[...document.querySelectorAll('[data-otros]')].map(e=>e.textContent),
  demo:[...document.querySelectorAll('#demo [data-svc]')].map(e=>e.innerText.replace(/\\s+/g,' ')),
  veh:[...document.querySelectorAll('#demo [data-veh]')].filter(e=>e.offsetParent!==null).length,lema:document.getElementById('lema').textContent.replace(/\\s+/g,' ').trim(),
  ctas:[...document.querySelectorAll('a[href*="app/?nuevo=1"]')].map(a=>a.getAttribute('href')),
  capo:getComputedStyle(document.querySelector('#carro picture')).display!=='none'&&!document.getElementById('carro').classList.contains('rb'),
  ic:[...document.querySelectorAll('#carro .arte .pza img')].map(i=>i.getAttribute('src')),
  on:[...document.querySelectorAll('#sws .sw.on')].map(e=>e.dataset.s),pr:[...document.querySelectorAll('#sws .sw.pr')].map(e=>e.dataset.s)})"""


def plata(n):
    return "₡" + re.sub(r"\B(?=(\d{3})+(?!\d))", ".", str(n))


with Banco() as b:
    for nombre, ancho, alto, movil in (("celular", 390, 844, True), ("celular chico", 360, 740, True), ("compu", 1440, 900, False)):
        p = b.abrir("/", ancho=ancho, alto=alto, movil=movil, espera=2600)
        p.evaluate("document.documentElement.style.scrollBehavior='auto'")
        chips = p.evaluate("()=>[...document.querySelectorAll('#rub1 .chip')].map(c=>[c.dataset.rb,c.getAttribute('aria-pressed'),!!c.querySelector('img')])")
        b.ok("%s: el selector trae los 8 rubros, con «Carros» marcado y un ícono cada uno" % nombre, [c[0] for c in chips] == RUBROS and [c[1] for c in chips] == ["true"] + ["false"] * 7 and all(c[2] for c in chips), chips)
        e0 = p.evaluate(EST)
        b.ok("%s: de entrada es la página de carros (capó, vehículos en la demo, botones sin rubro)" % nombre,
             e0["capo"] and e0["veh"] == 3 and e0["dos"] == "Vos solo atendés carros." and all("tipo=" not in h for h in e0["ctas"]) and len(e0["ctas"]) >= 5, e0)
        suv = p.evaluate("()=>{const b=[...document.querySelectorAll('#demo [data-veh]')].find(x=>/SUV/.test(x.textContent));b.click();const s=[...document.querySelectorAll('#demo [data-svc]')].find(x=>/Lavado y encerado/.test(x.textContent));const t=s?s.innerText:'';document.querySelector('#demo [data-veh]').click();return t}")
        b.ok("%s: en carros, el servicio y el monto de la portada son los de la demo (Lavado y encerado, SUV, ₡18.000)" % nombre, "Lavado y encerado, SUV" in e0["res"] and "₡18.000" in suv, (e0["res"], suv))
        b.ok("%s: la historia de la portada está completa" % nombre, len(e0["ms"]) == 3 and "otro lado" in e0["ms"][2] and e0["pierde"] == "−₡18.000" and e0["gana"] == "+₡18.000"
             and p.locator("#carro .perdio").inner_text().startswith("Se fue con otro") and p.locator("#carro .pros li").count() == 3 and "Reservó solo" in p.locator("#carro .solo").inner_text(), e0)
        for k in RUBROS[1:]:
            p.evaluate("(k)=>document.querySelector('#rub1 .chip[data-rb=\"'+k+'\"]').click()", k)
            p.wait_for_timeout(750)
            e = p.evaluate(EST)
            cfg = p.evaluate("(k)=>CITALY.types[k].svc.map(s=>[s[0],s[1]])", k)
            # cada servicio de la demo existe en cfg.js con ese mismo precio
            mal = [d for d in e["demo"] if not any(n in d and plata(pr) in d for n, pr in cfg)]
            b.ok("%s · %s: los servicios y precios de la demo son los de cfg.js" % (nombre, k), len(e["demo"]) >= 2 and not mal, (mal, cfg))
            monto = int(re.sub(r"\D", "", e["pierde"]))
            b.ok("%s · %s: lo perdido y lo ganado son el mismo monto, y es un precio del rubro en cfg.js" % (nombre, k), e["pierde"] == "−" + plata(monto) and e["gana"] == "+" + plata(monto) and monto in [pr for _, pr in cfg], (e["pierde"], e["gana"]))
            b.ok("%s · %s: cambian titular, bajada, mensajes y frase, sin restos de carros" % (nombre, k),
                 e["dos"] != e0["dos"] and e["baj"] != e0["baj"] and e["ms"][:2] != e0["ms"][:2] and e["lema"] != e0["lema"]
                 and not re.search(r"\b(carro|lavado|veh[ií]culo)\b", " ".join([e["dos"], e["baj"], e["lema"], e["res"]] + e["ms"] + e["demo"]), re.I), e)
            b.ok("%s · %s: sin capó, conserva el ícono de respaldo" % (nombre, k), not e["capo"] and e["veh"] == 0 and len(e["ic"]) == 2 and os.path.exists(os.path.join(b.raiz, e["ic"][0])), e["ic"])
            foto = "consultorio" if k == "salud" else k
            par = p.locator("#carro .escena").evaluate_all("imgs=>imgs.map(i=>i.complete && i.naturalWidth && i.getAttribute('src'))")
            sufijo = "-m.webp" if ancho <= 760 else ".webp"
            b.ok("%s · %s: carga el par del rubro" % (nombre, k),
                 par == ["/img/venta/" + foto + lado + sufijo for lado in ("", "-opaco")], par)
            b.ok("%s · %s: todos los botones de registro llevan el rubro" % (nombre, k), all(h.endswith("&tipo=" + k) and h.count("tipo=") == 1 for h in e["ctas"]), e["ctas"])
            b.ok("%s · %s: «precio según el vehículo» apagado y «elegir con quién» encendido (ya existe: nada sale como próximamente)" % (nombre, k), "veh" not in e["on"] and "lista" in e["on"] and ("quien" in e["on"]) == (k != "mascotas") and e["pr"] == [], (e["on"], e["pr"]))
            b.ok("%s · %s: nada se sale de la pantalla" % (nombre, k), not p.evaluate("document.documentElement.scrollWidth>innerWidth"))
            b.ok("%s · %s: la hora de la tarjeta y la de la fila de agenda son la misma (9:00 a. m.)" % (nombre, k), "9:00" in e["res"] and e["hora"].startswith("9:00"), (e["res"], e["hora"]))
            b.ok("%s · %s: planes, preguntas y pies de foto ya no hablan de carros" % (nombre, k), not re.search(r"\b(carro|veh[ií]culo)\b", " ".join(e["planes"] + e["pie"]) + e["dudas"], re.I) and len(e["planes"]) > 20,
                 re.findall(r".{25}\b(?:carro|veh[ií]culo)\b.{15}", " ".join(e["planes"] + e["pie"]) + e["dudas"], re.I)[:3])
            b.ok("%s · %s: el WhatsApp de ayuda nombra el rubro" % (nombre, k), "carros" not in e["wa"] and "configurar%20Citaly%20para%20mi" in e["wa"], e["wa"][-80:])
            if k in ("salon", "unas"):
                b.ok("%s · %s: donde el texto dice «la clienta», la cita es de una clienta" % (nombre, k), e["cli"] == "Carla Jiménez", e["cli"])
        # los planes se vuelven a pintar al cambiar de moneda: el botón nuevo también lleva el rubro al tocarlo
        p.locator('[data-cur="usd"]').click(); p.wait_for_timeout(150)
        p.evaluate("()=>{const a=document.querySelector('#plans a[href*=\"nuevo=1\"]');a.addEventListener('click',e=>e.preventDefault());a.click();window.__h=a.getAttribute('href')}")
        b.ok("%s: el botón de un plan recién pintado lleva el rubro al tocarlo" % nombre, p.evaluate("window.__h") == "app/?nuevo=1&tipo=mascotas", p.evaluate("window.__h"))
        p.evaluate("()=>document.querySelector('#rub2 .chip[data-rb=\"carros\"]').click()"); p.wait_for_timeout(750)
        e = p.evaluate(EST)
        b.ok("%s: al volver a «Carros» todo queda como al inicio" % nombre, {k: e[k] for k in e if k != "ctas"} == {k: e0[k] for k in e0 if k != "ctas"} and all("tipo=" not in h for h in e["ctas"]),
             [k for k in e if e[k] != e0[k]])
        b.ok("%s: sin errores de JavaScript en todo el recorrido" % nombre, not p.errs, p.errs[:3])
        p.context.close()

    # Con movimiento reducido la historia se ve completa desde el inicio (nada queda escondido esperando la animación)
    p = b.abrir("/", ancho=390, alto=844, espera=1800, reducir=True)
    ocultos = p.evaluate("()=>[...document.querySelectorAll('#carro .paso')].filter(e=>getComputedStyle(e).opacity!=='1').length")
    b.ok("Movimiento reducido: los 11 pasos de la historia se ven sin animación", ocultos == 0 and p.locator("#carro .paso").count() == 11 and not p.errs, (ocultos, p.errs[:2]))
    p.context.close()

    # Sin tocar nada, la historia aparece sola cuando la portada entra en pantalla
    p = b.abrir("/", ancho=390, alto=844, espera=2600)
    p.evaluate("document.documentElement.style.scrollBehavior='auto';document.getElementById('carro').scrollIntoView({block:'center'})")
    p.wait_for_timeout(5200)
    ocultos = p.evaluate("()=>[...document.querySelectorAll('#carro .paso')].filter(e=>getComputedStyle(e).opacity!=='1').length")
    b.ok("La historia termina de aparecer sola (ningún paso queda invisible)", ocultos == 0, ocultos)
    cab = p.evaluate("""()=>{const c=document.getElementById('carro').getBoundingClientRect();return [...document.querySelectorAll('#carro .perdio,#carro .gano,#carro .pros')].every(e=>{const r=e.getBoundingClientRect();return r.top>=c.top&&r.bottom<=c.bottom&&r.left>=c.left-1&&r.right<=c.right+1})}""")
    b.ok("El sello rojo, las ventajas y lo ganado caben dentro de la imagen", cab)
    p.context.close()

    # cfg.js llega tarde (red lenta): si ya se eligió un rubro, ni el WhatsApp ni los planes vuelven a hablar de carros
    # (se guarda el manejador de cfg.js y se suelta después de elegir el rubro: el mismo orden que con cfg.js retenido)
    ctx = b.nav.new_context(viewport={"width": 390, "height": 844}, has_touch=True, locale="es-CR")
    p = ctx.new_page(); p.errs = []
    p.on("pageerror", lambda e: p.errs.append(str(e)))
    p.route("**/*", lambda r: r.continue_() if ("127.0.0.1:%d" % b.puerto) in r.request.url else r.abort())
    p.add_init_script("""(function(){var o=document.addEventListener.bind(document);window.__tarde=[];
      document.addEventListener=function(t,f,c){if(t==="DOMContentLoaded"&&f&&f.name==="conCfg"){window.__tarde.push(f);return}return o(t,f,c)}})();""")
    p.goto(b.base + "/"); p.wait_for_timeout(1200)
    antes = p.evaluate("()=>document.querySelectorAll('#plans li').length")
    p.evaluate("()=>document.querySelector('#rub1 .chip[data-rb=\"salud\"]').click()")
    p.wait_for_timeout(700)
    p.evaluate("()=>window.__tarde.forEach(f=>f())")
    p.wait_for_timeout(400)
    d = p.evaluate("()=>({wa:document.querySelector('.wa-demo').href,planes:[...document.querySelectorAll('#plans li')].map(e=>e.textContent).join(' | ')})")
    b.ok("cfg.js lento: el rubro se eligió antes de que llegaran los planes", antes == 0 and len(d["planes"]) > 200, antes)
    b.ok("cfg.js lento: el WhatsApp sigue diciendo «mi consultorio» y los planes salen sin carros", "mi%20consultorio" in d["wa"] and not re.search(r"carro|veh[ií]culo", d["planes"], re.I) and not p.errs, (d["wa"][-60:], p.errs[:2]))
    p.context.close()

    # La fila de fichas no brinca bajo el dedo al cambiar de rubro (los textos de arriba cambian de alto)
    for fila in ("rub1", "rub2"):
        p = b.abrir("/", ancho=390, alto=844, espera=2400)
        p.evaluate("(f)=>{document.documentElement.style.scrollBehavior='auto';document.getElementById(f).scrollIntoView({block:'center'})}", fila)
        p.wait_for_timeout(400)
        saltos = []
        for k in ("tatuajes", "salon", "carros", "salud", "mascotas"):
            y0 = p.evaluate("(f)=>document.getElementById(f).getBoundingClientRect().top", fila)
            p.evaluate("([f,k])=>document.querySelector('#'+f+' .chip[data-rb=\"'+k+'\"]').click()", [fila, k])
            p.wait_for_timeout(1000)
            saltos.append(round(p.evaluate("(f)=>document.getElementById(f).getBoundingClientRect().top", fila) - y0))
        b.ok("#%s: la fila se queda en su lugar al cambiar de rubro (±3 px)" % fila, all(abs(x) <= 3 for x in saltos), saltos)
        vis = p.evaluate("(f)=>{const r=document.getElementById(f).getBoundingClientRect(),c=document.querySelector('#'+f+' .chip[aria-pressed=\"true\"]').getBoundingClientRect();return c.left>=r.left-1&&c.right<=r.right+1}", fila)
        b.ok("#%s: la ficha elegida queda a la vista dentro de la fila" % fila, vis)
        p.context.close()

    # El caso más común: quien llega del anuncio toca una ficha sin haber bajado (ahí no hay scroll que corregir hacia arriba)
    for ancho, alto in ((390, 844), (360, 740), (320, 568)):
        p = b.abrir("/", ancho=ancho, alto=alto, espera=2400)
        saltos = []
        for k in ("tatuajes", "salon", "carros", "spa", "salud"):
            y0 = p.evaluate("()=>document.getElementById('rub1').getBoundingClientRect().top")
            p.evaluate("(k)=>document.querySelector('#rub1 .chip[data-rb=\"'+k+'\"]').click()", k)
            p.wait_for_timeout(900)
            saltos.append(round(p.evaluate("()=>document.getElementById('rub1').getBoundingClientRect().top") - y0))
        b.ok("%d px, sin haber bajado: la fila de fichas no se mueve al cambiar de rubro (±3 px)" % ancho, all(abs(x) <= 3 for x in saltos) and not p.errs, saltos)
        p.context.close()
    # Un scroll que no viene del cambio de rubro (un enlace, la barra) no se deshace
    p = b.abrir("/", ancho=390, alto=844, espera=2400)
    p.evaluate("()=>{document.documentElement.style.scrollBehavior='auto';document.getElementById('rub2').scrollIntoView({block:'center'})}"); p.wait_for_timeout(400)
    y0 = p.evaluate("scrollY")
    p.evaluate("()=>{document.querySelector('#rub2 .chip[data-rb=\"unas\"]').click();setTimeout(()=>scrollBy(0,400),30)}"); p.wait_for_timeout(1100)
    b.ok("Un scroll ajeno justo después de tocar una ficha se respeta", abs(p.evaluate("scrollY") - (y0 + 400)) <= 80, (y0, p.evaluate("scrollY")))
    p.context.close()

    # En celulares bajos, la barra fija de abajo no tapa el sello ni lo ganado
    for ancho, alto in ((360, 640), (320, 568), (375, 667)):
        p = b.abrir("/", ancho=ancho, alto=alto, espera=2400)
        p.evaluate("()=>{document.documentElement.style.scrollBehavior='auto';const e=document.querySelector('#carro .perdio');window.scrollTo(0,e.getBoundingClientRect().bottom+scrollY-innerHeight+24)}")
        p.wait_for_timeout(5200)
        t = p.evaluate("""()=>{const g=document.getElementById('pega'),v=g&&getComputedStyle(g),r=g.getBoundingClientRect(),vis=g.classList.contains('ya')&&v.visibility!=='hidden'&&+v.opacity>0.05;
          return [...document.querySelectorAll('#carro .perdio,#carro .gano')].filter(e=>{const q=e.getBoundingClientRect();return vis&&q.bottom>r.top+2&&q.top<r.bottom&&q.top<innerHeight}).length}""")
        b.ok("%d×%d: la barra de abajo no tapa el sello ni lo ganado" % (ancho, alto), t == 0, t)
        p.context.close()

    # Peso: las 8 fichas usan la versión liviana de los íconos
    p = b.abrir("/", ancho=390, alto=844, espera=1800)
    srcs = p.evaluate("()=>[...document.querySelectorAll('#rub1 .chip img')].map(i=>i.getAttribute('src'))")
    peso = sum(os.path.getsize(os.path.join(b.raiz, x)) for x in srcs)
    b.ok("Las 8 fichas pesan menos de 60 KB en total (íconos livianos)", len(srcs) == 8 and all("/mini/" in x for x in srcs) and peso < 60000, peso)
    b.ok("Sin JavaScript, las fichas y el tablero se esconden (hay <noscript> para eso)", "<noscript><style>.rub,.negocios{display:none}</style></noscript>" in open(os.path.join(b.raiz, "index.html"), encoding="utf-8").read())
    p.context.close()

    # Las páginas /para/ comparten el guion y el estilo: cuentan la misma historia y no les estorba el selector
    for tipo in ("detailing", "lavacar", "pulido", "polarizado", "taller"):
        p = b.abrir("/para/%s/" % tipo, ancho=390, alto=844, espera=2200)
        d = p.evaluate("""()=>({ms:document.querySelectorAll('#carro .chat .msj').length,perdio:(document.querySelector('#carro .perdio')||{}).innerText||'',
          gano:(document.querySelector('#carro .gano')||{}).innerText||'',chips:document.querySelectorAll('.chip[data-rb]').length,
          ancho:document.documentElement.scrollWidth>innerWidth})""")
        b.ok("/para/%s/: misma historia en la portada, sin selector de rubro, sin errores y sin desborde" % tipo,
             d["ms"] == 3 and d["perdio"].startswith("Se fue con otro") and "₡" in d["perdio"] and d["gano"].startswith("+₡") and d["chips"] == 0 and not d["ancho"] and not p.errs, (d, p.errs[:2]))
        m1, m2 = re.sub(r"\D", "", d["perdio"]), re.sub(r"\D", "", d["gano"])
        b.ok("/para/%s/: lo perdido y lo ganado son el mismo monto" % tipo, m1 == m2 and int(m1) > 0, (m1, m2))
        demo = p.evaluate("""()=>{const t=document.querySelector('#carro .aviso .tarj span').textContent,n=t.split(/[,.]/)[0].trim(),s=(window.CITALY_DEMO||{svc:[]}).svc.find(x=>x.n===n);return {t:t,p:s?s.p:null}}""")
        b.ok("/para/%s/: el monto es el precio que la demo de la misma página cobra por ese servicio (SUV si la tarjeta dice SUV)" % tipo,
             demo["p"] and int(m1) == (demo["p"][1] if ", SUV" in demo["t"] else demo["p"][0]), (m1, demo))
        p.context.close()
