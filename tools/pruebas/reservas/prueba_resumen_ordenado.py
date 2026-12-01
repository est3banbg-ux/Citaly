"""«Revisa tu cita», «¡Listo!» y «Tu cita» más ordenadas (video de Esteban, 30 nov):
- la fecha va en un renglón y debajo la hora completa, de inicio a fin («9:00 am a 10:00 am»), sin partirse en 360 px;
- el teléfono se muestra con espacio (8888 7777) para que un dedazo se note; lo que se GUARDA sigue pegado;
- «¡Listo!»: si al negocio la confirmación le sale sola por WhatsApp (pub.waC), no dice «te confirmamos por ahí mismo»."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import *
from comun.base import Banco

D1 = dia(1)
MIDE = "()=>{var h=document.querySelector('%s .hr');if(!h)return null;var r=h.getBoundingClientRect(),lh=parseFloat(getComputedStyle(h).lineHeight)||r.height;return {t:h.innerText,unRenglon:r.height<lh*1.6,cabe:r.right<=innerWidth}}"


def hasta_resumen(p, tel):
    ir_a_servicios(p); elegir_servicios(p, [0]); siguiente(p, 600)
    elegir_dia_hora(p, D1, "09:00"); siguiente(p)
    llenar_datos(p, "Ana Pérez", tel, ""); siguiente(p)


with Banco() as b:
    for ancho in (360, 400):
        datos, _ = negocio_cr()
        p = b.abrir("/r/?n=prueba", datos, antes=reloj(), ancho=ancho); activar_reglas(p)
        hasta_resumen(p, "8888-7777")
        s = p.evaluate("()=>document.getElementById('sum').innerText")
        m = p.evaluate(MIDE % "#sum")
        b.ok("%d px · Revisa tu cita: hora de inicio a fin en su propio renglón" % ancho, m and m["t"] == "9:00 am a 10:00 am" and m["unRenglon"] and m["cabe"], m)
        b.ok("%d px · Revisa tu cita: teléfono con espacio" % ancho, "8888 7777" in s and "88887777" not in s, s)
        confirmar(p)
        m = p.evaluate(MIDE % "#okS")
        b.ok("%d px · ¡Listo!: fecha y debajo la hora completa" % ancho, p.locator("#ok").is_visible() and m and m["t"] == "9:00 am a 10:00 am" and m["unRenglon"], m)
        j = (list(jobs(p).values()) or [{}])[0]
        b.ok("%d px · lo que se guarda sigue igual (teléfono pegado, 09:00)" % ancho, j.get("tel") == "88887777" and j.get("time") == "09:00", j)
        b.ok("%d px · sin confirmación automática el texto de siempre" % ancho, "te confirmamos por ahí mismo" in p.inner_text("#okWaT"))
        b.ok("%d px · sin errores de JS ni escrituras negadas" % ancho, not p.errs and not negado(p), [p.errs[:2], negado(p)])
        tk = j.get("tk", "")
        p2 = b.abrir("/r/?n=prueba&cita=" + tk, estado(p), antes=reloj(), ancho=ancho)
        m = p2.evaluate(MIDE % "#mcb")
        b.ok("%d px · Tu cita: fecha y debajo la hora completa" % ancho, m and m["t"] == "9:00 am a 10:00 am" and m["unRenglon"] and m["cabe"], m)

    datos, _ = negocio_cr()
    datos["pub/prueba"]["waC"] = True
    p = b.abrir("/r/?n=prueba", datos, antes=reloj()); activar_reglas(p)
    reservar(p, [0], D1, "09:00", nombre="Ana Pérez", tel="88887777")
    t = p.inner_text("#okWaT")
    b.ok("Con confirmación automática: «¡Listo!» avisa del WhatsApp sin asegurarlo y no promete confirmar a mano", "Te debería llegar un WhatsApp" in t and "te confirmamos por ahí mismo" not in t, t)
    b.ok("Con confirmación automática: el botón de avisar sigue siendo el principal (grande y verde)", p.evaluate("()=>{var c=document.getElementById('okWa').classList;return c.contains('big')&&c.contains('wa')}"))
    b.ok("Con confirmación automática: el botón de avisar sigue ahí por si no llega", p.locator("#okWa").is_visible() and "phone=506" in (p.get_attribute("#okWa", "href") or ""))
    b.ok("Con confirmación automática: sin errores de JS", not p.errs, p.errs[:3])
    h = p.evaluate("()=>[fhR('23:00',120),fhR('16:00',600),fhR('09:00',0),fhR('09:00',undefined),fhR('09:00',45),fhR('12:30',90)]")
    b.ok("Horas: pasar de medianoche da «1:00 am», sin duración solo la hora de inicio",
         h == ["11:00 pm a 1:00 am", "4:00 pm a 2:00 am", "9:00 am", "9:00 am", "9:00 am a 9:45 am", "12:30 pm a 2:00 pm"], h)
