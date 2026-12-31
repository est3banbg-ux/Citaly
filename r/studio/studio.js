/* Citaly Studio en la página de reservas (r/index.html). Es SOLO la cara: escoger persona, servicio, hora y datos, con sus quince diseños y sus sonidos.
   Horas libres, precios, cupos y guardado son los de siempre: este archivo usa las funciones y el estado (P, S, STEPS) de r/index.html y guarda con su mismo submit().
   Contraste, Visita y Carta van en cine.js y cine.css, que se bajan solo si el negocio usa uno de ellos.
   No escribe nada en la base por su cuenta. Se baja nada más si el negocio lo encendió (studioOn() en r/index.html); si algo falla, sale la página de siempre.

   Lo que se guarda en pub.web.studio (todo opcional menos on):
     { v:1, on:true, tema, pal, base, pregunta, lema, ent, bn, snd:{modo,v,p,m}, eq:{ "<k>": { at, x, c, s, marco, foto } } }
     tema = diseño; pal = paleta ("propio" usa base); ent = "logo" si la entrada va con el logo (los de dos tintas siempre la llevan); bn = true si en los de dos tintas las personas van en blanco y negro (si no está, van a color); eq = lo de cada persona, por su cupo k (el mismo de pub.pros): x qué hace, c color, s sonido,
     foto = documento de pub/{slug}/fotos SIN el campo «i», para que no salga en la galería de trabajos; marco = la foto trae su fondo.
     at tiene que ser el mismo de pub.pros: si el cupo pasó a otra persona, no hereda la foto de la anterior.

   Va dentro de un Shadow DOM: sus estilos e ids no tocan la página, ni al revés. Las cajas de datos, ubicación y «cita lista» son las mismas de la página, metidas en <slot>. */
(() => {
"use strict";
const AQUI = document.currentScript.src, BASE = AQUI.replace(/[^/]*$/, ""), VER = (AQUI.match(/\?.*$/) || [""])[0];
let R = null, host = null, D = null, V = [], quien = -1, vuelta = 0, mudo = true, abierto = false;
const $ = i => R.getElementById(i), pagina = i => document.getElementById(i);
const espera = ms => new Promise(r => setTimeout(r, ms));
const calmado = matchMedia("(prefers-reduced-motion:reduce)").matches, editando = () => !!(VP && VP.modo !== "probar");
let VP = null; const FV = {};                              // vista previa del editor de la app: lo que mandó y sus fotos. En la página de verdad no se usa

const TEMAS = [
  { k: "portada", n: "Portada" }, { k: "letrero", n: "Letrero" }, { k: "franjas", n: "Franjas" }, { k: "espejos", n: "Espejos" }, { k: "cuadros", n: "Cuadros" },
  { k: "tarjetas", n: "Tarjetas" }, { k: "abanico", n: "Abanico" }, { k: "piedras", n: "Piedras" }, { k: "carpetas", n: "Carpetas" },
  { k: "contraste", n: "Contraste" }, { k: "visita", n: "Visita" }, { k: "carta", n: "Carta" },
  { k: "mitades", n: "Mitades" }, { k: "eclipse", n: "Eclipse" }, { k: "fundido", n: "Fundido" }
];

/* p papel, t tinta, l recuadros, c colores de cada persona, cl y os = letra clara y oscura sobre esos colores */
const COLORES = [
  { k: "vitral",   n: "Vitral",   p: "#ffffff", t: "#17121f", l: "#f3f1f4", cl: "#fff6e6", os: "#17121f", c: ["#1f3dd8", "#f2b01e", "#a3123a", "#0b6b4b", "#5b2a9e", "#e2571e"] },
  { k: "poste",    n: "Poste",    p: "#ffffff", t: "#16121f", l: "#f4f2f5", cl: "#ffffff", os: "#16121f", c: ["#2447f0", "#ffbf1f", "#f04f8b", "#0c9a5b", "#7b4dff", "#ff7a3d"] },
  { k: "caracola", n: "Caracola", p: "#ffffff", t: "#16121f", l: "#f4f2f5", cl: "#ffffff", os: "#16121f", c: ["#7b4dff", "#ff6b52", "#00a9a5", "#ffc13b", "#ff7fb0", "#3b6cf6"] },
  { k: "globos",   n: "Globos",   p: "#ffffff", t: "#16121f", l: "#f1f4f7", cl: "#ffffff", os: "#16121f", c: ["#29a3ff", "#ffc931", "#3fb950", "#ff7daa", "#a98bff", "#ff9350"] },
  { k: "pitaya",   n: "Pitaya",   p: "#ffeaf0", t: "#1c1020", l: "#ffffff", cl: "#ffffff", os: "#1c1020", c: ["#d21643", "#b28ffb", "#04ae94", "#ffb238", "#ff7a9c", "#5a3fc0"] },
  { k: "arcilla",  n: "Arcilla",  p: "#f7f2e8", t: "#221a17", l: "#ffffff", cl: "#fffaf0", os: "#221a17", c: ["#569475", "#5184d1", "#864a98", "#c9683f", "#c79a2f", "#3f6470"] },
  { k: "papel",    n: "Papel",    p: "#f1e6cf", t: "#16121f", l: "#fffaf0", cl: "#ffffff", os: "#16121f", c: ["#bef333", "#01b9e9", "#fc4f0e", "#ffd12e", "#ff8fb8", "#8f7bff"] },
  { k: "cielo",    n: "Cielo",    p: "#e6eef6", t: "#0f1c30", l: "#ffffff", cl: "#ffffff", os: "#0f1c30", c: ["#2362e1", "#07a599", "#f6ad26", "#e2557a", "#7a5be0", "#5f7d95"] },
  { k: "noche",    n: "Noche",    p: "#16131d", t: "#f7f3ff", l: "#292333", cl: "#ffffff", os: "#16131d", c: ["#38e0b5", "#ff5c93", "#ffd23f", "#7d8bff", "#ff9350", "#b6f04a"] },
  /* de dos tintas: a = la oscura, b = la clara. Son las de Mitades, Eclipse y Fundido; en los otros nueve se usan como cualquier otra */
  { k: "tinta",    n: "Blanco y negro", a: "#121212", b: "#f6f4ef", p: "#f6f4ef", t: "#121212", l: "#e9e6df", cl: "#ffffff", os: "#121212", c: ["#121212", "#8d8a84", "#3b3a38", "#cbc7be", "#62605c", "#aaa69e"] },
  { k: "brasa",    n: "Brasa",    a: "#1c0d0f", b: "#ff5432", p: "#fff1ec", t: "#1c0d0f", l: "#ffe1d8", cl: "#fff3ef", os: "#1c0d0f", c: ["#ff5432", "#1c0d0f", "#bf3620", "#ff9d84", "#6e2118", "#ffc6b5"] },
  { k: "cobalto",  n: "Cobalto",  a: "#0a1036", b: "#7d9dff", p: "#f0f4ff", t: "#0a1036", l: "#dfe7ff", cl: "#f3f6ff", os: "#0a1036", c: ["#7d9dff", "#0a1036", "#3f5fd0", "#b7c7ff", "#27377f", "#d6dfff"] },
  { k: "selva",    n: "Lima",     a: "#0f1d12", b: "#c4f04d", p: "#f7fce9", t: "#0f1d12", l: "#e8f5c6", cl: "#f8fdea", os: "#0f1d12", c: ["#c4f04d", "#0f1d12", "#7fa52e", "#e2f8a4", "#3f5a22", "#a3cc3c"] },
  { k: "rubor",    n: "Rubor",    a: "#3b0d24", b: "#ffc4d5", p: "#fff3f7", t: "#3b0d24", l: "#ffe3eb", cl: "#fff6f9", os: "#3b0d24", c: ["#ffc4d5", "#3b0d24", "#d97c9c", "#8a2f55", "#ffe0ea", "#b04f75"] },
  { k: "oro",      n: "Dorado",   a: "#14110b", b: "#e3bf78", p: "#fbf6ea", t: "#14110b", l: "#f2e7cb", cl: "#fcf8ee", os: "#14110b", c: ["#e3bf78", "#14110b", "#a8863f", "#f2deb2", "#5e4a22", "#c9a35a"] }
];

/* ---------- colores ---------- */
const hexa = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const aHex = v => "#" + v.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
const mezcla = (a, b, k) => { const A = hexa(a), B = hexa(b); return aHex(A.map((v, i) => v + (B[i] - v) * k)) };
const luz = c => { const [r, g, b] = hexa(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b };
const contraste = (a, b) => { const x = luz(a), y = luz(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) };
function tono(c, grados, sat = 1, lum = 0) {           // gira el tono de un color
  let [r, g, b] = hexa(c).map(v => v / 255); const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let l = (M + m) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  let h = !d ? 0 : M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + grados + 720) % 360; s = Math.min(1, s * sat); l = Math.max(.08, Math.min(.92, l + lum));
  const C = (1 - Math.abs(2 * l - 1)) * s, X = C * (1 - Math.abs((h / 60) % 2 - 1)), o = l - C / 2;
  return aHex((h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X]).map(v => (v + o) * 255));
}
function paleta(D) {
  if (D.pal !== "propio") return COLORES.find(p => p.k === D.pal) || COLORES[0];
  const b = D.base || "#6c4cf5";
  return { k: "propio", n: "Su color", p: "#ffffff", t: "#16121f", l: mezcla(b, "#ffffff", .91), cl: "#ffffff", os: "#16121f", c: [b, tono(b, 0, 1, -.16), tono(b, 14, 1, .12), tono(b, -16, 1, -.06), tono(b, 0, .7, .2), tono(b, 8, .9, -.24)] };
}
const letra = (c, P) => { const a = contraste(P.cl, c), b = contraste(P.os, c); return a >= 4.2 || a > b ? P.cl : P.os };
const agrupa = (op, tema) => { const m = Math.ceil(op.length / 2); return op.length > 6 && !DOS.has(tema) ? [op.slice(0, m), op.slice(m)] : [op] };
const vista = D => D.grupos[D.g];                              // las personas que se ven ahora
const colorDe = (D, o) => o.c || paleta(D).c[Math.max(0, D.op.indexOf(o)) % 6];
function ponColores(el, D, m = D.tema) {
  (el._c || []).forEach(k => el.style.removeProperty(k)); el._c = null; if (Ci?.T[m]) { ["--osc", "--cla", "--mul", "--gris", "--ba"].forEach(k => el.style.removeProperty(k)); return pintaVars(el, Ci.T[m].colores(D)) }
  const s = el.style, dos = DOS.has(m), [a, b] = dos ? tintas(D) : [], fu = m === "fundido", P = !dos ? paleta(D) : fu ? { c: [b, a, b, a], p: a, t: b, l: mezcla(a, b, .12) } : { c: ["#ffffff", "#000000", "#ffffff", "#000000"], p: "#000000", t: "#ffffff", l: "#1f1f1f" };
  [["--osc", a], ["--cla", b], ["--mul", dos && sobre(a, b)], ["--gris", dos && (D.bn ? "grayscale(1) contrast(1.08)" : "none")]].forEach(([k, v]) => dos ? s.setProperty(k, v) : s.removeProperty(k));
  const c = dos ? P.c : vista(D).slice(0, 4).map(o => colorDe(D, o)); while (c.length < 4) c.push(P.c[c.length]);
  s.setProperty("--p", P.p); s.setProperty("--t", P.t); s.setProperty("--l", P.l);
  s.setProperty("--ba", `repeating-linear-gradient(-55deg,${c.map((x, i) => `${x} ${i * 19.66}px ${i * 19.66 + 9.83}px,#fff7ea ${i * 19.66 + 9.83}px ${i * 19.66 + 19.66}px`)})`);
}
const tinte = (el, D, o) => { if (Ci?.T[D.tema]) { const v = Ci.T[D.tema].colores(D); el.style.setProperty("--c", v.ac); return el.style.setProperty("--on", v.on) } const [a, b] = DOS.has(D.tema) ? D.tema === "fundido" ? tintas(D) : ["#000000", "#ffffff"] : [], c = b || colorDe(D, o); el.style.setProperty("--c", c); el.style.setProperty("--on", a || letra(c, paleta(D))) };

/* ---------- foto, o silueta con la inicial cuando no hay ----------
   Una foto es un texto: la imagen o, si se subió desde un iPhone (no sabe hacer webp), «imagen recorte»: la foto en jpeg y aparte su
   silueta en png. Así pesa la cuarta parte que en un solo png. safeImg revisa las dos: van dentro de un estilo. */
const fotoBuena = x => { const [a, r, mas] = String(x || "").split(" "), u = C.safeImg(a); if (!u || r === undefined) return u; const m = mas === undefined && /^data:/.test(r) && C.safeImg(r); return m ? u + " " + m : "" };
function foto(o, D) {
  if (o.foto) { const [u, m] = o.foto.split(" "); return `<img src="${esc(u)}"${m ? ` style="-webkit-mask:url(${esc(m)}) 0 0/100% 100% no-repeat"` : ""} alt="" decoding="sync" draggable="false">` }
  return `<svg viewBox="0 0 400 500" aria-hidden="true"><g fill="${mezcla(colorDe(D, o), "#ffffff", .4)}"><path d="M166 168c0 34-8 47-34 57-64 25-98 78-98 275h332c0-197-34-250-98-275-26-10-34-23-34-57z"/><ellipse cx="200" cy="116" rx="68" ry="78"/></g><text x="200" y="119" font-size="92" font-weight="800" font-family="Onest,sans-serif" text-anchor="middle" dominant-baseline="central" fill="${mezcla(colorDe(D, o), "#16121f", .25)}">${esc((o.n.replace(/^(dra?|licd?a?|don|doña)\.?\s+/i, "").trim()[0] || "?").toUpperCase())}</text></svg>`;
}
/* la orilla izquierda de la silueta, en 50 renglones: en el encabezado, el nombre y su etiqueta terminan antes de ella, sea pelo corto o suelto, y en
   Letrero la ropa no pasa sobre las letras. «cabeza» = qué tan ancha es la persona en cada 0,5 % del alto de la foto, hasta el 40 %: lo usa Portada */
const SILUETA = new Map();
async function mideSilueta(o) {
  let L = null; try { const [u, m] = o.foto.split(" "), i = new Image(); i.src = m || u; await i.decode(); const c = document.createElement("canvas"), x = c.getContext("2d"), hay = (an, al, parte) => { c.width = an; c.height = al; x.drawImage(i, 0, 0, i.naturalWidth, i.naturalHeight * parte, 0, 0, an, al); const d = x.getImageData(0, 0, an, al).data; return Array.from({ length: al }, (_, y) => Array.from({ length: an }, (_, k) => d[(y * an + k) * 4 + 3] >= 110)) };
    L = hay(40, 50, 1).map(f => (f.indexOf(true) + 1 || 41) / 40 - 1 / 40); L.cabeza = hay(80, 80, .4).map(f => f.filter(Boolean).length / 80); if (!L[0]) L = null } catch { }      // de otro servidor no se deja medir, y una foto con fondo no tiene silueta
  SILUETA.set(o.foto, L);
}
/* El nombre y la etiqueta del encabezado. En compu y en celular acostado la foto llena la columna: el nombre va encima de ella, sobre su sombra.
   En celular los dos terminan antes de la foto. El nombre va en un renglón; si así queda chico, en dos o tres. La etiqueta larga se hace más pequeña antes de quitarle alto al nombre */
function encaja(h, o) {
  const W = h.clientWidth, H = h.clientHeight, f = h.querySelector(".px"), t = h.querySelector(".t"), [b, s] = t.children, mar = f.matches(".mar");
  if (W < h.parentNode.clientWidth) { const an = W * (H > W ? .86 : .5); cabeEn(b, an); if (letraDe(b) < 20) cabeNombre(b, () => an, H / 3, 18); if (mar && !/^(cuadros|tarjetas|franjas)$/.test(D.tema)) b.style.color = paleta(D).cl; return }      // la sombra es negra: letra clara, aunque su color pida oscura
  const L = !mar && SILUETA.get(o.foto), pie = t.offsetTop + t.offsetHeight, q = D.tema === "portada" ? .86 : 1, r = y => Math.min(49, Math.max(0, Math.floor((y - f.offsetTop) / f.offsetHeight * 50)));
  const campo = (y0, y1) => Math.max(96, f.offsetLeft + (L ? Math.min(...L.slice(r(y0), r(y1) + 1)) : mar ? 0 : .33) * f.offsetWidth - 28);      // lo que hay entre la orilla y la foto a esa altura
  b.style.fontSize = ""; const bien = Math.max(18, .4 * letraDe(b));
  const pone = (fs, an, k = 1) => {                        // la etiqueta de ese tamaño y ancho, y el nombre en lo que queda, sin llegar a «Cambiar». k = cuánto se deja pasar de la orilla de la foto. Devuelve la letra del nombre
    s.style.fontSize = fs + "px"; h.style.setProperty("--anc", Math.max(an, campo(pie - 2.5 * fs, pie)) + "px"); const y = pie - (s.offsetHeight && s.offsetHeight + 7), alto = Math.min((y - 44) / q, 3.7 * bien);
    cabeNombre(b, x => x > alto ? 0 : Math.min((k > 1 ? .58 : .5) * W, k * campo(y - x * q, y)), alto, bien); return letraDe(b);
  };
  let m = 0, van; for (const [fs, an, re] of [[15, 96, 2], [13, 96, 3], [13, 120, 3], [13, 150, 2]]) { const n = pone(fs, an); if (s.offsetHeight > re * fs * 1.25 + 2) continue; if (n > m * 1.15) { m = n; van = [fs, an] } if (m >= 18) break }
  if (m >= 14) pone(...van); else [1.1, 1.25, 1.45, 9].some(k => pone(13, 150, k) >= 14);      // menos de 14 no se lee: ahí sí, encima de la foto, y solo lo que haga falta
  if (o.foto && !mar && !SILUETA.has(o.foto)) mideSilueta(o).then(() => f.isConnected && encaja(h, o));
}
const px = (o, D, id = "") => `<div class="px${o.foto && o.marco ? " mar" : ""}"${id ? ` id="${id}"` : ""}>${foto(o, D)}</div>`;

/* ---------- dónde va cada quien en cada tema ----------
   Entra: n personas, w la escogida (-1 si ninguna) y el tamaño. Sale, por persona:
   x,y,w,h caja · r giro · z capa · cx,cy centro de la cara dentro de la caja · hi alto de la foto · lx,lw etiqueta */
const cada = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const T7 = Math.tan(7 * Math.PI / 180);
const otros = (n, w) => cada(n - 1, j => { const i = (w + j + 1) % n; return { i, lado: j % 2 ? -1 : 1, k: j >> 1 } });   // a cuál lado se va cada uno de los que no escogieron
/* abanico: cuánto se ve de cada muestra entre dos alturas, contando la vecina que va encima, la orilla de la pantalla y la punta redonda. Da [corrimiento, ancho] */
function asoma(n, i, W, an, h, g, v0, v1) {
  const mid = (n - 1) / 2, arr = n >> 1, R = 1.14 * h, j = i < arr ? i + 1 : i > arr ? i - 1 : -1, [r, q] = [i, j].map(k => (k - mid) * g * Math.PI / 180), c = Math.cos(r), s = Math.sin(r), c2 = Math.cos(q), s2 = Math.sin(q);
  const medio = v => v < 0 ? 0 : v < .31 * h ? an / 2 * Math.sqrt(1 - (1 - v / (.31 * h)) ** 2) : an / 2; let a = -an / 2, b = an / 2;
  for (let k = 0; k < 4; k++) {
    const v = v0 + (v1 - v0) * k / 3, y = v - R, L = [];
    for (let x = -an / 2; x <= an / 2; x++) { const X = x * c - y * s, Y = x * s + y * c; if (Math.abs(X) < W / 2 - 4 && Math.abs(x) < medio(v) - 3 && (j < 0 || Math.abs(X * c2 + Y * s2) > medio(Y * c2 - X * s2 + R + 4) + 6)) L.push(x) }
    if (!L.length) return [0, 20]; a = Math.max(a, L[0]); b = Math.min(b, L[L.length - 1]);
  }
  return [(a + b) / 2, Math.max(20, b - a)];
}
const GEO = {
  letrero(n, w, W, H) {                                     // sin escoger: todos, en una fila o en dos. Escogido: el suyo a lo ancho y los demás afuera, uno a cada lado
    const g = 6, an = W - 26, al = H - 6;
    const caja = (x, y, ww, h, tira) => {                   // l0 y l1 = dónde termina y dónde arranca el nombre; lt = lo más grueso que puede ser
      const l0 = 44, l1 = h - 12; if (tira) { const ti = Math.max(18, Math.min(38, ww * .27)), hi = Math.min(.93 * h, 4.3 * (ww - ti)); return { x, y, w: ww, h, cx: ti + (ww - ti) / 2, cy: h - .765 * hi, hi, tira: 1, ti, l0, l1, lt: ti - 8 } }
      const lt = Math.min(.27 * ww, 112), pb = 12 + Math.min(lt, .138 * (l1 - l0)), cx = pb + (ww - pb) * .54, hi = Math.min(.95 * h, (cx - pb + 30) / .3); return { x, y, w: ww, h, cx, cy: h - .765 * hi, hi, li: 12, l0, l1, lt, pb };
    };
    if (w >= 0) return cada(n, i => caja(13 + (i - w) * (an + 13), 2, an, al));
    const filas = n > 4 || n > 3 && H >= 400 ? 2 : 1, arriba = filas > 1 ? Math.ceil(n / 2) : n, h = (al - g * (filas - 1)) / filas;
    return cada(n, i => { const f = i < arriba ? 0 : 1, m = f ? n - arriba : arriba, ww = (an - g * (m - 1)) / m; return caja(13 + (f ? i - arriba : i) * (ww + g), 2 + f * (h + g), ww, h, 1) });
  },
  franjas(n, w, W, H) {
    const m = Math.max(46, T7 * H / 2 + 2), s = n < 5 ? 31 : n < 6 ? 26 : 21, f = [-m];
    for (let i = 1; i < n; i++) f.push(w < 0 ? W * i / n + .72 * T7 * (H / 2 - 38) * (1 - i / n) : i <= w ? 26 + s * (i - 1) : W - 26 - s * (n - 1 - i)); f.push(W + m);
    const ve = (i, y) => { const d = T7 * (H / 2 - y); return [Math.max(0, f[i] + d), Math.min(W, f[i + 1] + d), d] };
    return cada(n, i => { const hi = .88 * H * (i === w ? 1.04 : 1), cy = H - .765 * hi, [a, b, d] = ve(i, cy), [a2, b2, d2] = ve(i, H - 38), lx = (a2 + b2) / 2 - d2, nom = t => { const v = Math.max(0, t - 18) / 2, y = H - 66 - v, [, , d3] = ve(i, y), [a3, b3] = ve(i, y - v), [a4, b4] = ve(i, y + v); return [lx - f[i], 2 * Math.min(lx + d3 - Math.max(a3, a4), Math.min(b3, b4) - d3 - lx) - 8] }; return { x: f[i], y: 0, w: f[i + 1] - f[i] + 1, h: H, cx: (a + b) / 2 - f[i] - d, cy, hi, lx: lx - f[i], nom, lf: b2 - a2 - 6, ex: 1.3 } });
  },
  espejos(n, w, W, H) {
    const g = n < 5 ? 9 : 6, u = (W - 26 - g * (n - 1)) / (w < 0 ? n : 3 + .42 * (n - 1)), base = Math.max(.5 * H, Math.min(.86 * H, (W - 26) / n / .2)); let x = 13;
    return cada(n, i => { const on = i === w, ww = w < 0 ? u : on ? u * 3 : u * .42, h = w < 0 ? (i % 2 ? .91 * H : H) : on ? H : .78 * H, hi = on ? Math.min(.9 * H, ww / .56) : w < 0 ? base : Math.min(base, .8 * h), b = { x, y: H - h, w: ww, h, cx: ww / 2, cy: h - .765 * hi, hi, lw: ww - 6 }; x += ww + g; return b });
  },
  cuadros(n, w, W, H) {
    const F = [[[0]], [[0], [1]], [[0], [1, 2]], [[0, 1], [2, 3]], [[0, 1], [2, 3], [4]], [[0, 1], [2, 3], [4, 5]]][n - 1], g = 9, fw = F.findIndex(f => f.includes(w)), pf = F.map((_, j) => w < 0 ? 1 : j === fw ? (F.length > 2 ? 4.2 : 3.3) : 1), al = (H - g * (F.length - 1)) / pf.reduce((a, b) => a + b), out = []; let y = 0;
    F.forEach((f, j) => {
      const h = al * pf[j], pc = f.map(i => w < 0 || j !== fw ? 1 : i === w ? 3.3 : 1), an = (W - 26 - g * (f.length - 1)) / pc.reduce((a, b) => a + b); let x = 13;
      f.forEach((i, q) => { const ww = an * pc[q], ch = w >= 0 && i !== w, hi = ch ? Math.min(196, h * 1.75) : Math.min(1.26 * h, ww * 2.05), py = ch ? h - .63 * hi : Math.max(.05 * h, h - .87 * hi); out[i] = { x, y, w: ww, h, cx: ww / 2, cy: py + .235 * hi, hi, lw: ww - 20, la: Math.min(64, .42 * h) }; x += ww + g }); y += h + g;
    }); return out;
  },
  abanico(n, w, W, H, z = 1) {
    const an = W * [.7, .47, .46, .4, .34, .3][n - 1], mid = (n - 1) / 2, arr = n >> 1, tope = Math.asin(Math.min(.9, (W / 2 - 46) / (H * .99))) * 180 / Math.PI, g = n < 2 ? 0 : Math.min([0, 24, 17, 13.5, 11.5, 9.8][n - 1], tope / mid), h = .98 * H, res = [];
    if (w < 0) return cada(n, i => { const hi = n > 4 ? .67 * h : .8 * h, X = j => W / 2 + 1.02 * h * Math.sin((j - mid) * g * Math.PI / 180), m2 = an * .48, a = Math.max(5, i > arr ? X(i - 1) + m2 : X(i) - m2), b = Math.min(W - 5, i < arr ? X(i + 1) - m2 : X(i) + m2), co = (a + b) / 2 - X(i);   // la parte que sí se ve de cada muestra
      const v = .09 * h + 2 * z, nom = t => asoma(n, i, W, an, h, g, v, v + Math.max(20 * z, t)), fec = t => { const y = v + Math.max(20 * z, t); return asoma(n, i, W, an, h, g, y + 4 * z, y + 38 * z) };
      return { x: (W - an) / 2, y: H + 40 - h, w: an, h, r: (i - mid) * g, z: 9 - Math.abs(i - arr), cx: an / 2 + co * .9, cy: (n > 4 ? .27 : .2) * h + .235 * hi, hi, nom, fec, la: (n > 4 ? 46 : 34) * z } });
    res[w] = { x: .12 * W, y: H + 40 - 1.03 * H, w: .76 * W, h: 1.03 * H, r: 0, z: 9, cx: .38 * W, cy: 0, hi: 0, lw: 90 }; const R = res[w]; R.hi = Math.min(.97 * R.h, R.w / .56); R.cy = Math.max(.07 * R.h, R.h - R.hi) + .235 * R.hi;
    otros(n, w).forEach(o => { const hi = .8 * h; res[o.i] = { x: (W - an) / 2, y: H + 40 - h, w: an, h, r: o.lado * (29 + o.k * 6), z: 5 - o.k, cx: an / 2, cy: .2 * h + .235 * hi, hi, lw: 90 } }); return res;
  },
  piedras(n, w, W, H) {
    if (w < 0) { const fh = H / n, h = Math.min(fh * 1.02, .62 * W / 1.2, H * .8), ww = h * 1.2; return cada(n, i => { const par = i % 2, x = n < 2 ? (W - ww) / 2 : par ? W * .96 - ww : W * .04; return { x, y: i * fh + (fh - h) / 2, w: ww, h, cx: ww / 2, cy: .07 * h + .235 * 2.1 * h, hi: 2.1 * h, lw: Math.max(70, W * .92 - ww - 16), la: fh - (fh < 58 ? 10 : n > 3 ? 36 : 78), bien: 20, par, bajo: fh < 58 } }) }
    const m = n - 1, d = m < 3 ? 74 : Math.min(62, (W - 28 - 9 * (m - 1)) / m), h = m ? (m < 3 ? .72 * H : H - d - 122) : .8 * H, res = [], hi = Math.min(1.3 * h, .86 * W / .5); res[w] = { x: .07 * W, y: 0, w: .86 * W, h, cx: .43 * W, cy: .04 * h + .235 * hi, hi, lw: 90 };
    otros(n, w).forEach((o, j) => { res[o.i] = { x: m < 3 ? (o.lado > 0 && m > 1 || m < 2 ? W * .93 - d : W * .07) : (W - m * d - 9 * (m - 1)) / 2 + j * (d + 9), y: H - d - 4, w: d, h: d, cx: d / 2, cy: .07 * d + .235 * 2.1 * d, hi: 2.1 * d, lw: 60 } }); return res;
  },
  tarjetas(n, w, W, H) {
    const Q = [[[14, 5, 72, 86, -2]], [[3, 4, 62, 60, -4], [35, 36, 62, 61, 4]], [[2.5, 2.5, 55, 55, -4], [42.5, 17, 55, 55, 4], [5, 45, 55, 54, -2.5]], [[2, 2, 48.5, 50, -4], [49, 5, 48.5, 50, 3.5], [2.5, 48, 48.5, 50, -2.5], [49, 50.5, 48.5, 48, 3]],
      [[1.5, 1.5, 50, 39, -4], [48, 4, 50, 39, 3], [2, 31, 50, 39, 2.5], [48.5, 35, 50, 39, -3], [24, 60, 51, 39, 1.5]], [[1.5, 1.5, 49, 37, -3], [49.5, 3, 49, 37, 3], [1.5, 32, 49, 37, 2.5], [49.5, 34, 49, 37, -2.5], [1.5, 62, 49, 36, -2], [49.5, 63, 49, 36, 2.5]]][n - 1];
    const cab = n > 4 ? 25 : 30;
    if (w < 0) return cada(n, i => { const [x, y, a, b, r] = Q[i], ww = a * W / 100, h = b * H / 100, hi = n > 4 ? Math.max(1.1 * h, ww / .9) : Math.max(1.22 * h, ww / .74); return { x: x * W / 100, y: y * H / 100, w: ww, h, r: r * Math.min(1, 1.25 * W / H), z: i, cx: ww / 2 - 5, cy: cab + .235 * hi, hi, lw: ww - 88, la: n > 4 ? 26 : 32 } });
    const res = [], hi = Math.min(.98 * H, .84 * W / .6); res[w] = { x: .08 * W, y: .02 * H, w: .84 * W, h: .95 * H, r: -1.5, z: 9, cx: .42 * W - 5, cy: Math.max(.03 * H, .95 * H - hi) + .235 * hi, hi, lw: 90 };
    otros(n, w).forEach(o => { const ww = .6 * W, h = .57 * H; res[o.i] = { x: (o.lado > 0 ? .55 : -.15) * W, y: (.12 + o.k * .1) * H, w: ww, h, r: o.lado * (12 - o.k * 5), z: 5 - o.k, cx: ww / 2, cy: cab + .235 * 1.22 * h, hi: 1.22 * h, lw: ww - 88 } }); return res;
  },
  carpetas(n, w, W, H) {
    const an = W - 24, paso = n < 2 ? 0 : Math.min(.315 * H, Math.max((H - 74) / (n - 1) * .82, 56), (H - 40) / n), tb = i => (n > 1 ? i * 54 / (n - 1) : 0) + "%", res = [];
    if (w < 0 && n > 1 && paso < (n > 5 ? 52 : 58)) { const p = (H - 6) / n, hi = p * 1.9; return cada(n, i => ({ x: 12, y: 6 + i * p, w: an, h: H + 24 - i * p, z: i + 1, cx: .8 * an, cy: 4 + .235 * hi, hi, lw: .5 * an, pa: p, la: p / 2 + 8, bajo: 1 })) }      // muy poco alto: sin pestañas, que tapaban el nombre
    if (w < 0) return cada(n, i => { const y = i * paso, hi = n < 2 ? .9 * H : Math.min(.64 * H, paso * 2.05), fila = n > 3 || n > 1 && paso < 100; return { x: 12, y, w: an, h: H + 24 - y, z: i + 1, cx: .72 * an, cy: 37 + .235 * hi, hi, lw: .44 * an, tb: tb(i), pa: paso, la: n > 5 ? Math.max(18, paso - 40) : fila ? Math.max(22, paso - 46) : n < 2 ? 90 : Math.max(24, paso - 95), bien: fila ? 0 : 18, fila: n > 1 && paso < 100 } });
    const m = n - 1, p2 = [0, 50, 50, 40, 33, 29][m], hi = Math.max(H - m * p2 - 37, Math.min(.93 * H, an / .72, (H - m * p2 - 152) / .32)); res[w] = { x: 12, y: 0, w: an, h: H + 24, z: 0, cx: an / 2, cy: 37 + .235 * hi, hi, lw: 90, tb: tb(w) };
    let k = 0; for (let i = 0; i < n; i++) if (i !== w) { const y = H - 2 - p2 * (m - k++), h2 = Math.min(.64 * H, paso * 2.05); res[i] = { x: 12, y, w: an, h: H + 24 - y, z: i + 1, cx: .72 * an, cy: 37 + .235 * h2, hi: h2, lw: 90, tb: tb(i) } } return res;
  }
};

/* ---------- pantalla de escoger (nueve diseños, un solo recorrido) ---------- */
/* ---------- lo que la pantalla de escoger pregunta: sale de la agenda real ---------- */
const dosD = t => +t.slice(0, 2);
const corta = t => (dosD(t) % 12 || 12) + t.slice(2, 5), larga = t => corta(t) + (dosD(t) < 12 ? " am" : " pm");           // "14:30" → 2:30 · 2:30 pm
const las = t => (/^1:/.test(t) ? "la " : "las ") + t;
const may = t => t.charAt(0).toUpperCase() + t.slice(1), min1 = t => /^\p{Lu}[\p{Lu}\d]/u.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1);
const con = n => /^(dra|licda|lcda|doctora)\b/i.test(n) ? "la " + n : /^(dr|lic|lcdo|doctor)\b/i.test(n) ? "el " + n : n;
const juntas = L => L.length < 2 ? L.join("") : L.slice(0, -1).join(", ") + (/^h?i(?!e)/i.test(L.at(-1)) ? " e " : " y ") + L.at(-1);
const hoyS = () => ymd(new Date()), masDias = i => { const d = new Date(); d.setDate(d.getDate() + i); return d };
const diaCorto = s => { const d = pd(s); return (s === hoyS() ? "Hoy" : may(DS[d.getDay()])) + " " + d.getDate() }, diaLargo = s => { const d = pd(s); return `${DN[d.getDay()]} ${d.getDate()} de ${MN[d.getMonth()]}` };
const precioTxt = s => +s.p > 0 ? crc(+s.p) : "por cotizar";
/* Pregunta algo al motor «como si» estuviera escogido otra persona u otro servicio, y deja todo como estaba */
const conS = (t, f) => { const a = {}; for (const k in t) { a[k] = S[k]; S[k] = t[k] } try { return f() } finally { Object.assign(S, a) } };
const puede = (o, i) => C.proCan(o.p, [P.services[i]]);
const masCorto = o => { let m = -1; P.services.forEach((s, i) => { if (puede(o, i) && (m < 0 || (+s.d || 60) < (+P.services[m].d || 60))) m = i }); return m };
/* horas en que esa persona puede empezar ese día; sin nada escogido, las del servicio más corto que hace */
const libresDe = (o, day) => { const m = masCorto(o); return m < 0 ? [] : conS({ who: o.k, pick: [m], cars: [], zone: -1 }, () => freeStarts(day)) };
const libres = day => { const o = V[quien]; return !o ? [] : lines().length ? conS({ who: o.k }, () => freeStarts(day)) : libresDe(o, day) };
let CAMPOS = {};                                             // se vacía cada vez que llegan los cupos
const campo = (D, o) => { if (D.muestra) return { d: 0, s: "", h: "10:00" }; if (o.k in CAMPOS) return CAMPOS[o.k]; for (let i = 0, n = +P.ahead || 21; i <= n; i++) { const s = ymd(masDias(i)), L = libresDe(o, s); if (L.length) return CAMPOS[o.k] = { d: i, s, h: L[0] } } return CAMPOS[o.k] = null };
const cuando = (D, c) => c ? (c.d ? min1(diaCorto(c.s)) + ", " : "") + corta(c.h) : "sin campo";
const dato = (D, o) => cuando(D, campo(D, o));
/* el primero libre de TODO el equipo, aunque esté en el otro grupo */
const primeroDe = D => { let m = null; D.op.forEach(o => { const c = campo(D, o); if (c && (!m || c.d < m.c.d || c.d === m.c.d && c.h < m.c.h)) m = { o, c } }); return m && m.o };
function reparte(p, L) {                               // reparte las palabras en L renglones parejos
  let m = null; const prueba = (i, r) => { if (r.length === L - 1) { const f = [...r, p.slice(i).join(" ")]; const x = Math.max(...f.map(s => s.length)); if (!m || x < m.x) m = { x, f }; return } for (let j = i + 1; j <= p.length - (L - 1 - r.length); j++) prueba(j, [...r, p.slice(i, j).join(" ")]) };
  prueba(0, []); return m.f;
}
const renglones = t => { const p = t.trim().split(/\s+/); return reparte(p, Math.min(p.length, t.length < 11 ? 1 : t.length < 30 ? 2 : 3)) };       // la pregunta, para el título gigante
const bocina = on => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/>${on ? '<path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="m16 9.500 5 5m0-5-5 5"/>'}</svg>`;
const enDos = t => { const i = t.lastIndexOf(" "); return i < 0 ? esc(t) : `${esc(t.slice(0, i).replace(/,$/, ""))}<i>${t[i - 1] === "," ? ", " : " "}</i>${esc(t.slice(i + 1))}` };      // «mié 23, 10:30»: lo de <i> desaparece cuando va en dos renglones
function pintaEsc(E, D, m) {
  E.classList.toggle("tt", DOS.has(m)); E.classList.toggle("ci", CON_ESCENA.has(m)); if (DOS.has(m)) return pintaT(E, D, m); if (CON_ESCENA.has(m)) return Ci ? Ci.T[m].pinta(E, D, m) : void (E._d = D, E._m = m, E.innerHTML = "");
  const V = vista(D), n = V.length, muchas = (n > (m === "piedras" || m === "carpetas" ? 3 : 4) ? " muchas" : "") + (n > 5 ? " seis" : "");
  const st = (o, i) => { const c = colorDe(D, o), conf = o.foto && o.marco, v = `--k:${c};--tx:${conf && m === "portada" ? "#fff6e6" : letra(c, paleta(D))};--i:${i}`, cl = `st${conf ? " conf" : ""}`;
    return m === "portada"
      ? `<div class="${cl}" data-i="${i}" role="group" aria-label="${esc(o.n)}" style="${v}"><div class="gig" aria-hidden="true"><b>${esc(o.n)}</b></div><div class="pz"><div class="ft">${foto(o, D)}</div></div><p class="quien">${o.x ? `<span>${esc(o.x)}</span>` : ""}</p></div>`
      : `<button class="${cl}" data-i="${i}" aria-pressed="false" aria-label="${esc(o.n)}, ${dato(D, o)}" style="${v}"><i class="tab">${esc(o.x || o.n)}</i><div class="pz">${m === "letrero" ? lomo(o.n) : ""}<div class="ft">${foto(o, D)}</div></div>${m === "letrero" ? `<u class="nro" aria-hidden="true">${i + 1}</u>` : ""}<span><b>${esc(o.n)}</b><small>${esc(o.x)}</small><em>${enDos(dato(D, o))}</em></span></button>` };
  const eq = m !== "portada" ? "" : `<div class="st eq" data-i="-1" role="group" aria-label="${esc(D.pregunta)}" style="--tx:#fff6e6"><div class="tit" aria-hidden="true">${renglones(D.pregunta).map(r => `<div class="gig"><b>${esc(r)}</b></div>`).join("")}</div><div class="pz">${V.map((o, i) => `<div class="ft${o.foto && o.marco ? " rec" : ""}" style="--i:${i};--k:${colorDe(D, o)}">${foto(o, D)}</div>`).join("")}</div></div>`;
  E.innerHTML = `<header class="cabe"><span class="logo">${V.map(o => `<i style="background:${colorDe(D, o)}"></i>`).join("")}</span><small>${esc(D.nombre)}</small><h1>${esc(D.pregunta)}</h1><p class="lem">${esc(D.lema || "")}</p><span class="bts"><button class="inf" aria-label="Más del negocio: dirección y precios"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.800v.1"/></svg></button><button class="son" aria-label="Quitar o poner sonido"></button></span></header>
<div class="marco"><div class="pole ${m}${muchas}" data-w="-1"${m === "portada" ? ' aria-label="Deslice para ver a cada persona"' : ""}>${eq}${V.map(st).join("")}</div><div class="big"></div></div>
<div class="pie"><div class="banda"><i></i></div>${D.grupos.length > 1 ? `<button class="otros">Ver a ${D.grupos[1 - D.g].length === 1 ? "la otra persona" : `las otras ${D.grupos[1 - D.g].length} personas`}</button>` : ""}<p class="o"></p><div class="caras">${m === "letrero" ? V.map((o, i) => `<button data-i="${i}" aria-label="${esc(o.n)}, ${dato(D, o)}" style="--k:${colorDe(D, o)};--tx:${letra(colorDe(D, o), paleta(D))}"><b>${i + 1}</b><small>${enDos(dato(D, o))}</small></button>`).join("") : m !== "portada" ? "" : `<button data-i="-1" class="on" aria-label="Todos" style="--k:${mezcla(paleta(D).c[0], "#140f1d", .8)}"><svg class="todos" viewBox="0 0 52 52" fill="#fff6e6"><circle cx="18" cy="20" r="6.500"/><path d="M6 40c0-8 5-12.500 12-12.500S30 32 30 40z"/><circle cx="35" cy="18" r="6.500" opacity=".62"/><path d="M33 40c0-6-1.500-10-4-13 1.500-1 3.500-1.500 6-1.500 7 0 11.500 4.500 11.500 12.500V40z" opacity=".62"/></svg></button>` + V.map((o, i) => `<button data-i="${i}" aria-label="${esc(o.n)}" style="--k:${colorDe(D, o)}"><div class="ft" style="--cx:26px;--cy:28px;--f:.245">${foto(o, D)}</div></button>`).join("")}</div><button class="cta"></button><ul class="ofre">${(D.muestra || window.P.showPrices === false ? [] : window.P.services.slice(0, 5)).map(s => `<li><span>${esc(s.n)}</span><i></i><b>${precioTxt(s)}</b></li>`).join("")}</ul><p class="sinc" hidden>${!D.muestra && window.P.wa ? `<a target="_blank" rel="noopener" href="${esc(waUrl(window.P.wa, "Hola " + window.P.name + ", quiero agendar una cita"))}">Escríbanos por WhatsApp</a>` : ""}</p></div>`;
  E._d = D; E._m = m; acomoda(E);
  const F = /^(portada|letrero)$/.test(m) ? V.filter(o => o.foto && !o.marco && !SILUETA.has(o.foto)) : []; if (F.length) Promise.all(F.map(mideSilueta)).then(() => E.isConnected && acomoda(E));      // estos dos acomodan a la persona según su silueta
}
const pon = (s, o) => { for (const k in o) s.style.setProperty("--" + k, typeof o[k] === "number" && !["z", "f"].includes(k) ? o[k].toFixed(2) + (k === "r" ? "deg" : "px") : o[k]) };
const letraDe = e => parseFloat(getComputedStyle(e).fontSize);
const cabeEn = (e, max, min = 9) => { if (!e) return; e.style.fontSize = ""; const w = e.offsetWidth; if (w > max && w) e.style.fontSize = Math.max(min, letraDe(e) * max / w) + "px" };
/* ninguna letra se corta. El nombre va en los renglones que lo dejen más grande, y cada renglón de más tiene que valer la pena. Si ni así llega a leerse
   (seis personas en un celular angosto), se deja el primer nombre: el completo sale al escogerla, y siempre está para quien usa lector de pantalla.
   ancho = lo que se ve, según el alto que ocupe el nombre · alto = hasta dónde puede crecer · bien = de ese tamaño para arriba ya no se parte más · tope = cuántos renglones */
function cabeNombre(b, ancho, alto, bien, tope = 4) {
  let p = (b._n ||= b.textContent.trim()).split(/\s+/), m, q; b.style.fontSize = ""; const f0 = letraDe(b); alto ||= 3 * f0; bien ||= Math.max(13, .6 * f0);
  const pone = k => { b.classList.toggle("dos", k > 1); b.textContent = k > 1 ? reparte(p, k).join("\n") : p.join(" ") };
  for (;;) {
    m = 0; q = 1;
    for (let k = 1; k <= Math.min(tope, p.length) && m < bien; k++) {
      pone(k); const w = b.offsetWidth / letraDe(b), cabe = f => w * f <= ancho(k * f * 1.02) && (k < 2 || k * f * 1.02 <= alto); let a = 5, z = f0;
      if (cabe(z)) a = z; else for (let j = 0; j < 8; j++) { const c = (a + z) / 2; if (cabe(c)) a = c; else z = c }
      if (a > m * 1.15) { m = a; q = k }
    }
    const s = p.slice(0, -1); while (s.length > 1 && /^(de|del|la|las|los|y)$/i.test(s[s.length - 1])) s.pop();
    if (m >= 6 || !s.length || /^(dra?|licd?a?|don|doña)\.?$/i.test(s.join(" "))) break; p = s;
  }
  pone(q); if (m < f0) b.style.fontSize = m.toFixed(2) + "px";
}
/* la fecha: si a alguien no le cabe en un renglón, todas van en dos (el día arriba y la hora abajo); si ni así, más pequeña. L = [pastilla, ancho en un renglón, ancho en dos] */
function cabeFecha(L) {
  L.forEach(([e]) => { e.style.fontSize = ""; e.classList.remove("dos") }); if (!L.some(([e, x]) => e.offsetWidth > x)) return false;
  L.forEach(([e, x, x2 = x]) => { e.classList.toggle("dos", !!e.querySelector("i")); cabeEn(e, x2, 6) }); return true;
}
function acomoda(E) {
  if (CON_ESCENA.has(E._m)) return Ci?.T[E._m].acomoda(E); if (DOS.has(E._m)) return acomodaT(E);
  const P = E.querySelector(".pole"), K = E.querySelector(".caras"); if (!P) return; if (E._m === "letrero") K.classList.toggle("altas", cabeFecha([...K.children].map(b => [b.lastElementChild, b.clientWidth - 6]))); const C = [...P.children], n = C.length, W = P.clientWidth, H = P.clientHeight, w = +P.dataset.w; if (!W || !H || !n) return; E._h = H;
  if (E._m === "portada") return portada(E, P, C, W, H);
  const rot = w < 0 && E._m !== "letrero" ? C.map(s => [s.querySelector(":scope>span b"), s.querySelector(":scope>span em")]) : []; rot.forEach(([b]) => { b.style.fontSize = ""; b.classList.remove("dos") });
  const G = GEO[E._m](n, w, W, H, E._m === "abanico" && rot[0] ? letraDe(rot[0][0]) / 20 : 1);
  P.classList.toggle("bajas", !!G[0].bajo); P.classList.toggle("fila", !!G[0].fila);
  C.forEach((s, i) => {
    const g = G[i], d = E._m === "carpetas" && !g.bajo ? 31 : 0; let { cx, cy, hi } = g;
    if (s.classList.contains("conf")) {                      // foto con su fondo: tapa toda la caja, o se funde con el color donde va el nombre
      if (E._m === "abanico") { hi = Math.max(hi, g.w / .8 * 1.04); s.dataset.funde = "arriba" }
      else if (E._m === "carpetas" && i !== w) { cy -= d; s.dataset.funde = "lado" }
      else { hi = Math.max((g.h - d) * 1.02, 2 * Math.max(cx, g.w - cx) / .8 * 1.02) * (g.ex || 1); cy = Math.min(.235 * hi, .42 * (g.h - d)); delete s.dataset.funde }
    } else cy -= d;
    pon(s, { x: g.x, y: g.y, w: g.w, h: g.h, r: g.r || 0, z: g.z || 0, cx, cy, f: hi / 600, lx: g.lx || 0, le: g.le || 0, lw: g.lw || 0, pa: g.pa || 999, tb: g.tb || "0%" });
    s.classList.toggle("par", !!g.par);
  });
  if (E._m === "tarjetas") cabeFecha(rot.map(([b, e], i) => [e, G[i].w - 32 - b.offsetWidth, .42 * G[i].w]));       // el nombre y la fecha comparten renglón
  if (E._m === "carpetas") C.forEach((s, i) => { const t = s.querySelector(".tab"), an = G[i].w; cabeEn(t, an); s.style.setProperty("--tb", Math.max(0, Math.min(parseFloat(G[i].tb) / 100 * an, an - t.offsetWidth)).toFixed(1) + "px") });       // la pestaña mide lo que pide el oficio: si no cabe donde va, se corre
  rot.forEach(([b, e], i) => {
    const g = G[i], an = E._m === "tarjetas" ? g.w - 32 - e.offsetWidth : g.lw - (g.bajo && E._m === "piedras" ? e.offsetWidth + 9 : 0); cabeNombre(b, g.nom ? t => g.nom(t)[1] : () => an, g.la, g.bien);
    if (g.fec) { const t = b.offsetHeight, [x] = g.nom(t), [y, lf] = g.fec(t); g.lf = lf; pon(C[i], { lx: x, le: y - x }) }
  });
  if (rot.length && !/^(tarjetas|carpetas)$/.test(E._m)) cabeFecha(rot.map(([, e], i) => [e, G[i].lf || G[i].lw + (E._m === "piedras" ? 0 : 2)]));
  if (E._m === "letrero") rotula(E, C, G, w);
  const B = E.querySelector(".big"); if (w < 0) return; const g = G[w], m = n - 1; let l = 0, r = 0, b = 12, max = W - 112;
  if (E._m === "cuadros" || E._m === "espejos") { l = g.x; r = W - g.x - g.w; b = H - g.y - g.h + 14; max = g.w - 22 }
  if (E._m === "abanico") max = W - 74; if (E._m === "tarjetas") { max = Math.min(W - 92, g.w - 22); b = 24 }
  if (E._m === "piedras") { if (m === 2) { l = r = 84; max = W - 172 } else if (m === 1) { r = 84; max = W - 104 } else { max = W - 40; b = m ? Math.min(62, (W - 28 - 9 * (m - 1)) / m) + 10 : 12 } }
  if (E._m === "carpetas") { l = r = 30; max = W - 96; b = m * [0, 50, 50, 40, 33, 29][m] + 18 }
  if (E._m === "letrero") { l = g.x + g.pb; r = W - g.x - g.w + 4; b = H - g.y - g.h + 16 }
  B.style.cssText = `left:${l}px;right:${r}px;bottom:${b}px`; if (E._m === "letrero") return;
  // el nombre de quien se escogió: en un renglón, o en dos si así quedaba muy chico, y sin subirse a la cara. Va sobre la ropa, que detrás de él se oscurece
  const N = B.querySelector("b"), O = B.lastChild, T = C[w].style, v = k => parseFloat(T.getPropertyValue("--" + k)), fin = g.y + g.h, carp = E._m === "carpetas", cara = carp ? g.y + 31 + v("cy") + 102 * v("f") + 19 : E._m === "piedras" ? fin : g.y + v("cy") + 102 * v("f") + 6;
  O.hidden = false; N.style.paddingBottom = ""; let pie = H - b - O.offsetHeight - (carp ? 17 : 6); if (O.hidden = carp && !g.bajo && pie - cara < 45) pie = H - b - 14;      // Carpetas: si la hoja del nombre taparía la cara, se queda sin el oficio, que ya va en la pestaña
  const alto = Math.max(28, pie - cara); cabeNombre(N, () => max, alto, { piedras: 17, abanico: 27, tarjetas: 30 }[E._m] || 22, 2); if (!N.classList.contains("dos")) cabeEn(N, max);
  const mide = N.offsetHeight + cola(N) + (E._m === "piedras" ? tinta(N, 1) + 2 : 0); if (mide > alto) N.style.fontSize = letraDe(N) * alto / mide + "px"; N.style.paddingBottom = cola(N) + "px";
  T.setProperty("--so", Math.round(Math.min(Math.max(E._m === "cuadros" ? 126 : 150, 1.45 * (fin - pie + N.offsetHeight)), fin - g.y - v("cy") - 102 * v("f"))) + "px");
}

/* portada: el nombre llena el ancho y la cabeza le tapa un poquito */
const lienzo = document.createElement("canvas").getContext("2d");
/* cuánto se sale la tinta de su renglón: por abajo, una «g» o una «y» (sin ese campo, la etiqueta le tapaba la punta); por arriba, la tilde de una «Ñ» */
const tinta = (e, alta) => { const c = getComputedStyle(e), R = e.textContent.split("\n"); lienzo.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; const M = lienzo.measureText(R[alta ? 0 : R.length - 1]), d = (M.fontBoundingBoxAscent - M.fontBoundingBoxDescent) / 2; return Math.max(0, Math.ceil((alta ? M.actualBoundingBoxAscent - d : M.actualBoundingBoxDescent + d) - letraDe(e) / 2)) }, cola = e => tinta(e);
function gigante(g, W, y, tope, aire = 12) {               // ajusta el texto al ancho; devuelve el alto que ocupa. Una tilde más alta que «aire» lo baja, para que no se monte en lo de arriba
  const b = g.firstChild, R = b.textContent.toUpperCase().split("\n"), r = R.length - 1; g.style.fontSize = "100px"; const an = b.offsetWidth || 1; lienzo.font = '100px PortadaL,Impact,sans-serif'; const M = lienzo.measureText("H"), alto = t => lienzo.measureText(t).actualBoundingBoxAscent / 100, cap = alto("H"), asc = M.fontBoundingBoxAscent / 100, des = M.fontBoundingBoxDescent / 100;
  const L = r ? alto(R[1]) + .11 : 1, fs = Math.min(100 * (W - 26) / an, tope / (cap + r * L)), baja = g._b = Math.max(0, (alto(R[0]) - cap) * fs - aire);
  g.style.lineHeight = L; g.style.fontSize = fs + "px"; g.style.top = y + baja - ((L - (asc + des)) / 2 + asc - cap) * fs + "px"; return baja + (cap + r * L) * fs;
}
function portada(E, P, C, W, H) {
  const y0 = 58, tope = Math.min(186, H * .34), aire = E.clientWidth - W > 99 ? 46 : 12;      // en compu no hay nada encima
  C.forEach((s, i) => {
    if (i) {                                               // una persona
      const g = s.querySelector(".gig"), b = g.firstChild, p = b.textContent.trim().split(/\s+/); b.textContent = p.join(" "); let cap = gigante(g, W, y0, tope, aire); const largo = p.length > 1 && cap < Math.max(Math.min(44, .12 * W), .09 * W); if (largo) { b.textContent = reparte(p, 2).join("\n"); cap = gigante(g, W, y0, tope, aire) }
      const solo = cap - g._b, pie = y0 + g._b + solo, conf = s.classList.contains("conf"), S = !conf && SILUETA.get(vista(E._d)[s.dataset.i].foto), alto = y => Math.min((H - y) / .925, W * 1.5); let yh = largo ? pie + 6 : pie - solo * (solo > 120 ? .3 : .38);
      if (S) {                                              // qué parte del nombre pierde más de un cuarto de la letra detrás de la cabeza. Lo normal es letra y media; con mucho pelo eran más de dos, y entonces la persona baja hasta que solo lo roza
        const an = b.offsetWidth, y = pie - (largo ? .12 : .25) * solo, tope = Math.max(.145, 1.65 / Math.max(...b.textContent.split("\n").map(r => r.length))), tapa = () => { const h = alto(yh); return Math.max(...S.cabeza.map((x, k) => H - h + (k + .5) * h / 200 < y ? x : 0)) * .8 * h / an };
        if (tapa() > tope) while (yh < pie + 60 && tapa() > .55 * tope) yh += 2;
      }
      const hi = conf ? Math.max(H * 1.02, W / .8 * 1.02) : alto(yh);
      if (conf) gigante(g, W, H - 70 - cap, tope, aire);                                     // con fondo, el nombre va abajo para no tapar la cara
      return pon(s, { cx: W / 2, cy: conf ? .235 * hi : H - hi + .235 * hi, f: hi / 600 });
    }
    let y = y0; const t = [...s.querySelectorAll(".gig")]; t.forEach((g, j) => { y += gigante(g, W, y, Math.min(tope, H * .2), j ? 12 : aire) + 20 }); y -= 20;
    const F = [...s.querySelectorAll(".ft")], n = F.length, alto = H - (y - (y - y0) / t.length * .1);                 // el equipo completo
    const X = [[.5], [.29, .71], [.19, .5, .81], [.14, .38, .62, .86], [.12, .31, .5, .69, .88], [.1, .26, .42, .58, .74, .9]][n - 1], atras = [[0], [0, 0], [1, 0, 1], [1, 0, 0, 1], [0, 1, 0, 1, 0], [0, 1, 0, 0, 1, 0]][n - 1], paso = n > 1 ? (X[1] - X[0]) * W : W;
    const hi = Math.min(alto / .925, paso / (n > 4 ? .13 : n > 3 ? .182 : .2), W * 1.3), baja = n > 3 ? hi * .055 : 0;
    F.forEach((f, j) => { const a = atras[j]; pon(f, { cx: X[j] * W, cy: H - hi + .235 * hi + (a ? 0 : baja) + (f.classList.contains("rec") ? hi * .06 : 0), f: hi / 600 }); f.style.zIndex = a ? 1 : 2 });
  });
  E._c = C.map(s => s.dataset.i < 0 ? mezcla(paleta(E._d).c[0], "#140f1d", .86) : getComputedStyle(s).getPropertyValue("--k").trim());
  ponHoja(E, E._i ?? -1);
}

/* letrero: el nombre va parado, leyendo hacia arriba, y llena su campo sin deformarse */
const lomo = n => `<div class="lomo" aria-hidden="true">${[...n.trim().toUpperCase()].map(c => `<i>${c === " " ? "&nbsp;" : esc(c)}</i>`).join("")}</div>`;
function rotula(E, C, G, w) {
  const V = vista(E._d), lista = document.fonts.check("400 40px Letrero"); if (!lista) document.fonts.load("400 40px Letrero").then(() => E.isConnected && acomoda(E)).catch(() => { });
  const R = C.map(s => s.querySelector(".lomo")); R.forEach(L => { const k = lista + L.textContent; if (L._k !== k) { L._k = k; L._an = 0 } }); R.forEach(L => L._an ||= L.offsetWidth || 1);      // el largo de cada nombre se mide una sola vez
  lienzo.font = "100px Letrero,Impact,sans-serif"; const M = lienzo.measureText("H"), cap = M.actualBoundingBoxAscent, pie = (100 - M.fontBoundingBoxAscent - M.fontBoundingBoxDescent) / 2 + M.fontBoundingBoxDescent;
  C.forEach((s, i) => {
    const g = G[i], L = R[i], an = L._an, alto = Math.max(cap, lienzo.measureText(L.textContent).actualBoundingBoxAscent), e = Math.min((g.l1 - g.l0) / an, g.lt / alto), gr = cap * e, tilde = (alto - cap) * e, izq = (g.tira ? (g.ti - gr - tilde) / 2 : g.li) + tilde;      // «alto» cuenta las tildes, para que no se salgan por la orilla
    // la caja del nombre mide 100 de alto y gira sobre su esquina de abajo a la izquierda: ahí arranca la primera letra. En la tira arranca abajo; en el ancho termina arriba, a la par de la cabeza
    pon(L, { ox: izq + (pie + cap) * e, oy: (g.tira ? g.l1 : g.l0 + an * e) - 100, le: e.toFixed(4) }); pon(s, { ti: g.tira ? g.ti : 0, nx: g.tira ? g.ti / 2 : Math.max(23, izq + gr / 2) });
    s.classList.toggle("tira", !!g.tira); s.tabIndex = w >= 0 && i !== w ? -1 : 0; if (g.tira) return;
    // en el ancho, la persona se arrima al nombre, pero su ropa no pasa sobre las letras. aire = lo que la foto deja vacío a la izquierda, a esa altura
    g.pb = izq + gr; if (s.classList.contains("conf")) return;
    const hi = Math.min(.95 * g.h, (g.w - g.pb + 10) / .704), { foto } = V[s.dataset.i], S = SILUETA.get(foto), r = y => Math.min(49, Math.max(0, Math.floor((y - g.h + hi) / hi * 50))), aire = !foto ? .08 : S ? Math.max(0, Math.min(...S.slice(r(g.l0), r(g.l0 + an * e) + 1)) - .013) : 0;
    pon(s, { cx: Math.max(g.pb + (g.w - g.pb) / 2, g.pb - 10 + .4 * hi, g.pb + 2 + (.4 - .8 * aire) * hi), cy: g.h - .765 * hi, f: hi / 600 });
  });
}
function enciende(s) {                                      // al escoger, el nombre se prende letra por letra, de abajo hacia arriba, con un golpecito que sube de tono
  const L = [...s.querySelectorAll(".lomo i")], r = enciende.v = (enciende.v || 0) + 1, v = vuelta; L.forEach((c, i) => llegaDe(c, { opacity: .26 }, { duration: 260, delay: 150 + i * 46, easing: "ease-out" }));
  if (!calmado) for (let i = 0; i < Math.min(L.length, 10); i++) setTimeout(() => r === enciende.v && v === vuelta && !editando() && suena("franja", .14, 1.15 + i * .07), 150 + i * 46);
}

/* ---------- movimiento ----------
   Un solo ritmo para los 9 temas: lo que llega entra rápido y se asienta en medio segundo, lo que se va arranca suave y sale en un tercio.
   La foto se funde con un paso al lado, las letras ruedan de izquierda a derecha, un panel barre entre un paso y otro y lo nuevo entra en fila. */
const LLEGA = "cubic-bezier(.16,1,.3,1)", SEVA = "cubic-bezier(.11,0,.5,0)", BARRE = "cubic-bezier(.65,0,.35,1)";
/* Toda animación pasa por aquí. Cada pieza se queda con sus últimas animaciones: si el recolector de memoria se las lleva antes de que la pieza
   se anime otra vez, Chrome la deja sin pintar o sin recibir toques (visto en la pastilla de «Listo»; lo vigila prueba/pintura.py). */
const ULT = new WeakMap();
const mueve = (e, c, o) => { const x = e.animate(c, o), v = ULT.get(e) || []; v.push(x); ULT.set(e, v.filter((a, i) => i >= v.length - 3 || a.playState === "running" || a.pending)); return x };
const anima = (e, c, o) => e && !calmado ? mueve(e, c, { easing: LLEGA, fill: "backwards", ...o }) : null;
const llegaDe = (e, c, o) => anima(e, [{ ...c, offset: 0 }], { duration: 500, ...o });                // de «c» a como está
const seVaA = (e, c, o) => anima(e, [{ ...c, offset: 1 }], { duration: 310, easing: SEVA, fill: "both", ...o });
const entran = (L, base = 0, lado = -1, paso = 50) => L.forEach((e, i) => llegaDe(e, { opacity: 0, translate: lado * 24 + "px 0" }, { duration: 480, delay: base + i * paso }));
const orilla = (b, der) => { const t = $("tel").getBoundingClientRect(), r = b.getBoundingClientRect(), k = t.width / $("tel").offsetWidth || 1; return der ? (t.right - r.left) / k + 8 : (t.left - r.right) / k - 8 };
const rueda = (b, base = 0, dur = 500) => b && llegaDe(b, { transform: `translateX(${orilla(b)}px)` }, { duration: dur, delay: base });
const ruedaFuera = b => seVaA(b, { transform: `translateX(${orilla(b, 1)}px)` });
function ponHoja(E, i) {                                     // deja a la vista una sola hoja: -1 es el equipo completo
  const P = E.querySelector(".pole"), C = [...P.children]; E._i = i = Math.max(-1, Math.min(C.length - 2, i)); C.forEach((s, j) => s.classList.toggle("ve", j === i + 1)); P.style.background = E._c[i + 1]; E.querySelector(".cabe").style.color = getComputedStyle(C[i + 1]).getPropertyValue("--tx");
}
function pasaHoja(E, a) {
  const P = E.querySelector(".pole"), W = P.clientWidth, de = E._i, d = a > de ? 1 : -1, S = P.children[de + 1], N = P.children[a + 1]; P.getAnimations({ subtree: true }).forEach(x => x.cancel()); P.querySelectorAll(".sale").forEach(s => s.classList.remove("sale"));
  ponHoja(E, a); if (S === N) return; S.classList.add("sale");
  if (calmado) { const f = [...S.children].map(c => mueve(c, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "both" })); [...N.children].forEach(c => mueve(c, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 })); clearTimeout(E._t); E._t = setTimeout(() => { S.classList.remove("sale"); f.forEach(x => x.cancel()) }, 210); return }
  anima(P, [{ backgroundColor: E._c[de + 1] }, { backgroundColor: E._c[a + 1] }], { duration: 300, easing: "ease-out" });
  const van = [seVaA(S.querySelector(".pz"), { opacity: 0, transform: `translateX(${-d * W * .11}px)` }), seVaA(S.querySelector(".quien"), { opacity: 0 }, { duration: 90 }), ...[...S.querySelectorAll(".gig>b")].map(ruedaFuera)];
  llegaDe(N.querySelector(".pz"), { opacity: 0, transform: `translateX(${d * W * .17}px)` }); N.querySelectorAll(".gig>b").forEach((b, j) => rueda(b, j * 60)); llegaDe(N.querySelector(".quien"), { opacity: 0 }, { duration: 320, delay: 170, easing: "ease-out" });
  clearTimeout(E._t); E._t = setTimeout(() => { S.classList.remove("sale"); van.forEach(x => x?.cancel()) }, 330);
}
function ponFrase(L, abajo = 0) {                            // letras del panel: gigantes en Portada, con la letra del tema en los demás. «abajo» guarda campo para lo que va debajo
  const T = $("barre").querySelector(".txt"), W = T.clientWidth, H = T.clientHeight, po = D.tema === "portada"; T.style.paddingBottom = abajo + "px"; T.innerHTML = L.map(x => `<div class="${po ? "gig" : "ln"}"><b>${esc(x)}</b></div>`).join(""); const G = [...T.children]; let fin = H / 2;
  if (po) { const c = G.map(g => gigante(g, W - 22, 0, H * .2)), tot = c.reduce((a, b) => a + b) + 22 * (G.length - 1); let y = (H - tot - abajo) / 2; G.forEach((g, i) => { gigante(g, W - 22, y, H * .2); y += c[i] + 22 }); fin = y } else { G.forEach(g => cabeEn(g.firstChild, W - 56)); fin = Math.max(...G.map(g => g.offsetTop + g.offsetHeight)) + Math.max(14, letraDe(G[G.length - 1].firstChild) * .12) }
  return [G.map(g => g.firstChild), fin];
}
const quitaPanel = () => { const B = $("barre"); B.getAnimations({ subtree: true }).forEach(x => x.cancel()); B.classList.remove("ve", "tapa"); B.style.cssText = ""; B.querySelector(".c-tapa")?.remove(); const t = B.querySelector(".tapat"); if (t) t.remove(); if (cortes.length || t) sueltaCorte() };
const muevePanel = (a, b) => mueve($("barre").firstElementChild, [{ transform: `translateX(${a}%)` }, { transform: `translateX(${b}%)` }], { duration: 450, easing: BARRE, fill: "both" }).finished;
const funde = (e, a, b, ms) => mueve(e, [{ opacity: a }, { opacity: b }], { duration: ms, easing: "ease-out", fill: "both" }).finished;
let salta = null; const aguanta = ms => new Promise(ok => { const t = setTimeout(ok, ms); salta = () => { clearTimeout(t); ok() } });      // un toque en el panel lo apura
async function barrido(L, medio, sale) {                     // entra, tapa, cambia lo de abajo, y sale por el otro lado
  const B = $("barre"), r = vuelta, W = E.clientWidth; if (B.classList.contains("ve")) return; B.classList.add("ve"); const [b] = ponFrase(L); suena("inunda"); fxExtra.tocar("barrido", .38, "transicion"); setTimeout(() => r === vuelta && suena("marca", .4, .86), 300);
  try {
    if (calmado) { await funde(B, 0, 1, 160); if (r !== vuelta) return; medio(); await aguanta(620); if (r !== vuelta) return; sale?.(); await funde(B, 1, 0, 240) }
    else { b.forEach((x, i) => llegaDe(x, { opacity: 0, translate: -W * .13 + "px 0" }, { duration: 480, delay: 210 + i * 70 })); await muevePanel(-152, 0); if (r !== vuelta) return; medio(); await aguanta(560); if (r !== vuelta) return; suena("pasa"); sale?.(); fxExtra.tocar("roce", .36, "transicion"); await muevePanel(0, 187) }
  } catch (e) { if (r === vuelta && e?.name !== "AbortError") return cae(e) } if (r === vuelta) finPanel();
}
/* al irse el panel se pinta lo que llegó mientras tapaba (las fotos) */
let pendiente = false;
function finPanel() { quitaPanel(); if (pendiente && abierto && !arriba("done")) { pendiente = false; repinta() } }
/* la entrada: el nombre del negocio a pantalla completa, con su raya y su frase. Abre la página y, al editar, se queda quieta para verla */
function pintaTapa() {
  if (cine()) return cine().tapa(); if (dosT()) return tapaT(); quitaPanel(); const B = $("barre"), po = D.tema === "portada", c = po ? E._c[0] : colorDe(D, V[0]), Y = B.querySelector(".raya"), Lm = B.querySelector(".lema"), lema = (D.lema || "").trim();
  B.style.setProperty("--bc", c); B.style.setProperty("--bt", po ? "#fff6e6" : letra(c, paleta(D))); B.classList.add("ve", "tapa");
  const n = D.nombre.trim().split(/\s+/), [b, y] = D.ent && logoDe(D) ? ponLogo(lema ? 62 : 24) : ponFrase(n.length > 1 ? renglones(D.nombre.padEnd(12)) : n, lema ? 62 : 24); Y.style.top = y + "px"; Lm.textContent = lema; Lm.style.top = y + 27 + "px"; return [b, Y, Lm];
}

function ponLogo(abajo) {                                     // la misma entrada de los nueve, con el logo en lugar del nombre
  const T = $("barre").querySelector(".txt"), W = T.clientWidth, H = T.clientHeight, L = logoDe(D), h = Math.min(Math.max(84, Math.min(180, Math.sqrt(36000 / L.r))) * Math.max(1, Math.min(1.7, W / 480)), W * .72 / L.r); T.style.paddingBottom = abajo + "px"; T.innerHTML = `<div class="enl"><b>${logoT(D, h, W * .72)}</b></div>`; return [[T.querySelector("b")], (H - abajo + h) / 2 + 26];
}
/* ---------- temas con escena propia: Contraste, Visita y Carta ----------
   Están en cine.js y cine.css, que solo se bajan si hacen falta. cine() es el diseño de esos que está puesto (o nada); Ci es todo lo que da cine.js y kit() lo que se le presta. */
const CON_ESCENA = new Set(["contraste", "visita", "carta"]); let Ci = null, trae = null;
const cine = () => Ci && D ? Ci.cine() : undefined, pintaVars = (el, v) => { el._c = Object.keys(v).map(k => "--" + k); for (const k in v) el.style.setProperty("--" + k, v[k]) };
const traeCine = donde => trae ||= Promise.all([Ci || new Promise((ok, no) => { const s = document.createElement("script"); s.src = BASE + "cine.js" + VER; s.onload = ok; s.onerror = no; document.head.append(s) }), hoja(donde, "cine.css")]).then(() => { Ci ||= window.CitalyCine(kit()) }, e => { trae = null; throw e });
const kit = () => ({
  $, R: () => R, pagina, espera, calmado, BASE, COLORES, hexa, aHex, mezcla, luz, contraste, vista, foto, dosD, corta, larga, las, may, min1, con, juntas, diaCorto, diaLargo, hoyS, campo, dato, primeroDe, reparte, pon, lienzo,
  LLEGA, VIAJE, mueve, llegaDe, seVaA, quitaPanel, finPanel, funde, aguanta, tintas, logoDe, miraLogo, logoT, estrella, inicial, rehazT, suena, suenaPersona, escala, fxExtra, escoge, aServicio, botonEsc, conZona, totalTxt, pintaHoras, botonBook, malo, arriba, paso, foco, repinta, cae,
  get D() { return D }, get V() { return V }, get E() { return E }, get quien() { return quien }, get vuelta() { return vuelta }, get mandando() { return mandando }, get CARGA() { return CARGA }, get FOTOS() { return FOTOS }, get pendiente() { return pendiente }, set sala(v) { sala = v }, nueva: () => ++vuelta, repintaYa: () => { pendiente = false; repinta() }
});
/* ---------- temas de dos tintas: Mitades, Eclipse y Fundido ----------
   Dos colores y nada más: --osc el oscuro y --cla el claro. Lo que está quieto (el nombre, los números, el botón, el logo) se dibuja dos veces, con las tintas
   al revés, y un recorte decide cuál se ve: por eso las letras cambian de color justo en el corte. Lo que se desliza o se escribe (servicio, repaso, listo)
   no se puede dibujar dos veces: va una sola vez, en blanco y negro, y tres capas encima (.tin) lo vuelven de esas dos tintas, también justo en el corte.
   --corte dice cuánto hay del lado claro: 0 nada · 1 lo de cada diseño · LLENO toda la pantalla. Entre una pantalla y otra va y vuelve: hace de barrido.
   Con los colores de siempre, que traen uno por persona, se usan el papel y la tinta. El recorrido, los textos y los sonidos son los mismos de los nueve. */
const DOS = new Set(["mitades", "eclipse", "fundido"]), dosT = () => !!D && DOS.has(D.tema), alFrente = () => dosT() || !!cine(), IDA = "cubic-bezier(.6,0,.8,.4)", VIAJE = "cubic-bezier(.65,0,.2,1)";
try { CSS.registerProperty({ name: "--corte", syntax: "<number>", inherits: true, initialValue: "1" }) } catch { }      // así se puede animar; donde no se pueda, cambia de golpe
/* [oscuro, claro]. La persona va a color; en blanco y negro solo si el negocio lo escogió (D.bn). Con «un solo color» va el del negocio con la tinta que mejor se lea encima */
function tintas(D) {
  const P = paleta(D); if (P.a) return [P.a, P.b];
  if (P.k === "propio") { const b = P.c[0]; if (contraste(b, "#ffffff") >= contraste(b, "#141218")) return [b, "#ffffff"]; const o = hexa(mezcla(b, "#0d0b10", .92)); return [aHex(o.map((v, i) => Math.min(v, hexa(b)[i]))), b] }
  return luz(P.p) < luz(P.t) ? [P.p, P.t] : [P.t, P.p];
}
const sobre = (a, b) => aHex(hexa(b).map((v, i) => { const x = hexa(a)[i]; return x > 254 ? 0 : 255 * (v - x) / (255 - x) }));      // el color de la capa que multiplica: con la oscura encima, el blanco queda exacto en la clara

/* El logo del negocio. Si no trae fondo y su forma la da la silueta, se pinta con cada tinta; si no, sale como es. Sin logo va el nombre, en letra gigante */
const LOGOS = {}, logoDe = D => (D.logo && LOGOS[D.logo] || {}).v;
function miraLogo(u) {
  if (!u) return Promise.resolve(null); if (LOGOS[u]) return LOGOS[u].p;
  const L = LOGOS[u] = { v: undefined }, baja = cors => new Promise((ok, no) => { const i = new Image(); if (cors) i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = u });
  const lee = i => {
    const k = Math.min(1, 480 / Math.max(i.naturalWidth, i.naturalHeight, 1)), A = Math.max(1, Math.round(i.naturalWidth * k)), H = Math.max(1, Math.round(i.naturalHeight * k)), c = document.createElement("canvas"); c.width = A; c.height = H; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0, A, H); const d = x.getImageData(0, 0, A, H).data;
    let x0 = A, x1 = -1, y0 = H, y1 = -1, n = 0, suma = 0, orilla = 0, tono = 0;
    for (let y = 0, j = 0; y < H; y++) for (let X = 0, antes = -1; X < A; X++, j += 4) { const v = d[j + 3] < 40 ? -1 : .299 * d[j] + .587 * d[j + 1] + .114 * d[j + 2]; if (v >= 0) { n++; suma += v; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, y); y1 = y; if (X && antes < 0) orilla++; else if (X && Math.abs(v - antes) > 40) tono++ } else if (antes >= 0) orilla++; antes = v }
    if (!n) return null; const w = x1 - x0 + 1, h = y1 - y0 + 1, lleno = n / (w * h), r = document.createElement("canvas"); r.width = w; r.height = h; r.getContext("2d").drawImage(c, x0, y0, w, h, 0, 0, w, h);      // sin el aire de alrededor
    const silueta = lleno < .88 && tono <= .3 * orilla; return { u: r.toDataURL("image/png"), r: w / h, t: silueta ? "tinta" : "solo", f: silueta || lleno > .7 ? "" : suma / n < 128 ? "claro" : "oscuro" };      // f = la base que ocupa para leerse
  };
  return L.p = baja(true).then(lee).catch(() => baja(false).then(i => ({ u, r: i.naturalWidth / (i.naturalHeight || 1) || 1, t: "solo", f: "" }))).catch(() => null).then(v => L.v = v);      // de otro sitio y sin permiso para leerlo: sale como es
}
const lienzoT = () => { lienzo.font = "900 100px Portada,Impact,sans-serif"; return lienzo }, anchoT = R => { const x = lienzoT(); return Math.max(...R.map(r => x.measureText(r).width / 100)) };
const nombreLogo = t => { const p = t.trim().toUpperCase().split(/\s+/); return reparte(p, Math.min(p.length, t.length < 11 ? 1 : t.length < 27 ? 2 : 3)) };
/* alto = lo que mide en su lugar · an = lo más ancho que puede ser */
function logoT(D, alto, an) {
  const L = logoDe(D); if (L) { const h = Math.min(alto, an / L.r); return `<span class="lg ${L.t} ${L.f}" role="img" aria-label="${esc(D.nombre)}" style="--u:url(${esc(L.u)});width:${(h * L.r).toFixed(1)}px;height:${h.toFixed(1)}px"><i></i></span>` }
  const R = nombreLogo(D.nombre), f = Math.min(alto / (R.length * .8), an / anchoT(R)); return `<span class="lg txl" style="font-size:${f.toFixed(1)}px">${R.map(r => `<b>${esc(r)}</b>`).join("")}</span>`;
}
const logoCab = (D, W) => logoT(D, 42, logoDe(D) ? 118 : Math.min(210, W * .46));

const doble = (cl, h) => `<div class="ly a ${cl}">${h}</div><div class="ly b ${cl}" aria-hidden="true" inert>${h}</div>`;
const estrella = D => Math.max(0, vista(D).indexOf(primeroDe(D)));      // aquí siempre hay alguien al frente: arranca con quien tiene campo primero
const inicial = n => (n.replace(/^(dra?|licd?a?|don|doña)\.?\s+/i, "").trim().normalize("NFD")[0] || "?").toUpperCase();
const MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M0 7h24M0 17h24"/></svg>';
/* llegó algo que cambia las medidas (la letra o el logo): se vuelve a armar cuando nada lo tapa */
const rehazT = (E, D, m) => { if (!E.isConnected || E._d !== D || E._m !== m) return; if (D.muestra) pintaEsc(E, D, m); else if (abierto && !$("barre").classList.contains("ve")) repinta(); else pendiente = true };
function pintaT(E, D, m) {
  const V = vista(D), i0 = V[E._i] ? E._i : estrella(D); if (D.logo && logoDe(D) === undefined) miraLogo(D.logo).then(() => rehazT(E, D, m));
  E.innerHTML = doble("fon", '<div class="nom"><b></b></div><div class="ini"><b></b></div>') + `<div class="gen pole">${V.map((o, i) => o.foto ? `<div class="ph" data-i="${i}">${foto(o, D)}</div>` : "").join("")}</div>` + doble("ui", `<header class="arr">${logoCab(D, E.clientWidth || 390)}<span class="bts"><button class="son" aria-label="Quitar o poner sonido"></button><button class="inf" aria-label="Más del negocio: dirección y precios">${MENU}</button></span></header>
<div class="pie"><div class="preg"><h1>${esc(D.pregunta)}</h1><p class="lem">${esc(D.lema || "")}</p></div>${V.length > 1 ? `<div class="caras nums" role="group" aria-label="${esc(D.pregunta)}">${V.map((o, i) => `<button data-i="${i}" aria-label="${esc(o.n)}, ${dato(D, o)}">${i + 1}</button>`).join("")}</div>` : ""}<p class="of"></p><button class="cta"></button><p class="sinc" hidden>${!D.muestra && window.P.wa ? `<a target="_blank" rel="noopener" href="${esc(waUrl(window.P.wa, "Hola " + window.P.name + ", quiero agendar una cita"))}">Escríbanos por WhatsApp</a>` : ""}</p></div>`);
  E._d = D; E._m = m; const N = E.querySelectorAll(".caras"); if (N[1]) N[0].onscroll = () => { N[1].scrollLeft = N[0].scrollLeft }; llenaT(E, i0);
}
/* pone a la persona al frente y a las dos de los lados en sombra, sin volver a armar la pantalla */
function llenaT(E, i) {
  const D = E._d, V = vista(D), o = V[i], n = V.length, G = E.querySelector(".gen"); E._i = i; [G, ...E.querySelectorAll(".nom b,.ini b")].forEach(x => x.getAnimations({ subtree: true }).forEach(a => a.cancel()));
  const ot = cada(n - 1, j => (i + 1 + j) % n).filter(j => V[j].foto && !V[j].marco), der = ot[0], izq = ot.length > 1 ? ot[ot.length - 1] : -1;
  [...G.children].forEach(p => { const j = +p.dataset.i; p.className = "ph" + (j === i ? " yo" + (o.marco ? " mar" : "") : j === der ? " so s1" : j === izq ? " so s0" : "") });
  E.querySelectorAll(".ini b").forEach(b => b.textContent = o.foto ? "" : inicial(o.n)); E.querySelectorAll(".caras button").forEach(b => { const on = +b.dataset.i === i; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on) });
  if (D.muestra) { E.querySelectorAll(".of").forEach(e => e.textContent = o.x); E.querySelectorAll(".cta").forEach(e => e.textContent = "Agendar con " + con(o.n)) } acomodaT(E);
}
/* el nombre va en un renglón mientras se lea grande; si es largo, en dos o tres. L = de un renglón al otro, con campo para las tildes */
function renglonesT(t, an, uno, varios, bien) {
  const x = lienzoT(), p = t.trim().toUpperCase().split(/\s+/), alto = r => x.measureText(r).actualBoundingBoxAscent / 100, cap = alto("H"); let m = null;
  for (let k = 1; k <= Math.min(3, p.length); k++) { const R = k > 1 ? reparte(p, k) : [p.join(" ")], L = Math.max(...R.slice(1).map(alto), cap) + .09, f = Math.min(an / anchoT(R), k < 2 ? uno : varios / (cap + (k - 1) * L)); if (!m || m.f < bien && f > m.f * 1.2) m = { R, L, f, cap, til: alto(R[0]) - cap } }
  const M = x.measureText("H"); m.sube = f => ((m.L - (M.fontBoundingBoxAscent + M.fontBoundingBoxDescent) / 100) / 2 + M.fontBoundingBoxAscent / 100 - cap) * f; m.alto = (cap + (m.R.length - 1) * m.L) * m.f; return m;      // sube = de la orilla de la caja a donde arrancan las mayúsculas
}
const cajaT = (e, x, y, w, h) => { if (e) e.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px` };
function acomodaT(E) {
  const H = E.clientHeight, D = E._d, o = D && vista(D)[E._i], U = E.querySelector(".ui"); let W = E.clientWidth; if (!W || !H || !o || !U) return; E._h = H; E._w = W;
  if (!document.fonts.check("900 40px Portada")) document.fonts.load("900 40px Portada").then(L => L.length && rehazT(E, D, E._m)).catch(() => { });
  const pie = U.querySelector(".pie"), alLado = pie.offsetLeft > 40; E._p = pie.offsetHeight; if (alLado) W = pie.offsetLeft;      // con el celular acostado, lo que se lee va a la derecha
  const ancha = W > H * 1.1, arr = U.querySelector(".arr").offsetHeight, base = alLado ? H : H - E._p;
  const N = renglonesT(o.n, W * .93, H * (ancha ? .36 : .235), H * (ancha ? .3 : .2), Math.min(84, W * .21)), y0 = arr + Math.min(27, H * .035), y = y0 + Math.max(0, N.til * N.f - (y0 - arr) - 6), fin = y + N.alto;
  E.querySelectorAll(".nom").forEach(e => { e.style.cssText = `top:${(y - N.sube(N.f)).toFixed(1)}px;font-size:${N.f.toFixed(2)}px;line-height:${N.L.toFixed(3)}`; e.firstChild.textContent = N.R.join("\n") });
  /* Fundido: el nombre va en la oscura, así que el degradado arranca donde termina el nombre */
  const fu = E._m === "fundido", g = fin / H * 100 - 5; [["--ini", g], ["--fin", Math.max(63, g + 22)]].forEach(([k, v]) => fu && g > 21 ? E.style.setProperty(k, v.toFixed(1) + "%") : E.style.removeProperty(k));
  /* En individual, separar la foto del título completo. En equipo se mantiene la composición original. */
  const yh = fin - (N.R.length > 1 ? .26 : .43) * N.cap * N.f, hi = Math.min(D.op.length === 1 ? Math.max(1, base - fin - 6) : (base - yh) / .925, W * 1.5), an = .8 * hi, yo = E.querySelector(".yo"), hs = .81 * hi, ws = .8 * hs, lado = Math.max(.3 * an, Math.min(.52 * an, W / 2 - .3 * ws));
  if (yo && !o.marco) cajaT(yo, (W - an) / 2, base - hi, an, hi); E.querySelectorAll(".so").forEach(s => cajaT(s, W / 2 + (s.classList.contains("s1") ? lado : -lado) - ws / 2, base - hs, ws, hs));
  const top = fin + Math.max(10, H * .018), al = base - top - 10, aw = Math.min(W * .82, al * .8); if (yo && o.marco) cajaT(yo, (W - aw) / 2, top, aw, Math.min(al, aw * 1.25));      // con su fondo: en un marco, debajo del nombre
  const x = lienzoT(), I = E.querySelector(".ini b").textContent; if (I) { const c = x.measureText(I), cI = c.actualBoundingBoxAscent / 100, M = x.measureText("H"), a = M.fontBoundingBoxAscent / 100, d = M.fontBoundingBoxDescent / 100, f = Math.min(al * (fu ? .84 : 1) / cI, W * (fu ? .56 : .7) / (c.width / 100)), t0 = ((1 - a - d) / 2 + a - cI) * f; E.querySelectorAll(".ini").forEach(e => e.style.cssText = `top:${(top + (al - cI * f) / 2 - t0).toFixed(1)}px;font-size:${f.toFixed(1)}px;--it:${(t0 - .06 * f).toFixed(1)}px;--ib:${(f - t0 - cI * f - .06 * f).toFixed(1)}px`) }      // --it y --ib: en Fundido la inicial va sobre un bloque oscuro de su tamaño
}
const desdeT = k => `desde ${k.d ? min1(diaCorto(k.s)) + " a " : ""}${las(larga(k.h))}`;
function botonT() {
  const o = V[quien], k = o && campo(D, o), p = primeroDe(D), t = CARGA ? "Buscando horas…" : k ? "Agendar con " + con(o.n) : p ? o.n + " no tiene campo" : "No hay campos en estos días";
  E.querySelectorAll(".pie>.cta").forEach(c => { c.disabled = !k; c.textContent = t }); E.querySelectorAll(".of").forEach(e => { e.textContent = [o && o.x, k && desdeT(k)].filter(Boolean).join(" · ") }); E.querySelectorAll(".sinc").forEach(w => w.hidden = CARGA || !!p);
  E.querySelectorAll(".caras button").forEach(b => { const on = +b.dataset.i === quien; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on) });
  const N = E.querySelector(".caras"), v = N && N.querySelector(".on"); if (v && (v.offsetLeft < N.scrollLeft + 8 || v.offsetLeft + v.offsetWidth > N.scrollLeft + N.clientWidth - 8)) N.scrollTo({ left: v.offsetLeft - (N.clientWidth - v.offsetWidth) / 2, behavior: calmado ? "auto" : "smooth" });
  if (Math.abs(E.querySelector(".pie").offsetHeight - E._p) > 1) acomodaT(E);      // si el renglón de lo que hace pidió dos, la foto se acomoda
}

/* ---------- su movimiento: el corte ---------- */
const LLENO = () => D.tema === "eclipse" ? 8 : 2; let cortes = [], turnoT = 0;
const mueveCorte = (a, b, ms, curva) => { const x = mueve($("tel"), [{ "--corte": a }, { "--corte": b }], { duration: ms, easing: curva, fill: "both" }); cortes.push(x); return x };
const sueltaCorte = () => { cortes.splice(0).forEach(x => x.cancel()); $("tel").style.removeProperty("--corte") };
const subenT = (L, base = 0) => L.filter(e => e && !e.hidden).forEach((e, i) => llegaDe(e, { opacity: 0, translate: "0 26px" }, { duration: 520, delay: base + i * 45 }));
function llegaT() {                                          // la persona sube, las sombras se abren a los lados y el nombre sube detrás
  llegaDe(E.querySelector(".yo"), { opacity: 0, transform: "translateY(9%) scale(.94)" }, { duration: 760 }); E.querySelectorAll(".so").forEach(s => llegaDe(s, { opacity: 0, transform: `translateX(${s.classList.contains("s1") ? -34 : 34}%)` }, { duration: 900, delay: 150 }));
  E.querySelectorAll(".nom b,.ini b").forEach(b => llegaDe(b, { opacity: 0, transform: "translateY(46%)" }, { duration: 620 }));
}
function ponT(i, suave) {                                    // cambia de persona: el corte se cierra, y al abrirse ya está la otra
  const r = ++turnoT, v = vuelta, c0 = D.tema === "eclipse" ? .25 : D.tema === "fundido" ? .55 : 0; sueltaCorte(); if (!suave || calmado) return llenaT(E, i);
  [E.querySelector(".yo"), ...E.querySelectorAll(".ini b")].forEach(x => x && mueve(x, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(4%) scale(.97)" }], { duration: 230, easing: "ease-in", fill: "both" })); mueveCorte(1, c0, 300, "ease-in");
  setTimeout(() => { if (r !== turnoT || v !== vuelta) return; llenaT(E, i); mueveCorte(c0, 1, 640, LLEGA).onfinish = () => r === turnoT && sueltaCorte(); llegaT() }, 300);
}
/* mientras el corte avanza, lo que se va se apaga: cuando el lado claro ya tapó todo no queda nada que desaparezca de golpe */
const apagaT = () => { const s = ["done", "rev", "book"].find(arriba), L = s ? [...$(s).children] : [E.querySelector(".gen"), ...E.querySelectorAll(".nom b,.ini b,.pie>*")]; const A = L.map(e => mueve(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 230, delay: 150, easing: "ease-in", fill: "both" })); cortes.push(...A); return A };
async function corteT(medio, sale) {                         // lo que en los nueve hace el panel: el lado claro tapa todo, cambia lo de abajo y vuelve a su lugar
  const B = $("barre"), r = vuelta, bien = () => r === vuelta; if (B.classList.contains("ve")) return; B.classList.add("ve"); turnoT++; sueltaCorte(); suena("inunda"); fxExtra.tocar("barrido", .38, "transicion"); if (V[quien] && E._i !== quien) llenaT(E, quien);
  try {
    if (calmado) { medio(); marcaT(); sale?.() } else { const A = apagaT(); await mueveCorte(1, LLENO(), 380, IDA).finished; if (!bien()) return; medio(); A.forEach(a => a.cancel()); marcaT(); suena("pasa"); fxExtra.tocar("roce", .36, "transicion"); sale?.(); await mueveCorte(LLENO(), 1, 620, LLEGA).finished }
  } catch (e) { if (bien() && e?.name !== "AbortError") return cae(e) } if (bien()) finPanel();
}
/* la entrada: el logo aparece borroso y se enfoca, la pantalla se abre en dos y el logo viaja a su esquina */
function tapaT() {
  quitaPanel(); const B = $("barre"), T = $("tel"), W = T.clientWidth, H = T.clientHeight, L = logoDe(D), z = Math.max(1, Math.min(1.7, H / 560, W / 420)), lema = (D.lema || "").trim(), e = document.createElement("div");
  e.className = "tapat"; e.innerHTML = doble("fon", `<div class="cen">${logoT(D, L ? z * Math.max(60, Math.min(160, Math.sqrt(30000 / L.r))) : Math.min(210 * z, H * .4), Math.min(W * .76, (L ? 300 : 330) * z))}${lema ? `<p class="lem">${esc(lema)}</p>` : ""}</div>`); B.append(e); B.classList.add("ve", "tapa"); return e;
}
async function abreT() {
  const r = ++vuelta, bien = () => r === vuelta, T = $("tel"), e = tapaT(), L = [...e.querySelectorAll(".lg")], M = [...e.querySelectorAll(".lem")], listas = Promise.race([FOTOS, espera(4200)]); suena("sube"); fxExtra.tocar("paso", .39); turnoT++;
  if (!calmado) {
    T.style.setProperty("--corte", 0); L.forEach(l => llegaDe(l, { opacity: 0, transform: "scale(1.22)", filter: "blur(16px)" }, { duration: 820 })); M.forEach(m => llegaDe(m, { opacity: 0, translate: "0 12px" }, { duration: 480, delay: 430 }));
    [[200, "franja", 1], [370, "franja", 1.12], [620, "marca", 1]].forEach(([ms, k, t]) => setTimeout(() => bien() && $("barre").classList.contains("tapa") && suena(k, .8, t), ms));
  }
  await aguanta(calmado ? 1500 : M.length ? 1700 : 1150); if (!bien()) return; await listas; if (!bien()) return; repinta(); if (calmado) { try { await funde($("barre"), 1, 0, 240) } catch { } if (bien()) finPanel(); return }
  suena("inunda"); fxExtra.tocar("barrido", .38, "transicion"); T.style.removeProperty("--corte"); mueveCorte(0, 1, 820, VIAJE); M.forEach(m => seVaA(m, { opacity: 0 }, { duration: 260 })); await espera(900); if (!bien()) return;
  const C = [...E.querySelectorAll(".ui .lg")], a = L[0].getBoundingClientRect(), z = C[0].getBoundingClientRect(), k = T.getBoundingClientRect().width / T.offsetWidth || 1, fu = D.tema === "fundido"; C.forEach(c => c.style.opacity = 0); e.classList.add("sinf");      // el fondo de la entrada se quita: debajo ya está el mismo
  const va = L.map(l => mueve(l, [{ transform: "none", ...(fu && { color: tintas(D)[1] }) }, { transform: `translate(${(z.left + z.width / 2 - a.left - a.width / 2) / k}px,${(z.top + z.height / 2 - a.top - a.height / 2) / k}px) scale(${z.height / a.height})`, ...(fu && { color: tintas(D)[0] }) }], { duration: 720, easing: VIAJE, fill: "both" })); suena("pasa"); fxExtra.tocar("roce", .36, "transicion");
  llegaT(); E.querySelectorAll(".pie>*,.arr .bts").forEach(p => llegaDe(p, { opacity: 0, transform: "translateY(60px)" }, { duration: 700, delay: 260 })); try { await va[0].finished } catch { } if (!bien()) return; C.forEach(c => c.style.opacity = ""); finPanel();
}

/* ---------- sus pantallas de adentro ---------- */
const pasosT = n => `<div class="pas" aria-hidden="true">${[1, 2, 3].map(i => `<i class="${i <= n ? "y" : ""}"></i>`).join("")}</div>`;
const heroT = o => { $("hero").innerHTML = `<div class="arr"><button id="bk" aria-label="${D.op.length === 1 ? "Volver" : "Cambiar de persona. Ahora es con " + esc(con(o.n))}"><b>${esc(o.n)}</b><u>${D.op.length === 1 ? "Volver" : "Cambiar"}</u></button></div>${pasosT(lines().length ? 2 : 1)}`; $("bk").onclick = () => { suena("pasa", .7); vuelveEscoger() } };
/* data-in = cuál pantalla está arriba: con alguna arriba se encienden las capas de tinta, y Eclipse se va a su esquina. En compu, la persona se corre a la izquierda.
   El logo tiene su propia capa: así se queda quieto en su esquina, y un logo con sus colores no pasa por las tintas */
function marcaT() {
  const T = $("tel"), en = dosT() && ["det", "done", "rev", "book"].find(arriba) || ""; if ((T.dataset.in || "") !== en) { if (en) T.dataset.in = en; else delete T.dataset.in }
  if (!dosT()) return; if (E._d && E._w && E.clientWidth !== E._w) acomodaT(E); if (!en) return;
  const k = [D.logo, !!logoDe(D), D.nombre, E.clientWidth].join("|"), G = $("lgt"); if (G._k !== k) { G._k = k; G.innerHTML = doble("", logoCab(D, T.clientWidth || 390)); T.style.setProperty("--lw", G.querySelector(".lg").offsetWidth + "px") }
}
/* el tiquete se desliza junto con los datos; en los nueve va aparte, arriba */
const sitioT = () => { const f = $("frase"), b = $("rbody"), va = alFrente(); Ci?.sitio(); if (va && f.parentNode !== b) b.prepend(f); else if (!va && f.parentNode === b) { b.before(f); $("rcab").innerHTML = "" } };
function repasoT() {
  const toca = 'role="button" tabindex="0" title="Cambiar"', o = V[quien], L = lines(), f = fee(), z = S.zone >= 0 && P.zones ? P.zones[S.zone] : null, d = P.dep, donde = conZona() ? pagina("ad").value.trim() || (z ? z.n : "") : txt1(P.addr, 90);
  $("rcab").innerHTML = `<div class="arr"><button class="volver">Volver</button></div>${pasosT(3)}`; $("rcab").onclick = e => { if (!e.target.closest("button") || mandando) return; suena("pasa", .7); deRepasoA() };
  $("frase").innerHTML = `<h2>Revise su cita</h2><div class="tiq"><small>Su cita</small><strong data-ir="hora" ${toca}>${larga(S.t)}</strong><p data-ir="hora" ${toca}>${may(diaLargo(S.day))}</p><div ${D.op.length === 1 ? "" : 'data-ir="quien" ' + toca}><span>Con</span><b>${esc(o.n)}</b></div><div data-ir="serv" ${toca}><span>${L.length > 1 ? "Servicios" : "Servicio"}</span><b>${esc(juntas(L.map((l, i) => i ? min1(l.n) : l.n)))}</b></div><div><span>Precio</span><b>${total() > 0 ? totalTxt() : "Se lo dicen al verlo"}</b></div>${f ? `<div><span>Incluye traslado</span><b>${crc(f)}</b></div>` : ""}${donde ? `<div><span>Dónde</span><b>${esc(donde)}</b></div>` : ""}</div>${z && z.ask ? '<p class="ent">El traslado se confirma por WhatsApp.</p>' : ""}${d && d.tel ? '<p class="ent">Se asegura con un adelanto por SINPE. Los datos salen al apartar la cita.</p>' : ""}`;
}
function listoT() {
  const o = V[quien], L = lines(), nom = pagina("cli").value.trim().split(/\s+/)[0] || "";
  $("hi").style.paddingTop = ""; $("hi").innerHTML = `<svg class="chk" viewBox="0 0 60 60" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="30" cy="30" r="27"/><path d="M18 31l8 8 16-18" pathLength="1" stroke-dasharray="1"/></svg><h3>¡Listo!</h3><p>${nom ? esc(nom) + ", su cita es el " + diaLargo(S.day) : may(diaLargo(S.day))} a ${las(larga(S.t))}</p><small>${esc(L.length > 2 ? `${L[0].n} y ${L.length - 1} más` : juntas(L.map((l, i) => i ? min1(l.n) : l.n)))} con ${esc(con(o.n))}</small>`;
}
function celebraT() {                                        // papelitos de las dos tintas
  const h = $("hi"); llegaDe(h.querySelector("h3"), { opacity: 0, transform: "scale(1.7)" }, { duration: 620 }); llegaDe(h.querySelector(".chk"), { transform: "scale(.2) rotate(-40deg)" }, { duration: 700 }); subenT([h.querySelector("p"), h.querySelector("small"), $("c3"), $("c5")], 180);
  anima(h.querySelector("path"), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 420, delay: 330 }); if (calmado) return;
  for (let i = 0; i < 34; i++) { const b = document.createElement("i"), g = i / 34 * 6.283 + Math.random() * .3, r = 150 + Math.random() * 190; b.className = "bit" + (i % 2 ? " os" : ""); $("done").append(b); mueve(b, [{ transform: "translate(-50%,-50%) scale(.3)", opacity: 1 }, { transform: `translate(${Math.cos(g) * r}px,${Math.sin(g) * r + 70}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 1150 + Math.random() * 500, easing: "cubic-bezier(.1,.8,.3,1)", fill: "both" }).onfinish = () => b.remove() }
}

/* ---------- lo guardado se revisa pieza por pieza: solo pasa lo conocido, y lo que el plan trae ---------- */
const DE_TURBO = { tema: ["portada", "cuadros", "tarjetas"], son: ["casa", "suave"] };
const PREGUNTA = { barberia: "¿Con quién se corta hoy?", salon: "¿Con quién quiere su cita?", unas: "¿Quién le hace las uñas?", spa: "¿Con quién se relaja hoy?", tatuajes: "¿Con quién se tatúa?", salud: "¿Con quién necesita la cita?" };
const LETRAS = { portada: ["400 40px PortadaL", "900 40px Portada"], letrero: ["400 40px Letrero"], franjas: ["400 40px Rotulo"], espejos: ["400 40px Espejo"], cuadros: ["400 40px Burbuja"], tarjetas: ["400 40px Tinta"], abanico: ["400 40px Barniz"], piedras: ["400 40px Calma"], carpetas: ["800 40px Placa"], contraste: ["900 40px Portada"], visita: ["400 40px Barniz"], carta: ["400 40px Espejo"], mitades: ["900 40px Portada"], eclipse: ["900 40px Portada"], fundido: ["900 40px Portada"] };
const txt1 = (v, n) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "", hex1 = v => /^#[0-9a-f]{6}$/i.test(v || "") ? v.toLowerCase() : "";
/* un texto largo se corta entre palabras, nunca a media palabra; y el oficio que sale de los servicios lleva los dos primeros solo si caben */
const hasta = (t, n) => t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…";
const oficioDe = L => { const dos = L.slice(0, 2).join(" y "); return dos.length <= 40 ? dos : hasta(L[0], 40) };
function limpia(N = P, gente = C.studioGente(N)) {
  const w = N.web.studio, todo = N.tier === "nitro", eq = w.eq && typeof w.eq === "object" ? w.eq : {};
  const tema = TEMAS.some(t => t.k === w.tema) && (todo || DE_TURBO.tema.includes(w.tema)) ? w.tema : "portada";
  const pal = w.pal === "propio" || COLORES.some(c => c.k === w.pal) ? w.pal : "vitral";
  const op = gente.map(p => {
    const e = eq[p.k] && typeof eq[p.k] === "object" && (+eq[p.k].at || 0) === (+p.at || 0) ? eq[p.k] : {}, o = { k: p.k, p, n: (p.k === -1 && txt1(e.alias, 30)) || p.n, x: txt1(e.x, 40) || (p.sv.length ? oficioDe(N.services.filter(s => C.proCan(p, [s])).map(s => String(s.n || ""))) : "") };
    if (hex1(e.c)) o.c = hex1(e.c); if (todo && SONIDOS_P.has(e.s)) o.s = e.s; if (e.marco === true) o.marco = true; if (/^[\w-]{1,60}$/.test(e.foto || "")) o.fid = e.foto; return o;
  }).filter(o => N.services.some(s => C.proCan(o.p, [s])));
  const d = { tema, pal, base: hex1(w.base) || hex1(N.color) || "#6c4cf5", nombre: txt1(N.name, 60), lema: txt1(w.lema, 60) || hasta(txt1(N.tagline, 400), 60), pregunta: txt1(w.pregunta, 40) || (op.length === 1 ? "Reservá tu cita" : PREGUNTA[N.type]) || "¿Con quién quiere su cita?", snd: sanaSon(w.snd, todo), logo: C.safeImg(N.logo), ent: w.ent === "logo" ? "logo" : "", bn: w.bn === true, op, g: 0 };
  /* los nueve están hechos para seis: un equipo más grande se ve en dos grupos parejos. En los de dos tintas los números se deslizan */
  d.grupos = agrupa(op, tema); return d;
}

/* ---------- sonidos: qué archivo suena en cada momento lo dice el paquete del negocio. «casa» son los de siempre, con su segunda capa ---------- */
const PAQUETES = new Set(["casa", "madera", "cristal", "burbujas", "cuerdas", "piano", "papel", "tambores", "retro", "neon", "suave"]), MOMENTOS = new Set(["tocar", "persona", "elegir", "pasar", "abrir", "barrido", "fila", "tecla", "listo"]);
const DE_CASA = { tap: ["tocar", 1], marca: ["elegir", 1], pasa: ["pasar", 1], abanico: ["pasar", 1.15], sube: ["abrir", 1], inunda: ["barrido", 1], franja: ["fila", 1], tecla1: ["tecla", 1], tecla2: ["tecla", 1.07], tecla3: ["tecla", .94], listo: ["listo", 1] };
const DE_CAPA = { paso: "abrir", foto: "persona", barrido: "barrido", roce: "pasar", clic: "elegir", listo: "listo" };
const OFICIO = ["tijera", "maquina", "navaja", "rociador", "cepillo", "campanita", "puerta", "chasquido", "silbido", "camara", "agua", "viento", "pajaro", "aplauso"], KEN = { p_k: "kendall-a.wav", k_b: "kendall-b.wav", k_c: "kendall-c.wav", k_0: "p_k.mp3" };
const SONIDOS_P = new Set([...OFICIO, ...Object.keys(KEN), "p_d", "p_r", "p_b", "seca", "esmalte", "lima", "pincel", "toalla", "aceite", "cuenco", "tatua", "acorde", "lapiz", "latido", "brillo", "marimba"]);
function sanaSon(s, todo) {
  s = s && typeof s === "object" ? s : {}; const v = Number(s.v), va = p => PAQUETES.has(p) && (todo || DE_TURBO.son.includes(p)), n = { modo: ["callado", "no"].includes(s.modo) ? s.modo : "si", p: va(s.p) ? s.p : "casa", v: s.v !== undefined && Number.isFinite(v) ? Math.min(1.8, Math.max(.2, v)) : 1, m: {} };
  if (todo && s.m && typeof s.m === "object") for (const [k, x] of Object.entries(s.m)) if (MOMENTOS.has(k) && (x === "no" || PAQUETES.has(x))) n.m[k] = x; return n;
}
const fuenteSon = mom => D.snd.m[mom] || D.snd.p, rutaPersona = k => KEN[k] ? "snd/" + KEN[k] : OFICIO.includes(k) ? `sonidos/oficio/${k}.mp3` : `snd/${k}.mp3`;
function archivoSon(k) { const c = DE_CASA[k]; if (!c) return [k === "burbujas" ? "snd/burbujas.mp3" : rutaPersona(k), 1]; const f = fuenteSon(c[0]); return f === "no" ? null : f === "casa" ? [`snd/${k}.mp3`, 1] : [`sonidos/${f}/${c[0]}.mp3`, c[1]] }
function capaSon(k) { const f = fuenteSon(DE_CAPA[k]); return f === "no" ? null : f === "casa" ? `fx/${k}.wav` : k === "foto" ? `sonidos/${f}/persona.mp3` : null }
let ac, salida, tope; const buf = {}, COMUNES = Object.keys(DE_CASA), CAPAS = Object.keys(DE_CAPA);
const bajaDe = f => buf[f] ||= fetch(BASE + f).then(r => { if (!r.ok) throw 0; return r.arrayBuffer() }).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).catch(() => { delete buf[f]; return null });
const todosSon = () => [...COMUNES.map(k => archivoSon(k)?.[0]), ...CAPAS.map(capaSon), ...D.op.filter(o => o.s && fuenteSon("persona") !== "no").map(o => rutaPersona(o.s))].filter(Boolean);
/* Un navegador solo deja sonar después de un toque. En iPhone cuenta el de levantar el dedo: por eso se insiste en cada toque hasta que abra. Si la página va sin sonidos no se baja nada */
/* bajan después de las fotos, o con el primer toque: son unos 300 KB, y con mala señal le quitaban campo a la gente del equipo */
/* cada uno se adelanta una sola vez: con mala señal, cada toque y cada tecla los volvía a pedir todos. Si alguno no bajó, lo pide de nuevo solo el toque que lo usa */
const pedidos = new Set(), bajaTodo = () => { if (abierto && !mudo) todosSon().forEach(f => { if (!pedidos.has(f)) { pedidos.add(f); bajaDe(f) } }) };
const abreSon = e => {
  if (!abierto || mudo) return;
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { ac = new A() } catch { return } salida = ac.createGain(); tope = ac.createDynamicsCompressor(); tope.threshold.value = -5; tope.ratio.value = 14; tope.attack.value = .002; tope.release.value = .12; tope.connect(ac.destination); salida.gain.value = D.snd.v; salida.connect(D.snd.v > 1 ? tope : ac.destination); Promise.race([FOTOS, espera(4200)]).then(bajaTodo) }
  if (e?.type) bajaTodo();
  if (ac.state !== "running") ac.resume().catch(() => { });
};
const suena = async (k, v = 1, tono = 1) => { if (!ac || mudo || !k || !abierto) return; const a = archivoSon(k); if (!a) return; const t = performance.now(), b = await bajaDe(a[0]); if (!b || mudo || performance.now() - t > 400) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = tono * a[1]; g.gain.value = v; s.connect(g).connect(salida); s.start() };
const suenaPersona = (o, v) => { if (o.s && fuenteSon("persona") !== "no") suena(o.s, v) };
const escala = (k, n, v, base = 0, paso = 60, t0 = 1.2, dt = .12) => { const r = vuelta; for (let i = 0; i < n; i++) setTimeout(() => r === vuelta && suena(k, v, t0 + i * dt), base + i * paso) };
/* la segunda capa: cada canal lleva un solo efecto a la vez; si entra otro, corta al anterior sin chasquido */
const fxExtra = (() => {
  const canales = new Map();
  function apagar(c) { const n = canales.get(c); if (!n) return; canales.delete(c); if (!n.src) return; const t = ac.currentTime; n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0, t, .006); try { n.src.stop(t + .03) } catch { } }
  const parar = () => { for (const c of [...canales.keys()]) apagar(c) };
  async function tocar(k, vol, canal = "accion", retardo = 0) {
    const f = ac && !mudo && capaSon(k); if (!f || document.hidden) return; apagar(canal); const ref = {}, ronda = vuelta, t = performance.now(); canales.set(canal, ref);
    try {
      const b = await bajaDe(f); if (!b || canales.get(canal) !== ref || ronda !== vuelta || mudo || document.hidden || performance.now() - t > 320) return;
      const s = ref.src = ac.createBufferSource(), g = ref.g = ac.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g).connect(salida); s.onended = () => { s.disconnect(); g.disconnect(); if (canales.get(canal) === ref) canales.delete(canal) }; s.start(ac.currentTime + retardo);
    } catch { }
  }
  return { tocar, parar };
})();
/* la bocina: lo que el cliente escoge se recuerda en su aparato */
let gusto = ""; try { gusto = localStorage.getItem("citaly_studio_son") || "" } catch { }
const pintaSon = () => { if (mudo) fxExtra.parar(); $("tel").dataset.son = D.snd.modo; R.querySelectorAll(".son").forEach(b => { b.innerHTML = bocina(!mudo); b.setAttribute("aria-pressed", !mudo) }) };
const revisaSon = () => { mudo = D.snd.modo === "no" || (gusto ? gusto === "no" : D.snd.modo === "callado"); pintaSon() };
const tocaBocina = () => { gusto = mudo ? "si" : "no"; try { localStorage.setItem("citaly_studio_son", gusto) } catch { } revisaSon(); abreSon(); suena("tap") };

/* ---------- escoger ---------- */
let E = null;
const abre = async () => {
  if (cine()) return cine().abre(); if (dosT()) return abreT();
  const r = ++vuelta, B = $("barre"), [b, Y, Lm] = pintaTapa(); suena("sube"); fxExtra.tocar("paso", .39);
  const listas = Promise.race([FOTOS, espera(4200)]);         // las fotos llegan mientras se ve el nombre del negocio
  if (!calmado) {
    b.forEach((x, i) => rueda(x, 200 + i * 170)); llegaDe(Y, { transform: "scaleX(0)" }, { duration: 460, delay: 620 }); llegaDe(Lm, { opacity: 0, translate: "-24px 0" }, { duration: 480, delay: 860 });
    [[200, "franja", 1], [370, "franja", 1.12], [620, "marca", 1], [880, "tap", .8]].forEach(([ms, k, t]) => setTimeout(() => r === vuelta && B.classList.contains("tapa") && suena(k, .8, t), ms));
  }
  await aguanta(calmado ? 1500 : 1950); if (r !== vuelta) return; const falta = await Promise.race([listas.then(() => 0), espera(0).then(() => 1)]); if (falta) await listas; if (r !== vuelta) return;
  repinta(); if (!calmado) { suena("pasa"); entrada() } try { calmado ? await funde(B, 1, 0, 240) : await muevePanel(0, 187) } catch { } if (r === vuelta) finPanel();
};
function entrada() {                                          // se ve una vez; después nada lleva retraso
  const po = D.tema === "portada", H = po ? E.querySelector(".st.ve") : E, F = [...H.querySelectorAll(po ? ".ft" : ".pole>.st")], W = E.clientWidth;
  H.querySelectorAll(".gig>b").forEach((b, i) => rueda(b, 90 + i * 110)); F.forEach((f, i) => llegaDe(f, { opacity: 0, translate: W * .15 + "px 0" }, { delay: 90 + i * 65 }));
  entran(po ? [E.querySelector(".cabe"), ...E.querySelectorAll(".caras button"), E.querySelector(".cta")] : [...E.querySelectorAll(".cabe>*,.caras button,.o,.cta")], 120);
}
function botonEsc() {
  if (cine()) return cine().boton(); if (dosT()) return botonT();
  const c = E.querySelector(".pie>.cta"), o = V[quien], p = primeroDe(D), O = E.querySelector(".o"); c.disabled = false; O.textContent = D.op.length === 1 ? "" : o ? "o toque a otra persona" : p ? "Toque a quien quiera, o" : "";
  if (o) { const k = campo(D, o); c.disabled = !k; c.textContent = k ? `${may("con " + con(o.n))}, desde ${k.d ? min1(diaCorto(k.s)) + " a " : ""}${las(larga(k.h))}` : `${o.n} no tiene campo` }
  else if (p) { const k = campo(D, p); c.textContent = `El primero libre: ${p.n}, ${k.d ? min1(diaCorto(k.s)) + ", " : ""}${larga(k.h)}` }
  else { c.disabled = true; c.textContent = CARGA ? "Buscando horas…" : "No hay campos en estos días" }
  const w = E.querySelector(".sinc"); w.hidden = CARGA || !!p; E.querySelectorAll(".caras button").forEach(b => b.classList.toggle("on", +b.dataset.i === quien));
  if (D.tema !== "portada" && Math.abs(E.querySelector(".pole").clientHeight - E._h) > 1) acomoda(E);      // con un nombre largo el botón crece y le quita alto a las fotos
}
function escoge(i, son = true, suave = true) {
  if (i === quien || !V[i] && (i !== -1 || D.op.length === 1)) return; quien = i; const o = V[i], P = E.querySelector(".pole");
  if (o) { tinte($("tel"), D, o); if (son) { suenaPersona(o, 1.3); fxExtra.tocar("foto", .64, "retrato", .045); suena("pasa", .5) } }
  if (cine()) { cine().pon(i, suave); return botonEsc() } if (dosT()) { ponT(i, suave); return botonEsc() }
  if (D.tema === "portada") suave ? pasaHoja(E, i) : ponHoja(E, i); else {
    P.dataset.w = i; P.classList.toggle("has", i >= 0);[...P.children].forEach((s, j) => { s.classList.toggle("on", j === i); s.setAttribute("aria-pressed", j === i) });
    E.querySelector(".big.va")?.remove(); const B = E.querySelector(".big"), va = suave && !calmado && B.firstChild && B.cloneNode(true); B.innerHTML = o ? `<b>${esc(o.n)}</b><p>${o.x ? `<span>${esc(o.x)}</span>` : ""}</p>` : ""; acomoda(E);
    if (va) { va.classList.add("va"); B.after(va); ruedaFuera(va.firstChild).onfinish = () => va.remove(); seVaA(va.lastChild, { opacity: 0 }, { duration: 90 }) }
    if (o && suave) { rueda(B.firstChild); llegaDe(B.lastChild, { opacity: 0 }, { duration: 320, delay: 170, easing: "ease-out" }); if (!va && D.tema === "carpetas") llegaDe(B, { opacity: 0, translate: "-24px 0" }); if (D.tema === "letrero") enciende(P.children[i]) }
  }
  botonEsc();
}
/* pasa al otro grupo del equipo */
function cambiaGrupo(g, i = -1, entra = true) { D.g = g; V = vista(D); quien = i; E._i = i; repinta(); if (entra && !calmado) { const c = cine(); c ? c.grupo ? c.grupo() : c.llega() : entrada() } }
const ponPersona = o => { const g = D.grupos.findIndex(L => L.includes(o)), i = D.grupos[g].indexOf(o); if (g !== D.g) cambiaGrupo(g, i, false); else { quien = -2; escoge(i, false, false) } tinte($("tel"), D, o) };
const paso1 = d => alFrente() ? (quien + d + V.length) % V.length : Math.max(-1, Math.min(V.length - 1, quien + d));      // en los de dos tintas y en los de escena propia da la vuelta: siempre hay alguien al frente
let dedo = null, movio = 0;                                   // deslizar: pasa apenas se nota la intención, sin esperar a soltar
function oyeEscoger() {
  E.addEventListener("pointerdown", e => { dedo = D.op.length > 1 && (cine() ? !e.target.closest(cine().quieto) : dosT() ? !e.target.closest(".pie,button") : /^(portada|letrero)$/.test(D.tema) && e.target.closest(".pole")) ? { x: e.clientX, y: e.clientY } : null });
  E.addEventListener("pointermove", e => { if (!dedo) return; const x = e.clientX - dedo.x; if (Math.abs(x) < 26 || Math.abs(x) < Math.abs(e.clientY - dedo.y) * 1.2) return; dedo = null; movio = Date.now(); escoge(paso1(x < 0 ? 1 : -1)) });
  ["pointerup", "pointercancel"].forEach(t => addEventListener(t, () => dedo = null));
  E.addEventListener("click", e => {
    if (cine()) {
      if (Date.now() - movio < 350) return; if (e.target.closest(".inf")) { suena("tap"); return cierra() }
      if (e.target.closest(".otros")) { suena("abanico", .7); return cambiaGrupo((D.g + 1) % D.grupos.length) } return cine().toca(e);
    }
    if (Date.now() - movio < 350 && e.target.closest(dosT() ? ".fon,.gen,.ui" : ".pole")) return; const so = e.target.closest(".ph.so"); if (so) { suena("tap"); return escoge(+so.dataset.i) } const c = e.target.closest(".caras button"); if (c) { suena("tap"); return escoge(+c.dataset.i) }
    if (e.target.closest(".otros")) { suena("abanico", .7); return cambiaGrupo((D.g + 1) % D.grupos.length) }
    if (e.target.closest(".inf")) { suena("tap"); return cierra() }
    if (e.target.closest(".pie>.cta")) { const libre = quien < 0; if (libre) { const p = primeroDe(D); if (!p) return; ponPersona(p); suenaPersona(p, 1.2); fxExtra.tocar("foto", .55, "retrato", .045) } return aServicio(libre) }
    const s = e.target.closest(".st"); if (!s) return; if (D.tema !== "portada") return escoge(+s.dataset.i);
    if (s.classList.contains("eq")) { const x = e.clientX, F = [...s.querySelectorAll(".ft")].map(f => { const r = f.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - x) }); escoge(F.indexOf(Math.min(...F))) }
  });
  E.addEventListener("keydown", e => { if ((alFrente() || /^(portada|letrero)$/.test(D.tema)) && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); escoge(paso1(e.key === "ArrowRight" ? 1 : -1)) } });
  ["focusin", "focusout"].forEach(t => E.addEventListener(t, e => { if (!dosT()) return; const b = E.querySelectorAll(".ui.b button"); E.querySelectorAll(".ui.a button").forEach((x, i) => b[i] && b[i].classList.toggle("foc", t === "focusin" && x === e.target && x.matches(":focus-visible"))) }));      // la marca del teclado también se ve en las dos tintas
}

/* ---------- servicio y hora. Lo escogido vive en el estado de la página: S.who, S.pick, S.cars, S.day y S.t ---------- */
const paso = k => { S.step = STEPS.indexOf(k) }, faltaEn = k => STEPS.includes(k) ? conS({ step: STEPS.indexOf(k) }, missing) : "";
const arriba = i => $(i).classList.contains("up");
const pintaHero = () => { const o = V[quien], h = $("hero"); if (cine()) return Ci.hero(); if (dosT()) return heroT(o); h.innerHTML = `${px(o, D)}<button id="bk">${D.op.length === 1 ? "Volver" : "Cambiar"}</button><div class="t"><b>${esc(o.n)}</b><small>${esc(o.x)}</small></div>`; encaja(h, o); $("bk").onclick = () => { suena("pasa", .7); vuelveEscoger() } };
const vuelveT = () => { if (E.clientWidth === $("tel").clientWidth) subenT([...E.querySelectorAll(".pie")]); llegaT() };
function vuelveEscoger() { if (conZona()) cancelarUbicacion(); if (cine()) return Ci.vuelve(); sala = false; if (dosT()) return corteT(() => { $("book").classList.remove("up"); marcaT(); botonEsc(); foco(E.querySelector("h1")) }, vuelveT); $("book").classList.remove("up"); if (D.tema === "portada") ponHoja(E, quien); botonEsc(); llegaDe(E.querySelector(".marco"), { opacity: 0, transform: `translateX(${-E.clientWidth * .15}px)` }); entran([...E.querySelectorAll(".cabe>*,.o,.caras,.cta")], 40); foco(E.querySelector("h1")) }
const choque = t => { const c = $("choque"); c.textContent = t || ""; c.hidden = !t };
let cat = "";
const doc3 = n => `<button class="sv otro" data-i="${n.i}" data-k="${n.o.k}"><span>${esc(n.s.n)}</span><i>${durTxt(+n.s.d || 60)}</i><u>con ${esc(n.o.n)}</u></button>`;
function pintaServ() {
  const o = V[quien], T = P.services.map((s, i) => ({ s, i })), G = T.some(x => gOf(x.s)) ? cats() : [], mias = T.filter(x => puede(o, x.i)), mia = new Set(mias.map(x => x.i));
  const K = G.filter(g => g.ix.some(i => mia.has(i))); if (K.length < 2) cat = ""; else if (!K.some(g => g.n === cat)) cat = K[0].n;
  $("cats").hidden = !cat; $("cats").innerHTML = K.map(g => { const n = g.ix.filter(i => S.pick.includes(i)).length; return `<button data-c="${esc(g.n)}" class="${g.n === cat ? "on" : ""}" aria-pressed="${g.n === cat}">${esc(g.n)}${n ? `<em>${n}</em>` : ""}</button>` }).join("");
  const enCat = x => !cat || (gOf(x.s) || "Otros") === cat;
  const otros = T.filter(x => !mia.has(x.i) && enCat(x)).map(x => ({ ...x, o: D.op.find(q => puede(q, x.i)) })).filter(x => x.o);
  $("svs").innerHTML = mias.filter(enCat).map(({ s, i }) => { const on = S.pick.includes(i); return `<button class="sv${on ? " on" : ""}" data-i="${i}" aria-pressed="${on}"><span>${esc(s.n)}${s.hot ? "<em>Más pedido</em>" : ""}</span><i>${durTxt(+s.d || 60)}</i><u>${precioTxt(s)}</u></button>` }).join("") + (otros.length ? `<p class="aparte">${esc(may(con(o.n)))} no hace:</p>${otros.map(doc3).join("")}` : "");
  $("qs").textContent = S.cars.length ? (un()?.q ? un().q.replace("#", S.cars.length + 1) : "¿Algo más?") : "¿Qué se va a hacer? Puede marcar varios"; if (dosT() && !S.cars.length) $("qs").innerHTML = "Escoja su servicio<small>Puede marcar varios</small>"; const pr = $("promo"); pr.hidden = !P.promo; pr.textContent = P.promo || "";
  if (cine()) { if (!S.cars.length) $("qs").textContent = "Puede marcar varios"; $("qs").classList.toggle("otra", !!S.cars.length); Ci.colon() }
}
const TRAMO = [["En la mañana", 0, 12], ["En la tarde", 12, 18], ["En la noche", 18, 24]];
let zonaEnHoras;
function pintaHoras() {
  zonaEnHoras = S.zone;
  const n = +P.ahead || 21, dias = Array.from({ length: n + 1 }, (_, i) => { const d = masDias(i), s = ymd(d); return { s, d, L: libres(s) } }), hay = dias.find(x => x.L.length);
  if (!S.day || !dias.some(x => x.s === S.day && x.L.length)) { S.day = hay ? hay.s : ""; S.t = null }
  if (cine()) { $("cual").textContent = ""; ponVacio(hay); return Ci.horas(dias) }
  const Q = $("days"), x0 = Q.scrollLeft, mes = masDias(0).getMonth();
  Q.innerHTML = dias.map(({ s, d, L }) => `<button data-s="${s}" class="${s === S.day ? "on" : ""}" aria-pressed="${s === S.day}"${L.length ? "" : ` disabled aria-label="${esc(diaLargo(s))}, sin campo"`}>${diaCorto(s)}${d.getMonth() !== mes && s !== hoyS() ? ` ${MN[d.getMonth()].slice(0, 3)}` : ""}</button>`).join(""); Q.scrollLeft = x0;
  const v = Q.querySelector(".on"); if (v && (v.offsetLeft < Q.scrollLeft || v.offsetLeft + v.offsetWidth > Q.scrollLeft + Q.clientWidth)) Q.scrollLeft = v.offsetLeft - Q.clientWidth / 2 + v.offsetWidth / 2;
  const L = S.day ? dias.find(x => x.s === S.day).L : [], g = TRAMO.map(([t, a, b]) => [t, L.filter(h => dosD(h) >= a && dosD(h) < b)]).filter(x => x[1].length);
  $("hrs").innerHTML = g.map(([t, H]) => `${g.length > 1 ? `<small>${t}</small>` : ""}${H.map(h => `<button data-t="${h}" class="${h === S.t ? "on" : ""}" aria-pressed="${h === S.t}">${larga(h)}</button>`).join("")}`).join("");
  $("cual").textContent = S.day ? may(diaLargo(S.day)) : ""; ponVacio(hay);
}
function ponVacio(hay) {
  const vacio = $("vacio"); vacio.hidden = !!hay; const zo = S.zone >= 0 && P.zones ? P.zones[S.zone] : null, zd = zo && zDays(zo); if (!hay) vacio.innerHTML = `${zd ? `En ${esc(zo.n)} atendemos ${esc(zd)}. ` : ""}${esc(may(con(V[quien].n)))} no tiene campo para eso en estos días. Pruebe ${D.op.length === 1 ? "otro día" : "con otra persona"}${zd ? ", con otra zona" : ""}${P.wa ? ` o <a target="_blank" rel="noopener" href="${esc(waUrl(P.wa, "Hola " + P.name + ", quiero agendar una cita"))}">escríbanos por WhatsApp</a>` : ""}.`;
}
const totalTxt = () => { const L = lines(), t = total(), cot = L.some(l => !(l.p > 0)); return !(t > 0) ? "por cotizar" : crc(t) + (cot ? " más lo que se cotice" : "") };
const conZona = () => STEPS.includes("loc");
function botonBook() {
  const b = $("c2"), n = lines().length, s = $("suma"), lug = n && conZona() && faltaEn("loc"), mucho = n > 10; b.disabled = !n || mucho;
  $("lugar").hidden = !conZona() || !n; $("when").classList.toggle("off", !n || !!lug); if (!lug) $("faltaL").hidden = true;
  b.textContent = !n ? "Marque lo que ocupa" : mucho ? "Máximo 10 servicios por cita" : lug ? "Diga dónde lo atendemos" : S.t ? `Seguir con ${las(larga(S.t))}` : "Ver las horas";
  s.hidden = !n; if (n) s.innerHTML = `<b>${n === 1 ? "1 servicio" : n + " servicios"}, ${durTxt(durReal())}</b><b>${may(totalTxt())}</b>`;
  if (cine()) return Ci.boton(n, lug, mucho); if (dosT()) { if (n && !mucho && !lug) b.textContent = `${S.t ? "Continuar" : "Ver las horas"} · ${totalTxt()}`; if (n) s.lastChild.textContent = S.t ? `${diaCorto(S.day)}, ${larga(S.t)}` : ""; $("hero").querySelectorAll(".pas i").forEach((x, i) => x.classList.toggle("y", i < (n ? 2 : 1))) }      // el precio va en el botón
}
const quedaSolo = o => { const van = []; const f = i => puede(o, i) || (van.push(P.services[i].n), false); S.pick = S.pick.filter(f); S.cars = S.cars.map(c => ({ ...c, pick: c.pick.filter(f) })).filter(c => c.pick.length); return van };
function aServicio(libre) {
  const o = V[quien], k = campo(D, o); let sinHora = ""; if (!k) return botonEsc(); suena("tap"); const van = quedaSolo(o); S.who = o.k; if (libre || !lines().length) { S.day = k.s; S.t = libre && !lines().length ? k.h : null } else if (S.t && !libres(S.day).includes(S.t)) { sinHora = `${may(con(o.n))} no tiene libres ${las(larga(S.t))} del ${diaLargo(S.day)}. Escoja otra hora.`; S.t = null }
  sala = true; Ci?.uno(); paso("svc"); pxEmpieza(); choque([van.length ? `${may(con(o.n))} no hace ${juntas(van.map(min1))}: se quitó de la lista.` : "", sinHora].filter(Boolean).join(" ")); if (Date.now() - TRAIDO > 60000) loadBusy(); pintaHero(); $("body").scrollTop = 0; upd();
  if (cine()) return Ci.aPasos(); if (dosT()) return corteT(() => { $("book").classList.add("up"); pintaHoras(); foco($("qs")) }, () => { if (E.clientWidth < $("tel").clientWidth) llegaT(); subenT([$("hero"), $("qs"), ...[...$("svs").children].slice(0, 8), ...$("body").querySelectorAll(":scope>slot"), $("when"), $("c2")], 60); escala("franja", Math.min(4, P.services.length), .26, 230, 45) });
  const n = con(o.n), t = n === o.n ? ["Con", o.n] : ["Con " + n.split(" ")[0], o.n], h = $("hero");
  barrido(t, () => { $("book").classList.add("up"); pintaHoras(); foco($("qs")) }, () => { rueda(h.querySelector("b"), 90); llegaDe(h.querySelector(".px"), { opacity: 0, translate: "60px 0" }, { delay: 90 }); entran([$("bk"), h.querySelector("small"), $("qs"), ...[...$("svs").children].slice(0, 8), $("when"), $("c2")], 90, -1, 45); escala("franja", Math.min(4, P.services.length), .26, 230, 45) });
}
/* Si la hora puesta no alcanza para lo escogido, se pasa a la primera en que sí cabe y se dice */
function acomodaHora() {
  const antes = S.t, dA = S.day; if (!antes || !lines().length || libres(dA).includes(antes)) return ""; const dur1 = `Lo que escogió dura ${durTxt(durReal())}`, o = V[quien];
  for (let i = 0, n = +P.ahead || 21; i <= n; i++) { const s = ymd(masDias(i)); if (s < dA) continue; const L = libres(s).filter(h => s > dA || h > antes); if (L.length) { S.day = s; S.t = L[0]; return `${dur1} y no cabe a ${las(larga(antes))} con ${con(o.n)}. La primera hora en que cabe es ${s !== dA ? min1(diaCorto(s)) + " a " : ""}${las(larga(S.t))}.` } }
  S.t = null; return `${dur1} y no cabe a ${las(larga(antes))} con ${con(o.n)}. ${D.op.length === 1 ? "Pruebe otra hora u otro día." : "Pruebe otro día o con otra persona."}`;
}
const bajaA = e => { suena("abanico", .6); const B = $("body"); B.scrollTo({ top: e.getBoundingClientRect().top - B.getBoundingClientRect().top + B.scrollTop - 8, behavior: calmado ? "auto" : "smooth" }) };
function oyeServicio() {
  $("cats").onclick = e => { const b = e.target.closest("button"); if (!b) return; cat = b.dataset.c; suena("tap"); conFoco(pintaServ); entran([...$("svs").children].slice(0, 8), 0, -1, 28) };
  $("svs").onclick = e => {
    const b = e.target.closest(".sv"); if (!b) return; const i = +b.dataset.i;
    if (b.classList.contains("otro")) {                      // lo hace otra persona: se pasa a ella con ese servicio ya marcado
      const o = D.op.find(x => x.k === +b.dataset.k); ponPersona(o); suenaPersona(o, 1.2); fxExtra.tocar("foto", .55, "retrato", .045); const van = quedaSolo(o); S.pick.push(i); S.who = o.k; const m = acomodaHora(); choque([`Ahora es con ${con(o.n)}.`, van.length ? `No hace ${juntas(van.map(min1))}: se quitó.` : "", m].filter(Boolean).join(" "));
      pintaHero(); $("body").scrollTop = 0; upd(); if (cine()) return Ci.saluda(); rueda($("hero").querySelector("b"), 40); llegaDe($("hero").querySelector(".px"), { opacity: 0, translate: "60px 0" }); return;
    }
    const va = S.pick.indexOf(i), antes = lines().length; va >= 0 ? S.pick.splice(va, 1) : S.pick.push(i); suena("marca", 1, va >= 0 ? .8 : 1); fxExtra.tocar("clic", .39); const m = acomodaHora(); choque(m); upd();
    if (cine()) { if (m) $("body").scrollTop = 0; return Ci.aprieta($("svs").querySelector(`.sv[data-i="${i}"]`)) } if (!antes && !calmado) entran([...$("hrs").children].slice(0, 12), 0, -1, 22); if (m) bajaA($("when"));
  };
  $("days").onclick = e => { const b = e.target.closest("button"); if (!b || b.disabled) return; S.day = b.dataset.s; S.t = null; choque(""); suena("tap"); fxExtra.tocar("clic", .36); upd(); if (cine()) Ci.aprieta($("days").querySelector(".on")) };
  $("hrs").onclick = e => { const b = e.target.closest("button"); if (!b) return; S.t = b.dataset.t; choque(""); suena("marca"); fxExtra.tocar("clic", .39); upd(); if (cine()) Ci.aprieta($("hrs").querySelector(".on"), true) };
  $("c2").onclick = () => { suena("tap"); const f = conZona() && faltaEn("loc"); if (f) { const m = $("faltaL"); m.textContent = `Falta: ${usted(f)}.`; m.hidden = false; return bajaA($("lugar")) } if (cine()) return Ci.sigue(); if (!S.t) return bajaA($("when")); aRepaso() };
}

/* ---------- repaso: la cita en una frase; se toca lo que se quiera cambiar ---------- */
let mandando = false;
function pintaRepaso() {
  if (cine()) return Ci.repaso(); if (dosT()) return repasoT();
  const toca = 'role="button" tabindex="0" title="Cambiar"', o = V[quien], L = lines(), f = fee(), z = S.zone >= 0 && P.zones ? P.zones[S.zone] : null, d = P.dep, tot = totalTxt();
  $("frase").innerHTML = `<button class="volver">Volver</button><h2>Revise su cita</h2><p><span data-ir="hora" ${toca}>${may(diaLargo(S.day))} a ${las(larga(S.t))}</span>, <span data-ir="serv" ${toca}>${esc(juntas(L.map((l, i) => i ? min1(l.n) : l.n)))}</span> <span ${D.op.length === 1 ? "" : 'data-ir="quien" ' + toca}>con ${esc(con(o.n))}</span>. ${total() > 0 ? `Son <b>${tot}</b>${f ? `, con ${crc(f)} de traslado` : ""}.` : "El precio se lo dicen al verlo."}</p>${z && z.ask ? '<p class="ent">El traslado se confirma por WhatsApp.</p>' : ""}${d && d.tel ? '<p class="ent">Se asegura con un adelanto por SINPE. Los datos salen al apartar la cita.</p>' : ""}`;
}
function aRepaso() { if (cine()) return Ci.aRepaso(); if (dosT()) { pintaRepaso(); malo(""); fxExtra.tocar("paso", .4); return corteT(() => { paso("you"); $("rev").classList.add("up"); upd(); foco($("frase").querySelector("h2")); $("rbody").scrollTop = 0 }, () => { subenT([$("rcab"), ...$("frase").children, $("sdatos"), $("c4")], 60); escala("franja", 3, .24, 120, 60, 1.1) }) }
  suena("pasa"); pintaRepaso(); malo(""); fxExtra.tocar("paso", .4); paso("you"); $("rev").classList.add("up"); upd(); const f = $("frase"); foco(f.querySelector("h2")); $("rbody").scrollTop = 0; entran([...f.children, $("sdatos"), $("c4")], 40, -1, 60); escala("franja", 3, .24, 120, 60, 1.1) }
const malo = t => { $("malo").textContent = t || ""; $("malo").hidden = !t };
const botonRev = () => { const b = $("c4"); b.disabled = mandando; if (!faltaEn("you") && /^Falta/.test($("malo").textContent)) malo(""); b.classList.toggle("va", mandando); b.textContent = mandando ? "Apartando su hora…" : "Confirmar cita" };
function deRepasoA(cual) {
  if (cine()) return Ci.deRepaso(cual); if (dosT()) return corteT(() => { $("rev").classList.remove("up"); paso("svc"); if (cual === "quien") { sala = false; $("book").classList.remove("up"); marcaT(); botonEsc(); return foco(E.querySelector("h1")) } upd(); foco(cual === "hora" ? $("when").querySelector("h2") : $("qs")); if (cual === "serv") $("body").scrollTop = 0; else if (cual === "hora") bajaA($("when")) }, () => cual === "quien" ? vuelveT() : subenT([$("hero"), ...$("body").children, $("c2")], 40));
  $("rev").classList.remove("up"); paso("svc"); if (cual === "quien") return vuelveEscoger(); upd(); entran([$("hero"), ...$("body").children, $("c2")], 0, 1); foco(cual === "hora" ? $("when").querySelector("h2") : $("qs")); if (cual === "serv") $("body").scrollTop = 0; else if (cual === "hora") bajaA($("when")) }
function oyeRepaso() {
  $("frase").onkeydown = e => { if ((e.key === "Enter" || e.key === " ") && e.target.dataset.ir) { e.preventDefault(); e.target.click() } };
  $("frase").onclick = e => { const b = e.target.closest("button,[data-ir]"); if (!b || mandando) return; suena("pasa", .7); deRepasoA(b.dataset.ir) };
  $("c4").onclick = () => {
    if (mandando) return;
    if (conZona() && faltaEn("loc")) {
      if (zonaVieja()) setZone(-1);
      deRepasoA("serv"); return
    }
    const f = faltaEn("you"); if (f) { malo(`Falta: ${usted(f)}.`); suena("marca", .7, .7); return pagina(pagina("cli").value.trim().length < 2 ? "cli" : "tel").focus() }
    if (!libres(S.day).includes(S.t)) { mandando = true; S.t = null; return error("Esa hora ya no está libre. Escoja otra, por favor.") } mandando = true; malo(""); botonRev(); S.who = V[quien].k; paso("sum"); pagina("nx").disabled = false; submit() };      // guarda la página de siempre; avisa por listo() o por error()
  host.addEventListener("input", e => { if (e.target.closest("[slot=datos]") && e.target.value !== undefined) suena("tecla" + (e.target.value.length % 3 + 1), .5) });
}
/* la página no pudo: se dice aquí, y si la hora ya no está se vuelve a las horas */
function error(t) {
  if (!abierto || !mandando) return; mandando = false; const m = usted(t); if (S.t) { paso("you"); botonRev(); return malo(m) } botonRev(); paso("svc"); CAMPOS = {}; if (cine()) Ci.aHoras(); else $("rev").classList.remove("up"); choque(m); upd(); if (!cine()) bajaA($("choque")); suena("marca", .7, .7);
}
/* la página guardó la cita: aquí se celebra */
function listo() {
  if (!abierto) return; mandando = false; const w = pagina("okWa"), dep = !pagina("okDep").hidden; $("c3").href = w.href; $("c3").hidden = !P.wa; $("c5").className = P.wa ? "mas" : "cta"; $("c5").textContent = dep ? "Ver el adelanto y los detalles" : "Calendario, cambios y detalles";
  if (cine()) { if ($("barre").classList.contains("ve")) quitaPanel(); return cine().celebra().catch(cae) }
  if (dosT()) return corteT(() => { pintaListo(); $("done").classList.add("up"); foco($("hi").querySelector("p")) }, () => { suena("listo"); fxExtra.tocar("listo", .42, "exito", .085); celebraT(); const r = vuelta; setTimeout(() => r === vuelta && suena("marca", .7, 1.5), 500) });
  barrido(["Cita", "apartada"], () => { pintaListo(); $("done").classList.add("up"); foco($("hi").querySelector("p")) }, () => {
    const h = $("hi"); suena("listo"); fxExtra.tocar("listo", .42, "exito", .085); if (D.tema === "cuadros" && fuenteSon("listo") === "casa") setTimeout(() => suena("burbujas", .7), 300); rueda(h.querySelector("b"), 100); llegaDe($("dpx"), { opacity: 0, translate: "66px 0" }, { delay: 100 }); entran([h.querySelector("p"), h.querySelector("small"), $("hs"), $("c3"), $("c5")].filter(x => x && !x.hidden), 120, -1, 70);
    anima(h.querySelector("path"), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 220, delay: 480 }); const r = vuelta; setTimeout(() => r === vuelta && suena("marca", .7, 1.5), 500);
  });
}

/* ---------- listo ---------- */
function pintaListo() {
  if (cine()) return cine().listo(); if (dosT()) return listoT();
  const o = V[quien], L = lines(), nom = pagina("cli").value.trim().split(/\s+/)[0] || "", d = `${may(diaLargo(S.day))}, ${larga(S.t)}<br>${esc(L.length > 2 ? `${L[0].n} y ${L.length - 1} más` : juntas(L.map((l, i) => i ? min1(l.n) : l.n)))} con ${esc(con(o.n))}`;
  $("hi").innerHTML = `<p><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#fff"/><path d="m6.800 12.500 3.500 3.500 7-7.600" pathLength="1" stroke="#16121f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1"/></svg>¡Listo${nom ? ", " + esc(nom) : ""}!</p><b>${corta(S.t)}</b><small>${d}</small>`; $("hs").innerHTML = `<span>${d}</span>`; $("dpx").outerHTML = px(o, D, "dpx");
  if (D.tema === "portada") {                                // la hora gigante detrás de la cabeza, como el nombre
    const W = $("done").clientWidth, H = $("done").clientHeight, b = $("hi").querySelector("b"), g = document.createElement("div"); g.className = "gig"; b.replaceWith(g); g.append(b);
    $("hi").style.paddingTop = ""; const p = $("hi").querySelector("p"), y = p.offsetTop + p.offsetHeight + 16, cap = gigante(g, W, y, H * .27), hi = Math.min((H - y - cap * .72) / .925, W * 1.52), baja = Math.max(0, H - .925 * hi - cap * .72 - y);
    if (!(o.foto && o.marco)) { $("dpx").style.height = hi + "px"; $("hi").style.paddingTop = p.offsetTop + baja + "px"; gigante(g, W, y + baja, H * .27) }
  } else $("hi").style.paddingTop = "", cabeEn($("hi").querySelector("b"), $("tel").clientWidth - 24);
}

/* ---------- las cajas de la página que se ven aquí: hablan de usted, como el resto de Studio ---------- */
const FRASES = [["escribe tu nombre", "escriba su nombre"], ["tu WhatsApp (", "su WhatsApp ("], ["envía tu ubicación o escribe tu dirección", "envíe su ubicación o escriba su dirección"], ["la cubrimos (escríbenos)", "la cubrimos (escríbanos)"], ["Link de tu cita", "Link de su cita"], ["Tu nombre", "Su nombre"], ["Tu WhatsApp", "Su WhatsApp"], ["¿Cómo nos conociste?", "¿Cómo nos conoció?"], ["¿Dónde te atendemos?", "¿Dónde lo atendemos?"], ["Llegamos a tu casa, trabajo o donde nos digas", "Llegamos a su casa, trabajo o donde nos diga"], ["elige tu zona", "elija su zona"], ["Elige tu zona", "Elija su zona"], ["Reserva tu hora y te confirmamos", "Aparte su hora y le confirmamos"], ["Se suma al total de tu cita", "Se suma al total de su cita"], ["Escríbenos y vemos si podemos ir hasta donde estás", "Escríbanos y vemos si podemos ir hasta donde está"], ["Buscando tu ubicación", "Buscando su ubicación"], ["Tu ubicación", "Su ubicación"], ["detectamos tu zona", "detectamos su zona"], ["No diste permiso para ver tu ubicación. Puedes escribir tu dirección", "No dio permiso para ver su ubicación. Puede escribir su dirección"], ["No pudimos obtener tu ubicación. Escribe tu dirección", "No pudimos obtener su ubicación. Escriba su dirección"], ["Tu celular no permite compartir la ubicación. Escribe tu dirección", "Su celular no permite compartir la ubicación. Escriba su dirección"], ["· estás en", "· está en"],
  ["Asegura tu hora", "Asegure su hora"], ["Envía ", "Envíe "], ["y manda el comprobante", "y mande el comprobante"], ["Toca el botón y manda el mensaje que ya va escrito. Así nos llega el aviso al instante y te confirmamos", "Toque el botón y mande el mensaje que ya va escrito. Así nos llega el aviso al instante y le confirmamos"], ["Te debería llegar un WhatsApp con los datos de tu cita. Si en unos minutos no te llega, toca el botón y avísanos", "Le debería llegar un WhatsApp con los datos de su cita. Si en unos minutos no le llega, toque el botón y avísenos"], ["¿Necesitas cambiar", "¿Necesita cambiar"], ["Guarda este link: ahí puedes", "Guarde este link: ahí puede"], ["Agregar a mi calendario", "Agregar a su calendario"], ["recibió tu reserva", "recibió su reserva"], ["Te atiende", "Lo atiende"], ["¿Tienes un negocio?", "¿Tiene un negocio?"], ["Conoce Citaly", "Conozca Citaly"],
  ["Elige otra, por favor", "Escoja otra, por favor"], ["Elige el día y la hora", "Escoja el día y la hora"], ["Revisa tus datos un momento y toca Confirmar", "Revise sus datos un momento y toque Confirmar"], ["Revisa tu internet e intenta", "Revise su internet e intente"], ["revisa tu internet e intenta", "revise su internet e intente"], ["No pudimos confirmar tu cita. Si ya tienes una cita pendiente con este número, escríbenos", "No pudimos confirmar su cita. Si ya tiene una cita pendiente con este número, escríbanos"]];
const usted = t => FRASES.reduce((a, [x, y]) => a.split(x).join(y), String(t || ""));
const trata = n => { const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const t = w.currentNode, x = usted(t.data); if (x !== t.data) t.data = x } if (n.querySelectorAll) n.querySelectorAll("[aria-label],[placeholder]").forEach(e => ["aria-label", "placeholder"].forEach(a => { const v = e.getAttribute(a), x = v && usted(v); if (v && x !== v) e.setAttribute(a, x) })) };
const PRESTADAS = [["carsDone", "antes"], ["unW", "antes"], ["addCar", "otra"], ["s-loc", "loc"], ["s-you", "datos"], ["ok", "fin"]], SITIO = [];
let moT;
function presta() {
  if (SITIO.length) return; const mo = moT = new MutationObserver(M => M.forEach(m => trata(m.target)));
  PRESTADAS.forEach(([id, s]) => { const n = pagina(id), m = document.createComment(id); n.before(m); SITIO.push([n, m]); n.slot = s; host.append(n); trata(n); mo.observe(n, { childList: true, subtree: true }) });
}
function devuelve() { moT?.disconnect(); SITIO.splice(0).forEach(([n, m]) => { n.removeAttribute("slot"); m.replaceWith(n) }) }

/* ---------- abrir, repintar y cerrar ---------- */
let FOTOS = Promise.resolve(), CARGA = true, TRAIDO = 0;
/* una foto por persona, desde pub/{slug}/fotos. Si falta o está dañada queda la silueta con la inicial */
const traeFotos = () => VP ? (ponFV(), Promise.resolve()) : Promise.all(D.op.filter(o => o.fid).map(o => db.doc(`pub/${slug}/fotos/${o.fid}`).get().then(async d => { const u = d.exists ? fotoBuena((d.data() || {}).img) : ""; if (!u) return; await Promise.all(u.split(" ").map(x => { const i = new Image(); i.src = x; return i.decode() })); o.foto = u }).catch(() => { }))).then(() => { if (!abierto || arriba("done")) return; if ($("barre").classList.contains("ve")) pendiente = true; else repinta() });
function repinta() {                                          // sin perder dónde estaba
  const T = $("tel"), q = D.op.length === 1 ? 0 : alFrente() && !V[quien] ? estrella(D) : quien; if (alFrente()) E._i = q; T.dataset.m = host.dataset.m = D.tema; T.classList.toggle("tt", dosT()); T.classList.toggle("ci", !!cine()); T.classList.toggle("individual", D.op.length === 1); ponColores(T, D); sitioT(); marcaT(); T.classList.add("quieto"); pintaEsc(E, D, D.tema); tinte(T, D, V[Math.max(0, q)]); pintaSon(); quien = -2;
  if (alFrente()) { quien = q; botonEsc() } else if (D.tema === "portada") { ponHoja(E, q); quien = q; botonEsc() } else { escoge(q, false, false); if (q < 0) { quien = -1; botonEsc() } } if (q >= 0) pintaHero(); Ci?.marca(); void T.offsetWidth; T.classList.remove("quieto");
}
/* al abrir una pantalla el teclado y el lector arrancan en su título; al repintar una lista, siguen en el mismo botón */
const foco = n => { inertes(); if (!n) return; n.tabIndex = -1; n.focus({ preventScroll: true }) };
function conFoco(f) {
  const a = R.activeElement, c = a?.parentElement?.id, k = a && ["i", "s", "t", "c"].find(x => a.dataset[x] !== undefined), v = k && a.dataset[k]; f(); if (!k || !c || a.isConnected) return;
  const n = [...$(c).children].find(x => x.dataset[k] === v); if (n && !n.disabled) n.focus({ preventScroll: true });
}
const inertes = () => { E.inert = arriba("book") || $("barre").classList.contains("ve"); $("book").inert = !arriba("book") || arriba("rev"); $("rev").inert = !arriba("rev") || arriba("done"); $("done").inert = !arriba("done") || arriba("det"); $("det").inert = !arriba("det"); marcaT(); Ci?.marca() };
/* la página avisa cada vez que algo cambia (upd) */
let dentro = false, sala = false;                           // sala = ya pasó a servicios (aunque el barrido todavía vaya en camino)
function cambio() {
  if (!abierto || dentro || !sala || !V[quien]) return; dentro = true;
  try {
    if (arriba("rev")) return botonRev();
    // Si el mapa acaba de resolver la zona, renovar los días sin interrumpir la escritura.
    if (document.activeElement === pagina("ad")) {
      if (zonaEnHoras !== S.zone) pintaHoras();
      return botonBook()
    }
    if (S.t && lines().length && !libres(S.day).includes(S.t)) { S.t = null; choque("Esa hora se acaba de ocupar. Escoja otra, por favor.") } S.who = V[quien].k; conFoco(() => { pintaServ(); pintaHoras() }); botonBook() } finally { dentro = false }
}
/* llegaron los cupos ocupados */
function cupos() { TRAIDO = Date.now(); CAMPOS = {}; CARGA = false; if (!abierto) return; if (editando()) return pantalla(); if (sala) cambio(); else if (!$("barre").classList.contains("ve")) repinta(); else if (cine()) pendiente = true }
const HTML = `<main class="tel" id="tel"><div class="pag" id="pag">
<div class="esc" id="pick"></div>
<div class="sc2" id="book"><div class="hero" id="hero"></div>
 <div class="body" id="body"><p class="promo" id="promo" hidden></p><p class="choque" id="choque" role="alert" hidden></p><h2 id="qs"></h2><slot name="antes"></slot><div class="cats" id="cats" hidden></div><div id="svs"></div><slot name="otra"></slot>
  <div id="lugar" hidden><p class="choque" id="faltaL" role="alert" hidden></p><slot name="loc"></slot></div>
  <div class="when off" id="when"><h2>¿A qué hora?</h2><div class="days" id="days"></div><p class="cual" id="cual"></p><p class="vacio" id="vacio" hidden></p><div class="hrs" id="hrs"></div></div></div>
 <p class="suma" id="suma" hidden></p><button class="cta" id="c2" disabled></button></div>
<div class="sc2" id="rev"><div class="rcab" id="rcab"></div><div class="frase" id="frase"></div><div class="body" id="rbody"><div id="sdatos"><slot name="datos"></slot><p class="acepta">Al confirmar acepta que le escriban por WhatsApp sobre su cita (el negocio o Citaly en su nombre).</p></div></div><p class="malo" id="malo" role="alert" hidden></p><button class="cta" id="c4">Confirmar cita</button></div>
<div class="sc2" id="done"><div class="bar"><i></i><i></i><i></i><i></i><i></i></div><div class="hi" id="hi"></div><div class="px" id="dpx"></div><div class="hs" id="hs"></div><a class="cta" id="c3" target="_blank" rel="noopener">Avisar por WhatsApp</a><button class="mas" id="c5"></button></div>
<div class="sc2" id="det"><button class="volver" id="dv">Volver</button><div class="body"><h2>Su cita</h2><slot name="fin"></slot></div></div>
<i class="tin di" aria-hidden="true"></i><i class="tin mu" aria-hidden="true"></i><i class="tin su" aria-hidden="true"></i><div class="lgt" id="lgt" aria-hidden="true"></div>
<div class="barre" id="barre" aria-hidden="true"><div class="pan"><div class="txt"></div><div class="raya"></div><p class="lema"></p></div></div>
</div></main>`;
const hoja = (donde, h) => new Promise((ok, no) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = BASE + h + VER; l.onload = ok; l.onerror = no; donde.append(l) });
/* deja todo bajado y listo, sin mostrar nada */
async function prepara() {
  if (VISTA) { VP = VDATOS; Object.assign(FV, VP.fotos) }
  D = limpia(); if (!D.op.length) throw new Error("studio: sin servicios disponibles"); V = vista(D);
  host = document.createElement("div"); host.id = "cstudio"; host.hidden = true; R = host.attachShadow({ mode: "open" }); R.innerHTML = HTML; document.body.append(host); E = $("pick");
  await Promise.all([hoja(R, "studio.css").then(() => CON_ESCENA.has(D.tema) && traeCine(R)), hoja(document.head, "pagina.css")]);
  await Promise.race([Promise.all(["600 16px Onest", ...LETRAS[D.tema]].map(l => document.fonts.load(l)).concat(alFrente() || D.ent ? miraLogo(D.logo) : [])), espera(1800)]).catch(() => { });
  R.addEventListener("click", e => { if (e.target.closest(".son")) tocaBocina() }); ["pointerdown", "pointerup", "touchend", "click", "keydown"].forEach(t => addEventListener(t, abreSon, true));
  if (VP) oyeEditor(); oyeEscoger(); oyeServicio(); oyeRepaso(); $("barre").onclick = () => salta?.();
  $("c5").onclick = () => { suena("pasa"); $("det").classList.add("up"); foco($("det").querySelector("h2")); entran([...$("det").children], 0) }; $("dv").onclick = () => { suena("pasa", .7); $("det").classList.remove("up"); foco($("hi").querySelector("p")) };
  const mo = new MutationObserver(inertes); ["book", "rev", "done", "det", "barre"].forEach(i => mo.observe($(i), { attributes: true, attributeFilter: ["class"] })); inertes();
  document.addEventListener("visibilitychange", () => { if (document.hidden) fxExtra.parar() });
  let ancho = 0, alto = 0; new ResizeObserver(() => { const T = $("tel"), w = T.clientWidth, h = T.clientHeight; if (!abierto || !w || w === ancho && Math.abs(h - alto) < 2) return; ancho = w; alto = h; acomoda(E); if (arriba("done")) pintaListo(); else if (V[quien] && !T.classList.contains("tecl")) { pintaHero(); if (cine()) { Ci.flechas(); if (arriba("rev")) pintaRepaso() } } }).observe($("tel"));
  /* con el teclado abierto, Studio ocupa solo lo que queda a la vista */
  const vv = window.visualViewport, teclado = () => { const a = document.activeElement, esc1 = !!(abierto && vv && a && host.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && innerHeight - vv.height > 120); $("tel").classList.toggle("tecl", esc1); host.style.height = esc1 ? vv.height + "px" : ""; if (abierto) scrollTo(0, 0); if (esc1) a.scrollIntoView({ block: "center" }) };
  if (vv) { vv.addEventListener("resize", teclado); host.addEventListener("focusout", () => setTimeout(teclado, 120)) }
  FOTOS = traeFotos(); await loadBusy();
}
/* true si se pudo mostrar; si no, la página sigue con lo de siempre */
function muestra() {
  try {
    presta(); host.hidden = false; abierto = true; document.documentElement.classList.add("constudio");[".wrap", "#bar", "#stk", "#wafab"].forEach(q => { const n = document.querySelector(q); if (n) n.inert = true });
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); revisaSon(); abreSon(); repinta(); if (editando()) pantalla(); else abre().catch(cae); return true;
  } catch (e) { console.error("Studio no abrió: sale la página de siempre", e); oculta(); devuelve(); return false }
}
function oculta() { abierto = false; if (conZona()) cancelarUbicacion(); vuelta++; fxExtra.parar(); if (host) host.hidden = true; document.documentElement.classList.remove("constudio");[".wrap", "#bar", "#stk", "#wafab"].forEach(q => { const n = document.querySelector(q); if (n) n.inert = false }) }
/* «Más del negocio»: sale la portada de siempre, con dirección, precios y WhatsApp. «Agendar» vuelve a abrir Studio donde iba */
function cierra() { quitaPanel(); oculta(); devuelve(); sala = false; S.step = 0; pagina("bar").hidden = true; pagina("land").hidden = false; reveal(); scrollTo(0, 0) }
/* algo falló con Studio abierto: se quita del medio y la reserva sigue en la página de siempre */
function cae(e) { if (!abierto) return; console.error("Studio falló: sigue la página de siempre", e); const m = mandando; mandando = false; try { quitaPanel() } catch { } oculta(); devuelve(); sala = false; if (VP) return dice("mal"); studioCae(m) }
addEventListener("error", e => { if (abierto && e.error && /\/studio\/(studio|cine)\.js/.test(String(e.filename))) cae(e.error) });
const seguro = f => (...a) => { try { return f(...a) } catch (e) { cae(e) } };
/* ---------- vista previa del editor (app/studio/editor.js) ----------
   Editando: se ve una pantalla quieta, la que pida el editor, y tocar algo le avisa qué se tocó. Probando: es la página tal cual, sin guardar. */
const dice = (op, x) => parent.postMessage({ citaly: "studio", op, ...x }, location.origin);
const ponFV = () => D.op.forEach(o => { const u = o.fid && fotoBuena(FV[o.fid]); if (u) o.foto = u });
function previa(m) {
  VP = m; Object.assign(FV, m.fotos); P.web.studio = m.web; const s = V[quien], nuevo = limpia(); if (CON_ESCENA.has(nuevo.tema) && !Ci) return traeCine(R).then(() => VP === m && previa(m), () => VP === m && dice("mal")); D = nuevo; if (!D.op.length) return dice("mal"); ponFV(); V = vista(D); quien = -1; if (s && m.k === undefined) m.k = s.k; revisaSon(); pantalla();
  Promise.all(LETRAS[D.tema].map(l => document.fonts.load(l)).concat(alFrente() || D.ent ? miraLogo(D.logo) : [])).then(() => { if (VP === m) pantalla() }).catch(() => { });
}
function pantalla() {
  if (!abierto) return; const p = VP.pant || "esc", i = D.op.findIndex(o => o.k === VP.k), dentro1 = p === "serv" || p === "rep" || p === "listo"; let o = D.op[i];
  if (dentro1 && !o) o = primeroDe(D) || D.op[0]; if (o) { D.g = D.grupos.findIndex(L => L.includes(o)); V = vista(D) } quien = o ? V.indexOf(o) : -1; E._i = quien; quitaPanel(); sala = false; Ci?.uno(); repinta(); CAMPOS = {}; if (!dentro1) { botonEsc(); cine()?.mira?.(VP.k !== undefined && VP.k !== null && o ? quien : -1) }
  if (dentro1) {                                             // servicio, repaso y listo necesitan algo escogido: lo más corto que hace esa persona, a la primera hora libre
    const c = campo(D, o); S.who = o.k; S.pick = [masCorto(o)]; S.cars = []; S.day = c ? c.s : ymd(masDias(1)); S.t = c ? c.h : "10:00"; if (!pagina("cli").value) { pagina("cli").value = "Ana Rojas"; pagina("tel").value = "8888 8888" }
    dentro = true; try { pintaHero(); pintaServ(); const t = S.t, d = S.day; pintaHoras(); S.t = t; S.day = d; botonBook(); pintaRepaso(); botonRev(); pintaListo(); $("c5").textContent = "Calendario, cambios y detalles" } finally { dentro = false }
  }
  $("book").classList.toggle("up", dentro1); $("rev").classList.toggle("up", p === "rep" || p === "listo"); $("done").classList.toggle("up", p === "listo"); $("det").classList.remove("up"); Ci?.marca(true); if (p === "listo") pintaListo(); if (p === "por") pintaTapa();
}
function oyeEditor() {
  const T = $("tel"); ["pointerdown", "keydown", "focusin"].forEach(t => T.addEventListener(t, e => { if (editando()) { e.stopPropagation(); if (t === "focusin") e.target.blur?.() } }, true));
  T.addEventListener("click", e => {
    if (!editando()) return; e.stopPropagation(); e.preventDefault(); const t = e.target, q = s => t.closest?.(s), c = q(".caras button"), s = q(".st"), deP = i => dice("toca", { que: "persona", k: V[i].k });
    if (q(".barre")) return dice("toca", { que: q(".lema,.c-lem") ? "lema" : "nombre" }); if (q(".son")) return dice("toca", { que: "son" }); if (q(".otros")) { const g = D.grupos[1 - D.g]; return dice("toca", { que: "persona", k: g[0].k }) }
    if (cine()) { const r = tocaCine(q, deP, e); if (r !== undefined) return r }
    const pr = q(".ph,.nom,.ini,.of"); if (pr) return deP(pr.dataset.i ? +pr.dataset.i : quien); if (q(".pick .lg,.esc .lg,.arr .lg")) return dice("toca", { que: "nombre" }); if (q(".preg h1")) return dice("toca", { que: "pregunta" }); if (q(".preg .lem")) return dice("toca", { que: "lema" });
    if (c) return +c.dataset.i < 0 ? dice("toca", { que: "equipo" }) : deP(+c.dataset.i); if (q(".cabe small,.cabe .logo")) return dice("toca", { que: "nombre" }); if (q(".cabe .lem")) return dice("toca", { que: "lema" }); if (q(".cabe h1")) return dice("toca", { que: "pregunta" });
    if (s) { if (!s.classList.contains("eq")) return deP(+s.dataset.i); const g = [...s.querySelectorAll(".gig")].at(-1).getBoundingClientRect(); if (e.clientY < g.bottom - g.height * .2) return dice("toca", { que: "pregunta" }); const F = [...s.querySelectorAll(".ft")].map(f => { const r = f.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - e.clientX) }); return deP(F.indexOf(Math.min(...F))) }
    if (q(".hero,#dpx")) return deP(quien); if (q("#svs,#cats")) return dice("toca", { que: "servicio" }); if (q(".when")) return dice("toca", { que: "hora" }); if (q(".cta")) return dice("toca", { que: "seguir" }); if (q(".frase,.rcab,#rbody,.hi,.hs,.suma,#lugar,.c-caj")) dice("toca", { que: "fijo" });
  }, true);
}
/* lo mismo, en los de escena propia. Los pasos van uno por pantalla: «Seguir» en los servicios enseña primero las horas */
function tocaCine(q, deP, ev) {
  const d = q("[data-i]"), que = x => { dice("toca", { que: x }); return true }, de = i => { deP(i); return true };
  if (q("#pick")) {
    if (q(".c-bot")) return que("seguir"); if (q(".v-vu")) return que("equipo"); if (q("[data-ed=pre]")) return que("pregunta"); if (q("[data-ed=lem]")) return que("lema"); if (q(".c-cab .lg,.v-ro")) return que("nombre");
    if (d && !q(".c-ph")) return de(+d.dataset.i);
    /* al frente siempre hay alguien (E._i), aunque nadie se haya escogido. El nombre de Contraste y la persona de Carta dejan pasar el dedo: se sabe por dónde cayó */
    const t = Ci.T[D.tema], cayo = [...E.querySelectorAll("[data-ed=yo],.k-pe")].some(x => { const n = x.getBoundingClientRect(); return n.width && ev.clientX >= n.left && ev.clientX <= n.right && ev.clientY >= n.top && ev.clientY <= n.bottom });
    if (cayo || q(".v-yo,.v-tar,.k-fr")) return de(E._i); if (t.masCerca && q(".c-gen,.c-ph")) return de(t.masCerca(E, ev)); return que("equipo");
  }
  if (q("#c2") && Ci.paso < 2) { Ci.aPaso(2); return true } if (q("#bk") && Ci.paso > 1) { Ci.aPaso(1); return true }
}
/* Lo que el editor necesita de aquí, para no tener dos listas que se separen con el tiempo */
const ed = { TEMAS, COLORES, DOS, CON_ESCENA, traeCine, DE_TURBO, agrupa, PAQUETES: [...PAQUETES], MOMENTOS: [...MOMENTOS], SONIDOS_P: [...SONIDOS_P], DE_CASA, LETRAS, BASE, VER, limpia, paleta, colorDe, letra, ponColores, pintaEsc, foto, fotoBuena, rutaPersona };
window.CitalyStudio = { previa, ed, prepara, abre: muestra, cambio: seguro(cambio), cupos: seguro(cupos), error: seguro(error), listo: seguro(listo), get abierto() { return abierto }, get enviando() { return abierto && mandando } };
})();
