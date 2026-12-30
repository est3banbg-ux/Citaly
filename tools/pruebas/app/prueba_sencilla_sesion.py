"""Agenda móvil, dos cuentas ficticias en una pestaña y cambios mientras hay una hoja abierta.
Banco bloquea la red exterior. Sin service worker, envío, portapapeles ni transporte real.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, VIGIA, html_mal


ANTES = VIGIA + """
;(() => {
  const Original = Date;
  // Lunes 7 de diciembre de 2026, 10:00 en Costa Rica.
  const ahora = Original.UTC(2026,11,7,16);
  window.Date = class extends Original {
    constructor(...args){super(...(args.length ? args : [ahora]))}
    static now(){return ahora}
  };
  document.addEventListener('click', e => {
    if (e.target.closest('a')) e.preventDefault();
  }, true);
  window.intentos = [];
  for (const k of ['share','clipboard']) {
    const sim = t => {intentos.push(t);return Promise.resolve()};
    Object.defineProperty(navigator,k,{value:k==='share'?sim:{writeText:sim}});
  }
})();
"""


def abrir(b):
    datos, _ = negocio(type="barberia", quien=True,
                       pros=[{"k": 0, "n": "Profesional A"}, {"k": 1, "n": "Profesional B"}])
    for uid in ("U1", "U2"):
        ruta = "biz/" + uid
        datos[ruta] = dict(datos["biz/U1"], name="Prueba " + uid, slug="negocio-" + uid.lower())
        datos["subs/" + uid] = {"status": "active", "tier": "nitro", "until": {"__ts": 1900000000000}}
        for i, hora in enumerate(("11:00", "13:00")):
            # Mismas claves, día y hora en dos negocios distintos.
            datos[ruta + "/jobs/j" + str(i)] = dict(
                id="j" + str(i), cli="Cliente " + uid, tel="0000000" + uid[-1],
                items=["Servicio"], date="2026-12-07", time=hora, dur=60, total=5000,
                st="Confirmada", who="Profesional A", wk=0, at=1)
    p = b.abrir("/app/?sencilla=1", datos, {"uid": "U2", "email": "dos@example.test"},
                espera=450, ancho=390, alto=760, antes=ANTES, sin_sw=True)
    p.wait_for_function("()=>document.querySelector('#snPx [data-a=recordar]')")
    return p


def salir(p):
    p.evaluate("()=>auth.signOut()")


def entrar(p):
    p.evaluate("()=>auth.signInWithEmailAndPassword('uno@example.test','ficticia')")
    p.wait_for_function("""()=>BID==='U1' && document.querySelector('#snPx').textContent.includes('Cliente U1')""")


def tocar(p, selector):
    p.evaluate("s=>document.querySelector(s).click()", selector)


def abrir_cobro(p):
    tocar(p, "#snPx [data-a=cobrar]")
    p.wait_for_selector("#snH [data-a=pagar]")


def terminar(b, p):
    b.ok("Sin errores de JavaScript ni HTML", not p.errs and not html_mal(p), (p.errs, html_mal(p)))
    p.context.close()


with Banco() as b:
    p = abrir(b)
    tocar(p, "#snPx .sn-qu span")
    b.ok("La hoja pertenece a U2", p.evaluate("()=>document.querySelector('#snH').textContent.includes('Cliente U2')"))
    salir(p)
    b.ok("Al salir se quitan la hoja de la cita, el teléfono y sus acciones",
         p.evaluate("()=>!document.querySelector('#sh.on, #snH, #shC a[href^=\"tel:\"]')"))
    terminar(b, p)

    p = abrir(b)
    abrir_cobro(p)
    p.evaluate("()=>{window.botonAnterior=document.querySelector('#snH [data-a=pagar]')}")
    salir(p)
    entrar(p)
    p.evaluate("()=>botonAnterior.click()")
    b.ok("Un botón de cobro retirado de U2 no puede cobrar j0 de U1",
         not b.escrituras(p, "biz/U1/jobs/"), b.escrituras(p, "biz/U1/jobs/"))
    terminar(b, p)

    p = abrir(b)
    abrir_cobro(p)
    p.evaluate("""()=>{
      const guardar=savePays;
      savePays=(...args)=>guardar(...args).then(()=>new Promise(res=>{window.resolver=res}))
    }""")
    tocar(p, "#snH [data-a=pagar]")
    p.wait_for_function("()=>!!window.resolver")
    salir(p)
    entrar(p)
    tocar(p, "#snPx .sn-qu span")
    p.evaluate("()=>resolver()")
    p.wait_for_timeout(1150)
    b.ok("El acuse tardío de U2 no reemplaza ni cierra la hoja de U1 y no ofrece su recibo",
         p.evaluate("""()=>document.querySelector('#sh.on #snH')?.textContent.includes('Cliente U1')
                    && !document.querySelector('#tRc')"""))
    b.ok("El pago real del simulador solo se guarda una vez y en U2",
         len(b.escrituras(p, "biz/U2/jobs/j0")) == 1 and not b.escrituras(p, "biz/U1/jobs/"))
    terminar(b, p)

    p = abrir(b)
    abrir_cobro(p)
    tocar(p, "#snH [data-a=pagar]")
    p.wait_for_selector("#snH .sn-listo")
    salir(p)
    entrar(p)
    p.wait_for_timeout(1150)
    b.ok("Salir entre éxito y recibo cancela el recibo diferido", p.evaluate("()=>!document.querySelector('#tRc')"))
    terminar(b, p)

    p = abrir(b)
    abrir_cobro(p)
    tocar(p, "#snH [data-a=pagar]")
    p.wait_for_selector("#toast.on #tRc")
    pagos = b.escrituras(p, "biz/U2/jobs/j0")
    b.ok("En la sesión correcta se conserva el recibo y el monto",
         len(pagos) == 1 and pagos[0][2]["pays"][0]["a"] == 5000, pagos)
    salir(p)
    b.ok("Salir retira el enlace al recibo visible", p.evaluate("()=>!document.querySelector('#tRc')"))
    terminar(b, p)

    p = abrir(b)
    tocar(p, "#snPx [data-a=recordar]")
    p.wait_for_function("()=>!document.querySelector('#snPx [data-a=recordar]')")
    salir(p)
    entrar(p)
    b.ok("Recordatorio previo de U2 no oculta el de U1", p.evaluate("()=>!!document.querySelector('#snPx [data-a=recordar]')"))
    terminar(b, p)

    p = abrir(b)
    b.ok("Control de equipo activo y asignación válida", p.evaluate("()=>prosOn().length===2 && wkOf(jNow('j0'))===0"))
    tocar(p, "#snPx .sn-qu span")
    p.evaluate("""()=>Promise.all(['j0','j1'].map(id=>{
      const j=jNow(id);
      return db.doc('biz/U2/jobs/'+id).update({waA:'no',waAd:j.date+' '+j.time,who:'Anterior',wk:7})
    }))""")
    p.wait_for_function("()=>document.querySelector('#snAg .sn-fi').textContent.includes('Avisó que no')")
    b.ok("La siguiente cita no anuncia llegada ni sugiere recordatorio si avisó que no puede",
         p.evaluate("""()=>!document.querySelector('#snPx [data-a=recordar]') &&
          document.querySelector('#snPx').innerText.includes('Avisó que no') &&
          !document.querySelector('#snAg .sn-gr').innerText.includes('llega en')"""))
    b.ok("La hoja que estaba abierta deja de proponer Recordarle al cambiar la respuesta",
         p.evaluate("()=>!document.querySelector('#sh.on #snH')?.innerText.includes('Recordarle')"))
    tocar(p, "#snPx .sn-qu span")
    b.ok("Tarjeta, fila y detalle indican Sin asignar y omiten el nombre antiguo",
         p.evaluate("""()=>['#snPx','#snAg .sn-fi','#snH'].every(s=>{
           const t=document.querySelector(s).textContent;return t.includes('Sin asignar')&&!t.includes('Anterior')
         })"""))
    b.ok("Detalle informa que no puede venir, permite contactar y cambiar sin recordatorio",
         p.evaluate("""()=>{const h=document.querySelector('#snH');return h.innerText.includes('Avisó que no')
           && !h.innerText.includes('Recordarle') && !!h.querySelector('a[href^="tel:"]')
           && !!h.querySelector('[data-a=editar]')}"""))
    p.evaluate("""()=>db.doc('biz/U2/jobs/j0').update({waAd:'2026-12-07 09:00',who:'Profesional B',wk:1})""")
    p.wait_for_function("()=>jNow('j0').wk===1")
    p.evaluate("()=>renderAg()")
    b.ok("Una respuesta de otra hora no bloquea el recordatorio ni la asignación actual",
         p.evaluate("""()=>!!document.querySelector('#snPx [data-a=recordar]') &&
         !document.querySelector('#snPx').textContent.includes('Sin asignar')"""))
    terminar(b, p)

    p = abrir(b)
    tocar(p, "#snAg [data-a=ofrece]")
    b.ok("Enlace abierto propone horas del negocio correcto",
         p.evaluate("()=>document.querySelector('#snH .sn-msj').textContent.includes('/negocio-u2/reservar')"))
    p.evaluate("""()=>{window.copiaAnterior=document.querySelector('#snH [data-a=copia]');
       window.comparteAnterior=document.querySelector('#snCab [data-a=comparte]');
       return db.doc('biz/U2').update({open:false})}""")
    p.wait_for_function("()=>B.open===false")
    p.evaluate("()=>renderAg()")
    b.ok("Al pausar desaparecen oferta, mensaje abierto y botón de compartir de la cabecera",
         p.evaluate("()=>!document.querySelector('#snAg .sn-hue, #snH .sn-msj, #snCab [data-a=comparte]')"))
    p.evaluate("()=>{copiaAnterior.click();comparteAnterior.click()}")
    b.ok("Acciones antiguas no comparten ni copian la oferta pausada", p.evaluate("()=>!intentos.length"))
    p.evaluate("()=>{SEL=addD(SEL,1);renderAg()}")
    b.ok("Día libre en pausa permite agendar a mano sin anunciar ni copiar reservas web",
         p.evaluate("""()=>!!document.querySelector('#snPx [data-a=agendar]') &&
          !document.querySelector('#snPx [data-a=comparte], #snPx [data-a=copia], #snPx .sn-lnk') &&
          !document.querySelector('#snAg').textContent.includes('Compartí tu link')"""))
    p.evaluate("()=>db.doc('biz/U2').update({open:true})")
    p.wait_for_function("()=>B.open===true")
    p.evaluate("()=>renderAg()")
    b.ok("Reabrir devuelve el enlace, la copia y la invitación a reservar",
         p.evaluate("""()=>!!document.querySelector('#snPx [data-a=comparte]') &&
         document.querySelector('#snPx [data-a=copia]')?.dataset.v.includes('/negocio-u2/reservar')"""))
    terminar(b, p)
