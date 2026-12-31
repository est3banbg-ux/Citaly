/* Citaly · Agenda sencilla (opción; apagada de fábrica). 28 dic 2026. No toca el menú de abajo (app/menus.js): solo se acomoda encima de él.
   La pantalla de Agenda dibujada como la muestra «Citaly más sencilla»: el día arriba, cuánto falta para la próxima
   cita, el día en una línea, las citas en un renglón, los espacios libres, las atendidas juntas y, fija abajo, la
   tarjeta de la cita que sigue con sus dos botones.
   - Se enciende SOLO con el enlace de prueba /app/?sencilla=1 y solo en el teléfono (menos de 1024 px). Sin él este
     archivo ni se baja y la app queda idéntica.
   - Dibuja con los datos que la app ya tiene (JOBS, B, SEL). Confirmar, rechazar, editar, cambiar de estado y borrar
     llaman a las funciones de siempre (confJob, rejSheet, openJob y los controles de la lista de siempre, que sigue
     ahí, escondida). Cobrar en un toque guarda con savePays, la misma función de la hoja de pagos, y lo demás de
     cobros (abonos, quedó debiendo, cobro por WhatsApp, recibo) sigue en esa hoja. No toca reglas.
   - Nada se quita: lo demás de la Agenda de siempre (semana, mes, primeros pasos, resumen, cierre) queda al final,
     en «Semana, mes y más».
   - Colores: solo variables del tema y color-mix() (regla 17). Lo relleno usa --accf si existe. */
(function(){
"use strict";
if(!window.SN1||window.CITALY_SENCILLA)return;
/* teléfonos que no conocen color-mix() (iPhone con iOS 16.1 o menos, Chrome anterior al 111): se quedan con la Agenda de siempre,
   igual que el menú de abajo; aquí casi todos los rellenos salen de color-mix() y se verían sin fondo */
try{if(!window.CSS.supports("color","color-mix(in srgb, red 50%, blue)"))return}catch(e){return}
var NEC="renderAg go sheet closeSheet paySheet openJob confJob rejSheet rejOk waUrl msgFor calUrl dayJobs active paidOf dueOf valOf jNow crc tm ymd pd addD monday esc toast link share cierreTxt cierreSheet goJob".split(" ");
for(var q=0;q<NEC.length;q++)if(typeof window[NEC[q]]!=="function")return;

var R=document.documentElement,HE=false,MAS=false,PX=false,PXID="",REC={},RECID="",OF=null,SEM="",MES=null,ULT=["","",""],MIN=-1;
function $(id){return document.getElementById(id)}
function S(d){return'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+"</svg>"}
var I={tel:S('<path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>'),
  wa:S('<path d="M20.5 11.5a8.500 8.500 0 0 1-12.600 7.400L3.500 20.500l1.600-4.300a8.500 8.500 0 1 1 15.400-4.700z"/>'),
  asi:S('<path d="M12 3l1.900 5.100L19 10l-5.100 1.900L12 17l-1.900-5.100L5 10l5.100-1.900zM19 15.500l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z"/>'),
  bus:S('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>'),aba:S('<path d="M6 9l6 6 6-6"/>'),izq:S('<path d="M15 6l-6 6 6 6"/>'),der:S('<path d="M9 6l6 6-6 6"/>'),
  ok:S('<path d="M5 12.500l4.500 4.500L19 7"/>'),cam:S('<path d="M4 9h13l-3-3M20 15H7l3 3"/>'),pla:S('<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.5"/>'),
  comp:S('<path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),copia:S('<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>'),
  x:S('<path d="M6 6l12 12M18 6L6 18"/>'),nov:S('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500a2 2 0 0 0 4 0"/><circle cx="18.500" cy="5.500" r="2" fill="currentColor" stroke="none"/>'),cam2:S('<path d="M21 3L3 10.500l7.500 3L13.500 21z"/>')};

/* horas y cuánto falta, escritos como en la muestra */
function hr(m){var h=Math.floor(m/60),x=m%60;return[(h%12||12)+":"+(x<10?"0":"")+x,h<12?"a. m.":"p. m."]}
function hora(m){return hr(m).join(" ")}
function horaC(m){var h=Math.floor(m/60)%24,x=m%60;return(h%12||12)+(x?":"+(x<10?"0":"")+x:"")+(m===720?"":h<12?" a. m.":" p. m.")}
function falta(m){return m<1?"Ahora":m<60?m+"<i>min</i>":Math.floor(m/60)+"<i>h</i>"+(m%60?m%60+"<i>min</i>":"")}
function ahora(){var n=new Date();return n.getHours()*60+n.getMinutes()}
function may(s){s=String(s||"");return s.charAt(0).toUpperCase()+s.slice(1)}
function fechaL(s){var t=ymd(new Date());return(s===t?"Hoy, ":s===addD(t,1)?"Mañana, ":s===addD(t,-1)?"Ayer, ":"")+(s===t||s===addD(t,1)||s===addD(t,-1)?DN[pd(s).getDay()]:may(DN[pd(s).getDay()]))+" "+pd(s).getDate()+" de "+MN[pd(s).getMonth()]}
function fechaC(s){var t=ymd(new Date());return s===t?"Hoy, "+DN[pd(s).getDay()]+" "+pd(s).getDate():s===addD(t,1)?"Mañana, "+DN[pd(s).getDay()]+" "+pd(s).getDate():may(DN[pd(s).getDay()])+" "+pd(s).getDate()+" de "+MN[pd(s).getMonth()]}
function fin(j){return tm(j.time)+(+j.dur||60)}
function clave(j){return j._id+"|"+j.date+"|"+j.time}
function reservas(){return !!(B&&B.slug&&B.open!==false)}
function respuesta(j){return typeof waAns==="function"?waAns(j):""}
function noLlega(j){return active(j)&&j.st!=="Lista"&&respuesta(j)==="no"}
function persona(j){
  if(active(j)&&j.st!=="Lista"&&typeof prosOn==="function"&&prosOn().length&&typeof wkOf==="function"&&wkOf(j)<0)return "Sin asignar";
  return String(j.who||"").slice(0,40)}
function asignacion(j){var n=persona(j);return n?" · "+esc(n):""}

/* el día que se está viendo, repartido como en la muestra: la que sigue, las que faltan, las atendidas */
function modelo(){
  var t=ymd(new Date()),hoy=SEL===t,N=ahora(),L=dayJobs(SEL),act=L.filter(active),ls=act.filter(function(j){return j.st==="Lista"}),pen=act.filter(function(j){return j.st!=="Lista"}),fue=L.filter(function(j){return!active(j)}),x=null,paso=[];
  if(hoy){paso=pen.filter(function(j){return fin(j)<=N});x=pen.filter(function(j){return fin(j)>N})[0]||null;if(!x&&paso.length){x=paso[0];paso=paso.slice(1)}}
  var h=(B.hours||[])[pd(SEL).getDay()];
  return{t:t,hoy:hoy,N:N,L:L,act:act,ls:ls,pen:pen,fue:fue,x:x,paso:paso,re:pen.filter(function(j){return j!==x&&paso.indexOf(j)<0}),h:h,ab:!!(h&&h.on)}}

/* tramos libres del día, con las mismas reglas de reservas que usa el asistente (iaLibres): [inicio, fin] en minutos */
function tramos(){
  try{if(!reservas()||typeof iaLibres!=="function"||SEL<ymd(new Date()))return[];
    var ds=(B.services||[]).map(function(s){return+s.d||0}).filter(function(x){return x>0}),dur=ds.length?Math.min.apply(null,ds):60;
    var L=iaLibres(SEL,dur).map(tm),sp=Array.isArray(B.fixed)&&B.fixed.length?0:([30,60,90,120].indexOf(+B.slot)>=0?+B.slot:30),out=[];
    L.forEach(function(m){var u=out[out.length-1];if(u&&sp&&m-u[2]===sp){u[1]=m+dur;u[2]=m}else out.push([m,m+dur,m])});
    return out.map(function(u){return[u[0],u[1]]})}catch(e){return[]}}

function fila(j){
  var t=hr(tm(j.time)),id=esc(j._id),sub=esc((j.items||[]).join(" + ")||"—")+asignacion(j),wa=respuesta(j),d=dueOf(j),nc=ncAmt(j),der;
  if(j.st==="Por confirmar"&&wa!=="no")der=j.tel?'<a class="sn-pil" data-a="conf" data-i="'+id+'" target="_blank" rel="noopener" href="'+esc(waUrl(j.tel,msgFor("conf",j)))+'">Confirmar</a>':'<button type="button" class="sn-pil" data-a="conf" data-i="'+id+'">Confirmar</button>';
  else der=!active(j)?'<em class="sn-no">'+esc(j.st)+"</em>":d?'<em class="sn-de">Debe '+esc(crc(d))+"</em>":'<em'+(j.st==="Lista"?' class="sn-hec"':"")+">"+esc(crc(valOf(j)))+"</em>";
  return'<div class="sn-fi" data-a="abre" data-i="'+id+'" role="button" tabindex="0"><time>'+t[0]+"<small>"+t[1]+"</small></time><span><b>"+esc(j.cli||"Sin nombre")+"</b><small>"+sub+"</small>"+
    (nc?"<small>Sin cobrar "+esc(crc(nc))+"</small>":"")+
    (wa?'<small class="'+(wa==="si"?"sn-si":"sn-nn")+'">'+(wa==="si"?"Confirmó que llega":"Avisó que no puede llegar")+"</small>":"")+"</span>"+der+"</div>"}

function cabeza(){
  var av=$("av"),nd=$("newsDot"),ia=false;try{ia=typeof iaMano==="function"&&iaMano()&&typeof iaOpen==="function"}catch(e){}
  return'<button type="button" class="sn-lg" '+(reservas()?'data-a="comparte" aria-label="Compartir mi link de reservas"':'disabled aria-label="Reservas en línea no disponibles"')+'>'+(av?av.innerHTML:"")+'</button><button type="button" class="sn-fe" data-a="fecha" aria-haspopup="dialog"><b>'+esc(fechaC(SEL))+"</b>"+I.aba+"</button>"+
    (nd&&!nd.hidden?'<button type="button" class="sn-ic" data-a="nov" aria-label="Novedades">'+I.nov+"</button>":"")+
    (ia?'<button type="button" class="sn-ic" data-a="ia" aria-label="Pedirle algo al asistente">'+I.asi+"</button>":"")+'<button type="button" class="sn-ic" data-a="busca" aria-label="Buscar">'+I.bus+"</button>"}

function saludo(M){
  var x=M.x,p,h,sub="";
  if(x){var a=tm(x.time);
    if(noLlega(x)){p=esc(x.cli||"Tu cliente")+" avisó que no puede llegar";h=hora(a)}
    else if(a>M.N){p=esc(x.cli||"Tu próxima cita")+" llega en";h=falta(a-M.N)}
    else if(fin(x)>M.N){p=esc(x.cli||"Tu cita");h="Ahora"}
    else{p=esc(x.cli||"Sin nombre")+" · "+hora(a);h="Ya pasó"}}
  else if(M.hoy&&M.ls.length){var c=cierreTxt(SEL);p="Hoy entraron";h=esc(crc(c.tot));sub=M.ls.length+(M.ls.length===1?" cita atendida":" citas atendidas")+(c.due?" · te deben "+esc(crc(c.due)):"")}
  else{p=esc(fechaL(SEL));h=M.act.length+"<i>"+(M.act.length===1?"cita":"citas")+"</i>"}
  return'<div class="sn-gr"><p>'+p+"</p><h1>"+h+"</h1>"+(sub?"<h2>"+sub+"</h2>":"")+"</div>"}

/* el día en una línea: del horario de ese día, estirado si hay citas fuera de él */
function linea(M){
  var a=M.ab?tm(M.h.a):480,z=M.ab?tm(M.h.b):1080;
  M.act.forEach(function(j){a=Math.min(a,tm(j.time));z=Math.max(z,fin(j))});
  a=Math.floor(a/60)*60;z=Math.ceil(z/60)*60;if(z-a<120)z=a+120;
  function pos(m){return(m-a)/(z-a)*100}
  var mid=a<720&&z>720&&pos(720)>22&&pos(720)<78?720:Math.round((a+z)/120)*60;
  /* Cada cita necesita su propio botón. Si coinciden dos tramos, el segundo
     va en la primera fila libre, sin cambiar la hora ni el orden de la lista. */
  var fines=[],botones=M.act.map(function(j){
    var ini=pos(tm(j.time)),ancho=Math.min(100-ini,Math.max(2.4,(+j.dur||60)/(z-a)*100)),fila=0;
    while(fila<fines.length&&fines[fila]>ini+1e-7)fila++;
    fines[fila]=ini+ancho;
    return'<button type="button" class="'+(j.st==="Lista"?"sn-ls":j===M.x?"sn-sig":j.st==="Por confirmar"?"sn-pe":"")+'" style="top:'+(fila*42)+'px;left:'+ini.toFixed(4)+"%;width:"+ancho.toFixed(4)+'%" data-a="abre" data-i="'+esc(j._id)+'" aria-label="'+esc(j.cli||"Cita")+", "+hora(tm(j.time))+'"></button>'
  }).join("");
  return'<div class="sn-dia" style="--sn-extra:'+Math.max(0,fines.length-1)*42+'px">'+
    fines.map(function(_,f){return'<i class="sn-rie" style="top:'+(9+42*f)+'px"></i>'}).join("")+botones+
    (M.hoy&&M.N>=a&&M.N<=z?'<i class="sn-ya" style="left:'+pos(M.N).toFixed(2)+'%"></i>':"")+'<span style="left:0">'+horaC(a)+'</span><span style="left:'+pos(mid).toFixed(2)+'%">'+horaC(mid)+'</span><span style="left:100%">'+horaC(z)+"</span></div>"}

/* lo cobrado ese día, repartido por servicio y por forma de pago (solo lo que la app ya tiene guardado) */
function reparto(M){
  var g={},c=cierreTxt(SEL),COL=["var(--sn-af)","color-mix(in srgb,var(--acc) 45%,var(--ink))","var(--ok)","var(--acc2)","var(--ink)"];
  /* los mismos pagos que suma el cierre de la app (dayPays): así la barra y el número grande siempre calzan */
  var P=typeof dayPays==="function"?dayPays(SEL):M.ls.map(function(j){return{a:paidOf(j),j:j}}),vis={};
  P.forEach(function(q){var j=q.j||{},k=(j.items||[]).join(" + ")||"Sin servicio",id=j._id||j.id||k;if(q.a>0){g[k]=g[k]||[0,0];g[k][0]+=q.a;if(!vis[id]){vis[id]=1;g[k][1]++}}});
  var e=Object.keys(g).map(function(k){return[k,g[k][0],g[k][1]]}).sort(function(a,b){return b[1]-a[1]});if(!e.length)return"";
  var f=Object.keys(c.by).filter(function(k){return c.by[k]>0}).map(function(k){return esc(k||"Sin anotar")+" "+esc(crc(c.by[k]))}).join(" · ");
  return'<div class="sn-cie"><h2>De dónde salió</h2><div class="sn-rep" role="img" aria-label="Lo cobrado, repartido por servicio">'+e.map(function(x,i){return'<i style="flex:'+x[1]+";background:"+COL[i%5]+";animation-delay:"+(i*.07).toFixed(2)+'s"></i>'}).join("")+
    "</div><ul>"+e.map(function(x,i){return'<li><i style="background:'+COL[i%5]+'"></i><span>'+esc(x[0])+(x[2]>1?" <small>× "+x[2]+"</small>":"")+"</span><b>"+esc(crc(x[1]))+"</b></li>"}).join("")+"</ul>"+(f?'<p class="sn-fp">'+f+"</p>":"")+"</div>"}

function lista(M){
  var h="",x=M.x,onb=$("onb"),ot=JOBS.filter(function(j){return j.st==="Por confirmar"&&j.date!==SEL}).sort(function(a,b){return(a.date+a.time).localeCompare(b.date+b.time)});
  if(onb&&onb.innerHTML){var f=/te faltan? (\d+) pasos?/.exec(onb.textContent||"");h+='<button type="button" class="sn-avi" data-a="onb"><span><b>Primeros pasos</b>'+(f?" · te falta"+(f[1]==="1"?" 1 paso":"n "+f[1]+" pasos"):"")+"</span><em>Ver</em></button>"}
  ot.slice(0,3).forEach(function(j){h+='<button type="button" class="sn-avi sn-ca" data-a="ir" data-i="'+esc(j._id)+'"><span><b>'+esc(j.cli||"Reserva nueva")+"</b> por confirmar<small>"+esc(fechaC(j.date))+" · "+hora(tm(j.time))+"</small></span><em>Ver</em></button>"});
  if(ot.length>3)h+='<p class="sn-yn">y '+(ot.length-3)+" más por confirmar</p>";
  if(!M.act.length)return h+(M.fue.length?grupo(M):"")+pie(M);
  if(!x&&M.hoy&&M.ls.length)h+=reparto(M);
  if(M.paso.length)h+="<h2>Sin marcar</h2>"+M.paso.map(fila).join("");
  if(M.re.length)h+="<h2>"+(x?"Después":M.hoy?"Pendientes":"Citas")+"</h2>"+M.re.map(fila).join("");
  var T=tramos();
  if(T.length)h+='<button type="button" class="sn-hue" data-a="ofrece"><span><b>'+T.length+(T.length===1?" espacio libre":" espacios libres")+"</b> "+(M.hoy?"hoy":"ese día")+"</span><em>Ofrecerlos</em></button>";
  h+=grupo(M);
  if(M.ls.length||x)h+='<button type="button" class="sn-sua" data-a="cierre">Ver el cierre del día</button>';
  if(!x&&M.hoy){var fr=$("qd");fr=fr?(fr.textContent||"").replace(/^[^A-Za-zÁÉÍÓÚÑáéíóúñ¿¡«"]+/,"").trim():"";if(fr)h+='<p class="sn-fra">'+esc(fr)+"</p>"}
  return h+pie(M)}
function grupo(M){
  if(!M.ls.length&&!M.fue.length)return"";
  var v=M.ls.reduce(function(a,j){return a+valOf(j)},0),t=(M.ls.length?M.ls.length+(M.ls.length===1?" atendida":" atendidas")+" · "+esc(crc(v)):"")+(M.fue.length?(M.ls.length?" · ":"")+M.fue.length+" sin atender":"");
  return'<button type="button" class="sn-ab" aria-expanded="'+HE+'" data-a="alterna"><span>'+t+"</span>"+I.aba+"</button>"+(HE?M.ls.concat(M.fue).map(fila).join(""):"")}
function pie(){return'<button type="button" class="sn-ab sn-pm" aria-expanded="'+MAS+'" data-a="mas"><span>Semana, mes y más</span>'+I.aba+"</button>"}

/* la tarjeta fija de abajo: la cita que sigue con sus dos botones; se esconde con la ✕ y vuelve al tocar el renglón */
function tarjeta(M){
  var x=M.x;
  if(!M.act.length){
    if(SEL<M.t)return"";
    if(!reservas())return'<div class="sn-prox"><button type="button" class="sn-gra" data-a="agendar">Agendar</button></div>';
    return'<div class="sn-prox"><div class="sn-lnk"><span>'+esc(link().replace(/^https?:\/\//,""))+'</span><button type="button" class="sn-ic" data-a="copia" data-v="'+esc(link())+'" data-t="Link copiado ✓" aria-label="Copiar mi link">'+I.copia+
      '</button></div><div class="sn-dos"><button type="button" class="sn-gra" data-a="agendar">Agendar</button><button type="button" class="sn-gra" data-a="comparte">'+I.comp+"Compartir mi link</button></div></div>"}
  if(!x)return"";
  if(PXID!==x._id){PXID=x._id;PX=false}
  var id=esc(x._id),a=tm(x.time),no=noLlega(x);
  if(PX)return'<button type="button" class="sn-prox sn-mini" data-a="pmax" aria-label="Mostrar la próxima cita"><span><b>'+esc(x.cli||"Sin nombre")+"</b> · "+hora(a)+"</span>"+I.aba+"</button>";
  var pri,rec=x.tel&&M.hoy&&a-M.N>15&&!REC[clave(x)]&&!x.waR&&!x.waP,pag=+x.total>0&&Array.isArray(x.pays)&&x.pays.length&&paidOf(x)>=+x.total;
  if(no)pri='<button type="button" class="sn-gra" data-a="abre" data-i="'+id+'">Revisar la cita</button>';
  else if(x.st==="Por confirmar"){
    var cf=x.tel?'<a class="sn-gra" data-a="conf" data-i="'+id+'" target="_blank" rel="noopener" href="'+esc(waUrl(x.tel,msgFor("conf",x)))+'">'+I.ok+"Confirmar</a>":'<button type="button" class="sn-gra" data-a="conf" data-i="'+id+'">'+I.ok+"Confirmar</button>";
    pri=rejOk(x)?'<div class="sn-dos"><button type="button" class="sn-gra" data-a="rechazar" data-i="'+id+'">Rechazar</button>'+cf+"</div>":cf}
  else if(rec)pri='<div class="sn-dos"><button type="button" class="sn-gra" data-a="'+(pag?"terminar":"cobrar")+'" data-i="'+id+'">'+(pag?"Terminar":"Cobrar")+'</button><a class="sn-gra" data-a="recordar" data-i="'+id+'" target="_blank" rel="noopener" href="'+esc(waUrl(x.tel,msgFor("rec",x)))+'">'+I.wa+"Recordarle</a></div>";
  else pri='<button type="button" class="sn-gra" data-a="terminar" data-i="'+id+'">'+(pag?I.ok+"Terminar":I.pla+"Terminar y cobrar")+"</button>";
  return'<div class="sn-prox"><button type="button" class="sn-cer" data-a="pmin" aria-label="Esconder esta tarjeta">'+I.x+'</button><div class="sn-qu"><span data-a="abre" data-i="'+id+'"><b>'+esc(x.cli||"Sin nombre")+"</b><small>"+hora(a)+" · "+esc(crc(x.total))+(pag?" · ya pagó":"")+"</small><small>"+esc((x.items||[]).join(" + ")||"—")+asignacion(x)+"</small></span>"+
    (x.tel?'<a class="sn-ic" target="_blank" rel="noopener" href="'+esc(waUrl(x.tel,""))+'" aria-label="Escribirle por WhatsApp">'+I.wa+'</a><a class="sn-ic" href="tel:'+esc(telN(x.tel))+'" aria-label="Llamar">'+I.tel+"</a>":"")+"</div>"+(no?'<p class="sn-aviso">Avisó que no puede llegar</p>':"")+pri+"</div>"}

function vacio(M){
  var pas=SEL<M.t;
  return'<div class="sn-vac"><p>'+esc(fechaL(SEL))+"</p><h1>"+(M.ab||M.L.length?pas?"Sin citas":"Día libre":"Cerrado")+"</h1><p>"+
    (!M.ab&&!M.L.length?"Este día está cerrado según tu horario.":pas?"Ese día no hubo citas.":!reservas()?"Podés agendar a mano. Las reservas en línea no están disponibles.":"Todavía nadie reservó. Compartí tu link y dejá que reserven solos, sin escribirte.")+"</p></div>"}

function pon(k,el,h){if(el&&ULT[k]!==h){el.innerHTML=h;ULT[k]=h}}
/* La hoja y el aviso de pago están fuera de la pantalla principal. Una pestaña
   puede cambiar de negocio incluso mientras se está guardando un cobro. */
function quitarHoja(){
  var h=$("snH");if(!h)return;
  if($("sh").classList.contains("on"))closeSheet();
  h.remove()
}
function vigente(h){return !!h&&h===$("snH")&&$("sh").classList.contains("on")&&
  h.lectura===window.snLectura&&h.negocio===BID&&!!B}
/* Una lista todavía sin leer no es un día libre. Sin citas ni acciones de la sesión anterior. */
function sinDatos(h){
  quitarHoja();
  pon(0,$("snCab"),"");pon(1,$("snAg"),h);pon(2,$("snPx"),"");
  $("snPx").hidden=true;R.style.setProperty("--sn-px","0px");
  R.classList.remove("sn-mas");MAS=HE=PX=false;PXID="";OF=null;MIN=-1
}
function limpiar(){
  sinDatos("");$("snAg").removeAttribute("aria-busy");REC={};RECID="";SEM="";MES=null;
  var t=$("toast"),r=$("tRc");
  if(t&&r&&t.contains(r)){
    r.onclick=null;r.removeAttribute("href");clearTimeout(toast.t);
    t.classList.remove("on","act");t.textContent=""
  }
}
function pinta(){
  if(!B)return;
  var lectura=window.snLectura;
  if(lectura&&lectura.estado!=="lista"){
    var espera=lectura.estado==="cargando";
    $("snAg").setAttribute("aria-busy",String(espera));
    sinDatos(espera?
      '<div class="sn-carga"><p role="status">Cargando citas…</p><div aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div></div>':
      '<div class="sn-carga" role="alert"><b>No se pudieron cargar las citas.</b><p>Volvé a abrir la agenda para intentarlo de nuevo.</p></div>');
    return
  }
  $("snAg").removeAttribute("aria-busy");
  var key="citaly_sn_rec:"+BID+":"+(U&&U.uid||"");
  if(key!==RECID){
    RECID=key;try{REC=JSON.parse(sessionStorage.getItem(key)||"{}")||{}}catch(e){REC={}}
  }
  var h=$("snH");
  if(h&&h.querySelector(".sn-chips")&&!reservas())quitarHoja();
  if(vigente(h)&&h.cita){
    var j=jNow(h.cita);
    if(!j)quitarHoja();
    else if(h.firma!==firmaCita(j))hojaCita(h.cita)
  }
  var M=modelo(),ag=$("snAg"),px=$("snPx");
  pon(0,$("snCab"),cabeza());
  pon(1,ag,(M.act.length?saludo(M)+linea(M):vacio(M))+'<div class="sn-lis">'+lista(M)+"</div>");
  pon(2,px,tarjeta(M));
  px.hidden=!px.innerHTML;
  R.style.setProperty("--sn-px",(px.hidden?0:px.offsetHeight)+"px");
  MIN=M.N}
function vista(){R.classList.toggle("sn-ag",VIEW==="agenda")}

/* cambiar el estado con el selector de la lista de siempre: corre exactamente lo mismo que hoy (libera la hora,
   pregunta cómo pagó, ofrece cliente fijo y reseña) */
function estado(id,st){
  var s=null;[].forEach.call(document.querySelectorAll("#dayList select[data-st]"),function(e){if(e.getAttribute("data-st")===id)s=e});
  if(!s||![].some.call(s.options,function(o){return o.value===st})){toast("No se pudo cambiar desde aquí. Abrí «Editar la cita».");return false}
  s.value=st;s.dispatchEvent(new Event("change"));return true}
function pulsa(sel,id,at){var b=null;[].forEach.call(document.querySelectorAll(sel),function(e){if(e.getAttribute(at)===id)b=e});if(b)b.click();return!!b}
function recuerda(j){REC[clave(j)]=1;try{sessionStorage.setItem(RECID,JSON.stringify(REC))}catch(e){}}
function copiar(t,ok){
  var lectura=window.snLectura;
  (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){
    if(lectura===window.snLectura)toast(ok||"Copiado ✓")
  },function(){if(lectura===window.snLectura&&reservas())prompt("Copialo de aquí:",t)})
}

/* ---------- las hojas (la hoja de la app, con su «atrás» y su cierre de siempre) ---------- */
function hoja(h){sheet('<div class="sn-h" id="snH">'+h+"</div>",function(){
  var e=$("snH");if(!e)return;
  e.lectura=window.snLectura;e.negocio=BID;e.addEventListener("click",toque)
})}
function firmaCita(j){return JSON.stringify([clave(j),j.st,j.tel,persona(j),respuesta(j)])}
function hojaCita(id){
  var j=jNow(id);if(!j)return;
  var a=tm(j.time),ls=j.st==="Lista",ac=active(j),tel=j.tel?telN(j.tel):"",no=noLlega(j),k=no?"":ls?"ty":j.st==="Por confirmar"?"conf":"rec",mp="";
  try{if(typeof mapThumb==="function"&&typeof locOf==="function"&&locOf(j))mp=mapThumb(locOf(j),true)}catch(e){}
  var t=[];
  if(j.tel)t.push('<a target="_blank" rel="noopener" data-a="'+(k==="conf"?"conf":"cierra")+'" data-i="'+esc(id)+'" href="'+esc(waUrl(j.tel,k?msgFor(k,j):""))+'">'+I.wa+(no?"WhatsApp":k==="ty"?"Agradecer":k==="conf"?"Confirmar":"Recordarle")+"</a>",'<a data-a="cierra" href="tel:'+esc(tel)+'">'+I.tel+"Llamar</a>");
  if(ac)t.push('<button type="button" data-a="cobrar" data-i="'+esc(id)+'">'+I.pla+(ls?"Pagos y recibo":"Cobrar")+"</button>");
  t.push('<button type="button" data-a="editar" data-i="'+esc(id)+'">'+I.cam+"Cambiar</button>");
  var m="";
  if(ac&&!ls)m+='<button type="button" data-a="terminar" data-i="'+esc(id)+'">Terminar y cobrar</button>';
  if(rejOk(j))m+='<button type="button" data-a="rechazar" data-i="'+esc(id)+'">Rechazar la reserva</button>';
  if(j.tel&&B.home&&ac&&!ls&&!no)m+='<a target="_blank" rel="noopener" data-a="cierra" href="'+esc(waUrl(j.tel,msgFor("go",j)))+'">Avisarle que voy en camino</a>';
  m+='<button type="button" data-a="editar" data-i="'+esc(id)+'">Editar la cita</button><a target="_blank" rel="noopener" data-a="cierra" href="'+esc(calUrl(j))+'">Agregar a mi calendario</a>';
  if(ac&&!ls)m+='<button type="button" data-a="st" data-i="'+esc(id)+'" data-v="No vino">No vino</button><button type="button" data-a="st" data-i="'+esc(id)+'" data-v="Cancelada">Cancelar la cita</button>';
  if(!ac||ls)m+='<button type="button" data-a="st" data-i="'+esc(id)+'" data-v="Confirmada">Volver a ponerla como confirmada</button>';
  m+='<button type="button" class="sn-ro" data-a="borrar" data-i="'+esc(id)+'">Borrar la cita</button>';
  hoja("<h3>"+esc(j.cli||"Sin nombre")+"</h3><p>"+hora(a)+" · "+esc((j.items||[]).join(" + ")||"—")+asignacion(j)+" · "+esc(crc(j.total))+(ac&&j.st!=="Confirmada"?" · "+esc(j.st):!ac?" · "+esc(j.st):"")+"</p>"+
    (no?'<p class="sn-aviso">Avisó que no puede llegar</p>':"")+
    (j.note?'<p class="sn-nt">'+esc(j.note)+"</p>":"")+mp+'<div class="sn-ac sn-n'+t.length+'">'+t.join("")+'</div><div class="sn-ma">'+m+"</div>");
  var h=$("snH");h.cita=id;h.firma=firmaCita(j)
}
function nDia(s){return dayJobs(s).filter(active).length}
function hojaFecha(){
  if(!SEM)SEM=monday(SEL);
  var e=addD(SEM,6),t=ymd(new Date()),h="";
  for(var i=0;i<7;i++){var s=addD(SEM,i),n=nDia(s),hh=(B.hours||[])[pd(s).getDay()];
    h+='<button type="button" class="'+(s===SEL?"sn-y":"")+(s===t?" sn-hoy":"")+'" data-a="dia" data-v="'+s+'" aria-pressed="'+(s===SEL)+'">'+DS[pd(s).getDay()]+"<b>"+pd(s).getDate()+"</b><small>"+(n?n+(n>1?" citas":" cita"):hh&&hh.on?"libre":"cerrado")+"</small></button>"}
  hoja('<h3>¿Cuál día?</h3><div class="sn-nav"><button type="button" class="sn-ic" data-a="sem" data-v="-7" aria-label="Semana anterior">'+I.izq+"</button><b>"+pd(SEM).getDate()+" "+MN[pd(SEM).getMonth()].slice(0,3)+" – "+pd(e).getDate()+" "+MN[pd(e).getMonth()].slice(0,3)+
    '</b><button type="button" class="sn-ic" data-a="sem" data-v="7" aria-label="Semana siguiente">'+I.der+'</button></div><div class="sn-sem">'+h+"</div>"+
    (SEL!==t?'<button type="button" class="sn-sua" data-a="dia" data-v="'+t+'">Volver a hoy</button>':"")+'<button type="button" class="sn-sua" data-a="mes">Ver el mes completo</button>')}
function hojaMes(){
  if(!MES){var d=pd(SEL);MES=[d.getFullYear(),d.getMonth()]}
  var y=MES[0],m=MES[1],p=new Date(y,m,1),n=new Date(y,m+1,0).getDate(),k=(p.getDay()+6)%7,t=ymd(new Date()),h="";
  for(var i=0;i<k;i++)h+="<i></i>";
  for(var d2=1;d2<=n;d2++){var s=ymd(new Date(y,m,d2)),c=nDia(s);h+='<button type="button" class="'+(s===SEL?"sn-y":"")+(s===t?" sn-hoy":"")+'" data-a="dia" data-v="'+s+'" aria-label="'+d2+" de "+MN[m]+(c?", "+c+(c>1?" citas":" cita"):"")+'">'+d2+(c?"<small>"+c+"</small>":"")+"</button>"}
  hoja('<h3>¿Cuál día?</h3><div class="sn-nav"><button type="button" class="sn-ic" data-a="mesv" data-v="-1" aria-label="Mes anterior">'+I.izq+"</button><b>"+may(MN[m])+" "+y+'</b><button type="button" class="sn-ic" data-a="mesv" data-v="1" aria-label="Mes siguiente">'+I.der+
    '</button></div><div class="sn-mes"><em>L</em><em>M</em><em>M</em><em>J</em><em>V</em><em>S</em><em>D</em>'+h+'</div><button type="button" class="sn-sua" data-a="fecha">Ver por semana</button>')}
/* espacios libres: un mensaje listo para ofrecerlos */
function hojaOfrece(ini){
  if(!reservas()){quitarHoja();return}
  var T=tramos();if(ini||!OF)OF=T.map(function(b){return b[0]});
  var hs=T.map(function(b){return b[0]}).filter(function(m){return OF.indexOf(m)>=0}).map(hora),t=ymd(new Date());
  var cu=SEL===t?"Hoy":SEL===addD(t,1)?"Mañana":"El "+DN[pd(SEL).getDay()]+" "+pd(SEL).getDate();
  var msj=hs.length?"¡Hola! "+cu+" me quedó espacio en "+(B.name||"mi negocio")+": "+(hs.length>1?hs.slice(0,-1).join(", ")+" y "+hs[hs.length-1]:hs[0]).replace(/\.$/,"")+". Reservá aquí: "+link():"";
  hoja("<h3>Llená tus espacios</h3><p>Escogé cuáles ofrecés.</p><div class=\"sn-chips\">"+T.map(function(b){var d=b[1]-b[0];return'<button type="button" class="sn-chip" data-a="hueco" data-v="'+b[0]+'" aria-pressed="'+(OF.indexOf(b[0])>=0)+'">'+hora(b[0])+" <small>"+(d>=120&&d%60===0?d/60+" h":d+" min")+"</small></button>"}).join("")+
    '</div><div class="sn-lab">Mensaje listo para mandar</div><div class="sn-msj">'+(msj?esc(msj):"Escogé al menos un espacio.")+"</div>"+
    (msj?'<a class="sn-gra" target="_blank" rel="noopener" data-a="cierra" href="'+esc(waUrl("",msj))+'">'+I.wa+'Ponerlo en mi estado</a><p class="sn-pq">Se abre WhatsApp: escogé «Mi estado» o a quién mandárselo.</p><button type="button" class="sn-sua" data-a="copia" data-v="'+esc(msj)+'" data-t="Mensaje copiado ✓">Copiar el mensaje</button>':""))}

/* cobrar como en la muestra: un toque en cómo pagó y queda pagada completa. Solo para el caso sencillo (sin pagos anotados y sin la
   marca «Ya no la voy a cobrar»); abonos, «quedó debiendo», el cobro por WhatsApp y el recibo siguen en la hoja de pagos de siempre. */
function cobroSimple(j,justDone,back){
  try{return!!j&&!back&&VIEW==="agenda"&&innerWidth<1024&&+j.total>0&&typeof savePays==="function"&&typeof pagoToast==="function"&&typeof PMET!=="undefined"&&
    !(typeof ncOf==="function"&&ncOf(j))&&(Array.isArray(j.pays)?!j.pays.length:(j.st!=="Lista"||!!justDone))}catch(e){return false}}
function hojaCobro(j,justDone){
  var u=B.lastPay&&PMET.indexOf(B.lastPay)>=0?B.lastPay:"",sin=typeof payCR==="function"&&!payCR();
  var ms=(u?[u]:[]).concat(PMET.filter(function(m){return m!==u&&!(sin&&m==="SINPE")})).slice(0,3),id=esc(j._id||j.id);
  hoja("<h3>¿Cómo te pagó "+esc(typeof first==="function"&&j.cli?first(j.cli):j.cli||"tu cliente")+"?</h3><p>"+esc((j.items||[]).join(" + ")||"—")+'</p><div class="sn-to">'+esc(crc(j.total))+'</div><div class="sn-tre">'+
    ms.map(function(m,k){return'<button type="button"'+(k?"":' class="sn-pre"')+' data-a="pagar" data-i="'+id+'" data-v="'+esc(m)+'">'+esc(m)+(m===u?"<small>como la última vez</small>":"")+"</button>"}).join("")+
    '</div><p class="sn-er" id="snEr" role="alert"></p><button type="button" class="sn-sua" data-a="pagomas" data-i="'+id+'" data-v="'+(justDone?1:0)+'">Pagó una parte o quedó debiendo</button>')}
function pagar(id,met,el){
  var h=el.closest("#snH"),j=jNow(id),X=null;if(!j||el.disabled||!vigente(h))return;
  try{X=typeof paysNow==="function"?paysNow(j):null}catch(e){}
  if(X&&X.length){dePay(j);toast("Ya tenía un pago anotado desde otro teléfono");return}
  [].forEach.call(document.querySelectorAll("#snH .sn-tre button"),function(b){b.disabled=true});
  /* recordar con qué pagó la última vez: la misma nota que deja la hoja de pagos de siempre */
  try{if(met!==B.lastPay){B.lastPay=met;db.doc("biz/"+BID).set({lastPay:met},{merge:true}).catch(function(){})}}catch(e){}
  savePays(j,[{m:met,a:+j.total||0,at:Date.now()}]).then(function(){
    if(!vigente(h))return;
    h.innerHTML='<div class="sn-listo"><span class="sn-cir">'+I.ok+"</span><b>"+esc(crc(j.total))+"</b><small>Pagado con "+esc(met)+"</small></div>";
    setTimeout(function(){if(vigente(h)){closeSheet();pagoToast(j)}},matchMedia("(prefers-reduced-motion: reduce)").matches?450:950)
  },function(e){
    if(!vigente(h))return;
    [].forEach.call(h.querySelectorAll(".sn-tre button"),function(b){b.disabled=false});var o=$("snEr");if(o)o.textContent=typeof errEs==="function"?errEs(e):"No se pudo guardar. Probá otra vez."})}

/* ---------- lo que hace cada botón: data-a dice cuál ---------- */
function toque(ev){
  var el=ev.target.closest&&ev.target.closest("[data-a]");if(!el)return;
  var a=el.getAttribute("data-a"),id=el.getAttribute("data-i"),v=el.getAttribute("data-v"),h=el.closest("#snH"),lectura=window.snLectura;
  ev.stopPropagation();
  if(!el.isConnected||!B||(h&&!vigente(h))||(lectura&&lectura.estado!=="lista")||
    (!reservas()&&(a==="comparte"||a==="ofrece"||a==="hueco"||a==="copia"||(h&&h.querySelector(".sn-chips"))))){
    ev.preventDefault();return
  }
  var j=id?jNow(id):null;
  if((a==="recordar"||a==="conf")&&(!j||noLlega(j))){ev.preventDefault();pinta();return}
  if(a==="abre"){if(j)hojaCita(id)}
  else if(a==="conf"){if(!j)return;if(el.tagName==="A")confJob(j);else estado(id,"Confirmada");if(el.closest("#snH"))closeSheet()}
  else if(a==="rechazar"){if(j)rejSheet(j)}
  else if(a==="cobrar"){if(j)paySheet(j)}
  else if(a==="pagar"){pagar(id,v,el)}
  else if(a==="pagomas"){if(j)dePay(j,v==="1")}
  else if(a==="editar"){if(j)openJob(j)}
  else if(a==="terminar"){if(el.closest("#snH"))closeSheet();estado(id,"Lista")}
  else if(a==="st"){closeSheet();estado(id,v)}
  else if(a==="borrar"){closeSheet();pulsa("#dayList [data-dl]",id,"data-dl")}
  else if(a==="recordar"){if(j){recuerda(j);setTimeout(function(){if(lectura===window.snLectura)pinta()},400)}}
  else if(a==="cierra"){setTimeout(function(){if(vigente(h))closeSheet()},300)}
  else if(a==="alterna"){HE=!HE;pinta()}
  else if(a==="pmin"){PX=true;pinta()}
  else if(a==="pmax"){PX=false;pinta()}
  else if(a==="mas"||a==="onb"){MAS=a==="onb"?true:!MAS;R.classList.toggle("sn-mas",MAS);pinta();
    if(MAS)setTimeout(function(){var d=a==="onb"?$("onb"):document.querySelector("#v-agenda>.agA");if(d&&d.scrollIntoView)d.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})},60)}
  else if(a==="ir"){goJob(id)}
  else if(a==="cierre"){cierreSheet(SEL)}
  else if(a==="ofrece"){hojaOfrece(true)}
  else if(a==="hueco"){var m=+v,k=OF.indexOf(m);if(k>=0)OF.splice(k,1);else OF.push(m);hojaOfrece(false)}
  else if(a==="copia"){copiar(v,el.getAttribute("data-t"))}
  else if(a==="fecha"){MES=null;if(!el.closest("#snH"))SEM=monday(SEL);hojaFecha()}
  else if(a==="sem"){SEM=addD(SEM,+v);hojaFecha()}
  else if(a==="mes"){MES=null;hojaMes()}
  else if(a==="mesv"){var d=new Date(MES[0],MES[1]+ +v,1);MES=[d.getFullYear(),d.getMonth()];hojaMes()}
  else if(a==="dia"){SEL=v;SEM="";closeSheet();renderAg();window.scrollTo(0,0)}
  else if(a==="agendar"){var f=$("fab");if(f)f.click()}
  else if(a==="comparte"){share()}
  else if(a==="busca"){var b=$("srTop");if(b)b.click()}
  else if(a==="ia"){if(typeof iaOpen==="function")iaOpen()}
  else if(a==="nov"){var n=$("newsTop");if(n)n.click()}
}
function tecla(ev){if((ev.key==="Enter"||ev.key===" ")&&ev.target.classList&&ev.target.classList.contains("sn-fi")){ev.preventDefault();ev.target.click()}}

/* ---------- estilos: los de la muestra, con los colores del tema ---------- */
var CSS="#snAg,#snCab,#snPx{display:none}\n@media (max-width:1023px){\n"+
"#snAg .sn-carga{padding-top:22px;color:var(--ink)}#snAg .sn-carga p{color:var(--mute);margin:8px 0 16px}\n"+
"#snAg .sn-carga i{display:block;height:62px;background:var(--sn-fill);border-radius:17px;margin-bottom:9px}#snAg .sn-carga i:first-child{width:43%;height:46px}#snAg .sn-carga i:nth-child(2){height:23px;margin:21px 0}\n"+
"@media (prefers-reduced-motion:no-preference){#snAg .sn-carga div{animation:snCarga 1.1s ease-in-out infinite alternate}@keyframes snCarga{to{opacity:.48}}}\n"+
"html.sn-on{--sn-fill:color-mix(in srgb,var(--ink) 8%,transparent);--sn-af:var(--accf,var(--acc));--sn-ai:var(--accink,#fff)}\n"+
"html.sn-on.sn-ag #main .top,html.sn-on.sn-ag #iaPill{display:none}\n"+
"html.sn-on:not(.sn-mas) #v-agenda>.agA,html.sn-on:not(.sn-mas) #v-agenda>.agB,html.sn-on:not(.sn-mas) #v-agenda>.agC{display:none}\n"+
"html.sn-on.sn-ag #main .wrap{padding-bottom:calc(var(--sn-px,0px) + 150px + env(safe-area-inset-bottom,0px))}\n"+
"html.sn-on.sn-ag .nban{bottom:calc(var(--sn-px,0px) + 126px + env(safe-area-inset-bottom,0px))}\n"+
"html.sn-on #snAg{display:block}\nhtml.sn-on.sn-ag #snCab{display:flex}\n"+
/* punto de partida: pesa lo de un id (más que los estilos generales de la app) y menos que cada pieza, que lleva id + clase (@S) */
"#snAg,#snCab,#snPx,#shC .sn-h{font-size:15px;font-weight:500;line-height:1.35}\n"+
":where(#snAg,#snCab,#snPx,#shC .sn-h) *{box-sizing:border-box;margin:0;min-width:0}\n"+
"@S :where(button,a){font:inherit;color:inherit;border:0;background:none;padding:0;cursor:pointer;text-decoration:none;text-align:inherit;-webkit-tap-highlight-color:transparent;touch-action:manipulation}\n"+
"#snAg svg,#snCab svg,#snPx svg,#shC .sn-h svg{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}\n"+
"#snAg :focus-visible,#snCab :focus-visible,#snPx :focus-visible,#shC .sn-h :focus-visible{outline:2px solid var(--acc);outline-offset:2px}\n"+
/* cabecera */
"#snCab{align-items:center;gap:10px;padding:1px 0 0;color:var(--ink)}\n"+
"#snCab .sn-lg{width:36px;height:36px;flex:none;overflow:hidden;border-radius:50%;display:grid;place-items:center;background:var(--ink);color:var(--card);font-weight:800;font-size:13px;text-align:center}\n#snCab .sn-lg img{width:100%;height:100%;object-fit:cover;display:block}\n"+
"#snCab .sn-fe{flex:1;min-width:0;display:flex;align-items:center;gap:4px;min-height:44px}\n#snCab .sn-fe b{font-size:17px;font-weight:700;line-height:1.16;text-wrap:balance;overflow-wrap:anywhere}\n#snCab .sn-fe svg{flex:none;width:18px;height:18px;stroke-width:2.4}\n"+
"@media(max-width:413px){#snCab{gap:4px}#snCab .sn-fe b{font-size:16px}}@media(max-width:339px){#snCab .sn-fe svg{display:none}}\n"+
"@S .sn-ic{width:44px;height:44px;flex:none;border-radius:50%;display:grid;place-items:center;transition:transform .16s cubic-bezier(.23,1,.32,1)}\n@S .sn-ic:active{transform:scale(.95)}\n"+
/* cuánto falta */
"#snAg .sn-gr{padding:9px 0 0;color:var(--ink)}\n#snAg .sn-gr p{overflow-wrap:anywhere;font-size:15px;font-weight:600;color:var(--mute)}\n"+
"#snAg .sn-gr h1{font-size:54px;line-height:1.02;font-weight:800;letter-spacing:-.035em;font-variant-numeric:tabular-nums;font-family:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0}\n"+
"#snAg .sn-gr h1 i{font-style:normal;font-size:27px;letter-spacing:-.02em;margin:0 7px 0 3px}\n#snAg .sn-gr h2{margin-top:3px;font-size:15px;font-weight:600;color:var(--mute);font-family:inherit}\n"+
/* el día en una línea */
"#snAg .sn-dia{position:relative;height:calc(50px + var(--sn-extra,0px));margin:9px 0 0}\n#snAg .sn-rie{position:absolute;left:0;right:0;top:9px;height:24px;border-radius:8px;background:var(--sn-fill)}\n"+
"#snAg .sn-dia button{position:absolute;top:0;height:42px}\n#snAg .sn-dia button::before{content:\"\";position:absolute;left:1px;right:1px;top:9px;height:24px;border-radius:7px;background:color-mix(in srgb,var(--ink) 30%,transparent);transition:background .3s}\n"+
"#snAg .sn-dia .sn-ls::before{background:var(--ok);opacity:.45}\n#snAg .sn-dia .sn-sig::before{background:var(--sn-af)}\n#snAg .sn-dia .sn-pe::before{background:var(--card);box-shadow:inset 0 0 0 2px var(--sn-af)}\n"+
"#snAg .sn-ya{position:absolute;pointer-events:none;top:3px;width:3px;height:calc(36px + var(--sn-extra,0px));border-radius:2px;background:var(--ink);transform:translateX(-1.5px);transition:left .8s cubic-bezier(.3,0,.1,1)}\n"+
"#snAg .sn-dia span{position:absolute;pointer-events:none;top:calc(36px + var(--sn-extra,0px));font-size:11.5px;font-weight:600;color:var(--mute);white-space:nowrap;transform:translateX(-50%)}\n#snAg .sn-dia span:first-of-type{transform:none}\n#snAg .sn-dia span:last-of-type{transform:translateX(-100%)}\n"+
/* la lista */
"#snAg .sn-lis{padding:13px 0 12px;color:var(--ink)}\n#snAg .sn-lis h2{font-size:14px;font-weight:700;line-height:1.35;letter-spacing:inherit;color:var(--mute);margin:0 2px 7px;font-family:inherit}\n#snAg .sn-lis h2:not(:first-child){margin-top:14px}\n"+
"#snAg .sn-fi{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:9px 8px 9px 14px;background:var(--card);border-radius:16px;margin-bottom:7px;cursor:pointer;-webkit-tap-highlight-color:transparent}\n"+
"#snAg .sn-fi time{width:52px;flex:none;font-weight:750;font-size:16.5px;font-variant-numeric:tabular-nums;line-height:1.1}\n#snAg .sn-fi time small{display:block;font-size:12px;font-weight:600;color:var(--mute)}\n"+
"#snAg .sn-fi>span{flex:1}\n#snAg .sn-fi b{display:block;font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#snAg .sn-fi>span small{display:block;font-size:13.5px;color:var(--mute);white-space:normal;overflow-wrap:anywhere}\n@media(max-width:383px){#snAg .sn-fi{gap:7px}}\n"+
"#snAg .sn-fi>span .sn-si{color:var(--ok);font-weight:600}\n#snAg .sn-fi>span .sn-nn{color:var(--bad);font-weight:600}\n"+
"#snPx .sn-aviso,#shC .sn-h>p.sn-aviso{color:var(--bad);font-weight:650;font-size:14px;margin-bottom:10px}\n"+
"#snAg .sn-fi em{flex:none;font-style:normal;font-weight:700;font-size:14.5px;padding-right:7px;font-variant-numeric:tabular-nums}\n#snAg .sn-hec{color:var(--ok)}\n#snAg .sn-de{color:var(--bad)}\n#snAg .sn-no{color:var(--mute);font-weight:600}\n"+
"#snAg .sn-fi.sn-fl{animation:snfl 1.6s ease-out}\n@keyframes snfl{0%,45%{box-shadow:inset 0 0 0 2px var(--sn-af)}100%{box-shadow:inset 0 0 0 2px transparent}}\n"+
"@S .sn-pil{flex:none;min-height:42px;padding:0 15px;border-radius:12px;display:grid;place-items:center;background:var(--sn-af);color:var(--sn-ai);font-weight:750;font-size:14.5px;transition:transform .16s cubic-bezier(.23,1,.32,1)}\n@S .sn-pil:active{transform:scale(.95)}\n"+
"#snAg a.sn-pil,#snAg button.sn-pil{padding:0 15px;background:var(--sn-af);color:var(--sn-ai)}\n"+
"#snAg .sn-ab{display:flex;justify-content:space-between;align-items:center;width:100%;min-height:46px;padding:0 14px;font-weight:650;color:var(--mute);font-size:14.5px}\n#snAg .sn-ab svg{width:18px;height:18px;stroke-width:2.4;transition:transform .25s}\n#snAg .sn-ab[aria-expanded=true] svg{transform:rotate(180deg)}\n"+
"#snAg .sn-pm{margin-top:6px;border-top:1px solid var(--sn-fill)}\n"+
"#snAg .sn-hue,#snAg .sn-avi{display:flex;align-items:center;gap:10px;width:100%;min-height:50px;margin-bottom:7px;padding:8px 8px 8px 14px;border:1.5px dashed color-mix(in srgb,var(--ink) 22%,transparent);border-radius:16px;font-size:14.5px;font-weight:600;color:var(--mute);transition:transform .16s cubic-bezier(.23,1,.32,1)}\n"+
"#snAg .sn-hue:active,#snAg .sn-avi:active{transform:scale(.985)}\n#snAg .sn-hue span,#snAg .sn-avi span{flex:1}\n#snAg .sn-hue b,#snAg .sn-avi b{color:var(--ink)}\n#snAg .sn-hue em,#snAg .sn-avi em{padding:0 8px;font-style:normal;font-weight:750;color:var(--ink)}\n"+
"#snAg .sn-avi{border:0;background:var(--card)}\n#snAg .sn-avi small{display:block;font-size:13px}\n#snAg .sn-ca{background:color-mix(in srgb,var(--warn) 16%,var(--card))}\n#snAg .sn-yn{margin:-2px 2px 8px;font-size:13px;color:var(--mute);text-align:center}\n"+
"@S .sn-sua{display:block;width:100%;min-height:46px;margin-top:6px;text-align:center;color:var(--mute);font-weight:650;font-size:15px}\n#snAg .sn-sua,#shC .sn-h .sn-sua{text-align:center}\n"+
"#snAg .sn-fra{text-align:center;font-style:italic;color:var(--mute);font-size:14.5px;padding:12px 18px 4px}\n"+
/* cierre del día */
"#snAg .sn-cie{margin-bottom:10px;padding:14px 14px 12px;border-radius:18px;background:var(--card)}\n#snAg .sn-cie h2{margin:0 0 9px}\n"+
"#snAg .sn-rep{display:flex;gap:3px;height:14px;overflow:hidden;border-radius:7px}\n#snAg .sn-rep i{border-radius:3px;transform-origin:left;animation:sncre .7s cubic-bezier(.16,1,.3,1) both}\n@keyframes sncre{from{transform:scaleX(0)}}\n"+
"#snAg .sn-cie ul{display:grid;gap:7px;margin:11px 0 0;padding:0;list-style:none}\n#snAg .sn-cie li{display:flex;align-items:center;gap:9px;font-size:14.5px}\n#snAg .sn-cie li i{flex:none;width:10px;height:10px;border-radius:50%}\n#snAg .sn-cie li span{flex:1}\n#snAg .sn-cie li small{color:var(--mute)}\n#snAg .sn-cie li b{font-variant-numeric:tabular-nums}\n"+
"#snAg .sn-fp{margin-top:11px;padding-top:9px;border-top:1px solid var(--sn-fill);font-size:13.5px;color:var(--mute)}\n"+
/* día libre */
"#snAg .sn-vac{display:flex;flex-direction:column;justify-content:center;gap:8px;min-height:44vh;padding:24px 6px 0;color:var(--ink)}\n#snAg .sn-vac h1{font-size:46px;line-height:1.02;font-weight:800;letter-spacing:-.035em;font-family:inherit;padding:0}\n#snAg .sn-vac p{font-size:16px;color:var(--mute)}\n#snAg .sn-vac p:first-child{font-weight:600}\n"+
/* la tarjeta fija */
"html.sn-on.sn-ag #snPx{display:block;position:fixed;z-index:30;left:12px;right:12px;bottom:calc(94px + env(safe-area-inset-bottom,0px));color:var(--ink)}\nhtml.sn-on.sn-ag #snPx[hidden]{display:none}\nhtml.sn-on.mb-on.sn-ag #snPx{bottom:calc(113px + env(safe-area-inset-bottom,0px))}\n"+
"#snPx .sn-prox{position:relative;padding:13px 14px 12px;border-radius:22px;background:var(--card);box-shadow:0 8px 28px color-mix(in srgb,#000 14%,transparent),0 0 0 1px color-mix(in srgb,var(--ink) 6%,transparent)}\n"+
"#snPx .sn-qu{display:flex;align-items:center;gap:7px;margin-bottom:11px}\n#snPx .sn-qu span{flex:1;cursor:pointer}\n#snPx .sn-qu b{display:block;font-size:19px;font-weight:750;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#snPx .sn-qu small{display:block;font-size:14px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#snPx .sn-qu .sn-ic{background:var(--sn-fill)}\n"+
"@S .sn-gra{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;min-height:54px;border-radius:16px;background:var(--sn-af);color:var(--sn-ai);font-weight:750;font-size:17px;text-align:center;transition:transform .14s}\n@S .sn-gra:active{transform:scale(.975)}\n"+
"#snPx .sn-gra,#shC .sn-h .sn-gra{background:var(--sn-af);color:var(--sn-ai);text-align:center}\n@S .sn-dos{display:flex;gap:8px}\n@S .sn-dos .sn-gra{flex:1}\n#snPx .sn-dos .sn-gra:first-child{flex:.6;background:var(--sn-fill);color:var(--ink)}\n"+
"#snPx .sn-cer{position:absolute;right:-6px;top:-12px;z-index:2;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--card);color:var(--mute);box-shadow:0 2px 8px color-mix(in srgb,#000 18%,transparent)}\n#snPx .sn-cer::after{content:\"\";position:absolute;top:-8px;right:-8px;bottom:-8px;left:-8px}\n#snPx .sn-cer svg{width:14px;height:14px;stroke-width:2.4}\n"+
"#snPx .sn-mini{display:flex;align-items:center;justify-content:space-between;gap:10px;width:auto;max-width:100%;margin:0 auto;padding:9px 16px;border-radius:20px;background:var(--card);font-size:14.5px;animation:snmi .22s cubic-bezier(.23,1,.32,1)}\n#snPx .sn-mini span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#snPx .sn-mini svg{width:16px;height:16px;transform:rotate(180deg)}\n@keyframes snmi{from{opacity:0;transform:translateY(8px)}}\n"+
"#snPx .sn-lnk{display:flex;align-items:center;gap:8px;margin-bottom:10px;padding:4px 4px 4px 14px;border-radius:14px;background:var(--sn-fill);font-size:14.5px;font-weight:650}\n#snPx .sn-lnk span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n#snPx .sn-lnk .sn-ic{width:40px;height:40px}\n"+
/* hojas */
"#shC .sn-h{color:var(--ink)}\n#shC .sn-h h3{overflow-wrap:anywhere;font-size:22px;font-weight:800;letter-spacing:-.02em;font-family:inherit}\n#shC .sn-h>p{color:var(--mute);font-size:15px;margin-bottom:14px}\n#shC .sn-h .sn-nt{margin-top:-8px;font-style:italic}\n#shC .sn-h .sn-pq{margin:8px 0 0;font-size:13px;text-align:center}\n"+
"#shC .sn-ac{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px}\n#shC .sn-ac.sn-n2{grid-template-columns:repeat(2,1fr)}\n#shC .sn-ac.sn-n3{grid-template-columns:repeat(3,1fr)}\n#shC .sn-ac.sn-n1{grid-template-columns:1fr}\n"+
"#shC .sn-ac>*{min-height:70px;border-radius:16px;background:var(--sn-fill);font-weight:650;font-size:13px;display:grid;justify-items:center;align-content:center;gap:5px;text-align:center;transition:transform .16s cubic-bezier(.23,1,.32,1)}\n#shC .sn-ac>*:active{transform:scale(.95)}\n"+
"#shC .sn-ma>*{display:flex;align-items:center;width:100%;min-height:46px;border-top:1px solid var(--sn-fill);font-weight:600;font-size:15px}\n#shC .sn-ma .sn-ro{color:var(--bad)}\n"+
"#shC .sn-nav{display:flex;align-items:center;justify-content:space-between;margin:8px 0 0}\n#shC .sn-nav b{font-size:15px;font-weight:700}\n"+
"#shC .sn-sem{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin:8px 0 6px}\n#shC .sn-sem button{min-height:66px;border-radius:14px;text-align:center;font-size:12.5px;font-weight:600;color:var(--mute)}\n#shC .sn-sem b{display:block;font-size:18px;color:var(--ink)}\n#shC .sn-sem small{display:block;font-size:11px;min-height:15px}\n"+
"#shC .sn-sem .sn-hoy,#shC .sn-mes .sn-hoy{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--ink) 22%,transparent)}\n#shC .sn-sem .sn-y,#shC .sn-mes .sn-y{background:var(--sn-af);box-shadow:none}\n#shC .sn-sem .sn-y,#shC .sn-sem .sn-y b,#shC .sn-mes .sn-y,#shC .sn-mes .sn-y small{color:var(--sn-ai)}\n"+
"#shC .sn-mes{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:8px 0 6px}\n#shC .sn-mes em{font-style:normal;text-align:center;font-size:12px;font-weight:700;color:var(--mute);padding:4px 0}\n#shC .sn-mes button{min-height:44px;border-radius:12px;text-align:center;font-size:15px;font-weight:650;line-height:1.1}\n#shC .sn-mes small{display:block;font-size:10.5px;font-weight:700;color:var(--acc)}\n"+
"#shC .sn-lab{margin:14px 2px 7px;font-size:13.5px;font-weight:700;color:var(--mute)}\n#shC .sn-chips{display:flex;flex-wrap:wrap;gap:7px}\n"+
"#shC .sn-chip{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border-radius:21px;background:var(--sn-fill);font-size:14.5px;font-weight:650;transition:transform .16s cubic-bezier(.23,1,.32,1)}\n#shC .sn-chip:active{transform:scale(.95)}\n#shC .sn-chip small{font-size:13px;font-weight:600;color:var(--mute)}\n"+
"#shC .sn-chip[aria-pressed=true]{background:var(--ink);color:var(--card)}\n#shC .sn-chip[aria-pressed=true] small{color:color-mix(in srgb,var(--card) 70%,transparent)}\n"+
"#shC .sn-to{margin:2px 0 14px;font-size:42px;line-height:1.05;font-weight:800;letter-spacing:-.03em;font-variant-numeric:tabular-nums}\n"+
"#shC .sn-tre{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}\n#shC .sn-tre button{min-height:64px;border-radius:16px;background:var(--sn-fill);font-weight:700;font-size:15px;text-align:center;transition:transform .16s cubic-bezier(.23,1,.32,1)}\n#shC .sn-tre button:active{transform:scale(.95)}\n"+
"#shC .sn-tre .sn-pre{background:var(--ink);color:var(--card)}\n#shC .sn-tre small{display:block;font-size:11.5px;font-weight:600;opacity:.7}\n#shC .sn-tre button[disabled]{opacity:.5}\n"+
"#shC .sn-er{min-height:18px;margin-top:8px;font-size:13.5px;color:var(--bad);text-align:center}\n"+
"#shC .sn-listo{display:grid;justify-items:center;gap:6px;padding:8px 0 10px;text-align:center}\n#shC .sn-cir{display:grid;place-items:center;width:64px;height:64px;border-radius:50%;background:var(--ok);color:var(--card);animation:snpop .32s cubic-bezier(.175,.885,.32,1.275) both}\n"+
"#shC .sn-cir svg{width:34px;height:34px;stroke-width:3;stroke-dasharray:24;stroke-dashoffset:24;animation:sntra .26s .14s ease-out forwards}\n#shC .sn-listo b{font-size:30px;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums}\n#shC .sn-listo small{font-size:15px;color:var(--mute)}\n"+
"@keyframes snpop{from{transform:scale(.9);opacity:0}}\n@keyframes sntra{to{stroke-dashoffset:0}}\n"+
"#shC .sn-msj{margin:2px 0 13px;padding:11px 13px;border-radius:14px 14px 14px 4px;background:var(--sn-fill);font-size:14.5px;overflow-wrap:anywhere}\n"+
"@media (max-height:690px){#snAg .sn-gr h1{font-size:46px}}\n"+
"@media (prefers-reduced-motion:reduce){#snAg *,#snPx *,#snCab *,#shC .sn-h *{animation:none!important;transition:none!important}#shC .sn-cir svg{stroke-dashoffset:0}}\n}";

/* ---------- montaje ---------- */
var va=$("v-agenda"),top=document.querySelector("#main .top");if(!va||!top)return;
var st=document.createElement("style");st.id="sn-css";st.textContent=CSS.replace(/@S /g,":is(#snAg,#snCab,#snPx,#snH) ");document.head.appendChild(st);
var cab=document.createElement("div"),ag=document.createElement("div"),px=document.createElement("div");
cab.id="snCab";ag.id="snAg";px.id="snPx";px.hidden=true;
top.parentNode.insertBefore(cab,top.nextSibling);va.insertBefore(ag,va.firstChild);va.parentNode.appendChild(px);
[cab,ag,px].forEach(function(e){e.addEventListener("click",toque)});ag.addEventListener("keydown",tecla);
R.classList.add("sn-on");
var deAg=window.renderAg,deIr=window.go,deGo=window.goJob,dePay=window.paySheet;
window.paySheet=function(j,justDone,back){if(cobroSimple(j,justDone,back))return hojaCobro(j,justDone);return dePay.apply(this,arguments)};
window.renderAg=function(){var r=deAg.apply(this,arguments);try{pinta()}catch(e){if(window.console)console.error(e)}return r};
window.go=function(){var r=deIr.apply(this,arguments);try{vista()}catch(e){}return r};
/* ir a una cita (aviso de reserva nueva, buscador): se enseña aunque esté entre las atendidas, y se marca un momento */
window.goJob=function(id){var j=jNow(id);if(j&&(j.st==="Lista"||!active(j)))HE=true;var r=deGo.apply(this,arguments);
  setTimeout(function(){var f=null;[].forEach.call(document.querySelectorAll("#snAg .sn-fi"),function(e){if(e.getAttribute("data-i")===id)f=e});
    if(f){if(f.scrollIntoView)f.scrollIntoView({block:"center"});f.classList.add("sn-fl")}},90);return r};
/* el «cuánto falta» se pone al día solo, una vez por minuto, mientras se está viendo la Agenda */
setInterval(function(){try{if(VIEW==="agenda"&&!document.hidden&&B&&ahora()!==MIN)pinta()}catch(e){}},15000);
document.addEventListener("visibilitychange",function(){try{if(!document.hidden&&B&&VIEW==="agenda")pinta()}catch(e){}});
window.CITALY_SENCILLA={pinta:pinta,limpiar:limpiar,estado:function(){return{he:HE,mas:MAS,px:PX}}};
vista();try{if(B)renderAg()}catch(e){}
})();
