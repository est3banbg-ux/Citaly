/* Pruebas del Worker: recordatorios por WhatsApp también para las citas que el dueño mete a mano (9 dic 2026, pedido de SuSalud).
   biz.waAuto.mano === true → el recordatorio del día antes (waCiclo) y el del mismo día (waAntes) salen también para citas sin web: true,
   con los mismos frenos, cupo, ventanas, WA_SOLO, candados y marcas. La confirmación al reservar NO. Sin el ajuste: idéntico a main.
   Corre el worker.js REAL en Node con internet falso (Firestore, Meta, FCM y Resend en memoria). No manda nada de verdad.
   Uso: node tools/pruebas/worker/recordatorios_a_mano.mjs   (o python3 tools/pruebas/correr.py worker) */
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
/* Como Firestore real: una consulta con select devuelve SOLO esos campos (así, si el Worker usa un campo que no pidió, la prueba lo nota) */
const proy = (fields, s) => (s && s.fields ? Object.fromEntries(Object.entries(fields).filter(([k]) => s.fields.some((f) => f.fieldPath === k))) : fields);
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
      if (ok) out.push({ document: { name: NAME + p, fields: proy(fields, q.select) } });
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

const HOY = "2026-12-03", MAN = "2026-12-04"; // jueves y viernes
const a = (h) => cr(HOY + "T" + h + ":00");
const marcas = (j) => Object.keys(j || {}).filter((k) => /^wa[A-Z]/.test(k));
const HACE = cr("2026-12-01T09:00:00"); // la cita se agendó hace días
/* cita metida a mano por el dueño (como la guarda writeJob en la app: web false, src app, at = cuándo se agendó) */
const mano = (bid, jid, extra = {}) => cita(bid, jid, { web: false, src: "app", tk: null, at: HACE, ...extra });
const leeMan = (bid = "b1") => LOG.filter((x) => x.url.includes(`/biz/${bid}:runQuery`) && x.body.includes(`"${MAN}"`)).length; // lecturas de las citas de mañana (waCiclo)
const tpl = (i = 0) => (META.wa[i] || { template: { components: [{ parameters: [{}, {}, {}] }] } }).template;
const textoDe = (to) => { const x = META.wa.find((m) => m.to === to); return x ? x.template.components[0].parameters.map((p) => p.text) : null; };
const para = () => META.wa.map((x) => x.to).sort();

/* el negocio de SuSalud: consultorio, con recordatorios y (según la prueba) las citas a mano */
function mundo(w = {}, sub = {}) {
  limpio();
  negocio("b1", { name: "SuSalud", slug: "susalud", type: "salud", waAuto: { on: true, ...w } }, sub);
  cita("b1", "w1", { date: MAN, time: "10:00", at: HACE, waC: HACE });                 // reservó en la página
  cita("b1", "w2", { date: HOY, time: "17:00", at: HACE, waC: HACE, tel: "88880002" }); // reservó en la página, para hoy
  mano("b1", "m1", { date: MAN, time: "09:00", tel: "8888 0011" });                     // a mano, con número (con espacio, como lo escribe la gente)
  mano("b1", "m2", { date: HOY, time: "17:30", tel: "88880012" });                      // a mano, para hoy
  mano("b1", "m3", { date: MAN, time: "11:00", tel: "" });                              // a mano, sin número
  mano("b1", "m4", { date: MAN, time: "12:00", tel: "12" });                            // a mano, número que no sirve
  mano("b1", "m5", { date: MAN, time: "13:00", tel: "50688880015", web: undefined });   // dato viejo sin el campo web, con el 506 delante
  mano("b1", "m6", { date: MAN, time: "14:00", tel: "88880016", st: "Lista" });
  mano("b1", "m7", { date: MAN, time: "15:00", tel: "88880017", st: "Cancelada" });
  mano("b1", "m8", { date: MAN, time: "16:00", tel: "88880018", st: "No vino" });
}

/* ======================  SIN EL AJUSTE: IDÉNTICO A MAIN  ====================== */
titulo("Sin el ajuste: el Worker hace EXACTAMENTE lo mismo que el publicado (main), llamada por llamada");
let W0 = null;
try {
  const { execFileSync } = await import("node:child_process");
  let viejo = null;
  for (const ref of ["origin/main", "main"]) { try { viejo = execFileSync("git", ["show", ref + ":webhook/worker.js"], { cwd: aqui, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); break; } catch (e) {} }
  if (viejo) { const f = path.join(os.tmpdir(), "citaly-worker-main-mano-" + process.pid + ".mjs"); fs.writeFileSync(f, viejo); W0 = (await import(pathToFileURL(f).href)).default; fs.unlinkSync(f); }
} catch (e) {}
// el único cambio a propósito en lo que se le pide a Firestore: las consultas de negocios también piden waManAt (y la del mismo día, waPreAt)
const huella = () => LOG.map((l) => l.m + " " + l.url + " " + l.body.replace(/assertion=\S*/g, "").split(',{"fieldPath":"waManAt"}').join("").split(',{"fieldPath":"waPreAt"}').join("")).join("\n");
async function corrida(w, extra, antes) {
  AHORA = a("16:05"); mundo({ antes, ...extra }); const hs = []; // (el vencimiento del plan sale del reloj: igual en las dos)
  for (const [h, cual, env] of [["16:05", "*/10 * * * *", ENVC], ["16:35", "*/10 * * * *", ENVC], ["17:05", "*/10 * * * *", ENVC], ["18:00", "0 * * * *", ENV0], ["19:10", "0 * * * *", ENV0]]) {
    AHORA = a(h); LOG = []; const p = []; await w.scheduled({ cron: cual, scheduledTime: AHORA }, env, { waitUntil: (x) => p.push(x) }); await Promise.all(p); hs.push(huella());
  }
  return { hs, wa: JSON.stringify(META.wa), db: JSON.stringify([...DB].sort((x, y) => (x[0] < y[0] ? -1 : 1))), sale: para() };
}
if (!W0) console.log("  ⏭️  (sin git: se salta la comparación con main)");
else {
  for (const [que, w] of [["sin la clave mano (como todos hoy)", {}], ["mano: false (lo apagó)", { mano: false }], ["mano: \"true\" (texto, no vale)", { mano: "true" }], ["mano: 1 (no vale)", { mano: 1 }]]) {
    for (const antes of [0, 30]) {
      const x0 = await corrida(W0, w, antes), x1 = await corrida(W, w, antes);
      const dif = x1.hs.findIndex((h, i) => h !== x0.hs[i]);
      ok(dif < 0 && x1.hs.join("").length > 100, `${que}, mismo día ${antes ? antes + " min" : "apagado"}: las mismas llamadas a Firestore y a Meta en 5 corridas${dif < 0 ? "" : " (difiere la corrida " + dif + ")"}`);
      if (process.env.DEPURA && x1.db !== x0.db) { const A = JSON.parse(x0.db), B_ = JSON.parse(x1.db); A.forEach((e, i) => { if (JSON.stringify(e) !== JSON.stringify(B_[i])) console.log("DIF", JSON.stringify(e).slice(0, 400), "\n   ", JSON.stringify(B_[i]).slice(0, 400)); }); }
      ok(x1.wa === x0.wa && x1.db === x0.db, `${que}, mismo día ${antes ? antes + " min" : "apagado"}: los mismos WhatsApp y la base queda igual (marcas, cuentas, waDay)`);
      igual(x1.sale, antes ? ["50688880002", "50688887777"] : ["50688887777"], `${que}, mismo día ${antes ? antes + " min" : "apagado"}: solo salen las reservadas en la página`);
    }
  }
}
mundo({});
AHORA = a("16:05"); await c10();
ok(["m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8"].every((k) => marcas(J_("b1", k)).length === 0) && usados("b1") === 1 && doc("biz/b1").waDay === MAN,
  "sin el ajuste, las citas a mano no reciben nada ni quedan con marcas (ni la de número malo), no gastan, y waDay sigue siendo solo la fecha");

/* ======================  CON EL AJUSTE: EL DÍA ANTES  ====================== */
titulo("Con «También para las citas que metés a mano»: el recordatorio del día antes");
mundo({ mano: true });
AHORA = a("16:05"); await c10();
igual(para(), ["50688870011".replace("7", "8"), "50688880015", "50688887777"].sort(), "salen la de la página y las dos de a mano que tienen número (también la vieja sin el campo web y con el 506 delante)");
igual(textoDe("50688880011"), ["Ana", "SuSalud", "mañana viernes 4 de diciembre a las 9:00 am"], "misma plantilla y mismo texto que las de la página («mañana viernes…»)");
const m1 = META.wa.find((x) => x.to === "50688880011");
igual(m1.template.name + " " + JSON.stringify(m1.template.components.slice(1).map((c) => c.parameters[0].payload)), 'cita_recordatorio ["ok.b1.m1.202612040900","no.b1.m1.202612040900"]', "con los botones «Confirmo» y «No puedo ir» de esa cita, día y hora");
igual([J_("b1", "m1").waR, J_("b1", "m1").waRd, J_("b1", "m1").waRt, J_("b1", "m1").waE], [AHORA, MAN, MAN, ""], "la cita a mano queda con las mismas marcas (waR, waRd) que las de la página");
igual(marcas(J_("b1", "m3")), [], "a mano y SIN número: no se intenta, no gasta y no queda ninguna marca");
igual([J_("b1", "m4").waE, J_("b1", "m4").waRt, J_("b1", "m4").waR], ["tel", MAN, undefined], "a mano con un número que no sirve: waE = tel (la app ofrece «Corregir el número»), igual que las de la página");
ok(["m6", "m7", "m8"].every((k) => marcas(J_("b1", k)).length === 0), "a mano pero Lista, Cancelada o No vino: nada, ni marcas");
ok(!META.wa.some((x) => x.to === "50688880012"), "la de a mano de HOY no recibe el del día antes (es para mañana)");
igual(usados("b1"), 3, "gastan del mismo cupo del plan: 3 mensajes (el número malo y el que no tiene número no gastan)");
igual([doc("waTo/50688880011").job, doc("waTo/50688880011").k], ["m1", "rem"], "el número queda anotado con su cita, para los botones");
igual(doc("biz/b1").waDay, MAN + "|" + (AHORA - 60e3), "el negocio queda listo por hoy, con la hora en que se leyeron sus citas (con 1 min de margen)");
META.wa = []; AHORA = a("16:15"); await c10();
ok(META.wa.length === 0 && leeMan() === 0, "en la corrida siguiente no repite nada ni vuelve a leer las citas de mañana");
AHORA = a("16:25"); await c10();
igual(J_("b1", "m4").waRn, 1, "y no insiste con el número malo");

titulo("Con el ajuste: una cita a mano que se agenda DESPUÉS de que ya salieron los de mañana");
mano("b1", "m9", { date: MAN, time: "15:30", tel: "88880019", at: a("16:30") });
META.wa = []; AHORA = a("16:35"); await c10();
ok(META.wa.length === 0 && leeMan() === 0, "si la app no avisa nada, no se releen las citas (no se gasta leyendo cada 10 minutos)");
put("biz/b1", { ...doc("biz/b1"), waManAt: new Date(a("16:30") + 2e3) }); // lo que anota la app al guardar la cita (hora del servidor)
AHORA = a("16:45"); await c10();
ok(para().join() === "50688880019" && leeMan() === 1, "con biz.waManAt más nuevo que la lectura: vuelve a leer y le sale a la nueva, sin repetirles a las demás");
igual(doc("biz/b1").waDay, MAN + "|" + (a("16:45") - 60e3), "y anota la hora de la nueva lectura");
META.wa = []; AHORA = a("16:55"); await c10();
ok(META.wa.length === 0 && leeMan() === 0, "en la siguiente ya no relee");
// carrera: la app avisa (waManAt) justo mientras el Worker leía: la hora de la lectura va 1 min antes, así que se relee una vez más (nunca se pierde)
put("biz/b1", { ...doc("biz/b1"), waManAt: new Date(a("16:55") - 30e3) });
AHORA = a("17:05"); await c10();
ok(leeMan() === 1 && META.wa.length === 0, "un aviso de la app de hasta 1 minuto antes de la última lectura igual hace releer (margen por los relojes), sin mandar de nuevo");

titulo("Con el ajuste: encenderlo cuando el día ya estaba listo");
mundo({});
AHORA = a("16:05"); await c10();
igual([para(), doc("biz/b1").waDay], [["50688887777"], MAN], "(apagado: salió solo la de la página y el día quedó listo)");
put("biz/b1", { ...doc("biz/b1"), waAuto: { on: true, mano: true } }); META.wa = [];
AHORA = a("16:15"); await c10();
igual(para(), ["50688880011", "50688880015"], "al encenderlo, en la corrida siguiente salen las de a mano de mañana (un waDay sin hora no cuenta como listo), sin repetirle a la de la página");
igual(doc("biz/b1").waDay, MAN + "|" + (AHORA - 60e3), "y el día queda listo con la hora");
put("biz/b1", { ...doc("biz/b1"), waAuto: { on: true, mano: false } }); META.wa = [];
mano("b1", "m10", { date: MAN, time: "17:00", tel: "88880020" });
AHORA = a("16:25"); await c10();
ok(META.wa.length === 0 && leeMan() === 0 && !marcas(J_("b1", "m10")).length, "al apagarlo: no relee ni le manda a una cita a mano nueva");

titulo("Con el ajuste: mismos frenos, plan, ventana y WA_SOLO");
mundo({ mano: true }); AHORA = a("15:50"); await c10(); igual(META.wa.length, 0, "a las 3:50 p. m. todavía no (la ventana es de 4 a 8)");
mundo({ mano: true }); AHORA = a("20:00"); await c10(); igual(META.wa.length, 0, "a las 8:00 p. m. ya no");
mundo({ mano: true, rem: false }); AHORA = a("16:05"); await c10(); ok(META.wa.length === 0 && leeMan() === 0, "con «Recordatorio el día antes» apagado: nada, ni para las de la página ni para las de a mano");
mundo({ mano: true, on: false }); AHORA = a("16:05"); await c10(); ok(META.wa.length === 0 && leeMan() === 0, "con los recordatorios apagados (on: false): nada");
mundo({ mano: true }); AHORA = a("16:05"); await c10({ ...ENVC, WA_SOLO: "otro" });
ok(META.wa.length === 0 && ["m1", "m4", "m5"].every((k) => !marcas(J_("b1", k)).length) && !J_("b1", "w1").waR && !doc("biz/b1").waDay, "con WA_SOLO sin este negocio: nada, ni marcas (tampoco el número malo)");
mundo({ mano: true }); AHORA = a("16:05"); await c10({ ...ENVC, WA_SOLO: " otro , b1 " }); igual(para().length, 3, "con WA_SOLO que lo incluye: sale");
for (const [que, sub] of [["mensualidad vencida", { until: new Date(a("08:00")) }], ["plan pausado", { status: "suspended" }], ["cuenta demo", { demo: true }]]) {
  mundo({ mano: true }, sub); AHORA = a("16:05"); await c10(); ok(META.wa.length === 0 && !marcas(J_("b1", "m1")).length, `${que}: nada, ni marcas`);
}
mundo({ mano: true }, PRUEBA); AHORA = a("16:05"); await c10(); igual([para().length, usados("b1", true)], [3, 3], "prueba gratis: salen y cuentan en los 20 de la prueba");
mundo({ mano: true }, { tier: "arranque" }); put("wa/b1_2026-12", { n: 29 }); AHORA = a("16:05"); await c10();
ok(META.wa.length === 1 && J_("b1", "m1").waR && J_("b1", "w1").waE === "tope" && usados("b1") === 30 && doc("biz/b1").waTope === "2026-12|30", "Arranque con 29 de 30 usados: sale UNA (la de a mano de las 9:00) y la siguiente queda «tope» (y deja de prometer: waTope)");
mundo({ mano: true }); put("wa/t_50688880011_" + HOY, { n: 3 }); AHORA = a("16:05"); await c10();
ok(!META.wa.some((x) => x.to === "50688880011") && J_("b1", "m1").waE === "freno" && usados("b1") === 2, "un número que ya recibió 3 hoy (entre todos los negocios): no sale, queda «freno» y no gasta");
mundo({ mano: true }); META.falla = true; AHORA = a("16:05"); await c10();
ok(J_("b1", "m1").waE === "error" && !J_("b1", "m1").waRd && usados("b1") === 0 && doc("biz/b1").waDay !== MAN + "|" + (AHORA - 60e3), "si Meta falla: no cuenta, queda pendiente y el día no se cierra");
META.falla = false; META.wa = []; AHORA = a("16:15"); await c10(); ok(J_("b1", "m1").waRd === MAN && para().includes("50688880011"), "y en la siguiente corrida sale");
// candado: aunque dos corridas lo intenten, sale una vez
mundo({ mano: true }); AHORA = a("16:05"); await Promise.all([c10(), c10()]);
igual(META.wa.filter((x) => x.to === "50688880011").length, 1, "dos corridas a la vez: el candado deja salir UN solo mensaje por cita");

/* ======================  CON EL AJUSTE: EL MISMO DÍA  ====================== */
titulo("Con el ajuste: el recordatorio del mismo día");
const hoyMano = (extraCita = {}, w = {}) => { limpio(); negocio("b1", { name: "SuSalud", slug: "susalud", type: "salud", waAuto: { on: true, antes: 30, mano: true, ...w } }); mano("b1", "m2", { date: HOY, time: "17:30", tel: "88880012", ...extraCita }); };
AHORA = a("16:40"); hoyMano(); await c10();
ok(META.wa.length === 0 && doc("biz/b1").waPreN === a("16:55"), "a las 4:40 todavía no, y el negocio queda para volver a mirar a las 4:55, cuando le toca (la cita a mano cuenta para waPreN)");
AHORA = a("16:55"); await c10();
igual([para(), textoDe("50688880012")], [["50688880012"], ["Ana", "SuSalud", "hoy jueves 3 de diciembre a las 5:30 pm"]], "a las 4:55 sale, con «hoy …» y la misma plantilla");
igual([J_("b1", "m2").waP, J_("b1", "m2").waPd, doc("waTo/50688880012").k], [AHORA, HOY + " 17:30", "pre"], "con las mismas marcas (waP, waPd) y el número anotado como del mismo día");
AHORA = a("16:00"); hoyMano({ at: a("16:20") }); await c10(); AHORA = a("16:55"); await c10();
ok(META.wa.length === 0 && doc("biz/b1").waPreN === a("17:20"), "agendada a mano hace 35 minutos: todavía no (cuenta desde que se agendó: at) y vuelve a mirar cuando se cumpla la hora");
AHORA = a("17:20"); await c10(); igual(para(), ["50688880012"], "a las 5:20 (faltan 10 minutos) sale");
AHORA = a("16:55"); hoyMano({ at: a("16:50") }); await c10(); ok(META.wa.length === 0, "agendada a mano 5 minutos antes: no sale (y ya no dará tiempo)");
AHORA = a("16:55"); hoyMano({ at: undefined }); await c10(); igual(para(), ["50688880012"], "sin el dato de cuándo se agendó (at): no frena, sale");
AHORA = a("16:55"); hoyMano({ tel: "" }); await c10(); ok(META.wa.length === 0 && !marcas(J_("b1", "m2")).length, "a mano sin número: nada, ni marcas");
AHORA = a("16:55"); hoyMano({ tel: "123" }); await c10(); ok(META.wa.length === 0 && J_("b1", "m2").waE === "tel" && J_("b1", "m2").waPt === HOY + " 17:30" && usados("b1") === 0, "a mano con número que no sirve: waE = tel (del de hoy), no gasta");
for (const st of ["Lista", "Cancelada", "No vino"]) { AHORA = a("16:55"); hoyMano({ st }); await c10(); ok(META.wa.length === 0 && !marcas(J_("b1", "m2")).length, `a mano en «${st}»: nada`); }
AHORA = a("16:55"); hoyMano({ time: "17:00" }); await c10(); ok(META.wa.length === 0, "una cita a mano que ya casi empieza (5 min) o que ya pasó: no sale");
AHORA = a("16:55"); hoyMano({}, { mano: false }); await c10(); ok(META.wa.length === 0 && !marcas(J_("b1", "m2")).length, "sin el ajuste, la de a mano de hoy no recibe el del mismo día");
AHORA = a("16:55"); hoyMano({ waR: a("16:30") }); await c10(); ok(META.wa.length === 0, "si le llegó el del día antes hace menos de 1 hora, no se le escribe dos veces seguidas");

titulo("Con el ajuste: pocas lecturas también en el mismo día");
AHORA = a("09:00"); hoyMano(); LOG = []; await c10();
const leeHoy = () => LOG.filter((x) => x.url.includes("/biz/b1:runQuery") && x.body.includes(`"${HOY}"`)).length;
ok(leeHoy() === 1 && doc("biz/b1").waPreN === a("09:30") && doc("biz/b1").waPreAt === a("09:00") - 60e3, "a las 9:00 lee las citas de hoy una vez, deja para volver a las 9:30 y anota cuándo leyó (waPreAt, solo con el ajuste)");
LOG = []; AHORA = a("09:10"); await c10(); igual(leeHoy(), 0, "a las 9:10, sin aviso de la app, no las vuelve a leer");
mano("b1", "m11", { date: HOY, time: "11:00", tel: "88880021", at: a("09:12") }); put("biz/b1", { ...doc("biz/b1"), waManAt: new Date(a("09:12")) });
LOG = []; AHORA = a("09:20"); await c10();
ok(leeHoy() === 1 && doc("biz/b1").waPreN === a("09:50") && META.wa.length === 0, "con el aviso de la app (cita nueva de hoy a las 11:00): las relee en el siguiente disparo y no le escribe hasta que pase 1 hora desde que se agendó (9:12 → 10:12, va a mirar a las 9:50 y luego a las 10:12)");
AHORA = a("09:30"); hoyMano({}, { mano: false }); LOG = []; await c10(); igual(doc("biz/b1").waPreAt, undefined, "sin el ajuste no se escribe waPreAt (igual que antes)");

titulo("Con el ajuste: el dueño corrige el número («✏️ Corregir el número»)");
mundo({ mano: true }); cita("b1", "w3", { date: MAN, time: "18:00", tel: "12", at: HACE, waC: HACE }); AHORA = a("16:05"); await c10();
ok(J_("b1", "m4").waE === "tel" && J_("b1", "w3").waE === "tel", "(a las 4:05 la de a mano y una de la página con el número malo quedaron con waE = tel)");
put("biz/b1/jobs/m4", { ...J_("b1", "m4"), tel: "88880014" }); put("biz/b1/jobs/w3", { ...J_("b1", "w3"), tel: "88880023" }); put("biz/b1", { ...doc("biz/b1"), waManAt: new Date(a("16:20")) });
META.wa = []; AHORA = a("16:25"); await c10();
ok(para().join() === "50688880014" && J_("b1", "m4").waRd === MAN && J_("b1", "m4").waE === "", "la de a mano con el número corregido: se relee, sale y se le quita el aviso");
ok(!J_("b1", "w3").waR, "la de la página con el número corregido sigue como antes (no se reintenta): sin el ajuste nada cambia para esas");
mundo({ mano: true }); AHORA = a("16:05"); await c10();
put("biz/b1/jobs/m4", { ...J_("b1", "m4"), tel: "1234" }); put("biz/b1", { ...doc("biz/b1"), waManAt: new Date(a("16:20")) });
META.wa = []; AHORA = a("16:25"); await c10(); ok(META.wa.length === 0 && J_("b1", "m4").waRn === 1, "si lo «corrige» por otro número que tampoco sirve, no se intenta de balde");
AHORA = a("17:00"); hoyMano({ time: "18:00", tel: "123" }); AHORA = a("17:25"); await c10();
ok(J_("b1", "m2").waE === "tel" && doc("biz/b1").waPreN === a("17:55"), "mismo día: a las 5:25 no sale por el número (cita de las 6:00)");
put("biz/b1/jobs/m2", { ...J_("b1", "m2"), tel: "8888-0012" });
META.wa = []; AHORA = a("17:35"); await c10(); igual(META.wa.length, 0, "si la app no avisa, no se entera hasta las 5:55 (y ya no daría tiempo)");
put("biz/b1", { ...doc("biz/b1"), waManAt: new Date(a("17:36")) });
AHORA = a("17:45"); await c10();
ok(para().join() === "50688880012" && J_("b1", "m2").waPd === HOY + " 18:00" && J_("b1", "m2").waE === "", "con el aviso de la app (corrigió el número): a las 5:45 sale el de hoy");

titulo("Con el ajuste: una cita a mano con el WhatsApp del propio negocio (número de relleno) no recibe nada");
// revisión del 9 dic: muchos dueños ponen su propio número en las citas que agendan; salía a 50661506610 y gastaba cupo
mundo({ mano: true, antes: 30 });
mano("b1", "r1", { date: MAN, time: "17:30", tel: "6150-6610" });     // el WhatsApp del negocio (biz.wa = 61506610), con guion
mano("b1", "r2", { date: MAN, time: "18:00", tel: "+506 6150 6610" }); // el mismo, con el 506
mano("b1", "r3", { date: HOY, time: "17:40", tel: "61506610" });       // a mano, para hoy
cita("b1", "r4", { date: MAN, time: "18:30", tel: "61506610", at: HACE, waC: HACE }); // reservada en la página con ese número: como antes
AHORA = a("16:05"); await c10();
ok(!META.wa.some((x) => x.to === "50661506610" && /\.r[12]\./.test(JSON.stringify(x))) && ["r1", "r2"].every((k) => !marcas(J_("b1", k)).length), "el del día antes: no le sale a la cita a mano con el número del negocio (escrito como sea) y no queda marca");
igual(usados("b1"), 4, "no gasta cupo por esas (salen w1, m1, m5 y la de la página r4)");
ok(J_("b1", "r4").waRd === MAN, "una reserva de la página con ese número sigue como antes (sale)");
META.wa = []; AHORA = a("17:05"); await c10();
ok(!META.wa.some((x) => x.to === "50661506610") && !marcas(J_("b1", "r3")).length, "el del mismo día: tampoco le sale a la de hoy con el número del negocio, ni marca");
AHORA = a("17:05"); hoyMano({ tel: "61506610", time: "17:40" }); await c10();
ok(META.wa.length === 0 && !marcas(J_("b1", "m2")).length && usados("b1") === 0, "(solo esa cita en el día: nada, ni gasta)");
limpio(); negocio("b1", { waAuto: { on: true, mano: true }, wa: "" }); mano("b1", "s1", { date: MAN, time: "09:00", tel: "88880031" }); AHORA = a("16:05"); await c10();
igual(para(), ["50688880031"], "un negocio sin WhatsApp propio guardado: las de a mano salen normal");

/* ======================  LA CONFIRMACIÓN AL RESERVAR: NUNCA A MANO  ====================== */
titulo("La confirmación al reservar («Recibimos tu reserva») nunca sale para las citas a mano");
mundo({ mano: true }); AHORA = HACE + 60e3;
let r = await post("/push", { ev: "new", biz: "b1", job: "m1" }); let j = await r.json();
ok(j.ok === false && META.wa.length === 0 && !marcas(J_("b1", "m1")).length, "/push de una cita a mano (aunque el ajuste esté encendido): ni aviso ni WhatsApp");
put("biz/b1/jobs/w9", { ...J_("b1", "w1"), at: AHORA, waC: null, date: MAN });
r = await post("/push", { ev: "new", biz: "b1", job: "w9" }); j = await r.json();
ok(j.w === 1 && META.wa.length === 1 && META.wa[0].template.name === "reserva_recibida", "una reserva de la página con el ajuste encendido: la confirmación sale igual que siempre");

/* ======================  BOTONES  ====================== */
titulo("Los botones «Confirmo» y «No puedo ir» funcionan igual en una cita a mano");
const ENVM = { ...ENVC, RESEND_KEY: "re" };
const metaE = async (cuerpo) => post("/wa/meta", cuerpo, ENVM, { "x-hub-signature-256": await firma(cuerpo) });
const entra = (m) => JSON.stringify({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: "111222" }, messages: [m] } }] }] });
const btn = (from, id, payload, text) => ({ from, id, type: "button", button: { payload, text } });
mundo({ mano: true }, {}); put("biz/b1", { ...doc("biz/b1"), mailTo: "dueno@prueba.com" }); AHORA = a("16:05"); await c10();
META.wa = []; META.push = []; AHORA = a("16:30");
await metaE(entra(btn("50688880011", "wamid.X1", "ok.b1.m1.202612040900", "Confirmo")));
igual([J_("b1", "m1").waA, J_("b1", "m1").waAd], ["si", MAN + " 09:00"], "«Confirmo»: queda anotado en la cita a mano");
igual((META.push[0] || {}).title, "✅ Ana confirmó que llega", "al dueño le llega el aviso");
igual(((META.wa[0] || {}).text || {}).body, "¡Listo, Ana! ✅ Ya le avisamos a *SuSalud* que vas a llegar mañana viernes 4 de diciembre a las 9:00 am. ¡Te esperamos!", "y al cliente se le contesta");
META.wa = []; AHORA = a("16:31");
await metaE(entra(btn("50688880011", "wamid.X2", "no.b1.m1.202612040900", "No puedo ir")));
ok(J_("b1", "m1").waA === "no" && /escríbeles: https:\/\/wa\.me\/50661506610$/.test(((META.wa[0] || {}).text || {}).body || ""), "«No puedo ir»: queda anotado y, como no la reservó en la página (no tiene link para cambiarla), se le da el WhatsApp del negocio");
META.wa = []; AHORA = a("16:32");
await metaE(entra(btn("50688889999", "wamid.X3", "ok.b1.m1.202612040900", "Confirmo")));
igual(J_("b1", "m1").waA, "no", "un toque desde OTRO número con el botón de esa cita no cambia nada (se valida el número de la cita)");

/* ======================  LLAMADAS  ====================== */
titulo("Llamadas: muchas citas a mano caben en el límite de Cloudflare");
limpio(); negocio("b1", { waAuto: { on: true, mano: true } });
for (let i = 0; i < 14; i++) mano("b1", "x" + i, { date: MAN, time: String(8 + Math.floor(i / 2)).padStart(2, "0") + (i % 2 ? ":30" : ":00"), tel: "888800" + String(30 + i) });
AHORA = a("16:05"); META.max = 50; let ll = await c10(); const n1 = META.wa.length;
AHORA = a("16:15"); ll = Math.max(ll, await c10()); META.max = 0;
ok(n1 >= 8 && META.wa.length === 14 && ll <= 50 && doc("biz/b1").waDay.startsWith(MAN + "|"), `14 citas a mano: ${n1} en la primera corrida y el resto en la siguiente, sin pasarse de 50 llamadas (${ll})`);

console.log("\n" + (mal ? `❌ ${mal} de ${n} revisiones fallaron` : `✅ ${n} revisiones pasaron`));
process.exit(mal ? 1 : 0);
