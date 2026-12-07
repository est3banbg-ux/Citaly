"""Vista previa del link (lo que sale al pegarlo en WhatsApp, Facebook o TikTok) de las páginas /para/, 6 dic 2026.
Antes todas usaban img/og-citaly.png, que dice «Vos atendés carros.»: en /para/barberia/ o /para/unas/ la vista previa hablaba
de carros. Ahora el índice y los 7 rubros que no son de carros tienen su propia imagen (img/og/para*.jpg, las dibuja
tools/gen-para-og.py con la frase de cada rubro que está en index.html) y las de carros siguen con la de siempre.
También revisa que el índice /para/ diga el precio de entrada (los anuncios que mandan ahí lo traen)."""
import os, re, struct, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco, RAIZ

# carpeta de /para/ → lo que tiene que decir su imagen según el RB de index.html ("" = el índice)
PROPIAS = ["", "barberia", "salon", "unas", "spa", "consultorio", "tatuajes", "mascotas"]
CARROS = ["detailing", "lavacar", "pulido", "polarizado", "taller"]


def lee(rel):
    return open(os.path.join(RAIZ, rel), encoding="utf-8").read()


def jpg_tam(ruta):
    """Ancho y alto de un JPG sin abrir librerías: busca el marcador SOF."""
    with open(ruta, "rb") as f:
        d = f.read()
    i = 2
    while i < len(d) - 9:
        if d[i] != 0xFF:
            i += 1
            continue
        m = d[i + 1]
        if 0xC0 <= m <= 0xCF and m not in (0xC4, 0xC8, 0xCC):
            alto, ancho = struct.unpack(">HH", d[i + 5:i + 9])
            return ancho, alto
        i += 2 + struct.unpack(">H", d[i + 2:i + 4])[0]
    return 0, 0


def plata(n):
    return "₡" + re.sub(r"\B(?=(\d{3})+(?!\d))", ".", str(int(n)))


with Banco() as b:
    for carpeta in PROPIAS:
        rel = "para/%sindex.html" % (carpeta + "/" if carpeta else "")
        html, nombre = lee(rel), "para%s.jpg" % ("-" + carpeta if carpeta else "")
        og = re.search(r'<meta property="og:image" content="([^"]+)"', html)
        url = og.group(1) if og else ""
        b.ok("/%s usa su propia imagen de vista previa" % rel.replace("index.html", ""), re.fullmatch(r"https://citalyapp\.com/img/og/%s\?v=[0-9a-f]{8}" % re.escape(nombre), url), url)
        b.ok("/%s declara el tamaño de la imagen" % rel.replace("index.html", ""), '<meta property="og:image:width" content="1200">' in html and '<meta property="og:image:height" content="630">' in html)
        f = os.path.join(RAIZ, "img", "og", nombre)
        existe = os.path.exists(f)
        b.ok("existe img/og/%s, de 1200×630 y liviana para WhatsApp" % nombre, existe and jpg_tam(f) == (1200, 630) and 20_000 < os.path.getsize(f) < 300_000, (existe and jpg_tam(f), existe and os.path.getsize(f)))
        b.ok("/%s ya no usa la imagen que habla de carros" % rel.replace("index.html", ""), "og-citaly.png" not in html)
    for carpeta in CARROS:
        html = lee("para/%s/index.html" % carpeta)
        og = re.search(r'<meta property="og:image" content="([^"]+)"', html)
        b.ok("/para/%s/ (carros) sigue con la imagen de siempre" % carpeta, og and "/img/og-citaly.png?v=" in og.group(1), og and og.group(1))

    # El ?v= cambia cuando cambia la imagen (WhatsApp y Facebook guardan la vieja si el link es el mismo)
    import hashlib
    for carpeta in PROPIAS:
        nombre = "para%s.jpg" % ("-" + carpeta if carpeta else "")
        html = lee("para/%sindex.html" % (carpeta + "/" if carpeta else ""))
        v = re.search(r"/img/og/%s\?v=([0-9a-f]{8})" % re.escape(nombre), html)
        real = hashlib.sha1(open(os.path.join(RAIZ, "img", "og", nombre), "rb").read()).hexdigest()[:8] if os.path.exists(os.path.join(RAIZ, "img", "og", nombre)) else ""
        b.ok("el ?v= de %s es el de la imagen que está en el repo (si no: node tools/gen-para.mjs)" % nombre, v and v.group(1) == real, (v and v.group(1), real))

    # El molde saca la frase de cada rubro de index.html y la oferta de cfg.js: que el generador siga encontrando lo que necesita
    venta = lee("index.html")
    b.ok("index.html sigue trayendo «var RB={» (de ahí salen las frases de las imágenes)", "var RB={" in venta)
    gen = lee("tools/gen-para-og.py")
    b.ok("gen-para-og.py dibuja las mismas 8 páginas que revisa esta prueba", all(('"%s"' % c) in gen for c in PROPIAS if c) and '"": None' in gen)

    # El índice /para/ dice el precio de entrada en la portada (lo traen los anuncios que mandan ahí)
    p = b.abrir("/para/", ancho=390, alto=844, espera=1200, reducir=True)
    arranque = p.evaluate("window.CITALY?CITALY.plans.arranque.crc:0") or 0
    if not arranque:
        m = re.search(r"arranque:\s*\{[^}]*?crc:\s*(\d+)", lee("cfg.js"))
        arranque = int(m.group(1)) if m else 0
    texto = p.evaluate("document.querySelector('.portada .bajada').innerText").replace("\u00a0", " ")   # van con espacio que no corta
    b.ok("el índice /para/ dice «desde %s al mes» en la portada" % plata(arranque), arranque and ("desde %s al mes" % plata(arranque)) in texto, texto)
    # Las imágenes llevan ESCRITA la oferta (días de prueba y promo) y la frase de cada rubro: si eso cambió en cfg.js o en index.html
    # y no se volvieron a dibujar, dirían algo que ya no es cierto. gen-para-og.py deja en img/og/firma.json con qué las dibujó.
    import importlib.util, json
    spec = importlib.util.spec_from_file_location("gen_para_og", os.path.join(RAIZ, "tools", "gen-para-og.py"))
    gen_og = importlib.util.module_from_spec(spec); spec.loader.exec_module(gen_og)
    if not p.evaluate("!!window.CITALY"):   # el índice /para/ no carga cfg.js: se le pone para leer la oferta igual que el generador
        p.add_script_tag(url="/cfg.js")
    ahora = gen_og.firma(gen_og.rb_de_venta(), p.evaluate(gen_og.OFERTA_JS))
    guardada = json.load(open(gen_og.FIRMA, encoding="utf-8")) if os.path.exists(gen_og.FIRMA) else None
    cambio = sorted(k for k in ahora if not guardada or json.dumps(ahora[k], sort_keys=True) != json.dumps(guardada.get(k), sort_keys=True))
    b.ok("las imágenes de vista previa están al día con cfg.js, index.html, el molde y los íconos (si no: python3 tools/gen-para-og.py y node tools/gen-para.mjs)", not cambio, cambio)
    b.ok("y sigue diciendo los días de prueba sin tarjeta", re.search(r"\d+ días gratis, sin tarjeta", texto), texto)
    b.ok("el índice /para/ abre sin errores de JavaScript", not p.errs, p.errs[:3])
    ancho = p.evaluate("document.documentElement.scrollWidth")
    b.ok("el índice /para/ no se sale de la pantalla a 390 px", ancho <= 390, ancho)
