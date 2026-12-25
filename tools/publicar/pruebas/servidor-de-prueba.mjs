// Servidor estático mínimo para las pruebas de regresión de las comprobaciones
// HTTP. Sirve una carpeta y permite activar un defecto por vez. Todo el
// contenido es sintético.

import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const TIPOS = {
  css: "text/css",
  html: "text/html; charset=utf-8",
  jpg: "image/jpeg",
  js: "text/javascript",
  json: "application/json",
  md: "text/markdown",
  png: "image/png",
  svg: "image/svg+xml",
  txt: "text/plain; charset=utf-8",
  webp: "image/webp",
  xml: "application/xml",
};

// "defecto" admite:
//   alPedir(req, res, ruta, responder) -> true si ya respondió. Recibe la ruta
//   cruda (req.url) y la ruta normalizada.
export function servidor(carpeta, defecto = {}) {
  const noEncontrado = () => fs.readFileSync(path.join(carpeta, "404.html"));
  const s = http.createServer((req, res) => {
    const responder = (estado, cuerpo, tipo = "text/html; charset=utf-8", extra = {}) => {
      res.writeHead(estado, { "content-type": tipo, ...extra });
      res.end(req.method === "HEAD" ? undefined : cuerpo);
    };
    let ruta;
    try {
      ruta = decodeURIComponent(req.url.split("?")[0]);
    } catch {
      return responder(400, "dirección inválida", "text/plain");
    }
    ruta = path.posix.normalize(ruta.replace(/\\/g, "/"));
    if (defecto.alPedir && defecto.alPedir(req, res, ruta, responder, carpeta) === true) return;
    const abs = path.join(carpeta, ruta);
    if (!abs.startsWith(carpeta)) return responder(400, "dirección inválida", "text/plain");
    if (ruta === "/_headers") return responder(404, noEncontrado());
    const intentos = ruta.endsWith("/") ? [path.join(abs, "index.html")] : [abs, abs + ".html", path.join(abs, "index.html")];
    for (const a of intentos) {
      if (fs.existsSync(a) && fs.statSync(a).isFile()) {
        const ext = a.slice(a.lastIndexOf(".") + 1);
        return responder(200, fs.readFileSync(a), TIPOS[ext] ?? "application/octet-stream");
      }
    }
    return responder(404, noEncontrado());
  });
  return new Promise((resolve) =>
    s.listen(0, "127.0.0.1", () =>
      resolve({
        base: `http://127.0.0.1:${s.address().port}`,
        cerrar: () =>
          new Promise((r) => {
            s.closeAllConnections?.();
            s.close(() => r());
          }),
        apagar: () => {
          s.closeAllConnections?.();
          s.close();
        },
      }),
    ),
  );
}
