#!/usr/bin/env node
// Backend simulado del staging: reemplaza al Worker de producción (asistente, avisos, WhatsApp, pagos, correos).
// Responde a todo con datos fijos, no llama a nadie y anota cada pedido. Solo escucha en 127.0.0.1.
//   node tools/staging/simulados/backend.mjs [--puerto 8788] [--registro /tmp/citaly-staging-backend.jsonl]
import http from "node:http";
import fs from "node:fs";
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const PUERTO = +arg("--puerto", 8788), REG = arg("--registro", "/tmp/citaly-staging-backend.jsonl");
const RESP = {
  "/ia": { ok: true, simulado: true, text: "Respuesta simulada del asistente (staging)." },
  "/push": { ok: true, simulado: true, enviados: 0 },
};
const srv = http.createServer((req, res) => {
  let cuerpo = "";
  req.on("data", (c) => { if (cuerpo.length < 20000) cuerpo += c; });
  req.on("end", () => {
    const u = new URL(req.url, "http://127.0.0.1");
    fs.appendFileSync(REG, JSON.stringify({ t: Date.now(), m: req.method, ruta: u.pathname, bytes: cuerpo.length }) + "\n");
    const h = { "content-type": "application/json", "access-control-allow-origin": req.headers.origin || "*", "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS", "x-citaly-entorno": "staging-simulado" };
    if (req.method === "OPTIONS") { res.writeHead(204, h); return res.end(); }
    const r = RESP[u.pathname] || { ok: true, simulado: true, ruta: u.pathname };
    res.writeHead(200, h); res.end(JSON.stringify(r));
  });
});
srv.listen(PUERTO, "127.0.0.1", () => console.log("backend simulado en http://127.0.0.1:" + PUERTO));
