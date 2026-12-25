// Revisión de la configuración de Wrangler interpretada y del commit efectivo (16 dic, revisión 19 de Codex).
//   node --test tools/publicar/pruebas/despliegue-config.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import url from "node:url";
import { execFileSync } from "node:child_process";
import { leerToml, problemasDestino, revisar } from "../despliegue.mjs";

const RAIZ = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..", "..", "..");
const PROD = fs.readFileSync(path.join(RAIZ, "wrangler.toml"), "utf8"), STG = fs.readFileSync(path.join(RAIZ, "tools/staging/wrangler.remoto.toml"), "utf8");
const stg = (dir) => STG.replace(/^directory = .*$/m, `directory = "${dir}"`);

test("las configuraciones reales pasan, cada una en su destino y no en el otro", () => {
  assert.deepEqual(problemasDestino(leerToml(PROD), "produccion"), []);
  assert.deepEqual(problemasDestino(leerToml(stg("/tmp/x")), "staging", { directorio: "/tmp/x" }), []);
  assert.ok(problemasDestino(leerToml(PROD), "staging", { directorio: "/tmp/x" }).length >= 2);
  assert.ok(problemasDestino(leerToml(stg("/tmp/x")), "produccion").length >= 2);
  assert.match(problemasDestino(leerToml(stg("/tmp/x")), "staging", { directorio: "/otra" }).join(), /directory tiene que ser \/otra/);
  assert.match(problemasDestino(leerToml(stg("/tmp/x")), "staging").join(), /necesita --directorio/);
});
test("producción: rutas, dominio, código, variables o direcciones públicas frenan el despliegue", () => {
  const casos = [
    ['routes = "citalyapp.com/*"', /no puede traer rutas/], ['route = "citalyapp.com/*"', /no puede traer rutas/], ['main = "index.js"', /clave no permitida: main/],
    ['account_id = "x"', /clave no permitida: account_id/], ["\n[vars]\nA = \"1\"", /clave no permitida: vars/],
  ];
  for (const [mas, re] of casos) assert.match(problemasDestino(leerToml(PROD.replace('workers_dev = false', mas + '\nworkers_dev = false')), "produccion").join(" | "), re, mas);
  assert.match(problemasDestino(leerToml(PROD.replace("workers_dev = false", "workers_dev = true")), "produccion").join(), /workers_dev tiene que ser false/);
  assert.match(problemasDestino(leerToml(PROD.replace("preview_urls = false", "preview_urls = true")), "produccion").join(), /preview_urls/);
  assert.match(problemasDestino(leerToml(PROD.replace('directory = "./dist"', 'directory = "./"')), "produccion").join(), /directory tiene que ser \.\/dist/);
  assert.match(problemasDestino(leerToml(PROD + 'binding = "ASSETS"\n'), "produccion").join(), /no permitida en \[assets\]: binding/);
  assert.match(problemasDestino(leerToml(PROD.replace(/^name = .*$/m, "")), "produccion").join(), /falta name/);
});
test("lector estricto: formas de TOML que el lector no conoce se rechazan (lo revisado es lo que Wrangler lee)", () => {
  for (const [t, re] of [
    ['[env.production]\nname = "x"', /forma de tabla no admitida/], ['[[routes]]\npattern = "x"', /forma de tabla no admitida/],
    ['routes = ["a/*"]', /valor no admitido/], ['assets = { directory = "./" }', /valor no admitido/], ['name = """x"""', /valor no admitido/],
    ['name = "a\\u0041"', /valor no admitido/], ["name = 'x'", /valor no admitido/], ['a.b = "x"', /no es «clave = valor»/],
    ['name = "a"\nname = "b"', /se repite/], ['[assets]\n[assets]', /se repite/], ['name = "a" extra', /valor no admitido/],
  ]) assert.throws(() => leerToml(t), re, t);
  assert.deepEqual(leerToml('# nada\nname = "x" # comentario\nn = 3\n[assets]\nok = true'), { name: "x", n: 3, assets: { ok: true } });
});
test("commit efectivo: tiene que ser el esperado", () => {
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: RAIZ, encoding: "utf8" }).trim();
  assert.equal(revisar({ config: path.join(RAIZ, "wrangler.toml"), destino: "produccion", commit: head, cwd: RAIZ }).ok, true);
  const r = revisar({ config: path.join(RAIZ, "wrangler.toml"), destino: "produccion", commit: "f".repeat(40), cwd: RAIZ });
  assert.equal(r.ok, false); assert.match(r.problemas.join(), /no es el esperado/);
  assert.match(revisar({ config: path.join(RAIZ, "wrangler.toml"), destino: "produccion", commit: "abc", cwd: RAIZ }).problemas.join(), /40 caracteres/);
  assert.match(revisar({ config: path.join(os.tmpdir(), "no-existe.toml"), destino: "produccion" }).problemas.join(), /no está la configuración/);
});
