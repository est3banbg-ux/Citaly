/* Citaly · Ajustes en 6 grupos (estilo iPhone).
   Las filas de siempre (.set con sus ids, data-s y listeners) solo se movieron a la página de su grupo
   dentro de #v-ajustes: openSet(), atajos, buscador global (Ctrl K), primeros pasos y avisos siguen igual.
   Aquí solo: abrir/cerrar la página de un grupo (con el botón atrás del celular, como las hojas),
   esconder un grupo sin filas visibles, el puntito de Novedades y el buscador de ajustes (CITALY.fz). */
(function(){
  var V=document.getElementById("v-ajustes"),M=document.getElementById("main");if(!V||!M)return;
  var hub=document.getElementById("ajHub"),res=document.getElementById("ajRes"),q=document.getElementById("ajQ"),cur=null,shown=[];
  function wide(){return matchMedia("(min-width:1024px)").matches}
  function pg(g){return document.getElementById("ajPg-"+g)}
  function gBtn(g){return hub.querySelector('[data-g="'+g+'"]')}
  function focus(el){setTimeout(function(){try{el&&el.focus({preventScroll:true})}catch(e){}},60)}
  function inert(){Array.prototype.forEach.call(V.querySelectorAll(".ajPg"),function(p){var off=p.dataset.g!==cur;if(p.inert!==off)p.inert=off;if(off)p.setAttribute("aria-hidden","true");else p.removeAttribute("aria-hidden")})}
  function mark(){inert();Array.prototype.forEach.call(hub.querySelectorAll("[data-g]"),function(b){if(b.dataset.g===cur)b.setAttribute("aria-current","true");else b.removeAttribute("aria-current")})}
  /* abrir un grupo: en el celular entra de la derecha y deja una entrada en el historial (el «atrás» lo cierra, igual que las hojas) */
  function open(g,quiet){var p=pg(g);if(!p)return;if(cur===g)return;if(cur)pg(cur).classList.remove("on");
    var vino=!!cur;cur=g;p.classList.add("on");M.classList.add("ajOn");mark();
    if(!wide()){p.scrollTop=0;if(!vino&&!quiet){try{history.pushState({ajg:g},"")}catch(e){}}focus(p.querySelector(".ajBk"))}}
  function shut(fromPop){if(!cur)return;var g=cur;pg(g).classList.remove("on");cur=null;M.classList.remove("ajOn");mark();
    focus(gBtn(g));if(!fromPop&&history.state&&history.state.ajg)history.back();if(wide())sync()}
  window.addEventListener("popstate",function(){if(cur&&!wide()&&!(history.state&&history.state.ajg))shut(true)});
  hub.addEventListener("click",function(e){var b=e.target.closest("[data-g]");if(b)open(b.dataset.g)});
  V.addEventListener("click",function(e){if(e.target.closest(".ajBk"))shut(false)});
  /* grupo sin filas visibles (por plan o módulo) = no se ofrece; puntito si Novedades tiene algo sin leer */
  function sync(){
    Array.prototype.forEach.call(hub.querySelectorAll("[data-g]"),function(b){var p=pg(b.dataset.g),n=p?[].filter.call(p.querySelectorAll(".set"),function(r){return !r.hidden}).length:0,h=!n;
      if(b.hidden!==h)b.hidden=h;if(h&&cur===b.dataset.g)shut(true)});
    var np=document.getElementById("newsPill"),d=hub.querySelector('[data-g="pln"] .ajDot');if(np&&d&&d.hidden!==np.hidden)d.hidden=np.hidden;
    /* compu: siempre hay un grupo abierto a la derecha */
    if(wide()&&!cur){var f=[].filter.call(hub.querySelectorAll("[data-g]"),function(b){return !b.hidden})[0];if(f)open(f.dataset.g,true)}}
  try{new MutationObserver(sync).observe(V,{attributes:true,attributeFilter:["hidden"],subtree:true})}catch(e){}
  try{matchMedia("(min-width:1024px)").addEventListener("change",function(m){if(!m.matches&&cur){pg(cur).classList.remove("on");cur=null;M.classList.remove("ajOn");mark()}sync()})}catch(e){}
  mark();sync();
  /* ---------- buscador de ajustes ---------- */
  function txt(el){if(!el)return"";var t=el.cloneNode(true);Array.prototype.forEach.call(t.querySelectorAll(".lk"),function(x){x.remove()});return t.textContent.replace(/\s+/g," ").trim()}
  function all(){var L=[];Array.prototype.forEach.call(V.querySelectorAll(".ajPg"),function(p){var gn=txt(p.querySelector(".ajT"));
    Array.prototype.forEach.call(p.querySelectorAll(".set"),function(r){if(r.hidden)return;var ic=r.querySelector(".ic");
      L.push({r:r,t:txt(r.querySelector(".m b")),s:txt(r.querySelector(".m span:not(.lk)")),g:gn,ic:ic?ic.textContent:"⚙️",k:((window.SET_AL||{})[r.dataset.s]||"")})})});return L}
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  function draw(){var v=q.value.trim();
    if(!v){V.classList.remove("ajSr");res.hidden=true;res.innerHTML="";shown=[];return}
    V.classList.add("ajSr");res.hidden=false;
    shown=all().map(function(x){return [x,typeof CITALY!=="undefined"&&CITALY.fz?CITALY.fz(v,x.t+" "+x.s+" "+x.g+" "+x.k+" "+x.t):0]}).filter(function(x){return x[1]>0}).sort(function(a,b){return b[1]-a[1]}).map(function(x){return x[0]});
    res.innerHTML=shown.length?shown.map(function(x,i){return '<button type="button" class="ajR" data-n="'+i+'"><span class="ic">'+esc(x.ic)+'</span><span class="m"><b>'+esc(x.t)+'</b><span>'+esc(x.g)+(x.s?" · "+esc(x.s):"")+'</span></span>›</button>'}).join("")
      :'<p class="ajNo">No encontré «'+esc(v)+'». Probá con «precios», «fotos» o «horario».</p>'}
  q.addEventListener("input",draw);
  q.addEventListener("search",draw);
  q.addEventListener("keydown",function(e){if(e.key==="Escape"&&q.value){e.preventDefault();q.value="";draw()}else if(e.key==="Enter"&&shown[0]){e.preventDefault();shown[0].r.click()}});
  res.addEventListener("click",function(e){var b=e.target.closest("[data-n]");if(!b)return;var x=shown[+b.dataset.n];if(x)x.r.click()});
  window.AJ={open:open,close:function(){shut(false)},cur:function(){return cur}};
})();
/* ---------- Asistente de WhatsApp en el número del negocio (26 dic) ----------
   Apagado de fábrica: un negocio sin subs.asist no tiene fila, ni sale en el buscador ni en los atajos, y no se baja nada.
   subs/ lo escribe solo el admin: el dueño no puede prendérselo. En true, la fila sale. En false (se lo quitaron), la fila sigue
   y dice «Apagado», para que el dueño lo sepa y pueda desconectar su número. El equipo no la ve.
   Todo lo demás vive en app/asistente.js y app/asistente.css, que se bajan solo al abrir la pantalla.
   Va aquí, y no en index.html, para no tocar ningún archivo que cambia la noche de cobros. */
(function(){
  if(typeof render!=="function"||typeof openSet!=="function")return;
  var carga=null;
  window.awaOn=function(){return !!(SUB&&SUB.asist===true&&ROL!=="equipo")};
  window.awaOff=function(){return !!(SUB&&SUB.asist===false&&ROL!=="equipo")};
  function fila(){var r=document.querySelector('.set[data-s="awa"]'),AL=window.SET_AL||{};
    if(!awaOn()&&!awaOff()){if(r)r.remove();delete AL.awa;return}
    AL.awa="asistente whatsapp bot automatico contestar responder preguntas clientes conectar numero pendientes";
    if(!r){var w=document.querySelector('.set[data-s="waa"]');if(!w)return;
      r=document.createElement("button");r.className="set";r.dataset.s="awa";r.innerHTML='<span class="ic">💬</span><span class="m"><b>Asistente de WhatsApp</b><span></span></span>›';
      r.onclick=function(){openSet("awa")};w.parentNode.insertBefore(r,w.nextSibling)}
    var t=awaOn()?"Contesta en tu número lo que te preguntan":"Apagado por ahora",s=r.querySelector(".m>span");if(s.textContent!==t)s.textContent=t}
  window.awaOpen=function(){if(window.AWA){window.AWA.open();return}if(carga)return;
    if(!document.getElementById("awaCss")){var l=document.createElement("link");l.id="awaCss";l.rel="stylesheet";l.href="asistente.css?v=1";document.head.appendChild(l)}
    carga=document.createElement("script");carga.src="asistente.js?v=2455a312-p2";
    carga.onload=function(){carga=null;if(window.AWA)window.AWA.open();else toast("No se pudo abrir. Probá otra vez.")};
    carga.onerror=function(){carga.remove();carga=null;toast("Sin conexión. Probá otra vez.")};document.body.appendChild(carga)};
  /* El aviso «Tu asistente necesita una respuesta» abre /app/?asistente=1 */
  function aviso(){if(!SUB||!B||!/[?&]asistente=1(&|$)/.test(location.search))return;try{history.replaceState(null,"",location.pathname)}catch(e){}
    if((awaOn()||awaOff())&&subValid())setTimeout(awaOpen,300);else if(ROL==="equipo"&&SUB.asist===true)toast("Esa pregunta la contesta el dueño del negocio")}
  var _abre=openSet;openSet=function(s){if(s==="awa"){awaOpen();return}return _abre.apply(this,arguments)};
  var _dib=render;render=function(){var r=_dib.apply(this,arguments);try{fila();aviso()}catch(e){console.error(e)}return r};
  if(B&&SUB){fila();aviso()}
})();
