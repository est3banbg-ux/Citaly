#!/usr/bin/env node
// Pruebas contra el staging local YA levantado (levantar.mjs): rutas públicas, PWA, navegación interna por HTTP a través de
// Wrangler, reservas y sesión simulada con los emuladores (SDK oficial de Firebase, reglas reales del repo), backend simulado.
//   CITALY_FIREBASE_SDK=<node_modules/firebase> node tools/staging/pruebas/vivo.mjs [--salida /tmp/citaly-staging] [--json resultado.json]
// Datos 100 % ficticios. Nada sale de la máquina: todo va a 127.0.0.1.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SAL = path.resolve(arg("--salida", "/tmp/citaly-staging"));
const SITIO = "http://127.0.0.1:8787", FS = "http://127.0.0.1:8080", AUTH = "http://127.0.0.1:9099", BACK = "http://127.0.0.1:8788";
const PROY = "demo-citaly-staging";
const SDK = process.env.CITALY_FIREBASE_SDK; if (!SDK) { console.error("falta CITALY_FIREBASE_SDK"); process.exit(2); }
const req = createRequire(path.join(SDK, "package.json"));
const { initializeApp, deleteApp } = await import(req.resolve("firebase/app"));
const F = await import(req.resolve("firebase/firestore"));
const A = await import(req.resolve("firebase/auth"));
F.setLogLevel("silent");

const R = { bien: 0, mal: 0, fallos: [], grupos: {} };
function ok(grupo, nombre, cond, det = "") { R.grupos[grupo] = R.grupos[grupo] || { bien: 0, mal: 0 }; if (cond) { R.bien++; R.grupos[grupo].bien++; } else { R.mal++; R.grupos[grupo].mal++; R.fallos.push(seud(grupo + " · " + nombre + (det ? " · " + det : ""))); } }
// Nombres de negocios reales: en los informes se cambian por «negocio-N» (regla SEC-03 de seudónimos).
const SLUGS = JSON.parse(fs.readFileSync(new URL("../../seo-slugs.json", import.meta.url), "utf8"));
const seud = (t) => String(t).replace(/\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])(?=\/|$|\s|\))/g, (m, s) => SLUGS.includes(s) ? "/negocio-" + SLUGS.indexOf(s) : m);
const get = (u, o = {}) => fetch(SITIO + u, { redirect: "manual", ...o });

// ---------- 1. Rutas públicas e internas ----------
const sitio = async () => {
  const slugs = SLUGS;
  const casos = [["/", 200], ["/app/", 200], ["/app/manifest.json", 200], ["/app/sw.js", 200], ["/.well-known/assetlinks.json", 200], ["/cfg.js", 200],
    ["/descargar/", 200], ["/blog/", 200], ["/para/", 200], ["/herramientas/", 200], ["/r/", 200], ["/w/", 200], ["/admin/", 200], ["/robots.txt", 200], ["/sitemap.xml", 200],
    ["/privacidad", 200], ["/terminos", 200], ["/staging-local/guardia.js", 200], ["/staging-local/polar", 200]];
  for (const s of slugs.slice(0, 5)) casos.push(["/" + s + "/", 200], ["/" + s + "/reservar", 200]);
  for (const [u, c] of casos) { const r = await get(u); ok("rutas", u, r.status === c, "status " + r.status); }
  for (const u of ["/CLAUDE.md", "/firestore.rules", "/wrangler.toml", "/tools/staging/armar.mjs", "/tools/publicar/config.json", "/.github/workflows/apk.yml", "/webhook/worker.js", "/docs/", "/README.md", "/_headers"]) {
    const r = await get(u); ok("internos", u, r.status === 404, "status " + r.status);
  }
  const r = await get("/negocio-que-no-existe-staging/reservar"), t = await r.text();
  ok("rutas", "negocio sin carpeta → 404 con el enrutador", r.status === 404 && t.includes('"/r/?n="'), "status " + r.status);
  for (const u of ["/", "/app/", "/r/", "/" + slugs[0] + "/"]) {
    const h = (await get(u)).headers;
    ok("cabeceras", "CSP " + u, /connect-src 'self' http:\/\/127\.0\.0\.1/.test(h.get("content-security-policy") || ""));
    ok("cabeceras", "noindex " + u, /noindex/.test(h.get("x-robots-tag") || ""));
    ok("cabeceras", "marca staging " + u, h.get("x-citaly-entorno") === "staging-local");
  }
  const cfg = await (await get("/cfg.js")).text();
  ok("config", "cfg.js servido apunta a demo-", cfg.includes(`projectId: "${PROY}"`) && !/workers\.dev|buy\.polar\.sh/.test(cfg));
  for (const u of ["/r/", "/w/", "/app/", "/admin/nuevo/"]) {
    const t2 = await (await get(u)).text();
    ok("config", "guardia primero en " + u, t2.indexOf("/staging-local/guardia.js") > -1 && t2.indexOf("<script") === t2.indexOf('<script src="/staging-local/guardia.js"'));
    ok("config", "SDK local en " + u, !t2.includes("gstatic.com/firebasejs") && (u === "/w/" || u === "/r/" || t2.includes("/staging-local/firebasejs/10.12.2/")));
  }
};

// ---------- 2. PWA ----------
const pwa = async () => {
  const r = await get("/app/manifest.json"), m = await r.json();
  ok("pwa", "manifest JSON", /json/.test(r.headers.get("content-type") || ""), r.headers.get("content-type"));
  ok("pwa", "id, start_url, scope y display", m.id && m.start_url && m.scope && /standalone|fullscreen|minimal-ui/.test(m.display || ""), JSON.stringify({ id: m.id, s: m.start_url, sc: m.scope, d: m.display }));
  for (const i of m.icons || []) { const u = new URL(i.src, SITIO + "/app/manifest.json").pathname; const ri = await get(u); ok("pwa", "icono " + u, ri.status === 200 && /image/.test(ri.headers.get("content-type") || ""), ri.status + " " + ri.headers.get("content-type")); }
  ok("pwa", "al menos un ícono de 512", (m.icons || []).some((i) => /512/.test(i.sizes || "")));
  const sw = await get("/app/sw.js"), swt = await sw.text();
  ok("pwa", "sw.js como JavaScript", /javascript/.test(sw.headers.get("content-type") || ""), sw.headers.get("content-type"));
  ok("pwa", "sw.js sin backend de producción", !/workers\.dev/.test(swt));
  const al = await get("/.well-known/assetlinks.json"); ok("pwa", "assetlinks JSON", /json/.test(al.headers.get("content-type") || "") && Array.isArray(await al.json()));
  const app = await (await get("/app/")).text(); ok("pwa", "la app enlaza su manifest", /rel="manifest"[^>]*href="[^"]*manifest\.json"|href="[^"]*manifest\.json"[^>]*rel="manifest"/.test(app));
};

// ---------- 3. Navegación interna (todos los enlaces y recursos internos de todas las páginas) ----------
const navegacion = async () => {
  const paginas = []; (function rec(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== "staging-local") rec(p); } else if (p.endsWith(".html")) paginas.push(p); } })(SAL);
  const destinos = new Map();
  for (const p of paginas) {
    let rel = "/" + path.relative(SAL, p).split(path.sep).join("/"); rel = rel.replace(/index\.html$/, "").replace(/\.html$/, "");
    const t = fs.readFileSync(p, "utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (m) => /\ssrc=/.test(m.slice(0, 200)) ? m.slice(0, m.indexOf(">") + 1) : "");
    for (const m of t.matchAll(/\s(?:href|src)="([^"#]+)/g)) {
      const v = m[1]; if (/^(https?:|mailto:|tel:|data:|javascript:|whatsapp:|sms:|\{|\$)/i.test(v) || v.includes("'+") || v.includes("+'")) continue;
      let u; try { u = new URL(v, SITIO + rel); } catch { continue; }
      if (u.origin !== SITIO) continue; if (!destinos.has(u.pathname)) destinos.set(u.pathname, rel);
    }
  }
  let rotos = 0, router = 0, n = 0;
  for (const [u, desde] of destinos) {
    n++; let r = await get(u), saltos = 0;
    while ([301, 302, 307, 308].includes(r.status) && saltos++ < 3) r = await get(new URL(r.headers.get("location"), SITIO + u).pathname);
    if (r.status === 200) continue;
    if (r.status === 404 && /^\/[a-z0-9][a-z0-9-]{1,38}[a-z0-9]\/?(reservar\/?)?$/.test(u)) { router++; continue; } // la resuelve 404.html → /w/ o /r/
    rotos++; if (rotos <= 15) R.fallos.push(seud("navegacion · " + u + " (desde " + desde + ") → " + r.status));
  }
  R.navegacion = { paginas: paginas.length, destinos: n, porEnrutador: router, rotos };
  ok("navegacion", "enlaces y recursos internos sin rotos", rotos === 0, rotos + " rotos de " + n); R.mal -= rotos === 0 ? 0 : 0;
};

// ---------- 4. Reservas y sesión simulada con los emuladores ----------
const enc = (v) => v === null ? { nullValue: null } : v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === "boolean" ? { booleanValue: v }
  : typeof v === "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : typeof v === "string" ? { stringValue: v }
  : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
const siembra = (ruta, datos) => fetch(`${FS}/v1/projects/${PROY}/databases/(default)/documents/${ruta}`, { method: "PATCH", headers: { authorization: "Bearer owner", "content-type": "application/json" }, body: JSON.stringify({ fields: enc(datos).mapValue.fields }) }).then((r) => { if (!r.ok) throw new Error("siembra " + ruta + " " + r.status); });
const limpia = () => fetch(`${FS}/emulator/v1/projects/${PROY}/databases/(default)/documents`, { method: "DELETE" });

const reservas = async () => {
  await limpia();
  await fetch(`${AUTH}/emulator/v1/projects/${PROY}/accounts`, { method: "DELETE" });
  // Dueño ficticio en el emulador de Auth (correo de ejemplo reservado, nunca real)
  const alta = await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=staging`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "duena.ficticia@example.com", password: "clave-ficticia-123", returnSecureToken: true }) })).json();
  const BID = alta.localId; ok("sesion", "alta del dueño ficticio en el emulador de Auth", !!BID);
  // Mañana en Costa Rica, también entre medianoche UTC y las 6 UTC.
  const dia = new Date(Date.now() + 86400000 - 6 * 3600000).toISOString().slice(0, 10);
  const fin = (hora) => Date.parse(dia + "T" + hora + ":00-06:00") + 60 * 60000;
  await siembra(`subs/${BID}`, { status: "active", until: new Date(Date.now() + 30 * 86400000), plan: "turbo" });
  await siembra(`est/${BID}`, { status: "active", until: new Date(Date.now() + 30 * 86400000) });
  await siembra(`biz/${BID}`, { name: "Negocio Ficticio Staging", slug: "negocio-ficticio-staging", lanes: 1 });
  await siembra(`pub/negocio-ficticio-staging`, { biz: BID, name: "Negocio Ficticio Staging", wa: "50600000000", svcs: [{ n: "Lavado ficticio", p: 5000, d: 60 }], hours: [] });
  const app = initializeApp({ projectId: PROY, apiKey: "staging-sin-clave" }, "cliente"); const db = F.getFirestore(app); F.connectFirestoreEmulator(db, "127.0.0.1", 8080);
  // Lo que hace la página de reservas al cargar: pub → est (sin sesión)
  const pub = await F.getDoc(F.doc(db, "pub/negocio-ficticio-staging")); ok("reservas", "lee la página pública del negocio", pub.exists() && pub.data().biz === BID);
  const est = await F.getDoc(F.doc(db, `est/${BID}`)); ok("reservas", "lee si el negocio está al día", est.exists());
  // La cita, igual que r/index.html (mk(true)): jobs + slots + holds + mine en un solo lote
  const cita = (id, tel, tk, hora, bid = BID, exceso = 0) => { const at = Date.now(), b = F.writeBatch(db);
    b.set(F.doc(db, `biz/${bid}/jobs/${id}`), { id, cli: "Cliente A", tel, items: ["Lavado ficticio"], lines: [{ n: "Lavado ficticio", p: 5000 }], date: dia, time: hora, dur: 60, sub: 5000, disc: 0, fee: 0, total: 5000, veh: "", ubic: "", addr: "", zone: "", zask: false, how: "", note: "", st: "Por confirmar", web: true, src: "web", at, tk });
    for (const k of [hora.replace(":", ""), String(+hora.slice(0, 2)) + "30"].map((x) => `${dia}_${x.padStart(4, "0")}`)) b.set(F.doc(db, `biz/${bid}/slots/${k}`), { date: dia, t: k.split("_")[1], job: id, at });
    b.set(F.doc(db, `biz/${bid}/holds/${tel}`), { job: id, until: F.Timestamp.fromMillis(fin(hora) + exceso), at });
    b.set(F.doc(db, `biz/${bid}/mine/${tk}`), { job: id, cli: "Cliente A", tel, date: dia, time: hora, dur: 60, items: ["Lavado ficticio"], total: 5000, zone: "", st: "activa", at });
    return b.commit().then(() => true, (e) => {
      if (e.code !== "permission-denied") throw e;
      return false;
    }); };
  const TK = "tokficticio0123456789ab";
  // La misma cita debe rechazarse con un minuto extra y admitirse al corregir solo la vigencia.
  ok("reservas", "se rechaza un apartado un minuto más largo que la cita", !(await cita("1765700000001", "60000001", TK, "10:00", BID, 60000)));
  ok("reservas", "cliente sin sesión reserva (cita, bloques, retención y «Mi cita»)", await cita("1765700000001", "60000001", TK, "10:00"));
  const mine = await F.getDoc(F.doc(db, `biz/${BID}/mine/${TK}`)); ok("reservas", "«Mi cita» se abre con su enlace", mine.exists() && mine.data().st === "activa");
  ok("reservas", "otra persona no puede tomar la misma hora", !(await cita("1765700000002", "60000002", "tokficticio0123456789cd", "10:00")));
  ok("reservas", "el mismo teléfono no aparta otra cita seguida", !(await cita("1765700000003", "60000001", "tokficticio0123456789ef", "14:00")));
  ok("reservas", "otra hora libre con otro teléfono sí", await cita("1765700000004", "60000004", "tokficticio0123456789gh", "15:00"));
  const libres = await F.getDocs(F.query(F.collection(db, `biz/${BID}/slots`), F.where("date", "==", dia))); ok("reservas", "las horas ocupadas se ven sin datos personales", libres.size === 4 && libres.docs.every((d) => Object.keys(d.data()).sort().join() === "at,date,job,t"));
  ok("reservas", "los cuatro bloques son exactamente de las dos citas aceptadas", libres.docs.map((d) => d.id + "=" + d.data().job).sort().join("|") ===
    ["1000=1765700000001", "1030=1765700000001", "1500=1765700000004", "1530=1765700000004"].map((s) => dia + "_" + s).join("|"));
  let negado = false; try { await F.getDocs(F.collection(db, `biz/${BID}/jobs`)); } catch { negado = true; } ok("reservas", "sin sesión no se leen las citas", negado);
  await siembra(`subs/${BID}`, { status: "suspended", until: new Date(Date.now() + 30 * 86400000) });
  ok("reservas", "negocio suspendido: no acepta reservas", !(await cita("1765700000005", "60000005", "tokficticio0123456789ij", "16:00")));
  await siembra(`subs/${BID}`, { status: "active", until: new Date(Date.now() + 30 * 86400000) });
  // Sesión simulada: dueña ficticia y otra cuenta ficticia
  const appD = initializeApp({ projectId: PROY, apiKey: "staging-sin-clave" }, "duena"); const auD = A.getAuth(appD); A.connectAuthEmulator(auD, AUTH, { disableWarnings: true });
  const dbD = F.getFirestore(appD); F.connectFirestoreEmulator(dbD, "127.0.0.1", 8080);
  await A.signInWithEmailAndPassword(auD, "duena.ficticia@example.com", "clave-ficticia-123"); ok("sesion", "la dueña ficticia inicia sesión en el emulador", auD.currentUser?.uid === BID);
  for (const [tel, job, horaFin] of [["60000001", "1765700000001", "11:00"], ["60000004", "1765700000004", "16:00"]]) {
    const h = await F.getDoc(F.doc(dbD, "biz/" + BID + "/holds/" + tel));
    ok("reservas", "apartado propio hasta las " + horaFin + " de Costa Rica", h.exists() && h.data().job === job &&
      h.data().until.toMillis() === Date.parse(dia + "T" + horaFin + ":00-06:00"));
  }
  const jobs = await F.getDocs(F.collection(dbD, `biz/${BID}/jobs`)); ok("sesion", "la dueña ve sus citas", jobs.size === 2, "citas " + jobs.size);
  ok("sesion", "la dueña confirma una cita", await F.updateDoc(F.doc(dbD, `biz/${BID}/jobs/1765700000001`), { st: "Confirmada" }).then(() => true, () => false));
  const appM = initializeApp({ projectId: PROY, apiKey: "staging-sin-clave" }, "malpw2"); const auM = A.getAuth(appM); A.connectAuthEmulator(auM, AUTH, { disableWarnings: true });
  let malPw2 = false; try { await A.signInWithEmailAndPassword(auM, "duena.ficticia@example.com", "otra-clave"); } catch { malPw2 = true; } ok("sesion", "clave equivocada no entra", malPw2);
  const appO = initializeApp({ projectId: PROY, apiKey: "staging-sin-clave" }, "otra"); const auO = A.getAuth(appO); A.connectAuthEmulator(auO, AUTH, { disableWarnings: true });
  const dbO = F.getFirestore(appO); F.connectFirestoreEmulator(dbO, "127.0.0.1", 8080);
  await A.createUserWithEmailAndPassword(auO, "otra.cuenta@example.com", "clave-ficticia-456");
  let ajeno = false; try { await F.getDocs(F.collection(dbO, `biz/${BID}/jobs`)); } catch { ajeno = true; } ok("sesion", "otra cuenta no ve las citas del negocio", ajeno);
  let ajenoW = false; try { await F.updateDoc(F.doc(dbO, `biz/${BID}/jobs/1765700000001`), { st: "Cancelada" }); } catch { ajenoW = true; } ok("sesion", "otra cuenta no cambia citas del negocio", ajenoW);
  await A.signOut(auD); let fuera = false; try { await F.getDocs(F.collection(dbD, `biz/${BID}/jobs`)); } catch { fuera = true; } ok("sesion", "al cerrar sesión ya no ve las citas", fuera);
  for (const a of [app, appD, appO, appM]) await deleteApp(a);
};

// ---------- 5. Backend simulado ----------
const backend = async () => {
  const r = await fetch(BACK + "/ia", { method: "POST", headers: { origin: SITIO, "content-type": "application/json" }, body: "{}" });
  const j = await r.json(); ok("backend", "asistente simulado responde", j.simulado === true && r.headers.get("x-citaly-entorno") === "staging-simulado");
  ok("backend", "CORS para el sitio local", r.headers.get("access-control-allow-origin") === SITIO);
  const p = await (await fetch(BACK + "/push", { method: "POST" })).json(); ok("backend", "avisos simulados no envían nada", p.enviados === 0);
};

for (const [n, f] of [["sitio", sitio], ["pwa", pwa], ["navegacion", navegacion], ["reservas", reservas], ["backend", backend]]) {
  try { await f(); } catch (e) { ok(n, "sin excepciones", false, String(e && e.message || e).slice(0, 200)); }
}
const salida = arg("--json"); if (salida) fs.writeFileSync(salida, JSON.stringify(R, null, 1));
console.log(JSON.stringify({ bien: R.bien, mal: R.mal, grupos: R.grupos, navegacion: R.navegacion }, null, 1));
for (const f of R.fallos) console.log("✗ " + f);
process.exit(R.mal ? 1 : 0);
