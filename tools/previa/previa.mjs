#!/usr/bin/env node
// Citaly · vista previa protegida: revisar su configuración y comprobar que sirve lo MISMO que se va a publicar.
//   node tools/previa/previa.mjs config
//   CLAVE_PREVIA=… node tools/previa/previa.mjs sitio --base https://…workers.dev
// «sitio» baja cada archivo de .publicar/manifiesto.json con la clave y compara su huella. También pide sin clave y con una mala:
// tienen que responder 401. Nunca imprime la clave. El sello que muestra es el que tiene que salir en «Desplegar sitio».
import fs from "node:fs"; import path from "node:path"; import url from "node:url"; import crypto from "node:crypto";
import { leerToml } from "../publicar/despliegue.mjs";
const RAIZ = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..", "..");
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");

export function problemasConfig(previa, prod) {
  const mal = [], { assets: a = {}, ...p } = previa, { assets: b = {}, ...q } = prod;
  const quiero = { name: "citaly-web-previa", main: "worker.mjs", compatibility_date: q.compatibility_date, workers_dev: true, preview_urls: false };
  const quieroA = { ...b, directory: "../../dist", binding: "ASSETS", run_worker_first: true };
  for (const [o, w, t] of [[p, quiero, ""], [a, quieroA, "[assets] "]]) for (const k of new Set([...Object.keys(o), ...Object.keys(w)])) if (o[k] !== w[k]) mal.push(`${t}${k}: es ${JSON.stringify(o[k])} y tiene que ser ${JSON.stringify(w[k])}`);
  if (b.directory !== "./dist") mal.push("producción ya no publica ./dist");
  return mal;
}
/* La dirección con la que se abre cada archivo (Cloudflare quita «index.html» y «.html») */
export const direccion = (r) => "/" + (r === "index.html" ? "" : r.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "")).split("/").map(encodeURIComponent).join("/");

export async function comprobar({ base, clave, manifiesto, pedir = fetch, paralelo = 12 }) {
  const mal = [], b = new URL(base), con = { authorization: "Basic " + Buffer.from("citaly:" + clave).toString("base64") };
  if (b.protocol !== "https:") return { mal: ["la dirección tiene que ser https"], iguales: 0 };
  const ir = (r, headers = {}) => pedir(new URL(r, b), { headers, redirect: "manual", signal: AbortSignal.timeout(30000) });
  const lee = (r) => (r.headers.get("content-security-policy") || "").split("; ").find((x) => x.startsWith("connect-src ")) === "connect-src 'self' https://firestore.googleapis.com/google.firestore.v1.Firestore/Listen/";
  for (const r of ["/", "/cfg.js", "/app/", "/r/", "/no-existe-" + crypto.randomBytes(4).toString("hex")]) for (const [q, h] of [["sin clave", {}], ["con una clave mala", { authorization: "Basic " + Buffer.from("citaly:mala-" + crypto.randomBytes(12).toString("hex")).toString("base64") }]]) {
    const x = await ir(r, h); await x.arrayBuffer(); if (x.status !== 401) mal.push(`${r} ${q}: respondió ${x.status} y tenía que ser 401`);
  }
  if (mal.length) return { mal, iguales: 0 }; // si está abierta, no hay más que mirar
  let i = 0, iguales = 0; const L = manifiesto.archivos;
  await Promise.all(Array.from({ length: paralelo }, async () => { while (i < L.length) { const a = L[i++], d = direccion(a.ruta);
    try {
      const x = await ir(d, con), c = Buffer.from(await x.arrayBuffer());
      if (x.status !== 200) mal.push(`${d}: respondió ${x.status}`); else if (sha(c) !== a.sha256) mal.push(`${d}: no es igual al archivo construido`);
      else if (!/noindex/.test(x.headers.get("x-robots-tag") || "") || !lee(x)) mal.push(`${d}: salió sin la cabecera de no indexar o sin la de solo leer`); else iguales++;
    } catch (e) { mal.push(`${d}: ${e.name}`); } } }));
  return { mal, iguales };
}

if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) {
  const [que, , base] = process.argv.slice(2), toml = (f) => leerToml(fs.readFileSync(path.join(RAIZ, f), "utf8")); let mal;
  if (que === "config") { mal = problemasConfig(toml("tools/previa/wrangler.toml"), toml("wrangler.toml")); if (!mal.length) console.log("PREVIA_CONFIG_OK"); }
  else if (que === "sitio" && base && process.env.CLAVE_PREVIA) {
    const m = JSON.parse(fs.readFileSync(path.join(RAIZ, ".publicar/manifiesto.json"), "utf8")); let r;
    for (let v = 1; ; v++) { r = await comprobar({ base, clave: process.env.CLAVE_PREVIA, manifiesto: m }).catch((e) => ({ mal: ["no se pudo conectar: " + e.name], iguales: 0 })); if (!r.mal.length || v >= Number(process.env.PREVIA_INTENTOS || 4)) break; await new Promise((s) => setTimeout(s, 15000)); } // recién subida puede tardar un poco
    mal = r.mal; if (!mal.length) console.log(`PREVIA_IGUAL ${r.iguales} de ${m.archivos.length} archivos iguales a los construidos\nSello de la salida: ${m.sello}`);
  } else { console.error("uso: previa.mjs config | CLAVE_PREVIA=… previa.mjs sitio --base https://…"); process.exit(64); }
  if (mal.length) { for (const x of mal.slice(0, 20)) console.error("::error::" + x); if (mal.length > 20) console.error(`… y ${mal.length - 20} más`); console.error("PREVIA_NO"); process.exit(1); }
}
