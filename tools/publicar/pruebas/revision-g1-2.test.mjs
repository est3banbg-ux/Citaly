// Regresiones de la segunda revisión de G1 (coordinador, 13 dic 2026):
//   R4: el modo estricto comparaba contra el último commit solo los archivos
//       públicos. Un archivo de control escondido al índice cambiaba la salida
//       y pasaba limpio.
//   R5: el modo estricto sin repositorio daba la copia por buena con un aviso.
// Y tres huecos que mostró el debilitamiento a propósito de las protecciones.
// Todo el contenido es sintético.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { construir, validar, comprobarSalida, analizarCabeceras, selloDeSalida, SALIDA, TRABAJO } from "../publicar.mjs";
import { revisarSitio } from "../pruebas-http.mjs";
import { crearArbol, escribir, borrar, codigos, correrGit, listaBase } from "./andamio.mjs";
import { servidor } from "./servidor-de-prueba.mjs";

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "generar.mjs");

function conArbol(opciones, fn) {
  const raiz = crearArbol(opciones);
  try {
    return fn(raiz);
  } finally {
    borrar(raiz);
  }
}

const erroresDe = (res, codigo) => res.errores.filter((e) => e.codigo === codigo).map((e) => e.ruta).sort();
const leer = (raiz, rel) => fs.readFileSync(path.join(raiz, rel), "utf8");
const CABECERAS = "tools/publicar/cabeceras.txt";

// ---------------------------------------------------------------------------
// R4. Integridad de los archivos de control en modo estricto

test("R4: el caso del coordinador, cabeceras escondidas al índice con «index»", () => {
  conArbol({ git: true }, (raiz) => {
    correrGit(raiz, ["update-index", "--assume-unchanged", CABECERAS]);
    escribir(raiz, CABECERAS, leer(raiz, CABECERAS).replace("noindex", "index"));
    const res = construir({ raiz, estricto: true });
    assert.equal(res.ok, false);
    assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false, "no se genera ningún archivo de cabeceras");
    // Dos defensas independientes lo detienen: el valor ya no pide no indexar
    // y el archivo no es el del último commit.
    assert.ok(codigos(res).includes("CABECERAS_INVALIDAS"));
    // Sin modo estricto tampoco se acepta una cabecera que diga «index».
    assert.equal(validar({ raiz }).ok, false);
  });
});

test("R4: un cambio válido pero escondido en cualquier archivo de control detiene el modo estricto", () => {
  const casos = [
    [CABECERAS, (t) => t.replace("noindex", "noindex, nofollow")],
    ["tools/publicar/config.json", (t) => t.replace('"css",', '"css", "ico",')],
    ["tools/publicar/permitidos.txt", (t) => "# comentario agregado\n" + t],
    ["tools/seo-slugs.json", (t) => t + "\n"],
    ["GUIA.md", (t) => t + "otra línea\n"],
  ];
  for (const marca of ["--assume-unchanged", "--skip-worktree"]) {
    for (const [rel, cambio] of casos) {
      conArbol({ git: true }, (raiz) => {
        correrGit(raiz, ["update-index", marca, rel]);
        const antes = leer(raiz, rel);
        escribir(raiz, rel, cambio(antes));
        assert.notEqual(leer(raiz, rel), antes, rel);
        // Git no lo reporta: sin la comparación propia pasaría limpio.
        assert.equal(correrGit(raiz, ["status", "--porcelain"]).trim(), "", `${marca} ${rel}`);
        const res = construir({ raiz, estricto: true });
        assert.equal(res.ok, false, `${marca} ${rel}`);
        assert.deepEqual(codigos(res), ["DISTINTO_DE_HEAD"], `${marca} ${rel}`);
        assert.deepEqual(erroresDe(res, "DISTINTO_DE_HEAD"), [rel]);
        assert.match(res.errores[0].detalle, /archivo de control/);
        assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
        // Fuera del modo estricto la construcción local sigue funcionando.
        assert.equal(validar({ raiz }).ok, true, `${marca} ${rel}`);
      });
    }
  }
});

test("R4: también un interno cualquiera, uno borrado y el propio archivo público", () => {
  conArbol({ git: true }, (raiz) => {
    correrGit(raiz, ["update-index", "--assume-unchanged", "docs/nota.md", "webhook/worker.js", "cfg.js"]);
    escribir(raiz, "docs/nota.md", "nota cambiada a escondidas\n");
    fs.rmSync(path.join(raiz, "webhook/worker.js"));
    escribir(raiz, "cfg.js", 'window.CFG = { api: "https://otra.sitio-de-prueba.example" };');
    assert.equal(correrGit(raiz, ["status", "--porcelain"]).trim(), "");
    const res = validar({ raiz, estricto: true });
    assert.equal(res.ok, false);
    assert.deepEqual(erroresDe(res, "DISTINTO_DE_HEAD"), ["cfg.js", "docs/nota.md"]);
    const detalle = Object.fromEntries(res.errores.map((e) => [e.ruta, e.detalle]));
    assert.match(detalle["docs/nota.md"], /archivo interno/);
    assert.match(detalle["cfg.js"], /archivo público/);
    // El borrado sí lo ve la lista de git aunque el archivo esté marcado.
    assert.ok(res.errores.some((e) => e.ruta === "webhook/worker.js"), "el interno borrado también detiene");
  });
});

test("R4: la copia limpia sigue pasando y lo ya reportado por git no se repite", () => {
  conArbol({ git: true }, (raiz) => {
    const res = construir({ raiz, estricto: true });
    assert.deepEqual(res.errores, []);
    assert.equal(res.ok, true);
  });
  conArbol({ git: true }, (raiz) => {
    escribir(raiz, CABECERAS, leer(raiz, CABECERAS).replace("noindex", "noindex, nofollow"));
    assert.deepEqual(codigos(validar({ raiz, estricto: true })), ["MODIFICADO"]);
  });
});

test("R4: la cabecera de no indexar se valida por lo que significa", () => {
  const regla = (valor) => `https://:version.:subdomain.workers.dev/*\n  X-Robots-Tag: ${valor}\n`;
  for (const bien of ["noindex", "NoIndex", "noindex, nofollow", "none", "noindex,noarchive , nosnippet"]) {
    assert.deepEqual(analizarCabeceras(regla(bien)), [], bien);
  }
  for (const mal of ["index", "all", "index, follow", "noindex, index", "nofollow", "noindex, follow", "noindex; index", "max-snippet:-1", "googlebot: noindex"]) {
    assert.ok(analizarCabeceras(regla(mal)).some((f) => /no indexar/.test(f)), mal);
  }
  // Y en la salida ya escrita: un archivo de cabeceras cambiado a mano que
  // además «coincide» con un manifiesto cambiado a mano sigue sin pasar.
  conArbol({}, (raiz) => {
    assert.equal(construir({ raiz }).ok, true);
    const nuevo = regla("index");
    fs.writeFileSync(path.join(raiz, SALIDA, "_headers"), nuevo);
    const rutaM = path.join(raiz, TRABAJO, "manifiesto.json");
    const m = JSON.parse(fs.readFileSync(rutaM, "utf8"));
    const { createHash } = require_crypto();
    m.cabeceras_sha256 = createHash("sha256").update(nuevo).digest("hex");
    m.sello = selloDeSalida(m.huella, m.cabeceras_sha256);
    fs.writeFileSync(rutaM, JSON.stringify(m));
    const c = comprobarSalida({ raiz });
    assert.equal(c.ok, false);
    assert.deepEqual(codigos(c), ["SALIDA_DISTINTA"]);
  });
});

function require_crypto() {
  return process.getBuiltinModule("node:crypto");
}

// ---------------------------------------------------------------------------
// R5. Modo estricto sin repositorio

test("R5: sin repositorio el modo estricto falla cerrado", () => {
  conArbol({}, (raiz) => {
    for (const modo of ["auto", "archivos"]) {
      const res = construir({ raiz, modo, estricto: true });
      assert.equal(res.ok, false, modo);
      assert.deepEqual(codigos(res), ["ESTRICTO_SIN_GIT"], modo);
      assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
    }
    // El trabajo local explícito, sin modo estricto, sigue igual.
    const local = construir({ raiz, modo: "archivos" });
    assert.equal(local.ok, true);
    assert.deepEqual(local.avisos.filter((a) => a.codigo === "ESTRICTO_SIN_GIT"), []);
  });
  // Con repositorio pero pidiendo modo archivos a la fuerza: tampoco.
  conArbol({ git: true }, (raiz) => {
    assert.deepEqual(codigos(validar({ raiz, modo: "archivos", estricto: true })), ["ESTRICTO_SIN_GIT"]);
  });
});

test("R5: la alternativa verificable es el sello de una construcción hecha con repositorio", () => {
  // Construcción verificada: con git, en estricto.
  let sello;
  conArbol({ git: true }, (raiz) => {
    const res = construir({ raiz, estricto: true });
    assert.equal(res.ok, true);
    sello = res.resumen.sello;
    assert.match(sello, /^[0-9a-f]{64}$/);
    assert.equal(JSON.parse(leer(raiz, `${TRABAJO}/manifiesto.json`)).sello, sello);
    assert.equal(comprobarSalida({ raiz }).resumen.sello, sello);
  });
  // La misma copia sin repositorio: pasa solo con ese sello.
  conArbol({}, (raiz) => {
    const res = construir({ raiz, estricto: true, selloEsperado: sello });
    assert.deepEqual(res.errores, []);
    assert.equal(res.ok, true);
    assert.deepEqual(res.avisos.filter((a) => a.codigo === "ESTRICTO_SIN_GIT").length, 1, "queda a la vista que no hubo repositorio");
    assert.equal(res.resumen.sello, sello);
  });
  // Un byte distinto en un archivo público, en las cabeceras o un archivo de más: no pasa.
  const cambios = [
    (raiz) => escribir(raiz, "robots.txt", "User-agent: *\nAllow: /\n\n"),
    (raiz) => escribir(raiz, CABECERAS, leer(raiz, CABECERAS).replace("noindex", "noindex, nofollow")),
    (raiz) => {
      escribir(raiz, "app/nuevo.js", "x");
      escribir(raiz, "tools/publicar/permitidos.txt", [...listaBase(), "app/nuevo.js"].sort().join("\n") + "\n");
    },
  ];
  for (const cambio of cambios) {
    conArbol({}, (raiz) => {
      cambio(raiz);
      const res = construir({ raiz, estricto: true, selloEsperado: sello });
      assert.equal(res.ok, false);
      assert.deepEqual(codigos(res), ["SELLO_DISTINTO"]);
      assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
    });
  }
  // Un sello mal formado no vale como sello.
  conArbol({}, (raiz) => {
    for (const malo of ["", "abc", sello.toUpperCase(), sello + "0", 7]) {
      assert.deepEqual(codigos(validar({ raiz, estricto: true, selloEsperado: malo })), ["SELLO_INVALIDO"], String(malo));
    }
  });
  // Con repositorio el sello, si se da, también se exige.
  conArbol({ git: true }, (raiz) => {
    assert.equal(validar({ raiz, estricto: true, selloEsperado: sello }).ok, true);
    assert.deepEqual(codigos(validar({ raiz, estricto: true, selloEsperado: "0".repeat(64) })), ["SELLO_DISTINTO"]);
  });
});

test("R5: línea de comandos en un servicio de compilación sin repositorio", () => {
  conArbol({}, (raiz) => {
    const entorno = { ...process.env, CI: "true" };
    delete entorno.PUBLICAR_SELLO_ESPERADO;
    const sinNada = spawnSync(process.execPath, [CLI, "--raiz", raiz], { encoding: "utf8", env: entorno });
    assert.equal(sinNada.status, 1);
    assert.match(sinNada.stderr, /ESTRICTO_SIN_GIT/);
    assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
    // Local y explícito.
    const local = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--no-estricto", "--modo", "archivos"], { encoding: "utf8", env: entorno });
    assert.equal(local.status, 0, local.stderr);
    const sello = /Sello de la salida: ([0-9a-f]{64})/.exec(local.stdout)[1];
    // Con el sello, por argumento y por variable de entorno.
    const conSello = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--sello-esperado", sello], { encoding: "utf8", env: entorno });
    assert.equal(conSello.status, 0, conSello.stderr);
    const porEntorno = spawnSync(process.execPath, [CLI, "--raiz", raiz], { encoding: "utf8", env: { ...entorno, PUBLICAR_SELLO_ESPERADO: sello } });
    assert.equal(porEntorno.status, 0, porEntorno.stderr);
    const otro = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--sello-esperado", "f".repeat(64)], { encoding: "utf8", env: entorno });
    assert.equal(otro.status, 1);
    assert.match(otro.stderr, /SELLO_DISTINTO/);
    const comprobar = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--comprobar"], { encoding: "utf8", env: entorno });
    assert.equal(comprobar.status, 0);
    assert.match(comprobar.stdout, new RegExp(`Sello de la salida: ${sello}`));
  });
});

test("toda construcción se comprueba a sí misma antes de darse por buena", () => {
  conArbol({}, (raiz) => {
    // Se simula un disco que escribe mal un archivo después de la copia.
    const original = fs.renameSync;
    fs.renameSync = (a, b) => {
      const r = original(a, b);
      if (String(b).endsWith(`${path.sep}${SALIDA}`)) fs.appendFileSync(path.join(b, "cfg.js"), "//");
      return r;
    };
    let res;
    try {
      res = construir({ raiz });
    } finally {
      fs.renameSync = original;
    }
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["SALIDA_INCONSISTENTE"]);
    assert.equal(res.salida_intacta, false);
    assert.equal(construir({ raiz }).ok, true, "la siguiente corrida lo repara");
  });
});

// ---------------------------------------------------------------------------
// Huecos que mostró el debilitamiento a propósito

test("un enlace simbólico en el índice se rechaza aunque en disco sea un archivo normal", () => {
  conArbol({ git: true }, (raiz) => {
    // Así queda una copia hecha en un sistema que no crea enlaces.
    const huella = correrGit(raiz, ["hash-object", "-w", "GUIA.md"]).trim();
    correrGit(raiz, ["update-index", "--add", "--cacheinfo", `120000,${huella},docs/atajo.md`]);
    correrGit(raiz, ["-c", "user.name=prueba", "-c", "user.email=prueba@sitio-de-prueba.example", "commit", "-q", "-m", "enlace"]);
    escribir(raiz, "docs/atajo.md", "soy un archivo normal en disco\n");
    assert.equal(fs.lstatSync(path.join(raiz, "docs/atajo.md")).isFile(), true);
    const res = validar({ raiz });
    assert.equal(res.ok, false);
    assert.deepEqual(erroresDe(res, "ENLACE_SIMBOLICO"), ["docs/atajo.md"]);
  });
});

test("un archivo de control con bytes que no son texto válido se rechaza aunque estén en un comentario", () => {
  const cuerpo = Buffer.concat([Buffer.from("# comentario con bytes sueltos "), Buffer.from([0xff, 0xfe, 0xc3]), Buffer.from("\n" + listaBase().join("\n") + "\n")]);
  conArbol({ archivos: { "tools/publicar/permitidos.txt": null } }, (raiz) => {
    fs.writeFileSync(path.join(raiz, "tools/publicar/permitidos.txt"), cuerpo);
    const res = validar({ raiz });
    assert.equal(res.ok, false);
    const deLista = res.errores.filter((e) => e.codigo === "LISTA_INVALIDA");
    assert.equal(deLista.length, 1);
    assert.match(deLista[0].detalle, /UTF-8/);
  });
});

test("si el sitio deja de responder, ningún corte se cuenta como cierre deliberado", async () => {
  const raiz = crearArbol({});
  try {
    assert.equal(construir({ raiz, modo: "archivos" }).ok, true);
    let pedidos = 0;
    const s = await servidor(path.join(raiz, SALIDA), {
      alPedir: (req) => {
        pedidos++;
        if (pedidos > 40) {
          req.socket.destroy();
          return true;
        }
      },
    });
    try {
      const r = await revisarSitio({ base: s.base, raiz, modo: "archivos", paralelo: 4 });
      assert.equal(r.ok, false);
      assert.equal(r.resumen.cierres, 0);
      assert.deepEqual(r.resumen.cierres_detalle, []);
      const sinRespuesta = r.fallos.filter((f) => f.codigo === "NEGATIVA_SIN_RESPUESTA").length;
      assert.ok(sinRespuesta > r.resumen.exactas / 2, "las variantes también fallan, no solo las exactas");
    } finally {
      await s.cerrar();
    }
  } finally {
    borrar(raiz);
  }
});
