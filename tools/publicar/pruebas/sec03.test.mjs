// Requisitos permanentes de seguridad (SEC-03) que el generador hace cumplir:
//   - ningún archivo público trae algo con forma de credencial;
//   - ningún archivo público nombra un negocio o una persona de la lista privada.
// Todo el contenido es sintético. Las credenciales de mentira se arman por
// partes para que este archivo no contenga ninguna cadena con esa forma.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { validar, construir, SECRETOS, SALIDA } from "../publicar.mjs";
import { revisarPrivados, analizarListaPrivada, patronDe } from "../revisar-privados.mjs";
import { crearArbol, escribir, borrar, codigos, NEGOCIO } from "./andamio.mjs";

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "revisar-privados.mjs");

function conArbol(opciones, fn) {
  const raiz = crearArbol(opciones);
  try {
    return fn(raiz);
  } finally {
    borrar(raiz);
  }
}

const R = (c, n) => c.repeat(n);
// Una muestra por cada forma de la lista, armada por partes.
const MUESTRAS = {
  "clave privada": ["-----BEGIN ", "RSA PRIVATE", " KEY-----"].join(""),
  "cuenta de servicio": ['"private', '_key": "', "abc"].join(""),
  "llave de API de Anthropic": ["sk", "-ant-", R("a", 24)].join(""),
  "llave de API con prefijo sk-": ["sk", "-", R("b", 40)].join(""),
  "llave de pagos en vivo": ["sk", "_live_", R("c", 24)].join(""),
  "llave de Resend": ["re", "_", R("d", 8), "_", R("e", 24)].join(""),
  "secreto de webhook": ["wh", "sec_", R("f", 28)].join(""),
  "token de Polar": ["polar", "_oat_", R("g", 30)].join(""),
  "token de Meta": ["EA", "A", R("h", 120)].join(""),
  "token de GitHub": ["gh", "p_", R("i", 36)].join(""),
  "llave de AWS": ["AK", "IA", R("J", 16)].join(""),
  "token de Slack": ["xo", "xb-", R("1", 12)].join(""),
};

test("SEC-03: cada forma de credencial en un archivo público detiene la generación", () => {
  assert.deepEqual(Object.keys(MUESTRAS).sort(), SECRETOS.map(([n]) => n).sort(), "hay una muestra por cada forma");
  for (const [nombre, muestra] of Object.entries(MUESTRAS)) {
    conArbol({ archivos: { "cfg.js": `window.CFG = { api: "https://api.sitio-de-prueba.example" }; // ${muestra}` } }, (raiz) => {
      const res = construir({ raiz });
      assert.equal(res.ok, false, nombre);
      assert.deepEqual(codigos(res), ["SECRETO_EN_PUBLICO"], nombre);
      const e = res.errores.find((x) => x.detalle.includes(nombre));
      assert.ok(e, `el error dice el tipo: ${nombre}`);
      assert.equal(e.ruta, "cfg.js");
      for (const x of res.errores) assert.equal(x.detalle.includes(muestra), false, "el error no repite el valor");
      assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
    });
  }
});

test("SEC-03: lo que es público por diseño y lo interno no disparan la revisión", () => {
  const publicoPorDiseno = [
    'const cfg = { apiKey: "AIza' + R("k", 35) + '" };',
    'const pago = "https://buy.polar.sh/polar_cl_' + R("m", 40) + '";',
    "const re_intentos = 3; const pre_" + R("n", 30) + " = 1;",
    ".sk-eleton { color: red }",
  ].join("\n");
  conArbol({ archivos: { "cfg.js": publicoPorDiseno } }, (raiz) => {
    assert.deepEqual(validar({ raiz }).errores, []);
  });
  // La misma credencial de mentira en archivos internos: no se publican, no es asunto de esta revisión.
  conArbol({ archivos: { "docs/nota.md": MUESTRAS["llave de API de Anthropic"], "webhook/worker.js": `// ${MUESTRAS["token de Meta"]}\nexport default {};\n` } }, (raiz) => {
    assert.equal(validar({ raiz }).ok, true);
  });
  // En una página de negocio también cuenta.
  conArbol({ archivos: { [`${NEGOCIO}/index.html`]: `<!doctype html><!-- ${MUESTRAS["secreto de webhook"]} -->` } }, (raiz) => {
    assert.deepEqual(codigos(validar({ raiz })), ["SECRETO_EN_PUBLICO"]);
  });
});

// ---------------------------------------------------------------------------
// Lista privada de identificadores

const IDS = ["Taller Ficticio Uno", "persona-inventada", "Ñandú Detalle"];

test("SEC-03: un identificador de la lista privada en un archivo público es un fallo", () => {
  conArbol({ archivos: { "app/index.html": '<!doctype html><script src="../cfg.js"></script><!-- pedido de taller ficticio uno -->' } }, (raiz) => {
    const res = revisarPrivados({ raiz, identificadores: IDS });
    assert.equal(res.ok, false);
    assert.deepEqual(res.publicos, [{ ruta: "app/index.html", lineas: [1], en_el_nombre: false }]);
    assert.deepEqual(res.internos, []);
  });
});

test("SEC-03: en internos se informa; en carpetas de negocio y datos de SEO no cuenta", () => {
  conArbol(
    {
      archivos: {
        "GUIA.md": "# Guía interna de prueba\nMARCA-INTERNA-DE-PRUEBA-0001\nlínea limpia\nnota sobre Persona-Inventada y Ñandú Detalle\n",
        "docs/persona-inventada.md": "sin nada adentro\n",
        [`${NEGOCIO}/index.html`]: '<!doctype html><title>Taller Ficticio Uno</title><script src="../cfg.js"></script>',
        "tools/seo-lastmod.json": '{"persona-inventada":{"d":"2026-01-01"}}',
      },
    },
    (raiz) => {
      const res = revisarPrivados({ raiz, identificadores: IDS });
      assert.equal(res.ok, true);
      assert.deepEqual(res.publicos, []);
      assert.deepEqual(res.internos, [
        { ruta: "GUIA.md", lineas: [4], en_el_nombre: false },
        { ruta: "docs/<identificador>.md", lineas: [], en_el_nombre: true },
      ]);
      assert.equal(JSON.stringify(res).toLowerCase().includes("persona-inventada"), false, "el resultado no repite ningún identificador");
    },
  );
});

test("SEC-03: coincide con el identificador entero, sin importar mayúsculas", () => {
  const p = patronDe(analizarListaPrivada("# comentario\n\nTaller Ficticio Uno\nana\n  persona-inventada  \n").ids);
  const hay = (t) => {
    p.lastIndex = 0;
    return p.test(t);
  };
  assert.equal(hay("pedido de TALLER FICTICIO UNO;"), true);
  assert.equal(hay("(persona-inventada)"), true);
  assert.equal(hay("personainventada"), false);
  assert.equal(hay("superpersona-inventada2"), false);
  assert.equal(hay("ana"), false, "los de menos de cuatro caracteres no se usan");
  assert.deepEqual(analizarListaPrivada("abc\nabcd\n").cortos, [1]);
  assert.equal(patronDe([]), null);
});

test("SEC-03: línea de comandos, la lista vive afuera y la salida no la repite", () => {
  const afuera = fs.mkdtempSync(path.join(os.tmpdir(), "lista-privada-"));
  const lista = path.join(afuera, "lista.txt");
  fs.writeFileSync(lista, IDS.join("\n") + "\n");
  try {
    conArbol({ archivos: { "GUIA.md": "# Guía\nMARCA-INTERNA-DE-PRUEBA-0001\npersona-inventada\n" } }, (raiz) => {
      const limpio = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--lista", lista], { encoding: "utf8" });
      assert.equal(limpio.status, 0, limpio.stderr);
      assert.match(limpio.stdout, /Internos con identificadores: 1 archivo\(s\), 1 línea\(s\)/);
      assert.match(limpio.stdout, /GUIA\.md {2}líneas: 3/);
      const estricto = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--lista", lista, "--internos-fallan"], { encoding: "utf8" });
      assert.equal(estricto.status, 1);
      escribir(raiz, "index.html", "<!doctype html>Ñandú Detalle");
      const mal = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--lista", lista], { encoding: "utf8" });
      assert.equal(mal.status, 1);
      assert.match(mal.stdout, /PÚBLICOS con identificadores \(fallo\): 1 archivo/);
      for (const r of [limpio, estricto, mal]) {
        for (const id of IDS) assert.equal((r.stdout + r.stderr).toLowerCase().includes(id.toLowerCase()), false);
      }
      // Una lista guardada dentro del repositorio se rechaza.
      escribir(raiz, "docs/lista.txt", IDS.join("\n"));
      const adentro = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--lista", path.join(raiz, "docs/lista.txt")], { encoding: "utf8" });
      assert.equal(adentro.status, 2);
      assert.match(adentro.stderr, /no puede estar dentro del repositorio/);
      assert.equal(spawnSync(process.execPath, [CLI, "--raiz", raiz], { encoding: "utf8" }).status, 2);
    });
  } finally {
    borrar(afuera);
  }
});
