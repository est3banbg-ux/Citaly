// Genera la salida pública del sitio (dist/) a partir de una lista de permitidos.
//
// Regla central: lo que no está clasificado detiene la generación. Un archivo
// nuevo no se publica por estar dentro de una carpeta pública: tiene que estar
// en la lista (tools/publicar/permitidos.txt) o pertenecer a una carpeta de
// negocio del manifiesto SEO. Todo lo demás es interno o es un error.
//
// Solo usa módulos estándar de Node. No hace ninguna llamada de red.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

export const SALIDA = "dist";
export const TRABAJO = ".publicar";
export const RUTA_CONFIG = "tools/publicar/config.json";
export const NOMBRE_CABECERAS = "_headers";

// Entradas de la raíz que nunca se recorren ni se copian: metadatos del
// repositorio y carpetas de salida de esta herramienta o de Wrangler.
const IGNORAR_EN_RAIZ = new Set([".git", SALIDA, TRABAJO, ".wrangler"]);

const RUTA_PUBLICA = /^[a-z0-9._-]+(?:\/[a-z0-9._-]+)*$/;
const MAX_LISTADOS = 25;
// Tamaño máximo de un archivo de control (configuración, lista, manifiesto de
// negocios y cabeceras). Son archivos chicos: uno enorme es señal de problema.
const MAX_CONTROL = 2 * 1024 * 1024;
// Tope para leer un archivo interno que solo se consulta (centinelas).
const MAX_INTERNO = 64 * 1024 * 1024;
const NOMBRE_CANDADO = "candado";

// Formas de credenciales que nunca deben salir en un archivo público. La
// lista es fija a propósito: no se puede aflojar desde la configuración. Se
// informa el archivo y el tipo, nunca el valor. Las llaves que son públicas
// por diseño (la llave web de Firebase, los enlaces de pago) no están aquí.
export const SECRETOS = [
  ["clave privada", /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
  ["cuenta de servicio", /"private_key"\s*:\s*"/],
  ["llave de API de Anthropic", /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ["llave de API con prefijo sk-", /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}/],
  ["llave de pagos en vivo", /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}/],
  ["llave de Resend", /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}/],
  ["secreto de webhook", /\bwhsec_[A-Za-z0-9+/=]{20,}/],
  ["token de Polar", /\bpolar_(?!cl_)[a-z]{2,4}_[A-Za-z0-9]{16,}/],
  ["token de Meta", /\bEAA[A-Za-z0-9]{90,}/],
  ["token de GitHub", /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})/],
  ["llave de AWS", /\bAKIA[0-9A-Z]{16}\b/],
  ["token de Slack", /\bxox[baprs]-[A-Za-z0-9-]{10,}/],
];
const NOMBRE_MANIFIESTO = "manifiesto.json";

class Recolector {
  constructor() {
    this.errores = [];
    this.avisos = [];
  }
  error(codigo, ruta, detalle = "") {
    this.errores.push({ codigo, ruta, detalle });
  }
  aviso(codigo, ruta, detalle = "") {
    this.avisos.push({ codigo, ruta, detalle });
  }
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function esObjeto(x) {
  return x !== null && typeof x === "object" && !Array.isArray(x);
}

function listaDeTextos(x) {
  return Array.isArray(x) && x.every((s) => typeof s === "string" && s.length > 0);
}

// ---------------------------------------------------------------------------
// Configuración

const CLAVES_CONFIG = [
  "version",
  "sitio",
  "lista",
  "cabeceras",
  "negocios",
  "internos",
  "extensiones",
  "nombres_prohibidos",
  "requeridos",
  "centinelas",
  "limites",
  "revisar_referencias",
  "referencias_exentas",
];

const CLAVES_NEGOCIOS = ["manifiesto", "patron", "archivos", "opcionales", "reservados"];

export function validarConfig(cfg) {
  const fallos = [];
  if (!esObjeto(cfg)) return ["la configuración no es un objeto"];
  for (const k of Object.keys(cfg)) {
    if (!CLAVES_CONFIG.includes(k)) fallos.push(`clave desconocida: ${k}`);
  }
  for (const k of CLAVES_CONFIG) {
    if (!(k in cfg)) fallos.push(`falta la clave: ${k}`);
  }
  if (fallos.length) return fallos;

  if (cfg.version !== 1) fallos.push("version debe ser 1");
  if (typeof cfg.sitio !== "string") {
    fallos.push("sitio debe ser texto");
  } else {
    try {
      const u = new URL(cfg.sitio);
      if (u.protocol !== "https:" || u.pathname !== "/" || u.search || u.hash || u.username || u.password) {
        fallos.push("sitio debe ser un origen https sin ruta");
      }
    } catch {
      fallos.push("sitio no es una dirección válida");
    }
  }
  for (const k of ["lista", "cabeceras"]) {
    if (typeof cfg[k] !== "string" || !rutaRelativaSegura(cfg[k])) fallos.push(`${k} debe ser una ruta relativa`);
  }
  const n = cfg.negocios;
  if (!esObjeto(n)) {
    fallos.push("negocios debe ser un objeto");
  } else {
    for (const k of Object.keys(n)) {
      if (!CLAVES_NEGOCIOS.includes(k)) fallos.push(`negocios: clave desconocida: ${k}`);
    }
    if (typeof n.manifiesto !== "string" || !rutaRelativaSegura(n.manifiesto)) fallos.push("negocios.manifiesto inválido");
    // Sin esta revisión de tipo, un patrón ausente se convertía en una
    // expresión vacía, que acepta cualquier nombre.
    if (typeof n.patron !== "string" || n.patron.length < 3 || n.patron.length > 200 || !n.patron.startsWith("^") || !n.patron.endsWith("$")) {
      fallos.push("negocios.patron debe ser un texto con ancla de inicio y de fin");
    } else {
      try {
        new RegExp(n.patron);
      } catch {
        fallos.push("negocios.patron no es una expresión válida");
      }
    }
    if (!listaDeTextos(n.archivos) || n.archivos.length === 0) fallos.push("negocios.archivos inválido");
    else if (n.archivos.some((a) => a.includes("/") || !RUTA_PUBLICA.test(a))) fallos.push("negocios.archivos solo admite nombres simples");
    if (!listaDeTextos(n.reservados)) fallos.push("negocios.reservados inválido");
    // Archivos fijos que pueden faltar sin detener la generación (por ejemplo,
    // una imagen de vista previa que todavía no se dibujó).
    if (n.opcionales !== undefined) {
      if (!listaDeTextos(n.opcionales)) fallos.push("negocios.opcionales inválido");
      else if (listaDeTextos(n.archivos) && n.opcionales.some((a) => !n.archivos.includes(a))) fallos.push("negocios.opcionales debe ser parte de negocios.archivos");
    }
  }
  if (!listaDeTextos(cfg.internos) || cfg.internos.length === 0) fallos.push("internos inválido");
  else {
    for (const e of cfg.internos) {
      const limpio = e.endsWith("/") ? e.slice(0, -1) : e;
      if (!rutaRelativaSegura(limpio)) fallos.push(`internos: entrada inválida: ${e}`);
    }
  }
  if (!listaDeTextos(cfg.extensiones) || cfg.extensiones.some((e) => !/^[a-z0-9]+$/.test(e))) fallos.push("extensiones inválido");
  if (!listaDeTextos(cfg.nombres_prohibidos)) fallos.push("nombres_prohibidos inválido");
  else {
    for (const p of cfg.nombres_prohibidos) {
      try {
        new RegExp(p, "i");
      } catch {
        fallos.push(`nombres_prohibidos: expresión inválida: ${p}`);
      }
    }
  }
  if (!listaDeTextos(cfg.requeridos) || cfg.requeridos.some((q) => !rutaRelativaSegura(q) || !RUTA_PUBLICA.test(q))) fallos.push("requeridos inválido");
  if (!Array.isArray(cfg.centinelas) || cfg.centinelas.length === 0) fallos.push("centinelas no puede estar vacío");
  else {
    for (const c of cfg.centinelas) {
      if (!esObjeto(c) || typeof c.archivo !== "string" || typeof c.texto !== "string" || c.texto.length < 8) {
        fallos.push("centinelas: cada uno necesita archivo y un texto de 8 caracteres o más");
      } else if (!rutaRelativaSegura(c.archivo)) {
        fallos.push("centinelas: el archivo debe ser una ruta relativa dentro de la raíz");
      } else if (Object.keys(c).length !== 2) {
        fallos.push("centinelas: solo se admiten las claves archivo y texto");
      }
    }
  }
  const l = cfg.limites;
  if (!esObjeto(l) || !Number.isInteger(l.archivos) || !Number.isInteger(l.bytes_por_archivo) || l.archivos < 1 || l.bytes_por_archivo < 1) {
    fallos.push("limites inválido");
  } else if (Object.keys(l).length !== 2) {
    fallos.push("limites: solo se admiten las claves archivos y bytes_por_archivo");
  }
  if (!listaDeTextos(cfg.revisar_referencias) || cfg.revisar_referencias.some((e) => !/^[a-z0-9]+$/.test(e))) fallos.push("revisar_referencias inválido");
  if (!Array.isArray(cfg.referencias_exentas) || !cfg.referencias_exentas.every((s) => typeof s === "string")) {
    fallos.push("referencias_exentas inválido");
  }
  return fallos;
}

// Ruta relativa, con barras normales, sin segmentos vacíos ni de punto.
function rutaRelativaSegura(p) {
  if (typeof p !== "string" || p.length === 0 || p.length > 1024) return false;
  if (p.startsWith("/") || p.includes("\\") || /[\u0000-\u001f\u007f]/.test(p)) return false;
  return p.split("/").every((s) => s.length > 0 && s !== "." && s !== "..");
}

// Lee un archivo de control como texto. Usa la misma lectura segura que los
// archivos públicos: no sigue enlaces simbólicos (ni en el archivo ni en sus
// carpetas), no lee tuberías ni dispositivos, y tiene tope de tamaño.
// Devuelve { texto } o { fallo } con un motivo legible.
const MOTIVOS = {
  NO_EXISTE: "no existe",
  ENLACE_SIMBOLICO: "es un enlace simbólico o está dentro de una carpeta enlazada",
  NO_ES_ARCHIVO: "no es un archivo normal",
  DEMASIADO_GRANDE: "es demasiado grande para un archivo de control",
  NO_ES_TEXTO: "no es texto UTF-8 válido",
};

function leerControl(raiz, rel) {
  const leido = leerArchivoNormal(raiz, rel, MAX_CONTROL);
  if (leido.fallo) return { fallo: MOTIVOS[leido.fallo] ?? leido.fallo };
  try {
    return { texto: new TextDecoder("utf-8", { fatal: true }).decode(leido.datos) };
  } catch {
    return { fallo: MOTIVOS.NO_ES_TEXTO };
  }
}

// ---------------------------------------------------------------------------
// Lista de permitidos, manifiesto de negocios y cabeceras

export function analizarLista(texto) {
  const fallos = [];
  const rutas = [];
  const vistas = new Set();
  let anterior = null;
  const lineas = texto.split("\n");
  for (let i = 0; i < lineas.length; i++) {
    const cruda = lineas[i];
    if (cruda === "" || cruda.startsWith("#")) continue;
    const n = i + 1;
    if (cruda !== cruda.trim() || cruda.includes("\r")) {
      fallos.push({ ruta: cruda.trim(), detalle: `línea ${n}: espacios o retorno de carro` });
      continue;
    }
    if (!rutaRelativaSegura(cruda) || !RUTA_PUBLICA.test(cruda)) {
      fallos.push({ ruta: cruda, detalle: `línea ${n}: ruta no normalizada o con caracteres no permitidos` });
      continue;
    }
    if (vistas.has(cruda)) {
      fallos.push({ ruta: cruda, detalle: `línea ${n}: repetida` });
      continue;
    }
    if (anterior !== null && cruda < anterior) {
      fallos.push({ ruta: cruda, detalle: `línea ${n}: fuera de orden` });
    }
    anterior = cruda;
    vistas.add(cruda);
    rutas.push(cruda);
  }
  return { rutas, fallos };
}

export function analizarManifiesto(datos, negocios) {
  const fallos = [];
  if (!Array.isArray(datos)) return { slugs: [], fallos: ["no es una lista"] };
  const patron = new RegExp(negocios.patron);
  const reservados = new Set(negocios.reservados);
  const vistos = new Set();
  const slugs = [];
  datos.forEach((x, i) => {
    if (typeof x !== "string") {
      fallos.push(`posición ${i}: no es texto`);
      return;
    }
    if (!patron.test(x)) {
      fallos.push(`posición ${i}: nombre no válido`);
      return;
    }
    if (reservados.has(x)) {
      fallos.push(`posición ${i}: nombre reservado`);
      return;
    }
    if (vistos.has(x)) {
      fallos.push(`posición ${i}: repetido`);
      return;
    }
    vistos.add(x);
    slugs.push(x);
  });
  return { slugs, fallos };
}

const DIRECTIVAS_NO_INDEXAR = new Set(["noindex", "nofollow", "noarchive", "nosnippet", "noimageindex", "none"]);

// Sello de una salida: una sola huella que cubre los archivos públicos y el
// archivo de cabeceras. Sirve para comprobar, sin repositorio, que lo que se
// va a publicar es exactamente lo que produjo una construcción verificada.
export function selloDeSalida(huella, cabecerasSha256) {
  return sha256(Buffer.from(`citaly-salida-v1\n${huella}\n${cabecerasSha256}\n`, "utf8"));
}

// Solo se aceptan reglas por anfitrión de workers.dev y solo la cabecera
// X-Robots-Tag: así ninguna regla puede marcar el dominio de producción.
export function analizarCabeceras(texto) {
  const fallos = [];
  let reglas = 0;
  let enRegla = false;
  let cabecerasDeLaRegla = 0;
  const lineas = texto.split("\n");
  const cerrar = (n) => {
    if (enRegla && cabecerasDeLaRegla === 0) fallos.push(`línea ${n}: regla sin cabeceras`);
  };
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    const n = i + 1;
    if (l.length > 2000) fallos.push(`línea ${n}: supera 2000 caracteres`);
    if (l.trim() === "" || l.trimStart().startsWith("#")) continue;
    if (/^\s/.test(l)) {
      if (!enRegla) {
        fallos.push(`línea ${n}: cabecera sin regla`);
        continue;
      }
      const m = /^\s+([A-Za-z0-9-]+):\s*(.+)$/.exec(l);
      if (!m) fallos.push(`línea ${n}: cabecera mal formada`);
      else if (m[1].toLowerCase() !== "x-robots-tag") fallos.push(`línea ${n}: solo se admite X-Robots-Tag`);
      else {
        // El único propósito de estas reglas es pedir que NO se indexe. Un
        // valor como "index" o "all" haría lo contrario con la misma cabecera.
        const directivas = m[2].split(",").map((d) => d.trim().toLowerCase());
        const sirven = directivas.every((d) => DIRECTIVAS_NO_INDEXAR.has(d)) && (directivas.includes("noindex") || directivas.includes("none"));
        if (!sirven) fallos.push(`línea ${n}: X-Robots-Tag debe pedir no indexar (noindex) y nada que lo contradiga`);
        else cabecerasDeLaRegla++;
      }
    } else {
      cerrar(n);
      enRegla = true;
      cabecerasDeLaRegla = 0;
      reglas++;
      if (!/^https:\/\/[:a-z0-9-]+(?:\.[:a-z0-9-]+)*\.workers\.dev\/\*$/.test(l)) {
        fallos.push(`línea ${n}: la regla debe ser un anfitrión de workers.dev con /*`);
      }
    }
  }
  cerrar(lineas.length);
  if (reglas === 0) fallos.push("no hay reglas");
  if (reglas > 100) fallos.push("más de 100 reglas");
  return fallos;
}

// ---------------------------------------------------------------------------
// Candidatos: qué archivos existen

function hayGit(raiz) {
  try {
    return fs.lstatSync(path.join(raiz, ".git")).isDirectory() || fs.lstatSync(path.join(raiz, ".git")).isFile();
  } catch {
    return false;
  }
}

// Las consultas a git son de solo lectura. GIT_OPTIONAL_LOCKS=0 evita que git
// reescriba el índice al refrescarlo, y se apaga el vigilante de archivos para
// que una configuración local no pueda lanzar otro programa desde aquí.
function git(raiz, args) {
  return execFileSync("git", ["-c", "core.fsmonitor=", "-c", "core.quotePath=false", "-C", raiz, ...args], {
    encoding: "buffer",
    maxBuffer: 256 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
  });
}

function gitOpcional(raiz, args) {
  try {
    return git(raiz, args);
  } catch {
    return null;
  }
}

// Huella de un contenido tal como la guarda git (objeto "blob").
function huellaGit(datos, formato) {
  const h = crypto.createHash(formato === "sha256" ? "sha256" : "sha1");
  h.update(`blob ${datos.length}\0`);
  h.update(datos);
  return h.digest("hex");
}

function separarNulos(buf) {
  return buf
    .toString("utf8")
    .split("\0")
    .filter((s) => s.length > 0);
}

function recorrer(raiz) {
  const archivos = [];
  const especiales = [];
  const pila = [""];
  while (pila.length) {
    const rel = pila.pop();
    const abs = path.join(raiz, rel);
    const entradas = fs.readdirSync(abs, { withFileTypes: true });
    for (const e of entradas) {
      if (rel === "" && IGNORAR_EN_RAIZ.has(e.name)) continue;
      const hijo = rel === "" ? e.name : `${rel}/${e.name}`;
      if (e.isSymbolicLink()) especiales.push({ ruta: hijo, tipo: "enlace" });
      else if (e.isDirectory()) pila.push(hijo);
      else if (e.isFile()) archivos.push(hijo);
      else especiales.push({ ruta: hijo, tipo: "especial" });
    }
  }
  archivos.sort();
  return { archivos, especiales };
}

export function listarCandidatos(raiz, modo = "auto") {
  const usarGit = modo === "git" || (modo === "auto" && hayGit(raiz));
  if (!usarGit) {
    const { archivos, especiales } = recorrer(raiz);
    return { modo: "archivos", versionados: archivos, sinVersionar: [], modificados: [], preparados: [], conflictos: [], hayHead: null, modos: new Map(), arbolHead: new Map(), formato: null, especiales };
  }
  const fuera = (p) => IGNORAR_EN_RAIZ.has(p.split("/")[0]);
  // Índice con modo y etapa: "<modo> <huella> <etapa>\t<ruta>".
  const modos = new Map();
  const conflictos = new Set();
  for (const linea of separarNulos(git(raiz, ["ls-files", "-z", "--cached", "--stage"]))) {
    const tab = linea.indexOf("\t");
    if (tab < 0) continue;
    const [modo, , etapa] = linea.slice(0, tab).split(" ");
    const ruta = linea.slice(tab + 1);
    if (fuera(ruta)) continue;
    modos.set(ruta, modo);
    if (etapa !== "0") conflictos.add(ruta);
  }
  const versionados = [...modos.keys()].sort();
  const sinVersionar = separarNulos(git(raiz, ["ls-files", "-z", "--others", "--exclude-standard"])).filter((p) => !fuera(p));
  // Sin preparar: diferencias entre el índice y los archivos en disco.
  const modificados = separarNulos(git(raiz, ["ls-files", "-z", "--modified"])).filter((p) => !fuera(p));
  sinVersionar.sort();

  // Preparados: diferencias entre el último commit y el índice (lo que
  // "git add" o "git rm" ya anotaron). "ls-files --modified" no las ve.
  const hayHead = gitOpcional(raiz, ["rev-parse", "--verify", "--quiet", "HEAD^{commit}"]) !== null;
  const preparados = [];
  const arbolHead = new Map();
  let formato = "sha1";
  if (hayHead) {
    const campos = separarNulos(git(raiz, ["diff-index", "--cached", "--no-renames", "--name-status", "-z", "HEAD", "--"]));
    for (let i = 0; i + 1 < campos.length; i += 2) {
      if (!fuera(campos[i + 1])) preparados.push({ ruta: campos[i + 1], tipo: campos[i] });
    }
    for (const linea of separarNulos(git(raiz, ["ls-tree", "-r", "-z", "HEAD"]))) {
      const tab = linea.indexOf("\t");
      if (tab < 0) continue;
      const [modo, tipo, huella] = linea.slice(0, tab).split(" ");
      const ruta = linea.slice(tab + 1);
      if (!fuera(ruta)) arbolHead.set(ruta, { modo, tipo, huella });
    }
    const f = gitOpcional(raiz, ["rev-parse", "--show-object-format"]);
    if (f && f.toString("utf8").trim() === "sha256") formato = "sha256";
  } else {
    for (const ruta of versionados) preparados.push({ ruta, tipo: "A" });
  }
  preparados.sort((a, b) => (a.ruta < b.ruta ? -1 : a.ruta > b.ruta ? 1 : 0));
  return {
    modo: "git",
    versionados,
    sinVersionar,
    modificados: [...new Set(modificados)],
    preparados,
    conflictos: [...conflictos].sort(),
    hayHead,
    modos,
    arbolHead,
    formato,
    especiales: [],
  };
}

// Tipo de una ruta en disco sin seguir enlaces, revisando también cada una de
// sus carpetas: "archivo", "ausente", "enlace" (la ruta o una de sus carpetas
// es un enlace simbólico) u "otro".
function tipoEnDisco(raiz, rel, carpetas) {
  const partes = rel.split("/");
  let acumulada = "";
  for (let i = 0; i < partes.length - 1; i++) {
    acumulada = acumulada ? `${acumulada}/${partes[i]}` : partes[i];
    let t = carpetas.get(acumulada);
    if (t === undefined) {
      try {
        const st = fs.lstatSync(path.join(raiz, acumulada));
        t = st.isSymbolicLink() ? "enlace" : st.isDirectory() ? "carpeta" : "otro";
      } catch {
        t = "ausente";
      }
      carpetas.set(acumulada, t);
    }
    if (t !== "carpeta") return t;
  }
  try {
    const st = fs.lstatSync(path.join(raiz, rel));
    return st.isSymbolicLink() ? "enlace" : st.isFile() ? "archivo" : "otro";
  } catch {
    return "ausente";
  }
}

// ---------------------------------------------------------------------------
// Lectura segura de un archivo público

// Devuelve el contenido solo si la ruta es un archivo normal y ninguno de sus
// directorios es un enlace. No sigue enlaces simbólicos.
export function leerArchivoNormal(raiz, rel, maximo = Infinity) {
  if (!rutaRelativaSegura(rel)) return { fallo: "NO_EXISTE" };
  const partes = rel.split("/");
  let actual = raiz;
  for (let i = 0; i < partes.length - 1; i++) {
    actual = path.join(actual, partes[i]);
    let st;
    try {
      st = fs.lstatSync(actual);
    } catch {
      return { fallo: "NO_EXISTE" };
    }
    if (st.isSymbolicLink()) return { fallo: "ENLACE_SIMBOLICO" };
    if (!st.isDirectory()) return { fallo: "NO_ES_ARCHIVO" };
  }
  const abs = path.join(raiz, rel);
  let st;
  try {
    st = fs.lstatSync(abs);
  } catch {
    return { fallo: "NO_EXISTE" };
  }
  if (st.isSymbolicLink()) return { fallo: "ENLACE_SIMBOLICO" };
  if (!st.isFile()) return { fallo: "NO_ES_ARCHIVO" };
  if (st.size > maximo) return { fallo: "DEMASIADO_GRANDE" };
  // O_NONBLOCK: si entre la revisión y la apertura el archivo pasó a ser una
  // tubería, la apertura no queda esperando; la revisión de abajo la descarta.
  const banderas = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0);
  let fd;
  try {
    fd = fs.openSync(abs, banderas);
  } catch {
    return { fallo: "ENLACE_SIMBOLICO" };
  }
  try {
    const st2 = fs.fstatSync(fd);
    if (!st2.isFile()) return { fallo: "NO_ES_ARCHIVO" };
    if (st2.size > maximo) return { fallo: "DEMASIADO_GRANDE" };
    const datos = fs.readFileSync(fd);
    if (datos.length > maximo) return { fallo: "DEMASIADO_GRANDE" };
    return { datos };
  } finally {
    fs.closeSync(fd);
  }
}

// ---------------------------------------------------------------------------
// Referencias dentro de los archivos públicos

const ATRIBUTOS = /\b(?:href|src|action|poster|data-src|data-href|content)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const URL_CSS = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]+))\s*\)/gi;
const CADENAS = /"((?:\/|\.\.?\/|https:\/\/)[^"\s<>\\]*)"|'((?:\/|\.\.?\/|https:\/\/)[^'\s<>\\]*)'|`((?:\/|\.\.?\/|https:\/\/)[^`\s<>\\$]*)`/g;

function pareceDireccion(v) {
  return /^(?:https?:\/\/|\/(?!\/)|\.\.?\/)/.test(v);
}

// Devuelve la ruta dentro del sitio (sin barra inicial) o null si la
// referencia apunta a otro sitio o no es una dirección.
export function resolverReferencia(valor, rutaArchivo, sitio, baseHtml = null) {
  const v = valor.trim();
  if (!v || v.startsWith("#") || /^(?:data|mailto|tel|javascript|blob|about|sms|whatsapp|intent|market):/i.test(v)) return null;
  // Valores armados en el momento (plantillas o trozos de código): no son rutas fijas.
  if (/['"`+(){}<>\s$|\\^*,;]/.test(v)) return null;
  let u;
  const base = new URL(sitio);
  try {
    let desde = new URL("/" + rutaArchivo, base);
    if (baseHtml) desde = new URL(baseHtml, desde);
    u = new URL(v, desde);
  } catch {
    return null;
  }
  const mismos = new Set([base.host, `www.${base.host}`]);
  if (!mismos.has(u.host)) return null;
  let p = u.pathname;
  try {
    p = decodeURIComponent(p);
  } catch {
    // se deja como está
  }
  return p.replace(/^\/+/, "");
}

// Devuelve las referencias de un archivo de texto y, si es HTML con <base>,
// la base contra la que se resuelven. Las "fuertes" salen del marcado (fuera
// de los bloques de código); las "débiles" son cadenas con forma de ruta.
function extraerReferencias(textoCompleto, ext) {
  const fuertes = [];
  const debiles = [];
  let base = null;
  let texto = textoCompleto;
  if (ext === "html") {
    texto = textoCompleto.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (bloque) => bloque.slice(0, bloque.indexOf(">") + 1) + "</script>");
    const b = /<base\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(texto);
    if (b) base = b[1] ?? b[2] ?? null;
  }
  if (ext === "html" || ext === "xml" || ext === "svg") {
    for (const m of texto.matchAll(ATRIBUTOS)) {
      const v = m[1] ?? m[2] ?? "";
      const esContent = /^content/i.test(m[0]);
      if (esContent && !pareceDireccion(v)) continue;
      fuertes.push(v);
    }
  }
  if (ext === "html" || ext === "css" || ext === "svg") {
    for (const m of texto.matchAll(URL_CSS)) fuertes.push(m[1] ?? m[2] ?? m[3] ?? "");
  }
  if (ext === "xml") {
    for (const m of texto.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) fuertes.push(m[1]);
  }
  for (const m of textoCompleto.matchAll(CADENAS)) debiles.push(m[1] ?? m[2] ?? m[3] ?? "");
  return { fuertes, debiles, base };
}

// ---------------------------------------------------------------------------
// Validación completa (no escribe nada)

export function validar({ raiz, modo = "auto", estricto = false, selloEsperado = null } = {}) {
  const r = new Recolector();
  const resultado = { ok: false, errores: r.errores, avisos: r.avisos, publicos: [], resumen: null, raiz: null, config: null };

  let raizReal;
  try {
    raizReal = fs.realpathSync(raiz);
    if (!fs.statSync(raizReal).isDirectory()) throw new Error("no es carpeta");
  } catch {
    r.error("RAIZ_INVALIDA", String(raiz), "la raíz no existe o no es una carpeta");
    return resultado;
  }
  resultado.raiz = raizReal;

  // Configuración
  let cfg;
  {
    const c = leerControl(raizReal, RUTA_CONFIG);
    if (c.fallo) {
      r.error("CONFIG_INVALIDA", RUTA_CONFIG, `no se pudo leer: ${c.fallo}`);
      return resultado;
    }
    try {
      cfg = JSON.parse(c.texto);
    } catch {
      r.error("CONFIG_INVALIDA", RUTA_CONFIG, "no es JSON válido");
      return resultado;
    }
  }
  const fallosCfg = validarConfig(cfg);
  if (fallosCfg.length) {
    for (const f of fallosCfg) r.error("CONFIG_INVALIDA", RUTA_CONFIG, f);
    return resultado;
  }
  resultado.config = cfg;

  const internosArchivo = new Set(cfg.internos.filter((e) => !e.endsWith("/")));
  const internosCarpeta = cfg.internos.filter((e) => e.endsWith("/"));
  const esInterno = (p) => internosArchivo.has(p) || internosCarpeta.some((c) => p.startsWith(c));
  const esInternoSinMayusculas = (p) => {
    const q = p.toLowerCase();
    return [...internosArchivo].some((e) => e.toLowerCase() === q) || internosCarpeta.some((c) => q.startsWith(c.toLowerCase()) || q === c.slice(0, -1).toLowerCase());
  };

  // Lista de permitidos
  let lista = [];
  {
    const c = leerControl(raizReal, cfg.lista);
    if (c.fallo) {
      r.error("LISTA_INVALIDA", cfg.lista, `no se pudo leer: ${c.fallo}`);
    } else {
      const a = analizarLista(c.texto);
      lista = a.rutas;
      for (const f of a.fallos) r.error("LISTA_INVALIDA", f.ruta, f.detalle);
    }
  }
  const enLista = new Set(lista);

  // Manifiesto de negocios
  let slugs = [];
  {
    const c = leerControl(raizReal, cfg.negocios.manifiesto);
    if (c.fallo) {
      r.error("MANIFIESTO_INVALIDO", cfg.negocios.manifiesto, `no se pudo leer: ${c.fallo}`);
    } else {
      let datos;
      let leyo = true;
      try {
        datos = JSON.parse(c.texto);
      } catch {
        leyo = false;
        r.error("MANIFIESTO_INVALIDO", cfg.negocios.manifiesto, "no es JSON válido");
      }
      if (leyo) {
        const a = analizarManifiesto(datos, cfg.negocios);
        slugs = a.slugs;
        for (const f of a.fallos) r.error("MANIFIESTO_INVALIDO", cfg.negocios.manifiesto, f);
      }
    }
  }
  const esSlug = new Set(slugs);
  const archivosNegocio = new Set(cfg.negocios.archivos);
  const opcionalesNegocio = new Set(cfg.negocios.opcionales ?? []);

  // Cabeceras
  let cabeceras = null;
  {
    const c = leerControl(raizReal, cfg.cabeceras);
    if (c.fallo) {
      r.error("CABECERAS_INVALIDAS", cfg.cabeceras, `no se pudo leer: ${c.fallo}`);
    } else {
      cabeceras = c.texto;
      for (const f of analizarCabeceras(cabeceras)) r.error("CABECERAS_INVALIDAS", cfg.cabeceras, f);
    }
  }

  // Coherencia entre las tres fuentes
  for (const p of lista) {
    if (esInterno(p)) r.error("LISTA_INVALIDA", p, "está en la lista y también en una regla de internos");
    if (esSlug.has(p.split("/")[0])) r.error("LISTA_INVALIDA", p, "está en la lista dentro de una carpeta de negocio");
  }
  const nombresDeRaiz = new Set();
  for (const p of lista) {
    const primero = p.split("/")[0];
    nombresDeRaiz.add(primero);
    if (!p.includes("/") && primero.endsWith(".html")) nombresDeRaiz.add(primero.slice(0, -5));
  }
  for (const e of cfg.internos) nombresDeRaiz.add((e.endsWith("/") ? e.slice(0, -1) : e).split("/")[0]);
  for (const s of slugs) {
    if (nombresDeRaiz.has(s)) r.error("MANIFIESTO_INVALIDO", cfg.negocios.manifiesto, "un negocio usa un nombre que ya ocupa el sitio");
  }

  // Candidatos
  let cand;
  try {
    cand = listarCandidatos(raizReal, modo);
  } catch (e) {
    r.error("CANDIDATOS", "", `no se pudo listar el árbol: ${e.code ?? e.name}`);
    return resultado;
  }
  for (const e of cand.especiales) {
    r.error(e.tipo === "enlace" ? "ENLACE_SIMBOLICO" : "NO_ES_ARCHIVO", e.ruta, "en modo archivos no se admiten enlaces ni archivos especiales");
  }
  for (const p of cand.sinVersionar) {
    if (estricto) r.error("SIN_VERSIONAR", p, "archivo sin versionar en el árbol");
    else r.aviso("SIN_VERSIONAR", p, "no se copia: no está versionado");
  }
  for (const p of cand.modificados) {
    if (estricto) r.error("MODIFICADO", p, "cambio sin confirmar en el árbol");
    else r.aviso("MODIFICADO", p, "tiene cambios sin confirmar");
  }
  // Cambios ya preparados con "git add" o "git rm" que todavía no están en un
  // commit: altas, cambios y bajas. El modo estricto exige una copia limpia.
  const TIPOS_PREPARADO = { A: "alta preparada sin confirmar", D: "baja preparada sin confirmar", M: "cambio preparado sin confirmar", T: "cambio de tipo preparado sin confirmar" };
  if (cand.modo === "git" && cand.hayHead === false) {
    if (estricto) r.error("SIN_CONFIRMAR", "", "el repositorio no tiene ningún commit: no hay copia confirmada contra la cual comparar");
    else r.aviso("SIN_CONFIRMAR", "", "el repositorio no tiene ningún commit");
  } else {
    for (const c of cand.preparados) {
      const detalle = TIPOS_PREPARADO[c.tipo] ?? "cambio preparado sin confirmar";
      if (estricto) r.error("PREPARADO", c.ruta, detalle);
      else r.aviso("PREPARADO", c.ruta, detalle);
    }
  }
  for (const p of cand.conflictos) r.error("CONFLICTO", p, "el índice tiene una fusión sin resolver");
  // Modo estricto sin repositorio: no hay commit contra el cual comparar. No
  // se da por buena la copia: o hay repositorio, o quien construye entrega el
  // sello de una construcción verificada y la salida tiene que coincidir.
  if (selloEsperado !== null && !/^[0-9a-f]{64}$/.test(String(selloEsperado))) {
    r.error("SELLO_INVALIDO", "", "el sello esperado debe ser una huella SHA-256 en minúsculas");
  } else if (estricto && cand.modo !== "git") {
    if (selloEsperado === null) r.error("ESTRICTO_SIN_GIT", "", "el modo estricto exige un repositorio con al menos un commit, o el sello esperado de una construcción verificada");
    else r.aviso("ESTRICTO_SIN_GIT", "", "sin repositorio: el origen se verifica solo por el sello esperado");
  }
  // Enlaces simbólicos y entradas especiales versionadas: se rechazan estén
  // donde estén, también entre los internos, que no se copian pero sí se leen
  // (archivos de control y centinelas) y forman parte de lo que se revisa.
  const carpetasVistas = new Map();
  if (cand.modo === "git") {
    for (const p of cand.versionados) {
      const modo = cand.modos.get(p);
      if (modo === "120000") {
        r.error("ENLACE_SIMBOLICO", p, "enlace simbólico versionado");
        continue;
      }
      if (modo === "160000") {
        r.error("NO_ES_ARCHIVO", p, "submódulo versionado");
        continue;
      }
      if (!rutaRelativaSegura(p)) continue;
      const t = tipoEnDisco(raizReal, p, carpetasVistas);
      if (t === "enlace") r.error("ENLACE_SIMBOLICO", p, "en disco es un enlace simbólico o está dentro de una carpeta enlazada");
      else if (t === "otro") r.error("NO_ES_ARCHIVO", p, "en disco no es un archivo normal");
    }
  }

  // Clasificación
  const publicos = [];
  const porNegocio = new Map();
  const reglasUsadas = new Set();
  let internos = 0;
  for (const p of cand.versionados) {
    if (!rutaRelativaSegura(p)) {
      r.error("RUTA_INVALIDA", JSON.stringify(p), "ruta con segmentos o caracteres no admitidos");
      continue;
    }
    if (enLista.has(p)) {
      publicos.push(p);
      continue;
    }
    const partes = p.split("/");
    if (esSlug.has(partes[0])) {
      if (partes.length === 2 && archivosNegocio.has(partes[1])) {
        publicos.push(p);
        if (!porNegocio.has(partes[0])) porNegocio.set(partes[0], new Set());
        porNegocio.get(partes[0]).add(partes[1]);
      } else {
        r.error("NEGOCIO_ARCHIVO_INESPERADO", p, "una carpeta de negocio solo admite sus archivos fijos");
      }
      continue;
    }
    if (esInterno(p)) {
      internos++;
      reglasUsadas.add(internosArchivo.has(p) ? p : internosCarpeta.find((c) => p.startsWith(c)));
      continue;
    }
    r.error("SIN_CLASIFICAR", p, "no está en la lista de permitidos ni en una regla de internos");
  }
  for (const s of slugs) {
    const tiene = porNegocio.get(s) ?? new Set();
    for (const a of archivosNegocio) {
      if (tiene.has(a)) continue;
      if (opcionalesNegocio.has(a)) r.aviso("NEGOCIO_SIN_OPCIONAL", `${s}/${a}`, "falta un archivo opcional de la carpeta de negocio");
      else r.error("NEGOCIO_INCOMPLETO", `${s}/${a}`, "falta un archivo fijo de la carpeta de negocio");
    }
  }
  const versionados = new Set(cand.versionados);
  const sinVersionar = new Set(cand.sinVersionar);
  for (const p of lista) {
    if (!versionados.has(p)) {
      r.error("LISTA_FALTANTE", p, sinVersionar.has(p) ? "está en la lista pero no está versionado" : "está en la lista pero no existe");
    }
  }
  for (const e of cfg.internos) {
    if (!reglasUsadas.has(e)) r.aviso("REGLA_SIN_USO", e, "la regla de internos no coincide con ningún archivo");
  }

  // Reglas de nombre para lo público
  const prohibidos = cfg.nombres_prohibidos.map((x) => new RegExp(x, "i"));
  const extensiones = new Set(cfg.extensiones);
  publicos.sort();
  for (const p of publicos) {
    if (!RUTA_PUBLICA.test(p)) {
      r.error("RUTA_INVALIDA", p, "una ruta pública solo admite minúsculas, números, punto, guion y guion bajo");
      continue;
    }
    const base = p.split("/").pop();
    const ext = base.includes(".") ? base.split(".").pop() : "";
    if (!extensiones.has(ext)) r.error("EXTENSION_NO_PERMITIDA", p, `extensión no admitida: ${ext || "(ninguna)"}`);
    if (base === NOMBRE_CABECERAS && !p.includes("/")) r.error("NOMBRE_PROHIBIDO", p, "ese nombre lo genera esta herramienta");
    for (const re of prohibidos) {
      if (re.test(p)) {
        r.error("NOMBRE_PROHIBIDO", p, `coincide con un patrón prohibido: ${re.source}`);
        break;
      }
    }
  }
  // Dos rutas públicas no pueden diferir solo en mayúsculas: la regla de
  // minúsculas de arriba lo impide, y una variante con mayúsculas queda sin
  // clasificar y detiene la generación.
  const conjuntoPublico = new Set(publicos);
  for (const p of publicos) {
    const partes = p.split("/");
    for (let i = 1; i < partes.length; i++) {
      if (conjuntoPublico.has(partes.slice(0, i).join("/"))) r.error("RUTA_INVALIDA", p, "un archivo público ocupa el nombre de una carpeta pública");
    }
  }
  for (const q of cfg.requeridos) {
    if (!conjuntoPublico.has(q)) r.error("REQUERIDO_FALTANTE", q, "archivo obligatorio ausente de la salida");
  }
  if (publicos.length + 1 > cfg.limites.archivos) r.error("LIMITE", "", `la salida supera ${cfg.limites.archivos} archivos`);

  // Lectura, tamaño y huella
  const contenidos = new Map();
  let bytesTotales = 0;
  for (const p of publicos) {
    const leido = leerArchivoNormal(raizReal, p);
    if (leido.fallo) {
      r.error(leido.fallo === "NO_EXISTE" ? "LISTA_FALTANTE" : leido.fallo, p, "no se puede leer como archivo normal");
      continue;
    }
    if (leido.datos.length > cfg.limites.bytes_por_archivo) r.error("LIMITE", p, "supera el tamaño máximo por archivo");
    contenidos.set(p, leido.datos);
    bytesTotales += leido.datos.length;
  }

  // Modo estricto con git: la copia entera tiene que ser, byte por byte, la
  // del último commit. No solo lo que se publica: también la configuración,
  // la lista de permitidos, el manifiesto de negocios, las cabeceras, los
  // centinelas y el resto de los internos, porque varios de ellos deciden
  // qué sale y cómo. Cubre los cambios que git no reporta (archivos marcados
  // en el índice para no revisarse).
  if (estricto && cand.modo === "git" && cand.hayHead) {
    const yaReportados = new Set([...cand.modificados, ...cand.preparados.map((c) => c.ruta), ...r.errores.map((e) => e.ruta)]);
    const deControl = new Set([RUTA_CONFIG, cfg.lista, cfg.negocios.manifiesto, cfg.cabeceras, ...cfg.centinelas.map((c) => c.archivo)]);
    for (const [p, enHead] of cand.arbolHead) {
      if (yaReportados.has(p) || !rutaRelativaSegura(p)) continue;
      const queEs = deControl.has(p) ? "archivo de control" : conjuntoPublico.has(p) ? "archivo público" : "archivo interno";
      if (enHead.tipo !== "blob" || (enHead.modo !== "100644" && enHead.modo !== "100755")) {
        if (conjuntoPublico.has(p)) r.error("DISTINTO_DE_HEAD", p, "en el último commit no es un archivo normal");
        continue; // enlaces y submódulos ya se reportan con su propio código
      }
      let datos = contenidos.get(p);
      if (!datos) {
        const leido = leerArchivoNormal(raizReal, p, MAX_INTERNO);
        if (leido.fallo) {
          r.error("DISTINTO_DE_HEAD", p, `${queEs}: no se puede leer para compararlo con el último commit (${MOTIVOS[leido.fallo] ?? leido.fallo})`);
          continue;
        }
        datos = leido.datos;
      }
      if (huellaGit(datos, cand.formato) !== enHead.huella) r.error("DISTINTO_DE_HEAD", p, `${queEs}: el contenido en disco no es el del último commit`);
    }
  }

  // Negocios sin su imagen opcional: se revisa que la vista previa de sus
  // páginas apunte a una imagen que sí esté en la salida. Si no, la página
  // queda sin vista previa y se avisa con su propio código.
  const sinOpcional = [];
  for (const s of slugs) {
    const tiene = porNegocio.get(s) ?? new Set();
    const faltan = [...opcionalesNegocio].filter((a) => !tiene.has(a));
    if (!faltan.length) continue;
    sinOpcional.push(s);
    for (const pagina of [...archivosNegocio].filter((a) => a.endsWith(".html") && tiene.has(a))) {
      const datos = contenidos.get(`${s}/${pagina}`);
      if (!datos) continue;
      const m = /<meta\b[^>]*\bproperty\s*=\s*["']og:image["'][^>]*>/i.exec(datos.toString("utf8"));
      const valor = m ? /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[0]) : null;
      const destino = valor ? resolverReferencia(valor[1] ?? valor[2] ?? "", `${s}/${pagina}`, cfg.sitio) : null;
      // Una página que no declara imagen no tiene nada roto: basta el aviso
      // del archivo opcional. Lo que se señala es la declaración que apunta a
      // un archivo que no va a existir en el sitio.
      if (m && valor && destino !== null && !conjuntoPublico.has(destino)) r.aviso("NEGOCIO_SIN_VISTA_PREVIA", `${s}/${pagina}`, "la imagen de vista previa apunta a un archivo que no está en la salida");
    }
  }

  // Centinelas: marcas técnicas que existen en archivos internos y no deben
  // aparecer en ninguno público.
  for (const c of cfg.centinelas) {
    if (!esInterno(c.archivo)) {
      r.error("CENTINELA_OBSOLETO", c.archivo, "el centinela no apunta a un archivo interno");
      continue;
    }
    const leidoCentinela = leerArchivoNormal(raizReal, c.archivo, MAX_INTERNO);
    if (leidoCentinela.fallo) {
      r.error("CENTINELA_OBSOLETO", c.archivo, `el archivo del centinela no se puede leer: ${MOTIVOS[leidoCentinela.fallo] ?? leidoCentinela.fallo}`);
      continue;
    }
    const origen = leidoCentinela.datos;
    const aguja = Buffer.from(c.texto, "utf8");
    if (!origen.includes(aguja)) {
      r.error("CENTINELA_OBSOLETO", c.archivo, "la marca ya no está en su archivo interno");
      continue;
    }
    for (const [p, datos] of contenidos) {
      if (datos.includes(aguja)) r.error("CENTINELA_EN_PUBLICO", p, `contiene la marca del archivo interno ${c.archivo}`);
    }
  }

  // Credenciales: ningún archivo público puede traer algo con forma de llave,
  // token o clave privada. Se revisan TODOS los archivos que van a la salida,
  // sea cual sea su extensión, y también el archivo de cabeceras. Este control
  // no depende de ninguna clave de la configuración: no se puede achicar su
  // alcance cambiando "revisar_referencias" ni "extensiones".
  const buscarSecretos = (p, datos) => {
    const texto = datos.toString("latin1");
    for (const [nombre, forma] of SECRETOS) {
      if (forma.test(texto)) r.error("SECRETO_EN_PUBLICO", p, `tiene algo con forma de ${nombre}`);
    }
  };
  for (const [p, datos] of contenidos) buscarSecretos(p, datos);
  if (cabeceras !== null) buscarSecretos(cfg.cabeceras, Buffer.from(cabeceras, "utf8"));

  // Referencias hacia lo interno y referencias locales sin archivo
  const revisar = new Set(cfg.revisar_referencias);
  const exentas = new Set(cfg.referencias_exentas);
  const patronSlug = new RegExp(cfg.negocios.patron);
  const reservados = new Set(cfg.negocios.reservados);
  const existe = (q) => {
    if (q === "") return conjuntoPublico.has("index.html");
    if (conjuntoPublico.has(q)) return true;
    if (q.endsWith("/")) return conjuntoPublico.has(q + "index.html") || conjuntoPublico.has(q.slice(0, -1) + ".html");
    if (conjuntoPublico.has(q + ".html") || conjuntoPublico.has(q + "/index.html")) return true;
    const primero = q.split("/")[0];
    // Dentro de la carpeta de un negocio del manifiesto solo existen sus
    // archivos fijos: si no están en la salida, la referencia está rota.
    if (esSlug.has(primero) && q.includes("/") && q !== `${primero}/`) return false;
    return patronSlug.test(primero) && !reservados.has(primero) && !nombresDeRaiz.has(primero);
  };
  let sinArchivo = 0;
  for (const [p, datos] of contenidos) {
    const ext = p.split(".").pop();
    if (!revisar.has(ext)) continue;
    const texto = datos.toString("utf8");
    const { fuertes, debiles, base } = extraerReferencias(texto, ext);
    const vistas = new Set();
    for (const [valor, fuerte] of [...fuertes.map((v) => [v, true]), ...debiles.map((v) => [v, false])]) {
      const q = resolverReferencia(valor, p, cfg.sitio, fuerte ? base : null);
      if (q === null || vistas.has(q + (fuerte ? "|f" : "|d"))) continue;
      vistas.add(q + (fuerte ? "|f" : "|d"));
      const sinBarra = q.endsWith("/") ? q.slice(0, -1) : q;
      if (sinBarra && (esInterno(sinBarra) || esInterno(sinBarra + "/") || esInternoSinMayusculas(sinBarra))) {
        if (exentas.has(`${p} -> ${sinBarra}`)) continue;
        r.error("REFERENCIA_INTERNA", p, `apunta a una ruta interna: ${sinBarra}`);
      } else if (fuerte && !existe(q)) {
        sinArchivo++;
        r.aviso("REFERENCIA_SIN_ARCHIVO", p, `apunta a una ruta local que no está en la salida: ${q}`);
      }
    }
  }

  // Resumen
  const archivos = publicos
    .filter((p) => contenidos.has(p))
    .map((p) => ({ ruta: p, bytes: contenidos.get(p).length, sha256: sha256(contenidos.get(p)) }));
  const huella = sha256(Buffer.from(archivos.map((a) => `${a.sha256}  ${a.ruta}\n`).join(""), "utf8"));
  const sello = cabeceras === null ? null : selloDeSalida(huella, sha256(Buffer.from(cabeceras, "utf8")));
  if (selloEsperado !== null && /^[0-9a-f]{64}$/.test(String(selloEsperado)) && sello !== selloEsperado) {
    r.error("SELLO_DISTINTO", "", "la salida no coincide con el sello esperado: no es la construcción verificada");
  }
  resultado.publicos = archivos;
  resultado.contenidos = contenidos;
  resultado.cabeceras = cabeceras;
  resultado.resumen = {
    modo: cand.modo,
    candidatos: cand.versionados.length,
    publicos: archivos.length,
    de_la_lista: lista.filter((p) => contenidos.has(p)).length,
    de_negocios: archivos.length - lista.filter((p) => contenidos.has(p)).length,
    negocios: slugs.length,
    internos,
    sin_versionar: cand.sinVersionar.length,
    modificados: cand.modificados.length,
    preparados: cand.preparados.length,
    negocios_sin_opcional: sinOpcional.length,
    referencias_sin_archivo: sinArchivo,
    bytes: bytesTotales,
    huella,
    sello,
  };
  resultado.ok = r.errores.length === 0;
  return resultado;
}

// ---------------------------------------------------------------------------
// Construcción

function carpetaRealDentro(raizReal, nombre) {
  // Devuelve "ausente", "ok" o un texto de fallo.
  const abs = path.join(raizReal, nombre);
  let st;
  try {
    st = fs.lstatSync(abs);
  } catch {
    return "ausente";
  }
  if (st.isSymbolicLink()) return "es un enlace simbólico";
  if (!st.isDirectory()) return "no es una carpeta";
  let real;
  try {
    real = fs.realpathSync(abs);
  } catch (e) {
    // Otra construcción la cambió de nombre entre las dos miradas: es lo mismo que no haberla encontrado.
    if (e.code === "ENOENT") return "ausente";
    throw e;
  }
  if (path.dirname(real) !== raizReal) return "queda fuera de la raíz";
  return "ok";
}

function listarSalida(dir) {
  const archivos = [];
  const raros = [];
  const pila = [""];
  while (pila.length) {
    const rel = pila.pop();
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const hijo = rel === "" ? e.name : `${rel}/${e.name}`;
      if (e.isSymbolicLink()) raros.push(hijo);
      else if (e.isDirectory()) pila.push(hijo);
      else if (e.isFile()) archivos.push(hijo);
      else raros.push(hijo);
    }
  }
  archivos.sort();
  return { archivos, raros };
}

// Candado de construcción: un archivo creado en exclusiva dentro de la carpeta
// de trabajo. Dos construcciones a la vez sobre el mismo árbol se pisarían las
// carpetas temporales; con el candado, la segunda se detiene sin tocar nada.
//
// Un candado cuyo proceso ya no existe quedó de una corrida interrumpida. Para
// retirarlo sin riesgo de llevarse el candado recién tomado por otro proceso,
// solo lo retira quien primero toma un segundo archivo en exclusiva ("retiro")
// y, ya con él, vuelve a comprobar que el dueño del candado sigue sin existir.
function leerPid(ruta) {
  try {
    const st = fs.lstatSync(ruta);
    if (!st.isFile() || st.size > 32) return { raro: true };
    const pid = Number.parseInt(fs.readFileSync(ruta, "utf8").trim(), 10);
    return Number.isInteger(pid) && pid > 0 ? { pid } : { raro: true };
  } catch (e) {
    return e.code === "ENOENT" ? { ausente: true } : { raro: true };
  }
}

function procesoVivo(pid) {
  if (pid === process.pid) return true;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code !== "ESRCH";
  }
}

function crearEnExclusiva(ruta) {
  let fd;
  try {
    fd = fs.openSync(ruta, "wx", 0o644);
  } catch (e) {
    return e.code === "EEXIST" ? "existe" : `error: ${e.code ?? e.name}`;
  }
  try {
    fs.writeSync(fd, `${process.pid}\n`);
  } finally {
    fs.closeSync(fd);
  }
  return "ok";
}

function tomarCandado(trabajo) {
  const ruta = path.join(trabajo, NOMBRE_CANDADO);
  const retiro = `${ruta}.retiro`;
  const enCurso = (quien) => ({ fallo: `hay otra construcción en curso sobre este árbol (${quien})` });

  let r = crearEnExclusiva(ruta);
  if (r === "ok") return { ruta };
  if (r !== "existe") return { fallo: `no se pudo crear el candado: ${r}` };

  let dueno = leerPid(ruta);
  if (dueno.ausente) {
    // Lo soltaron justo ahora: un solo intento más.
    r = crearEnExclusiva(ruta);
    return r === "ok" ? { ruta } : enCurso("otro proceso tomó el candado");
  }
  if (dueno.raro) return { fallo: `el candado ${TRABAJO}/${NOMBRE_CANDADO} no tiene la forma esperada: revisarlo y borrarlo a mano` };
  if (procesoVivo(dueno.pid)) return enCurso(`proceso ${dueno.pid}`);

  // Candado abandonado: retirarlo con el segundo archivo tomado.
  r = crearEnExclusiva(retiro);
  if (r !== "ok") return enCurso("otro proceso está retirando un candado abandonado");
  try {
    dueno = leerPid(ruta);
    if (dueno.pid && !procesoVivo(dueno.pid)) fs.rmSync(ruta, { force: true });
    else if (!dueno.ausente) return enCurso("el candado cambió de dueño");
    r = crearEnExclusiva(ruta);
    return r === "ok" ? { ruta } : enCurso("otro proceso tomó el candado");
  } finally {
    fs.rmSync(retiro, { force: true });
  }
}

export function construir(opciones = {}) {
  const res = validar(opciones);
  res.salida = null;
  res.manifiesto = null;
  // true mientras la salida y el manifiesto anteriores sigan como estaban.
  res.salida_intacta = true;
  if (!res.ok) return res;

  const raizReal = res.raiz;
  const errores = res.errores;
  const fallo = (codigo, ruta, detalle) => {
    errores.push({ codigo, ruta, detalle });
    res.ok = false;
    return res;
  };

  for (const nombre of [SALIDA, TRABAJO]) {
    const estado = carpetaRealDentro(raizReal, nombre);
    if (estado !== "ok" && estado !== "ausente") return fallo("SALIDA_INSEGURA", nombre, estado);
  }
  const trabajo = path.join(raizReal, TRABAJO);
  try {
    fs.mkdirSync(trabajo, { recursive: true });
  } catch (e) {
    return fallo("ESCRITURA", TRABAJO, `no se pudo crear la carpeta de trabajo: ${e.code ?? e.name}`);
  }
  const candado = tomarCandado(trabajo);
  if (candado.fallo) return fallo("EN_CURSO", TRABAJO, candado.fallo);

  const sufijo = `${process.pid}-${crypto.randomBytes(6).toString("hex")}`;
  const tmp = path.join(trabajo, `tmp-${sufijo}`);
  const manifiestoTmp = path.join(trabajo, `${NOMBRE_MANIFIESTO}.tmp-${sufijo}`);
  try {
    // Restos de una corrida interrumpida. Con el candado tomado no pueden ser
    // de una construcción viva.
    for (const e of fs.readdirSync(trabajo, { withFileTypes: true })) {
      if (/^(?:tmp|anterior)-/.test(e.name) || e.name.startsWith(`${NOMBRE_MANIFIESTO}.tmp-`)) fs.rmSync(path.join(trabajo, e.name), { recursive: true, force: true });
    }

    fs.mkdirSync(tmp);
    for (const a of res.publicos) {
      const destino = path.join(tmp, a.ruta);
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      fs.writeFileSync(destino, res.contenidos.get(a.ruta), { mode: 0o644, flag: "wx" });
    }
    fs.writeFileSync(path.join(tmp, NOMBRE_CABECERAS), res.cabeceras, { mode: 0o644, flag: "wx" });

    // Comprobación de la copia: mismos archivos y mismas huellas.
    const { archivos, raros } = listarSalida(tmp);
    if (raros.length) return fallo("COPIA_DISTINTA", raros[0], "la salida temporal tiene entradas que no son archivos normales");
    const esperados = [...res.publicos.map((a) => a.ruta), NOMBRE_CABECERAS].sort();
    if (archivos.length !== esperados.length || archivos.some((p, i) => p !== esperados[i])) {
      return fallo("COPIA_DISTINTA", "", "la salida temporal no tiene exactamente los archivos esperados");
    }
    for (const a of res.publicos) {
      if (sha256(fs.readFileSync(path.join(tmp, a.ruta))) !== a.sha256) return fallo("COPIA_DISTINTA", a.ruta, "la copia no coincide con el origen");
    }

    // El manifiesto nuevo se escribe completo aparte, antes de tocar nada.
    const manifiesto = {
      version: 1,
      total_archivos: res.publicos.length,
      total_bytes: res.resumen.bytes,
      huella: res.resumen.huella,
      cabeceras_sha256: sha256(Buffer.from(res.cabeceras, "utf8")),
      sello: res.resumen.sello,
      archivos: res.publicos,
    };
    const rutaManifiesto = path.join(trabajo, NOMBRE_MANIFIESTO);
    fs.writeFileSync(manifiestoTmp, JSON.stringify(manifiesto, null, 1) + "\n", { mode: 0o644, flag: "wx" });
    try {
      const stM = fs.lstatSync(rutaManifiesto);
      if (!stM.isFile()) return fallo("SALIDA_INSEGURA", `${TRABAJO}/${NOMBRE_MANIFIESTO}`, "el manifiesto anterior no es un archivo normal");
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }

    // Reemplazo en tres renombres: salida anterior a un lado, salida nueva a
    // su lugar, manifiesto nuevo a su lugar. Si alguno falla se deshace lo
    // hecho, de modo que la salida y el manifiesto siempre correspondan a la
    // misma construcción. No existe un renombre único para los dos: un corte
    // de energía justo entre ellos se detecta después con comprobarSalida().
    const salida = path.join(raizReal, SALIDA);
    const anterior = path.join(trabajo, `anterior-${sufijo}`);
    const habia = fs.existsSync(salida);
    if (habia) fs.renameSync(salida, anterior);
    let puesta = false;
    try {
      fs.renameSync(tmp, salida);
      puesta = true;
      fs.renameSync(manifiestoTmp, rutaManifiesto);
    } catch (e) {
      try {
        if (puesta) fs.renameSync(salida, tmp);
        if (habia) fs.renameSync(anterior, salida);
      } catch (e2) {
        res.salida_intacta = false;
        return fallo("SALIDA_INCONSISTENTE", SALIDA, `falló el reemplazo (${e.code ?? e.name}) y no se pudo deshacer (${e2.code ?? e2.name}): regenerar antes de usar la salida`);
      }
      return fallo("ESCRITURA", "", `no se pudo reemplazar la salida: ${e.code ?? e.name}`);
    }
    if (habia) fs.rmSync(anterior, { recursive: true, force: true });

    // Requisito de toda construcción: releer lo que quedó escrito y confirmar
    // que la salida y el manifiesto son de esta misma construcción.
    const final = comprobarSalida({ raiz: raizReal });
    if (!final.ok || final.resumen.sello !== res.resumen.sello) {
      res.salida_intacta = false;
      const motivo = final.errores[0] ? `${final.errores[0].codigo} en ${final.errores[0].ruta}` : "el sello no coincide";
      return fallo("SALIDA_INCONSISTENTE", SALIDA, `la salida recién escrita no pasa su propia comprobación (${motivo}): regenerar antes de usarla`);
    }

    res.salida = salida;
    res.manifiesto = rutaManifiesto;
    return res;
  } catch (e) {
    return fallo("ESCRITURA", "", `no se pudo escribir la salida: ${e.code ?? e.name}`);
  } finally {
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
      fs.rmSync(manifiestoTmp, { force: true });
    } catch {
      // restos: los limpia la próxima construcción
    }
    try {
      fs.rmSync(candado.ruta, { force: true });
    } catch {
      // un candado huérfano se detecta por su proceso
    }
    delete res.contenidos;
  }
}

// Comprueba que dist/ y el manifiesto correspondan a la misma construcción:
// mismos archivos, mismos tamaños y mismas huellas, sin nada de más. No
// escribe nada. Sirve para revisar la salida justo antes de desplegarla.
export function comprobarSalida({ raiz } = {}) {
  const errores = [];
  const fallo = (codigo, ruta, detalle) => errores.push({ codigo, ruta, detalle });
  const resultado = { ok: false, errores, avisos: [], resumen: null };
  let raizReal;
  try {
    raizReal = fs.realpathSync(raiz);
  } catch {
    fallo("RAIZ_INVALIDA", String(raiz), "la raíz no existe");
    return resultado;
  }
  for (const nombre of [SALIDA, TRABAJO]) {
    const estado = carpetaRealDentro(raizReal, nombre);
    if (estado !== "ok") {
      fallo(estado === "ausente" ? "SALIDA_AUSENTE" : "SALIDA_INSEGURA", nombre, estado);
      return resultado;
    }
  }
  const leido = leerArchivoNormal(raizReal, `${TRABAJO}/${NOMBRE_MANIFIESTO}`, 64 * 1024 * 1024);
  if (leido.fallo) {
    fallo("MANIFIESTO_SALIDA", `${TRABAJO}/${NOMBRE_MANIFIESTO}`, MOTIVOS[leido.fallo] ?? leido.fallo);
    return resultado;
  }
  let m;
  try {
    m = JSON.parse(leido.datos.toString("utf8"));
  } catch {
    fallo("MANIFIESTO_SALIDA", `${TRABAJO}/${NOMBRE_MANIFIESTO}`, "no es JSON válido");
    return resultado;
  }
  const bienFormado =
    esObjeto(m) &&
    m.version === 1 &&
    Array.isArray(m.archivos) &&
    typeof m.huella === "string" &&
    typeof m.cabeceras_sha256 === "string" &&
    typeof m.sello === "string" &&
    m.archivos.every((a) => esObjeto(a) && typeof a.ruta === "string" && rutaRelativaSegura(a.ruta) && RUTA_PUBLICA.test(a.ruta) && Number.isInteger(a.bytes) && typeof a.sha256 === "string");
  if (!bienFormado) {
    fallo("MANIFIESTO_SALIDA", `${TRABAJO}/${NOMBRE_MANIFIESTO}`, "no tiene la forma esperada");
    return resultado;
  }
  const salida = path.join(raizReal, SALIDA);
  const { archivos, raros } = listarSalida(salida);
  for (const p of raros) fallo("SALIDA_DISTINTA", p, "no es un archivo normal");
  const esperados = new Map(m.archivos.map((a) => [a.ruta, a]));
  const presentes = new Set(archivos);
  for (const p of archivos) {
    if (p === NOMBRE_CABECERAS) continue;
    if (!esperados.has(p)) fallo("SALIDA_DISTINTA", p, "está en la salida y no en el manifiesto");
  }
  let bytes = 0;
  for (const [p, a] of esperados) {
    if (!presentes.has(p)) {
      fallo("SALIDA_DISTINTA", p, "está en el manifiesto y no en la salida");
      continue;
    }
    const l = leerArchivoNormal(salida, p);
    if (l.fallo) {
      fallo("SALIDA_DISTINTA", p, "no se puede leer como archivo normal");
      continue;
    }
    bytes += l.datos.length;
    if (l.datos.length !== a.bytes || sha256(l.datos) !== a.sha256) fallo("SALIDA_DISTINTA", p, "el contenido no coincide con el manifiesto");
  }
  const cab = leerArchivoNormal(salida, NOMBRE_CABECERAS);
  if (cab.fallo) fallo("SALIDA_DISTINTA", NOMBRE_CABECERAS, "falta el archivo de cabeceras");
  else if (sha256(cab.datos) !== m.cabeceras_sha256) fallo("SALIDA_DISTINTA", NOMBRE_CABECERAS, "el archivo de cabeceras no coincide con el manifiesto");
  else {
    // Además de coincidir, tiene que seguir significando "no indexar".
    for (const f of analizarCabeceras(cab.datos.toString("utf8"))) fallo("SALIDA_DISTINTA", NOMBRE_CABECERAS, f);
  }
  const ordenados = [...m.archivos].sort((a, b) => (a.ruta < b.ruta ? -1 : a.ruta > b.ruta ? 1 : 0));
  const huella = sha256(Buffer.from(ordenados.map((a) => `${a.sha256}  ${a.ruta}\n`).join(""), "utf8"));
  if (huella !== m.huella) fallo("MANIFIESTO_SALIDA", `${TRABAJO}/${NOMBRE_MANIFIESTO}`, "la huella no corresponde a su lista de archivos");
  if (selloDeSalida(m.huella, m.cabeceras_sha256) !== m.sello) fallo("MANIFIESTO_SALIDA", `${TRABAJO}/${NOMBRE_MANIFIESTO}`, "el sello no corresponde a la huella y a las cabeceras");
  if (m.total_archivos !== m.archivos.length || m.total_bytes !== m.archivos.reduce((t, a) => t + a.bytes, 0)) {
    fallo("MANIFIESTO_SALIDA", `${TRABAJO}/${NOMBRE_MANIFIESTO}`, "los totales no corresponden a su lista de archivos");
  }
  resultado.resumen = { publicos: m.archivos.length, bytes, huella: m.huella, sello: m.sello };
  resultado.ok = errores.length === 0;
  return resultado;
}

// ---------------------------------------------------------------------------
// Ayudas para la línea de comandos

export function agrupar(lista) {
  const grupos = new Map();
  for (const x of lista) {
    if (!grupos.has(x.codigo)) grupos.set(x.codigo, []);
    grupos.get(x.codigo).push(x);
  }
  return grupos;
}

export function formatear(lista, titulo) {
  const lineas = [];
  for (const [codigo, items] of agrupar(lista)) {
    lineas.push(`${titulo} ${codigo}: ${items.length}`);
    for (const it of items.slice(0, MAX_LISTADOS)) lineas.push(`  ${it.ruta}${it.detalle ? `  (${it.detalle})` : ""}`);
    if (items.length > MAX_LISTADOS) lineas.push(`  ... y ${items.length - MAX_LISTADOS} más`);
  }
  return lineas;
}
