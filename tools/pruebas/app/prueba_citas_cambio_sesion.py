"""Efectos de cerrar o cambiar de sesión durante el acceso y la agenda. Solo datos sintéticos."""
import sys, datetime
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from comun.base import Banco, negocio

datos, _ = negocio(name="Ejemplo uno")
datos["biz/U2"] = dict(datos["biz/U1"],name="Ejemplo dos",slug="ejemplo-dos")
datos["subs/U2"] = datos["subs/U1"]
hoy=(datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(hours=6)).date().isoformat()
for n in ('1','2'):
    datos["biz/U"+n+"/jobs/j0"]=dict(id="j0",cli="Ejemplo "+n,tel="",date=hoy,time="10:00",dur=30,
                                   items=["Corte"],total=5000,st="Por confirmar",at=1,web=True)
def cambiar(p):
    p.evaluate("""async()=>{await auth.signOut();await auth.signInWithEmailAndPassword('uno@example.invalid','prueba')}""")
    p.wait_for_function("()=>BID==='U1'&&!!B&&jNow('j0')?.cli==='Ejemplo 1'",timeout=4000)
    p.wait_for_timeout(150)

with Banco() as b:
    for caso in ["guardar","borrar","cobro","confirmar","cita","estado"]:
        ruta="/app/?entrada=1&sencilla=1"+("&cita=j0" if caso=="cita" else "")
        p=b.abrir(ruta,datos,{"uid":"U2","email":"dos@example.invalid"},sin_sw=True,reducir=True,
                  ancho=390,alto=844,espera=700)
        p.wait_for_function("()=>BID==='U2'&&!!jNow('j0')",timeout=3500)
        p.evaluate("""caso=>{
          const j=jNow('j0');window.detenido=false;
          if(caso==='guardar'||caso==='borrar'){
            window.slotDocs=()=>new Promise(resolve=>{window.reanudar=()=>resolve([])});
            const op=caso==='guardar'?writeJob({...j,st:'Cancelada'},j):delJob(j);
            op.catch(()=>window.detenido=true)
          }
          if(caso==='cobro'){
            paySheet(j,false,()=>{});
            const guardar=window.savePays;
            window.savePays=(...args)=>guardar(...args).then(()=>new Promise(resolve=>{window.reanudar=resolve}));
            document.getElementById('pyG').click()
          }
          if(caso==='confirmar')confJob(j);
          if(caso==='estado'){
            const e=document.querySelector('#dayList [data-st]');e.value='Lista';e.onchange()
          }
        }""",caso)
        if caso=='cobro':
            p.wait_for_function("()=>typeof window.reanudar==='function'",timeout=1800)
        if caso=='estado':
            p.wait_for_function("()=>jNow('j0').st==='Lista'",timeout=2000)
        cambiar(p)
        if caso in ['guardar','borrar','cobro']:
            p.evaluate('()=>reanudar()')
        p.wait_for_timeout(620)
        resultado=p.evaluate("""()=>[jNow('j0')?.cli,jNow('j0')?.st,!!document.querySelector('#sh.on'),!!document.querySelector('#tRc'),__WRITES.filter(x=>x[1].startsWith('biz/U1/jobs/')).length]""")
        b.ok(caso+" · no altera la cita homónima ni muestra la hoja o recibo anterior",
             resultado==['Ejemplo 1','Por confirmar',False,False,0] and not p.errs,[resultado,p.errs[:2]])
        p.context.close()
