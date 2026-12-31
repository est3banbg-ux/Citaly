"""Páginas de venta por rubro que no son de carros (/para/barberia/, /para/consultorio/…), 28 nov 2026.
Las genera tools/gen-para.mjs con el mismo diseño y guion de la página de venta, pero sin nada de carros: la portada
usa la foto del rubro y conserva el ícono de respaldo. La demo no pregunta el vehículo y el cierre usa la misma pareja.
También revisa que todas las páginas de rubro (las de carros incluidas) manden el tipo de cfg.js a la app (&tipo=…)
y que el índice /para/ liste los 12 rubros por grupos."""
import json, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco, RAIZ

# carpeta → (tipo en cfg.js, palabra clave del title y del h1)
NUEVOS = {"barberia": ("barberia", "barberías"), "salon": ("salon", "salones de belleza"), "unas": ("unas", "salones de uñas"),
          "spa": ("spa", "spa y masajes"), "consultorio": ("salud", "consultorios"), "tatuajes": ("tatuajes", "estudios de tatuajes"),
          "mascotas": ("mascotas", "grooming y mascotas")}
CARROS = ["detailing", "lavacar", "pulido", "polarizado", "taller"]
CARRO_PAL = re.compile(r"\b(carros?|veh[ií]culos?|lavados?|cap[oó]|sed[aá]n|suv|placas?|pick-up)\b", re.I)
# lo que Citaly no hace o no se puede prometer, y precios viejos
# («elegir con quién» salió de esta lista el 28 nov 2026: ya existe, de Turbo en adelante)
PROHIBIDO = re.compile(r"recordatorios? autom[aá]tic|chatbot|\bbot\b|inventario|vacunas|ficha m[eé]dica|receta|"
                       r"₡150\.000|₡250\.000|₡30\.000\s*(?:/\s*mes|al mes)|instalaci[oó]n|testimonio|GlassStudio", re.I)   # ₡30.000 puede ser el precio de un servicio; al mes no


def plata(n):
    return "₡" + re.sub(r"\B(?=(\d{3})+(?!\d))", ".", str(int(n)))


def dur(m):
    return "%d min" % m if m < 60 else ("%d h %d min" % (m // 60, m % 60) if m % 60 else "%d h" % (m // 60))


def faltantes(p, carpeta):
    """Archivos y enlaces locales de la página que no existen en el repo."""
    refs = p.evaluate("[...document.querySelectorAll('[href],[src],source[srcset]')].map(e=>e.getAttribute('href')||e.getAttribute('src')||e.getAttribute('srcset'))")
    mal = []
    for r in refs:
        if not r or re.match(r"^(https?:|#|data:|mailto:|tel:)", r):
            continue
        ruta = r.split("?")[0].split("#")[0]
        if not ruta:
            continue
        f = os.path.normpath(os.path.join(RAIZ, ruta.lstrip("/")) if ruta.startswith("/") else os.path.join(RAIZ, carpeta, ruta))
        if not (os.path.exists(f) or os.path.exists(os.path.join(f, "index.html"))):
            mal.append(r)
    return mal


def a_la_vista(p, sel, bloque="center"):
    p.evaluate("([s,b])=>{document.documentElement.style.scrollBehavior='auto';document.querySelector(s).scrollIntoView({block:b})}", [sel, bloque])


TEXTO = """()=>{const t=[document.querySelector('.promo'),document.querySelector('header.menu'),document.querySelector('main'),document.getElementById('pega')]
  .filter(Boolean).map(e=>e.innerText).join('\\n');return t}"""

with Banco() as b:
    c = b.abrir("/", espera=1500)
    cfg = c.evaluate("""({promo:CITALY.monthly.promo,planes:Object.keys(CITALY.plans).map(k=>CITALY.plans[k].crc),
        tipos:Object.fromEntries(Object.keys(CITALY.types).map(k=>[k,(CITALY.types[k].svc||[]).map(s=>[s[0],s[1],s[2],s[3]||''])]))})""")
    c.context.close()
    precios_planes = [plata(cfg["promo"])] + [plata(x) for x in cfg["planes"][1:]]

    for carpeta, (tipo, clave) in NUEVOS.items():
        S = cfg["tipos"][tipo]
        con_precio = [s for s in S if s[1] > 0][:4]
        for ancho, alto in ((360, 740), (390, 844), (1280, 900)):
            movil = ancho < 800
            e = "%s %d px" % (carpeta, ancho)
            p = b.abrir("/para/%s/" % carpeta, ancho=ancho, alto=alto, movil=movil, espera=1500)
            b.ok("%s: sin errores de JavaScript" % e, not p.errs, p.errs[:3])
            b.ok("%s: nada se sale de la pantalla" % e, not p.evaluate("document.documentElement.scrollWidth>innerWidth"))

            # ---- SEO (igual en todos los anchos: se revisa una vez)
            if ancho == 390:
                h = p.evaluate("""()=>({h1:[...document.querySelectorAll('h1')].map(x=>x.textContent),t:document.title,
                    d:document.querySelector('meta[name=description]').content,can:document.querySelector('link[rel=canonical]').href,
                    og:document.querySelector('meta[property="og:url"]').content,ogt:document.querySelector('meta[property="og:title"]').content,
                    ld:[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>s.textContent),
                    faq:[...document.querySelectorAll('.dudas details')].map(d=>[d.querySelector('summary').textContent,d.querySelector('p').textContent])})""")
                b.ok("%s: un solo h1 y tiene la palabra clave" % e, len(h["h1"]) == 1 and ("Sistema de citas para " + clave) in h["h1"][0], h["h1"])
                b.ok("%s: title de 60 caracteres o menos, con la palabra clave" % e, len(h["t"]) <= 60 and ("Sistema de citas para " + clave) in h["t"], (len(h["t"]), h["t"]))
                b.ok("%s: descripción de 140 a 155 caracteres" % e, 140 <= len(h["d"]) <= 155, (len(h["d"]), h["d"]))
                url = "https://citalyapp.com/para/%s/" % carpeta
                b.ok("%s: canonical y Open Graph apuntan a la página" % e, h["can"] == url and h["og"] == url and h["ogt"] == h["t"], (h["can"], h["og"]))
                ld = json.loads(h["ld"][0]) if len(h["ld"]) == 1 else {}
                g = {x["@type"]: x for x in ld.get("@graph", [])}
                app = g.get("SoftwareApplication", {})
                b.ok("%s: JSON-LD de la app sin estrellas ni reseñas, con los precios de cfg.js" % e,
                     app.get("url") == url and "aggregateRating" not in app and "review" not in app
                     and [int(o["price"]) for o in app.get("offers", [])] == cfg["planes"], app)
                b.ok("%s: JSON-LD de preguntas igual a las preguntas que se ven" % e,
                     [[q["name"], q["acceptedAnswer"]["text"]] for q in g.get("FAQPage", {}).get("mainEntity", [])] == h["faq"] and len(h["faq"]) >= 6, len(h["faq"]))
                b.ok("%s: la migaja dice «Para tu negocio» y la página" % e, [i["item"] for i in g.get("BreadcrumbList", {}).get("itemListElement", [])][-1:] == [url])

            # ---- portada con dos fotos, sin capó y con el dibujo como respaldo
            esc = p.evaluate("""()=>{const c=document.getElementById('carro');return {rb:c.classList.contains('rb'),pic:[...c.querySelectorAll('img.escena')].map(i=>i.complete && i.naturalWidth && i.getAttribute('src')),
                ic:[...c.querySelectorAll('.arte .pza img')].map(i=>i.getAttribute('src')),arte:[...c.querySelectorAll('.arte')].map(a=>getComputedStyle(a).display),
                capo:[...document.querySelectorAll('img,source')].some(i=>/capo/.test(i.getAttribute('src')||i.getAttribute('srcset')||''))}}""")
            par = ["/img/venta/" + carpeta + lado + ("-m.webp" if ancho <= 760 else ".webp") for lado in ("", "-opaco")]
            b.ok("%s: portada con foto y dibujo de respaldo sin imágenes del capó" % e,
                 esc["rb"] and esc["pic"] == par and not esc["capo"] and len(esc["ic"]) == 2 and len(set(esc["ic"])) == 1
                 and os.path.exists(os.path.join(RAIZ, esc["ic"][0].lstrip("/"))) and esc["arte"] == ["block", "block"], esc)

            # ---- la historia: se cuenta sola al entrar en pantalla, completa y con el mismo monto que cfg.js
            a_la_vista(p, "#carro .chat")
            p.wait_for_timeout(5200)
            hi = p.evaluate("""()=>{const c=document.getElementById('carro'),q=s=>(c.querySelector(s)||{}).textContent||'';return {
                ocultos:[...c.querySelectorAll('.paso')].filter(x=>getComputedStyle(x).opacity!=='1').length,pasos:c.querySelectorAll('.paso').length,
                ms:[...c.querySelectorAll('.chat .msj')].map(x=>x.firstChild.nodeValue),sin:q('.sinresp'),perdio:q('.perdio'),pierde:q('.perdio span'),
                gana:q('.gano b'),solo:q('.solo'),pros:c.querySelectorAll('.pros li').length,que:q('.fila .que'),res:q('.tarj span'),
                dentro:[...c.querySelectorAll('.perdio,.gano,.pros')].every(x=>{const r=x.getBoundingClientRect(),k=c.getBoundingClientRect();return r.top>=k.top&&r.bottom<=k.bottom&&r.left>=k.left-1&&r.right<=k.right+1})}}""")
            precio = next((s[1] for s in S if s[0] == hi["que"]), None)
            b.ok("%s: la historia está completa (2 preguntas, «2 sin contestar», «Ya no, gracias…», «Se fue con otro», «Reservó solo/a», 3 ventajas)" % e,
                 hi["pasos"] == 11 and hi["ocultos"] == 0 and len(hi["ms"]) == 3 and "2 sin contestar" in hi["sin"].replace("\xa0", " ")
                 and hi["ms"][2].startswith("Ya no, gracias") and hi["perdio"].startswith("Se fue con otro") and re.match(r"Reservó sol[oa] a las", hi["solo"])
                 and hi["pros"] == 3 and hi["res"].startswith(hi["que"]), hi)
            b.ok("%s: lo perdido y lo ganado son el mismo monto y es el precio de «%s» en cfg.js" % (e, hi["que"]),
                 precio and hi["pierde"] == "−" + plata(precio) and hi["gana"] == "+" + plata(precio), (hi["pierde"], hi["gana"], precio))
            b.ok("%s: el sello, las ventajas y lo ganado caben dentro de la portada" % e, hi["dentro"])

            # ---- demo: servicios y precios de cfg.js, sin vehículo, íconos grabados que cargan
            a_la_vista(p, "#demo", "start")
            p.wait_for_timeout(600)
            d = p.evaluate("""()=>({veh:window.CITALY_DEMO.veh,vis:!!document.getElementById('vehs').offsetParent,
                pregs:[...document.querySelectorAll('#pant .v1 .preg')].filter(x=>x.offsetParent).map(x=>x.textContent),
                servs:[...document.querySelectorAll('#servs .serv')].map(x=>x.innerText.replace(/\\s+/g,' ')),
                ic:[...document.querySelectorAll('#servs .serv img'),document.querySelector('#pant .cab img')].filter(Boolean).map(i=>[i.getAttribute('src'),i.complete&&i.naturalWidth>0])})""")
            b.ok("%s: la demo no pregunta el vehículo" % e, d["veh"] is False and not d["vis"] and len(d["pregs"]) == 1 and not CARRO_PAL.search(" ".join(d["pregs"])), d)
            b.ok("%s: la demo trae los servicios con precio de cfg.js, con su precio y duración" % e,
                 len(d["servs"]) == len(con_precio) and all(s[0] in t and plata(s[1]) in t and dur(s[2]) in t for s, t in zip(con_precio, d["servs"])), (d["servs"], con_precio))
            b.ok("%s: los íconos de la demo son los grabados livianos (/img/ic/mini/) y cargan" % e,
                 len(d["ic"]) == len(con_precio) + 1 and all(s.startswith("/img/ic/mini/") and ok and os.path.exists(os.path.join(RAIZ, s.lstrip("/"))) for s, ok in d["ic"])
                 and [x[0] for x in d["ic"][:-1]] == ["/img/ic/mini/%s.webp" % s[3][4:] for s in con_precio], d["ic"])
            for sel in ('[data-svc="0"]', "#sig", '[data-hora="0"]', "#sig"):
                p.locator(sel).click()
                p.wait_for_timeout(150)
            fin = p.evaluate("()=>({paso:document.getElementById('pant').dataset.paso,si:document.getElementById('llega').classList.contains('si'),txt:document.getElementById('notiTxt').textContent})")
            b.ok("%s: la demo se completa (servicio → día y hora → reservar) y aparece el aviso con el servicio y su precio" % e,
                 fin["paso"] == "3" and fin["si"] and fin["txt"].startswith(con_precio[0][0] + ", " + plata(con_precio[0][1])), fin)

            # ---- botones de registro: todos con el tipo de cfg.js, y no lo pierden al tocarlos
            ctas = p.evaluate("[...document.querySelectorAll('a[href*=\"nuevo=1\"]')].map(a=>a.getAttribute('href'))")
            b.ok("%s: todos los botones de registro llevan &tipo=%s" % (e, tipo), len(ctas) >= 8 and all(h == "/app/?nuevo=1&desde=para-%s&tipo=%s" % (carpeta, tipo) for h in ctas), ctas)
            tocado = p.evaluate("()=>{const a=document.querySelector('#planes a[href*=\"nuevo=1\"]');a.addEventListener('click',e=>e.preventDefault());a.click();return a.getAttribute('href')}")
            b.ok("%s: al tocar un botón sigue llevando el tipo" % e, tocado.endswith("&tipo=" + tipo), tocado)

            # ---- textos
            texto = p.evaluate(TEXTO)
            b.ok("%s: ninguna palabra de carros en el texto visible (fuera del pie)" % e, not CARRO_PAL.search(texto), CARRO_PAL.findall(texto)[:5])
            b.ok("%s: nada de lo que Citaly no hace, ni precios viejos" % e, not PROHIBIDO.search(texto), PROHIBIDO.findall(texto)[:5])
            b.ok("%s: sin signos dobles ni espacios raros" % e, not re.search(r"[!?¡¿]{2}|\.\.(?!\.)| ,| \.", texto), re.findall(r".{15}(?:[!?¡¿]{2}|\.\.| ,| \.).{5}", texto)[:3])
            tags = p.evaluate("[...document.querySelectorAll('.tags li')].map(x=>x.innerText.replace(/\\s+/g,' '))")
            b.ok("%s: servicios típicos con precio (o «Consultar») y duración de cfg.js" % e,
                 len(tags) == len(S) and all(s[0] in t and (plata(s[1]) if s[1] > 0 else "Consultar") in t and dur(s[2]) in t for s, t in zip(S, tags)), tags)
            b.ok("%s: los precios de los planes son los de cfg.js" % e, p.evaluate("[...document.querySelectorAll('#planes .precio b')].map(x=>x.textContent)") == precios_planes)
            b.ok("%s: archivos y enlaces locales existen" % e, not faltantes(p, "para/" + carpeta), faltantes(p, "para/" + carpeta))
            pie = p.evaluate("[...document.querySelectorAll('footer.pata a[href^=\"/para/\"]')].map(a=>a.getAttribute('href'))")
            b.ok("%s: el pie enlaza a las 11 páginas hermanas y al índice" % e,
                 set(pie) == {"/para/"} | {"/para/%s/" % k for k in list(NUEVOS) + CARROS if k != carpeta}, pie)

            # ---- cierre sin capó: el escenario se enciende y la página no truena
            a_la_vista(p, "#cierre")
            p.wait_for_timeout(2400)
            ci = p.evaluate("""()=>{const c=document.getElementById('cierre'),br=document.getElementById('brillo');return {rb:c.classList.contains('rb'),
                arte:[...c.querySelectorAll('.arte')].map(a=>getComputedStyle(a).display),clip:br?br.style.clipPath:'?',ic:[...c.querySelectorAll('.pza img')].map(i=>i.complete&&i.naturalWidth>0),
                par:[...c.querySelectorAll('img.escena')].map(i=>i.complete && i.naturalWidth && i.getAttribute('src')),
                btn:c.querySelectorAll('a.btn').length}}""")
            b.ok("%s: el cierre usa el escenario (sin capó), se enciende completo y trae sus dos botones" % e,
                 ci["rb"] and ci["par"] == par[::-1] and ci["arte"] == ["block", "block"] and ci["clip"] in ("inset(0px 0% 0px 0px)", "inset(0px 0px 0px 0px)", "inset(0px)", "none") and all(ci["ic"]) and len(ci["ic"]) == 2 and ci["btn"] == 2, ci)
            b.ok("%s: sigue sin errores de JavaScript" % e, not p.errs, p.errs[:3])
            p.context.close()

        # ---- celular bajo: la barra fija de abajo no tapa el sello ni lo ganado
        p = b.abrir("/para/%s/" % carpeta, ancho=360, alto=640, espera=1500)
        p.evaluate("()=>{document.documentElement.style.scrollBehavior='auto';const e=document.querySelector('#carro .perdio');window.scrollTo(0,e.getBoundingClientRect().bottom+scrollY-innerHeight+24)}")
        p.wait_for_timeout(5200)
        t = p.evaluate("""()=>{const g=document.getElementById('pega'),v=getComputedStyle(g),r=g.getBoundingClientRect(),vis=g.classList.contains('ya')&&v.display!=='none';
          return [...document.querySelectorAll('#carro .perdio,#carro .gano')].filter(e=>{const q=e.getBoundingClientRect();return vis&&q.bottom>r.top+2&&q.top<r.bottom&&q.top<innerHeight}).length}""")
        b.ok("%s 360×640: la barra de abajo no tapa el sello ni lo ganado" % carpeta, t == 0, t)
        p.context.close()

        # ---- movimiento reducido: nada queda invisible esperando una animación
        p = b.abrir("/para/%s/" % carpeta, ancho=390, alto=844, espera=1500, reducir=True)
        a_la_vista(p, "#cierre")
        p.wait_for_timeout(600)
        r = p.evaluate("""()=>({pasos:[...document.querySelectorAll('#carro .paso,#carro .pros')].filter(e=>getComputedStyle(e).opacity!=='1').length,
            sube:[...document.querySelectorAll('.sube')].filter(e=>getComputedStyle(e).opacity!=='1').length,
            lema:[...document.querySelectorAll('#lema span')].filter(e=>getComputedStyle(e).opacity!=='1').length,
            brillo:getComputedStyle(document.getElementById('brillo')).clipPath})""")
        b.ok("%s, movimiento reducido: la historia, los títulos, la frase y el cierre se ven completos" % carpeta,
             r["pasos"] == 0 and r["sube"] == 0 and r["lema"] == 0 and r["brillo"] == "none" and not p.errs, (r, p.errs[:2]))
        p.context.close()

    # ---- las 5 de carros: ahora mandan su tipo, y siguen con capó y su caso real
    for carpeta in CARROS:
        p = b.abrir("/para/%s/" % carpeta, ancho=390, alto=844, espera=1500)
        ctas = p.evaluate("[...document.querySelectorAll('a[href*=\"nuevo=1\"]')].map(a=>a.getAttribute('href'))")
        b.ok("/para/%s/: todos los botones de registro llevan &tipo=%s" % (carpeta, carpeta), len(ctas) >= 8 and all(h == "/app/?nuevo=1&desde=para-%s&tipo=%s" % (carpeta, carpeta) for h in ctas), ctas)
        tocado = p.evaluate("()=>{const a=document.querySelector('#planes a[href*=\"nuevo=1\"]');a.addEventListener('click',e=>e.preventDefault());a.click();return a.getAttribute('href')}")
        b.ok("/para/%s/: al tocar un botón sigue llevando el tipo" % carpeta, tocado.endswith("&tipo=" + carpeta), tocado)
        k = p.evaluate("""()=>({rb:!!document.querySelector('.carro.rb,.cierre.rb'),capo:document.querySelectorAll('#carro picture').length,cierre:document.querySelectorAll('#cierre picture').length,
            caso:!!document.querySelector('#caso .fotos'),ayuda:!!document.getElementById('ayuda'),veh:window.CITALY_DEMO.veh})""")
        b.ok("/para/%s/: sigue con el capó en la portada y el cierre, y el caso de GlassStudioCR" % carpeta,
             not k["rb"] and k["capo"] == 2 and k["cierre"] == 2 and k["caso"] and not k["ayuda"], k)
        b.ok("/para/%s/: sin errores de JavaScript" % carpeta, not p.errs, p.errs[:3])
        p.context.close()

    # ---- índice /para/: los 12 rubros por grupos, botones sin tipo
    for ancho, alto, movil in ((390, 844, True), (1280, 900, False)):
        p = b.abrir("/para/", ancho=ancho, alto=alto, movil=movil, espera=1200)
        e = "índice %d px" % ancho
        i = p.evaluate("""()=>({g:[...document.querySelectorAll('.grupo-t')].map(x=>[x.textContent,[...x.nextElementSibling.querySelectorAll('h3 a')].map(a=>a.getAttribute('href'))]),
            t:document.title,d:document.querySelector('meta[name=description]').content,h1:document.querySelectorAll('h1').length,
            ld:JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent),ctas:[...document.querySelectorAll('a[href*="nuevo=1"]')].map(a=>a.getAttribute('href'))})""")
        grupos = [["Carros", CARROS], ["Belleza y cuidado personal", ["barberia", "salon", "unas", "spa"]], ["Más negocios", ["consultorio", "tatuajes", "mascotas"]]]
        b.ok("%s: los 12 rubros, agrupados (Carros · Belleza y cuidado personal · Más negocios)" % e, i["g"] == [[n, ["/para/%s/" % k for k in l]] for n, l in grupos], i["g"])
        b.ok("%s: title y descripción con «carros», sin decir que es solo para carros" % e,
             "carros" in i["t"] and len(i["t"]) <= 60 and 140 <= len(i["d"]) <= 155 and "barber" in i["d"] and i["h1"] == 1, (i["t"], len(i["d"])))
        b.ok("%s: el JSON-LD lista las 12 páginas" % e, len(i["ld"].get("hasPart", [])) == 12 and i["ld"]["name"] == i["t"])
        b.ok("%s: los botones de registro van sin tipo" % e, i["ctas"] and all(h == "/app/?nuevo=1&desde=para-inicio" for h in i["ctas"]), i["ctas"])
        b.ok("%s: sin errores y nada se sale de la pantalla" % e, not p.errs and not p.evaluate("document.documentElement.scrollWidth>innerWidth"), p.errs[:2])
        b.ok("%s: archivos y enlaces locales existen" % e, not faltantes(p, "para"), faltantes(p, "para"))
        p.context.close()

    # ---- sitemap: las 13 páginas, una vez cada una
    sm = open(os.path.join(RAIZ, "sitemap.xml"), encoding="utf-8").read()
    locs = re.findall(r"<loc>https://citalyapp\.com(/para/[^<]*)</loc>", sm)
    b.ok("sitemap.xml trae /para/ y las 12 páginas de rubro, sin repetir",
         sorted(locs) == sorted(["/para/"] + ["/para/%s/" % k for k in list(NUEVOS) + CARROS]), locs)

# La demo de consultorio habla del paciente (revisión de Opus, 28 nov): el resto de la página ya lo hacía
with Banco() as b:
    p = b.abrir("/para/consultorio/", ancho=390, alto=844, espera=1500)
    t = p.evaluate("()=>document.getElementById('demo').innerText")
    b.ok("consultorio: la demo dice «paciente» y «tipos de cita», no «cliente»", "Así reserva tu paciente" in t and "como si fueras tu paciente" in t and "tipos de cita" in t and "tu cliente" not in t, t[:160])
    p = b.abrir("/para/barberia/", ancho=390, alto=844, espera=1500)
    t = p.evaluate("()=>document.getElementById('demo').innerText")
    b.ok("barbería: la demo sigue diciendo «cliente» y «servicios»", "Así reserva tu cliente" in t and "Los servicios son" in t, t[:160])
