"""Vista previa de respaldo: si no se puede dibujar la imagen de un negocio (ni la tarjeta simple),
tools/gen-og.py deja la imagen general de Citaly como <slug>/og.jpg, no la anota como hecha (para
reintentar en la próxima corrida) y no toca una imagen que ya existía. Sin navegador y sin red."""
import importlib.util, json, os, shutil, sys, tempfile
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(AQUI, "..", "..", ".."))
fallos = []


def ok(nombre, cond, extra=""):
    print(("  ✓ " if cond else "  ✗ ") + nombre + ("" if cond else "  → " + str(extra)))
    if not cond:
        fallos.append(nombre)


tmp = tempfile.mkdtemp(prefix="og-respaldo-")
try:
    os.makedirs(os.path.join(tmp, "img"))
    os.makedirs(os.path.join(tmp, "tools"))
    for s in ("negocio-nuevo", "negocio-con-imagen", "negocio-normal"):
        os.makedirs(os.path.join(tmp, s))
    shutil.copy(os.path.join(REPO, "img", "og-citaly.png"), os.path.join(tmp, "img", "og-citaly.png"))
    Image.new("RGB", (1200, 630), (10, 20, 30)).save(os.path.join(tmp, "negocio-con-imagen", "og.jpg"), "JPEG")
    antes = open(os.path.join(tmp, "negocio-con-imagen", "og.jpg"), "rb").read()
    jobs = [{"slug": s, "name": "Negocio de prueba", "color": "#2f8cff", "v": "v1"} for s in ("negocio-nuevo", "negocio-con-imagen", "negocio-normal")]
    json.dump(jobs, open(os.path.join(tmp, "tools", ".og-jobs.json"), "w"))

    spec = importlib.util.spec_from_file_location("gen_og", os.path.join(REPO, "tools", "gen-og.py"))
    g = importlib.util.module_from_spec(spec)
    sys.argv = ["gen-og.py"]
    spec.loader.exec_module(g)
    g.RAIZ = tmp
    g.JOBS = os.path.join(tmp, "tools", ".og-jobs.json")
    g.HASHES = os.path.join(tmp, "tools", "og-hash.json")
    g.RESPALDO = os.path.join(tmp, "img", "og-citaly.png")
    dibujar = g.tarjeta

    def tarjeta_que_falla(j):
        if j.get("slug") == "negocio-normal":
            return dibujar(j)
        raise ValueError("fallo simulado al dibujar")

    g.tarjeta = tarjeta_que_falla
    g.main()

    nuevo = os.path.join(tmp, "negocio-nuevo", "og.jpg")
    ok("el negocio sin imagen recibe la de respaldo", os.path.exists(nuevo))
    if os.path.exists(nuevo):
        with Image.open(nuevo) as im:
            ok("la de respaldo mide 1200×630 y es JPEG", im.size == (1200, 630) and im.format == "JPEG", (im.size, im.format))
    hechos = json.load(open(g.HASHES))
    ok("la de respaldo no se anota como hecha: se reintenta en la próxima corrida", "negocio-nuevo" not in hechos, hechos)
    ok("una imagen que ya existía no se toca", open(os.path.join(tmp, "negocio-con-imagen", "og.jpg"), "rb").read() == antes)
    ok("el negocio que sí se pudo dibujar queda anotado", hechos.get("negocio-normal") == "v1" and os.path.exists(os.path.join(tmp, "negocio-normal", "og.jpg")), hechos)

    # Sin la imagen general tampoco se cae: avisa y sigue con los demás.
    os.remove(nuevo)
    g.RESPALDO = os.path.join(tmp, "img", "no-existe.png")
    g.main()
    ok("sin imagen de respaldo no se cae ni inventa un archivo", not os.path.exists(nuevo))
finally:
    shutil.rmtree(tmp, ignore_errors=True)

print("\n" + ("TODO BIEN" if not fallos else "FALLARON %d: %s" % (len(fallos), ", ".join(fallos))))
sys.exit(1 if fallos else 0)
