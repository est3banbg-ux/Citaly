// node --test tools/previa/previa.test.mjs — sin red: los archivos y la clave son de mentira.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import crypto from "node:crypto";
import * as Modulo from "./worker.mjs"; import { problemasConfig, comprobar, direccion } from "./previa.mjs"; import { leerToml } from "../publicar/despliegue.mjs";
const W = Modulo.default, CLAVE = "clave-inventada-de-prueba-ñ", U = "https://citaly-web-previa.inventado.workers.dev";
const A = { "/": "<h1>portada</h1>", "/cfg.js": "x=1", "/r/": "<h1>r</h1>", "/app/": "<h1>app</h1>", "/404": "no" };
const env = (mas = {}) => { const vistos = []; return { CLAVE_PREVIA: CLAVE, vistos, ASSETS: { fetch: async (q) => { const p = new URL(q.url).pathname; vistos.push(p); return p in A ? new Response(A[p], { headers: { "content-type": "text/html", "cache-control": "public, max-age=0" } }) : new Response("no", { status: 404 }); } }, ...mas }; };
const basic = (c, u = "citaly") => ({ authorization: "Basic " + Buffer.from(u + ":" + c).toString("base64") });
const ir = (e, p = "/", h = {}, o = {}) => W.fetch(new Request(U + p, { headers: h, ...o }), e);
const connect = (r) => r.headers.get("content-security-policy").split("; ").find((x) => x.startsWith("connect-src "));

test("exporta SOLO el Worker: con algo más, Cloudflare no lo arranca", () => assert.deepEqual(Object.keys(Modulo), ["default"]));
test("sin clave, con una mala o con algo raro: 401 y no se lee ningún archivo", async () => {
  const e = env();
  for (const h of [{}, basic("mala"), basic(""), basic(CLAVE + "x"), basic(CLAVE.slice(0, -1)), basic(CLAVE.toUpperCase()), { authorization: "Bearer " + CLAVE }, { authorization: "Basic %%%" }, { authorization: "Basic " + Buffer.from(CLAVE).toString("base64") }, { cookie: "clave=" + CLAVE }])
    for (const p of ["/", "/cfg.js", "/no-existe", "/?clave=" + encodeURIComponent(CLAVE)]) { const r = await ir(e, p, h); assert.equal(r.status, 401, p + JSON.stringify(h)); assert.match(r.headers.get("www-authenticate"), /^Basic /); assert.match(r.headers.get("x-robots-tag"), /noindex/); assert.doesNotMatch(await r.text(), /portada|x=1/); }
  assert.deepEqual(e.vistos, []);
});
test("sin secreto, o con uno corto, queda cerrada para todos", async () => {
  for (const c of [undefined, "", "corta", "1234567890123456789"]) { const e = env({ CLAVE_PREVIA: c }); for (const h of [{}, basic(c ?? "undefined"), basic("")]) assert.equal((await ir(e, "/", h)).status, 503); assert.deepEqual(e.vistos, []); }
});
test("con la clave: el mismo archivo, sin indexar, sin guardar y de solo leer; también el 404", async () => {
  for (const p of ["/", "/cfg.js", "/no-existe"]) { const r = await ir(env(), p, basic(CLAVE, "cualquiera")); assert.equal(await r.text(), A[p] ?? "no"); assert.equal(r.status, p in A ? 200 : 404); assert.match(r.headers.get("x-robots-tag"), /noindex/); assert.equal(r.headers.get("cache-control"), "private, no-store");
    assert.equal(connect(r), "connect-src 'self' https://firestore.googleapis.com/google.firestore.v1.Firestore/Listen/"); }
});
test("una redirección sale como en producción: la hace el navegador, no el Worker por dentro", async () => {
  // Como Cloudflare: «/app» manda a «/app/». Quien pide con «follow» recibe la página directa, y ahí la app se ve sin su diseño.
  const pedidos = [], e = env({ ASSETS: { fetch: async (q) => { const u = new URL(q.url); pedidos.push(q.redirect); if (u.pathname !== "/app") return new Response("?"); return q.redirect === "manual" ? new Response(null, { status: 307, headers: { location: "/app/" + u.search } }) : new Response(A["/app/"], { headers: { "content-type": "text/html" } }); } } });
  for (const method of ["GET", "HEAD"]) { const r = await ir(e, "/app?login=1", basic(CLAVE), { method }); assert.equal(r.status, 307); assert.equal(r.headers.get("location"), "/app/?login=1"); assert.equal(await r.text(), ""); assert.match(r.headers.get("x-robots-tag"), /noindex/); assert.ok(connect(r)); }
  assert.deepEqual(pedidos, ["manual", "manual"]);
  assert.equal((await ir(e, "/app")).status, 401); assert.equal(pedidos.length, 2); // sin clave no dice ni que redirige
});
test("la cabecera no deja pasar el píxel, ni instalar la app", async () => { const c = (await ir(env(), "/", basic(CLAVE))).headers.get("content-security-policy"); assert.doesNotMatch(c, /connect\.facebook|identitytoolkit|workers\.dev|unsafe-eval|script-src[^;]* https:(;| )/); assert.match(c, /worker-src 'none'/); });
test("por http no pide la clave: manda a https", async () => { const r = await W.fetch(new Request(U.replace("https", "http") + "/r/?n=x", { headers: basic(CLAVE) }), env()); assert.equal(r.status, 308); assert.equal(r.headers.get("location"), U + "/r/?n=x"); });
test("solo se mira: POST no llega a los archivos", async () => { const e = env(); assert.equal((await ir(e, "/", basic(CLAVE), { method: "POST", body: "x" })).status, 405); assert.deepEqual(e.vistos, []); });

const toml = (f) => leerToml(fs.readFileSync(new URL(f, import.meta.url), "utf8"));
test("la configuración calza con producción, y cualquier diferencia se nota", () => {
  const P = () => toml("./wrangler.toml"), Q = toml("../../wrangler.toml"); assert.deepEqual(problemasConfig(P(), Q), []);
  for (const f of [(c) => { c.assets.run_worker_first = false; }, (c) => { delete c.assets.run_worker_first; }, (c) => { c.name = "citaly-web"; }, (c) => { c.routes = "citalyapp.com/*"; }, (c) => { c.assets.directory = "../otra"; }, (c) => { c.assets.not_found_handling = "none"; }, (c) => { c.preview_urls = true; }, (c) => { c.compatibility_date = "2026-12-25"; }, (c) => { delete c.main; }]) { const c = P(); f(c); assert.equal(problemasConfig(c, Q).length, 1, String(f)); }
});
test("direcciones de cada archivo", () => { for (const [a, b] of [["index.html", "/"], ["r/index.html", "/r/"], ["x/reservar.html", "/x/reservar"], ["404.html", "/404"], ["cfg.js", "/cfg.js"], ["a b.png", "/a%20b.png"]]) assert.equal(direccion(a), b); });
test("comprobar: iguales pasa; abierta, un archivo distinto, uno que falta o sin cabeceras, no", async () => {
  const sha = (t) => crypto.createHash("sha256").update(t).digest("hex"), M = { archivos: [["index.html", "/"], ["cfg.js", "/cfg.js"], ["r/index.html", "/r/"]].map(([ruta, p]) => ({ ruta, sha256: sha(A[p]) })) };
  const con = (f = (r) => r, e = env()) => comprobar({ base: U, clave: CLAVE, manifiesto: M, pedir: async (u, o) => f(await W.fetch(new Request(u, o), e), new URL(u).pathname, o) });
  assert.deepEqual(await con(), { mal: [], iguales: 3 });
  assert.ok((await con((r, p, o) => (o.headers.authorization ? r : new Response("abierta")))).mal.length >= 5);
  assert.match((await con((r, p) => (p === "/cfg.js" && r.status === 200 ? new Response("x=2", r) : r))).mal.join(), /cfg\.js: no es igual/);
  assert.match((await con((r, p) => (p === "/r/" && r.status === 200 ? new Response("", { status: 404 }) : r))).mal.join(), /\/r\/: respondió 404/);
  assert.match((await con((r) => { if (r.status !== 200) return r; const h = new Headers(r.headers); h.delete("content-security-policy"); return new Response(r.body, { headers: h }); })).mal.join(), /solo leer/);
  assert.equal((await comprobar({ base: U.replace("https", "http"), clave: CLAVE, manifiesto: M })).mal.length, 1);
});
