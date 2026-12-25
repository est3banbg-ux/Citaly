// Pruebas de lo que la revisión pidió mirar además de los tres hallazgos:
// consistencia entre dist/ y el manifiesto, construcciones simultáneas,
// tratamiento de errores e imagen opcional de los negocios.
// Todo el contenido es sintético.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { construir, validar, comprobarSalida, SALIDA, TRABAJO } from "../publicar.mjs";
import { normalizarRuta, destinosPublicos } from "../pruebas-http.mjs";
import { crearArbol, escribir, borrar, codigos, listarArchivos, NEGOCIO } from "./andamio.mjs";

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "generar.mjs");
const MANIFIESTO = "manifiesto.json";

function conArbol(opciones, fn) {
  const raiz = crearArbol(opciones);
  try {
    return fn(raiz);
  } finally {
    borrar(raiz);
  }
}

const restos = (raiz) => (fs.existsSync(path.join(raiz, TRABAJO)) ? fs.readdirSync(path.join(raiz, TRABAJO)).filter((n) => n !== MANIFIESTO) : []);
const leerManifiesto = (raiz) => fs.readFileSync(path.join(raiz, TRABAJO, MANIFIESTO), "utf8");

// ---------------------------------------------------------------------------
// Salida y manifiesto

test("la salida y el manifiesto corresponden y no quedan restos ni candado", () => {
  conArbol({}, (raiz) => {
    const res = construir({ raiz });
    assert.equal(res.ok, true);
    assert.equal(res.salida_intacta, true);
    assert.deepEqual(restos(raiz), []);
    const c = comprobarSalida({ raiz });
    assert.deepEqual(c.errores, []);
    assert.equal(c.resumen.huella, res.resumen.huella);
    assert.equal(c.resumen.publicos, res.resumen.publicos);
  });
});

test("si el manifiesto no se puede reemplazar, la salida anterior vuelve a su lugar", () => {
  conArbol({}, (raiz) => {
    assert.equal(construir({ raiz }).ok, true);
    const antes = listarArchivos(path.join(raiz, SALIDA));
    const manifiestoAntes = leerManifiesto(raiz);
    // Se simula un fallo del sistema justo al poner el manifiesto nuevo, que
    // es el último de los tres renombres.
    escribir(raiz, "robots.txt", "User-agent: *\nDisallow: /nuevo\n");
    const original = fs.renameSync;
    let llamadas = 0;
    fs.renameSync = (a, b) => {
      llamadas++;
      if (String(b).endsWith(MANIFIESTO)) {
        const e = new Error("fallo simulado al reemplazar el manifiesto");
        e.code = "EIO";
        throw e;
      }
      return original(a, b);
    };
    let res;
    try {
      res = construir({ raiz });
    } finally {
      fs.renameSync = original;
    }
    assert.ok(llamadas >= 3, "se llegó hasta el reemplazo del manifiesto");
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["ESCRITURA"]);
    assert.equal(res.salida_intacta, true);
    assert.deepEqual(listarArchivos(path.join(raiz, SALIDA)), antes);
    assert.equal(fs.readFileSync(path.join(raiz, SALIDA, "robots.txt"), "utf8"), "User-agent: *\nAllow: /\n", "la salida es la anterior");
    assert.equal(leerManifiesto(raiz), manifiestoAntes);
    assert.deepEqual(restos(raiz), []);
    assert.equal(comprobarSalida({ raiz }).ok, true, "la pareja anterior sigue siendo coherente");
    // Y la siguiente corrida funciona.
    assert.equal(construir({ raiz }).ok, true);
    assert.equal(fs.readFileSync(path.join(raiz, SALIDA, "robots.txt"), "utf8"), "User-agent: *\nDisallow: /nuevo\n");
    assert.equal(comprobarSalida({ raiz }).ok, true);
  });
});

test("si ni siquiera se puede deshacer, el resultado lo dice con todas las letras", () => {
  conArbol({}, (raiz) => {
    assert.equal(construir({ raiz }).ok, true);
    escribir(raiz, "robots.txt", "User-agent: *\nDisallow: /nuevo\n");
    const original = fs.renameSync;
    let roto = false;
    fs.renameSync = (a, b) => {
      if (String(b).endsWith(MANIFIESTO)) roto = true;
      if (roto) {
        const e = new Error("fallo simulado");
        e.code = "EIO";
        throw e;
      }
      return original(a, b);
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
    // La comprobación de la salida detecta el estado a medias.
    assert.equal(comprobarSalida({ raiz }).ok, false);
    // La siguiente corrida lo repara.
    assert.equal(construir({ raiz }).ok, true);
    assert.equal(comprobarSalida({ raiz }).ok, true);
    assert.deepEqual(restos(raiz), []);
  });
});

test("un manifiesto anterior que no es un archivo normal detiene el reemplazo antes de tocar nada", () => {
  conArbol({}, (raiz) => {
    fs.mkdirSync(path.join(raiz, TRABAJO, MANIFIESTO), { recursive: true });
    const res = construir({ raiz });
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["SALIDA_INSEGURA"]);
    assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
    assert.equal(res.salida_intacta, true);
  });
});

test("comprobarSalida detecta archivos de más, de menos, cambiados y un manifiesto que no corresponde", () => {
  const casos = [
    ["archivo de más", (raiz) => escribir(raiz, `${SALIDA}/docs/nota.md`, "interno colado"), "SALIDA_DISTINTA"],
    ["archivo de menos", (raiz) => fs.rmSync(path.join(raiz, SALIDA, "cfg.js")), "SALIDA_DISTINTA"],
    ["un byte cambiado", (raiz) => fs.appendFileSync(path.join(raiz, SALIDA, "index.html"), " "), "SALIDA_DISTINTA"],
    ["cabeceras cambiadas", (raiz) => fs.appendFileSync(path.join(raiz, SALIDA, "_headers"), "#\n"), "SALIDA_DISTINTA"],
    ["enlace en la salida", (raiz) => fs.symlinkSync("../GUIA.md", path.join(raiz, SALIDA, "atajo.txt")), "SALIDA_DISTINTA"],
    ["manifiesto de otra construcción", (raiz) => {
      const m = JSON.parse(leerManifiesto(raiz));
      m.archivos[0].sha256 = "0".repeat(64);
      fs.writeFileSync(path.join(raiz, TRABAJO, MANIFIESTO), JSON.stringify(m));
    }, "SALIDA_DISTINTA"],
    ["manifiesto truncado", (raiz) => fs.writeFileSync(path.join(raiz, TRABAJO, MANIFIESTO), '{"version":1,"archi'), "MANIFIESTO_SALIDA"],
    ["manifiesto ausente", (raiz) => fs.rmSync(path.join(raiz, TRABAJO, MANIFIESTO)), "MANIFIESTO_SALIDA"],
    ["salida ausente", (raiz) => fs.rmSync(path.join(raiz, SALIDA), { recursive: true }), "SALIDA_AUSENTE"],
  ];
  for (const [nombre, romper, codigo] of casos) {
    conArbol({}, (raiz) => {
      assert.equal(construir({ raiz }).ok, true);
      assert.equal(comprobarSalida({ raiz }).ok, true, nombre);
      const antes = listarArchivos(raiz);
      romper(raiz);
      const despues = listarArchivos(raiz);
      const c = comprobarSalida({ raiz });
      assert.equal(c.ok, false, nombre);
      assert.ok(codigos(c).includes(codigo), `${nombre}: ${codigos(c)}`);
      assert.deepEqual(listarArchivos(raiz), despues, "comprobar no escribe nada");
      assert.notDeepEqual(antes, null);
    });
  }
});

test("línea de comandos: --comprobar", () => {
  conArbol({}, (raiz) => {
    const sinSalida = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--comprobar"], { encoding: "utf8" });
    assert.equal(sinSalida.status, 1);
    assert.equal(spawnSync(process.execPath, [CLI, "--raiz", raiz, "--no-estricto"], { encoding: "utf8" }).status, 0);
    const bien = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--comprobar"], { encoding: "utf8" });
    assert.equal(bien.status, 0, bien.stderr);
    assert.match(bien.stdout, /La salida coincide con su manifiesto: \d+ archivos/);
    fs.appendFileSync(path.join(raiz, SALIDA, "cfg.js"), "//");
    const mal = spawnSync(process.execPath, [CLI, "--raiz", raiz, "--comprobar"], { encoding: "utf8" });
    assert.equal(mal.status, 1);
    assert.match(mal.stderr, /SALIDA_DISTINTA/);
    assert.equal(spawnSync(process.execPath, [CLI, "--raiz", raiz, "--comprobar", "--proponer"], { encoding: "utf8" }).status, 2);
  });
});

// ---------------------------------------------------------------------------
// Construcciones simultáneas

test("con una construcción en curso, otra se detiene sin tocar la salida", () => {
  conArbol({}, (raiz) => {
    assert.equal(construir({ raiz }).ok, true);
    const antes = leerManifiesto(raiz);
    escribir(raiz, "robots.txt", "User-agent: *\nDisallow: /nuevo\n");
    // Candado de un proceso que sí existe: el padre de esta prueba.
    fs.writeFileSync(path.join(raiz, TRABAJO, "candado"), `${process.ppid}\n`);
    const res = construir({ raiz });
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["EN_CURSO"]);
    assert.equal(res.salida_intacta, true);
    assert.equal(leerManifiesto(raiz), antes);
    assert.equal(fs.readFileSync(path.join(raiz, SALIDA, "robots.txt"), "utf8"), "User-agent: *\nAllow: /\n");
    assert.equal(fs.existsSync(path.join(raiz, TRABAJO, "candado")), true, "no se lleva el candado ajeno");
  });
});

test("un candado abandonado no bloquea para siempre, y uno que no es archivo sí detiene", () => {
  conArbol({}, (raiz) => {
    fs.mkdirSync(path.join(raiz, TRABAJO));
    // Un proceso que ya terminó.
    const muerto = spawnSync(process.execPath, ["-e", "process.stdout.write(String(process.pid))"], { encoding: "utf8" }).stdout;
    fs.writeFileSync(path.join(raiz, TRABAJO, "candado"), `${muerto}\n`);
    escribir(raiz, `${TRABAJO}/tmp-999-resto/viejo.txt`, "resto de una corrida interrumpida");
    const res = construir({ raiz });
    assert.equal(res.ok, true);
    assert.deepEqual(restos(raiz), []);
  });
  conArbol({}, (raiz) => {
    fs.mkdirSync(path.join(raiz, TRABAJO, "candado"), { recursive: true });
    const res = construir({ raiz });
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["EN_CURSO"]);
    assert.equal(fs.existsSync(path.join(raiz, SALIDA)), false);
  });
});

test("la salida que otra construcción mueve justo mientras se mira cuenta como ausente, no rompe", () => {
  conArbol({}, (raiz) => {
    assert.equal(construir({ raiz }).ok, true);
    const dist = path.join(raiz, SALIDA);
    const original = fs.realpathSync;
    let veces = 0;
    fs.realpathSync = Object.assign((p, ...r) => {
      if (p === dist && veces++ === 0) throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
      return original(p, ...r);
    }, original);
    try {
      assert.equal(construir({ raiz }).ok, true);
    } finally {
      fs.realpathSync = original;
    }
    assert.ok(veces >= 1, "la prueba sí pasó por ahí");
    assert.deepEqual(comprobarSalida({ raiz }).errores, []);
  });
});

test("ocho construcciones lanzadas a la vez dejan una salida coherente", async () => {
  const raiz = crearArbol({});
  try {
    const correr = () =>
      new Promise((resolve) => {
        const h = spawn(process.execPath, [CLI, "--raiz", raiz, "--no-estricto"], { stdio: ["ignore", "pipe", "pipe"] });
        let err = "";
        h.stderr.on("data", (d) => (err += d));
        h.on("close", (codigo) => resolve({ codigo, err }));
      });
    for (let ronda = 0; ronda < 3; ronda++) {
      const resultados = await Promise.all(Array.from({ length: 8 }, correr));
      const bien = resultados.filter((r) => r.codigo === 0).length;
      const enCurso = resultados.filter((r) => r.codigo === 1 && /EN_CURSO/.test(r.err)).length;
      assert.ok(bien >= 1, "al menos una termina");
      assert.equal(bien + enCurso, 8, `las demás se detienen por el candado: ${JSON.stringify(resultados.map((r) => [r.codigo, r.err.slice(0, 80)]))}`);
      const c = comprobarSalida({ raiz });
      assert.deepEqual(c.errores, []);
      assert.deepEqual(restos(raiz), []);
    }
  } finally {
    borrar(raiz);
  }
});

// ---------------------------------------------------------------------------
// Imagen opcional de los negocios

const conOpcional = (c) => {
  c.negocios.opcionales = ["og.jpg"];
  return c;
};
const pagina = (imagen) => `<!doctype html><meta property="og:image" content="${imagen}"><meta property="og:image:width" content="1200"><script src="../cfg.js"></script>`;
const avisosDe = (res, codigo) => res.avisos.filter((a) => a.codigo === codigo).map((a) => a.ruta).sort();

test("negocio sin imagen: se avisa aparte cuando su vista previa queda apuntando a un archivo que no va a existir", () => {
  conArbol(
    {
      config: conOpcional,
      archivos: {
        [`${NEGOCIO}/og.jpg`]: null,
        [`${NEGOCIO}/index.html`]: pagina(`https://sitio-de-prueba.example/${NEGOCIO}/og.jpg?v=abc123`),
        [`${NEGOCIO}/reservar.html`]: pagina(`https://sitio-de-prueba.example/${NEGOCIO}/og.jpg?v=abc123`),
      },
    },
    (raiz) => {
      const res = construir({ raiz });
      assert.equal(res.ok, true, "sigue generando");
      assert.deepEqual(avisosDe(res, "NEGOCIO_SIN_OPCIONAL"), [`${NEGOCIO}/og.jpg`]);
      assert.deepEqual(avisosDe(res, "NEGOCIO_SIN_VISTA_PREVIA"), [`${NEGOCIO}/index.html`, `${NEGOCIO}/reservar.html`]);
      assert.equal(res.resumen.negocios_sin_opcional, 1);
      // La referencia rota también aparece entre las referencias sin archivo.
      assert.ok(res.avisos.some((a) => a.codigo === "REFERENCIA_SIN_ARCHIVO" && a.ruta === `${NEGOCIO}/index.html`));
    },
  );
});

test("negocio sin imagen pero con una vista previa que sí existe: solo el aviso del opcional", () => {
  conArbol(
    {
      config: conOpcional,
      archivos: {
        [`${NEGOCIO}/og.jpg`]: null,
        [`${NEGOCIO}/index.html`]: pagina("https://sitio-de-prueba.example/img/logo.png"),
        [`${NEGOCIO}/reservar.html`]: pagina("/img/logo.png"),
      },
    },
    (raiz) => {
      const res = validar({ raiz });
      assert.equal(res.ok, true);
      assert.deepEqual(avisosDe(res, "NEGOCIO_SIN_OPCIONAL"), [`${NEGOCIO}/og.jpg`]);
      assert.deepEqual(avisosDe(res, "NEGOCIO_SIN_VISTA_PREVIA"), []);
    },
  );
});

test("la imagen opcional no tapa otros fallos de la carpeta del negocio", () => {
  // Falta la imagen y además una página fija: sigue siendo error.
  conArbol({ config: conOpcional, archivos: { [`${NEGOCIO}/og.jpg`]: null, [`${NEGOCIO}/reservar.html`]: null } }, (raiz) => {
    const res = validar({ raiz });
    assert.equal(res.ok, false);
    assert.deepEqual(codigos(res), ["NEGOCIO_INCOMPLETO"]);
  });
  // La imagen existe pero es un enlace simbólico: error, no aviso.
  conArbol({ config: conOpcional, archivos: { [`${NEGOCIO}/og.jpg`]: null } }, (raiz) => {
    fs.symlinkSync("../img/logo.png", path.join(raiz, NEGOCIO, "og.jpg"));
    const res = validar({ raiz, modo: "archivos" });
    assert.equal(res.ok, false);
    assert.ok(codigos(res).includes("ENLACE_SIMBOLICO"));
  });
  // Con la imagen presente no hay avisos de negocio.
  conArbol({ config: conOpcional }, (raiz) => {
    const res = validar({ raiz });
    assert.deepEqual(avisosDe(res, "NEGOCIO_SIN_OPCIONAL"), []);
    assert.equal(res.resumen.negocios_sin_opcional, 0);
  });
  // Sin "opcionales" en la configuración, la imagen que falta es un error.
  conArbol({ archivos: { [`${NEGOCIO}/og.jpg`]: null } }, (raiz) => {
    assert.deepEqual(codigos(validar({ raiz })), ["NEGOCIO_INCOMPLETO"]);
  });
});

// ---------------------------------------------------------------------------
// Ayudas de las comprobaciones HTTP

test("normalización de direcciones y destinos públicos legítimos", () => {
  assert.equal(normalizarRuta("/docs/Nota.md?x=1"), "docs/Nota.md");
  assert.equal(normalizarRuta("//docs/./Nota.md"), "docs/Nota.md");
  assert.equal(normalizarRuta("/app/../docs/Nota.md"), "docs/Nota.md");
  assert.equal(normalizarRuta("/app/%2e%2e/docs%2fNota%2emd"), "docs/Nota.md");
  assert.equal(normalizarRuta("/docs%5cNota.md"), "docs/Nota.md");
  assert.equal(normalizarRuta("/../../x"), "x");
  assert.equal(normalizarRuta("/"), "");
  assert.equal(normalizarRuta("/%zz"), null);
  const publicas = new Set(["index.html", "app/index.html", "privacidad.html", "cfg.js"]);
  const existe = (p) => publicas.has(p);
  assert.deepEqual(destinosPublicos("/", existe), ["index.html"]);
  assert.deepEqual(destinosPublicos("/app/", existe), ["app/index.html"]);
  assert.deepEqual(destinosPublicos("/privacidad", existe), ["privacidad.html"]);
  assert.deepEqual(destinosPublicos("/x/../cfg.js?v=2", existe), ["cfg.js"]);
  assert.deepEqual(destinosPublicos("/GUIA.MD", existe), []);
  assert.deepEqual(destinosPublicos("/docs/nota.md", existe), []);
  assert.deepEqual(destinosPublicos("/%zz", existe), []);
});
