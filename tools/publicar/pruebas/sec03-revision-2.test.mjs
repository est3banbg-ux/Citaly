// Regresiones de la revisión de SEC-03 por el coordinador (13 dic 2026):
//   - el detector de credenciales dependía de "revisar_referencias" de la
//     configuración: achicar esa lista achicaba el control;
//   - la revisión de identificadores privados informaba como limpia una
//     corrida en la que hubo archivos que no pudo leer.
// Todo el contenido es sintético y las credenciales de mentira se arman por partes.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { validar, construir, SALIDA } from "../publicar.mjs";
import { revisarPrivados } from "../revisar-privados.mjs";
import { crearArbol, borrar, codigos, correrGit, listaBase } from "./andamio.mjs";

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "revisar-privados.mjs");
const LLAVE = ["sk", "-ant-", "a".repeat(24)].join("");
const TOKEN = ["gh", "p_", "b".repeat(36)].join("");

function conArbol(opciones, fn) {
  const raiz = crearArbol(opciones);
  try {
    return fn(raiz);
  } finally {
    borrar(raiz);
  }
}

const secretos = (res) => res.errores.filter((e) => e.codigo === "SECRETO_EN_PUBLICO").map((e) => e.ruta).sort();

// ---------------------------------------------------------------------------
// Detector de credenciales: independiente de la configuración

test("el detector de credenciales no depende de revisar_referencias", () => {
  const cfgJs = `window.CFG = { api: "https://api.sitio-de-prueba.example" }; // ${LLAVE}`;
  for (const lista of [[], ["html"], ["css", "xml"], ["js"]]) {
    conArbol(
      {
        archivos: { "cfg.js": cfgJs },
        config: (c) => {
          c.revisar_referencias = lista;
          return c;
        },
      },
      (raiz) => {
        const res = construir({ raiz });
        assert.equal(res.ok, false, JSON.stringify(lista));
        assert.deepEqual(secretos(res), ["cfg.js"], JSON.stringify(lista));
        assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
      },
    );
  }
});

test("se revisan todos los archivos que van a la salida, sea cual sea su extensión", () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]), Buffer.from(TOKEN, "latin1"), Buffer.from([0, 255, 7])]);
  const casos = {
    "robots.txt": `User-agent: *\nAllow: /\n# ${LLAVE}\n`,
    ".well-known/assetlinks.json": `[{"nota":"${TOKEN}"}]`,
    "img/logo.png": png,
    "app/sw.js": `self.addEventListener('fetch', () => {}); /* ${LLAVE} */`,
    "404.html": `<!doctype html><title>No encontrado</title><!-- ${TOKEN} -->`,
  };
  for (const [ruta, contenido] of Object.entries(casos)) {
    conArbol(
      {
        archivos: { [ruta]: contenido },
        config: (c) => {
          c.revisar_referencias = [];
          return c;
        },
      },
      (raiz) => {
        const res = validar({ raiz });
        assert.equal(res.ok, false, ruta);
        assert.deepEqual(secretos(res), [ruta], ruta);
        for (const e of res.errores) assert.equal(e.detalle.includes(LLAVE) || e.detalle.includes(TOKEN), false);
      },
    );
  }
  // Una extensión nueva admitida para publicar también queda cubierta sin tocar nada más.
  conArbol(
    {
      archivos: { "app/datos.webmanifest": `{"x":"${LLAVE}"}` },
      lista: (l) => [...l, "app/datos.webmanifest"].sort(),
      config: (c) => {
        c.extensiones = [...c.extensiones, "webmanifest"];
        return c;
      },
    },
    (raiz) => {
      assert.deepEqual(secretos(validar({ raiz })), ["app/datos.webmanifest"]);
    },
  );
});

test("el archivo de cabeceras también se revisa", () => {
  conArbol({ archivos: { "tools/publicar/cabeceras.txt": `# ${LLAVE}\nhttps://:version.:subdomain.workers.dev/*\n  X-Robots-Tag: noindex\n` } }, (raiz) => {
    const res = construir({ raiz });
    assert.equal(res.ok, false);
    assert.deepEqual(secretos(res), ["tools/publicar/cabeceras.txt"]);
  });
});

test("los archivos binarios comunes no dan falsas alarmas", () => {
  // 300 KB de bytes fijos que recorren todos los valores, más texto corriente.
  const bytes = Buffer.alloc(300 * 1024);
  let x = 12345;
  for (let i = 0; i < bytes.length; i++) {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    bytes[i] = (x >> 16) & 0xff;
  }
  conArbol({ archivos: { "img/logo.png": Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), bytes]) } }, (raiz) => {
    assert.deepEqual(validar({ raiz }).errores, []);
  });
});

// ---------------------------------------------------------------------------
// Revisión de identificadores privados: incompleta no es limpia

const IDS = ["taller ficticio uno", "persona-inventada"];

test("un archivo que no se pudo leer deja la revisión incompleta y fallida (modo git)", () => {
  // Versionado y borrado del disco.
  conArbol({ git: true }, (raiz) => {
    fs.rmSync(path.join(raiz, "docs/nota.md"));
    const res = revisarPrivados({ raiz, identificadores: IDS });
    assert.equal(res.completa, false);
    assert.equal(res.ok, false, "sin identificadores encontrados, pero no vale como limpia");
    assert.deepEqual(res.publicos, []);
    assert.deepEqual(res.sin_leer, [{ ruta: "docs/nota.md", motivo: "NO_EXISTE" }]);
  });
  // Versionado y cambiado en disco por un enlace hacia afuera.
  conArbol({ git: true }, (raiz) => {
    const afuera = fs.mkdtempSync(path.join(os.tmpdir(), "afuera-"));
    try {
      fs.writeFileSync(path.join(afuera, "nota.md"), "persona-inventada\n");
      fs.rmSync(path.join(raiz, "docs/nota.md"));
      fs.symlinkSync(path.join(afuera, "nota.md"), path.join(raiz, "docs/nota.md"));
      const res = revisarPrivados({ raiz, identificadores: IDS });
      assert.equal(res.ok, false);
      assert.equal(res.completa, false);
      assert.deepEqual(res.sin_leer, [{ ruta: "docs/nota.md", motivo: "ENLACE_SIMBOLICO" }]);
      assert.deepEqual(res.internos, [], "no se lee a través del enlace");
    } finally {
      borrar(afuera);
    }
  });
});

test("en modo archivos los enlaces y archivos especiales también cuentan como no revisados", () => {
  conArbol({}, (raiz) => {
    fs.symlinkSync("../GUIA.md", path.join(raiz, "docs/atajo.md"));
    const res = revisarPrivados({ raiz, identificadores: IDS, modo: "archivos" });
    assert.equal(res.ok, false);
    assert.equal(res.completa, false);
    assert.deepEqual(res.sin_leer, [{ ruta: "docs/atajo.md", motivo: "ENLACE_SIMBOLICO" }]);
  });
  // El nombre del archivo no leído tampoco repite un identificador.
  conArbol({}, (raiz) => {
    fs.symlinkSync("../GUIA.md", path.join(raiz, "docs/persona-inventada.md"));
    const res = revisarPrivados({ raiz, identificadores: IDS, modo: "archivos" });
    assert.deepEqual(res.sin_leer, [{ ruta: "docs/<identificador>.md", motivo: "ENLACE_SIMBOLICO" }]);
  });
});

test("una revisión completa y limpia lo dice; una incompleta sale con error y sin la palabra «completa»", () => {
  const afuera = fs.mkdtempSync(path.join(os.tmpdir(), "lista-privada-"));
  const lista = path.join(afuera, "lista.txt");
  fs.writeFileSync(lista, IDS.join("\n") + "\n");
  try {
    conArbol({ git: true }, (raiz) => {
      const limpia = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--lista", lista], { encoding: "utf8" });
      assert.equal(limpia.status, 0, limpia.stderr);
      assert.match(limpia.stdout, /Sin leer: 0\./);
      assert.match(limpia.stdout, /Revisión completa\./);
      fs.rmSync(path.join(raiz, "docs/nota.md"));
      const incompleta = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--lista", lista], { encoding: "utf8" });
      assert.equal(incompleta.status, 1);
      assert.match(incompleta.stdout, /REVISIÓN INCOMPLETA: 1 archivo/);
      assert.match(incompleta.stdout, /docs\/nota\.md {2}\(NO_EXISTE\)/);
      assert.match(incompleta.stdout, /Resultado: INCOMPLETO/);
      assert.equal(/Revisión completa/.test(incompleta.stdout), false);
      assert.equal(/ningún archivo público nombra/.test(incompleta.stdout), false);
    });
    // Sin problemas de lectura y con un identificador en un público: sigue fallando por eso.
    conArbol({ archivos: { "index.html": "<!doctype html>Taller Ficticio Uno" } }, (raiz) => {
      const res = revisarPrivados({ raiz, identificadores: IDS });
      assert.equal(res.completa, true);
      assert.equal(res.ok, false);
    });
  } finally {
    borrar(afuera);
  }
});
