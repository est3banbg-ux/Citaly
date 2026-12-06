/* Herramienta para las pruebas de la app: ¿el Worker REAL le suma los 7 días a este negocio, tal como lo dejó la app?
   (5 dic 2026: la revisión encontró que el Worker buscaba el negocio solo por own/{correo}, que el registro no escribe;
   la prueba de la app usaba un Worker imitado que aceptaba todo y no lo vio. Esto lo habría atrapado.)
   Uso: node tools/pruebas/worker/valida_extra.mjs <archivo.json>
   El archivo: {"docs": {"biz/U1": {...}, "pub/prueba": {...}, "subs/U1": {...}}, "uid": "U1", "email": "dueno@prueba.test", "verificado": true}
   Fechas como en el banco de la app: {"__ts": ms} o {"_ms": ms}. Se manda POST /prueba/extra con una sesión de mentira de ese uid.
   Salida (stdout): {"status": 200, "j": {...}, "subs": {...}}. Lo que escriba el Worker en la consola va a stderr. */
import fs from "node:fs";
import { put, doc, limpio, idToken, W, ENV0 } from "./andamio.mjs";

let f;
try { f = JSON.parse(fs.readFileSync(process.argv[2], "utf8")); } catch (e) { console.error("No pude leer " + (process.argv[2] || "(falta el archivo)") + ": " + e.message); process.exit(2); }
const fecha = (x) => x && typeof x === "object"
  ? (typeof x.__ts === "number" ? new Date(x.__ts) : typeof x._ms === "number" ? new Date(x._ms) : Array.isArray(x) ? x.map(fecha) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fecha(v)])))
  : x;
const log = console.log; console.log = (...a) => console.error(...a); // stdout queda solo para el resultado
limpio();
for (const [p, d] of Object.entries(f.docs || {})) if (d) put(p, fecha(d));
const tok = await idToken(f.uid, f.email || undefined, f.verificado !== false);
const r = await W.fetch(new Request("https://w.prueba/prueba/extra", { method: "POST", headers: { origin: "https://citalyapp.com", "content-type": "application/json" }, body: JSON.stringify({ idToken: tok }) }), ENV0);
let j = null; try { j = await r.json(); } catch (e) {}
console.log = log;
process.stdout.write(JSON.stringify({ status: r.status, j, subs: doc("subs/" + f.uid) }) + "\n");
