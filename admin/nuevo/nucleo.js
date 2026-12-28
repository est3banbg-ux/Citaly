/* Citaly · admin nuevo — NÚCLEO.
   Copia del script del admin clásico (admin/index.html). Las funciones que escriben en Firestore son las mismas.
   Cambios respecto al clásico (ver el informe): la sesión se atiende cuando ya cargó todo (DOMContentLoaded), rutas ../ → ../../ (demo y abrir la web al crear) y los
   campos hot/g/re de cada servicio que la app guarda y el clásico borraba al guardar. La interfaz nueva
   (ui.js) reemplaza render, renderPays, edRender y closeEd. */
"use strict";
var $=function(i){return document.getElementById(i)},C=CITALY,MN=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
var DS=["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"],DURS=[15,30,45,60,75,90,105,120,150,180,240,300,360,480];
var RESERVED=["app","admin","r","w","demo","www","api","citaly","ayuda","precios","login","privacidad","terminos","img","docs","eliminar-datos","webhook","404"];
var SUBS={},BIZ={},PAYS=[],F="all";
function safeImg(u){u=String(u||"");return /^data:image\/(webp|jpeg|jpg|png|gif);base64,[A-Za-z0-9+\/=]+$/.test(u)||/^(\.\.\/|\/)(demo|img)\/[\w\/.-]+$/.test(u)||/^https:\/\/[\w.-]+\/[^"'<>\s]*$/.test(u)?u:""}
function crc(n){return "₡"+Math.round(n||0).toLocaleString("es-CR")}
/* Plan anual (5 dic 2026): subs.price es lo que paga por ciclo (mes o año). Para la plata del mes (MRR) cuenta 1/12 del año. */
function mesDe(s){var p=+(s&&s.price)||0;return s&&s.ciclo==="anual"?Math.round(p/12):p}
function cicloTxt(s){return s&&s.ciclo==="anual"?"/año":"/mes"}
function anualTxt(s){return s&&s.ciclo==="anual"?" anual":""}

function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function fd(ms){var d=new Date(ms);return d.getDate()+" "+MN[d.getMonth()]+" "+d.getFullYear()}
function pad(n){return n<10?"0"+n:""+n}
function ymd(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function tm(s){var p=String(s||"0:0").split(":");return +p[0]*60+ +p[1]}
function durTxt(m){var h=Math.floor(m/60),r=m%60;return ((h?h+" h":"")+(h&&r?" ":"")+(r?r+" min":""))||"0 min"}
function toast(t){var e=$("toast");e.textContent=t;e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){e.classList.remove("on")},2600)}
function telN(v){var n=String(v||"").replace(/\D/g,"");if(n.length===11&&n.indexOf("506")===0)n=n.slice(3);return n}
function waUrl(t,m){t=telN(t);var mob=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);return (mob?"whatsapp://send":"https://api.whatsapp.com/send")+"?phone="+(t.length===8?"506"+t:t)+(m?"&text="+encodeURIComponent(m):"")}
function slugify(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40).replace(/-+$/,"")}
function emails(t){return String(t||"").toLowerCase().split(/[\s,;]+/).map(function(x){return x.trim()}).filter(function(x){return /^\S+@\S+\.\S+$/.test(x)})}
function lines(t){return String(t||"").split(/\n/).map(function(x){return x.trim()}).filter(Boolean)}
var FA=firebase.initializeApp(C.fb,"admin");var auth=FA.auth(),db=FA.firestore(),TS=firebase.firestore.Timestamp;

/* admin nuevo: se espera a que carguen ui.js y extra.js (DOMContentLoaded) antes de atender la sesión; si Firebase
   respondía antes, se dibujaba con el render viejo y no se cargaban notas ni prospectos. */
auth.onAuthStateChanged(function(u){if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",function(){onAuth(u)},{once:true});return}onAuth(u)});
function onAuth(u){$("load").hidden=true;$("out").hidden=!u;
  if(!u){$("login").hidden=false;$("main").hidden=true;$("ed").hidden=true;return}
  if(u.email!==C.admin){$("login").hidden=false;$("lErr").textContent="Esta cuenta ("+u.email+") no es la de administrador.";return}
  $("login").hidden=true;$("main").hidden=false;listen()}
$("gIn").onclick=function(){auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(function(e){if(e.code!=="auth/popup-closed-by-user")$("lErr").textContent=e.message})};
$("out").onclick=function(){auth.signOut()};
var listening=false;
function listen(){if(listening)return;listening=true;
  db.collection("subs").onSnapshot(function(s){SUBS={};s.forEach(function(d){SUBS[d.id]=d.data()});render()},err);
  db.collection("biz").onSnapshot(function(s){BIZ={};s.forEach(function(d){BIZ[d.id]=d.data()});render()},err);
  db.collection("payments").orderBy("at","desc").limit(200).onSnapshot(function(s){PAYS=s.docs.map(function(d){return d.data()});renderPays()},err)}
function err(e){console.error(e);toast(e.code==="permission-denied"?"Sin permiso: revisa las reglas de Firestore":"Error de conexión")}

/* ---------- LISTA ---------- */
function state(s){if(!s)return "none";if(s.status==="suspended")return "suspended";if(s.demo)return "demo";if(s.status==="trial")return "trial";return "active"}
function monthly(s){return !!s&&(s.plan==="trial"||s.plan==="mensual")}
function untilMs(s){return s&&s.until&&s.until.toMillis?s.until.toMillis():0}
function late(s){return monthly(s)&&s.status!=="suspended"&&untilMs(s)<Date.now()}
function addMonth(ms){var d=new Date(ms),day=d.getDate();d.setMonth(d.getMonth()+1);if(d.getDate()!==day)d.setDate(0);return d.getTime()}
function addMonths(ms,n){var d=new Date(ms),day=d.getDate();d.setMonth(d.getMonth()+n);if(d.getDate()!==day)d.setDate(0);return d.getTime()}
var PLANS={trial:{n:"Prueba gratis "+(C.trialDays||30)+" días → mensual",p:0},mensual:{n:"Mensual",p:0},promo:{n:"Promo de lanzamiento",p:C.setup.promo},standard:{n:"Standard",p:C.setup.std},pers:{n:"Personalizado",p:C.setup.pers}};
var FAR=function(){return TS.fromMillis(Date.now()+100*365*864e5)};
/* 7 dic 2026: una cuenta de Demo vence en 100 años (FAR). Si al sacarla de Demo se le queda esa fecha, sale como
   «Prueba · 36494 d» y no se le vence nunca. lejos(s) = tiene la fecha de una demo (más de 50 años: FAR da ~100 y ninguna fecha
   real, ni una puesta a mano para una alianza, llega ahí); finHoy() = hoy a las 11:59 p. m. de Costa Rica. */
function lejos(s){return untilMs(s)>Date.now()+50*365*864e5}
function finHoy(){var d=new Date(Date.now()-6*3600e3);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),23,59)+6*3600e3}
/* Estado público (30 nov): est/{id} = {status, until}, copia de subs/{id} que leen las páginas sin sesión (subs ya no es público).
   Todo lo que cambia status o until de subs escribe est en el MISMO lote (estTras = cómo queda subs después del merge).
   Si las reglas de Firebase todavía no conocen est (paso 1 sin pegar), el lote se repite sin est para no dejar de guardar;
   «Sincronizar estado público» (Más → Enlaces) lo pone al día después. El admin clásico hace lo mismo. */
function estDe(s){s=s||{};return {status:s.status==null?null:s.status,until:s.until==null?null:s.until}}
function estTras(s,o){var r=estDe(s);if(o&&"status" in o)r.status=o.status==null?null:o.status;if(o&&"until" in o)r.until=o.until==null?null:o.until;return r}
function conEst(arma){return arma(true).commit().catch(function(e){if(e&&e.code==="permission-denied")return arma(false).commit();throw e})}
function paidOf(id){return PAYS.filter(function(p){return p.biz===id}).reduce(function(a,p){return a+(+p.amt||0)},0)}
function totalOf(s){if(monthly(s))return 0;return s&&!s.demo?(s.total!=null?+s.total:(PLANS[s.plan]||PLANS.standard).p):0}
function render(){var ids=Object.keys(BIZ),now=Date.now(),c={active:0,suspended:0,demo:0,none:0,trial:0},owe=0,promo=0,mrr=0,lateN=0;
  ids.forEach(function(i){var s=SUBS[i],st=state(s);if(c[st]!=null)c[st]++;if(st!=="demo"&&st!=="none"){owe+=Math.max(0,totalOf(s)-paidOf(i));if(s.plan==="promo")promo++}
    if(s&&s.plan==="mensual"&&st==="active"&&!late(s))mrr+=mesDe(s);if(late(s)&&s.plan==="mensual")lateN++});
  var mStart=new Date();mStart.setDate(1);mStart.setHours(0,0,0,0);
  var all=PAYS.reduce(function(a,p){return a+(+p.amt||0)},0),mon=PAYS.filter(function(p){return p.at>=mStart.getTime()}).reduce(function(a,p){return a+(+p.amt||0)},0);
  $("kpis").innerHTML='<div class="kpi big"><span>Cobrado en total</span><b>'+crc(all)+'</b></div>'
    +k("Cobrado este mes",crc(mon))+k("Ingreso fijo al mes",crc(mrr))+k("En prueba gratis",c.trial)+k("Mensualidad vencida",lateN)+k("Negocios activos",c.active)+k("Saldo por cobrar",crc(owe));
  var q=$("q").value.trim().toLowerCase();
  var L=ids.map(function(i){return {id:i,s:SUBS[i]||null,b:BIZ[i]}}).filter(function(x){var st=state(x.s);if(F==="late"){if(!late(x.s))return false}else if(F==="owe"){if(st==="demo"||Math.max(0,totalOf(x.s)-paidOf(x.id))<=0)return false}else if(F!=="all"&&st!==F)return false;
      return !q||CITALY.fz(q,[x.b.name,x.b.email,x.b.slug,x.b.wa,(x.b.team||[]).join(" "),(typeof ADM!=="undefined"&&ADM[x.id]?(ADM[x.id].tags||[]).join(" ")+" "+(ADM[x.id].note||""):"")].join(" "))>0})
    .sort(function(a,b){return (b.b.created&&b.b.created.toMillis?b.b.created.toMillis():0)-(a.b.created&&a.b.created.toMillis?a.b.created.toMillis():0)});
  $("list").innerHTML=L.length?L.map(function(x){var st=state(x.s),b=x.b,s=x.s,tot=totalOf(s),paid=paidOf(x.id),due=Math.max(0,tot-paid);
      var dl=Math.ceil((untilMs(s)-Date.now())/864e5);
      var p=st==="demo"?'<span class="pill warn">Demo</span>':st==="trial"?(dl>0?'<span class="pill">Prueba · '+dl+' d</span>':'<span class="pill bad">Prueba vencida</span>'):late(s)?'<span class="pill bad">Vencido</span>':s&&s.plan==="mensual"&&st==="active"?'<span class="pill ok">Al día</span>':st==="suspended"?'<span class="pill bad">Pausado</span>':st==="none"?'<span class="pill bad">Sin plan</span>':due>0?'<span class="pill warn">Saldo '+crc(due)+'</span>':'<span class="pill ok">Pagado</span>';
      var plan=s&&s.plan==="mensual"?(C.plans[s.tier||"arranque"]||{}).n+anualTxt(s)+" · "+crc(s.price||0)+cicloTxt(s):s&&s.plan==="trial"?"Prueba gratis"+(b.self?" (se registró solo)":""):s&&!s.demo&&PLANS[s.plan]?PLANS[s.plan].n:"",mods=b.mods?Object.keys(b.mods).filter(function(k){return b.mods[k]&&C.mods[k]}).map(function(k){return C.mods[k].ic}).join(""):"";
      return '<div class="biz"><div class="hd"><div class="av">'+(b.logo?'<img alt="" src="'+esc(safeImg(b.logo))+'">':esc((b.name||"?").charAt(0)))+'</div><div class="m"><b>'+esc(b.name||"(sin nombre)")+'</b><span>'+esc(b.email||"")+((b.team||[]).length?" + "+b.team.length+" del equipo":"")+'</span><span>'+(b.slug?'citalyapp.com/'+esc(b.slug):"")+(plan?" · "+plan:"")+(mods?" · "+mods:"")+'</span></div>'+p+'</div>'
        +(monthly(s)&&st!=="suspended"?'<p class="small mute" style="margin:8px 0 0">'+(st==="trial"?"Prueba hasta ":"Pagado hasta ")+'<b>'+fd(untilMs(s))+'</b></p>':"")
        +(st!=="demo"&&st!=="none"&&!monthly(s)?'<p class="small mute" style="margin:8px 0 0">Pagó '+crc(paid)+' de '+crc(tot)+(due?' · <b style="color:var(--bad)">debe '+crc(due)+'</b>':' · ✓ completo')+'</p>':"")
        +'<div class="ac"><button class="btn sm" data-a="edit" data-id="'+x.id+'">✏️ Editar</button>'
        +(b.slug?'<a class="btn sm alt" target="_blank" href="../'+esc(b.slug)+'">🌐 Web</a><a class="btn sm alt" target="_blank" href="../r/?n='+esc(b.slug)+'">📅 Reservas</a>':"")
        +((s&&s.demo)||st!=="demo"?'<button class="btn sm ghost" data-a="pay" data-id="'+x.id+'">💸 '+(monthly(s)||(s&&s.demo)?"Registrar mensualidad":"Registrar pago")+'</button>':"")
        +(b.wa?'<a class="btn sm wa" target="_blank" rel="noopener" href="'+waUrl(b.wa,st==="trial"?"¡Hola"+(b.owner?" "+String(b.owner).split(" ")[0]:"")+"! 👋 Te escribe Esteban de Citaly. Vi que creaste la cuenta de "+(b.name||"tu negocio")+". ¿Te ayudo a dejarla lista en 5 minutos? Con el plan "+C.plans[C.promoPlan].n+" pagás solo ₡"+(C.monthly.promo).toLocaleString("es-CR")+" "+(C.promoMesesTxt?C.promoMesesTxt():"los primeros "+C.monthly.promoMonths+" meses")+" 🔥":"¡Hola! Te escribe Esteban de Citaly 👋")+'">WhatsApp</a>':"")
        +(b.email?'<button class="btn sm ghost" data-a="promo" data-id="'+x.id+'">'+(b.noPromo?"🔕 Sin promos":"🔔 Recibe promos")+'</button>':"")
        +(s?(st==="suspended"?'<button class="btn sm ghost" data-a="on" data-id="'+x.id+'">Reactivar</button>':'<button class="btn sm danger" data-a="off" data-id="'+x.id+'">Pausar</button>'):"")+'</div></div>'}).join("")
    :'<div class="card mute" style="text-align:center">'+(ids.length?"Nada con ese filtro.":"Todavía no hay negocios. Toca <b>+ Nuevo negocio</b>.")+'</div>'}
function k(l,v){return '<div class="kpi"><span>'+l+'</span><b>'+v+'</b></div>'}
function renderPays(){$("pays").innerHTML=PAYS.length?PAYS.map(function(p){return '<div class="li"><span>'+esc(p.name||"")+' <span class="pill">'+(p.type==="setup"?"Instalación":p.type==="saldo"?"Saldo":p.type==="mes"?"Mensualidad":esc(p.what||"Extra"))+'</span><br><span class="mute small">'+fd(p.at)+'</span></span><b>'+crc(p.amt)+'</b></div>'}).join(""):'<p class="mute small" style="margin:0">Aún no hay pagos registrados.</p>';render()}
$("q").oninput=render;
$("f").onclick=function(e){var b=e.target.closest("button");if(!b)return;F=b.dataset.f;Array.prototype.forEach.call(this.children,function(x){x.setAttribute("aria-pressed",x===b)});render()};
$("expM").onclick=function(){var seen={},rows=[["email","first_name","last_name","unsubscribed"]];Object.keys(BIZ).forEach(function(i){var b=BIZ[i];var em=String(b.email||"").trim().toLowerCase();if(!/^\S+@\S+\.\S+$/.test(em)||seen[em])return;seen[em]=1;var fn=String(b.owner||b.name||"").trim().split(/\s+/)[0]||"";var ln=b.owner?"":"";rows.push([em,fn,ln,b.noPromo?"true":"false"])});if(rows.length<2){toast("No hay correos todavía");return}var csv=rows.map(function(r){return r.map(function(v){return '"'+String(v).replace(/"/g,'""')+'"'}).join(",")}).join("\n");var bl=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),u=URL.createObjectURL(bl),l=document.createElement("a");l.href=u;l.download="citaly-correos-"+ymd(new Date())+".csv";document.body.appendChild(l);l.click();setTimeout(function(){l.remove();URL.revokeObjectURL(u)},500);toast((rows.length-1)+" correos exportados")};
$("list").onclick=function(e){var b=e.target.closest("[data-a]");if(!b)return;var id=b.dataset.id,s=SUBS[id],bz=BIZ[id]||{},a=b.dataset.a,ref=db.doc("subs/"+id);
  if(a==="promo"){var nv=!bz.noPromo;db.doc("biz/"+id).set({noPromo:nv},{merge:true}).then(function(){toast(nv?"No recibirá promos":"Recibirá promos")},function(er){toast("No se pudo: "+er.message)});return}
  if(a==="edit"){openEd(id);return}
  if(a==="pay"&&(monthly(s)||(s&&s.demo))){var TK=["arranque","turbo","nitro"],YR=TK.filter(function(k){return !!(C.anual&&C.anual(k))}),ci=Math.max(0,TK.indexOf(s.tier||"arranque")),yi=s.ciclo==="anual"?YR.indexOf(s.tier||"arranque"):-1,tq=prompt("¿Qué plan pagó "+(bz.name||"")+"?\n"+TK.map(function(k,i){return (i+1)+" = "+C.plans[k].n+" ("+crc(C.plans[k].crc)+")"}).concat(YR.map(function(k,i){return (TK.length+i+1)+" = "+C.plans[k].n+" anual ("+crc(C.anual(k).crc)+")"})).join("\n"),yi>=0?TK.length+yi+1:ci+1);if(tq==null)return; /* quien paga el año: se sugiere su anual */
    /* 5 dic 2026: también el plan anual (12 meses, ciclo «anual», sin promo); la promo de Arranque dura lo que diga C.promoLim (1 mes, o 3 si venía con la vieja) */
    var nq=+String(tq).trim();if(!(nq>=1&&nq<=TK.length+YR.length&&nq%1===0)){toast("Escribí un número del 1 al "+(TK.length+YR.length)+": no se registró nada");return}
    var qi=nq-1,yr=qi>=TK.length,tk=yr?YR[qi-TK.length]:TK[qi],lim=C.promoLim?C.promoLim(s):C.monthly.promoMonths;
    var mo=+s.months||0,left=!!s.leftPromo||(!!s.tier&&s.tier!==C.promoPlan&&s.status!=="trial")||tk!==C.promoPlan,promo=!yr&&tk===C.promoPlan&&!s.leftPromo&&mo<lim&&!(s.tier&&s.tier!==C.promoPlan&&s.status!=="trial"),def=yr?C.anual(tk).crc:promo?C.monthly.promo:C.plans[tk].crc,amt=prompt("¿Cuánto pagó "+(bz.name||"")+(yr?" por el año? (12 meses)":" de mensualidad? (mes "+(mo+1)+(promo?", precio de promo":"")+")"),def);if(amt==null)return;amt=+String(amt).replace(/\D/g,"")||0;if(!amt)return;
    var base=s.demo||lejos(s)?Date.now():Math.max(Date.now(),untilMs(s))  /* con fecha de demo, el mes cuenta desde hoy */,nu=yr?addMonths(base,12):addMonth(base),un=TS.fromMillis(nu);
    var sv={plan:"mensual",ciclo:yr?"anual":"mensual",demo:false,tier:tk,status:"active",price:amt,months:mo+(yr?12:1),leftPromo:left,until:un};
    if(tk===C.promoPlan&&!yr&&!left&&!(+s.promoMeses>0))sv.promoMeses=lim; // la promo que le tocó queda anotada, igual que en el Worker
    conEst(function(ce){var bt=db.batch();
      bt.set(ref,sv,{merge:true});
      if(ce)bt.set(db.doc("est/"+id),{status:"active",until:un});
      bt.set(db.collection("payments").doc(),{biz:id,name:bz.name||"",amt:amt,at:Date.now(),type:yr?"anual":"mes",what:yr?"Plan anual":"Mensualidad"});return bt})
    .then(function(){toast((yr?"Año registrado ✓ hasta ":"Mensualidad registrada ✓ hasta ")+fd(nu));if(bz.wa)askWa(bz.wa,"¡Hola! Recibimos tu pago de "+crc(amt)+" ✅ Tu Citaly queda activo hasta el "+fd(nu)+". ¡Gracias! 🙌")},function(x){toast(x.message)});return}
  if(a==="pay"){var due=Math.max(0,totalOf(s)-paidOf(id)),amt=prompt(due?"¿Cuánto pagó "+(bz.name||"")+"? Debe "+crc(due)+" de la instalación.":"¿Cuánto pagó "+(bz.name||"")+"? (por ejemplo, un módulo o un cambio a la medida)",due||C.modFrom);if(amt==null)return;amt=+String(amt).replace(/\D/g,"")||0;if(!amt)return;
    var what=due?"saldo":(prompt("¿Qué pagó? (ej: módulo de insumos, cambio de diseño)","Módulo")||"Extra").slice(0,60),bt=db.batch();
    if(!due&&s)bt.set(ref,{total:totalOf(s)+amt},{merge:true});
    bt.set(db.collection("payments").doc(),{biz:id,name:bz.name||"",amt:amt,at:Date.now(),type:due?"saldo":"extra",what:due?"Saldo de la instalación":what});
    bt.commit().then(function(){toast("Pago registrado ✓");if(bz.wa)askWa(bz.wa,"¡Hola! Recibimos tu pago de "+crc(amt)+" ✅ ¡Muchas gracias! 🙌 — Citaly")},function(x){toast(x.message)})}
  function estado(st){return conEst(function(ce){var bt=db.batch();bt.update(ref,{status:st});if(ce)bt.set(db.doc("est/"+id),estTras(s,{status:st}));return bt})}
  if(a==="off"&&confirm("¿Pausar a "+(bz.name||"este negocio")+"? Su página dejará de recibir reservas."))estado("suspended").then(function(){toast("Pausado")});
  if(a==="on")estado("active").then(function(){toast("Reactivado")})};

/* ---------- EDITOR DE NEGOCIO ---------- */
var E=null;
function blank(){var t=C.types.otro;return {id:null,name:"",type:"",slug:"",slugOk:false,wa:"",addr:"",email:"",team:"",color:C.colors[0],logo:"",
  services:[],hours:[0,1,2,3,4,5,6].map(function(d){return {on:d>=1&&d<=6,a:"08:00",b:"18:00"}}),home:false,zones:[],
  tagline:"",blurb:"",promo:"",web:{faqs:[],reviews:[]},fotos:[],delFotos:[],
  plan:"trial",total:0,paidNow:0,demo:false,mods:{},veh:[{n:"Sedán o hatchback",x:0},{n:"SUV o pick-up",x:5000}],extra:{},unit:""}}
function openEd(id,fotosYa){  /* admin nuevo: fotosYa = fotos ya leídas (para refrescar la ficha sin volver a leerlas) */
  if(!id){E=blank();edRender();return}
  var b=BIZ[id],s=SUBS[id]||{};if(!b)return;if(!fotosYa)$("load").hidden=false;
  (fotosYa?Promise.resolve({docs:fotosYa.map(function(f){return {id:f.id,data:function(){return f}}})}):db.collection("pub/"+b.slug+"/fotos").orderBy("i").get()).then(function(q){return q.docs.map(function(d){var x=d.data();return {id:d.id,img:x.img,cap:x.cap||"",ba:x.ba===true}})},function(){return []}).then(function(fotos){$("load").hidden=true;
    E={id:id,name:b.name||"",type:b.type||"otro",slug:b.slug,slugOk:true,wa:b.wa||"",addr:b.addr||"",email:b.email||"",team:(b.team||[]).join("\n"),color:b.color||C.colors[0],logo:b.logo||"",
      services:(b.services||[]).map(function(x){return Object.assign({},x)}),hours:(b.hours||blank().hours).map(function(h){return Object.assign({},h)}),home:!!b.home,zones:(b.zones||[]).map(function(z){return Object.assign({},z)}),
      tagline:b.tagline||"",blurb:b.blurb||"",promo:b.promo||"",web:JSON.parse(JSON.stringify(b.web||{})),fotos:fotos,delFotos:[],
      plan:PLANS[s.plan]?s.plan:"standard",total:totalOf(s)||(PLANS[s.plan]||PLANS.standard).p,paidNow:0,demo:!!s.demo,mods:Object.assign({},b.mods||{}),veh:(b.veh&&b.veh.length?b.veh:blank().veh).map(function(v){return Object.assign({},v)}),
      oldEmails:[b.email].concat(b.team||[]).filter(Boolean).map(function(x){return x.toLowerCase()}),
      extra:{open:b.open,ahead:b.ahead,lead:b.lead,showPrices:b.showPrices,askHow:b.askHow,goal:b.goal},
      unit:typeof b.unit==="string"?b.unit:""};  /* «¿Qué atiende tu negocio?» (cfg.js: C.unidades); vacío = según el tipo */
    E.web.faqs=E.web.faqs||[];E.web.reviews=E.web.reviews||[];edRender()})}
function closeEd(){E=null;$("ed").hidden=true;$("main").hidden=false;window.scrollTo(0,0)}
function sec(t,sub){return '<h2>'+t+'</h2>'+(sub?'<p class="hint" style="margin-bottom:6px">'+sub+'</p>':"")}
function tog(id,on){return '<label class="toggle"><input type="checkbox" id="'+id+'"'+(on?" checked":"")+'><span></span></label>'}
function edRender(){var nw=!E.id,W=E.web;$("main").hidden=true;$("ed").hidden=false;
  var h='<div class="between" style="margin:10px 0 12px"><h1>'+(nw?"Nuevo negocio":esc(E.name))+'</h1><button class="btn sm ghost" id="eX">Cerrar</button></div>';
  if(nw)h+='<div class="demo"><span style="flex:1">¿Armando la demo? Llena todo con los datos, logo y fotos de GlassStudioCR.</span><button class="btn sm" id="eDemo">Usar GlassStudioCR</button></div>';
  // llenar con IA
  if(C.iaUrl)h+='<div class="card"><b>✨ Llenar con los mensajes del cliente</b><p class="hint" style="margin:4px 0 8px">Pega lo que te escribió por WhatsApp (servicios, precios, horario, dónde atiende). La IA llena el formulario y tú revisas antes de guardar. No cambia nada hasta que toques Guardar.</p><textarea id="impT" maxlength="6000" style="min-height:90px" placeholder="Ej: Ofrezco lavado 8mil sedan y 10000 suv. Atiendo miércoles y jueves de 8 a 2…"></textarea><div class="row" style="margin-top:8px"><button class="btn sm" id="impGo">Llenar formulario</button></div><div id="impR" class="hint" style="margin-top:8px" hidden></div></div>';
  // datos
  h+='<div class="card">'+sec("1. Datos del negocio")
    +'<label for="eN">Nombre</label><input id="eN" maxlength="50" value="'+esc(E.name)+'" placeholder="Ej: Barbería El Legado">'
    +'<label for="eT">Tipo de negocio</label><select id="eT"><option value="">Elige…</option>'+Object.keys(C.types).map(function(k){return '<option value="'+k+'"'+(E.type===k?" selected":"")+'>'+C.types[k].ic+" "+esc(C.types[k].n)+'</option>'}).join("")+'</select>'
    +'<label for="eS">Link</label>'+(nw?'<div class="slugbox"><b>citalyapp.com/</b><input id="eS" maxlength="40" autocapitalize="off" autocomplete="off" spellcheck="false" value="'+esc(E.slug)+'"></div><p class="small" id="eSm" style="margin:6px 0 0"></p>':'<div class="slugbox"><b>citalyapp.com/'+esc(E.slug)+'</b></div><p class="hint">El link no se puede cambiar después de creado.</p>')
    +'<label for="eW">WhatsApp del negocio</label><input id="eW" inputmode="tel" maxlength="15" value="'+esc(E.wa)+'" placeholder="8888 8888">'
    +'<label for="eA">Dirección o zona (opcional)</label><input id="eA" maxlength="120" value="'+esc(E.addr)+'" placeholder="Ej: Santa Ana, 200 m oeste de la iglesia">'
    +'</div>';
  // acceso
  h+='<div class="card">'+sec("2. Quién entra a la app","Con estos correos entran a citalyapp.com/app. Con Google entran directo; con otro correo crean su contraseña y lo confirman.")
    +'<label for="eE">Correo del dueño <span class="mute small">(en una demo para un prospecto puede quedar vacío)</span></label><input id="eE" type="email" inputmode="email" value="'+esc(E.email)+'" placeholder="dueno@gmail.com">'
    +'<label for="eTm">Correos del equipo (opcional, uno por línea)</label><textarea id="eTm" placeholder="ayudante@gmail.com">'+esc(E.team)+'</textarea>'
    +'</div>';
  // marca
  h+='<div class="card">'+sec("3. Logo y color")
    +'<div class="logoup"><div class="lg" id="eLg">'+(E.logo?'<img alt="" src="'+esc(safeImg(E.logo))+'">':"📷")+'</div><div class="row" style="flex:1"><button class="btn sm alt" id="eLb">Subir logo</button>'+(E.logo?'<button class="btn sm danger" id="eLr">Quitar</button>':"")+'</div></div><input type="file" id="eLf" accept="image/*" hidden>'
    +'<label>Color de la marca</label><div class="swatches" id="eC">'+C.colors.map(function(c){return '<button style="background:'+c+'" data-c="'+c+'" aria-pressed="'+(E.color===c)+'" aria-label="Color '+c+'"></button>'}).join("")+'<input type="color" id="eCc" value="'+esc(E.color)+'" aria-label="Otro color"></div>'
    +'<p class="hint">Que se lea bien con letra blanca encima (colores medios u oscuros).</p>'
    +'<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><button class="btn sm alt" id="ePg" type="button">✨ Colores del logo</button><button class="btn sm ghost" id="ePx" type="button"'+(E.web.pal?"":" hidden")+'>Quitar paleta</button></div><div id="ePc" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"></div><p class="hint" id="ePm">'+(E.web.pal?"Paleta activa: "+esc(E.web.pal.n||"a tu gusto"):"")+'</p></div>';
  // servicios
  h+='<div class="card">'+sec("4. Servicios y precios","La duración bloquea la agenda.")+'<div id="eSv"></div><button class="btn ghost" id="eSvA" style="margin-top:8px">+ Agregar servicio</button></div>';
  // horario
  h+='<div class="card">'+sec("5. Horario")+[1,2,3,4,5,6,0].map(function(d){var x=E.hours[d];return '<div class="hrow"><button class="chip" data-hd="'+d+'" aria-pressed="'+!!x.on+'">'+DS[d]+'</button><input type="time" step="1800" id="ha'+d+'" value="'+x.a+'"'+(x.on?"":" disabled")+'><input type="time" step="1800" id="hb'+d+'" value="'+x.b+'"'+(x.on?"":" disabled")+'></div>'}).join("")+'</div>';
  // domicilio
  h+='<div class="card"><div class="between"><div>'+sec("6. Servicio a domicilio","La página de reservas le pide al cliente su ubicación.")+'</div>'+tog("eH",E.home)+'</div><div id="eZw"'+(E.home?"":" hidden")+'><label>Zonas (deja el monto vacío si es gratis)</label><div id="eZ"></div><button class="btn ghost" id="eZa" style="margin-top:8px">+ Agregar zona</button></div></div>';
  // web
  h+='<div class="card">'+sec("7. Página web","Lo que se ve en citalyapp.com/"+esc(E.slug||"negocio")+". Todo es opcional menos la frase principal.")
    +'<label for="wTg">Frase principal</label><input id="wTg" maxlength="70" value="'+esc(E.tagline)+'" placeholder="Ej: Tu mejor corte, sin hacer fila">'
    +'<label for="wBl">Descripción corta</label><textarea id="wBl" maxlength="260" placeholder="Qué hacen, dónde y por qué elegirlos. 1 o 2 frases.">'+esc(E.blurb)+'</textarea>'
    +'<label for="wPr">Promoción</label><input id="wPr" maxlength="90" value="'+esc(E.promo)+'" placeholder="Ej: 10% de descuento en tu primera cita">'
    +'<label for="wPn">Detalle de la promoción</label><input id="wPn" maxlength="120" value="'+esc(W.promoNote||"")+'" placeholder="Ej: Solo reservando desde la página">'
    +'<label for="wFt">Puntos fuertes (uno por línea, máximo 4)</label><textarea id="wFt" placeholder="Domicilio gratis en la GAM&#10;Listo en 2 horas">'+esc(W.feats||"")+'</textarea>'
    +'<label for="wAb">Sobre nosotros</label><textarea id="wAb" maxlength="900" style="min-height:100px" placeholder="La historia del negocio, cómo trabajan, qué los hace diferentes.">'+esc(W.about||"")+'</textarea>'
    +'<label for="wSn">Nota debajo de los precios</label><input id="wSn" maxlength="160" value="'+esc(W.svcNote||"")+'" placeholder="Ej: Si el carro es otro tipo, el precio se ajusta al real.">'
    +'<label for="wHn">Nota del servicio a domicilio</label><input id="wHn" maxlength="160" value="'+esc(W.homeNote||"")+'" placeholder="Ej: Trabajamos en tu casa o en el parqueo de tu trabajo.">'
    +'<label>Preguntas frecuentes</label><div id="wFq"></div><button class="btn ghost" id="wFqA" style="margin-top:8px">+ Agregar pregunta</button>'
    +'<label for="wVd">Videos (un link por línea, con título opcional)</label><textarea id="wVd" style="min-height:70px" placeholder="https://www.tiktok.com/@negocio/video/123…&#10;https://www.youtube.com/watch?v=…">'+esc((W.videos||[]).map(function(v){return v.u+(v.c?" "+v.c:"")}).join("\n"))+'</textarea><p class="hint" style="margin-top:-2px">TikTok, Instagram, Facebook o YouTube. Los links cortos se convierten solos al salir del cuadro. Se muestran hasta 6 (Arranque y prueba), 12 (Turbo) o 24 (Nitro).</p>'
    +'<label>Reseñas de clientes reales</label><p class="hint" style="margin-top:-2px">Copia reseñas reales (Google, Facebook, Instagram) y pon de dónde salen.</p><div id="wRv"></div><button class="btn ghost" id="wRvA" style="margin-top:8px">+ Agregar reseña</button>'
    +'<label for="wGr">Link para dejar reseña en Google</label><input id="wGr" inputmode="url" value="'+esc(W.greview||"")+'" placeholder="https://g.page/r/…">'
    +'<div class="r3"><div><label for="wIg">Instagram</label><input id="wIg" inputmode="url" value="'+esc(W.ig||"")+'" placeholder="instagram.com/…"></div><div><label for="wFb">Facebook</label><input id="wFb" inputmode="url" value="'+esc(W.fb||"")+'" placeholder="facebook.com/…"></div></div>'
    +'<div class="r3"><div><label for="wTt">TikTok</label><input id="wTt" inputmode="url" value="'+esc(W.tt||"")+'" placeholder="tiktok.com/@…"></div><div><label for="wEm">Correo público</label><input id="wEm" type="email" value="'+esc(W.email||"")+'"></div></div>'
    +'</div>';
  // fotos
  h+='<div class="card">'+sec("8. Fotos de trabajos","La primera sale en la portada. Máximo 12.")+'<div class="photos" id="ePh"></div><div style="height:8px"></div><button class="btn alt" id="ePhA">+ Subir fotos</button><input type="file" id="ePhF" accept="image/*" multiple hidden></div>';
  // plan
  h+='<div class="card">'+sec("9. Módulos","Funciones extra que se encienden solo para este negocio. Los demás no las ven.")
    +Object.keys(C.mods).map(function(k){var m=C.mods[k];return '<div class="between" style="margin-top:12px;gap:12px"><div><b>'+m.ic+" "+esc(m.n)+'</b><p class="hint" style="margin:2px 0 0">'+esc(m.d)+'</p></div>'+tog("md_"+k,!!E.mods[k])+'</div>'}).join("")
    +'<div id="vehCfg"'+(E.mods.vehiculo?"":" hidden")+'><label>Tipos de vehículo y cuánto suma cada uno</label><div id="eVh"></div><button class="btn ghost" id="eVhA" style="margin-top:8px">+ Agregar tipo</button><p class="hint">En "4. Servicios" marca 🚙 los servicios que cambian de precio.</p></div>'
    +'</div>';
  h+='<div class="card">'+sec("10. Plan y cobro","Prueba gratis y mensualidad, o pago único.")
    +'<label for="pPl">Plan</label><select id="pPl">'+Object.keys(PLANS).map(function(k){return '<option value="'+k+'"'+(E.plan===k&&!E.demo?" selected":"")+'>'+PLANS[k].n+(PLANS[k].p?' · '+crc(PLANS[k].p):'')+'</option>'}).join("")+'<option value="demo"'+(E.demo?" selected":"")+'>Demo (no se cobra)</option></select>'
    +'<div id="pMon"'+(E.demo||E.plan==="trial"||E.plan==="mensual"?" hidden":"")+'><label for="pTo">Total acordado (₡)</label><input id="pTo" type="number" inputmode="numeric" min="0" step="1000" value="'+esc(E.total)+'"><p class="hint">Personalizado incluye 1 módulo a la medida. Módulos extra desde '+crc(C.modFrom)+'.</p>'
    +(nw?'<label for="pSp">Pagado hoy (₡)</label><input id="pSp" type="number" inputmode="numeric" min="0" step="1000" value="'+esc(E.paidNow)+'"><p class="hint">Normalmente el 50 % al empezar. El resto lo registras con "Registrar pago" al entregar.</p>':'<p class="hint">Los pagos se registran desde la lista con "Registrar pago".</p>')+'</div>'
    +'</div>';
  h+='<p class="err" id="eErr"></p><div class="savebar"><button class="btn ghost" id="eX2" style="flex:0 0 auto;width:auto">Cancelar</button><button class="btn" id="eGo">'+(nw?"Crear negocio":"Guardar cambios")+'</button></div>';
  $("ed").innerHTML=h;window.scrollTo(0,0);edWire()}

var OPK=-1;
function svcRows(){$("eSv").innerHTML=E.services.length?E.services.map(function(s,i){return '<div class="rowl"><div class="r4"><button type="button" class="icbA" data-pk="'+i+'" aria-label="Cambiar ícono">'+(s.ic?C.ico(s.ic):"✨")+'</button><input value="'+esc(s.n)+'" data-i="'+i+'" data-k="n" maxlength="80" placeholder="Nombre del servicio"><button class="ib" data-rm="'+i+'" aria-label="Quitar">✕</button></div>'+(OPK===i?'<div class="icpkA">'+C.pickHtml(E.type,s.ic)+'<input value="'+esc(/^(i:|img:|data:)/.test(String(s.ic||""))?"":s.ic||"")+'" data-i="'+i+'" data-k="ic" maxlength="4" placeholder="o escribe un emoji" style="margin-top:8px;text-align:center"></div>':"")+'<div class="r3"><input type="number" inputmode="numeric" value="'+esc(s.p)+'" data-i="'+i+'" data-k="p" placeholder="Precio ₡"><select data-i="'+i+'" data-k="d">'+DURS.map(function(m){return '<option value="'+m+'"'+(+s.d===m?" selected":"")+'>'+durTxt(m)+'</option>'}).join("")+'</select></div>'+(E.mods&&E.mods.vehiculo?'<label class="small" style="display:flex;gap:6px;align-items:center;margin:0;font-weight:600"><input type="checkbox" data-i="'+i+'" data-k="vx"'+(s.vx?" checked":"")+' style="width:auto">🚙 El precio cambia según el vehículo</label>'+C.vpHtml(s,i,E.veh.filter(function(v){return String(v.n).trim()})):"")+'</div>'}).join(""):'<p class="mute small">Elige el tipo de negocio para cargar servicios de ejemplo, o agrégalos.</p>'}
function vehRows(){$("eVh").innerHTML=E.veh.map(function(v,i){return '<div class="rowl"><div class="r4" style="grid-template-columns:1fr 110px 36px"><input data-i="'+i+'" data-k="n" maxlength="30" value="'+esc(v.n)+'" placeholder="Ej: SUV o pick-up"><input data-i="'+i+'" data-k="x" type="number" inputmode="numeric" min="0" step="500" value="'+(v.x||"")+'" placeholder="+₡ 0"><button class="ib" data-rm="'+i+'" aria-label="Quitar">✕</button></div></div>'}).join("")}
function zoneRows(){$("eZ").innerHTML=E.zones.map(function(z,i){return '<div class="rowl"><div class="r4" style="grid-template-columns:1fr 110px 36px"><input data-i="'+i+'" data-k="n" maxlength="40" value="'+esc(z.n)+'" placeholder="Zona (ej: Heredia)"><input data-i="'+i+'" data-k="fee" type="number" inputmode="numeric" min="0" step="500" value="'+(z.fee||"")+'" placeholder="₡ extra"><button class="ib" data-rm="'+i+'" aria-label="Quitar">✕</button></div></div>'}).join("")}
function faqRows(){$("wFq").innerHTML=E.web.faqs.map(function(f,i){return '<div class="rowl"><div class="r4" style="grid-template-columns:1fr 36px"><input data-i="'+i+'" data-k="q" maxlength="140" value="'+esc(f.q)+'" placeholder="Pregunta"><button class="ib" data-rm="'+i+'" aria-label="Quitar">✕</button></div><textarea data-i="'+i+'" data-k="a" maxlength="600" placeholder="Respuesta">'+esc(f.a)+'</textarea></div>'}).join("")}
function revRows(){$("wRv").innerHTML=E.web.reviews.map(function(r,i){return '<div class="rowl"><textarea data-i="'+i+'" data-k="t" maxlength="300" placeholder="Lo que dijo el cliente">'+esc(r.t)+'</textarea><div class="r4" style="grid-template-columns:1fr 1fr 36px"><input data-i="'+i+'" data-k="n" maxlength="40" value="'+esc(r.n)+'" placeholder="Nombre (ej: Grace C.)"><input data-i="'+i+'" data-k="src" maxlength="60" value="'+esc(r.src||"")+'" placeholder="Fuente (ej: Google)"><button class="ib" data-rm="'+i+'" aria-label="Quitar">✕</button></div></div>'}).join("")}
function phRows(){$("ePh").innerHTML=E.fotos.map(function(f,i){return '<div class="ph"><img alt="" src="'+esc(safeImg(f.img))+'"><span class="n">'+(i+1)+'</span><div class="tb">'+(i?'<button data-up="'+i+'" aria-label="Mover antes">◀</button>':"")+'<button data-rm="'+i+'" aria-label="Quitar">✕</button></div><input data-i="'+i+'" maxlength="60" value="'+esc(f.cap||"")+'" placeholder="Texto (opcional)"></div>'}).join("");$("ePhA").hidden=E.fotos.length>=12}
function listWire(box,arr,redraw,num){box.oninput=box.onchange=function(e){var t=e.target;if(t.dataset.k==null)return;arr()[+t.dataset.i][t.dataset.k]=t.type==="checkbox"?t.checked:num&&num.indexOf(t.dataset.k)>=0?(t.value===""?"":+t.value):t.value};
  box.onclick=function(e){var b=e.target.closest("[data-rm]");if(!b)return;arr().splice(+b.dataset.rm,1);redraw()}}
function edWire(){
  $("eX").onclick=$("eX2").onclick=function(){if(confirm("¿Salir sin guardar?"))closeEd()};
  if($("eDemo"))$("eDemo").onclick=loadDemo;
  $("eN").oninput=function(){E.name=this.value;if($("eS")&&!E.slugEdited){$("eS").value=slugify(this.value);E.slug=$("eS").value;checkSlug()}};
  $("eT").onchange=function(){var t=C.types[this.value];E.type=this.value;if(t&&(!E.services.length||E.svcFromType)){E.services=t.svc.map(function(s,i){return {id:"s"+(i+1),n:s[0],p:s[1],d:s[2],ic:s[3]}});E.svcFromType=true;svcRows()}};
  if($("eS"))$("eS").oninput=function(){E.slugEdited=true;var v=slugify(this.value);if(v!==this.value)this.value=v;E.slug=v;clearTimeout(slugT);E.slugOk=false;$("eSm").textContent="Revisando…";$("eSm").style.color="";slugT=setTimeout(checkSlug,450)};
  $("eLb").onclick=function(){$("eLf").click()};
  $("eLf").onchange=function(){var f=this.files[0];if(!f)return;squareImg(f,256).then(function(u){E.logo=u;edRefreshLogo();if(String(E.color||"").toLowerCase()==="#6c4cf5"&&!E.web.pal)C.paletas([u],function(r){if(r.ok&&!r.neutral&&r.props[0]&&$("eC")){palSet(r.props[0]);toast("Tomamos los colores de tu logo. Puedes cambiarlos en Estilo de tu página")}})},function(){toast("No se pudo leer esa imagen")});this.value=""};
  if($("eLr"))$("eLr").onclick=function(){E.logo="";edRefreshLogo()};
  $("eC").onclick=function(e){var b=e.target.closest("button");if(!b)return;setColor(b.dataset.c)};
  $("eCc").oninput=function(){setColor(this.value)};
  $("ePg").onclick=function(){var b=this;if(!E.logo){toast("Sube el logo primero");return}b.disabled=true;palRun(function(r){b.disabled=false;if(!r.ok){toast(r.msg||"No se pudo");return}if(r.msg)toast(r.msg);palChips(r.props)})};
  $("ePx").onclick=function(){delete E.web.pal;palNote();$("ePc").innerHTML=""};
  svcRows();listWire($("eSv"),function(){return E.services},svcRows,["p","d"]);
  $("eSv").addEventListener("input",function(e){E.svcFromType=false;var t=e.target;if(t.dataset.vpi!=null)C.vpSet(E.services[+t.dataset.vpi],t.dataset.vpn,t.value)});
  $("eSv").addEventListener("change",function(e){var t=e.target;if(t.dataset.k==="vx")setTimeout(svcRows,0)});
  $("eSv").addEventListener("click",function(e){var pb=e.target.closest("[data-pk]");if(pb){OPK=OPK===+pb.dataset.pk?-1:+pb.dataset.pk;svcRows();return}var ib=e.target.closest("[data-ic]");if(ib&&OPK>=0){E.services[OPK].ic=ib.dataset.ic;E.svcFromType=false;OPK=-1;svcRows()}});
  $("eSvA").onclick=function(){E.services.push({id:"s"+Date.now(),n:"",p:"",d:60,ic:"✨"});svcRows();var ins=$("eSv").querySelectorAll('[data-k="n"]');ins[ins.length-1].focus()};
  Array.prototype.forEach.call(document.querySelectorAll("[data-hd]"),function(b){b.onclick=function(){var on=b.getAttribute("aria-pressed")!=="true";b.setAttribute("aria-pressed",on);$("ha"+b.dataset.hd).disabled=$("hb"+b.dataset.hd).disabled=!on}});
  $("eH").onchange=function(){E.home=this.checked;$("eZw").hidden=!this.checked};
  zoneRows();listWire($("eZ"),function(){return E.zones},zoneRows,["fee"]);
  $("eZa").onclick=function(){E.zones.push({n:"",fee:""});zoneRows()};
  faqRows();listWire($("wFq"),function(){return E.web.faqs},faqRows);
  $("wFqA").onclick=function(){E.web.faqs.push({q:"",a:""});faqRows()};
  revRows();listWire($("wRv"),function(){return E.web.reviews},revRows);
  $("wRvA").onclick=function(){E.web.reviews.push({t:"",n:"",src:""});revRows()};
  phRows();
  $("ePh").oninput=function(e){var t=e.target;if(t.dataset.i!=null)E.fotos[+t.dataset.i].cap=t.value};
  $("ePh").onclick=function(e){var r=e.target.closest("[data-rm]"),u=e.target.closest("[data-up]");
    if(r){var f=E.fotos.splice(+r.dataset.rm,1)[0];if(f.id)E.delFotos.push(f.id);phRows()}
    if(u){var i=+u.dataset.up,x=E.fotos[i];E.fotos[i]=E.fotos[i-1];E.fotos[i-1]=x;phRows()}};
  $("ePhA").onclick=function(){$("ePhF").click()};
  $("ePhF").onchange=function(){var fs=Array.prototype.slice.call(this.files,0,12-E.fotos.length);this.value="";if(!fs.length)return;toast("Preparando fotos…");
    fs.reduce(function(p,f){return p.then(function(){return fitImg(f,1200).then(function(u){E.fotos.push({img:u,cap:""})},function(){toast("Una foto no se pudo leer")})})},Promise.resolve()).then(phRows)};
  $("pPl").onchange=function(){var v=this.value,t=PLANS[v]?PLANS[v].p:0;$("pMon").hidden=v==="demo"||v==="trial"||v==="mensual";$("pTo").value=t;if($("pSp"))$("pSp").value=Math.round(t/2)};
  Object.keys(C.mods).forEach(function(k){$("md_"+k).onchange=function(){E.mods[k]=this.checked;if(k==="vehiculo"){$("vehCfg").hidden=!this.checked;svcRows()}}});
  vehRows();listWire($("eVh"),function(){return E.veh},vehRows,["x"]);
  $("eVh").addEventListener("change",function(){svcRows()});
  $("eVhA").onclick=function(){E.veh.push({n:"",x:0});vehRows()};
  if($("impGo"))$("impGo").onclick=impRun;
  if($("wVd"))$("wVd").onchange=function(){vidFix()};
  $("eGo").onclick=function(){var b=this;if(b.disabled)return;b.disabled=true;vidFix().then(function(){b.disabled=false;save()})}}


function vidResolve(u){if(!C.vidShort(u))return Promise.resolve(u);return auth.currentUser.getIdToken().then(function(t){return fetch(C.iaUrl.replace(/\/ia$/,"/enlace"),{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({idToken:t,url:u})})}).then(function(r){return r.json()}).then(function(j){return j&&j.ok&&j.url?j.url:u}).catch(function(){return u})}
function vidFix(){var el=$("wVd");if(!el)return Promise.resolve();var rows=lines(el.value);if(!rows.some(function(x){return C.vidShort(x.split(/\s+/)[0])}))return Promise.resolve();
  return Promise.all(rows.map(function(x){var m=x.match(/^(\S+)\s*(.*)$/);return vidResolve(m[1]).then(function(u){return u+(m[2]?" "+m[2]:"")})})).then(function(o){el.value=o.join("\n")})}
/* ---------- Llenar el formulario con los mensajes del cliente (IA) ---------- */
function impSet(id,v){var e=$(id);if(e&&v){e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}))}}
function impTm(x){return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(x||""))?x:null}
function impApply(d){var done=[];
  var sv=Array.isArray(d.services)?d.services.filter(function(x){return x&&String(x.n||"").trim()}).slice(0,20):[];
  if(sv.length){var def=(C.types[E.type]&&C.types[E.type].svc&&C.types[E.type].svc[0]&&C.types[E.type].svc[0][3])||"img:calendario";
    E.services=sv.map(function(x,i){var dd=+x.d||60,best=DURS.reduce(function(a,m){return Math.abs(m-dd)<Math.abs(a-dd)?m:a},DURS[0]),ic="img:"+String(x.ic||"").replace(/^img:/,"");
      return {id:"s"+(i+1),n:String(x.n).trim().slice(0,80),p:Math.max(0,Math.round(+x.p||0)),d:best,ic:(C.iconNames||[]).indexOf(ic)>=0?ic:def,vx:!!x.vx}});
    E.svcFromType=false;done.push(sv.length+" servicios");var z=E.services.filter(function(x){return !x.p}).length;if(z)done.push("⚠ "+z+" sin precio (ponlo antes de guardar)")}
  var vh=Array.isArray(d.veh)?d.veh.filter(function(v){return v&&String(v.n||"").trim()}).slice(0,8):[];
  if(vh.length&&E.services.some(function(s){return s.vx})){E.veh=vh.map(function(v){return {n:String(v.n).trim().slice(0,30),x:Math.max(0,Math.round(+v.x||0))}});E.mods.vehiculo=true;if($("md_vehiculo"))$("md_vehiculo").checked=true;if($("vehCfg"))$("vehCfg").hidden=false;vehRows()}
  else if(vh.length)done.push("⚠ tipos de vehículo ignorados (ningún servicio cambia de precio)");
  svcRows();
  if(d.hours&&typeof d.hours==="object"){var hs=[],n=0;for(var k=0;k<7;k++){var h=d.hours[k],a=h&&impTm(h.a),b=h&&impTm(h.b);hs.push(a&&b?[a,b]:null);if(a&&b)n++}
    if(n){for(k=0;k<7;k++){var on=!!hs[k],btn=document.querySelector('[data-hd="'+k+'"]'),ia=$("ha"+k),ib=$("hb"+k);btn.setAttribute("aria-pressed",on);ia.disabled=ib.disabled=!on;if(on){ia.value=hs[k][0];ib.value=hs[k][1]}}done.push("horario")}}
  if(d.addr){impSet("eA",String(d.addr).slice(0,120));done.push("dirección")}
  if(typeof d.home==="boolean"){E.home=d.home;if($("eH"))$("eH").checked=d.home;if($("eZw"))$("eZw").hidden=!d.home}
  impSet("wTg",String(d.tagline||"").slice(0,70));impSet("wBl",String(d.blurb||"").slice(0,260));impSet("wAb",String(d.about||"").slice(0,900));impSet("wSn",String(d.svcNote||"").slice(0,160));
  if(Array.isArray(d.feats)&&d.feats.length)impSet("wFt",d.feats.slice(0,4).map(function(x){return String(x).slice(0,60)}).join("\n"));
  if(d.tagline||d.blurb||d.about)done.push("textos de la web");
  if(Array.isArray(d.faqs)&&d.faqs.length){E.web.faqs=d.faqs.filter(function(f){return f&&f.q&&f.a}).slice(0,5).map(function(f){return {q:String(f.q).slice(0,140),a:String(f.a).slice(0,600)}});faqRows();done.push("preguntas frecuentes")}
  return done}
function impRun(){var t=$("impT").value.trim(),btn=$("impGo"),box=$("impR");if(t.length<10){toast("Pega primero los mensajes del cliente");return}
  var vl=(t.match(/https?:\/\/[^\s<>"]+/g)||[]).map(function(x){return x.replace(/[).,;]+$/,"")}).filter(function(x){return C.vid(x)||C.vidShort(x)});
  btn.disabled=true;btn.textContent="Leyendo…";box.hidden=true;collect();
  auth.currentUser.getIdToken().then(function(tok){return fetch(C.iaUrl.replace(/\/ia$/,"/importar"),{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({idToken:tok,text:t,type:E.type,name:E.name})})})
    .then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j}})})
    .then(function(x){btn.disabled=false;btn.textContent="Llenar formulario";
      if(!x.ok||!x.j.ok){var er=x.j&&x.j.error;toast(er==="admin"?"Solo el admin puede usar esto":er==="no_config"?"Falta activar /importar en el Worker":"No se pudo leer, intenta otra vez");return}
      var done=impApply(x.j.data||{}),notes=Array.isArray((x.j.data||{}).notes)?x.j.data.notes.slice(0,5):[];
      if(vl.length&&$("wVd")){var have=lines($("wVd").value),seen={};have.forEach(function(l){seen[l.split(/\s+/)[0]]=1});vl.forEach(function(l){if(!seen[l]){seen[l]=1;have.push(l)}});$("wVd").value=have.slice(0,24).join("\n");done.push(vl.length+" links de video");vidFix()}
      box.hidden=false;box.innerHTML='<b style="color:var(--ok)">✓ Llené: '+esc(done.join(", ")||"nada nuevo")+'.</b> Revisa y toca Guardar.'+(notes.length?'<ul style="margin:6px 0 0;padding-left:18px">'+notes.map(function(n){return '<li>'+esc(String(n).slice(0,160))+'</li>'}).join("")+'</ul>':"")})
    .catch(function(){btn.disabled=false;btn.textContent="Llenar formulario";toast("No se pudo conectar con el Worker")})}
var slugT;
function palOk(x){return /^#[0-9a-f]{6}$/i.test(String(x||""))}
function palSet(o){var p={a:palOk(o.a)?o.a.toLowerCase():"",h:palOk(o.h)?o.h.toLowerCase():"",bg:palOk(o.bg)?o.bg.toLowerCase():"",pm:o.pm==="light"?"light":"dark",n:String(o.n||"").slice(0,30)};if(!p.a)return;setColor(p.a,true);E.web.pal=p;palNote()}
function palNote(){if($("ePm"))$("ePm").textContent=E.web.pal?"Paleta activa: "+(E.web.pal.n||"a tu gusto"):"";if($("ePx"))$("ePx").hidden=!E.web.pal}
function palRun(cb){var urls=[E.logo].concat((E.fotos||[]).slice(0,3).map(function(f){return f&&f.img}).filter(function(u){return typeof u==="string"}));C.paletas(urls,cb)}
function palChips(list){var el=$("ePc");if(!el)return;el.innerHTML=list.map(function(o,i){return '<button type="button" class="btn sm ghost" data-i="'+i+'" style="display:flex;gap:6px;align-items:center"><i style="width:16px;height:16px;border-radius:50%;background:'+esc(o.a)+';display:inline-block"></i><i style="width:16px;height:16px;border-radius:50%;background:'+esc(o.h)+';display:inline-block"></i>'+esc(o.n)+'</button>'}).join("");el.onclick=function(e){var b=e.target.closest("[data-i]");if(b&&list[+b.dataset.i])palSet(list[+b.dataset.i])}}
function setColor(c,keep){E.color=c;if(!keep&&E.web&&E.web.pal){E.web.pal.a=c}$("eCc").value=/^#[0-9a-f]{6}$/i.test(c)?c:"#6c4cf5";Array.prototype.forEach.call($("eC").querySelectorAll("button"),function(x){x.setAttribute("aria-pressed",x.dataset.c===c)})}
function edRefreshLogo(){$("eLg").innerHTML=E.logo?'<img alt="" src="'+esc(safeImg(E.logo))+'">':"📷"}
function checkSlug(){var s=E.slug,m=$("eSm");E.slugOk=false;if(!m)return Promise.resolve(true);
  if(!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(s)){m.textContent="Usa entre 3 y 40 letras, números o guiones.";m.style.color="var(--bad)";return Promise.resolve(false)}
  if(RESERVED.indexOf(s)>=0){m.textContent="Ese nombre está reservado. Prueba otro.";m.style.color="var(--bad)";return Promise.resolve(false)}
  return db.doc("pub/"+s).get().then(function(d){if(E.slug!==s)return false;if(d.exists){m.textContent="✗ Ya lo usa otro negocio.";m.style.color="var(--bad)";return false}
    E.slugOk=true;m.textContent="✓ Disponible: citalyapp.com/"+s;m.style.color="var(--ok)";return true},function(){m.textContent="No se pudo revisar. Revisa tu internet.";m.style.color="var(--bad)";return false})}

/* imágenes: logo cuadrado y fotos con el lado más largo a S px */
function readImg(f){return new Promise(function(ok,ko){var r=new FileReader();r.onload=function(){var im=new Image();im.onload=function(){ok(im)};im.onerror=ko;im.src=r.result};r.onerror=ko;r.readAsDataURL(f)})}
function enc(c,q){var u=c.toDataURL("image/webp",q);if(u.indexOf("image/webp")<0)u=c.toDataURL("image/jpeg",q);return u}
function squareImgEl(im,S){var c=document.createElement("canvas"),s=Math.min(im.width,im.height);c.width=c.height=S;var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,S,S);x.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,S,S);return enc(c,.85)}
function fitImgEl(im,S){var k=Math.min(1,S/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
  var q=.82,u=enc(c,q);while(u.length>600000&&q>.4){q-=.12;u=enc(c,q)}return u}
function squareImg(f,S){return readImg(f).then(function(im){return squareImgEl(im,S)})}
function fitImg(f,S){return readImg(f).then(function(im){return fitImgEl(im,S)})}
function urlImg(u){return new Promise(function(ok,ko){var im=new Image();im.onload=function(){ok(im)};im.onerror=ko;im.src=u})}

/* ---------- GUARDAR ---------- */
function collect(){E.name=$("eN").value.trim();E.type=$("eT").value;if($("eUn"))E.unit=$("eUn").value;E.wa=telN($("eW").value);E.addr=$("eA").value.trim();E.email=$("eE").value.trim().toLowerCase();E.team=$("eTm").value;
  E.hours=[0,1,2,3,4,5,6].map(function(d){return {on:document.querySelector('[data-hd="'+d+'"]').getAttribute("aria-pressed")==="true",a:$("ha"+d).value||"08:00",b:$("hb"+d).value||"18:00"}});
  E.tagline=$("wTg").value.trim();E.blurb=$("wBl").value.trim();E.promo=$("wPr").value.trim();
  var W=E.web;W.promoNote=$("wPn").value.trim();W.feats=lines($("wFt").value).slice(0,4).join("\n");W.about=$("wAb").value.trim();W.svcNote=$("wSn").value.trim();W.homeNote=$("wHn").value.trim();
  W.videos=lines($("wVd").value).slice(0,24).map(function(x){var m=x.match(/^(\S+)\s*(.*)$/);return m[2]?{u:m[1],c:m[2].trim().slice(0,60)}:{u:m[1]}});W.greview=$("wGr").value.trim();W.ig=$("wIg").value.trim();W.fb=$("wFb").value.trim();W.tt=$("wTt").value.trim();W.email=$("wEm").value.trim();
  var pl=$("pPl").value;E.demo=pl==="demo";E.plan=E.demo?"standard":pl;E.total=E.demo?0:Math.max(0,+$("pTo").value||0);
  if($("pSp"))E.paidNow=E.demo?0:Math.min(E.total,Math.max(0,+$("pSp").value||0))}
function fail(id,msg){$("eErr").textContent=msg;var el=id&&$(id);if(el){el.classList.add("bad");el.scrollIntoView({behavior:"smooth",block:"center"});el.addEventListener("input",function(){el.classList.remove("bad")},{once:true})}return false}
function validate(){$("eErr").textContent="";
  if(E.name.length<2)return fail("eN","Falta el nombre del negocio.");
  if(!E.type)return fail("eT","Elige el tipo de negocio.");
  if(!E.id&&!E.slugOk)return fail("eS","Elige un link disponible.");
  if(E.wa.length<8)return fail("eW","Escribe el WhatsApp del negocio (8 dígitos).");
  if(E.email?!/^\S+@\S+\.\S+$/.test(E.email):!E.demo)return fail("eE",E.email?"Revisa el correo del dueño.":"Escribe el correo del dueño (en una demo puede quedar vacío).");
  if(!E.services.some(function(s){return String(s.n).trim()}))return fail("eSvA","Agrega al menos un servicio.");
  if(E.hours.some(function(h){return h.on&&tm(h.b)-tm(h.a)<30}))return fail(null,"Revisa el horario: el cierre debe ser después de la apertura.");
  if(!E.hours.some(function(h){return h.on}))return fail(null,"Marca al menos un día en el horario.");
  if(!E.tagline)return fail("wTg","Escribe la frase principal de la página.");
  var bv=(E.web.videos||[]).filter(function(v){return !C.vid(v.u)})[0];if(bv)return fail("wVd",C.vidShort(bv.u)?"Un video tiene link corto: abre el video en el navegador y copia la dirección completa.":"No reconozco el link de un video. Usa TikTok, Instagram, Facebook o YouTube.");
  if(E.mods.vehiculo&&!E.veh.some(function(v){return String(v.n).trim()}))return fail("eVhA","Agrega al menos un tipo de vehículo.");
  return true}
function capVid(s,plan){var pl=(s&&s.plan)||plan;if((s&&s.status==="trial")||pl==="trial")return 6;var t=s&&s.tier&&C.plans[s.tier]?s.tier:(pl==="mensual"?"arranque":"nitro");return [6,12,24][["arranque","turbo","nitro"].indexOf(t)]||6}
function tierOf(s){if(!s)return "arranque";if(s.status==="trial"||s.plan==="trial")return "nitro";if(s.tier&&C.plans[s.tier])return s.tier;return s.plan==="mensual"?"arranque":"nitro"}
function pubOf(b,bid){var o=pubOf0(b,bid);if(typeof b.unit==="string")o.unit=b.unit;return o}  /* unit: solo si el negocio lo tiene */
function pubOf0(b,bid){var tr=tierOf(SUBS[bid]),dom=tr!=="arranque";return {biz:bid,cap:{vid:capVid(SUBS[bid],E&&E.plan)},web:b.web||{},mods:b.mods||{},veh:b.veh||[],name:b.name,type:b.type,wa:b.wa,addr:b.addr||"",color:b.color,logo:b.logo||"",services:(b.services||[]).slice(0,(C.plans[tr]||{}).svcMax||999),hours:b.hours,open:b.open!==false,ahead:b.ahead||21,lead:b.lead==null?2:b.lead,slot:b.slot||30,fixed:Array.isArray(b.fixed)?b.fixed.slice(0,24):[],brk:b.brk||null,last:b.last||"",tagline:b.tagline||"",blurb:b.blurb||"",promo:b.promo||"",showPrices:b.showPrices!==false,askHow:b.askHow!==false,home:dom&&!!b.home,zones:dom?(b.zones||[]):[],cierre:b.cierre||{}}}
function save(){collect();if(!validate())return;var nw=!E.id,btn=$("eGo"),bid=E.id||db.collection("biz").doc().id,now=TS.now();
  var team=emails(E.team).filter(function(x){return x!==E.email}),all=(E.email?[E.email]:[]).concat(team);
  var services=E.services.filter(function(s){return String(s.n).trim()}).map(function(s,i){var o={id:s.id||"s"+(i+1),n:String(s.n).trim().slice(0,80),p:Math.max(0,+s.p||0),d:+s.d||60,ic:(String(s.ic||"").indexOf("data:image/")===0&&String(s.ic).length<90000)?String(s.ic):String(s.ic||"").slice(0,40)};if(s.vx&&E.mods.vehiculo){o.vx=true;var vp=C.vpClean(s,E.veh.filter(function(v){return String(v.n).trim()}));if(vp)o.vp=vp}if(s.hot)o.hot=true;if(String(s.g||"").trim())o.g=String(s.g).trim().slice(0,30);if(+s.re>0)o.re=+s.re;return o});
  var mods={};Object.keys(C.mods).forEach(function(k){mods[k]=!!E.mods[k]});
  var veh=E.veh.filter(function(v){return String(v.n).trim()}).slice(0,8).map(function(v){return {n:String(v.n).trim().slice(0,30),x:Math.max(0,+v.x||0)}});
  var zones=E.home?E.zones.filter(function(z){return String(z.n).trim()}).slice(0,40).map(function(z){return {n:String(z.n).trim().slice(0,40),fee:Math.max(0,+z.fee||0)}}):[];
  var W=E.web,web=Object.assign({},W,{promoNote:W.promoNote||"",feats:W.feats||"",about:W.about||"",svcNote:W.svcNote||"",homeNote:W.homeNote||"",greview:W.greview||"",ig:W.ig||"",fb:W.fb||"",tt:W.tt||"",email:W.email||"",
    faqs:W.faqs.filter(function(f){return String(f.q).trim()&&String(f.a).trim()}).slice(0,20).map(function(f){return {q:String(f.q).trim(),a:String(f.a).trim()}}),
    reviews:W.reviews.filter(function(r){return String(r.t).trim()}).slice(0,12).map(function(r){return {t:String(r.t).trim(),n:String(r.n||"").trim(),src:String(r.src||"").trim()}}),
    videos:(W.videos||[]).filter(function(v){return v&&C.vid(v.u)}).slice(0,24).map(function(v){return v.c?{u:String(v.u).trim(),c:String(v.c).slice(0,60)}:{u:String(v.u).trim()}})});
  var x=E.extra||{};
  var biz={name:E.name,type:E.type,wa:E.wa,addr:E.addr,slug:E.slug,color:E.color,logo:E.logo,services:services,hours:E.hours,home:E.home,zones:zones,tagline:E.tagline,blurb:E.blurb,promo:E.promo,web:web,email:E.email,team:team,mods:mods,veh:veh,
    open:x.open!==false,ahead:x.ahead||21,lead:x.lead==null?2:x.lead,showPrices:x.showPrices!==false,askHow:x.askHow!==false};
  /* «¿Qué atiende?»: solo se escribe si se eligió algo o si el negocio ya lo tenía (los demás quedan sin el campo, como siempre).
     Un negocio nuevo de un tipo que antes caía en «carro» sin serlo nace con lo que le toca (cfg.js: C.unidadNueva). */
  var un0=!nw&&typeof (BIZ[bid]||{}).unit==="string",unV=C.unidades&&C.unidades.some(function(u){return u[0]===E.unit})?E.unit:"";
  if(unV||un0)biz.unit=unV;else if(nw&&C.unidadNueva&&C.unidadNueva[E.type])biz.unit=C.unidadNueva[E.type];
  btn.disabled=true;btn.textContent="Guardando…";
  // revisa que ningún correo esté ya en otro negocio
  Promise.all(all.map(function(em){return db.doc("own/"+em).get().then(function(d){return d.exists&&d.data().biz!==bid?em:null})})).then(function(taken){
    taken=taken.filter(Boolean);if(taken.length)throw {msg:"Este correo ya entra a otro negocio: "+taken.join(", ")+". Usa otro o quítalo del otro negocio."};
    return conEst(function(ce){var bt=db.batch();
    /* Citaly Studio: el diseño solo lo cambia el dueño en su app. Va el de este momento, no el de cuando se abrió la ficha ni el de cuando
       se tocó «Guardar»: si el dueño publicó mientras tanto, volvía el diseño viejo, con fotos que ya se borraron. */
    if(!nw&&BIZ[bid]){var stu=(BIZ[bid].web||{}).studio;if(stu)web.studio=stu;else delete web.studio}
    if(nw){biz.created=now;bt.set(db.doc("biz/"+bid),biz)}else bt.set(db.doc("biz/"+bid),biz,{merge:true});
    var po=pubOf(Object.assign({},nw?{}:(BIZ[bid]||{}),biz),bid);bt.set(db.doc("pub/"+E.slug),po,nw?{}:{mergeFields:Object.keys(po).map(function(k){return k==="cap"?"cap.vid":k})});
    var mon=E.plan==="trial"||E.plan==="mensual",sub=mon?{name:E.name,email:E.email,plan:E.plan,total:0,demo:false}:{name:E.name,email:E.email,plan:E.plan,total:E.total,demo:E.demo,until:FAR()};
    if(nw){sub.start=now;sub.status=E.plan==="trial"?"trial":"active";if(mon)sub.until=TS.fromMillis(Date.now()+(E.plan==="trial"?(C.trialDays||30)*864e5:31*864e5))}
    /* admin nuevo (G1/G2): en un negocio que ya existe, el plan solo se escribe si se tocó el selector de plan y la ficha
       no quedó vieja; si no, solo nombre y correo (merge: no se pisa plan/status/until/tier/price/total que cambió un pago).
       Sin documento subs: se crea la prueba gratis como a un negocio nuevo (nunca el modelo viejo ni "total"). */
    if(!nw){if(!SUBS[bid]){if(!E.demo)sub={name:E.name,email:E.email,plan:"trial",status:"trial",demo:false,start:now,until:TS.fromMillis(Date.now()+(C.trialDays||7)*864e5)}}
      else if(!E.planTouched||E.stale)sub={name:E.name,email:E.email}
      /* Sale de Demo (o quedó con la fecha de demo) hacia Prueba o Mensual: fecha y estado de verdad, no los 100 años.
         «Prueba gratis» = los días de prueba desde hoy; «Mensual» = vence hoy, a la espera del pago (se registra en «Plan y cobros»).
         Una cuenta pausada sigue pausada. Entre Prueba y Mensual de una cuenta normal no se toca nada, como antes.
         La que quedó con fecha de demo pero YA pagó (activa, con meses o pagos) tampoco se toca aquí: esa se corrige con
         «Cambiar plan o fecha», para no dejar sin página a alguien que pagó. */
      else if(mon&&(SUBS[bid].demo||(monthly(SUBS[bid])&&lejos(SUBS[bid])&&SUBS[bid].status==="trial"&&!(+SUBS[bid].months>0)&&!(paidOf(bid)>0)))){sub.until=TS.fromMillis(E.plan==="trial"?Date.now()+(C.trialDays||7)*864e5:finHoy());if(SUBS[bid].status!=="suspended")sub.status="trial"}}
    bt.set(db.doc("subs/"+bid),sub,{merge:true});
    /* est solo se escribe si este guardado cambia status o until (o el negocio es nuevo o no tenía subs): si solo cambia el nombre,
       no se toca, para no pisar con la copia vieja del admin el estado que acaba de dejar un pago con tarjeta. */
    if(ce&&(nw||!SUBS[bid]||"status" in sub||"until" in sub))bt.set(db.doc("est/"+bid),estTras(nw?null:SUBS[bid],sub));
    all.forEach(function(em){bt.set(db.doc("own/"+em),{biz:bid,rol:em===E.email?"dueño":"equipo",name:E.name})});
    (E.oldEmails||[]).forEach(function(em){if(all.indexOf(em)<0)bt.delete(db.doc("own/"+em))});
    if(nw&&!mon&&E.paidNow>0)bt.set(db.collection("payments").doc(),{biz:bid,name:E.name,amt:E.paidNow,at:Date.now(),type:"setup",plan:E.plan});
    return bt})}).then(function(){
    // fotos, una por una (cada una es un documento)
    var col="pub/"+E.slug+"/fotos",ops=E.delFotos.map(function(id){return function(){return db.doc(col+"/"+id).delete()}});
    E.fotos.forEach(function(f,i){ops.push(function(){var ref=f.id?db.doc(col+"/"+f.id):db.collection(col).doc();f.id=ref.id;var o={img:f.img,cap:String(f.cap||"").trim().slice(0,60),i:i};if(f.ba===true)o.ba=true;return ref.set(o)})});
    return ops.reduce(function(p,op){return p.then(op)},Promise.resolve())}).then(function(){
    toast(nw?"¡Negocio creado! 🎉":"Cambios guardados ✓");var s=E.slug,em=E.email,n=E.name;closeEd();
    if(nw)setTimeout(function(){if(confirm("Listo: citalyapp.com/"+s+"\n\n"+(em?"El dueño entra a citalyapp.com/app con "+em+".":"Es una demo sin dueño: cuando el negocio contrate, edítala, ponle su correo y cámbiale el plan.")+"\n\n¿Abrir la página web del negocio?"))window.open("../../"+s,"_blank")},300)
  }).catch(function(e){console.error(e);btn.disabled=false;btn.textContent=nw?"Crear negocio":"Guardar cambios";$("eErr").textContent=e&&e.msg?e.msg:e&&e.code==="permission-denied"?"Sin permiso. ¿Ya pegaste las reglas nuevas en Firebase?":"No se pudo guardar: "+(e&&e.message||e)})}
$("newB").onclick=function(){openEd(null)};

/* ---------- DEMO: GlassStudioCR ---------- */
var DEMO_GS={name:"GlassStudioCR",type:"autos",slug:"glassstudiocr",wa:"70892537",addr:"",email:"glassstudiocr@gmail.com",color:"#0d7a85",
  services:[["Parabrisas + protección cerámica",20000,120,"🛡️",1],["Todos los vidrios + protección cerámica",40000,120,"✨"],["Todos los vidrios sin protección",30000,120,"🪟"],["Pulido de focos con polímero líquido (el par)",20000,120,"💡"],["Pulido de techo panorámico",15000,60,"☀️"]],
  hours:[{on:true,a:"08:00",b:"15:00"},{on:true,a:"06:00",b:"16:00"},{on:true,a:"06:00",b:"16:00"},{on:true,a:"06:00",b:"16:00"},{on:true,a:"06:00",b:"16:00"},{on:true,a:"06:00",b:"16:00"},{on:true,a:"06:00",b:"16:00"}],
  home:true,zones:[["San José",0],["Heredia",0],["Alajuela",0],["Cartago",5000]],
  tagline:"No cambiés tu parabrisas. Restauralo.",
  blurb:"Eliminamos gota seca, lluvia ácida, hongos, manchas y micro rayones de tus vidrios y focos. Llegamos a tu casa o trabajo en la GAM y te lo dejamos como de fábrica, por una fracción de lo que cuesta cambiarlo.",
  promo:"Agendá en línea tu parabrisas y te regalamos el vidrio trasero y los retrovisores",
  web:{promoNote:"Sedán o SUV, mismo regalo · solo agendando desde la página",feats:"Domicilio gratis en la GAM\nProtección cerámica incluida\nListo en unas 2 horas",
    about:"No tenemos local: el servicio es 100 % a domicilio. Llegamos a tu casa, a tu trabajo o donde tengás el carro parqueado.\n\nUsamos óxido de cerio, polish especial para vidrios y máquinas rotativas para quitar la capa dañada sin deformar el vidrio. Al final aplicamos un sellador cerámico para que la lluvia resbale y el brillo dure meses.",
    svcNote:"El parabrisas de un SUV o pick-up cuesta ₡5 000 más. Si al llegar el tipo de carro es otro, el precio se ajusta al real y te lo decimos antes de empezar.",
    homeNote:"Trabajamos en tu casa, en el parqueo de tu trabajo o donde tengás el carro. Vos seguís en lo tuyo.",
    faqs:[["¿Dónde están ubicados? ¿Llegan a mi zona?","No tenemos local: el servicio es 100 % a domicilio. Vamos a tu casa, trabajo o donde tengás el carro parqueado, y el traslado es gratis en toda la GAM (San José, Heredia y Alajuela)."],
      ["¿Cuánto dura el servicio?","Cada servicio dura unas 2 horas. Al agendar en línea solo te mostramos las horas que tenemos libres."],
      ["¿Quita cualquier rayón?","Eliminamos gota seca, lluvia ácida, hongos, manchas y micro rayones. Para rayones profundos, mandanos una foto por WhatsApp y te decimos con honestidad si se puede restaurar antes de que pagués nada."],
      ["¿Cuánto dura la protección cerámica?","El sellador hace que la lluvia resbale y que el brillo dure meses. Para que te dure más, evitá lavar los vidrios con productos abrasivos."],
      ["¿Y si mi carro no es ni sedán ni SUV?","Elegí el que más se parezca. Si al llegar el tipo de carro es otro, el precio se ajusta al real, y te lo decimos antes de empezar."],
      ["¿También pulen focos?","Sí. Quitamos lo amarillo y opaco y los sellamos con polímero líquido. Cuesta ₡20 000 el par y lo podés sumar a cualquier servicio de vidrios."]],
    reviews:[["Muy buen servicio al cliente, me quedaron como nuevo.","Grace C.","Pulido de focos · Facebook"],["Excelente trabajo 💯 Recomendados y servicio al cliente.","Alejandro G.","Facebook"],["Excelente servicio y atención, ¡muchas gracias! 👍","Gabriel C.","Instagram"],["Recomendado al 100 %.","Jhulian R.","Instagram"]],
    email:"GlassStudioCR@gmail.com"},
  fotos:[["../../demo/glassstudiocr/despues.jpg","Después: parabrisas restaurado"],["../../demo/glassstudiocr/antes.jpg","Antes: gota seca y manchas"]],
  logo:"../../demo/glassstudiocr/logo.png"};
function loadDemo(){var D=DEMO_GS,b=$("eDemo");b.disabled=true;b.textContent="Cargando…";
  E.name=D.name;E.type=D.type;E.slug=D.slug;E.slugEdited=true;E.wa=D.wa;E.addr=D.addr;E.email=D.email;E.team="";E.color=D.color;E.svcFromType=false;
  E.services=D.services.map(function(s,i){var o={id:"s"+(i+1),n:s[0],p:s[1],d:s[2],ic:s[3]};if(s[4])o.vx=true;return o});E.mods={vehiculo:true,insumos:true};E.veh=[{n:"Sedán o hatchback",x:0},{n:"SUV o pick-up",x:5000}];E.hours=D.hours.map(function(h){return Object.assign({},h)});
  E.home=D.home;E.zones=D.zones.map(function(z){return {n:z[0],fee:z[1]}});E.tagline=D.tagline;E.blurb=D.blurb;E.promo=D.promo;
  E.web={promoNote:D.web.promoNote,feats:D.web.feats,about:D.web.about,svcNote:D.web.svcNote,homeNote:D.web.homeNote,email:D.web.email,greview:"",ig:"",fb:"",tt:"",
    faqs:D.web.faqs.map(function(f){return {q:f[0],a:f[1]}}),reviews:D.web.reviews.map(function(r){return {t:r[0],n:r[1],src:r[2]}})};
  E.demo=true;E.plan="standard";E.total=0;E.paidNow=0;
  Promise.all([urlImg(D.logo).then(function(im){E.logo=squareImgEl(im,256)})].concat(D.fotos.map(function(f){return urlImg(f[0]).then(function(im){return {img:fitImgEl(im,1200),cap:f[1]}})})))
    .then(function(r){E.fotos=r.slice(1)},function(){toast("No se pudieron cargar las fotos de la demo")}).then(function(){edRender();checkSlug();toast("Datos de GlassStudioCR cargados. Revisa y toca Crear negocio.")})}
