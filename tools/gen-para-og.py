#!/usr/bin/env python3
"""Imágenes de vista previa (1200×630) de las páginas /para/ que NO son de carros: img/og/para.jpg (el índice /para/)
e img/og/para-<carpeta>.jpg (barbería, salón, uñas, spa, consultorio, tatuajes, mascotas). Es lo que se ve al pegar el
link en WhatsApp, Facebook o TikTok. Las de carros (detailing, lavacar, pulido, polarizado, taller) siguen con
img/og-citaly.png, que ya habla de carros.

Uso:  python3 tools/gen-para-og.py          y después  node tools/gen-para.mjs  (que les pone el ?v= nuevo)

Se corre a mano y las imágenes se suben al repo, junto con img/og/firma.json (con qué se dibujaron: la prueba avisa si quedaron viejas). Volver a correrlo si cambia la oferta de cfg.js (días de prueba o promo),
el RB de index.html (frase o color de un rubro), un ícono de img/ic/ o el molde tools/para-og/og.html.

Cómo funciona: abre el molde tools/para-og/og.html en el Chrome del banco de pruebas (tools/pruebas/comun/base.py, sin
internet), le pasa lo que dice de cada rubro el RB de index.html (frase, color e ícono) y la oferta de cfg.js, y le toma la foto. Así la frase de
cada rubro («Vos solo cortás pelo.») y la promo no se escriben dos veces. Necesita Playwright y Chrome, igual que las pruebas.
"""
import hashlib, io, json, os, re, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "pruebas"))
from comun.base import Banco, RAIZ  # noqa: E402
from PIL import Image  # noqa: E402

DESTINO = os.path.join(RAIZ, "img", "og")
# carpeta de /para/ → clave del rubro en el RB de index.html ("" = el índice /para/, con la imagen general)
PAGINAS = {"": None, "barberia": "barberia", "salon": "salon", "unas": "unas", "spa": "spa",
           "consultorio": "salud", "tatuajes": "tatuajes", "mascotas": "mascotas"}


# La oferta que va en la pastilla, leída de cfg.js en el navegador (misma forma de escribir los colones que el sitio: ₡4.900)
OFERTA_JS = """(function(){var C=window.CITALY,n=String(C.monthly.promo).replace(/\\B(?=(\\d{3})+(?!\\d))/g,".");
    return {dias:C.trialDays,promo:"\\u20a1"+n,meses:C.promoMesesTxt()}})()"""
FIRMA = os.path.join(DESTINO, "firma.json")


def _h(ruta):
    return hashlib.sha1(open(ruta, "rb").read()).hexdigest()[:12]


def firma(rb, oferta):
    """Con qué se dibujaron las imágenes. Si cambia la oferta de cfg.js, la frase, el color o el ícono de un rubro, el molde o
    un ícono, la firma cambia: tools/pruebas/venta/prueba_vista_previa_para.py la compara y avisa que hay que volver a dibujar."""
    molde = open(os.path.join(AQUI, "para-og", "og.html"), encoding="utf-8").read()
    varios = re.findall(r'"([a-z_]+)"', (re.search(r"var VARIOS=\[([^\]]*)\]", molde) or [0, ""])[1])
    usados = sorted(set(varios + [rb[k]["ic"] for k in PAGINAS.values() if k]))
    return {"oferta": oferta, "rubros": {k: rb[k] for k in sorted(k for k in PAGINAS.values() if k)},
            "molde": hashlib.sha1(molde.encode("utf-8")).hexdigest()[:12],
            "iconos": dict({n: _h(os.path.join(RAIZ, "img", "ic", n + ".png")) for n in usados}, **{"icon-512": _h(os.path.join(RAIZ, "icon-512.png"))})}


def archivo(carpeta):
    return os.path.join(DESTINO, "para%s.jpg" % ("-" + carpeta if carpeta else ""))


def rb_de_venta():
    """Lo que la imagen necesita de cada rubro del RB de index.html: {clave: {ic, l, dos, de, fem}}.
    Se lee del texto (el RB usa otras variables de la página, como FIN, así que no se puede evaluar suelto)."""
    s = open(os.path.join(RAIZ, "index.html"), encoding="utf-8").read()
    i = s.find("var RB={")
    if i < 0:
        sys.exit("No encontré «var RB={» en index.html: revisar tools/gen-para-og.py")
    i = s.index("{", i)
    hondo, comilla, j, fin = 0, "", i, -1
    while j < len(s):
        c = s[j]
        if comilla:
            if c == "\\":
                j += 1
            elif c == comilla:
                comilla = ""
        elif c in "\"'":
            comilla = c
        elif c == "{":
            hondo += 1
        elif c == "}":
            hondo -= 1
            if hondo == 0:
                fin = j
                break
        j += 1
    if fin < 0:
        sys.exit("El RB de index.html no cierra: revisar tools/gen-para-og.py")
    cuerpo = s[i + 1:fin]
    cortes = [(m.group(1), m.start()) for m in re.finditer(r"(?m)^([a-z]+):\{", cuerpo)]
    rb = {}
    for n, (k, a) in enumerate(cortes):
        t = cuerpo[a:cortes[n + 1][1] if n + 1 < len(cortes) else len(cuerpo)]
        campos = {c: re.search(r'\b%s:"([^"]+)"' % c, t) for c in ("ic", "l", "dos", "de")}
        if all(campos.values()):
            rb[k] = dict({c: m.group(1) for c, m in campos.items()}, fem=bool(re.search(r"\bfem:1\b", t)))
    faltan = [k for k in PAGINAS.values() if k and k not in rb]
    if faltan:
        sys.exit("En el RB de index.html no encontré (con ic, l, dos y de) a: %s" % ", ".join(faltan))
    return rb


def main():
    os.makedirs(DESTINO, exist_ok=True)
    rb = rb_de_venta()
    with Banco(nombre="gen-para-og") as b:
        p = b.abrir("/tools/para-og/og.html", ancho=1200, alto=630, movil=False, espera=200, reducir=True)
        p.add_script_tag(url="/cfg.js")
        oferta = p.evaluate(OFERTA_JS)
        b.ok("la oferta sale de cfg.js", oferta["dias"] > 0 and oferta["promo"].startswith("₡") and oferta["meses"], oferta)
        for carpeta, k in PAGINAS.items():
            fotos = p.evaluate("pinta(%s,%s,%s)" % (json.dumps(rb), json.dumps(k), json.dumps(oferta)))
            p.wait_for_timeout(120)
            # Nada se sale del lienzo y el texto no se monta en el dibujo
            mide = p.evaluate("""(function(){var t=document.querySelector(".txt").getBoundingClientRect(),a=document.querySelector("#a>div").getBoundingClientRect(),
                h=document.getElementById("h"),anchos=[].map.call(h.children,function(s){var r=document.createRange();r.selectNodeContents(s);return r.getBoundingClientRect().right});
                return {abajo:Math.round(document.querySelector(".pas").getBoundingClientRect().bottom),texto:Math.round(Math.max.apply(null,anchos)),dibujo:Math.round(a.left),alto:document.documentElement.scrollHeight,
                  letra:document.fonts.check('800 68px "Bricolage"')}})()""")
            nombre = "para%s.jpg" % ("-" + carpeta if carpeta else "")
            bien = b.ok(nombre + ": cabe y usa la letra de la marca", fotos >= 2 and mide["letra"] and mide["abajo"] <= 590 and mide["alto"] <= 630 and mide["texto"] <= mide["dibujo"] + 30 and not p.errs, {"mide": mide, "errores": p.errs[:3]})
            if not bien:
                continue
            im = Image.open(io.BytesIO(p.screenshot(type="png"))).convert("RGB")
            if im.size != (1200, 630):
                b.ok(nombre + ": mide 1200×630", False, im.size)
                continue
            im.save(archivo(carpeta), "JPEG", quality=88, optimize=True, progressive=True)
            print("   %s · %d KB" % (os.path.relpath(archivo(carpeta), RAIZ), os.path.getsize(archivo(carpeta)) // 1024))
        if all(o for _, o, _ in b.res):
            json.dump(firma(rb, oferta), open(FIRMA, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
            open(FIRMA, "a", encoding="utf-8").write("\n")


if __name__ == "__main__":
    main()
