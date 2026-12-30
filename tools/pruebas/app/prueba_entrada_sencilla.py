"""Cruce de las entradas con la agenda sencilla. Solo navegador local y Firebase en memoria."""
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco, negocio

RUTA = "/app/?entrada=1&sencilla=1"
DEMORA = """(()=>{
  const append=Node.prototype.appendChild;
  Node.prototype.appendChild=function(n) {
    if(n.tagName==='SCRIPT' && new URL(n.src,location.href).pathname==='/app/entrada.js'){
      Node.prototype.appendChild=append;
      window.reanudarEntrada=()=>new Promise((ok,fail)=>{
        n.addEventListener("load",()=>ok(true));
        n.addEventListener("error",()=>fail(Error("entrada.js")));
        append.call(this,n);
      });
      return n;
    }
    return append.call(this,n);
  };
})();"""
DATOS, DUENO = negocio(name="Barbería de ejemplo", type="barberia")
with Banco() as b:
    for opcion in ["volver=/app/?sencilla=1","sencilla=1&sencilla=1","sencilla=0&sencilla=1","estilo=aros"]:
        p = b.abrir("/app/?" + opcion, DATOS, DUENO, sin_sw=True, espera=650)
        b.ok("Ruta normal con " + opcion, p.is_visible("#main") and not p.evaluate(
            "()=>!!window.CITALY_SENCILLA || !!document.getElementById('entF')") and not p.errs, p.errs)
        p.context.close()

    for campo, opcion, valor in [("suC", "&nuevo=1", "CR"), ("aE", "", "prueba@example.invalid")]:
        p = b.abrir(RUTA + opcion, DATOS, None, sin_sw=True, antes=DEMORA, espera=1700)
        c = p.locator("#" + campo)
        if campo == "suC":
            c.select_option(valor)
        else:
            c.fill(valor)
        c.blur()
        p.evaluate("window.reanudarEntrada()")
        b.ok("Carga tardía conserva visible " + campo, c.is_visible() and c.input_value() == valor
             and not p.locator("#entF").count() and not p.errs, p.errs)
        p.context.close()

    for estilo, ancho, alto, quieto in [("cintas",390,844,False),("aros",390,844,False),
                                       ("aros",320,568,True),("aros",430,932,True),
                                       ("cintas",360,740,True)]:
        etiqueta = "%s %s×%s " % (estilo, ancho, alto)
        p = b.abrir(RUTA + "&estilo=" + estilo, DATOS, None, ancho=ancho, alto=alto, sin_sw=True,
                    antes='localStorage.setItem("citaly_mode","dark");' if not quieto else "",
                    espera=700 if quieto else 3750, reducir=quieto)
        ok = p.evaluate("""()=>{let ids=[...document.querySelectorAll('[id]')].map(e=>e.id);
            return new Set(ids).size===ids.length && document.documentElement.scrollWidth<=innerWidth+1
            && document.documentElement.classList.contains('entListo')
            && [...document.querySelectorAll('#auth button,#auth input')].filter(b=>b.offsetWidth)
            .every(b=>{b.scrollIntoView({block:'nearest'});let r=b.getBoundingClientRect();
              return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})}""")
        b.ok(etiqueta + "controles accesibles, sin ID repetido ni desborde", ok and not p.errs, p.errs)
        b.ok(etiqueta + "diseño solicitado", p.locator("#entF .aros").count() == int(estilo=="aros")
             and p.locator("#entF linearGradient").count() == (5 if estilo=="cintas" else 0))
        p.fill("#aE", DUENO["email"])
        p.fill("#aP", "clave-ficticia")
        p.click("#aGo", timeout=4000)
        p.wait_for_selector("#snCab", timeout=5500)
        b.ok(etiqueta + "una sola entrada a la agenda sin capa encima", p.is_visible("#snAg")
             and not p.is_visible("#entF") and not p.errs
             and p.evaluate("()=>__AUTH.filter(a=>a[0]==='login').length===1 && B.name==='Barbería de ejemplo'"), p.errs)
        p.context.close()
    p = b.abrir(RUTA + "&estilo=aros", DATOS, DUENO, antes="""(()=>{
        const a=Document.prototype.addEventListener,r=Document.prototype.removeEventListener;
        window.protegido=false;
        Document.prototype.addEventListener=function(t,f,o){
          if(t==='touchstart'&&f.name==='protegeContacto')window.protegido=true;
          return a.call(this,t,f,o)};
        Document.prototype.removeEventListener=function(t,f,o){
          if(t==='touchstart'&&f.name==='protegeContacto')window.protegido=false;
          return r.call(this,t,f,o)};
        })();""", sin_sw=True, espera=450)
    b.ok("Con sesión, protege la agenda durante la entrada corta", p.evaluate("window.protegido"))
    p.wait_for_timeout(1850)
    b.ok("Al terminar libera los gestos de la agenda", not p.evaluate("window.protegido")
         and p.is_visible("#snCab") and not p.is_visible("#entF") and not p.errs, p.errs)
    p.context.close()

    # Retener la primera respuesta de citas mientras el negocio ya está abierto.
    for caso in ("vacio", "con_citas", "rechazo", "sesion_nueva"):
        p = b.abrir(RUTA, DATOS, None, ancho=390, alto=844, reducir=True, sin_sw=True, espera=550)
        p.evaluate("""()=>{
          const base=db.collection;
          db.collection=function(path){
            const c=base.call(this,path);
            if(path.endsWith('/jobs')){
              db.collection=base;
              const real=c.onSnapshot;
              c.onSnapshot=function(cb,err){
                return real.call(this,s=>{
                  window.llega=()=>cb(s);
                  window.falla=()=>err({code:'permission-denied'});
                },err)
              };
            }
            return c
          }
        }""")
        if caso in ("con_citas", "sesion_nueva"):
            p.evaluate("""()=>db.doc('biz/U1/jobs/demo').set({
                id:'demo',cli:'Visita de ejemplo',items:['Corte'],date:ymd(new Date()),
                time:'12:00',dur:30,st:'Confirmada',total:5000,who:'Equipo',at:1
            })""")
        p.evaluate("()=>auth.signInWithEmailAndPassword('ejemplo@example.invalid','ficticia')")
        p.wait_for_selector("#snAg .sn-carga", timeout=3500)
        p.wait_for_function("()=>typeof window.llega==='function'")
        b.ok(caso + " · evita mostrar un día libre antes de leer", p.is_visible('#snAg [role=status]')
             and not p.is_visible("#snPx") and not p.locator("#snAg button,#snAg .sn-vac").count()
             and p.evaluate("getComputedStyle(document.querySelector('#snAg .sn-carga div')).animationName==='none'"))
        if caso == "rechazo":
            p.evaluate("falla()")
            p.wait_for_selector("#snAg [role=alert]", timeout=3000)
            b.ok("Fallo de lectura visible sin disponibilidad ficticia", not p.locator('#snAg .sn-vac').count()
                 and not p.is_visible('#snPx') and not p.errs, p.errs)
        elif caso == "sesion_nueva":
            p.evaluate("()=>auth.signOut()")
            p.evaluate("()=>db.doc('biz/U1/jobs/demo').delete()")
            p.evaluate("()=>auth.signInWithEmailAndPassword('ejemplo@example.invalid','ficticia')")
            p.wait_for_selector("#snAg .sn-vac", timeout=3500)
            p.evaluate("llega()")
            p.wait_for_timeout(250)
            b.ok("La lectura anterior no repuebla la sesión siguiente", p.evaluate("JOBS.length===0")
                 and p.is_visible("#snAg .sn-vac") and not p.errs, p.errs)
        else:
            p.evaluate("llega()")
            p.wait_for_selector("#snAg .sn-carga", state="detached", timeout=3000)
            b.ok(caso + " · muestra el resultado recibido", p.is_visible('#snAg .sn-vac') == (caso=="vacio")
                 and p.evaluate('JOBS.length') == int(caso=="con_citas") and not p.errs, p.errs)
        p.context.close()
