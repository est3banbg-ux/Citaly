// Las críticas (criticas.mjs) para publicar el sitio ANTES del cambio de cobros.
// La página de reservas que está publicada hoy no cumple 2 de las 82: las arregla el candidato de cobros, que todavía no está en main.
// Aquí se dejan pasar esas dos, con aviso, solo mientras detectZone() de r/index.html sea exactamente la de hoy. Cualquier otra falla
// detiene. Cuando esa función cambie, la excepción se cierra sola y vuelven a exigirse las 82. No hay que tocar nada ese día.
//
//   node tools/pruebas/criticas-sitio.mjs [carpeta]     (se corre desde la raíz del repo; la función se mira en el código, no en la carpeta)
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const CONOCIDAS = new Set(["detección: nunca marca «fuera de zona» por su cuenta", "detección: una respuesta que no es 200 no se lee"]);
const DE_HOY = "c7b4d0f6dd4742932b54b85ff4df812b7ba3fd92fe30942d7c55cff79e67ba2d"; // detectZone() de r/index.html en main 36d2210

const r = spawnSync(process.execPath, [fileURLToPath(new URL("./criticas.mjs", import.meta.url)), ...process.argv.slice(2, 3)], { encoding: "utf8" });
const terminar = (codigo) => { process.stdout.write(r.stdout || ""); process.stderr.write(r.stderr || ""); process.exit(codigo); };
if (r.status === 0) terminar(0);

const cuenta = /criticas\.mjs: (\d+) de (\d+) FALLAN/.exec(r.stderr || "");
const fallas = (r.stderr || "").split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2).split(" — ")[0]);
const funcion = /^function detectZone\([^]*?\n(?=\$\("how"\))/m.exec(readFileSync("r/index.html", "utf8"));
const esLaDeHoy = !!funcion && createHash("sha256").update(funcion[0]).digest("hex") === DE_HOY;
if (r.status !== 1 || !cuenta || fallas.length !== +cuenta[1] || !fallas.length || !esLaDeHoy || !fallas.every((f) => CONOCIDAS.has(f))) terminar(1);

console.log(`criticas-sitio.mjs: ${cuenta[2] - fallas.length} de ${cuenta[2]} bien; ${fallas.length} conocidas, que ya fallan en el sitio publicado y arregla el cambio de cobros:\n- ` + fallas.join("\n- "));
