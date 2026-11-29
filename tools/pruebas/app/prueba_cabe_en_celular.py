"""Textos que tienen que caber con la letra del estilo iPhone (17 px) en celulares angostos (360 y 390 px) y en la compu.
- Nueva cita: la hora elegida («10:30 am · ocupado») se lee completa (antes se cortaba en «10:30 am · ocu»)."""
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
        p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click();document.getElementById('fab').click()}"); p.wait_for_timeout(700)
        # la hora más larga que puede salir: «10:30 am · ocupado»
        p.evaluate("()=>{var h=document.getElementById('jH'),o=[].find.call(h.options,o=>o.value==='10:30')||h.options[h.options.length-1];o.text=o.text.replace(/ · ocupado$/,'')+' · ocupado';h.value=o.value}")
        w, libre, t = p.evaluate(CABE_HORA)
        b.ok("[%d px] Nueva cita: «%s» se lee completo en Hora" % (ancho, t), w <= libre, "texto %d px, espacio %d px" % (w, libre))
        b.ok("[%d px] Nueva cita: el campo de Día sigue completo" % ancho, p.evaluate("()=>document.getElementById('jD').getBoundingClientRect().width>=150"))
        b.ok("[%d px] sin errores de JS" % ancho, not p.errs, p.errs)
