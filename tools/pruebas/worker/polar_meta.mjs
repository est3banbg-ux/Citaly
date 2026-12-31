/* Worker real, cliente ficticio e internet de andamio.mjs. No usa una cuenta de Meta ni de Polar. */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test, beforeEach, after } from "node:test";
import { W, S, put, doc, ENV0, limpio, tok } from "./andamio.mjs";

const ENV = { ...ENV0, POLAR_WEBHOOK_SECRET: "secreto-de-prueba", META_CAPI_TOKEN: "token-de-prueba" };
const UID = "duenoFicticioA", EMAIL = "clientea@example.test", SUB = "subs/" + UID, PAGO = "payments/polar_";
const UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36";
const antes = globalThis.fetch; // Firestore y Google falsos
const graph = [];
let falla, pausaGraph, fallaConsulta, entrega = 0;
const busquedas = [];
// El andamio común solo consulta por nombre. Aquí el cron necesita consultar fechas de vencimiento.
async function vencidos(url, consulta) {
  const { field, op, value } = consulta.where.fieldFilter;
  const col = consulta.from[0].collectionId;
  assert.equal(op, "LESS_THAN_OR_EQUAL");
  const campo = field.fieldPath, limite = Number(value.integerValue);
  const rutas = [...S.DB.keys()].filter(p => p.split("/").length === 2 && p.startsWith(col + "/") && doc(p)[campo] <= limite)
    .sort((a, b) => doc(a)[campo] - doc(b)[campo]).slice(0, consulta.limit);
  const base = url.replace(/:runQuery$/, "/");
  const resultados = await Promise.all(rutas.map(async p => ({ document: await (await antes(base + p)).json() })));
  return Response.json(resultados.length ? resultados : [{ readTime: new Date(S.AHORA).toISOString() }]);
}
globalThis.fetch = async (url, opciones) => {
  const destino = new URL(url.url || url);
  if (destino.hostname === "firestore.googleapis.com" && destino.pathname.endsWith(":runQuery")) {
    const q = JSON.parse(opciones.body).structuredQuery;
    if (["payments", "metaCheckout"].includes(q.from[0].collectionId)) return vencidos(destino.href, q);
    if (q.from[0].collectionId === "subs") {
      busquedas.push(q);
      if (fallaConsulta) return Response.json({ error: { code: 503 } }, { status: 503 });
      const { field, op, value } = q.where.fieldFilter;
      assert.equal(op, "EQUAL");
      assert.equal(field.fieldPath, "email");
      assert.equal(q.limit, 2);
      const base = destino.href.replace(/:runQuery$/, "/");
      const rutas = [...S.DB.keys()].filter(p => /^subs\/[^/]+$/.test(p) && doc(p).email === value.stringValue).slice(0, q.limit);
      const res = await Promise.all(rutas.map(async p => ({ document: await (await antes(base + p)).json() })));
      return Response.json(res.length ? res : [{ readTime: new Date(S.AHORA).toISOString() }]);
    }
  }
  if (destino.hostname !== "graph.facebook.com") return antes(url, opciones);
  const req = new Request(url, opciones);
  graph.push({ url: req.url, method: req.method, redirect:req.redirect, body: await req.json(),
    credencialCorrecta:req.headers.get("authorization")==="Bearer "+ENV.META_CAPI_TOKEN });
  if (pausaGraph) await pausaGraph();
  return falla ? Response.json({ error: { code:2, error_subcode:123, message: "error privado de prueba" } }, { status: 500 })
    : Response.json({ events_received: 1, messages: [] });
};
after(() => { globalThis.fetch = antes; });
beforeEach(() => {
  limpio();
  graph.length = 0;
  busquedas.length = 0;
  fallaConsulta = false;
  falla = false;
  pausaGraph = null;
  S.AHORA = Date.parse("2027-01-04T18:00:00Z");
  const until = new Date(S.AHORA + 2 * 864e5);
  put("biz/" + UID, { name: "Negocio de prueba A", src: "pa-codex", country: "PA", email: EMAIL });
  put("biz/" + UID + "/jobs/cita", { cli: "Visitante de prueba", items: ["Servicio ficticio"] });
  put(SUB, { name: "Negocio de prueba A", email: EMAIL, plan: "trial", status: "trial", demo: false, until });
  put("est/" + UID, { status: "trial", until });
});

async function cron() {
  const cola = [];
  const env = { ...ENV, RESEND_KEY: "", WA_CRON: "*/10 * * * *" };
  await W.scheduled({ cron: "0 * * * *" }, env, { waitUntil(tarea) { cola.push(tarea); } });
  for (const tarea of cola) await tarea;
}

async function enviar(ruta, payload, headers, env) {
  const tareas = [];
  const req = new Request("https://w.prueba" + ruta, { method: "POST", body: payload, headers: { "content-type": "application/json", ...headers } });
  const respuesta = await W.fetch(req, env, { waitUntil(tarea) { tareas.push(tarea); } });
  for (const tarea of tareas) await tarea;
  return respuesta;
}
const cookies = () => ({ fbp: "fb.1." + S.AHORA + ".12345", fbc: "fb.1." + S.AHORA + ".abc_123" });
async function checkout(env = ENV, datos = {}, headers = {}) {
  const payload = { idToken: await tok(UID, EMAIL), ...(datos.off ? {} : cookies()), ...datos };
  return enviar("/meta/checkout", JSON.stringify(payload), { origin: "https://citalyapp.com", "user-agent": UA, ...headers }, env);
}
function polar(id, cambios = {}, { tipo = "order.paid", env = ENV, firma = true } = {}) {
  const data = { id, customer: { email: EMAIL }, metadata: { reference_id: UID }, product: { name: "Citaly Turbo" },
    subscription_id: "sub-001", billing_reason: "subscription_create", currency: "usd", net_amount: 2200,
    tax_amount: 159, total_amount: 2359, refunded_amount: 0, refunded_tax_amount: 0, ...cambios };
  const body = JSON.stringify({ type: tipo, timestamp: new Date(S.AHORA).toISOString(), data });
  const msg = "msg_" + ++entrega, ts = String(Math.floor(S.AHORA / 1000));
  const mac = createHmac("sha256", ENV.POLAR_WEBHOOK_SECRET).update([msg, ts, body].join(".")).digest("base64");
  return enviar("/", body, { "webhook-id": msg, "webhook-timestamp": ts, "webhook-signature": "v1," + (firma ? mac : "incorrecta") }, env);
}
// El lector genérico del andamio solo decodifica integerValue para los números.
function importe(id, campo) {
  const v = S.DB.get(PAGO + id)?.[campo];
  return v?.doubleValue ?? Number(v?.integerValue);
}
function evento(monto, moneda) {
  assert.equal(graph.length, 1);
  const { method, url, body } = graph[0];
  assert.equal(graph[0].credencialCorrecta,true);
  assert.equal(graph[0].redirect,"manual","Cloudflare 2026-11-18 admite manual y no reenvía la autorización");
  assert.equal(new URL(url).origin, "https://graph.facebook.com");
  assert.equal(new URL(url).search, "");
  assert.ok(!JSON.stringify(body).includes(ENV.META_CAPI_TOKEN));
  assert.equal(method, "POST");
  assert.match(new URL(url).pathname, /\/1980805383279311\/events$/);
  assert.equal(body.data.length, 1);
  const [e] = body.data;
  assert.equal(e.event_name, "Subscribe");
  assert.ok(e.event_id);
  assert.equal(e.custom_data.value, monto);
  assert.equal(e.custom_data.currency, moneda);
  for (const privado of [EMAIL, UID, "Negocio de prueba A", "Visitante de prueba", "Servicio ficticio"]) {
    assert.ok(!JSON.stringify(body).includes(privado), "Graph no debe recibir datos privados de la cuenta o la agenda");
  }
  return e;
}

test("Turbo con impuesto usa el total confirmado, conserva los centavos y asocia el clic del dueño", async () => {
  assert.ok((await checkout()).ok);
  assert.equal(graph.length, 0);
  assert.ok((await polar("turbo")).ok);
  const pago = doc(PAGO + "turbo");
  assert.equal(pago.biz, UID);
  assert.equal(pago.tier, "turbo");
  assert.equal(pago.currency, "USD");
  assert.equal(pago.firstSubscription, true);
  assert.ok(pago.metaStatus);
  assert.equal(importe("turbo", "charged"), 23.59);
  assert.equal(importe("turbo", "refunded"), 0);
  const e = evento(23.59, "USD");
  assert.equal(e.user_data.fbp, cookies().fbp);
  assert.equal(e.user_data.fbc, cookies().fbc);
  assert.equal(e.user_data.client_user_agent, UA);
  assert.deepEqual(Object.keys(doc("est/" + UID)).sort(), ["status", "until"]);
});

for (const [tier, centavos, moneda] of [["Arranque", 99, "usd"], ["Nitro", 4500, "usd"], ["Turbo", 2019, "eur"]]) {
  test(tier + " se mide en la moneda y el importe cobrados tras descuentos · " + moneda, async () => {
    await checkout();
    await polar("orden", { product: { name: "Citaly " + tier }, currency: moneda, subtotal_amount: tier === "Arranque" ? 1100 : centavos,
      discount_amount: tier === "Arranque" ? 1001 : 0, net_amount: centavos, tax_amount: 0, total_amount: centavos });
    assert.equal(doc(PAGO + "orden").tier, tier.toLowerCase());
    assert.equal(importe("orden", "charged"), centavos / 100);
    evento(centavos / 100, moneda.toUpperCase());
  });
}

test("reentregas simultáneas de la misma orden no añaden meses ni convierten dos veces", async () => {
  await checkout();
  await Promise.all(Array.from({ length: 4 }, () => polar("unica")));
  await polar("unica");
  assert.equal(doc(SUB).months, 1);
  assert.equal(doc(SUB).until, Date.parse("2027-02-06T18:00:00Z"));
  assert.equal(doc(PAGO + "unica").firstSubscription, true);
  evento(23.59, "USD");
});

test("una orden repetida conserva sus datos originales aunque cambie el identificador de la notificación", async () => {
  await checkout();
  await polar("repetida");
  const vencimiento = doc(SUB).until;
  const respuesta = await polar("repetida", { total_amount: 4500, product: { name: "Citaly Nitro" } });
  assert.ok(respuesta.ok);
  assert.equal(importe("repetida", "charged"), 23.59);
  assert.equal(doc(PAGO + "repetida").tier, "turbo");
  assert.equal(doc(SUB).until, vencimiento);
  evento(23.59, "USD");
});

test("una segunda subscription_create en el mismo negocio no es adquisición de cliente", async () => {
  await checkout();
  await polar("primera");
  S.AHORA += 864e5;
  await checkout();
  await polar("segunda", { subscription_id: "sub-002" });
  assert.equal(doc(PAGO + "primera").firstSubscription, true);
  assert.equal(doc(PAGO + "segunda").firstSubscription, false);
  assert.equal(graph.length, 1);
});

test("la primera anualidad genera una única suscripción por el importe anual, sin fraccionarla", async () => {
  await checkout();
  await polar("anual", { product: { name: "Citaly Nitro Anual", recurring_interval: "year" }, total_amount: 45000, net_amount: 45000, tax_amount: 0 });
  assert.equal(doc(PAGO + "anual").type, "anual");
  assert.equal(doc(SUB).ciclo, "anual");
  assert.equal(doc(SUB).months, 12);
  evento(450, "USD");
});

test("el descuento está en total_amount y el saldo a favor reduce el cobro una sola vez", async () => {
  await checkout();
  await polar("saldo", { subtotal_amount: 2200, discount_amount: 300, net_amount: 1900,
    tax_amount: 120, total_amount: 2020, applied_balance_amount: -304 });
  assert.equal(importe("saldo", "charged"), 17.16);
  evento(17.16, "USD");
});

test("un saldo a favor que cubre toda la factura no produce una conversión de pago", async () => {
  await checkout();
  await polar("saldo_total", { applied_balance_amount: -2359 });
  assert.equal(importe("saldo_total", "charged"), 0);
  assert.equal(graph.length, 0);
});

test("la cuenta B nunca se atribuye las cookies de A aunque el correo de facturación coincida", async () => {
  const otro = "duenoFicticioB";
  put("subs/" + otro, { plan: "trial", status: "trial", demo: false, until: new Date(S.AHORA + 864e5) });
  await checkout(ENV, { biz: otro, uid: otro });
  await polar("negocioB", { metadata: { reference_id: otro } });
  assert.equal(doc(PAGO + "negocioB").biz, otro);
  assert.equal(doc("subs/" + otro).status, "active");
  assert.equal(doc(SUB).status, "trial");
  assert.equal(graph.length, 0);
  await polar("negocioA");
  assert.equal(evento(23.59, "USD").user_data.fbc, cookies().fbc);
});

for (const billing_reason of ["subscription_cycle", "subscription_update"]) {
  test(billing_reason + " conserva el pago sin anotarlo como suscripción nueva", async () => {
    await checkout();
    assert.ok((await polar("posterior", { billing_reason })).ok);
    assert.equal(doc(PAGO + "posterior").firstSubscription, false);
    assert.equal(graph.length, 0);
  });
}

test("una orden sin cargo no equivale a una venta", async () => {
  await checkout();
  await polar("gratis", { total_amount: 0, net_amount: 0, tax_amount: 0 });
  assert.equal(graph.length, 0);
  assert.ok(!doc(PAGO + "gratis")?.firstSubscription);
  assert.ok(!doc(SUB).metaSubscription);
});

test("una notificación sin firma válida no activa el plan ni genera un evento", async () => {
  await checkout();
  assert.equal((await polar("invalida", {}, { firma: false })).status, 401);
  assert.equal(doc(SUB).status, "trial");
  assert.equal(doc(PAGO + "invalida"), null);
  assert.equal(graph.length, 0);
});

test("un pago sin cuenta identificable queda para conciliación, sin atribución a otro negocio", async () => {
  await checkout();
  await polar("suelto", { customer: { email: "otro@example.test" }, metadata: { reference_id: "otroNegocio" } });
  assert.ok(doc(PAGO + "suelto"));
  assert.ok(!doc(PAGO + "suelto").biz);
  assert.equal(doc(SUB).status, "trial");
  assert.equal(graph.length, 0);
});

test("sin referencia se exige el correo exacto de un solo titular, independiente de los accesos de equipo", async () => {
  await checkout();
  put("own/" + EMAIL, { biz: "equipo", rol: "equipo" });
  put("subs/equipo", { email: "equipo@example.test", status: "trial", plan: "trial" });
  const r = await polar("correo", { metadata: {}, customer: { email: "  " + EMAIL.toUpperCase() + " " } });
  assert.ok(r.ok);
  assert.equal(busquedas.length, 1);
  assert.equal(doc(PAGO + "correo").biz, UID);
  assert.equal(doc(SUB).status, "active");
  assert.equal(doc("subs/equipo").status, "trial");
  evento(23.59, "USD");
});

for (const [caso, referencia] of [["repetido", ""], ["desconocida", "negocioInexistente"], ["inválida", "no/es/un/id"]]) {
  test("no se reasigna un pago con correo repetido o referencia explícita sin resolver · " + caso, async () => {
    await checkout();
    put("own/" + EMAIL, { biz: UID, rol: "equipo" });
    if (!referencia) put("subs/otra", { email: EMAIL, plan: "trial", status: "trial" });
    const r = await polar("duda", { metadata: referencia ? { reference_id: referencia } : {} });
    assert.ok(r.ok);
    assert.equal(busquedas.length, referencia ? 0 : 1);
    assert.ok(doc(PAGO + "duda"));
    assert.ok(!doc(PAGO + "duda").biz);
    assert.equal(doc(SUB).status, "trial");
    assert.equal(graph.length, 0);
  });
}

test("un acceso personal a otro equipo no convierte su correo en el correo titular de ese negocio", async () => {
  const correo = "miembro@example.test";
  put("own/" + correo, { biz: UID, rol: "equipo" });
  const r = await polar("equipo", { metadata: {}, customer: { email: correo } });
  assert.ok(r.ok);
  assert.ok(doc(PAGO + "equipo"));
  assert.ok(!doc(PAGO + "equipo").biz);
  assert.equal(doc(SUB).status, "trial");
});

test("si la consulta de titular falla, la reentrega puede acreditar la orden sin perderla como no vinculada", async () => {
  await checkout();
  fallaConsulta = true;
  assert.equal((await polar("transitoria", { metadata: {} })).status, 503);
  assert.equal(doc(PAGO + "transitoria"), null);
  assert.equal(doc(SUB).status, "trial");
  fallaConsulta = false;
  assert.ok((await polar("transitoria", { metadata: {} })).ok);
  assert.equal(doc(SUB).months, 1);
  evento(23.59, "USD");
});

test("el nombre de un producto diferente que contiene Turbo no da una suscripción", async () => {
  await checkout();
  assert.ok((await polar("extra", { product: { name: "Citaly Turbo Asesoría" } })).ok);
  assert.equal(doc(SUB).status, "trial");
  assert.ok(!doc(PAGO + "extra").firstSubscription);
  assert.equal(graph.length, 0);
});

test("las devoluciones acumuladas incluyen el impuesto y no duplican ni aumentan el pago", async () => {
  await checkout();
  await polar("devuelta");
  const devolver = (principal, impuesto) => polar("devuelta", { refunded_amount: principal, refunded_tax_amount: impuesto }, { tipo: "order.refunded" });
  await devolver(1000, 71);
  assert.equal(importe("devuelta", "refunded"), 10.71);
  await devolver(2200, 159);
  await devolver(2200, 159);
  await devolver(1000, 71);
  assert.equal(importe("devuelta", "refunded"), 23.59);
  assert.equal(importe("devuelta", "charged"), 23.59);
  assert.equal(graph.length, 1);
});

for (const [estado, importeBase, impuesto] of [["refunded", 2200, 159], ["partially_refunded", 1000, 71]]) {
  test("el reembolso anterior al pago se conserva y evita el evento de venta · " + estado, async () => {
    await checkout();
    const inicial = doc(SUB), publico = doc("est/" + UID);
    const abono = () => polar("tardia", {
      status: estado, refunded_amount: importeBase, refunded_tax_amount: impuesto
    }, { tipo: "order.refunded" });
    assert.ok((await abono()).ok);
    assert.ok((await abono()).ok);
    assert.ok(!doc(PAGO + "tardia")?.at, "todavía no hay movimiento de ingreso");
    assert.equal(doc(SUB).status, "trial");
    assert.equal(graph.length, 0);
    assert.ok((await polar("tardia")).ok);
    await polar("tardia");
    await abono();
    const pago = doc(PAGO + "tardia");
    assert.equal(pago.biz, UID);
    assert.equal(pago.at, S.AHORA);
    if (estado === "partially_refunded") assert.equal(pago.firstSubscription, true, "el saldo parcial cuenta igual en ambos órdenes");
    assert.equal(importe("tardia", "charged"), 23.59);
    assert.equal(importe("tardia", "refunded"), (importeBase + impuesto) / 100);
    if (estado === "refunded") {
      assert.deepEqual(doc(SUB), inicial);
      assert.deepEqual(doc("est/" + UID), publico);
      assert.equal(pago.firstSubscription, false);
    } else {
      assert.equal(doc(SUB).status, "active");
      assert.equal(doc(SUB).months, 1);
    }
    S.AHORA += 3600e3;
    await cron();
    assert.equal(graph.length, 0);
    assert.ok(!doc(SUB).metaSubscription);
  });
}

test("una devolución total sin desglose anterior al pago no extiende la suscripción", async () => {
  const antes = doc(SUB);
  assert.ok((await polar("sin_total", { status: "refunded", total_amount: undefined, net_amount: undefined, tax_amount: undefined },
    { tipo: "order.refunded" })).ok);
  await checkout();
  assert.ok((await polar("sin_total")).ok);
  assert.deepEqual(doc(SUB), antes);
  assert.equal(importe("sin_total", "refunded"), 23.59);
  assert.equal(graph.length, 0);
});

test("sin token de servidor se reserva el evento para el píxel del dueño", async () => {
  const local = { ...ENV, META_CAPI_TOKEN: "" };
  await checkout(local);
  await polar("local", {}, { env: local });
  assert.equal(graph.length, 0);
  assert.equal(doc(PAGO + "local").metaStatus, "browser");
  const r=doc(SUB).metaSubscription;
  assert.equal(r.dataset,"1980805383279311");
  assert.equal(r.eventId,doc(PAGO+"local").metaId);
  assert.ok(!("id" in r), "una pestaña antigua no envía al píxel personal");
  assert.ok(!doc("est/" + UID).metaSubscription);
  await polar("local", { status: "refunded", refunded_amount: 2200, refunded_tax_amount: 159 }, { tipo: "order.refunded", env: local });
  assert.ok(!doc(SUB).metaSubscription, "un reembolso evita que el navegador envíe un recibo todavía no procesado");
});

test("el conjunto comercial solo se configura en el servidor y viaja con la primera orden", async () => {
  const destino="1980805383279311", env={...ENV,META_CAPI_DATASET_ID:destino};
  await checkout(env,{dataset:"999999999999999"});
  await polar("comercial",{metadata:{reference_id:UID,dataset:"888888888888888"}},{env});
  assert.equal(graph.length,1);
  assert.ok(graph[0].credencialCorrecta);
  assert.equal(graph[0].url,"https://graph.facebook.com/v25.0/"+destino+"/events");
  assert.equal(doc(PAGO+"comercial").metaDataset,destino);
  assert.equal(doc(PAGO+"comercial").metaStatus,"sent");
  assert.equal(graph[0].body.data[0].custom_data.value,23.59);
  assert.ok(!doc("est/"+UID).metaDataset);
});

for (const otro of ["invalido/otro","1670659898178288","777777777777777"]) test("un destino no autorizado no interfiere con el pago ni recibe eventos: "+otro, async () => {
  const env={...ENV,META_CAPI_DATASET_ID:otro};
  await checkout(env);
  await polar("invalido",{},{env});
  assert.equal(graph.length,0);
  assert.equal(doc(PAGO+"invalido").metaStatus,"skipped");
  assert.ok(!doc(SUB).metaSubscription);
  assert.equal(doc(SUB).status,"active");
  assert.ok(!doc("metaCheckout/"+UID));
});

test("un reintento nunca cambia el conjunto que recibió el primer intento", async () => {
  await checkout();
  falla=true;
  await polar("destino");
  assert.equal(graph.length,1);
  S.DB.get(PAGO+"destino").metaDataset={stringValue:"777777777777777"};
  falla=false;
  S.AHORA+=3600e3;
  await cron();
  assert.equal(graph.length,1);
  assert.equal(doc(PAGO+"destino").metaStatus,"skipped");
  assert.ok(!doc(SUB).metaSubscription);
});

test("el contexto del píxel anterior no se transfiere a Citaly Web", async () => {
  await checkout();
  delete S.DB.get("metaCheckout/"+UID).dataset;
  await polar("anterior");
  assert.equal(graph.length,0);
  assert.equal(doc(PAGO+"anterior").metaStatus,"skipped");
  assert.ok(!doc(SUB).metaSubscription);
});

test("el reembolso también retira los recibos anteriores al cambio de píxel", async () => {
  const env={...ENV,META_CAPI_TOKEN:""};
  await polar("legado",{},{env});
  const recibo=S.DB.get(SUB).metaSubscription.mapValue.fields;
  recibo.id=recibo.eventId;
  delete recibo.dataset;
  delete recibo.eventId;
  await polar("legado",{status:"refunded",refunded_amount:2200,refunded_tax_amount:159},{tipo:"order.refunded"});
  assert.ok(!doc(SUB).metaSubscription);
  assert.equal(graph.length,0);
});

for (const modo of ["sin cookies", "sin contexto", "cookies no utilizables"]) {
  test("con CAPI pero " + modo + " queda un recibo privado, sin duplicado de servidor", async () => {
    if (modo !== "sin contexto") {
      const valor = modo === "sin cookies" ? undefined : "invalido";
      assert.ok((await checkout(ENV, { fbp: valor, fbc: valor })).ok);
    }
    assert.ok((await polar("respaldo")).ok);
    const pago = doc(PAGO + "respaldo"), recibo = doc(SUB).metaSubscription;
    assert.equal(pago.metaStatus, "browser");
    assert.ok(recibo?.eventId && recibo.eventId === pago.metaId);
    assert.equal(recibo.dataset,"1980805383279311");
    assert.ok(!("id" in recibo));
    assert.equal(recibo.plan, "turbo");
    assert.equal(recibo.currency, "USD");
    assert.equal(S.DB.get(SUB).metaSubscription.mapValue.fields.value.doubleValue, 23.59);
    assert.ok(!doc("est/" + UID).metaSubscription);
    S.AHORA += 3600e3;
    await checkout();
    await polar("respaldo");
    await cron();
    assert.equal(graph.length, 0);
  });
}

test("la pestaña se cerró y el contexto del clic llega después de la orden", async () => {
  let trabajo;
  const fin=new Promise(resolve=>{trabajo=resolve});
  const previo=globalThis.fetch;
  globalThis.fetch=async(url,opts)=>{
    const r=await previo(url,opts);
    if(String(url).endsWith("/metaCheckout/"+UID)&&r.status===404)trabajo();
    return r;
  };
  try {
    const envio=polar("cierre");
    await Promise.race([fin,envio]);
    assert.equal(doc(SUB).status,"active");
    assert.equal(doc(PAGO+"cierre").metaStatus,"pending");
    await checkout();
    assert.ok((await envio).ok);
    evento(23.59,"USD");
    assert.equal(doc(PAGO+"cierre").metaStatus,"sent");
    assert.equal(doc(PAGO+"cierre").metaHttp,200);
    assert.ok(!doc(SUB).metaSubscription);
  } finally {globalThis.fetch=previo}
});

test("un error 500 de Graph no interrumpe la acreditación de Polar", async () => {
  await checkout();
  falla = true;
  assert.ok((await polar("falla")).ok);
  assert.ok(graph.length > 0);
  const estado=doc(PAGO+"falla");
  assert.equal(estado.metaHttp,500);
  assert.equal(estado.metaError,2);
  assert.equal(estado.metaSubcode,123);
  assert.ok(!JSON.stringify(estado).includes("error privado de prueba"));
  assert.ok(!JSON.stringify(estado).includes(ENV.META_CAPI_TOKEN));
  assert.equal(importe("falla", "charged"), 23.59);
  assert.equal(doc(SUB).status, "active");
  assert.equal(doc(SUB).months, 1);
  assert.equal(doc("est/" + UID).until, doc(SUB).until);
});

async function pendiente() {
  await checkout();
  falla = true;
  await polar("reintento");
  assert.equal(graph.length, 1);
  falla = false;
  return graph[0].body.data[0];
}

test("el cron reintenta con el mismo identificador, fecha y monto y deja de enviar tras la aceptación", async () => {
  const original = await pendiente();
  await cron();
  assert.equal(graph.length, 1, "todavía no vence el reintento");
  S.AHORA += 3600e3;
  await cron();
  assert.equal(graph.length, 2);
  assert.deepEqual(graph[1].body.data[0], original);
  assert.equal(doc(PAGO+"reintento").metaHttp,200);
  assert.equal(doc(PAGO+"reintento").metaError,undefined);
  assert.equal(doc(PAGO+"reintento").metaSubcode,undefined);
  await polar("reintento");
  S.AHORA += 3600e3;
  await cron();
  assert.equal(graph.length, 2);
  assert.equal(doc(SUB).months, 1);
});

test("dos cron solapados no vuelven a enviar mientras Graph responde al primero", { timeout: 5000 }, async () => {
  await pendiente();
  S.AHORA += 3600e3;
  let avisar, continuar;
  const enviado = new Promise(resolve => { avisar = resolve; });
  const permiso = new Promise(resolve => { continuar = resolve; });
  pausaGraph = () => { pausaGraph = null; avisar(); return permiso; };
  const primero = cron();
  try {
    await Promise.race([enviado, primero]);
    await cron();
  } finally {
    continuar();
    await primero;
  }
  assert.equal(graph.length, 2, "un fallo inicial y un único reintento");
});

test("otro checkout abierto mientras Graph contesta no deja pendiente una conversión ya aceptada", async () => {
  await checkout();
  pausaGraph = async () => {
    pausaGraph = null;
    S.AHORA += 1000;
    await checkout(ENV, { fbc: "fb.1." + S.AHORA + ".otro_clic" });
  };
  await polar("en_curso");
  S.AHORA += 3600e3;
  await cron();
  assert.equal(graph.length, 1);
  assert.equal(doc(PAGO + "en_curso").metaStatus, "sent");
});

for (const caso of ["rechazo", "reembolso", "caducidad"]) {
  test("el reintento se cancela por " + caso, async () => {
    await pendiente();
    if (caso === "rechazo") await checkout(ENV, { off: true });
    if (caso === "reembolso") await polar("reintento", { status: "refunded", refunded_amount: 2200, refunded_tax_amount: 159 }, { tipo: "order.refunded" });
    S.AHORA += caso === "caducidad" ? 49 * 3600e3 : 3600e3;
    await cron();
    assert.equal(graph.length, 1);
  });
}

for (const [nombre, datos, headers] of [["rechazo explícito", { off: true }, {}], ["Sec-GPC", {}, { "Sec-GPC": "1" }], ["DNT", {}, { DNT: "1" }]]) {
  test(nombre + " invalida un permiso anterior sin impedir el pago", async () => {
    await checkout();
    await checkout(ENV, datos, headers);
    await polar("privado");
    assert.equal(importe("privado", "charged"), 23.59);
    assert.equal(doc(SUB).status, "active");
    assert.equal(graph.length, 0);
    assert.ok(!doc(SUB).metaSubscription);
  });
}
