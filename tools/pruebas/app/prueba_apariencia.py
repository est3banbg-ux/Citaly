"""Apariencia de la app (27 dic 2026): claro, oscuro o automático, y UN color. Se retiraron los temas, los fondos,
los animados, el vidrio y Laca/Perla.
- La hoja «Apariencia» solo trae eso; nada de pestañas, temas, fondos ni candados de plan, en cualquier plan.
- Negocio nuevo: automático (sin data-mode), con el color del negocio.
- Elegir un color lo pone, lo guarda en este teléfono y en biz.uiAp como {acc}, y «El de mi negocio» lo quita.
- Lo que un negocio traía guardado de antes NO rompe nada ni se reescribe al abrir: se ve el diseño base y se
  conserva su color (el acento que había elegido o el «color de la app» de antes).
- No se piden los archivos retirados y no queda rastro de sus clases."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, html_mal, esperar, ultima

EST = r"""()=>{var r=document.documentElement,c=getComputedStyle(r);return {cl:(r.className.match(/\b(tm-\S*|glass|hasbg|fx-\S*|thx|p-in)\b/g)||[]).join(' '),modo:r.getAttribute('data-mode'),
  acc:r.style.getPropertyValue('--acc').trim(),ink:r.style.getPropertyValue('--accink').trim(),bg:r.style.getPropertyValue('--bg'),
  bgx:!!document.getElementById('bgx'),ap:localStorage.getItem('citaly_ap'),foto:localStorage.getItem('citaly_ap_foto'),
  ancho:r.scrollWidth-innerWidth,prem:typeof PREM,packs:typeof CITALY_PACKS}}"""
VIEJOS = [
    ("Laca", {"pack": "laca"}, None, ""),
    ("tema con fondo, animación y vidrio", {"pack": "neon", "bg": "volcan", "anim": "estrellas", "glass": 1, "daily": 1}, None, ""),
    ("foto propia de fondo", {"bg": "foto", "dim": 40, "blur": 6}, None, ""),
    ("tema y acento propio", {"pack": "carbono", "acc": "#12A05C"}, None, "#12a05c"),
    ("color de la app «Azul»", None, "azul", ("#196bf0", "#5996f8")),
    ("color de la app «Rosa»", None, "rosa", ("#e7238e", "#f15fb0")),
    ("color de la app «Grafito»", None, "grafito", ("#4a5059", "#8a94a6")),
    ("color de la app con nombre raro", None, "constructor", ""),
    ("color de la app con nombre raro 2", None, "__proto__", ""),
    ("color de la app «Negro puro»", None, "negro", ""),
    ("guardado dañado", "{no es json", None, ""),
    ("acento que no es un color", {"acc": "red;background:url(x)"}, None, ""),
]


def abrir_hoja(p):
    p.evaluate("()=>APA.sheet()"); esperar(p, "()=>!!document.getElementById('mdC')"); p.wait_for_timeout(350)


def main(b):
    d, u = negocio(color="#0e7c66")
    pedidos = []

    # 1. negocio nuevo, en los cuatro planes: automático y el color del negocio; la hoja trae solo lo justo
    for plan in ("prueba", "arranque", "turbo", "nitro"):
        p = abrir_app(b, d, u, plan, ancho=360)
        pedidos.extend(p.evaluate("()=>performance.getEntriesByType('resource').map(e=>e.name)"))
        e = p.evaluate(EST)
        b.ok("[%s] negocio nuevo: automático, con el color del negocio y sin restos de temas" % plan,
             e["modo"] is None and e["acc"] == "#0e7c66" and not e["bgx"] and not e["cl"].strip() and e["prem"] == "undefined" and e["packs"] == "undefined", e)
        abrir_hoja(p)
        h = p.evaluate("""()=>{var s=document.getElementById('shC');return {t:s.innerText,md:[].map.call(s.querySelectorAll('#mdC [data-md]'),x=>x.dataset.md+':'+x.getAttribute('aria-pressed')),
          ac:s.querySelectorAll('#acC [data-ac]').length,tabs:s.querySelectorAll('[data-tab],[data-pk],[data-pm],[data-bg],[data-an],[data-th],.lk,input[type=file],input[type=range],input[type=checkbox]').length,
          h3:[].map.call(s.querySelectorAll('h3'),x=>x.textContent),ancho:document.documentElement.scrollWidth-innerWidth}}""")
        b.ok("[%s] hoja: Claro u oscuro (automático marcado) y Color; nada más" % plan,
             h["md"] == ["auto:true", "light:false", "dark:false"] and h["h3"] == ["Claro u oscuro", "Color"] and h["tabs"] == 0 and h["ac"] == 11 and h["ancho"] <= 0, h)
        b.ok("[%s] hoja: no nombra temas, fondos, planes ni Laca/Perla" % plan,
             not any(x in h["t"] for x in ("Tema", "Fondo", "Turbo", "Nitro", "Laca", "Perla", "Premium", "Animad", "vidrio")), h["t"])
        b.ok("[%s] sin errores de JS ni HTML roto" % plan, not p.errs and not html_mal(p), (p.errs, html_mal(p)))
        p.close()

    # 2. modo: oscuro, claro y de vuelta a automático
    p = abrir_app(b, d, u, "arranque", ancho=390); abrir_hoja(p)
    m = []
    for x in ("dark", "light", "auto"):
        p.click("#mdC [data-md=%s]" % x); p.wait_for_timeout(150)
        m.append((p.evaluate("()=>document.documentElement.getAttribute('data-mode')"), p.evaluate("()=>localStorage.getItem('citaly_mode')"),
                  p.evaluate("()=>document.querySelector('#mdC [aria-pressed=true]').dataset.md")))
    b.ok("Oscuro, claro y automático: se ponen, se guardan y la hoja marca el que es", m == [("dark", "dark", "dark"), ("light", "light", "light"), (None, None, "auto")], m)

    # 3. color: se pone, se guarda como {acc} y «El de mi negocio» lo quita
    p.click('#acC [data-ac="#d4a017"]'); p.wait_for_timeout(250)
    e = p.evaluate(EST); ui = ultima(b, p, "biz/U1", "uiAp") or {}
    b.ok("Elegir un color: se pone, con la letra de encima que se lee", e["acc"] == "#d4a017" and e["ink"] == "#fff", e)
    b.ok("Elegir un color: queda en el teléfono y en el negocio como {acc}, sin nada más", json.loads(e["ap"]) == {"acc": "#d4a017"} and ui.get("uiAp") == {"acc": "#d4a017"}, (e["ap"], ui.get("uiAp")))
    b.ok("Elegir un color: la hoja lo marca", p.evaluate("""()=>document.querySelector('#acC [data-ac="#d4a017"]').getAttribute('aria-pressed')""") == "true")
    p.click('#acC [data-ac=""]'); p.wait_for_timeout(250)
    e = p.evaluate(EST)
    b.ok("«El de mi negocio»: vuelve el color del negocio", e["acc"] == "#0e7c66" and e["ink"] == "" and json.loads(e["ap"]) == {"acc": ""}, e)
    b.ok("Con todo eso, sin errores de JS ni HTML roto", not p.errs and not html_mal(p), (p.errs, html_mal(p)))
    p.close()

    # 4. lo guardado de antes: no rompe, no se reescribe en el negocio y conserva el color
    for nombre, ap, th, espera in VIEJOS:
        dd, uu = negocio(color="#0e7c66")
        biz = dd["biz/U1"]
        if isinstance(ap, dict):
            biz["uiAp"] = ap
        if th:
            biz["uiTh"] = th
        js = "try{"
        if ap is not None:
            js += "localStorage.setItem('citaly_ap',%s);" % json.dumps(ap if isinstance(ap, str) else json.dumps(ap))
        if ap and isinstance(ap, dict) and ap.get("bg") == "foto":
            js += "localStorage.setItem('citaly_ap_foto','data:image/jpeg;base64,AAAA');"
        if th:
            js += "localStorage.setItem('citaly_theme',%s);" % json.dumps(th)
        js += "}catch(e){};"
        for modo in ("light", "dark"):
            p = abrir_app(b, dd, uu, "arranque", ancho=360, antes=js + "try{localStorage.setItem('citaly_mode','%s')}catch(e){};" % modo)
            p.wait_for_timeout(300)
            e = p.evaluate(EST)
            escr = [w for w in b.escrituras(p, "biz/U1") if w[1] == "biz/U1" and w[2] and ("uiAp" in w[2] or "uiTh" in w[2])]
            b.ok("[de antes: %s · %s] abre con el diseño base, sin fondo, sin clases de tema y sin errores" % (nombre, modo),
                 e["modo"] == modo and not e["bgx"] and not e["cl"].strip() and not e["bg"] and e["ancho"] <= 0 and e["foto"] is None and not p.errs and not html_mal(p), (e, p.errs))
            quiere = (espera[modo == "dark"] if isinstance(espera, tuple) else espera) or "#0e7c66"
            b.ok("[de antes: %s · %s] conserva su color%s" % (nombre, modo, " (más claro en oscuro, para que se lea)" if isinstance(espera, tuple) and modo == "dark" else ""), e["acc"] == quiere, e["acc"])
            if isinstance(espera, tuple):
                cont = p.evaluate("""()=>{function L(c){var m=c.match(/[\\d.]+/g).slice(0,3).map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*m[0]+.7152*m[1]+.0722*m[2]}
                  var r=getComputedStyle(document.documentElement),d=document.createElement('i');d.style.cssText='color:var(--acc);background:var(--bg)';document.body.appendChild(d);var c=getComputedStyle(d),a=L(c.color),f=L(c.backgroundColor);d.remove();return (Math.max(a,f)+.05)/(Math.min(a,f)+.05)}""")
                b.ok("[de antes: %s · %s] el color se lee sobre el fondo (contraste de 3 o más)" % (nombre, modo), cont >= 3, round(cont, 2))
            b.ok("[de antes: %s · %s] al abrir no se escribe nada en el negocio" % (nombre, modo), not escr, escr)
            abrir_hoja(p)
            b.ok("[de antes: %s · %s] la hoja abre bien" % (nombre, modo), p.evaluate("()=>document.querySelectorAll('#mdC [data-md]').length") == 3 and not p.errs, p.errs)
            p.close()

    # 5. dispositivo nuevo: toma el color guardado en el negocio (y solo el color), sin escribir nada en el negocio
    dd, uu = negocio(color="#0e7c66"); dd["biz/U1"]["uiAp"] = {"pack": "laca", "bg": "volcan", "acc": "#e0388f"}; dd["biz/U1"]["uiTh"] = "azul"
    p = abrir_app(b, dd, uu, "turbo", ancho=390); p.wait_for_timeout(300); e = p.evaluate(EST)
    b.ok("Teléfono nuevo: toma el color del negocio guardado y nada más", e["acc"] == "#e0388f" and json.loads(e["ap"]) == {"acc": "#e0388f"} and not e["cl"].strip() and not e["bgx"], e)
    escr = [w for w in b.escrituras(p, "biz/U1") if w[1] == "biz/U1" and w[2] and ("uiAp" in w[2] or "uiTh" in w[2])]
    b.ok("Teléfono nuevo: al abrir no se escribe nada en el negocio", not escr, escr)
    # al escoger un color, lo de antes se apaga en el negocio y en el teléfono
    abrir_hoja(p); p.click('#acC [data-ac="#12a05c"]'); p.wait_for_timeout(300)
    ui = ultima(b, p, "biz/U1", "uiAp") or {}; th = ultima(b, p, "biz/U1", "uiTh") or {}
    b.ok("Al escoger un color: el negocio queda con {acc} y el color de antes apagado (uiTh «neg»)", ui.get("uiAp") == {"acc": "#12a05c"} and th.get("uiTh") == "neg", (ui.get("uiAp"), th.get("uiTh")))
    b.ok("Al escoger un color: en el teléfono también se apaga el de antes", p.evaluate("()=>localStorage.getItem('citaly_theme')") == "neg" and p.evaluate(EST)["acc"] == "#12a05c")
    p.click('#acC [data-ac=""]'); p.wait_for_timeout(300)
    b.ok("«El de mi negocio» después de eso: vuelve el color del negocio, no el de antes", p.evaluate(EST)["acc"] == "#0e7c66", p.evaluate(EST)["acc"])
    # color claro elegido con el selector: la letra de encima va oscura
    p.evaluate("()=>{var i=document.getElementById('acCu');i.value='#ffe066';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}"); p.wait_for_timeout(300)
    e = p.evaluate(EST)
    b.ok("Otro color, claro: se pone y la letra de encima va oscura", e["acc"] == "#ffe066" and e["ink"] == "#1a1530" and json.loads(e["ap"]) == {"acc": "#ffe066"}, e)
    b.ok("Otro color: el selector queda marcado", p.evaluate("()=>document.querySelector('#acC .apCu').getAttribute('data-on')") == "1")
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(300)
    # el día elegido de la semana se marca con el color (regla que antes iba con html:not(.tm-prem))
    sem = p.evaluate("""()=>{var b=document.querySelector('.week button[aria-pressed=true] b');if(!b)return null;var c=getComputedStyle(b);return [c.backgroundColor,c.color]}""")
    b.ok("En la agenda, el día elegido de la semana va marcado con el color", sem is not None and sem[0] == "rgb(255, 224, 102)" and sem[1] == "rgb(26, 21, 48)", sem)
    p.close()
    # en automático, si el teléfono pasa solo a oscuro, el color no se pierde
    dd, uu = negocio(color="#0e7c66")
    p = abrir_app(b, dd, uu, "arranque", ancho=390, antes="try{localStorage.setItem('citaly_theme','azul')}catch(e){};"); p.wait_for_timeout(200)
    claro = p.evaluate(EST)["acc"]; p.emulate_media(color_scheme="dark"); p.wait_for_timeout(300); osc = p.evaluate(EST)["acc"]; p.emulate_media(color_scheme="light"); p.wait_for_timeout(300)
    b.ok("En automático, al pasar el teléfono a oscuro y volver, el color sigue puesto", (claro, osc, p.evaluate(EST)["acc"]) == ("#196bf0", "#5996f8", "#196bf0"), (claro, osc, p.evaluate(EST)["acc"]))
    p.close()

    # 6. no se pide nada de lo retirado
    mal = [x for x in pedidos if any(k in x for k in ("temas.js", "premium.js", "premium.css", "/tema/"))]
    b.ok("No se piden temas.js, premium.js, premium.css ni las fotos de Laca y Perla", not mal and len(pedidos) > 0, mal)
    raiz = os.path.join(os.path.dirname(__file__), "..", "..", "..")
    resto = [f for f in ("app/temas.js", "app/premium.js", "app/premium.css", "app/tema/laca.webp", "app/tema/perla.webp") if os.path.exists(os.path.join(raiz, f))]
    txt = open(os.path.join(raiz, "app", "index.html"), encoding="utf-8").read() + open(os.path.join(raiz, "app", "ios.css"), encoding="utf-8").read().split("*/", 1)[1]
    b.ok("Los archivos retirados ya no existen y la app no los nombra", not resto and not any(k in txt for k in ("temas.js", "premium.", "tm-prem", "tm-laca", "tm-perla", "CITALY_PACKS", "hasbg", "#bgx")), resto)


with Banco(nombre="Apariencia de la app") as b:
    main(b)
    b.resumen()
