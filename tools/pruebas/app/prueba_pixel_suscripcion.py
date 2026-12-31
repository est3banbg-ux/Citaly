"""Solo el primer cobro confirmado por el Worker acredita la suscripción."""
from ayuda import Banco, abrir_app, esperar, negocio, texto_hoja, html_mal

ANTES = """
window.avisos=[];
const fetchReal = window.fetch;
window.fetch=(url,opt)=>{
  if(String(url).endsWith('/meta/checkout')){
    avisos.push({url,body:JSON.parse(opt.body),redirect:opt.redirect,method:opt.method});
    return Promise.reject(new Error('Worker sin red'));
  }
  return fetchReal(url,opt);
};
"""


def cuenta(b, antes=""):
    p = abrir_app(b, *negocio(), sin_sw=True, espera=550, antes=ANTES + antes)
    p.wait_for_function("()=>!!window.SUB")
    return p


def tarjeta(p):
    # Comprobar que el handler deja abrir Polar, sin navegar ni llamar al proveedor.
    return p.evaluate("""()=>{
      const a=document.getElementById('piCard');
      let abre=false;
      a.addEventListener('click',e=>{abre=!e.defaultPrevented;e.preventDefault()},{once:true});
      a.click();
      return abre&&a.href.startsWith('https://buy.polar.sh/');
    }""")


def cobro(p, meta=None, **campos):
    p.evaluate("""([meta,datos])=>{
      window.__META_SNAPSHOT={'subs/U1':meta};
      window.__EXTERNO('subs/U1',{status:'active',tier:'turbo',demo:false,metaSubscription:{
        id:'citaly_prueba',value:20.55,currency:'USD',plan:'turbo',at:Date.now()},...datos});
    }""", [meta, campos])
    p.wait_for_function("()=>!!SUB.metaSubscription")
    p.wait_for_timeout(80)


def suscripciones(p):
    return p.evaluate("()=>fbq.queue.filter(a=>a[0]==='trackSingle').map(a=>Array.from(a))")


def eventos(p):
    # Banco bloquea fbevents.js. La cola conserva todas las llamadas del píxel real.
    return p.evaluate("()=>window.fbq.queue.filter(a=>a[0]==='track').map(a=>a[1])")


with Banco() as b:
    for plan in ("prueba", "nitro"):
        datos, usuario = negocio()
        p = abrir_app(b, datos, usuario, plan, ruta="/app/?pago=ok&value=4900", sin_sw=True)
        b.ok("El retorno muestra ayuda y limpia la URL · " + plan,
             "Polar confirma el pago" in texto_hoja(p) and "pago=ok" not in p.url, texto_hoja(p))
        b.ok("El retorno no dispara ventas · " + plan, eventos(p) == ["PageView"] and not suscripciones(p), eventos(p))
        p.reload()
        b.ok("Una recarga tampoco registra ventas · " + plan,
             esperar(p, "()=>!!window.B") and eventos(p) == ["PageView"] and not p.errs, p.errs)
        p.context.close()

    p = b.abrir("/app/?nuevo=1&desde=pa-esteban&tipo=barberia", {}, None, sin_sw=True)
    p.evaluate("""()=>{
        const campos = {suN:'Barbería Prueba',suP:'Dueña Prueba',suW:'8888 7777',
                        suE:'prueba@prueba.test',suK:'clave-prueba'};
        for (const [id, valor] of Object.entries(campos)) document.getElementById(id).value=valor;
        document.getElementById('suGo').click();
    }""")
    b.ok("El alta conserva su origen y emite una sola vez CompleteRegistration",
         esperar(p, "()=>window.__DB['biz/UNUEVO']?.src==='pa-esteban'") and
         eventos(p) == ["PageView", "CompleteRegistration"] and not p.errs, [eventos(p), p.errs])
    p.context.close()

    p = cuenta(b)
    p.evaluate("""()=>{
        document.cookie='_fbp=fb.1.1730000000000.12345';
        document.cookie='_fbc=fb.1.1730000000000.ejemplo_abc-123';
        document.cookie='privado=ignorar';
        payInfo('turbo',false);
    }""")
    b.ok("No envía un aviso al solo abrir la hoja de pago", not p.evaluate("avisos") and not html_mal(p))
    b.ok("El pago sigue abriendo Polar aunque falle el Worker", tarjeta(p))
    b.ok("El POST al Worker solo incluye las cookies de Meta y el token de prueba", p.evaluate("avisos") == [{
        "method": "POST", "redirect": "error", "url": p.evaluate("C.pushUrl.slice(0,-5)+'/meta/checkout'"),
        "body": {"idToken": "token-falso", "fbp": "fb.1.1730000000000.12345", "fbc": "fb.1.1730000000000.ejemplo_abc-123"}
    }], p.evaluate("avisos"))
    p.reload()
    p.wait_for_function("()=>!!window.SUB")
    cobro(p, {"fromCache": True})
    b.ok("El dato en caché aún no acredita la venta", not suscripciones(p))
    p.evaluate("""()=>{__META_SNAPSHOT['subs/U1']={hasPendingWrites:true};__EXTERNO('subs/U1',{})}""")
    p.wait_for_timeout(100)
    b.ok("Una escritura pendiente tampoco acredita la venta", not suscripciones(p))
    p.evaluate("""()=>{__META_SNAPSHOT['subs/U1']={};__EXTERNO('subs/U1',{})}""")
    esperar(p, "()=>fbq.queue.some(a=>a[0]==='trackSingle')")
    b.ok("El servidor confirma los mismos datos y sale Subscribe con importe e id del Worker", suscripciones(p) == [[
        "trackSingle", "1670659898178288", "Subscribe", {"value": 20.55, "currency": "USD", "content_name": "turbo"},
        {"eventID": "citaly_prueba"}]], suscripciones(p))
    cobro(p, months=2)
    b.ok("Un cambio posterior no duplica el evento", len(suscripciones(p)) == 1 and not p.errs, p.errs)
    p.reload()
    p.wait_for_function("()=>!!window.SUB")
    cobro(p)
    b.ok("Recargar no vuelve a medir", not suscripciones(p))
    p.context.close()

    p = cuenta(b)
    p.evaluate("()=>payInfo('turbo')")
    tarjeta(p)
    b.ok("Sin cookies, no inventa identificadores", p.evaluate("avisos[0].body") == {"idToken": "token-falso"})
    for invalido in (dict(demo=True), dict(status="trial"), dict(status="suspended")):
        cobro(p, **invalido)
    for invalido in (dict(value=0), dict(value=-1), dict(value="1"), dict(currency="usd"),
                     dict(id="email@ejemplo.test"), dict(plan="nitro"), dict(at=1),
                     dict(at=p.evaluate("Date.now()+3600000"))):
        cobro(p, metaSubscription=dict(dict(id="citaly_ok", value=1, currency="USD", plan="turbo",
                                          at=p.evaluate("Date.now()")), **invalido))
    b.ok("Una demo, prueba, pausa o confirmación inválida no emite Subscribe", not suscripciones(p), suscripciones(p))
    p.evaluate("()=>{payInfo('turbo');document.getElementById('piMeta').click();payInfo('turbo')}")
    b.ok("La opción de no compartir persiste", not p.is_checked("#piMeta") and tarjeta(p))
    b.ok("Al desactivarla invalida el contexto sin cookies", p.evaluate("avisos.at(-1).body") == {"idToken":"token-falso","off":True})
    cobro(p)
    b.ok("No emite Subscribe tras desactivarla", not suscripciones(p))
    p.context.close()

    for clave, valor in (("globalPrivacyControl", "true"), ("doNotTrack", "'1'")):
        p = cuenta(b, "Object.defineProperty(navigator,'%s',{value:%s});" % (clave, valor))
        p.evaluate("()=>{document.cookie='_fbp=fb.1.1730000000000.12345';payInfo('turbo')}")
        b.ok(clave + " desactiva compartir y mantiene el enlace de pago",
             p.is_disabled("#piMeta") and not p.is_checked("#piMeta") and tarjeta(p))
        cobro(p)
        b.ok(clave + " envía solo la baja y no emite el evento", not suscripciones(p) and
             p.evaluate("avisos[0].body") == {"idToken":"token-falso","off":True})
        p.context.close()

    p = cuenta(b)
    cobro(p)
    b.ok("No se mide en un dispositivo ajeno sin inicio de checkout", not suscripciones(p))
    p.evaluate("()=>{ROL='equipo';payInfo('turbo')}")
    b.ok("Un miembro del equipo no puede iniciar medición", not p.query_selector("#piMeta") and tarjeta(p) and
         not p.evaluate("avisos") and not p.errs, p.errs)
