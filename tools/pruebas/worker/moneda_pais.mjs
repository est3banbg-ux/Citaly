/* Moneda de cada negocio en el worker (11 dic 2026): un negocio de Guatemala ve «Ganado esta semana» y el «Total:» del calendario en
   quetzales (Q); uno de Costa Rica, o uno viejo sin país, sigue igual que antes, en colones. Nunca se convierte nada: solo cambia el símbolo.
   Corre el worker.js REAL con el andamio (internet y reloj falsos).
   Uso: node tools/pruebas/worker/moneda_pais.mjs   (o python3 tools/pruebas/worker/prueba_moneda_pais.py) */
import { W, S, cr, put, limpio, ok, igual, titulo, fin, ENV0, workerDe } from "./andamio.mjs";

/* Igual que resumen_semanal.mjs: el ciclo de correos lista colecciones y el calendario hace un runQuery con filtro por fecha, que el
   andamio no tiene. Se agregan aquí, encima de su internet falso, sin tocar el andamio. */
const P = "citaly-prueba", BASE = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`, NAME = `projects/${P}/databases/(default)/documents/`;
const base = globalThis.fetch, J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });
globalThis.fetch = async (url, init = {}) => {
  const u = String(url), m = (init.method || "GET").toUpperCase();
  if (m === "GET" && u.startsWith(BASE + "/")) {
    const ruta = u.slice(BASE.length + 1).split("?")[0];
    if (ruta.split("/").length % 2) {
      S.LOG.push({ m, url: u, body: "" });
      const documents = [...S.DB].filter(([p]) => p.startsWith(ruta + "/") && !p.slice(ruta.length + 1).includes("/")).map(([p, fields]) => ({ name: NAME + p, fields }));
      return J(documents.length ? { documents } : {});
    }
  }
  const q = /\/(biz\/[\w-]+):runQuery$/.exec(u);
  if (m === "POST" && q) return J([...S.DB].filter(([p]) => p.startsWith(q[1] + "/jobs/") && p.split("/").length === 4).map(([p, fields]) => ({ document: { name: NAME + p, fields } })));
  return base(url, init);
};

const LUNES = cr("2026-12-14T09:00:00");
async function cron(w = W) { S.AHORA = LUNES; S.LOG = []; S.META.mail = []; const p = []; await w.scheduled({ cron: "0 * * * *", scheduledTime: S.AHORA }, ENV0, { waitUntil: (x) => p.push(x) }); await Promise.all(p); }
const celda = (mail, que) => { const h = String((mail || {}).html || ""), i = h.indexOf(que); if (i < 0) return null; const b = /<b[^>]*>([^<]*)<\/b>/.exec(h.slice(i)); return b ? b[1].replace(/[\s\u00a0\u202f]/g, " ") : null; }; // es-CR separa miles con un espacio fino
async function calendario(w = W) { S.AHORA = LUNES; const r = await w.fetch(new Request("https://w.prueba/ics/B1/llave-secreta-123.ics"), ENV0, { waitUntil() {} }); return r.status === 200 ? (await r.text()).replace(/\r?\n /g, "") : "(" + r.status + ")"; }
const total = (txt) => { const x = /Total: (.*?)\\n/.exec(txt.replace(/\\,/g, ",")); return x ? x[1].replace(/[\s\u00a0\u202f]/g, " ") : null; };

function negocio(extra) {
  limpio();
  put("biz/B1", { name: "Detailing Zona 10", slug: "zona10", owner: "Ana López", email: "dueno@prueba.com", ics: "llave-secreta-123", ...extra });
  put("subs/B1", { plan: "mensual", tier: "turbo", status: "active", until: new Date(LUNES + 20 * 864e5), start: LUNES - 40 * 864e5 });
  put("biz/B1/jobs/J1", { cli: "Cliente uno", tel: "55551234", date: "2026-12-08", time: "10:00", items: ["Lavado"], total: 1500, st: "Lista" });
  put("biz/B1/jobs/J2", { cli: "Cliente dos", tel: "55554321", date: "2026-12-15", time: "11:00", items: ["Pulido"], total: 2500, st: "Confirmada" });
}
const casos = [
  ["Guatemala (country GT, sin cur): quetzales", { country: "GT" }, "Q1,500", "Q2,500"],
  ["Guatemala que eligió dólares (cur USD)", { country: "GT", cur: "USD" }, "$1,500", "$2,500"],
  ["Costa Rica: igual que siempre", { country: "CR" }, "₡1 500", "₡2 500"],
  ["Negocio viejo sin país ni moneda: igual que siempre", {}, "₡1 500", "₡2 500"],
];
for (const [t, extra, gan, tot] of casos) {
  titulo(t);
  negocio(extra); await cron();
  const m = S.META.mail.find((x) => /resumen semanal/i.test(x.subject || ""));
  ok(!!m, "sale el correo del resumen semanal");
  igual(celda(m, "Ganado esta semana"), gan, "«Ganado esta semana» = " + gan);
  const txt = await calendario();
  igual(total(txt.split("UID:J2@")[1] || ""), tot, "el calendario dice «Total: " + tot + "» en la cita de 2 500");
}

titulo("Control: con el worker.js de antes, Guatemala salía en colones");
const viejo = await workerDe("e5be97d");
if (!viejo) console.log("  ⏭️  ese commit no está en este clon: se salta la comparación");
else {
  negocio({ country: "GT" }); await cron(viejo);
  const mv = S.META.mail.find((x) => /resumen semanal/i.test(x.subject || ""));
  igual(celda(mv, "Ganado esta semana"), "₡1 500", "el de antes decía ₡1 500 a un negocio de Guatemala: esta prueba lo habría detectado");
  negocio({}); await cron(viejo);
  const mv2 = S.META.mail.find((x) => /resumen semanal/i.test(x.subject || ""));
  negocio({}); await cron();
  const mn = S.META.mail.find((x) => /resumen semanal/i.test(x.subject || ""));
  igual(String((mn || {}).html), String((mv2 || {}).html), "sin país, el correo nuevo es idéntico letra por letra al de antes");
  negocio({}); const a = await calendario(viejo); negocio({}); const b = await calendario();
  igual(b.replace(/DTSTAMP:\w+/g, ""), a.replace(/DTSTAMP:\w+/g, ""), "sin país, el calendario nuevo es idéntico al de antes");
}
fin();
