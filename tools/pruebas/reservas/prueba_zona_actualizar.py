"""Ubicación y selecciones consecutivas con geolocalización y mapa simulados."""
import sys
from pathlib import Path
fuente=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(fuente/'tools/pruebas/reservas'))
from ayuda import activar_reglas, negocio_cr, reloj, ir_a_servicios, elegir_servicios, siguiente, elegir_dia_hora, dia, jobs
from comun.base import Banco

Z=[dict(n="Provincia de San José",fee=1200),dict(n="Provincia de Heredia",fee=3000,days=[3,5])]
inicial=r"""
window.solicitudesGeo=[];window.respuestasMapa=[];
Object.defineProperty(navigator,"geolocation",{value:{getCurrentPosition(ok,err){solicitudesGeo.push({ok,err})}}});
window.tomarGPS=(num)=>solicitudesGeo.shift().ok({coords:{latitude:9+num/100,longitude:-84,accuracy:10}});
const fetchOriginalGPS=window.fetch;
window.fetch=(url,...args)=>String(url).includes("nominatim.openstreetmap.org/")?
 new Promise(resolve=>respuestasMapa.push((prov,ok=true)=>resolve({ok,json:async()=>({address:{county:prov,province:prov}})}))):
 fetchOriginalGPS(url,...args);
"""
def abrir(b,zonas=Z):
    datos,_=negocio_cr(home=True,zones=zonas)
    p=b.abrir('/r/?n=prueba',datos,antes=reloj()+inicial,sin_sw=True)
    activar_reglas(p);ir_a_servicios(p);elegir_servicios(p,[0]);siguiente(p)
    return p
def gps(p,num):
    p.click('#gps')
    p.evaluate("n=>{tomarGPS(n)}",num)
def mapa(p,i,prov,ok=True):
    p.evaluate("([i,prov,ok])=>respuestasMapa[i](prov,ok)",[i,prov,ok])
def ver(p):
    return p.evaluate("""()=>[S.zone,$('zsel').value,fee(),S.t,S.ll,missing(),$('zok').hidden,$('gpsM').textContent,STEPS[S.step]]""")
def actual(p):
    gps(p,1);mapa(p,0,'Heredia')
    assert ver(p)[:3]==[1,'1',3000]
def vacia(v):
    return v[:4]==[-1,'-1',0,None] and v[5]=='elige tu zona' and v[6]
with Banco(raiz=str(fuente)) as b:
    p=abrir(b);actual(p);siguiente(p,650);elegir_dia_hora(p,dia(1),'10:00');p.click('#bk')
    assert ver(p)[3] is not None
    gps(p,2);v=ver(p)
    b.ok('Actualizar invalida tarifa, hora y selector desde las nuevas coordenadas',vacia(v),v)
    mapa(p,1,'Talamanca');v=ver(p)
    b.ok('Una zona desconocida pide elegir sin heredar tarifa ni hora',vacia(v) and 'Talamanca' in v[7],v)
    siguiente(p);v=ver(p)
    b.ok('No avanza con la tarifa de otra ubicación',v[-1]=='loc' and not jobs(p),v)
    p=abrir(b);actual(p);gps(p,2);mapa(p,1,'Heredia',False);v=ver(p)
    b.ok('Un error HTTP al actualizar deja la lista sin zona heredada',vacia(v),v)
    p=abrir(b);gps(p,1);gps(p,2);mapa(p,1,'San José');mapa(p,0,'Heredia');v=ver(p)
    b.ok('Una respuesta anterior tardía no cambia la zona nueva',v[:3]==[0,'0',1200] and 'Heredia' not in v[7],v)
    p=abrir(b);gps(p,1);p.select_option('#zsel','0');mapa(p,0,'Heredia');v=ver(p)
    b.ok('La zona elegida a mano prevalece sobre una respuesta tardía',v[:3]==[0,'0',1200] and 'Heredia' not in v[7],v)
    p=abrir(b);gps(p,1);p.select_option('#zsel','-2');mapa(p,0,'Heredia');v=ver(p)
    b.ok('El mapa tardío no contradice la indicación manual de fuera de zona',v[:3]==[-2,'-2',0] and 'no la cubrimos' in v[5],v)
    p=abrir(b);actual(p);p.click('#gps');siguiente(p);v=ver(p)
    b.ok('No avanza mientras espera la nueva ubicación',v[-1]=='loc',v)
    p.evaluate("()=>{solicitudesGeo.shift().err({code:1})}")
    b.ok('Al denegar GPS se puede volver a seleccionar manualmente',p.locator('#zsel').is_enabled() and not p.errs,ver(p))

    # Cancelar y reiniciar el GPS invalida la devolución original, aunque el navegador
    # conserve callbacks. Ninguna respuesta puede reemplazar la nueva posición.
    p=abrir(b)
    p.click('#gps'); p.click('#gps')
    b.ok('Cancelar libera el formulario y permite usar una dirección',
         p.is_enabled('#gps') and ver(p)[5]=='elige tu zona' and not ver(p)[4],ver(p))
    p.click('#gps')
    p.evaluate("""()=>{let n=solicitudesGeo.pop(); n.ok({coords:{latitude:10,longitude:-81}})}""")
    mapa(p,0,'San José')
    p.evaluate("()=>{tomarGPS(1)}")
    v=ver(p)
    b.ok('Las coordenadas tardías del GPS cancelado no cambian la nueva ubicación',
         v[:3]==[0,'0',1200] and v[4]=='10.000000,-81.000000' and p.evaluate('respuestasMapa.length')==1,v)
    p.click('#gps');p.evaluate("()=>solicitudesGeo.shift().err({code:1})")
    v=ver(p)
    b.ok('Permiso denegado al actualizar retira coordenadas, mapa y tarifa previos',
         vacia(v) and not v[4] and not p.locator('#gpsV a').count(),v)
    p.fill('#ad','Casa de prueba, entrada norte');p.select_option('#zsel','1');siguiente(p)
    b.ok('La dirección a mano sirve después de denegar GPS', ver(p)[-1]=='when' and not p.errs,ver(p))

    # La respuesta puede haber llegado y su cuerpo seguir leyéndose al elegir a mano.
    p=abrir(b)
    p.evaluate("""()=>{window.fetch=async()=>({ok:true,status:200,json:()=>new Promise(r=>window.cuerpoMapa=r)})}""")
    gps(p,3);p.select_option('#zsel','0')
    p.evaluate("()=>cuerpoMapa({address:{province:'Heredia'}})")
    b.ok('El cuerpo tardío no sustituye una decisión manual',ver(p)[:3]==[0,'0',1200],ver(p))

    # El mapa tarda más de siete segundos, aun sin AbortController.
    p=abrir(b)
    p.evaluate("""()=>{window.AbortController=undefined;
      let tiempo=window.setTimeout;window.setTimeout=(fn,ms,...a)=>ms===7000?(window.venceMapa=fn,0):tiempo(fn,ms,...a)}""")
    gps(p,4);p.evaluate('()=>venceMapa()');mapa(p,0,'Heredia')
    b.ok('Después del límite el mapa se ignora incluso sin cancelación de red',vacia(ver(p)),ver(p))

    p=abrir(b);gps(p,1);p.select_option('#zsel','-2');gps(p,2)
    b.ok('Nueva búsqueda no impone una zona después de cambiar la ubicación',
         vacia(ver(p)) and p.evaluate('respuestasMapa.length')==2,ver(p))
    mapa(p,1,'San José')
    b.ok('Después de cambiar la ubicación sí se admite una nueva zona válida',ver(p)[:3]==[0,'0',1200],ver(p))

    # Si el proveedor no contesta, el usuario puede seguir con el negocio sin zonas.
    p=abrir(b,[])
    p.fill('#ad','Avenida de prueba, local azul')
    p.click('#gps');siguiente(p)
    b.ok('Sin zonas, la espera del GPS tampoco deja avanzar con coordenadas viejas',
         p.evaluate("STEPS[S.step]")== 'loc')
    p.click('#gps');siguiente(p)
    p.evaluate("()=>{tomarGPS(6)}")
    b.ok('Al cancelar, queda la dirección y no se agrega el GPS tardío',
         p.evaluate("STEPS[S.step]==='when' && !S.ll && respuestasMapa.length===0") and not p.errs,p.errs)


    p=abrir(b)
    p.click('#gps');p.click('#bk');p.evaluate("()=>{tomarGPS(1)}")
    b.ok('Volver a servicios retira la solicitud aunque el GPS termine después',
         p.evaluate("STEPS[S.step]==='svc' && !S.ll && respuestasMapa.length===0"))
    siguiente(p);gps(p,2);p.click('#bk');mapa(p,0,'Heredia')
    b.ok('El mapa pendiente no puede cambiar la tarifa después de volver',
         p.evaluate("S.zone===-1 && fee()===0 && !S.t") and not p.errs,p.errs)

    p=abrir(b,[dict(n='Pavas',fee=1300),dict(n='San José',fee=2100)])
    p.evaluate("""()=>{window.fetch=async()=>({ok:true,status:200,
      json:async()=>({address:{county:'San José',suburb:'Pavas'}})})}""")
    gps(p,5);v=ver(p)
    b.ok('Si cantón y barrio tienen tarifas diferentes se solicita una decisión',
         vacia(v) and 'Elige tu zona' in v[7],v)
    p.select_option('#zsel','0');siguiente(p)
    b.ok('Solo aplica la tarifa elegida y conserva la ubicación',p.evaluate(
         "STEPS[S.step]==='when' && S.ll==='9.050000,-84.000000' && fee()===1300") and not p.errs,p.errs)
