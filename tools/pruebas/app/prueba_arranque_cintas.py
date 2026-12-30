"""Fallos de arranque y restauración. Todo en memoria, sin red exterior ni sesión real."""
from pathlib import Path
import sys, time
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from comun import base
from comun.base import Banco, negocio

FALLOS = r"""
;(()=>{
  const a=firebase.auth(),db=firebase.firestore(),observar=a.onAuthStateChanged;
  const caso=window.modoDePrueba;
  if(caso==='sesion')a.onAuthStateChanged=function(cb){window.retomar=()=>cb(null);return ()=>{}};
  if(caso==='clave'){
    const ingresar=a.signInWithEmailAndPassword;
    a.signInWithEmailAndPassword=(...args)=>new Promise(resolve=>{window.retomar=()=>resolve(ingresar.apply(a,args))});
  }
  if(caso==='config')firebase.initializeApp=()=>{throw Error("simulado")};
  const doc=db.doc;
  db.doc=function(ruta){
    const d=doc.call(this,ruta);
    if(ruta==='biz/U1'&&['lectura','salida'].includes(caso)){
      const leer=d.get;
      d.get=()=>new Promise(resolve=>{window.retomar=()=>resolve(leer.call(d))});
    }
    if((caso==='observador'&&ruta==='biz/U1')||(caso==='mensualidad'&&ruta==='subs/U1')){
      const real=d.onSnapshot;
      d.onSnapshot=(cb,err)=>real.call(d,s=>{window.retomar=()=>cb(s)},err);
    }
    if(caso==='permiso'&&ruta==='biz/U1')d.onSnapshot=(cb,err)=>{
      setTimeout(()=>err({code:'permission-denied'}),180);return ()=>{}
    };
    return d;
  };
  if(caso==='danado'||caso==='corte'||caso==='tarde'){
    const append=Node.prototype.appendChild;
    Node.prototype.appendChild=function(n){
      if(n.tagName==='SCRIPT'&&/\/entrada\.js\?/.test(n.src)){
        Node.prototype.appendChild=append;
        if(caso==='tarde'){
          window.retomar=()=>append.call(this,n);return n;
        }
        if(caso==='danado'){
          n.removeAttribute('src');n.textContent='/* descarga vacia */';
        }else{
          const add=DOMTokenList.prototype.add;
          DOMTokenList.prototype.add=function(...args){
            const ret=add.apply(this,args);
            if(args.includes("entok")){
              DOMTokenList.prototype.add=add;throw Error("corte de prueba")
            }return ret;
          }
        }
      }
      return append.call(this,n);
    };
  }
})();
"""
RUTA="/app/?entrada=1&sencilla=1"
DATOS,U=negocio(name="Negocio de muestra")
def estado(p):
    return p.evaluate("""()=>[document.querySelector('.screen.on')?.id,
      document.documentElement.dataset.ent||'-',document.documentElement.classList.contains('entEspera'),
      !!document.querySelector('#accesoAviso button')].join('/')""")
def visible(p,s):
    return p.evaluate("""s=>{let n=document.querySelector(s);if(!n||!n.getClientRects().length)return false;
      const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}""",s)
def abrir(b,caso,sesion=True):
    p=b.abrir(RUTA,DATOS,U if sesion else None,ancho=390,alto=844,sin_sw=True,
              antes="window.modoDePrueba='"+caso+"';",espera=200)
    return p

base.FALSO+=FALLOS
with Banco() as b:
    marca=time.monotonic()
    casos=['sesion','lectura','observador','mensualidad','permiso','config','corte','danado','tarde','salida','clave']
    paginas={k:abrir(b,k,k not in ['sesion','danado','corte','clave']) for k in casos}
    p=paginas['salida']
    p.evaluate("()=>auth.signOut()")
    p.evaluate("()=>retomar()")
    p=paginas['clave']
    p.wait_for_selector("#aGo",timeout=5000)
    p.fill('#aE','prueba@example.invalid')
    p.fill('#aP','ficticia')
    p.click('#aGo')
    p=paginas['tarde']
    p.evaluate("()=>retomar()")
    p.wait_for_timeout(250)
    p.evaluate("()=>auth.signOut()")
    p.wait_for_timeout(8600)
    for k,p in paginas.items():
        print(k,estado(p),flush=True)
        if k in ('danado','corte','tarde','salida'):
            b.ok(k+" · formulario disponible sin tocar la pantalla",visible(p,'#aGo') and not p.is_visible('#main') and not p.is_visible('#accesoAviso'),p.errs[:1])
            if k=='salida':
                b.ok("La lectura tardía no vuelve a asociar el negocio",p.evaluate("()=>!B&&!BID&&!U"))
        else:
            b.ok(k+" · recuperación visible sin abrir agenda ni cobro",visible(p,'#accesoAviso button') and not p.is_visible('#main') and not p.is_visible('#pay'),p.errs[:1])
        if k in ['sesion','lectura','observador','mensualidad','clave']:
            p.evaluate("()=>retomar()")
    p.wait_for_timeout(3900)
    for k in ['sesion','lectura','observador','mensualidad','clave']:
        p=paginas[k]
        bien=visible(p,'#aGo') if k=='sesion' else p.is_visible('#snCab') and not p.is_visible('#entF')
        b.ok(k+" · al llegar la respuesta válida se recupera sin recargar",bien and not p.is_visible('#accesoAviso') and not p.errs,[estado(p),p.errs[:1]])
    for p in paginas.values():
        p.context.close()
