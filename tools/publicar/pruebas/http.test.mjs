// Pruebas de las comprobaciones HTTP contra servidores locales de mentira.
// Uno sirve bien la salida generada y los demás tienen, cada uno, un defecto
// que las comprobaciones deben detectar. Todo el contenido es sintético.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

import { construir, SALIDA } from "../publicar.mjs";
import { revisarSitio, variantes } from "../pruebas-http.mjs";
import { crearArbol, borrar } from "./andamio.mjs";

const TIPOS = { html: "text/html; charset=utf-8", js: "text/javascript", json: "application/json", png: "image/png", jpg: "image/jpeg", txt: "text/plain; charset=utf-8", css: "text/css", md: "text/markdown" };

// Servidor estático mínimo. "defecto" cambia un solo comportamiento.
function servidor(carpeta, defecto = {}) {
  const noEncontrado = () => fs.readFileSync(path.join(carpeta, "404.html"));
  const s = http.createServer((req, res) => {
    const responder = (estado, cuerpo, tipo = "text/html; charset=utf-8", extra = {}) => {
      res.writeHead(estado, { "content-type": tipo, ...(defecto.cabeceras ?? {}), ...extra });
      res.end(cuerpo);
    };
    let ruta;
    try {
      ruta = decodeURIComponent(req.url.split("?")[0]);
    } catch {
      return responder(400, "dirección inválida", "text/plain");
    }
    ruta = path.posix.normalize(ruta.replace(/\\/g, "/"));
    const abs = path.join(carpeta, ruta);
    if (!abs.startsWith(carpeta)) return responder(400, "dirección inválida", "text/plain");
    // Como el servicio real, el archivo de cabeceras se usa pero no se sirve.
    if (ruta === "/_headers" && !defecto.sirveCabeceras) return responder(404, noEncontrado());
    const intentos = ruta.endsWith("/") ? [path.join(abs, "index.html")] : [abs, abs + ".html", path.join(abs, "index.html")];
    for (const a of intentos) {
      if (fs.existsSync(a) && fs.statSync(a).isFile()) {
        const ext = a.slice(a.lastIndexOf(".") + 1);
        const tipo = defecto.tipoFijo ?? TIPOS[ext] ?? "application/octet-stream";
        return responder(200, fs.readFileSync(a), tipo);
      }
    }
    if (defecto.todoEsInicio) return responder(200, fs.readFileSync(path.join(carpeta, "index.html")));
    if (defecto.listados && ruta.endsWith("/")) return responder(200, "índice de la carpeta");
    if (defecto.haciaAfuera && ruta.includes("GUIA")) return responder(302, "", "text/plain", { location: "https://otro-sitio.example/" });
    return responder(404, noEncontrado());
  });
  return new Promise((resolve) => s.listen(0, "127.0.0.1", () => resolve({ base: `http://127.0.0.1:${s.address().port}`, cerrar: () => new Promise((r) => s.close(r)) })));
}

async function conSitio(defecto, sirveRaiz, fn) {
  const raiz = crearArbol({});
  const res = construir({ raiz, modo: "archivos" });
  assert.equal(res.ok, true);
  const s = await servidor(sirveRaiz ? raiz : path.join(raiz, SALIDA), defecto);
  try {
    await fn(await revisarSitio({ base: s.base, raiz, modo: "archivos", paralelo: 4 }), raiz);
  } finally {
    await s.cerrar();
    borrar(raiz);
  }
}

const codigos = (r) => [...new Set(r.fallos.map((f) => f.codigo))].sort();

test("un sitio que sirve solo la salida pasa todas las comprobaciones", async () => {
  await conSitio({}, false, (r) => {
    assert.deepEqual(r.fallos, []);
    assert.equal(r.ok, true);
    assert.equal(r.resumen.positivas, r.resumen.publicos);
    assert.ok(r.resumen.internos >= 8);
    assert.ok(r.resumen.negativas > r.resumen.internos * 10);
  });
});

test("un sitio que sirve el repositorio completo se detecta como exposición", async () => {
  await conSitio({}, true, (r) => {
    assert.equal(r.ok, false);
    assert.ok(codigos(r).includes("EXPOSICION"));
    const rutas = r.fallos.filter((f) => f.codigo === "EXPOSICION").map((f) => f.ruta);
    assert.ok(rutas.includes("/GUIA.md"));
    assert.ok(rutas.some((x) => x.includes("..")), "también por una variante con ..");
    assert.ok(rutas.some((x) => /%[0-9a-f]{2}/i.test(x)), "también por una variante codificada");
    for (const f of r.fallos) assert.equal(/MARCA-INTERNA/.test(f.detalle), false);
  });
});

test("sin página de no encontrado no se juzga nada", async () => {
  await conSitio({ todoEsInicio: true }, false, (r) => {
    assert.equal(r.ok, false);
    assert.deepEqual(codigos(r), ["CONTROL_404"]);
  });
});

test("una respuesta que no se reconoce cuenta como fallo", async () => {
  await conSitio({ listados: true }, false, (r) => {
    assert.equal(r.ok, false);
    assert.deepEqual(codigos(r), ["NEGATIVA_DESCONOCIDA"]);
  });
});

test("una redirección hacia otro sitio cuenta como fallo", async () => {
  await conSitio({ haciaAfuera: true }, false, (r) => {
    assert.equal(r.ok, false);
    assert.ok(codigos(r).includes("NEGATIVA_DESTINO"));
  });
});

test("el tipo de contenido y la cabecera de no indexar se revisan", async () => {
  await conSitio({ tipoFijo: "text/plain" }, false, (r) => {
    assert.deepEqual(codigos(r), ["POSITIVA_TIPO"]);
  });
  await conSitio({ cabeceras: { "x-robots-tag": "noindex" } }, false, (r) => {
    assert.deepEqual(codigos(r), ["NOINDEX_SOBRA"]);
  });
});

test("servir el archivo de cabeceras cuenta como exposición", async () => {
  await conSitio({ sirveCabeceras: true }, false, (r) => {
    assert.deepEqual(r.fallos.map((f) => [f.codigo, f.ruta]), [["EXPOSICION", "/_headers"]]);
  });
});

test("las variantes de una dirección interna", () => {
  const v = variantes("docs/Nota.md", "app");
  for (const esperada of ["/docs/Nota.md", "/docs/Nota.md/", "/DOCS/NOTA.MD", "/docs/nota.md", "/docs/%4eota.md", "/docs/Nota%2emd", "/docs/Nota", "//docs/Nota.md", "/./docs/Nota.md", "/docs/Nota.md?x=1", "/docs%2fNota.md", "/docs%5cNota.md", "/app/../docs/Nota.md", "/app/%2e%2e/docs/Nota.md", "/app/..%2fdocs/Nota.md"]) {
    assert.ok(v.includes(esperada), esperada);
  }
  assert.equal(v[0], "/docs/Nota.md");
  assert.equal(new Set(v).size, v.length);
  assert.ok(variantes("docs/Nota.md", "app", true).length < v.length);
});

test("la base debe ser http o https y el sitio debe responder", async () => {
  await assert.rejects(() => revisarSitio({ base: "ftp://sitio-de-prueba.example" }));
  const raiz = crearArbol({});
  try {
    const r = await revisarSitio({ base: "http://127.0.0.1:9", raiz, modo: "archivos" });
    assert.equal(r.ok, false);
    assert.deepEqual(codigos(r), ["SIN_CONEXION"]);
  } finally {
    borrar(raiz);
  }
});
