/* Herramienta para el ingeniero de la app: ¿el Worker acepta estos pedidos del chat?
   Uso: node tools/pruebas/worker/valida_pedidos.mjs <archivo.json>
   El archivo es una lista JSON de cuerpos de POST /ia con mode "chat", tal como los manda la app. Cada cuerpo pasa por el worker.js REAL
   con internet falso (andamio.mjs), cada uno contra un estado limpio (negocio en Nitro recién estrenado: no chocan topes ni vueltas).
   El idToken que traiga se cambia por una sesión de mentira de ese negocio; TODO lo demás (turn incluido) va tal cual.
   Claude imitado: responde un texto corto. Salida (stdout): [{"i":0,"status":200,"error":null}, …] (error = el campo error de la respuesta).
   Código de salida: 1 si alguno respondió datos; 2 si el archivo no sirve; 0 si no. Lo que escriba el Worker en la consola va a stderr. */
import fs from "node:fs";
import { S, limpio, negocio, tok, post } from "./andamio.mjs";

const archivo = process.argv[2];
let cuerpos;
try { cuerpos = JSON.parse(fs.readFileSync(archivo, "utf8")); } catch (e) { console.error("No pude leer " + (archivo || "(falta el archivo)") + ": " + e.message); process.exit(2); }
if (!Array.isArray(cuerpos)) { console.error("El archivo tiene que ser una lista JSON de cuerpos de pedidos."); process.exit(2); }

const log = console.log; console.log = (...a) => console.error(...a); // stdout queda solo para el resultado
const out = [];
for (let i = 0; i < cuerpos.length; i++) {
  limpio(); negocio("negocio_prueba", { tier: "nitro" });
  const b = cuerpos[i], o = b && typeof b === "object" && !Array.isArray(b) ? { ...b, idToken: await tok("negocio_prueba") } : b;
  let r;
  try { r = await post(typeof o === "string" ? JSON.stringify(o) : o); } catch (e) { console.error(`cuerpo ${i}: el Worker se cayó: ${e.message}`); out.push({ i, status: 500, error: "excepcion" }); continue; }
  let j = null; try { j = await r.json(); } catch (e) {}
  out.push({ i, status: r.status, error: j && typeof j === "object" && "error" in j ? j.error : null });
}
console.log = log;
process.stdout.write(JSON.stringify(out) + "\n");
process.exit(out.some((x) => x.error === "datos") ? 1 : 0);
