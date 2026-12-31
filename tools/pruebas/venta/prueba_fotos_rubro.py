"""Carga por demanda, cambios rápidos, fallos y cierre. Todo en la copia local."""
from pathlib import Path
import sys
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from comun.base import Banco, RAIZ

RUBROS = ("barberia", "salon", "unas", "spa", "consultorio", "tatuajes", "mascotas")
CAPO = "capo"
BASE = "/img/venta/"


def par(nombre, ancho):
    return [BASE + nombre + lado + ("-m" if ancho <= 760 else "") + ".webp" for lado in ("", "-opaco")]


def elegir(p, nombre, fila=1):
    k = "salud" if nombre == "consultorio" else nombre
    p.locator(f"#rub{fila} [data-rb={k}]").evaluate("e=>e.click()")


def revisar(p, nombre, ancho):
    f = par(nombre, ancho)
    p.wait_for_function("""f=>['carro','cierre'].every(id=>{
        const c=document.getElementById(id);
        return c.classList.contains('con-fotos') && ['viva','opaca'].every((lado,j)=>{
            const i=c.querySelector('.arte.'+lado+' .escena');
            return i && i.complete && i.naturalWidth>0 && i.getAttribute('src')===f[j] && i.offsetWidth>0
        })
    })""", arg=f, timeout=5000)
    pos = p.evaluate("""()=>{const c=document.getElementById('carro'),r=c.getBoundingClientRect();
        const s=c.querySelector('.viva .escena').getBoundingClientRect(),o=c.querySelector('.opaca .escena').getBoundingClientRect();
        return [s.x===o.x && s.y===o.y && s.width===o.width && s.height===o.height,
          document.documentElement.scrollWidth<=innerWidth && s.x>=-1 && s.right<=innerWidth+1,
          [...c.querySelectorAll('.perdio,.pros,.gano')].every(e=>e.getBoundingClientRect().bottom<=r.bottom+1),
          document.querySelectorAll('.escena:not([alt=""])').length===1]
    }""")
    b.ok(f"{nombre} {ancho} · portada y cierre, alineación, ancho, tarjetas y una sola descripción", all(pos) and not p.errs, [pos,p.errs])


def respaldo(p):
    return p.evaluate("""()=>['carro','cierre'].every(id=>{
        const c=document.getElementById(id),iconos=c.querySelectorAll('.arte .pza img');
        return !c.querySelector('.escena') && iconos.length===2 &&
          [...iconos].every(i=>i.complete && i.naturalWidth>0 && i.offsetWidth>0)
    })""")


with Banco() as b:
    for ancho in (320, 390, 1366):
        p = b.abrir("/", ancho=ancho, reducir=True, espera=200)
        inicial = p.evaluate("""()=>performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname)
            .filter(x=>x.startsWith('/img/venta/') || x.includes('/fotos-rubro.'))""")
        b.ok(f"{ancho} · solo el capó al abrir", set(inicial)==set(par(CAPO, ancho)), inicial)
        pedidas = []
        p.on("request", lambda r: pedidas.append(urlsplit(r.url).path))
        for nombre in RUBROS:
            pedidas.clear()
            elegir(p, nombre)
            revisar(p, nombre, ancho)
            vistas = {x for x in pedidas if x.startswith(BASE)}
            b.ok(f"{nombre} {ancho} · solo la pareja elegida", vistas==set(par(nombre, ancho)), vistas)
        elegir(p, "carros", 2)
        b.ok(f"{ancho} · vuelve el capó en ambos bloques",
             p.locator(".escena,#carro.rb,#cierre.rb").count()==0 and p.locator("#carro picture,#cierre picture").count()==4)
        p.context.close()

        for nombre in RUBROS:
            p = b.abrir(f"/para/{nombre}/", ancho=ancho, reducir=True, espera=150)
            revisar(p, nombre, ancho)
            precarga = p.evaluate("""()=>[...document.querySelectorAll('link[rel=preload][as=image]')]
                .filter(l=>matchMedia(l.media||'all').matches && l.href.includes('/img/venta/')).map(l=>new URL(l.href).pathname)""")
            b.ok(f"{nombre} {ancho} · precarga correcta", precarga==par(nombre, ancho)[:1], precarga)
            p.context.close()

    for rota in ("barberia-m.webp", "barberia-opaco-m.webp"):
        for ruta in ("/", "/para/barberia/"):
            p = b.abrir(ruta, ancho=390, cae=["**/"+rota], reducir=True, espera=450)
            if ruta=="/":
                elegir(p, "barberia")
                p.wait_for_timeout(550)
            b.ok(ruta+" · conserva los cuatro dibujos si falla "+rota, respaldo(p) and not p.errs, p.errs)
            p.context.close()

    p = b.abrir("/", ancho=390, reducir=True)
    espera = []
    p.route("**/barberia-m.webp", lambda r: espera.append(r))
    elegir(p, "barberia")
    p.wait_for_selector("#cierre.rb .pza img")
    p.wait_for_timeout(200)
    b.ok("Durante la descarga conserva los dibujos", bool(espera) and respaldo(p))
    elegir(p, "spa", 2)
    revisar(p, "spa", 390)
    for r in espera:
        r.continue_()
    p.wait_for_timeout(300)
    revisar(p, "spa", 390)
    p.set_viewport_size({"width":1366,"height":850})
    revisar(p, "spa", 1366)
    p.context.close()

    p = b.abrir("/para/barberia/", ancho=390, cae=["**/fotos-rubro.css"], reducir=True, espera=650)
    b.ok("Sin estilos conserva los cuatro dibujos, sin fotos superpuestas", respaldo(p) and not p.errs, p.errs)
    p.context.close()

    p = b.abrir("/", ancho=390, reducir=True, espera=350)
    boton = p.locator("#rub1 [data-rb=barberia]")
    p.route("**/barberia-m.webp", lambda r: r.abort())
    boton.click()
    p.wait_for_timeout(500)
    b.ok("Barbería conserva el respaldo mientras falta la conexión", respaldo(p) and not p.errs, p.errs)
    p.unroute("**/barberia-m.webp")
    boton.click()
    p.wait_for_selector("#carro.con-fotos .escena", timeout=5000)
    p.evaluate("window.escenas = [...document.querySelectorAll('.escena')]")
    p.route("**/*barberia*.webp", lambda r: r.abort())
    boton.click()
    p.wait_for_timeout(350)
    b.ok("Otro toque sin red conserva las cuatro imágenes ya cargadas",
         p.evaluate("escenas.length===4 && escenas.every(i=>i.isConnected && i.naturalWidth>0)") and not p.errs, p.errs)
    p.context.close()

    # Fila 109. Mover la página mientras se espera cada etapa, incluido el primer import().
    # Se mide al terminar el gesto, después de que el texto de la ficha pudo cambiar de alto.
    for recurso in ("fotos-rubro.js", "fotos-rubro.css", "unas-m.webp"):
        p = b.abrir("/", ancho=390, alto=844, espera=1500)
        p.evaluate("""()=>{document.documentElement.style.scrollBehavior='auto';
            document.getElementById('rub2').scrollIntoView({block:'center'})}""")
        p.wait_for_timeout(400)
        retenidas = []
        p.route("**/" + recurso, lambda ruta: retenidas.append(ruta))
        elegir(p, "unas", 2)
        for _ in range(50):
            if retenidas:
                break
            p.wait_for_timeout(40)
        pedido = p.evaluate("()=>{scrollBy(0,400);return scrollY}")
        for ruta in retenidas:
            ruta.continue_()
        p.wait_for_selector("#carro.con-fotos .escena", timeout=5000)
        p.wait_for_timeout(450)
        final = p.evaluate("scrollY")
        b.ok("Al liberar " + recurso + " se conserva el desplazamiento de la persona",
             bool(retenidas) and abs(final - pedido) <= 2 and not p.errs, [pedido, final, p.errs[:2]])
        p.context.close()
