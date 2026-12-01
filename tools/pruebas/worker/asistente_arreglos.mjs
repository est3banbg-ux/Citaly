/* Pruebas del Worker: arreglos del asistente con IA tras la revisión del 30 nov.
   1) vueltas por turn (dos conversaciones a la vez no se cobran de más), 2) sub-tope del mes para las pruebas gratis,
   3) modos de antes con el mismo cobro atómico, 4) vehiculo en proponer_cita, 5) link de reservas y textos del sistema.
   Corre el worker.js REAL con internet falso (andamio.mjs). Uso: node tools/pruebas/worker/asistente_arreglos.mjs */
import { S, cr, dia, idToken, ENV0, RESP, put, doc, limpio, post, pedir, negocio, PRUEBA, tok, turno, CTX, chat, usoDia, mes, llamadasIA, ok, igual, titulo, fin } from "./andamio.mjs";

S.AHORA = cr("2026-12-01T14:05:00");
const U = (c) => ({ role: "user", content: c }), A = (c) => ({ role: "assistant", content: c });
const vueltas = (bid) => Object.fromEntries((usoDia(bid).tv || []).map((x) => [x.t, x.r]));
const YM = dia(S.AHORA).slice(0, 7);

/* =====================  1. VUELTAS POR TURN  ===================== */
titulo("Dos conversaciones del mismo negocio intercaladas (antes: pendiente_asistente_turnos_cruzados.mjs)");
limpio(); negocio("b1", { tier: "turbo" }); put("own/equipo@prueba.com", { biz: "b1", rol: "equipo" });
const TA = turno(), TB = turno(), tokEq = await idToken("eq1", "equipo@prueba.com", true);
let vs = [];
for (let i = 0; i < 3; i++) {
  const a = await pedir(await chat("b1", { turn: TA }));                             // vuelta i+1 del pedido del dueño
  const b = await pedir(await chat("eq1", { turn: TB, extra: { idToken: tokEq } })); // vuelta i+1 del pedido del equipo
  vs.push([a.st, a.j.vuelta, b.st, b.j.vuelta]);
}
igual(usoDia("b1").n, 2, "2 pedidos (3 vueltas cada uno, intercaladas) cuentan 2 usos, no uno por vuelta");
igual(vs, [[200, 1, 200, 1], [200, 2, 200, 2], [200, 3, 200, 3]], "cada conversación lleva su propia cuenta de vueltas");
igual(vueltas("b1"), { [TA]: 3, [TB]: 3 }, "en ia/{negocio}_{día}, tv guarda las vueltas de cada turn");
igual([usoDia("b1").t, usoDia("b1").r], [TB, 3], "t y r = copia del último turn tocado");
for (let i = 0; i < 2; i++) await pedir(await chat("b1", { turn: TA }));
let x = await pedir(await chat("b1", { turn: TA }));
igual([x.st, x.j], [429, { error: "vueltas" }], "la sexta vuelta de un turn sigue dando vueltas, aunque haya otra conversación en medio");
x = await pedir(await chat("eq1", { turn: TB, extra: { idToken: tokEq } }));
ok(x.st === 200 && x.j.vuelta === 4 && usoDia("b1").n === 2, "…y la otra conversación sigue con su vuelta 4, sin cobrar otro pedido");
S.LOG = []; x = await pedir(await chat("b1", { turn: TA }));
ok(x.st === 429 && llamadasIA() === 0, "el turn agotado sigue dando vueltas (sin llamar a Anthropic)");

titulo("Se recuerdan los últimos 4 turns");
limpio(); negocio("b1", { tier: "turbo" });
const T4 = [turno(), turno(), turno(), turno()];
for (const t of T4) await pedir(await chat("b1", { turn: t }));
await pedir(await chat("b1", { turn: T4[0] })); // el primero vuelve a ser el más reciente
igual([usoDia("b1").n, (usoDia("b1").tv || []).map((y) => y.t)], [4, [T4[1], T4[2], T4[3], T4[0]]], "4 turns: n = 4 y la lista va del menos al más reciente");
const T5 = turno(); await pedir(await chat("b1", { turn: T5 }));
igual([usoDia("b1").n, (usoDia("b1").tv || []).map((y) => y.t)], [5, [T4[2], T4[3], T4[0], T5]], "el quinto turn bota al más viejo (la lista nunca pasa de 4)");
x = await pedir(await chat("b1", { turn: T4[1] }));
ok(x.st === 200 && x.j.vuelta === 1 && usoDia("b1").n === 6, "un turn que ya se botó vuelve a contar como pedido nuevo (vuelta 1)");
x = await pedir(await chat("b1", { turn: T4[0] }));
ok(x.st === 200 && x.j.vuelta === 3 && usoDia("b1").n === 6, "uno que sigue en la lista cuenta como vuelta (3), sin cobrar");

titulo("Documentos de antes (solo t y r)");
limpio(); negocio("b1", { tier: "arranque" }); put(`ia/b1_${dia(S.AHORA)}`, { n: 2, t: "turno_viejo_000000", r: 5, biz: "b1" });
x = await pedir(await chat("b1", { turn: "turno_viejo_000000" }));
igual([x.st, x.j.error], [429, "vueltas"], "un documento de antes con r = 5 se lee como lista de un turn: vueltas");
x = await pedir(await chat("b1"));
ok(x.st === 200 && usoDia("b1").n === 3 && (usoDia("b1").tv || []).length === 2, "un turn nuevo se suma a la lista (que conserva el de antes)");

titulo("Si Claude falla con conversaciones cruzadas");
limpio(); negocio("b1", { tier: "turbo" });
const TC = turno(), TD = turno();
await pedir(await chat("b1", { turn: TC })); await pedir(await chat("b1", { turn: TC }));
S.META.iaFalla = 529; x = await pedir(await chat("b1", { turn: TD }));
ok(x.st === 502 && usoDia("b1").n === 1, "falla el primer llamado de otra conversación: no se cobra (n sigue en 1)");
igual(vueltas("b1"), { [TC]: 2 }, "…y la otra conversación queda intacta (TC con 2 vueltas; TD no queda anotado)");
x = await pedir(await chat("b1", { turn: TC }));
ok(x.st === 502 && vueltas("b1")[TC] === 2 && usoDia("b1").n === 1, "falla una vuelta de TC: se devuelve solo esa vuelta");
S.META.iaFalla = 0; x = await pedir(await chat("b1", { turn: TD }));
ok(x.st === 200 && x.j.vuelta === 1 && usoDia("b1").n === 2, "al reintentar TD se cobra una vez");
limpio(); negocio("b1", { tier: "turbo" });
const T6 = [turno(), turno(), turno(), turno()];
for (const t of T6) await pedir(await chat("b1", { turn: t }));
await pedir(await chat("b1", { turn: T6[0] })); await pedir(await chat("b1", { turn: T6[0] })); // T6[0] = 3 vueltas, ahora el más reciente; el más viejo es T6[1]
S.META.iaFalla = 500; x = await pedir(await chat("b1")); S.META.iaFalla = 0;
ok(x.st === 502 && usoDia("b1").n === 4, "un turn nuevo que botó al más viejo y falló: no se cobra");
igual((usoDia("b1").tv || []).map((y) => [y.t, y.r]), [[T6[1], 1], [T6[2], 1], [T6[3], 1], [T6[0], 3]], "…y el que se había botado vuelve a la lista, con sus vueltas");
x = await pedir(await chat("b1", { turn: T6[1] }));
ok(x.st === 200 && x.j.vuelta === 2 && usoDia("b1").n === 4, "así su conversación sigue como vuelta, sin cobrarle otro pedido");

titulo("Conversaciones cruzadas a la vez");
limpio(); negocio("b1", { tier: "nitro" }); S.META.lat = 8;
const TE = turno(), TF = turno();
const lote = await Promise.all([...Array(4).fill(TE), ...Array(4).fill(TF)].map((t) => chat("b1", { turn: t })));
let rs = await Promise.all(lote.map((t) => pedir(t)));
const pasan = rs.filter((y) => y.st === 200).length;
ok(usoDia("b1").n === 2 && llamadasIA() === pasan && Object.values(vueltas("b1")).reduce((a, b) => a + b, 0) === pasan && rs.every((y) => y.st === 200 || (y.st === 502 && y.j.error === "ia")),
  `2 conversaciones × 4 llamadas a la vez: pasan ${pasan}, se cobran 2 pedidos y cada llamada a Anthropic quedó contada como vuelta`);
limpio(); negocio("b1", { tier: "arranque" }); put(`ia/b1_${dia(S.AHORA)}`, { n: 4, biz: "b1" }); S.META.lat = 8;
rs = await Promise.all((await Promise.all([turno(), turno(), turno()].map((t) => chat("b1", { turn: t })))).map((t) => pedir(t)));
ok(rs.filter((y) => y.st === 200).length === 1 && usoDia("b1").n === 5 && llamadasIA() === 1, "con 1 pedido libre y 3 conversaciones nuevas a la vez: pasa exactamente 1");
S.META.lat = 0;

/* =====================  2. SUB-TOPE DE LAS PRUEBAS GRATIS  ===================== */
titulo("Sub-tope del mes para las pruebas gratis");
limpio(); negocio("tr", PRUEBA); negocio("pg", { tier: "nitro" });
await pedir(await chat("tr")); await pedir(await chat("pg"));
igual([mes().u, mes().up], [400, 200], "el costo de la prueba gratis se suma aparte en up (y también en el total u); el de un plan pago solo en u");
await pedir({ idToken: await tok("tr"), mode: "desc", ctx: { name: "X" } });
await pedir({ idToken: await tok("tr"), mode: "ayuda", text: "¿Dónde está el link?", ctx: { name: "X" } });
igual([mes().u, mes().up], [800, 600], "los modos de antes y la ayuda de una prueba gratis también suman en up");
put(`ia/_mes_${YM}`, { u: 36e6, up: 36e6 }); // 40 % de 90
const nTr = usoDia("tr").n; S.LOG = []; x = await pedir(await chat("tr"));
igual([x.st, x.j], [503, { error: "pausa" }], "con up en el 40 % del tope (36 de 90 USD): la prueba gratis recibe pausa");
ok(llamadasIA() === 0 && usoDia("tr").n === nTr, "…sin llamar a Anthropic y sin cobrarle el pedido");
x = await pedir({ idToken: await tok("tr"), mode: "faq", ctx: { name: "X" } });
igual([x.st, x.j], [503, { error: "pausa" }], "…también en los modos de antes");
x = await pedir({ idToken: await tok("tr"), mode: "ayuda", text: "¿Cómo cambio el horario?", ctx: { name: "X" } });
ok(x.st === 200 && x.j.ok, "…pero la ayuda para usar la app sigue");
x = await pedir(await chat("pg"));
ok(x.st === 200 && x.j.ok, "un plan pago sigue funcionando");
x = await pedir({ idToken: await tok("pg"), mode: "desc", ctx: { name: "X" } });
ok(x.st === 200 && x.j.ok, "…también en los modos de antes");
put(`ia/_mes_${YM}`, { u: 89e6, up: 36e6 });
x = await pedir(await chat("pg")); ok(x.st === 200, "el plan pago sigue hasta el tope total (89 de 90)");
put(`ia/_mes_${YM}`, { u: 90e6, up: 10e6 });
x = await pedir(await chat("pg")); igual([x.st, x.j.error], [503, "pausa"], "en el tope total, el plan pago también recibe pausa");
x = await pedir(await chat("tr")); igual([x.st, x.j.error], [503, "pausa"], "…y la prueba gratis también, aunque su parte esté baja");
put(`ia/_mes_${YM}`, { u: 35e6, up: 35.99e6 });
x = await pedir(await chat("tr")); ok(x.st === 200, "la prueba gratis un poquito antes de su sub-tope todavía responde");
put(`ia/_mes_${YM}`, { u: 5e6, up: 5e6 });
x = await pedir(await chat("tr"), { ...ENV0, IA_MES_PRUEBA_USD: "5" }); igual(x.st, 503, "IA_MES_PRUEBA_USD cambia el sub-tope (5 USD)");
x = await pedir(await chat("tr"), { ...ENV0, IA_MES_PRUEBA_USD: "6" }); igual(x.st, 200, "…con 6 USD todavía pasa");
put(`ia/_mes_${YM}`, { u: 20e6, up: 20e6 });
x = await pedir(await chat("tr"), { ...ENV0, IA_MES_USD: "50" }); igual(x.st, 503, "sin IA_MES_PRUEBA_USD el sub-tope es el 40 % de IA_MES_USD (20 de 50)");
x = await pedir(await chat("pg"), { ...ENV0, IA_MES_USD: "50" }); igual(x.st, 200, "…y el plan pago sigue");
x = await pedir(await chat("tr"), { ...ENV0, IA_MES_USD: "50", IA_MES_PRUEBA_USD: "abc" }); igual(x.st, 503, "un IA_MES_PRUEBA_USD que no es número se ignora (queda el 40 %)");
limpio(); negocio("tr", PRUEBA); put(`ia/_mes_${YM}`, { u: 30e6 }); // un mes de antes del arreglo (sin up)
x = await pedir(await chat("tr")); ok(x.st === 200 && mes().up === 200, "un mes sin up (de antes del arreglo) arranca la cuenta de pruebas en 0");

/* =====================  3. MODOS DE ANTES: COBRO ATÓMICO  ===================== */
titulo("Modos de antes con el mismo cobro atómico");
limpio(); negocio("b1", { tier: "arranque" }); put(`ia/b1_${dia(S.AHORA)}`, { n: 3, biz: "b1" }); S.META.lat = 8;
rs = await Promise.all(["desc", "faq", "desc", "faq", "desc", "faq"].map(async (m) => pedir({ idToken: await tok("b1"), mode: m, ctx: { name: "X" } })));
ok(rs.filter((y) => y.st === 200).length === 2 && usoDia("b1").n === 5 && llamadasIA() === 2 && rs.every((y) => y.st === 200 || (y.st === 429 && y.j.error === "limite") || (y.st === 502 && y.j.error === "ia")),
  `Arranque con 2 libres y 6 llamadas de antes a la vez: pasan exactamente 2 (n = 5, nunca se pasa del tope)`);
limpio(); negocio("b1", { tier: "arranque" }); put(`ia/b1_${dia(S.AHORA)}`, { n: 4, biz: "b1" }); S.META.lat = 8;
rs = await Promise.all([pedir({ idToken: await tok("b1"), mode: "resp", text: "¿Cuánto cuesta?", ctx: {} }), pedir(await chat("b1")), pedir({ idToken: await tok("b1"), mode: "libre", text: "Una promo", ctx: {} }), pedir(await chat("b1"))]);
ok(rs.filter((y) => y.st === 200).length === 1 && usoDia("b1").n === 5 && llamadasIA() === 1, "chat y modos de antes a la vez con 1 libre: pasa exactamente 1 (comparten contador)");
limpio(); negocio("b1", { tier: "nitro" }); S.META.lat = 8;
rs = await Promise.all(Array.from({ length: 6 }, async () => pedir({ idToken: await tok("b1"), mode: "desc", ctx: {} })));
const p6 = rs.filter((y) => y.st === 200).length;
ok(usoDia("b1").n === p6 && llamadasIA() === p6 && p6 >= 1, `6 a la vez con cupo: pasan ${p6} y cada uno quedó contado (ninguno llamó a Claude sin contar)`);
limpio(); negocio("b1", { tier: "nitro" }); put(`ia/b1_${dia(S.AHORA)}_ayuda`, { n: 18, biz: "b1" }); S.META.lat = 8;
rs = await Promise.all(Array.from({ length: 5 }, async () => pedir({ idToken: await tok("b1"), mode: "ayuda", text: "¿Dónde está el link?", ctx: {} })));
ok(rs.filter((y) => y.st === 200).length === 2 && doc(`ia/b1_${dia(S.AHORA)}_ayuda`).n === 20 && rs.filter((y) => y.st === 429).every((y) => y.j.max === 20 && y.j.left === 0), "la ayuda también: con 2 libres de 20 y 5 a la vez pasan exactamente 2");
S.META.lat = 0;
limpio(); negocio("b1", { tier: "turbo" });
const TG = turno(); await pedir(await chat("b1", { turn: TG })); await pedir(await chat("b1", { turn: TG }));
await pedir({ idToken: await tok("b1"), mode: "desc", ctx: {} });
ok(usoDia("b1").n === 2 && vueltas("b1")[TG] === 2 && usoDia("b1").t === TG, "un modo de antes suma un pedido sin tocar las vueltas del chat");
x = await pedir(await chat("b1", { turn: TG })); ok(x.st === 200 && x.j.vuelta === 3 && usoDia("b1").n === 2, "…y el chat sigue su conversación como vuelta");
limpio(); negocio("b1"); S.META.romper = (u) => u.startsWith("https://api.anthropic.com/");
x = await pedir({ idToken: await tok("b1"), mode: "desc", ctx: {} }); S.META.romper = null;
ok(x.st === 502 && x.j.error === "ia" && !usoDia("b1").n, "sin red hacia Anthropic, un modo de antes responde ia 502 y no queda cobrado (antes se caía con el pedido cobrado)");
S.META.iaResp = "no es json"; x = await pedir({ idToken: await tok("b1"), mode: "resp", text: "hola qué tal", ctx: {} }); S.META.iaResp = RESP();
ok(x.st === 200 && x.j.ok && x.j.text === "" && usoDia("b1").n === 1, "respuesta rara (200 sin content): igual que antes, texto vacío y cobrado");
for (const [que, romper] of [["sin red hacia Firestore al anotar", (u, m, b) => u.endsWith(":commit") && b.includes(`ia/b1_${dia(S.AHORA)}`) && !b.includes("updateTransforms")],
  ["sin poder leer el día", (u, m) => m === "GET" && u.includes(`/ia/b1_${dia(S.AHORA)}`)]]) {
  for (const o of [{ mode: "desc", ctx: {} }, await chat("b1")]) {
    const antes = S.META.ia.length; S.META.romper = romper;
    x = await pedir({ ...o, idToken: await tok("b1") }); S.META.romper = null;
    ok(x.st === 502 && x.j.error === "ia" && S.META.ia.length === antes, `${que} (${o.mode}): ia 502 y no se llama a Claude`);
  }
}
const cuenta = async (o) => { limpio(); negocio("b1"); await pedir({ idToken: await tok("b1"), ...o }); S.LOG = []; await pedir({ idToken: await tok("b1"), ...o }); return S.LOG.length; };
igual(await cuenta({ mode: "desc", ctx: {} }), 7, "desc: 7 llamadas (token, plan, mes, día, cobro, Claude, costo), las mismas que antes del arreglo");
igual(await cuenta({ mode: "ayuda", text: "¿Dónde está el link?", ctx: {} }), 6, "ayuda: 6 (sin leer el mes: la ayuda no se frena)");

/* =====================  4. VEHÍCULO EN proponer_cita  ===================== */
titulo("proponer_cita con vehiculo");
limpio(); negocio("b1");
const TU = { type: "tool_use", id: "toolu_v1", name: "proponer_cita", input: { cliente_ref: "c1", servicios: ["Lavado completo"], dia: "2026-12-02", hora: "09:00", vehiculo: "SUV o pick-up", precio_final: 1, total: 99 } };
x = await pedir(await chat("b1", { messages: [U("Agendá a Ana mañana a las 9"), A([TU]), U([{ type: "tool_result", tool_use_id: "toolu_v1", content: "confirmado" }])] }));
const env = S.META.ia.at(-1);
igual([x.st, env.messages[1].content[0].input], [200, { cliente_ref: "c1", servicios: ["Lavado completo"], dia: "2026-12-02", hora: "09:00", vehiculo: "SUV o pick-up" }], "vehiculo llega a Claude; los campos desconocidos (precio_final, total) no");
const sch = env.tools.find((t) => t.name === "proponer_cita").input_schema;
ok(sch.properties.vehiculo && sch.properties.vehiculo.type === "string" && sch.properties.vehiculo.maxLength === 40 && !sch.required.includes("vehiculo") && sch.additionalProperties === false, "el esquema trae vehiculo (texto, hasta 40, opcional) y sigue estricto");
ok(/vehículo/.test(env.tools.find((t) => t.name === "proponer_cita").description) && /pregunt/.test(sch.properties.vehiculo.description), "la descripción dice cuándo usarlo y que pregunte si el dueño no dijo cuál");
S.META.iaResp = RESP({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "toolu_v2", name: "proponer_cita", input: { servicios: ["Lavado completo"], dia: "2026-12-02", hora: "10:00", vehiculo: "Sedán", descuento: 50 } }] });
x = await pedir(await chat("b1"));
igual(x.j.content, [{ type: "tool_use", id: "toolu_v2", name: "proponer_cita", input: { servicios: ["Lavado completo"], dia: "2026-12-02", hora: "10:00", vehiculo: "Sedán" } }], "de vuelta a la app también pasa vehiculo y no un campo desconocido");
S.META.iaResp = RESP();

/* =====================  5. LINK DE RESERVAS Y TEXTOS DEL SISTEMA  ===================== */
titulo("Link de reservas y textos del sistema");
limpio(); negocio("b1");
await pedir(await chat("b1"));
const fijo = S.META.ia.at(-1).system[0].text;
ok(/ÚNICO link de reservas/.test(fijo) && fijo.includes("«Link de reservas: …»") && /no escribás ningún link ni armés uno con el nombre del negocio/.test(fijo), "el texto del sistema dice que el único link válido es el de los datos del negocio y que sin él no se escribe ninguno");
ok(!/nombre-del-negocio/.test(fijo) && !/citalyapp\.com\/[^\s]*reservar/.test(fijo), "el texto del chat no trae ningún ejemplo de link armado (citalyapp.com/…/reservar)");
ok(/confirmado \(fuera de horario\)/.test(fijo), "si una ficha dice «confirmado (fuera de horario)», se lo menciona al dueño");
ok(/Nunca prometás que una pausa se quita «mañana»/.test(fijo), "no promete que una pausa se quita «mañana»");
ok(/Pedile algo a tu asistente/.test(fijo) && !/Asistente con IA \(textos y respuestas\)/.test(fijo), "el mapa de la app describe el asistente de ahora");
await pedir({ idToken: await tok("b1"), mode: "ayuda", text: "¿Cuál es mi link?", ctx: { name: "X" } });
const ayuda = S.META.ia.at(-1).system;
ok(typeof ayuda === "string" && !/nombre-del-negocio/.test(ayuda) && /link de reservas del negocio \(se copia en Ajustes, arriba\)/.test(ayuda) && /Pedile algo a tu asistente/.test(ayuda), "la ayuda (mode ayuda) usa el mismo mapa corregido, con el mismo formato");

fin();
