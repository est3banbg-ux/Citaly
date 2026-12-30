"""El cambio de plan y la entrada con cita no arrastran acciones ya iniciadas."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from comun import base
from comun.base import Banco,negocio
datos,u=negocio(name='Uno')
datos['biz/U1/jobs/c1']=dict(id='c1',cli='Persona uno',date='2026-12-30',time='10:00',
    tel='',items=['Corte'],total=4200,st='Confirmada',dur=30,at=1)
datos['biz/U1/jobs/c2']=dict(datos['biz/U1/jobs/c1'],id='c2',st='Por confirmar')
base.FALSO+="""
;(()=>{
 const db=firebase.firestore(), doc=db.doc;
 db.doc=function(ruta){
   const d=doc.call(this,ruta);
   if(ruta==='biz/U2'){
     d.get=()=>new Promise(cb=>{window.liberar=()=>cb({exists:true})})
   }
   return d
 }
})();"""
def abrir(sencilla='1',quien=u,extra=''):
    p=b.abrir('/app/?entrada=1&sencilla='+sencilla+extra,datos,quien,ancho=390,
           alto=844,sin_sw=True,reducir=True,espera=520)
    p.set_default_timeout(4200)
    if quien==u:p.wait_for_function("()=>!!jNow('c1')&&$('main').classList.contains('on')")
    return p
def cambio(p,activo):
    p.evaluate("valor=>db.doc('subs/U1').update({status:valor})",'active' if activo else 'suspended')
    p.wait_for_selector('#main.on' if activo else '#pay.on')
def libre(p):
    return not p.is_visible('#sh.on') and not p.errs
with Banco() as b:
    for sencilla in ['0','1']:
        p=abrir(sencilla)
        p.evaluate("()=>{openJob(jNow('c1'));$('jPy').click()}")
        cambio(p,False)
        p.wait_for_timeout(470)
        b.ok('Suspensión durante Cobrar · sin hoja, sencilla '+sencilla,libre(p),p.errs)
        cambio(p,True)
        p.evaluate("()=>{openJob(jNow('c1'));$('jPy').click()}")
        p.wait_for_timeout(470)
        b.ok('Renovado · un toque nuevo sí abre el cobro '+sencilla,p.is_visible('#sh.on') and (p.is_visible('#snH [data-a=pagar]') if sencilla=='1' else 'Pagos de la cita' in p.inner_text('#shC')) and not p.errs,p.errs)
        p.context.close()
        p=abrir(sencilla)
        p.evaluate("""()=>{const j=jNow('c1');pagoToast(j);window.aviso=$('tRc');window.ejecutar=aviso.onclick}""")
        cambio(p,False)
        b.ok('Suspensión · retira recibo '+sencilla,not p.is_visible('#tRc') and not p.is_visible('#toast.on'))
        p.evaluate("()=>ejecutar.call(aviso)")
        p.wait_for_timeout(250)
        b.ok('Recibo pendiente no vuelve a abrir la hoja '+sencilla,libre(p),p.errs)
        p.context.close()
    p=abrir()
    p.evaluate("()=>{whenFree(()=>askFijo(jNow('c1')));confJob(jNow('c2'))}")
    cambio(p,False)
    cambio(p,True)
    p.wait_for_timeout(670)
    b.ok('Suspensión y renovación inmediatas · sin frecuencia pendiente',libre(p),p.errs)
    b.ok('No confirma una cita pendiente tras perder acceso',p.evaluate("()=>jNow('c2').st==='Por confirmar'"))
    p.context.close()
    p=abrir(quien={'uid':'U2','email':'dos@example.invalid'},extra='&cita=c1')
    p.wait_for_function("()=>typeof liberar==='function'")
    p.evaluate("()=>auth.signInWithEmailAndPassword('uno@example.invalid','simulado')")
    p.wait_for_selector('#main.on')
    p.evaluate("()=>liberar()")
    p.wait_for_timeout(480)
    b.ok('Cambio con negocio todavía sin resolver · otra cuenta no hereda cita',libre(p) and 'cita=' not in p.url and
         p.evaluate("()=>BID==='U1'&&!!jNow('c1')"),p.errs)
    p.context.close()
