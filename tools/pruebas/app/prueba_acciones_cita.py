"""Botones de las citas en el celular (reporte de Esteban, 29 nov): «Confirmar», «Cobrar», el estado y lo demás
salían en una fila que había que deslizar de lado (Laca y Perla) o sueltos y de distinto ancho (los otros temas).

Revisa, en 360, 384, 390, 393, 412 y 430 px y en claro, oscuro, claro con foto de fondo, Laca y Perla (o solo el tema de TEMA=), con citas en TODOS los
estados (por confirmar desde el link, confirmada, lista pagada, lista debiendo, adelanto, por cotizar en ₡0, sin
teléfono, a domicilio con mapa, con «¿Quién atiende?», no vino, cancelada; algunas con las marcas de los WhatsApp automáticos):
- tarjetas del día (.ja), tarjeta «Próxima» (#hero .hrow), aviso de por confirmar (#pend), hoja de la cita (.qa)
  y hoja del cliente (.qa);
- ninguna fila necesita deslizarse de lado (scrollWidth <= clientWidth) ni la página se ensancha;
- cada botón queda entero dentro de la pantalla y de su fila, ninguno se monta en otro, ninguno corta su texto
  (en el estado se mide el texto con la letra real);
- en las tarjetas y en «Próxima»: cuadrícula pareja (mismo ancho, 44 px o más de alto) y Confirmar/Recordar primero;
- las marcas de los recordatorios automáticos («✅ Confirmó que llega», «⚠️ Avisó que no puede llegar», enviados / no salió)
  se ven junto a «👤 …» de «Elegir con quién», enteras y dentro de su tarjeta; en la hoja de la cita salen #jWa y #jWho juntos.
"""
import datetime, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, html_mal, VIGIA, PLANES

HOY = datetime.date.today().isoformat()
TEMAS = ["claro", "oscuro", "color"]  # color = claro con un color elegido por el dueño
ANCHOS = (360, 384, 390, 393, 412, 430)  # iPhone y Android comunes (el video de Esteban: Android)


def citas():
    J = {}
    prox = "16:30"  # el resto de las citas ya pasó a las 16:00 del reloj de prueba

    def j(i, **k):
        x = {"id": i, "cli": "Cliente " + i, "tel": "8888%04d" % (len(J) + 1), "items": ["Lavado básico"], "lines": [{"n": "Lavado básico", "p": 8000}],
             "date": HOY, "time": "09:00", "dur": 60, "sub": 8000, "disc": 0, "fee": 0, "total": 8000, "st": "Confirmada", "at": 1, "src": "app"}
        x.update(k)
        J["biz/U1/jobs/" + i] = x
    j("PC", cli="María Fernanda de los Ángeles Rodríguez Solano", st="Por confirmar", web=True, time="07:00", ubic="9.99,-84.11",
      addr="Barrio Los Ángeles, 200 m norte de la iglesia", note="Trae el carro con barro, ojo con los focos")
    j("CF", cli="Carlos Mora", time="08:00", who="Luis", wk=1, ubic="9.98,-84.10", waC=1, waR=1, waRd=HOY, waA="si", waAt=1, waAd=HOY + " 08:00")
    j("LP", cli="Ana Pagada", st="Lista", time="09:00", pays=[{"m": "SINPE", "a": 8000, "at": 1}])
    j("LD", cli="Pedro Debe", st="Lista", time="10:00", total=1250000, pays=[{"m": "Efectivo", "a": 20000, "at": 1}])
    j("ST", cli="Sin Teléfono", tel="", time="11:00", waE="tel")
    j("CO", cli="Por Cotizar", time="12:00", total=0, sub=0, items=["Refrigeración (por cotizar)"])
    j("AD", cli="Adelanto", time="13:00", total=1250000, pays=[{"m": "SINPE", "a": 300000, "at": 1}], waR=1, waRd=HOY, waA="no", waAt=1, waAd=HOY + " 13:00")
    j("NV", cli="No Vino", st="No vino", time="14:00")
    j("CA", cli="Cancelada", st="Cancelada", time="15:00")
    j("NX", cli="Próximo Cliente", time=prox, ubic="9.97,-84.12")
    return J


# Una misma «Próxima» incluso al correr en UTC o a medianoche. Hora de Costa Rica.
MS = int(datetime.datetime.fromisoformat(HOY + "T16:00:00-06:00").timestamp() * 1000)
RELOJ = """{const Original=Date;window.Date=class extends Original{
 constructor(...args){super(...(args.length?args:[%d]))} static now(){return %d}
}}""" % (MS, MS)


def clasica(b, d, u, plan, ancho, t):
    p = b.abrir("/app/?entrada=0&sencilla=0", dict(d, **{"subs/U1": PLANES[plan]}), u,
                antes=VIGIA + RELOJ + tema_js(t), ancho=ancho, espera=0)
    p.set_default_timeout(8000)
    p.locator("#dayList .ja").first.wait_for()
    return p


def cerrar_aviso(p):
    if p.is_visible(".nban.on .nbx"):
        p.click(".nban.on .nbx")
    p.evaluate("()=>window.scrollTo(0,0)")
    p.wait_for_timeout(300)


def datos(domicilio=True, quien=True):
    kw = {"home": domicilio, "rev": True}
    if quien:
        kw.update(quien=True, quienAt=1, lanes=2, pros=[{"k": 0, "n": "Carlos", "sv": [], "days": []}, {"k": 1, "n": "Luis", "sv": [], "days": []}])
    d, u = negocio(**kw)
    d.update(citas())
    return d, u


def tema_js(t):
    if t == "color":
        return "try{localStorage.setItem('citaly_mode','light');localStorage.setItem('citaly_ap',JSON.stringify({acc:'#d4a017'}))}catch(e){};"
    return "try{localStorage.setItem('citaly_mode',%s)}catch(e){};" % json.dumps("dark" if t == "oscuro" else "light")


# Marcas de los WhatsApp automáticos en las tarjetas: texto, «👤 …» al lado y que quepan enteras en su tarjeta.
MARCAS = r"""()=>{var W=innerWidth,o={};['CF','AD','ST'].forEach(function(id){var c=document.querySelector('.job[data-id="'+id+'"]');if(!c){o[id]=null;return}
  var cr=c.getBoundingClientRect(),who=c.querySelector('.jwho');
  o[id]={who:who?who.textContent.trim():'',wa:[].map.call(c.querySelectorAll('.wamk'),function(x){var r=x.getBoundingClientRect();
    return [x.textContent.trim(),r.width>0&&r.height>0&&r.left>=cr.left-0.5&&r.right<=cr.right+0.5&&r.right<=W+0.5&&x.scrollWidth<=x.clientWidth+1]})}});return o}"""
MARCAS_OK = {"CF": {"who": "👤 Luis", "wa": [["✅ Confirmó que llega", True]]},
             "AD": {"who": "👤 Sin asignar", "wa": [["⚠️ Avisó que no puede llegar", True]]},
             "ST": {"who": "👤 Sin asignar", "wa": [["No salió el WhatsApp automático: ese número no tiene WhatsApp", True], ["✏️ Corregir el número", True]]}}

# Revisa las filas de botones que se ven. tipo: "grid" = además cuadrícula pareja (tarjetas y «Próxima»).
REVISA = r"""(sel)=>{
  var W=innerWidth,mal=[],x=document.createElement('canvas').getContext('2d');
  var filas=[].filter.call(document.querySelectorAll(sel),function(f){return f.getClientRects().length&&f.offsetWidth>0});
  function nom(e){return (e.tagName==='SELECT'?'[estado] '+e.options[e.selectedIndex].text:(e.textContent||'').trim()).slice(0,30)}
  filas.forEach(function(f){
    var fr=f.getBoundingClientRect(),donde=(f.closest('[data-id]')||f.closest('.jc')&&f.closest('.jc').querySelector('[data-id]')||{getAttribute:function(){return ''}}).getAttribute('data-id')||f.className;
    if(f.scrollWidth>f.clientWidth+1)mal.push(donde+': la fila se desliza de lado ('+f.scrollWidth+' > '+f.clientWidth+')');
    if(fr.left<-0.5||fr.right>W+0.5)mal.push(donde+': la fila se sale de la pantalla');
    var bs=[].filter.call(f.children,function(e){return /^(A|BUTTON|SELECT)$/.test(e.tagName)&&e.getClientRects().length});
    var rs=bs.map(function(e){return e.getBoundingClientRect()});
    bs.forEach(function(e,i){var r=rs[i],c=getComputedStyle(e);
      if(r.width<1||r.height<1)mal.push(donde+': «'+nom(e)+'» sin tamaño');
      if(r.left<-0.5||r.right>W+0.5)mal.push(donde+': «'+nom(e)+'» se sale de la pantalla ('+Math.round(r.left)+'..'+Math.round(r.right)+')');
      if(r.left<fr.left-0.5||r.right>fr.right+0.5)mal.push(donde+': «'+nom(e)+'» se sale de su fila');
      if(e.tagName==='SELECT'){x.font=c.fontWeight+' '+c.fontSize+' '+c.fontFamily;var t=e.options[e.selectedIndex].text,tw=x.measureText(t).width,libre=e.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight)-20;
        if(tw>libre+0.5)mal.push(donde+': el estado «'+t+'» se corta ('+Math.round(tw)+' > '+Math.round(libre)+')')}
      else if(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1)mal.push(donde+': «'+nom(e)+'» corta su texto');
      for(var k=i+1;k<bs.length;k++){var q=rs[k];if(Math.min(r.right,q.right)-Math.max(r.left,q.left)>0.5&&Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>0.5)mal.push(donde+': «'+nom(e)+'» se monta en «'+nom(bs[k])+'»')}
    });
    if(f.matches('#dayList .ja,#hero .hrow')&&bs.length>1){
      var col=Math.min.apply(null,rs.map(function(r){return r.width}));
      bs.forEach(function(e,i){var r=rs[i];if(r.height<43.5)mal.push(donde+': «'+nom(e)+'» mide '+Math.round(r.height)+' px de alto (< 44)');
        if(Math.abs(r.width-col)>1&&Math.abs(r.width-fr.width+parseFloat(getComputedStyle(f).paddingLeft)+parseFloat(getComputedStyle(f).paddingRight))>1)mal.push(donde+': «'+nom(e)+'» de otro ancho ('+Math.round(r.width)+' vs '+Math.round(col)+')')});
      var orden=bs.map(function(e,i){return [rs[i].top,rs[i].left,e]}).sort(function(a,b){return Math.abs(a[0]-b[0])>2?a[0]-b[0]:a[1]-b[1]});
      var wa=bs.filter(function(e){return e.classList.contains('wa')})[0];
      if(f.matches('.ja')&&wa&&orden[0][2]!==wa)mal.push(donde+': «'+nom(wa)+'» no va de primero');
    }
  });
  if(document.documentElement.scrollWidth>W+1)mal.push('la página se ensancha ('+document.documentElement.scrollWidth+' > '+W+')');
  return {n:filas.length,mal:mal}}"""

def sencilla(b, t, plan="nitro", anchos=ANCHOS):
    d, u = datos(domicilio=plan == "nitro", quien=plan == "nitro")
    p = abrir_app(b, d, u, plan, ancho=anchos[0], antes=RELOJ + tema_js(t), espera=3800)
    p.set_default_timeout(8000)
    cerrar_aviso(p)
    p.click('#snAg [data-a="alterna"][aria-expanded="false"]')
    for ancho in anchos:
        p.set_viewport_size({"width": ancho, "height": 850})
        p.wait_for_timeout(300)
        etiqueta = "[Sencilla · %s · %s · %d px] " % (plan, t, ancho)
        filas = p.locator("#snAg .sn-fi:visible, #snPx .sn-qu [data-a=abre]:visible")
        ids = filas.evaluate_all("es=>es.map(e=>e.dataset.i).sort()")
        r = p.evaluate(REVISA, "#snAg .sn-fi, #snPx .sn-qu, #snPx .sn-dos")
        b.ok(etiqueta + "diez citas, próxima y confirmación visibles sin desbordes",
             ids == sorted(k.split("/")[-1] for k in d if "/jobs/" in k) and r["n"] >= 10 and not r["mal"]
             and p.is_visible('#snPx [data-i="NX"]') and p.is_visible('#snAg [data-a="conf"][data-i="PC"]')
             and not p.is_visible("#dayList .ja"), [ids, r])
        if plan == "nitro":
            for i, clase, texto, persona in (("CF", "sn-si", "Confirmó que llega", "Luis"),
                                             ("AD", "sn-nn", "Avisó que no puede llegar", "Sin asignar")):
                tarjeta = p.locator('#snAg .sn-fi[data-i="%s"]' % i)
                marca = tarjeta.locator("." + clase)
                b.ok(etiqueta + "respuesta y responsable de " + i,
                     marca.is_visible() and marca.inner_text() == texto and persona in tarjeta.inner_text()
                     and marca.evaluate("e=>e.scrollWidth<=e.clientWidth+1"), tarjeta.inner_text())
    # La vista ampliada también debe permitir leer el motivo y corregir el teléfono.
    p.click('#snAg [data-a="mas"]')
    p.locator("#dayList .ja").first.wait_for()
    r = p.evaluate(REVISA, "#dayList .ja, #hero .hrow, #pend .pbtns")
    b.ok(etiqueta + "Semana, mes y más muestra la cuadrícula entera", r["n"] >= 10 and not r["mal"], r)
    if plan == "nitro":
        m = p.evaluate(MARCAS)
        b.ok(etiqueta + "marcas completas en la vista ampliada", m == MARCAS_OK, m)
    b.ok(etiqueta + "sin errores", not p.errs and not html_mal(p), p.errs[:2])
    p.context.close()


with Banco() as b:
    for t in TEMAS:
        sencilla(b, t)
    sencilla(b, TEMAS[0], "arranque", (360,))

    for t in TEMAS:
        for ancho in ANCHOS:
            d, u = datos()
            p = clasica(b, d, u, "nitro", ancho, t)
            cerrar_aviso(p)
            r = p.evaluate(REVISA, "#dayList .ja, #hero .hrow, #pend .pbtns")
            b.ok("[%s · %d px] Agenda: tarjetas del día, «Próxima» y por confirmar ordenadas, sin deslizar de lado (%d filas)" % (t, ancho, r["n"]),
                 r["n"] >= 10 and not r["mal"], r["mal"][:6])
            m = p.evaluate(MARCAS)
            b.ok("[%s · %d px] Agenda: marcas de WhatsApp automático junto a «¿Quién atiende?», enteras y dentro de su tarjeta" % (t, ancho), m == MARCAS_OK, m)
            malos = []
            for jid in ("PC", "CF", "LP", "LD", "ST", "CO", "AD", "NV"):
                p.evaluate("id=>{closeSheet(true);openJob(JOBS.filter(x=>x._id===id)[0])}", jid)
                p.wait_for_timeout(450)
                r = p.evaluate(REVISA, "#shC .qa")
                malos += ["%s: %s" % (jid, m) for m in r["mal"]] + ([] if r["n"] or jid == "ST" else ["%s: no salió la fila de acciones" % jid])
            p.evaluate("()=>{closeSheet(true);openJob(JOBS.filter(x=>x._id==='CF')[0])}"); p.wait_for_timeout(450)
            hj = p.evaluate("()=>{var a=document.getElementById('jWa'),w=document.getElementById('jWho');return [a?a.innerText.trim():'',w?w.options[w.selectedIndex].text:'']}")
            b.ok("[%s · %d px] Hoja de la cita: «El cliente confirmó que llega» (#jWa) y «¿Quién atiende?» = Luis (#jWho), juntos" % (t, ancho),
                 hj[0].startswith("✅ El cliente confirmó que llega") and hj[1].startswith("Luis"), hj)
            p.evaluate("()=>closeSheet(true)")
            b.ok("[%s · %d px] Hoja de cada cita: botones enteros, sin montarse ni deslizar" % (t, ancho), not malos, malos[:6])
            p.evaluate("()=>{go('clientes')}"); p.wait_for_timeout(400)
            p.locator("#cList .cl").first.click(); p.wait_for_timeout(500)
            r = p.evaluate(REVISA, "#shC .qa")
            b.ok("[%s · %d px] Hoja del cliente: botones enteros, sin montarse ni deslizar" % (t, ancho), r["n"] >= 1 and not r["mal"], r["mal"][:6])
            b.ok("[%s · %d px] sin errores de JS ni HTML roto" % (t, ancho), not p.errs and not html_mal(p), (p.errs, html_mal(p)[:1]))
            p.context.close()

    # Sin domicilio ni «Elegir con quién»: menos botones, la cuadrícula sigue pareja
    for t in TEMAS[:1]:
        d, u = datos(domicilio=False, quien=False)
        p = clasica(b, d, u, "arranque", 360, t)
        cerrar_aviso(p)
        r = p.evaluate(REVISA, "#dayList .ja, #hero .hrow, #pend .pbtns")
        b.ok("[%s · 360 px · Arranque sin domicilio] tarjetas ordenadas, sin deslizar de lado" % t, r["n"] >= 9 and not r["mal"], r["mal"][:6])
        p.context.close()

    # Tarjeta «Próxima» con solo «Voy en camino» y «Pedir ubicación» (cliente a domicilio sin ubicación, como en el video)
    for t in TEMAS:
        d, u = negocio(home=True)
        x = citas()["biz/U1/jobs/NX"]; x.pop("ubic", None); d["biz/U1/jobs/NX"] = x
        p = clasica(b, d, u, "nitro", 360, t)
        cerrar_aviso(p)
        r = p.evaluate(REVISA, "#hero .hrow")
        lado = p.evaluate("()=>{var a=[].map.call(document.querySelectorAll('#hero .hrow a'),e=>e.getBoundingClientRect());return a.length===2&&Math.abs(a[0].top-a[1].top)<1&&Math.abs(a[0].width-a[1].width)<1}")
        b.ok("[%s · 360 px] «Próxima»: Voy en camino y Pedir ubicación lado a lado, del mismo ancho" % t, r["n"] == 1 and not r["mal"] and lado, r["mal"][:4])
        p.context.close()

    # En la compu la fila sigue siendo una cuadrícula que no se sale (más botones por renglón)
    d, u = datos()
    p = abrir_app(b, d, u, "nitro", ancho=1280, antes=tema_js(TEMAS[-1]))
    r = p.evaluate(REVISA, "#dayList .ja")
    por_renglon = p.evaluate("()=>{var f=document.querySelector('#dayList .ja'),t=[].map.call(f.children,e=>Math.round(e.getBoundingClientRect().top));return t.filter(x=>x===t[0]).length}")
    b.ok("[%s · 1280 px] Compu: botones ordenados, 3 o más por renglón" % TEMAS[-1], not r["mal"] and por_renglon >= 3, (r["mal"][:4], por_renglon))
    p.context.close()
