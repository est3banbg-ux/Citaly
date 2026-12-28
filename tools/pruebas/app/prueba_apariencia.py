"""Apariencia de la app (27 dic 2026): claro, oscuro o automático, y UN color. Se retiraron los temas, los fondos,
los animados, el vidrio y Laca/Perla.
- La hoja «Apariencia» solo trae eso; nada de pestañas, temas, fondos ni candados de plan, en cualquier plan.
- Negocio nuevo: automático (sin data-mode), con el color del negocio.
- Elegir un color lo pone, lo guarda en este teléfono y en biz.uiAp como {acc}, y «El de mi negocio» lo quita.
- Lo que un negocio traía guardado de antes NO rompe nada ni se reescribe al abrir: se ve el diseño base y se
  conserva su color (el acento que había elegido o el «color de la app» de antes).
- En modo oscuro TODO color se lee (28 dic): los que se escogen, el del negocio y los de antes. Las letras y marcas llevan
  el color aclarado solo lo que falta (--acc) y lo relleno, el de siempre (--accf). Lo guardado no cambia.
- Un color CLARO (la letra blanca encima no llega a 3: naranja, mostaza, celeste, un amarillo o un pastel de marca) se lee en
  los DOS modos: letra oscura en botones y chips, tarjeta de hoy más honda (--acch) y, en claro, letras del color más hondas.
  Con los demás colores, en claro el color sale tal cual."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, html_mal, esperar, ultima

EST = r"""()=>{var r=document.documentElement,c=getComputedStyle(r);return {cl:(r.className.match(/\b(tm-\S*|glass|hasbg|fx-\S*|thx|p-in)\b/g)||[]).join(' '),modo:r.getAttribute('data-mode'),
  acc:r.style.getPropertyValue('--acc').trim(),rel:r.style.getPropertyValue('--accf').trim(),hon:r.style.getPropertyValue('--acch').trim(),dos:r.hasAttribute('data-accf'),ink:r.style.getPropertyValue('--accink').trim(),bg:r.style.getPropertyValue('--bg'),
  bgx:!!document.getElementById('bgx'),ap:localStorage.getItem('citaly_ap'),foto:localStorage.getItem('citaly_ap_foto'),
  ancho:r.scrollWidth-innerWidth,prem:typeof PREM,packs:typeof CITALY_PACKS}}"""
VIEJOS = [
    ("Laca", {"pack": "laca"}, None, ""),
    ("tema con fondo, animación y vidrio", {"pack": "neon", "bg": "volcan", "anim": "estrellas", "glass": 1, "daily": 1}, None, ""),
    ("foto propia de fondo", {"bg": "foto", "dim": 40, "blur": 6}, None, ""),
    ("tema y acento propio", {"pack": "carbono", "acc": "#12A05C"}, None, "#12a05c"),
    ("color de la app «Azul»", None, "azul", "#196bf0"),
    ("color de la app «Rosa»", None, "rosa", "#e7238e"),
    ("color de la app «Grafito»", None, "grafito", "#4a5059"),
    ("color de la app con nombre raro", None, "constructor", ""),
    ("color de la app con nombre raro 2", None, "__proto__", ""),
    ("color de la app «Negro puro»", None, "negro", ""),
    ("guardado dañado", "{no es json", None, ""),
    ("acento que no es un color", {"acc": "red;background:url(x)"}, None, ""),
]


def _lum(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    v = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in v]
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]


def contraste(a, b):
    a, b = sorted((_lum(a), _lum(b)), reverse=True)
    return (a + .05) / (b + .05)


def hexde(rgb):
    return "#" + "".join("%02x" % int(float(x)) for x in rgb[rgb.index("(") + 1:-1].split(",")[:3])


def tono(h):
    """hue en grados (None si es gris): para comprobar que aclarar no cambia de color."""
    import colorsys
    a, l, s = colorsys.rgb_to_hls(*[int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return a * 360 if s > .05 else None


# con los estilos de verdad: lo que lleva LETRA del color (sobre tarjeta, --soft o fondo) y lo RELLENO con el color
LEE = r"""()=>{var d=document.createElement('div');d.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none';
  d.innerHTML='<div class="card" id="zT"><button class="link">x</button><button class="btn alt">x</button><button class="fe">x</button><div class="linkbox">x</div><div class="cl"><div class="ini">x</div></div><a href="#">x</a><span class="pill">x</span><div id="mdC"><button class="chip" aria-pressed="true">x</button></div><div class="ntb"><button role="tab" aria-selected="true">x</button></div><div id="nCmp"><div class="stat big"><b>9</b></div></div></div><nav class="tabs" style="position:static"><button aria-current="page">x</button></nav>'
    +'<span class="toggle"><input type="checkbox" checked><span></span></span><div class="bars"><i></i></div><div class="ntr"><i></i></div>'
    +'<button class="btn">x</button><div class="chips"><button class="chip" aria-pressed="true">x</button></div><div class="ntabs"><button class="chip" aria-selected="true">x</button></div><div class="top"><div class="av">x</div></div><div class="nban"><button class="nbv">x</button></div><div class="ibar"><button class="go">x</button></div><div class="hpq">x</div><button class="fab" style="position:static">x</button><div class="week"><button aria-pressed="true"><b>1</b></button></div><div class="mgrid"><button aria-pressed="true">1</button></div><div class="hero">x<button class="btn alt">x</button></div><div class="stat big zB">9</div><nav class="tabs" style="position:static"><div class="side"><button class="sbtn ai">x</button></div></nav>';
  document.body.appendChild(d);[].forEach.call(d.querySelectorAll('*'),function(x){x.style.transition='none'});
  var cs=function(q){return getComputedStyle(d.querySelector(q))},r=getComputedStyle(document.documentElement),o={letra:{},marca:{},relleno:{}};
  ['.link','#zT>.btn.alt','.fe','.linkbox','.ini','a','.pill','#mdC .chip','[role=tab]','#nCmp b','nav.tabs button','.hero .btn.alt'].forEach(function(q){o.letra[q]=cs(q).color});
  ['.toggle span','.bars i','.ntr i'].forEach(function(q){o.marca[q]=cs(q).backgroundColor});
  ['.btn:not(.alt)','.chips .chip','.ntabs .chip','.av','.nbv','.go','.hpq','.fab','.week b','.mgrid button'].forEach(function(q){o.relleno[q]=[cs(q).backgroundColor,cs(q).color]});
  o.hoy=cs('.hero').backgroundImage;o.hondo=['.hero','.zB','.sbtn.ai'].map(function(q){return cs(q).getPropertyValue('--acc').trim()});d.remove();return o}"""
CARD, SOFT = "#1a1630", "#241d45"
SOFT_CL, BLANCO, TINTA = "#efeafe", "#ffffff", "#1a1530"  # modo claro: botón suave; letra de encima, blanca u oscura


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
    b.ok("Elegir un color: se pone, con la letra de encima que se lee", e["rel"] == "#d4a017" and e["ink"] == TINTA and contraste(e["rel"], TINTA) >= 4.5 and contraste(e["acc"], SOFT_CL) >= 3, e)
    b.ok("Elegir un color: queda en el teléfono y en el negocio como {acc}, sin nada más", json.loads(e["ap"]) == {"acc": "#d4a017"} and ui.get("uiAp") == {"acc": "#d4a017"}, (e["ap"], ui.get("uiAp")))
    b.ok("Elegir un color: la hoja lo marca", p.evaluate("""()=>document.querySelector('#acC [data-ac="#d4a017"]').getAttribute('aria-pressed')""") == "true")
    p.click('#acC [data-ac=""]'); p.wait_for_timeout(250)
    e = p.evaluate(EST)
    b.ok("«El de mi negocio»: vuelve el color del negocio", e["acc"] == "#0e7c66" and e["ink"] == "" and json.loads(e["ap"]) == {"acc": ""} and not (e["rel"] or e["hon"] or e["dos"]), e)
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
            quiere = espera or "#0e7c66"
            if modo == "dark":  # relleno: el mismo color (solo uno casi negro sube a 2.2); letra: se lee
                bien = e["rel"] == quiere if contraste(quiere, SOFT) >= 2.2 else contraste(e["rel"], SOFT) >= 2.2 and contraste(e["rel"], quiere) < 1.3
                bien = bien and contraste(e["acc"], SOFT) >= 4.5 and contraste(e["rel"], "#ffffff") >= 3
            else:
                bien = e["acc"] == quiere and not e["rel"]
            b.ok("[de antes: %s · %s] conserva su color%s" % (nombre, modo, ", se lee y la letra blanca de encima también" if modo == "dark" else ""), bien, (e["acc"], e["rel"]))
            if th in ("azul", "rosa", "grafito"):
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
    b.ok("Otro color, claro: se pone y la letra de encima va oscura", e["rel"] == "#ffe066" and e["ink"] == TINTA and contraste(e["acc"], SOFT_CL) >= 3 and json.loads(e["ap"]) == {"acc": "#ffe066"}, e)
    b.ok("Otro color: el selector queda marcado", p.evaluate("()=>document.querySelector('#acC .apCu').getAttribute('data-on')") == "1")
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(300)
    # el día elegido de la semana se marca con el color (regla que antes iba con html:not(.tm-prem))
    sem = p.evaluate("""()=>{var b=document.querySelector('.week button[aria-pressed=true] b');if(!b)return null;var c=getComputedStyle(b);return [c.backgroundColor,c.color]}""")
    b.ok("En la agenda, el día elegido de la semana va marcado con el color", sem is not None and sem[0] == "rgb(255, 224, 102)" and sem[1] == "rgb(26, 21, 48)", sem)
    p.close()
    # en automático, si el teléfono pasa solo a oscuro, el color no se pierde
    dd, uu = negocio(color="#0e7c66")
    p = abrir_app(b, dd, uu, "arranque", ancho=390, antes="try{localStorage.setItem('citaly_theme','azul')}catch(e){};"); p.wait_for_timeout(200)
    claro = p.evaluate(EST); p.emulate_media(color_scheme="dark"); p.wait_for_timeout(300); osc = p.evaluate(EST); p.emulate_media(color_scheme="light"); p.wait_for_timeout(300); vuelve = p.evaluate(EST)
    b.ok("En automático, al pasar el teléfono a oscuro y volver, el color sigue puesto", (claro["acc"], osc["rel"], vuelve["acc"], vuelve["rel"]) == ("#196bf0", "#196bf0", "#196bf0", "") and contraste(osc["acc"], SOFT) >= 4.5, (claro, osc, vuelve))
    p.close()

    # 5b. los 10 colores que se escogen, los 8 con que nace un negocio, los de antes y los casos extremos se leen en los dos modos;
    #     en claro, los que no son claros salen tal cual
    cfg = open(os.path.join(os.path.dirname(__file__), "..", "..", "..", "cfg.js"), encoding="utf-8").read()
    neg = json.loads("[" + cfg.split("colors: [", 1)[1].split("]", 1)[0] + "]")
    ap = open(os.path.join(os.path.dirname(__file__), "..", "..", "..", "app", "apariencia.js"), encoding="utf-8").read()
    viejos = re.findall(r'(\w+):"#', ap.split("var VIEJO={", 1)[1].split("}", 1)[0])
    for modo in ("dark", "light"):
        dd, uu = negocio(color="#0e7c66")
        p = abrir_app(b, dd, uu, "arranque", ancho=390, antes="try{localStorage.setItem('citaly_mode','%s')}catch(e){};" % modo)
        esc = p.evaluate("()=>{APA.sheet();var x=[].map.call(document.querySelectorAll('#acC [data-ac]'),x=>x.dataset.ac).filter(Boolean);document.getElementById('shC').innerHTML='';return x}")
        casos = [("escogido", c) for c in esc] + [("del negocio", c) for c in neg] + [("del negocio", c) for c in ("#000000", "#0b1e3f", "#ffe066", "#ffffff", "#f5c518", "#ffb6c1", "#d8b4fe", "#a7f3d0", "#c0ff00")] + [("de antes", c) for c in viejos]
        malos, movidos, letras, claros = [], [], 0, 0
        for quien, c in casos:
            p.evaluate("([q,c])=>{var s=APA.st();s.acc=q==='escogido'?c:'';B.color=q==='del negocio'?c:'#0e7c66';localStorage.setItem('citaly_theme',q==='de antes'?c:'neg');applyTheme()}", [quien, c]); p.wait_for_timeout(30)
            if quien == "de antes": c = re.search(r'\b%s:"(#[0-9a-f]{6})"' % c, ap).group(1)
            x = p.evaluate(LEE); rel = {hexde(v[0]) for v in x["relleno"].values()}; let = {hexde(v) for v in x["letra"].values()} | {hexde(v) for v in x["marca"].values()}
            letras += len(x["letra"])
            if len(rel) != 1 or len(let) != 1: malos.append((quien, c, "no todo lleva el mismo tono", x)); continue
            rel, let = rel.pop(), let.pop()
            cl = contraste(c, BLANCO) < 3; claros += cl
            tinta = {hexde(v[1]) for v in x["relleno"].values()}; hoy = hexde(x["hoy"][x["hoy"].index("rgb("):].split(")")[0] + ")")
            if tinta != {TINTA if cl else BLANCO}: malos.append((quien, c, "letra de encima", tinta))
            if set(x["hondo"]) != {hoy} or contraste(hoy, BLANCO) < 3: malos.append((quien, c, "letra blanca de la tarjeta de hoy, el total o Asistente IA", hoy, x["hondo"]))
            if not cl and hoy != rel: movidos.append((quien, c, "la tarjeta de hoy no tenía que cambiar", hoy))
            for t in (rel, let, hoy):
                if tono(c) is not None and tono(t) is not None and min(abs(tono(c) - tono(t)), 360 - abs(tono(c) - tono(t))) > 12: movidos.append(("otro color", c, t))
            if modo == "light":
                if not cl:
                    if (rel, let) != (c, c) or p.evaluate(EST)["dos"]: movidos.append((quien, c, rel, let))
                    continue
                if contraste(let, SOFT_CL) < 3 or contraste(let, SOFT_CL) > 3.4: malos.append((quien, c, "letra del color", let, round(contraste(let, SOFT_CL), 2)))
                if contraste(rel, BLANCO) < 1.25: malos.append((quien, c, "el botón no se distingue", rel))
                if contraste(c, BLANCO) >= 1.25 and rel != c: movidos.append((quien, c, "el relleno no tenía que cambiar", rel))
                continue
            if contraste(let, SOFT) < 4.5 or contraste(let, CARD) < 4.5: malos.append((quien, c, "letra", let, round(contraste(let, SOFT), 2)))
            if contraste(c, SOFT) >= 4.5 and let != c: movidos.append((quien, c, "la letra ya se leía", let))
            if contraste(c, SOFT) >= 2.2 and rel != c: movidos.append((quien, c, "el relleno no tenía que cambiar", rel))
            if contraste(rel, SOFT) < 2.2: malos.append((quien, c, "el botón no se distingue", rel))
            for q, v in x["relleno"].items():
                if contraste(rel, hexde(v[1])) < min(4.5, contraste(c, "#ffffff")): malos.append((quien, c, q, "letra de encima", hexde(v[1])))
        if modo == "dark":
            b.ok("Oscuro: los %d colores se leen, en letras, marcas, botones y la tarjeta de hoy" % len(casos), len(esc) == 10 and len(neg) == 8 and len(viejos) == 8 and letras == 12 * len(casos) and not malos, malos)
            b.ok("Oscuro: botones y tarjetas conservan su color; las letras se aclaran solo si hace falta y sin cambiar de color", not movidos, movidos)
        else:
            b.ok("Claro: los %d colores se leen, también los %d claros (letra oscura encima y letras del color más hondas)" % (len(casos), claros), len(esc) == 10 and claros >= 10 and not malos, malos)
            b.ok("Claro: los que no son claros salen tal cual, y los claros conservan su color en los botones", not movidos, movidos)
        b.ok("[%s] sin errores al pasar por todos" % modo, not p.errs, p.errs)
        p.close()
    # lo que se guarda es lo que se escogió, no el tono aclarado; y la hoja marca el que es
    dd, uu = negocio(color="#1f2937")
    p = abrir_app(b, dd, uu, "arranque", ancho=390, antes="try{localStorage.setItem('citaly_mode','dark')}catch(e){};")
    e = p.evaluate(EST); escr = [w for w in b.escrituras(p, "biz/U1") if w[1] == "biz/U1" and w[2] and ("uiAp" in w[2] or "color" in w[2])]
    b.ok("Negocio de color casi negro, en oscuro: abre con el tono que se lee y no escribe nada", contraste(e["acc"], SOFT) >= 4.5 and not escr, (e["acc"], escr))
    abrir_hoja(p); p.click('#acC [data-ac="#334155"]'); p.wait_for_timeout(300); e = p.evaluate(EST); ui = ultima(b, p, "biz/U1", "uiAp") or {}
    b.ok("Escoger el gris oscuro en modo oscuro: se guarda ese gris, la hoja lo marca y se ve un tono que se lee",
         json.loads(e["ap"]) == {"acc": "#334155"} and ui.get("uiAp") == {"acc": "#334155"} and contraste(e["acc"], SOFT) >= 4.5
         and p.evaluate("""()=>document.querySelector('#acC [data-ac="#334155"]').getAttribute('aria-pressed')""") == "true", (e, ui.get("uiAp")))
    p.click("#mdC [data-md=light]"); p.wait_for_timeout(250); e = p.evaluate(EST)
    b.ok("Al pasar a claro vuelve el gris escogido, tal cual, sin restos del oscuro", e["acc"] == "#334155" and e["ink"] == "#fff" and not e["rel"] and not p.evaluate("()=>document.documentElement.hasAttribute('data-accf')"), e)
    p.close()

    # 5c. color claro en modo claro: se guarda el escogido, no quedan restos al cambiar y no se escribe nada al abrir
    dd, uu = negocio(color="#ffb6c1")
    p = abrir_app(b, dd, uu, "arranque", ancho=390, antes="try{localStorage.setItem('citaly_mode','light')}catch(e){};")
    e = p.evaluate(EST); escr = [w for w in b.escrituras(p, "biz/U1") if w[1] == "biz/U1" and w[2] and ("uiAp" in w[2] or "color" in w[2])]
    b.ok("Marca rosado pastel, en claro: el botón conserva el color, todo se lee y no se escribe nada", e["rel"] == "#ffb6c1" and e["ink"] == TINTA and contraste(e["acc"], SOFT_CL) >= 3 and contraste(e["hon"], BLANCO) >= 3 and not escr, (e, escr))
    abrir_hoja(p); p.click('#acC [data-ac="#f08a1c"]'); p.wait_for_timeout(300); e = p.evaluate(EST); ui = ultima(b, p, "biz/U1", "uiAp") or {}
    b.ok("Escoger Naranja: se guarda ese naranja, no el más hondo, y la hoja lo marca", json.loads(e["ap"]) == {"acc": "#f08a1c"} and ui.get("uiAp") == {"acc": "#f08a1c"} and e["rel"] == "#f08a1c"
         and p.evaluate("""()=>document.querySelector('#acC [data-ac="#f08a1c"]').getAttribute('aria-pressed')""") == "true", (e, ui.get("uiAp")))
    p.click('#acC [data-ac="#2f6df6"]'); p.wait_for_timeout(300); e = p.evaluate(EST)
    b.ok("Pasar de Naranja a Azul, en claro: el azul sale tal cual y no quedan restos", e["acc"] == "#2f6df6" and e["ink"] == "#fff" and not (e["rel"] or e["hon"] or e["dos"]), e)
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
