/* Prueba del Worker (5 dic 2026): POST /prueba/extra = los 7 días más de prueba para quien puso sus servicios y compartió su link.
   Revisa: sesión, negocio, que sea prueba, una sola vez, el plazo (hasta 7 días después de vencida), link compartido, página con
   servicios y del mismo negocio, escritura atómica de subs + est/, y que dos toques a la vez no sumen dos veces.
   Corre el worker.js REAL con internet falso (andamio.mjs). Uso: node tools/pruebas/worker/prueba_extra.mjs */
import { W, S, put, doc, ENV0, limpio, ok, igual, titulo, fin, idToken, otra } from "./andamio.mjs";

const DIA = 864e5, CORREO = "duena@prueba.com";
async function extra(cuerpo, metodo = "POST") {
  const r = await W.fetch(new Request("https://w.prueba/prueba/extra", { method: metodo, headers: { origin: "https://citalyapp.com", "content-type": "application/json" }, body: metodo === "POST" ? (typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo)) : undefined }), ENV0);
  let j = null; try { j = await r.json(); } catch (e) {}
  return { st: r.status, j, cors: r.headers.get("access-control-allow-origin") };
}
/* Sesión de mentira. Por defecto, la de la dueña que se registró sola: su uid ES el id del negocio y no tiene own/ (el registro no lo escribe) */
const tok = (email = CORREO, llave, uid = "negA", verificado = true) => idToken(uid, email, verificado, llave);
function negocio({ until = S.AHORA + 2 * DIA, status = "trial", ext, share = true, servicios = [{ n: "Lavado completo", p: 6000, d: 60 }], pubBiz = "negA", own = false, self = true } = {}) {
  if (own) put("own/" + CORREO, { biz: "negA", rol: "dueño" });
  put("biz/negA", { name: "Lavado Prueba", slug: "lavado-prueba", ...(self ? { self: true } : {}), onb: { cuenta: true, svc: true, share } });
  put("pub/lavado-prueba", { name: "Lavado Prueba", biz: pubBiz, services: servicios });
  const s = { name: "Lavado Prueba", plan: "trial", status, until: new Date(until), total: 0, demo: false };
  if (ext) s.ext = ext;
  put("subs/negA", s);
  put("est/negA", { status, until: new Date(until) });
}
const escrituras = () => S.LOG.filter((l) => l.m !== "GET" && l.url.includes("firestore") && !l.url.endsWith(":runQuery"));

titulo("Sin sesión o con un token falso: no hace nada");
limpio(); negocio();
let r = await extra({});
igual([r.st, r.j && r.j.error], [401, "sesion"], "sin idToken → 401 sesion");
r = await extra({ idToken: await tok(CORREO, otra.privateKey) });
igual([r.st, r.j && r.j.error], [401, "sesion"], "token firmado con otra llave → 401");
r = await extra("{no es json");
igual(r.st, 400, "cuerpo que no es JSON → 400");
ok(!escrituras().length, "no escribió nada");

titulo("Cumple todo: suma 7 días, en una sola escritura");
limpio(); const u0 = S.AHORA + 2 * DIA; negocio({ until: u0 });
r = await extra({ idToken: await tok() });
igual([r.st, r.j.ok, r.j.dias, r.j.until], [200, true, 7, u0 + 7 * DIA], "responde ok con la fecha nueva (fin de prueba + 7 días)");
const s = doc("subs/negA"), e = doc("est/negA");
igual([s.until, s.ext, s.extAt, s.status], [u0 + 7 * DIA, 7, S.AHORA, "trial"], "subs: until nuevo, ext 7, extAt ahora, sigue en prueba");
igual([e.until, e.status, Object.keys(e).sort().join()], [s.until, "trial", "status,until"], "est/ es copia exacta (status y until)");
const cm = S.LOG.filter((l) => l.url.endsWith(":commit"));
ok(cm.length === 1 && JSON.parse(cm[0].body).writes.length === 2, "una sola escritura atómica con subs y est");
ok(JSON.parse(cm[0].body).writes[0].currentDocument && JSON.parse(cm[0].body).writes[0].currentDocument.updateTime, "con la condición de que subs no cambió desde que se leyó");
ok(r.cors === "https://citalyapp.com", "responde con CORS para la app");
r = await extra({ idToken: await tok() });
igual([r.st, r.j.error, doc("subs/negA").until], [409, "ya", u0 + 7 * DIA], "segunda vez → 409 «ya», sin sumar otra vez");

titulo("Vencida: hasta 7 días después se puede; se cuenta desde hoy");
limpio(); negocio({ until: S.AHORA - 3 * DIA });
r = await extra({ idToken: await tok() });
igual([r.st, r.j.until], [200, S.AHORA + 7 * DIA], "vencida hace 3 días → 7 días desde hoy");
limpio(); negocio({ until: S.AHORA - 8 * DIA });
r = await extra({ idToken: await tok() });
igual([r.st, r.j.error], [409, "vencida"], "vencida hace 8 días → 409 «vencida»");
ok(!S.LOG.some((l) => l.url.endsWith(":commit")), "no escribió");

titulo("No cumple: no suma");
for (const [que, o, err, st] of [
  ["no compartió su link", { share: false }, "falta", 409],
  ["su página no tiene servicios", { servicios: [] }, "falta", 409],
  ["la página es de otro negocio", { pubBiz: "otroNegocio" }, "falta", 409],
  ["ya tiene plan pagado", { status: "active" }, "no_prueba", 409],
  ["ya ganó los días antes", { ext: 7 }, "ya", 409],
  ["el negocio lo hizo el admin (sin self)", { self: false }, "no_aplica", 409],
]) {
  limpio(); negocio(o);
  const antes = JSON.stringify(doc("subs/negA"));
  r = await extra({ idToken: await tok() });
  igual([r.st, r.j && r.j.error], [st, err], que + " → " + st + " «" + err + "»");
  ok(JSON.stringify(doc("subs/negA")) === antes && !S.LOG.some((l) => l.url.endsWith(":commit")), que + ": subs queda igual");
}

titulo("Quién puede pedirlos (revisión del 5 dic: el registro no escribe own/)");
for (const [que, prep, t, st, err] of [
  ["la dueña que se registró sola (uid = negocio, sin own/)", () => {}, () => tok(), 200, undefined],
  ["la dueña entró con Facebook y su sesión no trae correo", () => {}, () => tok(undefined), 200, undefined],
  ["alguien del equipo con el correo verificado (own/)", () => put("own/equipo@prueba.com", { biz: "negA", rol: "equipo" }), () => tok("equipo@prueba.com", undefined, "uidEquipo"), 200, undefined],
  ["un correo SIN verificar que en own/ apunta a este negocio", () => put("own/intruso@prueba.com", { biz: "negA", rol: "equipo" }), () => tok("intruso@prueba.com", undefined, "uidIntruso", false), 404, "negocio"],
  ["alguien sin negocio (ni subs con su uid ni own/)", () => {}, () => tok("nadie@prueba.com", undefined, "uidNadie"), 404, "negocio"],
]) {
  limpio(); negocio(); prep();
  r = await extra({ idToken: await t() });
  igual([r.st, r.j && r.j.error], [st, err], que + " → " + st + (err ? " «" + err + "»" : ""));
  ok((doc("subs/negA").ext === 7) === (st === 200), que + ": " + (st === 200 ? "suma los días" : "no suma nada"));
}

titulo("Dos toques a la vez: se suma una sola vez");
limpio(); const u1 = S.AHORA + 1 * DIA; negocio({ until: u1 }); S.META.lat = 8;
const t = await tok();
const [a, b] = await Promise.all([extra({ idToken: t }), extra({ idToken: t })]);
S.META.lat = 0;
const bien = [a, b].filter((x) => x.st === 200).length, otro = [a, b].find((x) => x.st !== 200);
ok(bien === 1, "solo uno de los dos responde ok");
ok(otro && otro.st === 409 && ["ya", "ocupado"].includes(otro.j.error), "el otro responde 409 «ya» u «ocupado»");
igual(doc("subs/negA").until, u1 + 7 * DIA, "subs quedó con 7 días más, no 14");

titulo("Otros métodos");
r = await W.fetch(new Request("https://w.prueba/prueba/extra", { method: "OPTIONS", headers: { origin: "https://citalyapp.com" } }), ENV0);
igual(r.status, 204, "OPTIONS → 204 (CORS)");
r = await W.fetch(new Request("https://w.prueba/prueba/extra", { method: "GET" }), ENV0);
igual(await r.text(), "ok", "GET → «ok» sin hacer nada");

fin();
