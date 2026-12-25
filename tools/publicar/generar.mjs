#!/usr/bin/env node
// Línea de comandos del generador de la salida pública.
//
//   node tools/publicar/generar.mjs                 valida y genera dist/
//   node tools/publicar/generar.mjs --solo-validar  valida sin escribir nada
//   node tools/publicar/generar.mjs --estricto      falla también ante archivos
//                                                   sin versionar o sin confirmar
//   node tools/publicar/generar.mjs --proponer      muestra las rutas sin clasificar
//                                                   para revisarlas a mano
//   node tools/publicar/generar.mjs --comprobar     revisa que dist/ y el manifiesto
//                                                   correspondan a la misma construcción
//   node tools/publicar/generar.mjs --sello-esperado <sha256>
//                                                   la salida debe coincidir con el sello de
//                                                   una construcción verificada (obligatorio
//                                                   en modo estricto si no hay repositorio)
//
// No despliega ni hace llamadas de red. Sale con 0 si todo pasó y con 1 si no.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { construir, validar, comprobarSalida, formatear, SALIDA, TRABAJO } from "./publicar.mjs";

const RAIZ_POR_DEFECTO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

function leerArgumentos(argv) {
  const o = { raiz: RAIZ_POR_DEFECTO, modo: "auto", estricto: null, soloValidar: false, proponer: false, comprobar: false, selloEsperado: process.env.PUBLICAR_SELLO_ESPERADO || null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--estricto") o.estricto = true;
    else if (a === "--no-estricto") o.estricto = false;
    else if (a === "--solo-validar") o.soloValidar = true;
    else if (a === "--proponer") o.proponer = true;
    else if (a === "--comprobar") o.comprobar = true;
    else if (a === "--sello-esperado") o.selloEsperado = argv[++i] ?? "";
    else if (a === "--raiz") o.raiz = path.resolve(argv[++i] ?? "");
    else if (a === "--modo") o.modo = argv[++i] ?? "";
    else return null;
  }
  if (!["auto", "git", "archivos"].includes(o.modo)) return null;
  if (o.comprobar && (o.soloValidar || o.proponer)) return null;
  // En un servicio de compilación el árbol viene de una copia limpia: ahí
  // cualquier archivo de más es una señal de problema y detiene la generación.
  if (o.estricto === null) o.estricto = process.env.CI === "true" || process.env.WORKERS_CI === "1";
  return o;
}

const o = leerArgumentos(process.argv.slice(2));
if (!o) {
  console.error("Uso: node tools/publicar/generar.mjs [--solo-validar | --proponer | --comprobar] [--estricto|--no-estricto] [--sello-esperado sha256] [--modo auto|git|archivos] [--raiz carpeta]");
  process.exit(2);
}

if (o.comprobar) {
  const c = comprobarSalida({ raiz: o.raiz });
  for (const l of formatear(c.errores, "ERROR")) console.error(l);
  if (!c.ok) {
    console.error(`La carpeta ${SALIDA}/ y ${TRABAJO}/manifiesto.json no corresponden: ${c.errores.length} error(es). Regenerar antes de usar la salida.`);
    process.exit(1);
  }
  console.log(`La salida coincide con su manifiesto: ${c.resumen.publicos} archivos, ${c.resumen.bytes} bytes.`);
  console.log(`Huella de la salida: ${c.resumen.huella}`);
  console.log(`Sello de la salida: ${c.resumen.sello}`);
  process.exit(0);
}

const opciones = { raiz: o.raiz, modo: o.modo, estricto: o.estricto, selloEsperado: o.selloEsperado };
const res = o.soloValidar || o.proponer ? validar(opciones) : construir(opciones);

for (const l of formatear(res.avisos, "Aviso")) console.log(l);
for (const l of formatear(res.errores, "ERROR")) console.error(l);

if (o.proponer) {
  const sinClasificar = res.errores.filter((e) => e.codigo === "SIN_CLASIFICAR").map((e) => e.ruta).sort();
  console.log(`Rutas sin clasificar: ${sinClasificar.length}. Revisar el contenido de cada una antes de agregarla a la lista o a internos.`);
  for (const p of sinClasificar) console.log(p);
}

if (res.resumen) {
  const s = res.resumen;
  console.log(`Modo: ${s.modo}${o.estricto ? " (estricto)" : ""}`);
  console.log(`Candidatos: ${s.candidatos}. Internos omitidos: ${s.internos}.`);
  console.log(`Públicos: ${s.publicos} (${s.de_la_lista} de la lista y ${s.de_negocios} de ${s.negocios} negocios), ${s.bytes} bytes.`);
  if (s.negocios_sin_opcional) console.log(`Negocios sin su imagen opcional: ${s.negocios_sin_opcional}.`);
  console.log(`Huella de la salida: ${s.huella}`);
  if (s.sello) console.log(`Sello de la salida: ${s.sello}`);
}

if (!res.ok) {
  if (res.salida_intacta === false) {
    console.error(`No se generó la salida: ${res.errores.length} error(es). ATENCIÓN: la carpeta ${SALIDA}/ quedó a medio reemplazar. No usarla: volver a generar.`);
  } else {
    console.error(`No se generó la salida: ${res.errores.length} error(es). La carpeta ${SALIDA}/ anterior, si existía, quedó como estaba.`);
  }
  process.exit(1);
}
if (o.soloValidar || o.proponer) {
  console.log("Validación correcta. No se escribió nada.");
} else {
  console.log(`Salida generada en ${SALIDA}/ (más el archivo de cabeceras). Manifiesto en ${TRABAJO}/manifiesto.json.`);
}
