// Vigilancia de disponibilidad de Citaly en Cloudflare (reemplaza a .github/workflows/uptime.yml; decisión del 14 dic).
// Corre con un disparador programado cada 10 minutos dentro del plan gratis. No tiene dirección pública (fetch responde 404).
//
// - Revisa que cada página responda 200 Y traiga su marca (una página de error con 200 no cuenta como arriba).
// - Avisa por correo cuando algo cae (después de 2 revisiones seguidas con falla, para no avisar por un tropiezo) y cuando vuelve.
//   Un solo aviso por caída: mientras sigue caído no repite.
// - Guarda el estado en KV (VIGILANCIA). Solo escribe cuando cambia algo o durante una caída: muy por debajo del tope gratis.
// - Secretos (los pone Esteban con `wrangler secret put`, nunca en el repo): RESEND_KEY_VIGILANCIA (clave de Resend que solo
//   puede enviar) y AVISO_A (correo que recibe los avisos). Sin ellos revisa igual y deja el estado, pero no avisa.
//
// Protocolo de incidentes (14 dic, INC-2026-12-14: el mapa cambió `state` por `province` y la reserva a domicilio quedó
// bloqueada en San José y Cartago). Dos cosas más, en el mismo Worker y el mismo disparador (sin infraestructura nueva):
// - «Recién publicado»: cada ciclo saca una huella de la portada, /r/ y cfg.js. Si cambia, hubo publicación: durante 60 min
//   revisa también PAGINAS_PUBLICACION y avisa a la PRIMERA falla (no a la segunda), con el asunto «después de publicar».
// - Contrato del mapa (una vez al día): pregunta a Nominatim por las 7 cabeceras de provincia y confirma que la provincia
//   llega en una de las claves que lee la página (CLAVES_PROVINCIA = las de zoneFor() en r/index.html; la prueba lo compara).
//   Si el formato cambia, avisa UNA vez (y otra cuando vuelva a estar bien). Si Nominatim no responde, no avisa: la página ya
//   deja elegir la zona a mano. 7 consultas al día, 1,1 s entre cada una y con nombre propio (política de uso de Nominatim).
// - Tope de correos: MAX_CORREOS_DIA ENTREGADOS al día. Pasado el tope los avisos esperan al día siguiente (no se pierden).
//
// Revisión de Codex (15 dic, informe 19): detectar y avisar son dos cosas aparte.
// - Lo que se detecta (cayó, volvió, el mapa cambió, el mapa no responde) entra en una cola de avisos pendientes (estado.pend), que
//   se guarda en KV. Cada ciclo intenta entregar lo pendiente; si Resend falla, el aviso se queda y se reintenta con espera creciente
//   (10, 20, 40… min, máximo 2 h; hasta 12 intentos). Antes, un aviso fallido quedaba «avisado» y nunca se repetía.
// - Si una caída vuelve antes de poder avisarla, sale un solo correo («volvió», diciendo que la caída no se pudo avisar a tiempo).
// - El resumen de avisos omitidos o fallidos no se borra al cambiar de día: va en el siguiente correo que salga.
// - Mapa: «volvió» solo con las 7 cabeceras bien. Formato cambiado (JSON con la dirección pero la provincia en otra clave) es una
//   cosa; el proveedor que no responde, responde error, HTML o JSON sin dirección es otra (aviso aparte, solo si fallan las 7).
// - Redirecciones: las páginas de Citaly no siguen redirecciones (una redirección cuenta como falla); Nominatim y Resend tampoco.
export const REVISIONES = [
  { id: "portada", url: "https://citalyapp.com/", marca: "Citaly" },
  { id: "app", url: "https://citalyapp.com/app/", marca: "manifest.json" },
  { id: "reservas", url: "https://citalyapp.com/r/", marca: "Reserva tu cita" },
  { id: "web", url: "https://citalyapp.com/w/", marca: "<html" },
  { id: "cfg", url: "https://citalyapp.com/cfg.js", marca: "CITALY" },
  { id: "android", url: "https://citalyapp.com/.well-known/assetlinks.json", marca: "com.citalyapp.app", tipo: "json" },
  { id: "firestore", url: "https://firestore.googleapis.com/", cualquierRespuesta: true },
];
export const SEGUIDAS_PARA_AVISAR = 2;
export const PAGINAS_PUBLICACION = [
  { id: "para", url: "https://citalyapp.com/para/barberia/", marca: "Citaly" },
  { id: "descargar", url: "https://citalyapp.com/descargar/", marca: "Citaly" },
  { id: "blog", url: "https://citalyapp.com/blog/", marca: "Citaly" },
  { id: "sitemap", url: "https://citalyapp.com/sitemap.xml", marca: "<urlset" },
];
export const VENTANA_PUBLICACION_MS = 60 * 60000;
export const MAX_CORREOS_DIA = 6;
export const REINTENTO_MS = 10 * 60000, REINTENTO_MAX_MS = 2 * 3600000, INTENTOS_MAX = 12;
const HUELLA_DE = ["portada", "reservas", "cfg"];
export const CLAVES_PROVINCIA = ["state_district", "state", "province", "region"]; // = segundo nivel de zoneFor()
const CLAVES_CANTON = ["county", "city", "town", "municipality", "city_district", "suburb", "village"]; // = primer nivel
export const CABECERAS = [["San José", 9.9281, -84.0907], ["Alajuela", 10.0163, -84.2116], ["Cartago", 9.8644, -83.9194],
  ["Heredia", 9.9981, -84.1165], ["Liberia", 10.6346, -85.4377, "Guanacaste"], ["Puntarenas", 9.9763, -84.8384], ["Limón", 9.9907, -83.0359]];
const UA_MAPA = "citaly-vigilancia/1.0 (+https://citalyapp.com; revision diaria, 7 consultas)";
const ESPERA_MS = 15000;

export async function revisarUna(r, f = fetch) {
  try {
    const res = await f(r.url, { redirect: "manual", signal: AbortSignal.timeout(ESPERA_MS), headers: { "user-agent": "citaly-vigilancia" } });
    if (r.cualquierRespuesta) return { id: r.id, ok: true, detalle: "responde (" + res.status + ")" };
    if (res.status >= 300 && res.status < 400) return { id: r.id, ok: false, detalle: "redirige a otra dirección (" + res.status + ")" };
    if (res.status !== 200) return { id: r.id, ok: false, detalle: "respondió " + res.status };
    if (r.tipo === "json" && !/json/i.test(res.headers.get("content-type") || "")) return { id: r.id, ok: false, detalle: "no sale como JSON" };
    const t = await res.text();
    if (!t.includes(r.marca)) return { id: r.id, ok: false, detalle: "200 pero sin su contenido" };
    return { id: r.id, ok: true, detalle: "200", texto: HUELLA_DE.includes(r.id) ? t : undefined };
  } catch (e) {
    return { id: r.id, ok: false, detalle: e && e.name === "TimeoutError" ? "no respondió en 15 s" : "sin conexión" };
  }
}

export function huella(textos) { // FNV-1a de 32 bits: solo para notar que algo cambió
  let h = 0x811c9dc5;
  for (const t of textos) for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16);
}
const diaCR = (ms) => new Date(ms - 6 * 3600000).toISOString().slice(0, 10);

/* Pone un aviso en la cola. Un «volvió» reemplaza al aviso de caída de la misma falla si todavía no salió (un solo correo). */
const PAREJA = { volvio: ["caido", "caido-publicacion"], "mapa-ok": ["mapa"], "mapa-volvio": ["mapa-sin-servicio"] };
function encola(est, aviso) {
  const pend = Array.isArray(est.pend) ? est.pend : [];
  const antes = pend.findIndex((x) => (PAREJA[aviso.tipo] || []).includes(x.tipo));
  if (antes >= 0) { aviso.d = { ...aviso.d, sinAviso: pend[antes].tipo, desde: aviso.d.desde ?? pend[antes].d?.desde }; pend.splice(antes, 1); }
  pend.push({ ...aviso, n: 0 });
  est.pend = pend;
}
/* Intenta entregar lo pendiente, del más viejo al más nuevo. Devuelve los tipos que salieron en este ciclo. */
async function entregar(env, est, ahora, f) {
  const salieron = [];
  if (!Array.isArray(est.pend) || !est.pend.length || !env.RESEND_KEY_VIGILANCIA || !env.AVISO_A) return salieron;
  const hoy = diaCR(ahora), quedan = [];
  let c = est.correos && est.correos.dia === hoy ? est.correos : { dia: hoy, n: 0, omitidos: 0, fallidos: 0, antes: est.correos ? resumenDe(est.correos) : est.correosAntes };
  for (const p of est.pend) {
    const espera = Math.min(REINTENTO_MS * 2 ** Math.max(0, p.n - 1), REINTENTO_MAX_MS);
    if (p.n >= INTENTOS_MAX) { c = { ...c, fallidos: (c.fallidos || 0) + 1 }; continue; } // ya no se reintenta: queda contado en el resumen
    if (p.n > 0 && ahora - p.ult < espera) { quedan.push(p); continue; }
    // tope del día: el aviso espera y se cuenta UNA vez por día (no una vez por ciclo de 10 min)
    if (c.n >= MAX_CORREOS_DIA) { if (p.tope !== hoy) c = { ...c, omitidos: (c.omitidos || 0) + 1 }; quedan.push({ ...p, tope: hoy }); continue; }
    const ok = await mandar(env, p, ahora, f, c);
    if (ok) { c = { dia: hoy, n: c.n + 1, omitidos: 0, fallidos: 0 }; salieron.push(p.tipo); if (p.tipo === "caido" || p.tipo === "caido-publicacion") est.avisado = true; }
    else quedan.push({ ...p, n: p.n + 1, ult: ahora });
  }
  est.pend = quedan; est.correos = c; delete est.correosAntes;
  if (!quedan.length) delete est.pend;
  return salieron;
}
const resumenDe = (c) => (c && (c.omitidos || c.fallidos || c.antes) ? { omitidos: (c.omitidos || 0) + (c.antes?.omitidos || 0), fallidos: (c.fallidos || 0) + (c.antes?.fallidos || 0) } : undefined);

export async function ciclo(env, f = fetch, ahora = Date.now()) {
  const previo = JSON.parse((await env.VIGILANCIA.get("estado")) || '{"seguidas":0,"avisado":false}');
  const res = await Promise.all(REVISIONES.map((r) => revisarUna(r, f)));
  const textos = HUELLA_DE.map((id) => res.find((x) => x.id === id)).filter((x) => x && x.ok).map((x) => x.texto);
  const ver = textos.length === HUELLA_DE.length ? huella(textos) : previo.ver;
  // Publicación nueva: la huella cambió (la primera vez solo se anota, no es una publicación)
  const publicado = previo.ver != null && ver != null && ver !== previo.ver;
  const vigilarHasta = publicado ? ahora + VENTANA_PUBLICACION_MS : (previo.vigilarHasta > ahora ? previo.vigilarHasta : null);
  if (vigilarHasta) res.push(...await Promise.all(PAGINAS_PUBLICACION.map((r) => revisarUna(r, f))));
  const malas = res.filter((x) => !x.ok);
  const umbral = vigilarHasta ? 1 : SEGUIDAS_PARA_AVISAR;
  const est = JSON.parse(JSON.stringify(previo));
  // compatibilidad con el estado de antes: «avisado» sin «caido» era una caída detectada
  if (est.caido == null && est.avisado) est.caido = true;
  let aviso = null;
  // 1 · DETECTAR
  if (malas.length) {
    est.seguidas = (previo.seguidas || 0) + 1;
    est.ultimo = { t: ahora, malas: malas.map((m) => `${m.id}: ${m.detalle}`) };
    if (est.desde == null) est.desde = ahora;
    if (est.seguidas >= umbral && !est.caido) {
      aviso = vigilarHasta ? "caido-publicacion" : "caido"; est.caido = true; est.avisado = false;
      encola(est, { tipo: aviso, t: ahora, d: { malas: est.ultimo.malas, desde: est.desde } });
    }
  } else {
    if (est.caido) { aviso = "volvio"; encola(est, { tipo: "volvio", t: ahora, d: { desde: est.desde } }); }
    est.seguidas = 0; est.caido = false; est.avisado = false; delete est.desde; delete est.ultimo;
  }
  if (ver != null) est.ver = ver;
  if (vigilarHasta) est.vigilarHasta = vigilarHasta; else delete est.vigilarHasta;
  // 2 · ENTREGAR (aparte: si no sale, queda pendiente para el próximo ciclo)
  const salieron = await entregar(env, est, ahora, f);
  const cambio = JSON.stringify(est) !== JSON.stringify(previo);
  if (cambio) await env.VIGILANCIA.put("estado", JSON.stringify(est));
  return { malas: malas.length, aviso, enviado: !!aviso && salieron.includes(aviso), salieron, pendientes: (est.pend || []).length, escribio: cambio, publicado };
}

// ---- Contrato del mapa (una vez al día) ----
const nrm = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\b(provincia|de)\b/g, " ").replace(/\s+/g, " ").trim();
export function leerProvincia(addr, prov) {
  if (!addr || typeof addr !== "object") return { ok: false, detalle: "sin dirección" };
  const p = nrm(prov), en = (k) => nrm(addr[k]).includes(p);
  const k = CLAVES_PROVINCIA.find(en);
  if (k) return { ok: true, clave: k };
  // El cantón central se llama igual que la provincia (San José, Cartago…): primero las claves que no son de cantón.
  const otra = Object.keys(addr).filter((x) => !CLAVES_CANTON.includes(x)).find(en) || Object.keys(addr).find(en);
  return { ok: false, detalle: otra ? `la provincia llegó en «${otra}», que la página no lee` : "no trae la provincia" };
}
export async function contratoMapa(env, f = fetch, ahora = Date.now(), dormir = (ms) => new Promise((r) => setTimeout(r, ms))) {
  const previo = JSON.parse((await env.VIGILANCIA.get("mapa")) || "{}");
  if (previo.dia === diaCR(ahora)) return { corrio: false };
  // rotas = el formato cambió (JSON con dirección, provincia en otra clave) · servicio = el proveedor falló (sin conexión, error,
  // HTML o JSON sin dirección). Son dos avisos distintos.
  const rotas = [], servicio = [];
  let bien = 0;
  for (const [i, [nombre, lat, lon, prov]] of CABECERAS.entries()) {
    if (i) await dormir(1100);
    try {
      const r = await f(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=12&addressdetails=1&accept-language=es&lat=${lat}&lon=${lon}`,
        { redirect: "error", signal: AbortSignal.timeout(ESPERA_MS), headers: { "user-agent": UA_MAPA, referer: "https://citalyapp.com/" } });
      if (!r.ok) { servicio.push(`${nombre}: respondió ${r.status}`); continue; }
      const j = await r.json().catch(() => null);
      if (!j || typeof j !== "object") { servicio.push(`${nombre}: la respuesta no es JSON`); continue; }
      if (!j.address || typeof j.address !== "object") { servicio.push(`${nombre}: respondió sin dirección${j.error ? " (" + String(j.error).slice(0, 60) + ")" : ""}`); continue; }
      const l = leerProvincia(j.address, prov || nombre);
      if (l.ok) bien++; else rotas.push(`${prov || nombre}: ${l.detalle}`);
    } catch { servicio.push(`${nombre}: sin conexión`); }
  }
  const est = { dia: diaCR(ahora), rotas, sinRespuesta: servicio.length, servicio, avisado: previo.avisado || false, caidoAvisado: previo.caidoAvisado || false };
  const avisos = [];
  if (rotas.length && !previo.avisado) { avisos.push("mapa"); est.avisado = true; }
  else if (bien === CABECERAS.length && previo.avisado) { avisos.push("mapa-ok"); est.avisado = false; }
  if (servicio.length === CABECERAS.length && !previo.caidoAvisado) { avisos.push("mapa-sin-servicio"); est.caidoAvisado = true; }
  else if (bien === CABECERAS.length && previo.caidoAvisado) { avisos.push("mapa-volvio"); est.caidoAvisado = false; }
  let salieron = [];
  const g = JSON.parse((await env.VIGILANCIA.get("estado")) || "{}"), g0 = JSON.stringify(g);
  for (const tipo of avisos) encola(g, { tipo, t: ahora, d: { rotas, servicio } });
  if (avisos.length || (g.pend || []).length) salieron = await entregar(env, g, ahora, f);
  if (JSON.stringify(g) !== g0) await env.VIGILANCIA.put("estado", JSON.stringify(g));
  await env.VIGILANCIA.put("mapa", JSON.stringify(est));
  return { corrio: true, rotas, sinRespuesta: servicio.length, bien, aviso: avisos[0] || null, avisos, salieron };
}

const ASUNTOS = {
  caido: () => "⚠️ Citaly: algo no responde",
  "caido-publicacion": () => "⚠️ Citaly: falla justo después de publicar",
  volvio: (min) => `✅ Citaly volvió (estuvo con fallas unos ${min} min)`,
  mapa: () => "⚠️ Citaly: el mapa cambió de formato (zonas a domicilio)",
  "mapa-ok": () => "✅ Citaly: el mapa volvió a responder como antes",
  "mapa-sin-servicio": () => "⚠️ Citaly: el mapa (Nominatim) no responde",
  "mapa-volvio": () => "✅ Citaly: el mapa (Nominatim) volvió a responder",
};
async function mandar(env, p, ahora, f, c) {
  const d = p.d || {}, min = Math.round(((p.tipo === "volvio" ? p.t : ahora) - (d.desde ?? p.t)) / 60000);
  const tarde = p.n ? `\n\n(Este aviso es de las ${new Date(p.t - 6 * 3600000).toISOString().slice(11, 16)} y no se pudo entregar antes.)` : "";
  const textos = {
    caido: () => "Falla desde hace unos " + Math.round((ahora - (d.desde ?? p.t)) / 60000) + " min:\n- " + (d.malas || []).join("\n- ") + "\n\nQué hacer: seguridad/sec-01 → guion de reversión, en Citaly-Coordinacion.",
    "caido-publicacion": () => "Falla en la primera hora después de una publicación:\n- " + (d.malas || []).join("\n- ") +
      "\n\nQué hacer: volver a la versión anterior (GUION_OPERATIVO.md → reversión) y anotar el incidente en seguridad/incidentes/REGISTRO.md.",
    volvio: () => "Todas las revisiones responden de nuevo." + (d.sinAviso ? " La caída no se pudo avisar a tiempo (el correo falló o se llegó al tope del día)." : ""),
    mapa: () => "Las zonas a domicilio dependen de este formato. Lo que cambió:\n- " + (d.rotas || []).join("\n- ") +
      "\n\nLas reservas NO se bloquean (el cliente elige su zona en la lista), pero la detección automática no va a acertar." +
      "\nQué hacer: ajustar zoneFor() en r/index.html y CLAVES_PROVINCIA aquí, con su prueba (seguridad/incidentes/REGISTRO.md, INC-2026-12-14).",
    "mapa-ok": () => "Las 7 provincias llegan otra vez en las claves que lee la página." + (d.sinAviso ? " El cambio de formato no se pudo avisar a tiempo." : ""),
    "mapa-sin-servicio": () => "Ninguna de las 7 consultas al mapa respondió bien:\n- " + (d.servicio || []).join("\n- ") +
      "\n\nNo es un cambio de formato: el proveedor está caído o frenando. Las reservas NO se bloquean (el cliente elige su zona en la lista).",
    "mapa-volvio": () => "Las 7 consultas al mapa responden otra vez." + (d.sinAviso ? " La caída del mapa no se pudo avisar a tiempo." : ""),
  };
  const r0 = c.antes || {}, om = (c.omitidos || 0) + (r0.omitidos || 0), fa = (c.fallidos || 0) + (r0.fallidos || 0);
  const pie = om || fa ? `\n\n(${om ? om + (om === 1 ? " aviso esperó" : " avisos esperaron") + " por el tope de " + MAX_CORREOS_DIA + " correos al día" : ""}${om && fa ? "; " : ""}${fa ? fa + (fa === 1 ? " no se pudo" : " no se pudieron") + " entregar después de " + INTENTOS_MAX + " intentos" : ""}.)` : "";
  try {
    const r = await f("https://api.resend.com/emails", { method: "POST", redirect: "error", signal: AbortSignal.timeout(ESPERA_MS),
      headers: { authorization: "Bearer " + env.RESEND_KEY_VIGILANCIA, "content-type": "application/json" },
      body: JSON.stringify({ from: "Vigilancia Citaly <vigilancia@citalyapp.com>", to: [env.AVISO_A], subject: ASUNTOS[p.tipo](min), text: textos[p.tipo]() + tarde + pie }) });
    return r.ok;
  } catch { return false; }
}

export default {
  async scheduled(_ev, env, ctx) { ctx.waitUntil(ciclo(env).then(() => contratoMapa(env))); },
  async fetch() { return new Response("No encontrado", { status: 404 }); },
};
