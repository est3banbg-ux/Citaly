/* Citaly · guardia del staging local (solo existe en la salida de tools/staging/armar.mjs, nunca en producción).
   1) Todo pedido de red que no vaya a la misma máquina se bloquea y se anota en window.__BLOQUEADOS.
   2) Firebase solo arranca contra los emuladores locales y con un proyecto «demo-» (los emuladores no contactan Google).
   3) Abrir WhatsApp, Polar, Meta u otro sitio externo (window.open, location, clic en enlace) se bloquea y se anota. */
(function (w) {
  "use strict";
  var CFG = w.__STAGING__ = w.__STAGING__ || {};
  var EMU = CFG.emu || { firestore: ["127.0.0.1", 8080], auth: "http://127.0.0.1:9099" };
  var B = w.__BLOQUEADOS = w.__BLOQUEADOS || [];
  function local(u) {
    try { var x = new URL(String(u), w.location.href); }
    catch (e) { return false; }
    if (x.protocol === "data:" || x.protocol === "blob:" || x.protocol === "about:" || x.protocol === "javascript:") return true;
    if (x.protocol !== "http:" && x.protocol !== "https:" && x.protocol !== "ws:" && x.protocol !== "wss:") return false;
    return x.hostname === "127.0.0.1" || x.hostname === "localhost" || x.hostname === "[::1]" || x.host === w.location.host;
  }
  function anota(via, u) { var r = { via: via, url: String(u).slice(0, 200) }; B.push(r); try { console.warn("[staging] bloqueado", via, r.url); } catch (e) {} }
  CFG.local = local;
  var f0 = w.fetch;
  if (f0) w.fetch = function (input, init) {
    var u = input && typeof input === "object" && "url" in input ? input.url : input;
    if (!local(u)) { anota("fetch", u); return Promise.reject(new TypeError("staging: red externa bloqueada")); }
    return f0.call(this, input, init);
  };
  var X = w.XMLHttpRequest;
  if (X && X.prototype) { var o0 = X.prototype.open; X.prototype.open = function (m, u) { if (!local(u)) { anota("xhr", u); throw new Error("staging: red externa bloqueada"); } return o0.apply(this, arguments); }; }
  if (w.navigator && w.navigator.sendBeacon) { var sb = w.navigator.sendBeacon.bind(w.navigator); w.navigator.sendBeacon = function (u, d) { if (!local(u)) { anota("beacon", u); return false; } return sb(u, d); }; }
  ["WebSocket", "EventSource"].forEach(function (k) {
    var C0 = w[k]; if (!C0) return;
    var C1 = function (u, p) { if (!local(u)) { anota(k, u); throw new Error("staging: red externa bloqueada"); } return p === undefined ? new C0(u) : new C0(u, p); };
    C1.prototype = C0.prototype; w[k] = C1;
  });
  var op = w.open;
  w.open = function (u) { if (u && !local(u)) { anota("open", u); return null; } return op ? op.apply(w, arguments) : null; };
  if (w.document && w.document.addEventListener) {
    w.document.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
      if (a && !local(a.href)) { ev.preventDefault(); ev.stopImmediatePropagation(); anota("enlace", a.href); }
    }, true);
    w.document.addEventListener("submit", function (ev) {
      var f = ev.target; if (f && f.action && !local(f.action)) { ev.preventDefault(); anota("form", f.action); }
    }, true);
  }
  /* Firebase: se intercepta la asignación de window.firebase que hace el SDK (compat) y se envuelve initializeApp. */
  function envuelve(fb) {
    if (!fb || fb.__staging || typeof fb.initializeApp !== "function") return fb;
    var ini = fb.initializeApp;
    fb.initializeApp = function (opts, nombre) {
      var pid = opts && opts.projectId;
      if (!/^demo-/.test(String(pid || ""))) { anota("firebase", "projectId=" + pid); throw new Error("staging: Firebase solo con un proyecto demo-"); }
      var app = ini.apply(fb, arguments);
      try { if (app.auth) app.auth().useEmulator(EMU.auth, { disableWarnings: true }); } catch (e) {}
      try { if (app.firestore) { var db = app.firestore(); db.useEmulator(EMU.firestore[0], EMU.firestore[1]); } } catch (e) {}
      CFG.app = app; return app;
    };
    try { Object.defineProperty(fb, "__staging", { value: true }); } catch (e) {}
    return fb;
  }
  var actual = w.firebase;
  try {
    Object.defineProperty(w, "firebase", { configurable: true, get: function () { return actual; }, set: function (v) { actual = envuelve(v); } });
  } catch (e) {}
  if (actual) envuelve(actual);
  CFG.envuelve = envuelve; CFG.lista = true;
})(typeof window !== "undefined" ? window : globalThis);
