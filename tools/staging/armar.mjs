#!/usr/bin/env node
// Citaly · staging local aislado (G2 en local). Toma la salida pública ya generada (dist/) y arma una copia
// que solo habla con servicios locales: emuladores de Firebase (proyecto demo-*), un backend simulado y nada más.
// No despliega, no usa cuentas y no hace llamadas de red.
//
//   node tools/staging/armar.mjs --dist dist --salida /tmp/citaly-staging [--firebase node_modules/firebase] [--recursos <carpeta>]
//
// Falla (código 2) si: hay credenciales de producción en el entorno, el proyecto no es demo-*, falta el SDK local,
// la salida conserva algún identificador de producción (fuera del SDK copiado), o la carpeta de salida ya existe y no la
// creó esta herramienta (nunca borra una carpeta ajena).
//
// La salida lleva un SELLO (huella de todos sus archivos) en staging-local/armado.json: levantar.mjs solo sirve una salida
// cuyo sello coincide, así lo que se sirve es exactamente lo que se comprobó.
//
// --recursos: tipografías e imágenes externas (Google Fonts, Unsplash, miniaturas de YouTube, mapas) se bloquean en staging.
// Si se da una carpeta con copias, organizadas por clave (ver claveExterna), se sirven en local; las que falten quedan
// listadas en armado.json → externos.faltan, con su clave, para que alguien con red las baje.
import crypto from "node:crypto";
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
const RECURSOS = arg("--recursos", "");
export const MARCA = ".citaly-staging-salida"; // la deja armar.mjs en su salida: solo esa carpeta se puede reemplazar
// Hosts de recursos que se ven (tipografías e imágenes). Se sirven en local si hay copia; si no, la guardia y la CSP los bloquean.
export const RECURSOS_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com", "images.unsplash.com", "i.ytimg.com", "tile.openstreetmap.org"];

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

// Clave estable de un recurso externo: host/ruta, y si trae consulta (como el CSS de Google Fonts), un sufijo con su huella.
export function claveExterna(u) {
  const x = new URL(u);
  const limpio = (x.hostname + x.pathname).replace(/[^A-Za-z0-9._/-]/g, "_").replace(/\.\.+/g, ".");
  const q = x.search ? "__q" + crypto.createHash("sha256").update(x.search).digest("hex").slice(0, 12) : "";
  return (limpio.endsWith("/") ? limpio + "index" : limpio) + q;
}
const RE_EXT = new RegExp("https://(?:" + RECURSOS_HOSTS.map((h) => h.replace(/\./g, "\\.")).join("|") + ")[^\"'\\s)<>]*", "g");

// Huella de una carpeta: ruta y SHA-256 de cada archivo, en orden (sin armado.json, que la guarda).
export function selloDe(dir) {
  const h = crypto.createHash("sha256");
  for (const rel of [...archivos(dir)].sort()) {
    if (rel === "staging-local/armado.json") continue;
    h.update(rel + "\0" + crypto.createHash("sha256").update(fs.readFileSync(path.join(dir, rel))).digest("hex") + "\n");
  }
  return h.digest("hex");
}

// La salida solo se reemplaza si no existe, si está vacía o si la creó esta herramienta (tiene MARCA). Nunca una carpeta ajena.
export function salidaPermitida(sal, dist) {
  const r = path.resolve(sal);
  if (r.split(path.sep).filter(Boolean).length < 2) return "la salida tiene que ser una carpeta de al menos dos niveles: " + r;
  if (r === path.resolve(dist) || r.startsWith(path.resolve(dist) + path.sep)) return "la salida no puede estar dentro de dist/";
  if (path.resolve(dist).startsWith(r + path.sep)) return "la salida no puede contener a dist/";
  if (!fs.existsSync(r)) return null;
  if (!fs.statSync(r).isDirectory()) return "la salida existe y no es una carpeta: " + r;
  if (fs.readdirSync(r).length === 0 || fs.existsSync(path.join(r, MARCA))) return null;
  return "la carpeta de salida ya existe y no la creó armar.mjs (falta " + MARCA + "): no se borra. Elige otra o vacíala a mano: " + r;
}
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
  const noSal = salidaPermitida(SAL, DIST);
  if (noSal) falla(noSal);
  if (RECURSOS && !fs.existsSync(RECURSOS)) falla("no existe la carpeta de recursos: " + RECURSOS);

  // Valores reales que no deben sobrevivir (se leen, no se escriben en ningún informe)
  const cfg0 = fs.readFileSync(path.join(DIST, "cfg.js"), "utf8");
  const reales = ["apiKey", "projectId", "authDomain", "appId", "messagingSenderId"].map((k) => (cfg0.match(new RegExp(k + ':\\s*"([^"]+)"')) || [])[1]);

  fs.rmSync(SAL, { recursive: true, force: true }); // permitido arriba: no existe, está vacía o es una salida anterior de esta herramienta
  fs.cpSync(DIST, SAL, { recursive: true });
  fs.writeFileSync(path.join(SAL, MARCA), "Salida de tools/staging/armar.mjs. Se puede reemplazar con otra corrida.\n");
  const L = path.join(SAL, "staging-local");
  fs.mkdirSync(path.join(L, "firebasejs", SDK), { recursive: true });
  for (const p of sdk) fs.copyFileSync(p, path.join(L, "firebasejs", SDK, path.basename(p)));
  for (const f of ["guardia.js", "stub-fbevents.js"]) fs.copyFileSync(path.join(AQUI, "local", f), path.join(L, f));
  // La vinculación real queda deshabilitada. Sin FB.init, el asistente informa que no se pudo cargar Meta.
  fs.writeFileSync(path.join(L, "meta-inactivo.js"), "/* Vinculación de Meta deshabilitada en pruebas. */\n");
  fs.writeFileSync(path.join(L, "polar.html"), '<!doctype html><meta charset="utf-8"><title>Pago simulado</title><meta name="robots" content="noindex"><h1>Pago simulado (staging)</h1><p>No se cobró nada. Este enlace reemplaza a Polar en el entorno de pruebas.</p>');

  const cfgStaging = `fb: { apiKey: "staging-sin-clave", authDomain: "127.0.0.1", projectId: "${PROYECTO}", storageBucket: "${PROYECTO}.local", messagingSenderId: "0", appId: "1:0:web:staging" }`;
  let cambios = 0;
  // Recursos externos: con copia local se sirven desde /staging-local/ext/<clave>; sin copia quedan como están (bloqueados).
  const ext = { total: 0, locales: 0, faltan: {} };
  const copiar = (clave) => {
    const o = path.join(RECURSOS, clave), d = path.join(L, "ext", clave);
    if (!RECURSOS || !fs.existsSync(o) || !path.resolve(o).startsWith(path.resolve(RECURSOS) + path.sep)) return false;
    fs.mkdirSync(path.dirname(d), { recursive: true });
    let b = fs.readFileSync(o);
    if (/\.css$|__q/.test(clave)) b = Buffer.from(String(b).replace(RE_EXT, (u) => externo(u))); // el CSS de Google Fonts nombra sus archivos
    fs.writeFileSync(d, b); return true;
  };
  function externo(u) {
    ext.total++;
    const clave = claveExterna(u);
    if (copiar(clave)) { ext.locales++; return "/staging-local/ext/" + clave; }
    ext.faltan[u] = clave; return u;
  }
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
    if (rel === "app/asistente.js") t = rep(t, "https://connect.facebook.net/es_LA/sdk.js", "/staging-local/meta-inactivo.js");
    t = rep(t, "https://firestore.googleapis.com", "http://127.0.0.1:8080");
    t = t.replace(RE_EXT, (u) => externo(u));
    if (/\.html$/i.test(rel) && !t.includes("/staging-local/guardia.js")) {
      const tag = '<script src="/staging-local/guardia.js"></script>';
      t = /<head[^>]*>/i.test(t) ? t.replace(/<head[^>]*>/i, (m) => m + tag) : tag + t;
    }
    if (t !== t0) { fs.writeFileSync(p, t); cambios++; }
  }
  const cab0 = fs.existsSync(path.join(SAL, "_headers")) ? fs.readFileSync(path.join(SAL, "_headers"), "utf8") : "";
  const csp = ["default-src 'self'", "script-src 'self' 'unsafe-inline' 'unsafe-eval'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
    "font-src 'self' data:", "connect-src 'self' http://127.0.0.1:8080 http://127.0.0.1:9099 http://127.0.0.1:8788 ws://127.0.0.1:8080",
    "frame-src 'self'", "form-action 'self'", "worker-src 'self'", "manifest-src 'self'", "base-uri 'self'", "object-src 'none'"].join("; ");
  fs.writeFileSync(path.join(SAL, "_headers"), `/*\n  Content-Security-Policy: ${csp}\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: no-store\n  X-Citaly-Entorno: staging-local\n\n` + cab0);
  fs.writeFileSync(path.join(SAL, "robots.txt"), "User-agent: *\nDisallow: /\n");

  const { hallazgos, enlaces } = revisar(SAL, reales);
  const nf = Object.keys(ext.faltan).length;
  const informe = { proyecto: PROYECTO, backend: BACK, sitio: SITIO, reemplazos: cambios, prohibidos: hallazgos.length, enlacesBloqueadosPorGuardia: enlaces,
    externos: { apariciones: ext.total, servidasEnLocal: ext.locales, distintosSinCopia: nf, faltan: ext.faltan } };
  informe.sello = selloDe(SAL);
  fs.writeFileSync(path.join(L, "armado.json"), JSON.stringify(informe, null, 1));
  if (hallazgos.length) { console.error(JSON.stringify(hallazgos.slice(0, 20), null, 1)); falla(hallazgos.length + " identificadores de producción en la salida de staging"); }
  const { faltan, ...resumen } = informe.externos;
  console.log(JSON.stringify({ ...informe, externos: resumen }));
}
if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) principal();
