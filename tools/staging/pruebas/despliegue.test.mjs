// Pruebas del flujo de despliegue (.github/workflows/desplegar.yml) sin GitHub ni Cloudflare: lee el YAML (con Python, que
// trae el lector) y comprueba las garantías que el flujo promete. node --test tools/staging/pruebas/despliegue.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { spawnSync } from "node:child_process";

const RAIZ = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..", "..", "..");
const lee = (rel) => JSON.parse(spawnSync("python3", ["-I", "-c", "import yaml,json,sys;print(json.dumps(yaml.safe_load(open(sys.argv[1]))))", path.join(RAIZ, rel)], { encoding: "utf8" }).stdout);
const F = lee(".github/workflows/desplegar.yml");
const ON = F.on ?? F[true]; // PyYAML lee la clave «on» como booleano
const PASOS = F.jobs.sitio.steps;
const paso = (n) => PASOS.find((s) => s.name === n);

test("se dispara a mano, con push a main y llamado por los bots; permisos de solo lectura", () => {
  assert.deepEqual(Object.keys(ON).sort(), ["push", "workflow_call", "workflow_dispatch"]);
  assert.deepEqual(ON.workflow_call.inputs.por_bot, { description: ON.workflow_call.inputs.por_bot.description, type: "boolean", default: false });
  assert.deepEqual(ON.push.branches, ["main"]);
  // los bots solo lo llaman cuando confirmaron algo; dicen que son un bot y NO heredan los secretos: pasan solo los dos de Cloudflare.
  // (25 dic) Sin pasarlos, el flujo llamado los recibe vacíos y el despliegue de los bots se queda en «falta el secreto».
  const PASA = { CF_TOKEN_STAGING: "${{ secrets.CF_TOKEN_STAGING }}", CF_TOKEN_PRODUCCION: "${{ secrets.CF_TOKEN_PRODUCCION }}" };
  assert.deepEqual(Object.keys(ON.workflow_call.secrets).sort(), Object.keys(PASA).sort());
  for (const [f, j] of [[".github/workflows/seo.yml", "gen"], [".github/workflows/novedades.yml", "generar"]]) {
    const w = lee(f), d = w.jobs.desplegar;
    assert.equal(d.uses, "./.github/workflows/desplegar.yml"); assert.deepEqual(d.secrets, PASA, f + ": pasa los dos tokens por su nombre, sin «inherit»");
    assert.deepEqual(d.with, { por_bot: true });
    assert.equal(d.if, `needs.${j}.outputs.cambio == 'si'`); assert.equal(w.jobs[j].outputs.cambio, "${{ steps.subir.outputs.cambio }}");
    assert.equal(w.jobs[j]["timeout-minutes"], 10);
  }
  assert.equal(lee(".github/workflows/seo.yml").jobs.gen["runs-on"], "ubuntu-latest", "centinela del publicador");
  assert.deepEqual(ON.workflow_dispatch.inputs.destino.options, ["solo-construir", "staging", "produccion"]);
  assert.equal(ON.workflow_dispatch.inputs.destino.default, "solo-construir");
  assert.deepEqual(F.permissions, { contents: "read" });
  assert.equal(PASOS[0].with["persist-credentials"], false);
});
test("los tokens de Cloudflare solo aparecen en el paso que despliega, cada uno en su destino", () => {
  const conToken = PASOS.filter((s) => JSON.stringify(s).includes("secrets."));
  assert.deepEqual(conToken.map((s) => s.name), ["Desplegar a staging (citaly-web-staging)", "Desplegar a producción (citaly-web, sin dominio)"]);
  assert.match(JSON.stringify(conToken[0]), /CF_TOKEN_STAGING/); assert.doesNotMatch(JSON.stringify(conToken[0]), /PRODUCCION/);
  assert.match(JSON.stringify(conToken[1]), /CF_TOKEN_PRODUCCION/); assert.doesNotMatch(JSON.stringify(conToken[1]), /STAGING/);
  assert.equal(F.env, undefined); assert.ok(!JSON.stringify(F.jobs.sitio.env).includes("secrets."));
  // armar.mjs corre antes del despliegue y SIN el token en el entorno (se negaría si lo viera)
  const i = PASOS.indexOf(paso("Armar la copia aislada y probarla (staging)"));
  assert.ok(i >= 0 && i < PASOS.indexOf(conToken[0])); assert.equal(PASOS[i].env, undefined);
});
test("cada despliegue tiene su condición, y producción comprueba el sello y que no haya rutas", () => {
  assert.equal(paso("Desplegar a staging (citaly-web-staging)").if, "steps.destino.outputs.destino == 'staging'");
  assert.equal(paso("Desplegar a producción (citaly-web, sin dominio)").if, "steps.destino.outputs.destino == 'produccion'");
  const prev = paso("Comprobar otra vez la carpeta justo antes de producción");
  assert.match(prev.run, /--comprobar/); assert.match(prev.run, /la salida cambió/);
  assert.match(prev.run, /node tools\/publicar\/despliegue\.mjs --config wrangler\.toml --destino produccion --commit "\$COMMIT"/);
  assert.equal(prev.env.COMMIT, "${{ steps.commit.outputs.commit }}");
  assert.ok(PASOS.indexOf(prev) === PASOS.indexOf(paso("Desplegar a producción (citaly-web, sin dominio)")) - 1);
});
test("versiones fijas de Wrangler y del SDK", () => {
  assert.match(F.jobs.sitio.env.WRANGLER_VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(F.jobs.sitio.env.FIREBASE_SDK_VERSION, "10.12.2");
});
function destino(ENTRADA, REF, VARIABLE = "") {
  const out = path.join(fs.mkdtempSync("/tmp/cz-dest-"), "out");
  const r = spawnSync("bash", ["-e", "-c", paso("Destino").run], { env: { PATH: process.env.PATH, ENTRADA, VARIABLE, REF, GITHUB_OUTPUT: out }, encoding: "utf8" });
  return { code: r.status, salida: fs.existsSync(out) ? fs.readFileSync(out, "utf8").trim() : "", err: r.stdout + r.stderr };
}
test("destino: valores válidos pasan; producción solo desde main; lo demás se niega", () => {
  assert.deepEqual([destino("staging", "refs/heads/sec01/ola1").code, destino("staging", "refs/heads/sec01/ola1").salida], [0, "destino=staging"]);
  assert.equal(destino("solo-construir", "refs/heads/x").code, 0);
  assert.equal(destino("produccion", "refs/heads/main").salida, "destino=produccion");
  const r = destino("produccion", "refs/heads/rama"); assert.notEqual(r.code, 0); assert.match(r.err, /solo se despliega desde main/);
  assert.notEqual(destino("prod; rm -rf /", "refs/heads/main").code, 0);
  // disparos automáticos: sin entrada manda la variable del repo; sin variable, solo construye
  assert.equal(destino("", "refs/heads/main").salida, "destino=solo-construir");
  assert.equal(destino("", "refs/heads/main", "produccion").salida, "destino=produccion");
  assert.equal(destino("solo-construir", "refs/heads/main", "produccion").salida, "destino=solo-construir", "lo manual manda sobre la variable");
  assert.notEqual(destino("", "refs/heads/main", "cualquier-cosa").code, 0);
});
test("llamado por un bot construye lo último de main, no el commit que lo disparó", () => {
  // (16 dic) por la entrada explícita «por_bot», no por el nombre del flujo (que en un llamado es el del que llama)
  assert.equal(PASOS[0].with.ref, "${{ inputs.por_bot && 'main' || github.sha }}");
  assert.equal(paso("Destino").env.REF, "${{ inputs.por_bot && 'refs/heads/main' || github.ref }}");
  assert.doesNotMatch(JSON.stringify(F), /github\.workflow/, "ya nada depende del nombre del flujo");
});
test("configuraciones de Wrangler: producción sin dirección pública ni rutas; staging en su propio Worker", () => {
  const prod = fs.readFileSync(path.join(RAIZ, "wrangler.toml"), "utf8"), stg = fs.readFileSync(path.join(RAIZ, "tools/staging/wrangler.remoto.toml"), "utf8");
  assert.match(prod, /^name = "citaly-web"$/m); assert.match(prod, /^workers_dev = false$/m); assert.match(prod, /^preview_urls = false$/m);
  assert.doesNotMatch(prod, /^\s*(route|routes)\s*=/m); assert.doesNotMatch(prod, /^\s*main\s*=/m);
  assert.match(stg, /^name = "citaly-web-staging"$/m); assert.match(stg, /^preview_urls = false$/m); assert.doesNotMatch(stg, /^\s*(route|routes)\s*=/m);
  assert.doesNotMatch(stg, /^\s*main\s*=/m);
});
test("(15 dic) las pruebas críticas corren sobre el código, la salida armada Y la copia de staging ya transformada, antes de desplegar", () => {
  assert.match(paso("Pruebas críticas (bloquean toda publicación; protocolo de incidentes)").run, /criticas-sitio\.mjs\s*\n\s*node tools\/pruebas\/criticas-sitio\.mjs dist/);
  const stg = paso("Armar la copia aislada y probarla (staging)").run;
  const i = stg.indexOf("armar.mjs"), j = stg.indexOf('criticas-sitio.mjs "$RUNNER_TEMP/stg/salida"');
  assert.ok(i >= 0 && j > i, "criticas sobre $RUNNER_TEMP/stg/salida después de armar");
});

// ---------- 16 dic: revisión 19 de Codex ----------
test("los tokens son secretos de ENTORNO: el trabajo declara el entorno de su destino", () => {
  assert.equal(F.jobs.sitio.environment, "${{ inputs.destino || vars.CITALY_DESPLIEGUE || 'solo-construir' }}");
});
test("configuración interpretada: staging y producción pasan por despliegue.mjs; ya no hay greps sobre wrangler.toml", () => {
  const stg = paso("Armar la copia aislada y probarla (staging)").run;
  assert.match(stg, /despliegue\.mjs --config "\$RUNNER_TEMP\/stg\/wrangler\.toml" --destino staging --directorio "\$RUNNER_TEMP\/stg\/salida" --commit/);
  assert.doesNotMatch(JSON.stringify(PASOS), /grep -q '\^name/);
  const i = PASOS.indexOf(paso("Commit efectivo (lo que de verdad se construye y se despliega)"));
  assert.ok(i > PASOS.indexOf(paso("Destino")) && i < PASOS.indexOf(paso("Construir en modo estricto y comprobar")), "el commit se fija antes de construir");
});
function commit(env, ghSha) {
  const bin = fs.mkdtempSync("/tmp/cz-gh-"); fs.writeFileSync(path.join(bin, "gh"), `#!/bin/sh\necho ${ghSha || "x"}\n`, { mode: 0o755 });
  const out = path.join(fs.mkdtempSync("/tmp/cz-co-"), "o"), sum = out + ".s";
  const r = spawnSync("bash", ["-e", "-c", paso("Commit efectivo (lo que de verdad se construye y se despliega)").run], { cwd: RAIZ, encoding: "utf8",
    env: { PATH: bin + ":" + process.env.PATH, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: sum, REPO: "x/y", GH_TOKEN: "t", ...env } });
  return { code: r.status, salida: fs.existsSync(out) ? fs.readFileSync(out, "utf8").trim() : "", err: r.stdout + r.stderr };
}
test("commit efectivo: manual = el commit pedido; bot = la punta de main en ese momento; si no calza, no sigue", () => {
  const head = spawnSync("git", ["rev-parse", "HEAD"], { cwd: RAIZ, encoding: "utf8" }).stdout.trim(), otro = "0".repeat(40);
  assert.deepEqual([commit({ POR_BOT: "no", PEDIDO: head }).code, commit({ POR_BOT: "no", PEDIDO: head }).salida], [0, "commit=" + head]);
  const r = commit({ POR_BOT: "no", PEDIDO: otro }); assert.notEqual(r.code, 0); assert.match(r.err, /se sacó/);
  assert.equal(commit({ POR_BOT: "si" }, head).code, 0);
  const b = commit({ POR_BOT: "si" }, otro); assert.notEqual(b.code, 0); assert.match(b.err, /main cambió mientras se construía/);
});

// ---------- 25 dic: sobre el candidato unido ----------
test("el Node del flujo alcanza para el Wrangler fijado (4.173.1 pide 22.19 o más; con 20 no arranca)", () => {
  assert.equal(F.jobs.sitio.env.WRANGLER_VERSION, "4.173.1", "si cambia Wrangler, revisar qué Node pide");
  assert.equal(PASOS.find((s) => /setup-node/.test(s.uses || "")).with["node-version"], 22);
});
const REV = PASOS.find((s) => /^Revisar lo publicado/.test(s.name || ""));
function revisa(al) { // corre el paso de verdad, con un curl de mentira: al = [código, tipo, cuerpo]
  const d = fs.mkdtempSync("/tmp/cz-pub-"); fs.mkdirSync(path.join(d, "bin")); fs.writeFileSync(path.join(d, "al"), al[2]);
  fs.writeFileSync(path.join(d, "bin", "curl"), `#!/bin/bash
o=; w=; u=; while [ $# -gt 0 ]; do case "$1" in -o) o=$2; shift;; -w) w=$2; shift;; --max-time) shift;; http*) u=$1;; esac; shift; done
case "$u" in */r/) cat "${path.join(RAIZ, "r/index.html")}" > "$o";; */assetlinks.json) [ ${al[0]} -lt 400 ] || exit 22; cat "${path.join(d, "al")}" > "$o"; [ -z "$w" ] || printf '%s' "${al[0]} ${al[1]}";; *) : > "$o";; esac
`, { mode: 0o755 });
  const r = spawnSync("bash", ["-e", "-c", REV.run], { cwd: RAIZ, encoding: "utf8", env: { PATH: path.join(d, "bin") + ":" + process.env.PATH, RUNNER_TEMP: d, URL: "https://sitio.example", SELLO: "x", ESPERA_PUBLICACION: "0" } });
  return { code: r.status, txt: r.stdout + r.stderr };
}
test("después de publicar: assetlinks.json tiene que salir con 200, como JSON y con la app de Android", () => {
  const bueno = fs.readFileSync(path.join(RAIZ, ".well-known/assetlinks.json"), "utf8"), J = "application/json";
  assert.deepEqual([revisa([200, J, bueno]).code, revisa([200, J + "; charset=utf-8", bueno]).code], [0, 0]);
  for (const [al, que] of [[[200, "text/html", bueno], /no sale como JSON/], [[200, "application/octet-stream", bueno], /no sale como JSON/], [[301, J, bueno], /no sale como JSON/], [[404, J, bueno], /no responde/],
    [[200, J, "<html>"], /no trae la app/], [[200, J, "[]"], /no trae la app/], [[200, J, "{}"], /no trae la app/]]) { const r = revisa(al); assert.notEqual(r.code, 0, JSON.stringify(al).slice(0, 60)); assert.match(r.txt, que); }
});
// (25 dic, dictamen fdfe190) Corre el paso «subir» de los bots tal como está, con un git de mentira que falla donde se le diga.
test("si el bot no logra subir, su paso queda en rojo y no llama al despliegue", () => {
  for (const [f, j] of [["seo.yml", "gen"], ["novedades.yml", "generar"]]) {
    const run = lee(".github/workflows/" + f).jobs[j].steps.find((s) => s.id === "subir").run;
    for (const falla of ["nada", "sin-cambios", "commit", "pull", "push"]) {
      const d = fs.mkdtempSync("/tmp/cz-bot-"), sal = path.join(d, "sal"), reg = path.join(d, "reg"); fs.mkdirSync(path.join(d, "bin")); fs.writeFileSync(sal, ""); fs.writeFileSync(reg, "");
      fs.writeFileSync(path.join(d, "bin/git"), `#!/bin/bash
echo "$1" >> "${reg}"
[ "$1" != diff ] || { [ "${falla}" = sin-cambios ]; exit; }
[ "$1" != "${falla}" ]
`, { mode: 0o755 });
      fs.writeFileSync(path.join(d, "bin/sleep"), "#!/bin/bash\n", { mode: 0o755 });
      const r = spawnSync("bash", ["-e", "-c", run], { cwd: d, encoding: "utf8", env: { PATH: path.join(d, "bin") + ":" + process.env.PATH, GITHUB_OUTPUT: sal } }), dijo = fs.readFileSync(sal, "utf8").trim(), hizo = fs.readFileSync(reg, "utf8");
      const espera = { nada: [0, "cambio=si"], "sin-cambios": [0, "cambio=no"] }[falla] || [1, ""];
      assert.deepEqual([r.status, dijo], espera, `${f}, falla ${falla}`);
      if (falla !== "nada" && falla !== "push") assert.doesNotMatch(hizo, /^push$/m, `${f}, falla ${falla}: no sube`);
      fs.rmSync(d, { recursive: true, force: true });
    }
  }
});
