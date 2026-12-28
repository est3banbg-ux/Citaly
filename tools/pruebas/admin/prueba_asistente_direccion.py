"""Admin nuevo · «Prender asistente» le avisa al Worker del asistente en su dirección de verdad (27 dic 2026).
Antes BOT_URL iba vacío y todo terminaba en «no confirmó». Aquí el Worker es de mentira: el banco atiende esa dirección y nada sale a internet."""
import re, os
from ayuda import Banco, nuevo, errores, RAIZ
from bot_falso import URL, bot

lee = lambda *r: open(os.path.join(RAIZ, *r), encoding="utf-8").read()
APP, AJU = lee("app", "asistente.js"), lee("app", "ajustes.js")
v = lambda t, f: int(re.search(f + r"\.js\?v=(\d+)", t).group(1))
B = "#ed [data-asis]"
ficha = lambda p: p.text_content("#fAsis")
toca = lambda p: (p.evaluate("s=>document.querySelector(s).click()", B), p.wait_for_timeout(900))
asist = lambda p: p.evaluate("()=>(window.__DB['subs/b_full']||{}).asist")


with Banco() as b:
    b.ok("La dirección es una sola: la del admin es la misma de la app", URL.startswith("https://") and URL == re.search(r'\burl:"([^"]*)"', APP).group(1), URL)
    b.ok("Los archivos que cambiaron estrenan número, para que nadie se quede con el de antes", v(lee("admin", "nuevo", "index.html"), "whatsapp") >= 4 and v(AJU, "asistente") >= 4)
    modo = ["bien"]; p = nuevo(b, hash_="negocio/b_full", espera=2200); bot(p, modo)
    toca(p)
    b.ok("Prender: guarda en Citaly, le avisa al Worker y lo confirma", asist(p) is True and "no confirmó" not in ficha(p) and "Sin habilitar" not in ficha(p), ficha(p))
    b.ok("…una vez, a /admin/asistente, con la sesión del admin y nada más que el negocio", p.pedidos == [["POST", URL + "/admin/asistente", "Bearer sesion-inventada", '{"negocio":"b_full"}']], p.pedidos)
    b.ok("…y no queda nada pendiente", p.text_content(B) == "Quitar asistente" and "no confirmó" not in ficha(p), [p.text_content(B), ficha(p)])
    p.pedidos.clear(); toca(p); b.ok("Quitar: igual, y queda apagado y confirmado", asist(p) is False and len(p.pedidos) == 1 and p.text_content(B) == "Prender asistente" and "no confirmó" not in ficha(p), [p.pedidos, ficha(p)])
    for m, d in (("viejo", "Con el bot de antes, que no conoce esa ruta"), ("no_admin", "Si el Worker no lo reconoce como admin"), ("otro", "Si contesta por otro negocio")):
        modo[0] = m; p.pedidos.clear(); toca(p)
        b.ok(d + ": guarda, prueba dos veces y dice que falta confirmar", asist(p) is True and len(p.pedidos) == 2 and "no confirmó" in ficha(p) and p.text_content(B) == "Reintentar confirmación", [len(p.pedidos), ficha(p)])
        modo[0] = "bien"; p.pedidos.clear(); toca(p); b.ok("…y al reintentar queda, sin cambiar lo guardado", asist(p) is True and len(p.pedidos) == 1 and p.text_content(B) == "Quitar asistente", [asist(p), ficha(p)])
        toca(p)      # se apaga, para el que sigue
    b.ok("Sin errores de JS", not errores(p), errores(p)[:2])
