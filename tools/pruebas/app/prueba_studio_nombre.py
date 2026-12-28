"""En Franjas, Espejos y Cuadros el nombre va en blanco sobre la ropa: con una bata o una camisa blanca no se leía. Aquí toda la ropa es
blanca y se prueban los colores más claros de Studio. Se mide el contraste del nombre con lo que tiene detrás (letra grande: 3 a 1)."""
from ayuda_studio_editor import *
from PIL import Image

CLAROS = ["#f2b01e", "#ffc13b", "#ffd12e", "#bef333", "#b6f04a", "#38e0b5", "#ff8fb8", "#b28ffb", "#7b4dff", "#0b6b4b", "#fff6d8", "#ffffff"]
BUSCA = "()=>[...document.getElementById('cstudio').shadowRoot.querySelectorAll('.st>span b')].map(b=>{var r=b.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})"
PINTA = "c=>document.getElementById('cstudio').shadowRoot.querySelectorAll('.st').forEach((s,i)=>s.style.setProperty('--k',c[i%c.length]))"
BORRA = "()=>document.getElementById('cstudio').shadowRoot.querySelectorAll('.st>span b').forEach(b=>{b.style.color='transparent';b.style.textShadow='none'})"


def de_blanco():
    i = Image.new("RGBA", (440, 550), (0, 0, 0, 0)); i.paste((120, 80, 60, 255), (150, 50, 290, 220)); i.paste((246, 246, 244, 255), (20, 220, 420, 550)); s = io.BytesIO(); i.save(s, "WEBP", quality=86)
    return "data:image/webp;base64," + base64.b64encode(s.getvalue()).decode()


def contraste(px):
    l = [(v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4) for v in (x / 255 for x in px)]; return 1.05 / (.2126 * l[0] + .7152 * l[1] + .0722 * l[2] + .05)


with Banco() as b:
    f = de_blanco()
    for tema in ("franjas", "espejos", "cuadros"):
        st = {"v": 1, "on": True, "tema": tema, "pal": "caracola", "eq": {"0": {"at": 11, "foto": "a"}, "1": {"at": 22, "foto": "b"}, "2": {"at": 33, "foto": "c"}}}
        d, _ = barberia(st, {"a": f, "b": f, "c": f}); q = b.abrir("/r/?n=prueba", d, espera=300, ancho=360, alto=700); q.wait_for_function("()=>window.CitalyStudio&&CitalyStudio.abierto", timeout=15000)
        q.wait_for_function("()=>document.getElementById('cstudio').shadowRoot.querySelectorAll('.st img').length>=3", timeout=8000); q.wait_for_timeout(3300); R = q.evaluate(BUSCA); q.evaluate(BORRA); peor = []
        for k in range(0, len(CLAROS), 3):
            C = CLAROS[k:k + 3]; q.evaluate(PINTA, C); q.wait_for_timeout(250); i = Image.open(io.BytesIO(q.screenshot())).convert("RGB"); e = i.width / 360
            peor += [(round(contraste(i.crop((int(r["x"] * e), int(r["y"] * e), int((r["x"] + r["width"]) * e), int((r["y"] + r["height"]) * e))).resize((1, 1), Image.BOX).getpixel((0, 0))), 2), c) for r, c in zip(R, C)]
        b.ok(f"{tema}: el nombre se lee sobre ropa blanca, con cualquier color", len(R) == 3 and min(peor)[0] >= 3, sorted(peor)[:4]); b.ok(f"{tema}: sin errores", not q.errs, q.errs); q.context.close()
