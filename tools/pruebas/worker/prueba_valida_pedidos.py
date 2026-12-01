#!/usr/bin/env python3
"""valida_pedidos.mjs (herramienta para la app): un pedido bueno da 200 sin error, uno malo da datos y el código de salida lo dice."""
import json, os, subprocess, sys, tempfile
aqui = os.path.dirname(os.path.abspath(__file__))
herr = os.path.join(aqui, "valida_pedidos.mjs")
mal = n = 0
def ok(cond, que):
    global mal, n
    n += 1
    print(("  ✅ " if cond else "  ❌ ") + que)
    if not cond: mal += 1
def corre(cuerpos):
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as f:
        json.dump(cuerpos, f, ensure_ascii=False); ruta = f.name
    try:
        p = subprocess.run(["node", herr, ruta], capture_output=True, text=True)
    finally:
        os.unlink(ruta)
    try: salida = json.loads(p.stdout)
    except Exception: salida = None
    return p.returncode, salida, p.stdout
CTX = {"name": "Car Keyss", "type": "detailing", "hoy": "2026-12-01", "hora": "14:05", "ficha": "Servicios: Lavado ₡8.000 (60 min)", "notas": []}
BUENO = {"idToken": "no-sirve", "mode": "chat", "turn": "turno_app_0000000001", "messages": [
    {"role": "user", "content": "Agendá a Ana mañana a las 9"},
    {"role": "assistant", "content": [{"type": "tool_use", "id": "toolu_1", "name": "proponer_cita", "input": {"cliente_ref": "c1", "servicios": ["Lavado"], "dia": "2026-12-02", "hora": "09:00", "vehiculo": "SUV"}}]},
    {"role": "user", "content": [{"type": "tool_result", "tool_use_id": "toolu_1", "content": "confirmado (fuera de horario)"}]}], "ctx": CTX}
MALO = dict(BUENO, turn="corto")  # el turn se respeta tal cual: uno inválido tiene que dar datos

print("\nvalida_pedidos.mjs")
cod, salida, crudo = corre([BUENO, MALO])
ok(salida == [{"i": 0, "status": 200, "error": None}, {"i": 1, "status": 400, "error": "datos"}], "bueno → 200 sin error; malo (turn inválido) → 400 datos" + ("" if salida else "  (stdout: %r)" % crudo[:300]))
ok(cod == 1, "con uno que da datos, el código de salida es 1")
cod, salida, _ = corre([BUENO, dict(BUENO), {"mode": "chat", "turn": "turno_app_0000000002", "messages": [{"role": "user", "content": "hola"}]}])
ok(cod == 0 and [x["status"] for x in salida] == [200, 200, 200], "solo buenos (aunque repitan el mismo turn o no traigan idToken ni ctx): código 0, cada uno con estado limpio")
cod, salida, _ = corre({"no": "es lista"})
ok(cod == 2 and salida is None, "un archivo que no es lista → código 2")
print("\n" + ("❌ %d de %d revisiones fallaron" % (mal, n) if mal else "✅ %d revisiones pasaron" % n))
sys.exit(1 if mal else 0)
