"""Ayudas para las pruebas del asistente con IA (app/ia.js). Solo para tools/pruebas/app/prueba_asistente_*.py.

- WORKER: JS que reemplaza fetch() hacia C.iaUrl con un Worker de mentira. Las respuestas se ponen en cola (window.__IAQ):
  un objeto, una función(body) o "red" (falla la conexión). Si no hay nada en la cola responde un texto.
  Cada pedido queda en window.__IAREQ (cuerpo ya leído) y en window.__IARAW (el texto tal cual salió de la app).
  Revisa cada pedido con las MISMAS reglas que el Worker (webhook/worker.js, iaValida): si algo no calza lo anota en
  window.__IAMAL y responde {"error":"datos"} 400, como el de verdad.
- demo(): negocio inventado «Detailing Demo» con clientes que tienen teléfono, correo y dirección (para revisar que nada de eso
  salga hacia el Worker), citas viejas (para reactivar), de hoy y de mañana.
- R / T / U: arman respuestas del Worker. cola(p, ...), manda(p, texto), espera(p), resultado(p, id_herramienta).
- CUERPOS / valida_worker(b, que): cada pedido que la app manda queda también en CUERPOS (de todas las páginas de la prueba, aunque
  se recarguen); al final de cada prueba valida_worker los pasa por el worker.js REAL (tools/pruebas/worker/valida_pedidos.mjs).
  La revisión de __IAVAL de arriba es una copia a mano y puede quedarse atrás: la que manda es la del Worker real.
"""
import datetime, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, dia, html_mal, esperar, texto_hoja, PLANES, ts  # noqa: F401

WORKER = r"""
window.__IAREQ=[];window.__IAQ=[];window.__IAMAL=[];window.__IARAW=[];
window.__TR=function(b,id){for(var i=b.messages.length-1;i>=0;i--){var c=b.messages[i].content;if(Array.isArray(c))for(var k=0;k<c.length;k++)if(c[k].type==="tool_result"&&c[k].tool_use_id===id)return c[k].content}return null};
window.__IAVAL=function(b){var e=[],M=b.messages,tot=0,vistos={};
  if("text" in b)e.push("lleva el campo text");if(b.mode!=="chat")e.push("mode");
  if(!/^[A-Za-z0-9_-]{16,40}$/.test(b.turn||""))e.push("turn "+b.turn);
  if(!Array.isArray(M)||!M.length||M.length>24){e.push("cantidad de mensajes");return e}
  M.forEach(function(m){var c=m.content;if(m.role!=="user"&&m.role!=="assistant")e.push("rol "+m.role);
    if(typeof c==="string"){if(!c.trim())e.push("texto vacío");tot+=c.length}
    else if(Array.isArray(c)&&c.length&&c.length<=16){var tx=false;c.forEach(function(k){
      if(k.type==="text"){if(typeof k.text!=="string"||!k.text.trim())e.push("bloque de texto vacío");tx=true;tot+=String(k.text).length}
      else if(k.type==="tool_use"){if(m.role!=="assistant")e.push("tool_use en user");if(!/^[A-Za-z0-9_-]{1,100}$/.test(k.id||""))e.push("id raro");if(vistos[k.id])e.push("id repetido "+k.id);vistos[k.id]=1;
        if(!k.input||typeof k.input!=="object"||Array.isArray(k.input))e.push("input");tot+=JSON.stringify(k.input||{}).length}
      else if(k.type==="tool_result"){if(m.role!=="user")e.push("tool_result en assistant");if(tx)e.push("tool_result después de texto");if(typeof k.content!=="string"||k.content.length>2500)e.push("resultado no es texto o pasa de 2500 ("+String(k.content).length+")");tot+=String(k.content).length}
      else e.push("bloque "+k.type)})}
    else e.push("content")});
  if(tot>24000)e.push("pasa de 24000 caracteres: "+tot);
  if(M[0].role!=="user"||M[M.length-1].role!=="user")e.push("el primero y el último tienen que ser del dueño");
  var c0=M[0].content;if(Array.isArray(c0)&&!c0.some(function(k){return k.type==="text"}))e.push("el primer mensaje no trae texto");
  function ids(m,t,f){return m&&Array.isArray(m.content)?m.content.filter(function(x){return x.type===t}).map(function(x){return x[f]}):[]}
  M.forEach(function(m,i){var u=ids(m,"tool_use","id");if(u.length){var s=M[i+1]&&M[i+1].role==="user"?ids(M[i+1],"tool_result","tool_use_id"):[];if(s.length!==u.length||!u.every(function(id){return s.indexOf(id)>=0}))e.push("tool_use sin su resultado en el mensaje siguiente")}
    var r=ids(m,"tool_result","tool_use_id");if(r.length){var a=M[i-1]&&M[i-1].role==="assistant"?ids(M[i-1],"tool_use","id"):[];if(!r.every(function(id){return a.indexOf(id)>=0}))e.push("resultado sin su tool_use justo antes")}});
  var x=b.ctx||{};if(x.hoy&&!/^\d{4}-\d{2}-\d{2}$/.test(x.hoy))e.push("hoy");if(x.hora&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(x.hora))e.push("hora");
  if(String(x.ficha||"").length>3000)e.push("ficha de "+String(x.ficha).length);if(!Array.isArray(x.notas||[])||(x.notas||[]).length>10||(x.notas||[]).some(function(n){return typeof n!=="string"||n.length>140}))e.push("notas");
  return e};
(function(){var f=window.fetch;window.fetch=function(u,o){if(/workers\.dev\/ia$/.test(String(u))){var raw=String(o&&o.body||""),b=JSON.parse(raw);window.__IARAW.push(raw);window.__IAREQ.push(b);if(window.__iaGuarda)try{window.__iaGuarda(raw)}catch(e){};
    var mal=b.mode==="chat"?window.__IAVAL(b):[];if(mal.length){window.__IAMAL.push(mal);return Promise.resolve(new Response('{"error":"datos"}',{status:400,headers:{"content-type":"application/json"}}))}
    var r=window.__IAQ.length?window.__IAQ.shift():{ok:true,content:[{type:"text",text:"Listo."}],stop:"end_turn",max:40,left:39,vuelta:1};
    if(typeof r==="function")r=r(b);if(r==="red")return Promise.reject(new TypeError("Failed to fetch"));
    var st=r.__st||200;return new Promise(function(ok){setTimeout(function(){ok(new Response(JSON.stringify(r),{status:st,headers:{"content-type":"application/json"}}))},window.__IALAT||30)})}
  return f.apply(this,arguments)}})();
"""


def fecha(n):
    return (datetime.date.today() + datetime.timedelta(days=n)).isoformat()


HOY, MAN = fecha(0), fecha(1)
SERV = [{"id": "s1", "n": "Lavado completo", "p": 15000, "d": 120, "ic": "img:lavados"},
        {"id": "s2", "n": "Pulido de focos", "p": 18000, "d": 120, "ic": "img:foco_polimero_real"},
        {"id": "s3", "n": "Detallado interior", "p": 25000, "d": 120, "ic": "img:tapiceria"},
        {"id": "s4", "n": "Encerado", "p": 12000, "d": 60, "ic": "img:pulidora"}]
# Datos privados de los clientes: NINGUNO puede salir hacia el Worker
TELS = ["88112201", "88112202", "88112203", "88112204", "88112205", "88112206", "88112207", "88112208"]
PRIVADO = TELS + ["8811 2201", "8811-2202", "50688112203", "carlos.j@correo-falso.cr", "laura.m@correo-falso.cr", "andrea@correo-falso.cr",
                  "300 m este de la iglesia", "frente al parque", "Barrio Escalante casa 14", "9.9301", "Del súper 50 m al norte", "portón negro"]
CLIS = [{"id": "k1", "n": "Carlos Jiménez", "tel": "8811 2201", "cada": 0, "svc": "Lavado completo", "svcs": ["Lavado completo"], "prox": "", "ubic": "Curridabat, 300 m este de la iglesia",
         "nota": "correo carlos.j@correo-falso.cr", "pl": "BCD123", "car": "Toyota Hilux", "at": 1},
        {"id": "k2", "n": "Andrea Solís", "tel": "8811-2202", "cada": 0, "svc": "", "svcs": [], "prox": "", "ubic": "San Pedro, frente al parque", "nota": "andrea@correo-falso.cr", "at": 1},
        {"id": "k3", "n": "Laura Mora", "tel": "88112207", "cada": 0, "svc": "", "svcs": [], "prox": "", "ubic": "Del súper 50 m al norte, portón negro", "nota": "laura.m@correo-falso.cr", "at": 1}]


def cita(i, cli, tel, fecha_, hora, svc, st="Confirmada", dur=120, **k):
    s = [x for x in SERV if x["n"] == svc][0]
    j = {"id": i, "cli": cli, "tel": tel, "items": [svc], "lines": [{"n": svc, "p": s["p"]}], "date": fecha_, "time": hora, "dur": dur, "sub": s["p"], "disc": 0, "fee": 0,
         "total": s["p"], "veh": "", "ubic": "", "addr": "", "zone": "", "how": "", "note": "", "st": st, "web": False, "src": "app", "at": 1, "upd": 1}
    j.update(k)
    return j


def citas():
    L = [cita("p1", "Carlos Jiménez", "88112201", fecha(-20), "10:00", "Lavado completo", "Lista", ubic="9.9301,-84.0501", note="Barrio Escalante casa 14"),
         cita("p2", "Andrea Solís", "88112202", fecha(-74), "09:00", "Lavado completo", "Lista"),
         cita("p3", "Marco Quesada", "88112203", fecha(-81), "13:00", "Pulido de focos", "Lista", addr="Del súper 50 m al norte"),
         cita("p4", "Daniela Rojas", "88112204", fecha(-96), "08:00", "Detallado interior", "Lista"),
         cita("h1", "María Rodríguez", "88112205", HOY, "09:00", "Lavado completo"),
         cita("h2", "José Vargas", "88112206", HOY, "11:00", "Pulido de focos"),
         cita("h3", "Laura Mora", "88112207", HOY, "15:00", "Detallado interior", "Por confirmar", web=True, src="web")]
    return {"biz/U1/jobs/" + j["id"]: j for j in L}


def demo(**extra):
    horas = [{"on": True, "a": "07:00", "b": "18:00"} for _ in range(7)]
    d, u = negocio(name="Detailing Demo", slug="detailing-demo", type="detailing", hours=horas, services=[dict(x) for x in SERV], clis=[dict(x) for x in CLIS],
                   lead=0, ahead=21, slot=30, onb={"hide": True}, wa="88880000", addr="San José")
    d["pub/detailing-demo"] = dict(d.pop("pub/prueba"), slug="detailing-demo", name="Detailing Demo")
    d.update(citas())
    for k, v in extra.items():
        if k.startswith("biz/"):
            d[k] = v
        else:
            d["biz/U1"][k] = v
    return d, u


def T(t):
    return {"type": "text", "text": t}


def U(i, name, **inp):
    return {"type": "tool_use", "id": i, "name": name, "input": inp}


def R(*bloques, max=40, left=39, vuelta=1):
    b = list(bloques)
    return {"ok": True, "content": b, "stop": "tool_use" if any(x["type"] == "tool_use" for x in b) else "end_turn", "max": max, "left": left, "vuelta": vuelta}


def cola(p, *items):
    """Pone respuestas en la cola del Worker falso. dict = respuesta fija; str = función JS (recibe el cuerpo del pedido)."""
    for x in items:
        p.evaluate("()=>{window.__IAQ.push(" + (x if isinstance(x, str) and x != "red" else json.dumps(x)) + ")}")


CUERPOS = []  # TODO lo que la app le mandó al Worker en esta prueba (todas las páginas, también después de recargar)


def abrir(b, datos, usuario, plan="prueba", ancho=400, antes="", alto=850):
    p = abrir_app(b, datos, usuario, plan, ancho=ancho, antes=WORKER + antes)
    p.expose_function("__iaGuarda", lambda raw: CUERPOS.append(raw))
    if alto != 850:
        p.set_viewport_size({"width": ancho, "height": alto})
    return p


def chat(p, q=None):
    p.evaluate("q=>{closeSheet(true);iaOpen(q||undefined)}", q)
    esperar(p, "()=>!!document.getElementById('iaL')", 3000)
    p.wait_for_timeout(420)  # la hoja termina de subir (.34 s)
    espera(p)


def espera(p, ms=4000):
    p.wait_for_timeout(60)
    return esperar(p, "()=>!document.querySelector('#iaL .iaDots')", ms)


def manda(p, texto):
    p.evaluate("t=>{var e=document.getElementById('iaT');e.value=t;e.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('iaFm').requestSubmit()}", texto)
    espera(p)


def toca(p, sel, idx=-1):
    """Toca el botón `sel` dentro del chat (por defecto el último que haya)."""
    ok = p.evaluate("([s,i])=>{var L=document.querySelectorAll('#iaL '+s);var e=L[i<0?L.length+i:i];if(!e)return false;e.click();return true}", [sel, idx])
    p.wait_for_timeout(150)
    esperar(p, "()=>!(window.IA&&IA._estado()&&IA._estado().v.some(function(x){return x.st==='run'}))", 3000)  # la ficha terminó de guardarse
    espera(p)
    return ok


def resultado(p, tid):
    """Lo que la app le contestó a la IA para la herramienta `tid` (el último pedido que lo trae)."""
    return p.evaluate("id=>{for(var i=window.__IAREQ.length-1;i>=0;i--){var r=window.__TR(window.__IAREQ[i],id);if(r!=null)return r}return null}", tid)


def pedidos(p):
    return p.evaluate("()=>window.__IAREQ")


def mal(p):
    return p.evaluate("()=>window.__IAMAL")


def conversacion(p):
    return p.evaluate("()=>document.getElementById('iaL').innerText")


def escrituras_citas(b, p):
    return [w for w in b.escrituras(p, "biz/U1/") if "/jobs/" in w[1] or "/slots/" in w[1]]


VALIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "worker", "valida_pedidos.mjs")


def valida_worker(b, que):
    """Al final de cada prueba: pasa TODOS los pedidos de chat que la app mandó (CUERPOS) por el worker.js REAL
    (tools/pruebas/worker/valida_pedidos.mjs, lo mantiene el ingeniero del Worker). Ninguno puede dar «datos».
    Si ese archivo no está, lo avisa y no cuenta como revisión (la copia a mano de las reglas, __IAVAL, sigue revisando)."""
    import subprocess, tempfile
    cuerpos = []
    for raw in CUERPOS:
        try:
            x = json.loads(raw)
        except Exception:
            x = raw  # algo que ni siquiera es JSON: que el Worker lo rechace
        if not isinstance(x, dict) or x.get("mode") == "chat":
            cuerpos.append(x)
    if not os.path.exists(VALIDA):
        print("⏭️  %s: valida_pedidos.mjs no está (tools/pruebas/worker/); %d pedidos de chat sin pasar por el Worker real" % (que, len(cuerpos)))
        return None
    if not cuerpos:
        return b.ok("%s: hubo pedidos de chat para revisar con el Worker real" % que, False)
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as f:
        json.dump(cuerpos, f, ensure_ascii=False)
    try:
        r = subprocess.run(["node", VALIDA, f.name], capture_output=True, text=True, timeout=300)
        try:
            res = json.loads(r.stdout or "[]")
        except Exception:
            res = []
        malos = [x for x in res if x.get("error") == "datos"]
        return b.ok("%s: los %d pedidos de chat que mandó la app pasan el validador del Worker real (ninguno da «datos»)" % (que, len(cuerpos)),
                    r.returncode == 0 and len(res) == len(cuerpos) and not malos,
                    (r.returncode, malos[:3], (r.stderr or "")[-300:]))
    finally:
        os.unlink(f.name)
