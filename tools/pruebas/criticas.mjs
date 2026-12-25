// Pruebas críticas rápidas (sin navegador, menos de 1 s, sin red ni créditos). Protocolo de incidentes de Citaly.
// Bloquean la publicación si fallan: las corre el gancho pre-push (tools/hooks/pre-push) y el flujo de despliegue.
//
//   node tools/pruebas/criticas.mjs            → revisa el código del repo
//   node tools/pruebas/criticas.mjs dist       → revisa lo que se va a publicar (carpeta armada)
//
// Cada regla nace de un incidente del registro (Citaly-Coordinacion: seguridad/incidentes/REGISTRO.md). Si agregás una, anotá cuál.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const raiz = process.argv[2] || ".";
const fallas = [];
let revisadas = 0;
const ok = (nombre, cond, detalle = "") => { revisadas++; if (!cond) fallas.push(nombre + (detalle ? " — " + detalle : "")); };

// Saca una función declarada en el HTML. Si hay varias con el mismo nombre en el mismo script, JS usa la última: aquí también.
export function funcion(src, nombre) {
  let ini = -1, i = 0;
  const marca = "function " + nombre + "(";
  while ((i = src.indexOf(marca, i)) >= 0) { ini = i; i += marca.length; }
  if (ini < 0) return null;
  let prof = 0, j = src.indexOf("{", ini), enTexto = null;
  for (; j < src.length; j++) {
    const c = src[j];
    if (enTexto) { if (c === "\\") { j++; continue; } if (c === enTexto) enTexto = null; continue; }
    if (c === '"' || c === "'" || c === "`") { enTexto = c; continue; }
    if (c === "/" && src[j - 1] !== "\\" && /[(,=:!&|?{};]\s*$/.test(src.slice(Math.max(0, j - 3), j))) { // expresión regular
      for (j++; j < src.length && src[j] !== "/"; j++) { if (src[j] === "\\") j++; else if (src[j] === "[") { while (src[++j] !== "]") if (src[j] === "\\") j++; } }
      continue;
    }
    if (c === "{") prof++;
    else if (c === "}" && --prof === 0) return src.slice(ini, j + 1);
  }
  return null;
}

// ---- INC-2026-12-14: zona a domicilio por provincia (el mapa cambió `state` por `province`) ----
export const PROVINCIAS = [["San José", "Desamparados"], ["Alajuela", "Grecia"], ["Cartago", "Paraíso"], ["Heredia", "Santo Domingo"],
  ["Guanacaste", "Liberia"], ["Puntarenas", "Esparza"], ["Limón", "Pococí"]];
export const CLAVES_PROVINCIA = ["state", "province", "region", "state_district"];

const pagina = readFileSync(join(raiz, "r", "index.html"), "utf8");
const zoneFor = funcion(pagina, "zoneFor"), nrm = funcion(pagina, "nrm"), detectZone = funcion(pagina, "detectZone");
ok("reservas: existe zoneFor()", !!zoneFor);
ok("reservas: existe nrm()", !!nrm);
ok("reservas: existe detectZone()", !!detectZone);
if (zoneFor && nrm) {
  const probar = (zonas, a) => { const c = { P: { zones: zonas } }; vm.runInNewContext(nrm + "\n" + zoneFor + "\nr=zoneFor(a)", Object.assign(c, { a })); return c.r; };
  const porProvincia = PROVINCIAS.map(([p]) => ({ n: "Provincia de " + p }));
  const soloNombre = PROVINCIAS.map(([p]) => ({ n: p }));
  const porCanton = PROVINCIAS.map(([, c]) => ({ n: c }));
  PROVINCIAS.forEach(([prov, canton], i) => {
    for (const k of CLAVES_PROVINCIA) {
      for (const nombre of new Set([prov, prov.normalize("NFD").replace(/[̀-ͯ]/g, "")])) {
        ok(`zona: ${prov} en «${k}» (${nombre})`, probar(porProvincia, { county: canton, [k]: nombre }) === i);
      }
      ok(`zona: ${prov} en «${k}», zona sin «Provincia de»`, probar(soloNombre, { county: canton, [k]: prov }) === i);
    }
    ok(`zona por cantón: ${canton}`, probar(porCanton, { county: canton, province: prov }) === i);
  });
  for (const [prov, canton] of PROVINCIAS.slice(4)) {
    ok(`fuera de zona: ${prov} no cae en otra`, probar(porProvincia.slice(0, 4), { county: canton, province: prov }) === -1);
  }
  ok("zona: dirección vacía no revienta", probar(porProvincia, {}) === -1);
}
// Lo automático confirma, nunca rechaza: si el mapa manda algo que no entendemos, el cliente elige en la lista.
if (detectZone) {
  ok("detección: nunca marca «fuera de zona» por su cuenta", !/setZone\(\s*-2/.test(detectZone), "detectZone() no puede llamar setZone(-2)");
  ok("detección: se rinde a los 7 s como máximo", /AbortController/.test(detectZone) && /,\s*7000\)/.test(detectZone));
  ok("detección: una respuesta que no es 200 no se lee", /r\.ok/.test(detectZone));
  ok("detección: un error de red no rompe la página", /\.catch\(/.test(detectZone));
}

if (fallas.length) {
  console.error(`criticas.mjs: ${fallas.length} de ${revisadas} FALLAN (bloquea la publicación):\n- ` + fallas.join("\n- "));
  process.exit(1);
}
console.log(`criticas.mjs: ${revisadas} de ${revisadas} bien`);
