"""Ajustes en 6 grupos (dic 2026): cada ajuste de antes sigue existiendo UNA vez y se llega por su grupo,
lo que el plan esconde sigue escondido, el buscador entiende errores de tipeo y sinónimos (CITALY.fz),
el «atrás» del celular cierra la página del grupo (y antes la hoja, si hay una abierta) y los atajos siguen abriendo su hoja."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, html_mal, esperar, abierta, texto_hoja

# Las filas que tenía Ajustes antes de agruparlo (data-s o id) y el grupo donde quedaron.
GRUPOS = {
    "neg": ["neg", "svc", "hor", "teamRow", "quien", "unit", "pais", "dom", "veh", "insRow"],
    "res": ["res", "dep", "ref"],
    "web": ["look", "web", "est", "stu", "stp", "why", "fot", "rev", "faq", "ia"],
    "avi": ["ntf", "waa", "gcal", "px"],   # waa = Recordatorios automáticos por WhatsApp (rama recordatorios-wa); px = Píxel de Meta (3 dic)
    "app": ["mode", "inst"],
    "pln": ["plan", "nov", "help"],
}
SEL = lambda k: "#" + k if k.endswith("Row") else '#v-ajustes .set[data-s="%s"]' % k
# Hoja que abre cada fila y una palabra que tiene que salir en ella.
HOJA = {"neg": "WhatsApp", "svc": "Servicios", "pais": "País y moneda", "res": "Reglas", "ntf": "Avisos", "waa": "Recordatorios automáticos", "mode": "Apariencia", "plan": "plan", "help": "Ayuda"}

with Banco() as b:
    datos, usuario = negocio(type="barberia")
    p = abrir_app(b, datos, usuario, "nitro")
    p.evaluate("()=>{go('ajustes');var x=document.querySelector('.nban .nbx');if(x)x.click()}"); p.wait_for_timeout(300)

    # (a) cada fila de antes, una sola vez, dentro de la página de su grupo
    malas = []
    for g, ks in GRUPOS.items():
        for k in ks:
            n = p.evaluate("([s,g])=>{var L=document.querySelectorAll(s);return [L.length,L.length?L[0].closest('.ajPg')&&L[0].closest('.ajPg').dataset.g:null]}", [SEL(k), g])
            if n != [1, g]:
                malas.append((k, n))
    b.ok("Cada ajuste de antes existe una sola vez y está en su grupo", not malas, malas)
    total = p.evaluate("()=>document.querySelectorAll('#v-ajustes .ajPg .set').length")
    b.ok("Hay exactamente 32 filas en los seis grupos, incluidas «País y moneda» y «Citaly Studio»", total == sum(map(len, GRUPOS.values())) == 32, total)
    b.ok("«Citaly Studio» está escondida en un negocio que no la tiene, y no se ofrece como atajo", p.evaluate("()=>{C.studio.abierto=false;render();return document.getElementById('stuRow').hidden&&!favAll().some(x=>x.k==='stu')}"))
    p.evaluate("()=>{C.studio.abierto=true;render()}")
    b.ok("«Cerrar sesión» sigue en la portada de Ajustes", p.evaluate("()=>!!document.querySelector('#v-ajustes .ajOut #out')"))
    b.ok("La portada tiene el link, la búsqueda y 6 grupos", p.evaluate("()=>!!document.getElementById('lnk')&&!!document.getElementById('ajQ')&&document.querySelectorAll('#ajHub [data-g]').length===6"))

    b.ok("Las páginas cerradas no se pueden tocar ni enfocar (inert)", p.evaluate("()=>[].every.call(document.querySelectorAll('.ajPg'),x=>x.inert)"))
    p.evaluate("()=>{document.getElementById('srTop').click()}"); p.wait_for_timeout(150)
    p.fill("#srI", "horario"); p.wait_for_timeout(150); p.keyboard.press("Enter"); p.wait_for_timeout(500)
    b.ok("Buscador general (Ctrl K): «horario» sigue abriendo la hoja de Horario", abierta(p) and "Horario" in texto_hoja(p), texto_hoja(p)[:60])
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(200)

    # se llega tocando: grupo → fila → hoja (con clics de verdad, así se comprueba que se ven)
    for g, k in (("neg", "neg"), ("neg", "svc"), ("neg", "pais"), ("res", "res"), ("avi", "ntf"), ("avi", "waa"), ("app", "mode"), ("pln", "plan"), ("pln", "help")):
        p.click("#ajHub [data-g=%s]" % g); p.wait_for_timeout(650)
        vis = p.evaluate("g=>{var x=document.getElementById('ajPg-'+g),r=x.getBoundingClientRect();return x.classList.contains('on')&&getComputedStyle(x).visibility==='visible'&&r.left<5&&r.width>300}", g)
        b.ok("Grupo %s: la página entra y se ve" % g, vis)
        p.click(SEL(k)); p.wait_for_timeout(450)
        b.ok("Grupo %s → «%s»: abre su hoja" % (g, k), abierta(p) and HOJA[k].lower() in texto_hoja(p).lower(), texto_hoja(p)[:80])
        # (d) atrás del celular: primero cierra la hoja y deja el grupo; después cierra el grupo
        p.go_back(); p.wait_for_timeout(300)
        b.ok("Grupo %s: «atrás» cierra la hoja y el grupo sigue abierto" % g, not abierta(p) and p.evaluate("g=>document.getElementById('ajPg-'+g).classList.contains('on')", g))
        p.go_back(); p.wait_for_timeout(550)
        b.ok("Grupo %s: otro «atrás» vuelve a la portada de Ajustes" % g, p.evaluate("()=>!document.querySelector('.ajPg.on')&&AJ.cur()===null&&!document.getElementById('v-ajustes').hidden"))

    # botón «‹ Ajustes»
    p.click("#ajHub [data-g=web]"); p.wait_for_timeout(600)
    p.click("#ajPg-web .ajBk"); p.wait_for_timeout(550)
    b.ok("«‹ Ajustes» vuelve a la portada", p.evaluate("()=>!document.querySelector('.ajPg.on')"))
    b.ok("…y no deja una entrada de más en el historial", p.evaluate("()=>!(history.state&&history.state.ajg)"))
    b.ok("Equipo (sin data-s) se abre desde su grupo", p.evaluate("()=>{document.querySelector('#ajHub [data-g=neg]').click();document.getElementById('teamRow').click();return document.getElementById('sh').classList.contains('on')}"))
    p.evaluate("()=>{closeSheet();}"); p.wait_for_timeout(200); p.evaluate("()=>AJ.close()"); p.wait_for_timeout(500)

    # grupo sin filas visibles = no se ofrece
    p.evaluate("()=>{document.querySelector('[data-s=ntf]').hidden=true;document.querySelector('[data-s=waa]').hidden=true;document.querySelector('[data-s=gcal]').hidden=true;document.querySelector('[data-s=px]').hidden=true}"); p.wait_for_timeout(100)
    b.ok("Un grupo con todas sus filas escondidas no aparece", p.evaluate("()=>document.querySelector('#ajHub [data-g=avi]').hidden"))
    p.evaluate("()=>{document.querySelector('[data-s=ntf]').hidden=false;document.querySelector('[data-s=waa]').hidden=false;document.querySelector('[data-s=gcal]').hidden=false;document.querySelector('[data-s=px]').hidden=false}"); p.wait_for_timeout(100)
    b.ok("…y vuelve cuando alguna se muestra", p.evaluate("()=>!document.querySelector('#ajHub [data-g=avi]').hidden"))

    # puntito de Novedades en «Plan y ayuda»
    p.evaluate("()=>{document.getElementById('newsPill').hidden=false}"); p.wait_for_timeout(100)
    b.ok("Novedades sin leer: puntito en «Plan y ayuda»", p.evaluate("()=>!document.querySelector('[data-g=pln] .ajDot').hidden"))
    p.evaluate("()=>{document.getElementById('newsPill').hidden=true}"); p.wait_for_timeout(100)
    b.ok("Leídas: sin puntito", p.evaluate("()=>document.querySelector('[data-g=pln] .ajDot').hidden"))

    # (c) buscador: error de tipeo y sinónimo, y abre la hoja
    def buscar(t):
        p.fill("#ajQ", t); p.wait_for_timeout(150)
        return p.evaluate("()=>[].map.call(document.querySelectorAll('#ajRes .ajR .m b'),x=>x.textContent)")
    r = buscar("presios")
    b.ok("Buscar «presios» (mal escrito) encuentra «Servicios y precios» de primero", r[:1] == ["Servicios y precios"], r)
    b.ok("Mientras busca, se esconden los grupos", p.evaluate("()=>getComputedStyle(document.getElementById('ajHub')).display==='none'"))
    p.click("#ajRes .ajR >> nth=0"); p.wait_for_timeout(400)
    b.ok("Tocar el resultado abre su hoja", abierta(p) and "Servicios" in texto_hoja(p), texto_hoja(p)[:80])
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(200)
    r = buscar("notificaciones")
    b.ok("Buscar «notificaciones» (sinónimo) encuentra «Avisos de reservas nuevas»", "Avisos de reservas nuevas" in r[:2], r)
    r = buscar("tarifas")
    b.ok("Buscar «tarifas» (sinónimo) encuentra «Servicios y precios»", "Servicios y precios" in r[:2], r)
    r = buscar("recordatorio whatsap")
    b.ok("Buscar «recordatorio whatsap» (mal escrito) encuentra «Recordatorios automáticos»", "Recordatorios automáticos" in r[:2], r)
    r = buscar("confirmacion")
    b.ok("Buscar «confirmacion» encuentra «Recordatorios automáticos»", "Recordatorios automáticos" in r[:3], r)
    r = buscar("calendario")
    b.ok("Buscar «calendario» encuentra Google Calendar", "Google Calendar" in r[:2], r)
    r = buscar("moneda")
    b.ok("Buscar «moneda» encuentra «País y moneda» de primero", r[:1] == ["País y moneda"], r)
    buscar("zzqqxx")
    b.ok("Sin resultados: una línea amable", p.evaluate("()=>{var n=document.querySelector('#ajRes .ajNo');return !!n&&n.textContent.indexOf('No encontré')===0}"))
    buscar("")
    b.ok("Borrar la búsqueda devuelve la portada", p.evaluate("()=>document.getElementById('ajRes').hidden&&getComputedStyle(document.getElementById('ajHub')).display!=='none'"))

    # (e) atajos y openSet siguen igual
    p.click("#favBar [data-fav=hor]"); p.wait_for_timeout(400)
    b.ok("Atajo «Horario» abre su hoja sin pasar por el grupo", abierta(p) and "Horario" in texto_hoja(p) and not p.evaluate("()=>document.querySelector('.ajPg.on')"))
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(200)
    p.evaluate("()=>{go('agenda');openSet('svc')}"); p.wait_for_timeout(300)
    b.ok("openSet('svc') desde otra pestaña abre Servicios", abierta(p) and "Servicios" in texto_hoja(p))
    p.evaluate("()=>closeSheet()"); p.wait_for_timeout(200)
    esperados = sorted(["copy"] + [k for filas in GRUPOS.values() for k in filas if not k.endswith("Row")])
    atajos = p.evaluate("()=>favAll().map(x=>x.k).sort()")
    b.ok("Los 30 ajustes con data-s y copiar el enlace figuran una sola vez en los atajos", atajos == esperados and len(atajos) == 31, atajos)
    p.evaluate("()=>go('ajustes')")
    p.click("#favBar [data-fe]")
    opciones = p.locator("#fvW [data-x]:visible, #fvW [data-a]:visible").evaluate_all("L=>L.map(e=>e.dataset.x||e.dataset.a).sort()")
    b.ok("«Mis atajos» ofrece la lista completa, con Studio y País y moneda", opciones == esperados, opciones)
    p.evaluate("()=>closeSheet()")
    b.ok("Sin errores de JS ni HTML roto", not p.errs and not html_mal(p), (p.errs, html_mal(p)))

    # (b) lo que el plan o el módulo esconde sigue escondido (y no sale en la búsqueda ni deja grupos vacíos)
    datos2, usuario2 = negocio()
    q = abrir_app(b, datos2, usuario2, "turbo")
    q.evaluate("()=>go('ajustes')"); q.wait_for_timeout(300)
    b.ok("[turbo] Insumos y Tipos de vehículo siguen escondidos", q.evaluate("()=>document.getElementById('insRow').hidden&&document.getElementById('vhRow').hidden"))
    q.fill("#ajQ", "insumos"); q.wait_for_timeout(150)
    b.ok("[turbo] buscar «insumos» no muestra la fila escondida", not q.evaluate("()=>[].some.call(document.querySelectorAll('#ajRes .ajR .m b'),x=>x.textContent==='Insumos')"))
    q.fill("#ajQ", ""); q.click("#ajHub [data-g=neg]"); q.wait_for_timeout(600)
    b.ok("[turbo] en «Mi negocio» no se ven Insumos ni Tipos de vehículo", q.evaluate("()=>{var r=document.getElementById('insRow').getBoundingClientRect(),v=document.getElementById('vhRow').getBoundingClientRect();return !r.height&&!v.height}"))
    datos3, usuario3 = negocio(mods={"vehiculo": True})
    r3 = abrir_app(b, datos3, usuario3, "nitro")
    r3.evaluate("()=>go('ajustes')"); r3.click("#ajHub [data-g=neg]"); r3.wait_for_timeout(600)
    b.ok("[nitro + vehículo] Insumos y Tipos de vehículo aparecen en «Mi negocio»", r3.evaluate("()=>document.getElementById('insRow').getBoundingClientRect().height>40&&document.getElementById('vhRow').getBoundingClientRect().height>40"))
    b.ok("Sin errores de JS", not q.errs and not r3.errs, (q.errs, r3.errs))

    # compu: grupos a la izquierda y siempre uno abierto a la derecha
    w = abrir_app(b, datos, usuario, "nitro", ancho=1280)
    w.evaluate("()=>go('ajustes')"); w.wait_for_timeout(300)
    b.ok("[compu] hay un grupo abierto a la derecha", w.evaluate("()=>{var x=document.querySelector('.ajPg.on');return !!x&&x.getBoundingClientRect().left>500}"))
    # una llave de más en ios.css se comía todo el bloque de compu y se veían los 6 grupos uno debajo del otro
    b.ok("[compu] solo se ve UN grupo (los otros 5 no ocupan lugar)", w.evaluate("()=>[].filter.call(document.querySelectorAll('.ajPg'),x=>x.getBoundingClientRect().height>0).length") == 1)
    b.ok("[compu] la portada (link, grupos) queda a la izquierda y el grupo a la derecha, arriba", w.evaluate("()=>{var h=document.getElementById('ajHub').getBoundingClientRect(),g=document.querySelector('.ajPg.on').getBoundingClientRect();return h.right<=g.left&&g.top<300}"))
    w.click("#ajHub [data-g=web]"); w.wait_for_timeout(200)
    b.ok("[compu] tocar otro grupo lo cambia", w.evaluate("()=>AJ.cur()==='web'&&document.getElementById('ajPg-web').getBoundingClientRect().height>200"))
    b.ok("[compu] sin errores de JS", not w.errs, w.errs)
