"""Citaly Studio: los casos que la muestra no tenía. Equipo de 10, 200 servicios con categorías, otra moneda, domicilio con zonas,
varias personas en una cita, personas que no hacen todo, fotos dañadas y datos guardados con basura."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda_studio import *
from comun.base import Banco

D1 = dia(1); PX = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

with Banco() as b:
    # 1) Quien no hace un servicio
    p = abre(b, studio()); lista(p); persona(p, "Luis"); a_servicio(p)
    b.ok("Luis no hace tinte: sale aparte, con quien sí lo hace", "Luis no hace" in p.inner_text(Q + "#svs") and "con Carlos" in p.inner_text(Q + "#svs .otro"), p.inner_text(Q + "#svs"))
    servicio(p, 1); p.click(Q + "#svs .otro"); p.wait_for_timeout(400)
    b.ok("Al tocarlo se pasa a Carlos con los dos servicios", "CARLOS" in p.inner_text(Q + "#hero").upper() and p.evaluate("()=>S.pick.length") == 2 and p.evaluate("()=>S.who") == 0, p.evaluate("()=>[S.pick,S.who]"))
    p.click(Q + "#bk"); p.wait_for_timeout(500); persona(p, "Luis"); a_servicio(p)
    b.ok("Al volver con Luis se quita el tinte y se avisa", p.evaluate("()=>S.pick") == [1] and "tinte" in p.inner_text(Q + "#choque"), [p.evaluate("()=>S.pick"), p.inner_text(Q + "#choque")]); p.context.close()

    # 2) Equipo de 10, sin fotos
    diez = [{"k": k, "n": "Persona %d" % k, "sv": [], "days": []} for k in range(10)]; diez[3]["off"] = True
    p = abre(b, studio(pros=diez)); lista(p)
    b.ok("Con 9 personas activas se ven en dos grupos (la pausada no sale)", "4 personas" in p.inner_text(Q + ".otros") and not persona(p, "Persona 3"), p.inner_text(Q + ".otros"))
    p.click(Q + ".otros"); lista(p); persona(p, "Persona 9"); a_servicio(p); servicio(p, 0); dia_hora(p, D1, "08:00"); a_repaso(p); datos_cliente(p); confirma(p); j = list(jobs(p).values())
    b.ok("La número 10 se puede reservar y queda en su cupo", len(j) == 1 and j[0]["wk"] == 9 and slots_de(p) == ["%s_0800_9" % D1] and not negado(p), [j, slots_de(p), negado(p)]); p.context.close()

    # 3) 200 servicios con categorías
    muchos = [{"id": "x%d" % i, "n": "Servicio %d" % i, "p": 1000 + i, "d": 30, "g": "Grupo %d" % (i % 5)} for i in range(200)]
    p = abre(b, studio(services=muchos, pros=[dict(x, sv=[]) for x in PROS])); lista(p); persona(p, "Carlos"); a_servicio(p)
    b.ok("200 servicios: sale una categoría a la vez", p.locator(Q + "#cats button").count() == 5 and p.locator(Q + "#svs .sv").count() == 40, [p.locator(Q + "#cats button").count(), p.locator(Q + "#svs .sv").count()])
    for i in range(0, 50, 5):
        servicio(p, i)
    p.click(Q + '#cats button >> nth=1'); p.wait_for_timeout(300); servicio(p, 1)
    b.ok("Más de 10 servicios no deja seguir y lo dice", p.is_disabled(Q + "#c2") and "10" in p.inner_text(Q + "#c2"), p.inner_text(Q + "#c2")); servicio(p, 1)
    b.ok("Con 10 sí deja, y suma bien", not p.is_disabled(Q + "#c2") and p.evaluate("()=>total()") == 10225, p.evaluate("()=>total()")); p.context.close()

    # 4) Otra moneda, 60 días y por cotizar
    s = [{"id": "a", "n": "Corte", "p": 15, "d": 45}, {"id": "b", "n": "Diseño", "p": 0, "d": 30}]
    p = abre(b, studio(services=s, pros=PROS[:1] + [{"k": 1, "n": "Luis", "sv": [], "days": []}], pais="US", mon="USD", ahead=60)); lista(p); persona(p, "Carlos"); a_servicio(p); t = txt(p, Q + "#svs"); simb = p.evaluate("()=>crc(15)").replace("\xa0", " ")
    b.ok("El precio sale con la moneda del negocio y el de 0 dice «por cotizar»", simb in t and "por cotizar" in t, [simb, t]); b.ok("60 días de agenda: 61 días para escoger", len(dias(p)) == 61, len(dias(p)))
    servicio(p, 1); a = txt(p, Q + "#suma"); servicio(p, 0); b.ok("El total avisa lo que falta cotizar", "Por cotizar" in a and "más lo que se cotice" in txt(p, Q + "#suma"), [a, txt(p, Q + "#suma")])
    m = p.evaluate("()=>[...document.getElementById('cstudio').shadowRoot.querySelectorAll('#days button')].map(b=>b.textContent)"); b.ok("Los días de otro mes dicen el mes", "feb" in " ".join(m), m[20:30]); p.context.close()

    # 5) Domicilio con zonas
    p = abre(b, studio(home=True, zones=[{"n": "Centro", "fee": 0}, {"n": "Lejos", "fee": 3000}])); lista(p); persona(p, "Carlos"); a_servicio(p); servicio(p, 0)
    b.ok("A domicilio: pide dónde antes de las horas", p.is_visible("#zsel") and "dónde" in p.inner_text(Q + "#c2"), p.inner_text(Q + "#c2"))
    p.select_option("#zsel", "1"); p.fill("#ad", "Casa verde, portón blanco"); p.wait_for_timeout(300); dia_hora(p, D1, "09:00"); a_repaso(p); fr = txt(p, Q + "#frase"); datos_cliente(p); confirma(p); j = (list(jobs(p).values()) or [{}])[0]
    b.ok("Suma el traslado y guarda zona y dirección", j.get("total") == 9000 and j.get("fee") == 3000 and j.get("zone") == "Lejos" and "portón" in j.get("addr", "") and "traslado" in fr, [j, fr]); p.context.close()

    # 6) Dos personas en la misma cita
    p = abre(b, studio()); lista(p); persona(p, "Carlos"); a_servicio(p); servicio(p, 0); p.click("#addCarB"); p.wait_for_timeout(300); servicio(p, 0); servicio(p, 1); dia_hora(p, D1, "09:00"); a_repaso(p); datos_cliente(p); confirma(p); j = (list(jobs(p).values()) or [{}])[0]
    b.ok("Vienen dos: una cita con los tres servicios y hora y media", j.get("dur") == 90 and j.get("total") == 16000 and len(j.get("items", [])) == 3, j); p.context.close()

    # 7) Fotos y datos guardados
    eq = {"0": {"at": 0, "x": "Fades <b>x</b>", "foto": "f0", "c": "#ff0000", "s": "../../malo"}, "1": {"at": 99, "x": "DE OTRA PERSONA", "foto": "f0"}, "2": {"at": 0, "foto": "../biz"}}
    p = abre(b, studio({"eq": eq, "tema": "<img>", "pal": 7, "snd": {"p": "../x", "v": "NaN", "m": {"tocar": "raro"}}, "pregunta": "¿Quién <script>?"}, fotos={"f0": PX})); lista(p); p.wait_for_timeout(300)
    h = p.evaluate("()=>document.getElementById('cstudio').shadowRoot.getElementById('pick').innerHTML")
    b.ok("Un diseño o color guardado con basura cae en Portada, sin errores", p.get_attribute(Q + "main#tel", "data-m") == "portada" and not p.errs, p.errs)
    b.ok("Los textos salen como texto, nunca como código", "<script" not in h and "<b>x</b>" not in h)
    b.ok("La foto sale, y quien heredó el cupo no hereda la foto ni el texto del anterior", 'src="data:image/png' in h and "DE OTRA PERSONA" not in h); p.context.close()
    p = abre(b, studio({"eq": {"0": {"at": 0, "foto": "f0"}, "1": {"at": 0, "foto": "noexiste"}}}, fotos={"f0": "javascript:alert(1)"})); lista(p); h = p.evaluate("()=>document.getElementById('cstudio').shadowRoot.getElementById('pick').innerHTML")
    b.ok("Una foto dañada o que falta deja la silueta y se puede reservar", "javascript:" not in h and "<svg" in h and persona(p, "Carlos") and not p.errs, p.errs); p.context.close()
    p = abre(b, studio({"tema": "abanico", "snd": {"p": "neon"}}, tier="turbo")); lista(p); b.ok("En Turbo un diseño de Nitro cae en Portada", p.get_attribute(Q + "main#tel", "data-m") == "portada"); p.context.close()

    # 8) Sin campo
    d = studio(ahead=1, pros=[{"k": 0, "n": "Carlos", "sv": [], "days": [0]}, {"k": 1, "n": "Luis", "sv": [], "days": [0]}])
    p = abre(b, d); lista(p); b.ok("Si nadie tiene campo lo dice y ofrece WhatsApp", "No hay campos" in cta(p) and p.is_disabled(Q + "#pick .pie>.cta") and p.is_visible(Q + ".sinc a"), cta(p)); p.context.close()
