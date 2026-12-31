"""Reservas · la zona que elige el cliente manda y la coincidencia exacta gana (15 dic 2026; revisión de Codex de la 0011).

Lo que Codex reprodujo y aquí fallaba antes del arreglo:
 1. Una respuesta del mapa que llegaba TARDE cambiaba la zona que el cliente ya había elegido a mano (1 → 2).
 2. Con «San José» y «San José de la Montaña», una dirección en «San José de la Montaña» elegía la primera (parcial) aunque la
    segunda calzara exacta.
Y además: con dos zonas que calzan a medias no se adivina (el cliente elige); una búsqueda nueva invalida la anterior; sin elección a
mano la detección sigue eligiendo sola; las siete provincias con state_district siguen calzando. Sin red: el mapa se simula."""
from pathlib import Path
exec(Path(__file__).with_name("prueba_proveedores.py").read_text().split("with Banco() as b:")[0])

TARDE = """async(a)=>{let completar=[];window.fetch=()=>new Promise(r=>completar.push(r));
  detectZone(0,0);let ir=document.getElementById("zsel");ir.value=String(a.manual);ir.dispatchEvent(new Event("change",{bubbles:true}));
  let manual=S.zone;completar[0]({ok:true,json:async()=>({address:{state:a.prov}})});await new Promise(r=>setTimeout(r,60));
  return [manual,S.zone,ir.value,document.getElementById("gpsM").textContent]}"""
NUEVA = """async(a)=>{let ir=document.getElementById("zsel");ir.value=String(a.manual);ir.dispatchEvent(new Event("change",{bubbles:true}));
  window.fetch=()=>Promise.resolve({ok:true,json:async()=>({address:{state:a.prov}})});detectZone(0,0);await new Promise(r=>setTimeout(r,60));
  return [S.zone,ir.value,document.getElementById("gpsM").textContent]}"""
DOS = """async()=>{let completar=[];window.fetch=()=>new Promise(r=>completar.push(r));
  detectZone(0,0);detectZone(0,0);
  completar[1]({ok:true,json:async()=>({address:{state:"Heredia"}})});await new Promise(r=>setTimeout(r,40));
  completar[0]({ok:true,json:async()=>({address:{state:"Cartago"}})});await new Promise(r=>setTimeout(r,40));
  return [S.zone,document.getElementById("zsel").value]}"""
SOLA = """async()=>{window.fetch=()=>Promise.resolve({ok:true,json:async()=>({address:{state:"Limón"}})});detectZone(0,0);await new Promise(r=>setTimeout(r,60));
  return [S.zone,document.getElementById("zsel").value,document.getElementById("gpsM").textContent]}"""

with Banco() as b:
    p = abrir(b); hasta_ubicacion(p)
    r = p.evaluate(TARDE, {"manual": 1, "prov": "Cartago"})
    b.ok("1 respuesta tardía: el cliente eligió Alajuela (1) y el mapa contesta después con Cartago (2): queda Alajuela y no dice «detectamos»", r[:3] == [1, 1, "1"] and "detectamos" not in r[3], r)
    r = p.evaluate(NUEVA, {"manual": 3, "prov": "Cartago"})
    b.ok("1: elegida a mano, una búsqueda NUEVA que calza otra zona tampoco la cambia, y lo dice", r[:2] == [3, "3"] and "✓ Ubicación lista. Mantuvimos la zona que elegiste." in r[2], r)
    p.close()
    p = abrir(b); hasta_ubicacion(p)
    r = p.evaluate(DOS)
    b.ok("2 dos búsquedas seguidas: solo cuenta la última (la vieja que llega después no pisa)", r == [3, "3"], r)
    r = p.evaluate(SOLA)
    b.ok("3 sin elección a mano, la detección sigue eligiendo sola (Limón)", r[:2] == [6, "6"] and "detectamos tu zona" in r[2], r)
    p.close()
    p = abrir(b, zonas=[{"n": "San José", "fee": 0}, {"n": "San José de la Montaña", "fee": 1500}, {"n": "San Rafael de Heredia", "fee": 0}, {"n": "San Rafael de Alajuela", "fee": 0}, {"n": "Escazú", "fee": 0}])
    hasta_ubicacion(p)
    r = p.evaluate("""()=>[zoneFor({town:"San José de la Montaña"}),zoneFor({county:"San José"}),zoneFor({town:"San Rafael"}),zoneFor({county:"Escazú",city:"San Rafael"}),
      zoneFor({state:"San José",county:"Montes de Oca"}),zoneFor({county:"Heredia"}),zoneFor({})]""")
    b.ok("4 exacta antes que parcial: «San José de la Montaña» → esa (1), no «San José» (0)", r[0] == 1, r)
    b.ok("4: «San José» exacta → 0", r[1] == 0, r)
    b.ok("4: «San Rafael» calza a medias con dos zonas → no se adivina (-1, el cliente elige)", r[2] == -1, r)
    b.ok("4: cantón exacto (Escazú) gana sobre un distrito que calza a medias con dos zonas", r[3] == 4, r)
    b.ok("4: provincia exacta cuando el cantón no calza («San José» por la provincia)", r[4] == 0, r)
    b.ok("4: «Heredia» sola calza a medias con UNA zona («San Rafael de Heredia») → esa", r[5] == 2, r)
    b.ok("4: sin dirección → -1", r[6] == -1, r)
    p.close()
    p = abrir(b); hasta_ubicacion(p)
    r = p.evaluate("""a=>a.map(x=>zoneFor({state_district:x}))""", [x[0] for x in PROV])
    b.ok("5 las siete provincias con state_district siguen calzando (0 a 6)", r == list(range(7)), r)
    b.ok("sin errores de JS", not p.errs, p.errs[:2])
