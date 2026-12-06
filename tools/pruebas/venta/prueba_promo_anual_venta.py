"""Página de venta y páginas /para/ con la oferta del 5 dic 2026: promo de Arranque solo el primer mes y plan anual con 2 meses gratis.
- Arriba, en la bajada de planes y en la tarjeta de Arranque: «₡500 el primer mes» (nada de «3 meses» ni «por 3 meses»).
- Cada plan dice su precio al año (₡49.000 / ₡99.000 / ₡199.000) y en dólares US$110 / US$220 / US$450.
- En dólares Arranque es US$1 el primer mes y después US$11 (los precios de tarjeta nuevos).
- La descripción para Google y los datos estructurados ya no dicen «3 meses».
- Las páginas /para/ (generadas con tools/gen-para.mjs) dicen lo mismo.
- Los términos de uso ya no traen el modelo viejo (pago único, 50 % y 50 %, instalación): mes o año, tarjeta o SINPE."""
import glob, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco, RAIZ


def plano(t):
    return re.sub(r"(?<=\d)[\s  .](?=\d{3}\b)", "", t or "")


with Banco() as b:
    p = b.abrir("/", ancho=390, alto=844, espera=2400)
    b.ok("venta: sin errores de JavaScript", not p.errs, p.errs)
    arriba = plano(p.evaluate("()=>{var e=document.querySelector('.pPMt');return e?e.closest('a,div,p,section').innerText:''}"))
    b.ok("venta: el aviso de arriba dice «₡500 el primer mes»", "₡500 el primer mes" in arriba, arriba[:160])
    pl = plano(p.evaluate("()=>document.getElementById('plans').innerText"))
    b.ok("venta: la tarjeta de Arranque dice «el primer mes» y después ₡4900 al mes", "el primer mes" in pl and "Después, ₡4900 al mes" in pl, pl[:400])
    b.ok("venta: cada plan dice su precio al año (2 meses gratis)", all(("o ₡%d al año (2 meses gratis)" % n) in pl for n in (49000, 99000, 199000)), pl[:600])
    todo = plano(p.evaluate("()=>document.body.innerText"))
    b.ok("venta: en ningún lado dice «3 meses»", "3 meses" not in todo, [m.start() for m in re.finditer("3 meses", todo)][:3])
    p.locator('[data-cur="usd"]').click(); p.wait_for_timeout(200)
    pl = plano(p.evaluate("()=>document.getElementById('plans').innerText"))
    b.ok("venta: en dólares Arranque: US$1 el primer mes, después US$11", "US$1" in pl and "Después, US$11 al mes" in pl, pl[:400])
    b.ok("venta: en dólares el año: US$110 / US$220 / US$450", all(("o US$%d al año" % n) in pl for n in (110, 220, 450)), pl[:600])
    p.context.close()

    html = open(os.path.join(RAIZ, "index.html"), encoding="utf-8").read()
    cab = html.split("</head>")[0]
    b.ok("venta: la descripción y los datos estructurados ya no dicen «3 meses»", "3 meses" not in cab, re.findall(r".{60}3 meses.{20}", cab)[:2])
    b.ok("venta: ya no queda «US$9» como precio de Arranque", "US$9." not in html and "US$9 " not in html)

    paginas = sorted(glob.glob(os.path.join(RAIZ, "para", "*", "index.html"))) + [os.path.join(RAIZ, "para", "index.html")]
    malas = [os.path.relpath(f, RAIZ) for f in paginas if "3 meses" in open(f, encoding="utf-8").read()]
    b.ok("/para/: ninguna página dice «3 meses» (%d páginas)" % len(paginas), not malas and len(paginas) >= 12, malas)
    p = b.abrir("/para/barberia/", ancho=390, alto=844, espera=2000)
    t = plano(p.evaluate("()=>document.body.innerText"))
    b.ok("/para/barberia: «₡500 el primer mes» y el precio al año", "₡500 el primer mes" in t and "o ₡49000 al año (2 meses gratis)" in t, t[:300])
    faq = plano(p.evaluate("()=>document.body.textContent"))  # la respuesta está dentro de un <details> cerrado: innerText no la trae
    b.ok("/para/barberia: la pregunta «¿Cuánto cuesta?» habla del primer mes y del año", "₡500 el primer mes y después ₡4900 al mes, o ₡49000 si pagás el año" in faq)
    b.ok("/para/barberia: sin errores de JavaScript", not p.errs, p.errs)
    p.context.close()

    term = open(os.path.join(RAIZ, "terminos.html"), encoding="utf-8").read()
    b.ok("términos: sin el modelo viejo (pago único, 50 %, instalación)", not any(x in term for x in ("50 %", "una sola vez", "instalación", "150.000", "30.000")), [x for x in ("50 %", "una sola vez", "instalación") if x in term])
    b.ok("términos: se paga por mes o por año, con tarjeta o SINPE, sin permanencia", all(x in term for x in ("por mes o por año", "tarjeta", "SINPE", "No hay contrato de permanencia")))
