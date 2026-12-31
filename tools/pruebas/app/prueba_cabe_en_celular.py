"""Textos que tienen que caber con la letra del estilo iPhone (17 px) en celulares angostos (360 y 390 px) y en la compu.
- Nueva cita: la hora elegida («10:30 am · ocupado») se lee completa (antes se cortaba en «10:30 am · ocu»).
- Nombre del negocio arriba: UN solo renglón; la letra baja de 34 px hasta 22 px y si no cabe, «…»; nunca se monta en
  los botones de arriba ni ensancha la pantalla; el nombre completo queda en el texto y en title."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app

# ancho del texto elegido (con la letra real del select) vs. el espacio que le deja el select (sin relleno ni flechita)
CABE_HORA = """()=>{var h=document.getElementById('jH'),c=getComputedStyle(h),x=document.createElement('canvas').getContext('2d');
  x.font=c.fontWeight+' '+c.fontSize+' '+c.fontFamily;var t=h.options[h.selectedIndex].text,w=x.measureText(t).width;
  var libre=h.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight)-22;return [Math.round(w),Math.round(libre),t]}"""

with Banco() as b:
    datos, usuario = negocio()
    for ancho in (360, 390, 1280):
        p = abrir_app(b, datos, usuario, "nitro", ancho=ancho)
        p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click()}")
        if ancho < 1024:
            p.locator("#snCab .sn-fe").wait_for(state="visible")
            b.ok("[%d px] la fecha y los botones de la cabecera sencilla caben" % ancho,
                 p.evaluate("""()=>{const f=document.querySelector('#snCab .sn-fe b');
                   return f.textContent.trim().length>0 && f.scrollWidth<=f.clientWidth+1 &&
                     [...document.querySelectorAll('#snCab button')].every(x=>x.getBoundingClientRect().right<=innerWidth+1)}"""))
        p.locator('#snPx [data-a="agendar"]' if ancho < 1024 else '#fab').click(timeout=4000)
        p.wait_for_timeout(700)
        # la hora más larga que puede salir: «10:30 am · ocupado»
        p.evaluate("()=>{var h=document.getElementById('jH'),o=[].find.call(h.options,o=>o.value==='10:30')||h.options[h.options.length-1];o.text=o.text.replace(/ · ocupado$/,'')+' · ocupado';h.value=o.value}")
        w, libre, t = p.evaluate(CABE_HORA)
        b.ok("[%d px] Nueva cita: «%s» se lee completo en Hora" % (ancho, t), w <= libre, "texto %d px, espacio %d px" % (w, libre))
        b.ok("[%d px] Nueva cita: el campo de Día sigue completo" % ancho, p.evaluate("()=>document.getElementById('jD').getBoundingClientRect().width>=150"))
        b.ok("[%d px] sin errores de JS" % ancho, not p.errs, p.errs)

    # El título #bn solo se presenta en la cabecera clásica. La sencilla muestra la fecha.
    NOMBRE = """()=>{var h=document.getElementById('bn'),r=h.getBoundingClientRect(),c=getComputedStyle(h),lh=parseFloat(c.lineHeight)||parseFloat(c.fontSize)*1.2,
      bs=[].map.call(document.querySelectorAll('.top .ib'),b=>b.getBoundingClientRect()).filter(x=>x.width>0),
      choca=bs.some(x=>!(x.right<=r.left||x.left>=r.right||x.bottom<=r.top||x.top>=r.bottom));
      return {fs:parseFloat(c.fontSize),renglones:Math.round(r.height/lh),corta:h.scrollWidth>h.clientWidth,elipsis:c.textOverflow==='ellipsis',
        choca:choca,ancho:document.documentElement.scrollWidth<=innerWidth,texto:h.textContent,title:h.title}}"""
    for nombre, caso in (("Taller Prueba", "corto"), ("Detailing y Lavado Profesional Hermanos Rodríguez de Cartago", "largo (60 letras)"),
                         ("Supercalifragilisticoespialidosodetailingcartagoalajuela", "una sola palabra larguísima"), ("Car keyss Detailing Heredia", "mediano")):
        d2, u2 = negocio(name=nombre)
        for ancho in (360, 390, 1280):
            q = abrir_app(b, d2, u2, "nitro", ruta="/app/?sencilla=0", ancho=ancho)
            q.wait_for_timeout(300)
            e = q.evaluate(NOMBRE)
            b.ok("[%d px] nombre %s: un solo renglón, sin montarse en los botones ni ensanchar la pantalla" % (ancho, caso),
                 e["renglones"] == 1 and not e["choca"] and e["ancho"], e)
            b.ok("[%d px] nombre %s: letra entre 22 y 34 px; «…» solo si ni con 22 px cabe" % (ancho, caso),
                 22 <= e["fs"] <= 34 and (not e["corta"] or (e["fs"] == 22 and e["elipsis"])), e)
            b.ok("[%d px] nombre %s: el nombre completo sigue en el texto y en title" % (ancho, caso), e["texto"] == nombre and e["title"] == nombre, e)
            if caso == "corto":
                b.ok("[%d px] nombre corto: se queda en 34 px" % ancho, e["fs"] == 34, e)
            if caso == "mediano" and ancho <= 390:
                b.ok("[%d px] nombre mediano: se achica y cabe entero (sin «…»)" % ancho, e["fs"] < 34 and not e["corta"], e)
    # si cambia el ancho (girar el celular), se vuelve a medir
    d2, u2 = negocio(name="Car keyss Detailing Heredia")
    q = abrir_app(b, d2, u2, "nitro", ruta="/app/?sencilla=0", ancho=360)
    a = q.evaluate(NOMBRE)["fs"]; q.set_viewport_size({"width": 800, "height": 850}); q.wait_for_timeout(300)
    z = q.evaluate(NOMBRE)
    b.ok("Al ensancharse la pantalla el nombre vuelve a crecer", z["fs"] > a and z["renglones"] == 1, (a, z))
    b.ok("Sin errores de JS", not q.errs, q.errs)
