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

console.log("\n" + (mal ? `❌ ${mal} de ${n} revisiones fallaron` : `✅ ${n} revisiones pasaron`));
process.exit(mal ? 1 : 0);
