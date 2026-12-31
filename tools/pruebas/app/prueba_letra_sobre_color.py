"""Lo que va escrito ENCIMA del color se lee (28 dic 2026): la pantalla de iniciar sesión y la tarjeta de hoy, con y sin citas.
- El inicio de sesión usa la misma clase .hero que la tarjeta de hoy, que después recibió fondo de color; su letra seguía gris: la frase
  «Tu agenda, tus clientes…» daba 1,1 de contraste con el morado de siempre.
- La fecha de «Día libre» iba en una pastilla blanca, que aclara el color de abajo: 2,6 con el naranja con que nace un negocio.
- Con citas, la misma fecha iba al 85 %: 2,9.
Se mide contra los píxeles de verdad (degradado, brillos y pastillas incluidos), en el punto donde peor se lee cada texto."""
import datetime, io, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, PLANES, VIGIA
from PIL import Image

MIN = 3  # lo que pide el proyecto
# lunes 28 dic 2026, 10:00 a. m. en Costa Rica: la fecha y la próxima cita no dependen de cuándo se corra
T0 = int(datetime.datetime(2026, 12, 28, 16, 0, tzinfo=datetime.timezone.utc).timestamp() * 1000)
RELOJ = """(function(){var F=%d,_D=Date;function D(a,b,c,d,e,f,g){var n=arguments.length,x=n===0?new _D(F):n===1?new _D(a):new _D(a,b,c===undefined?1:c,d||0,e||0,f||0,g||0);if(!(this instanceof D))return x.toString();return x}
D.prototype=_D.prototype;D.now=function(){return F};D.UTC=_D.UTC;D.parse=_D.parse;window.Date=D})();""" % T0
# lo que flota encima de la tarjeta (barras, avisos) no es lo que se mide aquí
LIBRE = ".mbh,nav.tabs,#iaPill,.nban,.toast,.onb,.fab,#main::after{display:none!important}"
TEXTOS = r"""(sel)=>{var o=[];document.querySelectorAll(sel).forEach(function(R){var w=document.createTreeWalker(R,4),n;while(n=w.nextNode()){
  if(!/[\p{L}\p{N}]/u.test(n.data))continue;var e=n.parentElement;if(!e.offsetParent||e.closest('.mapc')||getComputedStyle(e).visibility==='hidden')continue;
  var a=1;for(var k=e;k&&k.nodeType===1;k=k.parentElement)a*=+getComputedStyle(k).opacity;var r=document.createRange();r.selectNodeContents(n);
  Array.prototype.forEach.call(r.getClientRects(),function(q){if(q.width>4)o.push({t:n.data.trim().slice(0,40),c:getComputedStyle(e).color,a:a,x:q.left,y:q.top,w:q.width,h:q.height})})}});return o}"""


def _lum(c):
    v = [x / 255 for x in c]
    v = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in v]
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]


def contraste(a, b):
    a, b = sorted((_lum(a), _lum(b)), reverse=True)
    return (a + .05) / (b + .05)


def lee(p, sel):
    """{texto: su peor contraste} de lo que se ve dentro de `sel`."""
    T = p.evaluate(TEXTOS, sel)
    p.add_style_tag(content="%s,%s *{color:transparent!important}" % (sel, sel)); p.wait_for_timeout(150)
    im = Image.open(io.BytesIO(p.screenshot())).convert("RGB"); r = {}
    for t in T:
        n = [float(x) for x in t["c"][t["c"].index("(") + 1:-1].split(",")]; a = (n[3] if len(n) > 3 else 1) * t["a"]
        for i in range(13):
            for fy in (.1, .35, .65, .9):
                x, y = int(t["x"] + (t["w"] - 1) * i / 12), int(t["y"] + (t["h"] - 1) * fy)
                if 0 <= x < im.width and 0 <= y < im.height:
                    f = im.getpixel((x, y)); r[t["t"]] = min(r.get(t["t"], 99), round(contraste([n[k] * a + f[k] * (1 - a) for k in range(3)], f), 2))
    return r


def tarjeta(b, color, modo, ancho=390, citas=False):
    d, u = negocio(color=color); d["subs/U1"] = PLANES["nitro"]
    if citas:
        for i, (f, h, st) in enumerate((("2026-12-28", "11:30", "Confirmada"), ("2026-12-28", "15:00", "Confirmada"), ("2026-12-27", "10:00", "Lista"))):
            d["biz/U1/jobs/c%d" % i] = {"id": "c%d" % i, "cli": "Cliente %d" % i, "tel": "8888000%d" % i, "items": ["Lavado básico"], "lines": [{"n": "Lavado básico", "p": 8000}], "date": f, "time": h,
                                       "dur": 60, "sub": 8000, "disc": 0, "fee": 0, "total": 8000, "st": st, "ubic": "9.93,-84.08", **({"pays": []} if st == "Lista" else {})}
    p = b.abrir("/app/?sencilla=0", d, u, espera=1500, ancho=ancho, alto=900, reducir=True, antes=RELOJ + VIGIA + "try{localStorage.setItem('citaly_mode','%s')}catch(e){}" % modo)
    p.wait_for_function("()=>document.querySelector('#hero .hero')", timeout=8000); p.add_style_tag(content=LIBRE)
    p.evaluate("()=>document.querySelector('#hero .hero').scrollIntoView({block:'center'})"); p.wait_for_timeout(200)
    return p


def bien(r, quiere):
    return all(any(k.startswith(q) for k in r) for q in quiere) and min(r.values()) >= MIN


def peores(r):
    return sorted(r.items(), key=lambda z: z[1])[:4]


# La tarjeta .hero y el encabezado de acceso pertenecen a las vistas clásicas.
with Banco(nombre="letra sobre color") as b:
    for modo, m in (("light", "claro"), ("dark", "oscuro")):
        for acc, n in (("", "el morado de siempre"), ("#ffe066", "amarillo escogido"), ("#e07a20", "naranja escogido")):
            p = b.abrir("/app/?entrada=0", {}, None, espera=1300, ancho=390, alto=850, reducir=True, antes="try{localStorage.setItem('citaly_mode','%s');%s}catch(e){}" % (
                modo, "localStorage.setItem('citaly_ap','{\"acc\":\"%s\"}')" % acc if acc else ""))
            fuera = lee(p, "#aHint"); r = lee(p, "#auth .hero")
            b.ok("Iniciar sesión · %s · %s: el nombre y la frase se leen" % (m, n), bien(r, ("citaly", "Tu agenda, tus clientes")) and not p.errs, (peores(r), p.errs))
            if not acc:
                b.ok("…y lo de afuera del cuadro sigue con su letra", fuera.get("¿No tenés cuenta?", 0) >= MIN, fuera)
            p.context.close()
        for c, n in (("#e07a20", "naranja de fábrica"), ("#12a05c", "verde"), ("#ffe066", "marca amarilla"), ("#623df5", "morado")):
            p = tarjeta(b, c, modo); r = lee(p, "#hero .hero")
            b.ok("Día libre · %s · %s: se lee todo, también la fecha" % (m, n), bien(r, ("Lunes 28 de diciembre", "Día libre", "No tienes citas hoy", "＋ Nueva cita")) and not p.errs, (peores(r), p.errs)); p.context.close()
        for c, n in (("#e07a20", "naranja de fábrica"), ("#ffe066", "marca amarilla")):
            p = tarjeta(b, c, modo, citas=True); r = lee(p, "#hero .hero")
            b.ok("Con citas · %s · %s: se lee todo, también la fecha" % (m, n), bien(r, ("Lunes 28 de diciembre", "Próxima: Cliente 0", "En 1 h 30 min", "⏳ Te deben")) and not p.errs, (peores(r), p.errs)); p.context.close()
    for citas in (False, True):
        p = tarjeta(b, "#e07a20", "light", ancho=1280, citas=citas); r = lee(p, "#hero .hero")
        b.ok("En la compu, %s: también" % ("con citas" if citas else "día libre"), bien(r, ("Lunes 28 de diciembre",)) and not p.errs, (peores(r), p.errs)); p.context.close()
