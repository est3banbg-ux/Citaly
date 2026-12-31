/* Citaly Studio: los tres diseños con escena propia, Contraste, Visita y Carta.
   Van aparte de studio.js y se bajan solo si el negocio usa uno de ellos (o en el editor, para las miniaturas): los otros doce no cargan nada de esto.
   Cada uno lleva su entrada, su manera de escoger y su final, y comparten entre sí los pasos (servicio, hora y repaso), que van uno por pantalla.
   Es SOLO la cara: horas libres, precios, cupos y guardado son los de studio.js y r/index.html. Las fotos salen siempre a color.

   studio.js los llama por cine():
     colores · pinta y acomoda (sirven también para las miniaturas) · pon (cambia de persona) · boton · toca · tapa y abre (la entrada) ·
     elige (de la persona a los pasos) · cabeza (lo de arriba de cada paso) · celebra y listo (el final).
   K es lo que studio.js le presta. Lo que cambia (la persona, el turno, si está guardando) se lee de K cada vez. */
(() => {
"use strict";
window.CitalyCine = K => {
const { $, R, pagina, espera, calmado, BASE, COLORES, hexa, aHex, mezcla, luz, contraste, vista, foto, dosD, corta, larga, las, may, min1, con, juntas, diaCorto, diaLargo, hoyS, campo, dato, primeroDe, reparte, pon, lienzo,
  LLEGA, VIAJE, mueve, llegaDe, seVaA, quitaPanel, finPanel, funde, aguanta, tintas, logoDe, miraLogo, logoT, estrella, inicial, rehazT, suena, suenaPersona, escala, fxExtra, escoge, aServicio, botonEsc, conZona, totalTxt, pintaHoras, botonBook, malo, arriba, paso, foco, repinta, cae } = K;
let D, V = [], E, quien = -1;
const CINE = {}, cine = () => { D = K.D; V = K.V; E = K.E; quien = K.quien; return D ? CINE[D.tema] : undefined };

const icoC = { atras: '<path d="M14.500 5 7.500 12l7 7"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', i: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.800v.1"/>' };
const svgC = (k, a = 1.9) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${a}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icoC[k]}</svg>`;
/* «Más del negocio» y la bocina */
const btsC = `<span class="bts"><button class="inf" aria-label="Más del negocio: dirección y precios">${svgC("i", 2)}</button><button class="son" aria-label="Quitar o poner sonido"></button></span>`;
const apmC = h => dosD(h) < 12 ? "a. m." : "p. m.";
/* cuándo es un campo, en dos palabras: hoy, el día de esta semana, o la fecha si falta más */
const cuandoC = k => { if (!k.d) return "Hoy"; const d = pd(k.s); return k.d < 7 ? may(DS[d.getDay()]) : `${d.getDate()} ${MN[d.getMonth()].slice(0, 3)}` };
const figC = (o, D) => o.foto ? foto(o, D) : `<b class="c-mono" aria-hidden="true">${esc(inicial(o.n))}</b>`;
const primer = n => { const p = n.trim().split(/\s+/); return /\.$/.test(p[0]) && p[1] ? p[0] + " " + p[1] : p[0] };
const nombreC = () => pagina("cli").value.trim().split(/\s+/)[0] || "";
const subenC = (L, base = 0, paso = 45, dy = 20) => [...L].filter(e => e && e.offsetParent !== null).forEach((e, i) => llegaDe(e, { opacity: 0, translate: `0 ${dy}px` }, { duration: 520, delay: base + i * paso }));
/* lo que todavía va llegando se desvanece donde está: si se le pone un punto de partida, brinca */
const llegando = e => e.getAnimations().some(a => a.playState === "running" && !("transitionProperty" in a));
const seVanC = (L, dx = 0, ms = 190) => [...L].filter(Boolean).map(e => mueve(e, llegando(e) ? [{ opacity: getComputedStyle(e).opacity }, { opacity: 0 }] : [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: `${dx}px 0` }], { duration: ms, easing: "ease-in", fill: "both" }));
/* el texto en los renglones que lo dejen más grande, sin pasarse de «topes» (uno por cantidad de renglones). Da los renglones y el tamaño */
function letreroC(t, an, topes, bien, fuente, mayus = true) {
  lienzo.font = fuente; const p = (mayus ? t.trim().toUpperCase() : t.trim()).split(/\s+/); let m = null;
  topes.forEach((tope, j) => { const k = j + 1; if (k > p.length) return; const R = k > 1 ? reparte(p, k) : [p.join(" ")], f = Math.min(tope, an / (Math.max(...R.map(r => lienzo.measureText(r).width)) / 100 + .08)); if (!m || m.f < bien && f > m.f * 1.12) m = { R, f } }); return m;
}
/* el nombre entero si cabe; si no, el primero («María»), sin partirlo con puntos */
const cortoC = (n, an, tam) => { lienzo.font = `700 ${tam}px Onest,sans-serif`; return lienzo.measureText(n).width <= an ? n : primer(n) };
/* la oscura y el color del negocio. En los juegos de dos tintas son esas dos; en los de siempre, la letra y el primer color de la paleta (si no, todo salía gris) */
const tonosC = D => { const p = COLORES.find(x => x.k === D.pal), [a, b] = tintas(D); return p && !p.a && p.c ? [a, p.c[0]] : [a, b] };
/* ese color como pintura: el mismo tono, tan oscuro como haga falta para que se lea el blanco encima */
const pinturaC = (c, k = 5.2) => {
  const [r, g, b] = hexa(c).map(v => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; let l = (M + m) / 2; const s = d ? Math.min(.7, Math.max(d / (1 - Math.abs(2 * l - 1)), .1)) : 0;
  const de = l => { const q = s * Math.min(l, 1 - l), f = n => { const x = (n + h * 2) % 12; return (l - q * Math.max(-1, Math.min(x - 3, 9 - x, 1))) * 255 }; return aHex([f(0), f(8), f(4)]) }; l = Math.min(l, .5); while (l > .06 && contraste(de(l), "#ffffff") < k) l -= .01; return de(l);
};
const listasC = (E, D, m, L) => { const f = L.filter(x => !document.fonts.check(x)); if (f.length) Promise.all(f.map(x => document.fonts.load(x))).then(r => r.some(x => x.length) && rehazT(E, D, m)).catch(() => { }) };
/* con más de seis personas el equipo va en dos grupos, como en los otros diseños */
const otrosC = D => { const g = D.grupos.length > 1 && D.grupos[1 - D.g].length; return g ? `<button class="otros">Ver a ${g < 2 ? "la otra persona" : `las otras ${g} personas`}</button>` : "" };
/* lo que dice el botón de escoger: k = su primer campo. Si nadie del equipo tiene campo (nada), en su lugar sale el de WhatsApp */
const estadoC = (D, o) => { const k = campo(D, o); return k ? { k } : K.CARGA ? { t: "Buscando horas…" } : primeroDe(D) ? { t: `${o.n} no tiene campo`, s: vista(D).length > 1 ? "Pruebe con otra persona" : "Pruebe más tarde" } : { t: "No hay campos en estos días", s: "", nada: !!P.wa } };
/* lo que depende de la agenda va en un texto: si cambió (llegaron las horas o se ocupó una), se dice que sí para que el diseño actualice lo escrito y lo acomode */
const claveC = D => D.muestra ? "" : [K.CARGA, ...vista(D).map(o => dato(D, o))].join("|");
const cambioC = () => { const k = claveC(D); if (E._cl === k) return false; E._cl = k; E.querySelectorAll("button[data-i][aria-label]").forEach(b => { const o = V[b.dataset.i]; b.setAttribute("aria-label", `${o.n}, ${dato(D, o)}`) }); return true };
const waC = (D, no = true) => D.muestra || !P.wa ? "" : `<a class="c-bot c-wa"${no ? " hidden" : ""} target="_blank" rel="noopener" href="${esc(waUrl(P.wa, "Hola " + P.name + ", quiero agendar una cita"))}"><span>No hay campos en estos días<small>Escríbanos por WhatsApp</small></span></a>`;
const ponWaC = (E, q) => { const a = E.querySelector(".c-wa"); if (a) { a.hidden = !q.nada; E.querySelector("button.c-bot").hidden = !!q.nada } };

/* ---------- los pasos, comunes a los tres: servicio, hora y repaso, uno por pantalla ---------- */
let pasoC = 1;
/* la caja de los pasos junta la lista, la cuenta y el botón; los días van dentro de otra que se queda arriba, y los dos botones del final van juntos.
   En los otros diseños todo eso va suelto: por eso se arma y se desarma (cambia de uno a otro solo en el editor) */
function sitioC() {
  const c = $("caj"), va = !!cine(); if ($("bfin")) $("bfin").style.cssText = ""; if (va === !!c) return; const B = $("book"), Q = $("days"), nodo = (id, cl) => { const e = document.createElement("div"); e.id = id; e.className = cl; return e };
  if (va) {
    const a = nodo("caj", "c-caj"), d = nodo("cdi", "c-di"), f = nodo("bfin", "c-bf"); a.append($("body"), $("suma"), $("c2")); B.append(a); Q.before(d); d.innerHTML = `<button class="c-fl" data-d="-1" tabindex="-1" aria-hidden="true">${svgC("atras", 2.4)}</button><button class="c-fl va" data-d="1" tabindex="-1" aria-hidden="true">${svgC("atras", 2.4)}</button>`; d.firstChild.after(Q); $("c3").before(f); f.append($("c3"), $("c5"));
    d.onclick = e => { const b = e.target.closest(".c-fl"); if (b) Q.scrollBy({ left: b.dataset.d * Q.clientWidth * .8, behavior: calmado ? "auto" : "smooth" }) }; Q.onscroll = flechasC;
  } else { B.append($("body"), $("suma"), $("c2")); c.remove(); $("cdi").replaceWith(Q); Q.onscroll = null; $("bfin").replaceWith($("c3"), $("c5")); $("rcab").innerHTML = $("hs").innerHTML = ""; $("done").classList.remove("c-an", "c-ba", "c-mi") }
}
/* las flechas de los días son para quien tiene ratón: con el dedo la fila se desliza */
const flechasC = () => { const Q = $("days"), [a, b] = $("cdi").querySelectorAll(".c-fl"); a.classList.toggle("no", Q.scrollLeft < 4); b.classList.toggle("no", Q.scrollLeft + Q.clientWidth > Q.scrollWidth - 4) };
const tituloC = n => (cine().titulos || ["Escoja el servicio", "Escoja la hora", "Revise su cita"])[n - 2];
const enC = () => ["det", "done", "rev", "book"].find(arriba) || "pick";
/* data-en = qué pantalla está arriba: con eso la escena se acomoda (en compu, la persona se corre a un lado) */
function marcaC(fuerza) {
  const T = $("tel"), va1 = cine(), en = va1 ? enC() : "", va = en === "book" ? "paso" + pasoC : en; $("book").dataset.paso = pasoC; if (va1) mideC(); if ((T.dataset.en || "") === va && !fuerza) return;
  if (va) T.dataset.en = va; else delete T.dataset.en; if (va1 && E._d && E._m === D.tema) va1.acomoda(E);
}
function heroC() {
  const t = cine(), o = V[quien]; $("hero").innerHTML = t.cabeza(o, pasoC + 1, tituloC(pasoC + 1));
  $("bk").onclick = () => { suena("pasa", .7); pasoC > 1 ? aPasoC(1) : vuelveC() }; $("hero").querySelectorAll(".c-cam").forEach(b => { b.setAttribute("aria-label", `Cambiar de persona. Ahora es con ${con(o.n)}`); b.onclick = () => { suena("pasa", .7); vuelveC() } }); t.escribe?.();
}
const partesC = L => [["Mañana", 0, 12], ["Tarde", 12, 18], ["Noche", 18, 24]].map(([n, a, b]) => [n, L.filter(h => dosD(h) >= a && dosD(h) < b)]).filter(x => x[1].length);
const listaC = L => partesC(L).map(([n, H]) => `<h3>${n}</h3>${H.map(h => `<button data-t="${h}" class="${h === S.t ? "on" : ""}" aria-pressed="${h === S.t}">${corta(h)} <small>${apmC(h)}</small></button>`).join("")}`).join("");
/* la agenda mide lo del día con más horas: así, al pasar de un día lleno a uno con dos horas, los días no se mueven debajo del dedo. Se mide solo si cambió la agenda, el aviso o la pantalla */
function mideC() {
  const B = $("body"), H = $("hrs"), dias = H._ds; if (pasoC < 2 || !dias || $("book").dataset.paso !== "2") { if (B._k) { B._k = ""; B.style.flexBasis = "" } return }
  const k = [B.clientWidth, $("tel").clientHeight, $("choque").hidden ? "" : $("choque").textContent, dias.map(x => x.L.length)].join(); if (B._k === k) return; B._k = k;
  const col = getComputedStyle(H).gridTemplateColumns.split(" ").length, alto = L => partesC(L).reduce((s, x) => s + 1 + Math.ceil(x[1].length / col), 0), y = B.scrollTop, hoy = H.innerHTML; H.innerHTML = listaC(dias.reduce((a, b) => alto(b.L) > alto(a.L) ? b : a).L); B.style.flexBasis = "auto"; B.style.flexBasis = B.scrollHeight + "px"; H.innerHTML = hoy; B.scrollTop = y;
}
/* los días (hasta tres meses, en una fila que se desliza) y las horas libres de ese día, por mañana, tarde y noche */
function horasC(dias) {
  const t = cine(), Q = $("days"), x0 = Q.scrollLeft, otro = pasoC > 1 && $("hrs")._d !== S.day; $("hrs")._d = S.day; let mes = pd(dias[0].s).getMonth();
  $("when").firstElementChild.textContent = S.day ? may(diaLargo(S.day)) : "Sin campos";
  Q.innerHTML = dias.map(({ s, d, L }, i) => { const m = d.getMonth(), otroMes = m !== mes; mes = m; return `${otroMes ? `<span class="c-mes" aria-hidden="true"><i>${MN[m].slice(0, 3)}</i></span>` : ""}<button data-s="${s}" class="${s === S.day ? "on" : ""}" aria-pressed="${s === S.day}" aria-label="${may(diaLargo(s))}${L.length ? "" : ", sin campo"}"${L.length ? "" : " disabled"}><small>${i ? may(DS[d.getDay()]) : "Hoy"}</small>${t.numero(d.getDate())}</button>` }).join(""); Q.scrollLeft = x0;
  const v = Q.querySelector(".on"); if (v && (v.offsetLeft < Q.scrollLeft || v.offsetLeft + v.offsetWidth > Q.scrollLeft + Q.clientWidth)) Q.scrollLeft = v.offsetLeft - Q.clientWidth / 2 + v.offsetWidth / 2; flechasC();
  $("hrs")._ds = dias; $("hrs").innerHTML = listaC(S.day ? dias.find(x => x.s === S.day).L : []); mideC(); t.vueltas?.(); if (otro) otroDiaC();
}
/* n = cuántos servicios van; lug = falta decir dónde; mucho = pasó del máximo por cita */
function botonPasoC(n, lug, mucho) {
  const b = $("c2"), s = $("suma"), uno = pasoC < 2, L = lines(); b.disabled = uno ? !n || mucho : !S.t; b.textContent = uno ? !n ? "Escoja un servicio" : mucho ? "Máximo 10 servicios por cita" : lug ? "Diga dónde lo atendemos" : "Continuar" : S.t ? "Continuar" : "Escoja una hora";
  s.hidden = !n; if (n) s.innerHTML = `<b>${esc(n === 1 ? L[0].n : n + " servicios")}</b><b>${uno ? `${durTxt(durReal())} · ${totalTxt()}` : S.t ? `${diaCorto(S.day)}, ${larga(S.t)}` : durTxt(durReal())}</b>`; cine().escribe?.();
}
/* de una pantalla a otra: lo de antes se va, cambia lo de abajo y lo nuevo entra en fila. El fondo es el mismo, así que no se mueve. fin = al terminar */
async function pasaC(fuera, medio, sale, dir = 1, fin) {
  const B = $("barre"), r = K.vuelta, bien = () => r === K.vuelta; if (B.classList.contains("ve")) return; B.classList.add("ve"); suena("pasa"); fxExtra.tocar("roce", .36, "transicion");
  try { if (calmado) { medio(); marcaC() } else { const A = seVanC(fuera, -26 * dir); await espera(190); if (!bien()) return; A.forEach(a => a.cancel()); medio(); marcaC(); sale?.(); await espera(230) } } catch (e) { if (bien() && e?.name !== "AbortError") return cae(e) } if (bien()) { finPanel(); fin?.() }
}
/* la hoja, el retrato y el mostrador no se van entre un paso y otro: solo cambia lo escrito */
const sueltosC = R => [...R.children].filter(e => !e.matches(".c-hoja,.c-ret,.k-re,.v-bar")), caja = () => [...sueltosC($("hero")), $("caj")];
const entraC = () => { const L = sueltosC($("hero")), Q = $("days"), P = pasoC < 2 ? [$("cats"), ...$("svs").children] : [...[...Q.children].filter(b => b.offsetLeft + b.offsetWidth > Q.scrollLeft).slice(0, 5), ...$("hrs").children]; subenC(L, 0, 40, 12); llegaDe($("caj"), { opacity: 0, translate: "0 30px" }, { duration: 560, delay: 60 }); subenC(P.slice(0, 14), 130, 26, 12); escala("franja", Math.min(4, P.length), .2, 150, 45) };
/* si la hora escogida o la primera libre queda tapada, la lista se corre solo lo necesario; los días se quedan arriba (cine.css) */
function veHoraC(suave) {
  const B = $("body"), H = $("hrs"), h = pasoC > 1 && (H.querySelector("button.on") || H.querySelector("button")); if (!h) return;
  const b = B.getBoundingClientRect(), k = b.height / B.offsetHeight || 1, aire = Math.min(30, Math.max(0, (B.clientHeight - $("cdi").offsetHeight - h.offsetHeight) / 2)), q = h.getBoundingClientRect(), x = (q.bottom - b.bottom) / k + aire, y = (q.top - $("cdi").getBoundingClientRect().bottom) / k - 6, m = x > 0 ? x : suave && y < 0 ? y : 0; if (m) B.scrollBy({ top: m, behavior: suave && !calmado ? "smooth" : "auto" });
}
/* al cambiar de día se empieza por la primera hora, sin que los días se muevan debajo del dedo */
function otroDiaC() { const B = $("body"), S = $("cdi"), cs = getComputedStyle(S), b = B.getBoundingClientRect(), k = b.height / B.offsetHeight || 1; B.scrollTop = Math.min(B.scrollTop, Math.max(0, ($("hrs").getBoundingClientRect().top - b.top) / k + B.scrollTop - S.offsetHeight - parseFloat(cs.marginBottom) - (parseFloat(cs.top) || 0) - parseFloat(getComputedStyle(B).paddingTop))); veHoraC() }
const titC = () => $("hero").querySelector(".c-tit"), focoRep = () => foco($("rcab").querySelector(".c-tit") || $("frase").firstElementChild);
function aPasoC(n) { if (K.mandando || n === pasoC) return; const de = pasoC; pasaC(caja(), () => { pasoC = n; $("body").scrollTop = 0; heroC(); pintaHoras(); botonBook(); marcaC(true); veHoraC(); foco(titC()) }, entraC, n > de ? 1 : -1) }
function aPasosC() { pasoC = 1; heroC(); botonBook(); cine().elige(() => { $("book").classList.add("up"); $("body").scrollTop = 0; heroC(); marcaC(true); foco(titC()) }, entraC).catch(cae) }
const vuelveC = () => {
  // Volver y Cambiar de persona pueden salir directamente de Cine. Cancelar antes de la transición.
  if (conZona() && typeof cancelarUbicacion === "function") cancelarUbicacion();
  return pasaC(caja(), () => { $("book").classList.remove("up"); K.sala = false; marcaC(); botonEsc() }, () => cine().llega(), -1, () => foco(E.querySelector("h1")));
};
function aRepasoC() {
  cine(); repasoC(); malo(""); fxExtra.tocar("paso", .4);
  pasaC(caja(), () => { paso("you"); $("rev").classList.add("up"); upd(); $("rbody").scrollTop = 0; focoRep() }, () => { subenC(sueltosC($("rcab")), 0, 40, 12); cine().imprime ? cine().imprime() : subenC([...$("frase").children, $("sdatos"), $("c4")], 70, 70, 26); escala("franja", 3, .24, 120, 60, 1.1) });
}
const sigueC = () => pasoC < 2 ? aPasoC(2) : S.t && aRepasoC();
/* ir = qué se tocó en el repaso para cambiarlo: quien, serv u hora */
const deRepasoC = ir => pasaC([...sueltosC($("rcab")), $("rbody"), $("c4")], () => {
  pasoC = ir === "serv" || ir === "quien" ? 1 : 2; $("rev").classList.remove("up"); paso("svc"); if (ir === "quien") { $("book").classList.remove("up"); K.sala = false } else upd(); $("body").scrollTop = 0; heroC(); botonBook(); marcaC(true); if (ir === "quien") botonEsc(); else { veHoraC(); foco(titC()) }
}, () => ir === "quien" ? cine().llega() : entraC(), -1, () => ir === "quien" && foco(E.querySelector("h1")));
/* la página avisó que la hora ya no está: se vuelve a las horas, con el aviso arriba */
function aHorasC() { cine(); pasoC = 2; $("rev").classList.remove("up"); heroC(); marcaC(true); $("body").scrollTop = 0 }
/* los servicios escogidos. Al final van cortos: los dos primeros y cuántos más (el repaso ya los dijo todos) */
const serviciosC = corto => { const L = lines().map((l, j) => j ? min1(l.n) : l.n); return corto && L.length > 3 ? `${L[0]}, ${L[1]} y ${L.length - 2} más` : juntas(L) };
const precioC = () => total() > 0 ? may(totalTxt()) : "Por cotizar", falta1 = () => total() > 0 && lines().some(l => !(l.p > 0));
/* a domicilio: el traslado y dónde es. En el local, la dirección del negocio */
const dondeC = () => { const z = S.zone >= 0 && P.zones ? P.zones[S.zone] : null, f = fee(); return { ask: !!(z && z.ask), f, t: conZona() ? pagina("ad").value.trim() || (z ? z.n : "") : "" } };
const TOCA = k => k === "quien" && D.op.length === 1 ? "" : ` data-ir="${k}" role="button" tabindex="0" title="Cambiar"`, filaC = (n, v, k) => `<div${k ? TOCA(k) : ""}><span>${n}</span><b>${v}</b></div>`;
/* el resumen de la cita: el mismo en el repaso (ahí se toca lo que se quiera cambiar) y al final */
function resumenC(toca, corto) {
  const t = k => toca ? TOCA(k) : "", o = V[quien], L = lines(), z = dondeC(), f = (n, v, k) => filaC(n, v, toca && k);
  return `<div class="c-tq${corto ? " co" : ""}"><small>Su cita</small><strong${t("hora")}>${corta(S.t)} <i>${apmC(S.t)}</i></strong><p${t("hora")}>${cine().fecha(diaLargo(S.day))}</p><div class="c-fi">${f("Con", esc(o.n), "quien")}${f(L.length > 1 ? "Servicios" : "Servicio", esc(serviciosC(corto)), "serv")}${f("Dura", durTxt(durReal()))}${f("Precio", precioC())}${corto ? "" : (z.f ? f("Incluye traslado", crc(z.f)) : "") + (z.t ? f("Dónde", esc(z.t)) : "")}</div></div>`;
}
/* lo que hay que saber antes de confirmar */
const avisosC = () => [falta1() && "El precio final se confirma al verlo.", dondeC().ask && "El traslado se confirma por WhatsApp.", P.dep && P.dep.tel && "Se asegura con un adelanto por SINPE. Los datos salen al apartar la cita."].filter(Boolean).map(t => `<p class="c-no">${t}</p>`).join("");
function repasoC() {
  const t = cine(), o = V[quien]; $("rcab").innerHTML = t.cabeza(o, 4, tituloC(4)); $("rcab").querySelectorAll(".c-cam").forEach(b => b.setAttribute("aria-label", `Cambiar de persona. Ahora es con ${con(o.n)}`));
  $("rcab").onclick = e => { const b = e.target.closest("button"); if (!b || K.mandando) return; suena("pasa", .7); deRepasoC(b.classList.contains("c-cam") ? "quien" : "hora") }; $("frase").innerHTML = (t.resumen?.() || resumenC(true)) + avisosC();
}
/* la lista de servicios: el signo de la moneda va pequeño, y lo que no es un precio va con letra corriente */
const colonC = () => { cine(); R().querySelectorAll("#svs u").forEach(u => { u.classList.toggle("sn", !/\d/.test(u.textContent) || !!u.closest(".otro")); u.innerHTML = u.innerHTML.replace(/₡/g, "<em>₡</em>") }) };
/* el toque se siente aunque la lista se vuelva a pintar */
const apretonC = (b, hora) => { if (hora) veHoraC(true); if (!calmado && b) mueve(b, [{ transform: "scale(.965)" }, { transform: "none" }], { duration: 260, easing: LLEGA }) };

/* ============================== Contraste ==============================
   Todo el equipo contra la pared, a oscuras y en gris, con un foco de luz. Cada quien se queda en su puesto: el que se escoge da un paso al frente y se enciende a color,
   y la hoja blanca donde va su nombre se inclina para su lado. Esa misma hoja sube y se vuelve los pasos. Al final cruza una cinta y todo el equipo se enciende. */
{
  const ancha = (W, H) => W >= 720 && W > H * 1.05 || H < 440 && W > 560, rad = g => g * Math.PI / 180, renglones = N => N.R.map(r => `<span>${esc(r)}</span>`).join("");
  const inclina = (i, n, an) => an ? -4 : n > 1 && i > (n - 1) / 2 ? 5.5 : -5.5;
  const nombre = (t, an, W, H, aw) => letreroC(t, aw, an ? H < 470 ? [58, 42, 32] : [Math.min(170, H * .2), 104, 74] : W > 640 ? [160, 104, 76] : H < 620 ? [80, 50, 38] : [114, 68, 48], an ? H < 470 ? 40 : 80 : W > 640 ? 92 : H < 620 ? 46 : 58, "900 100px Portada,Impact,sans-serif");
  const gente = (D, j = -1) => `<i class="c-luz"></i>` + vista(D).map((o, i) => `<div class="c-ph${o.foto && o.marco ? " mar" : ""}${o.foto ? "" : " sin"}${i === j ? " yo" : ""}" data-i="${i}">${figC(o, D)}</div>`).join("");
  const cinta = '<div class="c-cin" aria-hidden="true"><p><i></i><b>Cita apartada</b><i></i></p></div>';      // una sola vez y en el centro: repetida de lado a lado quedaba partida en las orillas y en un celular nunca se leía entera
  /* los puestos: el escogido casi no se mueve de donde está y los demás le abren campo a los lados */
  const fila = (i, n) => { const c = n < 2 ? .5 : .32 + .36 * i / (n - 1); return Array.from({ length: n }, (_, j) => { if (j === i) return c; const iz = j < i, k = iz ? i : n - 1 - i, m = iz ? i - 1 - j : j - i - 1, a = iz ? c - .28 : c + .28, b = iz ? .02 : .98; return k < 2 ? (a + b) / 2 : a + (b - a) * m / (k - 1) }) };
  function puestos(R, i, W, H, an, cab, orilla, g, mx = 1.2) {
    /* si unos tienen foto y otros no, atrás salen solo los que tienen; sus letras quedan en la tira de abajo */
    const T = [...R.querySelectorAll(".c-ph")], hay = T.some(e => !e.classList.contains("sin")), F = T.filter((e, j) => { const va = j === i || !hay || !e.classList.contains("sin"); e.classList.toggle("no", !va); if (!va) e.classList.remove("yo"); return va }); i = F.indexOf(T[i]);
    const X = fila(i, F.length), rw = an ? W * .57 : W, borde = x => an ? H : orilla + (x - W / 2) * Math.tan(rad(g)), hi = an ? Math.min(H * .95, rw * 1.06) : Math.min(borde(X[i] * W) + 46 - cab, W * mx);
    F.forEach((e, j) => {
      const yo = j === i, x = X[j] * rw, mar = e.classList.contains("mar"), w = mar ? Math.min(rw * .5, (borde(x) - cab + (an ? 0 : 34)) * (an ? .62 : .8)) : .8 * hi, h = mar ? w * 1.25 : hi;
      e.classList.toggle("yo", yo); e.style.zIndex = yo ? 5 : 4 - Math.min(3, Math.abs(j - i)); e.style.setProperty("--cs", yo ? 1 : mar ? .6 : .8 - Math.abs(j - i) % 2 * .05); pon(e, { w, h, x: x - w / 2, y: borde(x) - h + (mar ? an ? -H * .14 : 34 : an ? 0 : 46) });
    }); R.style.setProperty("--fx", (X[i] * rw).toFixed(1) + "px");
  }
  /* lo escrito en la orilla («no») y la hoja giran por el mismo punto, así que siempre van parejos. «abajo» es lo que ocupa lo que va derecho */
  function escena(R, no, abajo, i, W, H, an, aw, cab) {
    const g = inclina(i, vista(D0(R)).length, an), al = no.offsetHeight, cy = H - abajo - (al + aw * Math.abs(Math.sin(rad(g)))) / 2, orilla = cy - al / 2 - 13; R.style.setProperty("--g", g + "deg");
    if (!an) { no.style.top = (cy - al / 2).toFixed(1) + "px"; R.style.setProperty("--yo", orilla.toFixed(1) + "px"); R.style.setProperty("--py", (al / 2 + 13).toFixed(1) + "px") } puestos(R, i, W, H, an, cab, orilla, g);
  }
  const D0 = R => R._d || D;
  /* en computadora, todo lo que se lee va en una columna sobre la hoja */
  const columna = (W, H, aw, L, G) => { const A = L.map(e => e.offsetHeight), Y = []; let y = Math.max(8, (H - A.reduce((a, b) => a + b, 0) - G.reduce((a, b) => a + b, 0)) / 2); L.forEach((e, k) => { e.style.left = (W * .63).toFixed(1) + "px"; e.style.width = aw.toFixed(1) + "px"; e.style.top = y.toFixed(1) + "px"; Y.push(y); y += A[k] + (G[k] || 0) }); return Y };
  const anchoTx = (W, an) => an ? W * .37 - Math.max(18, W * .045) : W - 40;
  CINE.contraste = {
    quieto: ".c-pie,button", titulos: ["¿Qué ocupa?", "¿Cuándo viene?", "Así queda"], numero: n => `<b>${n}</b>`, fecha: t => { const [d, n, , m] = t.split(" "); return `${d}<br>${n} de<br>${m}` },
    colores(D) {
      const bn = D.pal === "tinta", [a0, b] = tintas(D), a = D.pal === "propio" || COLORES.find(p => p.k === D.pal)?.a ? a0 : mezcla(a0, "#131314", .82), os = bn ? "#313133" : luz(a) < .035 ? mezcla(a, "#ffffff", .1) : a, cl = bn ? "#fbfbfc" : b, sc = luz(a) < .05 ? a : mezcla(a, "#000000", .3);
      return { p: os, t: "#ffffff", l: "#ffffff", os, cl, sc, bo: mezcla(a, "#000000", luz(a) < .05 ? .25 : .55), v3: mezcla(cl, "#ffffff", .3), ac: mezcla(a, "#000000", .2), on: "#ffffff" };
    },
    cabe: R => { const W = R.clientWidth || 390, H = R.clientHeight || 734; return ancha(W, H) ? H < 470 ? [34, Math.min(120, W * .325 - 94)] : [74, Math.min(210, W * .325 - 94)] : [H < 620 ? 44 : 56, Math.min(180, W * .44)] },
    pinta(E, D, m) {
      const V = vista(D), i0 = V[E._i] ? E._i : estrella(D); if (D.logo && logoDe(D) === undefined) miraLogo(D.logo).then(() => rehazT(E, D, m)); E._d = D; E._m = m;
      E.innerHTML = `<header class="c-cab">${logoT(D, ...this.cabe(E))}${btsC}</header><div class="c-gen">${gente(D)}</div><i class="c-hoja"></i><div class="c-nom" data-ed="yo"><h2></h2><p></p></div>
<div class="c-pie"><h1 data-ed="pre">${esc(D.pregunta)}</h1><p class="c-lem" data-ed="lem">${esc(D.lema || "")}</p>${V.length > 1 ? `<div class="c-nus${V.length > 4 ? " mu" : ""}" role="group" aria-label="${esc(D.pregunta)}">${V.map((o, i) => `<button class="c-num" data-i="${i}" aria-label="${esc(o.n)}, ${dato(D, o)}"><span class="c-ti${o.foto && o.marco ? " mar" : ""}">${o.foto ? foto(o, D) : `<b>${esc(inicial(o.n))}</b>`}</span>${V.length > 4 ? "" : `<small>${esc(primer(o.n))}</small>`}</button>`).join("")}</div>` : ""}${otrosC(D)}<button class="c-bot"></button>${waC(D)}</div>`;
      listasC(E, D, m, ["900 40px Portada"]); E._cl = claveC(D); this.llena(E, i0);
    },
    llena(E, i) {                                             // pone a la persona al frente, sin volver a armar la pantalla
      const D = E._d, V = vista(D), o = V[i]; E._i = i; E.querySelectorAll(".c-num").forEach(b => { const on = +b.dataset.i === i; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on) }); E.querySelector(".c-nom p").textContent = o.x; this.pie(E, D, o); this.acomoda(E);
    },
    pie(E, D, o) {
      const q = estadoC(D, o), k = q.k, b = E.querySelector("button.c-bot"); b.disabled = !k; ponWaC(E, q);
      b.innerHTML = k ? `<span>Apartar con ${esc(con(o.n))}</span><em><small>Primer campo</small>${cuandoC(k).toLowerCase()} ${corta(k.h)}</em>` : `<span>${esc(q.t)}${q.s ? `<small>${q.s}</small>` : ""}</span>`;
    },
    acomoda(E) {
      const W = E.clientWidth, H = E.clientHeight, D = E._d, V = D && vista(D), o = V && V[E._i]; if (!W || !H || !o) return; E._h = H; E._w = W; const q = s => E.querySelector(s), an = ancha(W, H), bajo = an && H < 470, en = E.id === "pick" ? $("tel").dataset.en || "pick" : "pick", no = q(".c-nom"), h2 = no.querySelector("h2"), pie = q(".c-pie"), cab = q(".c-cab");
      E.classList.toggle("c-an", an); E.classList.toggle("c-ba", bajo); E.classList.toggle("c-la", an && en !== "pick" && en !== "done"); if (!an) { cab.style.cssText = pie.style.cssText = ""; no.style.left = "" }
      const aw = anchoTx(W, an), N = nombre(o.n, an, W, H, aw - 6); h2.innerHTML = renglones(N); h2.style.fontSize = N.f.toFixed(1) + "px"; no.style.width = aw.toFixed(1) + "px"; const nu = q(".c-nus"); nu?.classList.remove("sn"); if (nu && [...nu.querySelectorAll("small")].some(s => s.scrollWidth > s.clientWidth + 1)) nu.classList.add("sn"); E.classList.remove("c-sl");
      E.classList.remove("c-mi"); if (an) { const alto = () => cab.offsetHeight + no.offsetHeight + pie.offsetHeight; if (alto() + 60 > H - 40) E.classList.add("c-sl"); if (bajo && alto() + 38 > H) E.classList.add("c-mi"); columna(W, H, aw, [cab, no, pie], bajo ? [14, 12] : [30, 30]) }
      escena(E, no, pie.offsetHeight, E._i, W, H, an, aw, cab.offsetHeight);
    },
    pon(i, suave) {
      if (!suave || calmado) return this.llena(E, i); const v = E.querySelector(".c-nom"), f = v.cloneNode(true), de = i > E._i ? 1 : -1, g = getComputedStyle(v).rotate; this.llena(E, i); f.removeAttribute("data-ed"); f.classList.add("va"); f.style.rotate = g; v.after(f);
      seVaA(f, { opacity: 0, transform: `translateX(${-34 * de}px)` }, { duration: 180 }).onfinish = () => f.remove(); [...v.children].forEach((c, j) => llegaDe(c, { opacity: 0, translate: `${54 * de}px 0` }, { duration: 480, delay: 100 + j * 50 }));
      const y = E.querySelector(".c-ph.yo>*"); if (y) mueve(y, [{ filter: "brightness(1.75)" }, { filter: "brightness(1)" }], { duration: 560, delay: 60, easing: "ease-out" });
    },
    boton() { const o = V[quien]; if (!o) return; const va = cambioC(); this.pie(E, D, o); if (va) this.acomoda(E) },
    /* las fotos se montan unas en otras: vale la persona más cerca del dedo, no el cuadro de la foto */
    masCerca(E, e) { return [...E.querySelectorAll(".c-ph:not(.no)")].map(p => { const r = p.getBoundingClientRect(); return [Math.abs(r.left + r.width / 2 - e.clientX) * (p.classList.contains("yo") ? .72 : 1), +p.dataset.i] }).sort((a, b) => a[0] - b[0])[0]?.[1] },
    toca(e) {
      const b = e.target.closest(".c-num"); if (b) { suena("tap"); return escoge(+b.dataset.i) } if (e.target.closest("button.c-bot:not([disabled])")) return aServicio(false);
      if (e.target.closest(".c-gen,.c-ph")) { const i = this.masCerca(E, e); if (i !== undefined && i !== quien) { suena("tap"); escoge(i) } }
    },
    llega() { const n = E.querySelector(".c-nom"), h = E.querySelector(".c-hoja"); if (!E.classList.contains("c-an")) mueve(h, [{ transform: `translateY(${-E.clientHeight * .34}px)` }, { transform: "none" }], { duration: 620, easing: VIAJE }); subenC([...n.children, ...E.querySelectorAll(".c-pie>*")], 120, 45, 18); E.querySelectorAll(".c-ph").forEach(p => mueve(p, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 40, fill: "backwards" })) },
    /* la entrada: se enciende el foco sobre el nombre del negocio, el equipo se va iluminando uno por uno y la hoja entra girando */
    tapa() {
      quitaPanel(); const B = $("barre"), T = $("pag"), W = T.clientWidth, H = T.clientHeight, L = logoDe(D), z = Math.max(1, Math.min(1.7, H / 560, W / 420)), e = document.createElement("div"), lema = (D.lema || "").trim();
      e.className = "c-tapa"; e.innerHTML = `<i class="c-luz"></i><div class="c-cen">${logoT(D, L ? z * Math.max(66, Math.min(168, Math.sqrt(33000 / L.r))) : Math.min(200 * z, H * .36), Math.min(W * .72, (L ? 300 : 330) * z))}${lema ? `<p class="c-lem">${esc(lema)}</p>` : ""}</div>`; B.append(e); B.classList.add("ve", "tapa"); return e;
    },
    async abre() {
      const r = K.nueva(), bien = () => r === K.vuelta, e = this.tapa(), l = e.querySelector(".lg"), m = e.querySelector(".c-lem"), T = $("tel"), listas = Promise.race([K.FOTOS, espera(4200)]); suena("sube"); fxExtra.tocar("paso", .39);
      if (calmado) { await aguanta(1500); if (!bien()) return; await listas; if (!bien()) return; K.repintaYa(); try { await funde($("barre"), 1, 0, 240) } catch { } if (bien()) finPanel(); return }
      mueve(e.querySelector(".c-luz"), [{ opacity: 0, translate: "0 -46%" }, { opacity: 1, translate: "0 0" }], { duration: 760, delay: 80, easing: LLEGA, fill: "backwards" }); llegaDe(l, { opacity: 0, translate: "0 -14px" }, { duration: 620, delay: 240 }); if (m) llegaDe(m, { opacity: 0, translate: "0 12px" }, { duration: 480, delay: 520 }); [[180, "franja", .9], [420, "marca", 1]].forEach(([ms, k, t]) => setTimeout(() => bien() && $("barre").classList.contains("tapa") && suena(k, .8, t), ms));
      await aguanta(m ? 1450 : 1050); if (!bien()) return; await listas; if (!bien()) return; K.repintaYa();
      const F = [...E.querySelectorAll(".c-ph")], c = E.querySelector(".c-cab .lg"), X = [c, E.querySelector(".c-cab .bts"), E.querySelector(".c-hoja"), ...E.querySelectorAll(".c-nom>*,.c-pie>*"), ...F], vuelven = () => X.forEach(x => x.style.opacity = ""); X.forEach(x => x.style.opacity = 0);
      /* el logo se va a su puesto y la pared queda libre */ if (m) seVaA(m, { opacity: 0 }, { duration: 180 }); e.style.background = "none"; seVaA(e.querySelector(".c-luz"), { opacity: 0 }, { duration: 400 }); const a = l.getBoundingClientRect(), z = c.getBoundingClientRect(), k = T.getBoundingClientRect().width / T.offsetWidth || 1, va = mueve(l, [{ transform: "none" }, { transform: `translate(${(z.left + z.width / 2 - a.left - a.width / 2) / k}px,${(z.top + z.height / 2 - a.top - a.height / 2) / k}px) scale(${z.width / a.width})` }], { duration: 700, easing: VIAJE, fill: "both" });
      F.forEach((p, j) => { p.style.opacity = ""; mueve(p.firstElementChild, [{ opacity: 0, filter: "brightness(0)" }, { opacity: 1, filter: "brightness(1.8)", offset: .55 }, { opacity: 1, filter: "brightness(1)" }], { duration: 520, delay: 120 + j * 130, fill: "backwards" }) }); escala("franja", F.length, .34, 120, 130, .8);
      /* y la hoja entra girando */ await espera(300 + F.length * 60); if (!bien()) return vuelven(); const h = E.querySelector(".c-hoja"), an = E.classList.contains("c-an"); vuelven(); c.style.opacity = 0; suena("inunda"); fxExtra.tocar("barrido", .38, "transicion"); mueve(h, [{ transform: an ? "translateX(70%) rotate(16deg)" : "translateY(62%) rotate(13deg)" }, { transform: "none" }], { duration: 720, easing: LLEGA, fill: "backwards" });
      [...E.querySelectorAll(".c-nom>*")].forEach((x, i) => llegaDe(x, { opacity: 0, translate: "60px 0" }, { duration: 520, delay: 240 + i * 60 })); subenC(E.querySelectorAll(".c-pie>*"), 340, 80, 20); llegaDe(E.querySelector(".bts"), { opacity: 0 }, { delay: 300 }); try { await va.finished } catch { } c.style.opacity = ""; l.style.opacity = 0; await espera(260); if (bien()) finPanel();
    },
    /* escogió: los demás se apagan, y la hoja sube con la persona hasta volverse la pantalla de los pasos */
    async elige(medio, sale) {
      const B = $("barre"), r = K.vuelta, bien = () => r === K.vuelta; if (B.classList.contains("ve")) return; if (calmado) { medio(); return } B.classList.add("ve"); const an = E.classList.contains("c-an"), k = $("pag").getBoundingClientRect().width / $("pag").offsetWidth || 1, a = E.querySelector(".c-ph.yo").getBoundingClientRect(), y = parseFloat(E.style.getPropertyValue("--yo")) || 0, g = E.style.getPropertyValue("--g");
      const A = seVanC([...E.querySelectorAll(".c-nom>*,.c-pie>*"), ...(an ? [] : E.querySelectorAll(".c-ph:not(.yo)"))], 0, 170); suena("inunda", .8); fxExtra.tocar("barrido", .34, "transicion"); await espera(170); if (!bien()) return A.forEach(x => x.cancel()); medio(); A.forEach(x => x.cancel());
      if (!an) { const H = $("hero"), p = H.querySelector(".c-ret"), h = H.querySelector(".c-hoja"), b = p.getBoundingClientRect(); p.style.transformOrigin = "0 0"; mueve(p, [{ transform: `translate(${(a.left - b.left) / k}px,${(a.top - b.top) / k}px) scale(${a.width / b.width})` }, { transform: "none" }], { duration: 640, easing: VIAJE }); mueve(h, [{ translate: `0 ${y}px`, rotate: g }, { translate: getComputedStyle(h).translate, rotate: getComputedStyle(h).rotate }], { duration: 640, easing: VIAJE }) }
      await espera(an ? 0 : 260); if (!bien()) return; suena("pasa"); sale?.(); await espera(320); if (bien()) finPanel();
    },
    cabeza(o, n, t) {
      const W = $("pag").clientWidth, H = $("pag").clientHeight, an = ancha(W, H), bajo = an && H < 470, N = bajo ? { R: [primer(o.n)], f: 19 } : letreroC(o.n, an ? W * .3 : W * .42, [32, 24], 26, "900 100px Portada,Impact,sans-serif");
      return `<i class="c-hoja"></i><div class="c-ret${o.foto && o.marco ? " mar" : ""}${o.foto ? "" : " sin"}" aria-hidden="true">${figC(o, D)}</div><div class="c-pc"><button id="${n < 4 ? "bk" : "rbk"}" class="c-vol" aria-label="Volver">${svgC("atras", 2.2)}</button><span class="c-lo">${logoT(D, 38, 104)}</span></div><div class="c-qu"><b style="font-size:${N.f.toFixed(1)}px">${renglones(N)}</b>${D.op.length > 1 ? '<button class="c-cam">Cambiar</button>' : ""}</div><div class="c-tx"><h2 class="c-tit">${t}</h2><span class="c-np" role="img" aria-label="Paso ${n} de 4">${[1, 2, 3, 4].map(k => `<i${k <= n ? ' class="on"' : ""}></i>`).join("")}</span></div>`;
    },
    listo() {
      const P = $("pag"), W = P.clientWidth, H = P.clientHeight, an = ancha(W, H), bajo = an && H < 470, hi = $("hi"), dn = $("done"), c3 = $("bfin"), q = s => hi.querySelector(s); hi.style.paddingTop = ""; $("hs").innerHTML = ""; $("dpx").innerHTML = ""; dn.classList.toggle("c-an", an); dn.classList.toggle("c-ba", bajo); c3.style.cssText = "";
      hi.innerHTML = `<header class="c-cab">${logoT(D, ...this.cabe(P))}</header><div class="c-gen">${gente(D, quien)}</div><i class="c-hoja"></i><div class="c-nom"><h3></h3></div>${resumenC(false, true)}`; hi._d = D; const no = q(".c-nom"), h3 = q("h3"), tq = q(".c-tq"), cab = q(".c-cab"), aw = anchoTx(W, an), N = nombre(`Ya quedó${nombreC() && ", " + nombreC()}`, an, W, H, aw - 6);
      h3.innerHTML = renglones(N); h3.style.fontSize = N.f.toFixed(1) + "px"; no.style.width = aw.toFixed(1) + "px"; if (!an && H < 620) tq.classList.add("ap"); if (!an && H < 500) tq.classList.add("mi");
      if (an) { const alto = () => [cab, no, tq, c3].reduce((a, e) => a + e.offsetHeight, 0); tq.style.width = aw.toFixed(1) + "px"; ["ap", "mi"].forEach(c => { if (alto() > H - (bajo ? 38 : 96)) tq.classList.add(c) }); const g = Math.max(3, Math.min(bajo ? 8 : 24, (H - 14 - alto()) / 3)); if (alto() + 3 * g > H - 6) cab.style.display = "none"; if (alto() + 3 * g > H - 6) tq.classList.add("nn"); if (alto() + 3 * g > H - 6) h3.style.fontSize = (N.f * .72).toFixed(1) + "px"; columna(W, H, aw, [cab, no, tq, c3], [g, g, g]) } else tq.style.bottom = c3.offsetHeight + 30 + "px";
      escena(hi, no, an ? 0 : tq.offsetHeight + c3.offsetHeight + 38, quien, W, H, an, aw, cab.offsetHeight);
    },
    /* la confirmación: cruza la cinta y todo el equipo se enciende a color, empezando por quien atiende */
    async celebra() {
      const B = $("barre"), r = K.vuelta, bien = () => r === K.vuelta; if (B.classList.contains("ve")) return; this.listo(); const muestra = () => { $("done").classList.add("up"); marcaC(); this.listo(); foco($("hi").querySelector("h3")) }; if (calmado) { muestra(); suena("listo"); return } B.classList.add("ve");
      const A = seVanC([...sueltosC($("rcab")), $("rbody"), $("c4")], 0, 200); suena("inunda"); fxExtra.tocar("barrido", .38, "transicion"); await espera(200); if (!bien()) return A.forEach(a => a.cancel()); const s = document.createElement("div"), P = $("pag"), W = P.clientWidth, H = P.clientHeight, an = ancha(W, H); s.className = "c-sel c-fin c-fo"; s.innerHTML = `<div class="c-gen">${gente(D, quien)}</div>${cinta}`; P.append(s);
      puestos(s, quien, an ? W * 1.7 : W, H, an, an ? 0 : H * .1, H - 46, 0, 1.45); const F = [...s.querySelectorAll(".c-ph")].sort((a, b) => Math.abs(a.dataset.i - quien) - Math.abs(b.dataset.i - quien)), c = s.querySelector(".c-cin"); mueve(s, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      mueve(c, [{ translate: "-112% 0" }, { translate: "0 0" }], { duration: 520, delay: 80, easing: "cubic-bezier(.2,.9,.25,1)", fill: "backwards" }); mueve(c.firstElementChild, [{ translate: "-64px 0" }, { translate: "0 0" }], { duration: 760, delay: 80, easing: LLEGA, fill: "backwards" }); setTimeout(() => bien() && fxExtra.tocar("clic", .5), 300);
      F.forEach((p, j) => setTimeout(() => { if (!bien()) return; p.classList.add("luz"); suena("franja", .5, 1 + j * .12); mueve(p.firstElementChild, [{ filter: "brightness(1.9)" }, { filter: "brightness(1)" }], { duration: 520, easing: "ease-out" }) }, 430 + j * 130)); setTimeout(() => { if (bien()) { suena("listo"); fxExtra.tocar("listo", .42, "exito", .085) } }, 460 + F.length * 130);
      await aguanta(2150); A.forEach(a => a.cancel()); if (!bien()) return s.remove(); muestra(); const h = $("hi"); s.style.zIndex = 13; seVaA(s, { opacity: 0 }, { duration: 260 }).onfinish = () => s.remove(); suena("pasa"); mueve(h.querySelector(".c-hoja"), [{ transform: an ? "translateX(60%)" : "translateY(50%)" }, { transform: "none" }], { duration: 620, easing: LLEGA, fill: "backwards" });
      subenC([...h.querySelectorAll(".c-nom>*"), h.querySelector(".c-tq"), $("bfin")], 180, 90, 34); await espera(420); if (bien()) finPanel();
    }
  };
}

/* ============================== Visita ==============================
   Uno llega a la puerta del negocio, le dan pase y entra. Adentro el equipo atiende detrás del mostrador; el que uno toca se arrima, con su placa, la tarjetita de su primer campo
   y el timbre. Cada paso es una cosa del local puesta en ese mostrador: el rótulo de precios, la agenda y el tiquete, que al final se sella.
   El local se dibujó en 3D para Citaly (img/v-*.webp), claro y sin color: la tablilla, el mostrador y el mosaico toman el del negocio con una máscara. La gente, el logo y los textos
   van encima, cada uno en su lugar de ese espacio: por eso aquí están las cámaras con que se dibujó, y «punto» dice en qué lugar de la imagen cae algo que está a X metros del centro, Y del piso y Z hacia adentro. */
{
  const CAM = { c: { k: "c", W: 400, H: 820, y: 1.5, z: -.2, L: .61, U: -.171 }, g: { k: "g", W: 1280, H: 800, y: 1.5, z: -.7, L: .5, U: -.1 } }, BAR = { c: [400, 258.5, 79, 113], g: [1280, 235.6, 75, 106] };      // el mostrador de cerca: ancho, alto, dónde termina el sobre y dónde empieza el frente
  const punto = (C, X, Y, Z) => { const e = C.H / 2 / C.L, m = e / (C.z - Z); return { x: C.W / 2 + X * m, y: C.H / 2 - (Y - C.y) * m + C.U * e, m } }, px = v => v.toFixed(1) + "px", caja = (l, t, w, h) => `left:${px(l)};top:${px(t)};width:${px(w)};height:${px(h)}`;
  const ancha = R => R.clientWidth >= 560 && R.clientWidth / (R.clientHeight || 1) > .64, deLado = (W, H) => W >= 720 && W > H * 1.05 || H < 440 && W > 560, hondo = (c, k, f = "#ffffff") => { let m = c, i = 0; while (contraste(m, f) < k && i++ < 30) m = mezcla(m, "#0d0a08", .08); return m };
  const encuadra = (R, C) => { const W = R.clientWidth, H = R.clientHeight, k = Math.max(W / C.W, H / C.H); return { k, x: (W - C.W * k) / 2, y: C.k === "g" ? Math.max((H - C.H * k) * .5, 8 - 118 * k) : (H - C.H * k) * .45 } }, ponMundo = (e, C, R) => { const v = encuadra(R, C); e.style.cssText = `width:${C.W}px;height:${C.H}px;transform:translate(${v.x.toFixed(2)}px,${v.y.toFixed(2)}px) scale(${v.k.toFixed(4)})`; e._v = v };
  const lugares = (n, g) => { const L = n < 5 ? [[0], [-.36, .36], [-.6, 0, .6], [-.77, -.255, .255, .77]][n - 1] : Array.from({ length: n }, (_, i) => -.84 + 1.68 * i / (n - 1)); return L.map(x => x * (g ? 1.32 : 1)) }, clase = o => o.foto ? o.marco ? " mar" : "" : " sin", tinte = (k, c) => `<i class="v-tin ${k}" style="--ma:url(${BASE}img/v-${k}-${c}.webp)"></i>`;
  const LET = "400 100px Barniz,Georgia,serif", pinta1 = (t, an, topes, bien) => letreroC(t, an, topes, bien, LET, false), renglon = N => N.R.map(r => `<span>${esc(r)}</span>`).join("");
  const TIMBRE = `<svg class="v-tim" viewBox="0 0 48 40" fill="none" aria-hidden="true"><path d="M24 11V6" stroke="#7a4f12" stroke-width="3.200" stroke-linecap="round"/><circle cx="24" cy="5" r="3.400" fill="#ffe9ae" stroke="#7a4f12" stroke-width="1.300"/><path d="M6 29.500a18 18 0 0 1 36 0z" fill="#f2c04f" stroke="#7a4f12" stroke-width="1.700"/><path d="M11.800 25.500a13 13 0 0 1 7.600-10.600" stroke="#fff7dc" stroke-width="2.700" stroke-linecap="round"/><rect x="3" y="30.500" width="42" height="5.800" rx="2.900" fill="#3b2a15"/></svg>`;
  const barra = (k, x = "") => `<div class="v-bar${x}" aria-hidden="true"><i class="v-bi">${tinte("frente", k)}</i></div>`, logoV = (al = 40, an = 130) => logoT(D, al, an);
  /* quien tiene el campo más cercano */
  const primero = (D, V) => V.map((o, i) => [campo(D, o), i]).filter(x => x[0]).sort((a, b) => a[0].d - b[0].d || (a[0].h < b[0].h ? -1 : a[0].h > b[0].h ? 1 : 0))[0];
  /* desde cuánto son los servicios de esa persona. Si el negocio no muestra precios, no se dice */
  const desdeV = (D, o) => { if (D.muestra || P.showPrices === false) return ""; const L = P.services.filter(s => C.proCan(o.p, [s])), m = Math.min(...L.map(s => +s.p).filter(x => x > 0)); return Number.isFinite(m) ? (L.length > 1 ? "Servicios desde " : "Desde ") + crc(m) : "" };
  const conFocoV = (E, f) => { const a = E.id === "pick" && R()?.activeElement, iba = a && E.contains(a) && a.closest(".v-fi,.v-ves"); f(); if (iba && !a.isConnected) (E.querySelector(".v-fi .c-bot:not([disabled])") || E.querySelector(".v-vu"))?.focus({ preventScroll: true }) };
  const cuandoV = () => { const n = Math.round((pd(S.day) - pd(hoyS())) / 864e5); return n < 1 ? "hoy" : n < 7 ? "el " + DN[pd(S.day).getDay()] : "el " + diaLargo(S.day).split(" ").slice(1).join(" ") };
  /* el atajo del piso: quién tiene campo primero o, si nadie tiene, el WhatsApp del negocio */
  const priV = (D, V) => {
    if (V.length < 2) return ""; const c = primero(D, V); return c ? `<button class="v-pri" data-i="${c[1]}"><span><small>Primer campo libre</small><b>${cuandoC(c[0])} ${corta(c[0].h)}, con ${esc(con(cortoC(V[c[1]].n, 150, 16)))}</b></span>${TIMBRE}</button>`
      : !D.muestra && estadoC(D, V[0]).nada ? `<a class="v-pri" target="_blank" rel="noopener" href="${esc(waUrl(P.wa, "Hola " + P.name + ", quiero agendar una cita"))}"><span><small>No hay campos en estos días</small><b>Escríbanos por WhatsApp</b></span></a>` : "";
  };
  /* el equipo detrás del mostrador: el sobre los tapa de la cintura para abajo */
  function equipo(C, D, V, g) {
    const n = V.length, X = lugares(n, g), b = punto(C, 0, 1.056, -4.34).y; return `<div class="v-eq" style="height:${px(b)}">${V.map((o, i) => {
      const at = n > 4 && i % 2, corte = o.foto && !o.marco, p = punto(C, X[i], corte ? 1.965 + [0, .03, -.02, .015][i % 4] + (at ? .1 : 0) : 1.68 + (at ? .1 : 0), at ? -4.8 : -4.3), h = (corte ? n > 4 ? 1.16 : 1.28 : .6) * p.m, w = h * .8;
      return `<button class="v-pe${clase(o)}" data-i="${i}" style="${caja(p.x - w / 2, p.y, w, h)};z-index:${at ? 1 : i % 2 ? 3 : 2};--h:${px(h)};--to:${px(n > 1 ? Math.min(w, (X[1] - X[0]) * p.m) : w)}" aria-label="${esc(o.n)}, ${dato(D, o)}">${figC(o, D)}</button>` }).join("")}</div>`;
  }
  const rotulo = (D, x, y, al, an) => `<div class="v-ro" style="left:${px(x)};top:${px(y)}">${logoT(D, al, an)}</div>`;
  /* todo lo que se ve de la sala con una cámara */
  function sala(C, D, g) {
    const V = vista(D), a = punto(C, 0, 2.86, -6.15), c = punto(C, 0, 2.02 + (V.length > 4 ? .06 : 0), -4.3), al = c.y - a.y, t = punto(C, 0, .94, -3.72), u = punto(C, 0, .12, -3.72), pl = punto(C, 0, 1.05, -3.94), X = lugares(V.length, g), paso = V.length > 1 ? (X[1] - X[0]) * pl.m : 200, tam = g ? 14.5 : 13;
    let s = `<img src="${BASE}img/v-sala-${C.k}.webp" alt="">${D.pal === "tinta" ? "" : tinte("pared", C.k)}${tinte("mueble", C.k)}${tinte("piso", C.k)}${rotulo(D, C.W / 2, (a.y + c.y) / 2, al * .84, (g ? 2.9 : 2.1) * a.m)}${equipo(C, D, V, g)}`;
    if (V.length < 5) { const tope = Math.min(170, paso - 5), cabe = tope - (g ? 24 : 19), N = V.map(o => cortoC(o.n, cabe, tam)), f = Math.max(8, Math.min(tam, ...N.map(n => { lienzo.font = `700 ${tam}px Onest,sans-serif`; return tam * cabe / lienzo.measureText(n).width })));
      s += V.map((o, i) => `<span class="v-pl" data-i="${i}" aria-hidden="true" style="left:${px(C.W / 2 + X[i] * pl.m)};top:${px(pl.y)};max-width:${px(tope)};font-size:${px(f)}">${esc(N[i])}</span>`).join("") }
    const an = Math.min(C.W - 40, 2.9 * t.m), N = pinta1(D.pregunta, an, g ? [46, 40] : [30, 28], g ? 38 : 24); return s + `<div class="v-pr" style="top:${px(t.y)};height:${px(u.y - t.y)};width:${px(an)}"><h1 data-ed="pre" style="font-size:${px(N.f)}">${renglon(N)}</h1>${D.lema ? `<p class="c-lem" data-ed="lem">${esc(D.lema)}</p>` : ""}</div>`;
  }
  /* dónde va la persona de cerca: recortada, se arrima al mostrador; con fondo propio o sin foto, es un retrato con marco puesto encima. «b» es dónde empieza el mostrador */
  const sitioV = (y, b, cx, arriba, tope) => { if (/ (mar|sin)/.test(y.className)) { const h = Math.min(b + 4 - arriba, tope * .68), w = h * .8; return caja(cx - w / 2, b + 14 - h, w, h) + `;--h:${px(h)}` } const h = Math.min((b - arriba) * 1.19, tope); return caja(cx - h * .4, b - h * .84, h * .8, h) };
  const recibo = (D, o, x) => `<div class="v-rc"><div><div class="v-rl">${logoT(D, x.al || 30, x.an || 120)}<span class="v-se">Apartada</span></div><strong>${esc(x.h)} <i>${x.ap}</i></strong><p>${x.f}</p><div class="v-rd"><b>${esc(x.s)}<small>con ${esc(con(o.n))}</small></b><b>${x.p}${x.d ? `<small>${x.d}</small>` : ""}</b></div></div></div>`, de = n => ("de " + con(n)).replace(/^de el /, "del ");
  CINE.visita = {
    titulos: ["", "", ""],
    get quieto() { return E._ver === "cerca" ? ".v-fi button,.v-fi a,.c-cab button" : "*" },
    numero: n => `<b class="v-n">${n}</b>`,
    colores(D) {
      const bn = D.pal === "tinta", [a, b] = tonosC(D), mo = bn ? "#34302c" : pinturaC(b), ton = mezcla(mo, "#ffffff", .25), t = bn ? "#1f1a17" : mezcla(a, "#17110d", .6), l = "#fffdf6";
      return { p: bn ? "#e9e3d9" : mezcla("#ebe5da", ton, .14), t, l, pa: bn ? "#ffffff" : mezcla("#ffffff", ton, .22), ro: bn ? "#1b1815" : hondo(mezcla(mo, a, .3), 7), mo, pi: bn ? "#5b5550" : mezcla(mo, "#ffffff", .1), ac: mo, on: "#ffffff", cr: "#fff5dc", la: "#f5c95f", se: bn ? "#a52f27" : mo, gr: hondo(mezcla(t, "#ffffff", .3), 5.6, l), cla: "#fffdf6", osc: t };
    },
    pinta(E, D, m) {
      const V = vista(D), i0 = V[E._i] ? E._i : estrella(D); if (D.logo && logoDe(D) === undefined) miraLogo(D.logo).then(() => rehazT(E, D, m)); E._ver = V.length === 1 || E._ver === "cerca" && E._d && E._m === m ? "cerca" : "local"; E._d = D; E._m = m; E._i = i0; E._g = null;
      E.innerHTML = `<div class="v-mu"></div><div class="v-ce"><i class="v-de"></i><div class="v-ves"></div><div class="v-yo"></div>${barra("c", " bc")}${barra("g", " bg")}</div><header class="c-cab">${otrosC(D)}<button class="v-vu" ${V.length === 1 ? "hidden" : ""} aria-label="${V.length > 1 ? "Ver a todos" : "Volver al local"}">${svgC("atras", 2.2)}<span>${V.length > 1 ? "Todos" : "Volver"}</span></button><span class="c-lo">${logoT(D, 38, 128)}</span>${btsC}</header><div class="v-fi"></div>${priV(D, V)}`;
      listasC(E, D, m, ["400 40px Barniz"]); E._cl = claveC(D); this.llena(E, i0); this.marca(E);
    },
    llena(E, i) { conFocoV(E, () => this.llena1(E, i)) },
    llena1(E, i) {
      const D = E._d, V = vista(D), o = V[i], n = V.length; E._i = i; const y = E.querySelector(".v-yo"); y.className = "v-yo" + clase(o); y.innerHTML = figC(o, D);
      E.querySelector(".v-ves").innerHTML = (n < 2 ? [] : n < 3 ? [["de", (i + 1) % n]] : [["iz", (i - 1 + n) % n], ["de", (i + 1) % n]]).map(([k, j]) => `<button class="v-ve ${k}${clase(V[j])}" data-i="${j}" aria-label="${esc(V[j].n)}, ${dato(D, V[j])}">${figC(V[j], D)}</button>`).join(""); this.pie(E, D, o); this.acomoda(E);
    },
    pie(E, D, o) { conFocoV(E, () => this.pie1(E, D, o)) },
    pie1(E, D, o) {
      const q = estadoC(D, o), k = q.k; E.querySelector(".v-fi").innerHTML = `<div class="v-nm" data-ed="yo"><h2></h2><p>${esc(o.x)}</p></div>${k ? `<div class="v-tar"><small>Primer campo</small><b>${cuandoC(k)} ${corta(k.h)}</b></div>` : ""}<p class="v-des">${desdeV(D, o)}</p>${q.nada ? waC(D, false) : `<button class="c-bot"${k ? "" : " disabled"}><span>${k ? "Pedir cita con " + esc(con(cortoC(o.n, 176, 17))) : esc(q.t)}</span>${k ? TIMBRE : ""}</button>`}`;
    },
    marca(E) { const c = E._ver === "cerca", q = s => E.querySelector(s), I = (s, v) => { const e = q(s); if (e) e.inert = v }; E.classList.toggle("v-c", c); I(".v-mu", c); I(".v-pri", c); I(".otros", c); I(".v-fi", !c); I(".v-ves", !c); I(".v-vu", !c) },
    acomoda(E) {
      const W = E.clientWidth, H = E.clientHeight, D = E._d; if (!W || !H || !D) return; E._h = H; E._w = W; const q = s => E.querySelector(s), g = ancha(E), an = deLado(W, H), bajo = an && H < 395, k = g ? "g" : "c", M = q(".v-mu"), en = E.id === "pick" ? $("tel").dataset.en || "pick" : "pick", lado = an && en !== "pick" && en !== "done", o = vista(D)[E._i];
      if (en !== "pick" && E._ver !== "cerca") { E._ver = "cerca"; this.marca(E) } for (const [c, v] of [["c-an", an], ["c-la", lado], ["c-ba", bajo], ["v-g", g], ["v-ot", en !== "pick"]]) E.classList.toggle(c, v); if (E._g !== g) { E._g = g; M.innerHTML = sala(CAM[k], D, g) } ponMundo(M, CAM[k], E);
      /* el mostrador de cerca: su tamaño lo usan también los pasos y el final */
      const [bw, bi, su, fa] = BAR[k], sb = parseFloat(getComputedStyle(q(".v-ce")).paddingBottom) || 0, z = Math.max(W / bw, g ? bajo ? .62 : .87 : .8), bh = Math.min(bi * z, fa * z + sb + (bajo ? 59 : an ? 112 : H < 600 ? 84 : 101)), b = H - bh, R = E.id === "pick" ? $("pag") : E; for (const [n, v] of [["bh", bh], ["bw", bw * z], ["bi", bi * z], ["su", su * z], ["fa", fa * z]]) R.style.setProperty("--" + n, px(v)); R.classList.toggle("v-anc", g);
      /* la pregunta va en el frente del mostrador; el primer campo, en el piso, o en el mismo frente si es ancho */
      const pr = q(".v-pr"), pri = q(".v-pri"), v = M._v, y0 = parseFloat(pr.style.top); pr._h ||= parseFloat(pr.style.height); pr._w ||= parseFloat(pr.style.width); const h1 = pr.firstElementChild, aw = Math.min(pr._w, W / v.k - 30), Np = pinta1(D.pregunta, aw, g ? [46, 40] : [30, 28], g ? 38 : 24); pr.style.width = px(aw); h1.style.fontSize = px(Np.f); h1.innerHTML = renglon(Np); let hp = pr._h; E.classList.remove("v-sl"); if (pri) { pri.style.cssText = ""; const ph = pri.offsetHeight; if (an) { const y = Math.min(v.y + (y0 + pr._h) * v.k - ph - 14 * Math.min(1, v.k), H - ph - 10); pri.style.top = px(y); pri.style.bottom = "auto"; hp = (y - 8 - v.y) / v.k - y0 } else hp = Math.min(hp, (pri.offsetTop - 8 - v.y) / v.k - y0) } else hp = Math.min(hp, (H - 12 - v.y) / v.k - y0);
      pr.style.height = px(Math.max(0, hp)); const cabe = () => hp >= [...pr.children].reduce((s, x) => s + (x.offsetHeight && x.offsetHeight + 8), -4); h1.style.zoom = ""; if (!cabe()) E.classList.add("v-sl"); if (!cabe()) h1.style.zoom = Math.max(.55, hp / (h1.offsetHeight + 6)).toFixed(3); pr.style.visibility = hp < 20 ? "hidden" : "";
      /* encima del mostrador: la placa con el nombre y la tarjetita; en el frente, el botón */
      const cab = q(".c-cab"), arriba = bajo ? 12 : an ? H * .07 : cab.offsetHeight + (H < 540 ? 0 : 8), cx = lado ? W * .25 : an ? W * .32 : W / 2, y = q(".v-yo"); y.style.cssText = sitioV(y, b + su * z * .3, cx, arriba, an ? W * .62 : W * 1.36);
      const yw = parseFloat(y.style.width), yh = parseFloat(y.style.height), yt = parseFloat(y.style.top); E.querySelectorAll(".v-ve").forEach(e => { const m = / (mar|sin)/.test(e.className), h = yh * (m ? .62 : .8), w = h * .8, s = e.classList.contains("iz") ? -1 : 1, x = an ? cx + s * yh * .47 : W / 2 + s * W * .39; const A = [an ? cx + s * yh * .3 : W / 2 + s * W * .22, an ? x + s * w * .44 : W / 2 + s * W * .5].sort((p, q) => p - q); e._a = A; /* se toca solo en lo que se le ve, a un lado de quien está al frente */ e.style.cssText = caja(x - w / 2, m ? b - h : Math.max(yt + yh * .055, b - h * .9), w, h) + `;--h:${px(h)};--ti:${px(A[0] - x + w / 2)};--ta:${px(A[1] - A[0])}` });
      const nm = q(".v-nm"), ta = q(".v-tar"), des = q(".v-des"), bo = q(".c-bot"), ix = an ? W * .55 : 16, iw = an ? Math.min(W * .4, 470) : W - 32; if (!nm) return; des.hidden = !des.textContent || bajo || H < 540; const tw = ta ? ta.offsetWidth : 0, nw = an ? Math.min(yw * .8, 380) : W - 32 - (tw ? tw + 12 : 0), N = pinta1(o.n, nw - 34, bajo ? [30, 21] : an ? [46, 32] : [36, 25, 20], bajo ? 22 : 25);
      q(".v-nm h2").innerHTML = renglon(N); q(".v-nm h2").style.fontSize = px(N.f); nm.style.maxWidth = px(nw); const base = b + su * z - (bajo ? 5 : 9) * Math.max(1, z * .8); nm.style.left = px(an ? cx - nm.offsetWidth / 2 : 16); nm.style.top = px(base - nm.offsetHeight); if (ta) { ta.style.left = px(an ? ix + 6 : W - 18 - tw); ta.style.top = px(base - ta.offsetHeight - (an ? 2 : 6)) }
      bo.style.left = px(ix); bo.style.width = px(iw); const y1 = b + fa * z; if (!des.hidden) { des.style.left = px(ix + 2); des.style.top = px(y1 + 3) } bo.style.top = px(bajo ? H - sb - bo.offsetHeight - 8 : des.hidden ? y1 + (H - sb - y1 - bo.offsetHeight) / 2 : y1 + 29); if (E.id === "pick" && !E._ti) { E._ti = 1; setTimeout(() => this.tibia(), 500) }
    },
    pon(i, suave) { if (E._ver === "cerca" && suave && !calmado) return this.otra(i); this.cerca(i, suave) },
    mira(i) { if (V.length === 1) i = 0; if (i < 0) { E._ver = "local"; this.marca(E) } else { this.llena(E, i); E._ver = "cerca"; this.marca(E) } },
    acerca(i) {                                              // cuánto hay que agrandar el local para que la figura chica caiga justo en la grande
      const p = E.querySelector(`.v-pe[data-i="${i}"]`), y = E.querySelector(".v-yo"), k = E.getBoundingClientRect().width / E.offsetWidth || 1, q = E.getBoundingClientRect(), a = p.getBoundingClientRect(), v = E.querySelector(".v-mu")._v, A = { x: (a.left - q.left) / k, y: (a.top - q.top) / k, w: a.width / k, h: a.height / k }, B = { x: y.offsetLeft, y: y.offsetTop, w: y.offsetWidth, h: y.offsetHeight }, s = B.h / A.h, L = E.querySelector(".v-mu .v-eq").getBoundingClientRect(), tapado = Math.max(0, Math.min(60, (1 - ((L.bottom - q.top) / k - A.y) / A.h) * 100));
      return { p, y, detras: `inset(0 0 ${tapado.toFixed(1)}% 0)`, chica: `translate(${A.x + A.w / 2 - B.x - B.w / 2}px,${A.y - B.y}px) scale(${1 / s})`, mundo: `translate(${B.x + B.w / 2 - (A.x + A.w / 2 - v.x) * s}px,${B.y - (A.y - v.y) * s}px) scale(${v.k * s})`, quieto: E.querySelector(".v-mu").style.transform };
    },
    /* lo que se pone en el mostrador: la placa se asienta, la tarjetita cae de lado y sube el botón */
    sirve(d = 0) { const q = s => E.querySelector(s); llegaDe(q(".v-nm"), { opacity: 0, translate: "0 26px" }, { duration: 440, delay: d }); if (q(".v-tar")) mueve(q(".v-tar"), [{ opacity: 0, translate: "14px -34px", rotate: "14deg" }, { opacity: 1, offset: .5 }, { translate: "0 0", rotate: "3deg" }], { duration: 460, delay: d + 110, easing: "cubic-bezier(.3,1.5,.5,1)", fill: "backwards" }); subenC([q(".v-des"), q(".c-bot")], d + 130, 60, 22) },
    cerca(i, suave) {
      this.llena(E, i); E._ver = "cerca"; this.marca(E); if (!suave || calmado) { if (suave) mueve(E.querySelector(".v-ce"), [{ opacity: 0 }, { opacity: 1 }], { duration: 240 }); return }
      const t = this.acerca(i), q = s => E.querySelector(s), o = { duration: 760, easing: "cubic-bezier(.5,0,.12,1)" }; suena("inunda", .6); fxExtra.tocar("barrido", .3, "transicion");
      mueve(q(".v-mu"), [{ transform: t.quieto }, { transform: t.mundo }], o); mueve(t.p, [{ opacity: 0 }, { opacity: 0 }], o); mueve(t.y, [{ transform: t.chica }, { transform: "none" }], o); mueve(t.y.firstElementChild, [{ clipPath: t.detras }, { clipPath: t.detras, offset: .42 }, { clipPath: "inset(0 0 0 0)", offset: .7 }, { clipPath: "inset(0 0 0 0)" }], { duration: 760 }); mueve(q(".v-de"), [{ opacity: 0 }, { opacity: 0, offset: .28 }, { opacity: 1, offset: .82 }, { opacity: 1 }], { duration: 760 });
      E.querySelectorAll(".v-bar").forEach(e => llegaDe(e, { translate: "0 100%" }, { duration: 520, delay: 120, easing: "cubic-bezier(.2,.9,.25,1)" })); E.querySelectorAll(".v-ve").forEach(e => llegaDe(e, { opacity: 0, translate: `${e.classList.contains("iz") ? -40 : 40}px 0` }, { duration: 460, delay: 430 })); subenC([q(".v-vu"), q(".c-cab .c-lo")], 420, 60, -10); this.sirve(520); setTimeout(() => E._ver === "cerca" && suena("marca", .4, 1.2), 690);
    },
    otra(i) {
      const n = V.length, d = (i - E._i + n) % n <= n / 2 ? 1 : -1, q = s => E.querySelector(s), y = q(".v-yo"), f = y.cloneNode(true), v = q(".v-ves"), g = v.cloneNode(true), nm = q(".v-nm").cloneNode(true); f.classList.add("va"); g.classList.add("va"); this.llena(E, i); this.marca(E); y.after(f); v.after(g); const W = E.clientWidth * .62, fin = (e, k, o) => seVaA(e, k, o).onfinish = () => e.remove();
      fin(f, { opacity: 0, transform: `translateX(${-W * d}px) scale(.86)` }, { duration: 340 }); fin(g, { opacity: 0 }, { duration: 180 }); llegaDe(q(".v-yo"), { opacity: 0, transform: `translateX(${W * d * .7}px) scale(.8)` }, { duration: 560, delay: 40 }); E.querySelectorAll(".v-ves:not(.va) .v-ve").forEach(e => llegaDe(e, { opacity: 0 }, { duration: 420, delay: 200 }));
      /* la placa se da vuelta */ nm.classList.add("va"); nm.removeAttribute("data-ed"); q(".v-nm").after(nm); fin(nm, { transform: "perspective(500px) rotateX(90deg)" }, { duration: 150 }); mueve(q(".v-nm"), [{ transform: "perspective(500px) rotateX(-90deg)" }, { transform: "none" }], { duration: 280, delay: 150, easing: "cubic-bezier(.2,1.4,.4,1)", fill: "backwards" }); if (q(".v-tar")) mueve(q(".v-tar"), [{ opacity: 0, translate: "0 -22px", rotate: "12deg" }, { opacity: 1, translate: "0 0", rotate: "3deg" }], { duration: 360, delay: 190, easing: "cubic-bezier(.3,1.5,.5,1)", fill: "backwards" });
    },
    alLocal() {
      if (E._ver !== "cerca") return; suena("pasa", .7); fxExtra.tocar("roce", .36, "transicion"); if (calmado) { E._ver = "local"; this.marca(E); mueve(E.querySelector(".v-mu"), [{ opacity: 0 }, { opacity: 1 }], { duration: 240 }); return }
      const t = this.acerca(E._i), q = s => E.querySelector(s), o = { duration: 640, easing: "cubic-bezier(.4,0,.1,1)" }, f = "forwards"; E._ver = "local"; this.marca(E); E.classList.add("v-yendo"); const ya = () => E.classList.remove("v-yendo"); mueve(t.y, [{ transform: "none" }, { transform: t.chica }], o); mueve(t.y.firstElementChild, [{ clipPath: "inset(0 0 0 0)" }, { clipPath: t.detras }], { duration: 260, delay: 90, easing: "ease-out", fill: f }); mueve(t.p, [{ opacity: 0 }, { opacity: 0 }], o); mueve(q(".v-mu"), [{ transform: t.mundo }, { transform: t.quieto }], o); mueve(q(".v-de"), [{ opacity: 1 }, { opacity: 0, offset: .6 }, { opacity: 0 }], { duration: 640 });
      E.querySelectorAll(".v-bar").forEach(e => mueve(e, [{ translate: "0 0" }, { translate: "0 100%" }], { duration: 340, easing: "ease-in", fill: f })); E.querySelectorAll(".v-ve,.v-vu,.c-cab .c-lo").forEach(e => mueve(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: f })); mueve(q(".v-fi"), [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 60px", offset: .36 }, { opacity: 0, translate: "0 60px" }], { duration: 640, easing: "ease-in" }).finished.then(ya, ya).then(() => E.querySelectorAll(".v-bar,.v-ve,.v-vu,.c-cab .c-lo").forEach(e => e.getAnimations().forEach(a => a.cancel()))); if (q(".v-pri")) llegaDe(q(".v-pri"), { opacity: 0, translate: "0 30px" }, { duration: 420, delay: 420 });
    },
    /* cambió la agenda: se actualizan la tarjetita, el botón y el atajo del piso, sin volver a dibujar el local. Si nada cambió no se toca, para no cortar lo que se está moviendo */
    boton() { const o = V[quien]; if (!o || !cambioC()) return; this.pie(E, D, o); E.querySelector(".v-pri")?.remove(); E.insertAdjacentHTML("beforeend", priV(D, V)); this.marca(E); this.acomoda(E) },
    toca(e) { const b = e.target.closest("[data-i]"); if (b) { suena("tap"); const i = +b.dataset.i; if (E._ver === "cerca" && i === quien) return; if (i === quien) { suenaPersona(V[i], 1.3); fxExtra.tocar("foto", .64, "retrato", .045); return this.cerca(i, true) } return escoge(i) } if (e.target.closest(".v-vu")) return this.alLocal(); if (e.target.closest("button.c-bot:not([disabled])")) aServicio(false) },
    /* entra el otro grupo del equipo */
    grupo() { E.querySelectorAll(".v-mu .v-pe").forEach((e, i) => llegaDe(e, { opacity: 0, translate: "0 22px" }, { duration: 460, delay: 40 + i * 60 })); E.querySelectorAll(".v-mu .v-pl").forEach((e, i) => llegaDe(e, { opacity: 0 }, { duration: 360, delay: 160 + i * 60 })) },
    llega() { if (E._ver !== "cerca") { E._ver = "cerca"; this.marca(E) } if (!E.classList.contains("c-an")) llegaDe(E.querySelector(".v-yo"), { translate: "0 34%" }, { duration: 560, easing: "cubic-bezier(.2,1.05,.3,1)" }); E.querySelectorAll(".v-ve").forEach(e => llegaDe(e, { opacity: 0 }, { duration: 380, delay: 220 })); this.sirve(130) },
    /* la entrada: la puerta del negocio, con su toldo y el logo en el vidrio. Por el hueco se ve el local de verdad, que está debajo */
    tapa() {
      quitaPanel(); if (E._d) this.acomoda(E); const B = $("barre"), T = $("pag"), W = T.clientWidth, H = T.clientHeight, an = W > H * 1.05, e = document.createElement("div"), su = H * (an ? .1 : .085), dh = Math.min(H * (an ? .72 : .7), 640), dw = Math.min(dh * (an ? .56 : .52), W * .68), x = (W - dw) / 2, y = H - su - dh, L = logoDe(D), gw = dw * .72, gh = dh * .6, lema = gh < 200 ? "" : (D.lema || "").trim(), aw = an ? W * 1.1 : W * .98, ah = Math.min(y * 1.02, H * .2), at = Math.max(H * .02, y - ah * .72);
      const vi = an ? [[W * .045, x - W * .045 - dw * .22], [x + dw * 1.22, W - x - dw * 1.22 - W * .045]].filter(v => v[1] > 90).map(([l, w]) => `<i class="v-vit" style="${caja(l, y + dh * .1, w, dh * .62)}"></i>`).join("") : "";
      e.className = "c-tapa v-fu"; e.innerHTML = `<div class="v-ca2"><i class="v-mur" style="clip-path:polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${px(x)} ${px(y)},${px(x)} ${px(y + dh)},${px(x + dw)} ${px(y + dh)},${px(x + dw)} ${px(y)},${px(x)} ${px(y)})"><i class="v-zo" style="top:${px(y + dh * .78)};bottom:${px(su)}"></i><i class="v-ac" style="height:${px(su)}"></i></i>${vi}<i class="v-mco" style="${caja(x - 11, y - 11, dw + 22, dh + 11)}"></i>
<div class="v-pta" style="${caja(x, y, dw, dh)};--dw:${px(dw)}"><div class="v-ho"><div class="v-vid" style="${caja((dw - gw) / 2, dh * .075, gw, gh)}"><div class="v-lv">${logoT(D, Math.min(gh * .4, L ? gw * .9 / L.r : 200), gw * .84)}${lema ? `<p class="c-lem">${esc(lema)}</p>` : ""}</div></div><i class="v-tab" style="${caja((dw - gw) / 2, dh * .735, gw, dh * .19)}"></i><i class="v-per" style="top:${px(dh * .7)}"></i><div class="v-col" style="top:${px(dh * .075 + gh * .72)}"><i></i><span>Pase adelante</span></div></div></div>
<div class="v-tol" style="${caja((W - aw) / 2, at, aw, ah)}"><i class="v-te"></i><i class="v-fl"></i></div></div>`; B.append(e); B.classList.add("ve", "tapa"); e._p = { x, y, dw, dh, W, H };
      /* lo del vidrio va entre el toldo y el cordón del letrerito. Si no cabe, se quita la frase; si ni así, se achica el nombre */
      const lv = e.querySelector(".v-lv"), t0 = Math.max(at + ah * 1.02, y + dh * .075), piso = y + dh * .075 + gh * .72 - 14, alto = () => [...lv.children].reduce((a, c) => a + c.offsetHeight, 0) + (lv.children.length - 1) * 11; lv.style.cssText = `padding-top:0;margin-top:${px(t0 - y - dh * .075)};height:${px(piso - t0)}`; if (alto() > piso - t0 - 6) lv.querySelector(".c-lem")?.remove(); for (let f = .36; alto() > piso - t0 - 6 && f > .16; f -= .04) lv.innerHTML = logoT(D, gh * f, gw * .84);
      return e;
    },
    async abre() {
      const r = K.nueva(), bien = () => r === K.vuelta; E._ver = V.length === 1 ? "cerca" : "local"; this.marca(E); const e = this.tapa(), q = s => e.querySelector(s), { x, y, dw, dh, W, H } = e._p, M = q(".v-ca2"), ox = x + dw / 2, oy = y + dh * .5, z = Math.max(W / dw, H / dh) * 1.2, listas = Promise.race([K.FOTOS, espera(4200)]); suena("sube"); fxExtra.tocar("paso", .39);
      if (calmado) { await aguanta(1500); if (!bien()) return; await listas; if (!bien()) return; K.repintaYa(); try { await funde($("barre"), 1, 0, 260) } catch { } if (bien()) finPanel(); return }
      /* por el hueco se ve el local, achicado a la medida de la puerta. Si las fotos llegan mientras tanto, se vuelve a armar y a achicar */
      let L, X = [], fijo, chico; const vuelven = () => { fijo?.cancel(); fijo = null; X.forEach(a => a.style.opacity = "") };
      const pone = () => { vuelven(); L = E.querySelector(".v-mu"); const v = L._v, C = CAM[E._g ? "g" : "c"], s0 = 1.06 * Math.max(dw / (C.W * v.k), dh / (C.H * v.k)); chico = `translate(${ox - C.W * v.k * s0 / 2}px,${y + dh - C.H * v.k * s0}px) scale(${v.k * s0})`; fijo = mueve(L, [{ transform: chico }, { transform: chico }], { duration: 60, fill: "forwards" }); X = [...E.querySelectorAll(".v-pri,.c-cab .bts,.otros")]; X.forEach(a => a.style.opacity = 0) }; pone();
      mueve(q(".v-tol"), [{ transform: "scaleY(.16)" }, { transform: "scaleY(1.04)", offset: .75 }, { transform: "none" }], { duration: 620, delay: 180, easing: "cubic-bezier(.3,0,.3,1)", fill: "backwards" }); setTimeout(() => bien() && $("barre").classList.contains("tapa") && suena("abanico", .5), 260); llegaDe(q(".v-lv"), { opacity: 0, translate: "0 10px" }, { duration: 520, delay: 480 });
      mueve(q(".v-col"), [{ opacity: 0, transform: "translate(-50%,0) rotate(-16deg)" }, { opacity: 1, transform: "translate(-50%,0) rotate(9deg)", offset: .3 }, { transform: "translate(-50%,0) rotate(-5deg)", offset: .55 }, { transform: "translate(-50%,0) rotate(2deg)", offset: .8 }, { transform: "translate(-50%,0)" }], { duration: 1100, delay: 900, easing: "ease-in-out", fill: "backwards" }); setTimeout(() => bien() && $("barre").classList.contains("tapa") && suena("marca", .6), 1000);
      await aguanta(2350); if (!bien()) return vuelven(); await listas; if (!bien()) return vuelven(); if (K.pendiente) { K.repintaYa(); pone() }
      await Promise.race([Promise.all([...L.querySelectorAll("img")].slice(0, 9).map(i => i.decode().catch(() => { }))), espera(900)]); if (!bien()) return vuelven();
      /* se abre la puerta y uno entra: la fachada, que está más cerca, crece más rápido que el local */
      suena("listo", .5); fxExtra.tocar("barrido", .36, "transicion");
      e.classList.add("ab"); mueve(q(".v-ho"), [{ transform: "rotateY(0deg)" }, { transform: "rotateY(84deg)" }], { duration: 760, easing: "cubic-bezier(.45,0,.2,1)", fill: "both" }); await espera(330); if (!bien()) return vuelven();
      const o = { duration: 1150, easing: "cubic-bezier(.5,.02,.18,1)", fill: "both" }, va = mueve(M, [{ transformOrigin: `${ox}px ${oy}px`, transform: "none" }, { transformOrigin: `${ox}px ${oy}px`, transform: `scale(${z})` }], o); mueve(L, [{ transform: chico }, { transform: L.style.transform }], { ...o, fill: "none" }); fijo.cancel(); mueve(e, [{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0, offset: .8 }, { opacity: 0 }], { duration: 1150, fill: "both" });
      E.querySelectorAll(".v-pl").forEach((a, i) => llegaDe(a, { opacity: 0, transform: "translate(-50%,-60%)" }, { duration: 420, delay: 820 + i * 70 })); subenC(E.querySelector(".v-pr").children, 720, 80, 14); escala("franja", Math.min(5, V.length + 1), .24, 840, 60); await espera(900); vuelven(); if (!bien()) return; X.forEach(a => a.matches(".v-pri") ? llegaDe(a, { opacity: 0, translate: "0 40px" }, { duration: 520, easing: "cubic-bezier(.2,1.2,.4,1)" }) : llegaDe(a, { opacity: 0 }, { duration: 300 }));
      try { await va.finished } catch { } if (bien()) { finPanel(); if (V.length === 1) this.mira(0); E._ti = 1; setTimeout(() => this.tibia(), 700) }
    },
    /* la primera vez que se pinta lo de cerca, el celular se atora un momento: se le adelanta casi invisible, mientras nada se mueve */
    tibia() { if (calmado || E._ver === "cerca" || $("barre").classList.contains("ve")) return; E.classList.add("v-tibio"); setTimeout(() => E.classList.remove("v-tibio"), 420) },
    /* escogió: la persona se hace a un lado, sin salir del mostrador, y encima cae el rótulo de precios */
    async elige(medio, sale) {
      const B = $("barre"), r = K.vuelta, bien = () => r === K.vuelta; if (B.classList.contains("ve")) return; if (calmado) return medio(); B.classList.add("ve"); const an = E.classList.contains("c-an"), y = E.querySelector(".v-yo"), k = $("pag").getBoundingClientRect().width / $("pag").offsetWidth || 1, a = y.getBoundingClientRect(), ti = E.querySelector(".c-bot .v-tim"); suena("listo", .45); if (ti) mueve(ti, [{ rotate: "0deg" }, { rotate: "-14deg" }, { rotate: "11deg" }, { rotate: "-5deg" }, { rotate: "0deg" }], { duration: 260 });
      const A = seVanC([...E.querySelectorAll(an ? ".v-tar,.v-des,.c-bot,.v-ve,.c-cab" : ".v-nm,.v-tar,.v-des,.c-bot,.v-ve,.c-cab")], 0, 190); await espera(200); if (!bien()) return A.forEach(x => x.cancel()); medio(); A.forEach(x => x.cancel()); suena("inunda", .6); fxExtra.tocar("barrido", .34, "transicion"); const h = $("hero"), c = h.querySelector(".v-as"), t = c.getBoundingClientRect(), y1 = y.getBoundingClientRect();
      if (t.width) { const g = c.cloneNode(true), q = $("pag").getBoundingClientRect(); g.classList.add("va"); g.style.cssText = `position:absolute;flex:none;max-height:none;margin:0;left:${px((a.left - q.left) / k)};top:${px((a.top - q.top) / k)};width:${px(a.width / k)};height:${px(a.height / k)}`; c.before(g); mueve(g, [{ opacity: 1 }, { opacity: 1, offset: .68 }, { opacity: 0 }], { duration: 520, fill: "forwards" }).onfinish = () => g.remove(); mueve(c, [{ opacity: 0, translate: "0 78%" }, { opacity: 1, offset: .02 }, { opacity: 1, translate: "0 -3%", offset: .78 }, { translate: "0 0" }], { duration: 430, delay: 560, easing: "cubic-bezier(.3,0,.2,1)", fill: "backwards" }) }
      else if (an) [y, E.querySelector(".v-nm")].forEach(e => mueve(e, [{ translate: `${(a.left + a.width / 2 - y1.left - y1.width / 2) / k}px 0` }, { translate: "0 0" }], { duration: 560, easing: "cubic-bezier(.45,0,.15,1)" })); subenC([h.querySelector(".c-pc")], 260, 70, 12); const bb = $("body").getBoundingClientRect(), cx = bb.left + bb.width / 2, cy = bb.top + bb.height / 2, alto = (bb.bottom - $("pag").getBoundingClientRect().top) / k + 24;
      [$("body"), h.querySelector(".c-tit"), h.querySelector(".v-pn")].forEach(e => { const r = e.getBoundingClientRect(), transformOrigin = `${(cx - r.left) / k}px ${(cy - r.top) / k}px`; mueve(e, [{ transformOrigin, translate: `0 ${-alto}px`, rotate: "-4deg" }, { transformOrigin, translate: "0 0", rotate: "0deg", offset: .62, easing: "ease-out" }, { transformOrigin, translate: "0 -7px", rotate: ".5deg", offset: .8, easing: "ease-in" }, { transformOrigin, translate: "0 0", rotate: "0deg" }], { duration: 760, delay: 60, easing: "cubic-bezier(.35,0,.75,1)", fill: "backwards" }) }); setTimeout(() => bien() && suena("marca", .8, .8), 560); subenC([$("suma"), $("c2")], 420, 60, 24); await espera(800); if (bien()) finPanel();
    },
    cabeza: (o, n) => `${barra("c", " bc")}${barra("g", " bg")}${n > 3 ? '<i class="v-imp" aria-hidden="true"></i>' : ""}<div class="c-pc"><button id="${n < 4 ? "bk" : "rbk"}" class="c-vol" aria-label="Volver">${svgC("atras", 2.1)}</button><span class="c-lo">${logoV(32, 116)}</span></div><span class="v-as${clase(o)}">${figC(o, D)}</span><h2 class="c-tit">${n < 3 ? "Servicios y precios" : n < 4 ? "Agenda " + esc(de(cortoC(o.n, 128, 18))) : "Su tiquete"}</h2>${D.op.length === 1 ? `<span class="v-pn">${esc(cortoC(o.n, 84, 14))}</span>` : `<button class="c-cam v-pn" aria-label="${esc(o.n)}. Cambiar de persona">${esc(cortoC(o.n, 84, 14))}${svgC("x", 2.6)}</button>`}`,
    /* el tiquete que sale de la maquinita. Lo que se toca se cambia */
    resumen() {
      const o = V[quien], L = lines(), z = dondeC();
      return `<div class="v-tk"><strong${TOCA("hora")}>${corta(S.t)} <i>${apmC(S.t)}</i></strong><p${TOCA("hora")}>${may(diaLargo(S.day))}</p><div class="v-ls">${L.map(l => `<div${TOCA("serv")}><span>${esc(l.n)}</span>${L.length > 1 ? `<b>${l.p > 0 ? crc(l.p) : "por cotizar"}</b>` : ""}</div>`).join("")}</div><div class="v-ls">${filaC("Con", esc(o.n), "quien")}${filaC("Dura", durTxt(durReal()))}${z.f ? filaC("Incluye traslado", crc(z.f)) : ""}${z.t ? filaC("Dónde", esc(z.t)) : ""}</div><div class="v-to"><span>Total</span><b>${precioC()}</b></div></div>`;
    },
    datosFin: () => ({ h: corta(S.t), ap: apmC(S.t), f: may(diaLargo(S.day)), s: serviciosC(true), p: precioC(), d: durTxt(durReal()) }),
    /* el tiquete sale de la maquinita en tres tirones, ya escrito */
    imprime() {
      mueve($("rbody"), [[0, 0], [.27, .36], [.38, .36], [.62, .72], [.73, .72], [1, 1]].map(([o, v]) => ({ offset: o, translate: `0 ${(v - 1) * 100}%`, clipPath: `inset(${(1 - v) * 100}% -20px -20px)` })), { duration: 720, delay: 110, easing: "linear", fill: "backwards" }); subenC([$("c4")], 420, 0, 26);
    },
    listo() {
      const o = V[quien], P = $("pag"), W = P.clientWidth, H = P.clientHeight, an = deLado(W, H), bajo = an && H < 395, hi = $("hi"), Q = $("done"); hi.style.paddingTop = ""; $("hs").innerHTML = ""; $("dpx").innerHTML = ""; Q.classList.toggle("c-an", an); Q.classList.toggle("c-ba", bajo); Q.classList.toggle("v-g", ancha(P));
      const aw = an ? Math.min(W * .42, 500) : W - 36, N = pinta1(`Nos vemos ${cuandoV()}${nombreC() && ", " + nombreC()}`, aw, bajo ? [26, 23] : an ? [46, 42] : H < 580 ? [27, 25] : [34, 33], bajo ? 22 : an ? 36 : 28); hi.innerHTML = `<i class="v-de"></i><div class="v-yo${clase(o)}">${figC(o, D)}</div>${barra("c", " bc")}${barra("g", " bg")}<header class="c-cab"><span class="c-lo">${logoV(36, 128)}</span></header><h3 style="font-size:${px(N.f)}">${renglon(N)}</h3>${recibo(D, o, this.datosFin())}`;
      const q = s => hi.querySelector(s), rc = q(".v-rc"), h3 = q("h3"), bh = parseFloat(P.style.getPropertyValue("--bh")), su = parseFloat(P.style.getPropertyValue("--su")), b = H - bh, y = q(".v-yo"), F = $("bfin"), pb = F.offsetHeight + (parseFloat(getComputedStyle(F).bottom) || 16); rc.style.width = px(an ? Math.min(aw, 430) : Math.min(W - 44, 340)); if (H < 580 || bajo) rc.classList.add("ch");
      if (an) { const x = W * .53, hh = h3.offsetHeight, rh = rc.offsetHeight, g = bajo ? 6 : 18, base = Math.min(b + su * .7, H - pb - (bajo ? 9 : 18)), y0 = Math.max(bajo ? 6 : 20, base - rh - g - hh); h3.style.cssText += `;left:${px(x)};top:${px(y0)};width:${px(aw)}`; const ry = Math.max(y0 + hh + g, base - rh), sobra = H - pb - (bajo ? 7 : 14) - ry; rc.style.left = px(x); rc.style.top = px(ry); if (rh > sobra) { rc.style.transformOrigin = "0 0"; rc.style.scale = (sobra / rh).toFixed(3) } $("bfin").style.cssText = `left:${px(x)};width:${px(rc.offsetWidth)}`; y.style.cssText = sitioV(y, b + su * .3, W * .28, bajo ? 12 : H * .07, W * .62) }
      else { const mini = H < 540; q(".c-cab").hidden = mini; const ch = mini ? 8 : q(".c-cab").offsetHeight, rh = rc.offsetHeight, ry = H - pb - 8 - rh; h3.style.cssText += `;left:18px;top:${px(ch + (H < 580 ? 0 : 6))};width:${px(aw)}`; rc.style.left = px((W - rc.offsetWidth) / 2); rc.style.top = px(ry); $("bfin").style.cssText = ""; const a = ch + h3.offsetHeight + (H < 580 ? 2 : 16), m = / (mar|sin)/.test(y.className); y.style.cssText = m ? sitioV(y, Math.max(ry + 6, a + 90), W / 2, a + 8, W * 1.3) : sitioV(y, Math.max(b, a + 150), W / 2, a, Math.max(W * .9, (ry - a) * 2.1)) }
    },
    /* la confirmación: cae el sello, suena el timbre y el tiquete pasa al mostrador, con la persona atrás */
    async celebra() {
      const B = $("barre"), r = K.vuelta, bien = () => r === K.vuelta; if (B.classList.contains("ve")) return; this.listo(); const muestra = () => { $("done").classList.add("up"); marcaC(); this.listo(); foco($("hi").querySelector("h3")) }; if (calmado) { muestra(); suena("listo"); return } B.classList.add("ve");
      /* si confirma cuando el tiquete todavía va saliendo, primero termina de salir: con las dos animaciones encima, Chrome deja el papel sin pintar */
      const sale = $("rbody").getAnimations(); if (sale.length) { await Promise.race([Promise.allSettled(sale.map(x => x.finished)), espera(900)]); if (!bien()) return }
      const t = $("frase").querySelector(".v-tk"), s = document.createElement("span"), P = $("pag"), k = P.getBoundingClientRect().width / P.offsetWidth || 1, R0 = P.getBoundingClientRect(), a = $("rbody").getBoundingClientRect(); s.className = "c-sel v-gol"; s.innerHTML = '<b class="v-se">Apartada</b>'; s.style.cssText = `left:${px((a.left - R0.left + a.width / 2) / k)};top:${px((a.top - R0.top + Math.min(a.height * .46, 170 * k)) / k)}`; P.append(s); suena("pasa", .6);
      const A = seVanC([$("sdatos"), $("c4")], 0, 220); mueve(s.firstChild, [{ transform: "rotate(-24deg) scale(3)", opacity: 0 }, { transform: "rotate(-11deg) scale(.94)", opacity: 1, offset: .6 }, { transform: "rotate(-11deg)", opacity: 1 }], { duration: 380, delay: 170, easing: "ease-in", fill: "both" }); mueve($("rbody"), [{ translate: "0 0" }, { translate: "0 5px", offset: .3 }, { translate: "0 0" }], { duration: 260, delay: 400 }); setTimeout(() => { if (bien()) { suena("marca", 1.2, .7); fxExtra.tocar("clic", .6) } }, 390); setTimeout(() => { if (bien()) { suena("listo"); fxExtra.tocar("listo", .42, "exito", .085) } }, 720);
      await aguanta(1250); const limpia = () => { A.forEach(x => x.cancel()); s.remove() }; if (!bien()) return limpia(); suena("inunda", .6); muestra(); limpia(); const h = $("hi"), q = x => h.querySelector(x), rc = q(".v-rc"), b = rc.getBoundingClientRect(); if (a.width && b.width) mueve(rc, [{ transformOrigin: "50% 0", transform: `translate(${(a.left + a.width / 2 - b.left - b.width / 2) / k}px,${(a.top - b.top) / k}px) rotate(0deg) scale(${a.width / b.width})` }, { transformOrigin: "50% 0", transform: "none" }], { duration: 620, easing: VIAJE });
      const y = q(".v-yo"), y0 = E.classList.contains("c-an") ? E.querySelector(".v-yo").getBoundingClientRect() : null, w = y.getBoundingClientRect(); mueve(y, y0 ? [{ translate: `${(y0.left + y0.width / 2 - w.left - w.width / 2) / k}px 0` }, { translate: "0 0" }] : [{ opacity: 0, translate: "74% 0", scale: ".8" }, { opacity: 1, offset: .22 }, { translate: "0 0", scale: "1" }], { duration: 640, easing: "cubic-bezier(.3,.1,.15,1)" }); subenC([...h.querySelectorAll("h3 span"), $("bfin")], 330, 90, 18); await espera(720); if (bien()) finPanel();
    }
  };
}


/* ============================== Carta ==============================
   La reserva es una invitación. La persona sale de un sobre abierto y el resto del equipo son estampillas; lo que se va escogiendo se escribe en una oración, como en una carta,
   y tocando una palabra se cambia. El repaso es la carta ya escrita, y el nombre del cliente es la firma. Al confirmar, la carta entra en el sobre y el negocio le pone su lacre. */
{
  const LE = "400 100px Espejo,Georgia,serif", TRAZA = "cubic-bezier(.4,0,.2,1)", ancha = (W, H) => W >= 720 && W > H * 1.05 || H < 440 && W > 560;
  const legible = (c, f, k) => { let m = c, i = 0; while (contraste(m, f) < k && i++ < 30) m = mezcla(m, "#0d0a08", .08); return m }, renglonesK = (t, an, topes, bien) => letreroC(t, an, topes, bien, LE, false);
  /* el logo del negocio o, si no tiene, su nombre */
  const logoK = (D, alto, an) => { if (logoDe(D)) return logoT(D, alto, an); const N = renglonesK(D.nombre, an, [alto * .78, alto * .52], alto * .5); return `<span class="lg k-tx" style="font-size:${N.f.toFixed(1)}px">${N.R.map(r => `<b>${esc(r)}</b>`).join("")}</span>` };
  const clase = o => `${o.foto && o.marco ? " mar" : ""}${o.foto ? "" : " sin"}`, cara = (o, D) => o.foto ? foto(o, D) : `<b>${esc(inicial(o.n))}</b>`;
  const sello = (o, D) => `<span class="k-es${clase(o)}"><span>${cara(o, D)}</span></span>`;
  /* el lacre: una gota de orilla dispareja */
  const GOTA = (() => { const r = [44, 47, 43, 46, 48, 42, 45, 47, 43, 46, 44, 48, 42, 46, 45, 47, 43, 46], n = r.length, P = r.map((x, i) => [50 + x * Math.cos(i / n * 6.2832), 50 + x * Math.sin(i / n * 6.2832)]), m = i => { const a = P[i % n], b = P[(i + 1) % n]; return `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}` }; return `M${m(n - 1)}` + P.map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m(i)}`).join("") + "Z" })();
  const lacre = t => `<span class="k-la" aria-hidden="true"><svg viewBox="0 0 100 100" fill="none"><path class="go" d="${GOTA}"/><circle class="hu" cx="50" cy="50" r="31"/><path class="br" d="M17 40A35 35 0 0 1 48 14"/></svg><b>${esc(t)}</b></span>`;
  const letra = n => inicial(n.trim().split(/\s+/).find(p => !/^(barber\S*|sal[oó]n|u[ñn]as|nails?|spa|tat\S*|estudio|studio|cl[ií]nica|consultorio|centro|la|el|los|las|de|del|y|dra?\.?|licda?\.?)$/i.test(p)) || n);
  /* la vuelta de lapicero alrededor de lo escogido */
  const vueltaDe = (w, h) => { const e = Math.min(w * .16, h * .85), x = v => v.toFixed(1), y = v => (v * h).toFixed(1); return `M${x(e * .32)} ${y(.17)}C${x(-e * .16)} ${y(.36)} ${x(-e * .1)} ${y(.93)} ${x(e)} ${y(.97)}C${x(w * .36)} ${y(1.05)} ${x(w * .7)} ${y(.99)} ${x(w - e)} ${y(.95)}C${x(w + e * .22)} ${y(.88)} ${x(w + e * .16)} ${y(.12)} ${x(w - e * .9)} ${y(.045)}C${x(w * .66)} ${y(-.04)} ${x(w * .3)} ${y(.0)} ${x(e * .5)} ${y(.09)}` };
  let mudo = true, yaEsta = [];
  const traza = p => { if (p && !calmado) mueve(p, [{ strokeDasharray: "1 2", strokeDashoffset: 1.001 }, { strokeDasharray: "1 2", strokeDashoffset: 0 }], { duration: 460, easing: TRAZA }) };
  function vueltas() { const L = []; R().querySelectorAll("#svs .sv:not(.otro),#hrs button").forEach(b => { const on = b.classList.contains("on"), s = b.querySelector(".k-tr"), k = b.dataset.t ? S.day + b.dataset.t : "s" + b.dataset.i; if (!on) return s?.remove(); L.push(k); if (s) return; const w = b.offsetWidth, h = b.offsetHeight; if (!w) return; b.insertAdjacentHTML("beforeend", `<svg class="k-tr" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" fill="none" aria-hidden="true"><path pathLength="1" vector-effect="non-scaling-stroke" d="${vueltaDe(w, h)}"/></svg>`); if (!mudo && !yaEsta.includes(k)) traza(b.querySelector(".k-tr path")) }); yaEsta = L }
  /* la oración: lo que falta es una raya en blanco */
  const parte = (k, t, va) => t ? `<u data-p="${k}"${va && (va !== "quien" || D.op.length > 1) ? ` data-va="${va}" role="button" tabindex="0" title="Cambiar"` : ""}>${esc(t)}</u>` : `<i class="k-hu" data-p="${k}" role="img" aria-label="${{ serv: "servicio", dia: "día", hora: "hora" }[k]} sin escoger"></i>`;
  const queSon = () => { const L = lines(); return L.length > 2 ? L.length + " servicios" : L.map(l => min1(l.n)).join(" y ") }, fechaK = f => f.split(" ").slice(0, 2).join(" ");
  const oracion = () => { const p = parte("quien", con(V[quien].n), "quien"); return pasoC < 2 ? `Quiero ${parte("serv", queSon())} con ${p}.` : `Quiero ${parte("serv", queSon(), "serv")} con ${p} el ${parte("dia", S.day && fechaK(diaLargo(S.day)))} a ${S.t ? parte("hora", las(corta(S.t))) : "las " + parte("hora", "")}.` };
  const va = e => { const b = e.target.closest("[data-va]"); if (!b || e.type === "keydown" && !["Enter", " "].includes(e.key)) return; e.preventDefault(); suena("pasa", .7); b.dataset.va === "quien" ? vuelveC() : aPasoC(1) };
  /* el frente del sobre: remite el negocio, la estampilla es quien atiende y va matasellado */
  const frente = (D, o, x) => `<div class="k-ov"><div class="k-re2"><span class="k-rem">${logoK(D, 34, x.an || 130)}</span><span class="k-re">${sello(o, D)}<i></i></span></div><em class="k-ap">Cita apartada</em><strong>${esc(x.h)} <i>${x.ap}</i></strong><p>${x.f}</p><div class="k-pi"><b>${esc(x.s)}<small>con ${esc(con(o.n))}</small></b><b>${x.p}${x.d ? `<small>${x.d}</small>` : ""}</b></div></div>`;
  const pon4 = (e, m) => { for (const k in m) e.style.setProperty("--" + k, m[k].toFixed(1) + "px") };
  /* el sobre según el campo que haya: ancho, alto del frente, alto de la solapa y alto de la persona */
  const medidas = (x0, y0, zw, zh, an, bajo) => { const ew = Math.min(zw * (an ? .84 : .95), zh * (bajo ? 1.2 : an ? .92 : 1), 620), fh = ew * (an ? .4 : .42), sh = Math.min(ew * .5, (zh - fh) * .86), ey = y0 + zh - fh; return { ex: x0 + (zw - ew) / 2, ey, ew, fh, sh, ph: Math.min(ey + fh * .62 - y0, ew * 1.16) } };
  const columna = (W, H, L, G, x, aw) => { const A = L.map(e => e.offsetHeight); let y = Math.max(8, (H - A.reduce((a, b) => a + b, 0) - G.reduce((a, b) => a + b, 0)) / 2); L.forEach((e, k) => { e.style.left = x.toFixed(1) + "px"; e.style.width = aw.toFixed(1) + "px"; e.style.top = y.toFixed(1) + "px"; y += A[k] + (G[k] || 0) }) };
  CINE.carta = {
    vueltas, quieto: ".c-pie,.bts", titulos: ["", "", ""], numero: n => `<b class="k-n">${n}</b>`,
    colores(D) {
      const bn = D.pal === "tinta", [a, b] = tonosC(D), ton = luz(b) > .7 ? mezcla(b, a, .4) : b, ac = legible(bn ? "#a2322b" : mezcla(ton, a, .22), "#ffffff", 5.4), t = bn ? "#211a16" : mezcla(a, "#17110d", .62), ho = bn ? "#fffaf1" : mezcla("#fffbf4", ton, .025);
      return { p: bn ? "#eadfcd" : mezcla("#ece2d2", ton, .13), t, l: ho, ho, ac, on: "#ffffff", sb: bn ? "#f7eddc" : mezcla("#f8efe0", ton, .07), li: ac, la: mezcla(ac, "#000000", .34), gr: legible(mezcla(t, "#ffffff", .3), bn ? "#eadfcd" : mezcla("#ece2d2", ton, .13), 5), ra: mezcla(ho, t, .2), ti: mezcla(ho, ac, .2) };
    },
    pinta(E, D, m) {
      const V = vista(D), i0 = V[E._i] ? E._i : estrella(D); if (D.logo && logoDe(D) === undefined) miraLogo(D.logo).then(() => rehazT(E, D, m)); E._d = D; E._m = m;
      E.innerHTML = `<header class="c-cab"><span class="c-lo">${logoK(D, 42, ancha(E.clientWidth, E.clientHeight) ? Math.min(180, E.clientWidth * .345 - 92) : 180)}</span>${btsC}</header><div class="k-sc"><i class="k-at"></i><i class="k-so"><i></i></i><div class="k-pe"></div><div class="k-fr"><i class="k-bo"></i><div class="k-no" data-ed="yo"><small>Para</small><h2></h2><p></p></div><span class="k-ma"></span></div></div>
<div class="c-pie"><h1 data-ed="pre">${esc(D.pregunta)}</h1><p class="c-lem" data-ed="lem">${esc(D.lema || "")}</p>${V.length > 1 ? `<div class="k-eq${V.length > 4 ? " mu" : ""}" role="group" aria-label="${esc(D.pregunta)}">${V.map((o, i) => `<button class="k-e" data-i="${i}" aria-label="${esc(o.n)}, ${dato(D, o)}">${sello(o, D)}${V.length > 4 ? "" : `<small>${esc(primer(o.n))}</small>`}</button>`).join("")}</div>` : ""}${otrosC(D)}<button class="c-bot"></button>${waC(D)}</div>`;
      listasC(E, D, m, ["400 40px Espejo"]); E._cl = claveC(D); this.llena(E, i0);
    },
    llena(E, i) {
      const D = E._d, o = vista(D)[i]; E._i = i; E.querySelectorAll(".k-e").forEach(b => { const on = +b.dataset.i === i; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on) });
      E.querySelector(".k-pe").innerHTML = `<div class="k-fi${clase(o)}">${cara(o, D)}</div>`; E.querySelector(".k-no p").textContent = o.x; this.pie(E, D, o); this.acomoda(E);
    },
    pie(E, D, o) {
      const q = estadoC(D, o), k = q.k, b = E.querySelector("button.c-bot"), m = E.querySelector(".k-ma"); b.disabled = !k; ponWaC(E, q); m.hidden = !k; if (k) m.innerHTML = `<small>Primer campo</small><b>${cuandoC(k)}</b><b>${corta(k.h)}</b>`;
      b.innerHTML = k ? `<span>Pedir cita con ${esc(con(o.n))}</span>` : `<span>${esc(q.t)}${q.s ? `<small>${q.s}</small>` : ""}</span>`;
    },
    acomoda(E) {
      const W = E.clientWidth, H = E.clientHeight, D = E._d, o = D && vista(D)[E._i]; if (!W || !H || !o) return; E._h = H; E._w = W; const q = s => E.querySelector(s), an = ancha(W, H), bajo = an && H < 470, en = E.id === "pick" ? $("tel").dataset.en || "pick" : "pick", cab = q(".c-cab"), pie = q(".c-pie");
      E.classList.toggle("c-an", an); E.classList.toggle("c-ba", bajo); E.classList.toggle("c-la", an && en !== "pick" && en !== "done"); E.classList.remove("k-sl"); if (!an) cab.style.cssText = pie.style.cssText = "";
      const eq = q(".k-eq"); eq?.classList.remove("sn", "s1"); const caben = () => ![...eq.querySelectorAll("small")].some(s => s.scrollWidth > s.clientWidth + 1); E.classList.remove("c-mi"); if (an) { const x = W * .6, aw = W * .4 - Math.max(20, W * .055); pie.style.width = aw + "px"; if (cab.offsetHeight + pie.offsetHeight + 30 > H - 30) E.classList.add("k-sl"); if (bajo && cab.offsetHeight + pie.offsetHeight + 20 > H) E.classList.add("c-mi"); columna(W, H, [cab, pie], [bajo ? 6 : 26], x, aw) }
      if (eq && !caben()) { eq.classList.add("s1"); if (!caben()) eq.classList.add("sn") }
      const m = an ? medidas(W * .02, bajo ? 12 : H * .06, W * .55, bajo ? H - 26 : H * .87, true, bajo) : medidas(10, cab.offsetHeight + 4, W - 20, H - cab.offsetHeight - pie.offsetHeight - 18, false); pon4(E, m);
      /* el nombre va escrito en el sobre, al lado del matasellos */
      const mi = !an && m.fh < 104; E.classList.toggle("k-mi", mi); const ma = q(".k-ma"), aw = m.ew - (ma.hidden ? 36 : m.ew * .06 + ma.offsetWidth + 26), alto = m.fh * .8 - (mi ? 14 : bajo ? 22 : 42), T = [Math.min(alto, an || W > 600 ? 72 : 50), Math.min(alto / 2.05, 44), Math.min(alto / 3.05, 32)], N = renglonesK(o.n, aw, T, Math.min(34, m.fh * .2)); q(".k-no h2").innerHTML = N.R.map(r => `<span>${esc(r)}</span>`).join(""); q(".k-no").classList.toggle("k-ti", /[ÁÉÍÓÚÜÑ]/.test(N.R[0])); /* la tilde de una mayúscula sube hasta «Para» */ q(".k-no h2").style.fontSize = N.f.toFixed(1) + "px"; q(".k-no").style.width = aw.toFixed(1) + "px"; if (/^paso/.test(en)) vueltas();
    },
    /* la de antes vuelve a entrar en el sobre y sale la nueva; el nombre se escribe y el matasellos vuelve a caer */
    pon(i, suave) {
      if (!suave || calmado) return this.llena(E, i); E.querySelectorAll(".va").forEach(x => x.remove()); const q = s => E.querySelector(s), P = q(".k-pe"), v = P.firstElementChild, no = q(".k-no"), f = no.cloneNode(true); this.llena(E, i); f.removeAttribute("data-ed"); f.classList.add("va"); no.after(f); seVaA(f, { opacity: 0 }, { duration: 170 }).onfinish = () => f.remove();
      v.classList.add("va"); P.prepend(v); seVaA(v, { translate: "0 96%" }, { duration: 300, easing: "cubic-bezier(.5,0,.85,.5)" }).onfinish = () => v.remove(); llegaDe(P.lastElementChild, { translate: "0 96%" }, { duration: 760, delay: 210, easing: "cubic-bezier(.2,1.05,.3,1)" });
      const escribe = (e, d, ms) => mueve(e, [{ clipPath: "inset(-25% 100% -25% 0)" }, { clipPath: "inset(-25% -6% -25% 0)" }], { duration: ms, delay: d, easing: "cubic-bezier(.45,0,.4,1)", fill: "backwards" }); escribe(no.querySelector("h2"), 260, 520); escribe(no.querySelector("p"), 520, 360); estampa(q(".k-ma"), 620);
    },
    boton() { const o = V[quien]; if (!o) return; const va = cambioC(); this.pie(E, D, o); if (va) this.acomoda(E) },
    toca(e) { const b = e.target.closest(".k-e"); if (b) { suena("tap"); return escoge(+b.dataset.i) } if (e.target.closest("button.c-bot:not([disabled])")) aServicio(false) },
    llega() { subenC(E.querySelectorAll(".c-pie>*"), 60, 45, 16); llegaDe(E.querySelector(".k-fi"), { translate: "0 60%" }, { duration: 700, delay: 60, easing: "cubic-bezier(.2,1.05,.3,1)" }) },
    /* la entrada: llega el sobre cerrado con el lacre del negocio; se abre y sale la persona */
    tapa() {
      quitaPanel(); if (E._d) this.acomoda(E); const B = $("barre"), T = $("pag"), W = T.clientWidth, H = T.clientHeight, L = logoDe(D), z = Math.max(1, Math.min(1.5, H / 660, W / 420)), e = document.createElement("div"), lema = (D.lema || "").trim(), ew = Math.min(W * .74, 440, H * .62), fh = ew * .6, y = H * .52, m = { ex: (W - ew) / 2, ey: y, ew, fh, sh: ew * .34, ph: 0 };
      e.className = "c-tapa k-en"; e.innerHTML = `<div class="k-lo" style="bottom:${(H - y + (H < 470 ? 14 : 34)).toFixed(0)}px">${L ? logoT(D, Math.min(H * .26, z * Math.max(58, Math.min(136, Math.sqrt(24000 / L.r)))), Math.min(W * .7, 280 * z)) : logoK(D, Math.min(H * .28, 92 * z), W * .8)}${lema ? `<p class="c-lem">${esc(lema)}</p>` : ""}</div><div class="k-sc"><div class="k-fr"><i class="k-bo li"></i></div><i class="k-ta"></i>${lacre(letra(D.nombre))}</div>`; pon4(e, m); e._m = m; B.append(e); B.classList.add("ve", "tapa"); return e;
    },
    async abre() {
      const r = K.nueva(), bien = () => r === K.vuelta, e = this.tapa(), q = s => e.querySelector(s), l = q(".lg"), m = q(".c-lem"), T = $("pag"), listas = Promise.race([K.FOTOS, espera(4200)]); suena("sube"); fxExtra.tocar("paso", .39);
      if (calmado) { await aguanta(1500); if (!bien()) return; await listas; if (!bien()) return; K.repintaYa(); try { await funde($("barre"), 1, 0, 240) } catch { } if (bien()) finPanel(); return }
      llegaDe(l, { opacity: 0, translate: "0 -14px" }, { duration: 620, delay: 120 }); if (m) llegaDe(m, { opacity: 0 }, { duration: 520, delay: 420 }); llegaDe(q(".k-sc"), { translate: "0 110%", rotate: "-7deg" }, { duration: 820, delay: 60, easing: "cubic-bezier(.2,1,.3,1)" }); estampa(q(".k-la"), 780); setTimeout(() => bien() && $("barre").classList.contains("tapa") && (suena("marca", 1, .8), fxExtra.tocar("clic", .5)), 930);
      await aguanta(m ? 1950 : 1700); if (!bien()) return; await listas; if (!bien()) return; K.repintaYa();
      const G = E.querySelector(".k-sc"), X = [E.querySelector(".c-cab .lg"), E.querySelector(".c-cab .bts"), G, ...E.querySelectorAll(".c-pie>*,.k-no>*,.k-ma")], vuelven = () => X.forEach(x => x.style.opacity = ""); X.forEach(x => x.style.opacity = 0);
      /* salta el lacre y la solapa se levanta */ if (m) seVaA(m, { opacity: 0 }, { duration: 200 }); mueve(q(".k-la"), [{ scale: 1, opacity: 1 }, { scale: 1.18, opacity: 1, offset: .35 }, { scale: .3, opacity: 0 }], { duration: 260, fill: "both" }); suena("franja", .8); mueve(q(".k-ta"), [{ transform: "scaleY(1)" }, { transform: "scaleY(0)" }], { duration: 210, delay: 170, easing: "ease-in", fill: "both" }); await espera(385); if (!bien()) return vuelven();
      /* desde aquí es el sobre de la página, que se va para su puesto */ e.style.background = "none"; q(".k-sc").style.opacity = 0; G.style.opacity = ""; const a = e._m, g = k => parseFloat(E.style.getPropertyValue("--" + k)), s = a.ew / g("ew"), viaja = mueve(G, [{ transformOrigin: "0 100%", transform: `translate(${a.ex - g("ex")}px,${a.ey + a.fh - g("ey") - g("fh")}px) scale(${s})` }, { transformOrigin: "0 100%", transform: "none" }], { duration: 820, easing: VIAJE }); suena("abanico", .6); fxExtra.tocar("barrido", .34, "transicion");
      mueve(E.querySelector(".k-so"), [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: 420, easing: "cubic-bezier(.2,.9,.3,1)" }); llegaDe(E.querySelector(".k-fi"), { translate: "0 98%" }, { duration: 980, delay: 240, easing: "cubic-bezier(.2,1.05,.3,1)" });
      const k = T.getBoundingClientRect().width / T.offsetWidth || 1, c = X[0], x = l.getBoundingClientRect(), y = c.getBoundingClientRect(); mueve(l, [{ transform: "none" }, { transform: `translate(${(y.left + y.width / 2 - x.left - x.width / 2) / k}px,${(y.top + y.height / 2 - x.top - x.height / 2) / k}px) scale(${y.width / x.width})` }], { duration: 760, easing: VIAJE, fill: "both" });
      await espera(520); if (!bien()) return vuelven(); vuelven(); c.style.opacity = 0; llegaDe(E.querySelector(".bts"), { opacity: 0 }, { delay: 200 }); subenC(E.querySelectorAll(".c-pie>*"), 80, 90, 22); [...E.querySelectorAll(".k-no>*")].forEach((n, i) => mueve(n, [{ clipPath: "inset(-25% 100% -25% 0)" }, { clipPath: "inset(-25% -6% -25% 0)" }], { duration: 460, delay: 120 + i * 130, easing: "cubic-bezier(.45,0,.4,1)", fill: "backwards" })); estampa(E.querySelector(".k-ma"), 560); setTimeout(() => bien() && suena("marca", .5, 1.1), 680); escala("franja", 4, .22, 120, 80);
      try { await viaja.finished } catch { } c.style.opacity = ""; l.style.opacity = 0; await espera(240); if (bien()) finPanel();
    },
    /* escogió: la persona entra en el sobre y sale la carta, que es donde se escribe lo demás */
    async elige(medio, sale) {
      const B = $("barre"), r = K.vuelta, bien = () => r === K.vuelta; if (B.classList.contains("ve")) return; mudo = true; if (calmado) { medio(); mudo = false; return } B.classList.add("ve"); const an = E.classList.contains("c-an"), H = $("book"), A = seVanC([...E.querySelectorAll(".c-pie>*"), ...(an ? [E.querySelector(".c-cab")] : [])], 0, 170);
      if (!an) A.push(mueve(E.querySelector(".k-fi"), [{ translate: "0 0" }, { translate: "0 96%" }], { duration: 330, easing: "cubic-bezier(.5,0,.85,.5)", fill: "both" })); suena("inunda", .7); fxExtra.tocar("barrido", .34, "transicion"); await espera(an ? 170 : 290); if (!bien()) return A.forEach(x => x.cancel());
      const y = parseFloat(E.style.getPropertyValue("--ey")) || 0; medio(); const n = $("hero").querySelector(".k-re"); mueve(H, an ? [{ transform: "translateX(-34%) rotate(-3deg)", opacity: 0 }, { opacity: 1, offset: .4 }, { transform: "none", opacity: 1 }] : [{ transform: `translateY(${y}px)` }, { transform: "none" }], { duration: 640, easing: VIAJE }); if (n) estampa(n, 470); setTimeout(() => bien() && suena("marca", .8, .9), 610); sale?.(); await espera(700); A.forEach(x => x.cancel()); mudo = false; if (bien()) finPanel();
    },
    cabeza: (o, n) => `<div class="c-pc"><button id="${n < 4 ? "bk" : "rbk"}" class="c-vol" aria-label="Volver">${svgC("atras", 1.7)}</button><span class="c-lo">${logoK(D, 32, 150)}</span></div><span class="k-re" aria-hidden="true">${sello(o, D)}<i></i></span>${n < 4 ? `<h2 class="c-tit k-or">${oracion()}</h2>` : ""}`,
    /* cada vez que se escoge algo, se escribe en la oración. La letra se achica si hace falta, para que la lista no se corra de lugar */
    escribe() {
      const H = $("hero"), h = H.querySelector(".k-or"); if (!h) return; H.onclick = H.onkeydown = va; const t = oracion(), antes = [...h.querySelectorAll("[data-p]")].map(x => x.textContent); if (h._t !== undefined && h._t !== t) { h.innerHTML = t; [...h.querySelectorAll("[data-p]")].forEach((x, i) => { if (x.textContent && x.textContent !== antes[i] && !calmado) mueve(x, [{ clipPath: "inset(-15% 100% -15% 0)" }, { clipPath: "inset(-15% -4% -15% 0)" }], { duration: 420, easing: TRAZA }) }) } h._t = t;
      const T0 = parseFloat(getComputedStyle(h).getPropertyValue("--ta")) || 26, T2 = T0 * 2.72; if (!h._a) { const w = P.services.map(s => min1(s.n)).sort((a, b) => b.length - a.length), x = h.innerHTML; h.style.minHeight = 0; h.style.fontSize = T0 + "px"; h.innerHTML = pasoC < 2 ? `Quiero <u>${esc(w.slice(0, 2).join(" y "))}</u> con <u>${esc(con(V[quien].n))}</u>.` : x; h._a = Math.min(T2, h.scrollHeight); h.innerHTML = x }
      h.style.minHeight = h._a.toFixed(0) + "px"; for (const k of [1, .88, .77, .68]) { h.style.fontSize = (T0 * k).toFixed(1) + "px"; if (h.scrollHeight <= T2 + 5) break } vueltas(); mudo = false;
    },
    /* el repaso: la carta escrita. Lo subrayado se toca para cambiarlo */
    resumen() {
      const o = V[quien], z = dondeC(), hay = total() > 0, u = (k, t) => `<u${TOCA(k)}>${esc(t)}</u>`;
      return `<div class="k-ca${serviciosC().length > 60 ? " la" : ""}"><p>Hola, ${u("quien", con(o.n).replace(/^(la|el) /, ""))}:</p><p>Quiero ${u("serv", min1(serviciosC()))} el ${u("hora", diaLargo(S.day))} a ${u("hora", `${las(corta(S.t))} ${apmC(S.t)}`)}</p><p class="k-ci">${hay ? `Dura ${durTxt(durReal())} y cuesta ${min1(totalTxt())}.` : `Dura ${durTxt(durReal())}. El precio se lo dicen al verlo.`}${z.f ? ` Incluye ${crc(z.f)} de traslado.` : ""}${z.t ? ` Es en ${esc(z.t)}.` : ""}</p></div>`;
    },
    datosFin: () => ({ h: corta(S.t), ap: apmC(S.t), f: may(diaLargo(S.day)), s: serviciosC(true), p: precioC(), d: durTxt(durReal()) }),
    listo() {
      const P = $("pag"), W = P.clientWidth, H = P.clientHeight, an = ancha(W, H), hi = $("hi"), aw = Math.min(an && H < 470 ? W * .42 : W - 40, 560), N = renglonesK(`Quedó apartada${nombreC() && ", " + nombreC()}`, aw, an ? H < 470 ? [30, 27] : [46, 40] : H < 580 ? [27, 25] : [34, 34], an && H > 470 ? 38 : 25); hi.style.paddingTop = ""; $("hs").innerHTML = ""; $("dpx").innerHTML = ""; $("done").classList.toggle("c-an", an); $("done").classList.toggle("c-ba", an && H < 470);
      hi.innerHTML = `<div class="k-fin"><h3 style="font-size:${N.f.toFixed(1)}px">${N.R.map(esc).join("<br>")}</h3>${frente(D, V[quien], this.datosFin())}</div>`; const d = $("done"); d.classList.remove("c-mi"); if (an ? H < 470 && hi.offsetHeight + $("bfin").offsetHeight + 34 > H : hi.querySelector("h3").getBoundingClientRect().top < hi.getBoundingClientRect().top + 6) d.classList.add("c-mi");
    },
    /* la confirmación: la carta se dobla y entra en el sobre, cae el lacre, y el sobre se da vuelta ya con su estampilla */
    async celebra() {
      const B = $("barre"), r = K.vuelta, bien = () => r === K.vuelta; if (B.classList.contains("ve")) return; this.listo(); const muestra = () => { $("done").classList.add("up"); marcaC(); this.listo(); foco($("hi").querySelector("h3")) }; if (calmado) { muestra(); suena("listo"); return } B.classList.add("ve"); suena("pasa"); fxExtra.tocar("roce", .36, "transicion");
      const A = seVanC([...$("rcab").children, $("c4")], 0, 150), rv = $("rev"), P = $("pag"), W = P.clientWidth, H = P.clientHeight, ew = Math.min(W * .8, 440, H * .72), fh = ew * .6, y = H * .5, s = document.createElement("div"), q = x => s.querySelector(x), limpia = () => { A.forEach(a => a.cancel()); rv.style.zIndex = ""; s.remove() };
      s.className = "c-sel k-ce"; s.innerHTML = `<div class="k-sc"><i class="k-at"></i><i class="k-so"><i></i></i><div class="k-pe"><i class="k-pl"></i></div><div class="k-fr"><i class="k-bo li"></i></div><i class="k-ta"></i>${lacre(letra(D.nombre))}</div>`; pon4(s, { ex: (W - ew) / 2, ey: y, ew, fh, sh: ew * .34, ph: fh * 1.5 }); P.append(s); rv.style.zIndex = 60;
      /* la carta que acaba de firmar se encoge, se dobla y entra: el papel que se dobla nace justo donde quedó ella */
      const G = q(".k-sc"), pl = q(".k-pl"), ta = q(".k-ta"), so = q(".k-so"), la = q(".k-la"), f = "both", p0 = P.getBoundingClientRect(), k = p0.width / P.offsetWidth || 1, R0 = e => { const r = e.getBoundingClientRect(); return { x: (r.left - p0.left) / k, y: (r.top - p0.top) / k, w: r.width / k, h: r.height / k } }, a = R0(rv), b = R0(pl), z = b.w / a.w, hv = Math.min(a.h, a.w * 1.08), cy = Math.max(10, y + fh * .1 - hv * z);
      mueve(s, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); llegaDe(G, { translate: "0 120%" }, { duration: 560, easing: "cubic-bezier(.2,1,.3,1)" }); A.push(mueve(rv, [{ transformOrigin: "0 0", transform: "none", clipPath: "inset(0 0 0 0)" }, { transformOrigin: "0 0", transform: `translate(${b.x - a.x}px,${cy - a.y}px) scale(${z})`, clipPath: `inset(0 0 ${a.h - hv}px 0)` }], { duration: 430, delay: 60, easing: VIAJE, fill: f }), mueve(rv, [{ opacity: 1 }, { opacity: 0 }], { duration: 130, delay: 500, fill: "forwards" }));
      mueve(pl, [{ transform: `translateY(${cy - b.y}px) scaleY(${hv * z / b.h})`, easing: "cubic-bezier(.5,0,.3,1)" }, { transform: `translateY(${-fh * .62}px) scaleY(1)`, offset: .46, easing: "cubic-bezier(.5,0,.8,.6)" }, { transform: `translateY(${fh * .52}px) scaleY(1)` }], { duration: 700, delay: 510, fill: f }); mueve(pl, [{ opacity: 0 }, { opacity: 0 }], { duration: 490 });
      ta.style.transform = "scaleY(0)"; la.style.opacity = 0; setTimeout(() => bien() && suena("franja", .8, .9), 830); mueve(so, [{ transform: "scaleY(1)" }, { transform: "scaleY(0)" }], { duration: 170, delay: 1200, easing: "ease-in", fill: "forwards" }); mueve(ta, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: 230, delay: 1370, easing: "ease-out", fill: "forwards" }); await espera(1600); if (!bien()) return limpia();
      la.style.opacity = ""; estampa(la, 0); mueve(G, [{ translate: "0 0" }, { translate: "0 7px", offset: .6 }, { translate: "0 0" }], { duration: 340, delay: 130 }); setTimeout(() => { if (bien()) { suena("listo"); fxExtra.tocar("listo", .42, "exito", .085) } }, 170); await aguanta(1000); if (!bien()) return limpia();
      /* se da vuelta: del lado de adelante ya va con estampilla y matasellos */ A.forEach(a => a.cancel()); rv.style.zIndex = ""; muestra(); const d = $("hi").querySelector(".k-ov"), R = d.getBoundingClientRect(), Q = G.querySelector(".k-fr").getBoundingClientRect(), X = [d, $("hi").querySelector("h3"), $("bfin")]; X.forEach(x => x.style.opacity = 0); suena("pasa");
      mueve(G, [{ transform: "none" }, { transform: `translate(${(R.left + R.width / 2 - Q.left - Q.width / 2) / k}px,${(R.top + R.height / 2 - Q.top - Q.height / 2) / k}px) scaleX(0)` }], { duration: 260, easing: "ease-in", fill: f }); await espera(255); X.forEach(x => x.style.opacity = ""); if (!bien()) return s.remove(); s.remove(); mueve(d, [{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 340, easing: "cubic-bezier(.2,.9,.3,1)" }); estampa(d.querySelector(".k-re>i"), 330); setTimeout(() => bien() && suena("marca", .7), 460); subenC([$("hi").querySelector("h3"), $("bfin")], 120, 110, 16); await espera(640); if (bien()) finPanel();
    }
  };
  /* algo que se estampa: cae grande y se queda pegado */
  function estampa(e, d) { if (e && !calmado) mueve(e, [{ opacity: 0, scale: 1.8 }, { opacity: 1, scale: .93, offset: .62 }, { opacity: 1, scale: 1 }], { duration: 330, delay: d, easing: "ease-in", fill: "backwards" }) }
}

/* lo que usa studio.js. En los otros doce diseños cine() no da nada y todo sigue como estaba */
return { T: CINE, cine, sitio: sitioC, marca: marcaC, hero: heroC, horas: horasC, boton: botonPasoC, uno: () => { pasoC = 1 }, aHoras: aHorasC, aPasos: aPasosC, aPaso: aPasoC, sigue: sigueC, vuelve: vuelveC, aRepaso: aRepasoC, deRepaso: deRepasoC, repaso: repasoC, colon: colonC, aprieta: apretonC,
  flechas: () => { mideC(); flechasC() }, saluda: () => { cine(); subenC(sueltosC($("hero")), 0, 40, 12) }, get paso() { return pasoC } };
};
})();
