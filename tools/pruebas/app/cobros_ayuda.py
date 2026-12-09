"""Ayudas para las pruebas de «Cobros, paso 1» (prueba_cobros_paso1*.py): negocios y citas de muestra y un vigía que
anota los enlaces de WhatsApp que se tocan (sin salir de la página), lo que se copia, lo que se comparte y los confirm().

- VIGIA_COBROS: JS que corre antes que la app. window.__WA = hrefs de WhatsApp tocados; __COPIA = textos copiados;
  __CONF = cuántas veces se llamó confirm(); __DESC = descargas (a[download]); __SHARE = archivos compartidos
  (solo si la prueba pone window.__PUEDE_COMPARTIR = true antes de tocar).
- negocio_cobros(tipo, **extra): un negocio de prueba del rubro `tipo` (con su slug «prueba»).
- cita(i, cli, tel, fecha, L, **k): una cita con sus líneas [(servicio, precio)].
"""
import datetime, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import negocio, ts  # noqa: F401

HOY = datetime.date.today().isoformat()


def dia(n):
    return (datetime.date.today() + datetime.timedelta(days=n)).isoformat()


VIGIA_COBROS = r"""
(function(){
  window.__WA=[];window.__COPIA=[];window.__CONF=0;window.__DESC=[];window.__SHARE=[];
  var c0=window.confirm;window.confirm=function(m){window.__CONF++;return c0?c0(m):true};
  document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a");if(!a)return;var h=a.getAttribute("href")||"";
    if(/whatsapp/.test(h)){window.__WA.push(h);e.preventDefault()}
    else if(a.hasAttribute("download")){window.__DESC.push({n:a.getAttribute("download"),h:h});e.preventDefault()}},true);
  try{Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:function(t){window.__COPIA.push(t);return Promise.resolve()},readText:function(){return Promise.resolve("")}}})}catch(e){}
  navigator.canShare=function(d){return !!window.__PUEDE_COMPARTIR&&!!(d&&d.files&&d.files.length)};
  navigator.share=function(d){window.__SHARE.push((d.files||[]).map(function(f){return {n:f.name,t:f.type,s:f.size}}));return Promise.resolve()};
})();
"""


def negocio_cobros(tipo="barberia", **extra):
    nombres = {"barberia": "Barbería El Legado", "detailing": "Brillo Total Detailing", "salud": "Consultorio Dra. Rojas", "spa": "Spa Serena", "mascotas": "Huellitas Spa"}
    kw = {"type": tipo, "name": nombres.get(tipo, "Negocio de prueba")}
    kw.update(extra)
    return negocio(**kw)


def cita(i, cli, tel, fecha, L, st="Lista", **k):
    sub = sum(p for _, p in L)
    x = {"id": i, "cli": cli, "tel": tel, "items": [n for n, _ in L], "lines": [{"n": n, "p": p} for n, p in L], "date": fecha, "time": k.pop("time", "09:00"), "dur": 60,
         "sub": sub, "disc": 0, "fee": 0, "total": sub, "st": st, "at": 1, "src": "app"}
    x.update(k)
    if "total" not in k:
        x["total"] = x["sub"] - x["disc"] + x["fee"]
    return {"biz/U1/jobs/" + i: x}


PROS = [{"k": 0, "n": "Carlos", "sv": [], "days": []}, {"k": 1, "n": "Mario", "sv": [], "days": []}]
