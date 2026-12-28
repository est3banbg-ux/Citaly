/* Citaly · Menú de abajo. 27 dic 2026; encendido para todos el 28 dic 2026.
   La barra «Píldora líquida» con el «+» al centro (Cita, Cliente y Gasto), para el teléfono. Tiempos, curvas y rebotes medidos cuadro por cuadro (30 por segundo)
   contra el video de referencia; son los mismos de la muestra «Citaly más sencilla».
   - ENCENDIDO DE FÁBRICA en el teléfono. Para APAGARLO para todos: DEFECTO="" aquí abajo y subir menus.js?v= en index.html.
     Un solo teléfono puede ver la barra de antes con el enlace /app/?menu=normal (vale mientras esa página esté abierta).
     Si este archivo no carga, o el teléfono es viejo y no conoce color-mix(), queda la barra de siempre.
   - No toca datos, reglas, textos ni ids. Esconde los cuatro botones de siempre (siguen ahí y son los que cambian
     de sección) y dibuja la barra animada. En compu (1024 px o más) no hace nada.
   - Dentro de nav.tabs NO se usan div ni button: la app tiene reglas para «nav.tabs div» y «nav.tabs button», y go(v)
     les quita aria-current a todos los button de la barra. Por eso las piezas son span con role="button".
   - Colores: solo variables del tema y color-mix() de ellas (regla 17). Lo relleno usa --accf (el tono para letra blanca encima en
     modo oscuro; ver «Color en modo oscuro» en ios.css) y, si no está, --acc.
   - El abanico («+» abierto) se cierra solo si algo se abre encima (hoja, buscador, Studio) y con el botón «atrás» del teléfono.
   - Las posiciones van en «columnas», no en px: la barra cambia de ancho
     durante .32 s cuando el «+» se esconde en Números y Ajustes, a la vez que la animación.
   - Con «reducir movimiento», todo salta a su lugar. */
(function(){
"use strict";
var DEFECTO="liquida",TIPOS=["liquida"],TIPO=(/[?&]menu=([a-z]+)(?:&|$)/.exec(location.search)||[])[1];
if(TIPO!=="normal"&&TIPOS.indexOf(TIPO)<0)TIPO=DEFECTO;       /* un valor que no existe cuenta como si no viniera */
if(TIPOS.indexOf(TIPO)<0||window.CITALY_MENU)return;
/* Teléfonos sin color-mix() (iPhone con iOS 16.1 o menos, Chrome anterior al 111): ahí el «+» saldría blanco sobre blanco, así que
   se quedan con la barra de siempre. Tiene que decir window.CSS: más abajo este archivo tiene su propia variable CSS. */
try{if(!window.CSS.supports("color","color-mix(in srgb, red 50%, blue)"))return}catch(e){return}

/* ---------- movimiento ---------- */
function clamp(x,a,b){return Math.min(b===undefined?1:b,Math.max(a===undefined?0:a,x))}
function lerp(a,b,t){return a+(b-a)*t}
function outCubic(u){return 1-Math.pow(1-u,3)}
function inOutCubic(u){return u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2}
function n2(v){return +v.toFixed(2)}
function quieto(){try{return matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){return false}}
/* El resorte del video: se pasa 15 % a los 190 ms, vuelve y se asienta (rigidez 361, amortiguación 19,4). */
var W0=19,Z0=.51;
function resorte(t,w,z){w=w||W0;z=z||Z0;if(t<=0)return 0;var wd=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t))}
/* motor: una vuelta por cuadro para todo. Las pruebas ponen reloj.manual = true y adelantan el reloj con tic(). */
var reloj={ahora:function(){return performance.now()},lista:[],raf:0,manual:false};
function quita(a){var k=reloj.lista.indexOf(a);if(k>=0)reloj.lista.splice(k,1)}
function tic(now){reloj.lista.slice().forEach(function(a){if(reloj.lista.indexOf(a)>=0&&a.fn(now-a.t0,now)===false)quita(a)})}
function arranca(){if(reloj.manual||reloj.raf)return;function vuelta(){reloj.raf=0;tic(reloj.ahora());if(reloj.lista.length)reloj.raf=requestAnimationFrame(vuelta)}reloj.raf=requestAnimationFrame(vuelta)}
function corre(fn){var a={fn:fn,t0:reloj.ahora()};reloj.lista.push(a);arranca();return function(){quita(a)}}
function luego(fn,ms){return corre(function(t){if(t>=ms){fn();return false}})}

/* ---------- piezas comunes ---------- */
function $(q,r){return(r||document).querySelector(q)}
function $$(q,r){return[].slice.call((r||document).querySelectorAll(q))}
var UID=0;
function S(d){return'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+"</svg>"}
function boton(it,k,o,dentro){return'<span class="mb-mi'+(k===o.i?" mb-act":"")+'" role="button" tabindex="0" data-i="'+k+'" aria-label="'+it.label+'"'+(k===o.i?' aria-current="page"':"")+">"+(dentro||it.icon)+'<i class="mb-gl" hidden></i></span>'}
function botones(o){return o.items.map(function(it,k){return boton(it,k,o)}).join("")}
function prende(host,i,si){var b=$('.mb-mis .mb-mi[data-i="'+i+'"]',host);if(b)b.classList.toggle("mb-act",si)}
function solo(host,o,i){o.items.forEach(function(_,k){prende(host,k,k===i)})}

/* Borde de arriba de la barra con una muesca en U centrada en cx: media elipse de A × B que se une al borde con
   dos curvas suaves desde a px a cada lado (así se midió en el «Botón central» del video). */
function muesca(cx,A,B,a){
  var th=25*Math.PI/180,px=A*Math.cos(th),py=B*Math.sin(th),kk=(a-px)*.56,tx=A*Math.sin(th),ty=B*Math.cos(th),tl=Math.sqrt(tx*tx+ty*ty);tx/=tl;ty/=tl;
  function l(sg){return{x0:cx+sg*a,c1:cx+sg*(a-kk),c2x:cx+sg*(px+tx*kk*.7),c2y:py-ty*kk*.7,px:cx+sg*px}}
  var L=l(-1),D=l(1);
  return"L"+n2(L.x0)+" 0C"+n2(L.c1)+" 0 "+n2(L.c2x)+" "+n2(L.c2y)+" "+n2(L.px)+" "+n2(py)+"A"+A+" "+B+" 0 0 0 "+n2(cx)+" "+B+"A"+A+" "+B+" 0 0 0 "+n2(D.px)+" "+n2(py)+"C"+n2(D.c2x)+" "+n2(D.c2y)+" "+n2(D.c1)+" 0 "+n2(D.x0)+" 0"}
function forma(W,H,rr,m){return"M"+rr+" 0"+m+"L"+(W-rr)+" 0A"+rr+" "+rr+" 0 0 1 "+W+" "+rr+"L"+W+" "+(H-rr)+"A"+rr+" "+rr+" 0 0 1 "+(W-rr)+" "+H+"L"+rr+" "+H+"A"+rr+" "+rr+" 0 0 1 0 "+(H-rr)+"L0 "+rr+"A"+rr+" "+rr+" 0 0 1 "+rr+" 0Z"}

/* Píldora líquida con el «+» al centro, en una barra con la curva del «Botón central»: el «+» sobresale en la muesca
   y la gota pasa por debajo de él, recortada a la forma de la barra.
   La gota: la cabeza sale primero y frena suave (310 ms); la cola espera 130 ms y la alcanza en 390 ms. Son cuatro piezas
   (cabeza, cola, una barra fina y una gota en medio) fundidas con desenfoque de 7 px y un umbral.
   El «+»: gira a 135° con el resorte (se pasa hasta 155° y vuelve). Las opciones salen a los 17, 129 y 236 ms con un
   resorte más blando. Al cerrar se recogen en orden inverso, 120 ms cada una, y el «+» vuelve en 310 ms, sin rebote. */
var ABANICO=[[-61,-32],[0,-67],[61,-32]],SALE=[17,129,236],ENTRA=[127,67,0];
function hacer(host,o){
  var H=50,id=++UID,n=o.items.length,mitad=n/2,N=n+1,W=320,hu=0,tu=0,para=null,ang=0,abierto=false,cerrando=false,eligiendo=null,paraF=null;
  function col(i){return i<mitad?i+.5:i+1.5}               /* el «+» ocupa la columna del centro */
  host.innerHTML='<span class="mb"><i class="mb-som"></i><svg class="mb-goo" height="'+H+'" aria-hidden="true"><defs><clipPath id="mbc'+id+'"><path class="mb-cp"/></clipPath><linearGradient id="mbg'+id+'" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="320" y2="0"><stop offset="0" style="stop-color:var(--g1)"/><stop offset=".55" style="stop-color:var(--g2)"/><stop offset="1" style="stop-color:var(--g3)"/></linearGradient>'+
    '<filter id="mbf'+id+'" filterUnits="userSpaceOnUse" x="-40" y="-40" width="400" height="'+(H+80)+'" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="7"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10.3"/></filter></defs>'+
    '<path class="mb-bar"/><g clip-path="url(#mbc'+id+')"><g filter="url(#mbf'+id+')" fill="url(#mbg'+id+')"><rect class="mb-nk" y="'+(H-9)/2+'" height="9" width="0"/><circle class="mb-md" cy="'+H/2+'" r="9"/><circle class="mb-tl" cy="'+H/2+'" r="18"/><circle class="mb-hd" cy="'+H/2+'" r="20.5"/></g></g></svg>'+
    '<span class="mb-mis">'+o.items.map(function(it,k){return(k===mitad?'<span class="mb-hueco"></span>':"")+boton(it,k,o)}).join("")+"</span>"+
    '<span class="mb-cb" role="button" tabindex="0" aria-label="Agregar" aria-expanded="false"><span class="mb-pl">'+S('<path d="M12 5v14M5 12h14"/>')+"</span></span>"+
    '<span class="mb-fan">'+o.plus.map(function(p,k){return'<span class="mb-op" role="button" tabindex="-1" data-op="'+k+'" aria-label="'+p.label+'"><span class="mb-ol" aria-hidden="true">'+p.label+"</span>"+p.icon+"</span>"}).join("")+"</span></span>";
  var root=host.firstChild,hd=$(".mb-hd",host),tl=$(".mb-tl",host),md=$(".mb-md",host),nk=$(".mb-nk",host),svg=$(".mb-goo",host),cb=$(".mb-cb",host),pl=$(".mb-pl",host),fan=$(".mb-fan",host),ops=$$(".mb-op",host),q=ops.map(function(){return 0});
  function gota(){var hx=W*hu/N,tx=W*tu/N;hd.setAttribute("cx",n2(hx));tl.setAttribute("cx",n2(tx));md.setAttribute("cx",n2((hx+tx)/2));nk.setAttribute("x",n2(Math.min(hx,tx)));nk.setAttribute("width",n2(Math.abs(hx-tx)))}
  function abanico(){pl.style.transform="rotate("+n2(ang)+"deg)";
    ops.forEach(function(b,k){var s=q[k];b.style.transform="translate("+n2(ABANICO[k][0]*s-20)+"px, "+n2(ABANICO[k][1]*s-20)+"px) scale("+n2(.35+.65*Math.min(s,1.06))+")";
      b.style.opacity=n2(cerrando?clamp((s-.3)/.45):clamp(s*3));b.firstChild.style.opacity=n2(clamp((s-.75)*4));b.style.pointerEvents=abierto&&s>.8?"auto":"none"})}
  function estado(si,elegida){abierto=si;cb.setAttribute("aria-expanded",si);root.classList.toggle("mb-abierto",si);ops.forEach(function(b){b.tabIndex=si?0:-1});o.onAbre&&o.onAbre(si,elegida)}
  function todo(v){for(var k=0;k<q.length;k++)q[k]=v}
  fan.style.visibility="hidden";       /* cerrado, el abanico no existe para el lector de pantalla ni para el teclado */
  var api={
    layout:function(){W=host.clientWidth||320;svg.setAttribute("width",W);svg.setAttribute("viewBox","0 0 "+W+" "+H);$("linearGradient",host).setAttribute("x2",W);$("filter",host).setAttribute("width",W+80);var d=forma(W,H,20,muesca(W/2,33,28,44));$(".mb-bar",host).setAttribute("d",d);$(".mb-cp",host).setAttribute("d",d);gota();abanico()},
    fija:function(i){para&&para();hu=tu=col(i);solo(host,o,i);gota()},
    go:function(i){if(abierto)api.cerrar();para&&para();var h0=hu,t0=tu,u1=col(i);
      para=corre(function(t){hu=lerp(h0,u1,outCubic(clamp(t/310)));tu=lerp(t0,u1,inOutCubic(clamp((t-130)/390)));
        if(t>=85)prende(host,i,true);if(t>=200)o.items.forEach(function(_,k){if(k!==i)prende(host,k,false)});
        if(t>=520){hu=tu=u1;gota();return false}gota()})},
    esAbierto:function(){return abierto},
    abrir:function(){if(abierto)return;fan.style.visibility="visible";estado(true);cerrando=false;paraF&&paraF();ops.forEach(function(b){b.classList.remove("mb-pr")});
      var q0=q.slice(),a0=ang;if(quieto()){ang=135;todo(1);abanico();return}
      paraF=corre(function(t){ang=a0+(135-a0)*resorte(t/1000);
        q.forEach(function(_,k){var tt=t-SALE[k];q[k]=tt<=0?q0[k]:q0[k]+(1-q0[k])*resorte(tt/1000,17,.52)});abanico();
        if(t>1100){ang=135;todo(1);abanico();return false}})},
    cerrar:function(elegida){if(!abierto)return;if(eligiendo){eligiendo();eligiendo=null}
      if(fan.contains(document.activeElement))cb.focus();       /* el foco no se queda en una opción que ya no se ve */
      estado(false,elegida===true);cerrando=true;paraF&&paraF();var q0=q.slice(),a0=ang;
      function limpia(){ang=0;todo(0);cerrando=false;ops.forEach(function(b){b.classList.remove("mb-pr")});abanico();fan.style.visibility="hidden"}
      if(quieto()){limpia();return}
      paraF=corre(function(t){ang=a0*(1-outCubic(clamp(t/310)));
        q.forEach(function(_,k){var tt=t-ENTRA[k];q[k]=tt<=0?q0[k]:q0[k]*(1-Math.pow(clamp(tt/120),.8))});abanico();
        if(t>315){limpia();return false}})},
    /* la opción se marca un instante, el abanico se recoge y pasa lo que se eligió; un segundo toque no cuenta, y cerrar antes lo cancela */
    elige:function(k){if(!abierto||eligiendo)return;ops[k].classList.add("mb-pr");
      eligiendo=luego(function(){eligiendo=null;api.cerrar(true);o.onPlus&&o.onPlus(k)},quieto()?0:130)}};
  host.addEventListener("click",function(e){var t=e.target.closest(".mb-cb,.mb-op");if(!t)return;if(t===cb){abierto?api.cerrar():api.abrir()}else api.elige(+t.getAttribute("data-op"))});
  return api}

/* Arma un menú dentro de host. */
function crea(host,tipo,o){
  var m=hacer(host,o),cur=o.i;
  function marca(i){$$(".mb-mis .mb-mi",host).forEach(function(b,k){if(k===i)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")})}
  var api={tipo:tipo,host:host,
    actual:function(){return cur},
    go:function(i,avisa){if(i<0||i>=o.items.length)return;if(i===cur){if(avisa){m.cerrar&&m.cerrar();o.onGo&&o.onGo(i)}return}cur=i;marca(i);m.cerrar&&m.cerrar();if(quieto())m.fija(i);else m.go(i);if(avisa&&o.onGo)o.onGo(i)},
    layout:function(){m.layout()},
    abrir:function(){m.abrir&&m.abrir()},cerrar:function(){m.cerrar&&m.cerrar()},
    abierto:function(){return!!(m.esAbierto&&m.esAbierto())},
    globo:function(k,txt){var g=$('.mb-mis .mb-mi[data-i="'+k+'"] .mb-gl',host);if(g){g.hidden=!txt;g.textContent=txt}m.globo&&m.globo(k,txt)}};
  host.addEventListener("click",function(e){var b=e.target.closest(".mb-mi[data-i]");if(b)api.go(+b.getAttribute("data-i"),true)});
  host.addEventListener("keydown",function(e){if((e.key==="Enter"||e.key===" ")&&e.target.getAttribute&&e.target.getAttribute("role")==="button"){e.preventDefault();e.target.click()}});
  m.layout();m.fija(cur);
  if(window.ResizeObserver){var w=host.clientWidth;new ResizeObserver(function(){if(host.clientWidth!==w){w=host.clientWidth;m.layout()}}).observe(host)}
  else window.addEventListener("resize",function(){m.layout()});
  return api}

/* ---------- estilos: solo variables del tema ---------- */
var CSS=".mbh,.mb-velo{display:none}\n@media (max-width:1023px){\n"+
"html.mb-on nav.tabs>.mb-orig{display:none}\n"+
"html.mb-on nav.tabs{padding:0;align-items:center;right:16px;background:none;border-color:transparent;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none}\nhtml.mb-on .fab{display:none}\n"+
/* la caja mide 64 px y la barra 50: la franja transparente de arriba y abajo no se traga el toque */
"html.mb-on nav.tabs{pointer-events:none}\nhtml.mb-on nav.tabs>.mbh{pointer-events:auto}\n"+
/* el «+» sobresale de la barra: el acceso del asistente y el aviso de novedades suben */
"html.mb-on #iaPill,html.mb-on .nban{bottom:calc(112px + env(safe-area-inset-bottom,0px))}\n"+
"html.mb-on nav.tabs>.mbh{display:block;flex:1 1 0;min-width:0;position:relative}\n"+
/* abanico abierto: el velo y la barra pasan por encima del acceso del asistente (capa 31) */
"html.mb-on .mb-velo{display:block;position:fixed;top:0;right:0;bottom:0;left:0;z-index:33;background:color-mix(in srgb,#000 58%,transparent);opacity:0;pointer-events:none;touch-action:none;transition:opacity .2s ease-out}\n"+
"html.mb-on .mb-velo.mb-ve{opacity:1;pointer-events:auto}\nhtml.mb-abre nav.tabs{z-index:34}\n"+
/* los avisos de novedades y de versión nueva van en capas 40 y 41: con el abanico abierto se esconden para no taparlo */
"html.mb-abre .nban{visibility:hidden}\n"+
".mbh .mb{display:block;position:relative;width:100%;height:50px;font-family:inherit;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;--mbf:var(--accf,var(--acc));--g1:color-mix(in srgb,var(--mbf) 80%,#000);--g2:var(--mbf);--g3:color-mix(in srgb,var(--mbf) 80%,#fff)}\n"+
".mbh svg{display:block}\n.mbh [role=button]{cursor:pointer;-webkit-touch-callout:none}\n.mbh [role=button]:focus{outline:none}\n"+
".mbh .mb-goo{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}\n.mbh .mb-bar{fill:var(--card);stroke:color-mix(in srgb,var(--ink) 10%,transparent);stroke-width:1}\n"+
".mbh .mb-som{position:absolute;left:8px;right:8px;top:14px;bottom:2px;border-radius:16px;box-shadow:0 10px 30px -12px color-mix(in srgb,var(--ink) 35%,transparent)}\n"+
".mbh .mb-mis{position:relative;z-index:1;display:flex;height:100%;transition:opacity .2s}\n.mbh .mb-abierto .mb-mis{opacity:.45}\n.mbh .mb-hueco{flex:1 1 0}\n"+
".mbh .mb-mi{position:relative;flex:1 1 0;min-width:0;height:100%;display:grid;place-items:center;color:var(--mute);transition:color .08s linear}\n"+
".mbh .mb-mi svg{width:22px;height:22px;stroke-width:1.8}\n.mbh .mb-mi.mb-act{color:var(--accink,#fff)}\n.mbh .mb-mi.mb-act svg{stroke-width:2.2}\n"+
".mbh .mb-mi:focus-visible{outline:2px solid var(--acc);outline-offset:-8px;border-radius:14px}\n"+
".mbh .mb-gl{position:absolute;left:calc(50% + 5px);top:calc(50% - 20px);z-index:2;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:var(--acc2);color:#fff;font-size:10px;line-height:16px;font-weight:700;font-family:inherit;font-style:normal;text-align:center}\n.mbh .mb-gl[hidden]{display:none}\n"+
".mbh .mb-cb{position:absolute;left:50%;top:-1px;z-index:3;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(140deg,color-mix(in srgb,var(--mbf) 84%,#fff),var(--mbf));color:var(--accink,#fff);box-shadow:0 6px 18px color-mix(in srgb,var(--mbf) 45%,transparent);transition:transform .16s cubic-bezier(.23,1,.32,1)}\n"+
".mbh .mb-cb:active{transform:scale(.94)}\n.mbh .mb-cb:focus-visible,.mbh .mb-op:focus-visible{outline:2px solid var(--acc);outline-offset:3px}\n"+
".mbh .mb-pl{display:grid}\n.mbh .mb-pl svg{width:20px;height:20px;stroke-width:2.6}\n.mbh .mb-fan{position:absolute;left:50%;top:-1px;z-index:2;width:0;height:0}\n"+
".mbh .mb-op{position:absolute;left:0;top:0;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--card);color:var(--ink);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ink) 10%,transparent),0 6px 14px color-mix(in srgb,#000 30%,transparent);opacity:0;pointer-events:none;transition:background .13s,color .13s}\n"+
".mbh .mb-op svg{width:18px;height:18px;stroke-width:1.9}\n"+
".mbh .mb-ol{position:absolute;left:50%;bottom:calc(100% + 5px);transform:translateX(-50%);font-size:12px;font-weight:600;white-space:nowrap;color:#fff;text-shadow:0 1px 3px color-mix(in srgb,#000 55%,transparent);opacity:0}\n"+
/* las opciones se ven de 40 px y se tocan de 48 */
".mbh .mb-op::after{content:'';position:absolute;top:-4px;right:-4px;bottom:-4px;left:-4px;border-radius:50%}\n"+
".mbh .mb-op.mb-pr{background:var(--mbf);color:var(--accink,#fff)}\n}";

/* ---------- montaje dentro de la app ---------- */
function monta(){
  var nav=$("nav.tabs"),caja=nav&&[].slice.call(nav.children).filter(function(e){return e.tagName==="DIV"&&!e.classList.contains("side")})[0];
  var bots=caja?$$("button[data-v]",caja):[];
  if(bots.length<2||bots.length%2)return;
  function toca(id){var b=document.getElementById(id);if(b)b.click()}
  var plus=[
    {label:"Cita",id:"fab",icon:S('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>'),run:function(){toca("fab")}},
    {label:"Cliente",id:"cAdd",icon:S('<circle cx="10" cy="8" r="4"/><path d="M3 21c0-4 3-6 7-6 1.3 0 2.5.3 3.5.8M18 14v6M15 17h6"/>'),run:function(){var b=$('button[data-v="clientes"]',caja);if(b)b.click();toca("cAdd")}},
    {label:"Gasto",id:"addExp",icon:S('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>'),run:function(){toca("addExp")}}
  ].filter(function(p){return document.getElementById(p.id)});
  var st=document.createElement("style");st.id="mb-css";st.textContent=CSS;document.head.appendChild(st);
  var items=bots.map(function(b){return{label:b.textContent.replace(/\d+$/,"").trim(),icon:b.querySelector("svg").outerHTML.replace("<svg ",'<svg aria-hidden="true" ')}});
  var host=document.createElement("span"),velo=document.createElement("span"),R=document.documentElement;
  host.className="mbh";velo.className="mb-velo";caja.classList.add("mb-orig");
  nav.appendChild(host);nav.parentNode.appendChild(velo);       /* el velo va al final: entre #fab y nav.tabs rompería «.fab[hidden]+nav.tabs» */
  R.classList.add("mb-on");
  /* «Atrás» del teléfono cierra el abanico, igual que cierra una hoja. Al escoger una opción, la entrada del historial se le pasa a
     la hoja que se abre (sheet() no agrega otra si ya hay {sh:1}); así «atrás» nunca queda con un toque de más. */
  var dePop=false;
  function estH(k){try{return!!(history.state&&history.state[k])}catch(e){return false}}
  function hojaAbierta(){var s=document.getElementById("sh");return!!(s&&s.classList.contains("on"))}
  function hist(si,elegida){try{if(si){if(!estH("mb"))history.pushState({mb:1},"")}
    else if(!dePop&&estH("mb")){if(elegida)history.replaceState({sh:1},"");else history.back()}}catch(e){}}
  window.addEventListener("popstate",function(){if(menu.abierto()&&!estH("mb")){dePop=true;menu.cerrar();dePop=false}
    else if(!menu.abierto()&&estH("mb"))history.back()});       /* quedó debajo de una hoja que abrió la app sola: se salta */
  /* si algo se abre encima (hoja, buscador, editor de Studio), el abanico no se queda abierto detrás */
  function tapado(){var s=document.getElementById("srch");return hojaAbierta()||!!(s&&!s.hidden)||!!(stu&&stu.isConnected&&!stu.hidden)}
  var stu=null,ojo=new MutationObserver(function(){var e=document.getElementById("stuEd");
    if(e&&e!==stu){stu=e;ojo.observe(e,{attributes:true,attributeFilter:["hidden"]})}       /* el editor se arma escondido y se muestra después */
    if(menu.abierto()&&tapado())menu.cerrar()});
  ojo.observe(document.body,{childList:true});["sh","srch"].forEach(function(i){var e=document.getElementById(i);if(e)ojo.observe(e,{attributes:true,attributeFilter:["class","hidden"]})});
  function activa(){for(var k=0;k<bots.length;k++)if(bots[k].getAttribute("aria-current")==="page")return k;return-1}
  var menu=crea(host,TIPO,{i:Math.max(0,activa()),items:items,plus:plus,
    onGo:function(i){bots[i].click()},
    onPlus:function(k){plus[k].run();if(estH("sh")&&!hojaAbierta())history.back()},
    onAbre:function(si,elegida){hist(si,elegida);velo.classList.toggle("mb-ve",si);if(si)R.classList.add("mb-abre");else luego(function(){if(!menu.abierto())R.classList.remove("mb-abre")},quieto()?0:330)}});
  velo.addEventListener("click",function(){menu.cerrar()});
  document.addEventListener("keydown",function(e){if(!menu.abierto())return;if(e.key==="Escape"){menu.cerrar();return}
    /* con el abanico abierto, Tab da la vuelta entre el «+» y sus opciones */
    if(e.key==="Tab"){var L=[$(".mb-cb",host)].concat($$(".mb-op",host)),k=Math.max(0,L.indexOf(document.activeElement));e.preventDefault();L[(k+(e.shiftKey?L.length-1:1))%L.length].focus()}});
  /* si la app cambia de sección por otro lado (buscador, atajos, avisos), la barra la sigue */
  new MutationObserver(function(){var k=activa();if(k>=0)menu.go(k,false)}).observe(caja,{attributes:true,attributeFilter:["aria-current"],subtree:true});
  /* los globitos de pendientes de los botones de siempre se copian a la barra nueva */
  function globos(){bots.forEach(function(b,k){var g=b.querySelector(".badge"),t=g&&!g.hidden?g.textContent.trim():"";menu.globo(k,t);
    var m=$('.mb-mis .mb-mi[data-i="'+k+'"]',host);if(m)m.setAttribute("aria-label",items[k].label+(t?", "+t+(t==="1"?" aviso":" avisos"):""))})}
  globos();new MutationObserver(globos).observe(caja,{attributes:true,attributeFilter:["hidden"],childList:true,characterData:true,subtree:true});
  window.CITALY_MENU={tipo:TIPO,menu:menu,reloj:reloj,tic:tic};
}
monta();       /* este archivo va al final de index.html: la barra ya existe y así nunca se ve la de antes por un instante */
})();
