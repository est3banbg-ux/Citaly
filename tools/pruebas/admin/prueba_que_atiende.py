"""Admin nuevo · «¿Qué atiende?» en la ficha (28 nov 2026).
Esteban puede poner qué atiende un negocio (carros, personas, mascotas, equipos o no aplica) desde Datos; es lo mismo
que el dueño cambia en su app (biz.unit / pub.unit) y decide qué dice «Agregar otro…» en su página de reservas.
- Si no se toca y el negocio no lo tenía, Guardar NO escribe el campo (los negocios de antes quedan como estaban).
- Si se elige algo, se guarda en biz y se publica en pub. Volver a «Automático» lo deja vacío."""
from ayuda import Banco, nuevo, datos, errores

SET = """(v)=>{document.querySelector('#ed .a-sec[data-sec="datos"]').open=true;var e=document.getElementById('eUn');e.value=v;
  e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}"""
TOCAR = """()=>{var e=document.getElementById('eA'),v=e.value;e.value=v+'x';e.dispatchEvent(new Event('input',{bubbles:true}));e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}"""
W = "()=>window.__WRITES.map(w=>[w[0],w[1],w[2]])"


def guardar(p):
    p.evaluate("()=>{window.__WRITES.length=0;document.getElementById('eGo').click()}"); p.wait_for_timeout(1500)
    ws = p.evaluate(W)
    biz = [w[2] for w in ws if w[1].startswith("biz/")]
    pub = [w[2] for w in ws if w[1].startswith("pub/") and "/fotos/" not in w[1]]
    return (biz[-1] if biz else None), (pub[-1] if pub else None)


with Banco() as b:
    p = nuevo(b, hash_="negocio/b_full", espera=2200)
    op = p.evaluate("()=>[...document.querySelectorAll('#eUn option')].map(o=>o.value)")
    b.ok("La ficha trae «¿Qué atiende?» con Automático y las 5 opciones", op == ["", "carro", "persona", "mascota", "equipo", "nada"], op)
    b.ok("Negocio de antes: viene en Automático", p.evaluate("()=>document.getElementById('eUn').value") == "")

    # 1) Guardar sin tocarlo no escribe el campo
    p.evaluate(TOCAR); p.wait_for_timeout(200)
    biz, pub = guardar(p)
    b.ok("Sin tocarlo: Guardar no escribe unit ni en biz ni en pub", biz is not None and pub is not None and "unit" not in biz and "unit" not in pub, [biz and biz.get("unit"), pub and pub.get("unit")])

    # 2) Elegir Equipos
    p = nuevo(b, hash_="negocio/b_full", espera=2200)
    p.evaluate(SET, "equipo"); p.wait_for_timeout(200)
    b.ok("Cambiarlo enciende la barra Guardar", p.evaluate("()=>!document.getElementById('fSave').hidden"))
    biz, pub = guardar(p)
    b.ok("Equipos: se guarda en biz y se publica en pub", biz and biz.get("unit") == "equipo" and pub and pub.get("unit") == "equipo", [biz and biz.get("unit"), pub and pub.get("unit")])
    b.ok("Guardar cierra el estado de edición y no da errores", p.evaluate("()=>E===null") and not errores(p), errores(p)[:2])

    # 3) Un negocio que ya lo tiene: se muestra, y volver a Automático lo deja vacío
    d = datos(); d["biz/b_full"]["unit"] = "persona"; d["pub/detailing-las-brisas"]["unit"] = "persona"
    p = nuevo(b, d, hash_="negocio/b_full", espera=2200)
    b.ok("Si el dueño ya contestó en su app, la ficha lo muestra", p.evaluate("()=>document.getElementById('eUn').value") == "persona")
    p.evaluate(TOCAR); p.wait_for_timeout(200)
    biz, pub = guardar(p)
    b.ok("Guardar otra cosa conserva su respuesta", biz and biz.get("unit") == "persona" and pub and pub.get("unit") == "persona", [biz and biz.get("unit"), pub and pub.get("unit")])
    p = nuevo(b, d, hash_="negocio/b_full", espera=2200)
    p.evaluate(SET, ""); p.wait_for_timeout(200)
    biz, pub = guardar(p)
    b.ok("Volver a Automático lo deja vacío (manda el tipo de negocio)", biz and biz.get("unit") == "" and pub and pub.get("unit") == "", [biz and biz.get("unit"), pub and pub.get("unit")])
