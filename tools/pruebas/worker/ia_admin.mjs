/* Pruebas del Worker: POST /ia/admin (admin → Plata → Asistente IA, 10 dic 2026): gasto del asistente con IA y lo que cobró Anthropic. Solo lee.
   Corre el worker.js REAL en Node con internet falso. Uso: node tools/pruebas/worker/ia_admin.mjs   (o python3 tools/pruebas/correr.py worker) */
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
  if (url.startsWith("https://api.anthropic.com/v1/organizations/cost_report")) { META.an.push({ url, key: (init.headers || {})["x-api-key"], ver: (init.headers || {})["anthropic-version"] }); if (META.anLento) { await new Promise((r, x) => { init.signal && init.signal.addEventListener("abort", () => x(new Error("abortado"))); }); } return META.anR ? J(META.anR(url), META.anSt || 200) : J({ data: [], has_more: false }); }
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
function limpio() { DB = new Map(); LOG = []; META = { wa: [], push: [], mail: [], falla: false, lat: 0, romper: null, max: 0, choque: 0, ga: [], pa: null, bg: 0, an: [], anR: null, anSt: 0, anLento: false }; }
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
const pedir = async (o, env = ENVA) => { const r = await post("/ia/admin", o, env); return { st: r.status, j: await r.json().catch(() => ({})) }; };

const ADM = () => idToken("u0", "admin@prueba.com");

titulo("Quién puede usarla");
AHORA = cr("2026-12-10T10:00:00"); limpio();
igual((await pedir({})).st, 401, "sin sesión → 401");
let r = await pedir({ idToken: await idToken("u1", "dueno@prueba.com"), ids: ["b1"] });
igual([r.st, r.j.error], [403, "admin"], "un dueño cualquiera → 403 admin");
r = await pedir({ idToken: await idToken("u0", "admin@prueba.com", false), ids: ["b1"] });
igual([r.st, r.j.error], [403, "admin"], "el correo del admin sin verificar → 403");
r = await pedir({ idToken: await ADM(), ids: ["b1"] });
igual(r.st, 200, "el admin con correo verificado → 200");
const op = await W.fetch(new Request("https://w.prueba/ia/admin", { method: "OPTIONS", headers: { origin: "https://citalyapp.com" } }), ENVA);
ok(op.status === 204 && op.headers.get("access-control-allow-origin") === "https://citalyapp.com", "se puede llamar desde citalyapp.com (CORS)");
const g0 = await W.fetch(new Request("https://w.prueba/ia/admin", { method: "GET" }), ENVA);
ok(g0.status === 200 && (await g0.text()) === "ok", "un GET no hace nada");
const ia = await post("/ia", { idToken: "x.y.z" }, ENVA);
ok(ia.status !== 404, "la ruta /ia del asistente sigue respondiendo como antes");

titulo("Lo que devuelve");
limpio();
put("ia/_mes_2026-12", { u: 1250000, up: 250000, n: 40, at: 1 }); put("ia/_mes_2026-11", { u: 300000, up: 0, n: 9, at: 1 }); put("ia/_mes_2026-11_aviso", { at: 1 });
put("ia/b1_2026-12-10", { n: 3, ti: 9000, to: 1200, biz: "b1" }); put("ia/b1_2026-12-10_ayuda", { n: 2, ti: 500, to: 100, biz: "b1" });
put("ia/b1_2026-12-01", { n: 1, ti: 100, to: 10 }); put("ia/b1_2026-11-20", { n: 7, ti: 1, to: 1 }); // 20 nov: fuera de los 14 días
put("ia/biz_x_2026-12-09", { n: 4, ti: 400, to: 40 }); put("ia/otro_2026-12-10", { n: 9, ti: 9, to: 9 });
const antes = JSON.stringify([...DB]);
r = await pedir({ idToken: await ADM(), ids: ["b1", "biz_x", "no válido!", "b1"] });
ok(r.j.ok === true, "responde ok");
igual(r.j.meses, ["2026-12", "2026-11", "2026-10", "2026-09", "2026-08", "2026-07"], "los 6 meses, del actual para atrás");
igual([r.j.dias.length, r.j.dias[0], r.j.dias[13]], [14, "2026-12-10", "2026-11-27"], "los últimos 14 días, de hoy para atrás (hora de Costa Rica)");
igual(r.j.mes, { "2026-12": { u: 1250000, up: 250000, n: 40 }, "2026-11": { u: 300000, up: 0, n: 9 } }, "el gasto de cada mes (sin el candado del aviso)");
igual(r.j.neg, { b1: { "2026-12-10": { n: 3, a: 2, ti: 9500, to: 1300 }, "2026-12-01": { n: 1, a: 0, ti: 100, to: 10 } }, biz_x: { "2026-12-09": { n: 4, a: 0, ti: 400, to: 40 } } },
  "por negocio y día: pedidos, ayudas y tokens; solo los negocios pedidos (también con «_» en el id) y solo 14 días");
igual([r.j.tope, r.j.topeP], [90e6, 36e6], "tope del mes (IA_MES_USD, 90 de fábrica) y sub-tope de las pruebas (40 %)");
igual(r.j.precio, [0.10, 0.50], "manda el precio del modelo del chat (haiku de fábrica) para el costo por negocio");
igual(r.j.lim, { trial: 40, arranque: 5, turbo: 40, nitro: 150, ayuda: 20 }, "trae los pedidos por día de cada plan");
igual([r.j.real, r.j.llave], [null, false], "sin ANTHROPIC_ADMIN_KEY no le pregunta a Anthropic");
ok(META.an.length === 0, "…y no hace la llamada");
igual(JSON.stringify([...DB]), antes, "no escribe nada en Firestore");
ok(META.bg === 1, "todo en una sola lectura (batchGet) con pocos negocios");
const bgBody = JSON.parse(LOG.find((x) => x.url.endsWith(":batchGet")).body).documents;
igual(bgBody.length, 6 + 2 * 14 * 2, "pide justo lo necesario: 6 meses + 14 días × (pedidos y ayuda) por negocio");
r = await pedir({ idToken: await ADM(), ids: ["b1"] }, { ...ENVA, IA_MES_USD: "50" });
igual([r.j.tope, r.j.topeP], [50e6, 20e6], "respeta IA_MES_USD");
const muchos = Array.from({ length: 30 }, (_, i) => "n" + i);
META.bg = 0; r = await pedir({ idToken: await ADM(), ids: muchos });
ok(r.j.ok && META.bg === Math.ceil((6 + 30 * 28) / 300), "con muchos negocios lee de a 300 documentos (límite de Firestore)");
limpio(); META.romper = (url) => url.includes(":batchGet"); r = await pedir({ idToken: await ADM(), ids: ["b1"] });
igual([r.st, r.j.error], [502, "firestore"], "si Firestore falla, devuelve error (no datos a medias)");

titulo("Lo que cobró Anthropic");
const ENVK = { ...ENVA, ANTHROPIC_ADMIN_KEY: " sk-ant-admin-secreta " };
limpio(); META.anR = () => ({ data: [{ starting_at: "2026-12-01T00:00:00Z", ending_at: "2026-12-02T00:00:00Z", results: [{ amount: "123.45", currency: "USD" }, { amount: "6.55", currency: "USD" }] }, { starting_at: "2026-12-02T00:00:00Z", results: [{ amount: "70", currency: "USD" }] }], has_more: false });
r = await pedir({ idToken: await ADM(), ids: ["b1"] }, ENVK);
igual(r.j.real, { usd: 2, dias: { "2026-12-01": 1.3, "2026-12-02": 0.7 }, mes: "2026-12", desde: "2026-12-01", hasta: "2026-12-10", parcial: false }, "suma lo cobrado: Anthropic manda CENTAVOS (\"123.45\" = US$1,2345)");
const a = META.an[0] || {};
ok(a.key === "sk-ant-admin-secreta" && a.ver === "2023-06-01" && !a.url.includes("sk-ant"), "la llave va en el encabezado (sin espacios), nunca en el link");
ok(a.url.includes("starting_at=2026-12-01T00%3A00%3A00.000Z") && a.url.includes("ending_at=2026-12-10T00%3A00%3A00.000Z") && a.url.includes("bucket_width=1d"), "del 1 del mes hasta ayer (UTC), por día");
ok(!JSON.stringify(r.j).includes("sk-ant"), "la llave nunca sale en la respuesta");
igual(r.j.llave, true, "avisa que la llave está puesta");
limpio(); let pag = 0; META.anR = (url) => { pag++; return url.includes("page=") ? { data: [{ starting_at: "2026-12-03T00:00:00Z", results: [{ amount: "100" }] }], has_more: false } : { data: [{ starting_at: "2026-12-02T00:00:00Z", results: [{ amount: "100" }] }], has_more: true, next_page: "p2" }; };
r = await pedir({ idToken: await ADM(), ids: [] }, ENVK);
ok(pag === 2 && r.j.real.usd === 2, "sigue a la página siguiente cuando hay más");
limpio(); META.anR = () => ({ data: [], has_more: true, next_page: "otra" }); r = await pedir({ idToken: await ADM(), ids: [] }, ENVK);
ok(META.an.length === 3 && r.j.ok && r.j.real.parcial === true, "nunca pide más de 3 páginas (no se queda dando vueltas) y avisa que vino incompleto");
limpio(); META.anR = () => ({ error: { type: "authentication_error", message: "invalid x-api-key" } }); META.anSt = 401;
r = await pedir({ idToken: await ADM(), ids: ["b1"] }, ENVK);
ok(r.j.ok === true && r.j.real && r.j.real.error === "invalid x-api-key", "si la llave no sirve lo dice, y lo demás sale igual");
limpio(); META.anLento = true; const t0 = realNow();
r = await pedir({ idToken: await ADM(), ids: ["b1"] }, ENVK);
ok(r.j.ok === true && r.j.real && /No se pudo consultar/.test(r.j.real.error) && realNow() - t0 < 9500, "si Anthropic no contesta, a los 8 s se rinde y responde igual");
AHORA = cr("2026-11-30T19:00:00"); limpio(); META.anR = () => ({ data: [], has_more: false });
r = await pedir({ idToken: await ADM(), ids: [] }, ENVK);
ok(r.j.real && r.j.real.desde === "2026-12-01" && META.an.length === 0 && r.j.real.usd === 0, "el día 1 (UTC) todavía no hay días completos: no pregunta y dice US$0");

console.log(mal ? `\n❌ ${mal} de ${n} revisiones fallaron` : `\n✅ ${n} revisiones pasaron`);
process.exit(mal ? 1 : 0);
