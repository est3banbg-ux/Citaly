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
        b.ok("%s: la historia de la portada está completa" % nombre, len(e0["ms"]) == 3 and "otro lado" in e0["ms"][2] and e0["pierde"] == "−₡15.000" and e0["gana"] == "+₡15.000"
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
            b.ok("%s · %s: sin capó; sale el ícono del rubro y su archivo existe" % (nombre, k), not e["capo"] and e["veh"] == 0 and len(e["ic"]) == 2 and os.path.exists(os.path.join(b.raiz, e["ic"][0])), e["ic"])
            b.ok("%s · %s: todos los botones de registro llevan el rubro" % (nombre, k), all(h.endswith("&tipo=" + k) and h.count("tipo=") == 1 for h in e["ctas"]), e["ctas"])
            b.ok("%s · %s: «precio según el vehículo» apagado y «elegir con quién» solo como próximamente" % (nombre, k), "veh" not in e["on"] and "lista" in e["on"] and "quien" not in e["on"] and e["pr"] == ([] if k == "mascotas" else ["quien"]), (e["on"], e["pr"]))
            b.ok("%s · %s: nada se sale de la pantalla" % (nombre, k), not p.evaluate("document.documentElement.scrollWidth>innerWidth"))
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
        p.context.close()
