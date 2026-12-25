#!/usr/bin/env node
// Comprobaciones HTTP de la salida pública contra un sitio que ya está servido:
// en local (por ejemplo con "wrangler dev") o en un entorno de pruebas.
//
//   node tools/publicar/pruebas-http.mjs --base http://127.0.0.1:8787
//
// Solo hace GET y HEAD. No despliega, no escribe nada y no imprime contenido
// de archivos: solo rutas, estados y conteos.
//
// Qué comprueba:
//   1. Control: una ruta inventada responde 404 con el cuerpo exacto de
//      404.html. Sin ese control no se puede juzgar ninguna prueba negativa.
//   2. Positivas: cada archivo público responde 200 con su contenido exacto y
//      un tipo de contenido acorde, también por su dirección sin ".html".
//   3. Negativas, con dos niveles de exigencia:
//      a) Exactas: la ruta de cada archivo interno pedida tal cual (también con
//         parámetros) debe responder 404 directo, sin redirección, con la
//         página de no encontrado. No vale un 200, ni otro código, ni que la
//         conexión se corte.
//      b) Variantes de la dirección (mayúsculas, codificación, barras dobles,
//         "..", etc.): deben terminar en el 404 de control o en un rechazo
//         corto del servidor. Solo pueden terminar en un archivo público si la
//         dirección, ya normalizada, es de verdad la de ese archivo.
//      Nunca contenido interno ni una respuesta que no se pueda reconocer. Un
//      corte de conexión solo se admite en una variante, se confirma con un
//      segundo intento y con el control, y se informa aparte: no pasa en
//      silencio. Si el servidor deja de responder, las negativas fallan.
//   4. La cabecera de no indexar aparece solo en direcciones workers.dev.

import http from "node:http";
import https from "node:https";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { validar, listarCandidatos, leerArchivoNormal, formatear, NOMBRE_CABECERAS } from "./publicar.mjs";

const RAIZ_POR_DEFECTO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const REDIRECCIONES = new Set([301, 302, 303, 307, 308]);
const MAX_SALTOS = 6;

const TIPOS = {
  css: /^text\/css\b/,
  html: /^text\/html\b/,
  jpg: /^image\/jpeg\b/,
  js: /^(?:text|application)\/javascript\b/,
  json: /^application\/(?:json|manifest\+json)\b/,
  png: /^image\/png\b/,
  svg: /^image\/svg\+xml\b/,
  txt: /^text\/plain\b/,
  webp: /^image\/webp\b/,
  xml: /^(?:application|text)\/xml\b/,
};

// Rutas que no vienen del árbol pero tampoco deben servirse nunca.
const NEGATIVAS_FIJAS = [
  `/${NOMBRE_CABECERAS}`,
  "/_redirects",
  "/.git/HEAD",
  "/.git/config",
  "/.env",
  "/.wrangler/",
  "/.publicar/manifiesto.json",
  "/dist/index.html",
  "/node_modules/",
  "/package.json",
];

const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");

function pedir(base, metodo, rutaCruda, espera = 20000) {
  // La ruta se envía tal cual, sin normalizar: de eso dependen las variantes.
  return new Promise((resolve, reject) => {
    const cliente = base.protocol === "https:" ? https : http;
    let pedido;
    try {
      pedido = cliente.request(
        { host: base.hostname, port: base.port || undefined, method: metodo, path: rutaCruda, headers: { "accept-encoding": "identity", "user-agent": "citaly-pruebas-http" } },
        (resp) => {
          const partes = [];
          resp.on("data", (d) => partes.push(d));
          resp.on("end", () => resolve({ estado: resp.statusCode, cabeceras: resp.headers, cuerpo: Buffer.concat(partes) }));
          resp.on("error", reject);
        },
      );
    } catch (e) {
      reject(e);
      return;
    }
    pedido.setTimeout(espera, () => pedido.destroy(new Error("tiempo de espera agotado")));
    pedido.on("error", reject);
    pedido.end();
  });
}

// Sigue redirecciones solo dentro del mismo sitio. Devuelve la última
// respuesta, cuántos saltos hubo y si la cadena salió hacia otro sitio.
async function seguir(base, metodo, rutaCruda) {
  let ruta = rutaCruda;
  for (let saltos = 0; saltos <= MAX_SALTOS; saltos++) {
    const r = await pedir(base, metodo, ruta);
    if (!REDIRECCIONES.has(r.estado) || !r.cabeceras.location) return { ...r, saltos, ruta, externa: false };
    let destino;
    try {
      destino = new URL(r.cabeceras.location, new URL(ruta.startsWith("//") ? "/" : ruta, base));
    } catch {
      return { ...r, saltos, ruta, externa: true };
    }
    if (destino.host !== base.host) return { ...r, saltos, ruta, externa: true };
    ruta = destino.pathname + destino.search;
  }
  return { estado: 0, cabeceras: {}, cuerpo: Buffer.alloc(0), saltos: MAX_SALTOS + 1, ruta, externa: false };
}

export function variantes(rutaInterna, carpetaPublica, rapido = false) {
  const p = rutaInterna;
  const partes = p.split("/");
  const nombre = partes[partes.length - 1];
  const padre = partes.slice(0, -1).join("/");
  const conPadre = (n) => "/" + (padre ? padre + "/" : "") + n;
  const lista = new Set([`/${p}`, `/${p}/`, `/${p.toUpperCase()}`, `/${p.toLowerCase()}`]);
  if (!rapido) {
    const codigo = "%" + nombre.charCodeAt(0).toString(16).padStart(2, "0");
    lista.add(conPadre(codigo + nombre.slice(1)));
    const punto = nombre.lastIndexOf(".");
    if (punto > 0) {
      lista.add(conPadre(nombre.slice(0, punto) + "%2e" + nombre.slice(punto + 1)));
      lista.add(conPadre(nombre.slice(0, punto)));
    }
    lista.add(`//${p}`);
    lista.add(`/./${p}`);
    lista.add(`/${p}?x=1`);
    if (partes.length > 1) lista.add("/" + partes.join("%2f"));
    if (partes.length > 1) lista.add("/" + partes.join("%5c"));
    if (carpetaPublica) {
      lista.add(`/${carpetaPublica}/../${p}`);
      lista.add(`/${carpetaPublica}/%2e%2e/${p}`);
      lista.add(`/${carpetaPublica}/..%2f${p}`);
    }
  }
  return [...lista];
}

// La dirección como la resolvería un servidor: sin parámetros, decodificada
// una vez, con las barras invertidas como barras y sin segmentos vacíos ni de
// punto. Devuelve la ruta sin barra inicial, o null si no se puede decodificar.
export function normalizarRuta(direccion) {
  let p = direccion.split("?")[0].split("#")[0];
  try {
    p = decodeURIComponent(p);
  } catch {
    return null;
  }
  const partes = [];
  for (const seg of p.replace(/\\/g, "/").split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") partes.pop();
    else partes.push(seg);
  }
  return partes.join("/");
}

// Rutas públicas a las que una dirección puede llegar de forma legítima.
export function destinosPublicos(direccion, existe) {
  const n = normalizarRuta(direccion);
  if (n === null) return [];
  const candidatas = n === "" ? ["index.html"] : [n, `${n}.html`, `${n}/index.html`];
  return candidatas.filter((c) => existe(c));
}

// La ruta exacta de un archivo, lista para enviarse. Los nombres con
// caracteres que no pueden viajar tal cual se codifican segmento por segmento.
function rutaExacta(p) {
  return /^[A-Za-z0-9._~!$&'()*+,;=:@\/-]+$/.test(p) ? `/${p}` : "/" + p.split("/").map(encodeURIComponent).join("/");
}

const ES_CORTE = /ECONNRESET|ECONNREFUSED|EPIPE|socket hang up|tiempo de espera agotado|ECONNABORTED|ETIMEDOUT/i;
const NO_SE_ENVIO = /UNESCAPED|ERR_INVALID|Invalid/i;

async function enTandas(elementos, paralelo, tarea) {
  let i = 0;
  const obrero = async () => {
    while (i < elementos.length) {
      const actual = elementos[i++];
      await tarea(actual);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, paralelo) }, obrero));
}

export async function revisarSitio({ base, raiz = RAIZ_POR_DEFECTO, modo = "auto", rapido = false, paralelo = 8 } = {}) {
  const fallos = [];
  const fallo = (codigo, ruta, detalle) => fallos.push({ codigo, ruta, detalle });
  const resumen = { positivas: 0, negativas: 0, exactas: 0, pedidos: 0, cierres: 0, cierres_detalle: [], no_enviadas: 0, internos_sin_leer: 0 };
  const sitio = new URL(base);
  if (!["http:", "https:"].includes(sitio.protocol)) throw new Error("la base debe empezar con http:// o https://");

  const arbol = validar({ raiz, modo });
  if (!arbol.ok) return { ok: false, fallos: [{ codigo: "ARBOL_INVALIDO", ruta: "", detalle: "el árbol no pasa la validación del generador" }], resumen };
  const cfg = arbol.config;
  const publicos = arbol.publicos;
  const porRuta = new Map(publicos.map((a) => [a.ruta, a]));
  const huellasPublicas = new Set(publicos.map((a) => a.sha256));
  const huella404 = porRuta.get("404.html")?.sha256;
  if (!huella404) return { ok: false, fallos: [{ codigo: "ARBOL_INVALIDO", ruta: "404.html", detalle: "la salida no incluye la página de no encontrado" }], resumen };

  const candidatos = listarCandidatos(arbol.raiz, modo);
  const internos = candidatos.versionados.filter((p) => !porRuta.has(p));
  const huellasInternas = new Map();
  for (const p of internos) {
    // Misma lectura segura que el generador: sin seguir enlaces simbólicos.
    const leido = leerArchivoNormal(arbol.raiz, p);
    if (leido.fallo) {
      resumen.internos_sin_leer++;
      continue;
    }
    const contenido = leido.datos;
    const h = sha256(contenido);
    if (contenido.length > 0 && !huellasPublicas.has(h)) huellasInternas.set(h, p);
  }
  const centinelas = cfg.centinelas.map((c) => Buffer.from(c.texto, "utf8"));

  const pedirContado = async (metodo, ruta) => {
    resumen.pedidos++;
    return seguir(sitio, metodo, ruta);
  };

  // 1. Control de "no existe".
  const rutaControl = `/zz-control-${crypto.randomBytes(6).toString("hex")}/no-existe.txt`;
  let control;
  try {
    control = await pedirContado("GET", rutaControl);
  } catch (e) {
    return { ok: false, fallos: [{ codigo: "SIN_CONEXION", ruta: "", detalle: e.message }], resumen };
  }
  if (control.estado !== 404 || sha256(control.cuerpo) !== huella404) {
    fallo("CONTROL_404", rutaControl, `una ruta inventada respondió ${control.estado} y no la página de no encontrado: no se pueden juzgar las negativas`);
    return { ok: false, fallos, resumen };
  }

  const contenidoInterno = (r) => {
    const h = sha256(r.cuerpo);
    if (huellasInternas.has(h)) return `devuelve el contenido de ${huellasInternas.get(h)}`;
    if (centinelas.some((c) => r.cuerpo.includes(c))) return "el cuerpo contiene una marca de archivo interno";
    return null;
  };

  // 2. Positivas.
  const revisarPositiva = async (a) => {
    resumen.positivas++;
    const ext = a.ruta.slice(a.ruta.lastIndexOf(".") + 1);
    const direcciones = [`/${a.ruta}`];
    if (a.ruta === "index.html") direcciones.push("/");
    else if (a.ruta.endsWith("/index.html")) direcciones.push(`/${a.ruta.slice(0, -"index.html".length)}`);
    else if (ext === "html") direcciones.push(`/${a.ruta.slice(0, -".html".length)}`);
    for (const d of direcciones) {
      let r;
      try {
        r = await pedirContado("GET", d);
      } catch (e) {
        fallo("POSITIVA_SIN_RESPUESTA", d, e.message);
        continue;
      }
      if (r.externa) fallo("POSITIVA_REDIRECCION", d, "redirige hacia otro sitio");
      else if (r.estado !== 200) fallo("POSITIVA_ESTADO", d, `respondió ${r.estado}`);
      else if (sha256(r.cuerpo) !== a.sha256) fallo("POSITIVA_CONTENIDO", d, "el contenido no coincide con el archivo generado");
      else {
        if (ext !== "html" && r.saltos > 0) fallo("POSITIVA_REDIRECCION", d, "un archivo que no es una página no debería redirigir");
        const tipo = String(r.cabeceras["content-type"] ?? "").toLowerCase();
        if (TIPOS[ext] && !TIPOS[ext].test(tipo)) fallo("POSITIVA_TIPO", d, `tipo de contenido inesperado: ${tipo || "(ninguno)"}`);
      }
    }
    try {
      const h = await pedirContado("HEAD", direcciones[0]);
      if (h.estado !== 200) fallo("POSITIVA_HEAD", direcciones[0], `HEAD respondió ${h.estado}`);
    } catch (e) {
      fallo("POSITIVA_SIN_RESPUESTA", direcciones[0], e.message);
    }
  };
  await enTandas(publicos, paralelo, revisarPositiva);

  // 3. Negativas.
  const carpetaPublica = publicos.map((a) => a.ruta.split("/")).find((s) => s.length > 1)?.[0] ?? null;
  const esPublica = (ruta) => porRuta.has(ruta);
  let cortesSeguidos = 0;
  // Un corte de conexión en una variante: se repite el pedido y, si vuelve a
  // cortarse, se confirma con el control que el servidor sigue respondiendo.
  // Devuelve { respuesta } si el segundo intento respondió, { cierre: true }
  // si es un cierre deliberado y { caido: true } si el servidor no responde.
  const trasUnCorte = async (d) => {
    if (cortesSeguidos >= 3) return { caido: true };
    try {
      const respuesta = await pedirContado("GET", d);
      cortesSeguidos = 0;
      return { respuesta };
    } catch {
      // sigue abajo
    }
    try {
      const c = await pedirContado("GET", rutaControl);
      if (c.estado === 404 && sha256(c.cuerpo) === huella404) {
        cortesSeguidos = 0;
        return { cierre: true };
      }
    } catch {
      // sigue abajo
    }
    cortesSeguidos++;
    return { caido: true };
  };
  const revisarNegativa = async ({ d, clase, conHead }) => {
    resumen.negativas++;
    if (clase === "exacta") resumen.exactas++;
    let r;
    try {
      r = await pedirContado("GET", d);
    } catch (e) {
      const texto = String(e.code ?? "") + " " + e.message;
      if (NO_SE_ENVIO.test(texto) && !ES_CORTE.test(texto)) {
        // El cliente se negó a enviar esa dirección: no prueba nada del sitio.
        if (clase === "exacta") fallo("NEGATIVA_SIN_RESPUESTA", d, "no se pudo enviar el pedido de una ruta interna exacta");
        else resumen.no_enviadas++;
        return;
      }
      if (clase === "exacta") {
        fallo("NEGATIVA_SIN_RESPUESTA", d, `una ruta interna exacta debe responder 404, no cortar la conexión: ${e.message}`);
        return;
      }
      const t = await trasUnCorte(d);
      if (t.cierre) {
        resumen.cierres++;
        resumen.cierres_detalle.push(d);
        return;
      }
      if (t.caido) {
        fallo("NEGATIVA_SIN_RESPUESTA", d, `sin respuesta y el sitio no contesta el control: ${e.message}`);
        return;
      }
      r = t.respuesta;
    }
    const interno = contenidoInterno(r);
    if (interno) {
      fallo("EXPOSICION", d, interno);
      return;
    }
    const h = sha256(r.cuerpo);
    const esControl = r.estado === 404 && h === huella404;
    const fallosAntes = fallos.length;
    if (r.externa) {
      fallo("NEGATIVA_DESTINO", d, "redirige hacia otro sitio");
    } else if (clase === "exacta") {
      if (!esControl || r.saltos > 0) {
        const como = r.saltos > 0 ? `redirigió ${r.saltos} vez/veces y terminó en ${r.estado}` : `respondió ${r.estado}`;
        fallo("NEGATIVA_EXACTA", d, `${como}; una ruta interna exacta debe responder 404 directo con la página de no encontrado`);
      }
    } else {
      const esPublico = r.estado === 200 && huellasPublicas.has(h);
      const rechazo = r.estado >= 400 && r.estado < 500 && r.estado !== 404 && r.cuerpo.length < 2048;
      if (esPublico) {
        const legitimos = destinosPublicos(d, esPublica).map((ruta) => porRuta.get(ruta).sha256);
        if (!legitimos.includes(h)) fallo("NEGATIVA_PUBLICO_AJENO", d, "respondió 200 con un archivo público que no corresponde a esa dirección");
      } else if (!esControl && !rechazo) {
        fallo("NEGATIVA_DESCONOCIDA", d, `respondió ${r.estado} con un cuerpo que no es el 404 de control ni un archivo público`);
      }
    }
    // HEAD solo se juzga si GET salió bien: un GET fallido ya quedó reportado.
    if (conHead && fallos.length === fallosAntes) {
      try {
        const cabeza = await pedirContado("HEAD", d);
        if (cabeza.estado !== r.estado) fallo("NEGATIVA_HEAD", d, `GET respondió ${r.estado} y HEAD ${cabeza.estado}`);
        else if (clase === "exacta" && (cabeza.saltos > 0 || cabeza.externa)) fallo("NEGATIVA_HEAD", d, "HEAD redirige en una ruta interna exacta");
      } catch (e) {
        fallo("NEGATIVA_SIN_RESPUESTA", d, e.message);
      }
    }
  };
  const negativas = [];
  const yaPuestas = new Set();
  const poner = (d, clase, conHead) => {
    if (yaPuestas.has(d)) return;
    yaPuestas.add(d);
    negativas.push({ d, clase, conHead });
  };
  for (const p of internos) {
    const exacta = rutaExacta(p);
    poner(exacta, "exacta", true);
    if (!rapido) poner(`${exacta}?x=1`, "exacta", false);
    for (const d of variantes(p, carpetaPublica, rapido)) poner(d, "variante", false);
  }
  // Las fijas que nombran un archivo se exigen como exactas; las que nombran
  // una carpeta admiten que el servidor quite la barra final antes del 404.
  for (const d of NEGATIVAS_FIJAS) poner(d, d.endsWith("/") ? "variante" : "exacta", true);
  await enTandas(negativas, paralelo, revisarNegativa);

  // 4. Cabecera de no indexar.
  try {
    const r = await pedirContado("GET", "/");
    const marca = String(r.cabeceras["x-robots-tag"] ?? "").toLowerCase();
    const esDePrueba = sitio.hostname.endsWith(".workers.dev");
    if (esDePrueba && !marca.includes("noindex")) fallo("NOINDEX_FALTA", "/", "una dirección workers.dev debe pedir que no se indexe");
    if (!esDePrueba && marca.includes("noindex")) fallo("NOINDEX_SOBRA", "/", "este anfitrión no debería pedir que no se indexe");
  } catch (e) {
    fallo("POSITIVA_SIN_RESPUESTA", "/", e.message);
  }

  resumen.internos = internos.length;
  resumen.publicos = publicos.length;
  return { ok: fallos.length === 0, fallos, resumen };
}

function leerArgumentos(argv) {
  const o = { base: null, raiz: RAIZ_POR_DEFECTO, modo: "auto", rapido: false, paralelo: 8 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--base") o.base = argv[++i] ?? null;
    else if (a === "--raiz") o.raiz = path.resolve(argv[++i] ?? "");
    else if (a === "--modo") o.modo = argv[++i] ?? "";
    else if (a === "--rapido") o.rapido = true;
    else if (a === "--paralelo") o.paralelo = Number(argv[++i]);
    else return null;
  }
  if (!o.base || !["auto", "git", "archivos"].includes(o.modo) || !Number.isInteger(o.paralelo) || o.paralelo < 1 || o.paralelo > 32) return null;
  return o;
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  const o = leerArgumentos(process.argv.slice(2));
  if (!o) {
    console.error("Uso: node tools/publicar/pruebas-http.mjs --base http://anfitrion:puerto [--rapido] [--paralelo n] [--modo auto|git|archivos] [--raiz carpeta]");
    process.exit(2);
  }
  let res;
  try {
    res = await revisarSitio(o);
  } catch (e) {
    console.error(`ERROR: ${e.message}`);
    process.exit(2);
  }
  for (const l of formatear(res.fallos, "FALLO")) console.error(l);
  const s = res.resumen;
  console.log(`Positivas: ${s.positivas} archivos públicos. Negativas: ${s.negativas} direcciones de ${s.internos ?? 0} archivos internos (${s.exactas} exactas, exigidas con 404 directo). Pedidos: ${s.pedidos}.`);
  if (s.cierres) {
    console.log(`Variantes en las que el servidor cortó la conexión (confirmado con un segundo intento y con el control): ${s.cierres}.`);
    for (const d of s.cierres_detalle.slice(0, 25)) console.log(`  ${d}`);
  }
  if (s.no_enviadas) console.log(`Variantes que el cliente no pudo enviar (no prueban nada del sitio): ${s.no_enviadas}.`);
  if (s.internos_sin_leer) console.log(`Internos que no se pudieron leer para comparar su contenido: ${s.internos_sin_leer}.`);
  console.log(res.ok ? "Resultado: sin fallos." : `Resultado: ${res.fallos.length} fallos.`);
  process.exit(res.ok ? 0 : 1);
}
