/* Pruebas del Worker: recordatorio por WhatsApp el MISMO día (30, 60 o 120 min antes; pedido de SuSalud, 8 dic 2026).
   Corre el worker.js REAL en Node con internet falso (Firestore, Meta, FCM y Resend en memoria). No manda nada de verdad.
   Uso: node tools/pruebas/worker/recordatorio_mismo_dia.mjs   (o python3 tools/pruebas/correr.py worker) */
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
  if (rest.endsWith(":runQuery")) {
    const padre = rest.slice(0, -":runQuery".length).replace(/^\//, ""), q = JSON.parse(body).structuredQuery, col = (padre ? padre + "/" : "") + q.from[0].collectionId + "/";
    const f = q.where.fieldFilter, out = [];
    for (const [p, fields] of DB) {
      if (!p.startsWith(col) || p.slice(col.length).includes("/")) continue;
      let ok;
      if (f.field.fieldPath === "__name__") ok = NAME + p === f.value.referenceValue;
      else { const a = uv(campo(fields, f.field.fieldPath)), z = uv(f.value); ok = f.op === "EQUAL" ? a === z : f.op === "GREATER_THAN_OR_EQUAL" ? a !== undefined && a >= z : false; }
      if (ok) out.push({ document: { name: NAME + p, fields } });
    }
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
function limpio() { DB = new Map(); LOG = []; META = { wa: [], push: [], mail: [], falla: false, lat: 0, romper: null, max: 0, choque: 0 }; }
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
const c10 = (env = ENVC) => cron(env, "*/10 * * * *"); // el disparo de cada 10 minutos
const HOY = "2026-12-03"; // jueves
const a = (h) => cr(HOY + "T" + h + ":00");
/* negocio con el recordatorio del mismo día encendido y una cita de hoy a las 3:00 p. m. que reservó en la mañana */
const base = (antes = 30, extraCita = {}, extraBiz = {}, sub = {}) => { limpio(); negocio("b1", { waAuto: { on: true, antes }, ...extraBiz }, sub); cita("b1", "j1", { date: HOY, time: "15:00", at: cr("2026-12-02T08:00:00"), waC: cr("2026-12-02T08:00:00"), ...extraCita }); }; // reservó ayer
const qr = (i, p) => ({ type: "button", sub_type: "quick_reply", index: String(i), parameters: [{ type: "payload", payload: p }] });
const jobsLeidos = () => LOG.filter((x) => x.url.includes("/biz/b1:runQuery")).length;
const entra = (m, tel = "111222") => JSON.stringify({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: tel }, messages: [m] } }] }] });

titulo("30 minutos antes: sale una vez, con «hoy» y los mismos botones");
AHORA = a("14:20"); base(); await c10();
ok(META.wa.length === 0 && doc("biz/b1").waPreN === a("14:25"), "a las 2:20 todavía no, y el negocio queda para volver a mirar a las 2:25");
AHORA = a("14:30"); await c10();
igual(META.wa.map((x) => x.to + " " + x.template.name), ["50688887777 cita_recordatorio"], "a las 2:30 sale, con la misma plantilla del recordatorio (no hace falta otra en Meta)");
igual(META.wa[0].template.components[0].parameters.map((p) => p.text), ["Ana", "Car Keyss Detailing", "hoy jueves 3 de diciembre a las 3:00 pm"], "el texto dice «hoy jueves 3 de diciembre a las 3:00 pm»");
igual(META.wa[0].template.components.slice(1), [qr(0, "ok.b1.j1.202612031500"), qr(1, "no.b1.j1.202612031500")], "lleva los botones «Confirmo» y «No puedo ir» con su cita, día y hora");
igual([J_("b1", "j1").waP, J_("b1", "j1").waPd, J_("b1", "j1").waR], [AHORA, "2026-12-03 15:00", undefined], "la cita queda marcada con waP/waPd (no toca las marcas del día antes)");
igual(usados("b1"), 1, "cuenta 1 mensaje del plan");
igual(doc("waTo/50688887777").k, "pre", "el número queda anotado como recordatorio del mismo día");
META.wa = []; AHORA = a("14:40"); await c10(); AHORA = a("14:50"); await c10();
igual(META.wa.length, 0, "no se repite en los disparos siguientes");

titulo("Cuánto antes: 30, 60 y 120 minutos; nunca tarde por más de 5");
for (const [antes, hora, sale] of [[30, "14:20", 0], [30, "14:25", 1], [60, "13:50", 0], [60, "13:55", 1], [120, "12:50", 0], [120, "12:55", 1], [30, "14:49", 1], [30, "14:51", 0]]) {
  AHORA = a(hora); base(antes); await c10();
  igual(META.wa.length, sale, `${antes} min antes, a las ${hora}: ${sale ? "sale" : "no sale"}`);
}
for (const antes of [0, 45, "30", null]) {
  AHORA = a("14:30"); base(antes); await c10();
  ok(META.wa.length === 0 && jobsLeidos() === 0, `antes = ${JSON.stringify(antes)}: apagado, no manda ni lee citas`);
}

titulo("No se manda cuando no toca");
for (const [que, extraCita, extraBiz, sub] of [
  ["cita metida a mano (web no es true)", { web: false }, {}, {}],
  ["cita cancelada", { st: "Cancelada" }, {}, {}],
  ["cita ya atendida (Lista)", { st: "Lista" }, {}, {}],
  ["reservó hace 40 minutos", { at: a("13:50"), waC: a("13:50") }, {}, {}],
  ["le llegó la confirmación hace 30 minutos", { waC: a("14:00") }, {}, {}],
  ["le llegó el recordatorio del día antes hace 30 minutos", { waR: a("14:00") }, {}, {}],
  ["la cita es de mañana", { date: "2026-12-04" }, {}, {}],
  ["recordatorios apagados (on: false)", {}, { waAuto: { on: false, antes: 30 } }, {}],
  ["cuenta demo", {}, {}, { demo: true }],
  ["ya tocó «No puedo ir» en el recordatorio de ayer, para esta misma hora", { waA: "no", waAt: a("08:00"), waAd: HOY + " 15:00" }, {}, {}],
  ["negocio de Chile (horario de verano: la hora podría salir corrida)", { tel: "912345678" }, { country: "CL" }, {}],
  ["negocio de México (varias zonas horarias)", { tel: "5512345678" }, { country: "MX" }, {}],
  ["negocio de España", { tel: "612345678" }, { country: "ES" }, {}],
  ["negocio de EE. UU.", { tel: "3055551234" }, { country: "US" }, {}],
  ["mensualidad vencida", {}, {}, { until: new Date(a("08:00")) }],
]) { AHORA = a("14:30"); base(30, extraCita, extraBiz, sub); await c10(); igual(META.wa.length, 0, que + ": no manda"); }
AHORA = a("14:30"); base(30, {}, {}, { tier: "arranque", waauto: true }); await c10(); igual(META.wa.length, 1, "plan Arranque CON el extra de WhatsApp: sí manda");
AHORA = a("14:30"); base(30, {}, {}, { tier: "arranque" }); await c10(); igual(META.wa.length, 1, "plan Arranque sin el extra (30 al mes desde el 8 dic): sí manda");
AHORA = a("14:30"); base(30, {}, {}, { tier: "arranque" }); put("wa/b1_2026-12", { n: 30 }); put("pub/car-keyss", { name: "Car Keyss Detailing", biz: "b1", waC: true }); await c10();
ok(META.wa.length === 0 && J_("b1", "j1").waE === "tope", "Arranque con sus 30 del mes usados: no manda y queda «tope»");
ok(doc("biz/b1").waTope === "2026-12|30" && doc("pub/car-keyss").waC === false && doc("pub/car-keyss").name === "Car Keyss Detailing", "y deja de prometerlos: biz.waTope = «2026-12|30» y la página de reservas ya no dice «te debería llegar un WhatsApp» (pub.waC = false, sin tocar lo demás)");
igual(doc("biz/b1").waPreN, a("17:30"), "un negocio sin mensajes no se vuelve a mirar en 3 horas (no le quita el turno a los demás)");
AHORA = a("14:30"); base(30, {}, {}, { tier: "arranque" }); put("wa/b1_2026-12", { n: 30 }); await c10(); ok(!doc("pub/car-keyss") && doc("biz/b1").waTope === "2026-12|30", "si el negocio no tiene página publicada, no la crea");
AHORA = a("14:30"); base(30, { waA: "no", waAt: a("08:00"), waAd: HOY + " 11:00" }); await c10(); igual(META.wa.length, 1, "si el «No puedo ir» era para otra hora (la movieron), sí le llega el de la hora nueva");
AHORA = a("14:30"); base(30, { waA: "si", waAt: a("08:00"), waAd: HOY + " 15:00" }); await c10(); igual(META.wa.length, 1, "si ya tocó «Confirmo», igual le llega el de 30 minutos antes (es para que no llegue tarde)");
AHORA = a("14:30"); base(30, { tel: "65123456", time: "16:00" }, { country: "PA" }); await c10(); igual(META.wa.length, 1, "negocio de Panamá (cita a las 4:00 de allá = 3:00 de aquí) (una sola hora todo el año): sí manda");
AHORA = a("14:30"); base(30, {}, {}, PRUEBA); await c10(); igual([META.wa.length, usados("b1", true)], [1, 1], "prueba gratis: sí manda y cuenta en los mensajes de la prueba");
AHORA = a("14:30"); base(); await c10({ ...ENVC, WA_SOLO: "otro" });
ok(META.wa.length === 0 && !doc("biz/b1").waPreN, "con WA_SOLO sin este negocio: nada, ni deja marcas");
AHORA = a("14:30"); base(); await cron(ENVC, "0 * * * *");
igual(META.wa.length, 0, "el disparo de cada hora no lo manda (llegaría tarde): solo el de cada 10 minutos");
AHORA = a("14:30"); base(30, { tel: "12" }); await c10();
ok(META.wa.length === 0 && J_("b1", "j1").waE === "tel" && J_("b1", "j1").waPt === "2026-12-03 15:00" && usados("b1") === 0, "número inválido: no manda, no cuenta y deja waE = tel");
META.wa = []; AHORA = a("14:40"); await c10(); igual(META.wa.length, 0, "y no lo vuelve a intentar");

titulo("Horario: solo de 6 a. m. a 9 p. m.");
for (const [hora, cita_, sale] of [["05:40", "06:15", 0], ["05:50", "06:15", 0], ["06:00", "06:15", 1], ["20:30", "21:00", 1], ["21:00", "21:30", 0]]) {
  AHORA = a(hora); base(30, { time: cita_ }); await c10();
  igual(META.wa.length, sale, `cita a las ${cita_}, disparo de las ${hora}: ${sale ? "sale" : "no sale"}`);
}
AHORA = a("02:00"); base(); LOG = []; ok((await c10()) <= 2 && META.wa.length === 0 && jobsLeidos() === 0, "de madrugada en Costa Rica no lee citas ni manda (solo mira si hay negocios de otro país en su hora)");
AHORA = cr("2026-12-03T21:30:00"); base(); ok((await c10()) === 0, "a las 9:30 p. m. de Costa Rica es de noche en todos los países: no hace ni una llamada");

titulo("Si la cita cambia de hora, sale para la hora nueva");
AHORA = a("14:30"); base(); await c10(); igual(META.wa.length, 1, "(salió para las 3:00)");
put("biz/b1/jobs/j1", { ...J_("b1", "j1"), time: "16:00" }); META.wa = [];
AHORA = a("15:00"); await c10(); igual(META.wa.length, 0, "a las 3:00 todavía no le toca a la de las 4:00");
AHORA = a("15:30"); await c10();
igual([META.wa.length, (META.wa[0] || { template: { components: [{ parameters: [{}, {}, {}] }] } }).template.components[0].parameters[2].text, J_("b1", "j1").waPd], [1, "hoy jueves 3 de diciembre a las 4:00 pm", "2026-12-03 16:00"], "a las 3:30 sale otra vez, para las 4:00");

titulo("Pocas lecturas: no relee las citas de cada negocio en cada disparo");
AHORA = a("09:00"); base(); LOG = []; await c10();
ok(jobsLeidos() === 1 && doc("biz/b1").waPreN === a("09:30"), "a las 9:00 lee las citas una vez y deja para volver a mirar a las 9:30 (30 min como mucho)");
AHORA = a("09:10"); await c10(); igual(jobsLeidos(), 0, "a las 9:10 no las vuelve a leer");
AHORA = a("09:30"); await c10(); igual(jobsLeidos(), 1, "a las 9:30 sí (por si entró una reserva nueva)");
AHORA = a("14:00"); base(); await c10(); igual(doc("biz/b1").waPreN, a("14:25"), "a las 2:00 deja para volver justo cuando toca avisar (2:25)");
AHORA = a("14:10"); await c10(); igual([jobsLeidos(), META.wa.length], [0, 0], "a las 2:10 no lee nada");
AHORA = a("14:30"); await c10(); igual(META.wa.length, 1, "y a las 2:30 manda");
AHORA = a("14:00"); base(30, { time: "14:30", at: a("13:05"), waC: a("13:05") }); await c10();
ok(META.wa.length === 0 && doc("biz/b1").waPreN === a("14:05"), "reservó a la 1:05 y la cita es a las 2:30: a las 2:00 no manda y deja para volver a las 2:05, cuando se cumple la hora");
AHORA = a("14:10"); await c10(); igual(META.wa.length, 1, "a las 2:10 sí sale (faltan 20 minutos)");
AHORA = a("14:00"); base(30, { time: "14:30", at: a("13:25"), waC: a("13:25") }); await c10();
ok(META.wa.length === 0 && doc("biz/b1").waPreN === a("14:30"), "si la hora se cumple con menos de 10 minutos para la cita, no la espera");
AHORA = a("09:00"); base(30, {}, {}, { status: "suspended" }); LOG = []; await c10(); ok(doc("biz/b1").waPreN === a("10:00") && jobsLeidos() === 0, "plan pausado: no lee citas y vuelve a mirar en 1 hora (no escribe cada 30 min)");
AHORA = a("14:30"); base(); META.estado = (url, m) => (m === "GET" && url.includes("/subs/b1") ? 503 : 0); LOG = []; await c10();
ok(META.wa.length === 0 && jobsLeidos() === 0 && doc("biz/b1").waPreN === AHORA, "si Firestore falla al leer la mensualidad (503): no lo toma como «sin plan» y lo vuelve a mirar en el próximo disparo");
META.estado = null; AHORA = a("14:40"); await c10(); igual(META.wa.length, 1, "y en el siguiente sale");
AHORA = a("14:30"); limpio(); negocio("b1", { waAuto: { on: true, antes: 30 } }); for (let i = 0; i < 6; i++) cita("b1", "j" + i, { date: HOY, time: "15:00", at: cr("2026-12-02T08:00:00"), tel: "8888000" + i });
LOG = []; const ll = await c10();
ok(META.wa.length === 6 && ll <= 34, `6 citas a la misma hora salen en un solo disparo sin pasarse del límite de Cloudflare (${ll} llamadas)`);

titulo("Errores pasajeros");
AHORA = a("14:30"); base(); META.falla = true; await c10();
ok(META.wa.length === 1 && J_("b1", "j1").waE === "error" && !J_("b1", "j1").waPd && usados("b1") === 0 && doc("biz/b1").waPreN === AHORA, "si Meta falla: no cuenta, queda pendiente y se mira en el próximo disparo");
META.falla = false; META.wa = []; AHORA = a("14:40"); await c10();
ok(META.wa.length === 1 && J_("b1", "j1").waPd === "2026-12-03 15:00", "y en el siguiente sale");

titulo("El cliente toca un botón del recordatorio del mismo día");
const ENVM = { ...ENVC, RESEND_KEY: "re" };
const metaE = async (cuerpo) => post("/wa/meta", cuerpo, ENVM, { "x-hub-signature-256": await firma(cuerpo) });
const btn = (id, payload, text, ctx) => ({ from: "50688887777", id, type: "button", button: { payload, text }, context: { from: "50600000000", id: ctx } });
AHORA = a("14:30"); base(30, {}, { mailTo: "dueno@prueba.com" }); await c10();
let t = META.wa[0].template.components, wid = doc("waTo/50688887777").wid; META.wa = []; META.push = []; AHORA = a("14:35");
await metaE(entra(btn("wamid.H1", t[1].parameters[0].payload, "Confirmo", wid)));
igual([J_("b1", "j1").waA, J_("b1", "j1").waAd], ["si", "2026-12-03 15:00"], "«Confirmo»: queda anotado en la cita");
igual((META.push[0] || {}).body, "Hoy jueves 3 de diciembre a las 3:00 pm · Tocá para ver la cita.", "al dueño le llega el aviso con «Hoy …»");
igual(((META.wa[0] || {}).text || {}).body, "¡Listo, Ana! ✅ Ya le avisamos a *Car Keyss Detailing* que vas a llegar hoy jueves 3 de diciembre a las 3:00 pm. ¡Te esperamos!", "al cliente se le contesta con «hoy»");
META.wa = []; AHORA = a("14:36");
await metaE(entra(btn("wamid.H2", "", "No puedo ir", wid)));
igual(J_("b1", "j1").waA, "no", "si Meta manda solo el texto del botón, también se reconoce (es el último recordatorio que le mandamos)");
ok(/escríbeles: https:\/\/wa\.me\/50661506610/.test(((META.wa[0] || {}).text || {}).body || ""), "«No puedo ir» el mismo día: como faltan menos de 12 h, lo manda a escribirle al negocio");

titulo("Meta avisa que no se pudo entregar");
AHORA = a("14:30"); base(); await c10(); wid = doc("waTo/50688887777").wid;
const fallo = JSON.stringify({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: "111222" }, statuses: [{ id: wid, status: "failed", recipient_id: "50688887777", errors: [{ code: 131026 }] }] } }] }] });
await post("/wa/meta", fallo, ENVC, { "x-hub-signature-256": await firma(fallo) });
ok(J_("b1", "j1").waP === 0 && J_("b1", "j1").waE === "tel" && J_("b1", "j1").waPd === "2026-12-03 15:00" && usados("b1") === 0, "se quita la marca de enviado, queda waE = tel, se devuelve a la cuenta y no se vuelve a mandar");

console.log("\n" + (mal ? `❌ ${mal} de ${n} revisiones fallaron` : `✅ ${n} revisiones pasaron`));
process.exit(mal ? 1 : 0);
