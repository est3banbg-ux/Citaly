// Crea el blog (/blog/ y /blog/<slug>/) y las herramientas gratis (/herramientas/…) de citalyapp.com, y los pone en sitemap.xml.
// Se corre a mano: node tools/gen-blog.mjs   (el resultado se sube al repo; no depende de Firebase ni de internet).
// Contrato de las notas y reglas editoriales: tools/blog/LEEME.md. Las notas viven en tools/blog/notas/<slug>.html.
// Como gen-para.mjs, el diseño (CSS y guion) sale de index.html y los precios de cfg.js: si cambian allá, se vuelve a correr.
// Imágenes de vista previa: python3 tools/gen-blog-og.py (aparte, también a mano).
//
// Variables de entorno (para las pruebas):
//   BLOG_NOTAS=<carpeta>   lee las notas de otra carpeta
//   BLOG_SALIDA=<carpeta>  escribe blog/, herramientas/, sitemap.xml y blog-lastmod.json ahí, sin tocar el repo
//   BLOG_ESTRICTO=1        un aviso (nota relacionada o enlace a una nota que todavía no existe) también es error
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";

import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://citalyapp.com";
const NOTAS = path.resolve(process.env.BLOG_NOTAS || path.join(ROOT, "tools", "blog", "notas"));
const SAL = path.resolve(process.env.BLOG_SALIDA || ROOT);
const ESTRICTO = process.env.BLOG_ESTRICTO === "1";
const MARCA = "<!-- generado por tools/gen-blog.mjs: no editar a mano -->";

const errores = [], avisos = [];
const mal = (donde, m) => errores.push(`${donde}: ${m}`);
const aviso = (donde, m) => { avisos.push(`${donde}: ${m}`); console.warn(`⚠️  ${donde}: ${m}`); };

// ---- cfg.js (precios, WhatsApp) leído igual que en gen-para.mjs
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "cfg.js"), "utf8") + "\n;this.__C = CITALY;", ctx);
const C = ctx.__C;
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const crc = n => "₡" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");   // igual que gen-para: ₡4.900
const today = new Date().toISOString().slice(0, 10);
const waNum = String(C.wa || "").replace(/\D/g, "");
if (!/^506\d{8}$/.test(waNum)) throw new Error("cfg.js: C.wa no es un número de Costa Rica (506 + 8 dígitos)");
const WA_TXT = waNum.slice(3, 7) + "-" + waNum.slice(7);
const WA = `https://api.whatsapp.com/send?phone=${waNum}&text=${encodeURIComponent("Hola, quiero información sobre Citaly")}`;
const mesesPromo = C.promoMesesTxt ? C.promoMesesTxt() : `los primeros ${C.monthly.promoMonths} meses`;
if (!C.plans?.arranque?.yr?.crc) throw new Error("cfg.js: falta el precio anual de Arranque (plans.arranque.yr.crc)");

// ---- Diseño: el mismo de la página de venta (se toma de index.html, como en gen-para.mjs)
const VENTA = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const ESTILO = (VENTA.match(/<style>([\s\S]*?)<\/style>/) || [])[1];
const GUION = [...VENTA.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes("50/50 de la portada"));
if (!ESTILO || !GUION) throw new Error("No encontré el <style> o el script de la portada en index.html");
const PIXEL0 = (VENTA.match(/<!-- Meta Pixel -->[\s\S]*?<!-- End Meta Pixel -->\s*<script>[\s\S]*?<\/script>/) || [])[0];
if (!PIXEL0 || !/fbq\('init','\d{10,20}'\)/.test(PIXEL0) || !/"Lead"/.test(PIXEL0)) throw new Error("No encontré el píxel de Meta (con su «Lead») en index.html");
if (!/function origen\(\)/.test(GUION) || !/function ctaOri\(\)/.test(GUION)) throw new Error("El guion de index.html ya no trae origen()/ctaOri(): los anuncios que mandan al blog perderían su ?desde=");
// Píxel con autoConfig apagado: sin eso Meta manda solo los clics en botones y lo que encuentra en la página. En el blog y las
// herramientas solo queremos PageView, «Lead» (crear cuenta) y «Contact» (WhatsApp), igual que en la página de venta.
const PIXEL_ID = PIXEL0.match(/fbq\('init','(\d{10,20})'\)/)[1];
const PIXEL = PIXEL0.replace(`fbq('init','${PIXEL_ID}')`, `fbq('set','autoConfig',false,'${PIXEL_ID}');fbq('init','${PIXEL_ID}')`);
if (!PIXEL.includes("autoConfig")) throw new Error("No pude apagar autoConfig en el píxel");
// La calculadora de la página de venta (sección + su parte del guion), para /herramientas/calculadora-citas-perdidas/
const CALC = (VENTA.match(/<section class="cuenta osc" id="calculadora">[\s\S]*?<\/section>/) || [])[0];
if (!CALC || !/function calc\(\)\{/.test(GUION) || !/if\(cR\)\{cR\.oninput=calc;cP\.oninput=calc;calc\(\)\}/.test(GUION)) throw new Error("Cambió la calculadora de index.html (sección #calculadora o calc() del guion): revisar gen-blog.mjs");
const CFG_V = (VENTA.match(/<script src="cfg\.js\?v=([^"]+)" defer><\/script>/) || [])[1];
if (!CFG_V) throw new Error("No encontré <script src=\"cfg.js?v=…\" defer> en index.html");
const JS_COPIAR = fs.readFileSync(path.join(ROOT, "tools", "blog", "js", "copiar.js"), "utf8");
const JS_MENSAJES = fs.readFileSync(path.join(ROOT, "tools", "blog", "js", "mensajes.js"), "utf8");
// En las herramientas, la barra pegada de abajo se esconde mientras la herramienta está en pantalla: si no, tapa los campos
// mientras la persona escribe (el guion de index.html solo la esconde en la demo, el capó y el cierre).
const JS_TAPA = id => `(function(){var h=document.getElementById(${JSON.stringify(id)}),b=document.getElementById("pega");if(!h||!b||!("IntersectionObserver" in window))return;
new IntersectionObserver(function(e){b.classList.toggle("fuera",e[0].isIntersecting)},{threshold:0}).observe(h)})();`;
for (const [n, s] of [["copiar.js", JS_COPIAR], ["mensajes.js", JS_MENSAJES]]) if (/<\/script/i.test(s)) throw new Error(`tools/blog/js/${n} no puede traer </script>`);

// ---- Rubros de /para/: carpetas reales y su nombre corto (el `corto` de TIPOS en gen-para.mjs)
const PARA_SRC = fs.readFileSync(path.join(ROOT, "tools", "gen-para.mjs"), "utf8");
const CORTO = {};
for (const m of PARA_SRC.matchAll(/^\s{2}"?([a-z]+)"?:\s*\{\s*(?:tipo:\s*"[a-z]+",\s*)?"?corto"?:\s*"([^"]+)"/gm)) CORTO[m[1]] = m[2];
const PARA_DIRS = fs.readdirSync(path.join(ROOT, "para"), { withFileTypes: true }).filter(d => d.isDirectory() && fs.existsSync(path.join(ROOT, "para", d.name, "index.html"))).map(d => d.name);
for (const d of PARA_DIRS) if (!CORTO[d]) throw new Error(`No encontré el «corto» de /para/${d}/ en gen-para.mjs (cambió el formato de TIPOS)`);

// ---- Contrato del LEEME
const CATEGORIAS = ["Mensajes y plantillas", "Agenda y ausencias", "Cobros", "Empezar con citas en línea"];
const catId = c => c.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const DESDE_RE = /^[a-z0-9][a-z0-9_-]{1,39}$/;
const FECHA_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
const fechaTxt = f => { const [a, m, d] = f.split("-").map(Number); return `${d} ${MESES[m - 1]} ${a}`; };
const registro = desde => { if (!DESDE_RE.test(desde)) mal("origen", `la clave «${desde}» no sirve (2–40 caracteres: minúsculas, números, - y _)`); return `/app/?nuevo=1&desde=${desde}`; };
const VARS = desde => ({
  prueba: String(C.trialDays), promo: crc(C.monthly.promo), promo_meses: mesesPromo, arranque: crc(C.plans.arranque.crc),
  turbo: crc(C.plans.turbo.crc), nitro: crc(C.plans.nitro.crc), anual_arranque: crc(C.plans.arranque.yr.crc), wa: WA_TXT, registro: registro(desde)
});
const pon = (s, vars, donde) => String(s).replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (t, k) => { if (!(k in vars)) { mal(donde, `variable desconocida {{${k}}}`); return t; } return esc(vars[k]); });

// Etiquetas y atributos que se pueden usar en el cuerpo (LEEME, «Lo que se puede usar en el cuerpo»)
const PERMITIDO = { p: ["class"], h2: ["id"], h3: [], ul: [], ol: [], li: [], strong: [], em: [], a: ["href"], br: [],
  blockquote: ["class", "data-t"], aside: ["class", "data-t"], table: ["class"], thead: [], tbody: [], tr: [], th: [], td: [] };
const CLASES = { p: ["entrada"], blockquote: ["copiar"], aside: ["dato"], table: ["tabla"] };
const attrs = s => { const o = {}; for (const m of s.matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*"([^"]*)")?/g)) o[m[1].toLowerCase()] = m[2] ?? ""; return o; };
const sinTags = s => s.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

// ---- Herramientas (las páginas se arman abajo; aquí lo que necesitan los enlaces y el sitemap)
const HERR = [
  { clave: "mensajes-whatsapp-para-citas", corta: "mensajes", nombre: "Generador de mensajes de WhatsApp para citas",
    title: "Generador de mensajes de WhatsApp para citas | Citaly",
    desc: "Armá el mensaje para confirmar, recordar o mover una cita, o pedir el adelanto por SINPE. De usted o de vos, gratis y sin registrarte.",
    resumen: "Confirmar, recordar, pedir adelanto por SINPE, mover la cita o pedir la reseña. De usted o de vos, listo para copiar." },
  { clave: "calculadora-citas-perdidas", corta: "calculadora", nombre: "Calculadora: cuánta plata perdés por citas que no llegan",
    title: "Calculadora de citas perdidas: cuánto perdés al mes | Citaly",
    desc: "Calculá cuánta plata se te va al mes por clientes que no llegan o que no reservan a tiempo. Con tus números y en colones, gratis.",
    resumen: "Poné cuántas citas se te pierden por semana y cuánto te deja cada una, y mirá cuánto suma al mes." }
];
const HERR_RUTAS = new Set(["/herramientas/", ...HERR.map(h => `/herramientas/${h.clave}/`)]);

// ---- Leer y validar las notas
const archivos = fs.existsSync(NOTAS) ? fs.readdirSync(NOTAS).filter(f => f.endsWith(".html")).sort() : [];
// Sin notas no se sigue: generar con una carpeta vacía (o mal escrita en BLOG_NOTAS) borraría todas las notas ya publicadas.
if (!archivos.length) { console.error("\n❌ El blog no se generó: no encontré notas (*.html) en " + NOTAS); process.exit(1); }
const notas = [];
for (const f of archivos) {
  const donde = `notas/${f}`, src = fs.readFileSync(path.join(NOTAS, f), "utf8");
  const m = src.match(/^\s*<!--nota\s*([\s\S]*?)-->\s*([\s\S]*)$/);
  if (!m) { mal(donde, "no empieza con la cabecera <!--nota { … } -->"); continue; }
  let h; try { h = JSON.parse(m[1]); } catch (e) { mal(donde, "la cabecera no es JSON válido: " + e.message); continue; }
  const slug = f.replace(/\.html$/, "");
  if (h.slug !== slug) mal(donde, `"slug" (${h.slug}) tiene que ser igual al nombre del archivo (${slug})`);
  if (!SLUG_RE.test(slug) || slug.length < 3 || slug.length > 35) mal(donde, "el slug tiene que ser de 3 a 35 caracteres: minúsculas, números y guiones");
  if (("blog-" + slug).length > 40) mal(donde, "la clave de origen blog-<slug> pasaría de 40 caracteres");
  const txt = (k, min, max) => { const v = h[k]; if (typeof v !== "string" || !v.trim()) { mal(donde, `falta "${k}"`); return; } if (v.length < min || v.length > max) mal(donde, `"${k}" tiene ${v.length} caracteres (${min === 1 ? "máximo " + max : min + "–" + max})`); };
  txt("titulo", 1, 60); txt("h1", 1, 140); txt("desc", 110, 155); txt("resumen", 1, 160);
  if (!CATEGORIAS.includes(h.categoria)) mal(donde, `"categoria" tiene que ser una de: ${CATEGORIAS.join(" · ")}`);
  for (const k of ["fecha", "actualizada"]) if (typeof h[k] !== "string" || !FECHA_RE.test(h[k]) || isNaN(Date.parse(h[k]))) mal(donde, `"${k}" tiene que ser AAAA-MM-DD`);
  if (h.actualizada < h.fecha) mal(donde, `"actualizada" no puede ser antes de "fecha"`);
  if (!Array.isArray(h.rubros)) mal(donde, `"rubros" tiene que ser una lista (puede ir vacía)`);
  else for (const r of h.rubros) if (!PARA_DIRS.includes(r)) mal(donde, `el rubro «${r}» no existe en /para/`);
  if (!Array.isArray(h.relacionadas)) mal(donde, `"relacionadas" tiene que ser una lista`);
  if (h.faq !== undefined && (!Array.isArray(h.faq) || h.faq.some(x => !Array.isArray(x) || x.length !== 2 || x.some(y => typeof y !== "string" || !y.trim() || /</.test(y)))))
    mal(donde, `"faq" tiene que ser una lista de pares [pregunta, respuesta] en texto plano`);
  for (const k of ["titulo", "h1", "desc", "resumen"]) if (/\{\{/.test(h[k] || "")) mal(donde, `"${k}" no puede llevar variables {{…}} (solo el cuerpo y las preguntas)`);
  for (const k of Object.keys(h)) if (!["slug", "titulo", "h1", "desc", "resumen", "categoria", "fecha", "actualizada", "rubros", "relacionadas", "faq"].includes(k)) mal(donde, `clave desconocida "${k}"`);
  // Los comentarios HTML del cuerpo (p. ej. <!--fuentes … -->) son notas para quien escribe: nunca salen en la página.
  const cuerpo0 = m[2].replace(/<!--[\s\S]*?-->/g, "").trim();
  if (/<!--|-->/.test(cuerpo0)) mal(donde, "hay un comentario HTML sin cerrar en el cuerpo");
  notas.push({ ...h, slug, cuerpo0, donde });
}
const SLUGS = new Set(notas.map(n => n.slug));

// ---- Enlaces internos y de afuera (cuerpo de las notas y textos de las herramientas)
// Un enlace a una nota que todavía no existe (se escriben por tandas) queda como texto, con aviso.
function enlaces(html, donde) {
  return html.replace(/<a href="([^"]*)">([\s\S]*?)<\/a>/g, (todo, href, dentro) => {
    if (/^https:\/\/[^\s"]+$/.test(href)) return `<a href="${href}" target="_blank" rel="noopener">${dentro}</a>`;
    if (/^http:/.test(href)) { mal(donde, `enlace sin https: ${href}`); return todo; }
    if (href.startsWith("/app/?nuevo=1&desde=")) return todo;   // {{registro}}
    if (!href.startsWith("/")) { mal(donde, `enlace interno sin ruta completa (empezá con /): ${href}`); return todo; }
    const ruta = href.split("#")[0].split("?")[0];
    let b = ruta.match(/^\/blog\/([a-z0-9-]+)\/$/);
    if (b) { if (SLUGS.has(b[1])) return todo; aviso(donde, `enlaza a /blog/${b[1]}/, que todavía no existe: queda como texto`); return dentro; }
    if (ruta === "/blog/") return todo;
    if (ruta.startsWith("/herramientas/")) { if (HERR_RUTAS.has(ruta)) return todo; mal(donde, `la herramienta ${ruta} no existe`); return todo; }
    if (ruta.startsWith("/blog/")) { mal(donde, `ruta del blog mal escrita: ${href} (va /blog/<slug>/)`); return todo; }
    const f = path.join(ROOT, ruta);
    if (ruta === "/" || fs.existsSync(f) && fs.statSync(f).isFile() || fs.existsSync(path.join(f, "index.html"))) return todo;
    mal(donde, `el enlace ${href} no lleva a ninguna página del sitio`); return todo;
  });
}

// ---- Cuerpo de una nota: validar y transformar
function cuerpoNota(n) {
  const donde = n.donde, vars = VARS("blog-" + n.slug);
  let html = pon(n.cuerpo0, vars, donde);
  // Lo prohibido, con un mensaje claro (además de la lista de etiquetas permitidas)
  for (const [re, que] of [[/<h1[\s>]/i, "<h1>"], [/<script/i, "<script>"], [/<style/i, "<style>"], [/\sstyle\s*=/i, "estilos en línea (style=)"], [/<img/i, "imágenes (<img>)"], [/<[^>]*\son[a-z]+\s*=/i, "eventos (on…=)"]])
    if (re.test(html)) mal(donde, `el cuerpo no puede traer ${que}`);
  for (const t of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g)) {
    const tag = t[2].toLowerCase(), a = attrs(t[3].replace(/\/$/, ""));
    if (!PERMITIDO[tag]) { mal(donde, `etiqueta no permitida <${tag}>`); continue; }
    if (t[1]) continue;
    for (const k of Object.keys(a)) if (!PERMITIDO[tag].includes(k)) mal(donde, `<${tag}> no puede llevar el atributo ${k}`);
    if (a.class !== undefined && !(CLASES[tag] || []).includes(a.class)) mal(donde, `<${tag} class="${a.class}"> no existe`);
    if ((tag === "blockquote" || tag === "aside") && a.class === undefined) mal(donde, `<${tag}> tiene que llevar class (copiar o dato)`);
    if (tag === "aside" && !["Ojo", "Dato", "Ejemplo"].includes(a["data-t"])) mal(donde, `<aside class="dato"> lleva data-t Ojo, Dato o Ejemplo`);
    if (tag === "blockquote" && !(a["data-t"] || "").trim()) mal(donde, `<blockquote class="copiar"> necesita data-t (el título corto)`);
    if (tag === "table" && a.class !== "tabla") mal(donde, `<table> va con class="tabla"`);
    if (tag === "a" && !a.href) mal(donde, "un <a> sin href");
  }
  // Cada etiqueta que abre, cierra, y en orden (un <li> o un <p> sin cerrar descuadra todo lo que sigue)
  const pila = [];
  for (const t of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)[^>]*>/g)) {
    const tag = t[2].toLowerCase();
    if (tag === "br" || !PERMITIDO[tag]) continue;
    if (!t[1]) { pila.push(tag); continue; }
    const abre = pila.pop();
    if (abre !== tag) { mal(donde, abre ? `se cierra </${tag}> pero lo que estaba abierto era <${abre}>` : `sobra un </${tag}>`); break; }
  }
  if (pila.length) mal(donde, `queda sin cerrar: <${pila.join(">, <")}>`);
  // Los enlaces van exactos, <a href="…">: así pasan todos por enlaces() (que revisa a dónde llevan y abre los de afuera en otra pestaña)
  if ((html.match(/<a\b/gi) || []).length !== (html.match(/<a href="[^"]*">/g) || []).length) mal(donde, 'los enlaces se escriben exactos: <a href="…"> (sin espacios ni atributos de más)');
  // Un aviso es un solo párrafo: listas, tablas u otros bloques adentro dan HTML inválido
  for (const m of html.matchAll(/<aside\b[^>]*>([\s\S]*?)<\/aside>/g)) if (/<(?:p|ul|ol|li|table|blockquote|h2|h3|aside)\b/i.test(m[1])) mal(donde, '<aside class="dato"> lleva solo texto (con <strong>, <em>, <a> o <br>): nada de listas, tablas ni párrafos adentro');
  const entradas = html.match(/<p class="entrada">/g) || [];
  if (entradas.length !== 1) mal(donde, `tiene que haber exactamente un <p class="entrada"> (hay ${entradas.length})`);
  else if (!html.startsWith('<p class="entrada">')) mal(donde, `<p class="entrada"> va de primero`);
  const palabras = sinTags(html).split(" ").filter(Boolean).length;
  html = enlaces(html, donde);
  // h2 con id único (si no trae, se saca del texto)
  const ids = new Set(), h2s = [];
  html = html.replace(/<h2(?: id="([^"]*)")?>([\s\S]*?)<\/h2>/g, (t, id, dentro) => {
    let base = id || catId(sinTags(dentro)) || "parte";
    if (id && !/^[a-z0-9-]+$/.test(id)) mal(donde, `id de h2 inválido «${id}» (minúsculas, números y guiones)`);
    let k = base, i = 2; while (ids.has(k)) k = base + "-" + i++;
    if (k !== base && id) aviso(donde, `el id «${id}» se repite: el segundo queda «${k}»`);
    ids.add(k); h2s.push([k, sinTags(dentro)]);
    return `<h2 id="${k}">${dentro}</h2>`;
  });
  // Mensajes para copiar → tarjeta con título y botón
  let nc = 0;
  html = html.replace(/<blockquote\b([^>]*)>([\s\S]*?)<\/blockquote>/g, (t, at, dentro) => {
    const a = attrs(at), id = `copiar-${++nc}`;
    const limpio = dentro.replace(/\s+/g, " ").replace(/\s*<br\s*\/?>\s*/g, "<br>").trim();
    return `<div class="copiar"><div class="copiar-cab"><span class="copiar-t">${esc(a["data-t"])}</span><button type="button" class="copiar-b" data-copiar="${id}" aria-label="Copiar: ${esc(a["data-t"])}">Copiar</button></div><blockquote id="${id}">${limpio}</blockquote><span class="vh" aria-live="polite" data-aviso></span></div>`;
  });
  // Avisos con la cinta
  html = html.replace(/<aside\b([^>]*)>([\s\S]*?)<\/aside>/g, (t, at, dentro) => `<aside class="dato"><span class="cinta">${esc(attrs(at)["data-t"])}</span><p>${dentro.trim()}</p></aside>`);
  // Tablas con scroll horizontal propio (máximo 4 columnas)
  html = html.replace(/<table class="tabla">[\s\S]*?<\/table>/g, t => {
    const fila = (t.match(/<tr>[\s\S]*?<\/tr>/) || [""])[0], cols = (fila.match(/<t[hd][\s>]/g) || []).length;
    if (!/<thead>/.test(t) || !/<tbody>/.test(t)) mal(donde, "la tabla necesita <thead> y <tbody>");
    if (cols > 4) mal(donde, `la tabla tiene ${cols} columnas (máximo 4)`);
    const tit = [...t.matchAll(/<th>([\s\S]*?)<\/th>/g)].map(x => sinTags(x[1])).filter(Boolean).join(", ") || "tabla";
    // Primera celda del encabezado vacía = la primera columna son los nombres de las filas: se queda fija al deslizar
    const filas = /<thead>\s*<tr>\s*<th>\s*<\/th>/.test(t);
    return `<div class="tabla-x${filas ? " filas" : ""}" role="region" aria-label="${esc("Tabla: " + tit)}" tabindex="0">${t.replace('<table class="tabla">', `<table class="tabla c${cols}">`)}</div>${cols >= 3 ? `<p class="tabla-pista" aria-hidden="true">Deslizá la tabla para ver todas las columnas →</p>` : ""}`;
  });
  // «En esta nota» (con 4 o más h2) después de la entrada, y la tarjeta de llamado antes del 3.er h2 (o del último)
  const llamado = `<aside class="llamado" aria-label="Probar Citaly"><p class="llamado-t">¿Querés que tus clientes reserven solos?</p><a class="btn btn-p" href="${vars.registro}">Probar gratis ${esc(vars.prueba)} días</a><p class="llamado-n">Sin tarjeta y sin contrato.</p></aside>`;
  const pos = [...html.matchAll(/<h2 id=/g)].map(x => x.index);
  if (pos.length) { const i = pos.length >= 4 ? pos[2] : pos[pos.length - 1]; html = html.slice(0, i) + llamado + html.slice(i); }
  else html += llamado;
  if (h2s.length >= 4) html = html.replace(/(<p class="entrada">[\s\S]*?<\/p>)/, `$1<nav class="indice" aria-label="En esta nota"><p class="indice-t">En esta nota</p><ol>${h2s.map(([k, t]) => `<li><a href="#${k}">${esc(t)}</a></li>`).join("")}</ol></nav>`);
  return { html, palabras, min: Math.max(2, Math.ceil(palabras / 200)) };
}

// ---- CSS propio del blog y las herramientas (encima del de la página de venta)
const css = ESTILO + `
/* --- blog y herramientas (tools/gen-blog.mjs) --- */
.pega.dos{display:flex;gap:8px}
.pega.dos .btn{flex:1 1 0;width:auto;min-width:0;padding:0 14px;white-space:nowrap}
.pega.fuera{transform:translateY(160%);visibility:hidden}
.pega.dos .btn-w{flex:0 0 auto;padding:0 18px;background:#fff;color:var(--tinta);box-shadow:0 16px 34px -10px rgba(0,0,0,.7)}
@media(min-width:860px){.pega.dos{display:none}}
[hidden]{display:none!important}
.lee{width:min(40rem,100% - 40px);margin-inline:auto}
.cab{padding:clamp(34px,5vw,72px) 0 clamp(52px,7vw,96px)}
.migas ol{display:flex;flex-wrap:wrap;gap:4px 8px;font:600 14.5px/1.3 var(--b);color:var(--humo)}
.migas li+li::before{content:"›";margin-right:8px;color:var(--humo)}
.migas a{color:#e4e0f5;text-underline-offset:4px}
.cab h1{font-size:clamp(34px,6vw,58px);line-height:1.02;margin-top:18px}
.cab .bajada{max-width:34em}
.cab .meta{margin-top:20px;font-size:15px;color:var(--humo)}
.cab.ancha .lee{width:min(1160px,100% - 40px)}
.cab.ancha h1{max-width:16em}
/* la nota: se lee en celular primero */
.cuerpo{background:#fff;padding:clamp(44px,6vw,80px) 0 clamp(56px,7vw,96px)}
.nota{font-size:18px;line-height:1.7;color:var(--tinta);overflow-wrap:break-word}
.nota>*+*{margin-top:1.15em}
.nota .entrada{font-size:clamp(19px,2vw,20.5px);line-height:1.62}
.nota h2{font-size:clamp(26px,3.6vw,36px);line-height:1.12;letter-spacing:-.03em;margin-top:2.1em;scroll-margin-top:84px}
.nota h3{font-size:21.5px;line-height:1.25;margin-top:1.9em}
.nota h2+*,.nota h3+*{margin-top:.65em}
.nota li{position:relative;padding-left:1.55em}
.nota li+li{margin-top:.55em}
.nota ul>li::before{content:"";position:absolute;left:.4em;top:.68em;width:7px;height:7px;border-radius:50%;background:var(--morado)}
.nota ol{counter-reset:n}
.nota ol>li{counter-increment:n}
.nota ol>li::before{content:counter(n) ".";position:absolute;left:0;top:0;font:800 1em/1.7 var(--h);color:var(--morado)}
.nota a:not(.btn){font-weight:600;color:var(--tinta);text-decoration-color:var(--morado);text-decoration-thickness:2px;text-underline-offset:4px}
@media(hover:hover) and (pointer:fine){.nota a:not(.btn):hover{color:var(--morado)}}
.nota strong{font-weight:700}
.indice{background:var(--papel);border-radius:16px;padding:18px 20px 20px}
.indice-t{font:700 15px/1.3 var(--h);color:var(--gris)}
.nota .indice ol{margin-top:8px}
.nota .indice li+li{margin-top:.3em}
.nota .indice a:not(.btn){font-weight:600;text-decoration-thickness:1.5px}
/* mensaje para copiar */
.copiar{background:var(--papel);border-radius:16px;padding:12px 12px 18px 18px}
.copiar blockquote{padding-right:6px}
.copiar-cab{display:flex;align-items:center;justify-content:space-between;gap:12px}
.copiar-t{font:700 14.5px/1.3 var(--h);color:var(--gris);min-width:0}
.copiar-b{flex:none;min-height:44px;min-width:88px;padding:0 16px;border-radius:12px;background:#fff;box-shadow:inset 0 0 0 1.5px rgba(23,18,46,.2);font-weight:700;font-size:15px;transition:transform 160ms var(--out),background-color .16s ease,color .16s ease}
.copiar-b:active{transform:scale(.97)}
.copiar-b.ok{background:var(--tinta);color:#fff;box-shadow:none}
@media(hover:hover) and (pointer:fine){.copiar-b:not(.ok):hover{box-shadow:inset 0 0 0 1.5px var(--tinta)}}
.copiar blockquote{margin:8px 0 0;white-space:pre-line;font-size:17px;line-height:1.62;-webkit-user-select:text;user-select:text}
/* aviso con la cinta */
.nota .dato{position:relative;margin-top:2em;padding:26px 18px 16px;border-radius:16px;box-shadow:inset 0 0 0 1.5px var(--raya)}
.dato .cinta{position:absolute;top:-13px;left:14px;font-size:13.5px;padding:7px 12px}
.dato p{font-size:16.5px;line-height:1.6;color:var(--gris)}
/* tablas */
.tabla-x{overflow-x:auto;border-radius:14px;border:1.5px solid var(--raya)}
.tabla{border-collapse:separate;border-spacing:0;width:100%;min-width:480px;font-size:16px;line-height:1.5}
.tabla.c4{min-width:580px}
/* con 1 o 2 columnas la tabla cabe entera en 360 px: sin ancho mínimo ni scroll, y las palabras largas se parten */
.tabla.c1,.tabla.c2{min-width:0;table-layout:fixed}
.tabla.c1 :is(th,td),.tabla.c2 :is(th,td){overflow-wrap:break-word;padding:12px}
.filas th:first-child,.filas td:first-child{position:sticky;left:0;z-index:1;width:128px;background:#fff;font-weight:600;box-shadow:1px 0 0 var(--raya)}
.filas th:first-child{background:var(--papel)}
.tabla-pista{display:none;margin-top:8px!important;font-size:14px;color:var(--gris)}
@media(max-width:600px){.tabla-pista{display:block}}
.tabla th{background:var(--papel);text-align:left;font:700 15px/1.3 var(--h);padding:13px 14px}
.tabla td{padding:13px 14px;border-top:1px solid var(--raya);vertical-align:top}
.tabla th+th,.tabla td+td{border-left:1px solid var(--raya)}
/* llamado dentro de la nota: discreto */
.llamado{background:var(--laca);color:#f4f1ff;border-radius:18px;padding:22px 20px 20px;display:grid;gap:12px;justify-items:start;margin:2.2em 0}
.nota .llamado{margin-top:2.2em}
.llamado-t{font:800 clamp(21px,2.4vw,24px)/1.15 var(--h);letter-spacing:-.02em}
.llamado .btn{min-height:48px;padding:0 22px;font-size:16px}
.llamado-n{font-size:14.5px;color:var(--humo)}
/* quién escribe, relacionadas */
.autor{display:grid;grid-template-columns:48px minmax(0,1fr);gap:14px;align-items:start;padding:20px;border-radius:18px;background:var(--papel)}
.autor img{width:48px;height:48px;border-radius:13px}
.autor b{font:700 17px/1.3 var(--h)}
.autor p{color:var(--gris);font-size:16px;line-height:1.55;margin-top:4px}
.autor a{font-weight:600;color:var(--tinta);text-underline-offset:4px}
.sigue{background:#fff;padding:clamp(56px,7vw,96px) 0}
.sigue h2,.cat h2,.sec-t{font-size:clamp(28px,3.6vw,40px);line-height:1.05}
.rubros-b{margin-top:30px;display:flex;flex-wrap:wrap;gap:10px}
.rubros-b a{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:999px;box-shadow:inset 0 0 0 1.5px var(--raya);font-weight:600;font-size:15.5px;text-decoration:none;transition:box-shadow .16s ease}
@media(hover:hover) and (pointer:fine){.rubros-b a:hover{box-shadow:inset 0 0 0 1.5px var(--tinta)}}
/* tarjetas (índice del blog, relacionadas, herramientas) */
.tarjetas{margin-top:26px;display:grid;gap:16px}
.tarjeta{display:flex;flex-direction:column;gap:10px;padding:28px 22px 22px;border-radius:20px;background:#fff;box-shadow:inset 0 0 0 1.5px var(--raya);text-decoration:none;color:var(--tinta);transition:box-shadow .16s ease,transform 160ms var(--out)}
.tarjeta:active{transform:scale(.99)}
.tarjeta .cinta{align-self:flex-start;font-size:13px;padding:7px 12px;margin:-4px 0 4px}
.tarjeta h3,.tarjeta h2{font:700 clamp(21px,2.2vw,23px)/1.2 var(--h);letter-spacing:-.02em}
.tarjeta p{color:var(--gris);font-size:16px;line-height:1.5}
.tarjeta small{margin-top:auto;padding-top:6px;color:var(--gris);font-size:14px}
@media(hover:hover) and (pointer:fine){.tarjeta:hover{box-shadow:inset 0 0 0 1.5px var(--tinta)}}
@media(min-width:700px){.tarjetas{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(min-width:1040px){.tarjetas.tres{grid-template-columns:repeat(3,minmax(0,1fr))}}
.cat{scroll-margin-top:84px}
.cat+.cat{margin-top:clamp(56px,7vw,90px)}
.franja{margin-top:clamp(56px,7vw,90px);display:grid;gap:14px;justify-items:start;padding:clamp(26px,4vw,40px);border-radius:22px;background:var(--laca);color:#f4f1ff}
.franja h2{font-size:clamp(26px,3.4vw,36px);line-height:1.08}
.franja p{color:#c9c4e0;max-width:36em}
.franja .btn-s{color:#fff;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.5)}
.cierre.solo{padding:clamp(80px,10vw,130px) 0}
/* herramientas */
.herr{display:grid;gap:30px}
.herr>*{min-width:0}
.grupo{border:0;margin:0;padding:0;min-width:0}
.grupo+.grupo,.campos{margin-top:24px}
.grupo legend{padding:0;font:700 17px/1.3 var(--h);margin-bottom:10px}
.opciones{display:flex;flex-wrap:wrap;gap:8px}
.opcion{position:relative;display:inline-flex}
.opcion input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer}
.opcion span{display:inline-flex;align-items:center;min-height:44px;padding:0 15px;border-radius:999px;background:#fff;box-shadow:inset 0 0 0 1.5px rgba(23,18,46,.2);font-weight:600;font-size:15px;transition:background-color .16s ease,color .16s ease}
.opcion input:checked+span{background:var(--tinta);color:#fff;box-shadow:none}
.opcion input:focus-visible+span{outline:3px solid var(--coral);outline-offset:2px}
.campos{display:grid;gap:16px}
.fld label{display:block;font-weight:600;font-size:15.5px;margin-bottom:6px}
.fld label small{font-weight:400;color:var(--gris)}
.fld input{width:100%;min-height:50px;padding:0 14px;border:0;border-radius:12px;background:#fff;box-shadow:inset 0 0 0 1.5px rgba(23,18,46,.25);font:400 17px var(--b);color:var(--tinta)}
.fld input:focus{outline:0;box-shadow:inset 0 0 0 2px var(--morado)}
.fld input::placeholder{color:#6f6a8a}
.salida .copiar{padding-bottom:20px}
.salida .copiar blockquote{font-size:17.5px}
.hueco{background:rgba(234,217,162,.75);border-radius:4px;padding:0 2px}
.salida .btn{width:100%;margin-top:14px}
.privado{margin-top:14px;font-size:15px;color:var(--gris)}
.explica{background:var(--papel);padding:clamp(56px,7vw,96px) 0}
.explica .nota{max-width:none}
@media(min-width:900px){.herr{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:56px;align-items:start}.salida{position:sticky;top:96px}}
.cab+.cuenta{padding-top:0}
@media(max-width:380px){.nota{font-size:17px}.copiar blockquote{font-size:16.5px}}
@media(prefers-reduced-motion:reduce){.copiar-b,.tarjeta,.opcion span,.rubros-b a{transition:none}}
`;

// ---- Partes comunes de la página
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
const ORG = { "@type": "Organization", "@id": `${ORIGIN}/#org`, name: "Citaly", url: ORIGIN + "/", logo: `${ORIGIN}/icon-512.png` };
// ?v= de una imagen de vista previa = hash del archivo: si se vuelve a dibujar (título, categoría o diseño), las redes sueltan la vieja.
// Por eso gen-blog-og.py se corre ANTES que este generador. Si la imagen todavía no existe, queda v=0 (y abajo sale el aviso).
const vImg = rel => { const f = path.join(ROOT, rel); return fs.existsSync(f) ? crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex").slice(0, 8) : "0"; };
const OG_GEN = `${ORIGIN}/img/og-blog.jpg?v=${vImg("img/og-blog.jpg")}`;
const OG_HERR = `${ORIGIN}/img/og-herramientas.jpg?v=${vImg("img/og-herramientas.jpg")}`;
// p: {title, desc, ruta, ld, og, tipo: "article"|"website", publicada, modificada, pixel: true|false, cfg: true|false}
const head = p => `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
${MARCA}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${ORIGIN}${p.ruta}">
<meta property="og:type" content="${p.tipo || "website"}"><meta property="og:locale" content="es_CR"><meta property="og:site_name" content="Citaly">
<meta property="og:url" content="${ORIGIN}${p.ruta}"><meta property="og:title" content="${esc(p.ogTitle || p.title)}"><meta property="og:description" content="${esc(p.desc)}">
${p.tipo === "article" ? `<meta property="article:published_time" content="${p.publicada}"><meta property="article:modified_time" content="${p.modificada}">
` : ""}<meta property="og:image" content="${p.og || OG_GEN}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(p.ogTitle || p.title)}"><meta name="twitter:description" content="${esc(p.desc)}"><meta name="twitter:image" content="${p.og || OG_GEN}">
<meta name="theme-color" content="#07060c">
<link rel="icon" href="/favicon-32.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=Figtree:wght@400;600;700&display=swap" rel="stylesheet">
${p.cfg ? `<script src="/cfg.js?v=${CFG_V}" defer></script>
` : ""}${ld(p.ld)}
<style>${css}</style>
${p.pixel === false ? "<!-- Sin píxel de Meta: esta página tiene campos donde se escriben datos de clientes (tools/blog/LEEME.md) -->" : PIXEL}
</head>
<body>`;
const promoTxt = () => { const p = crc(C.monthly.promo); return `<span class="largo">Promo de lanzamiento: plan Arranque a <b>${p}</b> ${mesesPromo}. <u>Quiero la promo</u></span><span class="corto">Promo: Arranque a <b>${p}</b> ${mesesPromo}</span>`; };
const nav = cta => `
<a class="promo" href="${cta}">${promoTxt()}</a>
<header class="menu"><div class="caja">
  <a class="logo" href="/"><img src="/icon-192.png" alt="" width="30" height="30">citaly</a>
  <nav aria-label="Principal"><a class="solo-compu" href="/para/">Para tu negocio</a><a class="solo-compu" href="/#precio">Planes</a><a class="ini" href="/app/">Iniciar sesión</a><a class="btn btn-p" href="${cta}">Probar gratis</a></nav>
</div></header>`;
const migas = l => `<nav class="migas" aria-label="Estás en"><ol>${l.map(([t, u]) => `<li>${u ? `<a href="${u}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`}</li>`).join("")}</ol></nav>`;
const cierre = cta => `
<section class="cierre osc solo" id="cierre">
  <div class="caja">
    <h2>Probá Citaly ${C.trialDays} días, gratis</h2>
    <p class="bajada">Sin tarjeta, sin contrato y listo en 2 minutos.</p>
    <div class="hacer"><a class="btn btn-p" href="${cta}">Crear mi cuenta gratis</a><a class="btn btn-s" href="${WA}" target="_blank" rel="noopener">Escribinos por WhatsApp</a></div>
  </div>
</section>`;
const foot = () => `<footer class="pata"><div class="caja">
  <a class="logo" href="/" style="color:#fff;font-size:19px"><img src="/icon-192.png" alt="" width="24" height="24" style="width:24px;height:24px;border-radius:7px">citaly</a>
  <nav aria-label="Pie de página"><a href="${WA}" target="_blank" rel="noopener">WhatsApp ${WA_TXT}</a><a href="https://www.tiktok.com/@citaly444" target="_blank" rel="noopener">TikTok</a><a href="/para/">Todos los tipos de negocio</a><a href="/blog/">Blog</a><a href="/herramientas/">Herramientas gratis</a><a href="/terminos.html">Términos</a><a href="/privacidad.html">Privacidad</a></nav>
  <span>Hecho en Costa Rica.</span>
</div></footer>`;
const dock = cta => `<div class="pega dos" id="pega"><a class="btn btn-p" href="${cta}">Probar gratis ${C.trialDays} días</a><a class="btn btn-w" href="${WA}" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp">WhatsApp</a></div>`;
const guion = (...extra) => `<script>${GUION}</script>` + extra.map(s => `\n<script>${s}</script>`).join("");
const fin = cta => `\n</main>\n${foot()}${dock(cta)}\n`;
const tarjeta = (n, nivel = "h3") => `<a class="tarjeta" href="/blog/${n.slug}/"><span class="cinta">${esc(n.categoria)}</span><${nivel}>${esc(n.h1)}</${nivel}><p>${esc(n.resumen)}</p><small>${n.min} min · ${fechaTxt(n.fecha)}</small></a>`;
const tituloGoogle = t => (t + " | Citaly").length <= 60 ? t + " | Citaly" : t;
const ogNota = n => `${ORIGIN}/blog/${n.slug}/og.jpg?v=${vImg(`blog/${n.slug}/og.jpg`)}`;

// ---- Página de una nota
for (const n of notas) Object.assign(n, cuerpoNota(n));
for (const n of notas) {
  n.rel = [];
  for (const r of n.relacionadas || []) {
    if (r === n.slug) mal(n.donde, "una nota no puede ser relacionada de sí misma");
    else if (SLUGS.has(r)) n.rel.push(notas.find(x => x.slug === r));
    else aviso(n.donde, `la nota relacionada «${r}» todavía no existe: se omite`);
  }
}
function paginaNota(n) {
  const vars = VARS("blog-" + n.slug), cta = vars.registro, url = `${ORIGIN}/blog/${n.slug}/`;
  const faq = (n.faq || []).map(([q, a]) => [pon(esc(q), vars, n.donde), pon(esc(a), vars, n.donde)]);
  const ldNota = { "@context": "https://schema.org", "@graph": [ORG,
    { "@type": "BlogPosting", headline: n.h1, description: n.desc, datePublished: n.fecha, dateModified: n.actualizada, inLanguage: "es-CR",
      author: { "@id": ORG["@id"] }, publisher: { "@id": ORG["@id"] }, mainEntityOfPage: url, url, image: ogNota(n), articleSection: n.categoria, wordCount: n.palabras },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Citaly", item: ORIGIN + "/" },
      { "@type": "ListItem", position: 2, name: "Blog", item: ORIGIN + "/blog/" },
      { "@type": "ListItem", position: 3, name: n.h1, item: url }] },
    // solo si la nota trae preguntas, con el mismo texto que se ve
    ...(faq.length ? [{ "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: sinTags(q), acceptedAnswer: { "@type": "Answer", text: sinTags(a) } })) }] : [])] };
  const fecha = n.actualizada !== n.fecha
    ? `<time datetime="${n.fecha}">${fechaTxt(n.fecha)}</time> · Actualizada el <time datetime="${n.actualizada}">${fechaTxt(n.actualizada)}</time>`
    : `<time datetime="${n.fecha}">${fechaTxt(n.fecha)}</time>`;
  const rubros = (n.rubros || []).map(r => `<a href="/para/${r}/">Sistema de citas para ${esc(CORTO[r])}</a>`).join("");
  return head({ title: tituloGoogle(n.titulo), ogTitle: n.titulo, desc: n.desc, ruta: `/blog/${n.slug}/`, ld: ldNota, og: ogNota(n), tipo: "article", publicada: n.fecha, modificada: n.actualizada }) + nav(cta) + `
<main>
<header class="cab osc">
  <div class="lee">
    ${migas([["Blog", "/blog/"], [n.categoria, `/blog/#${catId(n.categoria)}`]])}
    <h1>${esc(n.h1)}</h1>
    <p class="bajada">${esc(n.desc)}</p>
    <p class="meta">Equipo de Citaly · ${fecha} · ${n.min} min de lectura</p>
  </div>
</header>

<section class="cuerpo">
  <article class="lee nota">
${n.html}
  </article>
</section>
${faq.length ? `
<section class="dudas clara">
  <div class="caja">
    <h2>Preguntas frecuentes</h2>
    <div>${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>
  </div>
</section>` : ""}
<section class="sigue">
  <div class="caja">
    <div class="autor"><img src="/icon-192.png" alt="" width="48" height="48" loading="lazy"><div><b>Quién escribe</b><p>Citaly es un sistema de citas hecho en Costa Rica. Lo creó Esteban Bolaños para su propio negocio, GlassStudioCR (pulido de parabrisas y focos, en Alajuela), y hoy lo usan negocios de detailing, lavacar, talleres y otros que trabajan con cita. <a href="/">Conocé Citaly</a>.</p></div></div>
    ${n.rel.length || rubros ? `<h2 style="margin-top:clamp(48px,6vw,80px)">Seguí leyendo</h2>` : ""}
    ${n.rel.length ? `<div class="tarjetas tres">${n.rel.map(r => tarjeta(r)).join("")}</div>` : ""}
    ${rubros ? `<div class="rubros-b">${rubros}</div>` : ""}
  </div>
</section>
${cierre(cta)}` + fin(cta) + guion(JS_COPIAR) + `
</body></html>
`;
}

// ---- Índice del blog
function paginaBlog() {
  const cta = registro("blog-inicio"), ruta = "/blog/";
  const title = "Guías para negocios que trabajan con cita | Citaly";
  const desc = "Plantillas de mensajes, políticas de cancelación, adelantos por SINPE y cómo dejar de perder citas. Guías prácticas para negocios de Costa Rica.";
  const porCat = CATEGORIAS.map(c => [c, notas.filter(n => n.categoria === c).sort((a, b) => b.fecha.localeCompare(a.fecha) || a.slug.localeCompare(b.slug))]).filter(([, l]) => l.length);
  const ldB = { "@context": "https://schema.org", "@graph": [ORG,
    { "@type": ["Blog", "CollectionPage"], "@id": ORIGIN + ruta, name: "Blog de Citaly", headline: "Guías para negocios que trabajan con cita", description: desc, url: ORIGIN + ruta, inLanguage: "es-CR", publisher: { "@id": ORG["@id"] },
      blogPost: porCat.flatMap(([, l]) => l).map(n => ({ "@type": "BlogPosting", headline: n.h1, url: `${ORIGIN}/blog/${n.slug}/`, datePublished: n.fecha, dateModified: n.actualizada, image: ogNota(n) })) },
    { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Citaly", item: ORIGIN + "/" }, { "@type": "ListItem", position: 2, name: "Blog", item: ORIGIN + ruta }] }] };
  return { title, desc, html: head({ title, desc, ruta, ld: ldB }) + nav(cta) + `
<main>
<header class="cab osc ancha">
  <div class="lee">
    <h1>Guías para negocios que trabajan con cita</h1>
    <p class="bajada">Mensajes listos para copiar, cómo cobrar un adelanto por SINPE y qué hacer con los clientes que no llegan. Escritas en Costa Rica, para negocios de aquí.</p>
  </div>
</header>

<section class="blanca">
  <div class="caja">
    ${porCat.map(([c, l]) => `<section class="cat" id="${catId(c)}" aria-labelledby="t-${catId(c)}"><h2 id="t-${catId(c)}">${esc(c)}</h2><div class="tarjetas tres">${l.map(n => tarjeta(n)).join("")}</div></section>`).join("\n    ")}
    <div class="franja">
      <h2>Herramientas gratis</h2>
      <p>Un generador de mensajes de WhatsApp para confirmar y recordar citas, y una calculadora de cuánto te cuestan las citas que se pierden. Sin registrarte.</p>
      <a class="btn btn-s" href="/herramientas/">Ver las herramientas</a>
    </div>
  </div>
</section>
${cierre(cta)}` + fin(cta) + guion() + `
</body></html>
` };
}

// ---- Herramientas
const textoHerr = (html, desde, donde) => enlaces(pon(html, VARS(desde), donde), donde);
const ldHerr = (h, ruta) => ({ "@context": "https://schema.org", "@graph": [ORG,
  { "@type": "WebApplication", name: h.nombre, description: h.desc, url: ORIGIN + ruta, applicationCategory: "BusinessApplication", operatingSystem: "Web", inLanguage: "es-CR", isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "CRC" }, publisher: { "@id": ORG["@id"] } },
  { "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Citaly", item: ORIGIN + "/" },
    { "@type": "ListItem", position: 2, name: "Herramientas", item: ORIGIN + "/herramientas/" },
    { "@type": "ListItem", position: 3, name: h.nombre, item: ORIGIN + ruta }] }] });

function paginaHerrIndice() {
  const cta = registro("herr-inicio"), ruta = "/herramientas/";
  const title = "Herramientas gratis para negocios con cita | Citaly";
  const desc = "Generador de mensajes de WhatsApp para citas y calculadora de cuánta plata se pierde por citas que no llegan. Gratis, sin registrarte.";
  const ldI = { "@context": "https://schema.org", "@graph": [ORG,
    { "@type": "CollectionPage", name: "Herramientas gratis de Citaly", description: desc, url: ORIGIN + ruta, inLanguage: "es-CR", publisher: { "@id": ORG["@id"] },
      hasPart: HERR.map(h => ({ "@type": "WebApplication", name: h.nombre, url: `${ORIGIN}/herramientas/${h.clave}/` })) },
    { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Citaly", item: ORIGIN + "/" }, { "@type": "ListItem", position: 2, name: "Herramientas", item: ORIGIN + ruta }] }] };
  return { title, desc, html: head({ title, desc, ruta, ld: ldI, og: OG_HERR }) + nav(cta) + `
<main>
<header class="cab osc ancha">
  <div class="lee">
    <h1>Herramientas gratis para negocios con cita</h1>
    <p class="bajada">Para usar hoy mismo, sin crear cuenta ni llenar formularios.</p>
  </div>
</header>

<section class="blanca">
  <div class="caja">
    <div class="tarjetas">${HERR.map(h => `<a class="tarjeta" href="/herramientas/${h.clave}/"><span class="cinta">Gratis</span><h2 class="h3">${esc(h.nombre)}</h2><p>${esc(h.resumen)}</p><small>Abrir la herramienta</small></a>`).join("")}</div>
    <div class="franja">
      <h2>¿Buscás guías?</h2>
      <p>En el blog hay plantillas de mensajes, ejemplos de política de cancelación y más, escritos para negocios de Costa Rica.</p>
      <a class="btn btn-s" href="/blog/">Ir al blog</a>
    </div>
  </div>
</section>
${cierre(cta)}` + fin(cta) + guion() + `
</body></html>
` };
}

const TIPOS_MSJ = [["confirmar", "Confirmar la cita"], ["antes", "Recordar el día antes"], ["hoy", "Recordar el mismo día"], ["adelanto", "Pedir adelanto por SINPE"], ["mover", "Mover la cita"], ["nollego", "No llegó"], ["campo", "Se liberó un campo"], ["resena", "Agradecer y pedir reseña"]];
const CAMPOS_MSJ = [["negocio", "Nombre del negocio", "Barbería La Esquina"], ["cliente", "Nombre del cliente <small>(opcional)</small>", "María"], ["servicio", "Servicio", "corte y barba"],
  ["dia", "Día", "sábado 14"], ["hora", "Hora", "9:00 a. m."], ["monto", "Monto del adelanto", "₡5.000"], ["sinpe", "Número de SINPE Móvil", "8888-8888"], ["titular", "A nombre de", "Ana Rodríguez"],
  ["nueva", "Nueva fecha y hora que le ofrecés", "el lunes a las 10:00 a. m."], ["link", "Link de reseña de Google", "https://g.page/r/…"]];

function paginaMensajes() {
  const h = HERR[0], desde = "herr-" + h.corta, cta = registro(desde), ruta = `/herramientas/${h.clave}/`, donde = "herramientas/" + h.clave;
  const explica = textoHerr(`<h2 id="cuando">Cuándo mandar cada mensaje</h2>
<ul>
<li><strong>Confirmar la cita:</strong> apenas el cliente aparta la hora. Le da tranquilidad y deja por escrito el día y la hora; si hubo un malentendido, se nota de una vez.</li>
<li><strong>Recordar el día antes:</strong> en la tarde del día anterior, no a las 10 de la noche. Preguntar «¿nos confirma?» hace que el que no puede venir avise, y ese campo lo podés llenar.</li>
<li><strong>Recordar el mismo día:</strong> un par de horas antes, para citas temprano o clientes nuevos. Si ya confirmó ayer, no hace falta.</li>
<li><strong>Pedir adelanto por SINPE:</strong> para citas largas o fechas que se llenan. Decí claro cuánto es, a qué número y que se rebaja del total. Qué pasa con el adelanto si el cliente no llega lo decide tu negocio (esto no es asesoría legal).</li>
<li><strong>Mover la cita:</strong> apenas sepás del imprevisto, y siempre con una hora concreta para ofrecer.</li>
<li><strong>No llegó:</strong> el mismo día y sin regaño. Muchas veces fue un olvido, y el cliente agradece que le busqués otro campo.</li>
<li><strong>Se liberó un campo:</strong> a los clientes que querían esa hora o que suelen venir esos días.</li>
<li><strong>Pedir la reseña:</strong> el mismo día del servicio, mientras el cliente todavía se acuerda de cómo le fue, con el link directo a tu perfil de Google. Pedísela a todos por igual, sin dar nada a cambio.</li>
</ul>
<p>Si los clientes se te pierden seguido, en el blog hay una nota sobre <a href="/blog/clientes-que-no-llegan-a-la-cita/">qué hacer con los clientes que no llegan</a> y otra con <a href="/blog/politica-de-cancelacion-citas/">ejemplos de política de cancelación</a>.</p>`, desde, donde);
  const html = head({ title: h.title, desc: h.desc, ruta, ld: ldHerr(h, ruta), og: OG_HERR, pixel: false }) + nav(cta) + `
<main>
<header class="cab osc ancha">
  <div class="lee">
    ${migas([["Herramientas", "/herramientas/"], ["Mensajes de WhatsApp", null]])}
    <h1>${esc(h.nombre)}</h1>
    <p class="bajada">Elegí el tipo de mensaje, llená lo que querás y copialo o abrilo en WhatsApp. De usted o de vos.</p>
  </div>
</header>

<section class="blanca">
  <div class="caja herr" id="m-herr">
    <div>
      <fieldset class="grupo"><legend>¿Qué mensaje necesitás?</legend><div class="opciones">${TIPOS_MSJ.map(([v, t], i) => `<label class="opcion"><input type="radio" name="tipo" value="${v}"${i ? "" : " checked"}><span>${t}</span></label>`).join("")}</div></fieldset>
      <fieldset class="grupo"><legend>¿Cómo le hablás al cliente?</legend><div class="opciones"><label class="opcion"><input type="radio" name="trato" value="usted" checked><span>De usted</span></label><label class="opcion"><input type="radio" name="trato" value="vos"><span>De vos</span></label></div></fieldset>
      <div class="campos">${CAMPOS_MSJ.map(([k, l, ph]) => `<div class="fld" data-f="${k}"><label for="f-${k}">${l}</label><input id="f-${k}" type="text" autocomplete="off" maxlength="${k === "link" ? 300 : 120}" placeholder="${esc(ph)}"${k === "link" ? ' inputmode="url"' : k === "sinpe" ? ' inputmode="tel"' : ""}></div>`).join("")}</div>
    </div>
    <div class="salida">
      <div class="copiar"><div class="copiar-cab"><span class="copiar-t" id="m-tit">Tu mensaje</span><button type="button" class="copiar-b" data-copiar="m-texto" aria-label="Copiar el mensaje">Copiar</button></div><blockquote id="m-texto" aria-labelledby="m-tit"></blockquote><span class="vh" aria-live="polite" data-aviso></span></div>
      <a class="btn btn-p" id="m-wa" href="https://wa.me/" target="_blank" rel="noopener">Abrir en WhatsApp</a>
      <p class="privado">Lo que escribís aquí se queda en tu aparato: no se guarda ni se manda a ningún lado.</p>
    </div>
  </div>
</section>

<section class="explica">
  <div class="lee nota">
${explica}
    <aside class="llamado" aria-label="Probar Citaly"><p class="llamado-t">Con Citaly, confirmar y recordar es un toque: el mensaje ya sale escrito con los datos de la cita.</p><a class="btn btn-p" href="${cta}">Probar gratis ${C.trialDays} días</a><p class="llamado-n">Sin tarjeta y sin contrato.</p></aside>
  </div>
</section>
${cierre(cta)}` + fin(cta) + guion(JS_COPIAR, JS_MENSAJES, JS_TAPA("m-herr")) + `
</body></html>
`;
  return { title: h.title, desc: h.desc, html };
}

function paginaCalculadora() {
  const h = HERR[1], desde = "herr-" + h.corta, cta = registro(desde), ruta = `/herramientas/${h.clave}/`, donde = "herramientas/" + h.clave;
  const cambia = (s, de, a) => { if (!s.includes(de)) throw new Error("Cambió un texto de la calculadora en index.html («" + de + "»): revisar paginaCalculadora()"); return s.replace(de, () => a); };
  let calc = CALC;
  calc = cambia(calc, "<h2>¿Cuánto te cuesta no contestar a tiempo?</h2>", "<h2>Tu cuenta del mes</h2>");
  calc = cambia(calc, "Clientes que se te pierden por semana:", "Citas que se te pierden por semana:");
  calc = cambia(calc, 'href="app/?nuevo=1"', `href="${cta}"`);
  const texto = textoHerr(`<h2 id="como-estimar">Cómo estimar las citas que se te pierden</h2>
<p>Pensá en una semana normal y sumá tres cosas: los clientes que apartaron y no llegaron, los que cancelaron tan tarde que el campo quedó vacío, y los que preguntaron por WhatsApp y no reservaron porque les contestaste tarde. Si no lo llevás anotado, revisá el chat de la semana pasada: ahí está casi todo.</p>
<p>En «lo que te deja cada cita» poné el precio promedio de tus servicios. Si querés ser más exacto, restale lo que gastás en materiales.</p>
<h2 id="ejemplo">Un ejemplo</h2>
<p>Es solo un ejemplo: una barbería con cortes de ₡8.000 que pierde 3 citas por semana. La calculadora multiplica por 4,3, que son las semanas que tiene un mes: 3 × ₡8.000 × 4,3 da cerca de ₡103.000 al mes que no entran. No es plata que se perdió para siempre, pero sí es lo que vale ponerle atención.</p>
<h2 id="que-hacer">Qué hacer con el resultado</h2>
<p>No todo se recupera, y está bien. Lo que sí se puede bajar:</p>
<ul>
<li>Confirmar cada cita y recordarla el día antes. Con el <a href="/herramientas/mensajes-whatsapp-para-citas/">generador de mensajes</a> tenés los textos listos.</li>
<li>Pedir un adelanto en los servicios largos. Aquí explicamos <a href="/blog/adelanto-sinpe-apartar-cita/">cómo pedir un adelanto por SINPE para apartar la cita</a>.</li>
<li>Tener una regla clara para cancelar. Hay <a href="/blog/politica-de-cancelacion-citas/">ejemplos de política de cancelación</a> para copiar.</li>
<li>Entender por qué faltan tus clientes: lo contamos en <a href="/blog/clientes-que-no-llegan-a-la-cita/">qué hacer con los clientes que no llegan a la cita</a>.</li>
</ul>`, desde, donde);
  const html = head({ title: h.title, desc: h.desc, ruta, ld: ldHerr(h, ruta), og: OG_HERR, cfg: true }) + nav(cta) + `
<main>
<header class="cab osc ancha">
  <div class="lee">
    ${migas([["Herramientas", "/herramientas/"], ["Calculadora", null]])}
    <h1>${esc(h.nombre)}</h1>
    <p class="bajada">Para saber cuánto te cuestan los clientes que no llegan, los que cancelan tarde y los que no reservan porque nadie les contestó.</p>
  </div>
</header>
${calc}

<section class="explica" style="background:#fff">
  <div class="lee nota">
${texto}
    <aside class="llamado" aria-label="Probar Citaly"><p class="llamado-t">¿Querés que tus clientes reserven solos?</p><a class="btn btn-p" href="${cta}">Probar gratis ${C.trialDays} días</a><p class="llamado-n">Sin tarjeta y sin contrato.</p></aside>
  </div>
</section>
${cierre(cta)}` + fin(cta) + guion(JS_TAPA("calculadora")) + `
</body></html>
`;
  return { title: h.title, desc: h.desc, html };
}

// ---- Armar todo
const out = {};
for (const n of notas) out[`blog/${n.slug}/index.html`] = { title: tituloGoogle(n.titulo), desc: n.desc, html: paginaNota(n) };
out["blog/index.html"] = paginaBlog();
out["herramientas/index.html"] = paginaHerrIndice();
out[`herramientas/${HERR[0].clave}/index.html`] = paginaMensajes();
out[`herramientas/${HERR[1].clave}/index.html`] = paginaCalculadora();
for (const [rel, p] of Object.entries(out)) {
  if (p.title.length > 60) mal(rel, `el <title> tiene ${p.title.length} caracteres (máximo 60)`);
  if (p.desc.length < 110 || p.desc.length > 155) mal(rel, `la descripción tiene ${p.desc.length} caracteres (110–155)`);
  for (const m of p.html.matchAll(/href="\/app\/\?nuevo=1&desde=([^"&]*)"/g)) if (!DESDE_RE.test(m[1])) mal(rel, `clave de origen inválida: ${m[1]}`);
}
for (const n of notas) if (!fs.existsSync(path.join(ROOT, "blog", n.slug, "og.jpg"))) aviso(n.donde, `falta blog/${n.slug}/og.jpg: correr python3 tools/gen-blog-og.py`);
for (const g of ["og-blog.jpg", "og-herramientas.jpg"]) if (!fs.existsSync(path.join(ROOT, "img", g))) aviso("img/" + g, "falta: correr python3 tools/gen-blog-og.py");
if (ESTRICTO && avisos.length) mal("BLOG_ESTRICTO", `${avisos.length} aviso(s): todo tiene que existir`);
if (errores.length) {
  console.error("\n❌ El blog no se generó:\n" + errores.map(e => "  - " + e).join("\n"));
  process.exit(1);
}

// Escribir. Las carpetas de notas que ya no existen se borran (solo si las hizo este generador).
for (const base of ["blog", "herramientas"]) {
  const dir = path.join(SAL, base);
  if (!fs.existsSync(dir)) continue;
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, d.name, "index.html");
    if (d.isDirectory() && !out[`${base}/${d.name}/index.html`] && fs.existsSync(f) && fs.readFileSync(f, "utf8").includes(MARCA)) {
      fs.rmSync(path.join(dir, d.name), { recursive: true }); console.log(`borrada ${base}/${d.name}/ (ya no hay nota ni herramienta con ese nombre)`);
    }
  }
}
const LM = SAL === ROOT ? path.join(ROOT, "tools", "blog-lastmod.json") : path.join(SAL, "blog-lastmod.json");
const lm0 = fs.existsSync(LM) ? JSON.parse(fs.readFileSync(LM, "utf8")) : {}, lm = {};
const urls = [];
for (const [rel, p] of Object.entries(out)) {
  const file = path.join(SAL, rel); fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, p.html);
  const hsh = crypto.createHash("sha1").update(p.html).digest("hex");
  lm[rel] = lm0[rel] && lm0[rel].h === hsh ? lm0[rel] : { h: hsh, d: today };
  const ruta = "/" + rel.replace(/index\.html$/, "");
  urls.push([ruta, lm[rel].d, /^\/(blog|herramientas)\/$/.test(ruta)]);
  console.log(rel, "· title", p.title.length, "· desc", p.desc.length);
}
fs.writeFileSync(LM, JSON.stringify(lm, null, 1) + "\n");
// sitemap.xml: se quitan las entradas viejas de /blog/ y /herramientas/ y se ponen las de ahora. OJO: gen-seo.mjs borra las
// entradas de UNA sola carpeta con monthly + 0.6 (los negocios); por eso aquí /blog/ y /herramientas/ van con weekly + 0.7 y las
// notas y herramientas (dos carpetas) con monthly + 0.7. tools/pruebas/venta/prueba_blog.py lo comprueba con la expresión real.
const smIn = fs.existsSync(path.join(SAL, "sitemap.xml")) ? path.join(SAL, "sitemap.xml") : path.join(ROOT, "sitemap.xml");
let sm = fs.readFileSync(smIn, "utf8").replace(/\s*<url><loc>https:\/\/citalyapp\.com\/(?:blog|herramientas)\/[^<]*<\/loc>[^]*?<\/url>/g, "");
const orden = urls.sort((a, b) => (b[2] - a[2]) || a[0].localeCompare(b[0]));
sm = sm.replace("</urlset>", orden.map(([u, d, idx]) => `  <url><loc>${ORIGIN}${u}</loc><lastmod>${d}</lastmod><changefreq>${idx ? "weekly" : "monthly"}</changefreq><priority>0.7</priority></url>\n`).join("") + "</urlset>");
fs.writeFileSync(path.join(SAL, "sitemap.xml"), sm);
console.log(`\n${notas.length} nota(s), ${HERR.length} herramientas${avisos.length ? ` · ${avisos.length} aviso(s)` : ""}`);
