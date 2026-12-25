#!/usr/bin/env node
// Citaly · staging local aislado (G2 en local). Toma la salida pública ya generada (dist/) y arma una copia
// que solo habla con servicios locales: emuladores de Firebase (proyecto demo-*), un backend simulado y nada más.
// No despliega, no usa cuentas y no hace llamadas de red.
//
//   node tools/staging/armar.mjs --dist dist --salida /tmp/citaly-staging [--firebase node_modules/firebase]
//
// Falla (código 2) si: hay credenciales de producción en el entorno, el proyecto no es demo-*, falta el SDK local,
// o la salida conserva algún identificador de producción (fuera del SDK copiado).
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const AQUI = path.dirname(url.fileURLToPath(import.meta.url));
const arg = (k, def) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : def; };
const DIST = path.resolve(arg("--dist", "dist"));
const SAL = path.resolve(arg("--salida", "/tmp/citaly-staging"));
const FB = path.resolve(arg("--firebase", "node_modules/firebase"));
const PROYECTO = arg("--proyecto", "demo-citaly-staging");
const BACK = arg("--backend", "http://127.0.0.1:8788");
const SITIO = arg("--sitio", "http://127.0.0.1:8787");
const SDK = "10.12.2";

export const CREDENCIALES = ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "CF_API_TOKEN", "CF_API_KEY", "GOOGLE_APPLICATION_CREDENTIALS",
  "FIREBASE_TOKEN", "RESEND_API_KEY", "POLAR_ACCESS_TOKEN", "POLAR_WEBHOOK_SECRET", "WHATSAPP_TOKEN", "WA_TOKEN", "META_ACCESS_TOKEN",
  "ANTHROPIC_API_KEY", "GITHUB_TOKEN", "GH_TOKEN"];
// Identificadores que no pueden quedar en la salida de staging (fuera de staging-local/firebasejs, que trae los suyos por defecto
// y queda neutralizado por la guardia y los emuladores). Se suman los valores reales que se lean de cfg.js.
export const PROHIBIDOS = ["workers.dev", "buy.polar.sh", "polar.sh/", "connect.facebook.net", "graph.facebook.com", "api.resend.com",
  "firestore.googleapis.com", "identitytoolkit.googleapis.com", "securetoken.googleapis.com", "fcm.googleapis.com",
  "fcmregistrations.googleapis.com", "firebaseinstallations.googleapis.com", "gstatic.com/firebasejs", "graph.instagram.com",
  "api.anthropic.com", "firebaseapp.com", "firebasestorage.app"];
// Enlaces que el usuario podría tocar (no son conexiones automáticas): se cuentan; la guardia bloquea el clic.
export const ENLACES = ["wa.me/", "api.whatsapp.com", "facebook.com/", "instagram.com/", "tiktok.com/", "m.me/"];

function falla(m) { console.error("STAGING_NO: " + m); process.exit(2); }
const TEXTO = /\.(html|js|json|xml|txt|css|webmanifest)$/i;
function* archivos(dir, base = dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* archivos(p, base); else yield path.relative(base, p).split(path.sep).join("/");
  }
}
export function revisar(dir, extra = []) {
  const lista = PROHIBIDOS.concat(extra.filter(Boolean)), hallazgos = [], enlaces = {};
  for (const rel of archivos(dir)) {
    if (!TEXTO.test(rel) || rel.startsWith("staging-local/firebasejs/")) continue;
    const t = fs.readFileSync(path.join(dir, rel), "utf8");
    for (const s of lista) if (t.includes(s)) hallazgos.push({ archivo: rel, cadena: s.length > 24 ? s.slice(0, 6) + "…" : s });
    for (const s of ENLACES) { const n = t.split(s).length - 1; if (n) enlaces[s] = (enlaces[s] || 0) + n; }
  }
  return { hallazgos, enlaces };
}

function principal() {
  const presentes = CREDENCIALES.filter((k) => process.env[k]);
  if (presentes.length) falla("hay credenciales de producción en el entorno: " + presentes.join(", ") + ". Ábrelo en una terminal sin ellas.");
  if (!/^demo-[a-z0-9-]+$/.test(PROYECTO)) falla("el proyecto de Firebase de staging debe empezar con demo- (los emuladores no contactan Google)");
  for (const u of [BACK, SITIO]) { const h = new URL(u).hostname; if (h !== "127.0.0.1" && h !== "localhost") falla("solo direcciones locales: " + u); }
  if (!fs.existsSync(path.join(DIST, "cfg.js"))) falla("no hay " + DIST + "/cfg.js: genera antes con tools/publicar/generar.mjs");
  const sdk = ["app", "auth", "firestore", "messaging"].map((x) => path.join(FB, `firebase-${x}-compat.js`));
  if (sdk.some((p) => !fs.existsSync(p))) falla("falta el SDK de Firebase " + SDK + " local (npm i firebase@" + SDK + ")");
  const vFB = JSON.parse(fs.readFileSync(path.join(FB, "package.json"), "utf8")).version;
  if (vFB !== SDK) falla("el SDK local es " + vFB + " y las páginas usan " + SDK);
  if (path.resolve(SAL) === path.resolve(DIST) || SAL.startsWith(DIST + path.sep)) falla("la salida no puede estar dentro de dist/");

  // Valores reales que no deben sobrevivir (se leen, no se escriben en ningún informe)
  const cfg0 = fs.readFileSync(path.join(DIST, "cfg.js"), "utf8");
  const reales = ["apiKey", "projectId", "authDomain", "appId", "messagingSenderId"].map((k) => (cfg0.match(new RegExp(k + ':\\s*"([^"]+)"')) || [])[1]);

  fs.rmSync(SAL, { recursive: true, force: true });
  fs.cpSync(DIST, SAL, { recursive: true });
  const L = path.join(SAL, "staging-local");
  fs.mkdirSync(path.join(L, "firebasejs", SDK), { recursive: true });
  for (const p of sdk) fs.copyFileSync(p, path.join(L, "firebasejs", SDK, path.basename(p)));
  for (const f of ["guardia.js", "stub-fbevents.js"]) fs.copyFileSync(path.join(AQUI, "local", f), path.join(L, f));
  fs.writeFileSync(path.join(L, "polar.html"), '<!doctype html><meta charset="utf-8"><title>Pago simulado</title><meta name="robots" content="noindex"><h1>Pago simulado (staging)</h1><p>No se cobró nada. Este enlace reemplaza a Polar en el entorno de pruebas.</p>');

  const cfgStaging = `fb: { apiKey: "staging-sin-clave", authDomain: "127.0.0.1", projectId: "${PROYECTO}", storageBucket: "${PROYECTO}.local", messagingSenderId: "0", appId: "1:0:web:staging" }`;
  let cambios = 0;
  const rep = (t, a, b) => { const n = t.split(a).length - 1; cambios += n; return n ? t.split(a).join(b) : t; };
  for (const rel of archivos(SAL)) {
    if (!/\.(html|js|json)$/i.test(rel) || rel.startsWith("staging-local/")) continue;
    const p = path.join(SAL, rel);
    let t = fs.readFileSync(p, "utf8"); const t0 = t;
    if (rel === "cfg.js") {
      t = t.replace(/fb:\s*\{[^}]*\}/, cfgStaging);
      t = t.replace(/site:\s*"https:\/\/citalyapp\.com"/, `site: "${SITIO}"`);
    }
    t = t.replace(/https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.workers\.dev/gi, BACK);
    t = rep(t, "https://buy.polar.sh/", "/staging-local/polar#");
    t = rep(t, "https://www.gstatic.com/firebasejs/", "/staging-local/firebasejs/");
    t = t.replace(/https:\/\/connect\.facebook\.net\/[a-zA-Z_]+\/fbevents\.js/g, "/staging-local/stub-fbevents.js");
    t = rep(t, "https://firestore.googleapis.com", "http://127.0.0.1:8080");
    if (/\.html$/i.test(rel) && !t.includes("/staging-local/guardia.js")) {
      const tag = '<script src="/staging-local/guardia.js"></script>';
      t = /<head[^>]*>/i.test(t) ? t.replace(/<head[^>]*>/i, (m) => m + tag) : tag + t;
    }
    if (t !== t0) { fs.writeFileSync(p, t); cambios++; }
  }
  const cab0 = fs.existsSync(path.join(SAL, "_headers")) ? fs.readFileSync(path.join(SAL, "_headers"), "utf8") : "";
  const csp = ["default-src 'self'", "script-src 'self' 'unsafe-inline' 'unsafe-eval'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
    "font-src 'self' data:", "connect-src 'self' http://127.0.0.1:8080 http://127.0.0.1:9099 http://127.0.0.1:8788 ws://127.0.0.1:8080",
    "frame-src 'none'", "form-action 'self'", "worker-src 'self'", "manifest-src 'self'", "base-uri 'self'", "object-src 'none'"].join("; ");
  fs.writeFileSync(path.join(SAL, "_headers"), `/*\n  Content-Security-Policy: ${csp}\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: no-store\n  X-Citaly-Entorno: staging-local\n\n` + cab0);
  fs.writeFileSync(path.join(SAL, "robots.txt"), "User-agent: *\nDisallow: /\n");

  const { hallazgos, enlaces } = revisar(SAL, reales);
  const informe = { proyecto: PROYECTO, backend: BACK, sitio: SITIO, reemplazos: cambios, prohibidos: hallazgos.length, enlacesBloqueadosPorGuardia: enlaces };
  fs.writeFileSync(path.join(L, "armado.json"), JSON.stringify(informe, null, 1));
  if (hallazgos.length) { console.error(JSON.stringify(hallazgos.slice(0, 20), null, 1)); falla(hallazgos.length + " identificadores de producción en la salida de staging"); }
  console.log(JSON.stringify(informe));
}
if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) principal();
