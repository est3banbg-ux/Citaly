"""Cobros, paso 1 (9 dic 2026) · recibo para el cliente (texto por WhatsApp e imagen hecha en el teléfono).

- Recibo en texto (reciboTxt): negocio, fecha, cliente, servicios con su precio (solo si cuadran con el subtotal), descuento y
  domicilio, total, cómo pagó, «Pagado completo», gracias y, si hay link de reseñas (B.rev), la línea de la reseña. Sin B.rev, nada
  de reseña. Tipo «salud»: el texto (que va directo al paciente) sí lleva el servicio; la IMAGEN no (solo «Servicio»).
- Hoja de una cita pagada («Pagos de la cita»): «Enviar recibo por WhatsApp» es un enlace al cliente (un toque); al tocarlo con
  B.rev se marca rv (la misma marca de «Pedir reseña») y después ya no sale la hoja «¿Le pides la reseña?».
- Imagen: app/recibo.js NO se baja al abrir la app (regla 18), solo al abrir el recibo. La imagen sale (PNG de 1080 px de ancho y
  alto razonable, no vacía); con nombres larguísimos y montos de 8 cifras ningún texto se sale de la tarjeta; marca oscura =
  fondo oscuro; logo que no carga = igual sale. «Compartir imagen» comparte un archivo PNG; sin poder compartir, lo descarga.
- Nada se guarda: ninguna escritura nueva fuera de rv/pays, nada en pub/.
"""
import json, os, re, sys
from urllib.parse import unquote
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, abrir_app, html_mal, esperar
from cobros_ayuda import VIGIA_COBROS, negocio_cobros, cita, HOY, dia

REV = "https://g.page/r/legado/review"
# Anota cada fillText del recibo con su caja (según la alineación) para revisar que nada se salga de la tarjeta (56…1024 px)
MIDE = r"""async (v)=>{var X=await reciboJs();var o=CanvasRenderingContext2D.prototype.fillText,L=[];
  CanvasRenderingContext2D.prototype.fillText=function(t,x,y){if(this.canvas.width===1080&&this.canvas.height>10){var w=this.measureText(t).width,a=this.textAlign,
    x0=a==="center"?x-w/2:a==="right"||a==="end"?x-w:x;L.push({t:String(t),x0:Math.round(x0),x1:Math.round(x0+w)})}return o.apply(this,arguments)};
  try{var cv=await X.dibujar(v)}finally{CanvasRenderingContext2D.prototype.fillText=o}
  var b=await X.blob(v);var px=cv.getContext('2d').getImageData(8,8,1,1).data;
  return {w:cv.width,h:cv.height,size:b.size,type:b.type,L:L,px:[px[0],px[1],px[2]]}}"""


def largo(p):
    return p.evaluate("""()=>Object.assign(reciboVista(JOBS.find(x=>x._id==='R1')),{neg:'Barbería y Estética Masculina El Legado de Don Fernando Rodríguez Solano',
      cli:'María Fernanda de los Ángeles Rodríguez Solano Villalobos',items:[{n:'Restauración completa de pintura con corrección de dos etapas y sellado cerámico de nueve años',p:'₡12 500 000'},
      {n:'Supercalifragilísticoespialidosoextraordinariamentelargoquenocabe',p:'₡99 999'}],tot:'₡12 599 999',pagos:[['SINPE Móvil','₡12 599 999']]})""")


with Banco() as b:
    d, u = negocio_cobros("barberia", rev=REV, logo="https://no-existe.ejemplo/logo.png", noAskFijo=True)  # sin «¿Cada cuánto vuelve?»: la reseña sale enseguida
    d.update(cita("R1", "Ana Pérez", "88881111", HOY, [("Corte", 8000), ("Barba", 4000)], pays=[{"m": "SINPE", "a": 8000, "at": 1}, {"m": "Efectivo", "a": 4000, "at": 2}]))
    d.update(cita("R2", "Luis Mora", "87772222", HOY, [("Corte", 8000), ("Barba", 4000)], disc=1000, fee=2000, pays=[{"m": "Tarjeta", "a": 13000, "at": 1}], time="10:00"))
    d.update(cita("R3", "Pedro Precio Cambiado", "86663333", HOY, [("Corte", 8000)], sub=9500, total=9500, pays=[{"m": "Efectivo", "a": 9500, "at": 1}], time="11:00"))
    d.update(cita("R4", "Sin Teléfono", "", HOY, [("Corte", 8000)], pays=[{"m": "Efectivo", "a": 8000, "at": 1}], time="12:00"))
    d.update(cita("R5", "Marta Reseña", "85554444", HOY, [("Corte", 8000)], st="Confirmada", time="13:00"))
    d.update(cita("R6", "Control Reseña", "84445555", HOY, [("Corte", 8000)], st="Confirmada", time="14:00"))
    p = abrir_app(b, d, u, "arranque", antes=VIGIA_COBROS)
    b.ok("Al abrir la app NO se baja recibo.js (regla 18)", p.evaluate("()=>!window.RECIBO&&![...document.scripts].some(s=>/recibo\\.js/.test(s.src))"))

    # ---------- texto ----------
    t1 = p.evaluate("()=>reciboTxt(JOBS.find(x=>x._id==='R1'))")
    b.ok("Texto: negocio, fecha, cliente, servicios con precio y total", "*Recibo · Barbería El Legado*" in t1 and re.search(r"\d{4}", t1) and "Cliente: Ana Pérez" in t1
         and re.search(r"Corte: ₡8\D000", t1) and re.search(r"Barba: ₡4\D000", t1) and re.search(r"\*Total: ₡12\D000\*", t1), t1)
    b.ok("Texto: cómo pagó (dos formas) y «Pagado completo»", re.search(r"Pagado con SINPE Móvil: ₡8\D000", t1) and re.search(r"Pagado en efectivo: ₡4\D000", t1) and "✅ Pagado completo" in t1, t1)
    b.ok("Texto: con B.rev pide la reseña con el link", "reseña en Google" in t1 and REV in t1 and "¡Muchas gracias por tu confianza, Ana!" in t1, t1)
    t2 = p.evaluate("()=>reciboTxt(JOBS.find(x=>x._id==='R2'))")
    b.ok("Texto: con descuento y domicilio, subtotal / descuento / domicilio / total cuadran", re.search(r"Subtotal: ₡12\D000", t2) and re.search(r"Descuento: −₡1\D000", t2) and re.search(r"Domicilio: ₡2\D000", t2) and re.search(r"\*Total: ₡13\D000\*", t2), t2)
    t3 = p.evaluate("()=>reciboTxt(JOBS.find(x=>x._id==='R3'))")
    b.ok("Texto: si el precio de la cita no cuadra con los servicios, no inventa precios por servicio", "\nCorte\n" in t3 and re.search(r"\*Total: ₡9\D500\*", t3) and "Corte: ₡" not in t3, t3)
    b.ok("Texto: sin undefined/NaN/null", not re.search(r"undefined|NaN|null", t1 + t2 + t3), "")

    # ---------- hoja de una cita pagada: recibo en un toque, y rv ----------
    p.evaluate("()=>paySheet(JOBS.find(x=>x._id==='R1'))"); p.wait_for_timeout(300)
    a = p.evaluate("()=>{var a=document.getElementById('pyRW');return a&&{tag:a.tagName,h:a.getAttribute('href'),t:a.target}}")
    b.ok("«Pagos de la cita» pagada: «Enviar recibo por WhatsApp» es un enlace al cliente con el recibo", a and a["tag"] == "A" and "phone=50688881111" in a["h"] and "Recibo" in unquote(a["h"]), a)
    p.evaluate("()=>document.getElementById('pyRW').click()"); p.wait_for_timeout(500)
    b.ok("Tocar el recibo con B.rev: marca rv:1 en la cita (sin claves nuevas)", p.evaluate("()=>window.__DB['biz/U1/jobs/R1'].rv") == 1 and p.evaluate("()=>window.__CONF") == 0)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)
    # control: se marca Lista, se cobra completa y NO se manda el recibo → sí pregunta la reseña (como siempre)
    p.evaluate("()=>{SEL=ymd(new Date());go('agenda');renderAg();var s=document.querySelector('#dayList [data-st=\"R6\"]');s.value='Lista';s.dispatchEvent(new Event('change'))}")
    esperar(p, "()=>!!document.getElementById('pyG')", 4000)
    p.evaluate("()=>{document.getElementById('pyA').value='8000';document.getElementById('pyG').click()}"); p.wait_for_timeout(700)
    # la hoja se cerró sola (ajuste del 9 dic): no se toca nada más
    b.ok("Control: sin mandar el recibo, después sí sale «¿Le pides la reseña?»", esperar(p, "()=>!!document.getElementById('rvGo')", 6000))
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(400)
    # cita que se marca Lista desde la agenda, se cobra completa y se manda el recibo: ya no pregunta la reseña
    p.evaluate("()=>{SEL=ymd(new Date());go('agenda');renderAg();var s=document.querySelector('#dayList [data-st=\"R5\"]');s.value='Lista';s.dispatchEvent(new Event('change'))}")
    esperar(p, "()=>!!document.getElementById('pyG')", 4000)
    p.evaluate("()=>document.getElementById('pyA').value='8000'")
    # se toca «🧾 Enviar recibo» del aviso apenas sale (la hoja de cobro ya se cerró sola)
    p.evaluate("()=>{window.__RVVISTO=0;new MutationObserver(function(){if(document.getElementById('rvGo'))window.__RVVISTO=1}).observe(document.body,{childList:true,subtree:true});document.getElementById('pyG').click()}")
    esperar(p, "()=>!!document.querySelector('#toast.on a.ub')", 3000)
    p.evaluate("()=>document.querySelector('#toast a.ub').click()")
    salio = esperar(p, "()=>!!document.getElementById('rvGo')", 5000)
    b.ok("Con el recibo ya enviado desde el aviso (lleva la reseña) no sale «¿Le pides la reseña?»", not salio and not p.evaluate("()=>window.__RVVISTO") and p.evaluate("()=>window.__DB['biz/U1/jobs/R5'].rv") == 1)
    p.evaluate("()=>closeSheet(true)"); p.wait_for_timeout(300)
    p.evaluate("()=>paySheet(JOBS.find(x=>x._id==='R4'))"); p.wait_for_timeout(300)
    b.ok("Pagada sin teléfono: «Copiar el recibo» (botón, no enlace)", p.evaluate("()=>!document.getElementById('pyRW')&&document.getElementById('pyRC').tagName==='BUTTON'"))
    p.evaluate("()=>document.getElementById('pyRC').click()"); p.wait_for_timeout(300)
    b.ok("Copiar el recibo: copia el texto", "*Recibo · Barbería El Legado*" in p.evaluate("()=>window.__COPIA.slice(-1)[0]||''"))

    # ---------- imagen ----------
    p.evaluate("()=>document.getElementById('pyRI').click()")
    listo = esperar(p, "()=>!!document.getElementById('rcI')&&document.getElementById('rcI').naturalWidth>0", 8000)
    im = p.evaluate("()=>{var i=document.getElementById('rcI');return i&&{w:i.naturalWidth,h:i.naturalHeight,btn:document.getElementById('rcS').textContent,dis:document.getElementById('rcS').disabled}}")
    b.ok("Recibo en imagen: se baja recibo.js al pedirlo y sale la vista previa (1080 px)", listo and im["w"] == 1080 and 1000 < im["h"] < 3000 and not im["dis"], im)
    b.ok("Logo que no carga (otro sitio): la imagen igual sale (con la inicial)", listo)
    b.ok("Sin poder compartir archivos: el botón dice «Descargar imagen»", "Descargar imagen" in (im or {}).get("btn", ""), im)
    p.evaluate("()=>document.getElementById('rcS').click()"); p.wait_for_timeout(300)
    ds = p.evaluate("()=>window.__DESC")
    b.ok("Descargar: baja un PNG con nombre del negocio y la fecha", ds and ds[-1]["n"] == "recibo-prueba-%s.png" % HOY and ds[-1]["h"].startswith("blob:"), ds)
    p.evaluate("()=>{window.__PUEDE_COMPARTIR=true;document.getElementById('rcB').click()}"); p.wait_for_timeout(300)
    b.ok("«Volver» regresa a «Pagos de la cita»", p.evaluate("()=>!!document.getElementById('pyRI')"))
    p.evaluate("()=>document.getElementById('pyRI').click()")
    esperar(p, "()=>!!document.getElementById('rcI')&&!document.getElementById('rcS').disabled", 8000)
    b.ok("Con compartir disponible: el botón dice «Compartir imagen»", "Compartir imagen" in p.evaluate("()=>document.getElementById('rcS').textContent"))
    p.evaluate("()=>document.getElementById('rcS').click()"); p.wait_for_timeout(300)
    sh = p.evaluate("()=>window.__SHARE")
    b.ok("Compartir: manda UN archivo PNG no vacío", sh and len(sh[-1]) == 1 and sh[-1][0]["t"] == "image/png" and sh[-1][0]["s"] > 10000, sh)

    # nombres larguísimos y montos de 8 cifras: nada se sale de la tarjeta
    r = p.evaluate(MIDE, largo(p))
    fuera = [x for x in r["L"] if x["x0"] < 56 or x["x1"] > 1024]
    b.ok("Imagen con nombres larguísimos y ₡12 599 999: PNG no vacío de 1080 px", r["w"] == 1080 and r["type"] == "image/png" and r["size"] > 10000 and r["h"] < 3000, {k: r[k] for k in ("w", "h", "size")})
    b.ok("Imagen con nombres larguísimos: ningún texto se sale de la tarjeta", not fuera, fuera[:3])
    b.ok("Imagen: el nombre del negocio se corta en 2 renglones con «…» y el total sale entero", any(x["t"].endswith("…") for x in r["L"]) and any(x["t"] == "₡12 599 999" for x in r["L"]), [x["t"] for x in r["L"]][:6])
    b.ok("Imagen: sin emojis (se dibujan con líneas)", not [x for x in r["L"] if re.search(r"[\U0001F300-\U0001FAFF☀-➿]", x["t"])], [x["t"] for x in r["L"]])
    r2 = p.evaluate(MIDE, p.evaluate("()=>Object.assign(reciboVista(JOBS.find(x=>x._id==='R1')),{neg:'💈 Barbería El Legado ✂️',cli:'Ana ⭐ Pérez',items:[{n:'Corte 🔥',p:'₡8 000'}]})"))
    b.ok("Imagen: los emojis que traiga un nombre no se dibujan (en algunos teléfonos salen como cuadritos)", not [x for x in r2["L"] if re.search(r"[\U0001F300-\U0001FAFF☀-➿]", x["t"])]
         and any(x["t"] == "Barbería El Legado" for x in r2["L"]) and any(x["t"] == "Corte" for x in r2["L"]), [x["t"] for x in r2["L"]])
    claro = p.evaluate(MIDE, p.evaluate("()=>reciboVista(JOBS.find(x=>x._id==='R2'))"))
    b.ok("Imagen con descuento y domicilio: Subtotal, Descuento y Domicilio", all(any(x["t"] == k for x in claro["L"]) for k in ("Subtotal", "Descuento", "Domicilio")), [x["t"] for x in claro["L"]])
    b.ok("Marca clara: fondo claro", min(claro["px"]) > 200, claro["px"])
    oscuro = p.evaluate(MIDE, p.evaluate("()=>Object.assign(reciboVista(JOBS.find(x=>x._id==='R2')),{acc:'#d4af37',bg:'#0f0f10',pm:'dark'})"))
    b.ok("Marca oscura: fondo oscuro", max(oscuro["px"]) < 40, oscuro["px"])
    ws = [w for w in b.escrituras(p) if not (w[1].startswith("biz/U1/jobs/") or w[1] in ("biz/U1",) or w[1].startswith("est/") or w[1].startswith("pub/prueba"))]
    pubr = [w for w in b.escrituras(p, "pub/") if w[2] and re.search(r"Recibo|recibo", json.dumps(w[2], ensure_ascii=False))]
    b.ok("El recibo no se guarda en ningún lado (nada nuevo en Firestore, nada en pub/)", not pubr and not [w for w in ws if "recibo" in json.dumps(w, ensure_ascii=False).lower()], (pubr[:1], ws[:2]))
    b.ok("Recibo: sin errores ni HTML desbalanceado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:2]])
    p.context.close()

    # ---------- salud: la imagen no dice el servicio ----------
    d, u = negocio_cobros("salud")
    d.update(cita("S1", "Paciente Uno", "88880000", HOY, [("Terapia de pareja", 30000)], pays=[{"m": "SINPE", "a": 30000, "at": 1}]))
    p = abrir_app(b, d, u, "turbo", antes=VIGIA_COBROS)
    v = p.evaluate("()=>reciboVista(JOBS.find(x=>x._id==='S1'))")
    r = p.evaluate(MIDE, v)
    b.ok("Salud: la imagen dice «Servicio» y no el nombre del servicio", [i["n"] for i in v["items"]] == ["Servicio"] and not [x for x in r["L"] if "Terapia" in x["t"]], (v["items"], [x["t"] for x in r["L"]]))
    ts = p.evaluate("()=>reciboTxt(JOBS.find(x=>x._id==='S1'))")
    b.ok("Salud: el texto al paciente sí lleva su servicio y no pide reseña (sin B.rev)", "Terapia de pareja" in ts and "reseña" not in ts, ts)
    b.ok("Salud: sin errores", not p.errs, p.errs[:2])
