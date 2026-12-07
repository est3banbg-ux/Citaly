"""Slugs reservados: la lista RESERVED de la app (app/index.html) y reservedSlug() de firestore.rules tienen que ser iguales
(y el admin nuevo, que se salta las reglas, tiene que reservar lo mismo),
y las carpetas reales del sitio (blog, herramientas, para) tienen que estar en las dos y en tools/gen-seo.mjs, para que ningún
negocio nuevo se pueda llamar como ellas (su página taparía la del sitio). No abre el navegador: lee los archivos."""
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco, RAIZ

leer = lambda f: open(os.path.join(RAIZ, f), encoding="utf-8").read()
app = re.search(r"var RESERVED=\[([^\]]*)\];", leer("app/index.html"))
reglas = re.search(r"function reservedSlug\(s\) \{\s*return s in \[([^\]]*)\];", leer("firestore.rules"))
seo = re.search(r"const RESERVED = new Set\(\[([^\]]*)\]\)", leer("tools/gen-seo.mjs"))
lista = lambda m: re.findall(r"""["']([^"']+)["']""", m.group(1)) if m else []
A, R, S = lista(app), lista(reglas), lista(seo)
# El admin nuevo tiene su propia lista (nucleo.js) y la completa en ui.js: se salta las reglas (isAdmin), así que tiene que reservar lo mismo.
adm = re.search(r"var RESERVED=\[([^\]]*)\];", leer("admin/nuevo/nucleo.js"))
ext = re.search(r"\[([^\]]*)\]\.forEach\(function\(x\)\{if\(RESERVED\.indexOf", leer("admin/nuevo/ui.js"))
D = set(lista(adm)) | set(lista(ext))
CARPETAS = ["blog", "herramientas", "para"]

with Banco(nombre="prueba_slugs_reservados.py") as b:
    b.ok("encontré las tres listas", A and R and S, [len(A), len(R), len(S)])
    b.ok("app y reglas tienen la misma lista (mismo orden)", A == R, [sorted(set(A) ^ set(R))])
    for c in CARPETAS:
        b.ok("«%s» existe como carpeta del sitio" % c, os.path.exists(os.path.join(RAIZ, c, "index.html")))
        b.ok("«%s» reservado en app, reglas y gen-seo" % c, c in A and c in R and c in S)
    b.ok("«tools» reservado en app, reglas y gen-seo", "tools" in A and "tools" in R and "tools" in S)
    b.ok("gen-seo reserva todo lo que reservan la app y las reglas", set(A) <= set(S), sorted(set(A) - set(S)))
    b.ok("el admin nuevo reserva todo lo que reservan la app y las reglas", adm and ext and set(A) <= D, sorted(set(A) - D))
