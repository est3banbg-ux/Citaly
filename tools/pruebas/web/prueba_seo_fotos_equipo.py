"""gen-seo.mjs cuenta solo las fotos de trabajos. Las del equipo (Citaly Studio) van en la misma colección sin el campo «i»: si se
contaran, un negocio sin trabajos pasaría por tener fotos y la cara de alguien podría salir en la vista previa del link."""
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import RAIZ

src = open(os.path.join(RAIZ, "tools", "gen-seo.mjs"), encoding="utf-8").read()
val = re.search(r"(?:const val = |function val\()[\s\S]*?\n}", src).group(0)
f = re.search(r"async function infoFotos\([\s\S]*?\n}", src).group(0)
doc = lambda n, **c: {"name": "x/fotos/" + n, "updateTime": "t", "fields": {k: ({"integerValue": str(v)} if isinstance(v, int) and not isinstance(v, bool) else {"booleanValue": v}) for k, v in c.items()}} if c else {"name": "x/fotos/" + n, "updateTime": "t"}
casos = {"solo equipo": [doc("s0_a"), doc("s1_b")], "mezcla": [doc("s0_a"), doc("f2", i=2), doc("f1", i=1), doc("f0", i=0, ba=True)], "ninguna": []}
js = 'const FIRESTORE="http://x";let R;globalThis.fetch=async()=>({ok:true,json:async()=>({documents:R})});\n' + val + "\n" + f + "\nconst C=" + json.dumps(casos) + ";const o={};for(const k in C){R=C[k];o[k]=await infoFotos('a')}console.log(JSON.stringify(o))"
r = subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, encoding="utf-8")
o = json.loads(r.stdout) if r.returncode == 0 else {}
P = [("El script corre", r.returncode == 0, r.stderr[-300:]), ("Solo fotos del equipo: cuenta cero y no hay imagen", o.get("solo equipo") == {"n": 0, "first": None}, o), ("Mezcladas: cuenta los tres trabajos y escoge el primero", (o.get("mezcla") or {}).get("n") == 3 and o["mezcla"]["first"]["id"] == "f1", o), ("Sin fotos sigue igual", o.get("ninguna") == {"n": 0, "first": None}, o)]
for n, c, x in P:
    print(("✅ " if c else "❌ ") + n + ("" if c else " — " + str(x)))
print("\nprueba_seo_fotos_equipo.py: %d de %d bien" % (sum(1 for x in P if x[1]), len(P)))
sys.exit(0 if all(x[1] for x in P) else 1)
