"""Asistente de WhatsApp · la ventana de Meta, versión 5 (27 dic 2026). Meta y el Worker son de mentira.
ERROR: el botón abría la ventana sin decir versión, y desde el 15 de octubre Meta atiende eso como la 4. La 5 contesta distinto: la cuenta viene en
messaging_account_ids (una lista) y no en waba_id, e is_on_biz_app dice si el número es de la app. El lector de antes decía que había fallado.
1. A Meta se le pide exactamente la versión 5.
2. Lo que sí conecta: el final de la 5, el de antes, y la cuenta en cualquiera de sus dos campos.
3. Lo que no: un número que no es de la app, y ninguna, varias o una cuenta rara. Ahí no se le manda nada al Worker.
4. Cancelar y error, igual que siempre."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from asistente_ayuda import *

CTA, OTRA, TEL = "104200000000001", "104200000000002", "209900000000001"
ERRW = "()=>{var a=document.getElementById('awE');return a?a.textContent:''}"
NOAPP, FALLO = "no está en la app WhatsApp Business", "Meta no terminó la conexión"

with WorkerMentira() as w, Banco() as b:
    p = None

    def limpio():
        global p
        if p:
            p.context.close()
        w.nuevo(b); p = abrir(b, w); panel(p)

    # 1 y 2. lo que sí conecta
    bien = [("Final de la 5, FINISH con is_on_biz_app", registro5()),
            ("Final de la 5 con el nombre de la app, sin waba_id", registro5(event=FIN, app=None)),
            ("Final de la 5 con waba_id y con la lista", registro5(event=FIN, waba_id=CTA)),
            ("FINISH de la app con waba_id y sin lista", registro5(cuentas=None, waba_id=CTA)),
            ("La cuenta como número", registro5(cuentas=[int(CTA)])),
            ("El final de antes", registro(phone_number_id=TEL))]
    for i, (nom, dato) in enumerate(bien):
        limpio(); v = ventana(p)
        if i == 0:
            lo = p.evaluate("()=>window.__FBLOGIN")
            b.ok("A Meta se le pide exactamente la versión 5, sin featureType ni sessionInfoVersion", lo == {"config_id": "555566667777888", "response_type": "code", "override_default_response_type": True, "extras": {"version": "v5", "setup": {}}}, lo)
        pasos = [dato, {"__codigo": "codigo-bueno"}]
        for x in (pasos if i % 2 == 0 else pasos[::-1]):  # en los dos órdenes
            dice(v, x); p.wait_for_timeout(120)
        ok = esperar(p, "()=>!!document.getElementById('awNum')", 3000); c = [x["pide"] for x in w.pedidos("conectar")]
        b.ok("%s: conecta, y al Worker le llega lo mismo de siempre, una vez" % nom, ok and c == [{"negocio": "U1", "code": "codigo-bueno", "waba_id": CTA, "phone_number_id": TEL}], [c, p.evaluate(ERRW)])

    # 3 y 4. lo que no conecta: lo explica y no le manda nada al Worker
    limpio()
    mal = [("FINISH con is_on_biz_app en false", registro5(app=False), NOAPP),
           ("FINISH sin is_on_biz_app", registro5(app=None), NOAPP),
           ("FINISH con is_on_biz_app en texto", registro5(app="true"), NOAPP),
           ("FINISH con is_on_biz_app en 1", registro5(app=1), NOAPP),
           ("Termina solo con la cuenta, sin número", registro5(event="FINISH_ONLY_WABA"), NOAPP),
           ("Lista vacía", registro5(cuentas=[]), FALLO),
           ("Lista con dos cuentas", registro5(cuentas=[CTA, OTRA]), FALLO),
           ("Lista con la misma cuenta dos veces", registro5(cuentas=[CTA, CTA]), FALLO),
           ("Lista con basura", registro5(cuentas=["abc"]), FALLO),
           ("Lista con un vacío", registro5(cuentas=[None]), FALLO),
           ("Lista dentro de otra lista", registro5(cuentas=[[CTA]]), FALLO),
           ("Un número tan largo que ya llegó cambiado", registro5(cuentas=[104200000000000012345]), FALLO),
           ("La cuenta sola, sin ser lista", registro5(cuentas=CTA), FALLO),
           ("Sin ninguna de las dos", registro5(cuentas=None), FALLO),
           ("El final de la app, con dos cuentas", registro5(event=FIN, cuentas=[CTA, OTRA]), FALLO),
           ("waba_id raro: no se cambia por el de la lista", registro5(waba_id="abc"), FALLO),
           ("Cancelar", registro5(event="CANCEL", cuentas=None, app=None, current_step="PHONE_NUMBER_SETUP"), "Cerraste la ventana de Meta"),
           ("Cancelar con error", registro5(event="CANCEL", cuentas=None, app=None, error_message="algo", error_code="2494064"), FALLO),
           ("Error", registro5(event="ERROR", app=None), FALLO)]
    for i, (nom, dato, t) in enumerate(mal):
        v = ventana(p); cod = {"__codigo": "" if "CANCEL" in dato else "codigo-bueno"}
        pasos = [dato, cod] if i % 2 == 0 or not cod["__codigo"] or "ERROR" in dato else [cod, dato]
        for x in pasos:
            dice(v, x); p.wait_for_timeout(60)
        ok = esperar(p, "()=>{var e=document.getElementById('awE');return !!e&&e.textContent!==''}", 2500); e = p.evaluate(ERRW)
        b.ok("%s: lo explica, no conecta y deja intentar otra vez" % nom, ok and t in e and w.pedidos("conectar") == [] and p.evaluate("()=>document.getElementById('awGo').textContent") == "Conectar mi WhatsApp", [e, w.pedidos("conectar")])
        if not v.is_closed():
            v.close()
    b.ok("Sin errores de JS y HTML bien cerrado", not p.errs and not html_mal(p), [p.errs[:2], html_mal(p)[:1]])
    p.context.close()
