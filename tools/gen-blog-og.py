#!/usr/bin/env python3
"""Imágenes de vista previa (1200×630) del blog: blog/<slug>/og.jpg por nota, la general img/og-blog.jpg (para /blog/)
e img/og-herramientas.jpg (para /herramientas/ y sus páginas). Se corre a mano, ANTES de tools/gen-blog.mjs (que les pone
el ?v= con el hash de cada imagen), y las imágenes se suben al repo.

Uso:  python3 tools/gen-blog-og.py          (lee tools/blog/notas/*.html; BLOG_NOTAS=<carpeta> para otra)
      python3 tools/gen-blog-og.py --solo politica-de-cancelacion-citas

Diseño: fondo oscuro de la marca (#07060c) con un brillo morado suave, el título en Bricolage Grotesque ExtraBold blanco,
la categoría en la cinta de enmascarar (#ead9a2) y abajo el ícono + «citaly · citalyapp.com/blog».
La letra va en tools/fonts/BricolageGrotesque.ttf (OFL, licencia en tools/fonts/OFL-BricolageGrotesque.txt).
"""
import json, os, re, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
NOTAS = os.path.abspath(os.environ.get("BLOG_NOTAS") or os.path.join(RAIZ, "tools", "blog", "notas"))
# BLOG_SALIDA=<carpeta>: escribe ahí (blog/<slug>/og.jpg, img/og-*.jpg) en vez de en el repo, igual que tools/gen-blog.mjs
SAL = os.path.abspath(os.environ.get("BLOG_SALIDA") or RAIZ)
FUENTE = os.path.join(RAIZ, "tools", "fonts", "BricolageGrotesque.ttf")
W, H, M = 1200, 630, 80
LACA, MORADO, CINTA, CINTA_T, HUMO = (7, 6, 12), (123, 92, 255), (234, 217, 162), (36, 27, 64), (169, 164, 196)


def fuente(tam, peso=800):
    """Bricolage Grotesque (variable): ejes en el orden de la letra (tamaño óptico, peso, ancho)."""
    f = ImageFont.truetype(FUENTE, tam)
    ejes = {a["name"]: a for a in f.get_variation_axes()}
    vals = []
    for a in f.get_variation_axes():
        n = a["name"]
        vals.append(min(a["maximum"], max(a["minimum"], tam)) if n == b"Optical size" else peso if n == b"Weight" else a["maximum"] if n == b"Width" else a["default"])
    f.set_variation_by_axes(vals)
    assert b"Weight" in ejes
    return f


def partir(d, texto, f, ancho):
    lineas, ac = [], ""
    for p in texto.split():
        prueba = (ac + " " + p).strip()
        if d.textlength(prueba, font=f) <= ancho or not ac:
            ac = prueba
        else:
            lineas.append(ac)
            ac = p
    if ac:
        lineas.append(ac)
    return lineas


def fondo():
    im = Image.new("RGB", (W, H), LACA)
    brillo = Image.new("RGB", (W, H), LACA)
    ImageDraw.Draw(brillo).ellipse((W * 0.52, -H * 0.55, W * 1.35, H * 0.62), fill=(54, 40, 112))
    brillo = brillo.filter(ImageFilter.GaussianBlur(120))
    im = Image.blend(im, brillo, 0.85)
    # una raya muy tenue arriba, como la luz de taller de la portada
    ImageDraw.Draw(im).line((0, 0, W, 0), fill=(30, 26, 48), width=2)
    return im


def cinta(im, texto, x, y):
    f = fuente(30, 700)
    d0 = ImageDraw.Draw(im)
    tw = d0.textlength(texto, font=f)
    pw, ph = int(tw + 44), 58
    capa = Image.new("RGBA", (pw + 40, ph + 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)
    # sombra suave + papel con bordes irregulares
    sombra = Image.new("RGBA", capa.size, (0, 0, 0, 0))
    ImageDraw.Draw(sombra).rectangle((22, 26, 20 + pw, 24 + ph), fill=(0, 0, 0, 120))
    capa = Image.alpha_composite(capa, sombra.filter(ImageFilter.GaussianBlur(6)))
    d = ImageDraw.Draw(capa)
    x0, y0, x1, y1 = 20, 20, 20 + pw, 20 + ph
    pts = [(x0, y0), (x1, y0), (x1 - 3, y0 + ph * .22), (x1, y0 + ph * .44), (x1 - 3, y0 + ph * .66), (x1, y0 + ph * .88), (x1 - 2, y1),
           (x0, y1), (x0 + 3, y0 + ph * .8), (x0, y0 + ph * .58), (x0 + 3, y0 + ph * .36), (x0, y0 + ph * .14)]
    d.polygon(pts, fill=CINTA + (255,))
    for i in range(x0, x1, 4):   # la textura de la cinta
        d.line((i, y0, i, y1), fill=(224, 207, 152, 255))   # una raya apenas más oscura (dibujar con alfa aquí haría huecos)
    d.text((x0 + 22, y0 + ph / 2), texto, font=f, fill=CINTA_T, anchor="lm")
    capa = capa.rotate(2, resample=Image.BICUBIC, expand=True)
    im.paste(capa, (x - 20, y - 20), capa)


def pie(im, ruta="citalyapp.com/blog"):
    d = ImageDraw.Draw(im)
    ic = Image.open(os.path.join(RAIZ, "icon-192.png")).convert("RGBA").resize((56, 56), Image.LANCZOS)
    masc = Image.new("L", (112, 112), 0)
    ImageDraw.Draw(masc).rounded_rectangle((0, 0, 111, 111), 32, fill=255)
    ic.putalpha(Image.composite(ic.getchannel("A"), Image.new("L", ic.size, 0), masc.resize((56, 56), Image.LANCZOS)))
    y = H - M - 56 + 8
    im.paste(ic, (M, y), ic)
    f1, f2 = fuente(36, 800), fuente(28, 600)
    d.text((M + 72, y + 28), "citaly", font=f1, fill=(255, 255, 255), anchor="lm")
    x = M + 72 + d.textlength("citaly", font=f1) + 14
    d.text((x, y + 30), "·  " + ruta, font=f2, fill=HUMO, anchor="lm")


def imagen(titulo, categoria, salida, ruta="citalyapp.com/blog"):
    im = fondo()
    cinta(im, categoria, M, 74)
    d = ImageDraw.Draw(im)
    arriba, abajo = 182, H - M - 56 - 34   # entre la cinta y el pie
    for tam in (84, 78, 72, 66, 60, 54, 50):
        f = fuente(tam, 800)
        lineas = partir(d, titulo, f, W - 2 * M)
        alto = len(lineas) * tam * 1.06
        if len(lineas) <= 4 and alto <= abajo - arriba:
            break
    y = arriba + (abajo - arriba - alto) / 2
    for ln in lineas:
        d.text((M - 3, y), ln, font=f, fill=(255, 255, 255))
        y += tam * 1.06
    pie(im, ruta)
    os.makedirs(os.path.dirname(salida), exist_ok=True)
    im.save(salida, "JPEG", quality=88, optimize=True, progressive=True)
    print(os.path.relpath(salida, SAL), "·", len(lineas), "renglones a", tam, "px")


def notas():
    for f in sorted(os.listdir(NOTAS)):
        if not f.endswith(".html"):
            continue
        m = re.match(r"\s*<!--nota\s*([\s\S]*?)-->", open(os.path.join(NOTAS, f), encoding="utf-8").read())
        if m:
            yield json.loads(m.group(1))


if __name__ == "__main__":
    solo = sys.argv[sys.argv.index("--solo") + 1] if "--solo" in sys.argv else None
    for n in notas():
        if solo and n["slug"] != solo:
            continue
        imagen(n["titulo"], n["categoria"], os.path.join(SAL, "blog", n["slug"], "og.jpg"))
    if not solo:
        imagen("Guías para negocios que trabajan con cita", "Blog de Citaly", os.path.join(SAL, "img", "og-blog.jpg"))
        imagen("Herramientas gratis para negocios con cita", "Herramientas gratis", os.path.join(SAL, "img", "og-herramientas.jpg"), "citalyapp.com/herramientas")
