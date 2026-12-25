// Pruebas contra el árbol real del repositorio. No escriben nada y no fijan
// conteos: comprueban que las reglas y el árbol sigan siendo coherentes.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { validar, RUTA_CONFIG, SALIDA, TRABAJO } from "../publicar.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const hayArbol = fs.existsSync(path.join(RAIZ, RUTA_CONFIG)) && fs.existsSync(path.join(RAIZ, "tools/gen-seo.mjs"));
const opciones = { skip: hayArbol ? false : "no se está corriendo dentro del repositorio" };

const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), "utf8");

test("el árbol real pasa la validación", opciones, () => {
  const res = validar({ raiz: RAIZ });
  assert.deepEqual(res.errores, []);
  const cfg = res.config;
  const s = res.resumen;
  assert.equal(s.publicos, s.de_la_lista + s.de_negocios);
  const fijos = cfg.negocios.archivos.length;
  const opcionales = (cfg.negocios.opcionales ?? []).length;
  assert.ok(s.de_negocios <= s.negocios * fijos);
  assert.ok(s.de_negocios >= s.negocios * (fijos - opcionales));
  assert.equal(s.candidatos, s.publicos + s.internos);
  assert.equal(s.referencias_sin_archivo, 0);
  for (const a of res.publicos) {
    assert.match(a.ruta, /^[a-z0-9._-]+(\/[a-z0-9._-]+)*$/);
    assert.match(a.sha256, /^[0-9a-f]{64}$/);
    for (const e of cfg.internos) {
      assert.equal(e.endsWith("/") ? a.ruta.startsWith(e) : a.ruta === e, false, a.ruta);
    }
  }
});

test("la lista de nombres reservados coincide con la del generador SEO", opciones, () => {
  const cfg = JSON.parse(leer(RUTA_CONFIG));
  const m = /const RESERVED = new Set\(\[([^\]]*)\]\)/.exec(leer("tools/gen-seo.mjs"));
  assert.ok(m, "no se encontró la lista en tools/gen-seo.mjs");
  const delGenerador = JSON.parse(`[${m[1]}]`);
  assert.deepEqual([...cfg.negocios.reservados].sort(), [...delGenerador].sort());
});

test("el patrón de nombres de negocio coincide con el del sitio", opciones, () => {
  const cfg = JSON.parse(leer(RUTA_CONFIG));
  assert.ok(leer("tools/gen-seo.mjs").includes(cfg.negocios.patron));
  assert.ok(leer("404.html").includes(cfg.negocios.patron));
});

test("la configuración del sitio nuevo solo sirve la salida generada", opciones, () => {
  const w = leer("wrangler.toml");
  assert.match(w, /^\s*directory\s*=\s*"\.\/dist"\s*$/m);
  assert.match(w, /^\s*not_found_handling\s*=\s*"404-page"\s*$/m);
  assert.match(w, /^workers_dev\s*=\s*false\s*$/m);
  assert.match(w, /^preview_urls\s*=\s*false\s*$/m);
  for (const prohibida of ["main", "account_id", "route", "routes", "vars", "kv_namespaces", "r2_buckets", "d1_databases", "services", "triggers"]) {
    assert.equal(new RegExp(`^\\s*\\[?\\[?${prohibida}\\b`, "m").test(w), false, prohibida);
  }
  const cfg = JSON.parse(leer(RUTA_CONFIG));
  assert.ok(cfg.internos.includes("wrangler.toml"));
});

test("las carpetas de salida están ignoradas por git", opciones, () => {
  const lineas = leer(".gitignore").split("\n");
  assert.ok(lineas.includes(`/${SALIDA}/`));
  assert.ok(lineas.includes(`/${TRABAJO}/`));
});
