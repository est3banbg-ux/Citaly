"""Acceso, alta y cambio de identidad. Datos de prueba en memoria."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from comun import base
from comun.base import Banco,negocio
datos,u=negocio(name="Muestra")
datos['biz/U1/jobs/muestra']=dict(id="muestra",date="2026-12-30",time="12:00",cli="Cliente inicial",
    tel="",items=["Corte"],total=4000,st="Confirmada",dur=30,at=1)
base.FALSO+="""
;(()=>{
 const db=firebase.firestore(), doc=db.doc;
 db.doc=function(ruta){
   const d=doc.call(this,ruta);
   if((window.demora==='negocio'&&ruta==='biz/U1')||(window.demora==='plan'&&ruta.startsWith('subs/'))){
     const escuchar=d.onSnapshot;
     d.onSnapshot=(cb,err)=>escuchar.call(d,s=>{window.seguir=()=>cb(s)},err)
   }
   return d
 }
})();"""
ruta="/app/?entrada=1&sencilla=1"
def abrir(caso='',quien=u,extra='',prueba=datos,url=ruta):
    p=b.abrir(url+extra,prueba,quien,ancho=390,alto=844,sin_sw=True,reducir=True,
              antes="window.demora='"+caso+"';",espera=650)
    p.set_default_timeout(3000)
    return p
def limpio(p):
    return p.evaluate("""()=>['aP','aE','suK','suE','suW','suP','suN'].every(k=>!document.getElementById(k).value)
     && ['suK','aP'].every(k=>document.getElementById(k).type==='password' &&
     (!document.getElementById('entOjo-'+k)||document.getElementById('entOjo-'+k).getAttribute('aria-pressed')==='false'))""")
def ficha(p,n):
    return p.is_visible('#jC') and p.input_value('#jC')==n
def salir(p):
    p.evaluate("()=>auth.signOut()")
    p.wait_for_timeout(350)

with Banco() as b:
    lenta=abrir('plan',None,'&nuevo=1',{})
    lenta.evaluate("""()=>{
      document.querySelector('#suT [data-k="barberia"]').click();
      for(const [k,v] of Object.entries({suN:'Ejemplo local',suP:'Persona ficticia',suW:'88880000',
         suE:'hola@example.invalid',suK:'ficticia',suC:'CR'}))document.getElementById(k).value=v;
      document.getElementById('entOjo-suK').click();
      document.getElementById('suGo').click()
    }""")
    lenta.wait_for_function("()=>typeof window.seguir==='function'",timeout=4400)
    for ojo in [True,False]:
        p=abrir(quien=None,url=ruta if ojo else '/app/?entrada=0&sencilla=0')
        p.fill('#aE','acceso@example.invalid')
        p.fill('#aP','algo-ficticio')
        if ojo:p.click('#entOjo-aP')
        p.click('#aGo')
        p.wait_for_selector('#main.on')
        b.ok("Acceso · contraseña retirada tras entrar, ojo "+str(ojo),p.input_value('#aP')=='')
        salir(p)
        b.ok("Al salir no se revelan ni reenvían datos, ojo "+str(ojo),limpio(p) and p.is_visible('#aGo') and not p.errs,p.errs)
        p.context.close()

    p=abrir(quien={'uid':'OTRA','displayName':'Titular ficticio','email':'ejemplo@example.invalid'},extra='&nuevo=1',prueba={})
    p.fill('#suP','Persona ficticia')
    p.fill('#suN','Marca de prueba')
    p.fill('#suW','88880000')
    p.click('#suOut')
    p.wait_for_timeout(280)
    b.ok('Usar otro correo limpia la identidad anterior y vuelve al inicio',limpio(p) and p.is_visible('#suE')
         and p.evaluate("()=>!document.querySelector('#suEm').textContent && !document.querySelector('#suWa').hasAttribute('href')") and not p.errs,p.errs)
    p.context.close()
    p=abrir(quien=None)
    p.fill('#aE','editar@example.invalid')
    p.fill('#aP','provisional')
    salir(p)
    b.ok('Evento anónimo sin sesión anterior respeta lo escrito',p.input_value('#aE')=='editar@example.invalid' and p.input_value('#aP')=='provisional')
    p.context.close()

    for caso in ['negocio','plan']:
        p=abrir(caso,extra='&cita=muestra')
        b.ok(caso+' pendiente · no consume enlace ni abre ficha',not p.is_visible('#sh.on') and 'cita=muestra' in p.url and not p.errs,p.errs)
        p.evaluate("()=>db.doc('biz/U1/jobs/muestra').update({cli:'Cliente actualizado'})")
        p.wait_for_timeout(100)
        p.evaluate("()=>seguir()")
        p.wait_for_timeout(650)
        b.ok(caso+' validado · abre versión actual y conserva otros parámetros',ficha(p,'Cliente actualizado') and
             'cita=' not in p.url and 'entrada=1' in p.url and 'sencilla=1' in p.url and not p.errs,p.errs)
        p.context.close()

    denegado=dict(datos);denegado['subs/U1']={'status':'suspended','until':{'__ts':1}}
    p=abrir(extra='&cita=muestra',prueba=denegado)
    b.ok('Plan suspendido · ninguna ficha sobre el pago',p.is_visible('#pay') and not p.is_visible('#sh.on') and not p.errs,p.errs)
    p.context.close()
    p=abrir(extra='&cita=muestra')
    b.ok('Plan válido · abre el detalle esperado',ficha(p,'Cliente inicial'))
    p.evaluate("()=>db.doc('subs/U1').update({status:'suspended'})")
    p.wait_for_timeout(460)
    b.ok('Al perder acceso retira la ficha y su contenido',p.is_visible('#pay') and not p.is_visible('#sh.on') and p.locator('#jC').count()==0 and not p.errs,p.errs)
    p.context.close()

    lenta.wait_for_timeout(1500)
    b.ok('Alta guardada · muestra recuperación si el plan tarda',lenta.is_visible('#accesoAviso button') and not lenta.is_visible('#pay') and not lenta.is_visible('#main'),lenta.errs)
    lenta.evaluate("()=>seguir()")
    lenta.wait_for_timeout(520)
    b.ok('Alta · respuesta tardía termina una vez sin contraseña',lenta.is_visible('#main.on') and not lenta.is_visible('#accesoAviso')
         and lenta.evaluate("()=>!document.querySelector('#suK').value && __AUTH.filter(x=>x[0]==='alta').length===1") and not lenta.errs,lenta.errs)
    salir(lenta)
    b.ok('Alta · al salir quedan campos limpios y botón utilizable',limpio(lenta) and not lenta.is_disabled('#suGo') and not lenta.errs,lenta.errs)
    lenta.context.close()
