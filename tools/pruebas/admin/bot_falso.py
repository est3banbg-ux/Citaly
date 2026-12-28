"""El Worker del asistente, de mentira, para las pruebas del admin. El banco atiende su dirección: nada sale a internet."""
import json, os, re
from ayuda import RAIZ

ADM = open(os.path.join(RAIZ, "admin", "nuevo", "whatsapp.js"), encoding="utf-8").read()
URL = re.search(r'BOT_URL="([^"]*)"', ADM).group(1)
CAB = {"access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST"}


def bot(p, modo=None):
    """Contesta como `/admin/asistente`: lo que diga `subs/<negocio>.asist` en ese momento. Los pedidos quedan en `p.pedidos`.
    modo[0]: bien, viejo (el bot sin el 0017: 404), no_admin, otro (contesta por otro negocio)."""
    modo = modo or ["bien"]; p.pedidos = []

    def atiende(r):
        q = r.request
        if q.method == "OPTIONS":
            return r.fulfill(status=204, headers=CAB)
        p.pedidos.append([q.method, q.url, q.headers.get("authorization", ""), q.post_data])
        da = lambda st, c: r.fulfill(status=st, headers=CAB, body=json.dumps(c), content_type="application/json")
        if modo[0] == "viejo":
            return da(404, {"ok": False, "error": "pedido_invalido"})
        if modo[0] == "no_admin":
            return da(403, {"ok": False, "error": "no_admin"})
        n = json.loads(q.post_data)["negocio"]
        prendido = p.evaluate("n=>(window.__DB['subs/'+n]||{}).asist===true", n)
        da(200, {"ok": True, "conectado": False, "apagado": not prendido, "negocio": "b_paga" if modo[0] == "otro" else n})
    p.route(URL + "/**", atiende)
    # El Firebase falso arma un usuario nuevo en cada lectura; el de verdad devuelve siempre el mismo, y el admin lo compara.
    p.evaluate("()=>{var u=auth.currentUser;u.getIdToken=async()=>'sesion-inventada';Object.defineProperty(auth,'currentUser',{get:()=>u,configurable:true})}")
