// Vista previa protegida del sitio (Worker aparte, citaly-web-previa). Sirve los MISMOS archivos que producción, sin cambiarles
// ni una letra, pero solo a quien trae la clave. No toca el dominio ni a citaly-web. Se borra después del corte.
//
// - Pide la clave antes de enseñar nada, también los archivos sueltos: wrangler.toml lleva run_worker_first = true.
// - La clave es el secreto CLAVE_PREVIA (20 letras o más). Sin ella, o si es corta, queda CERRADA para todos (503).
// - Nada se indexa ni se guarda en el camino: noindex y no-store en todas las respuestas.
// - SOLO LEE. Las páginas hablan con el Firebase de verdad desde el navegador; la cabecera Content-Security-Policy deja pasar solo el
//   canal de lectura de Firestore (Listen). Escribir, iniciar sesión, el Worker de Citaly, los avisos y el píxel de Meta
//   no salen del navegador. Así, reservar o entrar desde aquí no llega a ningún lado.
//
// Este archivo exporta SOLO el Worker: el motor de Cloudflare rechaza uno que exporte otras cosas (pasó con la vigilancia).
const FIRESTORE_LEER = "https://firestore.googleapis.com/google.firestore.v1.Firestore/Listen/"; // la barra final: solo lo que cuelga de ahí
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.gstatic.com/firebasejs/", // sin connect.facebook.net: no cuenta visitas ni reservas
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "frame-src 'self' https://www.youtube-nocookie.com https://www.tiktok.com https://www.facebook.com/plugins/",
  "connect-src 'self' " + FIRESTORE_LEER,
  "worker-src 'none'", // la app no se instala desde aquí ni deja una copia guardada
  "form-action 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'",
].join("; ");
const LARGO_MINIMO = 20;

function sello(h) {
  h.set("x-robots-tag", "noindex, nofollow"); h.set("cache-control", "private, no-store");
  h.append("content-security-policy", CSP); // append: si algún día el sitio trae la suya, valen las dos
  return h;
}
const aviso = (estado, texto, mas = {}) => new Response(texto + "\n", { status: estado, headers: sello(new Headers({ "content-type": "text/plain; charset=utf-8", ...mas })) });

async function igual(a, b) { // compara huellas del mismo largo, sin decir por el tiempo cuántas letras iban bien
  const [x, y] = (await Promise.all([a, b].map((t) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))))).map((h) => new Uint8Array(h));
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}
function claveDe(req) { // «Basic usuario:clave». El usuario da igual
  const m = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(req.headers.get("authorization") || "");
  if (!m) return null;
  try { const t = new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))), i = t.indexOf(":"); return i < 0 ? null : t.slice(i + 1); } catch { return null; }
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), buena = env.CLAVE_PREVIA;
    if (u.protocol !== "https:") { u.protocol = "https:"; return aviso(308, "Usar https", { location: u.href }); } // la clave nunca viaja abierta
    if (typeof buena !== "string" || buena.length < LARGO_MINIMO) return aviso(503, "Vista previa cerrada: falta la clave.");
    const dada = claveDe(req);
    if (dada === null || !(await igual(dada, buena))) return aviso(401, "Vista previa privada de Citaly.", { "www-authenticate": 'Basic realm="Vista previa de Citaly", charset="UTF-8"' });
    if (req.method !== "GET" && req.method !== "HEAD") return aviso(405, "Aquí solo se mira.", { allow: "GET, HEAD" });
    const r = await env.ASSETS.fetch(new Request(u, { method: req.method, headers: req.headers, redirect: "manual" })), h = sello(new Headers(r.headers));
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
  },
};
