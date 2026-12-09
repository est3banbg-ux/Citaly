/* Pruebas del Worker: POST /wa/admin (admin → Plata → WhatsApp, 9 dic 2026): resumen de mensajes automáticos y lo que cobró Meta. Solo lee.
   Corre el worker.js REAL en Node con internet falso (Firestore, Meta, FCM y Resend en memoria). No manda nada de verdad.
   Uso: node tools/pruebas/worker/wa_admin.mjs   (o python3 tools/pruebas/correr.py worker) */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const copia = path.join(os.tmpdir(), "citaly-worker-" + process.pid + ".mjs");
fs.copyFileSync(path.join(aqui, "..", "..", "..", "webhook", "worker.js"), copia);
const W = (await import(pathToFileURL(copia).href)).default;
fs.unlinkSync(copia);

/* ---------- reloj falso ---------- */
const realNow = Date.now.bind(Date);
let AHORA = realNow();
Date.now = () => AHORA;
const cr = (iso) => Date.parse(iso + "-06:00"); // hora de Costa Rica → ms
const dia = (ms) => new Date(ms - 6 * 3600e3).toISOString().slice(0, 10);

/* ---------- llaves ---------- */
const P = "citaly-prueba";
const gen = () => crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const b64 = (buf) => Buffer.from(buf).toString("base64");
const b64u = (x) => Buffer.from(x).toString("base64url");
const svc = await gen(), idk = await gen();
const PEM = "-----BEGIN PRIVATE KEY-----\n" + b64(await crypto.subtle.exportKey("pkcs8", svc.privateKey)) + "\n-----END PRIVATE KEY-----\n";
const JWK = { ...(await crypto.subtle.exportKey("jwk", idk.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
async function idToken(uid, email, verificado = true) {
  const now = Math.floor(AHORA / 1000), h = b64u(JSON.stringify({ alg: "RS256", kid: "k1", typ: "JWT" }));
  const p = b64u(JSON.stringify({ aud: P, iss: "https://securetoken.google.com/" + P, sub: uid, iat: now - 10, exp: now + 3000, email, email_verified: verificado }));
  return h + "." + p + "." + b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", idk.privateKey, new TextEncoder().encode(h + "." + p)));
}
const ENV0 = { FB_PROJECT: P, FB_CLIENT_EMAIL: "svc@prueba", FB_PRIVATE_KEY: PEM, WA_TOKEN: "tok-secreto", WA_PHONE_ID: "111222", WA_VERIFY: "verifica", WA_APP_SECRET: "appsecreto" };

/* ---------- Firestore falso ---------- */
let DB, LOG, META;
const BASE = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`;
const NAME = `projects/${P}/databases/(default)/documents/`;
const fv = (x) => x === null || x === undefined ? { nullValue: null } : typeof x === "string" ? { stringValue: x } : typeof x === "boolean" ? { booleanValue: x } : typeof x === "number" ? { integerValue: String(Math.round(x)) }
  : x instanceof Date ? { timestampValue: x.toISOString() } : Array.isArray(x) ? { arrayValue: { values: x.map(fv) } } : { mapValue: { fields: ff(x) } };
const ff = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fv(v)]));
const uv = (v) => !v ? undefined : "stringValue" in v ? v.stringValue : "integerValue" in v ? Number(v.integerValue) : "booleanValue" in v ? v.booleanValue : "timestampValue" in v ? Date.parse(v.timestampValue)
  : "mapValue" in v ? uf(v.mapValue.fields) : "arrayValue" in v ? (v.arrayValue.values || []).map(uv) : null;
const uf = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, uv(v)]));
const put = (p, o) => DB.set(p, ff(o));
const doc = (p) => (DB.has(p) ? uf(DB.get(p)) : null);
const campo = (fields, fp) => fp.split(".").reduce((a, k) => (a && a.mapValue ? a.mapValue.fields[k] : a && a[k]), { mapValue: { fields } });
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
const ut = (p) => "u" + [...JSON.stringify(DB.get(p) || null)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7); // «updateTime»: cambia cada vez que cambia el documento

async function falso(url, init = {}) {
  url = String(url); const m = (init.method || "GET").toUpperCase(), body = init.body ? String(init.body) : "";
  LOG.push({ m, url, body });
  if (META.max && LOG.length > META.max) throw new Error("Too many subrequests."); // como el límite de Cloudflare
  if (META.romper && META.romper(url, m, body)) throw new Error("falla de red provocada");
  if (META.estado) { const st = META.estado(url, m, body); if (st) return J({ error: { code: st, status: "UNAVAILABLE" } }, st); } // Firestore responde un error (429, 503…)
  if (META.lat) await new Promise((r) => setTimeout(r, 5 + Math.random() * META.lat));
  if (url.startsWith("https://oauth2.googleapis.com/token")) return J({ access_token: "tk" });
  if (url.includes("/jwk/securetoken@system.gserviceaccount.com")) return J({ keys: [JWK] });
  if (url.startsWith("https://fcm.googleapis.com/")) { META.push.push(JSON.parse(body).message.data); return J({ name: "ok" }); }
  if (url.startsWith("https://api.resend.com/")) { META.mail.push(JSON.parse(body)); return J({ id: "m" }); }
  if (url.startsWith("https://graph.facebook.com/") && m === "GET") { META.ga.push({ url, auth: (init.headers || {}).authorization }); return META.pa ? J(META.pa.body, META.pa.st || 200) : J({ error: { message: "(#200) Permisos insuficientes" } }, 403); }
  if (url.startsWith("https://graph.facebook.com/")) {
    const b = JSON.parse(body); META.wa.push({ url, auth: (init.headers || {}).authorization, ...b });
    return META.falla ? J({ error: { code: 131026, message: "no" } }, 400) : J({ messages: [{ id: "wamid." + META.wa.length }] });
  }
  if (url.startsWith("https://firestore.googleapis.com/v1/" + NAME) && m === "DELETE") { DB.delete(url.split(NAME)[1]); return J({}); }
  if (!url.startsWith(BASE)) throw new Error("internet falso: no conozco " + url);
  let rest = url.slice(BASE.length);
  if (rest === ":commit") {
    if (META.choque > 0) { META.choque--; return J({ error: { code: 409, status: "ABORTED" } }, 409); } // choque de escrituras
    const res = [], writes = JSON.parse(body).writes;
    for (const w of writes) if (w.currentDocument && w.currentDocument.exists === false && DB.has(w.update.name.replace(NAME, ""))) return J({ error: { code: 409, status: "ALREADY_EXISTS" } }, 409); // todo o nada
    for (const w of writes) if (w.currentDocument && w.currentDocument.exists === true && !DB.has(w.update.name.replace(NAME, ""))) return J({ error: { code: 404, status: "NOT_FOUND" } }, 404);
    for (const w of writes) if (w.currentDocument && w.currentDocument.updateTime !== undefined && (!DB.has(w.update.name.replace(NAME, "")) || ut(w.update.name.replace(NAME, "")) !== w.currentDocument.updateTime)) return J({ error: { code: 400, status: "FAILED_PRECONDITION" } }, 400);
    for (const w of writes) {
      if (w.delete) { DB.delete(w.delete.replace(NAME, "")); res.push({}); continue; }
      const p = w.update.name.replace(NAME, ""), f = w.updateMask ? DB.get(p) || {} : { ...w.update.fields }; DB.set(p, f);
      for (const k of (w.updateMask || {}).fieldPaths || []) { if (k in w.update.fields) f[k] = w.update.fields[k]; else delete f[k]; }
      const tr = [];
      for (const t of w.updateTransforms || []) { const n = Number((f[t.fieldPath] || {}).integerValue || 0) + Number(t.increment.integerValue); f[t.fieldPath] = { integerValue: String(n) }; tr.push({ integerValue: String(n) }); }
      res.push({ transformResults: tr });
    }
    return J({ writeResults: res });
  }
  if (rest === ":batchGet") { META.bg++; return J(JSON.parse(body).documents.map((nm) => { const p = nm.replace(NAME, ""); return DB.has(p) ? { found: { name: nm, fields: DB.get(p) } } : { missing: nm }; })); }
  if (rest.endsWith(":runQuery")) {
    const padre = rest.slice(0, -":runQuery".length).replace(/^\//, ""), q = JSON.parse(body).structuredQuery, col = (padre ? padre + "/" : "") + q.from[0].collectionId + "/";
    const f = q.where ? q.where.fieldFilter : null, out = [];
    for (const [p, fields] of DB) {
      if (!p.startsWith(col) || p.slice(col.length).includes("/")) continue;
      let ok;
      if (!f) ok = true;
      else if (f.field.fieldPath === "__name__") ok = NAME + p === f.value.referenceValue;
      else { const a = uv(campo(fields, f.field.fieldPath)), z = uv(f.value); ok = f.op === "EQUAL" ? a === z : f.op === "GREATER_THAN_OR_EQUAL" ? a !== undefined && a >= z : false; }
      if (ok) out.push({ document: { name: NAME + p, fields } });
    }
    const ob = (q.orderBy || [])[0];
    if (ob) out.sort((x, z) => { const a = uv(x.document.fields[ob.field.fieldPath]) ?? -Infinity, c = uv(z.document.fields[ob.field.fieldPath]) ?? -Infinity; return ob.direction === "DESCENDING" ? c - a : a - c; });
    return J(out.length ? out.slice(0, q.limit || 999) : [{ readTime: "x" }]);
  }
  const [ruta, qs] = rest.replace(/^\//, "").split("?"), seg = ruta.split("/");
  if (m === "PATCH") {
    const q = new URLSearchParams(qs || ""), ce = q.get("currentDocument.exists"); // condición, como en Firestore real
    if (ce === "true" && !DB.has(ruta)) return J({ error: { code: 404, status: "NOT_FOUND" } }, 404);
    if (ce === "false" && DB.has(ruta)) return J({ error: { code: 409, status: "ALREADY_EXISTS" } }, 409);
    const f = DB.get(ruta) || {}, nuevo = JSON.parse(body).fields || {}; DB.set(ruta, f);
    for (const k of q.getAll("updateMask.fieldPaths")) { if (k in nuevo) f[k] = nuevo[k]; else delete f[k]; }
    return J({ name: NAME + ruta, fields: f });
  }
  if (seg.length % 2) { // colección
    const docs = [...DB].filter(([p]) => p.startsWith(ruta + "/") && !p.slice(ruta.length + 1).includes("/")).map(([p, fields]) => ({ name: NAME + p, fields }));
    return J(docs.length ? { documents: docs } : {});
  }
  return DB.has(ruta) ? J({ name: NAME + ruta, fields: DB.get(ruta), updateTime: ut(ruta) }) : J({ error: { code: 404 } }, 404);
}
globalThis.fetch = falso;

/* ---------- ayudas ---------- */
function limpio() { DB = new Map(); LOG = []; META = { wa: [], push: [], mail: [], falla: false, lat: 0, romper: null, max: 0, choque: 0, ga: [], pa: null, bg: 0 }; }
const post = (ruta, o, env = ENV0, headers = {}) => W.fetch(new Request("https://w.prueba" + ruta, { method: "POST", headers: { origin: "https://citalyapp.com", "content-type": "application/json", ...headers }, body: typeof o === "string" ? o : JSON.stringify(o) }), env);
async function cron(env = ENV0, cual = "0 * * * *") { const p = []; LOG = []; await W.scheduled({ cron: cual, scheduledTime: AHORA }, env, { waitUntil: (x) => p.push(x) }); await Promise.all(p); return LOG.length; }
function negocio(bid, extra = {}, sub = {}) {
  put("biz/" + bid, { name: "Car Keyss Detailing", slug: "car-keyss", wa: "61506610", country: "CR", waAuto: { on: true }, ...extra });
  put("subs/" + bid, { plan: "mensual", tier: "nitro", status: "active", until: new Date(AHORA + 20 * 864e5), ...sub });
  put(`biz/${bid}/push/p1`, { t: "celular-del-dueno" });
}
const TK = "abcdefghijkmnpqrstuvwxyz"; // 24 letras, como newTok() de la página de reservas
function cita(bid, jid, extra = {}) { put(`biz/${bid}/jobs/${jid}`, { cli: "Ana María Rojas", tel: "88887777", date: dia(AHORA + 864e5), time: "10:00", items: ["Lavado completo"], st: "Por confirmar", web: true, at: AHORA, tk: TK, ...extra }); }
const J_ = (bid, jid) => doc(`biz/${bid}/jobs/${jid}`);
const usados = (bid, prueba) => (doc(prueba ? `wa/${bid}_prueba` : `wa/${bid}_${dia(AHORA).slice(0, 7)}`) || {}).n || 0;
const PRUEBA = { plan: "trial", status: "trial", tier: null };
let mal = 0, n = 0;
function ok(cond, que) { n++; if (cond) console.log("  ✅ " + que); else { mal++; console.log("  ❌ " + que); } }
const igual = (a, b, que) => ok(JSON.stringify(a) === JSON.stringify(b), que + (JSON.stringify(a) === JSON.stringify(b) ? "" : `\n       esperaba ${JSON.stringify(b)}\n       llegó    ${JSON.stringify(a)}`));
const titulo = (t) => console.log("\n" + t);
const firma = async (cuerpo, secreto = ENV0.WA_APP_SECRET) => { const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return "sha256=" + Buffer.from(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(cuerpo))).toString("hex"); };

const ENVC = { ...ENV0, WA_CRON: "*/10 * * * *" };

const ENVA = { ...ENV0, ADMIN_EMAIL: "admin@prueba.com" };
const pedir = async (o, env = ENVA) => { const r = await post("/wa/admin", o, env); return { st: r.status, j: await r.json().catch(() => ({})) }; };

titulo("Quién puede usarla");
AHORA = cr("2026-12-09T10:00:00"); limpio();
igual((await pedir({})).st, 401, "sin sesión → 401");
igual((await pedir({ idToken: "malo.malo.malo" })).st, 401, "sesión inválida → 401");
let r = await pedir({ idToken: await idToken("u1", "dueno@prueba.com"), ids: ["b1"] });
igual([r.st, r.j.error], [403, "admin"], "un dueño cualquiera → 403 admin");
r = await pedir({ idToken: await idToken("u0", "admin@prueba.com", false), ids: ["b1"] });
igual([r.st, r.j.error], [403, "admin"], "el correo del admin sin verificar → 403");
r = await pedir({ idToken: await idToken("u0", "Admin@Prueba.com"), ids: ["b1"] });
igual(r.st, 200, "el admin con correo verificado (sin importar mayúsculas) → 200");
r = await pedir({ idToken: await idToken("u0", "admin@prueba.com"), ids: ["b1"] }, { ...ENV0 });
igual([r.st, r.j.error], [403, "admin"], "sin la variable ADMIN_EMAIL, solo vale el correo de Citaly (ADMIN_MAIL), no cualquiera");
const op = await W.fetch(new Request("https://w.prueba/wa/admin", { method: "OPTIONS", headers: { origin: "https://citalyapp.com" } }), ENVA);
ok(op.status === 204 && op.headers.get("access-control-allow-origin") === "https://citalyapp.com", "el admin la puede llamar desde citalyapp.com (CORS)");

titulo("Lo que devuelve");
limpio();
put("wa/b1_2026-12", { n: 12, at: a0() }); put("wa/b1_2026-11", { n: 30, at: 1 }); put("wa/b2_2026-12", { n: 3, at: 1 }); put("wa/b2_prueba", { n: 7, at: 1 }); put("wa/biz_x_2026-12", { n: 2, at: 1 });
put("wa/_dia_2026-12-09", { n: 5, at: 1 }); put("wa/_diac_2026-12-09", { n: 2, at: 1 }); put("wa/_mdia_2026-12-09", { n: 1, at: 1 }); put("wa/_dia_2026-12-08", { n: 9, at: 1 });
put("wa/_resp_2026-12", { n: 4, at: 1 }); put("wa/_resp_2026-11", { n: 1200, at: 1 }); put("wa/_rdia_2026-11-30", { n: 3, at: 1 });
put("wa/c_b1_j1", { at: a0() - 5000, exp: new Date(AHORA + 864e5) }); put("wa/r_b1_j2_2026-12-10", { at: a0() - 1000 }); put("wa/a_b2_j9_202612091030", { at: a0() - 3000 });
put("wa/p_b1_1765300000000_ab12cd", { at: a0() - 2000 }); put("wa/b_wamid.HBgL", { at: a0() }); put("wa/t_50688887777_2026-12-09", { n: 2, at: a0() }); put("wa/c_biz_x_j7", { at: a0() - 4000 });
put("wa/c_otro_j3", { at: a0() - 500 }); // negocio que el admin no pidió: no sale
function a0() { return AHORA - 60e3; }
const antes = JSON.stringify([...DB]);
r = await pedir({ idToken: await idToken("u0", "admin@prueba.com"), ids: ["b1", "b2", "biz_x", "no válido!", "b1"] });
ok(r.j.ok === true, "responde ok");
igual(r.j.meses, ["2026-12", "2026-11", "2026-10", "2026-09", "2026-08", "2026-07"], "los 6 meses, del actual para atrás (hora de Costa Rica)");
igual([r.j.dias.length, r.j.dias[0], r.j.dias[30]], [31, "2026-12-09", "2026-11-09"], "los últimos 31 días, de hoy para atrás");
igual(r.j.n, { "b1_2026-12": 12, "b1_2026-11": 30, "b2_2026-12": 3, b2_prueba: 7, "biz_x_2026-12": 2, "_dia_2026-12-09": 5, "_diac_2026-12-09": 2, "_mdia_2026-12-09": 1, "_dia_2026-12-08": 9, "_resp_2026-12": 4, "_resp_2026-11": 1200 }, "todas las cuentas que usa el admin, y nada más (ni _rdia_ ni _diap_: cada documento pedido es una lectura)");
igual(r.j.ult, [{ k: "rem", bid: "b1", at: a0() - 1000 }, { k: "muestra", bid: "b1", at: a0() - 2000 }, { k: "pre", bid: "b2", at: a0() - 3000 }, { k: "conf", bid: "biz_x", at: a0() - 4000 }, { k: "conf", bid: "b1", at: a0() - 5000 }],
  "últimos envíos del más nuevo al más viejo: tipo, negocio (también con «_» en el id) y hora; sin toques de botón, sin cuentas y sin negocios que no pidió");
ok(!JSON.stringify(r.j).includes("88887777"), "nunca devuelve el número de un cliente");
igual(JSON.stringify([...DB]), antes, "no escribe nada en Firestore");
ok(typeof r.j.tc === "number" && r.j.tc > 100 && r.j.live === true && r.j.solo === 0, "trae el tipo de cambio, si WhatsApp está conectado y si está por etapas (WA_SOLO)");
ok(META.bg === 1, "lee todas las cuentas en una sola llamada (batchGet)");
const qy = LOG.find((x) => x.url.endsWith(":runQuery")), sq = JSON.parse(qy.body).structuredQuery;
ok(sq.where.fieldFilter.field.fieldPath === "at" && sq.where.fieldFilter.op === "GREATER_THAN_OR_EQUAL" && +sq.where.fieldFilter.value.integerValue === AHORA - 3 * 864e5 && sq.orderBy[0].field.fieldPath === "at" && sq.limit === 400, "los últimos envíos: solo lo de los últimos 3 días, como mucho 400 (filtro y orden sobre el mismo campo: no pide índice)");
put("wa/c_b1_viejo", { at: AHORA - 4 * 864e5 }); r = await pedir({ idToken: await idToken("u0", "admin@prueba.com"), ids: ["b1"] });
ok(!r.j.ult.some((x) => x.at === AHORA - 4 * 864e5), "un envío de hace 4 días ya no se lee");

titulo("Lo que cobró Meta");
igual(r.j.meta, { error: "(#200) Permisos insuficientes" }, "si el token no tiene permiso, lo dice (y el resto sale igual)");
const g = META.ga[0] || {};
ok(/^https:\/\/graph\.facebook\.com\/v25\.0\/1144057598446256\?fields=currency,pricing_analytics\.start\(\d+\)\.end\(\d+\)\.granularity\(MONTHLY\)/.test(g.url) && g.auth === "Bearer tok-secreto" && !g.url.includes("tok-secreto"), "le pregunta a Meta por la cuenta de Citaly, con el token en el encabezado (no en el link)");
igual(+g.url.match(/start\((\d+)\)/)[1], Date.parse("2026-10-01T06:00:00Z") / 1000, "desde el 1 de octubre a la medianoche de Costa Rica (3 meses)");
limpio(); META.pa = { body: { pricing_analytics: { data: [{ data_points: [{ start: 1, end: 2, pricing_category: "UTILITY", pricing_type: "REGULAR", volume: 10, cost: 0.13 }, { start: 3, end: 4, pricing_category: "SERVICE", volume: 2, cost: 0 }] }] }, currency: "USD", id: "1144057598446256" } };
r = await pedir({ idToken: await idToken("u0", "admin@prueba.com"), ids: ["b1"] }, { ...ENVA, WA_WABA: "999" });
igual(r.j.meta, { cur: "USD", p: [{ s: 1, e: 2, cat: "UTILITY", vol: 10, cost: 0.13 }, { s: 3, e: 4, cat: "SERVICE", vol: 2, cost: 0 }] }, "con permiso: cuánto, cuántos por categoría y en qué moneda");
ok(META.ga[0].url.includes("/999?"), "la cuenta de WhatsApp Business se puede cambiar con WA_WABA");
limpio(); META.pa = { body: { pricing_analytics: { data: [] }, currency: "<b>x</b>" } }; r = await pedir({ idToken: await idToken("u0", "admin@prueba.com"), ids: ["b1"] });
ok(r.j.meta.cur === "", "una moneda rara de Meta no pasa (solo 3 letras mayúsculas)");
limpio(); r = await pedir({ idToken: await idToken("u0", "admin@prueba.com"), ids: [] }, { ...ENVA, WA_TOKEN: "" });
ok(r.j.ok === true && r.j.meta === null && META.ga.length === 0 && r.j.live === false, "sin WhatsApp conectado: no le pregunta a Meta y responde igual");
limpio(); META.romper = (url) => url.includes(":batchGet"); r = await pedir({ idToken: await idToken("u0", "admin@prueba.com"), ids: ["b1"] });
igual([r.st, r.j.error], [502, "firestore"], "si Firestore no responde, devuelve error (no datos a medias)");

console.log(mal ? `\n❌ ${mal} de ${n} revisiones fallaron` : `\n✅ ${n} revisiones pasaron`);
process.exit(mal ? 1 : 0);
