/* Prueba del Worker: el pago de Polar (order.paid) escribe subs/{bid} Y el estado público est/{bid} en UNA escritura atómica
   (seguridad del 30 nov: subs ya no se lee sin sesión; las páginas leen est). Corre el worker.js REAL en Node con internet falso.
   Uso: node tools/pruebas/worker/polar_estado.mjs   (o python3 tools/pruebas/correr.py worker) */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const copia = path.join(os.tmpdir(), "citaly-worker-polar-" + process.pid + ".mjs");
fs.copyFileSync(path.join(aqui, "..", "..", "..", "webhook", "worker.js"), copia);
const W = (await import(pathToFileURL(copia).href)).default;
fs.unlinkSync(copia);

const P = "citaly-prueba", SECRETO = "secreto-de-prueba";
const gen = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const PEM = "-----BEGIN PRIVATE KEY-----\n" + Buffer.from(await crypto.subtle.exportKey("pkcs8", gen.privateKey)).toString("base64") + "\n-----END PRIVATE KEY-----\n";
const ENV = { FB_PROJECT: P, FB_CLIENT_EMAIL: "svc@prueba", FB_PRIVATE_KEY: PEM, POLAR_WEBHOOK_SECRET: SECRETO };

/* ---------- Firestore falso (lo mínimo: GET, PATCH y :commit) ---------- */
let DB, LOG, META;
const BASE = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`;
const NAME = `projects/${P}/databases/(default)/documents/`;
const fv = (x) => x === null ? { nullValue: null } : typeof x === "string" ? { stringValue: x } : typeof x === "boolean" ? { booleanValue: x } : typeof x === "number" ? { integerValue: String(x) } : x instanceof Date ? { timestampValue: x.toISOString() } : { mapValue: { fields: ff(x) } };
const ff = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fv(v)]));
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
async function falso(url, init = {}) {
  url = String(url); const m = (init.method || "GET").toUpperCase(), body = init.body ? String(init.body) : "";
  LOG.push({ m, url, body });
  if (url.startsWith("https://oauth2.googleapis.com/token")) return J({ access_token: "tk" });
  if (!url.startsWith(BASE)) throw new Error("internet falso: no conozco " + url);
  const rest = url.slice(BASE.length);
  if (rest === ":commit") {
    if (META.commitFalla) return J({ error: { code: 500, status: "INTERNAL" } }, 500);
    for (const w of JSON.parse(body).writes) {
      const p = w.update.name.replace(NAME, ""), f = w.updateMask ? DB.get(p) || {} : { ...w.update.fields }; DB.set(p, f);
      for (const k of (w.updateMask || {}).fieldPaths || []) { if (k in w.update.fields) f[k] = w.update.fields[k]; else delete f[k]; }
    }
    return J({ writeResults: [] });
  }
  const [ruta, qs] = rest.replace(/^\//, "").split("?");
  if (m === "PATCH") {
    const q = new URLSearchParams(qs || ""), f = DB.get(ruta) || {}, nuevo = JSON.parse(body).fields || {}; DB.set(ruta, f);
    for (const k of q.getAll("updateMask.fieldPaths")) { if (k in nuevo) f[k] = nuevo[k]; else delete f[k]; }
    return J({ name: NAME + ruta, fields: f });
  }
  return DB.has(ruta) ? J({ name: NAME + ruta, fields: DB.get(ruta) }) : J({ error: { code: 404 } }, 404);
}
globalThis.fetch = falso;

let mal = 0, n = 0;
function ok(cond, que, det) { n++; if (cond) console.log("  ✅ " + que); else { mal++; console.log("  ❌ " + que + (det ? "\n       " + JSON.stringify(det) : "")); } }
const limpio = () => { DB = new Map(); LOG = []; META = { commitFalla: false }; };
async function pago(ref, producto, oid = "o1") {
  const body = JSON.stringify({ type: "order.paid", data: { id: oid, product: { name: producto }, customer: { email: "duena@prueba.test" }, amount: 1900, metadata: { reference_id: ref } } });
  const id = "msg_" + oid, ts = String(Math.floor(Date.now() / 1000));
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRETO), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = Buffer.from(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`${id}.${ts}.${body}`))).toString("base64");
  const r = await W.fetch(new Request("https://w.prueba/", { method: "POST", headers: { "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": "v1," + mac, "content-type": "application/json" }, body }), ENV);
  return r.text();
}
const campo = (p, k) => { const f = DB.get(p) || {}; const v = f[k]; return v ? (v.stringValue ?? v.timestampValue ?? v.integerValue ?? v.booleanValue) : undefined; };

console.log("\nPago de Polar → subs y est/ en una sola escritura");
limpio();
const fin = new Date(Date.now() + 3 * 864e5);
DB.set("subs/negA", ff({ name: "Lavado Prueba", plan: "trial", status: "trial", until: fin, total: 0, demo: false }));
DB.set("est/negA", ff({ status: "trial", until: fin, viejo: "basura" }));
let t = await pago("negA", "Citaly Turbo");
ok(t === "plan activado", "responde «plan activado»", t);
const commits = LOG.filter((x) => x.url.endsWith(":commit"));
ok(commits.length === 1, "una sola escritura atómica (:commit)", commits.length);
const ws = commits.length ? JSON.parse(commits[0].body).writes.map((w) => w.update.name.replace(NAME, "")) : [];
ok(JSON.stringify(ws) === JSON.stringify(["subs/negA", "est/negA", "payments/polar_o1"]), "el lote trae subs, est y pago juntos", ws);
ok(!LOG.some((x) => x.m === "PATCH" && x.url.includes("/subs/")), "ya no escribe subs con un PATCH aparte");
ok(campo("subs/negA", "status") === "active" && campo("subs/negA", "tier") === "turbo" && campo("subs/negA", "plan") === "mensual", "subs queda activo en Turbo");
ok(campo("subs/negA", "name") === "Lavado Prueba", "subs conserva lo demás (máscara de campos)");
ok(campo("est/negA", "status") === "active", "est dice «active»");
ok(campo("est/negA", "until") === campo("subs/negA", "until"), "est.until es exactamente el de subs", [campo("est/negA", "until"), campo("subs/negA", "until")]);
ok(Object.keys(DB.get("est/negA")).sort().join() === "status,until", "est queda solo con status y until (sin lo viejo)", Object.keys(DB.get("est/negA")));
const u1 = Date.parse(campo("subs/negA", "until")), esperado = new Date(fin.getTime()), dia0 = esperado.getDate(); esperado.setMonth(esperado.getMonth() + 1); if (esperado.getDate() !== dia0) esperado.setDate(0); // 31 ene + 1 mes = 28 feb (5 dic 2026)
ok(u1 === esperado.getTime(), "el mes se suma desde el fin de la prueba (como antes)", [new Date(u1).toISOString(), esperado.toISOString()]);

console.log("\nSi falla el lote, la orden se puede reintentar sin un pago parcial");
limpio();
DB.set("subs/negB", ff({ name: "Taller Prueba", plan: "trial", status: "trial", until: new Date(Date.now() - 864e5) }));
META.commitFalla = true;
t = await pago("negB", "Citaly Arranque", "o2");
ok(t === "reintentar", "pide reintento", t);
ok(!LOG.some(x=>x.m==="PATCH") && campo("subs/negB","status")==="trial" && !DB.has("est/negB") && !DB.has("payments/polar_o2"), "no se acredita a medias");
META.commitFalla = false;
await pago("negB", "Citaly Arranque", "o2");
await pago("negB", "Citaly Arranque", "o2");
ok(campo("subs/negB","months")==="1" && campo("subs/negB","until")===campo("est/negB","until"), "el reintento acredita el mes una vez");

console.log("\nPago sin cuenta: no toca subs ni est");
limpio();
t = await pago("noexiste", "Citaly Nitro", "o3");
ok(t === "pago guardado sin cuenta" && ![...DB.keys()].some((k) => k.startsWith("subs/") || k.startsWith("est/")), "solo guarda el pago", [t, [...DB.keys()]]);

console.log(`\npolar_estado: ${n - mal} de ${n} bien`);
process.exit(mal ? 1 : 0);
