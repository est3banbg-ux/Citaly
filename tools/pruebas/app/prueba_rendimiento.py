"""App más rápida (29 nov 2026): lo que se cambió para ganar velocidad NO cambia lo que se ve ni lo que hace.
- Nombre de arriba (fitBn): da la MISMA letra que el método de antes (bajar de 1 px en 1 px) con nombres cortos, largos y
  de una sola palabra, en varios anchos; y si nada cambió no vuelve a medir (no toca el estilo).
- Lo que llega de Firestore se dibuja una vez por cuadro (renderSoon): varios avisos juntos = un solo render, y queda
  igual que un render directo.
(Con Laca/Perla, premium.js envuelve los emojis justo después de cada dibujo: por eso se compara un momento después.)
- Fundido solo la primera vez («ya»): después, rehacer la agenda no re-anima tarjetas; el contenido queda igual.
- Barra de «hoy»: al volver a dibujar arranca donde estaba (no crece otra vez desde 0) y termina en el mismo ancho.
- Buscador de clientes con espera de 120 ms: mismas personas que la búsqueda de siempre, un solo dibujo por ráfaga.
- Tiempos: hoja .34 s / .24 s, grupo .32 s / .26 s, y el botón del grupo se puede tocar mientras la página se va.
- «Reducir movimiento» sigue igual (hojas con fundido .2 s)."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, html_mal, dia

VIEJO = """(name)=>{var h=document.getElementById('bn');h.textContent=name;h.style.fontSize="";var w=h.clientWidth;var r;
  if(!w||h.scrollWidth<=w){r=parseFloat(getComputedStyle(h).fontSize)}else{
  var fs=parseFloat(getComputedStyle(h).fontSize)||34;fs=Math.max(22,Math.floor(fs*w/h.scrollWidth));h.style.fontSize=fs+"px";
  while(fs>22&&h.scrollWidth>h.clientWidth){fs--;h.style.fontSize=fs+"px"}r=parseFloat(getComputedStyle(h).fontSize)}
  h.style.fontSize="";return r}"""
NUEVO = """(name)=>{B.name=name;render();return parseFloat(getComputedStyle(document.getElementById('bn')).fontSize)}"""
NOMBRES = ["Taller", "Detailing Prueba Rendimiento", "Lavacar y Detailing El Gran Pulido de Alajuela", "Supercalifragilisticoespialidoso",
           "Barbería Don José · Cortes y Barbas Premium de San José Centro"]


def jobs_hoy(n=6):
    d = {}
    for i in range(n):
        d["biz/U1/jobs/H%d" % i] = {"id": "H%d" % i, "cli": "Cliente %d" % i, "tel": "8800000%d" % i, "items": ["Lavado básico"], "lines": [{"n": "Lavado básico", "p": 8000}],
                                    "date": dia(0, saltar_domingo=False), "time": "%02d:00" % (7 + i), "dur": 60, "sub": 8000, "disc": 0, "fee": 0, "total": 8000,
                                    "st": "Lista" if i < 2 else "Confirmada", "at": 1}
    return d


with Banco() as b:
    datos, usuario = negocio()
    datos.update(jobs_hoy())
    # fitBn, la tarjeta de hoy y la barra pertenecen al diseño clásico.
    for ancho in (320, 390, 800):
        p = abrir_app(b, datos, usuario, "nitro", ruta="/app/?sencilla=0", ancho=ancho)
        p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click()}")
        p.locator("#bn").wait_for(state="visible")
        mal = []
        for nom in NOMBRES:
            nuevo = p.evaluate(NUEVO, nom)
            viejo = p.evaluate(VIEJO, nom)
            p.evaluate(NUEVO, nom)  # deja el nombre puesto con el método nuevo
            if nuevo != viejo:
                mal.append((nom, viejo, nuevo))
        b.ok("[%d px] el nombre de arriba queda con la misma letra que con el método de antes (%d nombres)" % (ancho, len(NOMBRES)), not mal, mal)
        p.context.close()

    p = abrir_app(b, datos, usuario, "nitro", ruta="/app/?sencilla=0", ancho=390)
    p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click()}")
    p.wait_for_timeout(300)
    # sin cambios: render() no vuelve a medir el nombre (no toca su estilo ni su texto)
    toques = p.evaluate("""()=>new Promise(r=>{var n=0,mo=new MutationObserver(m=>{n+=m.length});mo.observe(document.getElementById('bn'),{attributes:true,childList:true,characterData:true,subtree:true});
        render();render();go('agenda');setTimeout(()=>{mo.disconnect();r(n)},50)})""")
    b.ok("Si nada cambió, dibujar otra vez no vuelve a medir ni tocar el nombre", toques == 0, toques)
    cambia = p.evaluate("""()=>{var h=document.getElementById('bn');B.name='Lavacar y Detailing El Gran Pulido de Alajuela Centro';render();var a=h.style.fontSize;
        B.name='Taller';render();return [a,h.style.fontSize,h.textContent]}""")
    b.ok("Si cambia el nombre sí se vuelve a medir (largo achica, corto vuelve al tamaño normal)", cambia[0] != "" and cambia[1] == "" and cambia[2] == "Taller", cambia)

    # Firestore: varios avisos juntos = un solo dibujo, y queda igual que un render directo
    r = p.evaluate("""async()=>{var n=0,f=window.render;window.render=function(){n++;return f.apply(this,arguments)};
        var db=firebase.firestore(),bt=db.batch();bt.set(db.doc('biz/U1/jobs/H3'),{note:'nota nueva'},{merge:true});bt.set(db.doc('biz/U1'),{tagline:'Algo nuevo'},{merge:true});
        bt.set(db.doc('subs/U1'),{months:2},{merge:true});await bt.commit();
        await new Promise(x=>setTimeout(x,30));await new Promise(x=>requestAnimationFrame(()=>setTimeout(x,0)));
        var a=[document.getElementById('dayList').innerText,document.getElementById('hero').innerText,document.getElementById('pend').innerText];
        f();await new Promise(x=>setTimeout(x,80));var c=[document.getElementById('dayList').innerText,document.getElementById('hero').innerText,document.getElementById('pend').innerText];
        window.render=f;return {n:n,igual:JSON.stringify(a)===JSON.stringify(c),nota:a[0].indexOf('nota nueva')>=0}}""")
    b.ok("Tres avisos de Firestore en el mismo momento = un solo dibujo", r["n"] == 1, r)
    b.ok("…y la agenda queda igual que con un dibujo directo (con la nota nueva)", r["igual"] and r["nota"], r)
    b.ok("render() directo sigue siendo inmediato", p.evaluate("()=>{B.name='Inmediato';render();return document.getElementById('bn').textContent==='Inmediato'}"))

    # fundido solo la primera vez
    p.wait_for_timeout(700)
    r = p.evaluate("""async()=>{var html=document.documentElement.classList.contains('ya');var a=document.getElementById('dayList').innerHTML;renderAg();
        await new Promise(x=>setTimeout(x,80));var b2=document.getElementById('dayList').innerHTML,cs=getComputedStyle(document.querySelector('#dayList .jc'));
        var corr=document.getAnimations().filter(x=>x.animationName==='fade'&&x.effect.target.closest('#dayList,#hero')).length;
        return {ya:html,igual:a===b2,anim:cs.animationName,corr:corr,clase:document.querySelector('#dayList .jc').classList.contains('fade')}}""")
    b.ok("Después de la primera pintada <html> lleva «ya»", r["ya"], r)
    b.ok("Volver a dibujar la agenda deja el mismo contenido (mismo HTML, la clase fade sigue)", r["igual"] and r["clase"], r)
    b.ok("…pero ya no re-anima las tarjetas ni «hoy»", r["anim"] == "none" and r["corr"] == 0, r)

    # barra de hoy: arranca donde estaba y termina en el mismo ancho (2 de 6 = 33,3…%)
    r = p.evaluate("""()=>new Promise(res=>{var w0=document.getElementById('hb').style.width;renderHero();var w1=document.getElementById('hb').style.width;
        requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(()=>res({w0:w0,w1:w1,w2:document.getElementById('hb').style.width}),30)))})""")
    b.ok("Barra de hoy: al volver a dibujar arranca donde estaba (no desde 0) y queda en el mismo ancho", r["w0"] and r["w1"] == r["w0"] and r["w2"] == r["w0"] and r["w0"].startswith("33.3"), r)

    # buscador de clientes: espera 120 ms, un solo dibujo y las mismas personas que la búsqueda de siempre
    p.evaluate("()=>go('clientes')"); p.wait_for_timeout(300)
    r = p.evaluate("""async()=>{var n=0,f=window.renderCli;window.renderCli=function(){n++;return f.apply(this,arguments)};var q=document.getElementById('cq');
        for(const ch of 'clie'){q.value+=ch;q.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(x=>setTimeout(x,20))}
        var antes=n;await new Promise(x=>setTimeout(x,250));
        var lista=[...document.querySelectorAll('#cList .cl b')].map(e=>e.textContent);f();var directo=[...document.querySelectorAll('#cList .cl b')].map(e=>e.textContent);
        window.renderCli=f;q.value='';f();return {mientras:antes,total:n,lista:lista,directo:directo}}""")
    b.ok("Buscador de clientes: mientras se escribe no rehace la lista; al parar, un solo dibujo", r["mientras"] == 0 and r["total"] == 1, r)
    b.ok("…con las mismas personas que la búsqueda de siempre", r["lista"] == r["directo"] and len(r["lista"]) > 0, r)

    # tiempos de las animaciones
    p.evaluate("()=>go('agenda')"); p.wait_for_timeout(300)
    p.evaluate("()=>openSet('svc')"); p.wait_for_timeout(50)
    d1 = p.evaluate("()=>[getComputedStyle(document.querySelector('#sh .pn')).animationDuration,getComputedStyle(document.querySelector('#sh .bd')).animationDuration]")
    p.wait_for_timeout(500)
    p.evaluate("()=>closeSheet()")
    d2 = p.evaluate("()=>getComputedStyle(document.querySelector('#sh .pn')).animationDuration")
    p.wait_for_timeout(300)
    fin = p.evaluate("()=>!document.getElementById('sh').classList.contains('off')&&getComputedStyle(document.getElementById('sh')).display==='none'")
    b.ok("Hoja: sube en .34 s (fondo .24 s) y baja en .24 s; a los 300 ms ya terminó", d1 == ["0.34s", "0.24s"] and d2 == "0.24s" and fin, [d1, d2, fin])
    G = p.evaluate("()=>{go('ajustes');var b=[...document.querySelectorAll('#ajHub [data-g]')].filter(x=>!x.hidden)[0];b.scrollIntoView({block:'center'});b.click();return b.dataset.g}")
    p.wait_for_timeout(40)
    g1 = p.evaluate("()=>getComputedStyle(document.querySelector('.ajPg.on')).transitionDuration")
    p.wait_for_timeout(500)
    r = p.evaluate("""G=>new Promise(res=>{AJ.close();var pg=document.getElementById('ajPg-'+G),out=[getComputedStyle(pg).transitionDuration];
        function hit(){var bt=document.querySelector('#ajHub [data-g='+G+']'),rc=bt.getBoundingClientRect(),e=document.elementFromPoint(rc.left+rc.width/2,rc.top+rc.height/2);return !!(e&&e.closest('#ajHub [data-g='+G+']'))}
        out.push(hit());setTimeout(()=>{out.push(hit());setTimeout(()=>{out.push(hit());res(out)},120)},30)})""", G)
    b.ok("Grupo de Ajustes: entra en .32 s y vuelve en .26 s", g1.startswith("0.32s") and r[0].startswith("0.26s"), [g1, r[0]])
    b.ok("…y el botón del grupo se puede tocar mientras la página se va (al instante, a 30 y a 150 ms)", r[1:] == [True, True, True], r)
    b.ok("sin errores de JS ni HTML roto", not p.errs and not html_mal(p), (p.errs, html_mal(p)))

    # reducir movimiento: igual que antes
    q = b.abrir("/app/", datos, usuario, ancho=390, espera=2200, reducir=True)
    q.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click();openSet('svc')}"); q.wait_for_timeout(50)
    a = q.evaluate("()=>{var c=getComputedStyle(document.querySelector('#sh .pn'));return [c.animationName,c.animationDuration]}")
    b.ok("Reducir movimiento: la hoja sigue entrando con un fundido de .2 s", a == ["iosFade", "0.2s"], a)
