// INC-2026-12-14. Ejecuta las funciones de reservas sin un navegador ni conexiones.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const html = readFileSync(new URL("../../../r/index.html", import.meta.url), "utf8");
const desde = html.indexOf('var gpsPendiente='), hasta = html.indexOf('$("how").onclick=', desde);
assert.ok(desde > 0 && hasta > desde);
function mapa(nombres) {
  const nodos = { gps: {}, zones: {}, gpsM: {}, er: {}, zsel: {} };
  const consultas = [];
  const c = {
    P: { zones: nombres.map(n => ({ n })) }, S: { ll: "10,-84", zone: -1 }, STU: null,
    $: id => nodos[id], upd() {},
    setTimeout(fn) { c.vence = fn; return 1 }, clearTimeout() {},
    fetch() { return new Promise(resolve => consultas.push(resolve)) }
  };
  c.window = c;
  runInNewContext(html.slice(desde, hasta), c, { timeout: 1000 });
  async function llega(i, province, status = 200) {
    let leida = false;
    consultas[i]({ ok: status >= 200 && status < 300, status, async json() {
      leida = true; return { address: { province } };
    } });
    await new Promise(resolve => setImmediate(resolve));
    return leida;
  }
  return { c, nodos, llega };
}

test("dos tarifas exactas en la misma dirección requieren elección, sin depender del orden", () => {
  for (const zonas of [["Pavas","San José"],["San José","Pavas"]]) {
    const { c } = mapa(zonas);
    assert.equal(c.zoneFor({ county: "San José", suburb: "Pavas" }), -1);
    assert.equal(c.zoneFor({ county: "Pavas", suburb: "Pavas" }), zonas.indexOf("Pavas"));
    assert.equal(c.zoneFor({ suburb: "Pavas", province: "San José" }), zonas.indexOf("Pavas"));
  }
  assert.equal(mapa(["Limón","Limon"]).c.zoneFor({ province: "Limón" }), -1);
});
test("sin adivinar por fragmentos del nombre o por dos parciales", () => {
  const { c } = mapa(["San José","San José de la Montaña","San Rafael de Heredia","San Rafael de Alajuela"]);
  assert.equal(c.zoneFor({ town: "San José de la Montaña" }), 1);
  assert.equal(c.zoneFor({ town: "San Rafael" }), -1);
  assert.equal(c.zoneFor({ town: "San Josecito" }), -1);
  assert.equal(c.zoneFor({ town: ["San José"] }), -1);
});
test("solo el mapa vigente puede fijar la tarifa", async () => {
  const { c, llega } = mapa(["Cartago", "Heredia"]);
  c.detectZone(10,-84);
  c.S.ll = "9,-83";
  c.detectZone(9,-83);
  await llega(1,"Heredia");
  await llega(0,"Cartago");
  assert.equal(c.S.zone, 1);
  assert.equal(c.S.zll, "9,-83");
});
test("la decisión manual, incluso fuera de cobertura, prevalece", async () => {
  for (const manual of [0, -2]) {
    const { c, nodos, llega } = mapa(["Cartago","Heredia"]);
    c.detectZone(10,-84);
    nodos.zones.onchange({ target: { id: "zsel", value: String(manual) } });
    await llega(0,"Heredia");
    assert.equal(c.S.zone, manual);
    assert.equal(nodos.zsel.value, String(manual));
  }
});
test("no lee cuerpos de error ni respuestas vencidas aun sin AbortController", async () => {
  const { c, llega } = mapa(["Cartago"]);
  for (const [i, status] of [503, 206, 200].entries()) {
    c.detectZone(10,-84);
    if (status === 200) c.vence();
    assert.equal(await llega(i,"Cartago",status), false);
    assert.equal(c.S.zone, -1);
  }
});
