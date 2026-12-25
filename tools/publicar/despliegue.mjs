#!/usr/bin/env node
// Citaly · revisar lo que DE VERDAD se va a desplegar (SEC-01; 16 dic, revisión 19 de Codex): la configuración de Wrangler
// interpretada (no un grep sobre el texto) y el commit efectivo.
//   node tools/publicar/despliegue.mjs --config wrangler.toml --destino produccion [--commit <sha esperado>]
//   node tools/publicar/despliegue.mjs --config <toml> --destino staging --directorio <carpeta armada> [--commit <sha>]
// El TOML se lee con un lector ESTRICTO: solo el subconjunto que usamos (clave = "texto" | true/false | número entero, y tablas
// [nombre]). Cualquier otra forma (tablas con puntos o [[arreglos]], arreglos, tablas en línea, textos de varias líneas o con
// escapes, claves repetidas) se rechaza: así lo revisado es exactamente lo que Wrangler va a leer. Después, lista blanca de
// claves y valores por destino: una ruta, un dominio, código («main»), variables o enlaces nuevos frenan el despliegue.
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { execFileSync } from "node:child_process";

export function leerToml(texto) {
  const raiz = {}; let tabla = raiz;
  String(texto).replace(/\r\n/g, "\n").split("\n").forEach((l0, i) => {
    const n = i + 1, l = l0.trim();
    if (!l || l.startsWith("#")) return;
    let m = /^\[([A-Za-z0-9_-]+)\]\s*(#.*)?$/.exec(l);
    if (m) { if (m[1] in raiz) throw new Error(`línea ${n}: la tabla [${m[1]}] se repite`); tabla = raiz[m[1]] = {}; return; }
    if (l.startsWith("[")) throw new Error(`línea ${n}: forma de tabla no admitida`);
    m = /^([A-Za-z0-9_-]+)\s*=\s*(.*)$/.exec(l);
    if (!m) throw new Error(`línea ${n}: no es «clave = valor» (claves con puntos o comillas no se admiten)`);
    const k = m[1], v = m[2].trim(); let s, val;
    if ((s = /^"([^"\\]*)"\s*(#.*)?$/.exec(v))) val = s[1];
    else if ((s = /^(true|false)\s*(#.*)?$/.exec(v))) val = s[1] === "true";
    else if ((s = /^(-?\d{1,15})\s*(#.*)?$/.exec(v))) val = Number(s[1]);
    else throw new Error(`línea ${n}: valor no admitido para «${k}» (solo texto simple entre comillas, true/false o números enteros)`);
    if (Object.prototype.hasOwnProperty.call(tabla, k) || (tabla === raiz && k in raiz)) throw new Error(`línea ${n}: la clave «${k}» se repite`);
    tabla[k] = val;
  });
  return raiz;
}

const DESTINOS = {
  produccion: { name: "citaly-web", workers_dev: false, preview_urls: false, directorio: "./dist" },
  staging: { name: "citaly-web-staging", workers_dev: true, preview_urls: false, directorio: null },
};
const ARRIBA = ["name", "compatibility_date", "workers_dev", "preview_urls", "assets"], ASSETS = ["directory", "not_found_handling"];
/* Devuelve la lista de problemas (vacía = bien). */
export function problemasDestino(cfg, destino, { directorio } = {}) {
  const d = DESTINOS[destino], mal = [];
  if (!d) return [`destino desconocido: ${destino}`];
  for (const k of Object.keys(cfg)) if (!ARRIBA.includes(k)) mal.push(`clave no permitida: ${k}` + (/^routes?$/.test(k) ? " (no puede traer rutas: el dominio se conecta a mano en el corte)" : ""));
  for (const k of ARRIBA) if (!(k in cfg)) mal.push(`falta ${k}`);
  for (const k of ["name", "workers_dev", "preview_urls"]) if (k in cfg && cfg[k] !== d[k]) mal.push(`${k} tiene que ser ${JSON.stringify(d[k])} en ${destino}`);
  if ("compatibility_date" in cfg && !/^\d{4}-\d{2}-\d{2}$/.test(String(cfg.compatibility_date))) mal.push("compatibility_date no es una fecha");
  const a = cfg.assets;
  if (a && typeof a === "object") {
    for (const k of Object.keys(a)) if (!ASSETS.includes(k)) mal.push(`clave no permitida en [assets]: ${k}`);
    const dir = d.directorio ?? directorio;
    if (!dir) mal.push("staging necesita --directorio (la carpeta armada y probada)");
    else if (a.directory !== dir) mal.push(`[assets] directory tiene que ser ${dir}`);
    if (a.not_found_handling !== "404-page") mal.push("[assets] not_found_handling tiene que ser 404-page");
  } else if ("assets" in cfg) mal.push("assets tiene que ser una tabla");
  return mal;
}

export function revisar({ config, destino, directorio, commit, cwd = process.cwd() }) {
  let cfg;
  try { cfg = leerToml(fs.readFileSync(config, "utf8")); } catch (e) { return { ok: false, problemas: [e.code === "ENOENT" ? "no está la configuración" : "configuración: " + e.message] }; }
  const problemas = problemasDestino(cfg, destino, { directorio });
  let head = null;
  if (commit != null) {
    try { head = execFileSync("git", ["rev-parse", "HEAD"], { cwd, encoding: "utf8" }).trim(); } catch { problemas.push("no se pudo leer el commit de la copia"); }
    if (head && !/^[0-9a-f]{40}$/.test(commit)) problemas.push("--commit tiene que ser un sha de 40 caracteres");
    else if (head && head !== commit) problemas.push(`el commit de la copia (${head}) no es el esperado (${commit})`);
  }
  return { ok: !problemas.length, problemas, nombre: cfg.name, head };
}

if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), arg = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  if (!arg("--config") || !arg("--destino")) { console.error("uso: despliegue.mjs --config <toml> --destino produccion|staging [--directorio X] [--commit sha]"); process.exit(64); }
  const r = revisar({ config: arg("--config"), destino: arg("--destino"), directorio: arg("--directorio"), commit: arg("--commit") });
  if (!r.ok) { for (const p of r.problemas) console.error("::error::" + p); console.error("DESPLIEGUE_NO"); process.exit(1); }
  console.log(`DESPLIEGUE_OK destino=${arg("--destino")} nombre=${r.nombre}` + (r.head ? ` commit=${r.head}` : ""));
}
