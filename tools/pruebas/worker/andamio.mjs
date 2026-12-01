/* Andamio compartido de las pruebas del asistente con IA (POST /ia): carga el worker.js REAL en Node y le pone internet falso
   (Firestore, llaves de Google, Anthropic y Resend en memoria) y reloj falso. No llama a nada de verdad.
   Lo usan asistente_chat.mjs, asistente_arreglos.mjs y valida_pedidos.mjs.
   El estado que cambian las pruebas vive en S (S.AHORA = reloj, S.DB = Firestore falso, S.LOG = llamadas, S.META = cómo responde el internet falso). */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));
async function cargar(texto, cual) { const f = path.join(os.tmpdir(), `citaly-worker-${cual}-${process.pid}-${Math.random().toString(36).slice(2)}.mjs`); fs.writeFileSync(f, texto); const m = (await import(pathToFileURL(f).href)).default; fs.unlinkSync(f); return m; }
// CITALY_WORKER: probar otra copia (p. ej. una con un error a propósito)
export const W = await cargar(fs.readFileSync(process.env.CITALY_WORKER || path.join(aqui, "..", "..", "..", "webhook", "worker.js"), "utf8"), "nuevo");
/* El worker.js de un commit (para comparar). null si ese commit no está en el clon. */
export async function workerDe(commit) {
  try { return await cargar(execFileSync("git", ["show", commit + ":webhook/worker.js"], { cwd: aqui, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }), "c" + commit); } catch (e) { return null; }
}

/* ---------- estado ---------- */
export const S = { AHORA: Date.now(), DB: new Map(), LOG: [], META: null };

/* ---------- reloj falso ---------- */
Date.now = () => S.AHORA;
export const cr = (iso) => Date.parse(iso + "-06:00");
export const dia = (ms) => new Date(ms - 6 * 3600e3).toISOString().slice(0, 10);

/* ---------- llaves ---------- */
export const P = "citaly-prueba";
const gen = () => crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const b64 = (buf) => Buffer.from(buf).toString("base64");
const b64u = (x) => Buffer.from(x).toString("base64url");
const svc = await gen(), idk = await gen();
export const otra = await gen(); // llave que NO es de Google
const PEM = "-----BEGIN PRIVATE KEY-----\n" + b64(await crypto.subtle.exportKey("pkcs8", svc.privateKey)) + "\n-----END PRIVATE KEY-----\n";
const JWK = { ...(await crypto.subtle.exportKey("jwk", idk.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
export async function idToken(uid, email = uid + "@prueba.com", verificado = true, llave = idk.privateKey) {
  const now = Math.floor(S.AHORA / 1000), h = b64u(JSON.stringify({ alg: "RS256", kid: "k1", typ: "JWT" }));
  const p = b64u(JSON.stringify({ aud: P, iss: "https://securetoken.google.com/" + P, sub: uid, iat: now - 10, exp: now + 3000, email, email_verified: verificado }));
  return h + "." + p + "." + b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", llave, new TextEncoder().encode(h + "." + p)));
}
export const ENV0 = { FB_PROJECT: P, FB_CLIENT_EMAIL: "svc@prueba", FB_PRIVATE_KEY: PEM, ANTHROPIC_API_KEY: "sk-prueba", RESEND_KEY: "re-prueba", ADMIN_EMAIL: "admin@prueba.com" };

/* ---------- internet falso ---------- */
const BASE = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`;
const NAME = `projects/${P}/databases/(default)/documents/`;
const fv = (x) => x === null || x === undefined ? { nullValue: null } : typeof x === "string" ? { stringValue: x } : typeof x === "boolean" ? { booleanValue: x } : typeof x === "number" ? { integerValue: String(Math.round(x)) }
  : x instanceof Date ? { timestampValue: x.toISOString() } : Array.isArray(x) ? { arrayValue: { values: x.map(fv) } } : { mapValue: { fields: ff(x) } };
const ff = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fv(v)]));
const uv = (v) => !v ? undefined : "stringValue" in v ? v.stringValue : "integerValue" in v ? Number(v.integerValue) : "booleanValue" in v ? v.booleanValue : "timestampValue" in v ? Date.parse(v.timestampValue)
  : "mapValue" in v ? uf(v.mapValue.fields) : "arrayValue" in v ? (v.arrayValue.values || []).map(uv) : null;
const uf = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, uv(v)]));
export const put = (p, o) => S.DB.set(p, ff(o));
export const doc = (p) => (S.DB.has(p) ? uf(S.DB.get(p)) : null);
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
let VER = 0; const UT = new Map(); // «updateTime»: cambia en CADA escritura (como Firestore real), aunque el contenido quede igual
const toca = (p) => UT.set(p, "t" + ++VER);
const ut = (p) => UT.get(p) || "t0";

/* Respuesta de Claude por defecto: un texto */
export const RESP = (extra = {}) => ({ id: "msg_1", type: "message", role: "assistant", model: "claude-haiku-5-5", content: [{ type: "text", text: "Hola, ¿en qué te ayudo?" }], stop_reason: "end_turn", usage: { input_tokens: 1000, output_tokens: 200 }, ...extra });

async function falso(url, init = {}) {
  url = String(url); const m = (init.method || "GET").toUpperCase(), body = init.body ? String(init.body) : "", META = S.META, DB = S.DB;
  S.LOG.push({ m, url, body });
  if (META.romper && META.romper(url, m, body)) throw new Error("falla de red provocada");
  if (META.lat) await new Promise((r) => setTimeout(r, 1 + Math.random() * META.lat));
  if (url.startsWith("https://oauth2.googleapis.com/token")) return J({ access_token: "tk" });
  if (url.includes("/jwk/securetoken@system.gserviceaccount.com")) return J({ keys: [JWK] });
  if (url.startsWith("https://api.resend.com/")) { META.mail.push(JSON.parse(body)); return J({ id: "m" }); }
  if (url === "https://api.anthropic.com/v1/messages") {
    const b = JSON.parse(body); META.ia.push(b);
    if (META.iaFalla) return J({ type: "error", error: { type: "overloaded_error", message: "x" } }, META.iaFalla);
    return J(typeof META.iaResp === "function" ? META.iaResp(b) : META.iaResp);
  }
  if (!url.startsWith(BASE)) throw new Error("internet falso: no conozco " + url);
  const rest = url.slice(BASE.length);
  if (rest === ":commit") {
    const res = [], writes = JSON.parse(body).writes, ruta = (w) => (w.update ? w.update.name : w.delete).replace(NAME, "");
    for (const w of writes) {
      const cd = w.currentDocument; if (!cd) continue;
      if (cd.exists === false && DB.has(ruta(w))) return J({ error: { code: 409, status: "ALREADY_EXISTS" } }, 409);
      if (cd.exists === true && !DB.has(ruta(w))) return J({ error: { code: 404, status: "NOT_FOUND" } }, 404);
      if (cd.updateTime !== undefined && (!DB.has(ruta(w)) || ut(ruta(w)) !== cd.updateTime)) return J({ error: { code: 400, status: "FAILED_PRECONDITION" } }, 400);
    }
    for (const w of writes) {
      if (w.delete) { DB.delete(ruta(w)); toca(ruta(w)); res.push({}); continue; }
      const p = ruta(w), f = w.updateMask ? DB.get(p) || {} : { ...w.update.fields }; DB.set(p, f); toca(p);
      for (const k of (w.updateMask || {}).fieldPaths || []) { if (k in w.update.fields) f[k] = w.update.fields[k]; else delete f[k]; }
      const tr = [];
      for (const t of w.updateTransforms || []) { const n = Number((f[t.fieldPath] || {}).integerValue || 0) + Number(t.increment.integerValue); f[t.fieldPath] = { integerValue: String(n) }; tr.push({ integerValue: String(n) }); }
      res.push({ transformResults: tr, updateTime: ut(p) });
    }
    return J({ writeResults: res });
  }
  if (rest.endsWith(":runQuery")) {
    const q = JSON.parse(body).structuredQuery, f = q.where.fieldFilter, col = q.from[0].collectionId + "/", out = [];
    for (const [p, fields] of DB) if (p.startsWith(col) && f.field.fieldPath === "__name__" && NAME + p === f.value.referenceValue) out.push({ document: { name: NAME + p, fields } });
    return J(out.length ? out : [{ readTime: "x" }]);
  }
  const [ruta, qs] = rest.replace(/^\//, "").split("?");
  if (m === "PATCH") {
    const q = new URLSearchParams(qs || ""), f = DB.get(ruta) || {}, nuevo = JSON.parse(body).fields || {}; DB.set(ruta, f); toca(ruta);
    for (const k of q.getAll("updateMask.fieldPaths")) { if (k in nuevo) f[k] = nuevo[k]; else delete f[k]; }
    return J({ name: NAME + ruta, fields: f });
  }
  return DB.has(ruta) ? J({ name: NAME + ruta, fields: DB.get(ruta), updateTime: ut(ruta) }) : J({ error: { code: 404 } }, 404);
}
globalThis.fetch = falso;

/* ---------- ayudas ---------- */
export function limpio() { S.DB = new Map(); UT.clear(); S.LOG = []; S.META = { ia: [], mail: [], iaResp: RESP(), iaFalla: 0, romper: null, lat: 0 }; }
limpio();
export const post = (o, env = ENV0, w = W) => w.fetch(new Request("https://w.prueba/ia", { method: "POST", headers: { origin: "https://citalyapp.com", "content-type": "application/json" }, body: typeof o === "string" ? o : JSON.stringify(o) }), env);
export const pedir = async (o, env, w) => { const r = await post(o, env, w); return { st: r.status, j: await r.json() }; };
export function negocio(bid, sub = {}) {
  put("biz/" + bid, { name: "Car Keyss Detailing", slug: "car-keyss", country: "CR" });
  put("subs/" + bid, { plan: "mensual", tier: "nitro", status: "active", until: new Date(S.AHORA + 20 * 864e5), ...sub });
}
export const PRUEBA = { plan: "trial", status: "trial", tier: null };
const TK = {}; export const tok = async (uid, ...r) => (TK[uid + S.AHORA + JSON.stringify(r)] ||= await idToken(uid, ...r)); // un token por hora del reloj falso (vencen)
let NT = 0; export const turno = () => "turno_" + String(++NT).padStart(12, "0");
export const CTX = { name: "Car Keyss Detailing", type: "detailing", hoy: "2026-12-01", hora: "14:05", dia: "martes", ficha: "Servicios: Lavado completo ₡8.000 (60 min)\nPantallas: ajustes.horario, agenda", notas: ["Prefiere citas en la mañana"] };
export const chat = async (uid, o = {}) => ({ idToken: await tok(uid), mode: "chat", turn: o.turn || turno(), messages: o.messages || [{ role: "user", content: "¿Qué tengo mañana?" }], ctx: "ctx" in o ? o.ctx : CTX, ...(o.extra || {}) });
export const usoDia = (bid) => doc(`ia/${bid}_${dia(S.AHORA)}`) || {};
export const mes = () => doc(`ia/_mes_${dia(S.AHORA).slice(0, 7)}`) || {};
export const llamadasIA = () => S.LOG.filter((l) => l.url === "https://api.anthropic.com/v1/messages").length;

/* ---------- revisiones ---------- */
let mal = 0, n = 0;
export function ok(cond, que) { n++; if (cond) console.log("  ✅ " + que); else { mal++; console.log("  ❌ " + que); } }
export const igual = (a, b, que) => ok(JSON.stringify(a) === JSON.stringify(b), que + (JSON.stringify(a) === JSON.stringify(b) ? "" : `\n       esperaba ${JSON.stringify(b)}\n       llegó    ${JSON.stringify(a)}`));
export const titulo = (t) => console.log("\n" + t);
export function fin() { console.log("\n" + (mal ? `❌ ${mal} de ${n} revisiones fallaron` : `✅ ${n} revisiones pasaron`)); process.exit(mal ? 1 : 0); }
