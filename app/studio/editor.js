/* Citaly Studio: el editor de la página de reservas, dentro de la app. Se baja solo al abrirlo (openSet("stu") en app/index.html).
   - Edita W = lo que se guarda en biz.web.studio y pub.web.studio (el formato está al principio de r/studio/studio.js).
   - La vista previa es la página de verdad (/r/?vista=studio) dentro de un marco: aquí no hay una segunda versión del diseño. En ese modo no guarda ni avisa a nadie.
   - Nada cambia para los clientes hasta tocar «Publicar». Mientras tanto el borrador vive en este aparato (IndexedDB), con sus fotos.
   - Las fotos van en pub/{slug}/fotos SIN el campo «i», para que no salgan en la galería de trabajos. Se suben al publicar y se borran las que ya nadie usa.
   Nombres, servicios, horarios y precios NO se cambian aquí: son los de siempre, en Ajustes. Va en un Shadow DOM para no mezclarse con los estilos de la app. */
(() => {
"use strict";
const AQUI = document.currentScript.src, BASE = AQUI.replace(/[^/]*$/, ""), VER = (AQUI.match(/\?.*$/) || [""])[0], RAIZ = new URL("../../r/", BASE).href;
let host = null, R = null, T = null, ab = false, turno = 0;      // T = las piezas que comparte r/studio/studio.js; turno cambia al cerrar, para que lo que venga tarde no toque nada
let W, D, N, GENTE, base = "", mio = "", F = {}, H = [], X = [], ocupado = false;
let YO = null;                                              // el negocio con el que se abrió. Si la sesión cambia (otra cuenta en otra pestaña), nada de lo que quede corriendo se guarda en el otro
const sigo = (y = YO) => !!(B && y && BID === y.bid && B.slug === y.slug), refFoto = (id, y = YO) => db.doc("pub/" + y.slug + "/fotos/" + id);
let YA = new Set(), SUBI = new Set();                      // fotos que ya están en Firebase (de lo publicado o subidas en este rato) · todas las que este borrador subió alguna vez, para no dejar ninguna botada
const Ed = { tab: "tema", per: null, pant: "esc", disp: "cel", modo: "editar" };
const $ = i => R.getElementById(i), esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nitro = () => N.tier === "nitro", copia = o => JSON.parse(JSON.stringify(o));
const conTope = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("tope")), ms))]);

const ico = {
  tema: '<path d="M4 5.500A1.500 1.500 0 0 1 5.500 4h5v16h-5A1.500 1.500 0 0 1 4 18.500zM14 4h4.500A1.500 1.500 0 0 1 20 5.500V11h-6zM14 14.500h6v4a1.500 1.500 0 0 1-1.500 1.500H14z"/>',
  color: '<path d="M12 3.500c3.500 4 6 7 6 10.200A6 6 0 0 1 12 20a6 6 0 0 1-6-6.300c0-3.200 2.500-6.200 6-10.200z"/><path d="M9 14.500a3 3 0 0 0 2.500 2.800"/>',
  equipo: '<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 19.500c.4-4 3-6 6.500-6s6.100 2 6.500 6M15.500 5.300a3.500 3.500 0 0 1 0 6.400M18 14c2.200.8 3.300 2.700 3.500 5.500"/>',
  textos: '<path d="M5 7.500V5h14v2.500M12 5v14M9 19h6"/>', son: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18.300 6.500a8 8 0 0 1 0 11"/>', oir: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>',
  borr: '<path d="M6.500 4h11v16L12 16l-5.500 4z"/>', atras: '<path d="m14.500 5-7 7 7 7"/>', des: '<path d="M8 5 4 9l4 4"/><path d="M4 9h9.500a5.500 5.500 0 0 1 0 11H9"/>', reh: '<path d="m16 5 4 4-4 4"/><path d="M20 9h-9.500a5.500 5.500 0 0 0 0 11H15"/>',
  cel: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 18h2"/>', compu: '<rect x="3" y="4.500" width="18" height="12" rx="1.500"/><path d="M9 20h6M12 16.500V20"/>', dos: '<rect x="2" y="5" width="14" height="10" rx="1.500"/><path d="M6 19h5"/><rect x="15" y="9" width="7" height="11" rx="1.500" fill="#fff"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ico[k]}</svg>`;
const TAB = [["tema", "Diseño"], ["color", "Color"], ["equipo", "Equipo"], ["textos", "Textos"], ["son", "Sonidos"], ["borr", "Guardados"]];
const PANT = [["por", "Entrada"], ["esc", "Equipo"], ["serv", "Servicio"], ["rep", "Repaso"], ["listo", "Listo"]];
const DISP = [["cel", "Celular"], ["compu", "Computadora"], ["dos", "Las dos"]];
/* con qué arranca cada rubro la primera vez */
const FABRICA = { barberia: ["portada", "vitral"], salon: ["espejos", "caracola"], unas: ["abanico", "pitaya"], spa: ["piedras", "arcilla"], tatuajes: ["franjas", "papel"], salud: ["carpetas", "cielo"] };

/* ---------- lo que se guarda, siempre en el mismo orden y sin lo que sobra: así dos diseños iguales se comparan como texto ---------- */
function norma(w) {
  if (!w || typeof w !== "object") return null; const n = { v: 1, on: w.on !== false, tema: String(w.tema || "portada"), pal: String(w.pal || "vitral") }, t = (k, m) => { const v = typeof w[k] === "string" ? w[k].replace(/\s+/g, " ").trim().slice(0, m) : ""; if (v) n[k] = v };
  if (w.pal === "propio" && w.base) n.base = String(w.base).toLowerCase(); t("pregunta", 40); t("lema", 60); if (w.ent === "logo") n.ent = "logo"; if (w.bn === true && T.DOS.has(n.tema)) n.bn = true;      // las personas en blanco y negro solo cuentan en los de dos tintas
  const s = w.snd; if (s && typeof s === "object") { const x = {}; if (s.modo && s.modo !== "si") x.modo = s.modo; if (+s.v && +s.v !== 1) x.v = +s.v; if (s.p && s.p !== "casa") x.p = s.p; const m = {}; Object.keys(s.m || {}).sort().forEach(k => { if (s.m[k] !== (s.p || "casa")) m[k] = s.m[k] }); if (Object.keys(m).length) x.m = m; if (Object.keys(x).length) n.snd = x }
  if (w.individual === true) n.individual = true;
  n.eq = {}; personasGuardadas().forEach(p => {                       // también los que están en pausa: al volver conservan su foto
    const e = w.eq && w.eq[p.k]; if (!e || (+e.at || 0) !== (+p.at || 0)) return; const o = { at: +p.at || 0 }, x = typeof e.x === "string" ? e.x.replace(/\s+/g, " ").trim().slice(0, 40) : "";
    if (p.k === -1 && typeof e.alias === "string" && e.alias.trim()) o.alias = e.alias.replace(/\s+/g, " ").trim().slice(0, 30);
    if (x) o.x = x; if (e.c) o.c = String(e.c).toLowerCase(); if (e.s) o.s = String(e.s); if (e.foto) { o.foto = String(e.foto); if (e.marco === true) o.marco = true } if (Object.keys(o).length > 1) n.eq[p.k] = o;
  }); return n;
}
const texto = w => JSON.stringify(norma(w)), fotosDe = w => Object.values((w && w.eq) || {}).map(e => e.foto).filter(Boolean);
const publicado = () => norma((B.web || {}).studio), sinPublicar = () => { const p = publicado(); return !p || !p.on || texto({ ...W, on: true }) !== texto(p) };
const mismaGente = j => { try { return JSON.stringify(norma(JSON.parse(j))) } catch { return j } };      // lo publicado de antes, sin quien ya salió del equipo: que alguien se vaya no es «otro diseño»
let dudoso = false; const pendiente = () => dudoso || sinPublicar();      // dudoso = se mandó a guardar y no sabemos si llegó: se puede volver a intentar
const personasGuardadas = () => C.prosAll(B).concat({ k: -1, at: 0, n: "Tu perfil" });
const deQuien = ids => personasGuardadas().filter(p => { const e = W.eq[p.k]; return e && ids.includes(e.foto) }).map(p => p.n).join(" y ");
const eqDe = p => { const e = W.eq[p.k]; return e && (+e.at || 0) === (+p.at || 0) ? e : W.eq[p.k] = { at: +p.at || 0 } };
function rehace() { if (!N.quien) W.individual = true; else delete W.individual; N.web = { studio: { ...W, on: true } }; D = T.limpia(N, GENTE); D.muestra = true; D.op.forEach(o => { if (F[o.fid]) o.foto = F[o.fid]; else { delete o.foto; delete o.marco } }) }
const gente = () => D.op, laDe = k => D.op.find(o => o.k === k);

/* ---------- borradores en este aparato ---------- */
const Caja = (() => {
  const mem = {}, sucio = new Set(), ciego = new Set(), abre = () => new Promise((ok, no) => { const r = indexedDB.open("citaly_studio", 1); r.onupgradeneeded = () => r.result.createObjectStore("d"); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error || new Error("ocupada")) });
  const con = async (modo, f) => { const d = await abre(); try { return await new Promise((ok, no) => { const t = d.transaction("d", modo), r = f(t.objectStore("d")); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error) }) } finally { d.close() } };
  const disco = k => conTope(con("readonly", s => s.get(k)), 6000), escribe = (k, v) => conTope(con("readwrite", s => s.put(v, k)), 8000);
  return {      // si el navegador no deja guardar, se sigue con lo que haya en memoria. «No hay nada» y «no se pudo leer» no son lo mismo: lo segundo nunca borra ni pisa
    disco, memoria(k, v) { mem[k] = v; sucio.add(k) },
    ciego,                                                   // borradores que están (o pueden estar) en el aparato y que no se han visto, o que esperan que el dueño escoja: antes de guardar encima se apartan como copia
    async lee(k) { if (sucio.has(k)) return { v: mem[k] }; try { const v = await disco(k); ciego.delete(k); return { v } } catch { ciego.add(k); return { v: mem[k], mal: !mem[k] } } },
    async pon(k, v) { mem[k] = v; try { await escribe(k, v); sucio.delete(k); return true } catch { sucio.add(k); return false } },
    async quita(k) { delete mem[k]; sucio.delete(k); try { await conTope(con("readwrite", s => s.delete(k)), 4000); return true } catch { return false } },
    async copias(bid) { try { return (await conTope(con("readonly", s => s.getAll(IDBKeyRange.bound("c:" + bid + ":", "c:" + bid + ":\uffff"))), 10000)).sort((a, b) => b.t - a.t) } catch { return null } },
    async copia(bid, b) { try { await escribe("c:" + bid + ":" + b.id, b); return true } catch { return false } }
  };
})();
const solo = (L, w) => { const o = {}; fotosDe(w).forEach(f => { if (L[f]) o[f] = L[f] }); return o };
const fecha = t => new Date(t).toLocaleString("es-CR", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }), idCopia = () => "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const aparte = (bid, g) => Caja.copia(bid, { id: "v" + (+g.t || 0), n: "Borrador del " + fecha(g.t || Date.now()), t: Date.now(), w: g.w, fotos: g.fotos || {} });
/* (aparte: el mismo borrador siempre con el mismo id. Si el aparato va lento y hay que repetir, no quedan copias iguales) */
/* borra de Firebase fotos que se subieron y no quedaron en nada */
function bota(ids) { if (!sigo()) return; const usa = new Set([...fotosDe(publicado()), ...fotosDe(W)]); [...ids].forEach(id => { if (usa.has(id) || !/^[\w-]{1,60}$/.test(id)) return; SUBI.delete(id); YA.delete(id); refFoto(id).delete().catch(() => { }) }) }
let guardaT = 0, cola = Promise.resolve(); const enFila = f => cola = cola.then(f, f);
const estado = t => { const e = R && $("est"); if (e) e.textContent = t };
function guarda() { clearTimeout(guardaT); guardaT = setTimeout(guardaYa, 450); pintaPub() }
function guardaYa() {                                       // devuelve si quedó guardado
  clearTimeout(guardaT); guardaT = 0; if (!W || !sigo()) return cola; if (pend) H.tocado = true; const { bid } = YO, k = "d:" + bid, hay = pendiente(), toco = H.tocado, v = hay && toco ? { t: Date.now(), base, w: copia(W), fotos: solo(F, W), subidas: [...SUBI] } : null;
  return enFila(async () => {
    if (!v) { if (!hay && toco && !Caja.ciego.has(k)) await Caja.quita(k); return true }      // si aquí no se tocó nada, ese borrador es de otra pestaña
    if (Caja.ciego.has(k)) try { const g = await Caja.disco(k); if (g && g.w && !await aparte(bid, g)) throw 0; Caja.ciego.delete(k) } catch { Caja.memoria(k, v); estado("No se pudo guardar el borrador"); return false }
    const bien = await Caja.pon(k, v); estado(bien ? "Borrador guardado" : "No se pudo guardar el borrador"); return bien;
  });
}

/* ---------- cambios, deshacer y rehacer ---------- */
const recuerda = () => { const j = JSON.stringify(W); if (H.at(-1) !== j) H.push(j); if (H.length > 61) H.shift() };
const hayAtras = () => { const j = JSON.stringify(W); return H.some(h => h !== j) };
function pintaDes() { const d = $("des"), r = $("reh"); if (d) { d.disabled = !hayAtras(); r.disabled = !X.length } }
function pinta(deHist) { if (!deHist) X = []; H.tocado = true; rehace(); manda(); pintaDes(); guarda() }
let pend = 0; const repinta = () => { cancelAnimationFrame(pend); const v = turno; pend = requestAnimationFrame(() => { pend = 0; if (ab && v === turno) pinta() }) };
function cambia(f) { recuerda(); f(W); cancelAnimationFrame(pend); pinta() }
function aplica(j) { W = JSON.parse(j); if (Ed.per !== null && !laDe(Ed.per)) Ed.per = null; pinta(true); panel() }
function deshaz() { if (sueltaAjuste()) return panel(); const antes = JSON.stringify(W); let j = null; while (H.length && (j = H.pop()) === antes); if (j === null || j === antes) return pintaDes(); X.push(antes); const x = X; aplica(j); X = x; pintaDes() }
function rehaz() { sueltaAjuste(); if (!X.length) return; recuerda(); const j = X.pop(), x = X; aplica(j); X = x; pintaDes() }

/* ---------- la vista previa: la página de reservas de verdad, a tamaño real y achicada para que quepa ---------- */
const CEL = { w: 390, h: 780 }, COMPU = { w: 1280, h: 800 }, MARCOS = {};
const cabenDos = () => $("mesa").clientWidth >= 760;
function marco(cual) {
  if (MARCOS[cual]) return MARCOS[cual]; const f = document.createElement("iframe"); f.className = "vista " + cual; f.title = "Vista previa"; f.tabIndex = -1; f.src = RAIZ + "?n=" + encodeURIComponent(B.slug) + "&vista=studio"; const m = MARCOS[cual] = { f, tiene: new Set(), listo: false };
  $("mesa").append(f); m.t = setTimeout(() => { if (MARCOS[cual] === m && !m.listo) malVista() }, 15000); return m;
}
const quitaMarco = c => { const m = MARCOS[c]; if (!m) return; clearTimeout(m.t); m.f.remove(); delete MARCOS[c] };
const malVista = () => { $("mesa").classList.add("mal"); $("vmal").hidden = false };
function manda1(m, conP) {
  if (!m.listo) return; const fotos = {}; fotosDe(W).forEach(x => { if (F[x] && !m.tiene.has(x)) { fotos[x] = F[x]; m.tiene.add(x) } });
  const o = { citaly: "studio", web: { ...copia(W), on: true }, fotos, modo: Ed.modo, pant: Ed.pant, k: Ed.k }; if (conP) o.P = JSON.parse(JSON.stringify(N)); m.f.contentWindow.postMessage(o, location.origin);
}
let mandaT = 0; const manda = () => { if (Ed.modo === "probar") return; cancelAnimationFrame(mandaT); mandaT = requestAnimationFrame(() => { if (ab) Object.values(MARCOS).forEach(m => manda1(m)) }) };
function mide() {
  if (!ab) return; const M = $("mesa"), A = M.clientWidth, al = M.clientHeight, arr = $("app").classList.contains("tecl") ? 8 : 58, alto = Math.max(80, al - arr - 18), y = h => arr + Math.max(0, (alto - h) / 2), c = MARCOS.cel, p = MARCOS.compu;
  const pon = (m, t, k, x, yy, r) => { if (!m) return; m.f.style.cssText = `width:${t.w}px;height:${t.h}px;border-radius:${r}px;transform:translate(${x}px,${yy}px) scale(${k})` };
  if (Ed.disp === "dos") { const r = 1.22, g = 34, k = Math.min(alto / COMPU.h, alto / (CEL.h * r), (A - g - 44) / (COMPU.w + CEL.w * r)), x = (A - g - k * (COMPU.w + CEL.w * r)) / 2; pon(p, COMPU, k, x, y(COMPU.h * k), 16); return pon(c, CEL, k * r, x + COMPU.w * k + g, y(CEL.h * r * k), 44) }
  const t = Ed.disp === "compu" ? COMPU : CEL, k = Math.min(1, alto / t.h, (A - 28) / t.w); pon(p || c, t, k, (A - t.w * k) / 2, y(t.h * k), Ed.disp === "compu" ? 16 : 44);
}
function ponDisp(d) {
  if (d === "dos" && !cabenDos()) d = "compu"; Ed.disp = d; $("app").dataset.disp = d; if (d !== "compu") marco("cel"); else quitaMarco("cel"); if (d !== "cel") marco("compu"); else quitaMarco("compu"); pintaNav(); mide();
}
function ponModo(m) { if (m === Ed.modo) return; Ed.modo = m; $("app").dataset.modo = m; ["cel", "compu"].forEach(quitaMarco); if (m === "probar" && Ed.disp === "dos") Ed.disp = "cel"; ponDisp(Ed.disp); if (m === "probar") avisa("Reservá como si fueras un cliente. Nada se guarda.") }
function pintaNav() {
  const b = (L, on, at) => L.map(([k, n]) => `<button data-${at}="${k}" class="${k === on ? "on" : ""}" aria-pressed="${k === on}"${at === "d" ? ` title="${n}" aria-label="${n}"` : ""}>${at === "d" ? svg(k) : `<span>${n}</span>`}</button>`).join("");
  $("pant").innerHTML = (Ed.modo === "probar" ? `<div class="pru"><span>Probando la reserva</span></div>` : `<div role="group" aria-label="Qué pantalla se ve">${b(PANT, Ed.pant, "p")}</div>`) + `<div class="disp" role="group" aria-label="En qué aparato se ve">${b(DISP.filter(d => d[0] !== "dos" || cabenDos() && Ed.modo !== "probar"), Ed.disp, "d")}</div>`;
  $("probar").textContent = Ed.modo === "probar" ? "Seguir editando" : "Probar"; $("probar").setAttribute("aria-pressed", Ed.modo === "probar");
}
function verPantalla(p, k) { Ed.pant = p; if (k !== undefined) Ed.k = k; pintaNav(); manda() }
const abrePersona = k => { Ed.tab = "equipo"; Ed.per = k; verPantalla("esc", k); panel() };
function abreTab(t) { Ed.tab = t; Ed.per = null; if (/^(tema|equipo|textos)$/.test(t) && Ed.pant !== "esc") verPantalla("esc", null); else if (t !== "color") verPantalla(Ed.pant, null); panel() }
function oyeVista(e) {
  const m = Object.values(MARCOS).find(x => x.f.contentWindow === e.source), d = e.data; if (!ab || !m || e.origin !== location.origin || !d || d.citaly !== "studio") return;
  if (d.op === "listo") { m.listo = true; clearTimeout(m.t); m.tiene.clear(); return manda1(m, true) } if (d.op === "mal") return malVista(); if (d.op !== "toca" || Ed.modo === "probar") return;
  const campo = id => { abreTab("textos"); setTimeout(() => $(id)?.focus({ preventScroll: true }), 60) };
  if (d.que === "persona") return laDe(d.k) && abrePersona(d.k); if (d.que === "equipo") return abreTab("equipo"); if (d.que === "son") return abreTab("son"); if (d.que === "lema") return campo("tLem"); if (d.que === "pregunta") return campo("tPre");
  if (d.que === "nombre") return avisa(conLogo() && D.logo ? "El logo se cambia en Ajustes, en «Logo y color»." : "El nombre del negocio se cambia en Ajustes, en «Mi negocio»."); if (d.que === "servicio") return avisa("Los servicios y sus precios se cambian en Ajustes, en «Servicios y precios»."); if (d.que === "hora") return avisa("Las horas libres salen solas de tu agenda."); if (d.que === "fijo") return avisa("Este texto se arma solo con lo que escoge el cliente.");
  if (d.que === "seguir") { const L = PANT.map(p => p[0]); verPantalla(L[(L.indexOf(Ed.pant) + 1) % L.length]) }
}

/* ---------- avisos y preguntas ---------- */
let avisoT; const avisa = (t, ms = 3400) => { const a = $("aviso"); a.textContent = t; a.classList.add("on"); clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove("on"), ms) };
function pregunta(tit, txt, L) {                             // L = [[valor, texto, clase]]; Escape o tocar afuera devuelve null
  return new Promise(ok => {
    const d = $("dlg"), antes = R.activeElement; d.innerHTML = `<div class="caja" role="dialog" aria-modal="true" aria-labelledby="dT"><h2 id="dT">${esc(tit)}</h2><p>${esc(txt)}</p>${L.map(([v, t, c]) => `<button data-v="${v}" class="${c || ""}">${esc(t)}</button>`).join("")}</div>`; d.hidden = false; $("app").inert = true;
    const fin = v => { d.hidden = true; d.innerHTML = ""; d.onclick = d.onkeydown = null; $("app").inert = false; antes?.isConnected && antes.focus({ preventScroll: true }); pregunta.cierra = null; ok(v) }; pregunta.cierra = () => fin(null);
    d.onclick = e => { const b = e.target.closest("button"); if (b) fin(b.dataset.v); else if (e.target === d) fin(null) }; d.onkeydown = e => { if (e.key === "Escape") { e.stopPropagation(); fin(null) } else if (e.key === "Tab") { const B2 = [...d.querySelectorAll("button")], i = B2.indexOf(R.activeElement); e.preventDefault(); B2[(i + (e.shiftKey ? -1 : 1) + B2.length) % B2.length].focus() } }; d.querySelector("button").focus({ preventScroll: true });
  });
}
async function pideNitro(que) { const v = await pregunta("Viene en Nitro", que, [["ver", "Ver el plan Nitro", "pri"], ["no", "Seguir con lo mío"]]); if (v === "ver") { await cierra(); upPlan("nitro", que) } }
function dosToques(b, t2, f) { if (b.dataset.va) return f(); const t = b.textContent; b.dataset.va = 1; b.textContent = t2; setTimeout(() => { if (b.isConnected) { delete b.dataset.va; b.textContent = t } }, 3500) }

/* ---------- oír los sonidos (los archivos y las reglas son los de r/studio) ---------- */
let ac = null, ronda = 0; const buf = {};
const SON = () => ({ modo: "si", p: "casa", v: 1, ...(W.snd || {}), m: { ...((W.snd || {}).m || {}) } }), fuente = m => { const s = SON(); return s.m[m] || s.p };
const PAQ = { casa: ["Citaly", "Los de siempre"], madera: ["Madera", "Marimba, corto y cálido"], cristal: ["Cristal", "Campanitas de vidrio"], burbujas: ["Burbujas", "Gotas que suben"], cuerdas: ["Cuerdas", "Guitarra punteada"], piano: ["Piano eléctrico", "Suave y redondo"], papel: ["Papel", "Hojas, lápiz y sello"], tambores: ["Tambores", "Cueros y maracas"], retro: ["Videojuego", "De los de antes"], neon: ["Neón", "Electrónico, con eco"], suave: ["Suavecito", "Casi un susurro"] };
const MOM = { tocar: "Tocar un botón", persona: "Escoger a la persona", elegir: "Escoger servicio y hora", pasar: "Pasar de pantalla", abrir: "Abrir la página", barrido: "Barrido entre pantallas", fila: "Lo que entra en fila", tecla: "Escribir los datos", listo: "Cita apartada" };
const SPER = { p_k: "Kalimba", k_b: "Chasquido con bajo", k_c: "Rasgueo de guitarra", k_0: "Maquinilla de antes", p_d: "Tijera y campana", p_r: "Navaja", p_b: "Tambor suave", seca: "Secadora", esmalte: "Esmalte", lima: "Lima de uñas", pincel: "Pincel", toalla: "Toalla", aceite: "Aceite", cuenco: "Cuenco", tatua: "Máquina de tatuar", acorde: "Acorde", lapiz: "Lápiz", latido: "Latido", brillo: "Brillo", marimba: "Marimba", tijera: "Tijera", maquina: "Máquina", navaja: "Navaja al filo", rociador: "Rociador", cepillo: "Cepillo", campanita: "Campanita", puerta: "Campana de la puerta", chasquido: "Chasquido", silbido: "Silbido", camara: "Cámara", agua: "Agua", viento: "Viento", pajaro: "Pájaro", aplauso: "Aplauso" };
const CASA = { tocar: ["tap"], persona: [null, "foto", .64], elegir: ["marca", "clic", .39], pasar: ["pasa", "roce", .36], abrir: ["sube", "paso", .39], barrido: ["inunda", "barrido", .38], fila: ["franja"], tecla: ["tecla1"], listo: ["listo", "listo", .42] };
async function oye(ruta, v = 1) {
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac ||= new A(); if (ac.state !== "running") ac.resume().catch(() => { });
  try { const b = await (buf[ruta] ||= fetch(T.BASE + ruta).then(r => { if (!r.ok) throw 0; return r.arrayBuffer() }).then(x => new Promise((ok, no) => ac.decodeAudioData(x, ok, no)))); if (!ab) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = v * SON().v; s.connect(g).connect(ac.destination); s.start() } catch { delete buf[ruta] }
}
const sonPrimero = () => gente().find(o => o.s)?.s || "p_k";
function oyeMomento(m) {
  const f = fuente(m); if (f === "no") return; if (f !== "casa") { if (m === "persona") oye(T.rutaPersona(sonPrimero()), 1.3); return oye(`sonidos/${f}/${m}.mp3`, m === "persona" ? .64 : 1) }
  const [a, b, v] = CASA[m]; oye(a ? `snd/${a}.mp3` : T.rutaPersona(sonPrimero()), a ? 1 : 1.3); if (b) oye(`fx/${b}.wav`, v);
}
const RESERVA = [["abrir", 0], ["fila", 520], ["persona", 900], ["barrido", 1900], ["elegir", 2900], ["elegir", 3450], ["pasar", 4000], ["tecla", 4500], ["tecla", 4620], ["tecla", 4740], ["listo", 5350]], CORTA = [["tocar", 0], ["elegir", 380], ["pasar", 820], ["listo", 1300]];
function oyeSerie(L) { const r = ++ronda, v = turno; L.forEach(([m, t]) => setTimeout(() => r === ronda && v === turno && ab && oyeMomento(m), t)) }

/* ---------- fotos: se achican, se les quita el fondo en este mismo aparato y se encuadran ---------- */
const ORIG = {}, espero = {}; let obrero = null, pedido = 0, ajuste = null;
function pideRecorte(datos, w, h) {
  if (!obrero) { obrero = new Worker(BASE + "recorte.js" + VER); obrero.onmessage = e => { const p = espero[e.data.id]; delete espero[e.data.id]; if (p) p(e.data) }; obrero.onerror = () => { for (const k in espero) { espero[k]({ error: 1 }); delete espero[k] } obrero = null } }
  return new Promise(ok => { const id = ++pedido; espero[id] = ok; setTimeout(() => { if (espero[id]) { delete espero[id]; ok({ error: 1 }) } }, 45000); obrero.postMessage({ id, datos, w, h, animal: false }, [datos.buffer]) });
}
async function leeImagen(f) {
  const u = URL.createObjectURL(f); try { const i = new Image(); i.src = u; await i.decode(); const s = Math.min(1, 1100 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(i.naturalWidth * s)); c.height = Math.max(1, Math.round(i.naturalHeight * s)); const x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(i, 0, 0, c.width, c.height); return c } finally { URL.revokeObjectURL(u) }
}
function arma(o, A = 880) {                                   // el cuadro 4:5 con lo que se ve de la foto
  const H2 = A * 1.25, c = document.createElement("canvas"); c.width = A; c.height = H2; const x = c.getContext("2d"), S = o.fondo ? o.orig : o.corte, w = S.width, h = S.height; x.imageSmoothingQuality = "high";
  let an = o.q.an / o.z, X2, Y; if (o.fondo) an = Math.min(an, w, h / 1.25); X2 = o.q.cx - an / 2 - o.dx * an; Y = o.q.y0 - (o.fondo ? .1 : .075) * 1.25 * an - o.dy * an;
  if (o.fondo) { X2 = Math.max(0, Math.min(w - an, X2)); Y = Math.max(0, Math.min(h - an * 1.25, Y)) } else Y = Math.min(Y, h - an * 1.25); const e = A / an; x.setTransform(e, 0, 0, e, -X2 * e, -Y * e); x.drawImage(S, 0, 0); return c;
}
/* Safari no sabe hacer webp y da png, que pesa cinco veces más. Ahí la foto va en dos: el color en jpeg y la silueta en un png aparte (ver
   «foto» en r/studio/studio.js). Debajo de la orilla se repite el color de la persona, para que el jpeg no le deje un halo. */
let WEBP = null;
function enDos(c) {
  const A = c.width, H = c.height, lienzo = () => { const k = document.createElement("canvas"); k.width = A; k.height = H; return k }, j = lienzo(), x = j.getContext("2d"), s = lienzo(), y = s.getContext("2d");
  y.drawImage(c, 0, 0); y.globalCompositeOperation = "source-in"; y.fillRect(0, 0, A, H); x.drawImage(c, 0, 0); x.globalCompositeOperation = "destination-over";
  for (const r of [1, 2, 4, 8, 16]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) x.drawImage(c, a * r, b * r); x.fillStyle = "#8b7567"; x.fillRect(0, 0, A, H);
  return j.toDataURL("image/jpeg", .85) + " " + s.toDataURL("image/png");
}
/* Tope de 560 000 letras: el documento de Firebase aguanta 1 MB */
function aTexto(o) {
  WEBP ??= (() => { const c = document.createElement("canvas"); c.width = c.height = 1; return c.toDataURL("image/webp").startsWith("data:image/webp") })();
  for (const A of [880, 720, 600, 500, 400]) { const c = arma(o, A), u = o.fondo ? c.toDataURL("image/jpeg", .85) : WEBP ? c.toDataURL("image/webp", .86) : enDos(c); if (u.length < 560000) return u } return arma({ ...o, fondo: true }, 400).toDataURL("image/jpeg", .8);
}
const fidDe = k => "s" + k + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function ponFoto(p, o, nueva) { const id = fidDe(p.k); F[id] = aTexto(o); ORIG[id] = { ...o }; if (nueva) recuerda(); const e = eqDe(p); e.foto = id; if (o.fondo) e.marco = true; else delete e.marco; pinta() }
const sueltaAjuste = () => { if (!ajuste) return false; clearTimeout(ajuste); ajuste = null; return true };
const viendo = k => ab && Ed.tab === "equipo" && Ed.per === k, subidas = {};
async function subeFoto(f, p, Cx) {
  const n = subidas[p.k] = (subidas[p.k] || 0) + 1, v = turno, sigue = () => ab && v === turno && subidas[p.k] === n, m = Cx.querySelector("#cFoto"), b = Cx.querySelector("#cSube"); b.style.pointerEvents = "none"; b.firstChild.textContent = "Un momento "; b.insertAdjacentHTML("beforeend", '<span class="gira1"></span>'); m.style.opacity = .55;
  let orig; try { orig = await leeImagen(f) } catch { if (sigue()) { avisa("No pude abrir esa foto. Probá con otra."); if (viendo(p.k)) panel() } return }
  const w = orig.width, h = orig.height; let r = {}; try { r = await pideRecorte(orig.getContext("2d").getImageData(0, 0, w, h).data, w, h) } catch { } if (!sigue()) return;
  const o = { orig, corte: null, q: r.q || { cx: w / 2, y0: h * .08, an: Math.min(w, h / 1.25) }, z: 1, dx: 0, dy: 0, fondo: false }; if (r.rgba) { o.corte = document.createElement("canvas"); o.corte.width = w; o.corte.height = h; o.corte.getContext("2d").putImageData(new ImageData(r.rgba, w, h), 0, 0) } else o.fondo = true;
  if (!laDe(p.k)) return; ponFoto(p, o, true); if (viendo(p.k)) panel(); if (!o.corte) avisa("No encontré bien a la persona, la puse con su fondo.");
}
function ajusteFoto(p, Cx) {
  const e = eqDe(p), m = Cx.querySelector("#cFoto"), o0 = ORIG[e.foto]; if (!o0) return; m.classList.add("mueve"); const o = { ...o0 };
  Cx.querySelector("#cColor").insertAdjacentHTML("beforebegin", `${o.corte ? `<label class="e-sw"><span>Quitarle el fondo</span><input type="checkbox" id="cFon"${o.fondo ? "" : " checked"}></label>` : ""}<label class="zoom">Lejos<input type="range" id="cZoom" min="0.7" max="1.8" step="0.01" value="${o.z}" aria-label="Acercar la foto">Cerca</label><p class="ayu">Para moverla, arrastrala.</p>`);
  const vivo = () => { const c = arma(o, 240); c.style.cssText = "position:absolute;inset:0;width:100%;height:100%"; m.replaceChildren(c); clearTimeout(ajuste); ajuste = setTimeout(() => { ajuste = null; if (ab) ponFoto(p, o) }, 260) };
  const z = Cx.querySelector("#cZoom"), s = Cx.querySelector("#cFon"); z.onpointerdown = z.onfocus = () => recuerda(); z.oninput = () => { o.z = +z.value; vivo() }; if (s) s.onchange = () => { sueltaAjuste(); o.fondo = !s.checked; ponFoto(p, o, true); if (viendo(p.k)) panel() };
  m.onpointerdown = ev => { recuerda(); m.setPointerCapture(ev.pointerId); let x = ev.clientX, y = ev.clientY; m.onpointermove = v => { o.dx = Math.max(-.6, Math.min(.6, o.dx + (v.clientX - x) / m.clientWidth)); o.dy = Math.max(-.6, Math.min(.6, o.dy + (v.clientY - y) / m.clientWidth)); x = v.clientX; y = v.clientY; vivo() }; m.onpointerup = m.onpointercancel = () => m.onpointermove = null };
}

/* ---------- panel ---------- */
function mini(d, m, an, al) {
  if (d.op.length > 6 && T.DOS.has(m) !== T.DOS.has(d.tema)) d = { ...d, grupos: T.agrupa(d.op, m), g: 0 };      // los de dos tintas van en un solo grupo
  const e = document.createElement("div"), ci = T.CON_ESCENA.has(m); e.className = "mini" + (ci ? " ci" : ""); e.dataset.m = m; e.style.cssText = `position:relative;overflow:hidden;width:${an}px;height:${al}px`; T.ponColores(e, d, m);
  const x = document.createElement("div"); x.className = "esc"; x.inert = true; x.style.cssText = `inset:auto;left:0;top:0;width:390px;height:${390 * al / an}px;transform:scale(${an / 390});transform-origin:0 0`; e.append(x);
  /* los tres de escena propia van en un archivo aparte: si todavía no llegó, la miniatura toma sus colores y se pinta apenas llegue */
  e.pinta = () => { T.pintaEsc(x, d, m); if (ci && !x.firstChild) T.traeCine(R).then(() => { if (!e.isConnected) return; T.ponColores(e, d, m); T.pintaEsc(x, d, m) }).catch(() => { }) }; return e;
}
/* el color del negocio y otros tres; si uno es casi el mismo, no se repite */
const unSolo = () => { const n = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), b = /^#[0-9a-f]{6}$/i.test(B.color || "") ? B.color.toLowerCase() : "#6c4cf5"; return [b, ...["#1f3dd8", "#0b6b4b", "#c2183c", "#e0561f"].filter(c => n(c).reduce((s, x, i) => s + Math.abs(x - n(b)[i]), 0) > 40)].slice(0, 4) };
const puntos = (sel, cs) => cs.map(c => `<button class="pt${c === sel ? " on" : ""}" data-c="${c}" style="--k:${c}" aria-label="Color ${c}" aria-pressed="${c === sel}"></button>`).join("") + `<label class="pt mas" title="Otro color"><input type="color" value="${sel || "#6c4cf5"}" aria-label="Otro color"></label>`;
const cara = o => `<div class="ft" style="--cx:39px;--cy:${o.marco ? 28 : 43}px;--f:${o.marco ? .2 : .34}">${T.foto(o, D)}</div>`;
const dosT = () => T.DOS.has(D.tema);      // el diseño escogido va en dos tintas
const escena = () => T.CON_ESCENA.has(D.tema), conLogo = () => dosT() || escena();      // escena = Contraste, Visita o Carta. Todos estos abren siempre con el logo
const temaSirve = k => nitro() || T.DE_TURBO.tema.includes(k), paqSirve = k => nitro() || T.DE_TURBO.son.includes(k);
const ajena = (Cx, f) => { const y = Cx.scrollTop, x = Cx.querySelector(".e-fila")?.scrollLeft; f(); Cx.scrollTop = y; const z = Cx.querySelector(".e-fila"); if (z && x) z.scrollLeft = x };      // volver a pintar sin perder el lugar

/* la entrada abre con el nombre o con el logo. Los de dos tintas y los de escena propia siempre abren con el logo, si el negocio ya lo puso */
const conQue = () => {
  const l = D.logo, d = conLogo(); if (!l) return `<p class="ayu">${d ? "Este diseño abre con tu logo. Como todavía no lo pusiste, sale el nombre." : "Si ponés tu logo, la página puede abrir con él."} Se pone en Ajustes, en «Logo y color».</p>`;
  return d ? '<p class="ayu">Este diseño abre con tu logo. Se cambia en Ajustes, en «Logo y color».</p>' : `<p class="sub">Con qué abre la página</p><div class="ssg abr" role="group" aria-label="Con qué abre la página">${[["", "Con el nombre"], ["1", "Con el logo"]].map(([k, n]) => `<button data-e="${k}" class="${!!k === !!D.ent ? "on" : ""}" aria-pressed="${!!k === !!D.ent}">${n}</button>`).join("")}</div>`;
};
const VISTAS = {
  tema(Cx) {
    Cx.innerHTML = `<div class="e-fila temas"></div><div class="gbn"></div>`; const L = Cx.firstChild, G = Cx.lastChild, ancho = innerWidth >= 900, an = ancho ? 104 : 92, al = ancho ? 162 : 142, ms = [];
    T.TEMAS.forEach(t => { const b = document.createElement("button"), on = t.k === D.tema, si = temaSirve(t.k); b.className = "tm" + (on ? " on" : "") + (si ? "" : " cerr"); b.dataset.t = t.k; b.setAttribute("aria-pressed", on); const m = mini(D, t.k, an, al); b.append(m, t.n); if (!si) b.insertAdjacentHTML("beforeend", "<em>Nitro</em>"); L.append(b); ms.push(m); m.pinta() });
    const on = L.querySelector(".tm.on"); if (on) L.scrollLeft = Math.max(0, on.offsetLeft - 130); const v = turno; Promise.all(Object.values(T.LETRAS).flat().map(l => document.fonts.load(l))).then(() => { if (v === turno) ms.forEach(m => m.isConnected && m.pinta()) }).catch(() => { });
    /* solo en los de dos tintas: las personas a color (así vienen) o en blanco y negro. Queda siempre a la vista, abajo de la lista */
    const opBN = () => { G.innerHTML = dosT() ? `<b>Las personas</b><div class="ssg" role="group" aria-label="Las personas">${[["", "A color"], ["1", "En blanco y negro"]].map(([k, n]) => `<button data-bn="${k}" class="${!!k === D.bn ? "on" : ""}" aria-pressed="${!!k === D.bn}">${n}</button>`).join("")}</div>` : "" }; opBN();
    G.onclick = e => { const b = e.target.closest("button"); if (!b || !!b.dataset.bn === D.bn) return; if (Ed.pant !== "esc") verPantalla("esc", null); cambia(w => { if (b.dataset.bn) w.bn = true; else delete w.bn }); opBN(); G.querySelector(".on").focus({ preventScroll: true }); ms.forEach(m => T.DOS.has(m.dataset.m) && T.ponColores(m, D, m.dataset.m)) };
    L.onclick = e => { const b = e.target.closest(".tm"); if (!b) return; const k = b.dataset.t; if (!temaSirve(k)) return pideNitro("Con Nitro tenés los quince diseños."); if (k === W.tema && k === D.tema) return; if (Ed.pant !== "esc") verPantalla("esc", null); cambia(w => w.tema = k); L.querySelectorAll(".tm").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b) }); opBN(); if (dosT()) b.scrollIntoView({ block: "nearest", inline: "nearest" }) };
  },
  color(Cx) {
    const dos = dosT(), pals = dos ? [...T.COLORES].sort((x, y) => !!y.a - !!x.a) : T.COLORES;
    Cx.innerHTML = `<div class="e-fila pals">${pals.map(p => `<button class="pl${D.pal === p.k ? " on" : ""}" data-k="${p.k}" style="--pa:${p.p}" aria-pressed="${D.pal === p.k}">${p.a ? `<i class="par" style="--a:${p.a};--b:${p.b}"></i>` : `<i>${p.c.slice(0, 4).map(c => `<s style="background:${c}"></s>`).join("")}</i>`}${p.n}</button>`).join("")}</div>${dos ? '<p class="ayu">Este diseño va en dos tintas: escogé uno de los pares. Con los demás colores sale en papel y tinta.</p>' : ""}<div class="pro"><span>Un solo color</span>${puntos(D.pal === "propio" ? D.base : "", unSolo())}</div>`;
    const L = Cx.firstChild, on = L.querySelector(".on"), limpia = w => Object.values(w.eq).forEach(o => delete o.c), otra = () => ajena(Cx, () => VISTAS.color(Cx)), propio = c => w => { w.pal = "propio"; w.base = c; limpia(w) }; if (on && (!dos || on.querySelector(".par"))) L.scrollLeft = Math.max(0, on.offsetLeft - 130);
    L.onclick = e => { const b = e.target.closest(".pl"); if (b) { cambia(w => { w.pal = b.dataset.k; delete w.base; limpia(w) }); otra() } };
    Cx.querySelector(".pro").onclick = e => { const b = e.target.closest("button"); if (b) { cambia(propio(b.dataset.c)); otra() } }; const i = Cx.querySelector("input"); i.onfocus = i.onpointerdown = recuerda; i.oninput = () => { propio(i.value)(W); repinta() }; i.onchange = otra;
  },
  equipo(Cx) {
    const o = Ed.per !== null && laDe(Ed.per); if (o) return persona(Cx, o);
    const sin = GENTE.length - gente().length;
    Cx.innerHTML = `<div class="e-fila gente">${gente().map(o => `<button class="pe" data-k="${o.k}" style="--k:${T.colorDe(D, o)}"><div class="ca">${cara(o)}</div><span>${esc(o.n)}</span></button>`).join("")}</div><p class="ayu">${N.quien ? "Tocá a alguien para ponerle foto, color y sonido." : "Tocá tu perfil para elegir tu nombre público, foto y color."}${sin > 0 ? ` ${sin === 1 ? "Hay una persona que no sale" : `Hay ${sin} personas que no salen`} porque no tiene${sin === 1 ? "" : "n"} servicios.` : ""}</p><div class="bot"><button id="aEquipo">${N.quien ? "Agregar, quitar o cambiar nombres" : "Configurar un equipo"}</button></div>`;
    Cx.firstChild.onclick = e => { const b = e.target.closest(".pe"); if (b) abrePersona(+b.dataset.k) }; Cx.querySelector("#aEquipo").onclick = async () => { await cierra(); openSet("quien") };
  },
  textos(Cx) {
    const pre = T.limpia({ ...N, web: { studio: { ...W, pregunta: "", lema: "" } } }, GENTE);
    Cx.innerHTML = `<label class="cam">${D.op.length === 1 ? "Título de bienvenida" : "La pregunta para escoger"}<input id="tPre" value="${esc(W.pregunta || "")}" maxlength="40" placeholder="${esc(pre.pregunta)}"></label><label class="cam">Frase debajo del nombre, en la entrada<input id="tLem" value="${esc(W.lema || "")}" maxlength="60" placeholder="${esc(pre.lema || "Por ejemplo: con cita, sin hacer fila")}"></label><p class="ayu">Si dejás un campo vacío, sale el texto en gris. A tus clientes la página les habla de usted.</p>${conQue()}`;
    Cx.querySelectorAll(".abr button").forEach(b => b.onclick = () => { cambia(w => { if (b.dataset.e) w.ent = "logo"; else delete w.ent }); verPantalla("por", null); ajena(Cx, () => VISTAS.textos(Cx)) });
    Cx.oninput = e => { const k = { tPre: "pregunta", tLem: "lema" }[e.target.id]; if (!k) return; if (e.target.value.trim()) W[k] = e.target.value; else delete W[k]; repinta() };
    Cx.onfocusin = null; Cx.querySelectorAll("input").forEach(i => i.onfocus = () => { recuerda(); verPantalla(i.id === "tLem" ? "por" : "esc", null) });
  },
  son(Cx) {
    const s = SON(), pon = f => cambia(w => { const n = SON(); f(n); const x = norma({ ...w, snd: n }).snd; if (x) w.snd = x; else delete w.snd }), otra = () => ajena(Cx, () => VISTAS.son(Cx)), OND = [5, 9, 14, 8, 16, 11, 6, 12, 7];
    const DICE = { si: "Suena desde el primer toque. El cliente puede callarlo con la bocina.", callado: "Empieza en silencio. Suena si el cliente toca la bocina.", no: "La página no suena nunca y no sale la bocina." };
    Cx.innerHTML = `<div class="ssg" role="group" aria-label="Cómo suena la página">${[["si", "Con sonido"], ["callado", "Empieza callado"], ["no", "Sin sonidos"]].map(([k, n]) => `<button data-m="${k}" class="${k === s.modo ? "on" : ""}" aria-pressed="${k === s.modo}">${n}</button>`).join("")}</div><p class="ayu">${DICE[s.modo]}</p>
    <div class="sdet"${s.modo === "no" ? " hidden" : ""}><button class="pbt lleno" id="sTodo">${svg("oir")} Oír una reserva completa</button><label class="cam svol">Volumen<input type="range" id="sVol" min=".2" max="1.8" step=".1" value="${s.v}"></label>
    <p class="sub">Paquete</p><div class="paqs">${T.PAQUETES.map((k, i) => `<button class="pq${k === s.p ? " on" : ""}${paqSirve(k) ? "" : " cerr"}" data-p="${k}" aria-pressed="${k === s.p}"><i aria-hidden="true">${OND.map((h, j) => `<s style="height:${OND[(j * [1, 2, 4, 5, 7, 8][i % 6] + i) % 9]}px"></s>`).join("")}</i><b>${PAQ[k][0]}${paqSirve(k) ? "" : " <em>Nitro</em>"}</b><small>${PAQ[k][1]}</small></button>`).join("")}</div>
    ${nitro() ? `<p class="sub">Cambiar uno solo</p><div class="moms">${T.MOMENTOS.map(k => `<div class="msr" data-k="${k}"><span>${MOM[k]}</span><select aria-label="${MOM[k]}">${[...T.PAQUETES.map(p => [p, PAQ[p][0]]), ["no", "Sin sonido"]].map(([v, n]) => `<option value="${v}"${v === (s.m[k] || s.p) ? " selected" : ""}>${n}</option>`).join("")}</select><button class="oir" aria-label="Oír: ${MOM[k]}">${svg("oir")}</button></div>`).join("")}</div><p class="ayu">El sonido de cada persona se escoge en Equipo, dentro de su ficha.</p>` : ""}</div><p class="ayu">En iPhone, si no se oye, revisá que el celular no esté en silencio.</p>`;
    const q = x => Cx.querySelector(x); Cx.oninput = Cx.onchange = null;
    q(".ssg").onclick = e => { const b = e.target.closest("button"); if (!b || b.dataset.m === s.modo) return; ronda++; pon(n => n.modo = b.dataset.m); otra() };
    q(".paqs").onclick = e => { const b = e.target.closest(".pq"); if (!b) return; const k = b.dataset.p; if (!paqSirve(k)) return pideNitro("Con Nitro tenés los once paquetes de sonidos."); if (k !== s.p || Object.keys(s.m).length) { pon(n => { n.p = k; n.m = {} }); otra() } oyeSerie(CORTA) };
    q("#sTodo").onclick = () => oyeSerie(RESERVA); const vo = q("#sVol"); vo.onfocus = vo.onpointerdown = recuerda; vo.onchange = () => { pon(n => n.v = +vo.value); oyeMomento("elegir") };
    if (q(".moms")) { q(".moms").onchange = e => { const k = e.target.closest(".msr").dataset.k, v = e.target.value; pon(n => n.m[k] = v); oyeMomento(k) }; q(".moms").onclick = e => { const b = e.target.closest(".oir"); if (b) { ronda++; oyeMomento(b.closest(".msr").dataset.k) } } }
  },
  async borr(Cx) {
    const v = turno, { bid } = YO; if (!Cx.firstChild) Cx.innerHTML = `<p class="ayu pri1">Buscando tus copias…</p>`; const leidas = await Caja.copias(bid), L = leidas || []; if (v !== turno || Ed.tab !== "borr" || !Cx.isConnected) return; const pub = publicado(), otra = () => { if (ab && v === turno && Ed.tab === "borr") VISTAS.borr($("pcu")) };
    Cx.oninput = Cx.onchange = null; Cx.innerHTML = `${leidas ? `<p class="ayu pri1">Tu borrador se guarda solo en este aparato. Aquí podés guardar además copias con nombre, para comparar o volver.</p><div class="nuevoB"><label class="cam">Nombre de la copia<input id="bNom" maxlength="32" placeholder="Por ejemplo: con colores de Navidad"></label><button class="pbt lleno" id="bGua">Guardar una copia</button></div>` : `<p class="ayu pri1">No se pudieron leer las copias de este aparato. No se borró nada.</p><div class="bot"><button id="bLee">Intentar otra vez</button></div>`}<div class="borrs">${L.map(b => `<article class="bo" data-id="${esc(b.id)}"><div class="mi"></div><div><b>${esc(b.n)}</b><small>${fecha(b.t)}</small><div class="bot"><button data-a="abre">Abrir</button><button data-a="borra" class="rojo">Borrar</button></div></div></article>`).join("")}</div><div class="bot pieB">${pub && sinPublicar() ? `<button id="bPub">Volver a lo publicado</button>` : ""}${pub && (pub.on || dudoso) ? `<button class="rojo" id="bApa">Quitar Studio de mi página</button>` : ""}</div>`;
    L.forEach((b, i) => { const e = Cx.querySelectorAll(".bo .mi")[i], d = T.limpia({ ...N, web: { studio: b.w } }, GENTE); d.muestra = true; d.op.forEach(o => { const u = (b.fotos || {})[o.fid] || F[o.fid]; if (u) o.foto = u; else delete o.marco }); const m = mini(d, d.tema, 62, 97); e.append(m); m.pinta() });
    Cx.onclick = async e => {
      const b = e.target.closest("button"); if (!b) return; if (b.id === "bLee") return otra();
      if (b.id === "bGua") { if (L.length >= 10) return avisa("Caben 10 copias. Borrá alguna para guardar otra."); b.disabled = true; const n = $("bNom").value.trim() || "Copia " + (L.length + 1), w = copia(W), fo = F, no = await bajaFotos(w, fo), de = no.length && ab && v === turno ? deQuien(no) : "", bien = await Caja.copia(bid, { id: idCopia(), n, t: Date.now(), w, fotos: solo(fo, w) }); if (ab) avisa(bien ? "Guardada: " + n + (no.length ? `. Va sin la foto de ${de || "alguien"}, porque no se pudo bajar.` : "") : "No se pudo guardar. Puede que el aparato ya no tenga espacio."); return otra() }
      if (b.id === "bPub") return dosToques(b, "Tocá otra vez para confirmar", () => { cambia(() => W = { ...copia(pub), eq: copia(pub.eq) }); panel(); avisa("Quedó como está publicado. Con Deshacer recuperás lo tuyo.") }); if (b.id === "bApa") return apaga();
      const x = L.find(y => y.id === b.closest(".bo")?.dataset.id); if (!x) return; if (b.dataset.a === "abre") { Object.assign(F, x.fotos); cambia(() => W = { ...copia(x.w), eq: copia(norma(x.w).eq) }); verPantalla("esc", null); panel(); return avisa(`Abierta: ${x.n}. Con Deshacer volvés a lo que tenías.`) }
      dosToques(b, "¿Borrar? Tocá otra vez", async () => { if (!await Caja.quita("c:" + bid + ":" + x.id) && ab) avisa("No se pudo borrar. Intentá otra vez."); otra() });
    };
  }
};
function persona(Cx, o) {
  const p = o.p, e = eqDe(p), P2 = T.paleta(D), c = T.colorDe(D, o), sinX = T.limpia({ ...N, web: { studio: { ...W, eq: {} } } }, GENTE).op.find(z => z.k === o.k)?.x || "";
  Cx.innerHTML = `<div class="ce" style="--k:${c}"><div class="ca" id="cFoto"><div class="ft" style="--cx:48px;--cy:${o.marco ? 28 : 34}px;--f:.2">${T.foto(o, D)}</div></div><div>${p.k === -1 ? `<label class="cam">Nombre público<input id="cAlias" maxlength="30" value="${esc(e.alias || "")}" placeholder="${esc(N.name)}"></label>` : `<p class="nomp">${esc(o.n)}</p>`}<label class="cam">Qué hace<input id="cDet" value="${esc(e.x || "")}" maxlength="40" placeholder="${esc(sinX || "Por ejemplo: color y mechas")}"></label></div></div>
  <div class="bot"><label class="pri" id="cSube">${o.foto ? "Cambiar foto" : "Poner foto"}<input type="file" id="cArch" accept="image/*"></label>${o.foto ? `<button id="cSin">Sin foto</button>` : ""}</div>${o.foto ? "" : `<p class="ayu">De frente, con buena luz y desde la cintura. El fondo se quita solo, en este aparato.</p>`}
  <p class="sub" id="cColor">Color</p><div class="pts">${puntos(o.c || c, P2.c)}</div>${conLogo() ? `<p class="ayu">El diseño que tenés ${escena() ? "usa los mismos colores para todos" : "va en dos tintas"} y no usa el color de cada persona. Se ve si escogés otro.</p>` : ""}
  <p class="sub">Cómo suena al escoger a esta persona${nitro() ? "" : " <em>Nitro</em>"}</p>${nitro() ? `<div class="msr per"><select id="cSon" aria-label="Su sonido"><option value="">Sin sonido propio</option>${T.SONIDOS_P.map(k => `<option value="${k}"${k === e.s ? " selected" : ""}>${SPER[k] || k}</option>`).join("")}</select><button class="oir" id="cOir" aria-label="Oír su sonido">${svg("oir")}</button></div>` : `<div class="bot"><button id="cNit">Ver los 34 sonidos</button></div>`}`;
  const q = s => Cx.querySelector(s), otra = () => { if (viendo(o.k)) ajena(Cx, () => persona(Cx, laDe(o.k))) }; Cx.oninput = Cx.onchange = Cx.onclick = null; q("#cFoto .ft").firstElementChild?.setAttribute("draggable", "false");
  if (q("#cAlias")) {
    q("#cAlias").onfocus = recuerda;
    q("#cAlias").oninput = ev => { const x = eqDe(p); if (ev.target.value.trim()) x.alias = ev.target.value; else delete x.alias; repinta() };
  }
  q("#cDet").onfocus = recuerda; q("#cDet").oninput = ev => { const x = eqDe(p); if (ev.target.value.trim()) x.x = ev.target.value; else delete x.x; repinta() };
  q(".pts").onclick = ev => { const b = ev.target.closest("button"); if (b) { cambia(() => eqDe(p).c = b.dataset.c); otra() } }; const ic = q(".pts input"); ic.onfocus = ic.onpointerdown = recuerda; ic.oninput = () => { eqDe(p).c = ic.value; repinta() }; ic.onchange = otra;
  if (q("#cSin")) q("#cSin").onclick = () => { sueltaAjuste(); cambia(() => { const x = eqDe(p); delete x.foto; delete x.marco }); otra() }; q("#cArch").onchange = ev => { const f = ev.target.files[0]; if (f) subeFoto(f, p, Cx) };
  if (q("#cSon")) { q("#cSon").onchange = ev => { const v = ev.target.value; cambia(() => { const x = eqDe(p); if (v) x.s = v; else delete x.s }); if (v) oye(T.rutaPersona(v), 1.3) }; q("#cOir").onclick = () => { const s = eqDe(p).s; s ? oye(T.rutaPersona(s), 1.3) : avisa("Escogé primero un sonido.") } } if (q("#cNit")) q("#cNit").onclick = () => pideNitro("Con Nitro cada persona tiene su propio sonido.");
  ajusteFoto(p, Cx);
}
function panel() {
  const P2 = $("panel"), o = Ed.tab === "equipo" && Ed.per !== null && laDe(Ed.per);
  P2.innerHTML = `<nav class="ptab" aria-label="Qué cambiar">${TAB.map(([k, n]) => `<button data-t="${k}" class="${k === Ed.tab ? "on" : ""}" aria-pressed="${k === Ed.tab}">${svg(k)}${n}</button>`).join("")}</nav><header class="pcab">${o ? `<button class="e-atras" id="eAtras">${svg("atras")}Equipo</button><b></b>` : `<b>${TAB.find(t => t[0] === Ed.tab)[1]}</b>`}<small id="est" role="status"></small><button id="des" title="Deshacer (Ctrl+Z)">${svg("des")}Deshacer</button><button id="reh" title="Rehacer (Ctrl+Y)" aria-label="Rehacer">${svg("reh")}</button></header><div class="pcu" id="pcu"></div>`;
  $("des").onclick = deshaz; $("reh").onclick = rehaz; if (o) $("eAtras").onclick = () => { Ed.per = null; verPantalla("esc", null); panel() }; P2.querySelector(".ptab").onclick = e => { const b = e.target.closest("button"); if (b) { const k = b.dataset.t; abreTab(k); $("panel").querySelector(`.ptab [data-t="${k}"]`)?.focus({ preventScroll: true }) } }; VISTAS[Ed.tab]($("pcu")); pintaDes();
}

/* ---------- publicar y quitar ---------- */
function pintaPub() { const b = R && $("pub"); if (!b || !ab || ocupado || !sigo()) return; const hay = pendiente(); b.disabled = !hay; b.textContent = hay ? "Publicar" : "Publicado" }
function trabaja(t) { ocupado = !!t; $("app").classList.toggle("ocupa", !!t); if (t) { const b = $("pub"); b.disabled = true; b.textContent = t } else pintaPub() }
/* Guarda web.studio. Si Firebase lo rechaza, la app vuelve a lo de antes (solo esa parte). Si solo no contesta a tiempo, el guardado sigue en camino y puede llegar:
   ahí NO se devuelve nada, porque la app quedaría con un diseño y la página con otro. hecho() corre cuando se confirma, aunque sea tarde. */
let envio = null;
async function guardaWeb(st, hecho) {
  const yo = YO, antes = (B.web || {}).studio, t = texto(st), mi = envio = {}; dudoso = false;
  const fin = m => { if (envio !== mi) return; dudoso = false; if (!mi.tarde || !ab || !sigo(yo)) return; pintaPub(); guardaYa(); if (Ed.tab === "borr") panel(); if (typeof stuRow === "function") stuRow(); avisa(m, 5000) };
  const p = saveBiz({ web: { ...(B.web || {}), studio: st } }, true).then(() => { if (envio === mi && hecho) hecho(); fin("Listo, ya quedó guardado.") }, e => {
    if (sigo(yo) && B.web && texto(B.web.studio) === t) { const w = { ...B.web }; if (antes === undefined) delete w.studio; else w.studio = antes; B.web = w; if (base === t) base = JSON.stringify(publicado()) } fin("No se pudo guardar. Intentá otra vez."); throw e
  });
  try { await conTope(p, 30000) } catch (e) { if (e.message === "tope" && envio === mi) { mi.tarde = true; dudoso = true } throw e }
}
/* fotos del diseño que no están aquí: se buscan otra vez en Firebase. Devuelve las que ya no existen */
async function faltantes() {
  const no = []; for (const id of fotosDe(norma(W))) if (!F[id] && !YA.has(id)) { const d = await conTope(refFoto(id).get(), 12000), u = d.exists ? T.fotoBuena((d.data() || {}).img) : ""; if (u) { F[id] = u; YA.add(id); SUBI.add(id) } else no.push(id) } return no;
}
/* una copia lleva las fotos adentro: la que no bajó al abrir se busca otra vez. Devuelve las que no se consiguieron */
async function bajaFotos(w, fo) {
  const no = []; await Promise.all(fotosDe(norma(w)).filter(id => !fo[id]).map(id => conTope(refFoto(id).get(), 9000).then(d => { const u = d.exists ? T.fotoBuena((d.data() || {}).img) : ""; if (u) fo[id] = u; else no.push(id) }).catch(() => { no.push(id) }))); return no;
}
// La sesión puede seguir siendo la misma aunque otro dispositivo cambie el equipo.
const modalidad = n => JSON.stringify([n.tier, n.type, n.quien, n.lanes, n.pros, n.services]);
function sigueEnModo(yo) {
  if (!sigo(yo)) return false;
  if (ROL !== "equipo" && !stuPide() && modalidad(pubOf(B)) === modalidad(N)) return true;
  avisa("La configuración cambió. Cerrá y volvé a abrir Studio para revisar el diseño antes de publicar.", 7000);
  return false;
}
async function publica() {
  if (ocupado || !pendiente()) return; if (sueltaAjuste()) panel(); const v = turno, yo = YO, sigue = () => ab && v === turno && sigueEnModo(yo); if (!sigue()) return; const ahora = JSON.stringify(publicado()), otro = ahora !== mismaGente(base) && ahora !== mio;
  if (otro && await pregunta("Tu página cambió", "Alguien publicó otro diseño desde otro aparato mientras editabas este. Si seguís, queda el tuyo.", [["si", "Publicar el mío", "pri"], ["no", "Mejor no"]]) !== "si") return; if (!sigue()) return;
  if (otro) YA = new Set(); fotosDe(publicado()).forEach(id => { if (F[id] || otro) YA.add(id); SUBI.add(id) });
  let no; trabaja("Publicando…"); try { no = await faltantes() } catch (e) { console.error(e); if (v === turno) avisa("No se pudo revisar una foto. Revisá tu internet e intentá otra vez.", 6000); return } finally { if (v === turno) trabaja("") } if (!sigue()) return;
  if (no.length) { const n = deQuien(no); if (await pregunta("Falta una foto", `La foto de ${n || "alguien"} ya no está guardada. Podés ponerle otra, o publicar sin ella.`, [["si", "Publicar sin esa foto", "pri"], ["no", "Mejor le pongo otra"]]) !== "si" || !sigue()) return; cambia(w => Object.values(w.eq).forEach(e => { if (no.includes(e.foto)) { delete e.foto; delete e.marco } })); panel() }
  const nuevo = norma({ ...W, on: true }), usa = new Set(fotosDe(nuevo)), primera = !(publicado() || {}).on, fo = F, ya = YA, su = SUBI; let mal = null; trabaja("Publicando…");
  envio = null;                                            // si uno anterior quedó sin confirmar y contesta ahora, ya no manda: podría borrar las fotos que está subiendo este
  try {
    for (const id of usa) if (!ya.has(id)) { su.add(id); await conTope(refFoto(id, yo).set({ img: fo[id] }), 45000); if (!sigue()) throw new Error("corte"); ya.add(id) } if (JSON.stringify(publicado()) !== ahora) throw new Error("cambio")      // primero las fotos: la página nunca queda apuntando a una que no está
    if (!sigue()) return;
    mio = JSON.stringify(nuevo); await guardaWeb(nuevo, () => { if (v === turno) base = JSON.stringify(nuevo); if (!sigo(yo)) return; const viva = new Set([...usa, ...fotosDe(publicado()), ...fotosDe(W)]); for (const id of [...su]) if (!viva.has(id)) { su.delete(id); ya.delete(id); refFoto(id, yo).delete().catch(() => { }) } });
  } catch (e) { mal = e } finally { if (v === turno) trabaja("") }
  if (mal && mal.message === "cambio" && sigue()) return publica();      // otro aparato publicó mientras subían las fotos: se vuelve a preguntar
  if (mal) { console.error(mal); if (v === turno) { avisa(dudoso ? "No pudimos confirmar que se publicó. Revisá tu internet y tocá «Publicar» otra vez." : mal.message === "tope" ? "Tu internet está muy lento y no terminó de subir. Tu borrador sigue aquí: intentá otra vez." : "No se pudo publicar. Tu borrador sigue aquí: intentá otra vez en un momento.", 6000); guardaYa() } return }
  if (v !== turno) return; guardaYa(); estado(""); if (Ed.tab === "borr") panel(); if (typeof stuRow === "function") stuRow();
  const r = await pregunta(primera ? "¡Tu página ya tiene Studio!" : "Publicado", "Tus clientes ya la ven así al reservar.", [["ver", "Ver mi página", "pri"], ["ok", "Seguir aquí"]]); if (r === "ver") window.open(RAIZ + "?n=" + encodeURIComponent(yo.slug), "_blank", "noopener");
}
async function apaga() {
  const v = turno, yo = YO; if (await pregunta("¿Quitar Studio?", "Tus clientes vuelven a ver la página de reservas de siempre. Tu diseño queda guardado y lo podés poner otra vez cuando querás.", [["si", "Quitar Studio", "rojo"], ["no", "Dejarlo"]]) !== "si" || ocupado || !ab || v !== turno || !sigo(yo)) return; let mal = null; trabaja("Guardando…");
  try { await guardaWeb({ ...publicado(), on: false }, () => { if (v === turno) base = JSON.stringify(publicado()) }) } catch (e) { mal = e; console.error(e) } finally { if (v === turno) trabaja("") } if (v !== turno) return;
  if (!mal && typeof stuRow === "function") stuRow(); panel(); avisa(!mal ? "Listo. Ya sale la página de siempre." : dudoso ? "No pudimos confirmar que se quitó. Revisá tu internet y tocá «Quitar Studio» otra vez." : "No se pudo quitar. Revisá tu internet e intentá otra vez.", mal ? 6000 : 3400);
}

/* ---------- abrir y cerrar ---------- */
const HTML = `<div class="app" id="app" data-modo="editar" data-disp="cel"><header class="barra"><button id="sale">${svg("atras")}<span>Salir</span></button><b class="tit">Studio</b><button id="probar" aria-pressed="false">Probar</button><button id="pub" class="pri" disabled>Publicar</button></header>
<div class="cuerpo"><div class="mesa" id="mesa"><div class="pant" id="pant"></div><div class="vmal" id="vmal" hidden><b>No se pudo mostrar la vista previa</b><p>Puede ser el internet, o que este navegador sea muy viejo para Studio.</p><button id="reint">Intentar otra vez</button></div><div class="aviso" id="aviso" role="status"></div></div><section class="panel" id="panel" aria-label="Controles"></section></div></div><div class="dlg" id="dlg" hidden></div>`;
const hoja = (d, u) => new Promise((ok, no) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = u; l.onload = ok; l.onerror = no; d.append(l) });
const guion = u => new Promise((ok, no) => { const s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = no; document.head.append(s) });
async function monta() {
  if (T && host) return; const v = "?v=" + C.studio.v; if (!window.CitalyStudio) await guion(RAIZ + "studio/studio.js" + v); T = window.CitalyStudio.ed;
  const h = document.createElement("div"); h.id = "stuEd"; h.hidden = true; const r = h.attachShadow({ mode: "open" }); r.innerHTML = HTML; document.body.append(h);
  try { await Promise.all([hoja(r, RAIZ + "studio/studio.css" + v), hoja(r, BASE + "editor.css" + VER), hoja(document.head, RAIZ + "studio/pagina.css" + v)]) } catch (e) { h.remove(); throw e } host = h; R = r;
  $("sale").onclick = () => cierra(); $("pub").onclick = publica; $("probar").onclick = () => ponModo(Ed.modo === "probar" ? "editar" : "probar"); $("reint").onclick = () => { $("vmal").hidden = true; $("mesa").classList.remove("mal"); ["cel", "compu"].forEach(quitaMarco); ponDisp(Ed.disp) };
  /* «Equipo» en Visita enseña el local con todos; tocar a alguien lo acerca */
  $("pant").onclick = e => { const b = e.target.closest("button"); if (!b) return; const a = b.dataset.p ? `[data-p="${b.dataset.p}"]` : `[data-d="${b.dataset.d}"]`; b.dataset.p ? verPantalla(b.dataset.p, b.dataset.p === "esc" && D.tema === "visita" ? null : undefined) : ponDisp(b.dataset.d); $("pant").querySelector(a)?.focus({ preventScroll: true }) };
  addEventListener("message", oyeVista); new ResizeObserver(() => { if (!ab) return; if (Ed.disp === "dos" && !cabenDos()) ponDisp("compu"); mide() }).observe($("mesa")); addEventListener("pagehide", () => ab && guardaYa()); document.addEventListener("visibilitychange", () => { if (ab && document.hidden) { ronda++; guardaYa() } });
  R.addEventListener("keydown", e => { if (e.key === "Escape" && !e.defaultPrevented && $("dlg").hidden) return cierra(); if (!(e.ctrlKey || e.metaKey) || e.altKey || e.target.matches?.("input:not([type=checkbox]):not([type=color]):not([type=range])")) return; const k = e.key.toLowerCase(); if (k === "z" && !e.shiftKey) { e.preventDefault(); deshaz() } else if (k === "y" || k === "z") { e.preventDefault(); rehaz() } });
  const vv = window.visualViewport, teclado = () => { if (!ab) return; const a = R.activeElement, si = !!(vv && a && /^(text|)$/.test(a.type || "") && a.tagName === "INPUT" && innerHeight - vv.height > 120); $("app").classList.toggle("tecl", si); host.style.height = si ? vv.height + "px" : ""; host.style.top = si ? vv.offsetTop + "px" : ""; mide(); if (si) a.scrollIntoView({ block: "nearest" }) }; if (vv) { vv.addEventListener("resize", teclado); vv.addEventListener("scroll", teclado); R.addEventListener("focusout", () => setTimeout(teclado, 120)) }
  addEventListener("popstate", () => { if (ab && !(history.state && history.state.stu)) cierra(true) });
}
const FONDO = () => [...document.body.children].filter(n => n !== host && !/^(SCRIPT|STYLE|LINK)$/.test(n.tagName));
let inertes = []; const frena = () => FONDO().forEach(n => { if (!n.inert) { n.inert = true; inertes.push(n) } }), vigia = new MutationObserver(frena);      // la app de atrás no se toca, tampoco lo que aparezca después (un aviso de novedades)
async function abre() {
  if (ab) return; const v = ++turno; await monta(); if (v !== turno || !B) return; YO = { bid: BID, slug: B.slug }; const k = "d:" + BID;
  N = JSON.parse(JSON.stringify(pubOf(B))); GENTE = C.studioGente(N, true); H = []; X = []; F = {}; ocupado = false; $("app").classList.remove("ocupa"); Object.assign(Ed, { tab: "tema", per: null, pant: "esc", k: null, disp: innerWidth >= 1200 ? "dos" : "cel", modo: "editar" });
  const pub = publicado(), f = FABRICA[B.type] || FABRICA.barberia; base = JSON.stringify(pub); mio = ""; YA = new Set(fotosDe(pub)); SUBI = new Set(YA); W = pub ? copia(pub) : { v: 1, on: true, tema: nitro() ? f[0] : "portada", pal: f[1], eq: {} }; W.eq ||= {};
  await cola; const { v: g, mal } = await Caja.lee(k), fotos = {}, lejos = [], idas = []; await Promise.all(fotosDe(pub).map(id => conTope(refFoto(id).get(), 12000).then(d => { const u = d.exists ? T.fotoBuena((d.data() || {}).img) : ""; if (u) fotos[id] = u; else idas.push(id) }).catch(() => { lejos.push(id) }))); if (v !== turno || !sigo()) return;
  F = fotos; idas.forEach(id => YA.delete(id)); let dudo = null;
  if (g && g.w && norma(g.w)) {
    const seguir = () => { Object.assign(F, g.fotos); (g.subidas || []).forEach(x => SUBI.add(x)); W = { ...copia(g.w), eq: copia(norma(g.w).eq) }; H.tocado = true };
    if (pub && pub.on && texto({ ...g.w, on: true }) === base) { if (!dudoso) { enFila(() => Caja.quita(k)); bota(g.subidas || []) } }      // ya estaba publicado: no queda nada pendiente
    else if (mismaGente(g.base) === base) seguir(); else { dudo = seguir; Caja.ciego.add(k) }                      // hasta que escoja, ese borrador no se borra ni se pisa
  }
  if (!N.quien) W.individual = true; else delete W.individual;
  rehace(); if (!D.op.length) return "pocos"; ab = true; host.hidden = false; host.toggleAttribute("osc", isDark()); inertes = []; frena(); vigia.observe(document.body, { childList: true }); abre.of = document.body.style.overflow; document.body.style.overflow = "hidden"; if (!(history.state && history.state.stu)) history.pushState({ stu: 1 }, "");
  $("app").dataset.modo = "editar"; $("vmal").hidden = true; $("mesa").classList.remove("mal"); ponDisp(Ed.disp); panel(); pintaPub(); $("sale").focus({ preventScroll: true }); if (H.tocado) estado("Borrador sin publicar");
  if (dudo) {
    const r = await pregunta("Tenés un borrador viejo", "Después de ese borrador se publicó otro diseño. ¿Con cuál seguís?", [["pub", "Con lo publicado", "pri"], ["borr", "Con mi borrador"]]); if (v !== turno) return;
    if (r !== "pub") { Caja.ciego.delete(k); recuerda(); dudo(); pinta(); panel(); if (!r) avisa("Seguís con tu borrador. Con Deshacer volvés a lo publicado.", 5000); return }
    const bien = await enFila(async () => { if (!await aparte(YO.bid, g)) return false; Caja.ciego.delete(k); await Caja.quita(k); return true }); if (v !== turno) return; if (bien) { bota(g.subidas || []); avisa("Tu borrador quedó en «Guardados», por si lo querés después.", 5000) } return;
  }
  const sinVer = L => deQuien(L.filter(id => !F[id])), a = sinVer(idas), z = sinVer(lejos);
  if (mal) avisa("No se pudo leer el borrador de este aparato. No se borró: probá cerrar y abrir Studio otra vez.", 7000);
  else if (a) avisa(`La foto de ${a} ya no está guardada. Ponele otra en «Equipo».`, 7000); else if (z) avisa(`No se pudo bajar la foto de ${z}. Tus clientes sí la ven: para verla aquí, cerrá y abrí Studio otra vez.`, 7000);
  else if (!abre.visto) { abre.visto = 1; avisa("Tocá en la página lo que querás cambiar.") }
}
/* deja todo como antes de abrir; no toca B ni guarda nada */
function baja() {
  ab = false; turno++; ronda++; cancelAnimationFrame(pend); pend = 0; sueltaAjuste(); clearTimeout(guardaT); guardaT = 0; ["cel", "compu"].forEach(quitaMarco); if (obrero) { obrero.terminate(); obrero = null; for (const k in espero) delete espero[k] } for (const k in ORIG) delete ORIG[k];
  $("panel").innerHTML = ""; host.hidden = true; host.style.height = host.style.top = ""; vigia.disconnect(); inertes.forEach(n => n.inert = false); inertes = []; document.body.style.overflow = abre.of || "";
}
async function cierra(dePop) {
  if (!ab) return; if (ocupado) { avisa("Se está publicando. Esperá un momento."); if (dePop === true) history.pushState({ stu: 1 }, ""); return } pregunta.cierra?.(); const c = guardaYa(), sin = H.tocado && pendiente(); if (!pendiente()) bota(SUBI); baja();
  if (dePop !== true && history.state && history.state.stu) { const p = new Promise(ok => { const t = setTimeout(ok, 400); addEventListener("popstate", () => { clearTimeout(t); setTimeout(ok, 0) }, { once: true }) }); history.back(); await p }
  document.querySelector('.set[data-s="stu"]')?.focus({ preventScroll: true }); const bien = await c; if (sin) toast(bien ? "Tu borrador queda guardado en este aparato" : "No se pudo guardar tu borrador en el aparato. Sigue aquí mientras no cerrés la app.");
}
/* La sesión se cerró o cambió de cuenta (stop() en app/index.html, ANTES de soltar B y BID): se guarda el borrador de este negocio y se cierra ya, sin preguntar.
   turno cambia siempre: una apertura o una publicación a medias se corta y no sigue con el otro negocio. */
function corta() {
  if (!ab) { turno++; YO = null; dudoso = false; envio = null; return } guardaYa(); const p = pregunta.cierra; baja(); p?.(); ocupado = false; $("app").classList.remove("ocupa"); dudoso = false; envio = null; YO = W = D = N = null; H = []; X = []; F = {};
  if (history.state && history.state.stu) history.back();
}
window.StudioEd = { abre, cierra, corta, get abierto() { return ab } };
})();
