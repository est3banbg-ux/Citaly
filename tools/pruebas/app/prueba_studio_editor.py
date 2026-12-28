"""El editor de Citaly Studio en la app: quién lo ve, qué deja cada plan, que lo que se cambia se ve en la vista previa, que nada
cambia para el cliente hasta publicar, y que lo publicado es lo que sale en la página de reservas de verdad."""
from ayuda_studio_editor import *



def libres(p):
    return p.evaluate("()=>[...document.body.children].filter(n=>n.id!=='stuEd'&&!/^(SCRIPT|STYLE|LINK)$/.test(n.tagName)&&!n.inert).map(n=>n.tagName+'#'+n.id+'.'+n.className)")


with Banco() as b:
    # ---------- quién ve la fila ----------
    d, u = barberia(); p = abrir_app(b, d, u, espera=1500)
    f = fila(p); b.ok("Barbería con el módulo encendido: sale la fila", not f["oculta"] and not f["candado"], f)
    b.ok("La app no baja nada de Studio hasta abrirlo", p.evaluate("()=>!window.StudioEd&&!window.CitalyStudio&&!performance.getEntriesByType('resource').some(r=>/studio\\//.test(r.name))"))
    # automático por rubro (28 dic): con cfg.js tal cual viene y sin que el admin encienda nada, sale en los seis rubros y en ningún otro
    ve = p.evaluate("()=>{var t=B.type,m=B.mods,r=[];B.mods={};Object.keys(C.types).forEach(k=>{B.type=k;render();if(!document.getElementById('stuRow').hidden)r.push(k)});B.type=t;B.mods=m;render();return r.sort().join()}")
    b.ok("De fábrica sale solo en barbería, salón, uñas, spa, tatuajes y consultorio, sin el módulo", ve == "barberia,salon,salud,spa,tatuajes,unas", ve)
    p.evaluate("()=>{B.mods={};C.studio.abierto=false;render()}"); b.ok("Sin el módulo (piloto): no sale", fila(p)["oculta"])
    p.evaluate("()=>{openSet('stu')}"); p.wait_for_timeout(200); b.ok("…y tampoco abre por otro lado", not abierto(p) and not abierta(p))
    p.evaluate("()=>{B.mods={};C.studio.abierto=true;render()}"); b.ok("Con Studio abierto a todos no hace falta el módulo", not fila(p)["oculta"])
    p.evaluate("()=>{B.mods={studio:true};window.__t=B.type;B.type='detailing';render()}"); b.ok("En un negocio de carros no sale ni con el módulo", fila(p)["oculta"])
    p.evaluate("()=>{B.type=__t;C.studio.on=false;render()}"); b.ok("Con el interruptor general apagado no sale", fila(p)["oculta"])
    p.evaluate("()=>{C.studio.on=true;C.studio.abierto=false;B.quien=false;render();openSet('stu')}"); p.wait_for_timeout(200)
    b.ok("Sin «Elegir con quién»: explica qué falta", "Primero, tu equipo" in texto_hoja(p) and not abierto(p)); clic(p, "#stQ"); b.ok("…y lleva a encenderlo", "Elegir con quién" in texto_hoja(p) and p.query_selector("#qOn"))
    b.ok("Sin errores", not p.errs, p.errs); p.context.close()

    d, u = barberia(); p = abrir_app(b, d, u, plan="arranque", espera=1500); f = fila(p)
    b.ok("Arranque: la fila sale con el candado de Turbo", not f["oculta"] and "Turbo" in f["candado"], f); p.evaluate("()=>openSet('stu')"); p.wait_for_timeout(200)
    b.ok("…y abre los planes, no el editor", "Turbo" in texto_hoja(p) and not abierto(p)); p.context.close()

    # ---------- editar: la vista previa cambia y nada se guarda ----------
    d, u = barberia(); p = abrir_app(b, d, u, espera=1500, sin_sw=True); abre_editor(p); w0 = len(b.escrituras(p))
    b.ok("Abre con el diseño de su rubro en la vista previa", llega(p, "portada"), tema_visto(p))
    b.ok("La app de atrás no se puede tocar", not libres(p), libres(p))
    b.ok("Nitro o prueba: nueve diseños sin candado", p.evaluate("()=>{var r=document.getElementById('stuEd').shadowRoot;return [r.querySelectorAll('.tm').length,r.querySelectorAll('.tm.cerr').length].join()}") == "9,0")
    p.click(E + '.tm[data-t="cuadros"]'); p.wait_for_timeout(500); b.ok("Cambiar el diseño se ve en la vista previa", llega(p, "cuadros"), tema_visto(p))
    tab(p, "color"); c0 = visto(p, "getComputedStyle(r.querySelector('.st')).getPropertyValue('--k').trim()"); p.click(E + '.pl[data-k="pitaya"]'); p.wait_for_timeout(400)
    c1 = visto(p, "getComputedStyle(r.querySelector('.st')).getPropertyValue('--k').trim()"); b.ok("Cambiar los colores se ve", c0 != c1, [c0, c1])
    tab(p, "textos"); p.fill(E + "#tPre", "¿Quién lo atiende?"); p.wait_for_timeout(400); b.ok("La pregunta se ve al escribirla", visto(p, "r.querySelector('.cabe h1').textContent") == "¿Quién lo atiende?")
    p.fill(E + "#tPre", '<img src=x onerror="window.top.__MALO=1">'); p.wait_for_timeout(500); b.ok("Un texto con código sale como texto", not p.evaluate("()=>window.__MALO") and "<img" in visto(p, "r.querySelector('.cabe h1').textContent")); p.fill(E + "#tPre", "¿Quién lo atiende?")
    tab(p, "equipo"); p.click(E + '.pe[data-k="1"]'); p.fill(E + "#cDet", "Cortes con diseño"); p.wait_for_timeout(500)
    b.ok("«Qué hace» se ve al escribirlo", "Cortes con diseño" in visto(p, "r.querySelector('.pole').textContent+r.querySelector('.big').textContent"))
    p.click(E + '.pts [data-c]:nth-child(3)'); p.wait_for_timeout(300); p.select_option(E + "#cSon", "tijera"); p.wait_for_timeout(200)
    p.click(E + "#des"); p.click(E + "#des"); p.wait_for_timeout(300); b.ok("Deshacer dos veces quita el sonido y el color", p.evaluate("()=>document.getElementById('stuEd').shadowRoot.getElementById('cSon').value") == "")
    p.click(E + "#reh"); p.click(E + "#reh"); p.wait_for_timeout(300); b.ok("Rehacer los devuelve", p.evaluate("()=>document.getElementById('stuEd').shadowRoot.getElementById('cSon').value") == "tijera")
    b.ok("Nada se guardó todavía", len(b.escrituras(p)) == w0 and boton_pub(p) == ["Publicar", False], [b.escrituras(p)[w0:], boton_pub(p)])

    # ---------- tocar en la vista previa ----------
    caja = p.locator(E + "iframe.cel").bounding_box(); marco(p).evaluate("()=>document.getElementById('cstudio').shadowRoot.querySelector('.st[data-i=\"2\"]').click()"); p.wait_for_timeout(300)
    b.ok("Tocar a alguien en la página abre su ficha", p.evaluate("()=>document.getElementById('stuEd').shadowRoot.querySelector('.nomp').textContent") == "Ana")
    marco(p).evaluate("()=>document.getElementById('cstudio').shadowRoot.querySelector('.cabe h1').click()"); p.wait_for_timeout(300); b.ok("Tocar la pregunta lleva a escribirla", p.evaluate("()=>document.getElementById('stuEd').shadowRoot.activeElement.id") == "tPre")
    for k, sel in (("por", "#barre.ve"), ("serv", "#book.up"), ("rep", "#rev.up"), ("listo", "#done.up")):
        p.click(E + '.pant [data-p="%s"]' % k); p.wait_for_timeout(350); b.ok("Se puede ver la pantalla «%s»" % k, visto(p, "!!r.querySelector('%s')" % sel))

    # ---------- publicar ----------
    t = publica(p); b.ok("Publicar avisa que ya está", "ya tiene Studio" in t, t); s, sp = guardado(b, p)
    b.ok("Guarda lo mismo en el negocio y en la página", s and s == sp, [s, sp])
    b.ok("Guarda justo lo que se escogió", s and s["on"] is True and s["tema"] == "cuadros" and s["pal"] == "pitaya" and s["pregunta"] == "¿Quién lo atiende?" and s["eq"]["1"]["x"] == "Cortes con diseño" and s["eq"]["1"]["s"] == "tijera" and s["eq"]["1"]["at"] == 22, s)
    b.ok("El botón queda en «Publicado»", boton_pub(p) == ["Publicado", True], boton_pub(p)); pub = ultima(b, p, "pub/prueba", "web")
    b.ok("Lo demás de la página queda igual", pub["name"] == "Barbería Inventada" and len(pub["services"]) == 3 and len(pub["pros"]) == 3)
    p.click(E + "#sale"); p.wait_for_function("()=>!StudioEd.abierto"); p.wait_for_timeout(300); f = fila(p); b.ok("Al salir, la fila dice que está encendido", "Encendido" in f["texto"], f)
    b.ok("Al salir la app vuelve a servir", p.evaluate("()=>![...document.body.children].some(n=>n.inert&&n.id!=='sh')&&document.body.style.overflow===''")); b.ok("Sin errores", not p.errs and not html_mal(p), [p.errs, html_mal(p)[:2]]); p.context.close()

    q = b.abrir("/r/?n=prueba", {**d, "pub/prueba": pub}, espera=400); q.wait_for_function("()=>window.CitalyStudio&&CitalyStudio.abierto", timeout=15000); q.wait_for_timeout(2500)
    r = q.evaluate("()=>{var r=document.getElementById('cstudio').shadowRoot;return [r.getElementById('tel').dataset.m,r.querySelector('.cabe h1').textContent]}")
    b.ok("La página de reservas de verdad sale como se publicó", r == ["cuadros", "¿Quién lo atiende?"], r); b.ok("…sin errores", not q.errs, q.errs); q.context.close()
