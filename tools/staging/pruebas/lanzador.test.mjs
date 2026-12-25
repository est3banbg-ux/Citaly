// Pruebas del lanzador y de la salida del staging (sin red real, sin emuladores): node --test tools/staging/pruebas/lanzador.test.mjs
// Cubren las tres observaciones de Codex a la revisión del 0006 (14 dic): arranque condicionado a las cuatro comprobaciones,
// una sola salida creada y validada por la herramienta, y recursos externos servibles en local.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { puertosOcupados, salidaVerificada, comprobaciones, esperarListo } from "../levantar.mjs";
import { selloDe, salidaPermitida, claveExterna, MARCA } from "../armar.mjs";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "citaly-lanz-"));
const servidor = (fn) => new Promise((ok) => { const s = http.createServer(fn); s.listen(0, "127.0.0.1", () => ok(s)); });
const libre = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });

test("puertos: detecta uno ocupado y no se mete con quien lo usa", async () => {
  const s = await servidor((q, r) => r.end("de otro"));
  const p = s.address().port, l = await libre();
  assert.deepEqual(await puertosOcupados([p, l]), [p]);
  const r = await fetch(`http://127.0.0.1:${p}/`); assert.equal(await r.text(), "de otro", "el ocupante sigue atendiendo");
  s.close();
});

test("listo: solo cuando las cuatro comprobaciones pasan", async () => {
  let n = 0;
  const r = await esperarListo({ a: async () => true, b: async () => ++n >= 3, c: async () => true, d: async () => true }, { limite: 3000, cada: 10 });
  assert.equal(r.listo, true); assert.ok(n >= 3);
});
test("listo: si una no responde a tiempo, falla y dice cuál", async () => {
  const r = await esperarListo({ firestore: async () => true, auth: async () => false, backend: async () => true, sitio: async () => true }, { limite: 120, cada: 10 });
  assert.equal(r.listo, false); assert.match(r.motivo, /auth/); assert.doesNotMatch(r.motivo, /firestore/);
});
test("listo: si un proceso se cae antes, falla de una vez", async () => {
  const t0 = Date.now();
  const r = await esperarListo({ a: async () => false }, { limite: 5000, cada: 10, caido: () => "wrangler" });
  assert.equal(r.listo, false); assert.match(r.motivo, /wrangler terminó/); assert.ok(Date.now() - t0 < 1000);
});
test("comprobaciones: el sitio solo cuenta si trae la cabecera de staging (no un servidor cualquiera en el puerto)", async () => {
  const otro = await servidor((q, r) => { r.writeHead(200); r.end("ok"); });
  const bueno = await servidor((q, r) => { r.writeHead(200, { "x-citaly-entorno": "staging-local" }); r.end("ok"); });
  const back = await servidor((q, r) => { r.writeHead(200, { "x-citaly-entorno": "staging-simulado" }); r.end("{}"); });
  const P = (sitio) => ({ firestore: otro.address().port, auth: otro.address().port, backend: back.address().port, sitio });
  assert.equal(await comprobaciones(P(otro.address().port)).sitio(), false);
  assert.equal(await comprobaciones(P(bueno.address().port)).sitio(), true);
  assert.equal(await comprobaciones(P(bueno.address().port)).backend(), true);
  assert.equal(await comprobaciones({ ...P(0), backend: otro.address().port }).backend(), false, "un backend sin la cabecera no cuenta");
  for (const s of [otro, bueno, back]) s.close();
});

function salidaDePrueba(dir) {
  fs.mkdirSync(path.join(dir, "staging-local"), { recursive: true });
  fs.writeFileSync(path.join(dir, MARCA), "x"); fs.writeFileSync(path.join(dir, "index.html"), "<p>hola</p>");
  fs.writeFileSync(path.join(dir, "staging-local", "armado.json"), JSON.stringify({ prohibidos: 0, sello: selloDe(dir) }));
}
test("salida: se sirve solo si el sello coincide con lo armado", () => {
  const d = path.join(tmp(), "s"); salidaDePrueba(d);
  assert.equal(salidaVerificada(d), null);
  fs.writeFileSync(path.join(d, "index.html"), "<p>cambiada después</p>");
  assert.match(salidaVerificada(d), /sello no coincide/);
  fs.writeFileSync(path.join(d, "colado.js"), "x");
  assert.match(salidaVerificada(d), /sello no coincide/);
});
test("salida: sin marca o sin sello no se sirve", () => {
  const d = path.join(tmp(), "s"); salidaDePrueba(d);
  fs.rmSync(path.join(d, MARCA)); assert.match(salidaVerificada(d), /armar/);
  const e = path.join(tmp(), "s"); salidaDePrueba(e);
  fs.writeFileSync(path.join(e, "staging-local", "armado.json"), JSON.stringify({ prohibidos: 0 })); assert.match(salidaVerificada(e), /sin sello/);
});
test("salida: nunca se reemplaza una carpeta ajena, la raíz ni algo que contenga a dist", () => {
  const t = tmp(), dist = path.join(t, "repo", "dist"); fs.mkdirSync(dist, { recursive: true });
  const ajena = path.join(t, "ajena"); fs.mkdirSync(ajena); fs.writeFileSync(path.join(ajena, "importante.txt"), "x");
  assert.match(salidaPermitida(ajena, dist), /no la creó armar/);
  assert.match(salidaPermitida("/", dist), /dos niveles/);
  assert.match(salidaPermitida(path.join(t, "repo"), dist), /contener a dist/);
  assert.match(salidaPermitida(path.join(dist, "x"), dist), /dentro de dist/);
  assert.equal(salidaPermitida(path.join(t, "nueva"), dist), null);
  const vacia = path.join(t, "vacia"); fs.mkdirSync(vacia); assert.equal(salidaPermitida(vacia, dist), null);
  const propia = path.join(t, "propia"); fs.mkdirSync(propia); fs.writeFileSync(path.join(propia, MARCA), "x"); fs.writeFileSync(path.join(propia, "a"), "x");
  assert.equal(salidaPermitida(propia, dist), null);
  assert.equal(fs.readFileSync(path.join(ajena, "importante.txt"), "utf8"), "x");
});
test("recursos externos: clave estable, sin subir de carpeta, y la consulta cuenta", () => {
  const a = claveExterna("https://fonts.googleapis.com/css2?family=A&display=swap"), b = claveExterna("https://fonts.googleapis.com/css2?family=B");
  assert.notEqual(a, b); assert.equal(a, claveExterna("https://fonts.googleapis.com/css2?family=A&display=swap"));
  assert.ok(!claveExterna("https://images.unsplash.com/../../etc/passwd").includes(".."));
  assert.equal(claveExterna("https://fonts.gstatic.com/s/x/v1/a.woff2"), "fonts.gstatic.com/s/x/v1/a.woff2");
});
