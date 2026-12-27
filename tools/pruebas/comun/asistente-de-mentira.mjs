/* El Worker del asistente DE MENTIRA, y la parte de Meta que vive en el servidor. Sigue CONTRATO_2 (26 dic 2026, con su punto 10).
   Sirve para probar la app sin cuentas ni internet. No es el Worker de verdad ni prueba nada de él.
   - Como módulo:  import { crear } from "./asistente-de-mentira.mjs";  const w = crear(); await w.fetch(new Request(…))
   - Como servidor: node asistente-de-mentira.mjs  → escribe {"puerto":N}. POST /__control {hacer, …} lo maneja la prueba.
   Es estricto a propósito: una clave de más o de menos en un pedido da error «contrato», para que la app no se aparte de lo acordado. */
import http from "node:http";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { pathToFileURL } from "node:url";

const RUTAS = { // ruta: [método, claves que tienen que venir, claves que pueden venir]
  conectar: ["POST", ["negocio", "code", "waba_id"], ["phone_number_id"]], estado: ["GET", ["negocio"], []],
  ajustes: ["POST", ["negocio"], ["activo", "modo", "avisoTel", "atiende", "trato", "preguntas", "pagos"]], pendientes: ["GET", ["negocio"], []],
  responder: ["POST", ["negocio", "id", "texto", "guardar"], []], aprobar: ["POST", ["negocio", "id", "si", "huella"], []],
  aprendido: ["GET", ["negocio"], []], olvidar: ["POST", ["negocio", "id"], []], "borrar-chat": ["POST", ["negocio", "id"], []], desconectar: ["POST", ["negocio"], []],
};
const huella = (t) => createHash("sha256").update(t).digest("base64url").slice(0, 22);
const nuevoId = () => "l_" + randomBytes(9).toString("base64url"); // opaco: nunca sale de un teléfono
export const BASE = () => ({ conectado: false, numero: "", activo: false, modo: "confirmar", uso: { n: 0, tope: 900 }, pend: [], apr: [], motivo: "", avisoTel: "", atiende: "", trato: "tu", preguntas: [], pagos: "", avisos: [], avisoCelular: false, apagado: false, meta: "ok", porLimpiar: false, pendiente: null, avisoWhatsapp: "" });
export function crear(o = {}) {
  const w = { origenes: o.origenes || ["https://citalyapp.com"], duenos: { "token-falso": "U1" }, N: {}, log: [], codigos: { "codigo-bueno": "waba-ok" }, falla: {}, tope: 900, saliente: [] };
  const base = BASE;
  const de = (b) => (w.N[b] ||= base());
  // El otro WhatsApp del dueño no vale hasta comprobarlo: 6 dígitos, 15 minutos, y cinco códigos malos lo anulan (punto 10, A1).
  const vivo = (n) => !!n.pendiente && n.pendiente.vence > Date.now() && n.pendiente.malos < 5;
  // Lo que llega por WhatsApp al número del negocio desde otro teléfono.
  w.escribe = (b, tel, texto) => { const n = de(b); if (!vivo(n) || n.pendiente.tel !== tel) return false; if (String(texto).trim() !== n.pendiente.codigo) { n.pendiente.malos++; return false; } n.avisoTel = tel; n.avisoWhatsapp = "abierto"; n.pendiente = null; return true; };
  // «Apagado en Citaly» no es «desconectado»: sigue conectado y estado lo dice en motivo.
  const estado = (n) => n.conectado ? { conectado: true, numero: n.numero, activo: n.activo, modo: n.modo, uso: n.uso, esperan: n.pend.length, motivo: n.apagado ? "apagado" : "", avisoTel: n.avisoTel ? n.avisoTel.slice(-4) : "", atiende: n.atiende, trato: n.trato, preguntas: n.preguntas, pagos: n.pagos, avisos: n.avisos, avisoCelular: n.avisoCelular, avisoWhatsapp: n.avisoTel ? n.avisoWhatsapp : "", ...(vivo(n) ? { avisoPendiente: { tel: n.pendiente.tel.slice(-4), codigo: n.pendiente.codigo, vence: n.pendiente.vence } } : {}) }
    : { conectado: false, motivo: n.motivo, avisos: n.avisos, avisoCelular: n.avisoCelular, porLimpiar: n.porLimpiar };
  const lista = (n) => ({ aprendido: n.apr.map((x, i) => ({ id: (x.id ||= nuevoId()), n: i + 1, p: x.p, r: x.r })) });
  w.hacer = (b, f) => f(de(b));
  w.fetch = async (req) => {
    const u = new URL(req.url), org = req.headers.get("origin") || "", h = { "content-type": "application/json", "cache-control": "no-store", vary: "origin" };
    if (w.origenes.includes(org)) { h["access-control-allow-origin"] = org; h["access-control-allow-headers"] = "authorization, content-type"; h["access-control-allow-methods"] = "GET, POST, OPTIONS"; }
    const j = (x, status = 200) => { w.log.push({ m: req.method, r: u.pathname, st: status, pide, da: x }); return new Response(JSON.stringify(x), { status, headers: h }); };
    let pide = null;
    if (req.method === "OPTIONS") return new Response(null, { status: w.origenes.includes(org) ? 204 : 403, headers: h });
    if (!w.origenes.includes(org)) return j({ error: "origen" }, 403);
    const k = u.pathname.replace(/^\/negocio\//, ""), R = Object.hasOwn(RUTAS, k) ? RUTAS[k] : null;
    if (!R || R[0] !== req.method) return j({ error: "contrato", que: "ruta " + req.method + " " + u.pathname }, 404);
    pide = R[0] === "GET" ? Object.fromEntries(u.searchParams) : JSON.parse(await req.text());
    const uid = w.duenos[(req.headers.get("authorization") || "").replace(/^Bearer /, "")];
    if (!uid) return j({ error: "sesion" }, 401);
    const claves = Object.keys(pide), mal = R[1].filter((c) => !(c in pide)).concat(claves.filter((c) => !R[1].includes(c) && !R[2].includes(c)));
    if (mal.length || (R[0] === "POST" && u.search)) return j({ error: "contrato", que: k + ": " + mal }, 400);
    if (w.falla[k]) { const f = w.falla[k]; if (f.veces && --f.veces === 0) delete w.falla[k]; if (f.antes) f.antes(); if (f.corta) { w.log.push({ m: req.method, r: u.pathname, st: 0, pide }); return null; } return j(f.da || { error: f.error }, f.st || 400); }
    if (pide.negocio !== uid) return j({ error: "no_es_dueno" }, 403);
    const n = de(uid);
    if (k === "estado") return j(estado(n));
    if (k === "conectar") {
      if (typeof pide.code !== "string" || !/^\d{5,25}$/.test(pide.waba_id)) return j({ error: "contrato", que: "conectar: formas" }, 400);
      if (!w.codigos[pide.code]) return j({ error: "codigo_no_sirve" }, 400);
      delete w.codigos[pide.code]; // un código sirve una vez
      Object.assign(n, { conectado: true, numero: "4321", activo: true, modo: "confirmar", motivo: "" });
      return j({ estado: "conectado", numero: n.numero, modo: n.modo });
    }
    if (k === "desconectar" && !n.conectado && n.porLimpiar) { n.porLimpiar = false; return j({ estado: "desconectado", meta: "sin_confirmar" }); } // termina lo que quedó a medias (contrato 2, punto 9)
    if (!n.conectado) return j({ error: "no_conectado" }, 409);
    const p = n.pend.find((x) => x.id === pide.id), sale = (t) => { n.pend = n.pend.filter((x) => x !== p); n.uso.n++; w.saliente.push(t); if (p.guardar) n.apr.push({ id: nuevoId(), p: p.pregunta, r: p.cruda }); return j({ estado: "salio", texto: t, huella: huella(t), guardada: !!p.guardar }); };
    if (k === "ajustes") {
      const c = { ...pide }; delete c.negocio;
      const bien = (x, t) => !(x in c) || t(c[x]);
      if (!Object.keys(c).length || !bien("activo", (v) => typeof v === "boolean") || !bien("modo", (v) => ["confirmar", "directo"].includes(v)) || !bien("avisoTel", (v) => /^(\d{10,15})?$/.test(v)) || !bien("atiende", (v) => typeof v === "string" && v.length <= 40)
        || !bien("pagos", (v) => typeof v === "string" && v.length <= 200) || !bien("trato", (v) => ["vos", "tu", "usted"].includes(v)) || !bien("preguntas", (v) => Array.isArray(v) && v.every((x) => Object.keys(x).sort().join() === "p,r" && x.p && x.r && x.p.length <= 160 && x.r.length <= 300))) return j({ error: "contrato", que: "ajustes: formas" }, 400);
      if (c.avisoTel) { if (c.avisoTel !== n.avisoTel) n.pendiente = { tel: c.avisoTel, codigo: String(randomInt(0, 1e6)).padStart(6, "0"), vence: Date.now() + 15 * 60000, malos: 0 }; else n.pendiente = null; delete c.avisoTel; }
      else if (c.avisoTel === "") n.pendiente = null;
      Object.assign(n, c); return j(estado(n));
    }
    if (k === "pendientes") return j({ pendientes: n.pend.map(({ id, nombre, ultimos4, pregunta, propuesta, hora, sale: t }) => ({ id, nombre, ultimos4, pregunta, propuesta, hora, ...(t ? { porConfirmar: { texto: t, huella: huella(t) } } : {}) })) });
    if (k === "aprendido") return j(lista(n));
    if (k === "olvidar") { const i = n.apr.findIndex((x) => x.id === pide.id); if (i < 0) return j({ error: "no_esta" }, 404); n.apr.splice(i, 1); return j(lista(n)); }
    if (k === "desconectar") { const m = n.meta; Object.assign(n, base(), { motivo: "dueno" }); return j({ estado: "desconectado", meta: m }); }
    if (!p) return j({ error: "no_esta" }, 404);
    if (k === "borrar-chat") { n.pend = n.pend.filter((x) => x !== p); return j({ borrado: true }); }
    if (k === "responder") {
      if (typeof pide.texto !== "string" || !pide.texto.trim() || typeof pide.guardar !== "boolean") return j({ error: "contrato", que: "responder: formas" }, 400);
      if (n.apagado) return j({ error: "no_prendido" }, 403);
      if (n.uso.n >= n.uso.tope) return j({ error: "tope" }, 409);
      p.cruda = pide.texto; p.guardar = pide.guardar; const t = "Hola, " + p.nombre + ". " + pide.texto;
      if (n.modo === "directo") return sale(t);
      p.sale = t; return j({ estado: "por_confirmar", texto: t, huella: huella(t), guardada: false }); // se aprende al salir
    }
    if (k === "aprobar") { if (!p.sale) return j({ error: "no_esta" }, 409);
      if (typeof pide.huella !== "string" || typeof pide.si !== "boolean") return j({ error: "contrato", que: "aprobar: formas" }, 400);
      if (pide.huella !== huella(p.sale)) return j({ estado: "cambio", texto: p.sale, huella: huella(p.sale) }); // no sale nada
      if (pide.si === true) return sale(p.sale); delete p.sale; return j({ estado: "descartado" }); }
  };
  return w;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  let w = crear();
  const srv = http.createServer(async (q, r) => {
    let b = ""; for await (const c of q) b += c;
    if (q.url === "/__control") {
      const c = JSON.parse(b); let da = null;
      if (c.hacer === "nuevo") w = crear({ origenes: [c.origen] });
      if (c.hacer === "negocio") Object.assign((w.N.U1 ||= {}), c.pone), w.hacer("U1", (n) => Object.assign(n, { ...BASE(), ...n }));
      if (c.hacer === "falla") { w.falla[c.ruta] = { ...c.como }; if (c.como.conecta) w.falla[c.ruta].antes = () => w.hacer("U1", (n) => Object.assign(n, { conectado: true, activo: true, numero: "4321" })); }
      if (c.hacer === "escribe") da = w.escribe("U1", c.tel, c.texto);
      if (c.hacer === "duenos") w.duenos = c.pone;
      if (c.hacer === "ver") da = { log: w.log, saliente: w.saliente, N: w.N };
      r.end(JSON.stringify(da)); return;
    }
    const x = await w.fetch(new Request("http://" + q.headers.host + q.url, { method: q.method, headers: q.headers, ...(b && q.method === "POST" ? { body: b } : {}) }));
    if (!x) { q.socket.destroy(); return; } // se cae la conexión a medio pedido
    r.writeHead(x.status, Object.fromEntries(x.headers)); r.end(await x.text());
  });
  srv.listen(0, "127.0.0.1", () => console.log(JSON.stringify({ puerto: srv.address().port })));
}
