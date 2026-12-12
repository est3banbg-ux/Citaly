/* País y moneda de cada negocio (11 dic 2026), sin navegador: saca funciones de app/index.html y r/index.html y las corre en Node con cfg.js.
   Revisa lo que no se puede romper: en Costa Rica (o sin país) todo sale igual que antes, y fuera de CR el número de WhatsApp de Citaly
   y los +506 no reciben el código del país del negocio (la revisión de Opus encontró ese error antes de publicar).
   Uso: node tools/pruebas/app/moneda_pais.mjs   (o python3 tools/pruebas/app/prueba_moneda_pais.py) */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const leer = (f) => fs.readFileSync(path.join(raiz, f), "utf8");
/* Una función por nombre, contando llaves y saltando textos entre comillas (las de aquí no tienen llaves dentro de una expresión regular) */
function funcion(src, nombre) {
  const i = src.indexOf("function " + nombre + "(");
  if (i < 0) throw new Error("no está la función " + nombre);
  let k = src.indexOf("{", i), d = 0, q = null;
  for (; k < src.length; k++) {
    const ch = src[k];
    if (q) { if (ch === "\\") k++; else if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'" || ch === "`") q = ch;
    else if (ch === "{") d++;
    else if (ch === "}" && --d === 0) return src.slice(i, k + 1);
  }
  throw new Error("no cierra la función " + nombre);
}
function pagina(f, nombres, extra) {
  const src = leer(f), ctx = Object.assign({ console }, extra);
  vm.createContext(ctx); vm.runInContext(leer("cfg.js") + ";var C=CITALY;", ctx);
  nombres.forEach((n) => vm.runInContext(funcion(src, n), ctx));
  return ctx;
}
let n = 0, mal = 0;
const ok = (c, que) => { n++; if (c) console.log("  ✅ " + que); else { mal++; console.log("  ❌ " + que); } };
const igual = (a, b, que) => ok(a === b, que + (a === b ? "" : `\n       esperaba ${JSON.stringify(b)}\n       llegó    ${JSON.stringify(a)}`));
const APP = ["crc", "telN", "waNum", "paisDe", "monCRC", "monS", "monN", "monEj", "monAmt"];
const app = (B) => { const c = pagina("app/index.html", APP, { B }); c.C.usarMoneda(B); return c; };

console.log("\nCosta Rica y negocios sin país: igual que antes");
for (const B of [null, {}, { country: "CR" }, { country: "CR", cur: "CRC" }]) {
  const a = app(B), q = JSON.stringify(B);
  ok([0, 1500, 15000, -2500, 1234567, 15000.6].every((v) => a.crc(v) === (v < 0 ? "-" : "") + "₡" + Math.abs(Math.round(v)).toLocaleString("es-CR")), "precios en ₡ como siempre · " + q);
  ok(a.monS() === "₡" && a.monN() === "colones" && a.monEj(15000) === 15000, "etiquetas «(₡)» y precios de ejemplo sin cambio · " + q);
  ok(["88887777", "+506 8888 7777", "50688887777", "12345", ""].every((t) => { const d = String(t).replace(/\D/g, ""), v = d.length === 11 && d.startsWith("506") ? d.slice(3) : d; return a.waNum(t) === (v.length === 8 ? "506" + v : v); }), "WhatsApp a clientes con +506 como siempre · " + q);
  ok(["12.5", "12500", "", "abc"].every((v) => a.monAmt(v) === (+v || 0)), "lo que se escribe se guarda igual que antes · " + q);
}

console.log("\nGuatemala: quetzales y +502");
const g = app({ country: "GT" });
igual(g.crc(1500), "Q1,500", "precio en quetzales");
igual(g.monS() + " " + g.monN(), "Q quetzales", "etiquetas «(Q)»");
igual(g.waNum("5555 1234"), "50255551234", "WhatsApp a un cliente de Guatemala con +502");
igual(g.waNum("+502 5555 1234"), "50255551234", "si ya trae +502, no se repite");
igual(g.monAmt("12.5"), 13, "los montos se guardan enteros (lo mismo que se ve)");
for (const cc of ["GT", "PA", "NI", "HN", "SV", "UY", "BO", "MX", "PE"]) {
  const a = app({ country: cc });
  ok(a.waNum(a.C.wa) === "506" + String(a.C.wa).replace(/\D/g, "").replace(/^506/, "") && a.waNum("+506 8888 1234") === "50688881234", "negocio de " + cc + ": el WhatsApp de Citaly y los +506 no cambian");
}

console.log("\nPrecios de ejemplo de un negocio nuevo");
const C = g.C, precios = [...new Set(Object.values(C.types).flatMap((t) => t.svc.map((x) => x[1])).filter((v) => v > 0))];
for (const cc of ["GT", "PA", "MX", "CO", "PE", "ES"]) {
  const m = C.moneda(cc), vistos = {}; let bien = true;
  for (const p of precios) { const e = C.ejPrecio(p, m); if (!(e >= 1 && Number.isInteger(e)) || (vistos[e] != null && Math.abs(vistos[e] - p) / p > 0.1)) bien = false; vistos[e] = p; }
  ok(bien, cc + ": enteros y sin juntar precios distintos de la plantilla");
}
igual([15000, 18000, 5000, 8000].map((p) => C.ejPrecio(p, C.moneda("GT"))).join(" "), "225 275 76 120", "Guatemala: ₡15 000, ₡18 000, ₡5 000 y ₡8 000 de la plantilla");

console.log("\nPágina de reservas: WhatsApp del cliente");
const rp = (P) => pagina("r/index.html", ["telN", "telC", "paisP", "telOk"], { P });
const r0 = rp({});
ok(["88887777", "+506 8888 7777", "50688887777", "50255551234", ""].every((v) => r0.telC(v) === r0.telN(v)), "Costa Rica: se guarda igual que antes");
const rg = rp({ country: "GT" });
igual(rg.telC("+502 5555 1234") + " " + rg.telC("5555 1234"), "55551234 55551234", "Guatemala: con o sin +502 es el mismo cliente (y el mismo cupo)");
ok(rg.telOk("5555 1234") && rg.telOk("+502 5555 1234") && !rg.telOk("5555 123"), "Guatemala: acepta 8 dígitos, con o sin +502");


/* ---- 11 dic, noche: negocios de antes que no tenían el país en su página (AUTOSCAR, de Guatemala, salía en ₡) ---- */
console.log("\nPaís sacado del WhatsApp del negocio (negocios de antes)");
const K = g.C, mon = (o) => K.monedaDe(o).c;
const AUTOSCAR = { type: "taller", wa: "50255550123", services: [{ n: "Diagnóstico", p: 15000 }, { n: "Cambio de aceite", p: 25000 }, { n: "Revisión de frenos", p: 20000 }, { n: "Enderezado", p: 1000 }, { n: "Pintura de pieza", p: 600 }, { n: "Pintura general", p: 8000 }], veh: [{ n: "Sedán o hatchback", x: 0 }, { n: "SUV", x: 5000 }, { n: "Pick-up o 4x4", x: 8000 }] };
igual(K.paisNeg(AUTOSCAR) + " " + K.dinero(600, K.monedaDe(AUTOSCAR)), "GT Q600", "página de AUTOSCAR (WhatsApp 502…, sin país): «Q600», no «₡600»");
for (const [w, cc, c] of [["50761234567", "PA", "USD"], ["50312345678", "SV", "USD"], ["50412345678", "HN", "HNL"], ["50512345678", "NI", "NIO"], ["525512345678", "MX", "MXN"], ["5215512345678", "MX", "MXN"], ["573001234567", "CO", "COP"], ["5491112345678", "AR", "ARS"], ["51912345678", "PE", "PEN"], ["34612345678", "ES", "EUR"]])
  igual(K.paisNeg({ wa: w }) + " " + mon({ wa: w }), cc + " " + c, "WhatsApp " + w + " → " + cc);
for (const w of ["88887777", "8888 7777", "50688887777", "+506 8888 7777", "15551234567", "18095551234", "5025555012", "502555501234", "", null])
  igual(K.paisNeg({ wa: w }) + " " + mon({ wa: w }), "CR CRC", "Costa Rica igual que antes · WhatsApp " + JSON.stringify(w));
igual(K.paisNeg({ country: "CR", wa: "50255550123" }), "GT", "con Costa Rica puesta pero sin moneda escogida (registro de antes) manda el WhatsApp");
igual(K.paisNeg({ country: "CR", cur: "CRC", wa: "50255550123" }) + " " + mon({ country: "CR", cur: "CRC", wa: "50255550123" }), "CR CRC", "si el dueño escogió Costa Rica y colones, se respeta");
igual(K.paisNeg({ country: "CR", cur: "USD", wa: "50255550123" }) + " " + mon({ country: "CR", cur: "USD", wa: "50255550123" }), "CR USD", "Costa Rica cobrando en dólares, también");
igual(K.paisNeg({ country: "PA", wa: "50255550123" }), "PA", "el país que eligió el dueño gana al WhatsApp");
igual(K.paisNeg({ country: "GT", wa: "88887777" }), "GT", "Guatemala elegida con un WhatsApp sin código sigue en Guatemala");
igual(K.paisNeg({ country: "XX", wa: "88887777" }) + K.paisNeg(null) + K.paisNeg({}), "CRCRCR", "sin nada o con un país raro: Costa Rica");
igual(K.paisNeg({ cur: "GTQ", wa: "50255550123" }), "GT", "sin país pero con moneda: manda el WhatsApp (la moneda sola no dice el país)");
igual(K.paisNeg({ country: "CR", cur: "XYZ", wa: "50255550123" }), "GT", "Costa Rica con una moneda que no existe no cuenta como escogida");
igual([K.tzDe({ wa: "50255550123" }), K.tzDe({ wa: "50761234567" }), K.tzDe({}), String(K.tzDe({ country: "US" }))].join(" "), "America/Guatemala America/Panama America/Costa_Rica null", "hora de cada país para «Abierto ahora» (EE. UU.: la del teléfono)");
ok(Object.keys(K.paisMoneda).every((cc) => cc === "US" || (K.tzPais[cc] && new Intl.DateTimeFormat("en-US", { timeZone: K.tzPais[cc] }).format(new Date()))), "cada país con moneda tiene una zona horaria que el navegador entiende");

console.log("\nApp de AUTOSCAR: se ve en quetzales sin que el dueño toque nada");
const SHELL = ["crc", "telN", "waNum", "paisDe", "monCRC", "monS", "monN", "monEj", "monAmt", "paisFix", "ejCol", "ejColSave"];
const appB = (B) => { const src = leer("app/index.html"), c = pagina("app/index.html", SHELL, { B, saveBiz: (p, quiet) => { c.guardado = p; c.callado = quiet; return Promise.resolve(); } }); vm.runInContext(src.match(/var EJ_VEH=[^;]*;/)[0] + "var PAIS0=null;", c); c.paisFix(); c.C.usarMoneda(c.B); return c; };
const au = appB(JSON.parse(JSON.stringify(AUTOSCAR)));
igual(au.B.country + " " + au.crc(15000) + " " + au.waNum("5555 1234"), "GT Q15,000 50255551234", "país Guatemala en memoria, precios en Q y clientes con +502");
const cr = appB({ type: "taller", wa: "88887777", services: AUTOSCAR.services, veh: AUTOSCAR.veh });
igual(String(cr.B.country) + " " + cr.crc(15000) + " " + cr.ejCol(), "undefined ₡" + (15000).toLocaleString("es-CR") + " null", "un taller de Costa Rica: nada cambia y no se le ofrece nada");
const E = au.ejCol();
igual(E.sv.map((x) => x.n + " " + x.a + "→" + x.b).join(" · "), "Diagnóstico 15000→225 · Cambio de aceite 25000→380 · Revisión de frenos 20000→305", "AUTOSCAR: se le ofrece pasar solo los 3 precios de ejemplo");
igual(E.vh.map((x) => x.n + " " + x.a + "→" + x.b).join(" · "), "SUV 5000→76 · Pick-up o 4x4 8000→120", "y los extras de vehículo de fábrica");
await au.ejColSave(E);
igual(au.guardado.services.map((s) => s.p).join(" ") + " | " + au.guardado.veh.map((v) => v.x).join(" "), "225 380 305 1000 600 8000 | 0 76 120", "al tocar el botón: Enderezado, Pintura de pieza y Pintura general quedan como los puso el dueño");
igual(JSON.stringify(au.B.services[0]), JSON.stringify(AUTOSCAR.services[0]), "no cambia nada sin guardar (trabaja sobre una copia)");
ok(au.callado === true, "pasar los precios no cuenta como «configuraste tus servicios» (sin confeti ni «¡Tu negocio está listo!»)");
igual(JSON.stringify(au.PAIS0), '""', "AUTOSCAR no tenía país guardado: el aviso lo guarda solo y «Mi negocio» lo conserva");
const crgt = appB({ type: "taller", country: "CR", wa: "50255550123" });
igual(crgt.B.country + " " + JSON.stringify(crgt.PAIS0), 'GT "CR"', "tenía Costa Rica guardado y WhatsApp 502: se ve en Q pero se le pregunta antes de guardar");
const gt = appB({ type: "taller", country: "GT", wa: "50255550123" });
igual(JSON.stringify(gt.PAIS0), "null", "Guatemala ya guardada: nada que adivinar");
/* El aviso de la app: lo guarda solo si no había país; si había Costa Rica, pregunta */
const aviso = (B) => {
  const els = {}, c = appB(B), $ = (id) => els[id] || (els[id] = { id, classList: { contains: () => false }, onclick: null, disabled: false });
  Object.assign(c, { $, ROL: "dueño", esc: (x) => String(x), flag: () => "", sheet: (h, f) => { c.hoja = h; if (f) f(); }, closeSheet: () => {}, toast: (t) => { c.aviso = t; }, render: () => {}, errEs: String, openSet: () => {}, setTimeout: () => {},
    saveBiz: (p, quiet) => { c.guardado = p; c.callado = quiet; Object.keys(p).forEach((k) => { c.B[k] = p[k]; }); return Promise.resolve(); } }); // como el de verdad: lo guardado queda en B
  ["monAviso", "paisPreg", "ejColTxt", "ejColBind", "ejColSheet"].forEach((n) => vm.runInContext(funcion(leer("app/index.html"), n), c));
  c.mostro = c.monAviso(); c.els = els; return c;
};
const a1 = aviso(JSON.parse(JSON.stringify(AUTOSCAR)));
igual(a1.mostro + " " + JSON.stringify(a1.guardado && { cur: a1.guardado.cur, country: a1.guardado.country }), 'true {"cur":"GTQ","country":"GT"}', "AUTOSCAR al abrir la app: guarda Guatemala y quetzales y muestra el aviso con «Pasarlos a quetzales»");
ok(/Pasarlos a quetzales/.test(a1.hoja) && /Q225/.test(a1.hoja), "el aviso lista Diagnóstico ₡15 000 → Q225");
const a2 = aviso({ type: "taller", country: "CR", wa: "50255550123", services: [{ n: "Lavado", p: 5000 }] });
ok(a2.mostro === true && a2.guardado === undefined && /¿Tu negocio está en Guatemala\?/.test(a2.hoja), "Costa Rica guardada con WhatsApp 502: pregunta y no guarda nada todavía");
a2.els.ppN.onclick.call(a2.els.ppN); await new Promise((r) => setImmediate(r));
igual(JSON.stringify(a2.guardado) + " " + a2.C.mon.c, '{"country":"CR","cur":"CRC"} CRC', "«No, en Costa Rica»: guarda Costa Rica y colones y vuelve a ₡");
igual(a2.C.paisNeg(a2.B), "CR", "y desde ahí ya no se adivina por el WhatsApp");
const a3 = aviso({ type: "taller", country: "CR", wa: "50255550123", services: [{ n: "Lavado", p: 5000 }] });
a3.els.ppS.onclick.call(a3.els.ppS); await new Promise((r) => setImmediate(r));
igual(JSON.stringify(a3.guardado), '{"cur":"GTQ","country":"GT"}', "«Sí, en Guatemala»: guarda Guatemala y quetzales");
const a4 = aviso({ type: "taller", wa: "88887777", services: [{ n: "Lavado", p: 5000 }] });
ok(a4.mostro === false && a4.guardado === undefined, "Costa Rica de siempre: ningún aviso ni nada guardado");
const sl = appB({ type: "salon", country: "GT", services: [{ n: "Corte", p: 10000 }, { n: "Tinte", p: 25000 }, { n: "Cejas", p: 15000 }, { n: "Uñas", p: 150 }] });
igual(sl.ejCol().sv.map((x) => x.n).join(" "), "Corte Tinte Cejas", "en quetzales también los de ejemplo a los que solo les cambió el nombre (Q10 000 por un corte no es un precio)");
const co = appB({ type: "salon", country: "CO", services: [{ n: "Corte", p: 10000 }, { n: "Tinte", p: 25000 }, { n: "Uñas", p: 15000 }] });
igual(co.ejCol().sv.map((x) => x.n).join(" "), "Tinte", "en pesos colombianos solo los de nombre y precio iguales a la plantilla (25 000 pesos puede ser de verdad)");
const nuevo = appB({ type: "taller", country: "GT", cur: "GTQ", services: [{ n: "Diagnóstico", p: 225 }], veh: [{ n: "SUV", x: 76 }] });
igual(nuevo.ejCol(), null, "un negocio de Guatemala registrado con quetzales: nada que pasar");

console.log("\nLo que publica la app en la página (pub) y cómo lo lee la página");
const PUB = ["pubOf"], pubStub = { BID: "b1", tier: () => "nitro", lim: () => 12, pubWeb: (w) => w || {}, lanesPub: () => 1, prosOn: () => [], proLim: () => 10, can: () => true, waPub: () => false, pxOk: () => false };
const pubDe = (B) => { const c = pagina("app/index.html", PUB, Object.assign({ B }, pubStub)); return c.pubOf(B); };
for (const b of [{ wa: "88887777" }, { country: "CR", wa: "88887777" }, { country: "CR", cur: "USD", wa: "88887777" }, { wa: "50255550123" }, { country: "CR", wa: "50255550123" }, { country: "CR", cur: "CRC", wa: "50255550123" }, { country: "GT", cur: "GTQ", wa: "50255550123" }, { country: "GT", cur: "USD", wa: "50255550123" }, { country: "PA", wa: "50761234567" }]) {
  const p = pubDe(b), q = JSON.stringify(b);
  igual(K.paisNeg(p) + " " + mon(p), K.paisNeg(b) + " " + mon(b), "la página ve el mismo país y moneda que el dueño · " + q);
}
const p0 = pubDe({ wa: "88887777" }), p1 = pubDe({ country: "CR", cur: "CRC", wa: "50255550123" });
ok(!("country" in p0) && !("cur" in p0), "Costa Rica de siempre: la página no recibe campos nuevos");
igual((p1.country || "") + " " + (p1.cur || ""), "CR CRC", "Costa Rica con WhatsApp de otro país: se publica explícito para que la página no lo adivine mal");

console.log("\nPágina de reservas y web: país y hora del negocio");
const rau = rp({ wa: "50255550123" });
igual(rau.paisP() && rau.paisP()[0], "GT", "reservas de AUTOSCAR: el teléfono del cliente se toma de Guatemala");
igual(rau.telC("+502 5555 1234") + " " + rau.telOk("5555 1234"), "55551234 true", "y acepta números de 8 dígitos con o sin +502");
igual(rp({ wa: "88887777" }).paisP(), null, "Costa Rica: igual que antes");
for (const f of ["r/index.html", "w/index.html"]) {
  const zona = (P) => { const c = pagina(f, ["crNow"], { P }); const t = c.crNow(); return t.d >= 0 && t.d < 7 && t.m >= 0 && t.m < 1440; };
  ok(zona({ wa: "50255550123" }) && zona({}) && zona({ country: "US" }) && zona(null), f + ": «Abierto ahora» con la hora del país del negocio (y sin romperse)");
}

console.log("\n" + (mal ? `❌ ${mal} de ${n} revisiones fallaron` : `✅ ${n} revisiones pasaron`));
process.exit(mal ? 1 : 0);
