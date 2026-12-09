/* Correo del resumen semanal (cron de los lunes, weekStats): «Ganado esta semana» con la misma regla que valOf de la app (9 dic 2026).
   Una cita marcada «Ya no la voy a cobrar» (nc) suma solo lo que de verdad le pagaron; una cita «Lista» sin pays cuenta completa (como
   siempre); las canceladas y las de otras semanas no suman. Corre el worker.js REAL con el andamio (internet y reloj falsos).
   Uso: node tools/pruebas/worker/resumen_semanal.mjs   (o python3 tools/pruebas/worker/prueba_resumen_semanal.py) */
import { W, S, cr, put, doc, limpio, ok, igual, titulo, fin, ENV0, workerDe } from "./andamio.mjs";

/* El andamio es del asistente y no lista colecciones; el ciclo de correos sí (listDocs de biz, subs y las citas): se agrega aquí, encima
   de su internet falso, sin tocar el andamio. */
const P = "citaly-prueba", BASE = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`, NAME = `projects/${P}/databases/(default)/documents/`;
const base = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url), m = (init.method || "GET").toUpperCase();
  if (m === "GET" && u.startsWith(BASE + "/")) {
    const ruta = u.slice(BASE.length + 1).split("?")[0];
    if (ruta.split("/").length % 2) { // colección
      S.LOG.push({ m, url: u, body: "" });
      const documents = [...S.DB].filter(([p]) => p.startsWith(ruta + "/") && !p.slice(ruta.length + 1).includes("/")).map(([p, fields]) => ({ name: NAME + p, fields }));
      return new Response(JSON.stringify(documents.length ? { documents } : {}), { status: 200, headers: { "content-type": "application/json" } });
    }
  }
  return base(url, init);
};

const LUNES = cr("2026-12-14T09:00:00"); // lunes 9 a. m. de Costa Rica: toca el resumen de la semana del 7 al 13 de diciembre
async function cron(w = W) { S.AHORA = LUNES; S.LOG = []; S.META.mail = []; const p = []; await w.scheduled({ cron: "0 * * * *", scheduledTime: S.AHORA }, ENV0, { waitUntil: (x) => p.push(x) }); await Promise.all(p); }
const ganado = (mail) => { const h = String((mail || {}).html || ""), i = h.indexOf("Ganado esta semana"); if (i < 0) return null; const b = /<b[^>]*>([^<]*)<\/b>/.exec(h.slice(i)); return b ? +b[1].replace(/\D/g, "") : null; };
const atendidas = (mail) => { const h = String((mail || {}).html || ""), i = h.indexOf("Citas atendidas"); if (i < 0) return null; const b = /<b[^>]*>([^<]*)<\/b>/.exec(h.slice(i)); return b ? +b[1].replace(/\D/g, "") : null; };

function datos() {
  limpio();
  put("biz/B1", { name: "Barbería El Legado", slug: "legado", owner: "Carlos Mora", email: "dueno@prueba.com", country: "CR" });
  put("subs/B1", { plan: "mensual", tier: "turbo", status: "active", until: new Date(LUNES + 20 * 864e5), start: LUNES - 40 * 864e5 });
  const c = (id, date, total, st, extra = {}) => put(`biz/B1/jobs/${id}`, { cli: "Cliente " + id, tel: "8800" + id.slice(1).padStart(4, "0"), date, time: "10:00", items: ["Corte"], total, st, ...extra });
  c("J1", "2026-12-07", 10000, "Lista"); // «Lista» sin pays: cuenta completa (como siempre)
  c("J2", "2026-12-08", 7000, "Lista", { nc: 1, ncAt: LUNES - 5 * 864e5, pays: [{ m: "Efectivo", a: 2000, at: 1 }] }); // ya no se cobra: solo los ₡2 000 que pagó
  c("J3", "2026-12-09", 6000, "Lista", { nc: 1, ncAt: LUNES - 4 * 864e5, ncBy: "ayuda@correo-falso.cr", pays: [] }); // ya no se cobra y no pagó nada: ₡0
  c("J4", "2026-12-10", 5000, "Lista", { pays: [{ m: "SINPE", a: 5000, at: 1 }] }); // pagada normal
  c("J5", "2026-12-11", 4000, "Lista", { nc: 0, pays: [] }); // «Volver a cobrarla»: cuenta como en la app (valOf = total)
  c("J6", "2026-12-12", 9000, "Cancelada"); // cancelada: no suma
  c("J7", "2026-12-13", 8000, "Confirmada", { nc: 1 }); // nc en una cita que no está «Lista» no cuenta (como ncOf de la app): ni suma ni resta
  c("J8", "2026-12-03", 50000, "Lista"); // de la semana anterior: no suma
}

titulo("Resumen semanal: «Ganado esta semana» sin lo que ya no se va a cobrar");
datos(); await cron();
const m = S.META.mail.find((x) => /resumen semanal/i.test(x.subject || ""));
ok(!!m, "el lunes a las 9 a. m. sale el correo del resumen semanal");
igual(ganado(m), 10000 + 2000 + 0 + 5000 + 4000, "Ganado = ₡10 000 + ₡2 000 (lo que pagó la marcada) + ₡0 + ₡5 000 + ₡4 000 = ₡21 000");
igual(atendidas(m), 5, "citas atendidas sigue contando las 5 «Lista» de la semana (la marca no cambia eso)");
ok(!/ayuda@correo-falso|8800/.test(String((m || {}).html || "")), "el correo no trae ni quién marcó ni teléfonos de clientes");
ok((doc("biz/B1").mailLog || {}).week === "2026-12-07", "queda anotado que ya salió el de esa semana (no se repite)");

titulo("Control: el worker.js de main (01e55b3 / cdb48ca) contaba lo que ya no se cobra como ganado");
const viejo = await workerDe("cdb48ca");
if (!viejo) console.log("  ⏭️  ese commit no está en este clon: se salta la comparación");
else {
  datos(); await cron(viejo);
  const mv = S.META.mail.find((x) => /resumen semanal/i.test(x.subject || ""));
  igual(ganado(mv), 10000 + 7000 + 6000 + 5000 + 4000, "el de main decía ₡32 000 (sumaba el total de las marcadas): esta prueba lo habría detectado");
}
fin();
