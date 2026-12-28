/* Citaly · Apariencia de la app: claro, oscuro o automático, y UN color. Nada más.
   (27 dic 2026: se retiraron los temas, los fondos, los animados, el vidrio y Laca/Perla. La página de reservas tiene su propio estilo y no pasa por aquí.)
   Lo que un negocio traía guardado de antes (biz.uiAp con pack/bg/anim…, biz.uiTh) NO se toca al abrir: se ignora y la app se ve con el diseño base.
   Su color se conserva: el acento que había elegido o, si usaba un «color de la app» de los de antes, ese mismo color. */
var APA=(function(){
  var K="citaly_ap",R=document.documentElement,st={acc:""};
  var ACC=["#6c4cf5","#2f6df6","#0ea5c6","#12a05c","#f08a1c","#e5484d","#e0388f","#8a5a2b","#334155","#d4a017"];
  /* colores de la app de antes (biz.uiTh / citaly_theme) → el color que hoy les corresponde */
  var VIEJO={violeta:"#623df5",azul:"#196bf0",cielo:"#0a8ab8",verde:"#1a935b",naranja:"#eb640a",rojo:"#e31c2d",rosa:"#e7238e",grafito:"#4a5059"};
  function lsg(k){try{return localStorage.getItem(k)}catch(e){return null}}
  function lss(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}
  function lsr(k){try{localStorage.removeItem(k)}catch(e){}}
  function hex(c){return typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c)?c.toLowerCase():""}
  function load(){
    var raw=lsg(K);if(raw){try{var o=JSON.parse(raw)||{};st.acc=hex(o.acc);
      /* limpieza de este dispositivo: lo guardado por los temas de antes ya no sirve (incluida la foto de fondo, que podía pesar megas) */
      var lim=JSON.stringify(st);if(raw!==lim)lss(K,lim)}catch(e){}}
    lsr(K+"_foto");lsr("citaly_pmok")}
  function oscuro(){return typeof isDark==="function"?isDark():R.getAttribute("data-mode")==="dark"}
  function color(){if(st.acc)return st.acc;var t=lsg("citaly_theme")||"";return Object.prototype.hasOwnProperty.call(VIEJO,t)?VIEJO[t]:""}
  function rgb(h){var n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255]}
  function lum(c){var a=c.map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]}
  /* modo oscuro: el gris, el café o el azul marino de un logo no se leen sobre lo oscuro. El mismo color va en dos tonos:
     --acc (letras, íconos, marcas y gráficos) se aclara SOLO lo que falta para leerse sobre --soft (#241d45, contraste 4.5), y
     --accf (lo que va relleno con letra blanca encima: botones, tarjeta de hoy…) queda tal cual; solo uno casi negro sube a 2.2 para que el botón se distinga.
     Qué va relleno se dice en ios.css, bloque «Color en modo oscuro, y colores claros». El color guardado no cambia. */
  function hx(v){return "#"+v.map(function(x){return(x<16?"0":"")+x.toString(16)}).join("")}
  function claro(h,min){var v=rgb(h),k=lum([36,29,69])+.05,i=0;while((lum(v)+.05)/k<min&&i++<60)v=v.map(function(x){return Math.min(255,Math.floor(x+(255-x)*.04+1))});return hx(v)}
  /* color CLARO: la letra blanca encima no llega a 3 (naranja, mostaza y celeste de la hoja; un amarillo, un pastel o un blanco de marca). Solo a esos, en los dos modos:
     - la letra de encima de botones y chips va oscura, y el botón conserva su color (solo uno casi blanco baja a 1.25 contra la tarjeta, para que se distinga);
     - --acch: la tarjeta de hoy, el total del mes y Asistente IA siempre llevan letra blanca, así que ahí el color baja lo justo para que se lea (3);
     - en modo claro, además, las letras del color bajan lo justo para leerse sobre --soft (#efeafe, 3).
     Con cualquier otro color, en claro no se toca nada. */
  /* resta parejo: conserva el tono y no lo apaga (multiplicando, un amarillo salía verde oliva) */
  function hondo(h,max){var v=rgb(h),i=0;while(lum(v)+.05>max&&i++<64)v=v.map(function(x){return Math.max(0,x-4)});return hx(v)}
  function esClaro(h){return 1.05/(lum(rgb(h))+.05)<3}
  function delNegocio(){try{return typeof B!=="undefined"&&B?hex(B.color):""}catch(e){return ""}}
  function apply(){
    var m=lsg("citaly_mode");if(m==="light"||m==="dark")R.setAttribute("data-mode",m);else R.removeAttribute("data-mode");
    var c=color(),b=c||delNegocio(),cl=!!b&&esClaro(b),f="";
    if(b&&oscuro()){c=claro(b,4.5);f=claro(b,2.2)}
    else if(cl){c=hondo(b,(lum([239,234,254])+.05)/3);f=hondo(b,1.05/1.25)}
    if(f){R.style.setProperty("--accf",f);R.style.setProperty("--acct",c);R.style.setProperty("--acch",cl?hondo(f,.35):f);R.setAttribute("data-accf","")}
    else{["--accf","--acct","--acch"].forEach(function(v){R.style.removeProperty(v)});R.removeAttribute("data-accf")}
    if(c){R.style.setProperty("--acc",c);R.style.setProperty("--accink",cl?"#1a1530":"#fff")}else R.style.removeProperty("--accink")}
  function ap2(){if(typeof applyTheme==="function")applyTheme();else apply()}
  function save(){
    lss(K,JSON.stringify(st));lss("citaly_theme","neg");
    try{if(typeof B!=="undefined"&&B&&typeof saveBiz==="function"){var p={acc:st.acc},n={};
      if(JSON.stringify(B.uiAp||{})!==JSON.stringify(p))n.uiAp=p;if(B.uiTh&&B.uiTh!=="neg")n.uiTh="neg";
      for(var k in n){saveBiz(n);break}}}catch(e){}}
  function html(){
    var cur=lsg("citaly_mode")||"auto",c=color();
    return '<div class="nhd"><h2>Apariencia</h2><button type="button" class="nclose" id="apX" aria-label="Cerrar">✕</button></div>'
      +'<h3 class="apH">Claro u oscuro</h3><div class="chips" id="mdC">'+[["auto","Automático"],["light","Claro"],["dark","Oscuro"]].map(function(o){return '<button type="button" class="chip" data-md="'+o[0]+'" aria-pressed="'+(cur===o[0])+'">'+o[1]+'</button>'}).join("")+'</div>'
      +'<p class="mute small" style="margin:6px 0 0">Automático sigue lo que tenga tu teléfono.</p>'
      +'<h3 class="apH">Color</h3><div class="apAc" id="acC">'+ACC.map(function(x){return '<button type="button" class="apA" data-ac="'+x+'" aria-pressed="'+(c===x)+'" style="background:'+x+'" aria-label="Color '+x+'"></button>'}).join("")
      +'<label class="apA apCu" title="Otro color"'+(c&&ACC.indexOf(c)<0?' data-on="1"':'')+'><input type="color" id="acCu" value="'+(c||"#6c4cf5")+'" aria-label="Otro color"></label>'
      +'<button type="button" class="chip" data-ac="" aria-pressed="'+(!c)+'">El de mi negocio</button></div>'
      +'<p class="mute small" style="margin:8px 0 0">Es el color de los botones y de lo que está marcado en tu app. Tu página de reservas tiene su propio estilo.</p>'}
  function sheetUi(){sheet(html(),wire)}
  function refresh(){var s=document.getElementById("shC");if(!s||!document.getElementById("mdC"))return;s.innerHTML=html();wire()}
  function wire(){
    var $=function(i){return document.getElementById(i)};
    $("apX").onclick=function(){closeSheet()};
    $("mdC").onclick=function(e){var x=e.target.closest("[data-md]");if(!x)return;setMode(x.dataset.md);refresh()};
    $("acC").onclick=function(e){var x=e.target.closest("[data-ac]");if(!x)return;st.acc=hex(x.dataset.ac);save();ap2();refresh()};
    $("acCu").oninput=function(){st.acc=hex(this.value);ap2()};
    $("acCu").onchange=function(){st.acc=hex(this.value);save();ap2();refresh()}}
  /* dispositivo nuevo: toma el color guardado en el negocio (solo el color; lo demás de antes se ignora) */
  function fromBiz(){try{if(typeof B!=="undefined"&&B&&B.uiAp&&!lsg(K)){st.acc=hex(B.uiAp.acc);lss(K,JSON.stringify(st));apply()}}catch(e){}}
  load();
  return{apply:apply,sheet:sheetUi,fromBiz:fromBiz,st:function(){return st}}
})();
(function(){if(typeof applyTheme==="function"){var _at=applyTheme;applyTheme=function(){_at();APA.apply()};APA.apply()}})();
