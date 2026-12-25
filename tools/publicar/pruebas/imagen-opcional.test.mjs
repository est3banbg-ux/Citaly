// Decisión de Esteban del 13 dic 2026: si a un negocio le falta su imagen de
// vista previa, se avisa y se publica igual. Sus dos páginas, incluida la de
// reservas, salen completas. Todo el contenido es sintético.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { construir, comprobarSalida, SALIDA } from "../publicar.mjs";
import { crearArbol, borrar, NEGOCIO } from "./andamio.mjs";

test("sin imagen de vista previa el negocio se publica igual, con su página de reservas intacta", () => {
  const raiz = crearArbol({
    config: (c) => {
      c.negocios.opcionales = ["og.jpg"];
      return c;
    },
    archivos: { [`${NEGOCIO}/og.jpg`]: null },
  });
  try {
    for (const estricto of [false]) {
      const res = construir({ raiz, estricto });
      assert.equal(res.ok, true);
      assert.deepEqual(res.errores, []);
      assert.deepEqual(res.avisos.filter((a) => a.codigo === "NEGOCIO_SIN_OPCIONAL").map((a) => a.ruta), [`${NEGOCIO}/og.jpg`]);
    }
    for (const pagina of ["index.html", "reservar.html"]) {
      assert.deepEqual(fs.readFileSync(path.join(raiz, SALIDA, NEGOCIO, pagina)), fs.readFileSync(path.join(raiz, NEGOCIO, pagina)), pagina);
    }
    assert.equal(fs.existsSync(path.join(raiz, SALIDA, NEGOCIO, "og.jpg")), false);
    assert.equal(comprobarSalida({ raiz }).ok, true);
  } finally {
    borrar(raiz);
  }
});
