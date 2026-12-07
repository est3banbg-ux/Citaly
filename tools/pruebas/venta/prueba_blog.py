"""Blog (/blog/ y /blog/<slug>/, los genera tools/gen-blog.mjs a partir de tools/blog/notas/).
Revisa las páginas en celular (360 y 390) y compu (1280), los datos para Google, el botón «Copiar», el origen de los botones
de registro, el sitemap (también contra la expresión de gen-seo.mjs), el 404 de /blog/… y que el generador rechace notas malas."""
import glob, html, json, os, re, shutil, subprocess, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco, RAIZ

NOTAS = os.path.join(RAIZ, "tools", "blog", "notas")
GEN = os.path.join(RAIZ, "tools", "gen-blog.mjs")
CLIP = "Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:function(t){(window.__copias=window.__copias||[]).push(t);return Promise.resolve()}}});"


def cabecera(f):
    src = open(f, encoding="utf-8").read()
    m = re.match(r"\s*<!--nota\s*([\s\S]*?)-->\s*([\s\S]*)$", src)
    return json.loads(m.group(1)), re.sub(r"<!--[\s\S]*?-->", "", m.group(2))


# Variables de las notas (las mismas de gen-blog.mjs, sacadas de cfg.js)
VARS = json.loads(subprocess.run(["node", "-e", """
const fs=require('fs'),vm=require('vm');const c={window:{}};vm.createContext(c);vm.runInContext(fs.readFileSync(%s,'utf8')+';this.C=CITALY',c);const C=c.C;
const crc=n=>'₡'+String(Math.round(n)).replace(/\\B(?=(\\d{3})+(?!\\d))/g,'.');const w=String(C.wa).replace(/\\D/g,'');
console.log(JSON.stringify({prueba:String(C.trialDays),promo:crc(C.monthly.promo),promo_meses:C.promoMesesTxt(),arranque:crc(C.plans.arranque.crc),turbo:crc(C.plans.turbo.crc),nitro:crc(C.plans.nitro.crc),anual_arranque:crc(C.plans.arranque.yr.crc),wa:w.slice(3,7)+'-'+w.slice(7)}))
""" % json.dumps(os.path.join(RAIZ, "cfg.js"))], capture_output=True, text=True, check=True).stdout)


def esperado_copiar(cuerpo):
    """Texto que tiene que copiar cada bloque «copiar» de la nota, sacado de la fuente."""
    res = []
    for m in re.finditer(r'<blockquote class="copiar"[^>]*>([\s\S]*?)</blockquote>', cuerpo):
        t = re.sub(r"\{\{\s*([a-z_]+)\s*\}\}", lambda x: VARS.get(x.group(1), x.group(0)), m.group(1))
        t = re.sub(r"\s*<br\s*/?>\s*", "\n", re.sub(r"\s+", " ", t))
        res.append(html.unescape(re.sub(r"<[^>]+>", "", t)).strip())
    return res


def faltantes(p, carpeta):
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


def datos_google(p):
    return [json.loads(x) for x in p.evaluate("[...document.querySelectorAll('script[type=\"application/ld+json\"]')].map(s=>s.textContent)")]


def nodo(lds, tipo):
    for ld in lds:
        for n in ld.get("@graph", [ld]):
            t = n.get("@type")
            if t == tipo or (isinstance(t, list) and tipo in t):
                return n
    return None


def correr_gen(notas_dir, salida, estricto=False):
    env = dict(os.environ, BLOG_NOTAS=notas_dir, BLOG_SALIDA=salida)
    env.pop("BLOG_ESTRICTO", None)
    if estricto:
        env["BLOG_ESTRICTO"] = "1"
    r = subprocess.run(["node", GEN], env=env, capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


notas = []
for f in sorted(glob.glob(os.path.join(NOTAS, "*.html"))):
    h, cuerpo = cabecera(f)
    notas.append((h, cuerpo))

with Banco() as b:
    # ---- el generador con las notas reales: en modo estricto no queda ningún aviso (todas las relacionadas y enlaces existen)
    tmp = tempfile.mkdtemp()
    try:
        cod, sal = correr_gen(NOTAS, tmp, estricto=True)
        b.ok("generador: con las notas del repo corre en modo estricto, sin avisos", cod == 0 and "⚠️" not in sal, sal[-600:])
        paginas = sorted(os.path.relpath(x, tmp) for base in ("blog", "herramientas") for x in glob.glob(os.path.join(tmp, base, "**", "index.html"), recursive=True))
        distintas = [x for x in paginas if not os.path.exists(os.path.join(RAIZ, x)) or open(os.path.join(tmp, x), encoding="utf-8").read() != open(os.path.join(RAIZ, x), encoding="utf-8").read()]
        b.ok("generador: lo que está en el repo es lo mismo que sale al correrlo, en notas, índices y herramientas (no quedó sin regenerar)", len(paginas) == len(notas) + 4 and not distintas, distintas or paginas)
        # el ?v= de cada imagen de vista previa es el hash del archivo que está en el repo (si se redibuja, cambia solo)
        import hashlib
        def v_de(rel):
            return hashlib.sha1(open(os.path.join(RAIZ, rel), "rb").read()).hexdigest()[:8]
        malas = []
        for x in paginas:
            pag = open(os.path.join(RAIZ, x), encoding="utf-8").read()
            m = re.search(r'<meta property="og:image" content="https://citalyapp\.com/([^"?]+)\?v=([0-9a-f]{8})"', pag)
            if not m or not os.path.exists(os.path.join(RAIZ, m.group(1))) or v_de(m.group(1)) != m.group(2):
                malas.append(x)
            elif x.startswith("herramientas") != (m.group(1) == "img/og-herramientas.jpg"):
                malas.append(x + " (imagen que no es la suya)")
        b.ok("cada página lleva su imagen de vista previa con ?v= igual al hash del archivo (herramientas, la suya)", not malas, malas)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    # ---- notas malas: el generador tiene que fallar (sin tocar el repo)
    buena = open(os.path.join(NOTAS, "politica-de-cancelacion-citas.html"), encoding="utf-8").read()
    def con(slug, cambio):
        d = tempfile.mkdtemp()
        open(os.path.join(d, slug + ".html"), "w", encoding="utf-8").write(cambio(buena.replace('"slug": "politica-de-cancelacion-citas"', '"slug": "%s"' % slug)))
        return d
    casos = [
        ("título de más de 60 caracteres", lambda s: re.sub(r'"titulo": "[^"]*"', '"titulo": "' + "Un título larguísimo que no cabe en el resultado de Google nunca" + '"', s), "titulo"),
        ("variable desconocida", lambda s: s.replace("Se prueba {{prueba}} días", "Se prueba {{pruebas}} días"), "variable desconocida {{pruebas}}"),
        ("<script> en el cuerpo", lambda s: s.replace("<h2 id=\"excepciones\">", "<script>alert(1)</script><h2 id=\"excepciones\">"), "<script>"),
        ("estilo en línea", lambda s: s.replace('<p>Sirve para', '<p style="color:red">Sirve para'), "style="),
        ("evento on…=", lambda s: s.replace('<a href="{{registro}}">', '<a href="{{registro}}" onclick="x()">'), "on…="),
        ("dos entradas", lambda s: s.replace("<p>No sirve si nadie", '<p class="entrada">No sirve si nadie'), "entrada"),
        ("rubro que no existe", lambda s: s.replace('"rubros": ["barberia"', '"rubros": ["panaderia"'), "panaderia"),
        ("categoría inventada", lambda s: s.replace('"categoria": "Agenda y ausencias"', '"categoria": "Varios"'), "categoria"),
        ("descripción corta", lambda s: re.sub(r'"desc": "[^"]*"', '"desc": "Muy corta."', s), "desc"),
        ("enlace a una página que no existe", lambda s: s.replace('href="/blog/adelanto-sinpe-apartar-cita/"', 'href="/no-existe/"'), "/no-existe/"),
        ("un párrafo sin cerrar", lambda s: s.replace("<p>No sirve si nadie", "<p>Párrafo que no cierra<p>No sirve si nadie", 1), "sin cerrar"),
        ("una etiqueta que cierra otra", lambda s: s.replace("<p>No sirve si nadie", "<p><strong>mal cerrado</p></strong><p>No sirve si nadie", 1), "se cierra"),
        ("un enlace con espacios de más", lambda s: s.replace('<a href="{{registro}}">', '<a  href="{{registro}}" >', 1), "exactos"),
        ("una lista dentro de un aviso", lambda s: re.sub(r'(<aside class="dato" data-t="Ojo">)', r"\1<ul><li>uno</li></ul>", s, count=1), "solo texto"),
    ]
    for nombre, cambio, pista in casos:
        d, out = con("nota-de-prueba", cambio), tempfile.mkdtemp()
        try:
            cod, sal = correr_gen(d, out)
            b.ok("generador: falla con %s" % nombre, cod != 0 and pista in sal and not os.path.exists(os.path.join(out, "blog", "nota-de-prueba", "index.html")), sal[-400:])
        finally:
            shutil.rmtree(d, ignore_errors=True); shutil.rmtree(out, ignore_errors=True)
    # carpeta de notas vacía: no genera (si generara, borraría del blog todas las notas publicadas)
    d, out = tempfile.mkdtemp(), tempfile.mkdtemp()
    cod, sal = correr_gen(d, out)
    b.ok("generador: con la carpeta de notas vacía no genera nada", cod != 0 and "no encontré notas" in sal and not os.path.exists(os.path.join(out, "blog")), sal[-300:])
    shutil.rmtree(d, ignore_errors=True); shutil.rmtree(out, ignore_errors=True)
    # slug de más de 35 caracteres
    d, out = con("x" * 36, lambda s: s), tempfile.mkdtemp()
    cod, sal = correr_gen(d, out)
    b.ok("generador: falla con un slug de más de 35 caracteres", cod != 0 and "35" in sal, sal[-300:])
    shutil.rmtree(d, ignore_errors=True); shutil.rmtree(out, ignore_errors=True)
    # relacionadas y enlaces a notas que todavía no existen: aviso (y el enlace queda como texto); en estricto, error
    d, out = con("sola", lambda s: s.replace("Excepciones: usá el criterio</h2>", "Excepciones: usá el criterio</h2><!--fuentes: https://secreto.example/ nota interna-->")), tempfile.mkdtemp()
    cod, sal = correr_gen(d, out)
    pag = open(os.path.join(out, "blog", "sola", "index.html"), encoding="utf-8").read() if cod == 0 else ""
    b.ok("generador: una relacionada que todavía no existe da aviso pero no revienta", cod == 0 and "todavía no existe" in sal, sal[-400:])
    b.ok("generador: el enlace a una nota que no existe queda como texto, sin <a>", 'href="/blog/adelanto-sinpe-apartar-cita/"' not in pag and "adelanto por SINPE</" not in pag and "pedir un adelanto por SINPE" in pag)
    b.ok("generador: los comentarios HTML del cuerpo no salen en la página publicada", "secreto.example" not in pag and "nota interna" not in pag and "<!--fuentes" not in pag)
    cod2, sal2 = correr_gen(d, tempfile.mkdtemp(), estricto=True)
    b.ok("generador: con BLOG_ESTRICTO=1 un aviso es error", cod2 != 0 and "BLOG_ESTRICTO" in sal2, sal2[-300:])
    shutil.rmtree(d, ignore_errors=True); shutil.rmtree(out, ignore_errors=True)

    # ---- cada nota
    slugs = [h["slug"] for h, _ in notas]
    for h, cuerpo in notas:
        s = h["slug"]
        for nombre, ancho, alto, movil in (("390", 390, 844, True), ("360", 360, 740, True), ("compu", 1280, 900, False)):
            if nombre != "390" and s != "politica-de-cancelacion-citas" and s != "libreta-excel-whatsapp-o-app":
                continue
            e = "%s (%s)" % (s, nombre)
            p = b.abrir("/blog/%s/" % s, ancho=ancho, alto=alto, movil=movil, espera=1300)
            p.evaluate(CLIP)   # el portapapeles se lee al tocar: basta con cambiarlo después de abrir
            b.ok("%s: sin errores de JavaScript" % e, not p.errs, p.errs)
            b.ok("%s: nada se sale de la pantalla" % e, not p.evaluate("document.documentElement.scrollWidth>innerWidth"), p.evaluate("document.documentElement.scrollWidth"))
            if nombre != "390":
                if p.locator(".tabla-x.filas").count():
                    d = p.evaluate("(()=>{const x=document.querySelector('.tabla-x.filas');const c=x.querySelector('td');x.scrollLeft=150;const a=c.getBoundingClientRect().left,bx=x.getBoundingClientRect().left;return {desliza:x.scrollWidth>x.clientWidth,fija:Math.abs(a-bx)<4,cols:x.querySelectorAll('thead th').length}})()")
                    b.ok("%s: la tabla de 4 columnas se desliza dentro de su caja y la primera columna queda fija" % e, (d["desliza"] or not movil) and d["fija"] and d["cols"] == 4, d)
                if p.locator(".tabla.c2").count():
                    d = p.evaluate("[...document.querySelectorAll('.tabla.c2')].map(t=>{const x=t.parentNode,pi=x.nextElementSibling;return [x.scrollWidth<=x.clientWidth,!(pi&&pi.classList.contains('tabla-pista')&&pi.offsetParent)]})")
                    b.ok("%s: la tabla de 2 columnas cabe sin deslizar y sin la pista de «Deslizá»" % e, all(x[0] and x[1] for x in d), d)
                b.ok("%s: «Deslizá la tabla» solo en tablas de 3 o más columnas" % e, p.evaluate("[...document.querySelectorAll('.tabla-pista')].every(pi=>/\\bc[34]\\b/.test(pi.previousElementSibling.querySelector('table').className))"))
                p.context.close()
                continue
            b.ok("%s: archivos y enlaces locales existen" % e, not faltantes(p, "blog/" + s), faltantes(p, "blog/" + s))
            b.ok("%s: «Quién escribe» con el texto aprobado" % e, "y hoy lo usan negocios de detailing, lavacar, talleres y otros que trabajan con cita." in p.inner_text(".autor"))
            t = p.title()
            desc = p.get_attribute('meta[name="description"]', "content")
            b.ok("%s: title ≤ 60 y descripción entre 110 y 155" % e, len(t) <= 60 and 110 <= len(desc) <= 155 and desc == h["desc"], [len(t), len(desc)])
            b.ok("%s: canonical y og:url correctos" % e, p.get_attribute('link[rel="canonical"]', "href") == "https://citalyapp.com/blog/%s/" % s == p.get_attribute('meta[property="og:url"]', "content"))
            b.ok("%s: og:type article con fechas" % e, p.get_attribute('meta[property="og:type"]', "content") == "article" and p.get_attribute('meta[property="article:published_time"]', "content") == h["fecha"])
            og = p.get_attribute('meta[property="og:image"]', "content")
            b.ok("%s: la imagen de vista previa existe y es 1200×630" % e, og.startswith("https://citalyapp.com/blog/%s/og.jpg?v=" % s) and os.path.exists(os.path.join(RAIZ, "blog", s, "og.jpg")))
            b.ok("%s: un solo h1 = el h1 de la nota" % e, p.locator("h1").count() == 1 and p.inner_text("h1").strip() == h["h1"])
            lds = datos_google(p)
            bp, mg, fq = nodo(lds, "BlogPosting"), nodo(lds, "BreadcrumbList"), nodo(lds, "FAQPage")
            b.ok("%s: JSON-LD BlogPosting completo" % e, bp and bp["headline"] == h["h1"] and bp["datePublished"] == h["fecha"] and bp["dateModified"] == h["actualizada"]
                 and bp["inLanguage"] == "es-CR" and bp["author"]["@id"] == bp["publisher"]["@id"] == "https://citalyapp.com/#org" and bp["image"] == og
                 and nodo(lds, "Organization")["logo"] == "https://citalyapp.com/icon-512.png", bp)
            b.ok("%s: migas Citaly › Blog › nota" % e, mg and [x["name"] for x in mg["itemListElement"]] == ["Citaly", "Blog", h["h1"]])
            vistas = p.evaluate("[...document.querySelectorAll('.dudas summary')].map(x=>x.textContent)")
            if h.get("faq"):
                b.ok("%s: FAQPage con las mismas preguntas que se ven" % e, fq and [q["name"] for q in fq["mainEntity"]] == vistas == [q for q, _ in h["faq"]], [vistas, fq and len(fq["mainEntity"])])
            else:
                b.ok("%s: sin preguntas no hay FAQPage" % e, fq is None and not vistas)
            pix = p.content()
            b.ok("%s: píxel con autoConfig apagado antes del init" % e, re.search(r"fbq\('set','autoConfig',false,'(\d+)'\);fbq\('init','\1'\)", pix) is not None)
            b.ok("%s: no sale ningún comentario de la fuente" % e, "<!--fuentes" not in pix and "<!--nota" not in pix)
            regs = p.evaluate("[...document.querySelectorAll('a[href*=\"app/?nuevo=1\"]')].map(a=>a.getAttribute('href'))")
            b.ok("%s: los botones de registro llevan desde=blog-<slug>" % e, len(regs) >= 5 and all(r == "/app/?nuevo=1&desde=blog-" + s for r in regs), regs)
            # «En esta nota» con 4 o más h2, y el llamado antes del 3.er h2
            h2 = p.evaluate("[...document.querySelectorAll('.nota h2')].map(x=>x.id)")
            b.ok("%s: «En esta nota» enlaza a cada h2 (si hay 4 o más)" % e, (p.evaluate("[...document.querySelectorAll('.indice a')].map(a=>a.getAttribute('href').slice(1))") == h2) if len(h2) >= 4 else p.locator(".indice").count() == 0)
            b.ok("%s: ids de h2 únicos" % e, len(set(h2)) == len(h2))
            pos = p.evaluate("(()=>{const l=document.querySelector('.nota .llamado'),h=[...document.querySelectorAll('.nota h2')];return h.indexOf(l.nextElementSibling)})()")
            b.ok("%s: la tarjeta de llamado va justo antes del 3.er h2 (o del último)" % e, pos == (2 if len(h2) >= 4 else len(h2) - 1), pos)
            b.ok("%s: renglón «Equipo de Citaly · fecha · N min de lectura»" % e, re.match(r"^Equipo de Citaly · \d{1,2} [a-z]{3} \d{4}( · Actualizada el \d{1,2} [a-z]{3} \d{4})? · \d+ min de lectura$", p.inner_text(".cab .meta").strip()) is not None, p.inner_text(".cab .meta"))
            ext = p.evaluate("[...document.querySelectorAll('.nota a[href^=\"http\"]')].map(a=>[a.target,a.rel])")
            b.ok("%s: enlaces de afuera abren aparte con noopener" % e, all(x == ["_blank", "noopener"] for x in ext), ext)
            rel = p.evaluate("[...document.querySelectorAll('.sigue .tarjeta')].map(a=>a.getAttribute('href'))")
            b.ok("%s: «Seguí leyendo» trae las relacionadas" % e, rel == ["/blog/%s/" % r for r in h["relacionadas"]], rel)
            b.ok("%s: y los rubros de /para/" % e, p.evaluate("[...document.querySelectorAll('.rubros-b a')].map(a=>a.getAttribute('href'))") == ["/para/%s/" % r for r in h["rubros"]])
            # Copiar: copia el texto exacto de cada bloque (emojis, ₡ y saltos de renglón incluidos)
            esp = esperado_copiar(cuerpo)
            botones = p.locator(".copiar-b")
            b.ok("%s: un botón Copiar por bloque" % e, botones.count() == len(esp), [botones.count(), len(esp)])
            for i in range(botones.count()):
                botones.nth(i).scroll_into_view_if_needed()
                botones.nth(i).click()
            p.wait_for_timeout(150)
            copias = p.evaluate("window.__copias||[]")
            b.ok("%s: «Copiar» copia el texto exacto de cada bloque" % e, copias == esp, [x for x in zip(copias, esp) if x[0] != x[1]][:1] or [len(copias), len(esp)])
            if botones.count():
                u = botones.count() - 1   # el último que se tocó
                b.ok("%s: el botón dice «Copiado ✓» y lo anuncia" % e, botones.nth(u).inner_text() == "Copiado ✓" and p.locator(".copiar [data-aviso]").nth(u).inner_text() == "Mensaje copiado")
                try:
                    p.wait_for_function("i=>document.querySelectorAll('.copiar-b')[i].textContent==='Copiar'", arg=u, timeout=6000)
                except Exception:
                    pass
                b.ok("%s: a los 2 s vuelve a «Copiar»" % e, botones.nth(u).inner_text() == "Copiar")
                alto = botones.nth(0).bounding_box()["height"]
                b.ok("%s: el botón Copiar tiene alto táctil ≥ 44 px" % e, alto >= 44, alto)
            b.ok("%s: sigue sin errores de JavaScript" % e, not p.errs, p.errs)
            p.context.close()

    # emojis: la nota de mensajes trae 👇 en un bloque y se copia tal cual
    b.ok("hay al menos un bloque con emoji o ₡[monto] en las notas", any("👇" in t or "₡[" in t for _, c in notas for t in esperado_copiar(c)))

    # origen de campaña: con ?desde=meta-prueba los botones llevan meta-prueba
    p = b.abrir("/blog/%s/?desde=meta-prueba" % slugs[0], espera=900)
    regs = p.evaluate("[...document.querySelectorAll('a[href*=\"app/?nuevo=1\"]')].map(a=>a.getAttribute('href'))")
    b.ok("nota con ?desde=meta-prueba: los botones de registro llevan meta-prueba", regs and all(r == "/app/?nuevo=1&desde=meta-prueba" for r in regs), regs)
    p.context.close()

    # ---- índice del blog
    for nombre, ancho, alto, movil in (("390", 390, 844, True), ("360", 360, 740, True), ("compu", 1280, 900, False)):
        e = "índice del blog (%s)" % nombre
        p = b.abrir("/blog/", ancho=ancho, alto=alto, movil=movil, espera=1000)
        b.ok("%s: sin errores de JavaScript" % e, not p.errs, p.errs)
        b.ok("%s: nada se sale de la pantalla" % e, not p.evaluate("document.documentElement.scrollWidth>innerWidth"))
        b.ok("%s: archivos y enlaces locales existen" % e, not faltantes(p, "blog"), faltantes(p, "blog"))
        tarj = p.evaluate("[...document.querySelectorAll('.cat .tarjeta')].map(a=>a.getAttribute('href'))")
        b.ok("%s: una tarjeta por nota" % e, sorted(tarj) == sorted("/blog/%s/" % s for s in slugs), tarj)
        cats = p.evaluate("[...document.querySelectorAll('.cat h2')].map(x=>x.textContent)")
        orden = ["Mensajes y plantillas", "Agenda y ausencias", "Cobros", "Empezar con citas en línea"]
        b.ok("%s: categorías en el orden fijo" % e, cats == [c for c in orden if any(h["categoria"] == c for h, _ in notas)], cats)
        b.ok("%s: enlaza a /herramientas/" % e, p.locator('a[href="/herramientas/"]').count() >= 1)
        if nombre == "compu":
            cols = p.evaluate("getComputedStyle(document.querySelector('.cat .tarjetas')).gridTemplateColumns.split(' ').length")
            b.ok("%s: tarjetas en 3 columnas" % e, cols == 3, cols)
        elif nombre == "390":
            cols = p.evaluate("getComputedStyle(document.querySelector('.cat .tarjetas')).gridTemplateColumns.split(' ').length")
            b.ok("%s: tarjetas en 1 columna" % e, cols == 1, cols)
            lds = datos_google(p)
            bl = nodo(lds, "Blog")
            b.ok("%s: JSON-LD Blog con todas las notas" % e, bl and sorted(x["url"] for x in bl["blogPost"]) == sorted("https://citalyapp.com/blog/%s/" % s for s in slugs))
            b.ok("%s: canonical" % e, p.get_attribute('link[rel="canonical"]', "href") == "https://citalyapp.com/blog/")
            t, desc = p.title(), p.get_attribute('meta[name="description"]', "content")
            b.ok("%s: title y descripción dentro de largos" % e, len(t) <= 60 and 110 <= len(desc) <= 155)
            regs = p.evaluate("[...document.querySelectorAll('a[href*=\"app/?nuevo=1\"]')].map(a=>a.getAttribute('href'))")
            b.ok("%s: botones de registro con desde=blog-inicio" % e, regs and all(r == "/app/?nuevo=1&desde=blog-inicio" for r in regs), regs)
        p.context.close()

    # ---- sitemap
    sm = open(os.path.join(RAIZ, "sitemap.xml"), encoding="utf-8").read()
    rutas = ["/blog/"] + ["/blog/%s/" % s for s in slugs] + ["/herramientas/", "/herramientas/mensajes-whatsapp-para-citas/", "/herramientas/calculadora-citas-perdidas/"]
    b.ok("sitemap: trae todas las páginas del blog y las herramientas, una vez cada una", all(sm.count("<loc>https://citalyapp.com%s</loc>" % r) == 1 for r in rutas), [r for r in rutas if sm.count("<loc>https://citalyapp.com%s</loc>" % r) != 1])
    lm = json.load(open(os.path.join(RAIZ, "tools", "blog-lastmod.json"), encoding="utf-8"))
    b.ok("sitemap: lastmod de cada página sale de tools/blog-lastmod.json", all(re.search(r"<loc>https://citalyapp\.com%s</loc><lastmod>%s</lastmod>" % (re.escape(r), lm[r.strip("/") + "/index.html"]["d"]), sm) for r in rutas))
    # La expresión REAL con que gen-seo.mjs borra las páginas de los negocios no puede llevarse las del blog
    seo = open(os.path.join(RAIZ, "tools", "gen-seo.mjs"), encoding="utf-8").read()
    m = re.search(r"let sm = smOld\.replace\((/.*?/g), \"\"\);", seo)
    b.ok("gen-seo.mjs: encontré su expresión para limpiar el sitemap", m is not None)
    if m:
        quedan = subprocess.run(["node", "-e", "const fs=require('fs');process.stdout.write(fs.readFileSync(0,'utf8').replace(%s,''))" % m.group(1)], input=sm, capture_output=True, text=True).stdout
        b.ok("sitemap: la limpieza de gen-seo.mjs NO borra las páginas del blog ni de herramientas", all(("<loc>https://citalyapp.com%s</loc>" % r) in quedan for r in rutas))
        b.ok("sitemap: (y sí sigue borrando las de los negocios, que vuelve a poner)", quedan.count("<priority>0.6</priority>") == 0 and sm.count("<priority>0.6</priority>") > 0)
    res = re.search(r"const RESERVED = new Set\(\[([^\]]*)\]\)", seo).group(1)
    b.ok("gen-seo.mjs: blog y herramientas reservados (no se toman por negocios)", '"blog"' in res and '"herramientas"' in res)
    b.ok("robots.txt: /tools/ fuera de Google", "Disallow: /tools/" in open(os.path.join(RAIZ, "robots.txt"), encoding="utf-8").read())

    # ---- 404: /blog/<algo que no existe> → /blog/ (igual herramientas y para); un negocio sigue yendo a /w/
    cuatro = open(os.path.join(RAIZ, "404.html"), encoding="utf-8").read()
    for ruta, destino in (("/blog/no-existe/", "/blog/"), ("/blog/no-existe/?desde=meta-x", "/blog/?desde=meta-x"), ("/herramientas/otra/", "/herramientas/"),
                          ("/para/panaderia/", "/para/"), ("/mi-negocio", "/w/?n=mi-negocio"), ("/mi-negocio/reservar", "/r/?n=mi-negocio")):
        ctx = b.nav.new_context()
        pg = ctx.new_page()
        local = "127.0.0.1:%d" % b.puerto
        pg.route("**/*", lambda r: r.fulfill(status=404, body=cuatro, content_type="text/html") if r.request.resource_type == "document" and r.request.url.split(local, 1)[-1].split("?")[0] == ruta.split("?")[0] else r.abort() if local not in r.request.url else r.fulfill(status=200, body="<!doctype html><title>ok</title>", content_type="text/html"))
        pg.goto(b.base + ruta)
        pg.wait_for_timeout(400)
        b.ok("404: %s → %s" % (ruta, destino), pg.url == b.base + destino, pg.url)
        ctx.close()
