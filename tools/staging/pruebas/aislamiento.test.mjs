// Pruebas del aislamiento del staging (sin red y sin servidores): node --test tools/staging/pruebas/aislamiento.test.mjs
// Necesita dist/ ya generado y el SDK de Firebase 10.12.2 local: CITALY_FIREBASE_SDK=<ruta a node_modules/firebase>.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import url from "node:url";
import { spawnSync } from "node:child_process";
import { revisar } from "../armar.mjs";

const AQUI = path.dirname(url.fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, "..", "..", "..");
const DIST = path.join(RAIZ, "dist");
const SDK = process.env.CITALY_FIREBASE_SDK || path.join(RAIZ, "node_modules", "firebase");
const ARMAR = path.join(AQUI, "..", "armar.mjs");
const SIN = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/TOKEN|API_KEY|CREDENTIALS|SECRET|ACCOUNT_ID/i.test(k)));
const corre = (extraEnv, ...args) => spawnSync(process.execPath, [ARMAR, "--dist", DIST, "--firebase", SDK, ...args], { env: { ...SIN, ...extraEnv }, encoding: "utf8" });
const SAL = fs.mkdtempSync(path.join(os.tmpdir(), "citaly-stg-")) + "/salida";
let armado;
test.before(() => { const r = corre({}, "--salida", SAL); assert.equal(r.status, 0, r.stderr); armado = JSON.parse(r.stdout.trim()); });

test("se niega con credenciales de producción en el entorno", () => {
  for (const k of ["CLOUDFLARE_API_TOKEN", "GOOGLE_APPLICATION_CREDENTIALS", "RESEND_API_KEY", "POLAR_ACCESS_TOKEN", "WHATSAPP_TOKEN", "META_ACCESS_TOKEN"]) {
    const r = corre({ [k]: "valor-ficticio" }, "--salida", SAL + "-x");
    assert.equal(r.status, 2, k); assert.match(r.stderr, new RegExp(k)); assert.ok(!fs.existsSync(SAL + "-x"), "no escribe nada");
  }
});
test("se niega con un proyecto de Firebase que no es demo-", () => {
  const r = corre({}, "--salida", SAL + "-y", "--proyecto", "citaly-real"); assert.equal(r.status, 2); assert.ok(!fs.existsSync(SAL + "-y"));
});
test("se niega con un backend o sitio que no es local", () => {
  for (const a of [["--backend", "https://ejemplo.workers.dev"], ["--sitio", "https://citalyapp.com"]]) { const r = corre({}, "--salida", SAL + "-z", ...a); assert.equal(r.status, 2); }
});
test("control negativo: la salida de producción sí trae identificadores de producción", () => {
  const { hallazgos } = revisar(DIST); assert.ok(hallazgos.length > 0);
  const cad = new Set(hallazgos.map((h) => h.cadena));
  for (const s of ["workers.dev", "buy.polar.sh", "connect.facebook.net", "gstatic.com/firebasejs", "firestore.googleapis.com"]) assert.ok(cad.has(s), s);
});
test("la salida de staging no trae ninguno (fuera del SDK copiado)", () => {
  assert.equal(armado.prohibidos, 0); assert.equal(revisar(SAL).hallazgos.length, 0);
  const cfg = fs.readFileSync(path.join(SAL, "cfg.js"), "utf8"), cfg0 = fs.readFileSync(path.join(DIST, "cfg.js"), "utf8");
  assert.match(cfg, /projectId: "demo-citaly-staging"/);
  for (const k of ["apiKey", "projectId", "appId"]) { const v = cfg0.match(new RegExp(k + ':\\s*"([^"]+)"'))[1]; assert.ok(!cfg.includes(v), k); }
});
test("el asistente de staging no carga Meta ni simula una vinculación exitosa", () => {
  const ruta = "app/asistente.js", externo = "https://connect.facebook.net/es_LA/sdk.js";
  const real = fs.readFileSync(path.join(DIST, ruta), "utf8"), local = fs.readFileSync(path.join(SAL, ruta), "utf8");
  assert.ok(real.includes(externo));
  assert.ok(!local.includes("connect.facebook.net"));
  assert.ok(local.includes('x.src="/staging-local/meta-inactivo.js"'));
  const ventana = {};
  vm.runInNewContext(fs.readFileSync(path.join(SAL, "staging-local/meta-inactivo.js"), "utf8"), {window: ventana});
  assert.equal(ventana.FB, undefined);
});
test("cada página HTML carga la guardia antes que cualquier otro script", () => {
  let n = 0;
  (function rec(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== "staging-local") rec(p); continue; }
    if (!p.endsWith(".html")) continue; n++;
    const t = fs.readFileSync(p, "utf8"), g = t.indexOf('<script src="/staging-local/guardia.js"></script>');
    assert.ok(g >= 0, p); assert.equal(t.search(/<script\b/i), g, p);
  } })(SAL);
  const total = fs.readdirSync(DIST, {recursive: true, withFileTypes: true})
    .filter(e => e.isFile() && e.name.endsWith(".html")).length;
  assert.ok(total > 0);
  assert.equal(n, total, "todas las páginas de dist/ revisadas");
});
test("cabeceras: CSP sin hosts externos, noindex y sin caché", () => {
  const h = fs.readFileSync(path.join(SAL, "_headers"), "utf8");
  const csp = h.match(/Content-Security-Policy: (.+)/)[1];
  assert.ok(!/https?:\/\/(?!127\.0\.0\.1)/.test(csp), csp); assert.match(csp, /frame-src 'self';/); assert.match(csp, /form-action 'self'/);
  assert.match(h, /X-Robots-Tag: noindex, nofollow/); assert.match(h, /Cache-Control: no-store/);
  assert.equal(fs.readFileSync(path.join(SAL, "robots.txt"), "utf8").trim().split("\n").pop(), "Disallow: /");
});

// La guardia en una ventana de mentira (vm): qué bloquea y qué deja pasar.
function ventana() {
  const llamadas = [], escuchas = {};
  const w = { location: { href: "http://127.0.0.1:8787/r/?n=x", host: "127.0.0.1:8787" }, console: { warn() {} }, URL,
    fetch: (u) => { llamadas.push(["fetch", String(u)]); return Promise.resolve("ok"); },
    XMLHttpRequest: function () {}, navigator: { sendBeacon: (u) => { llamadas.push(["beacon", u]); return true; } },
    WebSocket: function (u) { llamadas.push(["ws", u]); }, EventSource: function (u) { llamadas.push(["es", u]); },
    open: (u) => { llamadas.push(["open", u]); return {}; },
    document: { addEventListener: (t, f) => { escuchas[t] = f; } } };
  w.XMLHttpRequest.prototype.open = function (m, u) { llamadas.push(["xhr", u]); };
  w.window = w; vm.createContext(w);
  vm.runInContext(fs.readFileSync(path.join(AQUI, "..", "local", "guardia.js"), "utf8"), w);
  return { w, llamadas, escuchas };
}
test("guardia: bloquea red externa y deja pasar la local", async () => {
  const { w, llamadas } = ventana();
  const externos = ["https://firestore.googleapis.com/v1/x", "https://algo.workers.dev/ia", "https://api.resend.com/emails", "https://graph.facebook.com/v1",
    "https://buy.polar.sh/x", "https://api.whatsapp.com/send", "https://citalyapp.com/cfg.js"];
  for (const u of externos) await assert.rejects(w.fetch(u));
  assert.throws(() => new w.XMLHttpRequest().open("POST", "https://identitytoolkit.googleapis.com/v1"));
  assert.equal(w.navigator.sendBeacon("https://connect.facebook.net/tr", "x"), false);
  assert.throws(() => new w.WebSocket("wss://firestore.googleapis.com/x"));
  assert.equal(w.open("https://wa.me/50600000000?text=hola"), null);
  assert.equal(llamadas.length, 0, "ninguna llamada externa llegó a la red: " + JSON.stringify(llamadas));
  assert.equal(w.__BLOQUEADOS.length, externos.length + 4);
  assert.equal(await w.fetch("http://127.0.0.1:8788/ia"), "ok"); assert.equal(await w.fetch("/cfg.js"), "ok");
  new w.XMLHttpRequest().open("GET", "http://127.0.0.1:8080/x"); new w.WebSocket("ws://127.0.0.1:8080/x");
  assert.equal(llamadas.length, 4);
});
test("guardia: un clic en un enlace externo (WhatsApp, Polar, Meta) no navega", () => {
  const { w, escuchas } = ventana();
  for (const href of ["https://wa.me/50600000000", "https://api.whatsapp.com/send?phone=1", "https://www.facebook.com/x"]) {
    let prevenido = false; const a = { href, closest: () => a };
    escuchas.click({ target: a, preventDefault: () => { prevenido = true; }, stopImmediatePropagation() {} });
    assert.ok(prevenido, href);
  }
  let prev = false; const a = { href: "http://127.0.0.1:8787/app/", closest: () => a };
  escuchas.click({ target: a, preventDefault: () => { prev = true; }, stopImmediatePropagation() {} }); assert.equal(prev, false);
});
test("guardia: Firebase solo arranca con demo- y apuntando a los emuladores", () => {
  const { w } = ventana(); const usos = [];
  const app = { auth: () => ({ useEmulator: (u) => usos.push(["auth", u]) }), firestore: () => ({ useEmulator: (h, p) => usos.push(["fs", h, p]) }) };
  w.firebase = { initializeApp: () => app };   // así lo asigna el SDK compat
  assert.throws(() => w.firebase.initializeApp({ projectId: "citaly-real" }));
  assert.equal(usos.length, 0);
  w.firebase.initializeApp({ projectId: "demo-citaly-staging" });
  assert.deepEqual(usos, [["auth", "http://127.0.0.1:9099"], ["fs", "127.0.0.1", 8080]]);
});
