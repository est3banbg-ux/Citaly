/* Aviso de actualización de la app (15 dic 2026).
   Cuando se publica una versión que OBLIGA a recargar (cobros, permisos, reglas de Firebase), las sesiones que siguen abiertas lo
   notan y lo dicen con una franja y un botón «Actualizar». Nunca recarga sola: no interrumpe lo que la persona está haciendo.

   · La versión de ESTA sesión es el data-v de la etiqueta que carga este archivo, en app/index.html.
   · La versión publicada es {"v": N} en app/version.json.
   · En el repo las dos van iguales y se suben JUNTAS, solo cuando el cambio obliga a recargar (no en cada publicación).
     tools/pruebas/app/prueba_aviso_actualizacion.py revisa que calcen.

   Se revisa al abrir, al volver a la app, cada 15 minutos mientras está a la vista y cuando Firestore niega una escritura
   («No tienes permiso para hacer eso» es lo que ve una sesión vieja después de un cambio de reglas). No más de una vez cada
   5 minutos (cada 30 segundos si fue por una escritura negada). Lee un archivo de 10 bytes: no usa Firestore ni gasta nada. */
(function(){
  var tag=document.currentScript,yo=+(tag&&tag.getAttribute("data-v"))||0;
  if(!yo||typeof fetch!=="function")return;
  var CADA=15*6e4,MINIMO=5*6e4,MINIMO_NEGADO=3e4,ultima=0,nueva=0,callado=0,el=null;
  /* negado = viene de una escritura que las reglas negaron: se revisa antes y la franja sale aunque la hayan cerrado hace poco */
  function mira(negado){
    if(nueva){pinta(negado);return}
    var t=Date.now();if(document.hidden||t-ultima<(negado?MINIMO_NEGADO:MINIMO))return;ultima=t;
    fetch("version.json",{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(j){
      var v=j&&typeof j.v==="number"?j.v:0;if(v>yo){nueva=v;pinta(negado)}}).catch(function(){})}
  function pinta(negado){
    if(el||!document.body||(!negado&&Date.now()<callado))return;
    var n=document.getElementById("nBan");if(n)n.remove(); /* el aviso de novedades usa el mismo lugar */
    el=document.createElement("div");el.id="vBan";el.className="nban";el.style.zIndex="41";el.setAttribute("role","status");
    el.innerHTML='<span class="nbt"><b>Hay una versión nueva.</b> Actualizá para que todo te funcione bien.</span><button type="button" class="nbv" id="vBanV">Actualizar</button><button type="button" class="nbx" id="vBanX" aria-label="Más tarde">✕</button>';
    document.body.appendChild(el);
    var yoEl=el;requestAnimationFrame(function(){requestAnimationFrame(function(){yoEl.classList.add("on")})});
    document.getElementById("vBanV").onclick=function(){var bt=this;if(bt.disabled)return;bt.disabled=true;bt.textContent="Revisando…";
      listo().then(function(ok){if(ok){bt.textContent="Actualizando…";location.reload();return}
        bt.disabled=false;bt.textContent="Actualizar";
        var t=el&&el.querySelector(".nbt");if(t)t.innerHTML="<b>Se está guardando algo.</b> Esperá un momento y tocá Actualizar otra vez."})};
    document.getElementById("vBanX").onclick=function(){callado=Date.now()+CADA;el=null;yoEl.classList.remove("on");setTimeout(function(){yoEl.remove()},250)}}
  /* Nunca se recarga con algo a medio guardar (decisión del 15 dic): ni con un cobro en camino (window.citalyOcupado, lo define la app),
     ni con escrituras de Firestore sin confirmar (waitForPendingWrites). Si en 8 s no se confirma, no recarga. */
  function listo(){
    function ocupado(){try{return typeof window.citalyOcupado==="function"&&!!window.citalyOcupado()}catch(e){return true}}
    if(ocupado())return Promise.resolve(false);
    var d=null;try{d=window.db&&typeof window.db.waitForPendingWrites==="function"?window.db:null}catch(e){}
    if(!d)return Promise.resolve(true);
    return Promise.race([d.waitForPendingWrites().then(function(){return true},function(){return false}),new Promise(function(r){setTimeout(function(){r(false)},8000)})])
      .then(function(ok){return ok&&!ocupado()})}
  document.addEventListener("visibilitychange",function(){if(!document.hidden)mira(false)});
  setInterval(function(){mira(false)},CADA);
  setTimeout(function(){mira(false)},8000);
  /* errEs() es la función de la app que convierte cualquier error en su mensaje. Se envuelve aquí, sin tocar la app, para saber
     cuándo las reglas negaron algo: es la señal más clara de que esta sesión se quedó con una versión vieja. */
  if(typeof window.errEs==="function"){var antes=window.errEs;
    window.errEs=function(e){try{if(e&&e.code==="permission-denied")mira(true)}catch(x){}return antes.apply(this,arguments)}}
  window.citalyVersion={yo:yo,mira:mira};
})();
