"""Sesiones de Agenda con los mismos identificadores. Banco en memoria, sin SW ni enlaces reales."""
import datetime
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ayuda import Banco, negocio, VIGIA

ANTES = VIGIA + """
document.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()},true);
"""
HOY = (datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(hours=6)).date().isoformat()
datos, _ = negocio()
for uid, nombre in [('U2', 'Azul'), ('U1', 'Verde')]:
    datos['biz/'+uid] = dict(datos['biz/U1'], name='Prueba '+uid, slug='prueba-'+uid.lower(),
                             rev='https://example.invalid/'+uid)
    datos['subs/'+uid] = datos['subs/U1']
    datos['biz/'+uid+'/jobs/j0'] = dict(id='j0', cli=nombre, tel='0000000'+uid[-1], date=HOY,
        time='10:00', dur=30, items=['Servicio'], total=5000, st='Confirmada', at=1, pays=[])


def abrir(b, uid='U2', sencilla=True):
    ruta = '/app/?sencilla='+('1' if sencilla else '0')
    p = b.abrir(ruta, datos, {'uid': uid, 'email':'falso@example.invalid'}, ancho=390,
                alto=844, espera=350, sin_sw=True, reducir=True, antes=ANTES)
    p.wait_for_function("()=>!!jNow('j0')&&!!document.querySelector('#dayList [data-st]')", timeout=4000)
    p.set_default_timeout(3500)
    return p


def entrar(p):
    p.evaluate("()=>auth.signInWithEmailAndPassword('uno@example.invalid','ficticia')")
    p.wait_for_function("()=>BID==='U1'&&!!B&&jNow('j0')?.cli==='Verde'")
    p.wait_for_timeout(130)


def cambiar(p):
    p.evaluate("()=>auth.signOut()")
    entrar(p)


def fin(p):
    b.ok('Sin excepciones de JavaScript', not p.errs, p.errs)
    p.context.close()


with Banco() as b:
    # El selector de la agenda empieza el diálogo al terminar una cita. La salida
    # ocurre cuando el control inicial de 900 ms ya terminó y whenFree está esperando.
    for uid in ['U2', 'U1']:
        p = abrir(b, uid)
        p.evaluate("""()=>{
            const libre=whenFree;
            window.whenFree=(...args)=>{window.esperando=true;return libre(...args)};
            const e=document.querySelector('#dayList [data-st]');e.value='Lista';e.onchange();
        }""")
        p.wait_for_function("()=>!!window.esperando")
        cambiar(p)
        p.wait_for_timeout(650)
        b.ok(uid+' → U1, el diálogo de frecuencia pendiente queda invalidado incluso al reingresar',
             p.evaluate("()=>!document.querySelector('#afC, #rvGo')"))
        fin(p)

    p = abrir(b)
    p.evaluate("""()=>{const j=jNow('j0');askFijo(j,()=>whenFree(()=>askRev(j)))}""")
    p.wait_for_selector('#afNo')
    p.evaluate("()=>document.querySelector('#afNo').click()")
    p.wait_for_function("()=>!busySh()")
    cambiar(p)
    p.wait_for_timeout(1200)
    b.ok('Descartar la frecuencia y cambiar de cuenta no propone una reseña de la cita anterior',
         p.evaluate("()=>!document.querySelector('#rvGo')"))
    fin(p)

    p = abrir(b)
    p.evaluate("()=>askFijo(jNow('j0'))")
    p.wait_for_selector('#afC')
    p.evaluate("""()=>{window.chip=document.querySelector('#afC button');
       window.no=document.querySelector('#afNo');window.nunca=document.querySelector('#afNever')}""")
    cambiar(p)
    b.ok('Salir con una hoja abierta libera la espera de la cuenta siguiente', p.evaluate("()=>!busySh()"))
    p.evaluate("()=>{chip.click();no.click();nunca.click()}")
    b.ok('Los botones antiguos no agregan clientes ni cambian las preferencias de U1',
         p.evaluate("()=>!B.clis?.length&&!B.noFijo?.length&&!B.noAskFijo"))
    fin(p)

    p = abrir(b)
    p.evaluate("""()=>{askRev(jNow('j0'));window.enlace=document.querySelector('#rvGo');
       enlace.addEventListener('click',e=>e.preventDefault())}""")
    cambiar(p)
    p.evaluate("""()=>{sheet('<b id="control">Cuenta nueva</b>');enlace.click()}""")
    p.wait_for_timeout(550)
    b.ok('Una reseña anterior no marca la cita homónima ni cierra la hoja de U1',
         p.evaluate("()=>!jNow('j0').rv&&!!document.querySelector('#sh.on #control')"))
    fin(p)

    p = abrir(b, sencilla=False)
    p.evaluate("""()=>{
      go('clientes');$('cq').value='Azul';$('cq').oninput();go('agenda');
      $('agq').value='Azul';agSearch();window.res=$('agr').querySelector('.job');
      $('srTop').click();$('srI').value='Nueva cita';$('srI').oninput();
      window.atajo=$('srL').querySelector('.si');
    }""")
    b.ok('Hay resultados en los tres buscadores antes del cambio',
         p.evaluate("()=>!!res&&!!atajo&&$('cList').textContent.includes('Azul')&&!$('srch').hidden"))
    p.evaluate("()=>auth.signOut()")
    b.ok('Al salir desaparecen las consultas, las filas y el buscador sobre el acceso',
         p.evaluate("""()=>$('srch').hidden&&!$('srI').value&&!$('srL').textContent&&!$('cq').value&&
           !$('agq').value&&!$('agr').textContent&&!$('cList').textContent&&!$('dayList').textContent"""))
    entrar(p)
    p.evaluate("""()=>{$('agq').value='Verde';agSearch();res.click();atajo.click()}""")
    p.wait_for_timeout(150)
    b.ok('Los resultados retirados no borran la búsqueda actual ni abren un atajo',
         p.evaluate("()=>$('agq').value==='Verde'&&$('agr').textContent.includes('Verde')&&!$('sh').classList.contains('on')"))
    fin(p)

    p = abrir(b)
    p.evaluate("""()=>{$('srTop').click();$('srL').querySelector('.si').click()}""")
    cambiar(p)
    b.ok('Un atajo elegido antes del cambio no abre Nueva cita en U1',
         p.evaluate("()=>!document.querySelector('#sh.on #jC')"))
    fin(p)

    p = abrir(b)
    p.evaluate("""()=>{openJob(jNow('j0'));$('jPy').click()}""")
    cambiar(p)
    p.wait_for_timeout(350)
    b.ok('El salto a pagos de la ficha abierta no muestra la cita anterior',
         p.evaluate("()=>!document.querySelector('#sh.on')"))
    fin(p)

    p = abrir(b)
    p.evaluate("""()=>{window.estado=document.querySelector('#dayList [data-st]');
      window.editar=document.querySelector('#dayList [data-ed]')}""")
    cambiar(p)
    p.evaluate("""()=>{estado.value='Cancelada';estado.onchange();editar.click()}""")
    p.wait_for_timeout(260)
    b.ok('Controles retirados no editan ni cambian el estado en el otro negocio',
         p.evaluate("()=>!document.querySelector('#sh.on')&&jNow('j0').st==='Confirmada'")
         and not b.escrituras(p, 'biz/U1/jobs/'))
    fin(p)

    p = abrir(b)
    p.evaluate("""()=>{const borrar=delJob;
      window.delJob=(...args)=>borrar(...args).then(()=>new Promise(r=>{window.continuar=r}));
      document.querySelector('#dayList [data-dl]').click()}""")
    p.wait_for_function("()=>!!window.continuar")
    cambiar(p)
    p.evaluate("()=>continuar()")
    b.ok('El aviso de Deshacer tardío no se expone en la cuenta nueva',
         p.evaluate("()=>!document.querySelector('#toast .ub')"))
    fin(p)

    p = abrir(b)
    p.evaluate("""()=>{const j=jNow('j0');askFijo(j,()=>whenFree(()=>askRev(j)))}""")
    p.wait_for_selector('#afC button')
    p.evaluate("()=>document.querySelector('#afC button').click()")
    p.wait_for_selector('#rvGo')
    b.ok('En la misma sesión se guarda la frecuencia y se ofrece la reseña correcta',
         p.evaluate("()=>B.clis?.[0]?.n==='Azul'&&$('shC').textContent.includes('Azul')"))
    p.evaluate("()=>$('rvGo').click()")
    p.wait_for_function("()=>!busySh()")
    b.ok('La reseña válida marca solo la cita de origen',
         p.evaluate("()=>jNow('j0').rv===1") and not b.escrituras(p,'biz/U1/jobs/'))
    p.evaluate("""()=>{$('agq').value='Azul';agSearch();$('agr').querySelector('.job').click();
      $('srTop').click();$('srL').querySelector('.si').click()}""")
    p.wait_for_selector('#sh.on #jC')
    b.ok('En la misma sesión siguen funcionando la búsqueda y Nueva cita',
         p.evaluate("()=>!$('agq').value&&!$('agr').textContent&&$('srch').hidden"))
    fin(p)
