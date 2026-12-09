"""Cobros, paso 1 (9 dic 2026) · lo que NO debía cambiar: comparación contra la app de ANTES (commit BASE).

Abre la app de antes (sacada del historial de git a una carpeta temporal) y la de ahora con los mismos datos y el mismo reloj,
y compara el HTML que dibujan cuando no hay nada de lo nuevo encendido:
- Agenda sin deudas (tarjeta de hoy, resumen del día y citas), con y sin «Elegir con quién».
- Cierre de caja sin «Elegir con quién» y sin deudas (hoja y texto de WhatsApp) en un negocio de carros.
- Números → Ganancia sin deudas (tarjeta Cobros).
Si el commit BASE no está en este clon (clon superficial), la prueba lo dice y no compara (no cuenta como bien ni como mal).
Si algún día se cambia A PROPÓSITO la tarjeta de hoy, el resumen del día, el cierre o la tarjeta Cobros, esta prueba ya cumplió:
se puede borrar o subir BASE a ese commit."""
import io, os, re, subprocess, sys, tarfile, tempfile, datetime
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, abrir_app
from comun.base import RAIZ
from cobros_ayuda import negocio_cobros, cita, HOY, dia, PROS

BASE = "88b592c"
HOYD = datetime.date.today()
T0 = int(datetime.datetime(HOYD.year, HOYD.month, HOYD.day, 19, 0, tzinfo=datetime.timezone.utc).timestamp() * 1000)
RELOJ = """(function(){var F=%d,_D=Date;function D(a,b,c,d,e,f,g){var n=arguments.length,x=n===0?new _D(F):n===1?new _D(a):new _D(a,b,c===undefined?1:c,d||0,e||0,f||0,g||0);if(!(this instanceof D))return x.toString();return x}
D.prototype=_D.prototype;D.now=function(){return F};D.UTC=_D.UTC;D.parse=_D.parse;window.Date=D})();""" % T0


def escenarios():
    E = []
    for q in (False, True):
        extra = dict(quien=True, quienAt=1, lanes=2, pros=PROS) if q else {}
        d, u = negocio_cobros("barberia", **extra)
        d.update(cita("A1", "Ana", "88881111", HOY, [("Corte", 8000)], pays=[{"m": "SINPE", "a": 8000, "at": 0}], time="08:00", **({"wk": 0, "who": "Carlos"} if q else {})))
        d.update(cita("A2", "Luis", "88882222", HOY, [("Barba", 4000)], st="Confirmada", time="16:00", **({"wk": 1, "who": "Mario"} if q else {})))
        d.update(cita("A3", "Vieja", "88883333", dia(-2), [("Corte", 8000)]))
        E.append(("barbería %s «Elegir con quién»" % ("con" if q else "sin"), d, u, "turbo"))
    d, u = negocio_cobros("detailing")
    d.update(cita("T1", "Carlos", "88881111", HOY, [("Lavado", 8000)], pays=[{"m": "Efectivo", "a": 8000, "at": 0}], time="09:00"))
    d.update(cita("T2", "Marta", "88884444", HOY, [("Pulido", 15000)], st="No vino", time="10:00"))
    E.append(("detailing sin deudas", d, u, "turbo"))
    d, u = negocio_cobros("detailing")
    E.append(("día libre", d, u, "arranque"))
    return E


FOTO = r"""()=>{var o={};go('agenda');SEL=ymd(new Date());renderAg();
  ['hero','dsum','dayList','pend'].forEach(function(k){o[k]=document.getElementById(k).innerHTML});
  if(can('cierre')){cierreSheet(ymd(new Date()));o.cierre=document.getElementById('shC').innerHTML;var a=document.querySelector('#shC a.btn.wa');o.cierreTxt=a?decodeURIComponent(a.getAttribute('href').split('text=')[1]||''):'';closeSheet(true)}
  go('numeros');NUM.show('gan');var c=document.querySelector('[data-k="cobros"]');o.cobros=c?c.innerHTML:'';return o}"""


def fotos(raiz):
    out = {}
    with Banco(raiz=raiz, nombre="(app de antes)" if raiz != RAIZ else None) as b:
        for nombre, d, u, plan in escenarios():
            p = abrir_app(b, d, u, plan, antes=RELOJ, espera=2500)
            out[nombre] = p.evaluate(FOTO)
            out[nombre]["errs"] = p.errs[:2]
            p.context.close()
        b.res = []  # esta pasada solo toma fotos: sin resumen
        b.resumen = lambda: None
    return out


def limpio(h):
    return re.sub(r"\s+", " ", h or "").strip()


tmp = tempfile.mkdtemp(prefix="citaly-antes-")
try:
    tar = subprocess.run(["git", "-C", RAIZ, "archive", BASE, "app", "cfg.js", "style.css"], capture_output=True, timeout=60)
    hay = tar.returncode == 0 and tar.stdout
except Exception:
    hay = False
if not hay:
    print("⚠️  El commit %s no está en este clon (¿clon superficial?): no se puede comparar con la app de antes. Prueba SALTADA." % BASE)
    sys.exit(0)
tarfile.open(fileobj=io.BytesIO(tar.stdout)).extractall(tmp)
os.symlink(os.path.join(RAIZ, "img"), os.path.join(tmp, "img"))

antes = fotos(tmp)
ahora = fotos(RAIZ)
with Banco(nombre=os.path.basename(__file__)) as b:
    for nombre in antes:
        A, N = antes[nombre], ahora[nombre]
        for k in ("hero", "dsum", "dayList", "pend", "cobros"):
            b.ok("[%s] %s igual que antes" % (nombre, k), limpio(A.get(k)) == limpio(N.get(k)), "\nANTES: %s\nAHORA: %s" % (limpio(A.get(k))[:400], limpio(N.get(k))[:400]))
        if "cierre" in A:
            ha, hn, ta, tn = A["cierre"], N.get("cierre", ""), A["cierreTxt"], N.get("cierreTxt", "")
            nota = ""
            if "barbería" in nombre:  # cambio a propósito: un negocio que no es de carros ya no dice 🚗 en el texto
                ha, ta, nota = ha.replace("%F0%9F%9A%97%20Atendidos", "%F0%9F%91%A5%20Atendidos"), ta.replace("🚗 Atendidos", "👥 Atendidos"), " (salvo 🚗 → 👥)"
            if "con «Elegir" in nombre:  # lo nuevo a propósito: la sección por persona; quitándola, todo lo demás igual
                b.ok("[%s] el cierre trae «Por barbero» (hoja y texto)" % nombre, 'class="cpH"' in hn and "👤 Por barbero" in tn)
                hn = re.sub(r'<h3 class="cpH">.*?</h3><div class="card dsum cpL"[^>]*>.*?</div></div>', "", hn)
                hn = re.sub(r"%0A%0A%F0%9F%91%A4%20Por%20.*?(?=\")", "", hn)
                tn = re.sub(r"\n\n👤 Por [\s\S]*$", "", tn)
                nota += " sin contar la sección «Por barbero»"
            b.ok("[%s] hoja del cierre igual que antes%s" % (nombre, nota), limpio(ha) == limpio(hn), "\nANTES: %s\nAHORA: %s" % (limpio(ha)[-500:], limpio(hn)[-500:]))
            b.ok("[%s] texto del cierre igual que antes%s" % (nombre, nota), ta == tn, "\nANTES: %s\nAHORA: %s" % (ta, tn))
        b.ok("[%s] sin errores (antes y ahora)" % nombre, not A["errs"] and not N["errs"], (A["errs"], N["errs"]))
