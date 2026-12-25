// node --test tools/vigilancia/vigilancia.test.mjs  — sin red: internet y KV de mentira.
import test from "node:test";
import assert from "node:assert/strict";
import { ciclo, revisarUna, REVISIONES, SEGUIDAS_PARA_AVISAR, PAGINAS_PUBLICACION, VENTANA_PUBLICACION_MS, MAX_CORREOS_DIA,
  contratoMapa, leerProvincia, CLAVES_PROVINCIA, CABECERAS } from "./worker.mjs";
import { readFileSync } from "node:fs";
import W from "./worker.mjs";

const PAG = { "https://citalyapp.com/": "<title>Citaly</title>", "https://citalyapp.com/app/": '<link rel="manifest" href="manifest.json">',
  "https://citalyapp.com/r/": "<title>Reserva tu cita</title>", "https://citalyapp.com/w/": "<html>", "https://citalyapp.com/cfg.js": "window.CITALY = {}",
  "https://citalyapp.com/.well-known/assetlinks.json": '[{"package_name":"com.citalyapp.app"}]', "https://firestore.googleapis.com/": "",
  "https://citalyapp.com/para/barberia/": "Citaly", "https://citalyapp.com/descargar/": "Citaly", "https://citalyapp.com/blog/": "Citaly",
  "https://citalyapp.com/sitemap.xml": "<urlset>" };
function red(mal = {}) {
  const llamadas = [];
  const f = async (u, o = {}) => {
    llamadas.push({ u, metodo: o.method || "GET", cuerpo: o.body });
    if (u === "https://api.resend.com/emails") return new Response("{}", { status: 200 });
    if (mal[u] === "red") throw new TypeError("fetch failed");
    if (mal[u] === "lento") { const e = new Error("t"); e.name = "TimeoutError"; throw e; }
    if (typeof mal[u] === "number") return new Response("error", { status: mal[u] });
    if (mal[u] === "vacia") return new Response("<p>404 · página genérica</p>", { status: 200 });
    if (typeof mal[u] === "string" && mal[u].startsWith("texto:")) return new Response(mal[u].slice(6), { status: 200, headers: { "content-type": "text/html" } });
    if (!(u in PAG)) throw new Error("llamada no esperada a " + u);
    const json = u.endsWith(".json") && mal[u] !== "html";
    return new Response(PAG[u], { status: u.includes("firestore") ? 404 : 200, headers: { "content-type": json ? "application/json" : "text/html" } });
  };
  return { f, llamadas, correos: () => llamadas.filter((x) => x.u.includes("resend")) };
}
function kv() { const m = new Map(); let escrituras = 0; return { get: async (k) => m.get(k) ?? null, put: async (k, v) => { escrituras++; m.set(k, v); }, n: () => escrituras }; }
const ENV = (k) => ({ VIGILANCIA: k, RESEND_KEY_VIGILANCIA: "re-de-prueba", AVISO_A: "avisos@example.invalid" });

test("todo arriba: no avisa; escribe solo la primera vez (la versión publicada) y después nada", async () => {
  const k = kv(), r = red();
  const a = []; for (let i = 0; i < 5; i++) a.push(await ciclo(ENV(k), r.f));
  assert.deepEqual(a.map((x) => x.escribio), [true, false, false, false, false]);
  assert.ok(a.every((x) => x.aviso === null && !x.publicado)); assert.equal(k.n(), 1); assert.equal(r.correos().length, 0);
  assert.ok(!r.llamadas.some((x) => PAGINAS_PUBLICACION.some((p) => p.url === x.u)), "sin publicación no revisa las páginas extra");
});
test("una caída: avisa una vez a la segunda revisión, no repite, y avisa al volver", async () => {
  const k = kv(), r = red({ "https://citalyapp.com/r/": 502 });
  const a = []; for (let i = 0; i < 4; i++) a.push((await ciclo(ENV(k), r.f, i * 600000)).aviso);
  assert.deepEqual(a, [null, "caido", null, null]); assert.equal(SEGUIDAS_PARA_AVISAR, 2);
  const c = JSON.parse(r.correos()[0].cuerpo); assert.match(c.subject, /no responde/); assert.match(c.text, /reservas: respondió 502/);
  const bien = red(); const v = await ciclo(ENV(k), bien.f, 4 * 600000);
  assert.equal(v.aviso, "volvio"); assert.match(JSON.parse(bien.correos()[0].cuerpo).subject, /volvió.*40 min/);
  assert.equal((await ciclo(ENV(k), bien.f)).escribio, false, "ya en calma no escribe");
});
test("un tropiezo de una sola revisión no avisa", async () => {
  const k = kv(); await ciclo(ENV(k), red({ "https://citalyapp.com/": "red" }).f);
  const r = await ciclo(ENV(k), red().f); assert.equal(r.aviso, null); assert.equal(JSON.parse(await k.get("estado")).seguidas, 0);
});
test("200 sin su contenido cuenta como caída (p. ej. una página de error genérica)", async () => {
  assert.equal((await revisarUna(REVISIONES[2], red({ "https://citalyapp.com/r/": "vacia" }).f)).ok, false);
  assert.equal((await revisarUna(REVISIONES.find((x) => x.id === "android"), red({ "https://citalyapp.com/.well-known/assetlinks.json": "html" }).f)).detalle, "no sale como JSON");
  assert.equal((await revisarUna(REVISIONES[0], red({ "https://citalyapp.com/": "lento" }).f)).detalle, "no respondió en 15 s");
});
test("Firestore: cualquier respuesta cuenta como arriba; sin conexión no", async () => {
  const fsr = REVISIONES.find((x) => x.id === "firestore");
  assert.equal((await revisarUna(fsr, red().f)).ok, true);
  assert.equal((await revisarUna(fsr, red({ "https://firestore.googleapis.com/": "red" }).f)).ok, false);
});
test("sin secretos revisa y guarda el estado, pero no intenta mandar correo", async () => {
  const k = kv(), r = red({ "https://citalyapp.com/cfg.js": 500 });
  await ciclo({ VIGILANCIA: k }, r.f); const x = await ciclo({ VIGILANCIA: k }, r.f);
  assert.equal(x.aviso, "caido"); assert.equal(x.enviado, false); assert.equal(r.correos().length, 0);
});
test("no tiene dirección pública y solo llama a las direcciones de la lista y a Resend", async () => {
  assert.equal((await W.fetch(new Request("https://x/"))).status, 404);
  const k = kv(), r = red({ "https://citalyapp.com/app/": 503 }); await ciclo(ENV(k), r.f); await ciclo(ENV(k), r.f);
  const permitidas = new Set([...REVISIONES.map((x) => x.url), ...PAGINAS_PUBLICACION.map((x) => x.url), "https://api.resend.com/emails"]);
  assert.deepEqual(r.llamadas.filter((x) => !permitidas.has(x.u)), []);
});

// ---- Protocolo de incidentes (INC-2026-12-14) ----
const R = "https://citalyapp.com/r/";
test("recién publicado: nota la versión nueva, revisa más páginas 60 min y avisa a la PRIMERA falla", async () => {
  const k = kv(); await ciclo(ENV(k), red().f, 0);
  const nueva = { [R]: "texto:<title>Reserva tu cita</title> v2" };
  const p = await ciclo(ENV(k), red(nueva).f, 600000);
  assert.equal(p.publicado, true); assert.equal(p.aviso, null);
  const r = red({ ...nueva, "https://citalyapp.com/blog/": 404 });
  const x = await ciclo(ENV(k), r.f, 1200000);
  assert.equal(x.aviso, "caido-publicacion", "una sola falla basta en la primera hora");
  assert.match(JSON.parse(r.correos()[0].cuerpo).subject, /después de publicar/);
  assert.match(JSON.parse(r.correos()[0].cuerpo).text, /blog: respondió 404[\s\S]*reversión/);
  const v = await ciclo(ENV(k), red(nueva).f, 1800000); assert.equal(v.aviso, "volvio");
  const tarde = red(nueva); await ciclo(ENV(k), tarde.f, 600000 + VENTANA_PUBLICACION_MS + 1);
  assert.ok(!tarde.llamadas.some((y) => PAGINAS_PUBLICACION.some((q) => q.url === y.u)), "pasada la hora vuelve a lo normal");
});
test("recién publicado: fuera de la ventana una falla sola sigue sin avisar (sin ruido)", async () => {
  const k = kv(); await ciclo(ENV(k), red().f, 0);
  const x = await ciclo(ENV(k), red({ "https://citalyapp.com/cfg.js": 500 }).f, 600000);
  assert.equal(x.aviso, null); assert.equal(x.publicado, false);
});
test("tope de correos al día: una caída que va y viene no satura", async () => {
  const k = kv(); let n = 0;
  for (let i = 0; i < 30; i++) { const r = red(i % 4 < 2 ? { [R]: 502 } : {}); await ciclo(ENV(k), r.f, i * 600000); n += r.correos().length; }
  assert.equal(n, MAX_CORREOS_DIA);
  assert.ok(JSON.parse(await k.get("estado")).correos.omitidos > 0);
});

function mapa(modo) {
  const llamadas = [];
  const f = async (u, o = {}) => {
    llamadas.push({ u, o, cuerpo: o.body });
    if (u === "https://api.resend.com/emails") return new Response("{}", { status: 200 });
    if (!u.startsWith("https://nominatim.openstreetmap.org/reverse?")) throw new Error("llamada no esperada a " + u);
    const lat = +new URL(u).searchParams.get("lat"), c = CABECERAS.find((x) => x[1] === lat), prov = c[3] || c[0];
    if (modo === "caido") throw new TypeError("fetch failed");
    if (modo === "429") return new Response("lento", { status: 429 });
    if (modo === "html") return new Response("<html>", { status: 200 });
    const clave = modo === "nuevo" ? "estado_nuevo" : modo === "viejo" ? "state" : "province";
    return Response.json({ address: { county: "Cantón " + c[0], [clave]: (modo === "viejo" ? "" : "Provincia de ") + prov, country: "Costa Rica" } });
  };
  return { f, llamadas, correos: () => llamadas.filter((x) => x.u.includes("resend")), consultas: () => llamadas.filter((x) => x.u.includes("nominatim")) };
}
const DIA = 86400000, esperas = [];
const dormir = async (ms) => { esperas.push(ms); };
test("contrato del mapa: 7 provincias bien (formato viejo y nuevo), una vez al día, despacio y con nombre propio", async () => {
  const k = kv(), m = mapa("bien"); esperas.length = 0;
  const a = await contratoMapa(ENV(k), m.f, 0, dormir);
  assert.deepEqual([a.corrio, a.rotas, a.aviso], [true, [], null]);
  assert.equal(m.consultas().length, 7); assert.deepEqual(esperas, Array(6).fill(1100));
  assert.ok(m.consultas().every((x) => /citaly/.test(x.o.headers["user-agent"])));
  assert.equal((await contratoMapa(ENV(k), m.f, 3600000, dormir)).corrio, false, "el mismo día no vuelve a preguntar");
  assert.equal(m.consultas().length, 7);
  assert.deepEqual((await contratoMapa(ENV(kv()), mapa("viejo").f, 0, dormir)).rotas, []);
});
test("contrato del mapa: si la provincia cambia de clave avisa UNA vez y avisa cuando vuelve", async () => {
  const k = kv(), m1 = mapa("nuevo");
  const a = await contratoMapa(ENV(k), m1.f, 0, dormir);
  assert.equal(a.aviso, "mapa"); assert.equal(a.rotas.length, 7);
  const c = JSON.parse(m1.correos()[0].cuerpo); assert.match(c.subject, /mapa cambió/); assert.match(c.text, /San José: la provincia llegó en «estado_nuevo»/);
  assert.match(c.text, /NO se bloquean/);
  const m2 = mapa("nuevo"); assert.equal((await contratoMapa(ENV(k), m2.f, DIA, dormir)).aviso, null); assert.equal(m2.correos().length, 0);
  const m3 = mapa("bien"); assert.equal((await contratoMapa(ENV(k), m3.f, 2 * DIA, dormir)).aviso, "mapa-ok");
  // (15 dic) una respuesta que no es JSON es una falla del proveedor, no un cambio de formato (informe 19 de Codex)
  const h = await contratoMapa(ENV(kv()), mapa("html").f, 0, dormir);
  assert.deepEqual([h.avisos, h.rotas.length, h.sinRespuesta], [["mapa-sin-servicio"], 0, 7]);
});
test("contrato del mapa (15 dic): las 7 sin respuesta es OTRO aviso («no responde», no «cambió»), una vez, y vuelve solo con las 7 bien", async () => {
  for (const modo of ["caido", "429"]) {
    const k = kv(), m = mapa(modo), x = await contratoMapa(ENV(k), m.f, 0, dormir);
    assert.deepEqual([x.avisos, x.sinRespuesta, m.correos().length], [["mapa-sin-servicio"], 7, 1]);
    assert.match(JSON.parse(m.correos()[0].cuerpo).subject, /no responde/); assert.match(JSON.parse(m.correos()[0].cuerpo).text, /No es un cambio de formato/);
    const m2 = mapa(modo); assert.deepEqual((await contratoMapa(ENV(k), m2.f, DIA, dormir)).avisos, []); assert.equal(m2.correos().length, 0);
    const m3 = mapa("bien"); assert.deepEqual((await contratoMapa(ENV(k), m3.f, 2 * DIA, dormir)).avisos, ["mapa-volvio"]);
  }
});
test("contrato del mapa (15 dic, sonda de Codex): con el formato roto avisado, 6 sin respuesta y 1 bien NO anuncia que volvió", async () => {
  const k = kv(); await contratoMapa(ENV(k), mapa("nuevo").f, 0, dormir);
  let n = 0;
  const casi = async (u, o = {}) => { if (u.includes("resend")) return mapa("bien").f(u, o); return ++n === 1 ? mapa("bien").f(u, o) : mapa("caido").f(u, o); };
  const x = await contratoMapa(ENV(k), casi, DIA, dormir);
  assert.deepEqual([x.bien, x.sinRespuesta, x.avisos], [1, 6, []]);
  assert.equal(JSON.parse(await k.get("mapa")).avisado, true, "sigue marcado como roto");
  assert.deepEqual((await contratoMapa(ENV(k), mapa("bien").f, 2 * DIA, dormir)).avisos, ["mapa-ok"]);
});

// ---- Detectar y avisar por separado (15 dic, informe 19 de Codex) ----
function resend(estados) { // estados: lista de códigos que va devolviendo Resend (el último se repite)
  let i = 0; const r = red();
  const f = async (u, o) => { if (u === "https://api.resend.com/emails") { r.llamadas.push({ u, metodo: "POST", cuerpo: o.body }); const s = estados[Math.min(i++, estados.length - 1)]; return new Response("{}", { status: s }); } return r.f(u, o); };
  return { f, correos: r.correos };
}
test("Resend devuelve 503: la caída queda PENDIENTE (no «avisada»), se reintenta en el ciclo siguiente y sale cuando Resend responde", async () => {
  const k = kv(), mal = { [R]: 502 }, base = red(mal);
  const r1 = resend([503, 503, 200]), f1 = async (u, o) => (u.includes("resend") ? r1.f(u, o) : base.f(u, o));
  const a = [];
  for (let i = 0; i < 5; i++) a.push(await ciclo(ENV(k), f1, i * 600000));
  assert.deepEqual(a.map((x) => [x.aviso, x.enviado, x.pendientes]), [[null, false, 0], ["caido", false, 1], [null, false, 1], [null, false, 1], [null, false, 0]]);
  assert.deepEqual(a.map((x) => x.salieron), [[], [], [], [], ["caido"]], "intentos a los 0, 10 y 30 min (espera de 10 y después 20): el tercero entrega");
  assert.equal(r1.correos().length, 3);
  assert.match(JSON.parse(r1.correos()[2].cuerpo).text, /no se pudo entregar antes/);
  assert.equal(JSON.parse(await k.get("estado")).avisado, true);
});
test("reintentos con espera creciente y tope de intentos: un Resend caído no se llama en cada ciclo para siempre", async () => {
  const k = kv(), base = red({ [R]: 502 }), r1 = resend([503]), f1 = async (u, o) => (u.includes("resend") ? r1.f(u, o) : base.f(u, o));
  for (let i = 0; i < 400; i++) await ciclo(ENV(k), f1, i * 600000);   // casi 3 días cada 10 min
  assert.equal(r1.correos().length, 12, "12 intentos y se deja (" + r1.correos().length + ")");
});
test("tras 12 intentos el aviso se deja y el siguiente correo lo cuenta, en singular", async () => {
  const k = kv(), r1 = resend([503]), abajo = red({ [R]: 502 }); let i = 0;
  for (; i < 120; i++) await ciclo(ENV(k), async (u, o) => (u.includes("resend") ? r1.f(u, o) : abajo.f(u, o)), i * 600000); // 20 h
  assert.equal(r1.correos().length, 12); assert.equal(JSON.parse(await k.get("estado")).pend, undefined, "ya no queda pendiente");
  const r2 = resend([200]), bien = red(), x = await ciclo(ENV(k), async (u, o) => (u.includes("resend") ? r2.f(u, o) : bien.f(u, o)), i * 600000);
  assert.deepEqual(x.salieron, ["volvio"]);
  assert.match(JSON.parse(r2.correos()[0].cuerpo).text, /\(1 no se pudo entregar después de 12 intentos\.\)/);
});
test("si vuelve antes de poder avisar la caída, sale UN solo correo «volvió» que lo dice", async () => {
  const k = kv(), base = red({ [R]: 502 }), r1 = resend([503, 503, 200]);
  await ciclo(ENV(k), async (u, o) => (u.includes("resend") ? r1.f(u, o) : base.f(u, o)), 0);
  await ciclo(ENV(k), async (u, o) => (u.includes("resend") ? r1.f(u, o) : base.f(u, o)), 600000);   // detecta, falla el correo
  const bien = red(), x = await ciclo(ENV(k), async (u, o) => (u.includes("resend") ? r1.f(u, o) : bien.f(u, o)), 2 * 600000);
  assert.equal(x.aviso, "volvio"); assert.deepEqual(x.salieron, []);
  const y = await ciclo(ENV(k), async (u, o) => (u.includes("resend") ? r1.f(u, o) : bien.f(u, o)), 4 * 600000);
  assert.deepEqual(y.salieron, ["volvio"]);
  const ult = JSON.parse(r1.correos().at(-1).cuerpo);
  assert.match(ult.subject, /volvió/); assert.match(ult.text, /no se pudo avisar a tiempo/);
  assert.equal(r1.correos().length, 3, "2 intentos fallidos y 1 correo «volvió»: ningún «no responde» salió");
  assert.equal(JSON.parse(await k.get("estado")).pend, undefined, "no queda nada pendiente");
});
test("el resumen de avisos que esperaron por el tope no se pierde al cambiar de día", async () => {
  const k = kv(); let ok = 0;
  for (let i = 0; i < 30; i++) { const r = red(i % 4 < 2 ? { [R]: 502 } : {}); await ciclo(ENV(k), r.f, i * 600000); ok += r.correos().length; }
  assert.equal(ok, MAX_CORREOS_DIA);
  const e = JSON.parse(await k.get("estado")); assert.ok(e.correos.omitidos > 0 && (e.pend || []).length > 0, "lo que no salió espera");
  const r = red(); const x = await ciclo(ENV(k), r.f, 86400000 + 12 * 3600000);
  assert.ok(x.salieron.length >= 1, "al día siguiente sale lo pendiente");
  assert.match(JSON.parse(r.correos()[0].cuerpo).text, /esper(ó|aron) por el tope/);
});
test("tope del día: un aviso que espera varios ciclos cuenta UNA vez en el resumen y el pie lo dice en singular", async () => {
  const k = kv(), t0 = Date.parse("2026-12-15T14:00:00Z"); let i = 0, mandados = 0;
  const paso = async (abajo) => { const r = red(abajo ? { [R]: 502 } : {}); await ciclo(ENV(k), r.f, t0 + i++ * 600000); mandados += r.correos().length; };
  for (let v = 0; v < 3; v++) { await paso(true); await paso(true); await paso(false); }
  assert.equal(mandados, MAX_CORREOS_DIA, "3 caídas y 3 vueltas llenan el tope del día");
  for (let v = 0; v < 12; v++) await paso(true); // 4.ª caída: sigue abajo 12 ciclos (no se repite) y su aviso espera por el tope
  const e = JSON.parse(await k.get("estado"));
  assert.equal(mandados, MAX_CORREOS_DIA); assert.equal((e.pend || []).length, 1);
  assert.equal(e.correos.omitidos, 1, "un solo aviso esperó, aunque pasaron 11 ciclos");
  const r = red({ [R]: 502 }); await ciclo(ENV(k), r.f, t0 + 86400000);
  assert.equal(r.correos().length, 1, "al día siguiente sale el aviso que esperaba");
  assert.match(JSON.parse(r.correos()[0].cuerpo).text, /\(1 aviso esperó por el tope de 6 correos al día\.\)/);
});
test("una página que redirige cuenta como falla (no se siguen redirecciones)", async () => {
  const f = async (u, o) => { assert.equal(o.redirect, "manual"); return new Response("", { status: 301, headers: { location: "https://otro.example/" } }); };
  const x = await revisarUna(REVISIONES[0], f);
  assert.deepEqual([x.ok, x.detalle], [false, "redirige a otra dirección (301)"]);
});
test("leerProvincia: claves, tildes, «Provincia de» y respuestas raras", () => {
  assert.equal(leerProvincia({ province: "Provincia de San José" }, "San José").clave, "province");
  assert.equal(leerProvincia({ state: "Limon" }, "Limón").clave, "state");
  assert.equal(leerProvincia({ region: "Guanacaste" }, "Guanacaste").ok, true);
  assert.equal(leerProvincia({ county: "Cartago" }, "Cartago").detalle, "la provincia llegó en «county», que la página no lee");
  assert.equal(leerProvincia({ country: "Costa Rica" }, "Heredia").detalle, "no trae la provincia");
  assert.equal(leerProvincia("x", "Heredia").detalle, "sin dirección");
  assert.equal(leerProvincia(null, "Heredia").detalle, "sin dirección");
});
test("CLAVES_PROVINCIA = las claves de provincia que lee zoneFor() en r/index.html (si cambia una, cambia la otra)", () => {
  const html = readFileSync(new URL("../../r/index.html", import.meta.url), "utf8");
  const m = html.match(/function zoneFor\(a\)\{var lv=\[\[[^\]]*\],\[([^\]]*)\]\]/);
  assert.ok(m, "no encontré zoneFor()");
  assert.deepEqual(m[1].split(",").map((x) => x.trim().replace(/^a\./, "")), CLAVES_PROVINCIA);
});
