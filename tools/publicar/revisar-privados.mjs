#!/usr/bin/env node
// Revisa que el repositorio no nombre negocios ni personas de una lista privada.
//
//   node tools/publicar/revisar-privados.mjs --lista /ruta/fuera/del/repo/lista.txt
//
// La lista (un identificador por línea, "#" para comentarios) vive FUERA del
// repositorio y nunca se copia a él. La salida trae solo rutas, cantidades y
// números de línea: nunca el identificador ni el texto de la línea.
//
// Qué se revisa: todos los archivos versionados, menos las carpetas de negocio
// (son sus páginas públicas, por diseño) y los datos del generador de SEO que
// tienen que nombrarlas. Un archivo público con un identificador es un fallo.
// Uno interno se informa; con --internos-fallan también es un fallo.
//
// Si algún archivo no se pudo leer (un enlace simbólico, un archivo especial,
// uno que falta en disco o uno demasiado grande), la revisión queda INCOMPLETA
// y se informa como fallo: no se da por limpio lo que no se revisó.
//
// Solo lee. No hace llamadas de red.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validar, listarCandidatos, leerArchivoNormal, analizarManifiesto } from "./publicar.mjs";

const RAIZ_POR_DEFECTO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
// Archivos que nombran negocios porque esa es su función.
export const EXENTOS = ["sitemap.xml", "tools/og-hash.json", "tools/seo-lastmod.json", "tools/seo-noindex.json"];
const MIN = 4;
const MAX_ARCHIVO = 64 * 1024 * 1024;

export function analizarListaPrivada(texto) {
  const ids = new Set();
  const cortos = [];
  texto.split(/\r?\n/).forEach((cruda, i) => {
    const l = cruda.trim();
    if (!l || l.startsWith("#")) return;
    if (l.length < MIN) cortos.push(i + 1);
    else ids.add(l.toLowerCase());
  });
  return { ids: [...ids], cortos };
}

function escapar(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Coincide con el identificador entero: no dentro de una palabra más larga.
export function patronDe(ids) {
  if (!ids.length) return null;
  const partes = [...ids].sort((a, b) => b.length - a.length).map(escapar);
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${partes.join("|")})(?![\\p{L}\\p{N}])`, "giu");
}

export function revisarPrivados({ raiz = RAIZ_POR_DEFECTO, identificadores, modo = "auto", exentos = EXENTOS } = {}) {
  const arbol = validar({ raiz, modo });
  if (!arbol.config) return { ok: false, completa: false, motivo: "no se pudo leer la configuración del generador", publicos: [], internos: [], sin_leer: [] };
  const cfg = arbol.config;
  const patron = patronDe(identificadores ?? []);
  if (!patron) return { ok: false, completa: false, motivo: "la lista privada está vacía", publicos: [], internos: [], sin_leer: [] };

  let slugs = [];
  const m = leerArchivoNormal(arbol.raiz, cfg.negocios.manifiesto, MAX_ARCHIVO);
  if (!m.fallo) {
    try {
      slugs = analizarManifiesto(JSON.parse(m.datos.toString("utf8")), cfg.negocios).slugs;
    } catch {
      // sin manifiesto legible no se exime ninguna carpeta
    }
  }
  const deNegocio = new Set(slugs);
  const saltar = new Set([...exentos, cfg.negocios.manifiesto]);
  const publicas = new Set((arbol.publicos ?? []).map((a) => a.ruta));
  // Si la validación falló, no se sabe con certeza qué es público: todo cuenta como público.
  const todoPublico = !arbol.ok;

  const publicos = [];
  const internos = [];
  let revisados = 0;
  const sinLeer = [];
  const noLeido = (p, motivo) => sinLeer.push({ ruta: p.replace(patron, "<identificador>"), motivo });
  const cand = listarCandidatos(arbol.raiz, modo);
  // En modo archivos, los enlaces y archivos especiales no entran en la lista
  // de candidatos: se anotan aquí para que no pasen sin revisar.
  for (const e of cand.especiales) noLeido(e.ruta, e.tipo === "enlace" ? "ENLACE_SIMBOLICO" : "NO_ES_ARCHIVO");
  for (const p of cand.versionados) {
    if (deNegocio.has(p.split("/")[0]) || saltar.has(p)) continue;
    const leido = leerArchivoNormal(arbol.raiz, p, MAX_ARCHIVO);
    if (leido.fallo) {
      noLeido(p, leido.fallo);
      continue;
    }
    revisados++;
    const lineas = [];
    leido.datos
      .toString("utf8")
      .split("\n")
      .forEach((l, i) => {
        patron.lastIndex = 0;
        if (patron.test(l)) lineas.push(i + 1);
      });
    patron.lastIndex = 0;
    const enNombre = patron.test(p);
    patron.lastIndex = 0;
    if (!lineas.length && !enNombre) continue;
    const item = { ruta: p.replace(patron, "<identificador>"), lineas, en_el_nombre: enNombre };
    (todoPublico || publicas.has(p) ? publicos : internos).push(item);
  }
  // "ok" exige las dos cosas: ningún público con identificadores y revisión completa.
  const completa = sinLeer.length === 0;
  return { ok: publicos.length === 0 && completa, completa, motivo: null, publicos, internos, revisados, sin_leer: sinLeer, arbol_valido: arbol.ok };
}

function dentroDe(carpeta, archivo) {
  const rel = path.relative(carpeta, archivo);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  const o = { lista: null, raiz: RAIZ_POR_DEFECTO, modo: "auto", internosFallan: false };
  const argv = process.argv.slice(2);
  let uso = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--lista") o.lista = argv[++i] ?? null;
    else if (a === "--raiz") o.raiz = path.resolve(argv[++i] ?? "");
    else if (a === "--modo") o.modo = argv[++i] ?? "";
    else if (a === "--internos-fallan") o.internosFallan = true;
    else uso = true;
  }
  if (uso || !o.lista || !["auto", "git", "archivos"].includes(o.modo)) {
    console.error("Uso: node tools/publicar/revisar-privados.mjs --lista /ruta/fuera/del/repo/lista.txt [--internos-fallan] [--modo auto|git|archivos] [--raiz carpeta]");
    process.exit(2);
  }
  let raizReal;
  let listaReal;
  try {
    raizReal = fs.realpathSync(o.raiz);
    listaReal = fs.realpathSync(o.lista);
  } catch {
    console.error("ERROR: no existe la raíz o la lista.");
    process.exit(2);
  }
  if (dentroDe(raizReal, listaReal)) {
    console.error("ERROR: la lista privada no puede estar dentro del repositorio. Guardarla afuera.");
    process.exit(2);
  }
  const { ids, cortos } = analizarListaPrivada(fs.readFileSync(listaReal, "utf8"));
  if (cortos.length) console.log(`Aviso: ${cortos.length} línea(s) de la lista tienen menos de ${MIN} caracteres y no se usan.`);
  const res = revisarPrivados({ raiz: raizReal, identificadores: ids, modo: o.modo });
  if (res.motivo) {
    console.error(`ERROR: ${res.motivo}.`);
    process.exit(2);
  }
  const mostrar = (titulo, items) => {
    console.log(`${titulo}: ${items.length} archivo(s), ${items.reduce((t, x) => t + x.lineas.length, 0)} línea(s).`);
    for (const x of items) console.log(`  ${x.ruta}  líneas: ${x.lineas.join(", ") || "-"}${x.en_el_nombre ? "  (también en el nombre del archivo)" : ""}`);
  };
  console.log(`Identificadores en la lista: ${ids.length}. Archivos revisados: ${res.revisados}. Sin leer: ${res.sin_leer.length}.`);
  if (!res.completa) {
    console.log(`REVISIÓN INCOMPLETA: ${res.sin_leer.length} archivo(s) no se pudieron leer y no se revisaron.`);
    for (const x of res.sin_leer) console.log(`  ${x.ruta}  (${x.motivo})`);
  }
  if (!res.arbol_valido) console.log("Aviso: el árbol no pasa la validación del generador; todo se trató como público.");
  mostrar("PÚBLICOS con identificadores (fallo)", res.publicos);
  mostrar("Internos con identificadores", res.internos);
  const hayIdentificadores = res.publicos.length > 0 || (o.internosFallan && res.internos.length > 0);
  if (hayIdentificadores) console.log("Resultado: hay identificadores donde no deben estar.");
  else if (!res.completa) console.log("Resultado: INCOMPLETO. No se encontraron identificadores en lo que se pudo leer, pero hubo archivos sin revisar: no vale como revisión limpia.");
  else console.log("Resultado: ningún archivo público nombra un identificador de la lista. Revisión completa.");
  process.exit(hayIdentificadores || !res.completa ? 1 : 0);
}
