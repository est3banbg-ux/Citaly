// Pruebas de tools/pruebas/criticas-sitio.mjs: qué deja pasar y qué no, con páginas de reservas armadas en una carpeta temporal.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const ACTUAL = fs.readFileSync(path.join(RAIZ, "r/index.html"), "utf8");
const FUNCION = /^function detectZone\([^]*?\n(?=\$\("how"\))/m;
// detectZone() como está publicada el 25 dic 2026 (main 36d2210) y como la deja el cambio de cobros.
const DE_HOY = "function detectZone(lat,lon){if(!(P.zones||[]).length||!window.fetch)return;var m=$(\"gpsM\"),ac=window.AbortController?new AbortController():null,tm_=setTimeout(function(){ac&&ac.abort()},7000);\n  fetch(\"https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=12&addressdetails=1&accept-language=es&lat=\"+lat+\"&lon=\"+lon,ac?{signal:ac.signal}:{}).then(function(r){return r.json()}).then(function(j){clearTimeout(tm_);var a=j&&j.address;if(!a)return;\n    var place=a.county||a.city||a.town||a.municipality||a.state||\"\",i=zoneFor(a);place=String(place).replace(/^(Cant[oó]n|Provincia de)\\s+/i,\"\");\n    if(i>=0){setZone(i,place);m.textContent=\"✓ Ubicación lista · detectamos tu zona: \"+P.zones[i].n}\n    else if(place){setZone(-2,place);m.textContent=\"✓ Ubicación lista · estás en \"+place}},function(){clearTimeout(tm_)}).catch(function(){})}\n";
const ARREGLADA = "function detectZone(lat,lon){if(!(P.zones||[]).length||!window.fetch)return;var m=$(\"gpsM\"),ac=window.AbortController?new AbortController():null,tm_=setTimeout(function(){ac&&ac.abort()},7000);\n  fetch(\"https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=12&addressdetails=1&accept-language=es&lat=\"+lat+\"&lon=\"+lon,ac?{signal:ac.signal}:{}).then(function(r){return r.ok?r.json():null}).then(function(j){clearTimeout(tm_);var a=j&&j.address;if(!a||typeof a!==\"object\")return;\n    var place=a.county||a.city||a.town||a.municipality||a.state||\"\",i=zoneFor(a);place=String(place).replace(/^(Cant[oó]n|Provincia de)\\s+/i,\"\");\n    if(i>=0){setZone(i,place);m.textContent=\"✓ Ubicación lista · detectamos tu zona: \"+P.zones[i].n}\n    else if(place){S.zq=place;m.textContent=\"✓ Ubicación lista · estás en \"+place+\". Elige tu zona en la lista 👇\"}}/* INC-2026-12-14: lo automático confirma, nunca rechaza; si el mapa cambia, el cliente elige */,function(){clearTimeout(tm_)}).catch(function(){})}\n";
const con = (f) => ACTUAL.replace(FUNCION, () => f);

function correr(codigo, publicado = codigo) { // código = r/index.html del repo; publicado = el de la carpeta que se revisa
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "criticas-sitio-"));
  try {
    for (const [base, txt] of [[d, codigo], [path.join(d, "dist"), publicado]]) { fs.mkdirSync(path.join(base, "r"), { recursive: true }); fs.writeFileSync(path.join(base, "r/index.html"), txt); }
    const r = spawnSync(process.execPath, [path.join(RAIZ, "tools/pruebas/criticas-sitio.mjs"), "dist"], { cwd: d, encoding: "utf8" });
    return { codigo: r.status, txt: r.stdout + r.stderr };
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
}

test("la página de hoy pasa y dice cuáles son las dos conocidas", () => {
  const r = correr(con(DE_HOY));
  assert.equal(r.codigo, 0, r.txt);
  assert.match(r.txt, /80 de 82 bien; 2 conocidas/);
  assert.match(r.txt, /nunca marca «fuera de zona»/);
  assert.match(r.txt, /no es 200 no se lee/);
});
test("con el arreglo del cambio de cobros se exigen y pasan las 82", () => {
  const r = correr(con(ARREGLADA));
  assert.equal(r.codigo, 0, r.txt);
  assert.match(r.txt, /82 de 82 bien/);
  assert.doesNotMatch(r.txt, /conocidas/);
});
test("cualquier otra falla detiene, aunque también estén las dos conocidas", () => {
  const rota = con(DE_HOY).replaceAll("function zoneFor(", "function zoneForX(");
  assert.notEqual(rota, con(DE_HOY));
  assert.equal(correr(rota).codigo, 1);
  assert.equal(correr(con(DE_HOY).replace(/,7000\)/g, ",70000)")).codigo, 1);
});
test("si la función cambió y sigue con el defecto, ya no se deja pasar", () => {
  assert.equal(correr(con(DE_HOY.replace("Ubicación lista · estás en", "Listo, estás en"))).codigo, 1);
  // el código ya está arreglado, pero la carpeta que se iba a publicar trae la función vieja
  assert.equal(correr(con(ARREGLADA), con(DE_HOY)).codigo, 1);
});
test("si las críticas no llegan a correr, no se da por bueno", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "criticas-sitio-"));
  try {
    fs.mkdirSync(path.join(d, "r")); fs.writeFileSync(path.join(d, "r/index.html"), con(DE_HOY));
    assert.equal(spawnSync(process.execPath, [path.join(RAIZ, "tools/pruebas/criticas-sitio.mjs"), "no-existe"], { cwd: d }).status, 1);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
