/* Arreglado el 1 dic (lo encontró la segunda revisión): iaDevolver regalaba el pedido entero cuando falla la PRIMERA llamada de un turn y otra llamada del
   MISMO turn ya pasó encima. Pasos: A (turn T nuevo) cobra n=1, r=1; mientras A espera a Claude, B (mismo T) entra como vuelta r=2 y
   Claude le responde; Claude le falla a A → iaDevolver ve r=2 ≠ 1, sale del ciclo y cae en el «resta n» de respaldo → n=0 con T vivo
   (r=2) y con 4 vueltas más por delante. Un cliente que logre que Claude rechace A (o que tenga suerte con un 529) usa el asistente sin
   gastar pedidos; se puede repetir con turns nuevos. Arreglo propuesto: si el turn sigue en la lista (k >= 0) con otra vuelta encima,
   no devolver n (el pedido sí se usó); devolver n solo si el turn ya no está en la lista o si se logró sacar.
   Uso: node tools/pruebas/worker/pendiente_devolver_regala_pedido.mjs  (sale con 1 mientras el error exista) */
import { S, limpio, negocio, chat, pedir, turno, usoDia, ok, titulo, fin } from "./andamio.mjs";

titulo("Falla la primera llamada de un turn y otra del mismo turn ya pasó");
limpio(); negocio("b1", { tier: "turbo" });
const T = turno(), f0 = globalThis.fetch;
let B = null;
globalThis.fetch = async (u, init = {}) => {
  if (String(u) === "https://api.anthropic.com/v1/messages" && String(init.body || "").includes("LLAMADA_A")) {
    globalThis.fetch = f0; // solo una vez
    B = await pedir(await chat("b1", { turn: T, messages: [{ role: "user", content: "LLAMADA_B" }] })); // entra mientras A espera a Claude
    globalThis.fetch = f0;
    return new Response(JSON.stringify({ type: "error", error: { type: "overloaded_error" } }), { status: 529 });
  }
  return f0(u, init);
};
const A = await pedir(await chat("b1", { turn: T, messages: [{ role: "user", content: "LLAMADA_A" }] }));
globalThis.fetch = f0;
const tv = (usoDia("b1").tv || []).find((x) => x.t === T);
console.log(`     A: ${A.st} ${JSON.stringify(A.j)} · B: ${B && B.st} vuelta ${B && B.j.vuelta} · n = ${usoDia("b1").n} · T en la lista con r = ${tv && tv.r}`);
ok(A.st === 502 && B && B.st === 200, "escenario armado: A falló (502) y B (mismo turn) respondió");
ok(usoDia("b1").n === 1, "el turn T sigue vivo y ya usó a Claude: tiene que quedar cobrado 1 pedido (n = 1)");
fin();
