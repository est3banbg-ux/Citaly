"""Registro abierto a más rubros (/app/?nuevo=1), 28 nov 2026.
- El selector de tipo sale por grupos (carros primero) y trae barbería, salón, uñas, spa, tatuajes, consultorio y mascotas.
- El rubro puede venir en el enlace desde la página de venta (&tipo=barberia) y queda marcado; un valor raro no marca nada.
- Un negocio de tatuajes o de mascotas nace con los servicios, íconos y textos de cfg.js, sin nada de carros."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, VIGIA, html_mal

NUEVOS = ["barberia", "salon", "unas", "spa", "tatuajes", "salud", "mascotas"]
CARROS = ["lavacar", "detailing", "pulido", "polarizado", "taller", "autos"]
GRUPOS = [CARROS, NUEVOS[:5], NUEVOS[5:] + ["refri", "otro"]]
MARCADO = "()=>[...document.querySelectorAll('#suT [aria-pressed=\"true\"]')].map(b=>b.dataset.k)"


def continuar(p):
    p.set_default_timeout(8000)
    p.locator("html.ent.entListo[data-ent=crear] #signup.entP1 #entCont").wait_for()
    p.fill("#suE", "nuevo@prueba.test")
    p.fill("#suK", "secreta123")
    p.click("#entCont")
    p.locator("#signup.entP2 #suT button:visible").first.wait_for()


def abrir(b, ruta="/app/?nuevo=1", ancho=400):
    p = b.abrir(ruta, {}, None, ancho=ancho, espera=0, antes=VIGIA)
    continuar(p)
    return p


def grupo(p, g):
    p.click("#entG%d" % g)
    p.locator('#entG%d[aria-selected="true"]' % g).wait_for()
    return p.locator("#suT button:visible").evaluate_all("bs=>bs.map(b=>b.dataset.k)")


def iconos(p):
    # Los íconos se cargan al mostrarse su pestaña. Un archivo roto o que no
    # termine de cargar debe aparecer en el resultado, sin esperar para siempre.
    return p.locator("#suT button:visible").evaluate_all("""async bs=>Promise.all(bs.map(async b=>{
      const i=b.querySelector("img");
      if(!i)return [b.dataset.k,false];
      let t;
      try{
        await Promise.race([i.decode(),new Promise((_,fail)=>{t=setTimeout(fail,5000)})]);
        return [b.dataset.k,i.naturalWidth>0 && i.naturalHeight>0]
      }catch(e){return [b.dataset.k,false]}finally{clearTimeout(t)}
    }))""")


def registrar(b, nombre, tipo, ruta="/app/?nuevo=1"):
    p = abrir(b, ruta)
    if tipo:
        grupo(p, next(g for g, tipos in enumerate(GRUPOS) if tipo in tipos))
        p.click("#suT [data-k=%s]" % tipo)
    p.fill("#suN", nombre)
    p.fill("#suP", "Dueña de Prueba")
    p.fill("#suW", "8888 7777")
    p.click("#suGo")
    p.wait_for_timeout(2500)
    return p


with Banco() as b:
    # 1) El selector
    p = abrir(b)
    ks = p.evaluate("()=>[...document.querySelectorAll('#suT button')].map(b=>b.dataset.k)")
    gr = p.evaluate("()=>[...document.querySelectorAll('#suT .suGr')].map(e=>e.textContent)")
    b.ok("Selector: están los 7 rubros nuevos", all(k in ks for k in NUEVOS), ks)
    b.ok("Selector: los de carros siguen todos y van primero", ks[:6] == CARROS, ks[:6])
    b.ok("Selector: siguen refrigeración y otro, sin repetidos", "refri" in ks and ks[-1] == "otro" and len(ks) == len(set(ks)) == 15, ks)
    b.ok("Selector: tres grupos con su título", gr == ["Carros", "Belleza y cuidado personal", "Más negocios"], gr)
    b.ok("Selector: cada ficha trae su ícono dibujado (no emoji) y su nombre", p.evaluate("()=>[...document.querySelectorAll('#suT button')].every(b=>b.querySelector('img,svg')&&b.textContent.trim().length>2)"))
    vistos = []
    for g, tipos in enumerate(GRUPOS):
        visibles = grupo(p, g)
        b.ok("Pestaña %d: solo aparecen sus rubros" % (g + 1), visibles == tipos, visibles)
        vistos.extend(iconos(p))
        b.ok("Pestaña %d: cabe en 400 px" % (g + 1), not p.evaluate("document.documentElement.scrollWidth>innerWidth"))
    b.ok("Selector: cargan y se decodifican los 15 íconos", vistos == [[k, True] for k in ks] and len(vistos) == 15, vistos)
    b.ok("Selector: nada marcado de entrada y sin errores", p.evaluate(MARCADO) == [] and not p.errs and not html_mal(p), [p.evaluate(MARCADO), p.errs[:2]])
    b.ok("Selector: no se sale de la pantalla (400 px)", not p.evaluate("document.documentElement.scrollWidth>innerWidth"))
    p.click("#suT [data-k=mascotas]")
    b.ok("Selector: al tocar queda una sola marcada", p.evaluate(MARCADO) == ["mascotas"], p.evaluate(MARCADO))
    b.ok("Selector: el ejemplo del nombre cambia con el rubro", p.get_attribute("#suN", "placeholder") == "Ej: Peludos Grooming", p.get_attribute("#suN", "placeholder"))
    grupo(p, 0)
    p.click("#suT [data-k=detailing]")
    b.ok("Selector: en carros el ejemplo es el de siempre", p.get_attribute("#suN", "placeholder") == "Ej: Brillo Total Detailing", p.get_attribute("#suN", "placeholder"))
    angosta = abrir(b, ancho=320)
    for g, tipos in enumerate(GRUPOS):
        visibles = grupo(angosta, g)
        b.ok("Pestaña %d: rubros visibles sin desborde a 320 px" % (g + 1),
             visibles == tipos and not angosta.evaluate("document.documentElement.scrollWidth>innerWidth"), visibles)
        for tipo in tipos:
            angosta.click("#suT [data-k=%s]" % tipo)
            b.ok("Solo queda marcado " + tipo, angosta.evaluate(MARCADO) == [tipo], angosta.evaluate(MARCADO))

    # 2) El rubro viene en el enlace
    p = abrir(b, "/app/?nuevo=1&tipo=barberia")
    b.ok("Enlace con tipo=barberia: llega visible y marcada", p.is_visible("#suT [data-k=barberia]") and p.evaluate(MARCADO) == ["barberia"], p.evaluate(MARCADO))
    b.ok("Enlace con tipo=barberia: el ejemplo ya es de barbería", p.get_attribute("#suN", "placeholder") == "Ej: Barbería El Legado")
    # el rubro no se guarda: al volver sin el parámetro (p. ej. después de elegir «Carros» en la página de venta) no queda marcado
    p.evaluate("async()=>{const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.unregister()))}")
    p.goto(b.base + "/app/?nuevo=1")
    continuar(p)
    # La entrada recuerda la animación en la sesión, nunca el tipo de negocio.
    memoria = p.evaluate("()=>[Object.assign({},sessionStorage),localStorage.getItem('citaly_tipo')]")
    b.ok("Sin tipo en el enlace no queda marcado el rubro de la visita anterior",
         p.evaluate(MARCADO) == [] and memoria == [{"citaly_ent": "1"}, None], [p.evaluate(MARCADO), memoria])
    for raro in ("constructor", "toString", "inventado", "__proto__", "BARBERIA", "barberia%3Cscript%3E", "a", ""):
        p = abrir(b, "/app/?nuevo=1&tipo=" + raro)
        b.ok("Enlace con tipo=%r: no marca nada ni da error" % raro, p.evaluate(MARCADO) == [] and not p.errs and not html_mal(p), [p.evaluate(MARCADO), p.errs[:2]])
    p = abrir(b, "/app/?tipo=spa&nuevo=1&desde=venta")
    b.ok("El parámetro vale en cualquier posición del enlace", p.is_visible("#suT [data-k=spa]") and p.evaluate(MARCADO) == ["spa"], p.evaluate(MARCADO))

    # 3) Negocio de tatuajes
    p = registrar(b, "Tinta Viva Tattoo", "tatuajes")
    biz = p.evaluate("()=>window.__DB['biz/UNUEVO']||null")
    cfg = p.evaluate("()=>({svc:C.types.tatuajes.svc,tpl:C.tpl.tatuajes})")
    b.ok("Tatuajes: crea el negocio con su tipo y su slug", biz and biz["type"] == "tatuajes" and biz["slug"] == "tinta-viva-tattoo", biz and [biz.get("type"), biz.get("slug")])
    b.ok("Tatuajes: servicios, precios, minutos e íconos de cfg.js", biz and [[s["n"], s["p"], s["d"], s["ic"]] for s in biz["services"]] == [x[:4] for x in cfg["svc"]], biz and biz["services"])
    b.ok("Tatuajes: la cotización nace sin precio (en la página sale «Consultar»)", biz and biz["services"][0]["n"] == "Cotización de diseño" and biz["services"][0]["p"] == 0)
    b.ok("Tatuajes: sin módulo de vehículo ni tipos de carro", biz and biz["mods"] == {} and biz["veh"] == [], biz and [biz.get("mods"), biz.get("veh")])
    b.ok("Tatuajes: frase, descripción y preguntas de fábrica", biz and biz["tagline"] == cfg["tpl"]["tag"] and biz["blurb"] == cfg["tpl"]["blurb"] and len(biz["web"]["faqs"]) == 4)
    b.ok("Tatuajes: entra a la app sin errores", p.evaluate("()=>document.getElementById('main').classList.contains('on')") and not p.errs and not html_mal(p), p.errs[:3])
    b.ok("Tatuajes: la app no lo trata como negocio de carros", p.evaluate("()=>carBiz()") is False)
    pub = p.evaluate("()=>window.__DB['pub/tinta-viva-tattoo']||null")
    b.ok("Tatuajes: la página pública lleva el tipo (lo usa reservas para «otra persona»)", pub and pub["type"] == "tatuajes", pub and pub.get("type"))

    # 4) Negocio de mascotas, llegando desde la página de venta con el rubro en el enlace
    p = registrar(b, "Peludos Grooming", None, ruta="/app/?nuevo=1&tipo=mascotas")
    biz = p.evaluate("()=>window.__DB['biz/UNUEVO']||null")
    b.ok("Mascotas (rubro en el enlace): crea el negocio sin tocar el selector", biz and biz["type"] == "mascotas" and biz["slug"] == "peludos-grooming", biz and [biz.get("type"), biz.get("slug")])
    b.ok("Mascotas: cuatro servicios con ícono propio", biz and [s["ic"] for s in biz["services"]] == ["img:tina_mascota", "img:corte_mascota", "img:cortaunas", "img:cepillo_mascota"], biz and [s.get("ic") for s in biz["services"]])
    b.ok("Mascotas: «ya le toca volver» de fábrica (baño al mes, baño y corte a los 2)", biz and [s.get("re") for s in biz["services"]] == [1, 2, 1, None], biz and [s.get("re") for s in biz["services"]])
    b.ok("Mascotas: todas las duraciones están en la lista del editor de servicios", biz and all(s["d"] in (15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240, 300, 360, 480) for s in biz["services"]))
    b.ok("Mascotas: sin errores de JS ni HTML roto", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])

    # 5) Los de carros siguen naciendo igual
    p = registrar(b, "Brillo Total Detailing", "detailing")
    biz = p.evaluate("()=>window.__DB['biz/UNUEVO']||null")
    b.ok("Detailing: sigue naciendo con precio según vehículo", biz and biz["type"] == "detailing" and biz["mods"] == {"vehiculo": True} and len(biz["veh"]) == 3, biz and [biz.get("mods"), len(biz.get("veh") or [])])
