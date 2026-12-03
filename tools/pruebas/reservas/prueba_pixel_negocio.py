"""Píxel de Meta DEL NEGOCIO en la página de reservas y en la web (3 dic, pedido de Details Pro).
Si pub.px trae un número de píxel válido (cualquier plan, desde Arranque), /r/ carga el píxel del negocio y manda:
PageView al abrir, InitiateCheckout al empezar a reservar (una vez) y Schedule al terminar (una vez, con el total en CRC y
eventID = "cz-<cita>"). /w/ solo manda PageView. Nunca va el nombre ni el teléfono del cliente.
Sin píxel o con un valor raro no se carga nada: la página queda igual que antes.
El banco corta todo internet: fbevents.js no llega, así que los llamados quedan en la cola fbq.queue y se leen de ahí."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import *
from comun.base import Banco

PX = "123456789012345"
D1 = dia(1)
COLA = "()=>window.fbq&&window.fbq.queue?JSON.parse(JSON.stringify(window.fbq.queue.map(function(a){return Array.prototype.slice.call(a)}))):null"
SCRIPT = "()=>!!document.querySelector('script[src*=\"connect.facebook.net\"]')"


def eventos(cola):
    return [c[2] for c in (cola or []) if c and c[0] == "trackSingle"]


def con_px(px=PX, tier="turbo"):
    datos, _ = negocio_cr()
    datos["pub/prueba"]["px"] = px
    datos["pub/prueba"]["tier"] = tier
    return datos


with Banco() as b:
    # 1) Turbo con píxel: PageView al abrir
    p = b.abrir("/r/?n=prueba", con_px(), antes=reloj()); activar_reglas(p)
    cola = p.evaluate(COLA)
    b.ok("Con píxel: se carga el script de Meta", p.evaluate(SCRIPT))
    b.ok("Con píxel: init con el número del negocio", cola and ["init", PX] in [c[:2] for c in cola], cola)
    b.ok("Con píxel: PageView al abrir (una vez)", eventos(cola) == ["PageView"], cola)
    orden = [c[:2] for c in cola or []]
    b.ok("Con píxel: eventos automáticos de Meta apagados (autoConfig false) antes de init",
         ["set", "autoConfig"] in orden and orden.index(["set", "autoConfig"]) < orden.index(["init", PX]) and cola[orden.index(["set", "autoConfig"])][2:] == [False, PX], cola)

    # 2) Reserva completa: InitiateCheckout y Schedule una sola vez cada uno
    reservar(p, [0], D1, "09:00", nombre="Ana Pérez", tel="8888 7777")
    cola = p.evaluate(COLA)
    ev = eventos(cola)
    jid = (list(jobs(p).keys()) or [""])[0]
    b.ok("Reserva: sale ¡Listo!", p.locator("#ok").is_visible())
    b.ok("Reserva: PageView, InitiateCheckout y Schedule, una vez cada uno y en orden", ev == ["PageView", "InitiateCheckout", "Schedule"], ev)
    sch = [c for c in cola if c[0] == "trackSingle" and c[2] == "Schedule"]
    s = sch[0] if sch else []
    b.ok("Schedule va al píxel del negocio con el total en colones", len(s) >= 4 and s[1] == PX and s[3].get("value") == 8000 and s[3].get("currency") == "CRC" and s[3].get("content_name") == "Lavado básico", s)
    b.ok("Schedule lleva eventID con la cita (para no contar doble con Conversions API)", len(s) >= 5 and jid and s[4].get("eventID") == "cz-" + jid, [s, jid])
    todo = json.dumps(cola, ensure_ascii=False)
    b.ok("Nunca se manda el nombre ni el teléfono del cliente", "Ana" not in todo and "8888" not in todo and "7777" not in todo, todo[:300])
    b.ok("Reserva con píxel: las reglas reales aceptarían todas las escrituras", not negado(p), negado(p))
    b.ok("Reserva con píxel: sin errores de JS", not p.errs, p.errs[:3])

    # 2b) El campo trampa de bots (#website) no es una reserva: no manda Schedule
    p = b.abrir("/r/?n=prueba", con_px(), antes=reloj()); activar_reglas(p)
    ir_a_servicios(p); elegir_servicios(p, [0]); siguiente(p, 600); elegir_dia_hora(p, D1, "10:00"); siguiente(p); llenar_datos(p); siguiente(p)
    p.evaluate("()=>{document.getElementById('website').value='http://spam.test'}")
    confirmar(p)
    b.ok("Bot (campo trampa): no se guarda cita y no se manda Schedule", len(jobs(p)) == 0 and "Schedule" not in eventos(p.evaluate(COLA)), [len(jobs(p)), p.evaluate(COLA)])

    # 2c) Consultorio (tipo salud): Schedule sin el nombre del servicio
    d = con_px(); d["pub/prueba"]["type"] = "salud"; d["biz/U1"]["type"] = "salud"
    p = b.abrir("/r/?n=prueba", d, antes=reloj()); activar_reglas(p)
    reservar(p, [0], D1, "11:00")
    sc = [c for c in (p.evaluate(COLA) or []) if c[0] == "trackSingle" and c[2] == "Schedule"]
    b.ok("Salud: Schedule con total pero sin nombre del servicio", len(sc) == 1 and sc[0][3].get("value") == 8000 and "content_name" not in sc[0][3], sc)

    # 3) Volver a empezar no repite InitiateCheckout
    p = b.abrir("/r/?n=prueba", con_px(), antes=reloj())
    p.click("#go1"); p.wait_for_timeout(300)
    p.evaluate("()=>{try{start()}catch(e){}}"); p.wait_for_timeout(200)
    b.ok("InitiateCheckout no se repite al empezar dos veces", eventos(p.evaluate(COLA)).count("InitiateCheckout") == 1, p.evaluate(COLA))

    # 4) Con &go=1 (salta directo al formulario) también cuenta el inicio
    p = b.abrir("/r/?n=prueba&go=1", con_px(), antes=reloj())
    b.ok("Con &go=1: PageView e InitiateCheckout", eventos(p.evaluate(COLA)) == ["PageView", "InitiateCheckout"], p.evaluate(COLA))

    # 5) Casos donde NO se carga nada (todo igual que antes)
    for nombre, datos in (("Sin píxel", negocio_cr()[0]),
                          ("Píxel con letras", con_px(px="12345abc678901")),
                          ("Píxel con código", con_px(px="1234567890');alert(1);//")),
                          ("Píxel muy corto", con_px(px="12345"))):
        p = b.abrir("/r/?n=prueba", datos, antes=reloj()); activar_reglas(p)
        b.ok("%s: no se carga el script de Meta ni existe fbq" % nombre, not p.evaluate(SCRIPT) and p.evaluate("()=>typeof window.fbq") == "undefined", p.evaluate(COLA))
        if nombre == "Sin píxel":
            reservar(p, [0], D1, "09:00")
            b.ok("Sin píxel: la reserva funciona igual que siempre", p.locator("#ok").is_visible() and len(jobs(p)) == 1 and not negado(p), negado(p))
        b.ok("%s: sin errores de JS" % nombre, not p.errs, p.errs[:3])

    # 5b) Si alguien lo guardó como número (no texto), igual sirve
    p = b.abrir("/r/?n=prueba", con_px(px=123456789012345), antes=reloj())
    b.ok("Píxel guardado como número: también carga", eventos(p.evaluate(COLA)) == ["PageView"], p.evaluate(COLA))

    # 5c) Arranque también puede (decisión de Esteban, 3 dic)
    p = b.abrir("/r/?n=prueba", con_px(tier="arranque"), antes=reloj()); activar_reglas(p)
    reservar(p, [0], D1, "09:00")
    b.ok("Arranque: carga el píxel y manda los 3 eventos", eventos(p.evaluate(COLA)) == ["PageView", "InitiateCheckout", "Schedule"] and not negado(p), p.evaluate(COLA))

    # 6) Prueba gratis (tier nitro en pub) sí carga
    p = b.abrir("/r/?n=prueba", con_px(tier="nitro"), antes=reloj())
    b.ok("Prueba gratis / Nitro: carga el píxel", eventos(p.evaluate(COLA)) == ["PageView"], p.evaluate(COLA))

    # 7) Negocio cerrado (prueba vencida): igual cuenta la visita, sin errores
    datos = con_px()
    datos["subs/U1"] = {"status": "trial", "until": ts_rel(BASE, -1)}
    p = b.abrir("/r/?n=prueba", datos, antes=reloj())
    b.ok("Negocio cerrado: PageView y la página dice que está pausada", eventos(p.evaluate(COLA)) == ["PageView"] and p.locator("#closed").is_visible(), p.evaluate(COLA))
    b.ok("Negocio cerrado: sin errores de JS", not p.errs, p.errs[:3])

    # 8) La web del negocio: solo PageView
    p = b.abrir("/w/?n=prueba", con_px(), antes=reloj(), espera=1800)
    b.ok("Web con píxel: autoConfig apagado antes de init", (lambda o: ["set", "autoConfig"] in o and o.index(["set", "autoConfig"]) < o.index(["init", PX]))([c[:2] for c in p.evaluate(COLA) or []]), p.evaluate(COLA))
    b.ok("Web con píxel: init y PageView", eventos(p.evaluate(COLA)) == ["PageView"] and ["init", PX] in [c[:2] for c in p.evaluate(COLA) or []], p.evaluate(COLA))
    b.ok("Web con píxel: sin errores de JS", not p.errs, p.errs[:3])
    p = b.abrir("/w/?n=prueba", con_px(tier="arranque"), antes=reloj(), espera=1800)
    b.ok("Web en Arranque: también manda PageView", eventos(p.evaluate(COLA)) == ["PageView"], p.evaluate(COLA))
    for nombre, datos in (("Web sin píxel", negocio_cr()[0]), ("Web con píxel raro", con_px(px="<b>1</b>"))):
        p = b.abrir("/w/?n=prueba", datos, antes=reloj(), espera=1800)
        b.ok("%s: no se carga nada" % nombre, not p.evaluate(SCRIPT) and p.evaluate("()=>typeof window.fbq") == "undefined")
        b.ok("%s: sin errores de JS" % nombre, not p.errs, p.errs[:3])
