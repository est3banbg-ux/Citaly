/* Prueba del Worker (5 dic 2026): pago de Polar con el plan anual y la promo de Arranque de un solo mes.
   - Promo nueva: quien nunca ha pagado tiene ₡500 SOLO el primer mes; queda anotado promoMeses = 1.
   - Quien ya venía pagando con la promo vieja (meses pagados y sin promoMeses) la termina igual: 3 meses (promoMeses = 3).
   - Anual: por el nombre («… Anual») o por recurring_interval «year». Suma 12 meses, precio del año, ciclo «anual», sin promo.
   - Pagar otro plan que no es Arranque deja leftPromo (como el admin). Pagos en colones con el tipo de cambio de TC (450).
   Corre el worker.js REAL con internet falso (andamio.mjs). Uso: node tools/pruebas/worker/polar_anual.mjs */
import { W, S, put, doc, ENV0, limpio, ok, igual, titulo, fin } from "./andamio.mjs";

const SECRETO = "secreto-de-prueba", ENV = { ...ENV0, POLAR_WEBHOOK_SECRET: SECRETO };
let NO = 0;
async function pago(ref, producto, o = {}) {
  const oid = "o" + ++NO;
  const data = { id: oid, product: { name: producto, ...(o.product || {}) }, customer: { email: "duena@prueba.test" }, amount: o.cents ?? 1100, metadata: { reference_id: ref } };
  if (o.subscription) data.subscription = o.subscription;
  if (o.razon) data.billing_reason = o.razon;
  if (o.moneda) data.currency = o.moneda;
  const body = JSON.stringify({ type: "order.paid", data });
  const id = "msg_" + oid, ts = String(Math.floor(Date.now() / 1000));
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRETO), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = Buffer.from(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`${id}.${ts}.${body}`))).toString("base64");
  const r = await W.fetch(new Request("https://w.prueba/", { method: "POST", headers: { "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": "v1," + mac, "content-type": "application/json" }, body }), ENV);
  return { t: await r.text(), oid };
}
const DIA = 864e5;
const masMeses = (ms, n) => { const d = new Date(ms), dia = d.getDate(); d.setMonth(d.getMonth() + n); if (d.getDate() !== dia) d.setDate(0); return d.getTime(); }; // igual que el Worker y el admin (31 ene + 1 mes = 28 feb)
const prueba = (bid, finMs) => { put("subs/" + bid, { name: "Lavado Prueba", plan: "trial", status: "trial", until: new Date(finMs), total: 0, demo: false }); put("est/" + bid, { status: "trial", until: new Date(finMs) }); };

titulo("Promo nueva: ₡500 solo el primer mes");
limpio();
let fin1 = S.AHORA + 3 * DIA; prueba("negA", fin1);
let r = await pago("negA", "Citaly Arranque", { cents: 100 });
let s = doc("subs/negA");
ok(r.t === "plan activado", "responde «plan activado»");
igual([s.price, s.months, s.promoMeses, s.ciclo, s.tier, s.status], [500, 1, 1, "mensual", "arranque", "active"], "primer pago de Arranque: ₡500, mes 1, promoMeses 1, ciclo mensual");
ok(s.until === masMeses(fin1, 1), "el mes se suma desde el fin de la prueba");
ok(s.leftPromo === undefined, "Arranque no marca leftPromo");
r = await pago("negA", "Citaly Arranque"); s = doc("subs/negA");
igual([s.price, s.months, s.promoMeses], [4900, 2, 1], "segundo pago: ya a precio completo (₡4.900) y promoMeses sigue en 1");

titulo("Promo vieja: quien ya venía pagando la termina (3 meses)");
limpio();
let u0 = S.AHORA + 10 * DIA;
put("subs/negV", { name: "Detailing Viejo", plan: "mensual", tier: "arranque", status: "active", until: new Date(u0), months: 1, price: 500, demo: false });
r = await pago("negV", "Citaly Arranque", { cents: 100 }); s = doc("subs/negV");
igual([s.price, s.months, s.promoMeses], [500, 2, 3], "con 1 mes pagado y sin promoMeses: sigue a ₡500 y queda promoMeses 3");
r = await pago("negV", "Citaly Arranque", { cents: 100 }); s = doc("subs/negV");
igual([s.price, s.months], [500, 3], "tercer mes: todavía ₡500");
r = await pago("negV", "Citaly Arranque", { cents: 900 }); s = doc("subs/negV");
igual([s.price, s.months], [4900, 4], "cuarto mes: ₡4.900");
limpio();
put("subs/negW", { name: "Ya terminó", plan: "mensual", tier: "arranque", status: "active", until: new Date(u0), months: 3, price: 500, demo: false });
r = await pago("negW", "Citaly Arranque"); s = doc("subs/negW");
igual([s.price, s.months, s.promoMeses], [4900, 4, 3], "con 3 meses ya pagados (sin promoMeses): precio completo");

titulo("La promo la decide lo que Polar cobró de verdad");
limpio(); prueba("negQ", S.AHORA + 2 * DIA);
r = await pago("negQ", "Citaly Arranque", { cents: 1100 }); s = doc("subs/negQ");
igual([s.price, s.months, s.promoMeses], [4900, 1, 1], "primer pago sin el descuento (US$11): ₡4.900, y la promo ya no le queda (promoMeses 1)");
limpio(); prueba("negR", S.AHORA + 2 * DIA);
await pago("negR", "Citaly Arranque", { cents: 100 });
r = await pago("negR", "Citaly Arranque", { cents: 100 }); s = doc("subs/negR");
igual([s.price, s.months], [500, 2], "si Polar todavía cobra US$1 el 2.º mes (descuento viejo de 3 meses), se anota ₡500 y no ₡4.900");
limpio(); prueba("negG", S.AHORA + 2 * DIA);
r = await pago("negG", "Citaly Arranque", { cents: 0 }); s = doc("subs/negG");
igual([s.price, s.months, s.promoMeses], [500, 1, 1], "cupón del 100 % (US$0): decide la regla (primer mes = promo)");
limpio(); prueba("negK", S.AHORA + 2 * DIA);
await pago("negK", "Citaly Arranque", { cents: 100 });
r = await pago("negK", "Citaly Arranque", { cents: 100, moneda: "eur" }); s = doc("subs/negK");
igual([s.price, s.months], [4900, 2], "si Polar cobrara en otra moneda, el monto no se compara: decide la regla (2.º mes = ₡4.900)");

titulo("Cambio de plan a media mensualidad (billing_reason subscription_update)");
limpio();
const fa = S.AHORA + 10 * DIA, pe = S.AHORA + 365 * DIA;
put("subs/negU", { name: "Sube al anual", plan: "mensual", tier: "arranque", status: "active", until: new Date(fa), months: 2, price: 4900, promoMeses: 1, demo: false });
r = await pago("negU", "Citaly Turbo Anual", { cents: 21000, razon: "subscription_update", subscription: { recurring_interval: "year", current_period_end: new Date(pe).toISOString() } }); s = doc("subs/negU");
igual([s.tier, s.ciclo, s.price, s.months, s.leftPromo, s.until], ["turbo", "anual", 99000, 2, true, pe], "de Arranque mensual a Turbo anual: plan, ciclo y precio nuevos, vence cuando dice Polar y NO suma meses");
ok(doc("est/negU").until === pe && doc("est/negU").status === "active", "est/ con el vencimiento de Polar");
ok(/cambio de plan/.test(doc("payments/polar_o" + NO).what), "el pago dice «cambio de plan»");
limpio();
const fy = S.AHORA + 300 * DIA;
put("subs/negD", { name: "Baja a mensual", plan: "mensual", ciclo: "anual", tier: "turbo", status: "active", until: new Date(fy), months: 12, price: 99000, leftPromo: true, demo: false });
r = await pago("negD", "Citaly Turbo", { cents: 0, razon: "subscription_update", subscription: { recurring_interval: "month", current_period_end: new Date(fy).toISOString() } }); s = doc("subs/negD");
igual([s.ciclo, s.price, s.months, s.until], ["mensual", 9900, 12, fy], "orden de US$0 por cambio de plan: no suma un mes ni cuenta un mes más");
limpio();
put("subs/negE", { name: "Sin fecha", plan: "mensual", tier: "arranque", status: "active", until: new Date(fa), months: 3, price: 4900, promoMeses: 1, demo: false });
r = await pago("negE", "Citaly Turbo", { cents: 2200, razon: "subscription_update" }); s = doc("subs/negE");
igual([s.tier, s.months, s.until], ["turbo", 4, masMeses(fa, 1)], "cambio de plan sin current_period_end: como un pago normal (suma el mes)");
limpio();
const f60 = S.AHORA + 60 * DIA, f20 = S.AHORA + 20 * DIA;
put("subs/negL", { name: "Tenía de más", plan: "mensual", tier: "arranque", status: "active", until: new Date(f60), months: 2, price: 4900, promoMeses: 1, demo: false });
r = await pago("negL", "Citaly Turbo", { cents: 900, razon: "subscription_update", subscription: { recurring_interval: "month", current_period_end: new Date(f20).toISOString() } }); s = doc("subs/negL");
igual([s.tier, s.price, s.months, s.until], ["turbo", 9900, 2, f60], "con más días en Citaly (+60) que en Polar (+20): el cambio de plan no le quita los 40 días");
limpio();
const f300 = S.AHORA + 300 * DIA, f25 = S.AHORA + 25 * DIA;
put("subs/negM", { name: "Anual a mensual", plan: "mensual", ciclo: "anual", tier: "turbo", status: "active", until: new Date(f300), months: 12, price: 99000, leftPromo: true, demo: false });
r = await pago("negM", "Citaly Turbo", { cents: 0, razon: "subscription_update", subscription: { recurring_interval: "month", current_period_end: new Date(f25).toISOString() } }); s = doc("subs/negM");
igual([s.ciclo, s.price, s.until], ["mensual", 9900, f25], "de anual a mensual manda Polar (acredita lo no usado y lo gasta en renovaciones de US$0)");
r = await pago("negM", "Citaly Turbo", { cents: 0, razon: "subscription_cycle" }); s = doc("subs/negM");
igual([s.months, s.until], [13, masMeses(f25, 1)], "y cada renovación de US$0 con el crédito suma su mes");

titulo("Fin de mes: 31 de enero + 1 mes = último día de febrero (como el admin)");
limpio();
const ene = new Date(new Date(S.AHORA).getFullYear() + 1, 0, 31, 12).getTime();
put("subs/negF", { name: "Fin de mes", plan: "mensual", tier: "turbo", status: "active", until: new Date(ene), months: 2, price: 9900, leftPromo: true, demo: false });
await pago("negF", "Citaly Turbo", { cents: 2200 }); s = doc("subs/negF");
const fe = new Date(s.until);
igual([fe.getMonth(), fe.getDate() >= 28 && fe.getDate() <= 29], [1, true], "queda en febrero (28 o 29), no en marzo");

titulo("Otro plan: leftPromo, sin promoMeses");
limpio(); prueba("negT", S.AHORA + 2 * DIA);
r = await pago("negT", "Citaly Turbo", { cents: 2200 }); s = doc("subs/negT");
igual([s.price, s.tier, s.leftPromo, s.promoMeses, s.ciclo], [9900, "turbo", true, undefined, "mensual"], "Turbo mensual: ₡9.900, leftPromo, sin promoMeses");
r = await pago("negT", "Citaly Arranque", { cents: 1100 }); s = doc("subs/negT");
igual([s.price, s.tier], [4900, "arranque"], "si después baja a Arranque, ya no tiene promo");

titulo("Plan anual");
limpio(); let fin2 = S.AHORA + 1 * DIA; prueba("negY", fin2);
r = await pago("negY", "Citaly Turbo Anual", { cents: 22000 }); s = doc("subs/negY");
igual([s.price, s.months, s.ciclo, s.tier, s.status, s.plan], [99000, 12, "anual", "turbo", "active", "mensual"], "«Citaly Turbo Anual»: ₡99.000, 12 meses, ciclo anual (plan sigue «mensual» para tier())");
ok(s.until === masMeses(fin2, 12), "suma 12 meses desde el fin de la prueba");
ok(doc("est/negY").until === s.until && doc("est/negY").status === "active", "est/ igual a subs");
const py = doc("payments/polar_o" + NO);
igual([py.type, py.usd, py.amt], ["anual", 220, 99000], "el pago queda como «anual», en dólares y en colones con TC 450");
r = await pago("negY", "Citaly Turbo", { cents: 2200 }); s = doc("subs/negY");
igual([s.ciclo, s.months, s.price], ["mensual", 13, 9900], "un pago mensual después del anual vuelve a ciclo «mensual»");

limpio(); prueba("negN", S.AHORA + 1 * DIA);
r = await pago("negN", "Citaly Nitro", { cents: 45000, subscription: { recurring_interval: "year" } }); s = doc("subs/negN");
igual([s.price, s.months, s.ciclo, s.tier], [199000, 12, "anual", "nitro"], "Nitro con recurring_interval «year» (sin «anual» en el nombre): cuenta como anual");
limpio(); prueba("negP", S.AHORA + 1 * DIA);
r = await pago("negP", "Citaly Nitro", { cents: 4500, product: { recurring_interval: "month" } }); s = doc("subs/negP");
igual([s.price, s.months, s.ciclo], [19900, 1, "mensual"], "Nitro con recurring_interval «month»: mensual");

limpio(); prueba("negZ", S.AHORA + 1 * DIA);
r = await pago("negZ", "Citaly Arranque Anual", { cents: 11000 }); s = doc("subs/negZ");
igual([s.price, s.months, s.ciclo, s.promoMeses, s.leftPromo], [49000, 12, "anual", undefined, undefined], "Arranque anual: ₡49.000, sin promo ni promoMeses");

titulo("Tipo de cambio del reporte");
limpio(); prueba("negC", S.AHORA + 1 * DIA);
await pago("negC", "Citaly Arranque", { cents: 1100 });
igual(doc("payments/polar_o" + NO).amt, 4950, "US$11 quedan como ₡4.950 en el reporte (TC 450)");

fin();
