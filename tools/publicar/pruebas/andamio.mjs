// Árbol de mentira para las pruebas del generador. Todo el contenido es
// sintético: no hay nombres, direcciones ni datos de negocios reales.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

export const NEGOCIO = "negocio-de-prueba";
export const MARCA_INTERNA = "MARCA-INTERNA-DE-PRUEBA-0001";

export function configBase() {
  return {
    version: 1,
    sitio: "https://sitio-de-prueba.example",
    lista: "tools/publicar/permitidos.txt",
    cabeceras: "tools/publicar/cabeceras.txt",
    negocios: {
      manifiesto: "tools/seo-slugs.json",
      patron: "^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$",
      archivos: ["index.html", "og.jpg", "reservar.html"],
      reservados: ["app", "admin", "img", "docs", "tools", "webhook", "404"],
    },
    internos: [".github/", ".gitignore", "GUIA.md", "docs/", "reglas.rules", "tools/", "webhook/", "wrangler.toml"],
    extensiones: ["css", "html", "jpg", "js", "json", "png", "svg", "txt", "webp", "xml"],
    nombres_prohibidos: ["(^|/)\\.(?!well-known/)", "(^|/)_", "\\.(md|rules|py|mjs|yml|env|pem|key|map)$", "(secret|credential)"],
    requeridos: ["404.html", "index.html"],
    centinelas: [{ archivo: "GUIA.md", texto: MARCA_INTERNA }],
    limites: { archivos: 20000, bytes_por_archivo: 26214400 },
    revisar_referencias: ["css", "html", "js", "json", "svg", "txt", "xml"],
    referencias_exentas: [],
  };
}

export function listaBase() {
  return [".well-known/assetlinks.json", "404.html", "app/index.html", "app/sw.js", "cfg.js", "img/logo.png", "index.html", "robots.txt"];
}

export function archivosBase() {
  return {
    "index.html": '<!doctype html><a href="app/">Entrar</a><img src="img/logo.png"><script src="cfg.js"></script>',
    "404.html": "<!doctype html><title>No encontrado</title>",
    "cfg.js": 'window.CFG = { api: "https://api.sitio-de-prueba.example" };',
    "robots.txt": "User-agent: *\nAllow: /\n",
    "app/index.html": '<!doctype html><script src="../cfg.js"></script>',
    "app/sw.js": "self.addEventListener('fetch', () => {});",
    "img/logo.png": Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]),
    ".well-known/assetlinks.json": "[]",
    [`${NEGOCIO}/index.html`]: '<!doctype html><script src="../cfg.js"></script>',
    [`${NEGOCIO}/reservar.html`]: "<!doctype html>",
    [`${NEGOCIO}/og.jpg`]: Buffer.from([0xff, 0xd8, 0xff, 9, 9, 9]),
    "GUIA.md": `# Guía interna de prueba\n${MARCA_INTERNA}\n`,
    "reglas.rules": "reglas de prueba\n",
    "docs/nota.md": "nota interna de prueba\n",
    "webhook/worker.js": "export default {};\n",
    ".github/workflows/flujo.yml": "name: prueba\n",
    ".gitignore": "/dist/\n/.publicar/\n",
    "tools/seo-slugs.json": JSON.stringify([NEGOCIO]),
    "tools/publicar/cabeceras.txt": "https://:version.:subdomain.workers.dev/*\n  X-Robots-Tag: noindex\n",
  };
}

// Crea el árbol en una carpeta temporal. "cambios" permite agregar archivos
// (valor texto o Buffer), quitarlos (valor null) y ajustar config y lista.
export function crearArbol({ archivos = {}, config = (c) => c, lista = (l) => l, git = false } = {}) {
  const raiz = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "publicar-prueba-")));
  const todo = { ...archivosBase(), ...archivos };
  const cfg = config(configBase());
  const rutas = lista(listaBase());
  todo["tools/publicar/config.json"] = typeof cfg === "string" ? cfg : JSON.stringify(cfg, null, 1);
  todo["tools/publicar/permitidos.txt"] = typeof rutas === "string" ? rutas : rutas.join("\n") + "\n";
  for (const [rel, contenido] of Object.entries(todo)) {
    if (contenido === null) continue;
    escribir(raiz, rel, contenido);
  }
  if (git) {
    correrGit(raiz, ["init", "-q"]);
    correrGit(raiz, ["add", "-A"]);
    correrGit(raiz, ["-c", "user.name=prueba", "-c", "user.email=prueba@sitio-de-prueba.example", "commit", "-q", "-m", "inicial"]);
  }
  return raiz;
}

export function escribir(raiz, rel, contenido) {
  const abs = path.join(raiz, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, contenido);
}

export function correrGit(raiz, args) {
  return execFileSync("git", ["-C", raiz, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

export function borrar(raiz) {
  fs.rmSync(raiz, { recursive: true, force: true });
}

export function listarArchivos(dir) {
  const salida = [];
  const pila = [""];
  while (pila.length) {
    const rel = pila.pop();
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const hijo = rel === "" ? e.name : `${rel}/${e.name}`;
      if (e.isDirectory()) pila.push(hijo);
      else salida.push(hijo);
    }
  }
  return salida.sort();
}

export function codigos(res) {
  return [...new Set(res.errores.map((e) => e.codigo))].sort();
}
