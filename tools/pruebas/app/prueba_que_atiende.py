"""«¿Qué atiende tu negocio?» en la app del dueño (28 nov 2026).
Ajustes → ¿Qué atiende tu negocio?: Carros, Personas, Mascotas, Equipos o No aplica. Guarda biz.unit y lo publica en
pub.unit para que la página de reservas diga «Agregar otro carro / otra persona / otro equipo» o no muestre el botón.
- Viene contestada sola según el tipo (lo que el negocio ya decía): nadie tiene que tocarla.
- Los negocios de carros no ven la fila.
- Un negocio NUEVO de refrigeración nace en «Equipos» y uno de tipo «otro» en «No aplica»; los demás nacen sin el campo."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda import Banco, negocio, abrir_app, html_mal, clic, texto_hoja, abierta, VIGIA

DB = "()=>JSON.parse(JSON.stringify(window.__DB))"
OPC = "()=>[...document.querySelectorAll('#unL [data-u]')].map(b=>[b.dataset.u,b.getAttribute('aria-pressed')])"


def registrar(b, nombre, tipo):
    p = b.abrir("/app/?nuevo=1", {}, None, espera=1500, antes=VIGIA)
    p.evaluate("""([n,t])=>{document.querySelector('#suT [data-k="'+t+'"]').click();
      document.getElementById('suN').value=n;document.getElementById('suP').value='Dueña de Prueba';
      document.getElementById('suW').value='8888 7777';document.getElementById('suE').value='nuevo@prueba.test';
      document.getElementById('suK').value='secreta123';document.getElementById('suGo').click()}""", [nombre, tipo])
    p.wait_for_timeout(2500)
    return p


with Banco() as b:
    # 1) Barbería: viene en Personas
    datos, usuario = negocio(type="barberia", name="Barbería El Legado")
    p = abrir_app(b, datos, usuario); p.evaluate("()=>go('ajustes')"); p.wait_for_timeout(300)
    b.ok("Barbería: Ajustes tiene la fila y dice Personas", p.evaluate("()=>!document.getElementById('unitRow').hidden") and p.inner_text("#unitN").startswith("Personas"), p.inner_text("#unitN"))
    p.evaluate("()=>openSet('unit')"); p.wait_for_timeout(300)
    o = p.evaluate(OPC)
    b.ok("La hoja trae las 5 opciones y Personas marcada", [x[0] for x in o] == ["carro", "persona", "mascota", "equipo", "nada"] and [x[0] for x in o if x[1] == "true"] == ["persona"], o)
    b.ok("HTML bien armado", not html_mal(p), html_mal(p)[:1])
    clic(p, '#unL [data-u="nada"]'); clic(p, "#unS"); p.wait_for_timeout(700)
    db = p.evaluate(DB)
    b.ok("Elegir «No aplica» lo guarda y lo publica", db["biz/U1"].get("unit") == "nada" and db["pub/prueba"].get("unit") == "nada" and not abierta(p) and not p.errs, [db["biz/U1"].get("unit"), db["pub/prueba"].get("unit"), p.errs[:2]])
    b.ok("La fila refleja el cambio", p.inner_text("#unitN").startswith("No aplica"), p.inner_text("#unitN"))

    # 2) Refrigeración de antes (sin contestar): sale Carros marcada, que es como se ve hoy su página
    datos, usuario = negocio(type="refri", name="Refrigeración Polo")
    p = abrir_app(b, datos, usuario); p.evaluate("()=>{go('ajustes');openSet('unit')}"); p.wait_for_timeout(300)
    b.ok("Refrigeración de antes: marca Carros (como está hoy) hasta que el dueño lo cambie", [x[0] for x in p.evaluate(OPC) if x[1] == "true"] == ["carro"], p.evaluate(OPC))
    b.ok("…y abrir la hoja no escribe nada", "unit" not in p.evaluate(DB)["biz/U1"])
    clic(p, '#unL [data-u="equipo"]'); clic(p, "#unS"); p.wait_for_timeout(700)
    b.ok("Pasarla a Equipos se guarda y se publica", p.evaluate(DB)["biz/U1"].get("unit") == "equipo" and p.evaluate(DB)["pub/prueba"].get("unit") == "equipo")

    # 3) Negocios de carros: no ven la fila; con precio según vehículo se avisa
    datos, usuario = negocio(type="detailing")
    p = abrir_app(b, datos, usuario); p.evaluate("()=>go('ajustes')"); p.wait_for_timeout(300)
    b.ok("Detailing: la fila no sale", p.evaluate("()=>document.getElementById('unitRow').hidden"))
    datos, usuario = negocio(type="otro", mods={"vehiculo": True}, veh=[{"n": "Sedán", "x": 0}])
    p = abrir_app(b, datos, usuario); p.evaluate("()=>{go('ajustes');openSet('unit')}"); p.wait_for_timeout(300)
    b.ok("Con «precio según vehículo» encendido avisa que la página siempre habla de carros", "siempre habla de carros" in texto_hoja(p), texto_hoja(p)[:200])

    # 4) Guardar otra cosa en un negocio de antes no le inventa una respuesta
    datos, usuario = negocio(type="otro")
    p = abrir_app(b, datos, usuario); p.evaluate("()=>saveBiz({tagline:'Hola'})"); p.wait_for_timeout(600)
    db = p.evaluate(DB)
    b.ok("Negocio de antes: al guardar otro ajuste sigue sin unit (y publica vacío = según el tipo)", "unit" not in db["biz/U1"] and db["pub/prueba"].get("unit") == "", [db["biz/U1"].get("unit"), db["pub/prueba"].get("unit")])

    # 5) Negocios nuevos
    for tipo, esperado in (("refri", "equipo"), ("otro", "nada"), ("barberia", None), ("detailing", None)):
        p = registrar(b, "Negocio Nuevo %s" % tipo, tipo)
        db = p.evaluate(DB); biz = db.get("biz/UNUEVO") or {}; slug = biz.get("slug", ""); pub = db.get("pub/" + slug) or {}
        b.ok("Registro %s: nace con unit=%r y lo publica" % (tipo, esperado), biz.get("type") == tipo and biz.get("unit") == esperado and pub.get("unit") == (esperado or "") and not p.errs, [biz.get("type"), biz.get("unit"), pub.get("unit"), p.errs[:2]])
