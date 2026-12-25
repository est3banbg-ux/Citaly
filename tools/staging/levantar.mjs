#!/usr/bin/env node
// Levanta el staging local completo: emuladores de Firebase (Firestore + Auth, proyecto demo-*), backend simulado y
// `wrangler dev --local` sirviendo la salida de armar.mjs. Cada proceso arranca con un entorno LIMPIO: sin credenciales
// y sin proxy de salida, así que aunque algo intentara llamar a producción no tiene por dónde salir.
//   node tools/staging/levantar.mjs --herr <carpeta con node_modules de wrangler y firebase-tools> [--salida /tmp/citaly-staging]
import { spawn } from "node:child_process";
import path from "node:path";
import url from "node:url";
import fs from "node:fs";
const AQUI = path.dirname(url.fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const HERR = path.resolve(arg("--herr", "."));
const SAL = path.resolve(arg("--salida", "/tmp/citaly-staging"));
const PROYECTO = arg("--proyecto", "demo-citaly-staging");
if (!/^demo-/.test(PROYECTO)) { console.error("STAGING_NO: proyecto sin demo-"); process.exit(2); }
if (!fs.existsSync(path.join(SAL, "staging-local", "armado.json"))) { console.error("STAGING_NO: corre antes armar.mjs"); process.exit(2); }
// Entorno limpio: solo lo imprescindible para que corran Node y Java.
const LIMPIO = {};
for (const k of ["PATH", "HOME", "LANG", "TMPDIR", "JAVA_HOME", "TERM"]) if (process.env[k]) LIMPIO[k] = process.env[k];
Object.assign(LIMPIO, { WRANGLER_SEND_METRICS: "false", NO_PROXY: "*", FIREBASE_CLI_DISABLE_UPDATE_CHECK: "true", CI: "", HTTPS_PROXY: "", HTTP_PROXY: "", https_proxy: "", http_proxy: "" });
const bin = (n) => path.join(HERR, "node_modules", ".bin", n);
const procs = [];
function lanza(nombre, cmd, args, cwd) {
  const p = spawn(cmd, args, { cwd, env: LIMPIO, stdio: ["ignore", "pipe", "pipe"] });
  const log = fs.createWriteStream(path.join(path.dirname(SAL), `citaly-staging-${nombre}.log`));
  p.stdout.pipe(log); p.stderr.pipe(log); procs.push(p);
  p.on("exit", (c) => console.log(`${nombre} terminó (${c})`));
}
// Configuración de los emuladores en una carpeta temporal, con una copia de las reglas del repo (Firebase exige que estén al lado).
const EMU = path.join(path.dirname(SAL), "citaly-staging-emuladores");
fs.mkdirSync(EMU, { recursive: true });
fs.copyFileSync(path.join(AQUI, "..", "..", "firestore.rules"), path.join(EMU, "firestore.rules"));
fs.writeFileSync(path.join(EMU, "firebase.json"), JSON.stringify({ firestore: { rules: "firestore.rules" }, emulators: {
  firestore: { host: "127.0.0.1", port: 8080 }, auth: { host: "127.0.0.1", port: 9099 }, hub: { host: "127.0.0.1", port: 4400 },
  logging: { host: "127.0.0.1", port: 4500 }, ui: { enabled: false }, singleProjectMode: true } }, null, 1));
lanza("emuladores", bin("firebase"), ["emulators:start", "--only", "firestore,auth", "--project", PROYECTO, "--config", path.join(EMU, "firebase.json")], EMU);
lanza("backend", process.execPath, [path.join(AQUI, "simulados", "backend.mjs")], AQUI);
lanza("wrangler", bin("wrangler"), ["dev", "--local", "--config", path.join(AQUI, "wrangler.staging.toml"), "--ip", "127.0.0.1", "--port", "8787"], AQUI);
console.log("staging local: sitio http://127.0.0.1:8787 · Firestore 127.0.0.1:8080 · Auth 127.0.0.1:9099 · backend 127.0.0.1:8788 (Ctrl+C para cerrar)");
const fin = () => { for (const p of procs) try { p.kill("SIGTERM"); } catch {} process.exit(0); };
process.on("SIGINT", fin); process.on("SIGTERM", fin);
