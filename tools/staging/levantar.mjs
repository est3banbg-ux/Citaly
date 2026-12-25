#!/usr/bin/env node
// Levanta el staging local completo: emuladores de Firebase (Firestore + Auth, proyecto demo-*), backend simulado y
// `wrangler dev --local` sirviendo la salida de armar.mjs. Cada proceso arranca con un entorno LIMPIO: sin credenciales
// y sin proxy de salida, así que aunque algo intentara llamar a producción no tiene por dónde salir.
//   node tools/staging/levantar.mjs --herr <carpeta con node_modules de wrangler y firebase-tools> [--salida /tmp/citaly-staging]
//
// Antes de arrancar nada:  los puertos 8080, 9099, 8788, 8787, 4400 y 4500 tienen que estar libres (no se toca a quien los use),
//                          y el sello de la salida tiene que coincidir con el de armado.json (se sirve lo que se comprobó).
// Recién dice LISTO cuando responden los cuatro: Firestore, Auth, backend simulado y el sitio (con su cabecera de staging).
// Si uno no responde a tiempo o un proceso se cae, detiene todos y sale con error. Al quedar listo escribe <salida>-listo.json.
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import url from "node:url";
import fs from "node:fs";
import { selloDe, MARCA } from "./armar.mjs";

const AQUI = path.dirname(url.fileURLToPath(import.meta.url));
export const PUERTOS = { firestore: 8080, auth: 9099, backend: 8788, sitio: 8787, hub: 4400, logging: 4500 };
export const H = "127.0.0.1";

// Devuelve los puertos ocupados (vacío si todos están libres). Solo intenta escuchar; no se conecta a nadie.
export async function puertosOcupados(puertos, host = H) {
  const ocupados = [];
  for (const p of puertos) {
    const libre = await new Promise((ok) => {
      const s = net.createServer();
      s.once("error", () => ok(false));
      s.listen(p, host, () => s.close(() => ok(true)));
    });
    if (!libre) ocupados.push(p);
  }
  return ocupados;
}

// La salida a servir es una de armar.mjs y no cambió desde que se comprobó. Devuelve null si está bien, o el motivo.
export function salidaVerificada(sal) {
  const a = path.join(sal, "staging-local", "armado.json");
  if (!fs.existsSync(path.join(sal, MARCA)) || !fs.existsSync(a)) return "corre antes armar.mjs con --salida " + sal;
  const informe = JSON.parse(fs.readFileSync(a, "utf8"));
  if (informe.prohibidos !== 0) return "la salida tiene identificadores de producción";
  if (!informe.sello) return "armado.json sin sello: vuelve a armar con la versión actual de armar.mjs";
  if (selloDe(sal) !== informe.sello) return "la salida cambió después de armarla (el sello no coincide): vuelve a armar";
  return null;
}

// Las cuatro comprobaciones de «listo». Cada una devuelve true cuando el servicio responde como debe.
export function comprobaciones(p = PUERTOS, proyecto = "demo-citaly-staging") {
  const pide = async (u, o) => { try { return await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(2000), ...o }); } catch { return null; } };
  return {
    firestore: async () => (await pide(`http://${H}:${p.firestore}/`))?.ok === true,
    auth: async () => (await pide(`http://${H}:${p.auth}/`))?.ok === true, // la raíz del emulador de Auth responde 200 cuando está listo
    backend: async () => (await pide(`http://${H}:${p.backend}/salud`))?.headers.get("x-citaly-entorno") === "staging-simulado",
    sitio: async () => (await pide(`http://${H}:${p.sitio}/`))?.headers.get("x-citaly-entorno") === "staging-local",
  };
}

// Espera a que todas pasen. Falla si se agota el tiempo o si `caido()` dice que un proceso terminó.
export async function esperarListo(checks, { limite = 90000, cada = 500, caido = () => null } = {}) {
  const t0 = Date.now(), ok = {};
  while (Date.now() - t0 < limite) {
    const c = caido();
    if (c) return { listo: false, motivo: c + " terminó antes de quedar listo", ok };
    for (const [k, f] of Object.entries(checks)) if (!ok[k]) ok[k] = await f();
    if (Object.keys(checks).every((k) => ok[k])) return { listo: true, ok, ms: Date.now() - t0 };
    await new Promise((r) => setTimeout(r, cada));
  }
  return { listo: false, motivo: "no respondieron a tiempo: " + Object.keys(checks).filter((k) => !ok[k]).join(", "), ok };
}

async function principal() {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const HERR = path.resolve(arg("--herr", "."));
  const SAL = path.resolve(arg("--salida", "/tmp/citaly-staging"));
  const PROYECTO = arg("--proyecto", "demo-citaly-staging");
  const no = (m) => { console.error("STAGING_NO: " + m); process.exit(2); };
  if (!/^demo-/.test(PROYECTO)) no("proyecto sin demo-");
  const mal = salidaVerificada(SAL);
  if (mal) no(mal);
  const ocupados = await puertosOcupados(Object.values(PUERTOS));
  if (ocupados.length) no("puertos ocupados: " + ocupados.join(", ") + ". No se interrumpe a quien los usa; libéralos y vuelve a intentar.");

  // Entorno limpio: solo lo imprescindible para que corran Node y Java.
  const LIMPIO = {};
  for (const k of ["PATH", "HOME", "LANG", "TMPDIR", "JAVA_HOME", "TERM"]) if (process.env[k]) LIMPIO[k] = process.env[k];
  Object.assign(LIMPIO, { WRANGLER_SEND_METRICS: "false", NO_PROXY: "*", FIREBASE_CLI_DISABLE_UPDATE_CHECK: "true", CI: "", HTTPS_PROXY: "", HTTP_PROXY: "", https_proxy: "", http_proxy: "" });
  const bin = (n) => path.join(HERR, "node_modules", ".bin", n);
  const procs = {}, terminados = {};
  const BASE = path.dirname(SAL), PRE = path.basename(SAL);
  function lanza(nombre, cmd, args, cwd) {
    const p = spawn(cmd, args, { cwd, env: LIMPIO, stdio: ["ignore", "pipe", "pipe"] });
    const log = fs.createWriteStream(path.join(BASE, `${PRE}-${nombre}.log`));
    p.stdout.pipe(log); p.stderr.pipe(log); procs[nombre] = p;
    p.on("exit", (c) => { terminados[nombre] = c; console.log(`${nombre} terminó (${c})`); });
    p.on("error", () => { terminados[nombre] = "error"; });
  }
  const detener = () => { for (const p of Object.values(procs)) try { p.kill("SIGTERM"); } catch {} };

  // Configuración de los emuladores en una carpeta propia, con una copia de las reglas del repo (Firebase exige que estén al lado).
  const EMU = path.join(BASE, `${PRE}-emuladores`);
  fs.mkdirSync(EMU, { recursive: true });
  fs.copyFileSync(path.join(AQUI, "..", "..", "firestore.rules"), path.join(EMU, "firestore.rules"));
  fs.writeFileSync(path.join(EMU, "firebase.json"), JSON.stringify({ firestore: { rules: "firestore.rules" }, emulators: {
    firestore: { host: H, port: PUERTOS.firestore }, auth: { host: H, port: PUERTOS.auth }, hub: { host: H, port: PUERTOS.hub },
    logging: { host: H, port: PUERTOS.logging }, ui: { enabled: false }, singleProjectMode: true } }, null, 1));
  // Wrangler sirve EXACTAMENTE la salida verificada: su configuración se escribe aquí con esa carpeta (no una ruta fija).
  const TOML = path.join(BASE, `${PRE}-wrangler.toml`);
  const plantilla = fs.readFileSync(path.join(AQUI, "wrangler.staging.toml"), "utf8");
  if (!/^directory = .*$/m.test(plantilla)) no("wrangler.staging.toml sin línea directory");
  fs.writeFileSync(TOML, plantilla.replace(/^directory = .*$/m, "directory = " + JSON.stringify(SAL)));

  lanza("emuladores", bin("firebase"), ["emulators:start", "--only", "firestore,auth", "--project", PROYECTO, "--config", path.join(EMU, "firebase.json")], EMU);
  lanza("backend", process.execPath, [path.join(AQUI, "simulados", "backend.mjs"), "--puerto", String(PUERTOS.backend), "--registro", path.join(BASE, `${PRE}-backend.jsonl`)], AQUI);
  lanza("wrangler", bin("wrangler"), ["dev", "--local", "--config", TOML, "--ip", H, "--port", String(PUERTOS.sitio)], AQUI);
  process.on("SIGINT", () => { detener(); process.exit(0); });
  process.on("SIGTERM", () => { detener(); process.exit(0); });

  const r = await esperarListo(comprobaciones(PUERTOS, PROYECTO), { caido: () => Object.keys(terminados)[0] || null });
  if (!r.listo) { console.error("STAGING_NO: " + r.motivo + ". Se detuvo todo. Registros en " + BASE + "/" + PRE + "-*.log"); detener(); process.exit(1); }
  fs.writeFileSync(`${SAL}-listo.json`, JSON.stringify({ listo: true, ms: r.ms, puertos: PUERTOS, salida: SAL, sello: JSON.parse(fs.readFileSync(path.join(SAL, "staging-local", "armado.json"), "utf8")).sello }, null, 1));
  console.log(`LISTO en ${r.ms} ms · sitio http://${H}:${PUERTOS.sitio} · Firestore ${H}:${PUERTOS.firestore} · Auth ${H}:${PUERTOS.auth} · backend ${H}:${PUERTOS.backend} (Ctrl+C para cerrar)`);
  // Si después se cae uno, se cae todo: no queda un staging a medias.
  setInterval(() => { const c = Object.keys(terminados)[0]; if (c) { console.error("STAGING_NO: " + c + " se detuvo; se cierra todo"); detener(); process.exit(1); } }, 1000);
}
if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) principal();
