#!/usr/bin/env python3
"""Capturas de «Cobros, paso 1» (9 dic 2026) para que Esteban vea cómo queda, sacadas de la app REAL con dos negocios de
muestra inventados (una barbería con marca oscura y «Elegir con quién», y un detailing claro). No toca internet ni datos reales.

    python3 tools/capturas_cobros.py            # en /home/claude/capturas-cobros (o la carpeta de CAPTURAS=...)

Celular 390 px (las hojas se sacan enteras: la pantalla se estira al alto de la hoja) y una de compu (1280 px).
Reloj fijo: hoy a la 1:00 pm de Costa Rica. Los logos de muestra se dibujan aquí mismo (PIL)."""
import base64, datetime, io, json, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "pruebas", "app"))
from ayuda import Banco, abrir_app, ts  # noqa: E402

SALIDA = os.environ.get("CAPTURAS") or "/home/claude/capturas-cobros"
HOY = datetime.date.today()
T0 = int(datetime.datetime(HOY.year, HOY.month, HOY.day, 19, 0, tzinfo=datetime.timezone.utc).timestamp() * 1000)  # 1:00 pm en Costa Rica
RELOJ = """(function(){var F=%d,_D=Date;function D(a,b,c,d,e,f,g){var n=arguments.length,x=n===0?new _D(F):n===1?new _D(a):new _D(a,b,c===undefined?1:c,d||0,e||0,f||0,g||0);if(!(this instanceof D))return x.toString();return x}
D.prototype=_D.prototype;D.now=function(){return F};D.UTC=_D.UTC;D.parse=_D.parse;window.Date=D})();""" % T0


def d(n):
    return (HOY + datetime.timedelta(days=n)).isoformat()


def at(n, h=12):
    """marca de tiempo (ms) del día HOY+n a la hora h de Costa Rica"""
    x = HOY + datetime.timedelta(days=n)
    return int(datetime.datetime(x.year, x.month, x.day, h + 6, 0, tzinfo=datetime.timezone.utc).timestamp() * 1000)


def logo(txt, bg, fg):
    try:
        from PIL import Image, ImageDraw, ImageFont
    except Exception:
        return ""
    im = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    g = ImageDraw.Draw(im)
    g.ellipse((0, 0, 255, 255), fill=bg)
    f = None
    for ruta in ("/usr/share/fonts/truetype/google-fonts/ofl/dmsans/DMSans[opsz,wght].ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
        if os.path.exists(ruta):
            f = ImageFont.truetype(ruta, 104)
            try:
                f.set_variation_by_axes([14, 800])
            except Exception:
                pass
            break
    f = f or ImageFont.load_default()
    w = g.textbbox((0, 0), txt, font=f)
    g.text(((256 - (w[2] - w[0])) / 2 - w[0], (256 - (w[3] - w[1])) / 2 - w[1]), txt, font=f, fill=fg)
    b = io.BytesIO()
    im.save(b, "PNG")
    return "data:image/png;base64," + base64.b64encode(b.getvalue()).decode()


def horario():
    return [{"on": False, "a": "08:00", "b": "17:00"}] + [{"on": True, "a": "08:00", "b": "18:00"} for _ in range(6)]


def job(i, cli, tel, fecha, hora, L, st="Lista", pays=None, **k):
    sub = sum(p for _, p in L)
    x = {"id": i, "cli": cli, "tel": tel, "items": [n for n, _ in L], "lines": [{"n": n, "p": p} for n, p in L], "date": fecha, "time": hora, "dur": 60,
         "sub": sub, "disc": 0, "fee": 0, "total": sub, "st": st, "at": at(-10), "src": "app"}
    if pays is not None:
        x["pays"] = pays
    x.update(k)
    if "disc" in k or "fee" in k:
        x["total"] = sub - x["disc"] + x["fee"]
    return x


def barberia():
    pros = [{"k": 0, "n": "Carlos", "sv": [], "days": []}, {"k": 1, "n": "Mario", "sv": [], "days": []}, {"k": 2, "n": "Andrés", "sv": [], "days": []}]
    biz = {"name": "Barbería El Legado", "slug": "barberia-el-legado", "type": "barberia", "wa": "84561230", "addr": "Alajuela centro, 100 m sur del parque",
           "email": "dueno@prueba.test", "color": "#c9a227", "logo": logo("EL", "#111111", "#d4af37"), "hours": horario(), "slot": 30, "lead": 0, "ahead": 14,
           "home": False, "zones": [], "mods": {}, "veh": [], "rev": "https://g.page/r/barberia-el-legado/review",
           "services": [{"id": "s1", "n": "Corte clásico", "p": 6000, "d": 45}, {"id": "s2", "n": "Barba", "p": 3500, "d": 30}, {"id": "s3", "n": "Corte degradado", "p": 7000, "d": 45}],
           "onb": {"hor": True, "svc": True, "look": True, "hide": True}, "web": {"pal": {"a": "#d4af37", "bg": "#0f0f10", "pm": "dark"}},
           "quien": True, "quienAt": 1, "lanes": 3, "pros": pros, "sinpe": {"tel": "84561230", "name": "Andrés Mora"}, "lastPay": "SINPE"}
    J = [job("B1", "Luis Fernández", "88123456", d(0), "08:00", [("Corte clásico", 6000)], pays=[{"m": "SINPE", "a": 6000, "at": at(0, 8)}], wk=0, who="Carlos"),
         job("B2", "Daniel Vargas Chaves", "87234567", d(0), "09:00", [("Corte clásico", 6000), ("Barba", 3500)], pays=[{"m": "Efectivo", "a": 9500, "at": at(0, 9)}], wk=1, who="Mario"),
         job("B3", "José Pablo Solano", "86345678", d(0), "10:00", [("Corte degradado", 7000)], pays=[{"m": "Tarjeta", "a": 7000, "at": at(0, 10)}], wk=0, who="Carlos"),
         job("B4", "Kevin Rojas", "85456789", d(0), "11:00", [("Corte clásico", 6000), ("Cejas", 1500)], pays=[{"m": "SINPE", "a": 3000, "at": at(0, 11)}], wk=2, who="Andrés"),
         job("B5", "Sebastián Mora", "84567890", d(0), "11:30", [("Barba", 3500)], pays=[{"m": "Efectivo", "a": 3500, "at": at(0, 12)}]),
         job("B6", "Andrés Quesada", "83678901", d(0), "12:00", [("Corte degradado", 7000), ("Barba", 3500)], wk=0, who="Carlos"),
         job("B7", "Marco Jiménez", "82789012", d(0), "15:00", [("Corte clásico", 6000)], st="Confirmada", wk=1, who="Mario"),
         job("B8", "Fabián Castro", "81890123", d(-6), "16:00", [("Corte clásico", 6000)], pays=[], wk=1, who="Mario"),
         job("B9", "Kevin Rojas", "85456789", d(-3), "10:00", [("Corte degradado", 7000)], pays=[{"m": "Efectivo", "a": 2000, "at": at(-3, 10)}], wk=2, who="Andrés"),
         job("B10", "Ricardo Brenes", "80901234", d(-1), "14:00", [("Corte clásico", 6000), ("Barba", 3500)], pays=[{"m": "SINPE", "a": 5000, "at": at(-1, 14)}], wk=0, who="Carlos")]
    datos = {"biz/U1": biz, "pub/barberia-el-legado": dict(biz, biz="U1", tier="turbo"), "subs/U1": {"status": "active", "tier": "turbo", "until": ts(20)}}
    for j in J:
        datos["biz/U1/jobs/" + j["id"]] = j
    return datos


def detailing():
    biz = {"name": "Brillo Total Detailing", "slug": "brillo-total", "type": "detailing", "wa": "61234567", "addr": "Heredia, San Pablo",
           "email": "dueno@prueba.test", "color": "#0d7a85", "logo": logo("BT", "#0d7a85", "#ffffff"), "hours": horario(), "slot": 30, "lead": 0, "ahead": 14,
           "home": False, "zones": [], "mods": {"vehiculo": True}, "veh": [], "rev": "https://g.page/r/brillo-total/review",
           "services": [{"id": "s1", "n": "Lavado premium", "p": 15000, "d": 90}, {"id": "s2", "n": "Pulido de focos", "p": 20000, "d": 60}],
           "onb": {"hor": True, "svc": True, "look": True, "hide": True}, "web": {}, "lastPay": "SINPE"}
    J = [job("D1", "María José Alfaro", "88776655", d(0), "08:00", [("Lavado premium", 15000), ("Pulido de focos con sellado cerámico UV", 25000), ("Aromatizante", 5000)],
             pays=[{"m": "SINPE", "a": 45000, "at": at(0, 10)}], veh="SUV"),
         job("D2", "Carlos Méndez", "87665544", d(0), "10:30", [("Tratamiento cerámico 3 años", 180000)], pays=[{"m": "SINPE", "a": 90000, "at": at(0, 11)}], veh="Sedán"),
         job("D3", "Valeria Sánchez", "86554433", d(0), "11:00", [("Lavado premium", 15000), ("Pulido de focos", 20000)], veh="Sedán"),
         job("D4", "Roberto Araya", "85443322", d(-2), "09:00", [("Lavado premium", 15000)], pays=[], veh="Pick-up")]
    datos = {"biz/U1": biz, "pub/brillo-total": dict(biz, biz="U1", tier="nitro"), "subs/U1": {"status": "active", "tier": "nitro", "until": ts(20)}}
    for j in J:
        datos["biz/U1/jobs/" + j["id"]] = j
    return datos


def abrir(b, datos, ancho=390, alto=844, tema=None):
    antes = RELOJ + ("try{localStorage.setItem('citaly_ap',JSON.stringify({pack:%r}))}catch(e){};" % tema if tema else "")
    p = abrir_app(b, datos, {"uid": "U1", "email": "dueno@prueba.test"}, plan=None, ancho=ancho, espera=2600, antes=antes)
    p.set_viewport_size({"width": ancho, "height": alto})
    p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click();try{closeSheet(true)}catch(e){}}")
    p.wait_for_timeout(300)
    return p


def hoja(p, ruta, ancho=390):
    """la hoja abierta, entera: la pantalla se estira al alto de la hoja"""
    p.wait_for_timeout(700)
    h = p.evaluate("()=>{var n=document.querySelector('#sh .pn');n.style.maxHeight='none';return Math.ceil(n.scrollHeight)}")
    p.set_viewport_size({"width": ancho, "height": max(844, h + 40)})
    p.wait_for_timeout(500)
    p.screenshot(path=ruta)
    print("  ", os.path.basename(ruta), ("ERRORES: %s" % p.errs[:2]) if p.errs else "")


def pantalla(p, ruta, ancho, alto, completa=True):
    p.set_viewport_size({"width": ancho, "height": alto})
    p.evaluate("()=>window.scrollTo(0,0)")
    p.wait_for_timeout(400)
    if completa:
        h = p.evaluate("()=>document.documentElement.scrollHeight")
        if h > alto:
            p.set_viewport_size({"width": ancho, "height": h})
            p.wait_for_timeout(400)
    p.screenshot(path=ruta)
    print("  ", os.path.basename(ruta), ("ERRORES: %s" % p.errs[:2]) if p.errs else "")


def imagen(p, js, ruta):
    """la imagen del recibo tal cual la recibe el cliente (PNG de 1080 px de ancho)"""
    b64 = p.evaluate("""async (js)=>{var v=(new Function('return '+js))();var X=await reciboJs();var b=await X.blob(v);
      return await new Promise(r=>{var f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(b)})}""", js)
    open(ruta, "wb").write(base64.b64decode(b64))
    print("  ", os.path.basename(ruta))


BURBUJA = """<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#efeae2;font:15px/1.38 -apple-system,system-ui,"Segoe UI",Roboto,sans-serif;color:#111b21}
.top{background:#008069;color:#fff;padding:14px 16px;font-weight:600;display:flex;gap:12px;align-items:center}
.av{width:36px;height:36px;border-radius:50%%;background:#dfe5e7;color:#54656f;display:flex;align-items:center;justify-content:center;font-weight:700}
.chat{padding:16px 12px 24px}.b{background:#d9fdd3;border-radius:10px 0 10px 10px;padding:8px 10px 18px;margin-left:44px;white-space:pre-wrap;position:relative;box-shadow:0 1px .5px rgba(11,20,26,.13)}
.h{position:absolute;right:8px;bottom:4px;font-size:11px;color:#667781}.n{font-size:12px;color:#667781;text-align:center;margin:0 0 10px}
</style><div class="top"><div class="av">%s</div><div>%s<br><span style="font-weight:400;font-size:12px;opacity:.85">en línea</span></div></div>
<div class="chat"><p class="n">%s</p><div class="b">%s<span class="h">1:02 p. m. ✓✓</span></div></div>"""


def burbuja(b, texto, cli, nota, ruta):
    import html as H, re
    t = H.escape(texto)
    t = re.sub(r"\*([^*\n]+)\*", r"<b>\1</b>", t)
    ctx = b.nav.new_context(viewport={"width": 390, "height": 300}, device_scale_factor=1)
    p = ctx.new_page()
    p.set_content(BURBUJA % (H.escape(cli[:1]), H.escape(cli), H.escape(nota), t))
    h = p.evaluate("()=>document.documentElement.scrollHeight")
    p.set_viewport_size({"width": 390, "height": h})
    p.screenshot(path=ruta)
    ctx.close()
    print("  ", os.path.basename(ruta))


def main():
    os.makedirs(SALIDA, exist_ok=True)
    R = lambda n: os.path.join(SALIDA, n)
    with Banco() as b:
        print("barbería (marca oscura, Elegir con quién, Turbo)")
        p = abrir(b, barberia())
        # 1) ¿Cómo te pagó? al marcar «Lista» (con el botón de cobro)
        p.evaluate("()=>{var j=Object.assign({},JOBS.find(x=>x._id==='B6'),{st:'Lista'});delete j.pays;paySheet(j,true)}")
        hoja(p, R("01-barberia-como-te-pago-con-cobro.png"))
        # 2) el mensaje de cobro tal como llega
        msg = p.evaluate("()=>{var j=Object.assign({},JOBS.find(x=>x._id==='B6'),{st:'Lista'});delete j.pays;return cobroMsg({cli:j.cli,tel:j.tel,due:10500,jobs:[j],paid:0})}")
        p.evaluate("()=>closeSheet(true)")
        p.set_viewport_size({"width": 390, "height": 844})
        # 5) Agenda con «Te deben»
        p.evaluate("()=>{go('agenda');window.scrollTo(0,0)}")
        pantalla(p, R("05-barberia-agenda-te-deben.png"), 390, 844, completa=False)
        # 6) hoja «Te deben»
        p.evaluate("()=>document.getElementById('hDebe').click()")
        hoja(p, R("06-barberia-hoja-te-deben.png"))
        p.evaluate("()=>closeSheet(true)")
        # 7) cierre de caja con «Por barbero»
        p.set_viewport_size({"width": 390, "height": 844})
        p.evaluate("()=>cierreSheet(ymd(new Date()))")
        hoja(p, R("07-barberia-cierre-por-barbero.png"))
        cierre = p.evaluate("()=>decodeURIComponent((document.querySelector('#shC a.btn.wa').getAttribute('href').split('text=')[1]||''))")
        p.evaluate("()=>closeSheet(true)")
        # 3) hoja del recibo (cita pagada) y 4b) la imagen con marca oscura
        p.set_viewport_size({"width": 390, "height": 844})
        p.evaluate("()=>paySheet(JOBS.find(x=>x._id==='B2'))")
        hoja(p, R("03a-barberia-pagos-de-la-cita-pagada.png"))
        p.evaluate("()=>document.getElementById('pyRI').click()")
        p.wait_for_function("()=>!!document.getElementById('rcI')", timeout=8000)
        hoja(p, R("03b-barberia-hoja-del-recibo.png"))
        imagen(p, "reciboVista(JOBS.find(x=>x._id==='B2'))", R("04b-imagen-recibo-marca-oscura.png"))
        recibo = p.evaluate("()=>reciboTxt(JOBS.find(x=>x._id==='B2'))")
        # extra: nombres larguísimos y monto de 8 cifras
        imagen(p, """Object.assign(reciboVista(JOBS.find(x=>x._id==='B2')),{neg:'Barbería y Estética Masculina El Legado de Don Fernando Rodríguez',cli:'María Fernanda de los Ángeles Rodríguez Solano',
          items:[{n:'Restauración completa de pintura con corrección de dos etapas y sellado cerámico de nueve años',p:'₡12 500 000'},{n:'Supercalifragilísticoespialidosoextraordinariamentelargo',p:'₡99 999'}],tot:'₡12 599 999',pagos:[['SINPE Móvil','₡12 599 999']]})""",
               R("04c-imagen-recibo-nombres-largos.png"))
        p.context.close()
        burbuja(b, msg, "Andrés Quesada", "Así le llega al cliente (lo mandás vos desde tu WhatsApp)", R("02a-mensaje-de-cobro-con-sinpe.png"))
        burbuja(b, recibo, "Daniel Vargas Chaves", "Recibo en texto (un toque)", R("02c-recibo-en-texto.png"))
        burbuja(b, cierre, "Cierre de caja", "El cierre que compartís por WhatsApp", R("07b-texto-del-cierre-por-barbero.png"))

        print("detailing (marca clara, sin SINPE guardado)")
        p = abrir(b, detailing())
        p.evaluate("()=>{var j=JOBS.find(x=>x._id==='D2');paySheet(j)}")
        hoja(p, R("01b-detailing-pagos-con-saldo-sin-sinpe.png"))
        msg2 = p.evaluate("()=>cobroMsg(debts().find(x=>x.cli==='Carlos Méndez'))")
        p.evaluate("()=>closeSheet(true)")
        imagen(p, "reciboVista(JOBS.find(x=>x._id==='D1'))", R("04a-imagen-recibo-claro.png"))
        p.set_viewport_size({"width": 390, "height": 844})
        p.evaluate("()=>paySheet(JOBS.find(x=>x._id==='D1'))")
        p.evaluate("()=>document.getElementById('pyRI').click()")
        p.wait_for_function("()=>!!document.getElementById('rcI')", timeout=8000)
        hoja(p, R("03c-detailing-hoja-del-recibo.png"))
        p.evaluate("()=>closeSheet(true)")
        # compu: agenda con «Te deben» y la hoja abierta
        p.evaluate("()=>{go('agenda')}")
        pantalla(p, R("08-compu-detailing-agenda-te-deben.png"), 1280, 860, completa=False)
        p.evaluate("()=>document.getElementById('hDebe').click()")
        p.wait_for_timeout(700)
        pantalla(p, R("09-compu-detailing-hoja-te-deben.png"), 1280, 860, completa=False)
        p.context.close()
        burbuja(b, msg2, "Carlos Méndez", "Sin SINPE guardado: texto neutro", R("02b-mensaje-de-cobro-sin-sinpe.png"))

        print("temas premium (Laca y Perla)")
        for tema, n in (("laca", "10"), ("perla", "11")):
            p = abrir(b, barberia(), tema=tema)
            p.evaluate("()=>{go('agenda');window.scrollTo(0,0)}")
            pantalla(p, R("%s-%s-agenda-te-deben.png" % (n, tema)), 390, 844, completa=False)
            p.evaluate("()=>document.getElementById('hDebe').click()")
            hoja(p, R("%s-%s-hoja-te-deben.png" % (n, tema)))
            p.evaluate("()=>closeSheet(true)")
            p.set_viewport_size({"width": 390, "height": 844})
            p.evaluate("()=>{var j=Object.assign({},JOBS.find(x=>x._id==='B6'),{st:'Lista'});delete j.pays;paySheet(j,true)}")
            hoja(p, R("%s-%s-como-te-pago.png" % (n, tema)))
            p.context.close()
    print("listo:", SALIDA)


if __name__ == "__main__":
    main()
