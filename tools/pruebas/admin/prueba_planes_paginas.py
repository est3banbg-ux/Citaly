"""Admin nuevo: Más → Enlaces → «Revisar planes de las páginas» (seguridad del 30 nov, parte C). SOLO LEE pub/<link> de cada
negocio y lista las páginas que muestran más de lo que su plan permite (lo mismo que niega pubPlanOk en firestore.rules, con el
plan calculado como tier() de la app). No escribe nada: esas páginas se arreglan solas cuando el dueño abre la app o guarda."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, nuevo, datos, errores

CLICK = "s=>{var e=document.querySelector(s);if(!e)throw new Error('no encontré '+s);e.click()}"
BIEN = lambda tier, fot, vid, **x: dict({"tier": tier, "cap": {"fot": fot, "vid": vid}, "web": {}, "lanes": 1, "pros": [], "home": False, "zones": [], "dep": None, "quien": False}, **x)

with Banco() as b:
    d = datos()
    # dentro de su plan
    d["pub/detailing-las-brisas"].update(BIEN("turbo", 8, 12, home=True, zones=[{"n": "Heredia"}], lanes=2, web={"estilo": "glass", "reviews": [{"t": "x"}] * 8}))
    d["pub/pulidos-la-esquina"].update(BIEN("arranque", 3, 6))                   # prueba: el plan de abajo también vale
    d["pub/barberia-corte-fino"].update(BIEN("nitro", 12, 6))                    # prueba vencida: Nitro con 6 videos
    d["pub/lavacar-el-roble"].update(BIEN("nitro", 12, 24))                      # plan viejo «standard» = Nitro
    d["pub/taller-don-beto"].update(BIEN("arranque", 3, 6))                      # pausado en Arranque
    d["pub/demo-brillo-total"].update(BIEN("nitro", 12, 24))                     # demo (plan standard) = Nitro
    d["pub/lavacar-express-norte"].update(BIEN("turbo", 8, 12))                  # vencido en Turbo
    d["pub/refri-y-aire-pura"].update(BIEN("nitro", 12, 6))                      # prueba
    # Arranque inflado a mano
    d["pub/polarizados-sol"].update(BIEN("nitro", 12, 24, services=[{"n": "s%d" % i} for i in range(15)], lanes=3, quien=True, web={"estilo": "elegante", "steps": [{"q": "a"}]}))
    p = nuevo(b, d, hash_="mas/enlaces", espera=2000)
    p.evaluate("()=>{window.__WRITES.length=0}")
    p.evaluate(CLICK, '#masEnl [data-l="plan"]'); p.wait_for_timeout(1200)
    t = p.inner_text("#estRes")
    b.ok("Encuentra 1 página fuera de su plan", "1 página muestra más de lo que su plan permite" in t, t)
    b.ok("Dice cuál y por qué (plan, fotos, videos, servicios, estilo, cupos, funciones de Turbo)",
         all(x in t for x in ("Polarizados Sol", "dice nitro", "fotos: 12 (máx. 3)", "videos: 24 (máx. 6)", "15 servicios (máx. 10)", "estilo elegante", "3 cupos", "funciones de Turbo")), t)
    b.ok("No lista las que están dentro de su plan", not any(x in t for x in ("Las Brisas", "La Esquina", "Corte Fino", "El Roble", "Don Beto", "Express Norte", "Aire Pura")), t)
    b.ok("No escribe nada", not p.evaluate("()=>window.__WRITES.length"), p.evaluate("()=>window.__WRITES"))
    b.ok("Sin errores de JS", not errores(p), errores(p)[:3])

    # Páginas guardadas por el admin (sin tier ni tope de fotos): salen en la lista
    p = nuevo(b, datos(), hash_="mas/enlaces", espera=2000)
    p.evaluate(CLICK, '#masEnl [data-l="plan"]'); p.wait_for_timeout(1200)
    t = p.inner_text("#estRes")
    b.ok("Páginas sin tier ni topes (como las guarda el admin): se listan", "sin plan escrito" in t and "fotos: 0 (máx. 8)" in t and "Detailing Las Brisas" in t, t)
    b.ok("…y el negocio sin página se cuenta aparte", "Sin página o sin poder leerla: 1" in t, t)

    # La misma cuenta que la app: tier() de la app y no tierOf() del admin
    r = p.evaluate("""()=>[ESTP.tierDe(null),ESTP.tierDe({status:'trial',tier:'arranque'}),ESTP.tierDe({status:'active',tier:'turbo'}),ESTP.tierDe({status:'active',plan:'mensual'}),
      ESTP.tierDe({status:'active',plan:'trial'}),ESTP.tierDe({status:'active',plan:'standard'}),ESTP.tierDe({status:'active',tier:'Nitro',plan:'mensual'}),ESTP.tierDe({status:'suspended',tier:'nitro'})]""")
    b.ok("tierDe del admin = tier() de la app (sin subs, prueba, tier, mensual, planes viejos, tier mal escrito, pausado)",
         r == ["arranque", "nitro", "turbo", "arranque", "nitro", "nitro", "arranque", "nitro"], r)
