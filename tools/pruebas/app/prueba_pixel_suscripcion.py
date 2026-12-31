"""Solo el primer cobro confirmado por el Worker acredita la suscripción."""
from ayuda import Banco, abrir_app, esperar, negocio, texto_hoja, html_mal

HISTORICO = "1670659898178288"
WEB = "1980805383279311"
INICIO = [["set", "autoConfig", False, HISTORICO], ["init", HISTORICO], ["trackSingle", HISTORICO, "PageView"]]

ANTES = """
window.avisos=[];
const fetchReal = window.fetch;
window.fetch=(url,opt)=>{
  if(String(url).endsWith('/meta/checkout')){
    avisos.push({url,body:JSON.parse(opt.body),redirect:opt.redirect,method:opt.method,
      keepalive:opt.keepalive,credentials:opt.credentials,referrerPolicy:opt.referrerPolicy});
    if(window.__PAGO_LENTO)return new Promise(()=>{});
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
    p.evaluate("""([meta,datos,web])=>{
      window.__META_SNAPSHOT={'subs/U1':meta};
      // El Worker reemplaza el mapa entero. __EXTERNO por sí solo mezclaría campos de recibos distintos.
      delete window.__DB['subs/U1'].metaSubscription;
      window.__EXTERNO('subs/U1',{status:'active',tier:'turbo',demo:false,metaSubscription:{
        dataset:web,eventId:'citaly_prueba',value:20.55,currency:'USD',plan:'turbo',at:Date.now()},...datos});
    }""", [meta, campos, WEB])
    p.wait_for_function("()=>!!SUB.metaSubscription")
    p.wait_for_timeout(80)


def suscripciones(p):
    return [a for a in cola(p) if a[0] == "trackSingle" and a[2] == "Subscribe"]


def cola(p):
    # Banco bloquea fbevents.js. La cola conserva todas las llamadas del píxel real.
    return p.evaluate("()=>window.fbq.queue.map(a=>Array.from(a))")


with Banco() as b:
    for plan in ("prueba", "nitro"):
        datos, usuario = negocio()
        p = abrir_app(b, datos, usuario, plan, ruta="/app/?pago=ok&value=4900", sin_sw=True)
        b.ok("El retorno muestra ayuda y limpia la URL · " + plan,
             "Polar confirma el pago" in texto_hoja(p) and "pago=ok" not in p.url, texto_hoja(p))
        b.ok("El retorno solo registra la visita en el píxel histórico · " + plan, cola(p) == INICIO, cola(p))
        p.reload()
        b.ok("Una recarga tampoco registra ventas · " + plan,
             esperar(p, "()=>!!window.B") and cola(p) == INICIO and not p.errs, p.errs)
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
         cola(p) == INICIO + [["trackSingle", HISTORICO, "CompleteRegistration",
                               {"content_name": "barberia", "status": True}]] and not p.errs, [cola(p), p.errs])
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
        "keepalive": True, "credentials": "omit", "referrerPolicy": "no-referrer",
        "body": {"idToken": "token-falso", "fbp": "fb.1.1730000000000.12345", "fbc": "fb.1.1730000000000.ejemplo_abc-123"}
    }], p.evaluate("avisos"))
    p.reload()
    p.wait_for_function("()=>!!window.SUB")
    cobro(p, {"fromCache": True})
    b.ok("El dato en caché aún no activa Citaly Web", cola(p) == INICIO)
    p.evaluate("""()=>{__META_SNAPSHOT['subs/U1']={hasPendingWrites:true};__EXTERNO('subs/U1',{})}""")
    p.wait_for_timeout(100)
    b.ok("Una escritura pendiente tampoco activa Citaly Web", cola(p) == INICIO)
    p.evaluate("""()=>{__META_SNAPSHOT['subs/U1']={};__EXTERNO('subs/U1',{})}""")
    esperar(p, "()=>fbq.queue.some(a=>a[2]==='Subscribe')")
    inicio_web = [["set", "autoConfig", False, WEB], ["init", WEB]]
    evento = ["trackSingle", WEB, "Subscribe", {"value": 20.55, "currency": "USD", "content_name": "turbo"},
              {"eventID": "citaly_prueba"}]
    b.ok("Solo al confirmar inicializa Citaly Web sin eventos automáticos y envía importe e id del Worker",
         cola(p) == INICIO + inicio_web + [evento], cola(p))
    cobro(p, months=2)
    b.ok("Un cambio posterior no duplica el evento", len(suscripciones(p)) == 1 and not p.errs, p.errs)
    p.reload()
    p.wait_for_function("()=>!!window.SUB")
    cobro(p)
    b.ok("Recargar no vuelve a medir ni inicia Citaly Web", cola(p) == INICIO)
    p.context.close()

    p = cuenta(b)
    p.evaluate("()=>payInfo('turbo')")
    tarjeta(p)
    cobro(p, metaSubscription=dict(id="citaly_anterior", value=1, currency="USD", plan="turbo",
                                   at=p.evaluate("Date.now()")))
    b.ok("El recibo anterior a la migración conserva solo el destino original", cola(p) == INICIO + [[
        "trackSingle", HISTORICO, "Subscribe", {"value": 1, "currency": "USD", "content_name": "turbo"},
        {"eventID": "citaly_anterior"}]], cola(p))
    for ident in ("citaly_uno", "citaly_dos"):
        p.evaluate("()=>payInfo('turbo')")
        tarjeta(p)
        cobro(p, metaSubscription=dict(dataset=WEB, eventId=ident, value=1, currency="USD", plan="turbo",
                                       at=p.evaluate("Date.now()")))
    b.ok("Dos recibos web distintos en una sesión comparten un solo inicio de Citaly Web",
         cola(p).count(["init", WEB]) == 1 and
         [(a[1], a[4]["eventID"]) for a in suscripciones(p)] ==
         [(HISTORICO, "citaly_anterior"), (WEB, "citaly_uno"), (WEB, "citaly_dos")], cola(p))
    p.context.close()

    # La pestaña se cierra con el POST aún pendiente. Tomar la foto dentro del mismo turno
    # del clic, antes de que el navegador pueda resolver una promesa o renovar la sesión.
    p = cuenta(b)
    p.evaluate("""()=>{
        window.__PAGO_LENTO=true;window.pedidos=0;
        __USER.getIdToken=()=>Promise.resolve('memoria-'+(++pedidos));
        payInfo('nitro',true);
    }""")
    b.ok("Al abrir prepara la sesión sin contactar al Worker", p.evaluate("pedidos===1&&!avisos.length"))
    r = p.evaluate("""()=>{
        document.cookie='_fbp=fb.1.1730000000000.12345.sufijo';
        document.cookie='_fbc=fb.1.1730000000000.abc.def-123';
        const a=document.getElementById('piCard');
        let abre=false;
        a.addEventListener('click',e=>{abre=!e.defaultPrevented;e.preventDefault()},{once:true});
        a.click();
        return {abre:abre&&a.target==='_blank'&&a.href.startsWith('https://buy.polar.sh/'),
                pedidos,avisos:avisos.slice(),plan:JSON.parse(localStorage.getItem('citaly_meta_checkout:U1')).plan,
                guardado:[localStorage,sessionStorage].some(s=>JSON.stringify(s).includes('memoria-1'))};
    }""")
    p.close()
    p.context.close()
    b.ok("Cierre inmediato con aviso iniciado en el clic, sin guardar el token ni bloquear Polar",
         r["abre"] and r["pedidos"] == 1 and r["plan"] == "nitro" and not r["guardado"] and
         len(r["avisos"]) == 1 and r["avisos"][0]["keepalive"] is True, r)
    b.ok("Lee las cookies con sufijo en el clic y no al abrir la hoja", r["avisos"] and r["avisos"][0]["body"] ==
         {"idToken": "memoria-1", "fbp": "fb.1.1730000000000.12345.sufijo", "fbc": "fb.1.1730000000000.abc.def-123"}, r)

    p = cuenta(b)
    p.evaluate("""()=>{
        window.pedidos=0;
        __USER.getIdToken=()=>Promise.resolve('corto-'+(++pedidos));
        document.cookie='_fbp=fb.1.1730000000000.'+'1'.repeat(420);
        document.cookie='_fbc=fb.1.1730000000000.'+'2'.repeat(421);
        payInfo('arranque');
    }""")
    p.evaluate("()=>{const antes=Date.now;Date.now=()=>antes()+120000}")
    b.ok("Tras dos minutos pide un token vigente y respeta el límite de 420 del servidor",
         tarjeta(p) and p.evaluate("avisos[0].body") ==
         {"idToken": "corto-2", "fbp": "fb.1.1730000000000." + "1"*420})
    p.evaluate("""()=>{
        avisos.length=0;
        __USER.getIdToken=()=>++pedidos===3?Promise.reject(new Error('precarga fallida')):Promise.resolve('recuperado');
        payInfo('turbo');
    }""")
    b.ok("Si falla la precarga, vuelve a pedir sesión al tocar la tarjeta",
         tarjeta(p) and p.evaluate("avisos[0].body.idToken==='recuperado'") and not p.errs, p.errs)
    p.context.close()

    p = cuenta(b)
    p.evaluate("()=>{payInfo('arranque');window.anterior=document.getElementById('piCard').onclick;payInfo('turbo')}")
    p.evaluate("()=>anterior()")
    b.ok("El botón de un plan anterior no inicia el pago medido", not p.evaluate("avisos"))
    p.evaluate("()=>{turnoSesion++}")
    b.ok("No reutiliza la precarga de otra sesión del mismo titular", tarjeta(p) and not p.evaluate("avisos"))
    p.evaluate("""()=>{
        __USER.getIdToken=()=>new Promise(resolve=>{window.resolver=resolve});
        payInfo('turbo');
    }""")
    b.ok("Mientras espera el token permite abrir Polar", tarjeta(p))
    p.evaluate("()=>{__USER.uid='otraCuenta';resolver('tardío')}")
    b.ok("Si cambió la cuenta no se envía el token tardío", not p.evaluate("avisos") and not p.errs, p.errs)
    p.context.close()

    p = cuenta(b)
    p.evaluate("()=>payInfo('turbo')")
    tarjeta(p)
    b.ok("Sin cookies, no inventa identificadores", p.evaluate("avisos[0].body") == {"idToken": "token-falso"})
    for invalido in (dict(demo=True), dict(status="trial"), dict(status="suspended")):
        cobro(p, **invalido)
    for invalido in (dict(value=0), dict(value=-1), dict(value="1"), dict(currency="usd"),
                     dict(eventId="email@ejemplo.test"), dict(plan="nitro"), dict(at=1),
                     dict(dataset="999999999999999"), dict(dataset=HISTORICO), dict(dataset=None),
                     dict(id="citaly_anterior"), dict(eventId=None),
                     dict(at=p.evaluate("Date.now()+3600000"))):
        cobro(p, metaSubscription=dict(dict(dataset=WEB, eventId="citaly_ok", value=1, currency="USD", plan="turbo",
                                          at=p.evaluate("Date.now()")), **invalido))
    cobro(p, metaSubscription=dict(id="citaly_anterior", dataset="999999999999999", value=1,
                                   currency="USD", plan="turbo", at=p.evaluate("Date.now()")))
    b.ok("Una demo, prueba, pausa, destino desconocido o recibo inválido no activa Citaly Web", cola(p) == INICIO, cola(p))
    p.evaluate("()=>{payInfo('turbo');document.getElementById('piMeta').click();payInfo('turbo')}")
    b.ok("La opción de no compartir persiste", not p.is_checked("#piMeta") and tarjeta(p))
    b.ok("Al desactivarla invalida el contexto sin cookies", p.evaluate("avisos.at(-1).body") == {"idToken":"token-falso","off":True})
    cobro(p)
    b.ok("No activa Citaly Web tras desactivarla", cola(p) == INICIO)
    p.context.close()

    for clave, valor in (("globalPrivacyControl", "true"), ("doNotTrack", "'1'")):
        p = cuenta(b, "Object.defineProperty(navigator,'%s',{value:%s});" % (clave, valor))
        p.evaluate("()=>{document.cookie='_fbp=fb.1.1730000000000.12345';payInfo('turbo')}")
        b.ok(clave + " desactiva compartir y mantiene el enlace de pago",
             p.is_disabled("#piMeta") and not p.is_checked("#piMeta") and tarjeta(p))
        cobro(p)
        b.ok(clave + " envía solo la baja y no carga Citaly Web", cola(p) == INICIO and
             p.evaluate("avisos[0].body") == {"idToken":"token-falso","off":True})
        p.context.close()

    p = cuenta(b)
    cobro(p)
    b.ok("No se mide en un dispositivo ajeno sin inicio de checkout", cola(p) == INICIO)
    p.evaluate("()=>{ROL='equipo';payInfo('turbo')}")
    b.ok("Un miembro del equipo no puede iniciar medición", not p.query_selector("#piMeta") and tarjeta(p) and
         not p.evaluate("avisos") and not p.errs, p.errs)
