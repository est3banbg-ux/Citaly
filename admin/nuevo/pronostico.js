/* Citaly · admin nuevo — PRONÓSTICO DE COBROS (Plata → Pronóstico). Va después de extra.js.
   Para cada negocio en prueba estima qué tan probable es que pague, qué plan pagaría y cuánta plata se espera.

   CÓMO SE CALCULA (resumen; el detalle está en cada función):
   1. Señales de cada negocio. De lo que ya está cargado (BIZ): si puso sus servicios, horario, logo, textos, si compartió
      su link, clientes propios y funciones de Turbo/Nitro que usa. De su actividad durante la prueba (se lee A PEDIDO, con
      el botón): citas que le cayeron por su link, citas que metió a mano, días que la usó, avisos activados y fotos.
   2. Puntaje = suma de los pesos W de las señales encendidas.
   3. Probabilidad = logística(a + b·(puntaje − promedio)). «a» es qué tanto paga una cuenta promedio y «b» qué tanto pesa
      el puntaje. Arrancan en PRIOR (8 % para la cuenta promedio: lo normal en pruebas gratis sin tarjeta) y se AJUSTAN
      SOLOS con las pruebas que ya terminaron (pagó / no pagó). Con pocas pruebas terminadas manda PRIOR; con muchas, los datos.
   4. Plan: reparto Arranque/Turbo/Nitro de los que ya pagan (más un punto de partida), movido por las funciones que usa.
   5. Plata esperada = probabilidad × precio de cada plan × su probabilidad. «Primer cobro» usa la promo de Arranque.

   NO ESCRIBE NADA en Firestore: solo lee. Lo leído se guarda resumido (números por negocio, sin datos de clientes) en este
   aparato (localStorage) para no volver a leer cada vez. Las pruebas que ya terminaron no se vuelven a leer. */
var PRON=(function(){
"use strict";
var DAY=864e5,KEY="cz_adm_pron",VER=2,CRO=6*3600e3,TK=["arranque","turbo","nitro"];
/* Punto de partida del modelo (antes de tener historia propia). base: paga 1 de cada 12 cuentas promedio.
   S0: puntaje de esa cuenta promedio con la semana completa (a media prueba es menor: ver ancla()). Es fijo a propósito:
   si se usara el promedio de las pruebas abiertas, un montón de registros nuevos subiría solo el pronóstico de los demás.
   k: con cuántas pruebas terminadas el promedio de la historia reemplaza del todo a S0.
   b: cuánto pesa el puntaje. Con .5, una cuenta ya «activada» (servicios, link, avisos y unas reservas: ~3,5 puntos) sale
   en ~23 %, unas 3 veces la promedio, que es lo que se ve en otros programas; con .7 salía demasiado optimista. */
var PRIOR={base:.08,sa:1,b:.5,sb:.35,S0:1,k:5};
/* Pesos de cada señal (en «log-odds» antes de multiplicar por b). Más alto = se parece más a un negocio que paga. */
var W={svc:.7,hor:.3,logo:.4,fot:.5,txt:.3,share:.5,push:.6,web1:.5,web3:.8,web8:.5,app1:.4,app4:.5,days3:.5,done:.3,clis:.3,prem:.3,dead:-.7};
var LATE=.35;      /* una prueba vencida sin pagar (hasta GRACE días) se cuenta a un tercio */
var GRACE=14;      /* después de GRACE días vencida sin pagar se da por perdida (entra a la historia como «no pagó») */
/* Tope de la probabilidad según cuánta historia propia hay: ninguna prueba es plata segura hasta que paga, y con pocas
   pruebas terminadas (confianza baja) los pesos son una suposición: no se afirma más que «una de cada dos». */
var TOPE={baja:.5,media:.75,alta:.9};
var MIX0={arranque:7.5,turbo:2,nitro:.5};   /* reparto de planes de partida (suma 10): 75 % Arranque, 20 % Turbo, 5 % Nitro */
var ACC=[["svc","Poner sus servicios y precios","pone sus servicios"],["logo","Subir su logo","sube su logo"],["fot","Subir fotos de sus trabajos","sube fotos"],
         ["txt","Escribir sus textos","escribe sus textos"],["share","Compartir su link","comparte su link"],["push","Activar los avisos en el celular","activa los avisos"]];
var ST={busy:false,prog:"",f:"todos",ord:"p",cache:null,err:""};

/* ---------- utilidades ---------- */
function tms(x){return x&&x.toMillis?x.toMillis():(+x||0)}
function lg(p){return Math.log(p/(1-p))}
function sg(z){return 1/(1+Math.exp(-z))}
function pc(p){return Math.round(p*100)+" %"}
function dec(n){return (Math.round(n*10)/10).toFixed(1).replace(".",",")}
function r100(n){return Math.round(n/100)*100}
function crD(ms){return new Date(ms-CRO)}
function crDay(ms){var d=crD(ms);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())}
function dias(ms,now){return Math.round((crDay(ms)-crDay(now))/DAY)}
var DIAS=["dom","lun","mar","mié","jue","vie","sáb"];
function diaC(ms){var d=crD(ms);return DIAS[d.getUTCDay()]+" "+d.getUTCDate()+" "+MN[d.getUTCMonth()]}
function ls(){try{var v=JSON.parse(localStorage.getItem(KEY)||"null");return v&&v.v===VER&&v.acts&&typeof v.acts==="object"?v:null}catch(e){return null}}
function lsSet(v){try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}}
var FOTC=null;   /* fotos que ya se contaron al abrir una ficha (lo guarda ui.js); se lee una vez por cálculo */
function fotLee(){try{var f=JSON.parse(localStorage.getItem("cz_adm_fotos")||"{}");FOTC=f&&typeof f==="object"?f:{}}catch(e){FOTC={}}}
function fotCache(id){if(!FOTC)fotLee();return has(FOTC,id)&&typeof FOTC[id]==="number"?FOTC[id]:null}
function has(o,k){return o!=null&&Object.prototype.hasOwnProperty.call(o,k)}
function arr(v){return Array.isArray(v)?v:[]}

/* ---------- 1. señales ---------- */
/* ¿Cambió los servicios que trae su tipo de negocio? (nombre o precio distintos, o más/menos servicios) */
function svcOwn(b){var S=arr(b.services).filter(function(s){return s&&String(s.n||"").trim()}),t=has(C.types,b.type)?C.types[b.type]:null;
  if(!S.length)return false;if(!t||!b.self)return S.some(function(s){return +s.p>0});
  if(S.length!==t.svc.length)return true;var def=t.svc.map(function(x){return x[0]+"|"+(+x[1]||0)});
  return S.some(function(s){return def.indexOf(String(s.n)+"|"+(+s.p||0))<0})}
function defHours(h){return Array.isArray(h)&&h.length===7&&h.every(function(x,d){return x&&!!x.on===(d>=1&&d<=6)&&x.a==="08:00"&&x.b==="17:00"})}
/* Ventana de la prueba: desde que se registró hasta que terminó (o hasta hoy). La actividad se mide solo ahí, para
   comparar parejo a los que ya pagaron con los que están en prueba. */
function ventana(b,s,now){var a=tms(b.created),end=a+(C.trialDays||7)*DAY;if(s&&s.plan==="trial"&&untilMs(s)>a)end=untilMs(s);return {a:a,z:Math.min(now,end),end:end}}
/* Funciones de Turbo o Nitro que el negocio usa de verdad (no cuenta lo que ya trae de fábrica una cuenta nueva) */
function nivel(b,fot){var w=b.web||{},P=C.plans,nT=0,nN=0,L=[],ns=arr(b.services).length,tm=arr(b.team).length,pr=C.prosAll?C.prosAll(b).length:0;
  function T(n){nT++;L.push(n)}function N(n){nN++;L.push(n)}
  if(ns>P.turbo.svcMax)N(ns+" servicios");else if(ns>P.arranque.svcMax)T(ns+" servicios");
  if(tm+1>P.turbo.staff)N("equipo de "+(tm+1));else if(tm)T("equipo de "+(tm+1));
  if(b.home)T("servicio a domicilio");if(b.dep&&b.dep.tel)T("adelanto por SINPE");if(b.ref&&b.ref.on)T("referidos");
  if(b.quien&&pr>1){if(pr>P.turbo.staff)N("elegir con quién");else T("elegir con quién")}else if(C.lanes(b)>1)T("varios clientes a la vez");
  if(b.mods&&b.mods.insumos&&arr(b.ins).length)N("insumos");
  var e=String(w.estilo||"");if(e==="atrevido"||e==="elegante")N("estilo "+e);else if(e==="fresco")T("estilo fresco");
  if(fot>8)N(fot+" fotos");else if(fot>3)T(fot+" fotos");
  var v=arr(w.videos).length;if(v>12)N(v+" videos");else if(v>6)T(v+" videos");
  var rv=arr(w.reviews).length;if(rv>8)N(rv+" reseñas");else if(rv>3)T(rv+" reseñas");
  return {nT:nT,nN:nN,L:L}}
/* Cómo tiene su perfil HOY. Se guarda una copia (pf) cada vez que se lee un negocio con la prueba abierta, para que cuando
   pague o se pierda la historia recuerde cómo estaba EN SU PRUEBA y no como lo dejó después de pagar. */
function perfil(b,fot){var tp=has(C.tpl||{},b.type)?C.tpl[b.type]:{},w=b.web||{},hrs=arr(b.hours),tg=String(b.tagline||"").trim(),bl=String(b.blurb||"").trim(),nv=nivel(b,fot||0);
  return {svc:svcOwn(b),hor:b.self?!!(b.onb&&b.onb.hor)||(hrs.some(function(h){return h&&h.on})&&!defHours(hrs)):hrs.some(function(h){return h&&h.on}),
    logo:!!b.logo,txt:!!((tg&&tg!==(tp.tag||""))||(bl&&bl!==(tp.blurb||""))||String(w.about||"").trim()),share:!!(b.onb&&b.onb.share),clis:arr(b.clis).length,nT:nv.nT,nN:nv.nN,L:nv.L.slice(0,4)}}
/* Día de prueba por el que va (1 a 7). Con la semana completa, 7. Se redondea hacia arriba: el día de hoy va a medias y se
   compara con días completos de la historia, así que una prueba recién creada sale un poco baja (por eso el aviso en la fila). */
function diaDe(win){return Math.max(1,Math.min(7,Math.ceil((win.z-win.a)/DAY)))}
/* Actividad hasta el día t de la prueba. Con t < 7 se usan los conteos por día (dw, da, dd), para comparar una prueba que va
   por el día 2 con cómo iban las demás EN SU día 2, no con su semana completa. */
function actAt(act,win,t){var full=!t||t>=7||!Array.isArray(act.dw)||!Array.isArray(act.da);
  if(full){var last=Math.max(win.a,Math.min(win.z,+act.last||0));
    return {web:+act.web||0,app:+act.app||0,days:+act.days||0,done:+act.done||0,idle:Math.max(0,Math.floor((win.z-last)/DAY)),dead:win.z-win.a>=4*DAY&&win.z-last>=3*DAY}}
  var w=0,a=0,d=0,n=0,ld=-1,i,dd=arr(act.dd);
  for(i=0;i<t;i++){var cw=+act.dw[i]||0,ca=+act.da[i]||0;w+=cw;a+=ca;d+=+dd[i]||0;if(cw+ca>0){n++;ld=i}}
  var idle=ld<0?t:t-1-ld;return {web:w,app:a,days:n,done:d,idle:idle,dead:t>=4&&idle>=3}}
/* g = grupo del negocio; t = día de prueba a mirar (sin t: todo lo leído). */
function senales(id,b,act,win,g,t){var res=g==="pago"||g==="perdida",pf=act&&act.pf&&typeof act.pf==="object"?act.pf:null,cur=perfil(b,0),x={};
  var P=res&&pf?pf:cur;x.svc=!!P.svc;x.hor=!!P.hor;x.logo=!!P.logo;x.txt=!!P.txt;x.share=!!P.share;x.clis=+P.clis||0;
  x.sin=!act;act=act||{};
  x.fot=typeof act.fot==="number"?act.fot:fotCache(id);          /* null = no se sabe */
  x.push=typeof act.push==="number"?act.push:null;
  /* Ya paga y no hay copia de su prueba (pagó antes de que existiera el pronóstico): lo que tiene hoy pudo ponerlo después
     de pagar, así que no se le cuenta. Es preferible quedarse corto que creer que el perfil pesa más de lo que pesa. */
  var ciego=g==="pago"&&!pf;x.ciego=ciego;if(ciego){x.logo=x.txt=x.share=false;x.clis=0;x.fot=null;x.push=null}
  var A=actAt(act,win,t);x.web=A.web;x.app=A.app;x.days=A.days;x.done=A.done;x.rev=+act.rev||0;x.idle=A.idle;x.dead=!x.sin&&A.dead;
  var nv=res&&pf?{nT:+pf.nT||0,nN:+pf.nN||0,L:arr(pf.L)}:ciego?{nT:0,nN:0,L:[]}:nivel(b,x.fot||0);x.nT=nv.nT;x.nN=nv.nN;x.prem=nv.L;return x}

/* ---------- 2. puntaje ---------- */
function puntaje(x){var S=0;
  if(x.svc)S+=W.svc;if(x.hor)S+=W.hor;if(x.logo)S+=W.logo;if(x.fot>0)S+=W.fot;if(x.txt)S+=W.txt;if(x.share)S+=W.share;if(x.push>0)S+=W.push;
  if(x.web>=1)S+=W.web1;if(x.web>=3)S+=W.web3;if(x.web>=8)S+=W.web8;if(x.app>=1)S+=W.app1;if(x.app>=4)S+=W.app4;
  if(x.days>=3)S+=W.days3;if(x.done>=1)S+=W.done;if(x.clis>=3)S+=W.clis;if(x.nT+x.nN>0)S+=W.prem;if(x.dead)S+=W.dead;return S}
/* Lo que suma el perfil que NO se le puede medir a quien ya pagaba antes de existir el pronóstico (ver «ciego» en senales).
   A esos se les pone el promedio de los demás (perfMedio en modelo0): contarles 0 dejaría la historia más baja de lo que fue
   y, por comparación, subiría el número de todas las pruebas abiertas. */
function pPerfil(x){return (x.logo?W.logo:0)+(x.fot>0?W.fot:0)+(x.txt?W.txt:0)+(x.share?W.share:0)+(x.push>0?W.push:0)+(x.clis>=3?W.clis:0)+(x.nT+x.nN>0?W.prem:0)}
function falta(x,k){return k==="fot"?x.fot===0:k==="push"?x.push===0:!x[k]}    /* fotos y avisos: solo si se sabe que no hay */
function razones(x){var si=[],no=[];
  if(x.web>=1)si.push([W.web1+(x.web>=3?W.web3:0)+(x.web>=8?W.web8:0),x.web===1?"1 reserva por su link":x.web+" reservas por su link"]);
  if(x.app>=1)si.push([W.app1+(x.app>=4?W.app4:0),x.app===1?"1 cita metida a mano":x.app+" citas metidas a mano"]);
  if(x.days>=3)si.push([W.days3,"La usó "+x.days+" días distintos"]);
  if(x.svc)si.push([W.svc,"Puso sus servicios y precios"]);if(x.push>0)si.push([W.push,"Activó los avisos en su celular"]);
  if(x.share)si.push([W.share,"Compartió su link"]);if(x.fot>0)si.push([W.fot,x.fot===1?"Subió 1 foto":"Subió "+x.fot+" fotos"]);
  if(x.logo)si.push([W.logo,"Subió su logo"]);if(x.done>=1)si.push([W.done,"Marcó citas como atendidas"]);
  if(x.clis>=3)si.push([W.clis,"Agregó "+x.clis+" clientes propios"]);if(x.prem.length)si.push([W.prem,"Usa "+x.prem.slice(0,2).join(" y ")]);
  if(x.txt)si.push([W.txt,"Escribió sus textos"]);if(x.hor)si.push([W.hor,"Ajustó su horario"]);
  if(x.dead)no.push([-W.dead,"Sin movimiento hace "+x.idle+" días"]);
  if(!x.sin&&!x.web&&!x.app)no.push([W.web1,"Sin citas todavía"]);
  if(!x.svc)no.push([W.svc,"Sigue con los servicios de ejemplo"]);if(x.push===0)no.push([W.push,"Sin avisos en el celular"]);
  if(!x.share)no.push([W.share,"No ha compartido su link"]);if(x.fot===0)no.push([W.fot,"Sin fotos"]);if(!x.logo)no.push([W.logo,"Sin logo"]);
  var by=function(a,b){return b[0]-a[0]};si.sort(by);no.sort(by);
  return {si:si.map(function(q){return q[1]}),no:no.map(function(q){return q[1]})}}

/* ---------- 3. probabilidad: se ajusta con las pruebas que ya terminaron ---------- */
/* R = [{S, y, w}] (y = 1 pagó, 0 no pagó; w = cuánto cuenta, 1 si no viene); Sm = puntaje de la cuenta promedio.
   Regresión logística de 2 números (a, b) con PRIOR como ancla: con pocos datos casi no se mueve de PRIOR; con muchos,
   mandan los datos. (Newton sobre el máximo a posteriori.) */
function ajustar(R,Sm){var a0=lg(PRIOR.base),a=a0,b=PRIOR.b,va=PRIOR.sa*PRIOR.sa,vb=PRIOR.sb*PRIOR.sb,it,i;
  for(it=0;R.length&&it<50;it++){var ga=-(a-a0)/va,gb=-(b-PRIOR.b)/vb,haa=-1/va,hbb=-1/vb,hab=0;
    for(i=0;i<R.length;i++){var k=R[i].w==null?1:+R[i].w,x=R[i].S-Sm,p=sg(a+b*x),d=k*(R[i].y-p),w=k*p*(1-p);ga+=d;gb+=d*x;haa-=w;hab-=w*x;hbb-=w*x*x}
    var det=haa*hbb-hab*hab;if(!(Math.abs(det)>1e-12))break;
    var da=(hbb*ga-hab*gb)/det,db=(haa*gb-hab*ga)/det;a-=da;b-=db;
    a=Math.max(lg(.01),Math.min(lg(.6),a));b=Math.max(.15,Math.min(1.6,b));if(Math.abs(da)+Math.abs(db)<1e-8)break}
  return {a:a,b:b}}
function prob(S,m){return sg(m.a+m.b*(S-m.Sm))}
/* Puntaje de la cuenta promedio al día t: el de la historia y, mientras haya poca, mezclado con el punto de partida S0
   (que a media prueba es menor: el perfil se arma rápido y las citas se van sumando). */
function ancla(H,t){var n=0,sum=0;H.forEach(function(h){var w=h.w==null?1:+h.w;n+=w;sum+=w*h.S});
  var s0=PRIOR.S0*(.5+.5*Math.min(7,t||7)/7),k=Math.min(PRIOR.k,n);return (k*(n?sum/n:0)+(PRIOR.k-k)*s0)/PRIOR.k}

/* ---------- 4. plan ---------- */
function planes(x,sh){var nT=Math.min(3,x.nT),nN=Math.min(2,x.nN),a=sh.arranque,t=sh.turbo*(.5+nT+(x.web>=5?.5:0)),n=sh.nitro*(.5+2*nN+.5*nT),z=a+t+n;
  return {arranque:a/z,turbo:t/z,nitro:n/z}}
function cobro1(k,s){return k===C.promoPlan&&!(s&&s.leftPromo)&&(+(s&&s.months)||0)<(C.promoLim?C.promoLim(s):C.monthly.promoMonths)?C.monthly.promo:C.plans[k].crc}

/* ---------- el modelo completo (no lee nada: usa BIZ, SUBS y lo guardado) ---------- */
function grupo(b,s,now){if(!b||!s||s.demo||s.status==="suspended"||!tms(b.created))return null;
  if(s.plan==="mensual")return "pago";if(s.plan!=="trial")return null;     /* planes del modelo viejo: fuera */
  var u=untilMs(s)||(tms(b.created)+(C.trialDays||7)*DAY);return u>now?"prueba":now-u<=GRACE*DAY?"vencida":"perdida"}
var MEMO=null;   /* el panel se redibuja seguido: el mismo cálculo se reutiliza durante un minuto si nada cambió */
function modelo(now,acts){var libre=!now&&!acts,tk=Math.floor(Date.now()/60000);
  if(libre&&MEMO&&MEMO.b===BIZ&&MEMO.s===SUBS&&MEMO.c===ST.cache&&MEMO.t===tk)return MEMO.M;
  var M=modelo0(now||Date.now(),acts||(ST.cache&&ST.cache.acts)||{});if(libre)MEMO={b:BIZ,s:SUBS,c:ST.cache,t:tk,M:M};return M}
function modelo0(now,acts){fotLee();
  var R=[],mixN={arranque:0,turbo:0,nitro:0},nPay=0;
  Object.keys(BIZ).forEach(function(id){var b=BIZ[id],s=has(SUBS,id)?SUBS[id]:null,g=grupo(b,s,now);if(!g)return;
    var win=ventana(b,s,now),act=has(acts,id)&&acts[id]&&typeof acts[id]==="object"?acts[id]:null,ab=g==="prueba"||g==="vencida",t=ab?diaDe(win):7,x=senales(id,b,act,win,g,t);
    if(g==="pago"){var tk=TK.indexOf(s.tier)>=0?s.tier:"arranque";mixN[tk]++;nPay++}
    R.push({id:id,b:b,s:s,g:g,x:x,S:puntaje(x),win:win,act:act,t:t})});
  /* Historia: registros propios (lo que llenó el dueño, no vos) cuya semana de prueba YA terminó, con su actividad leída, de
     los últimos 180 días. Pagó = 1. Perdida = 0. Vencida hace poco sin pagar = 0 pero cuenta menos (todavía puede pagar).
     Un negocio que pagó a media prueba entra cuando termina su semana, junto con los de su misma tanda: si entrara antes,
     la historia tendría solo a los que pagan y todo se vería mejor de lo que es. */
  var HR=R.filter(function(r){return r.b.self&&!r.x.sin&&r.win.end<=now&&now-r.win.a<=180*DAY});
  /* perfil promedio de quienes sí se les conoce (historia con su perfil; si no hay, las pruebas abiertas): es lo que se le
     supone a un pago sin copia */
  var conP=HR.filter(function(r){return !r.x.ciego});if(!conP.length)conP=R.filter(function(r){return (r.g==="prueba"||r.g==="vencida")&&!r.x.sin});
  var perfMedio=conP.length?conP.reduce(function(a,r){return a+pPerfil(r.x)},0)/conP.length:0;
  function hist(t){return HR.map(function(r){var x=t>=7?r.x:senales(r.id,r.b,r.act,r.win,r.g,t);return {S:(t>=7?r.S:puntaje(x))+(r.x.ciego?perfMedio:0),y:r.g==="pago"?1:0,w:r.g==="vencida"?1-LATE:1}})}
  var FIT={};function fit(t){if(!FIT[t]){var H=hist(t),Sm=ancla(H,t),m=ajustar(H,Sm);m.Sm=Sm;FIT[t]=m}return FIT[t]}
  var H7=hist(7),nEf=H7.reduce(function(a,h){return a+h.w},0),m=fit(7);
  var sh={};TK.forEach(function(k){sh[k]=(MIX0[k]+mixN[k])/(10+nPay)});
  var open=R.filter(function(r){return r.g==="prueba"||r.g==="vencida"});
  var conf=nEf>=25?"alta":nEf>=8?"media":"baja",cap=TOPE[conf];
  open.forEach(function(r){var k=r.g==="vencida"?LATE:1,mt=fit(r.t),pr=function(S){return Math.min(cap,prob(S,mt))};r.p=pr(r.S)*k;r.pl=planes(r.x,sh);
    var q2=0;r.v1=0;r.vF=0;TK.forEach(function(q){var c=cobro1(q,r.s);r.v1+=r.pl[q]*c;q2+=r.pl[q]*c*c;r.vF+=r.pl[q]*C.plans[q].crc});
    r.e1=r.p*r.v1;r.eF=r.p*r.vF;r.var1=Math.max(0,r.p*q2-r.e1*r.e1);r.top=TK.slice().sort(function(a,b){return r.pl[b]-r.pl[a]})[0];
    r.band=r.p>=.35?"alta":r.p>=.15?"media":"baja";r.why=razones(r.x);
    r.up=ACC.filter(function(a){return falta(r.x,a[0])}).map(function(a){return {k:a[0],n:a[2],p:pr(r.S+W[a[0]])*k}}).filter(function(u){return Math.round(u.p*100)>Math.round(r.p*100)}).sort(function(a,b){return b.p-a.p});
    r.upB=r.up.length?pr(r.S+r.up.slice(0,2).reduce(function(a,u){return a+W[u.k]},0))*k:0;   /* si hace las dos que más suben */
    r.d=dias(r.win.end,now)});
  var tot={n:open.length,nP:0,nV:0,pay:0,e1:0,eF:0,var1:0,t:{arranque:0,turbo:0,nitro:0},nuevos:0,verdes:0};
  open.forEach(function(r){if(r.g==="prueba")tot.nP++;else tot.nV++;if(r.x.sin)tot.nuevos++;if(r.g==="prueba"&&r.t<=3)tot.verdes++;tot.pay+=r.p;tot.e1+=r.e1;tot.eF+=r.eF;tot.var1+=r.var1;TK.forEach(function(q){tot.t[q]+=r.p*r.pl[q]})});
  var sd=Math.sqrt(tot.var1);tot.lo=Math.max(0,r100(tot.e1-sd));tot.hi=r100(tot.e1+sd);
  var sdN=Math.sqrt(open.reduce(function(a,r){return a+r.p*(1-r.p)},0));tot.payLo=Math.max(0,Math.round(tot.pay-sdN));tot.payHi=Math.min(open.length,Math.round(tot.pay+sdN));
  /* cuándo entraría la plata: por día en que vence la prueba */
  var dd={},cal=[];open.forEach(function(r){if(r.g!=="prueba")return;var k=crDay(r.win.end);if(!dd[k]){dd[k]={t:r.win.end,n:0,e1:0,pay:0};cal.push(dd[k])}dd[k].n++;dd[k].e1+=r.e1;dd[k].pay+=r.p});
  cal.sort(function(a,b){return a.t-b.t});
  /* dónde ganar más: qué pasaría si los que no lo han hecho, lo hacen */
  var pal=ACC.map(function(a){var o={k:a[0],n:a[1],c:0,g:0,ids:[]};open.forEach(function(r){var u=r.up.filter(function(z){return z.k===a[0]})[0];if(!u)return;o.c++;o.g+=(u.p-r.p)*r.vF;o.ids.push(r.id)});return o}).filter(function(o){return o.c>0}).sort(function(a,b){return b.g-a.g});
  /* de dónde vienen: por rubro y por origen del registro (biz.src, desde el 28 nov) */
  function tabla(fn){var M={},L=[];R.forEach(function(r){var k=fn(r);if(!M[k]){M[k]={k:k,n:0,prueba:0,pago:0,res:0};L.push(M[k])}var o=M[k];o.n++;if(r.g==="prueba"||r.g==="vencida")o.prueba++;if(r.g==="pago"){o.pago++;o.res++}if(r.g==="perdida")o.res++});
    return L.sort(function(a,b){return b.n-a.n||String(a.k).localeCompare(String(b.k),"es")})}
  var rub=tabla(function(r){return has(C.types,r.b.type)?C.types[r.b.type].n:"Sin tipo"}),
      ori=tabla(function(r){return r.b.src?String(r.b.src).slice(0,40):r.b.self?"Sin dato (se registró solo)":"Lo creaste vos"});
  var nRes=R.filter(function(r){return r.g==="pago"||r.g==="perdida"}).length;
  return {now:now,open:open,tot:tot,cal:cal,pal:pal,rub:rub,ori:ori,m:m,sh:sh,hist:{n:HR.length,ef:nEf,pay:H7.filter(function(h){return h.y}).length,res:nRes,pago:nPay},
    conf:conf,cap:cap,perfMedio:perfMedio,all:R}}

/* ---------- lectura a pedido ---------- */
var RUN=0;             /* número de corrida: si una falla a medias, sus lecturas que sigan llegando se descartan */
var FRESCO=15*60000;   /* un negocio leído hace menos de 15 minutos no se vuelve a leer (cada lectura cuesta) */
function fotos(slug){if(!slug||!window.fetch||!C.fb||!C.fb.projectId)return Promise.resolve(null);
  var u="https://firestore.googleapis.com/v1/projects/"+encodeURIComponent(C.fb.projectId)+"/databases/(default)/documents/pub/"+encodeURIComponent(slug)+"/fotos?mask.fieldPaths=i&pageSize=60";   /* las del equipo (Citaly Studio) van sin el campo «i» y no cuentan: no son trabajos */
  return fetch(u).then(function(r){return r.ok?r.json():null}).then(function(j){return j&&typeof j==="object"?(Array.isArray(j.documents)?j.documents.filter(function(d){return d&&d.fields&&"i" in d.fields}).length:0):null},function(){return null})}
function leer(id,b,win){var o={web:0,app:0,done:0,days:0,rev:0,last:0,push:null,fot:null,fin:win.z>=win.end,z:win.z,dw:[0,0,0,0,0,0,0],da:[0,0,0,0,0,0,0],dd:[0,0,0,0,0,0,0]},dias_={};
  var pj=db.collection("biz/"+id+"/jobs").where("at",">=",win.a).where("at","<=",win.z).limit(80).get().then(function(q){q.forEach(function(d){var j=d.data()||{},at=+j.at||0,i=Math.max(0,Math.min(6,Math.floor((at-win.a)/DAY)));
      if(j.web){o.web++;o.dw[i]++}else{o.app++;o.da[i]++}if(j.st==="Lista"){o.done++;o.dd[i]++}if(j.st!=="Cancelada"&&j.st!=="No vino")o.rev+=Math.max(0,+j.total||0);if(at>o.last)o.last=at;dias_[crDay(at)]=1});o.days=Object.keys(dias_).length},function(){o.err=1});
  var pp=db.collection("biz/"+id+"/push").limit(8).get().then(function(q){var n=0;q.forEach(function(d){n++;var a=+(d.data()||{}).at||0;if(a>=win.a&&a<=win.z&&a>o.last)o.last=a});o.push=n},function(){});
  var pf=fotos(b.slug).then(function(n){o.fot=n});
  return Promise.all([pj,pp,pf]).then(function(){return o})}
function calcular(){if(ST.busy)return Promise.resolve();var now=Date.now(),old=(ST.cache&&ST.cache.acts)||{},acts={},L=[];
  Object.keys(BIZ).forEach(function(id){var b=BIZ[id],s=has(SUBS,id)?SUBS[id]:null,g=grupo(b,s,now);if(!g)return;var win=ventana(b,s,now);if(now-win.a>180*DAY)return;
    var o=has(old,id)&&old[id]&&typeof old[id]==="object"&&!old[id].err?old[id]:null;
    if(o&&o.fin&&+o.z>=win.end){acts[id]=o;return}       /* su prueba ya terminó y ya se leyó completa (si se la alargaron, se vuelve a leer) */
    if(o&&now-(+o.at||0)<FRESCO){acts[id]=o;return}
    L.push({id:id,b:b,win:win,g:g})});
  L.sort(function(a,b){return (a.g==="prueba"?0:1)-(b.g==="prueba"?0:1)||b.win.a-a.win.a});L=L.slice(0,300);
  /* un negocio que hoy no entra al cálculo (p. ej. pausado) no pierde la copia de su prueba: si vuelve, la historia la necesita */
  function guarda(){Object.keys(old).forEach(function(id){if(!has(acts,id)&&has(BIZ,id)&&old[id]&&typeof old[id]==="object"&&old[id].pf)acts[id]=old[id]})}
  if(!L.length&&ST.cache){guarda();ST.cache={v:VER,at:ST.cache.at,acts:acts};lsSet(ST.cache);ST.err="";pinta();toast("Ya está al día ✓ (se revisó hace menos de 15 minutos)");return Promise.resolve()}
  ST.busy=true;ST.err="";var i=0,done=0,bad=0,run=++RUN;ST.prog="Revisando 0 de "+L.length+"…";pinta();
  function one(){if(i>=L.length||run!==RUN)return Promise.resolve();var r=L[i++];return leer(r.id,r.b,r.win).then(function(o){if(run!==RUN)return;var ant=has(old,r.id)&&old[r.id]&&typeof old[r.id]==="object"?old[r.id]:null;
      if(o.err){bad++;if(ant)acts[r.id]=ant}
      else{o.at=Date.now();
        if(r.g==="prueba"||r.g==="vencida")o.pf=perfil(r.b,o.fot||0);                 /* copia de cómo tiene el perfil en su prueba */
        else if(ant&&ant.pf){o.pf=ant.pf;if(r.g==="pago"){o.fot=ant.fot;o.push=ant.push}}   /* ya pagó o se perdió: se queda la copia de su prueba */
        acts[r.id]=o}
      done++;ST.prog="Revisando "+done+" de "+L.length+"…";var e=$("pProg");if(e)e.textContent=ST.prog}).then(one)}
  return Promise.all([one(),one(),one(),one()]).then(function(){if(run!==RUN)return;guarda();ST.busy=false;ST.cache={v:VER,at:Date.now(),acts:acts};lsSet(ST.cache);
    if(bad)ST.err="No se pudo leer "+bad+" negocio"+(bad===1?"":"s")+" (sin conexión o sin permiso). Lo demás sí se actualizó.";pinta();
    toast(bad?"Pronóstico actualizado, con "+bad+" sin leer":"Pronóstico actualizado ✓")},function(){RUN++;ST.busy=false;ST.err="No se pudo calcular. Revisá tu internet e intentá de nuevo.";pinta()})}

/* ---------- mensaje de WhatsApp según lo que le falta ---------- */
function mensaje(r){var b=r.b,x=r.x,n=AX.first(b),nm=b.name||"tu negocio",hi="¡Hola"+(n?" "+n:"")+"! 👋 Te escribe Esteban de Citaly. ",
  link=(C.site||"https://citalyapp.com")+"/"+(b.slug||""),fin=r.g==="vencida"?"ya terminó":r.d<=0?"termina hoy":r.d===1?"termina mañana":"termina en "+r.d+" días",
  nec=x.nN>0?"nitro":x.nT>0?"turbo":C.promoPlan,donde=" Lo activás en tu app, en Ajustes → Mi plan.",
  promo=C.plans[C.promoPlan].n+" queda en "+crc(C.monthly.promo)+" "+(C.promoMesesTxt?C.promoMesesTxt():"al mes los primeros "+C.monthly.promoMonths+" meses")+" (después "+crc(C.plans[C.promoPlan].crc)+" al mes)",
  /* si ya usa funciones de Turbo o Nitro, ofrecerle solo Arranque sería bajarlo de lo que tiene */
  plan=nec===C.promoPlan?"El plan "+promo+"."+donde:"Por lo que ya usás ("+x.prem.slice(0,2).join(" y ")+"), el plan que te calza es "+C.plans[nec].n+": "+crc(C.plans[nec].crc)+" al mes. Si preferís empezar con lo básico, "+promo+"."+donde;
  if(x.web>=1)return hi+"Vi que "+nm+" ya recibió "+(x.web===1?"una reserva":x.web+" reservas")+" por su link 🙌 Tu prueba gratis "+fin+". Para seguir recibiendo reservas sin cortes: "+plan+" ¿Te ayudo a activarlo?";
  if(!x.svc)return hi+"Vi que creaste la cuenta de "+nm+" y todavía tiene los servicios de ejemplo. Mandame tus servicios con precios (una foto de tu lista sirve) y te la dejo lista, sin costo. Tu prueba gratis "+fin+".";
  if(!x.logo||x.fot===0)return hi+"La página de "+nm+" ya casi está. Le falta"+(!x.logo&&x.fot===0?"n el logo y unas fotos de tus trabajos":!x.logo?" el logo":"n unas fotos de tus trabajos")+": mandámelos por aquí y te los subo yo."+(!x.logo?" Si no tenés logo, te hacemos uno sin costo.":"")+" Tu prueba gratis "+fin+".";
  if(!x.share)return hi+"La página de "+nm+" ya está lista 🙌 Lo que más reservas trae es poner tu link en el estado de WhatsApp y en la bio de Instagram: "+link+" ¿Te ayudo? Tu prueba gratis "+fin+".";
  return hi+"¿Cómo te ha ido con Citaly en "+nm+"? Tu prueba gratis "+fin+". "+plan+" Cualquier duda, aquí estoy."}

/* ---------- pantalla ---------- */
var BAND={alta:["ok","Alta"],media:["warn","Media"],baja:["z","Baja"]},FL=[["todos","Todos"],["alta","Alta"],["media","Media"],["baja","Baja"],["vencida","Vencidas"]];
function hace(ms){var m=Math.round((Date.now()-ms)/60000);return m<2?"hace un momento":m<60?"hace "+m+" min":m<1440?"hace "+Math.round(m/60)+" h":"hace "+Math.round(m/1440)+" d"}
function vence(r){return r.g==="vencida"?"venció "+AX.ago(r.win.end):r.d<=0?"vence hoy":r.d===1?"vence mañana":"vence en "+r.d+" días ("+diaC(r.win.end)+")"}
function filaHtml(r,i){var b=r.b,x=r.x,bd=BAND[r.band],t=has(C.types,b.type)?C.types[b.type].n:"Sin tipo",
  pl=TK.slice().sort(function(a,c){return r.pl[c]-r.pl[a]}).map(function(k,j){return (j?"":"<b>")+esc(C.plans[k].n)+" "+pc(r.pl[k])+(j?"":"</b>")}).join(" · "),
  why=r.why.si.slice(0,3).map(function(w){return '<li class="si">'+esc(w)+'</li>'}).join("")+r.why.no.slice(0,2).map(function(w){return '<li class="no">'+esc(w)+'</li>'}).join(""),
  up=r.up.slice(0,2),both=r.upB;
  return '<div class="p-row"><div class="p-h"><a class="t" href="#negocio/'+esc(encodeURIComponent(r.id))+'">'+esc(b.name||"(sin nombre)")+'</a><span class="p-pct '+r.band+'" aria-label="Probabilidad de pago '+pc(r.p)+', '+bd[1].toLowerCase()+'">'+pc(r.p)+'</span></div>'
    +'<p class="p-s">'+esc(t)+' · '+esc(vence(r))+(x.sin?' · <b>sin revisar</b>':r.g==="prueba"&&r.t<=3?' · apenas va por el día '+r.t+': puede cambiar':"")+'</p>'
    +'<p class="p-pl">Si paga: '+pl+'</p>'
    +'<p class="p-pl">Se espera: <b>'+crc(r.e1)+'</b> el primer cobro · <b>'+crc(r.eF)+'</b> al mes después'+(x.rev>0?' · lleva '+crc(x.rev)+' en citas agendadas':"")+'</p>'
    +(why?'<ul class="p-why">'+why+'</ul>':"")
    +(up.length?'<p class="p-up">Si '+esc(up.map(function(u){return u.n}).join(" y "))+': '+pc(r.p)+' → <b>'+pc(both)+'</b></p>':"")
    +'<div class="a-bt">'+(b.wa?'<button type="button" class="a-b wa" data-p="wa" data-i="'+i+'">Escribirle</button><button type="button" class="a-b" data-p="cp" data-i="'+i+'">Copiar mensaje</button>':"")+'<a class="a-b" href="#negocio/'+esc(encodeURIComponent(r.id))+'">Abrir ficha</a></div></div>'}
var VIS=[];
function pinta(){hoy();ficha();var el=$("pron");if(!el||el.hidden)return;
  if(BIZ===B0||SUBS===S0){el.__h=null;el.innerHTML='<div class="a-skel"></div><div class="a-skel"></div>';return}
  var btn='<button type="button" class="a-b pri" data-p="calc"'+(ST.busy?" disabled":"")+'>'+(ST.busy?"Calculando…":ST.cache?"Actualizar":"Calcular pronóstico")+'</button>';
  if(!ST.cache){el.__h=null;el.innerHTML='<div class="a-ok"><b>Pronóstico de cobros</b>Estima cuáles negocios en prueba van a pagar, qué plan y cuánta plata se espera. Para calcularlo se revisa la actividad de cada negocio (citas, avisos y fotos). No cambia nada en sus cuentas.<div class="a-bt" style="justify-content:center">'+btn+'</div>'
      +(ST.busy?'<p class="a-use" id="pProg" role="status">'+esc(ST.prog)+'</p>':"")+(ST.err?'<p class="a-use" style="color:var(--bad)" role="alert">'+esc(ST.err)+'</p>':"")+'</div>';return}
  var M=modelo(),T=M.tot,mrr=AX.mrrNow(),h="";
  h+='<div class="a-money"><small>Se espera cobrar de las pruebas (primer cobro)</small><b class="big">'+crc(T.e1)+'</b>'
    +'<div class="a-two"><span>Rango probable: <b>'+crc(T.lo)+' a '+crc(T.hi)+'</b></span><span>Pagarían <b>'+(T.payLo===T.payHi?T.payLo:T.payLo+" a "+T.payHi)+'</b> de '+T.n+'</span></div>'
    +'<div class="a-two"><span>Cuando se les acabe la promo: <b>'+crc(T.eF)+' al mes</b></span><span>Ingreso fijo: '+crc(mrr)+' → <b>'+crc(mrr+T.eF)+'</b></span></div></div>';
  h+='<div class="a-card"><p class="a-t">Qué tan confiable es</p><p class="p-tx">Confianza <b>'+M.conf+'</b>. '+(M.hist.n?'Se ajustó con <b>'+M.hist.n+'</b> prueba'+(M.hist.n===1?"":"s")+' que ya '+(M.hist.n===1?"terminó":"terminaron")+': '+(M.hist.pay===1?"ha pagado 1":"han pagado "+M.hist.pay)+' ('+pc(M.hist.pay/M.hist.n)+').':'Todavía no hay pruebas terminadas para comparar: arranca suponiendo que paga 1 de cada 12 cuentas promedio, lo normal en pruebas gratis sin tarjeta.')
    +' Se afina solo con cada prueba que termina.'+(M.conf==="baja"?' Mientras tanto los porcentajes son una <b>suposición razonable</b>, no un dato de Citaly: sirven para ordenar a quién escribirle primero.':"")+'</p>'
    +(T.verdes?'<p class="p-tx"><b>'+T.verdes+'</b> prueba'+(T.verdes===1?" lleva":"s llevan")+' 3 días o menos: se comparan con cómo iban las demás a esa misma altura, pero su número todavía puede cambiar bastante.</p>':"")
    +(T.nuevos?'<p class="p-tx" style="color:var(--warn)"><b>'+T.nuevos+'</b> negocio'+(T.nuevos===1?"":"s")+' sin revisar todavía: tocá Actualizar.</p>':"")
    +'<div class="a-bt">'+btn+'<button type="button" class="a-b" data-p="como">Cómo se calcula</button></div><p class="a-use"'+(ST.busy?' id="pProg" role="status">'+esc(ST.prog):'>Calculado '+hace(ST.cache.at))+'</p>'+(ST.err?'<p class="a-use" style="color:var(--bad)" role="alert">'+esc(ST.err)+'</p>':"")+'</div>';
  if(!T.n){pon(el,h+'<div class="a-ok"><b>No hay pruebas abiertas</b>Cuando se registre un negocio nuevo aparece aquí con su pronóstico.</div>'+origen(M));return}
  if(M.cal.length)h+='<div class="a-card"><p class="a-t">Cuándo entraría la plata</p>'+M.cal.slice(0,10).map(function(c){var d=dias(c.t,M.now);return '<div class="a-ln"><b>'+(d<=0?"Hoy":d===1?"Mañana":esc(diaC(c.t)))+'</b><span>'+c.n+' prueba'+(c.n===1?" vence":"s vencen")+' · se espera '+crc(c.e1)+'</span></div>'}).join("")
    +(T.nV?'<div class="a-ln"><b>Ya vencidas</b><span>'+T.nV+' sin pagar · todavía se pueden rescatar</span></div>':"")+'</div>';
  var mx=Math.max(T.t.arranque,T.t.turbo,T.t.nitro,.0001);
  h+='<div class="a-card"><p class="a-t">Qué plan pagarían</p><div class="bars">'+TK.map(function(k){return '<div class="br p-br"><span>'+esc(C.plans[k].n)+'</span><div class="bar"><i style="width:'+Math.round(T.t[k]*100/mx)+'%"></i></div><b style="text-align:right">'+dec(T.t[k])+'</b></div>'}).join("")+'</div><p class="a-use">Negocios que se espera que paguen cada plan (suma '+dec(T.pay)+').</p></div>';
  if(M.pal.length)h+='<div class="a-card"><p class="a-t">Dónde ganar más</p><p class="p-tx">Lo que más sube el pronóstico si los negocios en prueba lo hacen. Tocá uno para ver a quién escribirle.</p>'+M.pal.slice(0,5).map(function(p){return '<button type="button" class="a-ck" data-p="pal" data-k="'+p.k+'"><span>'+esc(p.n)+' <small class="mute">· falta en '+p.c+'</small></span><em>+'+crc(p.g)+'/mes</em></button>'}).join("")+'</div>';
  var L=M.open.filter(function(r){return ST.f==="todos"||(ST.f==="vencida"?r.g==="vencida":r.band===ST.f&&r.g!=="vencida")||(ST.f.indexOf("pal:")===0&&r.up.some(function(u){return u.k===ST.f.slice(4)}))});
  L.sort(ST.ord==="d"?function(a,b){return a.win.end-b.win.end||b.p-a.p}:function(a,b){return b.p-a.p||a.win.end-b.win.end});VIS=L;
  var palN=ST.f.indexOf("pal:")===0?(ACC.filter(function(a){return a[0]===ST.f.slice(4)})[0]||[])[1]:"";
  h+='<div class="a-hd"><h2>Negocio por negocio</h2><span>'+L.length+' de '+T.n+'</span></div>'
    +'<div class="a-chips" id="pF">'+FL.map(function(f){var n=M.open.filter(function(r){return f[0]==="todos"||(f[0]==="vencida"?r.g==="vencida":r.band===f[0]&&r.g!=="vencida")}).length;return '<button type="button" data-f="'+f[0]+'" aria-pressed="'+(ST.f===f[0])+'">'+f[1]+' <i>'+n+'</i></button>'}).join("")+(palN?'<button type="button" data-f="'+esc(ST.f)+'" aria-pressed="true">Falta: '+esc(palN.toLowerCase())+'</button>':"")+'</div>'
    +'<div class="a-sort"><label for="pOrd">Ordenar</label><select id="pOrd"><option value="p"'+(ST.ord==="p"?" selected":"")+'>Más probable primero</option><option value="d"'+(ST.ord==="d"?" selected":"")+'>Vence primero</option></select></div>'
    +(L.length?L.map(filaHtml).join(""):'<div class="a-ok">Nadie con ese filtro.</div>');
  pon(el,h+origen(M))}
/* Si lo que hay que mostrar es igual a lo que ya está, no se toca (así no se pierde el foco ni se cierra el selector). */
function pon(el,h){if(el.__h===h&&el.firstChild)return;el.__h=h;el.innerHTML=h}
function origen(M){function tb(L,t,nota){if(!L.length)return "";return '<div class="a-card"><p class="a-t">'+t+'</p><div class="p-tb"><div class="p-tr h"><span>&nbsp;</span><span>Registros</span><span>En prueba</span><span>Pagan</span></div>'
    +L.slice(0,14).map(function(o){return '<div class="p-tr"><span>'+esc(o.k)+'</span><span>'+o.n+'</span><span>'+o.prueba+'</span><span>'+o.pago+(o.res?' <small class="mute">('+pc(o.pago/o.res)+')</small>':"")+'</span></div>'}).join("")+'</div>'+(nota?'<p class="a-use">'+nota+'</p>':"")+'</div>'}
  return tb(M.rub,"De dónde vienen · por rubro","El porcentaje es de las pruebas que ya terminaron.")
    +tb(M.ori,"De dónde vienen · por origen","El origen se guarda desde el 28 nov: es lo que va después de «desde=» en el enlace del anuncio (por ejemplo «meta-barberia»). Los de antes salen «sin dato».")}
function como(){AX.sheet("Cómo se calcula",'<div class="p-como"><p>Para cada negocio en prueba se miran <b>señales</b> de que le está sacando provecho: si puso sus servicios, logo, fotos y textos, si compartió su link, si activó los avisos, cuántas reservas le cayeron por su link, cuántas citas metió a mano y cuántos días la usó.</p>'
  +'<p>Cada señal suma puntos. El que más pesa: <b>reservas por su link</b>. Lo que más resta: <b>varios días sin movimiento</b>.</p>'
  +'<p>Con esos puntos se calcula una <b>probabilidad de pago</b>. Al inicio parte de lo normal en pruebas gratis sin tarjeta (paga más o menos 1 de cada 12). Con cada prueba que termina (pagó o no pagó) el cálculo se corrige solo con la historia de Citaly.</p>'
  +'<p>Una prueba que va por el día 2 se compara con cómo iban las demás <b>en su día 2</b>, no con su semana completa. Para la historia solo cuentan los negocios que se registraron solos y cuya semana ya terminó, con el perfil que tenían en su prueba (no con lo que subieron después de pagar).</p>'
  +'<p>El <b>plan</b> sale de lo que pagan los negocios que ya pagan y de las funciones de Turbo o Nitro que cada uno usa.</p>'
  +'<p><b>Primer cobro</b> usa la promo de Arranque ('+crc(C.monthly.promo)+'). <b>Al mes después</b> es con precio normal.</p>'
  +'<p>Una prueba vencida hasta hace '+GRACE+' días se cuenta a un tercio; después se da por perdida.</p>'
  +'<p><b>Tope:</b> ninguna probabilidad pasa de '+pc(TOPE.baja)+' mientras haya pocas pruebas terminadas ('+pc(TOPE.media)+' desde 8 y '+pc(TOPE.alta)+' desde 25). Hasta que alguien paga, no es plata segura.</p>'
  +'<p class="mute">Es una estimación, no una promesa: sirve para saber a quién escribirle primero y más o menos cuánto esperar. No se cambia nada en las cuentas de los negocios.</p></div>')}
/* Resumen en «Hoy» y en la ficha (solo si ya se calculó alguna vez) */
function hoy(){var box=$("hoyPlata");if(!box||!ST.cache||BIZ===B0||SUBS===S0)return;var m=box.querySelector(".a-money");if(!m||m.querySelector(".p-hoy"))return;var M=modelo();if(!M.tot.n)return;
  m.insertAdjacentHTML("beforeend",'<div class="a-two p-hoy"><span>Pronóstico de '+M.tot.n+' prueba'+(M.tot.n===1?"":"s")+': <b>'+crc(M.tot.e1)+'</b></span><a href="#plata/pronostico">Ver pronóstico</a></div>')}
function ficha(){var c=$("fPlan");if(!c||!ST.cache||typeof E==="undefined"||!E||!E.id)return;var o=c.querySelector("#fPron");if(o)o.remove();
  var r=modelo().open.filter(function(q){return q.id===E.id})[0];if(!r)return;
  c.insertAdjacentHTML("beforeend",'<p class="a-use" id="fPron">Pronóstico: <b>'+pc(r.p)+'</b> de que pague · lo más probable '+esc(C.plans[r.top].n)+' · <a href="#plata/pronostico">ver</a></p>')}
function clic(e){var x=e.target.closest("[data-p]"),f=e.target.closest("#pF [data-f]");
  if(f){var k=f.getAttribute("data-f");ST.f=ST.f===k&&k.indexOf("pal:")===0?"todos":k;pinta();return}
  if(!x)return;var k2=x.getAttribute("data-p");
  if(k2==="calc"){calcular();return}if(k2==="como"){como();return}
  if(k2==="pal"){ST.f="pal:"+x.getAttribute("data-k");pinta();var hd=$("pF");if(hd&&hd.scrollIntoView)hd.scrollIntoView({block:"center"});return}
  var r=VIS[+x.getAttribute("data-i")];if(!r)return;
  if(k2==="wa"){if(!r.b.wa){toast("Este negocio no tiene WhatsApp guardado");return}AX.goWa(waUrl(r.b.wa,mensaje(r)))}
  else if(k2==="cp")copyTxt(mensaje(r)).then(function(){toast("Mensaje copiado ✓ Pegalo en WhatsApp")},function(){toast("No se pudo copiar")})}
var B0=BIZ,S0=SUBS;
ST.cache=ls();
document.addEventListener("DOMContentLoaded",function(){var el=$("pron");if(!el)return;el.addEventListener("click",clic);el.addEventListener("change",function(e){if(e.target&&e.target.id==="pOrd"){ST.ord=e.target.value==="d"?"d":"p";pinta()}})});
/* se dibuja con cada render del panel (después de ui.js y extra.js) */
var _render=render;render=function(){_render();try{pinta()}catch(e){console.error(e)}};
/* la ficha se dibuja aparte (edRender), después de leer el negocio: ahí va su renglón */
var _ed=edRender;edRender=function(){var r=_ed.apply(this,arguments);try{ficha()}catch(e){console.error(e)}return r};
return {pinta:pinta,calcular:calcular,modelo:modelo,_:{senales:senales,puntaje:puntaje,ajustar:ajustar,ancla:ancla,actAt:actAt,perfil:perfil,diaDe:diaDe,planes:planes,prob:prob,grupo:grupo,ventana:ventana,nivel:nivel,mensaje:mensaje,W:W,PRIOR:PRIOR,st:ST}}})();
