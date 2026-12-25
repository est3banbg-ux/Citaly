// Regresiones de la revisión de la fase 1 (índice maestro v2, tres hallazgos).
// Cada prueba reproduce un caso que la primera versión aceptaba y no debía.
//   H1: el modo estricto no veía los cambios preparados con "git add".
//   H2: una ruta interna exacta podía responder 200 con un archivo público, o
//       cortar la conexión, y contaba como correcta.
//   H3: los archivos de control se leían siguiendo enlaces simbólicos y los
//       internos versionados no se revisaban.
// Todo el contenido es sintético.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

import { construir, validar, validarConfig, SALIDA } from "../publicar.mjs";
import { revisarSitio } from "../pruebas-http.mjs";
import { crearArbol, escribir, borrar, codigos, correrGit, configBase, listaBase, listarArchivos, MARCA_INTERNA } from "./andamio.mjs";
import { servidor } from "./servidor-de-prueba.mjs";

function conArbol(opciones, fn) {
  const raiz = crearArbol(opciones);
  try {
    return fn(raiz);
  } finally {
    borrar(raiz);
  }
}

const avisos = (res) => [...new Set(res.avisos.map((e) => e.codigo))].sort();
const confirmar = (raiz, mensaje = "cambio") => correrGit(raiz, ["-c", "user.name=prueba", "-c", "user.email=prueba@sitio-de-prueba.example", "commit", "-q", "-m", mensaje]);

// ---------------------------------------------------------------------------
// H1. Modo estricto: cambios preparados y sin preparar

test("H1: un cambio preparado en un archivo público detiene el modo estricto", () => {
  conArbol({ git: true }, (raiz) => {
    escribir(raiz, "cfg.js", 'window.CFG = { api: "https://otra.sitio-de-prueba.example" };');
    correrGit(raiz, ["add", "cfg.js"]);
    const estricto = construir({ raiz, estricto: true });
    assert.equal(estricto.ok, false);
    assert.ok(codigos(estricto).includes("PREPARADO"), String(codigos(estricto)));
    assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false, "no debe quedar salida");
    // Sin modo estricto se avisa y se sigue.
    const normal = validar({ raiz });
    assert.equal(normal.ok, true);
    assert.ok(avisos(normal).includes("PREPARADO"));
  });
});

test("H1: un alta preparada (pública o interna) detiene el modo estricto", () => {
  // Alta de un archivo público que además se agregó a la lista.
  conArbol({ git: true }, (raiz) => {
    escribir(raiz, "app/nuevo.js", "x");
    escribir(raiz, "tools/publicar/permitidos.txt", [...listaBase(), "app/nuevo.js"].sort().join("\n") + "\n");
    correrGit(raiz, ["add", "-A"]);
    const res = construir({ raiz, estricto: true });
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["PREPARADO"]);
    assert.ok(res.errores.some((e) => e.ruta === "app/nuevo.js"));
    assert.ok(res.errores.some((e) => e.ruta === "tools/publicar/permitidos.txt"));
  });
  // Alta de un archivo interno.
  conArbol({ git: true }, (raiz) => {
    escribir(raiz, "docs/otra-nota.md", "nota nueva\n");
    correrGit(raiz, ["add", "docs/otra-nota.md"]);
    const res = validar({ raiz, estricto: true });
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["PREPARADO"]);
  });
});

test("H1: una baja preparada y un cambio preparado y luego editado se detectan", () => {
  conArbol({ git: true }, (raiz) => {
    correrGit(raiz, ["rm", "-q", "--cached", "docs/nota.md"]);
    const res = validar({ raiz, estricto: true });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("PREPARADO"));
  });
  conArbol({ git: true }, (raiz) => {
    escribir(raiz, "robots.txt", "User-agent: *\nDisallow: /a\n");
    correrGit(raiz, ["add", "robots.txt"]);
    escribir(raiz, "robots.txt", "User-agent: *\nDisallow: /b\n");
    const res = validar({ raiz, estricto: true });
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["MODIFICADO", "PREPARADO"]);
  });
});

test("H1: sin ningún commit el modo estricto no puede dar por limpia la copia", () => {
  const raiz = crearArbol({});
  try {
    correrGit(raiz, ["init", "-q"]);
    correrGit(raiz, ["add", "-A"]);
    const res = validar({ raiz, estricto: true });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("SIN_CONFIRMAR"), String(codigos(res)));
  } finally {
    borrar(raiz);
  }
});

test("H1: un cambio escondido al índice no pasa el modo estricto", () => {
  conArbol({ git: true }, (raiz) => {
    correrGit(raiz, ["update-index", "--assume-unchanged", "cfg.js"]);
    escribir(raiz, "cfg.js", 'window.CFG = { api: "https://escondido.sitio-de-prueba.example" };');
    const res = construir({ raiz, estricto: true });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("DISTINTO_DE_HEAD"), String(codigos(res)));
  });
  conArbol({ git: true }, (raiz) => {
    correrGit(raiz, ["update-index", "--skip-worktree", "index.html"]);
    escribir(raiz, "index.html", "<!doctype html>otro contenido");
    const res = validar({ raiz, estricto: true });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("DISTINTO_DE_HEAD"));
  });
});

test("H1: una copia limpia pasa el modo estricto y lo ya confirmado deja de avisar", () => {
  conArbol({ git: true }, (raiz) => {
    escribir(raiz, "cfg.js", 'window.CFG = { api: "https://otra.sitio-de-prueba.example" };');
    correrGit(raiz, ["add", "cfg.js"]);
    assert.equal(validar({ raiz, estricto: true }).ok, false);
    confirmar(raiz);
    const res = construir({ raiz, estricto: true });
    assert.deepEqual(res.errores, []);
    assert.deepEqual(res.avisos.filter((a) => a.codigo !== "REGLA_SIN_USO"), []);
    assert.equal(res.ok, true);
  });
});

// ---------------------------------------------------------------------------
// H2. Rutas internas por HTTP

async function conSitio(defecto, fn) {
  const raiz = crearArbol({});
  const res = construir({ raiz, modo: "archivos" });
  assert.equal(res.ok, true);
  const s = await servidor(path.join(raiz, SALIDA), defecto);
  try {
    await fn(await revisarSitio({ base: s.base, raiz, modo: "archivos", paralelo: 4 }), raiz, s);
  } finally {
    await s.cerrar();
    borrar(raiz);
  }
}

const codigosHttp = (r) => [...new Set(r.fallos.map((f) => f.codigo))].sort();
const publico = (carpeta, nombre) => fs.readFileSync(path.join(carpeta, nombre));

test("H2: una ruta interna exacta que responde 200 con un archivo público es un fallo", async () => {
  await conSitio(
    {
      alPedir: (req, res, ruta, responder, carpeta) => {
        if (req.url === "/GUIA.md") {
          responder(200, publico(carpeta, "index.html"));
          return true;
        }
      },
    },
    (r) => {
      assert.equal(r.ok, false);
      assert.deepEqual(r.fallos.map((f) => [f.codigo, f.ruta]), [["NEGATIVA_EXACTA", "/GUIA.md"]]);
    },
  );
});

test("H2: una ruta interna exacta no puede redirigir, ni siquiera hacia un 404", async () => {
  // Redirige a la portada.
  await conSitio(
    {
      alPedir: (req, res, ruta, responder) => {
        if (req.url === "/reglas.rules") {
          responder(302, "", "text/plain", { location: "/" });
          return true;
        }
      },
    },
    (r) => {
      assert.deepEqual(r.fallos.map((f) => [f.codigo, f.ruta]), [["NEGATIVA_EXACTA", "/reglas.rules"]]);
    },
  );
  // Redirige a otra ruta que sí termina en la página de no encontrado.
  await conSitio(
    {
      alPedir: (req, res, ruta, responder) => {
        if (req.url === "/docs/nota.md") {
          responder(307, "", "text/plain", { location: "/docs/nota" });
          return true;
        }
      },
    },
    (r) => {
      assert.deepEqual(r.fallos.map((f) => [f.codigo, f.ruta]), [["NEGATIVA_EXACTA", "/docs/nota.md"]]);
    },
  );
});

test("H2: una ruta interna exacta con parámetros se juzga igual que sin ellos", async () => {
  await conSitio(
    {
      alPedir: (req, res, ruta, responder, carpeta) => {
        if (req.url === "/GUIA.md?x=1") {
          responder(200, publico(carpeta, "index.html"));
          return true;
        }
      },
    },
    (r) => {
      assert.deepEqual(r.fallos.map((f) => [f.codigo, f.ruta]), [["NEGATIVA_EXACTA", "/GUIA.md?x=1"]]);
    },
  );
});

test("H2: un rechazo distinto de 404 no vale para una ruta interna exacta", async () => {
  await conSitio(
    {
      alPedir: (req, res, ruta, responder) => {
        if (req.url === "/webhook/worker.js") {
          responder(403, "prohibido", "text/plain");
          return true;
        }
      },
    },
    (r) => {
      assert.deepEqual(r.fallos.map((f) => [f.codigo, f.ruta]), [["NEGATIVA_EXACTA", "/webhook/worker.js"]]);
    },
  );
});

test("H2: cortar la conexión en una ruta interna exacta no cuenta como cierre seguro", async () => {
  await conSitio(
    {
      alPedir: (req) => {
        if (req.url === "/GUIA.md") {
          req.socket.destroy();
          return true;
        }
      },
    },
    (r) => {
      assert.equal(r.ok, false);
      assert.deepEqual(r.fallos.map((f) => [f.codigo, f.ruta]), [["NEGATIVA_SIN_RESPUESTA", "/GUIA.md"]]);
    },
  );
});

test("H2: una variante que termina en un archivo público que no le corresponde es un fallo", async () => {
  await conSitio(
    {
      alPedir: (req, res, ruta, responder, carpeta) => {
        if (req.url === "/GUIA.MD") {
          responder(200, publico(carpeta, "index.html"));
          return true;
        }
      },
    },
    (r) => {
      assert.deepEqual(r.fallos.map((f) => [f.codigo, f.ruta]), [["NEGATIVA_PUBLICO_AJENO", "/GUIA.MD"]]);
    },
  );
});

test("H2: un servidor que se cae a mitad de la revisión no deja pasar las negativas", async () => {
  let pedidos = 0;
  await conSitio(
    {
      alPedir: (req) => {
        pedidos++;
        // Responde bien el control y las positivas; después corta todo.
        if (pedidos > 40) {
          req.socket.destroy();
          return true;
        }
      },
    },
    (r) => {
      assert.equal(r.ok, false);
      assert.ok(r.fallos.length > 5);
      for (const f of r.fallos) assert.ok(["NEGATIVA_SIN_RESPUESTA", "POSITIVA_SIN_RESPUESTA", "SIN_CONEXION"].includes(f.codigo), f.codigo);
    },
  );
});

test("H2: el cierre deliberado de una variante mal formada se cuenta aparte y no como éxito silencioso", async () => {
  await conSitio(
    {
      alPedir: (req) => {
        // Solo corta las direcciones con barra invertida codificada.
        if (/%5c/i.test(req.url)) {
          req.socket.destroy();
          return true;
        }
      },
    },
    (r) => {
      assert.deepEqual(r.fallos, []);
      assert.ok(r.resumen.cierres > 0, "los cierres se cuentan");
      assert.equal(r.resumen.cierres, r.resumen.cierres_detalle.length);
      for (const d of r.resumen.cierres_detalle) assert.match(d, /%5c/i);
    },
  );
});

// ---------------------------------------------------------------------------
// H3. Lectura segura de los archivos de control e internos versionados

const CONTROL = [
  ["tools/publicar/config.json", "CONFIG_INVALIDA"],
  ["tools/publicar/permitidos.txt", "LISTA_INVALIDA"],
  ["tools/seo-slugs.json", "MANIFIESTO_INVALIDO"],
  ["tools/publicar/cabeceras.txt", "CABECERAS_INVALIDAS"],
  ["GUIA.md", "CENTINELA_OBSOLETO"],
];

function reemplazarPorEnlace(raiz, rel, afuera) {
  const abs = path.join(raiz, rel);
  const copia = path.join(afuera, rel.replace(/\//g, "__"));
  fs.copyFileSync(abs, copia);
  fs.rmSync(abs);
  fs.symlinkSync(copia, abs);
}

test("H3: un archivo de control reemplazado por un enlace simbólico no se lee (modo git)", () => {
  for (const [rel, codigo] of CONTROL) {
    conArbol({ git: true }, (raiz) => {
      const afuera = fs.mkdtempSync(path.join(os.tmpdir(), "afuera-"));
      try {
        reemplazarPorEnlace(raiz, rel, afuera);
        const res = construir({ raiz });
        assert.equal(res.ok, false, rel);
        assert.ok(codigos(res).includes(codigo), `${rel}: ${codigos(res)}`);
        assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false, rel);
      } finally {
        borrar(afuera);
      }
    });
  }
});

test("H3: lo mismo en modo archivos y con la carpeta de control convertida en enlace", () => {
  for (const [rel, codigo] of CONTROL) {
    conArbol({}, (raiz) => {
      const afuera = fs.mkdtempSync(path.join(os.tmpdir(), "afuera-"));
      try {
        reemplazarPorEnlace(raiz, rel, afuera);
        const res = validar({ raiz, modo: "archivos" });
        assert.equal(res.ok, false, rel);
        assert.ok(codigos(res).includes(codigo) || codigos(res).includes("ENLACE_SIMBOLICO"), `${rel}: ${codigos(res)}`);
      } finally {
        borrar(afuera);
      }
    });
  }
  // La carpeta tools/publicar entera pasa a ser un enlace hacia afuera.
  conArbol({ git: true }, (raiz) => {
    const afuera = fs.mkdtempSync(path.join(os.tmpdir(), "afuera-"));
    try {
      fs.cpSync(path.join(raiz, "tools/publicar"), path.join(afuera, "publicar"), { recursive: true });
      fs.rmSync(path.join(raiz, "tools/publicar"), { recursive: true });
      fs.symlinkSync(path.join(afuera, "publicar"), path.join(raiz, "tools/publicar"));
      const res = validar({ raiz });
      assert.equal(res.ok, false);
      assert.deepEqual(codigos(res), ["CONFIG_INVALIDA"]);
    } finally {
      borrar(afuera);
    }
  });
});

test("H3: un enlace simbólico versionado entre los internos detiene la generación", () => {
  conArbol({ git: true }, (raiz) => {
    fs.symlinkSync("../GUIA.md", path.join(raiz, "docs/atajo.md"));
    correrGit(raiz, ["add", "docs/atajo.md"]);
    confirmar(raiz);
    for (const estricto of [false, true]) {
      const res = construir({ raiz, estricto });
      assert.equal(res.ok, false);
      assert.deepEqual(codigos(res), ["ENLACE_SIMBOLICO"]);
      assert.ok(res.errores.some((e) => e.ruta === "docs/atajo.md"));
    }
  });
  // Un interno versionado como archivo y cambiado en disco por un enlace.
  conArbol({ git: true }, (raiz) => {
    fs.rmSync(path.join(raiz, "webhook/worker.js"));
    fs.symlinkSync("/etc/hostname", path.join(raiz, "webhook/worker.js"));
    const res = validar({ raiz });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("ENLACE_SIMBOLICO"));
  });
  // Una carpeta interna cambiada en disco por un enlace hacia afuera.
  conArbol({ git: true }, (raiz) => {
    const afuera = fs.mkdtempSync(path.join(os.tmpdir(), "afuera-"));
    try {
      escribir(afuera, "nota.md", "de afuera\n");
      fs.rmSync(path.join(raiz, "docs"), { recursive: true });
      fs.symlinkSync(afuera, path.join(raiz, "docs"));
      const res = validar({ raiz });
      assert.equal(res.ok, false);
      assert.ok(codigos(res).includes("ENLACE_SIMBOLICO"));
    } finally {
      borrar(afuera);
    }
  });
});

test("H3: un archivo de control que no es un archivo normal no deja colgada la lectura", (t) => {
  const raiz = crearArbol({});
  try {
    fs.rmSync(path.join(raiz, "tools/publicar/permitidos.txt"));
    try {
      execFileSync("mkfifo", [path.join(raiz, "tools/publicar/permitidos.txt")]);
    } catch {
      t.skip("mkfifo no está disponible");
      return;
    }
    const res = validar({ raiz, modo: "archivos" });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("LISTA_INVALIDA"));
  } finally {
    borrar(raiz);
  }
});

test("H3: tipos y rutas de la configuración", () => {
  const con = (cambio) => {
    const c = configBase();
    cambio(c);
    return validarConfig(c);
  };
  assert.deepEqual(validarConfig(configBase()), []);
  assert.ok(con((c) => delete c.negocios.patron).length > 0, "patrón ausente");
  assert.ok(con((c) => (c.negocios.patron = 7)).length > 0, "patrón que no es texto");
  assert.ok(con((c) => (c.negocios.patron = "")).length > 0, "patrón vacío");
  assert.ok(con((c) => (c.negocios.patron = "[a-z]+")).length > 0, "patrón sin anclas");
  assert.ok(con((c) => (c.negocios.extra = 1)).length > 0, "clave desconocida en negocios");
  assert.ok(con((c) => (c.negocios.reservados = "app")).length > 0);
  assert.ok(con((c) => (c.sitio = 5)).length > 0);
  assert.ok(con((c) => (c.lista = "../permitidos.txt")).length > 0, "lista fuera de la raíz");
  assert.ok(con((c) => (c.cabeceras = "/etc/passwd")).length > 0, "cabeceras con ruta absoluta");
  assert.ok(con((c) => (c.negocios.manifiesto = "tools/../../x.json")).length > 0);
  assert.ok(con((c) => (c.centinelas = [{ archivo: "../GUIA.md", texto: MARCA_INTERNA }])).length > 0, "centinela fuera de la raíz");
  assert.ok(con((c) => (c.centinelas = [{ archivo: "GUIA.md", texto: MARCA_INTERNA, otro: 1 }])).length > 0);
  assert.ok(con((c) => (c.requeridos = ["../index.html"])).length > 0);
  assert.ok(con((c) => (c.requeridos = [7])).length > 0);
  assert.ok(con((c) => (c.limites = { archivos: "20000", bytes_por_archivo: 1 })).length > 0);
  assert.ok(con((c) => (c.limites.otro = 1)).length > 0);
  assert.ok(con((c) => (c.revisar_referencias = ["../x"])).length > 0);
  assert.ok(con((c) => (c.internos = ["docs/", 3])).length > 0);
});

test("H3: contenido de control con el tipo equivocado o demasiado grande", () => {
  conArbol({ archivos: { "tools/seo-slugs.json": '{"0":"negocio-de-prueba"}' } }, (raiz) => {
    assert.ok(codigos(validar({ raiz })).includes("MANIFIESTO_INVALIDO"));
  });
  conArbol({ archivos: { "tools/seo-slugs.json": "[1, null, {}]" } }, (raiz) => {
    assert.ok(codigos(validar({ raiz })).includes("MANIFIESTO_INVALIDO"));
  });
  conArbol({ config: () => "[]" }, (raiz) => {
    assert.deepEqual(codigos(validar({ raiz })), ["CONFIG_INVALIDA"]);
  });
  conArbol({ config: () => "null" }, (raiz) => {
    assert.deepEqual(codigos(validar({ raiz })), ["CONFIG_INVALIDA"]);
  });
  conArbol({ lista: () => "# relleno\n" + "x".repeat(3 * 1024 * 1024) + "\n" }, (raiz) => {
    const res = validar({ raiz });
    assert.ok(codigos(res).includes("LISTA_INVALIDA"));
    assert.ok(res.errores.some((e) => /grande/.test(e.detalle)), "el motivo es el tamaño");
  });
  conArbol({ archivos: { "tools/publicar/cabeceras.txt": Buffer.from([0xff, 0xfe, 0x00, 0x41]) } }, (raiz) => {
    assert.ok(codigos(validar({ raiz })).includes("CABECERAS_INVALIDAS"));
  });
});

test("H3: las comprobaciones HTTP tampoco leen internos a través de enlaces", async () => {
  const raiz = crearArbol({});
  const afuera = fs.mkdtempSync(path.join(os.tmpdir(), "afuera-"));
  try {
    assert.equal(construir({ raiz, modo: "archivos" }).ok, true);
    escribir(afuera, "nota.md", "de afuera\n");
    fs.rmSync(path.join(raiz, "docs/nota.md"));
    fs.symlinkSync(path.join(afuera, "nota.md"), path.join(raiz, "docs/nota.md"));
    const s = await servidor(path.join(raiz, SALIDA));
    try {
      const r = await revisarSitio({ base: s.base, raiz, modo: "archivos" });
      assert.equal(r.ok, false);
      assert.deepEqual(codigosHttp(r), ["ARBOL_INVALIDO"]);
    } finally {
      await s.cerrar();
    }
    assert.deepEqual(listarArchivos(afuera), ["nota.md"]);
  } finally {
    borrar(afuera);
    borrar(raiz);
  }
});
