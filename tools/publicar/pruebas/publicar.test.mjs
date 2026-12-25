// Pruebas del generador con árboles sintéticos.
//   node --test tools/publicar/pruebas/

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { construir, validar, analizarCabeceras, analizarLista, analizarManifiesto, resolverReferencia, validarConfig, SALIDA, TRABAJO } from "../publicar.mjs";
import { crearArbol, escribir, borrar, listarArchivos, codigos, correrGit, configBase, listaBase, NEGOCIO, MARCA_INTERNA } from "./andamio.mjs";

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "generar.mjs");

function conArbol(opciones, fn) {
  const raiz = crearArbol(opciones);
  try {
    return fn(raiz);
  } finally {
    borrar(raiz);
  }
}

function esperados() {
  return [...listaBase(), `${NEGOCIO}/index.html`, `${NEGOCIO}/og.jpg`, `${NEGOCIO}/reservar.html`, "_headers"].sort();
}

function sinRestos(raiz) {
  const trabajo = path.join(raiz, TRABAJO);
  if (!fs.existsSync(trabajo)) return true;
  return fs.readdirSync(trabajo).every((n) => !/^(tmp|anterior)-/.test(n));
}

// ---------------------------------------------------------------------------

test("caso correcto: la salida tiene solo lo permitido", () => {
  conArbol({}, (raiz) => {
    const res = construir({ raiz });
    assert.deepEqual(res.errores, []);
    assert.equal(res.ok, true);
    assert.deepEqual(listarArchivos(path.join(raiz, SALIDA)), esperados());
    for (const interno of ["GUIA.md", "reglas.rules", "docs/nota.md", "webhook/worker.js", "tools/seo-slugs.json", ".gitignore", ".github/workflows/flujo.yml"]) {
      assert.equal(fs.existsSync(path.join(raiz, SALIDA, interno)), false, interno);
    }
    assert.equal(fs.existsSync(path.join(raiz, TRABAJO, "manifiesto.json")), true);
    assert.equal(fs.existsSync(path.join(raiz, SALIDA, "manifiesto.json")), false);
    assert.ok(sinRestos(raiz));
    const origen = fs.readFileSync(path.join(raiz, "img/logo.png"));
    assert.deepEqual(fs.readFileSync(path.join(raiz, SALIDA, "img/logo.png")), origen);
    assert.equal(fs.readFileSync(path.join(raiz, SALIDA, "_headers"), "utf8"), fs.readFileSync(path.join(raiz, "tools/publicar/cabeceras.txt"), "utf8"));
  });
});

test("una entrada desconocida en la raíz detiene la generación", () => {
  for (const rel of ["notas.txt", "privado/datos.json", "copia-de-index.html", "node_modules/paquete/index.js"]) {
    conArbol({ archivos: { [rel]: "contenido" } }, (raiz) => {
      const res = construir({ raiz });
      assert.equal(res.ok, false, rel);
      assert.deepEqual(codigos(res), ["SIN_CLASIFICAR"], rel);
      assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false, rel);
    });
  }
});

test("un archivo no listado dentro de una carpeta pública no entra", () => {
  for (const rel of ["app/notas.txt", "app/clientes.json", "app/herramienta.js", "img/captura.png", "img/nuevo/icono.svg", "app/Index.html", "app/sw.js.bak"]) {
    conArbol({ archivos: { [rel]: "contenido" } }, (raiz) => {
      const res = construir({ raiz });
      assert.equal(res.ok, false, rel);
      assert.deepEqual(codigos(res), ["SIN_CLASIFICAR"], rel);
      assert.equal(res.errores[0].ruta, rel);
      assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false, rel);
    });
  }
});

test("la lista no puede meter archivos internos ni extensiones no admitidas", () => {
  conArbol({ archivos: { "app/notas.md": "x" }, lista: (l) => [...l, "app/notas.md"].sort() }, (raiz) => {
    const res = construir({ raiz });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("EXTENSION_NO_PERMITIDA"));
  });
  conArbol({ lista: (l) => [...l, "docs/nota.md"].sort() }, (raiz) => {
    const res = construir({ raiz });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("LISTA_INVALIDA"));
  });
  conArbol({ archivos: { "tools/extra.js": "x" }, lista: (l) => [...l, "tools/extra.js"].sort() }, (raiz) => {
    const res = construir({ raiz });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("LISTA_INVALIDA"));
  });
});

test("nombres prohibidos aunque la extensión sea admitida", () => {
  for (const rel of ["app/secret-datos.json", "app/.oculto.js", "_redirects.txt", "img/_borrador.png", "app/credentials.json"]) {
    conArbol({ archivos: { [rel]: "x" }, lista: (l) => [...l, rel].sort() }, (raiz) => {
      const res = construir({ raiz });
      assert.equal(res.ok, false, rel);
      assert.ok(codigos(res).includes("NOMBRE_PROHIBIDO"), `${rel}: ${codigos(res)}`);
      assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false, rel);
    });
  }
});

test("enlaces simbólicos: no se siguen y detienen la generación", () => {
  // Archivo que es un enlace hacia un interno, en modo archivos.
  conArbol({ lista: (l) => [...l, "app/enlace.js"].sort() }, (raiz) => {
    fs.symlinkSync("../GUIA.md", path.join(raiz, "app/enlace.js"));
    const res = construir({ raiz, modo: "archivos" });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("ENLACE_SIMBOLICO"));
    assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
  });
  // El mismo enlace, versionado en git.
  conArbol({ lista: (l) => [...l, "app/enlace.js"].sort() }, (raiz) => {
    fs.symlinkSync("../GUIA.md", path.join(raiz, "app/enlace.js"));
    correrGit(raiz, ["init", "-q"]);
    correrGit(raiz, ["add", "-A"]);
    correrGit(raiz, ["-c", "user.name=prueba", "-c", "user.email=prueba@sitio-de-prueba.example", "commit", "-q", "-m", "inicial"]);
    const res = construir({ raiz, modo: "git" });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("ENLACE_SIMBOLICO"));
    assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
  });
  // Carpeta enlazada sin listar, en modo archivos.
  conArbol({}, (raiz) => {
    fs.symlinkSync("docs", path.join(raiz, "extra"));
    const res = construir({ raiz, modo: "archivos" });
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["ENLACE_SIMBOLICO"]);
  });
  // Carpeta pública reemplazada por un enlace después de versionarla.
  conArbol({ git: true }, (raiz) => {
    fs.renameSync(path.join(raiz, "app"), path.join(raiz, "app-real"));
    fs.symlinkSync("app-real", path.join(raiz, "app"));
    const res = construir({ raiz, modo: "git" });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("ENLACE_SIMBOLICO"));
    assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
  });
});

test("archivos especiales detienen la generación", (t) => {
  conArbol({}, (raiz) => {
    try {
      execFileSync("mkfifo", [path.join(raiz, "app/tubo")]);
    } catch {
      t.skip("no hay mkfifo en este sistema");
      return;
    }
    const res = construir({ raiz, modo: "archivos" });
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["NO_ES_ARCHIVO"]);
  });
});

test("manifiesto de negocios inválido", () => {
  const casos = {
    "no es lista": '{"a":1}',
    "no es json": "[",
    "elemento que no es texto": "[1]",
    repetido: JSON.stringify([NEGOCIO, NEGOCIO]),
    "nombre con mayúsculas": JSON.stringify(["Negocio-Prueba"]),
    "nombre con salto de carpeta": JSON.stringify(["../docs"]),
    "nombre con barra": JSON.stringify(["a/b"]),
    "nombre reservado": JSON.stringify(["admin"]),
  };
  for (const [nombre, contenido] of Object.entries(casos)) {
    conArbol({ archivos: { "tools/seo-slugs.json": contenido } }, (raiz) => {
      const res = construir({ raiz });
      assert.equal(res.ok, false, nombre);
      assert.ok(codigos(res).includes("MANIFIESTO_INVALIDO"), `${nombre}: ${codigos(res)}`);
      assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false, nombre);
    });
  }
});

test("un negocio no puede usar un nombre que ya ocupa el sitio", () => {
  // "index" no está entre los reservados, pero choca con index.html.
  const archivos = { "tools/seo-slugs.json": JSON.stringify([NEGOCIO, "index"]), "index/index.html": "x", "index/og.jpg": "x", "index/reservar.html": "x" };
  conArbol({ archivos }, (raiz) => {
    const res = construir({ raiz });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("MANIFIESTO_INVALIDO"));
  });
  // "img" es una carpeta del sitio: aunque no estuviera reservada, choca.
  conArbol({ archivos: { "tools/seo-slugs.json": JSON.stringify([NEGOCIO, "img"]) }, config: (c) => ({ ...c, negocios: { ...c.negocios, reservados: [] } }) }, (raiz) => {
    const res = construir({ raiz });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("MANIFIESTO_INVALIDO"));
  });
});

test("carpetas de negocio: exactamente sus archivos fijos", () => {
  conArbol({ archivos: { [`${NEGOCIO}/datos.json`]: "{}" } }, (raiz) => {
    const res = construir({ raiz });
    assert.deepEqual(codigos(res), ["NEGOCIO_ARCHIVO_INESPERADO"]);
  });
  conArbol({ archivos: { [`${NEGOCIO}/fotos/uno.jpg`]: "x" } }, (raiz) => {
    const res = construir({ raiz });
    assert.deepEqual(codigos(res), ["NEGOCIO_ARCHIVO_INESPERADO"]);
  });
  conArbol({ archivos: { [`${NEGOCIO}/og.jpg`]: null } }, (raiz) => {
    const res = construir({ raiz });
    assert.deepEqual(codigos(res), ["NEGOCIO_INCOMPLETO"]);
  });
  // Un archivo marcado como opcional puede faltar: avisa y sigue.
  conArbol({ archivos: { [`${NEGOCIO}/og.jpg`]: null }, config: (c) => ({ ...c, negocios: { ...c.negocios, opcionales: ["og.jpg"] } }) }, (raiz) => {
    const res = construir({ raiz });
    assert.equal(res.ok, true);
    assert.deepEqual(res.avisos.filter((a) => a.codigo.startsWith("NEGOCIO")).map((a) => [a.codigo, a.ruta]), [["NEGOCIO_SIN_OPCIONAL", `${NEGOCIO}/og.jpg`]]);
    assert.equal(fs.existsSync(path.join(raiz, SALIDA, NEGOCIO, "index.html")), true);
    assert.equal(fs.existsSync(path.join(raiz, SALIDA, NEGOCIO, "og.jpg")), false);
  });
  // La página del negocio nunca es opcional, aunque la configuración lo intente con otro archivo.
  conArbol({ archivos: { [`${NEGOCIO}/index.html`]: null }, config: (c) => ({ ...c, negocios: { ...c.negocios, opcionales: ["og.jpg"] } }) }, (raiz) => {
    const res = construir({ raiz });
    assert.deepEqual(codigos(res), ["NEGOCIO_INCOMPLETO"]);
  });
  conArbol({ config: (c) => ({ ...c, negocios: { ...c.negocios, opcionales: ["otro.jpg"] } }) }, (raiz) => {
    const res = construir({ raiz });
    assert.deepEqual(codigos(res), ["CONFIG_INVALIDA"]);
  });
  // Negocio en el manifiesto sin carpeta.
  conArbol({ archivos: { "tools/seo-slugs.json": JSON.stringify([NEGOCIO, "otro-negocio-de-prueba"]) } }, (raiz) => {
    const res = construir({ raiz });
    assert.deepEqual(codigos(res), ["NEGOCIO_INCOMPLETO"]);
    assert.equal(res.errores.length, 3);
  });
  // Carpeta con forma de negocio que no está en el manifiesto.
  conArbol({ archivos: { "otro-negocio-de-prueba/index.html": "x" } }, (raiz) => {
    const res = construir({ raiz });
    assert.deepEqual(codigos(res), ["SIN_CLASIFICAR"]);
  });
});

test("salida reproducible", () => {
  let primero;
  conArbol({}, (raiz) => {
    const a = construir({ raiz });
    const manifiestoA = fs.readFileSync(path.join(raiz, TRABAJO, "manifiesto.json"), "utf8");
    const b = construir({ raiz });
    const manifiestoB = fs.readFileSync(path.join(raiz, TRABAJO, "manifiesto.json"), "utf8");
    assert.equal(a.ok && b.ok, true);
    assert.equal(a.resumen.huella, b.resumen.huella);
    assert.equal(manifiestoA, manifiestoB);
    assert.ok(sinRestos(raiz));
    primero = manifiestoA;
  });
  // Otro árbol con el mismo contenido, en otra carpeta y con git: mismo manifiesto.
  conArbol({ git: true }, (raiz) => {
    const c = construir({ raiz, estricto: true });
    assert.deepEqual(c.errores, []);
    assert.equal(fs.readFileSync(path.join(raiz, TRABAJO, "manifiesto.json"), "utf8"), primero);
  });
  // Un cambio de un byte cambia la huella.
  conArbol({ archivos: { "robots.txt": "User-agent: *\nAllow: /\n\n" } }, (raiz) => {
    construir({ raiz });
    assert.notEqual(fs.readFileSync(path.join(raiz, TRABAJO, "manifiesto.json"), "utf8"), primero);
  });
});

test("si falla, la salida anterior queda intacta y no hay salida parcial", () => {
  conArbol({}, (raiz) => {
    assert.equal(construir({ raiz }).ok, true);
    const antes = listarArchivos(path.join(raiz, SALIDA));
    const marca = fs.statSync(path.join(raiz, SALIDA, "index.html")).mtimeMs;
    escribir(raiz, "app/sin-listar.js", "x");
    escribir(raiz, "index.html", "<!doctype html>cambiado");
    const res = construir({ raiz });
    assert.equal(res.ok, false);
    assert.deepEqual(listarArchivos(path.join(raiz, SALIDA)), antes);
    assert.equal(fs.statSync(path.join(raiz, SALIDA, "index.html")).mtimeMs, marca);
    assert.notEqual(fs.readFileSync(path.join(raiz, SALIDA, "index.html"), "utf8"), "<!doctype html>cambiado");
    assert.ok(sinRestos(raiz));
  });
});

test("una salida anterior con archivos de más se reemplaza entera", () => {
  conArbol({}, (raiz) => {
    escribir(raiz, `${SALIDA}/viejo/interno.md`, "resto de una salida anterior");
    const res = construir({ raiz });
    assert.equal(res.ok, true);
    assert.deepEqual(listarArchivos(path.join(raiz, SALIDA)), esperados());
  });
});

test("la carpeta de salida no puede ser un enlace ni salir de la raíz", () => {
  for (const nombre of [SALIDA, TRABAJO]) {
    conArbol({}, (raiz) => {
      const afuera = fs.mkdtempSync(path.join(path.dirname(raiz), "afuera-"));
      try {
        escribir(afuera, "guardar.txt", "no tocar");
        fs.symlinkSync(afuera, path.join(raiz, nombre));
        const res = construir({ raiz, modo: "archivos" });
        assert.equal(res.ok, false, nombre);
        assert.ok(codigos(res).includes("SALIDA_INSEGURA") || codigos(res).includes("ENLACE_SIMBOLICO"), `${nombre}: ${codigos(res)}`);
        assert.deepEqual(listarArchivos(afuera), ["guardar.txt"], nombre);
      } finally {
        borrar(afuera);
      }
    });
  }
  // Un enlace hacia una carpeta de adentro tampoco vale.
  conArbol({}, (raiz) => {
    fs.symlinkSync("app", path.join(raiz, SALIDA));
    const antes = listarArchivos(path.join(raiz, "app"));
    const res = construir({ raiz, modo: "archivos" });
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["SALIDA_INSEGURA"]);
    assert.deepEqual(listarArchivos(path.join(raiz, "app")), antes);
    assert.equal(fs.lstatSync(path.join(raiz, SALIDA)).isSymbolicLink(), true);
  });
  conArbol({}, (raiz) => {
    fs.writeFileSync(path.join(raiz, SALIDA), "soy un archivo");
    const res = construir({ raiz, modo: "archivos" });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("SALIDA_INSEGURA"));
    assert.equal(fs.readFileSync(path.join(raiz, SALIDA), "utf8"), "soy un archivo");
  });
});

test("centinelas", () => {
  // La marca de un archivo interno aparece en uno público.
  conArbol({ archivos: { "app/sw.js": `// ${MARCA_INTERNA}` } }, (raiz) => {
    const res = construir({ raiz });
    assert.deepEqual(codigos(res), ["CENTINELA_EN_PUBLICO"]);
    assert.equal(res.errores[0].ruta, "app/sw.js");
    assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
  });
  // También dentro de un archivo binario.
  conArbol({ archivos: { "img/logo.png": Buffer.concat([Buffer.from([0x89, 0x50]), Buffer.from(MARCA_INTERNA)]) } }, (raiz) => {
    assert.deepEqual(codigos(construir({ raiz })), ["CENTINELA_EN_PUBLICO"]);
  });
  // La marca ya no está en su archivo interno.
  conArbol({ archivos: { "GUIA.md": "# Guía sin la marca\n" } }, (raiz) => {
    assert.deepEqual(codigos(construir({ raiz })), ["CENTINELA_OBSOLETO"]);
  });
  // El archivo del centinela no existe.
  conArbol({ archivos: { "GUIA.md": null } }, (raiz) => {
    assert.deepEqual(codigos(construir({ raiz })), ["CENTINELA_OBSOLETO"]);
  });
  // El centinela apunta a un archivo que no es interno.
  conArbol({ config: (c) => ({ ...c, centinelas: [{ archivo: "cfg.js", texto: "window.CFG" }] }) }, (raiz) => {
    assert.deepEqual(codigos(construir({ raiz })), ["CENTINELA_OBSOLETO"]);
  });
});

test("lista de permitidos: líneas mal formadas y archivos ausentes", () => {
  conArbol({ lista: (l) => [...l, "app/no-existe.js"].sort() }, (raiz) => {
    assert.deepEqual(codigos(construir({ raiz })), ["LISTA_FALTANTE"]);
  });
  const malas = ["./index.html", "app//x.js", "../x.js", "app/../GUIA.md", "/absoluta.js", "App/Index.html", "app\\x.js", "app/x.js ", "app/ x.js", "app/x.js\r", "app/ñ.js", "app/x y.js", "app/%2e%2e/x.js"];
  for (const mala of malas) {
    const { rutas, fallos } = analizarLista(`${mala}\n`);
    assert.equal(rutas.length, 0, JSON.stringify(mala));
    assert.equal(fallos.length, 1, JSON.stringify(mala));
  }
  assert.equal(analizarLista("a.js\na.js\n").fallos.length, 1);
  assert.equal(analizarLista("b.js\na.js\n").fallos.length, 1);
  assert.deepEqual(analizarLista("# comentario\n\na.js\nb/c.js\n"), { rutas: ["a.js", "b/c.js"], fallos: [] });
  conArbol({ lista: () => "index.html\n404.html\n" }, (raiz) => {
    const res = construir({ raiz });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("LISTA_INVALIDA"));
  });
});

test("referencias desde lo público hacia lo interno", () => {
  const casos = {
    "enlace absoluto a docs": ["index.html", '<!doctype html><a href="/docs/nota.md">x</a>'],
    "enlace relativo a la guía": ["app/index.html", '<!doctype html><a href="../GUIA.md">x</a>'],
    "cadena en código": ["app/sw.js", 'fetch("/tools/seo-slugs.json")'],
    "con el dominio del sitio": ["index.html", '<!doctype html><a href="https://sitio-de-prueba.example/webhook/worker.js">x</a>'],
    "con mayúsculas": ["index.html", '<!doctype html><a href="/DOCS/nota.md">x</a>'],
    "en una hoja de estilos": ["index.html", "<!doctype html><style>a{background:url(/tools/fondo.png)}</style>"],
    "con salto de carpeta": ["app/index.html", '<!doctype html><script src="../img/../reglas.rules"></script>'],
  };
  for (const [nombre, [rel, contenido]] of Object.entries(casos)) {
    conArbol({ archivos: { [rel]: contenido } }, (raiz) => {
      const res = construir({ raiz });
      assert.deepEqual(codigos(res), ["REFERENCIA_INTERNA"], nombre);
      assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false, nombre);
    });
  }
  // Otro sitio con una ruta parecida no cuenta.
  conArbol({ archivos: { "index.html": '<!doctype html><a href="https://otro-sitio.example/docs/guia">x</a><a href="app/">y</a>' } }, (raiz) => {
    assert.equal(construir({ raiz }).ok, true);
  });
  // Una excepción revisada a mano se puede declarar.
  conArbol(
    { archivos: { "index.html": '<!doctype html><a href="/docs/nota.md">x</a>' }, config: (c) => ({ ...c, referencias_exentas: ["index.html -> docs/nota.md"] }) },
    (raiz) => {
      assert.equal(construir({ raiz }).ok, true);
    },
  );
  assert.equal(resolverReferencia("../cfg.js", "app/index.html", "https://sitio-de-prueba.example"), "cfg.js");
  assert.equal(resolverReferencia("mailto:alguien@sitio-de-prueba.example", "index.html", "https://sitio-de-prueba.example"), null);
  assert.equal(resolverReferencia("//otro-sitio.example/docs/x", "index.html", "https://sitio-de-prueba.example"), null);
  assert.equal(resolverReferencia("/%64ocs/nota.md", "index.html", "https://sitio-de-prueba.example"), "docs/nota.md");
});

test("una referencia local sin archivo es un aviso, no un error", () => {
  conArbol({ archivos: { "index.html": '<!doctype html><img src="img/no-existe.png"><a href="app/">x</a>' } }, (raiz) => {
    const res = construir({ raiz });
    assert.equal(res.ok, true);
    assert.equal(res.avisos.filter((a) => a.codigo === "REFERENCIA_SIN_ARCHIVO").length, 1);
  });
});

test("modo git: lo que no está versionado no se copia", () => {
  conArbol({ git: true }, (raiz) => {
    escribir(raiz, "app/suelto.js", "x");
    escribir(raiz, "apuntes-privados.txt", "x");
    const res = construir({ raiz });
    assert.equal(res.ok, true);
    assert.equal(res.resumen.modo, "git");
    assert.equal(res.avisos.filter((a) => a.codigo === "SIN_VERSIONAR").length, 2);
    assert.deepEqual(listarArchivos(path.join(raiz, SALIDA)), esperados());
    // En modo estricto, lo mismo detiene la generación.
    const estricto = construir({ raiz, estricto: true });
    assert.equal(estricto.ok, false);
    assert.deepEqual(codigos(estricto), ["SIN_VERSIONAR"]);
  });
  // En la lista pero sin versionar.
  conArbol({ git: true }, (raiz) => {
    escribir(raiz, "app/suelto.js", "x");
    fs.appendFileSync(path.join(raiz, "tools/publicar/permitidos.txt"), "");
    const lista = [...listaBase(), "app/suelto.js"].sort().join("\n") + "\n";
    escribir(raiz, "tools/publicar/permitidos.txt", lista);
    const res = construir({ raiz });
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["LISTA_FALTANTE"]);
  });
  // Cambio sin confirmar: aviso normal, error en estricto.
  conArbol({ git: true }, (raiz) => {
    escribir(raiz, "robots.txt", "User-agent: *\nDisallow:\n");
    assert.equal(construir({ raiz }).ok, true);
    assert.deepEqual(codigos(construir({ raiz, estricto: true })), ["MODIFICADO"]);
  });
  // Las carpetas de salida no cuentan como archivos sin versionar.
  conArbol({ git: true }, (raiz) => {
    assert.equal(construir({ raiz, estricto: true }).ok, true);
    assert.equal(construir({ raiz, estricto: true }).ok, true);
  });
});

test("modo archivos: se ignoran solo los metadatos y las carpetas de salida", () => {
  conArbol({ archivos: { ".wrangler/estado/x.json": "{}" } }, (raiz) => {
    const res = construir({ raiz, modo: "archivos" });
    assert.equal(res.ok, true);
    assert.equal(res.resumen.modo, "archivos");
    assert.equal(construir({ raiz, modo: "archivos" }).ok, true);
  });
  conArbol({ archivos: { ".env": "X=1" } }, (raiz) => {
    assert.deepEqual(codigos(construir({ raiz, modo: "archivos" })), ["SIN_CLASIFICAR"]);
  });
});

test("cabeceras: solo reglas para direcciones de prueba", () => {
  assert.deepEqual(analizarCabeceras("https://:version.:subdomain.workers.dev/*\n  X-Robots-Tag: noindex\n"), []);
  assert.deepEqual(analizarCabeceras("# nota\nhttps://sitio.cuenta.workers.dev/*\n\tX-Robots-Tag: noindex\n"), []);
  const malas = [
    "/*\n  X-Robots-Tag: noindex\n",
    "https://sitio-de-prueba.example/*\n  X-Robots-Tag: noindex\n",
    "https://:version.:subdomain.workers.dev/*\n  Access-Control-Allow-Origin: *\n",
    "https://:version.:subdomain.workers.dev/*\n",
    "  X-Robots-Tag: noindex\n",
    "https://workers.dev.sitio-de-prueba.example/*\n  X-Robots-Tag: noindex\n",
    "",
  ];
  for (const mala of malas) assert.notEqual(analizarCabeceras(mala).length, 0, JSON.stringify(mala));
  conArbol({ archivos: { "tools/publicar/cabeceras.txt": "/*\n  X-Robots-Tag: noindex\n" } }, (raiz) => {
    const res = construir({ raiz });
    assert.deepEqual(codigos(res), ["CABECERAS_INVALIDAS"]);
    assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
  });
});

test("configuración inválida", () => {
  assert.deepEqual(validarConfig(configBase()), []);
  assert.notEqual(validarConfig({ ...configBase(), extra: 1 }).length, 0);
  const sinClave = configBase();
  delete sinClave.centinelas;
  assert.notEqual(validarConfig(sinClave).length, 0);
  assert.notEqual(validarConfig({ ...configBase(), centinelas: [] }).length, 0);
  assert.notEqual(validarConfig({ ...configBase(), sitio: "http://sitio-de-prueba.example" }).length, 0);
  assert.notEqual(validarConfig({ ...configBase(), internos: ["../afuera/"] }).length, 0);
  assert.notEqual(validarConfig({ ...configBase(), lista: "/etc/lista.txt" }).length, 0);
  conArbol({ config: () => "{ no es json" }, (raiz) => {
    assert.deepEqual(codigos(construir({ raiz })), ["CONFIG_INVALIDA"]);
  });
  conArbol({ config: (c) => ({ ...c, desconocida: true }) }, (raiz) => {
    assert.deepEqual(codigos(construir({ raiz })), ["CONFIG_INVALIDA"]);
  });
});

test("límites y archivos obligatorios", () => {
  conArbol({ config: (c) => ({ ...c, limites: { archivos: 20000, bytes_por_archivo: 4 } }) }, (raiz) => {
    assert.deepEqual(codigos(construir({ raiz })), ["LIMITE"]);
  });
  conArbol({ config: (c) => ({ ...c, limites: { archivos: 5, bytes_por_archivo: 26214400 } }) }, (raiz) => {
    assert.deepEqual(codigos(construir({ raiz })), ["LIMITE"]);
  });
  conArbol({ archivos: { "404.html": null }, lista: (l) => l.filter((p) => p !== "404.html") }, (raiz) => {
    assert.deepEqual(codigos(construir({ raiz })), ["REQUERIDO_FALTANTE"]);
  });
});

test("validar no escribe nada", () => {
  conArbol({}, (raiz) => {
    const antes = listarArchivos(raiz);
    assert.equal(validar({ raiz }).ok, true);
    assert.deepEqual(listarArchivos(raiz), antes);
  });
});

test("manifiesto de negocios: analizador", () => {
  const n = configBase().negocios;
  assert.deepEqual(analizarManifiesto(["uno-dos", "tres-cuatro"], n), { slugs: ["uno-dos", "tres-cuatro"], fallos: [] });
  assert.equal(analizarManifiesto("uno-dos", n).fallos.length, 1);
  assert.equal(analizarManifiesto(["ab"], n).fallos.length, 1);
  assert.equal(analizarManifiesto(["-abc"], n).fallos.length, 1);
  assert.equal(analizarManifiesto(["a.b.c"], n).fallos.length, 1);
  assert.equal(analizarManifiesto([null], n).fallos.length, 1);
});

test("línea de comandos: códigos de salida y registro sin contenido de archivos", () => {
  conArbol({}, (raiz) => {
    const bien = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--no-estricto"], { encoding: "utf8" });
    assert.equal(bien.status, 0, bien.stderr);
    assert.match(bien.stdout, /Huella de la salida: [0-9a-f]{64}/);
    assert.equal(bien.stdout.includes(MARCA_INTERNA), false);
    escribir(raiz, "app/sin-listar.js", "x");
    const mal = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--no-estricto"], { encoding: "utf8" });
    assert.equal(mal.status, 1);
    assert.match(mal.stderr, /SIN_CLASIFICAR/);
    const proponer = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--proponer"], { encoding: "utf8" });
    assert.equal(proponer.status, 1);
    assert.match(proponer.stdout, /^app\/sin-listar\.js$/m);
    const uso = spawnSync(process.execPath, [CLI, "--desconocida"], { encoding: "utf8" });
    assert.equal(uso.status, 2);
  });
});
