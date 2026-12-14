"""Portada de la plantilla Clara con una foto mucho más ancha que el cuadro (caso Auto Polarizado Wily, 13 dic:
la foto de la fachada salía recortada y el rótulo se leía «OLARIZDO WILI»).
- Foto muy ancha (2:1): se ve ENTERA (object-fit: contain) sobre su copia difuminada, en celular y en compu.
- Foto 4:3, cuadrada o vertical: igual que siempre (llena el cuadro, sin copia difuminada).
- Foto 3:2: entera en compu (cuadro casi cuadrado), como siempre en celular; al cambiar el ancho se acomoda sola.
- Portada propia del dueño (web.cover con su foto) ancha: también entera. Portadas de fábrica y dibujo: como siempre.
- La foto sigue abriendo en grande, la etiqueta sigue visible y no hay desborde."""
import base64, struct, zlib
from ayuda_web import Banco, armar, abrir, revisar


def png(w, h, rgb=(40, 90, 200)):
    fila = b"\x00" + bytes(rgb) * w
    def ch(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    crudo = b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(fila * h)) + ch(b"IEND", b"")
    return "data:image/png;base64," + base64.b64encode(crudo).decode()


def foto(w, h, cap="Nuestro local"):
    return [{"img": png(w, h), "cap": cap, "i": 0, "ba": False}]


EST = """()=>{const el=document.querySelector('#clMedia .cl-big');if(!el)return null;const im=el.querySelector('img:not(.cl-bgi)'),bg=el.querySelector('.cl-bgi'),r=el.getBoundingClientRect();
return {fit:el.classList.contains('fit'),of:im?getComputedStyle(im).objectFit:'',bg:!!bg&&getComputedStyle(bg).display!=='none',blur:bg?getComputedStyle(bg).filter:'',
 w:Math.round(r.width),h:Math.round(r.height),df:el.hasAttribute('data-fit'),cap:(()=>{const c=el.querySelector('.cl-hcap');if(!c)return null;const q=c.getBoundingClientRect();const t=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return !!t&&(t===c||c.contains(t))})()}}"""


def estado(p, ancho):
    p.set_viewport_size({"width": ancho, "height": 850})
    p.wait_for_timeout(260)
    p.evaluate("()=>scrollTo(0,0)")
    return p.evaluate(EST)


with Banco() as b:
    # 1. Foto 2:1 (como la fachada con rótulo): entera en celular y compu
    p = abrir(b, armar(layout="clara", fotos=foto(400, 200)))
    revisar(b, p, "foto 2:1")
    for ancho in (360, 400, 768, 1280):
        e = estado(p, ancho)
        b.ok("foto 2:1 a %d px: se ve entera sobre su copia difuminada" % ancho, e and e["fit"] and e["of"] == "contain" and e["bg"] and "blur" in e["blur"], e)
        b.ok("foto 2:1 a %d px: la etiqueta de la foto sigue a la vista" % ancho, e and e["cap"] is True, e)
    e0 = estado(p, 400)
    p.click("#clMedia .cl-big")
    b.ok("foto 2:1: tocarla sigue abriéndola en grande", p.evaluate("()=>document.getElementById('lb').classList.contains('on')"))
    b.ok("foto 2:1: solo una copia difuminada aunque cambie el ancho varias veces", p.evaluate("()=>document.querySelectorAll('#clMedia .cl-bgi').length") == 1)
    b.ok("foto 2:1: sin errores de JS", not p.errs, p.errs[:3])
    p.context.close()

    # 2. El cuadro mide lo mismo con foto ancha que con foto normal (no se mueve nada más)
    p = abrir(b, armar(layout="clara", fotos=foto(400, 300)))
    for ancho in (360, 400, 768, 1280):
        e = estado(p, ancho)
        b.ok("foto 4:3 a %d px: como siempre (llena el cuadro, sin copia)" % ancho, e and not e["fit"] and e["of"] == "cover" and not e["bg"], e)
    e1 = estado(p, 400)
    b.ok("el cuadro de la portada mide igual con foto ancha y con foto normal", (e0["w"], e0["h"]) == (e1["w"], e1["h"]), (e0, e1))
    p.context.close()

    for nombre, (w, h) in (("cuadrada", (300, 300)), ("vertical", (200, 400))):
        p = abrir(b, armar(layout="clara", fotos=foto(w, h)))
        for ancho in (400, 1280):
            e = estado(p, ancho)
            b.ok("foto %s a %d px: como siempre" % (nombre, ancho), e and not e["fit"] and e["of"] == "cover" and not e["bg"], e)
        b.ok("foto %s: sin errores de JS" % nombre, not p.errs, p.errs[:3])
        p.context.close()

    # 3. Foto 3:2: entera en compu, como siempre en celular, y se acomoda al cambiar el ancho
    p = abrir(b, armar(layout="clara", fotos=foto(300, 200)))
    e = estado(p, 400)
    b.ok("foto 3:2 en celular: como siempre", e and not e["fit"] and e["of"] == "cover" and not e["bg"], e)
    e = estado(p, 1280)
    b.ok("foto 3:2 en compu: entera", e and e["fit"] and e["of"] == "contain" and e["bg"], e)
    e = estado(p, 400)
    b.ok("foto 3:2 de vuelta en celular: como siempre otra vez", e and not e["fit"] and e["of"] == "cover" and not e["bg"], e)
    p.context.close()

    # 4. Portada propia del dueño (su foto en web.cover), sin fotos de trabajos
    p = abrir(b, armar(layout="clara", web={"cover": png(400, 200)}))
    revisar(b, p, "portada propia 2:1")
    e = estado(p, 400)
    b.ok("portada propia ancha: se ve entera", e and e["df"] and e["fit"] and e["of"] == "contain" and e["bg"], e)
    p.context.close()

    # 5. Portada de fábrica y dibujo automático: no se tocan
    for nombre, web in (("de fábrica", {}), ("dibujo", {"cover": "auto"})):
        p = abrir(b, armar(layout="clara", web=web))
        e = estado(p, 1280)
        b.ok("portada %s: como siempre" % nombre, e is None or (not e["df"] and not e["fit"] and not e["bg"]), e)
        b.ok("portada %s: sin errores de JS" % nombre, not p.errs, p.errs[:3])
        p.context.close()
