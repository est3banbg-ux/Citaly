"""Fotos del equipo subidas desde un iPhone. Safari no sabe hacer webp: con un solo png la foto pesaba unos 500 KB y salía de 500 a 720 de
ancho. Ahora va en dos partes, «jpeg silueta», y se ve recortada en el editor, en la vista previa y en la reserva."""
from ayuda_studio_editor import *

SAFARI = "(function(){var o=HTMLCanvasElement.prototype.toDataURL;HTMLCanvasElement.prototype.toDataURL=function(t,q){return o.call(this,t==='image/webp'?'image/png':t,q)}})();"
FOTOS = "pub/prueba/fotos/"
ESPERA = "()=>!!document.getElementById('stuEd').shadowRoot.querySelector('#cFoto img')"
RESERVA = "()=>{var i=document.getElementById('cstudio').shadowRoot.querySelector('.st img');return i?[i.naturalWidth,getComputedStyle(i).webkitMaskImage.slice(0,20),i.src.slice(0,16)]:null}"


def ruidosa(ancho=1000, alto=1300):
    """Con textura, como una foto de verdad: un png se la traga mal."""
    from PIL import Image
    i = Image.open(io.BytesIO(dibujo(ancho, alto))).convert("RGB"); s = io.BytesIO()
    Image.blend(i, Image.effect_noise((ancho, alto), 60).convert("RGB"), .3).save(s, "PNG"); return s.getvalue()


def reserva(b, d, pub, fotos):
    q = b.abrir("/r/?n=prueba", {**d, "pub/prueba": pub, **fotos}, espera=300); q.wait_for_function("()=>window.CitalyStudio&&CitalyStudio.abierto", timeout=15000)
    try:
        q.wait_for_function("()=>!!document.getElementById('cstudio').shadowRoot.querySelector('.st img')", timeout=5000)
    except Exception:
        pass
    return q


with Banco() as b:
    d, u = barberia(); p = abrir_app(b, d, u, espera=1300, sin_sw=True, antes=SAFARI); quitafondos(p); abre_editor(p); sube(p, 0, ruidosa()); p.wait_for_function(ESPERA, timeout=9000); p.wait_for_timeout(400)
    b.ok("En la ficha sale recortada", p.evaluate("()=>getComputedStyle(document.getElementById('stuEd').shadowRoot.querySelector('#cFoto img')).webkitMaskImage.indexOf('url(')===0"))
    b.ok("…y en la vista previa", visto(p, "(()=>{var i=r.querySelector('.st img');return !!i&&getComputedStyle(i).webkitMaskImage.indexOf('url(')===0})()"))
    publica(p); W = [x for x in b.escrituras(p, FOTOS) if x[0] == "set"]; img = W[0][2]["img"]; a = img.split(" "); from PIL import Image
    I = [Image.open(io.BytesIO(base64.b64decode(x.split(",")[1]))) for x in a]
    b.ok("Va en dos partes: la foto en jpeg y la silueta en png, sin más campos", len(W) == 1 and list(W[0][2]) == ["img"] and [x[:15] for x in a] == ["data:image/jpeg", "data:image/png;"], [x[:20] for x in a])
    b.ok("Queda con todo el detalle y cabe de sobra", [i.size for i in I] == [(880, 1100)] * 2 and len(img) < 560000, [[i.size for i in I], len(img)])
    m = I[1].convert("RGBA").getchannel("A"); b.ok("La silueta deja afuera el fondo y adentro a la persona", m.getpixel((3, 1000)) == 0 and m.getpixel((440, 700)) == 255, [m.getpixel((3, 1000)), m.getpixel((440, 700))])
    pub = ultima(b, p, "pub/prueba", "web"); fid = pub["web"]["studio"]["eq"]["0"]["foto"]
    # cerrar y volver a abrir: la lee de vuelta sin creer que falta
    p.click(E + "#sale"); p.wait_for_function("()=>!StudioEd.abierto"); p.wait_for_timeout(300); abre_editor(p); p.click(E + '.tm[data-t="espejos"]'); p.wait_for_timeout(300); n = len(b.escrituras(p)); publica(p)
    b.ok("Al volver a abrir la reconoce: cambia el diseño sin tocar la foto", guardado(b, p)[0]["eq"]["0"].get("foto") == fid and not [x for x in b.escrituras(p)[n:] if x[1].startswith(FOTOS)] and not p.errs, [guardado(b, p)[0], p.errs]); p.context.close()
    q = reserva(b, d, pub, {FOTOS + fid: {"img": img}}); r = q.evaluate(RESERVA); b.ok("En la reserva sale recortada", r == [880, 'url("data:image/png;', "data:image/jpeg;"] and not q.errs, [r, q.errs]); q.context.close()
    # lo que venga raro no entra: la segunda parte va dentro de un estilo
    j = a[0]
    for nombre, x in (("código en la silueta", j + " data:image/png;base64,AAAA);background:url(https://malo.test/x"), ("la silueta de otro sitio", j + " https://malo.test/x.png"), ("tres partes", img + " " + a[1]), ("la foto dañada", "javascript:alert(1) " + a[1])):
        q = reserva(b, d, pub, {FOTOS + fid: {"img": x}}); h = q.evaluate("()=>document.getElementById('cstudio').shadowRoot.innerHTML"); b.ok("No entra: " + nombre, "malo.test" not in h and "javascript:" not in h and q.evaluate(RESERVA) is None and not q.errs, q.errs); q.context.close()
