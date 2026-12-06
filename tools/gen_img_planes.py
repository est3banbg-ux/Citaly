"""Imágenes de los planes para Polar (checkout) y redes: img/planes/*.jpg, 1600×900 (16:9, lo que pide Polar).

Los precios salen de cfg.js (plans.<k>.usd, plans.<k>.yr.usd y usd.promo), así que si cambian
los precios basta con volver a correr esto y subir las imágenes nuevas a cada producto en Polar.
Uso: python3 tools/gen_img_planes.py   (usa el mismo Chrome sin ventana que las pruebas)."""
import os, re, sys
from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(RAIZ, "img", "planes")
CHROME = os.environ.get("CHROME") or next((c for c in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser") if os.path.exists(c)), None)


def leer_cfg(pg):
    """Saca plans y usd de cfg.js cargándolo en la misma página de Chrome."""
    pg.set_content("<!doctype html><html><head></head><body></body></html>")
    pg.add_script_tag(path=os.path.join(RAIZ, "cfg.js"))
    return pg.evaluate("()=>({plans:CITALY.plans,usd:CITALY.usd})")


LOGO = open(os.path.join(RAIZ, "logo.svg"), encoding="utf-8").read()
LOGO = re.sub(r"<\?xml[^>]*>", "", LOGO)

# Lo que dice cada plan (3 renglones cortos, que valgan para todos los rubros) y su brillo de fondo.
PLANES = {
    "arranque": {"ic": "🚗", "tag": "Para el que trabaja solo", "glow": "#5b3fd6",
                 "f": ["Reservas 24/7 desde tu link", "Agenda, clientes e historial", "Recordatorios por WhatsApp"]},
    "turbo": {"ic": "⚡", "tag": "Para negocios con equipo", "glow": "#d94f7a",
              "f": ["Equipo de hasta 5 personas", "Página web con fotos y reseñas", "Domicilio, gastos y ganancias"]},
    "nitro": {"ic": "🚀", "tag": "Para crecer en serio", "glow": "#1f9e7a",
              "f": ["Todo lo de Turbo + equipo ilimitado", "Control de insumos", "Soporte prioritario por WhatsApp"]},
}

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{width:1600px;height:900px;overflow:hidden;font-family:'Inter',sans-serif;color:#fff;
 background:radial-gradient(900px 520px at 88% 0%,var(--glow) 0%,transparent 70%),linear-gradient(135deg,#17123d 0%,#1d1650 55%,#221a66 100%)}
.wrap{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 110px}
.izq{width:820px}
.marca{display:flex;align-items:center;gap:18px;margin-bottom:58px}
.marca svg{width:70px;height:70px}
.marca b{font-family:'Inter Display','Inter',sans-serif;font-weight:800;font-size:46px;letter-spacing:-.5px}
h1{font-family:'Inter Display','Inter',sans-serif;font-weight:900;font-size:118px;letter-spacing:-4px;line-height:1;display:flex;align-items:center;gap:26px}
h1 .ic{font-family:'Noto Color Emoji';font-size:104px;letter-spacing:0}
.tag{font-size:38px;color:#b8abff;margin:22px 0 44px;font-weight:400}
.tag em{font-style:normal;color:#fff;font-weight:600}
ul{list-style:none;display:flex;flex-direction:column;gap:22px}
li{display:flex;align-items:center;gap:18px;font-size:36px;font-weight:400}
li i{width:42px;height:42px;border-radius:50%;background:#7b5cff;display:grid;place-items:center;flex:none}
li i svg{width:24px;height:24px}
.card{width:540px;padding:44px 36px 46px;border-radius:44px;background:rgba(255,255,255,.07);border:2px solid rgba(255,255,255,.16);
 text-align:center;display:flex;flex-direction:column;align-items:center}
.pill{display:inline-block;padding:10px 30px;border-radius:999px;font-weight:800;font-size:30px;letter-spacing:.5px;margin-bottom:14px}
.pill.promo{background:#ff8a5b;color:#2b1408}
.pill.anual{background:#3ddc84;color:#08291a}
.precio{font-family:'Inter Display','Inter',sans-serif;font-weight:900;letter-spacing:-5px;line-height:1;font-size:var(--fs);white-space:nowrap;display:inline-block}
.per{font-size:40px;color:#c9bfff;margin-top:6px}
.nota{font-size:33px;font-weight:700;margin-top:26px}
.sc{margin-top:26px;padding:14px 0;width:380px;border-radius:999px;background:#7b5cff;font-weight:700;font-size:34px}
"""

CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'


def html(k, p, cfg, modo):
    P = cfg["plans"][k]
    if modo == "anual":
        precio, per = "US$%d" % P["yr"]["usd"], "/año"
        pill = '<span class="pill anual">2 MESES GRATIS</span>'
        abajo = '<div class="nota">Pagás 10 meses y usás 12</div><div class="sc">Sin contrato</div>'
        tag = '<em>Plan anual</em> · ' + p["tag"]
    elif modo == "promo":
        precio, per = "US$%g" % cfg["usd"]["promo"], "el primer mes"
        pill = '<span class="pill promo">PROMO · PRIMER MES</span>'
        abajo = '<div class="nota">Luego US$%d al mes</div><div class="sc">Sin contrato</div>' % P["usd"]
        tag = p["tag"]
    else:
        precio, per = "US$%d" % P["usd"], "/mes"
        pill = ""
        abajo = '<div class="sc">Sin contrato</div>'
        tag = p["tag"]
    fs = 200  # se achica sola en la página hasta que quepa en la tarjeta (ver ajustar())
    lis = "".join("<li><i>%s</i>%s</li>" % (CHECK, f) for f in p["f"])
    return """<!doctype html><html><head><meta charset="utf-8"><style>%s</style></head>
<body style="--glow:%s"><div class="wrap"><div class="izq">
<div class="marca">%s<b>citaly</b></div>
<h1><span class="ic">%s</span>%s</h1><div class="tag">%s</div><ul>%s</ul></div>
<div class="card">%s<div class="precio" style="--fs:%dpx">%s</div><div class="per">%s</div>%s</div></div></body></html>""" % (
        CSS, p["glow"], LOGO, p["ic"], P["n"], tag, lis, pill, fs, precio, per, abajo)


def main():
    piezas = [("arranque", "promo", "citaly-arranque-promo"), ("arranque", "mes", "citaly-arranque"),
              ("turbo", "mes", "citaly-turbo"), ("nitro", "mes", "citaly-nitro"),
              ("arranque", "anual", "citaly-arranque-anual"), ("turbo", "anual", "citaly-turbo-anual"),
              ("nitro", "anual", "citaly-nitro-anual")]
    os.makedirs(SALIDA, exist_ok=True)
    with sync_playwright() as pw:
        nav = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        pg = nav.new_page(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
        cfg = leer_cfg(pg)
        for k, modo, nombre in piezas:
            pg.set_content(html(k, PLANES[k], cfg, modo))
            pg.wait_for_timeout(250)
            # ajustar(): el precio grande nunca se sale de la tarjeta (US$220 o US$450 son más anchos que US$1)
            pg.evaluate("""()=>{const p=document.querySelector('.precio'),c=document.querySelector('.card');
              const max=c.clientWidth-72;let fs=200;p.style.fontSize=fs+'px';
              while(p.getBoundingClientRect().width>max&&fs>60){fs-=4;p.style.fontSize=fs+'px'}}""")
            pg.wait_for_timeout(100)
            ruta = os.path.join(SALIDA, nombre + ".jpg")
            pg.screenshot(path=ruta, type="jpeg", quality=92)
            print("ok", ruta)
        nav.close()


if __name__ == "__main__":
    sys.exit(main())
