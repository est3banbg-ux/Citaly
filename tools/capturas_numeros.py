#!/usr/bin/env python3
"""Capturas de Números (pestañas) para que el dueño vea cómo queda, sacadas de la app REAL con negocios de muestra
(tools/pruebas/app/numeros_muestra.py: ~5 meses de citas inventadas, en colones). No toca internet ni datos reales.

    python3 tools/capturas_numeros.py                 # todas, en /home/claude/capturas (o la carpeta de CAPTURAS=...)
    python3 tools/capturas_numeros.py lavacar         # solo un negocio

Celular 390×844 y compu 1440×900. Las de celular son de página completa: la pantalla se estira al alto de la página,
así la barra de abajo queda al final (como al llegar abajo) y no tapa nada en medio.
Reloj fijo: hoy a las 10:00 (hora de Costa Rica), para que «hoy» y «Qué hacer hoy» salgan igual cada vez."""
import datetime, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "pruebas", "app"))
sys.path.insert(0, os.path.join(AQUI, "pruebas"))
from ayuda import Banco, abrir_app  # noqa: E402
from numeros_muestra import muestra  # noqa: E402

SALIDA = os.environ.get("CAPTURAS") or "/home/claude/capturas"
HOY = datetime.date.today()
T0 = int(datetime.datetime(HOY.year, HOY.month, HOY.day, 16, 0, tzinfo=datetime.timezone.utc).timestamp() * 1000)  # 10:00 en Costa Rica
RELOJ = """(function(){var F=%d,_D=Date;function D(a,b,c,d,e,f,g){var n=arguments.length,x=n===0?new _D(F):n===1?new _D(a):new _D(a,b,c===undefined?1:c,d||0,e||0,f||0,g||0);if(!(this instanceof D))return x.toString();return x}
D.prototype=_D.prototype;D.now=function(){return F};D.UTC=_D.UTC;D.parse=_D.parse;window.Date=D})();""" % T0
NOM = {"res": "resumen", "age": "agenda", "cli": "clientes", "rsv": "reservas", "gan": "ganancia"}
PLAN = {  # negocio: (pestañas en celular, pestañas en compu)
    "lavacar": (["res", "age", "cli", "rsv", "gan"], ["res", "age", "cli", "rsv", "gan"]),
    "barberia": (["res", "gan", "cli"], ["res", "gan", "cli"]),
    "unas": (["res", "gan", "cli"], ["res", "gan", "cli"]),
    "taller": (["res", "gan", "cli"], ["res", "gan", "cli"]),
}


def foto(p, ancho, alto, ruta, completa):
    p.set_viewport_size({"width": ancho, "height": alto})
    p.evaluate("()=>window.scrollTo(0,0)")
    p.wait_for_timeout(250)
    if completa:
        h = p.evaluate("()=>document.documentElement.scrollHeight")
        if h > alto:
            p.set_viewport_size({"width": ancho, "height": h})
            p.wait_for_timeout(300)
    p.screenshot(path=ruta)
    print("  ", os.path.basename(ruta), "(", p.evaluate("()=>document.documentElement.scrollHeight"), "px )", ("ERRORES: %s" % p.errs[:2]) if p.errs else "")


def abrir(b, datos, u, ancho, tema=None):
    antes = RELOJ + ("try{localStorage.setItem('citaly_ap',JSON.stringify({pack:%r}))}catch(e){};" % tema if tema else "")
    p = abrir_app(b, datos, u, plan=None, ancho=ancho, espera=2500, antes=antes)
    p.evaluate("()=>{var x=document.querySelector('.nban .nbx');if(x)x.click();go('numeros')}")
    p.wait_for_timeout(500)
    return p


def main():
    os.makedirs(SALIDA, exist_ok=True)
    solo = sys.argv[1:] or list(PLAN)
    with Banco() as b:
        for tipo in solo:
            datos, u = muestra(tipo, HOY)
            print(tipo)
            cel, pc = PLAN[tipo]
            p = abrir(b, datos, u, 390)
            for t in cel:
                p.evaluate("t=>NUM.show(t)", t)
                foto(p, 390, 844, os.path.join(SALIDA, "%s-cel-%s.png" % (tipo, NOM[t])), True)
            if tipo == "lavacar":  # una de celular con tarjetas secundarias abiertas
                p.evaluate("()=>{NUM.show('gan');['bars','cobros'].forEach(k=>{var b=document.querySelector('#np-gan .ncd[data-k='+k+'] .nch');if(b&&b.getAttribute('aria-expanded')!=='true')b.click()})}")
                foto(p, 390, 844, os.path.join(SALIDA, "lavacar-cel-ganancia-abierta.png"), True)
            p.context.close()
            p = abrir(b, datos, u, 1440)
            for t in pc:
                p.evaluate("t=>NUM.show(t)", t)
                foto(p, 1440, 900, os.path.join(SALIDA, "%s-pc-%s.png" % (tipo, NOM[t])), True)
            p.context.close()
            if tipo == "lavacar":
                for tema in ("laca", "perla"):
                    p = abrir(b, datos, u, 390, tema)
                    p.evaluate("()=>NUM.show('res')")
                    foto(p, 390, 844, os.path.join(SALIDA, "lavacar-cel-resumen-%s.png" % tema), True)
                    p.evaluate("()=>NUM.show('age')")
                    foto(p, 390, 844, os.path.join(SALIDA, "lavacar-cel-agenda-%s.png" % tema), True)
                    p.context.close()
                    p = abrir(b, datos, u, 1440, tema)
                    p.evaluate("()=>NUM.show('res')")
                    foto(p, 1440, 900, os.path.join(SALIDA, "lavacar-pc-resumen-%s.png" % tema), True)
                    p.context.close()


if __name__ == "__main__":
    main()
