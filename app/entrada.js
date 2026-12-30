/* Citaly · entrada animada (fila 106). SOLO se carga con ?entrada=1 (lo decide app/index.html).
   Es solo la piel: viste las pantallas #auth y #signup de siempre, con sus mismos botones y sus mismas funciones.
   No crea cuentas, no guarda nada y no cambia a qué llama cada botón. Si este archivo no llega, la app se ve como hoy. */
(function () {
"use strict";
var D = document, H = D.documentElement, $ = function (i) { return D.getElementById(i) };
var auth = $("auth"), signup = $("signup"), load = $("load");
if (!auth || !signup || !load || $("entF")) return;
// Si el formulario de siempre ya está en uso, no reordenar sus campos ni ocultar el que se está llenando.
function enUso(seccion) {
  return seccion.classList.contains("on") && (seccion.contains(D.activeElement) ||
    seccion.querySelector("[data-ent-elegido]") ||
    [].some.call(seccion.querySelectorAll("input"), function (i) { return i.value !== i.defaultValue }));
}
if (!H.classList.contains("ent") && (enUso(signup) || enUso(auth))) return;
var aros = false;
try { var estilos = new URLSearchParams(location.search).getAll("estilo"); aros = estilos.length === 1 && estilos[0] === "aros" } catch (e) {}
var quieto = false; try { quieto = matchMedia("(prefers-reduced-motion:reduce)").matches } catch (e) {}
var dedo = false; try { dedo = matchMedia("(pointer:coarse)").matches } catch (e) {}
var dias = (window.CITALY && CITALY.trialDays) || 7;
function fija(n, a, b) { return Math.min(b, Math.max(a, n)) }

/* ---------- Estilos ---------- */
var css = D.createElement("style"); css.id = "entCss";
css.textContent = [
"html.ent{background:#0f0822}html.ent body{background:#0f0822;overflow:hidden;min-height:0}",
"#entF{display:none}html.ent #entF,html.entCap #entF{display:block;position:fixed;left:var(--ex);top:var(--ey);width:var(--ew);height:var(--eh);z-index:40;overflow:hidden;overflow:clip;background:#6a4bff;border-radius:var(--er);--u:1vw;--alto:100vh;--y:50vh;--se:1;--sc:1;--sn:.8;--lejos:calc(var(--alto)*.4194 + var(--u)*190);--b2:200ms;font-family:Figtree,system-ui,-apple-system,sans-serif}",
"html.entCap #entF{z-index:60;pointer-events:auto;touch-action:none;transition:opacity .34s ease-out}html.entCap #entF.fuera{opacity:0}",
"html.ent.entMarco #entF{box-shadow:0 0 0 10px #05030d,0 0 0 11.5px #2c2447,0 40px 90px rgba(0,0,0,.55)}",
"html[data-ent=splash] #entF{--ns:calc(var(--lejos)*-1);--fx:calc(var(--u)*17.2 - var(--alto)*.4568);--fy:calc(var(--u)*106.5 + var(--alto)*.7034);--fr:33deg;--fs:1;--abre:2.6deg}",
"html[data-ent=entrar] #entF,html[data-ent=sale] #entF{--ns:0px;--fx:calc(var(--u)*(100 - 35*var(--se)));--fy:calc(var(--u)*35*var(--se));--fr:45deg;--fs:var(--se);--abre:0deg}",
"html[data-ent=crear] #entF{--ns:var(--lejos);--fx:calc(var(--u)*(100 - 25*var(--sc)));--fy:calc(var(--y) - var(--u)*(2 + 43*var(--sc)));--fr:120.2deg;--fs:var(--sc);--abre:-2deg}",
"html[data-ent=negocio] #entF{--ns:var(--lejos);--fx:calc(var(--u)*(100 - 25*var(--sn)));--fy:calc(var(--y) - var(--u)*(2 + 43*var(--sn)));--fr:120.2deg;--fs:var(--sn);--abre:-2deg}",
"html.entIntro #entF{--b2:520ms}",
"html.entQuieto #entF *,html.entQuieto #entF *::before{transition:none!important;animation:none!important}",
"#entF .noche,#entF .filo,#entF .cinta{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform;pointer-events:none}",
"#entF .noche{width:calc(var(--u)*420);height:calc(var(--u)*300);background:#1a1038;transition:transform .9s cubic-bezier(.65,0,.35,1);transform:translate(calc(var(--u)*50 + var(--ns)*.5446),calc(var(--alto)*.5 - var(--ns)*.8387)) rotate(33deg) translate(calc(var(--u)*-210),calc(var(--u)*-150))}",
"#entF .filo{--nn:calc(var(--ns) + var(--lado)*var(--u)*150);transition:transform .9s cubic-bezier(.65,0,.35,1);transform:translate(calc(var(--u)*50 + var(--nn)*.5446),calc(var(--alto)*.5 - var(--nn)*.8387)) rotate(33deg) translate(var(--x0),var(--y0))}",
"#entF .filo svg,#entF .cinta svg{display:block;width:100%;height:100%;overflow:visible}#entF .filo path{fill:#1a1038}",
"#entF .cinta{transition:transform .95s cubic-bezier(.65,0,.35,1) calc(var(--i)*38ms);transform:translate(var(--fx),var(--fy)) rotate(calc(var(--fr) + var(--k)*var(--abre))) scale(var(--fs)) translate(var(--x0),var(--y0))}",
"html.entIntro #entF .noche,html.entIntro #entF .filo{transition:transform 1s cubic-bezier(.33,.7,.14,1)}",
"html.entIntro #entF .cinta{transition:transform 1.15s cubic-bezier(.22,1,.36,1) calc(110ms + (4 - var(--i))*60ms)}",
"html.entListo #entF .cinta svg{animation:entFlota var(--t) ease-in-out infinite alternate}",
"@keyframes entFlota{to{transform:translate3d(calc(var(--u)*1.1),calc(var(--u)*-.8),0) rotate(.5deg)}}",
"#entF .brillo{position:absolute;left:calc(var(--u)*-12);top:calc(var(--u)*-34);width:calc(var(--u)*124);height:calc(var(--u)*124);border-radius:50%;background:radial-gradient(closest-side,rgba(124,96,255,.4),rgba(124,96,255,0));opacity:0;transition:opacity .5s ease-out;pointer-events:none}",
"html[data-ent=entrar] #entF .brillo{opacity:1;transition:opacity .9s ease-out .45s}",
/* frases */
"#entF .dice{position:absolute;left:calc(var(--u)*6.2);right:calc(var(--u)*26);color:#fff;pointer-events:none;opacity:0;transition:opacity .16s ease-out}",
"#entF .dice.nada{display:none}#entF .dice.corto p{display:none}",
"#entF .dice h2{margin:0;font:700 clamp(29px,calc(var(--u)*9.4),42px)/1.03 'Bricolage Grotesque',system-ui,sans-serif;letter-spacing:-.028em;text-wrap:balance;color:#fff}",
"#entF .dice h2 span{display:block;overflow:hidden;padding-bottom:.14em;margin-bottom:-.14em}",
"#entF .dice h2 i{display:block;font-style:normal;transform:translateY(115%);transition:transform 0s .2s}",
"#entF .dice p{margin:10px 0 0;max-width:calc(var(--u)*58);text-wrap:balance;font-size:15.5px;line-height:1.38;color:rgba(255,255,255,.92);opacity:0;transform:translateY(10px);transition:opacity 0s .2s,transform 0s .2s}",
"html[data-ent=entrar] #entD-entrar,html[data-ent=crear] #entD-crear,html[data-ent=negocio] #entD-negocio{opacity:1;transition:opacity .2s ease-out var(--b2)}",
"html[data-ent=entrar] #entD-entrar i,html[data-ent=crear] #entD-crear i,html[data-ent=negocio] #entD-negocio i{transform:none;transition:transform .7s cubic-bezier(.22,1,.36,1) calc(var(--b2) + var(--l)*70ms)}",
"html[data-ent=entrar] #entD-entrar p,html[data-ent=crear] #entD-crear p,html[data-ent=negocio] #entD-negocio p{opacity:1;transform:none;transition:opacity .5s ease-out calc(var(--b2) + 190ms),transform .7s cubic-bezier(.22,1,.36,1) calc(var(--b2) + 190ms)}",
/* marca */
"#entM{position:absolute;left:22px;top:calc(16px + var(--tope,0px) + env(safe-area-inset-top,0px));color:#fff;transform-origin:0 0;transition:transform .85s cubic-bezier(.7,0,.2,1) .05s;will-change:transform}",
"#entM .mi{display:flex;align-items:center;gap:8px;transition:transform .52s cubic-bezier(.65,0,.35,1)}",
"#entM svg{width:34px;height:34px;flex:none;overflow:visible}",
"#entM b{font:700 26px/1 'Bricolage Grotesque',system-ui,sans-serif;letter-spacing:-.03em;padding:1px 3px 5px 0;clip-path:inset(-10% -6% -24% 0);transition:clip-path .52s cubic-bezier(.65,0,.35,1),transform .52s cubic-bezier(.65,0,.35,1)}",
"html[data-ent=splash] #entM{transform:translate(var(--mx,0px),var(--my,0px)) scale(1.6);transition:none}",
"html[data-ent=splash] #entM:not(.nombre) .mi{transform:translateX(var(--mitad,38px))}",
"html[data-ent=splash] #entM:not(.nombre) b{clip-path:inset(-10% 100% -24% 0);transform:translateX(-12px)}",
"html[data-ent=splash] #entM:not(.arma) :is(.c,.ch,.pt){opacity:0}",
"#entM .on{opacity:0}#entM .cg{transform-origin:250.5px 256px}#entM .pt,#entM .on{transform-origin:368px 160px}",
"#entM.hecho *{animation:none!important}",
"#entM.arma .cg{animation:entGira .7s cubic-bezier(.22,1,.36,1) both}",
"#entM.arma .c{stroke-dasharray:100;animation:entTrazo .7s cubic-bezier(.22,1,.36,1) both}",
"#entM.arma .ch{stroke-dasharray:100;animation:entTrazo .34s cubic-bezier(.22,1,.36,1) .36s both}",
"#entM.arma .pt{animation:entCae .5s cubic-bezier(.34,1.56,.64,1) .56s both}",
"#entM.arma .on{animation:entOnda .7s ease-out .88s}",
"@keyframes entTrazo{0%{stroke-dashoffset:100;opacity:0}5%{opacity:1}100%{stroke-dashoffset:0;opacity:1}}",
"@keyframes entGira{from{transform:rotate(-115deg) scale(.84)}}",
"@keyframes entCae{0%{transform:translateY(-190px) scale(.4);opacity:0}40%{opacity:1}100%{opacity:1}}",
"@keyframes entOnda{from{transform:scale(1);opacity:.75}to{transform:scale(2.7);opacity:0}}",
/* la hoja: las pantallas de siempre, puestas abajo */
"html.ent #auth.on,html.ent #signup.on{display:block;position:fixed;left:var(--ex);width:var(--ew);top:calc(var(--ey) + var(--y));height:calc(var(--eh) - var(--y));z-index:41;background:var(--card);border-radius:0 0 var(--er) var(--er);will-change:transform}",
"html.ent.entEspera #auth.on,html.ent.entEspera #signup.on{visibility:hidden}",
"html.ent #auth.on::before,html.ent #signup.on::before{content:'';position:absolute;left:0;right:0;top:calc(var(--u)*-9 + 1px);height:calc(var(--u)*9);background:var(--card);-webkit-mask:var(--ola) center/100% 100% no-repeat;mask:var(--ola) center/100% 100% no-repeat;pointer-events:none}",
"html.ent #auth>.wrap,html.ent #signup>.wrap{max-width:none;margin:0;height:100%;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;padding:calc(var(--u)*1.5 + 8px) 22px calc(20px + env(safe-area-inset-bottom,0px))!important}",
"html.ent #auth .hero,html.ent #signup>.wrap>div:first-child,html.ent #signup .card>h1,html.ent #signup .card>h1+p,html.ent [data-e=x]{display:none!important}",
"html.ent #auth .card,html.ent #signup .card{background:none;border:0;box-shadow:none;padding:0;margin:0 0 10px;animation:none;display:flex;flex-wrap:wrap;gap:10px;align-items:center}",
"html.ent #auth .card>*,html.ent #signup .card>*{flex:0 0 100%;margin:0;max-width:100%}",
"html.ent #auth .card>[hidden],html.ent #signup .card>[hidden],html.ent #signup>.wrap>[hidden]{display:none!important}",
"html.ent #auth .card label,html.ent #signup label[for=suE],html.ent #signup label[for=suK]{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);flex:none;margin:-1px}",
"html.ent #signup label{margin:4px 0 -4px}html.ent #signup label:not([for]){font-size:15px;color:var(--ink);margin:0}html.ent #suC{flex:0 0 106px;padding:0 8px}",
"html.ent #suMail,html.ent #suPw{display:block}html.ent #suG>div:first-child{display:none}",
"html.ent #auth input,html.ent #signup input,html.ent #signup select{height:50px;border-radius:14px;border-color:transparent;background-color:var(--bg);font-size:16px;transition:border-color .18s,box-shadow .18s}",
"html.ent #auth input:focus,html.ent #signup input:focus,html.ent #signup select:focus{border-color:var(--acc);box-shadow:0 0 0 4px color-mix(in srgb,var(--acc) 18%,transparent)}",
"html.ent #aE,html.ent #suE,html.ent #aP,html.ent #suK,html.ent #suN,html.ent #suP{padding-left:44px;background-repeat:no-repeat;background-position:14px 50%;background-size:20px 20px}",
"html.ent #aE,html.ent #suE{background-image:var(--icCorreo)}html.ent #aP,html.ent #suK{background-image:var(--icClave);padding-right:46px}html.ent #suN{background-image:var(--icTienda)}html.ent #suP{background-image:var(--icPersona)}",
"html.ent .entOjo{display:block;height:0;position:relative;margin:-10px 0 0!important}html.ent #auth .entOjo button{top:-49px}html.ent .entOjo button{position:absolute;right:6px;top:-44px;width:38px;height:38px;border:0;background:none;border-radius:10px;color:var(--mute);cursor:pointer;display:grid;place-items:center}",
"html.ent .entOjo button[aria-pressed=true]{color:var(--acc)}html.ent .entOjo svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}",
"html.ent #auth .btn,html.ent #signup .btn{height:52px;border-radius:16px;font-size:16px;padding:0 16px}",
"html.ent #aGo,html.ent #suGo,html.ent #entCont{background:linear-gradient(180deg,#7b5cff,#5a3bee);color:#fff;box-shadow:0 8px 20px rgba(90,59,238,.32),inset 0 1px 0 rgba(255,255,255,.25)}",
"html.ent #auth .gbtn,html.ent #signup .gbtn{height:46px;border-radius:14px;border-color:transparent;background:var(--bg);font-size:15px;font-weight:600;margin:0!important}",
"html.ent #suPw .entOjo{margin:0!important}",
"html.ent #suG{display:grid;grid-template-columns:1fr;gap:10px}html.ent #suG .or{grid-column:1/-1;margin:0}",
"@supports selector(:has(a)){html.ent #suG:has(#suFb:not([hidden])){grid-template-columns:1fr 1fr}html.ent #suG:has(#suFb:not([hidden])) .gbtn{font-size:0}html.ent #suG:has(#suFb:not([hidden])) #suGoo::after{content:'Google';font:600 15px Figtree,system-ui,sans-serif}html.ent #suG:has(#suFb:not([hidden])) #suFb::after{content:'Facebook';font:600 15px Figtree,system-ui,sans-serif}}",
"html.ent #auth .or{margin:0}",
/* entrar: el orden de la muestra */
"html.ent #auth #gIn,html.ent #auth #fIn{order:1;flex:1 1 40%}html.ent #auth .or{order:2}html.ent #auth #aE{order:3}html.ent #auth #aP,html.ent #auth .entOjo{order:4}html.ent #auth #aErr{order:5}",
"html.ent #auth .between{display:contents}",
"html.ent #auth #aLink{order:6;flex:1 1 auto;width:auto;min-height:0;height:40px!important;padding:0!important;margin:-6px 0!important;border:0;background:none;justify-content:flex-start;font-size:0!important;color:var(--acc)}",
"html.ent #aLink::after{content:'Entrar sin contraseña';font:600 14px Figtree,system-ui,sans-serif}",
"html.ent #auth #aReset{order:6;flex:0 0 auto;margin:-6px 0;min-height:0;height:40px;padding:0}html.ent #auth #aGo{order:7}html.ent #auth #aMode{order:8;flex:0 0 100%;text-align:center;margin:-6px 0;min-height:0;height:40px;padding:0}",
"@supports selector(:has(a)){html.ent #gIn:has(+#fIn:not([hidden])),html.ent #gIn+#fIn:not([hidden]){font-size:0}html.ent #gIn:has(+#fIn:not([hidden]))::after{content:'Google';font:600 15px Figtree,system-ui,sans-serif}html.ent #gIn+#fIn:not([hidden])::after{content:'Facebook';font:600 15px Figtree,system-ui,sans-serif}}",
"html.ent #auth>.wrap>p,html.ent #signup>.wrap>p{margin:8px 0 0}",
/* crear cuenta en dos pasos */
"html.ent #signup.entP1 [data-e='2'],html.ent #signup.entP2 [data-e='1']{display:none!important}",
"html.ent #signup.entP2 #suHave{display:none}",
"#entPaso{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--mute)}#entPaso b{color:var(--ink)}",
"#entPaso .barra{margin-left:auto;width:64px;height:5px;border-radius:3px;background:var(--line);overflow:hidden}#entPaso .barra i{display:block;height:100%;border-radius:3px;background:var(--acc);transform-origin:0 50%;transform:scaleX(.5);transition:transform .7s cubic-bezier(.22,1,.36,1) .3s}",
"#signup.entP2 #entPaso .barra i{transform:scaleX(1)}",
"#entAtras{width:30px;height:30px;margin:-5px 0 -5px -7px;border:0;background:none;border-radius:10px;color:var(--ink);cursor:pointer;display:grid;place-items:center}#entAtras svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}",
"#signup.entP1 #entAtras,#signup.entSolo #entAtras{display:none}",
"#entTabs{position:relative;display:grid;grid-template-columns:repeat(3,1fr);padding:3px;border-radius:13px;background:var(--bg)}",
"#entTabs button{position:relative;z-index:1;height:36px;border:0;background:none;border-radius:10px;font:600 14px Figtree,system-ui,sans-serif;color:var(--mute);cursor:pointer;transition:color .2s}#entTabs button[aria-selected=true]{color:var(--ink)}",
"#entTabs i{position:absolute;left:3px;top:3px;width:calc((100% - 6px)/3);height:36px;border-radius:10px;background:var(--card);box-shadow:0 1px 4px rgba(20,10,60,.16);transform:translateX(calc(var(--g,0)*100%));transition:transform .32s cubic-bezier(.22,1,.36,1)}",
"html.ent #suT{align-content:flex-start;min-height:124px}html.ent #suT .suGr{display:none}html.ent #suT .chip{border-color:transparent;background:var(--bg)}html.ent #suT .chip[aria-pressed=true]{background:var(--acc);color:#fff}",
"html.ent #signup[data-g='0'] #suT .chip:not([data-g='0']),html.ent #signup[data-g='1'] #suT .chip:not([data-g='1']),html.ent #signup[data-g='2'] #suT .chip:not([data-g='2']){display:none}",
"html.ent #signup .row{gap:8px}html.ent #suMon{margin:-4px 3px 0!important}",
/* Contraste del formulario sobre la hoja oscura. */
"html.ent[data-mode=dark] :is(#auth,#signup){--bg:#302458;--card:#23193f;--mute:#c1b6d9;--acc:#bdadff;--line:#493a70}",
"html.ent.entAros[data-mode=dark] :is(#auth,#signup){--bg:#291f40;--card:#19112b;--line:#392c4f}",
"html.ent[data-mode=dark] :is(#auth,#signup) input::placeholder{color:#b6aace;opacity:1}",
"html.ent[data-mode=dark] #suT .chip[aria-pressed=true]{background:#6747f4}",
"@media (prefers-color-scheme:dark){html.ent:not([data-mode=light]) :is(#auth,#signup){--bg:#302458;--card:#23193f;--mute:#c1b6d9;--acc:#bdadff;--line:#493a70}html.ent.entAros:not([data-mode=light]) :is(#auth,#signup){--bg:#291f40;--card:#19112b;--line:#392c4f}html.ent:not([data-mode=light]) :is(#auth,#signup) input::placeholder{color:#b6aace;opacity:1}html.ent:not([data-mode=light]) #suT .chip[aria-pressed=true]{background:#6747f4}}",
/* Segunda entrada opcional, ?entrada=1&estilo=aros */
"#entF .aros{position:absolute;left:91%;top:calc(var(--u)*16*var(--sa,1));width:calc(var(--u)*192);transform:translate(-50%,-50%) scale(var(--sa,1));transition:transform 1s cubic-bezier(.28,.8,.16,1),top 1s,left 1s;pointer-events:none}",
"#entF .aros svg{width:100%;display:block;transform:rotate(0);transition:transform 1.2s cubic-bezier(.36,.7,.1,1)}",
"html[data-ent=splash] #entF .aros{left:50%;top:45%;transform:translate(-50%,-50%) scale(0);transition:none}",
"html[data-ent=splash] #entF .aros svg{transform:rotate(-235deg);transition:none}",
"html[data-ent=splash] #entF.despliega .aros{transform:translate(-50%,-50%) scale(.57);transition:transform .65s cubic-bezier(.5,0,.55,1)}",
"html[data-ent=splash] #entF.despliega .aros svg{transform:rotate(-110deg);transition:transform .65s}",
"html[data-ent=crear] #entF .aros,html[data-ent=negocio] #entF .aros{left:104%;top:10%;transform:translate(-50%,-50%) scale(.57) rotate(96deg)}",
"html.entAros #entF .noche,html.entAros #entF .brillo{display:none}",
"html.entAros #entF{background:#191033;transition:background .6s}",
"html.entAros[data-ent=splash] #entF{background:#694aff;transition:none}",
"html.entAros #entD-entrar{right:calc(var(--u)*21)}html.entAros #entD-entrar h2{font-size:clamp(23px,calc(var(--u)*7.5),34px)}",
"html.entAros #entD-entrar h2 span{display:inline-block}html.entAros #entD-entrar h2 span+span{margin-left:.22em}",
"html.entAros.ent #auth.on,html.entAros.ent #signup.on{border-radius:calc(var(--u)*8) calc(var(--u)*8) var(--er) var(--er)}",
"html.entAros.ent :is(#auth,#signup).on::before,html.entAros.ent :is(#auth,#signup).on::after{content:'';position:absolute;top:-16px;left:30%;right:auto;height:34px;width:12px;border-radius:8px;background:linear-gradient(#ffb88d,#ff7544);mask:none;pointer-events:none}",
"html.entAros.ent :is(#auth,#signup).on::after{left:auto;right:30%}",
"html.entAros.ent #auth>.wrap,html.entAros.ent #signup>.wrap{padding-top:25px!important}",
"html.entAros.ent #auth input:not(:focus){background-color:transparent;border-bottom:1px solid var(--line);border-radius:0}",
"html.entAros.ent #auth .or{order:9}html.entAros.ent #auth #gIn,html.entAros.ent #auth #fIn{order:10}",
/* mientras entra: la ruedita de siempre, en blanco */
"html.ent #load.on{display:block;position:fixed;left:var(--ex);width:var(--ew);top:calc(var(--ey) + var(--eh)*.6);z-index:41}html.ent #load .spin{border-color:rgba(255,255,255,.3);border-top-color:#fff}",
"html[data-ent=splash] #load{display:none!important}",
"#entF .entConectando{display:none;position:absolute;top:calc(45% + 62px);left:0;width:100%;text-align:center;color:white;font-weight:600;font-size:16px}",
"html[data-ent=splash] #entF .entConectando{display:block}",
"html.ent.entBajo #auth .card,html.ent.entBajo #signup .card{gap:8px}html.ent.entBajo #auth input,html.ent.entBajo #signup input,html.ent.entBajo #signup select{height:46px}html.ent.entBajo #auth .btn:not(.gbtn),html.ent.entBajo #signup .btn:not(.gbtn){height:48px}html.ent.entBajo .gbtn{height:42px!important}html.ent.entBajo .entOjo button{top:-42px}html.ent.entBajo #suT{min-height:112px}",
"@media (prefers-reduced-motion:reduce){#entF *,#entF *::before{animation:none!important;transition:none!important}}"
].join("\n");
D.head.appendChild(css);
if (!D.querySelector('link[href*="Bricolage"]')) { var lf = D.createElement("link"); lf.rel = "stylesheet"; lf.href = "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600..800&display=swap"; D.head.appendChild(lf) }

/* ---------- El fondo: noche, cintas, frases y marca ---------- */
var F = D.createElement("div"); F.id = "entF"; F.setAttribute("aria-hidden", "true");
F.innerHTML = '<div class="noche"></div><div class="brillo"></div>' +
  '<div class="dice" id="entD-entrar"><h2><span><i style="--l:0">Qué bueno</i></span><span><i style="--l:1">verte</i></span></h2><p>Tu agenda y tus clientes te están esperando.</p></div>' +
  '<div class="dice" id="entD-crear"><h2><span><i style="--l:0">Ordená</i></span><span><i style="--l:1">tu negocio</i></span></h2><p>Probalo gratis por ' + dias + ' días. Sin tarjeta.</p></div>' +
  '<div class="dice" id="entD-negocio"><h2><span><i style="--l:0">Contanos de</i></span><span><i style="--l:1">tu negocio</i></span></h2><p>Con esto armamos tu agenda y tu página.</p></div>' +
  '<div id="entM"><div class="mi"><svg viewBox="88 94 326 326"><g class="cg"><path class="c" pathLength="100" d="M352 178a128 128 0 1 0 0 156" fill="none" stroke="#fff" stroke-width="56" stroke-linecap="round"/></g><path class="ch" pathLength="100" d="M206 258l34 34 62-70" fill="none" stroke="#fff" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/><circle class="on" cx="368" cy="160" r="34" fill="none" stroke="#ff8a5b" stroke-width="12"/><circle class="pt" cx="368" cy="160" r="34" fill="#ff8a5b"/></svg><b>citaly</b></div></div>';
var M = F.querySelector("#entM"), brillo = F.querySelector(".brillo");
var CURVA = function (x) { return 9.5 * Math.sin(x / 27 + .6) + 3.2 * Math.sin(x / 11.5 + 2.1) };
var ADENTRO = [function () { return 0 }, function (x) { return 11 + 3.4 * Math.sin(x / 19 + 1) }, function (x) { return 19.5 + 3.6 * Math.sin(x / 24 + 2.2) }, function (x) { return 27.5 + 3 * Math.sin(x / 17 + 4) }, function (x) { return 35.5 + 3.4 * Math.sin(x / 21 + 5.1) }, function (x) { return 62 + 3 * Math.sin(x / 23 + .4) }];
var COLORES = [["#2b1a7a", "#4027bd", "#2f1d86"], ["#5031e2", "#6a4bff", "#8a70ff"], ["#8e76ff", "#b6a5ff", "#d7ccff"], ["#ffae88", "#ffc6a6", "#ffdccb"], ["#ff7d50", "#ff8a5b", "#ff9d70"]];
var LARGO = 135;
function punta(x) { var a = Math.abs(x), v = Math.max(0, (LARGO - a) / 25); return a < 110 ? 1 : v * v * (3 - 2 * v) }
function cinta(i) {
  var borde = function (x) { return CURVA(x) - ADENTRO[i](x) }, fondo = function (x) { return CURVA(x) - (i < 4 ? ADENTRO[i + 1](x) + 5 : ADENTRO[5](x)) };
  var a = [], b = [], arriba = 1e9, abajo = -1e9;
  for (var x = -LARGO; x <= LARGO; x += 2.5) { var m = (borde(x) + fondo(x)) / 2, p = punta(x), y1 = m + (borde(x) - m) * p, y2 = m + (fondo(x) - m) * p; a.push(x + "," + y1.toFixed(2)); b.push(x + "," + y2.toFixed(2)); arriba = Math.min(arriba, y2); abajo = Math.max(abajo, y1) }
  var x0 = -LARGO - 4, y0 = arriba - 3, w = 2 * LARGO + 8, h = abajo - arriba + 13, forma = "M" + a.join("L") + "L" + b.reverse().join("L") + "Z", c = COLORES[i], d = D.createElement("div");
  d.className = "cinta";
  d.style.cssText = "--i:" + i + ";--k:" + (i - 2) + ";--t:" + [7, 9, 8, 11, 10][i] + "s;--x0:calc(var(--u)*" + x0 + ");--y0:calc(var(--u)*" + y0.toFixed(2) + ");width:calc(var(--u)*" + w + ");height:calc(var(--u)*" + h.toFixed(2) + ")";
  d.innerHTML = '<svg viewBox="' + x0 + " " + y0.toFixed(2) + " " + w + " " + h.toFixed(2) + '" preserveAspectRatio="none"><defs><linearGradient id="entGradiente' + i + '" gradientUnits="userSpaceOnUse" x1="-95" y1="0" x2="95" y2="0"><stop offset="0" stop-color="' + c[0] + '"/><stop offset=".5" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></linearGradient><filter id="entS' + i + '" x="-5%" y="-60%" width="110%" height="220%"><feGaussianBlur stdDeviation="2.1"/></filter><filter id="entH' + i + '" x="-5%" y="-150%" width="110%" height="400%"><feGaussianBlur stdDeviation="2.3"/></filter><clipPath id="entC' + i + '"><path d="' + forma + '"/></clipPath></defs><path d="' + forma + '" transform="translate(0 2.6)" fill="#0b0422" opacity="' + (i ? .36 : .5) + '" filter="url(#entS' + i + ')"/><path d="' + forma + '" fill="url(#entGradiente' + i + ')"/><g clip-path="url(#entC' + i + ')"><path d="M' + a.join("L") + '" transform="translate(0 -3.4)" fill="none" stroke="#fff" stroke-opacity="' + [.1, .2, .34, .4, .26][i] + '" stroke-width="5.5" filter="url(#entH' + i + ')"/></g><path d="M' + a.join("L") + '" fill="none" stroke="#fff" stroke-opacity="' + [.1, .22, .5, .6, .4][i] + '" stroke-width=".3"/></svg>';
  return d;
}
function filo(lado) {
  var f = function (x) { return 3.6 + 3.2 * Math.sin(x / 21 + (lado > 0 ? 1.3 : 2.9)) + 1.3 * Math.sin(x / 8.7 + .4) }, p = [];
  for (var x = -210; x <= 210; x += 3) p.push(x + "," + (-lado * f(x)).toFixed(2));
  var y0 = lado > 0 ? -9 : -5, d = D.createElement("div"); d.className = "filo";
  d.style.cssText = "--lado:" + lado + ";--x0:calc(var(--u)*-210);--y0:calc(var(--u)*" + y0 + ");width:calc(var(--u)*420);height:calc(var(--u)*14)";
  d.innerHTML = '<svg viewBox="-210 ' + y0 + ' 420 14" preserveAspectRatio="none"><path d="M-210,' + lado * 5 + "L" + p.join("L") + "L210," + lado * 5 + 'Z"/></svg>';
  return d;
}
if (aros) {
  // Segunda muestra. Mismo formulario y transición, sin crear las cinco cintas ni sus filtros.
  H.classList.add("entAros");
  var or = auth.querySelector(".card .or");
  if (or) or.textContent = "o seguí con";
  var arte = D.createElement("div");
  arte.className = "aros";
  arte.innerHTML = '<svg viewBox="-250 -250 500 500" fill="none" stroke-linecap="round">' +
    '<circle r="215" stroke="#35208e" stroke-width="60" pathLength="360" stroke-dasharray="183 177" transform="rotate(176)"/>' +
    '<circle r="160" stroke="#7957fc" stroke-width="49" pathLength="360" stroke-dasharray="191 169" transform="rotate(-77)"/>' +
    '<circle r="99" stroke="white" stroke-width="40" pathLength="360" stroke-dasharray="288 72" transform="rotate(179)"/>' +
    '<circle r="46" stroke="#ff8b59" stroke-width="52" pathLength="360" stroke-dasharray="238 122" transform="rotate(208)"/>' +
    '<circle cx="-42" cy="115" r="23" fill="#ff8b59"/></svg>';
  F.insertBefore(arte, F.querySelector(".dice"));
} else {
  F.insertBefore(filo(1), brillo); F.insertBefore(filo(-1), brillo);
  var caja = D.createDocumentFragment(); for (var ci = 0; ci < 5; ci++) caja.appendChild(cinta(ci));
  F.insertBefore(caja, brillo.nextSibling);
}
D.body.appendChild(F);
(function () {   // el borde de ola de la hoja y los dibujitos de los campos, como imágenes de CSS
  var p = []; for (var x = 0; x <= 100; x += 2.5) p.push(x + "," + (9 - (4.6 + 3.4 * Math.sin((x - 20) / 26))).toFixed(2));
  var u = function (s) { return 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")' }, ic = function (d) { return u('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#6c4cf5" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>") };
  H.style.setProperty("--ola", u('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 9" preserveAspectRatio="none"><path d="M0,9L' + p.join("L") + 'L100,9Z"/></svg>'));
  H.style.setProperty("--icCorreo", ic('<rect x="3" y="5" width="18" height="14" rx="3.5"/><path d="m4.5 8 7.5 5 7.5-5"/>'));
  H.style.setProperty("--icClave", ic('<rect x="5" y="10" width="14" height="10" rx="3"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>'));
  H.style.setProperty("--icTienda", ic('<path d="M4 9.5 5.5 4h13L20 9.500"/><path d="M4 9.5V20h16V9.500Z"/><path d="M10 20v-5.5h4V20"/>'));
  H.style.setProperty("--icPersona", ic('<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-3.6 3.8-5.5 7.5-5.500s6.700 1.900 7.500 5.500"/>'));
})();

/* ---------- Lo que se le agrega a las pantallas de siempre (nada se quita ni cambia de id) ---------- */
function ojo(inp) {
  var s = D.createElement("span"); s.className = "entOjo";
  s.innerHTML = '<button type="button" aria-label="Ver la contraseña" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.500 12Z"/><circle cx="12" cy="12" r="2.8"/></svg></button>';
  var b = s.firstChild; b.id = "entOjo-" + inp.id;
  b.onclick = function () { var v = inp.type === "password"; inp.type = v ? "text" : "password"; b.setAttribute("aria-pressed", v); b.setAttribute("aria-label", v ? "Esconder la contraseña" : "Ver la contraseña") };
  inp.parentNode.insertBefore(s, inp.nextSibling);
}
var PH = { aE: "Correo", aP: "Contraseña", suE: "Tu correo", suK: "Creá tu contraseña" }, PH0 = {};
ojo($("aP")); ojo($("suK"));
var tarjeta = signup.querySelector(".card"), paso = D.createElement("div"), tabs = D.createElement("div"), cont = D.createElement("button");
(function () {
  var hijos = [].slice.call(tarjeta.children), sinFor = 0;
  hijos.forEach(function (h) {
    var e = "";
    if (h.id === "suG" || h.id === "suMail" || h.id === "suPw") e = "1";
    else if (h.id === "suErr" || h.tagName === "H1") e = "";
    else if (h.tagName === "LABEL" || h.id === "suT" || h.id === "suN" || h.id === "suP" || h.id === "suMon" || h.id === "suGo" || (h.classList.contains("row") && h.querySelector("#suW"))) e = "2";
    else if (h.tagName === "DIV" && !h.id && !h.children.length && !h.textContent.trim()) e = "x";
    if (e) h.setAttribute("data-e", e);
  });
  [].forEach.call(auth.querySelectorAll(".card>div"), function (h) { if (!h.className && !h.id && !h.children.length) h.setAttribute("data-e", "x") });
  paso.id = "entPaso";
  paso.innerHTML = '<button type="button" id="entAtras" aria-label="Volver al paso 1"><svg viewBox="0 0 24 24"><path d="M14.5 5.5 8 12l6.500 6.500"/></svg></button><b id="entPasoN">Paso 1 de 2</b><span id="entPasoT">Tu cuenta</span><span class="barra"><i></i></span>';
  tarjeta.insertBefore(paso, tarjeta.firstChild);
  tabs.id = "entTabs"; tabs.setAttribute("role", "tablist"); tabs.setAttribute("data-e", "2");
  tabs.innerHTML = '<button type="button" role="tab" id="entG0" aria-selected="true">Carros</button><button type="button" role="tab" id="entG1" aria-selected="false">Belleza</button><button type="button" role="tab" id="entG2" aria-selected="false">Más</button><i></i>';
  tarjeta.insertBefore(tabs, $("suT"));
  cont.type = "button"; cont.className = "btn"; cont.id = "entCont"; cont.textContent = "Continuar"; cont.setAttribute("data-e", "1");
  tarjeta.insertBefore(cont, $("suErr").nextSibling);
})();
var grupo = 0, grupoTocado = false, pasoN = 1, teniaSesion = false;
D.addEventListener("citaly:salir", function () {
  grupo = 0; grupoTocado = false; pasoN = 1; teniaSesion = false;
});
function pintaGrupo() { signup.setAttribute("data-g", grupo); tabs.style.setProperty("--g", grupo); [0, 1, 2].forEach(function (g) { $("entG" + g).setAttribute("aria-selected", g === grupo) }) }
function marcaTipos() {   // la app dibuja los tipos en tres grupos seguidos; aquí solo se anota a cuál pertenece cada uno
  var g = -1, elegido = -1;
  [].forEach.call($("suT").children, function (h) { if (h.classList.contains("suGr")) g++; else { h.setAttribute("data-g", Math.max(0, g)); if (h.getAttribute("aria-pressed") === "true") elegido = Math.max(0, g) } });
  if (!grupoTocado && elegido >= 0) grupo = elegido;
  pintaGrupo();
}
[0, 1, 2].forEach(function (g) { $("entG" + g).onclick = function () { grupoTocado = true; grupo = g; pintaGrupo(); if (activa) acomoda(true) } });
new MutationObserver(marcaTipos).observe($("suT"), { childList: true });
function conSesion() { return $("suG").hidden }   // la app esconde esto cuando ya hay sesión (Google): ahí solo falta el negocio
function ponPaso(n, mover) {
  if (conSesion()) { n = 2; teniaSesion = true }
  else if (teniaSesion) { n = 1; teniaSesion = false }   // salió de Google («Usar otro correo»): crear cuenta vuelve a empezar por el paso 1
  pasoN = n;
  signup.classList.toggle("entP1", n === 1); signup.classList.toggle("entP2", n === 2); signup.classList.toggle("entSolo", conSesion());
  $("entPasoN").textContent = conSesion() ? "Falta un paso" : "Paso " + n + " de 2"; $("entPasoT").textContent = n === 1 ? "Tu cuenta" : "Tu negocio";
  if (activa && signup.classList.contains("on")) pon(n === 1 ? "crear" : "negocio", mover);
}
function sigue() {
  var e = $("suErr"), em = $("suE").value.trim(), pw = $("suK").value; e.textContent = "";
  if (!/^\S+@\S+\.\S+$/.test(em)) { e.textContent = "Escribí tu correo."; $("suE").focus(); return }
  if (pw.length < 6) { e.textContent = "La contraseña necesita al menos 6 caracteres."; $("suK").focus(); return }
  ponPaso(2, true);
}
cont.onclick = sigue;
$("suK").addEventListener("keydown", function (e) { if (activa && e.key === "Enter" && pasoN === 1) { e.preventDefault(); sigue() } });
$("entAtras").onclick = function () { $("suErr").textContent = ""; ponPaso(1, true) };
/* Si al crear la cuenta el aviso es del correo o de la contraseña, se vuelve al paso 1, que es donde están. Y el «Falta tu país» no se queda pegado. */
new MutationObserver(function () {
  var t = $("suErr").textContent;
  if (activa && pasoN === 2 && !conSesion() && /correo|contraseña/i.test(t)) ponPaso(1, true);
  else if (activa) acomoda(true);
}).observe($("suErr"), { childList: true, characterData: true, subtree: true });
new MutationObserver(function () { if (activa) acomoda(true) }).observe($("aErr"), { childList: true, characterData: true, subtree: true });
new MutationObserver(function () { if (/^Falta tu país/.test($("suErr").textContent) && $("suC").value) $("suErr").textContent = ""; if (activa) acomoda(true) }).observe($("suMon"), { childList: true, characterData: true, subtree: true });
new MutationObserver(function () { if (signup.classList.contains("on")) ponPaso(pasoN, true) }).observe($("suG"), { attributes: true, attributeFilter: ["hidden"] });

/* ---------- Medidas y momentos ---------- */
var T0 = Date.now(), cap = false, relojPaso = 0, dedo0 = false, quitaPend = false, traga = 0, relojDedo = 0, YA = false; try { YA = sessionStorage.getItem("citaly_ent") === "1" } catch (e) {}
function yaSalio() { try { sessionStorage.setItem("citaly_ent", "1") } catch (e) {} }
var activa = false, estado = "", revelada = false, logoListo = false, pendiente = "", relojes = [], escribe = false, relojFoco = 0, yAhora = null;
function en(ms, f) { relojes.push(setTimeout(f, ms)) }
function hojaDe(e) { return e === "entrar" ? auth : signup }
function medir(pleno) {
  var W = innerWidth, A = innerHeight, marco = !pleno && W >= 720 && A >= 560;
  var w = pleno ? W : marco ? fija((A - 56) * .462, 360, 390) : Math.min(W, 520), h = marco ? Math.min(844, A - 56) : A, st = H.style;
  H.classList.toggle("entMarco", marco); H.classList.toggle("entBajo", h < 700);
  st.setProperty("--ex", (W - w) / 2 + "px"); st.setProperty("--ey", (A - h) / 2 + "px"); st.setProperty("--ew", w + "px"); st.setProperty("--eh", h + "px"); st.setProperty("--er", marco ? "46px" : "0px"); st.setProperty("--u", w / 100 + "px");
  F.style.setProperty("--u", w / 100 + "px"); F.style.setProperty("--alto", h + "px"); F.style.setProperty("--tope", marco ? "14px" : "0px");
  var b = M.querySelector("b");
  F.style.setProperty("--mx", ((w - M.offsetWidth * 1.6) / 2 - M.offsetLeft) + "px"); F.style.setProperty("--my", (h * .45 - M.offsetHeight * 1.6 / 2 - M.offsetTop) + "px"); F.style.setProperty("--mitad", ((b.offsetWidth + 8) / 2) + "px");
  return { w: w, h: h, u: w / 100 };
}
/* Acomoda la hoja al alto de lo que tiene adentro. `mover`: que suba o baje suave desde donde estaba. */
function acomoda(mover) {
  if (!activa || estado === "splash" || !estado) return;
  var m = medir(), sec = hojaDe(estado); if (!sec.classList.contains("on")) return;
  var ola = 9 * m.u, fila = M.offsetTop + 34 + 14, minimo = fila + ola * .6, wrap = sec.querySelector(".wrap");
  sec.style.height = "auto"; wrap.style.height = "auto"; var alto = wrap.scrollHeight; sec.style.height = ""; wrap.style.height = "";
  var y = escribe ? minimo : Math.max(minimo, m.h - alto), antes = yAhora;
  H.style.setProperty("--y", y + "px"); F.style.setProperty("--y", y + "px"); yAhora = y;
  var libre = y - ola - fila, d = $("entD-" + estado);
  d.style.bottom = (m.h - y + ola + 12) + "px"; d.classList.toggle("corto", libre < 158); d.classList.toggle("nada", libre < 88);
  if (aros) F.style.setProperty("--sa", fija((y - ola) / (80 * m.u), .45, 1));
  F.style.setProperty("--se", fija((y - ola) / (80 * m.u), .6, 1.15)); F.style.setProperty("--sc", fija((y - ola) / (94 * m.u), .6, 1.12)); F.style.setProperty("--sn", fija((y - ola) / (94 * m.u), .42, 1));
  if (mover && !quieto && antes != null && Math.abs(antes - y) > 1 && sec.animate) sec.animate([{ transform: "translateY(" + (antes - y) + "px)" }, { transform: "none" }], { duration: 620, easing: "cubic-bezier(.32,.72,0,1)" });
}
/* Los renglones de la hoja entran uno tras otro. */
function entran(sec, espera) {
  if (quieto) return;
  var lista = [].slice.call(sec.querySelectorAll(".card>*")).concat([].slice.call(sec.querySelectorAll(".wrap>p"))).filter(function (h) { return h.offsetParent !== null && !h.classList.contains("entOjo") });
  lista.sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top });
  lista.forEach(function (h, j) { if (h.animate) h.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 520, delay: espera + j * 34, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" }) });
}
function pon(e, mover, intro) {
  var antes = estado; estado = e; H.setAttribute("data-ent", e);
  ["entrar", "crear", "negocio"].forEach(function (k) { $("entD-" + k).setAttribute("aria-hidden", k !== e) });
  var sec = hojaDe(e), m = medir(), yViejo = yAhora;
  acomoda(false);
  if (quieto || !sec.animate) return;
  if (intro) sec.animate([{ transform: "translateY(" + (m.h - yAhora + 12 * m.u) + "px)" }, { transform: "none" }], { duration: 780, delay: 320, easing: "cubic-bezier(.32,.72,0,1)", fill: "backwards" });
  else if (mover && yViejo != null && Math.abs(yViejo - yAhora) > 1) sec.animate([{ transform: "translateY(" + (yViejo - yAhora) + "px)" }, { transform: "none" }], { duration: 620, easing: "cubic-bezier(.32,.72,0,1)" });
  if (antes !== e) entran(sec, intro ? 640 : 180);
}
function paraPlaceholders(si) { for (var k in PH) { var el = $(k); if (!el) continue; if (si) { if (!(k in PH0)) PH0[k] = el.getAttribute("placeholder"); el.setAttribute("placeholder", PH[k]) } else if (k in PH0) { if (PH0[k] == null) el.removeAttribute("placeholder"); else el.setAttribute("placeholder", PH0[k]) } } }
function prende() { if (activa) return; activa = true; H.classList.add("ent", "entok"); paraPlaceholders(true); medir() }
function apaga() {   // ya entró: la app queda como siempre
  clearTimeout(relojPaso); relojPaso = 0;
  if (!activa) return; activa = false; relojes.forEach(clearTimeout); relojes = [];
  H.classList.remove("ent", "entok", "entIntro", "entListo", "entEspera", "entQuieto", "entMarco", "entBajo"); H.removeAttribute("data-ent"); paraPlaceholders(false);
  estado = ""; yAhora = null; revelada = true; escribe = false;
}
/* Con sesión abierta: entrada corta encima de la agenda. La agenda ya está debajo y no espera. La capa SÍ recibe los toques:
   el primero solo la quita y no llega a lo que tapa (antes pasaba de largo y confirmaba una cita sin verla; dictamen 16c152d). */
/* El toque que quita la capa NUNCA llega a lo que tapa (dictámenes 16c152d y fd8e654). En una pantalla táctil el clic nace al SOLTAR
   el dedo, no al ponerlo: por eso la capa no se quita mientras haya un dedo puesto (aunque ya se haya desvanecido o le toque irse sola),
   y el clic de ese toque se traga aunque caiga fuera de ella. */
function quitaCap(cambioPantalla) {
  if (!cap) return;   // pudo quedar una retirada programada antes de volver a Iniciar sesión
  if (dedo0 && !cambioPantalla) { quitaPend = true; return }
  if (!dedo0) D.removeEventListener("touchstart", protegeContacto, true);
  quitaPend = false; cap = false; relojes.forEach(clearTimeout); relojes = []; H.classList.remove("entCap", "entIntro"); H.removeAttribute("data-ent"); F.classList.remove("fuera"); estado = "" }
function corta() {
  var t = Date.now() - T0; relojes.forEach(clearTimeout); relojes = [];
  activa = false; revelada = true; logoListo = true; cap = true; yaSalio();
  D.addEventListener("touchstart", protegeContacto, { capture: true, passive: false });
  H.classList.remove("ent", "entok", "entEspera", "entMarco", "entBajo"); H.classList.add("entok", "entCap"); paraPlaceholders(false);
  H.classList.add("entQuieto"); medir(true); void F.offsetWidth; H.classList.remove("entQuieto");
  M.classList.add("arma");
  var tn = Math.max(t, 520), ts = Math.max(t + 200, 1050);
  en(tn - t, function () { M.classList.add("nombre") });
  en(ts - t, function () { H.classList.add("entIntro"); H.setAttribute("data-ent", "sale") });
  en(ts - t + 220, function () { F.classList.add("fuera") });
  en(ts - t + 580, quitaCap);
  // Si se interrumpe el último paso, la capa transparente tampoco debe atrapar la agenda.
  // Respetar el gesto en curso. Solo se quita cuando se hayan levantado todos los dedos.
  setTimeout(function(){ if(cap) quitaCap() }, 3100);
}
function quieta(e) {   // sin entrada: ya puesta en su lugar
  H.classList.add("entQuieto"); H.classList.remove("entIntro", "entEspera"); M.classList.add("arma", "nombre", "hecho");
  revelada = true; pon(e, false); void F.offsetWidth; H.classList.remove("entQuieto"); H.classList.add("entListo");
}
function revela() {   // el barrido: la noche cruza, las cintas vuelan y sube la hoja
  if (revelada || !pendiente) return; revelada = true; yaSalio();
  H.classList.remove("entEspera"); H.classList.add("entIntro"); pon(pendiente, false, true);
  en(1600, function () { H.classList.remove("entIntro"); H.classList.add("entListo") });
}
var tactil = false;
function suelta() {
  clearTimeout(relojDedo); if (!dedo0) return; dedo0 = false; tactil = false; traga = Date.now() + 700;
  if (!cap) D.removeEventListener("touchstart", protegeContacto, true);
  if (quitaPend) setTimeout(quitaCap, 260);   // la capa aguanta un momento más: el clic de ese toque cae en ella
}
function tragaClic(e) {   // el clic (o lo que el navegador saque de ese toque) no pasa
  if (!dedo0 && Date.now() > traga) return;
  e.preventDefault(); e.stopImmediatePropagation(); if (e.type === "click") traga = 0;
}
function adelanta() {   // un toque durante la entrada: lo que falta corre cuatro veces más rápido
  if (!cap && !dedo0) traga = 0;   // un gesto nuevo ya no pertenece a la capa
  if (cap) { relojes.forEach(clearTimeout); relojes = []; F.classList.add("fuera"); dedo0 = true; quitaPend = true; traga = Infinity; clearTimeout(relojDedo); relojDedo = setTimeout(suelta, 4000); return }
  if (!activa || H.classList.contains("entListo") || quieto) return;
  relojes.forEach(clearTimeout); relojes = []; logoListo = true; M.classList.add("arma", "nombre");
  if (!revelada && pendiente) { revelada = true; H.classList.remove("entEspera"); H.classList.add("entIntro"); pon(pendiente, false, true) }
  void F.offsetWidth;
  try { D.getAnimations().forEach(function (a) { if (a.effect && a.effect.getComputedTiming().iterations !== Infinity) a.updatePlaybackRate(4) }) } catch (e) {}
  if (revelada) en(560, function () { H.classList.remove("entIntro"); H.classList.add("entListo") });
}
/* Qué pantalla prendió la app. De aquí sale todo: este archivo no llama a show() ni a signup(). */
function mira() {
  var a = auth.classList.contains("on"), s = signup.classList.contains("on"), l = load.classList.contains("on");
  if (!a && !s && !l) {
    var enAgenda = !!$("main") && $("main").classList.contains("on");
    if (activa && estado === "splash" && !revelada && !quieto && !cap) {
      /* Con internet de verdad la app no salta directo a la agenda: entre el negocio y la mensualidad enseña un instante otra pantalla
         (la de pago). Antes eso apagaba la entrada y la corta no salía nunca (dictamen 16c152d). Ahora se espera un momento a la agenda. */
      if (enAgenda) { clearTimeout(relojPaso); relojPaso = 0; corta() }
      else if (!relojPaso) relojPaso = setTimeout(function () { relojPaso = 0; if (cap || !activa) return; if ($("main") && $("main").classList.contains("on")) corta(); else apaga() }, 900);
      return;
    }
    if (!cap) apaga();
    return;
  }
  clearTimeout(relojPaso); relojPaso = 0;
  if (cap) quitaCap(true);   // retirar la capa antes del saludo, conservando la protección del gesto
  if (l) { if (!activa && revelada) return; return }      // esperando: se queda como está
  prende();
  if (s) { signup.classList.toggle("entSolo", conSesion()); if (conSesion()) { pasoN = 2; teniaSesion = true } else if (teniaSesion) { pasoN = 1; teniaSesion = false } signup.classList.toggle("entP1", pasoN === 1 && !conSesion()); signup.classList.toggle("entP2", pasoN === 2 || conSesion()); $("entPasoN").textContent = conSesion() ? "Falta un paso" : "Paso " + pasoN + " de 2"; $("entPasoT").textContent = signup.classList.contains("entP1") ? "Tu cuenta" : "Tu negocio"; marcaTipos() }
  var e = a ? "entrar" : signup.classList.contains("entP1") ? "crear" : "negocio";
  if (!revelada) { pendiente = e; H.classList.add("entEspera"); if(!logoListo){clearTimeout(relojRescate);relojRescate=setTimeout(rescatarFormulario,3400)} if (quieto) quieta(e); else if (logoListo) revela(); return }
  if (!H.classList.contains("entListo") && !H.classList.contains("entIntro")) { quieta(e); return }
  if (e !== estado) pon(e, true); else acomoda(true);
}
[auth, signup, load].concat([].slice.call(D.querySelectorAll(".screen"))).forEach(function (sc, i, t) { if (t.indexOf(sc) === i) new MutationObserver(mira).observe(sc, { attributes: true, attributeFilter: ["class"] }) });

addEventListener("resize", function () { if (cap) { medir(true); return } if (!activa) return; H.classList.add("entQuieto"); if (estado === "splash" || !estado) medir(); else acomoda(false); void F.offsetWidth; H.classList.remove("entQuieto") });
D.addEventListener("pointerdown", adelanta, true);
// El límite de 4 s rescata un pointerdown huérfano. Con contacto real esperamos al último dedo.
function protegeContacto(e) {
  if (!dedo0) return;
  tactil = true; clearTimeout(relojDedo);
  if (e.cancelable) e.preventDefault();   // impedir el clic de compatibilidad incluso si cambia la pantalla
}
["pointerup", "pointercancel"].forEach(function (t) { addEventListener(t, function () { if (dedo0 && !tactil) suelta() }, true) });
["touchend", "touchcancel"].forEach(function (t) { addEventListener(t, function (e) { if (dedo0 && !e.touches.length) suelta() }, true) });
addEventListener("blur", suelta);
D.addEventListener("visibilitychange", function () { if (D.hidden) suelta() });
["click", "auxclick", "contextmenu", "dblclick"].forEach(function (t) { addEventListener(t, tragaClic, true) });
if (dedo) {   // en el teléfono, al escribir, la hoja sube para que el teclado no tape el campo
  D.addEventListener("focusin", function (e) { if (activa && e.target.matches && e.target.matches("#auth input,#signup input")) { clearTimeout(relojFoco); if (!escribe) { escribe = true; acomoda(true) } } });
  D.addEventListener("focusout", function () { clearTimeout(relojFoco); relojFoco = setTimeout(function () { if (escribe) { escribe = false; acomoda(true) } }, 160) });
}

/* El acceso dispone de su propio rescate si la sesión tarda o la animación se interrumpe.
   Nunca se cambia el estado de la cuenta desde la portada. */
window.salirDePortada=function(){
  if(cap||!activa||revelada&&estado!=="splash")return;
  pendiente="";logoListo=true;revelada=true;apaga();
};
var relojRescate;
function rescatarFormulario(){
  if(activa && H.classList.contains("entEspera") && pendiente && !cap &&
      (auth.classList.contains("on") || signup.classList.contains("on"))){
    relojes.forEach(clearTimeout);relojes=[];logoListo=true;yaSalio();quieta(pendiente)
  }
}
function arrancar(){
/* ---------- Arranque ---------- */
var enCarga = load.classList.contains("on") || (!auth.classList.contains("on") && !signup.classList.contains("on") && !D.querySelector(".screen.on"));
var tarde = !H.classList.contains("ent");   // index.html ya se cansó de esperar este archivo y enseñó la pantalla de siempre
if (YA) { revelada = true; logoListo = true; H.classList.remove("ent"); H.classList.add("entok"); mira(); return }   // en esta apertura ya salió: no se repite al recargar
if (!enCarga && !auth.classList.contains("on") && !signup.classList.contains("on")) {
  if (!tarde && !YA && !quieto && $("main") && $("main").classList.contains("on")) { H.setAttribute("data-ent", "splash"); estado = "splash"; T0 = Date.now(); corta(); return }   // la agenda ya abrió y este archivo llegó a tiempo: entrada corta
  H.classList.remove("ent"); H.classList.add("entok"); revelada = true; logoListo = true; return }   // ya está adentro de la app: no hay nada que vestir. Si después cierra sesión, sale puesta y sin entrada
if (tarde) { revelada = true; logoListo = true; H.classList.add("entok"); mira(); return }   // llegó tarde: se pone quieta, sin entrada
prende();
if (quieto) { revelada = false; logoListo = true; H.setAttribute("data-ent", "splash"); M.classList.add("arma", "nombre", "hecho"); mira(); return }
H.setAttribute("data-ent", "splash"); estado = "splash"; H.classList.add("entQuieto"); medir(); void F.offsetWidth; H.classList.remove("entQuieto");
en(160, function () { M.classList.add("arma") });
en(1060, function () { M.classList.add("nombre") });
if (aros) en(1430, function () { F.classList.add("despliega") });
en(1800, function () { logoListo = true; if (pendiente) revela() });
if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { if (activa && estado === "splash") medir() });
mira();
}
if(!window.accesoCitaly || !window.accesoCitaly.visible()){
  arrancar();
  if(estado==="splash"||quieto)setTimeout(function(){
    if(!activa||!load.classList.contains("on")||H.getAttribute("data-ent")!=="splash")return;
    var aviso=D.createElement("div");aviso.className="entConectando";
    aviso.textContent="Comprobando tu sesión…";F.appendChild(aviso)
  },2500);
  // Resguardo independiente de la cola de animación si se pierde el fin del logo.
  window.addEventListener("pageshow",function(e){if(e.persisted)rescatarFormulario()});
  window.entradaIniciada=true;
}
})();
