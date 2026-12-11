/* Citaly · Números por pestañas (7 dic 2026): Resumen · Agenda · Clientes · Reservas · Ganancia.
   - Todo sale de lo que la app YA guarda (citas JOBS, gastos EXP, negocio B, clientes, horario, equipo, zonas, insumos).
     Lo que no se puede calcular no se inventa: la tarjeta no sale. Con pocos datos, un aviso corto (nunca NaN ni ₡NaN).
   - RUB = la ÚNICA tabla por tipo de negocio: palabra («cita», «corte», «sesión», «trabajo»…), cómo se le dice al cliente,
     qué le toca («ya les toca corte»), si puede ver zonas o vehículos, si usa «Por cotizar» y qué tarjetas van primero.
     Además de por tipo, cada tarjeta especial sale SOLO si el negocio tiene eso encendido y con datos (domicilio con zonas,
     «Elegir con quién» con citas asignadas, módulo de insumos, precio por vehículo, servicios «Por cotizar»).
   - Cada pestaña se calcula al abrirla (NUM.tab); el Resumen solo saca la cifra principal de cada una.
   - Celular (< 1024 px): en cada pestaña la primera tarjeta va abierta y las demás cerradas (se abren al tocar el título,
     aria-expanded). Compu: todas abiertas en 2 o 3 columnas. Lo que el dueño abre o cierra se recuerda mientras dure la sesión.
   - Sin animaciones al volver a dibujar: si llegan datos nuevos solo cambian los números.
   Usa lo de app/index.html (B, JOBS, EXP, MON, clients(), debts(), crc(), esc()…): se carga después de su guion. */
(function(){
"use strict";
var DAY=864e5,AT0=1577836800000; /* «at» de antes de 2020 = sin fecha de creación (las pruebas viejas usan at:1) */

/* ---------- La tabla por tipo de negocio ----------
   w: palabra [una, varias]; at: participio [una, varias]; cli: cómo se le dice al cliente; toca: «ya les toca …»;
   per: «Por barbero»; lugar: «silla 74 % ocupada» (vacío = «agenda 74 % llena»); vuelve: cada cuántos días suele volver
   un cliente cuando el rubro no lo trae en cfg.js (tpl.re); zonas/veh: puede ver zonas a domicilio / tipos de vehículo;
   cotiza: usa «Por cotizar»; top: tarjetas de Ganancia que van primero. Tipos que no están aquí (u «otro»): lo común. */
var RUB={
  _:{w:["cita","citas"],at:["atendida","atendidas"],cli:["cliente","clientes"],toca:"volver",per:["persona","personas"],lugar:"",vuelve:90,zonas:1,veh:0,cotiza:0,top:[]},
  barberia:{w:["corte","cortes"],at:["atendido","atendidos"],toca:"corte",per:["barbero","barberos"],lugar:"silla",vuelve:30,zonas:0,top:["persona"]},
  salon:{per:["estilista","estilistas"],lugar:"silla",vuelve:60,zonas:0,top:["persona"]},
  unas:{toca:"retoque",lugar:"mesa",vuelve:30,zonas:0,top:["persona","combos"]},
  spa:{w:["sesión","sesiones"],lugar:"cabina",vuelve:30,zonas:0,top:["persona","combos"]},
  salud:{w:["consulta","consultas"],cli:["paciente","pacientes"],toca:"control",vuelve:180,zonas:0},
  tatuajes:{w:["sesión","sesiones"],per:["artista","artistas"],vuelve:180,cotiza:1},
  mascotas:{toca:"baño",vuelve:45},
  lavacar:{toca:"lavado",vuelve:30,veh:1,top:["hora","zonas"]},
  detailing:{vuelve:120,veh:1,top:["hora","zonas"]},
  pulido:{vuelve:365,veh:1,top:["hora","zonas"]},
  polarizado:{vuelve:730,veh:1},
  autos:{vuelve:60,veh:1,top:["hora","zonas"]},
  taller:{w:["trabajo","trabajos"],at:["hecho","hechos"],toca:"mantenimiento",vuelve:180,veh:1,cotiza:1,top:["cotiza"]},
  refri:{w:["trabajo","trabajos"],at:["hecho","hechos"],toca:"mantenimiento",vuelve:180,cotiza:1,top:["cotiza","hora","zonas"]},
  otro:{}
};
function R(){var t=B&&B.type,o={},x=t&&t!=="_"&&Object.prototype.hasOwnProperty.call(RUB,t)?RUB[t]:{},k;for(k in RUB._)o[k]=RUB._[k];for(k in x)o[k]=x[k];o.k=x===RUB[t]?t:"otro";return o}
function w(n){return R().w[n===1?0:1]}
function W(n){return up(w(n))}
function at(n){return R().at[n===1?0:1]}
function cl(n){return R().cli[n===1?0:1]}
function nw(n){return n+" "+w(n)}
/* femenino o masculino de la palabra del rubro («las citas», «los cortes», «los trabajos») */
function fem(){return R().at[0].slice(-1)==="a"}
function gx(f,m){return fem()?f:m}
function up(s){s=String(s||"");return s.charAt(0).toUpperCase()+s.slice(1)}

/* ---------- números y fechas a prueba de datos viejos ---------- */
function n0(x){x=+x;return isFinite(x)?x:0}
/* lo que vale la cita en plata: el total; si el dueño marcó «Ya no la voy a cobrar», solo lo que le pagaron (valOf de index.html) */
function tot(j){return Math.max(0,n0(j&&(typeof valOf==="function"?valOf(j):j.total)))}
function dur(j){var d=n0(j&&j.dur);return d>0?Math.min(d,1440):60}
function okD(s){return typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)}
function okT(s){return typeof s==="string"&&/^\d{1,2}:\d{2}$/.test(s)}
function tmx(s,d){var v=okT(s)?tm(s):NaN;return isFinite(v)?v:d}
function pc(a,b){return b>0?Math.round(a/b*100):0}
function P(x){return x+" %"}
function dec(x){return (Math.round(x*10)/10).toLocaleString("es-CR")}
function aprox(x){x=n0(x);var st=x>=1e5?5000:x>=1e4?1000:100;return crc(Math.round(x/st)*st)}
function hrs(m){m=Math.max(0,m);var h=m/60;return h<1?Math.round(m)+" min":(h<10?dec(h):Math.round(h).toLocaleString("es-CR"))+" h"}
function ago(d){return d<=0?"hoy":d===1?"ayer":d<14?"hace "+d+" días":d<60?"hace "+Math.round(d/7)+" semanas":d<365?"hace "+Math.round(d/30)+(Math.round(d/30)===1?" mes":" meses"):"hace más de un año"}
function cada(d){return d<14?"cada "+Math.round(d)+(Math.round(d)===1?" día":" días"):d<60?"cada "+Math.round(d/7)+" semanas":"cada "+Math.round(d/30)+(Math.round(d/30)===1?" mes":" meses")}
function days(a,b){return Math.round((pd(b).getTime()-pd(a).getTime())/DAY)}
function med(L){if(!L.length)return 0;L=L.slice().sort(function(a,b){return a-b});var m=L.length>>1;return L.length%2?L[m]:(L[m-1]+L[m])/2}
function cliK(j){return telN(j.tel)||("n:"+String(j.cli||"").toLowerCase().trim())}
function startMs(j){var p=String(j.date).split("-"),t=tmx(j.time,0);return new Date(+p[0],+p[1]-1,+p[2],Math.floor(t/60),t%60).getTime()}
/* líneas e ítems de la cita a prueba de datos viejos (sin arreglo, con huecos) */
function lns(j){return Array.isArray(j&&j.lines)?j.lines.filter(function(l){return l&&typeof l==="object"}):[]}
function its(j){return Array.isArray(j&&j.items)?j.items.filter(function(x){return typeof x==="string"&&x}):[]}
function okAt(j){var a=+j.at;return a>AT0&&a<Date.now()+DAY?a:0}
/* nombre del servicio sin la etiqueta de a quién se le hizo («Baño · Rocky» → «Baño»), igual que «Servicios más vendidos» */
function svcName(n,SV){var k=String(n||""),ix;while(!SV[k]&&(ix=k.lastIndexOf(" · "))>0)k=k.slice(0,ix).trim();return k}
function SVmap(){var M=Object.create(null);(B.services||[]).forEach(function(s){if(s&&s.n)M[s.n]=s});return M}

/* ---------- índice de citas: UN recorrido por dibujo (se rehace solo si cambió JOBS) ---------- */
var IX=null;
function ix(){if(IX&&IX.J===JOBS)return IX;var d=Object.create(null),m=Object.create(null),f="",web=0,wa=0;
  (JOBS||[]).forEach(function(j){if(!j||!okD(j.date))return;var s=j.date;(d[s]||(d[s]=[])).push(j);var k=s.slice(0,7);(m[k]||(m[k]=[])).push(j);
    if(j.st==="Lista"&&(!f||s<f))f=s;if(j.web===true)web++;if(j.waR||j.waC)wa++});
  IX={J:JOBS,d:d,m:m,first:f,web:web,wa:wa};CL=null;return IX}
function onDay(s){return ix().d[s]||[]}
function inMon(pre){return ix().m[pre]||[]}
/* clientes (la misma lista de Clientes): una vez por cambio de datos */
var CL=null;function cliAll(){ix();if(CL&&CL.J===JOBS&&CL.B===B)return CL.A;CL={J:JOBS,B:B,A:clients()};return CL.A}

/* ---------- el mes que se mira ---------- */
function ctx(){var y=MON.getFullYear(),m=MON.getMonth(),now=new Date(),t=ymd(now),pre=y+"-"+pad(m+1),last=new Date(y,m+1,0).getDate(),rel=(y-now.getFullYear())*12+(m-now.getMonth());
  var pv=new Date(y,m-1,1);
  return {y:y,m:m,pre:pre,last:last,t:t,now:now,nowMin:now.getHours()*60+now.getMinutes(),cur:rel===0,past:rel<0,fut:rel>0,d1:pre+"-01",dN:pre+"-"+pad(last),
    hasta:rel===0?t:pre+"-"+pad(last),mes:MN[m],pm:pv.getMonth(),ppre:pv.getFullYear()+"-"+pad(pv.getMonth()+1),plast:new Date(pv.getFullYear(),pv.getMonth()+1,0).getDate()}}

/* ---------- horario, cupos y minutos ---------- */
function hoursOk(){return Array.isArray(B.hours)&&B.hours.some(function(h){return h&&h.on})}
function win(s){if(!hoursOk())return null;var h=B.hours[pd(s).getDay()];if(!h||!h.on)return null;var a=tmx(h.a,480),b=tmx(h.b,1020);
  var c=(B.cierre||{})[s];if(c!=null&&c!==""&&isFinite(+c)){c=+c;if(c===0)return null;if(c*60<b)b=c*60}return b>a?{a:a,b:b}:null}
function brk(){var k=B.brk;if(k&&k.a&&k.b){var x=tmx(k.a,NaN),y=tmx(k.b,NaN);if(y>x)return [x,y]}return null}
function ov(a1,b1,a2,b2){return Math.max(0,Math.min(b1,b2)-Math.max(a1,a2))}
function span(a,b){if(!(b>a))return 0;var m=b-a,k=brk();if(k)m-=ov(a,b,k[0],k[1]);return Math.max(0,m)}
function jIn(j,a,b){if(!okT(j.time))return 0;var s=tm(j.time),e=s+dur(j);return span(Math.max(a,s),Math.min(b,e))}
function team(){var L=prosOn();return L.length?L:null}
/* cuántos atienden a la vez ese día: con «Elegir con quién», las personas que trabajan ese día; si no, los cupos (Turbo en adelante) */
function capOf(s,who){var L=team(),wd=pd(s).getDay();if(who)return C.proWorks(who,wd)?1:0;if(L)return L.filter(function(p){return C.proWorks(p,wd)}).length;return can("cupos")?C.lanes(B):1}
/* minutos abiertos y vendidos entre dos fechas (lo vendido se recorta al horario: nunca más de 100 %) */
function occ(d0,d1,who){var o=0,bk=0,wd=[0,0,0,0,0,0,0],wo=[0,0,0,0,0,0,0];if(!hoursOk()||d1<d0)return {open:0,booked:0,wd:wd,wo:wo};
  for(var s=d0;s<=d1;s=addD(s,1)){var x=win(s);if(!x)continue;var k=capOf(s,who);if(!k)continue;var om=span(x.a,x.b)*k;if(!om)continue;var b=0;
    onDay(s).forEach(function(j){if(!active(j))return;if(who&&wkOf(j)!==who.k)return;b+=jIn(j,x.a,x.b)});b=Math.min(b,om);o+=om;bk+=b;var q=(pd(s).getDay()+6)%7;wd[q]+=b;wo[q]+=om}
  return {open:o,booked:bk,wd:wd,wo:wo}}
/* horas libres de hoy (desde ahora) a 6 días más */
function libres(c){var o=0,bk=0;if(!hoursOk())return null;for(var i=0;i<7;i++){var s=addD(c.t,i),x=win(s);if(!x)continue;var a=i?x.a:Math.max(x.a,c.nowMin);if(a>=x.b)continue;
    var om=span(a,x.b)*capOf(s);if(!om)continue;var b=0;onDay(s).forEach(function(j){if(active(j))b+=jIn(j,a,x.b)});o+=om;bk+=Math.min(b,om)}
  return {open:o,booked:bk,free:Math.max(0,o-bk)}}

/* ---------- sumas del mes (o de un pedazo del mes) ---------- */
function sums(pre,d0,d1){var inc=0,cnt=0,mins=0,ex=0;inMon(pre).forEach(function(j){if(j.date<d0||j.date>d1||j.st!=="Lista")return;inc+=tot(j);cnt++;mins+=dur(j)});
  (EXP||[]).forEach(function(e){var s=String(e&&e.date||"");if(s.slice(0,7)!==pre||s<d0||s>d1)return;ex+=Math.max(0,n0(e.amt))});
  return {inc:inc,cnt:cnt,mins:mins,ex:ex,gan:inc-ex,tk:cnt?inc/cnt:0}}
function newC(A,d0,d1){return A.filter(function(c){return c.first>=d0&&c.first<=d1}).length}
var FIJ=/^(Alquiler|Servicios|Salarios|Publicidad)/;
function gastos(pre){var f=0,v=0,n=0;(EXP||[]).forEach(function(e){if(String(e&&e.date||"").slice(0,7)!==pre)return;var a=Math.max(0,n0(e.amt));n++;if(FIJ.test(String(e.cat||"")))f+=a;else v+=a});return {fijos:f,vari:v,n:n}}

/* ---------- ritmo de las últimas 8 semanas (para la proyección y los días vacíos) ----------
   Mínimo para proyectar: la primera cita atendida hace 4 semanas o más y 8 citas atendidas en esas 8 semanas. */
function hist(c){var t=c.t,a=addD(t,-56),F=ix().first,sum=[0,0,0,0,0,0,0],cnt=[0,0,0,0,0,0,0],n=0;
  if(!F||F>=t)return {ok:false,avg:sum,n:0};
  for(var s=F>a?F:a;s<t;s=addD(s,1)){var inc=0,wd=pd(s).getDay();onDay(s).forEach(function(j){if(j.st==="Lista"){inc+=tot(j);n++}});if(!hoursOk()||win(s)||inc>0){cnt[wd]++;sum[wd]+=inc}}
  return {ok:F<=addD(t,-28)&&n>=8,avg:sum.map(function(v,i){return cnt[i]?v/cnt[i]:0}),n:n}}
/* cierre del mes en curso = ya hecho + ya agendado (confirmadas o por confirmar de hoy en adelante) + lo que falta según el ritmo
   de cada día de la semana (lo que suele entrar ese día menos lo que ya hay) */
function proj(c,H){if(!c.cur||!H.ok)return null;var hecho=0,ag=0,falta=0,fut=[],dn0=0;inMon(c.pre).forEach(function(j){if(j.st==="Lista")hecho+=tot(j)});
  for(var s=c.t;s<=c.dN;s=addD(s,1)){var dn=0,a=0;onDay(s).forEach(function(j){if(j.st==="Lista")dn+=tot(j);else if(j.st==="Confirmada"||j.st==="Por confirmar")a+=tot(j)});
    var e=!hoursOk()||win(s)?H.avg[pd(s).getDay()]:0,x=Math.max(0,e-dn-a);ag+=a;falta+=x;dn0+=dn;fut.push({s:s,v:dn+a+x})}
  falta=Math.round(falta/1000)*1000; /* lo que falta es una estimación: en miles */
  return {hecho:hecho,ag:ag,falta:falta,total:hecho+ag+falta,fut:fut,base:hecho-dn0}}
function cruza(p,G){var c=p.base;for(var i=0;i<p.fut.length;i++){c+=p.fut[i].v;if(c>=G)return +p.fut[i].s.slice(8)}return 0}
function sugMeta(){var n=new Date(),y=n.getFullYear(),m=n.getMonth()-1;if(m<0){m=11;y--}var pre=y+"-"+pad(m+1),v=sums(pre,pre+"-01",pre+"-"+pad(new Date(y,m+1,0).getDate())).inc;
  if(!(v>0))return null;var s=v*1.1,st=s>=1e6?50000:s>=1e5?10000:s>=2e4?5000:1000;return {v:Math.ceil(s/st)*st,mes:MN[m]}}

/* ---------- clientes: vuelven, cada cuánto y en qué estado está la cartera ---------- */
function doneDates(x){return x.jobs.filter(function(j){return j.st==="Lista"&&okD(j.date)}).map(function(j){return j.date}).sort()}
function rubDias(){var re=((C.tpl||{})[B.type]||{}).re||{},L=Object.keys(re).map(function(k){return +re[k]}).filter(function(v){return v>0});return L.length?Math.round(med(L)*30):R().vuelve}
/* cada cuánto vuelve: el del cliente fijo; si no, el de su último servicio (Servicios → «Avisarme cuando toque volver»);
   si no, su propio ritmo (3 visitas o más); si no, el del rubro (cfg.js tpl.re, o la tabla de arriba) */
function ciclo(x,SV){if(x.d&&+x.d.cada>0)return +x.d.cada;var ds=doneDates(x),lj=x.jobs.filter(function(j){return j.st==="Lista"&&j.date===x.lastDone})[0];
  if(lj){var r=0;lns(lj).map(function(l){return l.n}).concat(its(lj)).forEach(function(n){var s=SV[svcName(n,SV)];if(s&&+s.re>0&&(!r||+s.re<r))r=+s.re});if(r)return Math.round(r*30.4)}
  if(ds.length>=3){var g=[];for(var i=1;i<ds.length;i++){var d=days(ds[i-1],ds[i]);if(d>0)g.push(d)}if(g.length)return Math.max(7,Math.round(med(g)))}
  return rubDias()}
function ticketDe(x,tk){return x.n?x.spent/x.n:tk}
function cartera(A,c){var o={dia:[],toca:[],riesgo:[],perd:[],valor:0,n:0},SV=SVmap(),sp=0,nv=0;A.forEach(function(x){if(x.n>0){sp+=x.spent;nv+=x.n}});var tk=nv?sp/nv:0;
  A.forEach(function(x){if(!(x.n>=1)||!okD(x.lastDone))return;var cy=ciclo(x,SV),since=days(x.lastDone,c.t),b,over;
    if(x.next)b="dia";else if(x.d&&+x.d.cada>0&&x.rdue==null)b="dia"; /* cliente fijo al que todavía no le toca (p. ej. se le corrió la fecha): igual que en Clientes y la Agenda */
    else if(x.d&&+x.d.cada>0){over=x.rdue;b=over<0?"dia":over<cy?"toca":since>Math.max(365,3*cy)?"perd":"riesgo"}
    else{over=since-cy;b=since<cy?"dia":since<2*cy?"toca":since<=Math.max(365,3*cy)?"riesgo":"perd"}
    o[b].push({c:x,over:over||0,since:since,cy:cy,tk:ticketDe(x,tk)});o.n++});
  o.toca.concat(o.riesgo).forEach(function(r){o.valor+=r.tk});return o}

/* ---------- piezas de la vista ---------- */
var MQ=window.matchMedia?matchMedia("(min-width:1024px)"):null;
function pcW(){return !!(MQ&&MQ.matches)}
function isOpen(k){var o=NUM.open[k];return o!=null?o:pcW()}
/* tarjeta: la primera de cada pestaña (main) va siempre abierta y sin botón; las demás se abren y cierran tocando el título */
function card(k,title,fig,body,o){o=o||{};var op=o.main||isOpen(k);
  return '<section class="card ncd'+(o.main?" nmain":"")+'" data-k="'+k+'">'+(o.main?'<h2 class="nh"><span class="nct">'+title+'</span>'+(fig?'<span class="ncf">'+fig+'</span>':'')+'</h2>'
    :'<h2 class="nh"><button type="button" class="nch" aria-expanded="'+op+'" aria-controls="ncb-'+k+'"><span class="nct">'+title+'</span>'+(fig?'<span class="ncf">'+fig+'</span>':'')+'<i class="nchv" aria-hidden="true"></i></button></h2>')
    +'<div class="ncb" id="ncb-'+k+'"'+(op?'':' hidden')+'>'+body+'</div></section>'}
function tile(l,v,s,cls){return '<div class="ntl'+(cls?" "+cls:"")+'"><span>'+l+'</span><b>'+v+'</b>'+(s?'<small>'+s+'</small>':'')+'</div>'}
function tip(t){return '<p class="ntip">'+t+'</p>'}
function vacio(t){return '<p class="nvac">'+t+'</p>'}
function bar(p,cls){p=Math.max(0,Math.min(100,n0(p)));return '<div class="ntr"><i'+(cls?' class="'+cls+'"':'')+' style="width:'+Math.round(p*10)/10+'%"></i></div>'}
function row(n,v,s,p,cls){return '<div class="nrw"><div class="nrh"><b>'+n+'</b><b>'+v+'</b></div>'+(p!=null?bar(p,cls):"")+(s?'<p class="nrs">'+s+'</p>':'')+'</div>'}
function list(names){return names.length<2?names.join(""):names.slice(0,-1).join(", ")+" y "+names[names.length-1]}
function btn(act,txt,alt,extra){return '<button type="button" class="btn sm'+(alt?" alt":"")+'" data-act="'+act+'"'+(extra||"")+'>'+txt+'</button>'}

/* ===================== RESUMEN ===================== */
function dl(a,b,o){o=o||{};a=n0(a);b=n0(b);if(!a&&!b)return "";
  if(o.cnt){var d=Math.round(a-b);if(!d)return '<em class="eq">= igual</em>';return '<em class="'+((o.inv?d<0:d>0)?"up":"down")+'">'+(d>0?"▲ ":"▼ ")+Math.abs(d)+(d>0?" más":" menos")+'</em>'}
  if(!b)return '<em class="up">nuevo</em>';var x=Math.round((a-b)/Math.abs(b)*100);if(!x)return '<em class="eq">= igual</em>';return '<em class="'+((o.inv?x<0:x>0)?"up":"down")+'">'+(x>0?"▲ ":"▼ ")+Math.abs(x)+' %</em>'}
function sv(l,v,d,cls){return '<div class="stat'+(cls?" "+cls:"")+'"><span>'+l+'</span><b>'+v+'</b>'+(d||"")+'</div>'}
function rRes(c){var A=cliAll(),H=c.cur?hist(c):{ok:false,avg:[0,0,0,0,0,0,0],n:0},CR=cartera(A,c),Pj=proj(c,H),G=n0(B.goal),full=sums(c.pre,c.d1,c.dN);
  /* ---- meta y cierre del mes ---- */
  var h=Pj?'<h2 class="nH">A este ritmo cerrás '+c.mes+' en</h2>':'<h2 class="nH">🎯 Meta del mes</h2>';
  if(Pj){var mx=Math.max(Pj.total,G)||1,lab="Ya hecho "+crc(Pj.hecho)+", ya agendado "+crc(Pj.ag)+", a tu ritmo "+crc(Pj.falta)+(G?", meta "+crc(G):"");
    h+='<p class="nhb">'+crc(Pj.total)+'</p>'
      +'<div class="nbar" role="img" aria-label="'+esc(lab)+'"><span class="nbi"><i class="b1" style="width:'+(Pj.hecho/mx*100).toFixed(1)+'%"></i><i class="b2" style="width:'+(Pj.ag/mx*100).toFixed(1)+'%"></i><i class="b3" style="width:'+(Pj.falta/mx*100).toFixed(1)+'%"></i></span>'+(G?'<s class="ngo" style="left:'+Math.min(99.4,G/mx*100).toFixed(1)+'%"></s>':'')+'</div>'
      +'<div class="nlg"><span><i class="b1"></i>Ya hecho<b>'+crc(Pj.hecho)+'</b></span><span><i class="b2"></i>Ya agendado<b>'+crc(Pj.ag)+'</b></span><span><i class="b3"></i>A tu ritmo<b>'+crc(Pj.falta)+'</b></span></div>'}
  else{h+='<p class="nhl">Ingresos de '+c.mes+(c.cur?" hasta hoy":"")+'</p><p class="nhb">'+crc(full.inc)+'</p>'+(G?'<div class="nbar" role="img" aria-label="'+P(pc(full.inc,G))+' de tu meta"><span class="nbi"><i class="b1" style="width:'+Math.min(100,full.inc/G*100).toFixed(1)+'%"></i></span></div>':'')
    +(c.cur&&!H.ok?'<p class="nhs">Con unas 4 semanas de '+w(2)+' te digo cómo vas a cerrar el mes.</p>':'')}
  var g="";if(G){if(Pj){var cd=cruza(Pj,G);g=Pj.hecho>=G?"¡Ya pasaste tu meta de "+crc(G)+"! 🎉":Pj.total>=G?"Pasás tu meta ("+crc(G)+")"+(cd?" cerca del día "+cd:"")+".":"Te faltarían "+crc(G-Pj.total)+" para tu meta ("+crc(G)+")."}
      else if(c.cur){var dlf=c.last-c.now.getDate()+1;g=full.inc>=G?"¡Meta cumplida! 🎉 Vas "+crc(full.inc-G)+" arriba.":"Te faltan "+crc(G-full.inc)+" para tu meta · unos "+crc((G-full.inc)/Math.max(1,dlf))+" por día."}
      else if(c.past)g=full.inc>=G?"¡Cumpliste tu meta de "+crc(G)+"! 🎉":"Te faltaron "+crc(G-full.inc)+" para tu meta de "+crc(G)+".";else g="Tu meta: "+crc(G)+" al mes.";
    h+='<p class="nhs">'+g+' <button type="button" class="link nlk" data-act="meta" aria-expanded="false" aria-controls="gEd">Cambiar meta</button></p>'}
  else{var sg=sugMeta();h+=sg?'<div class="nsug"><p class="nhs">¿Meta de <b>'+crc(sg.v)+'</b>? Es '+sg.mes+' + 10 %.</p>'+btn("metaok","Usar",0,' data-v="'+sg.v+'" aria-label="Usar '+crc(sg.v)+' como meta"')+'<button type="button" class="btn sm alt" data-act="meta" aria-expanded="false" aria-controls="gEd">Otra</button></div>'
      :'<p class="nhs">Ponete una meta y te digo cuánto te falta.</p><div class="nbtn"><button type="button" class="btn sm alt" data-act="meta" aria-expanded="false" aria-controls="gEd">Poner meta</button></div>'}
  h+='<div class="ned" id="gEd" hidden><label for="goalIn">Mi meta de ingresos por mes ('+(typeof monS==="function"?monS():"₡")+')</label><div class="row"><input id="goalIn" type="number" inputmode="numeric" min="0" step="'+(typeof monCRC==="function"&&!monCRC()?1:10000)+'" value="'+(G||"")+'" placeholder="Ej: '+(typeof monEj==="function"?monEj(500000):500000)+'"><button type="button" class="btn sm" id="gSv" style="flex:none">Guardar</button></div>'+(G?'<button type="button" class="link" data-act="metano">Quitar meta</button>':'')+'</div>';
  $("goalC").innerHTML='<section class="nhero" aria-label="Meta del mes">'+h+'</section>';
  /* ---- cifras clave con la comparación pareja ---- */
  var cu=full,pv=null,ttl,note;
  if(c.cur){var dd=+c.t.slice(8),pe=Math.min(dd,c.plast);cu=sums(c.pre,c.d1,c.t);pv=sums(c.ppre,c.ppre+"-01",c.ppre+"-"+pad(pe));cu.nc=newC(A,c.d1,c.t);pv.nc=newC(A,c.ppre+"-01",c.ppre+"-"+pad(pe));
    ttl=dd===1?"Hoy, contra el 1 de "+MN[c.pm]:"Del 1 al "+dd+", contra "+MN[c.pm];note=dd===1?"El ▲▼ compara hoy con el 1 de "+MN[c.pm]+".":dd>c.plast?"El ▲▼ compara del 1 al "+dd+" con todo "+MN[c.pm]+".":"El ▲▼ compara del 1 al "+dd+" con los mismos días de "+MN[c.pm]+"."}
  else if(c.past){pv=sums(c.ppre,c.ppre+"-01",c.ppre+"-"+pad(c.plast));cu.nc=newC(A,c.d1,c.dN);pv.nc=newC(A,c.ppre+"-01",c.ppre+"-"+pad(c.plast));ttl=up(c.mes)+", contra "+MN[c.pm];note="El ▲▼ compara todo "+c.mes+" con todo "+MN[c.pm]+"."}
  else{ttl=up(c.mes)+": lo agendado";note="Mes que viene: todavía no hay nada que comparar."}
  var M=inMon(c.pre),nov=0,fut=0;M.forEach(function(j){if(j.st==="No vino")nov++;else if(j.st==="Confirmada"||j.st==="Por confirmar")fut+=tot(j)});
  var nc=newC(A,c.d1,c.dN),k=pv?1:0;
  $("nCmpT").textContent=ttl;
  $("stats").innerHTML=sv("Ganancia del mes",crc(full.gan),k?dl(cu.gan,pv.gan):"","big")+sv("Ingresos",crc(full.inc),k?dl(cu.inc,pv.inc):"")+sv("Gastos",crc(full.ex),k?dl(cu.ex,pv.ex,{inv:1}):"")
    +sv(W(2)+" "+at(2),full.cnt,k?dl(cu.cnt,pv.cnt,{cnt:1}):"")
    +sv("Ticket promedio",full.cnt?crc(full.tk):"—",k&&cu.cnt&&pv.cnt?dl(cu.tk,pv.tk):"","mini")+sv(up(cl(2))+" nuevos",nc,k?dl(cu.nc,pv.nc,{cnt:1}):"","mini")+sv("Por cobrar (agendado)",crc(fut),"","mini")+sv("No llegaron",nov,"","mini");
  $("nCmpN").textContent=note;var mo=NUM.open.cifras===true||pcW(),mb=$("nMas");$("nCmp").classList.toggle("nmen",!mo);mb.setAttribute("aria-expanded",mo);mb.hidden=pcW();mb.firstChild.textContent=mo?"Menos cifras":"Ver 4 cifras más";
  /* ---- qué hacer hoy (solo el mes en curso) ---- */
  $("nHoy").innerHTML=c.cur?hoy(c,A,H,CR):"";$("nHoy").hidden=!c.cur;
  /* ---- una tarjeta corta por pestaña ---- */
  $("nMini").innerHTML=mini(c,A,CR)}

function hoy(c,A,H,cr){var L=[],t=c.t;
  var D=debts(),dn=0,dv=0;D.forEach(function(x){dn+=x.jobs.length;dv+=x.due});
  if(dn)L.push({k:"cobrar",i:"💰",t:nw(dn)+" sin cobrar",s:crc(dv)+" que te deben",b:"Cobrar"});
  var nt=cr.toca.length+cr.riesgo.length;
  if(nt)L.push({k:"toca",i:"🔁",t:nt+" ya les toca "+R().toca,s:cr.valor>0?"Unos "+aprox(cr.valor)+" si vuelven":"Un mensaje a tiempo y vuelven",b:"Escribir"});
  var vac=[],vv=0;for(var i=0;i<7;i++){var s=addD(t,i),x=win(s);if(!x)continue;if(!i&&x.b-c.nowMin<90)continue;if(!onDay(s).some(active)){vac.push(s);vv+=H.avg[pd(s).getDay()]}}
  if(vac.length){var nm=vac.map(function(s){return s===t?"hoy":s===addD(t,1)?"mañana":"el "+DN[pd(s).getDay()]}),tt=vac.length>2?vac.length+" días de esta semana van vacíos":up(list(nm))+(vac.length>1?" van vacíos":" va vacío");
    L.push({k:"vacio",i:"📅",t:tt,s:H.n>=8&&vv>0?"Suelen dejarte unos "+aprox(vv):"Compartí tu link para llenarlos",b:"Compartir"})}
  var sm=[],smv=0;for(var d=addD(t,-14);d<t;d=addD(d,1))onDay(d).forEach(function(j){if(j.st==="Confirmada"||j.st==="Por confirmar"){sm.push(j);smv+=tot(j)}});
  if(sm.length)L.push({k:"marcar",i:"🧾",t:nw(sm.length)+" sin marcar",s:"De días pasados"+(smv?" · "+crc(smv):""),b:"Revisar"});
  var hw=sinComo(c);if(hw.L.length>=3)L.push({k:"como",i:"📈",t:nw(hw.L.length)+" sin «cómo te conoció»",s:hw.v?crc(hw.v)+" sin saber de dónde vino":"Así sabés qué te trae "+cl(2),b:"Completar"});
  L=L.slice(0,3);
  return '<section class="card nhoy"><h2 class="nH">Qué hacer hoy</h2>'+(L.length?L.map(function(a){return '<div class="nac"><span class="nai" aria-hidden="true">'+a.i+'</span><span class="nam"><b>'+esc(a.t)+'</b><span>'+esc(a.s)+'</span></span>'+btn("hoy-"+a.k,a.b)+'</div>'}).join("")
    :'<p class="nvac">Todo al día ✅ No hay nada pendiente por hoy.</p>')+'</section>'}
function sinComo(c){var L=[],v=0;inMon(c.pre).forEach(function(j){if(j.date>c.t||!active(j)||String(j.how||"").trim())return;L.push(j);if(j.st==="Lista")v+=tot(j)});return {L:L,v:v}}

function mini(c,A,cr){var o=[],d1=c.cur?c.t:c.dN;
  /* Agenda */
  var oc=occ(c.d1,d1),lb=c.past?null:libres(c),mx=Math.max.apply(null,oc.wd.map(function(v,i){return oc.wo[i]?v/oc.wo[i]:0}))||1;
  o.push({t:"age",n:"Agenda",f:oc.open?P(pc(oc.booked,oc.open))+" llena":"—",s:!hoursOk()?"Poné tu horario para verlo":lb?hrs(lb.free)+" libres en 7 días":W(2)+" "+at(2)+": "+sums(c.pre,c.d1,c.dN).cnt,
    g:oc.open?'<span class="ngw" aria-hidden="true">'+oc.wd.map(function(v,i){var r=oc.wo[i]?v/oc.wo[i]:0;return '<i style="height:'+Math.max(6,Math.round(r/mx*100))+'%"'+(r>=mx*.8&&r>0?' class="top1"':"")+'></i>'}).join("")+'</span>':""});
  /* Clientes */
  var vis=0,vu=0;A.forEach(function(x){if(x.n>=1){vis++;if(x.n>=2)vu++}});var nt=cr.toca.length+cr.riesgo.length,cn=cr.n||1;
  o.push({t:"cli",n:"Clientes",f:vis?P(pc(vu,vis))+" vuelve":"—",s:vis?(nt?nt+" ya les toca "+R().toca:"Todos al día"):"Sin "+cl(2)+" todavía",
    g:cr.n?'<span class="ncb4" aria-hidden="true"><i class="c1" style="width:'+pc(cr.dia.length,cn)+'%"></i><i class="c2" style="width:'+pc(cr.toca.length,cn)+'%"></i><i class="c3" style="width:'+pc(cr.riesgo.length,cn)+'%"></i><i class="c4" style="width:'+pc(cr.perd.length,cn)+'%"></i></span>':""});
  /* Reservas */
  var M=inMon(c.pre),web=0,nv=0;M.forEach(function(j){if(j.web===true)web++;if(j.st==="No vino")nv++});
  o.push({t:"rsv",n:"Reservas",f:M.length?web+" de "+M.length:"—",s:M.length?"por tu página":"Sin "+w(2)+" este mes",a:"Reservas: "+web+" de "+M.length+" "+w(M.length)+" reservaron solos por tu página",
    g:M.length?'<span class="ncb4" aria-hidden="true"><i class="c1" style="width:'+pc(web,M.length)+'%"></i><i class="c4" style="width:'+(100-pc(web,M.length))+'%"></i></span>':""});
  /* Ganancia */
  var S=porHora().slice(0,3),g=sums(c.pre,c.d1,c.dN);
  o.push(S.length?{t:"gan",n:"Ganancia",f:crc(S[0].r)+" la hora",s:S[0].n,a:"Ganancia: "+S[0].n+" es lo que más deja, "+crc(S[0].r)+" la hora",g:'<span class="nghr" aria-hidden="true">'+S.map(function(x,i){return '<i style="width:'+Math.round(x.r/S[0].r*100)+'%"'+(i?"":' class="top1"')+'></i>'}).join("")+'</span>'}
    :{t:"gan",n:"Ganancia",f:crc(g.gan),s:"ganancia de "+c.mes,g:""});
  return '<div class="nmis">'+o.map(function(x){return '<button type="button" class="nmi" data-go="'+x.t+'" aria-label="'+esc((x.a||x.n+": "+x.f+". "+x.s)+". Ver más")+'"><span class="nmt">'+x.n+'</span><span class="nmv">Ver más ›</span><b class="nmf">'+esc(x.f)+'</b><span class="nms">'+esc(x.s)+'</span>'+x.g+'</button>'}).join("")+'</div>'}

/* ===================== AGENDA ===================== */
function rAge(c){var h="",d1=c.cur?c.t:c.dN,per=c.cur?(+c.t.slice(8)===1?"hoy":"del 1 al "+(+c.t.slice(8))):"en "+c.mes,g=sums(c.pre,c.d1,c.dN);
  if(!hoursOk())h+=card("llena","Qué tan llena está tu agenda","",vacio("Poné tu horario y te digo qué tan llena está tu agenda.")+'<div class="nbtn">'+btn("hor","Poner horario",1)+'</div>',{main:1});
  else{var o=occ(c.d1,d1),lb=c.past?null:libres(c),rate=g.mins?g.inc/(g.mins/60):0,k=team()?team().length:capOf(c.t);
    var b=o.open?'<p class="nbig">'+P(pc(o.booked,o.open))+'</p><p class="nsub">'+up(per)+(c.fut?' tenés '+hrs(o.open)+' abiertas'+(k>1?" (sumando "+k+" a la vez)":"")+' y '+hrs(o.booked)+' ya agendadas.':' abriste '+hrs(o.open)+(k>1?" (sumando "+k+" a la vez)":"")+' y vendiste '+hrs(o.booked)+'.')+'</p>'+bar(pc(o.booked,o.open))
      :vacio(c.fut?"Todavía no hay "+w(2)+" en "+c.mes+".":"No abriste días en este mes según tu horario.");
    b+='<div class="ng2">'+(lb?tile("Horas libres",hrs(lb.free),"en los próximos 7 días"):tile(W(2)+" "+at(2),g.cnt,"en "+c.mes))+tile("Plata por hora",rate?crc(rate):"—",rate?"trabajada":"marcá "+w(2)+" como "+at(2))+'</div>';
    if(lb&&lb.free>=60&&rate)b+=tip("Esas "+hrs(lb.free)+" libres son unos "+aprox(lb.free/60*rate)+" si las llenás a tu ritmo.")+'<div class="nbtn">'+btn("share","Compartir link",1)+'</div>';
    h+=card("llena","Qué tan llena está tu agenda","",b,{main:1})}
  /* próximos 7 días */
  if(!c.past){var D=[],tv=0,mxv=1;for(var i=0;i<7;i++){var s=addD(c.t,i),L=onDay(s).filter(function(j){return active(j)&&j.st!=="Lista"}),v=L.reduce(function(a,j){return a+tot(j)},0);tv+=v;if(v>mxv)mxv=v;D.push({s:s,n:L.length,v:v,cerr:hoursOk()&&!win(s)})}
    var va=D.filter(function(x){return !x.n&&!x.cerr}).map(function(x){return x.s===c.t?"hoy":x.s===addD(c.t,1)?"mañana":"el "+DN[pd(x.s).getDay()]+" "+(+x.s.slice(8))});
    h+=card("prox","Próximos 7 días",crc(tv),'<div class="ng2 n1">'+tile("Plata ya agendada",crc(tv),nw(D.reduce(function(a,x){return a+x.n},0))+" por atender")+'</div>'
      +'<div class="nds">'+D.map(function(x){var lb2=x.s===c.t?"Hoy":x.s===addD(c.t,1)?"Mañana":up(DS[pd(x.s).getDay()])+" "+(+x.s.slice(8));return '<div class="nd7"><span>'+lb2+'</span>'+(x.cerr?'<em>Cerrado</em>':x.n?'<span class="ntr"><i style="width:'+Math.max(4,Math.round(x.v/mxv*100))+'%"></i></span><b>'+crc(x.v)+'</b>':'<em class="wn">Sin '+w(2)+'</em>')+'</div>'}).join("")+'</div>'
      +(va.length?tip(up(list(va))+" todavía no "+(va.length>1?"tienen":"tiene")+" "+w(2)+"."):""))}
  h+=calor(c)+comoReservan(c);
  $("ng-age").innerHTML=h}
/* cuándo se llena: día de la semana × franja, últimos 90 días */
function calor(c){if(!hoursOk())return "";var a0=addD(c.t,-91),F=ix().first;if(!F)return card("calor","Cuándo se llena","",vacio("Con más "+w(2)+" "+at(2)+" te muestro cuándo se llena tu agenda."));
  var mn=1e9,mxx=0;B.hours.forEach(function(h){if(h&&h.on){var a=tmx(h.a,480),b=tmx(h.b,1020);if(b>a){mn=Math.min(mn,a);mxx=Math.max(mxx,b)}}});if(!(mxx>mn))return "";
  var st=mxx-mn>720?180:120,h0=Math.floor(mn/60)*60,bands=[];for(var x=h0;x<mxx;x+=st)bands.push(x);
  var O=[],K=[],n=0,inc=[0,0,0,0,0,0,0],cnt=[0,0,0,0,0,0,0];for(var q=0;q<7;q++){O.push(bands.map(function(){return 0}));K.push(bands.map(function(){return 0}))}
  for(var s=a0>F?a0:F;s<c.t;s=addD(s,1)){var wv=win(s),wd=(pd(s).getDay()+6)%7,cp=capOf(s),di=0;onDay(s).forEach(function(j){if(j.st==="Lista")di+=tot(j)});if(wv||di){inc[wd]+=di;cnt[wd]++}
    if(!wv||!cp)continue;var L=onDay(s).filter(active);n+=L.length;
    bands.forEach(function(b0,bi){var a=Math.max(b0,wv.a),b=Math.min(b0+st,wv.b);if(b<=a)return;var om=span(a,b)*cp;if(!om)return;var bk=0;L.forEach(function(j){bk+=jIn(j,a,b)});O[wd][bi]+=om;K[wd][bi]+=Math.min(bk,om)})}
  if(n<15)return card("calor","Cuándo se llena","",vacio("Con "+gx("unas","unos")+" 15 "+w(2)+" más te muestro qué días y horas se llenan."));
  var best=null,worst=null,DD=["lunes","martes","miércoles","jueves","viernes","sábado","domingo"],cells="";
  function fr(b0){return "de "+fh(hm(b0%1440)).replace(/ (am|pm)$/,"")+" a "+fh(hm((b0+st)%1440))}
  bands.forEach(function(b0,bi){cells+='<span class="nhh">'+fh(hm(b0%1440))+'</span>';for(var q=0;q<7;q++){var o=O[q][bi],r=o?K[q][bi]/o:-1,lv=r<0?"x":r<.15?0:r<.35?1:r<.6?2:r<.85?3:4;
    if(r>=0&&o>=120){if(!best||r>best.r)best={r:r,q:q,b:b0};if(!worst||r<worst.r)worst={r:r,q:q,b:b0}}
    cells+='<i class="nhc l'+lv+'"'+(r>=0?' title="'+up(DD[q])+" "+fr(b0)+": "+P(Math.round(r*100))+'"':"")+'></i>'}});
  var txt=best?(best.r>=.7?up(DD[best.q])+" "+fr(best.b)+" se llena casi siempre ("+P(Math.round(best.r*100))+").":"Lo más lleno: "+DD[best.q]+" "+fr(best.b)+" ("+P(Math.round(best.r*100))+")."):"";
  if(worst&&best&&worst!==best)txt+=" Lo más vacío: "+DD[worst.q]+" "+fr(worst.b)+" ("+P(Math.round(worst.r*100))+").";
  var av=inc.map(function(v,i){return cnt[i]?v/cnt[i]:0}),bi2=av.indexOf(Math.max.apply(null,av));
  return card("calor","Cuándo se llena",best?up(DD[best.q].slice(0,3)):"",'<p class="nsub">Últimos 3 meses. Entre más oscuro el cuadro, más lleno.</p>'
    +'<div class="nheat" role="img" aria-label="'+esc(txt)+'"><span></span>'+["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"].map(function(d){return '<span class="nhx">'+d+'</span>'}).join("")+cells+'</div>'
    +'<div class="nhk" aria-hidden="true"><span>Vacío</span><i class="nhc l0"></i><i class="nhc l1"></i><i class="nhc l2"></i><i class="nhc l3"></i><i class="nhc l4"></i><span>Lleno</span></div>'
    +(txt?tip(esc(txt)):"")+(av[bi2]>0?'<p class="nsub">📈 Tu mejor día: <b>'+DD[bi2]+'</b> (unos '+aprox(av[bi2])+' en promedio).</p>':""))}
/* con cuánta anticipación reservan por la página y cuántas entran con el negocio cerrado (solo reservas con fecha de creación) */
function comoReservan(c){var a0=Date.now()-90*DAY,L=[];JOBS.forEach(function(j){var a=okAt(j);if(j.web===true&&a>=a0&&okD(j.date)&&okT(j.time))L.push({j:j,a:a})});if(L.length<5)return "";
  var ant=0,mismo=0,cerr=0,cv=0,hh=[],wd=[0,0,0,0,0,0,0];for(var i=0;i<24;i++)hh.push(0);
  L.forEach(function(x){var d=new Date(x.a),s=ymd(d),m=d.getHours()*60+d.getMinutes(),wv=hoursOk()?win(s):null;ant+=Math.max(0,startMs(x.j)-x.a);if(s===x.j.date)mismo++;hh[d.getHours()]++;wd[d.getDay()]++;
    if(hoursOk()&&(!wv||m<wv.a||m>=wv.b)){cerr++;cv+=tot(x.j)}});
  var dd=ant/L.length/DAY,bh=0,bv=-1;for(var k=0;k<24;k++){var v=hh[k]+hh[(k+1)%24];if(v>bv){bv=v;bh=k}}var bw=wd.indexOf(Math.max.apply(null,wd));
  var hr=function(x){return fh(hm((x%24)*60))};
  return card("como","Cómo reserva tu gente",dd>=1?dec(dd)+" días":"",'<p class="nsub">Reservas de tu página, últimos 3 meses ('+L.length+').</p><div class="ng2">'
    +tile("Reservan con",dd>=1?dec(dd)+" días":hrs(dd*1440),"de anticipación")+tile("Para el mismo día",mismo+" de "+L.length,"")
    +(hoursOk()?tile("Con vos cerrado",P(pc(cerr,L.length)),cerr?crc(cv)+" que entraron solos":"de las reservas"):"")+tile("Día que más reservan",up(DN[bw]),"")+'</div>'
    +tip((cerr?cerr+" de "+L.length+" reservas entraron fuera de tu horario: tu página trabaja mientras vos descansás. ":"")+"La hora en que más entran: de "+hr(bh).replace(/ (am|pm)$/,"")+" a "+hr(bh+2)+"."))}

/* ===================== CLIENTES ===================== */
function rCli(c){var A=cliAll(),h="",vis=[],gaps=[],sp=0,act=0,y1=addD(c.t,-365);
  A.forEach(function(x){if(!(x.n>=1))return;vis.push(x);sp+=x.spent;if(x.lastDone>=y1)act++;if(x.n>=2){var ds=doneDates(x);for(var i=1;i<ds.length;i++){var g=days(ds[i-1],ds[i]);if(g>0)gaps.push(g)}}});
  var vu=vis.filter(function(x){return x.n>=2}).length,gp=med(gaps),nc=newC(A,c.d1,c.dN),cnt=sums(c.pre,c.d1,c.dN).cnt;
  if(!vis.length)h+=card("vuelven",up(cl(2))+" que vuelven","",vacio("Cuando marques "+w(2)+" como "+at(2)+" aquí ves cuántos "+cl(2)+" vuelven."),{main:1});
  else h+=card("vuelven",up(cl(2))+" que vuelven","",'<p class="nbig">'+P(pc(vu,vis.length))+'</p><p class="nsub">de tus '+cl(2)+' ha vuelto al menos una vez ('+vu+' de '+vis.length+').</p><div class="ng2">'
    +tile("Vuelven",gp?cada(gp):"—",gp?"en promedio":"todavía sin datos")+tile("Un "+cl(1)+" te deja",crc(sp/vis.length),"en todas sus visitas")
    +tile("Activos",act,"vinieron en el último año")+tile("Nuevos en "+c.mes,nc,cnt?"de "+nw(cnt)+" "+at(cnt):"")+'</div>',{main:1});
  /* estado de la cartera */
  var cr=cartera(A,c);if(cr.n){var nn=cr.n,rw=[["dia","Al día","vinieron hace poco o tienen "+w(1)],["toca","Les toca "+R().toca,"ya pasó su tiempo"],["riesgo","En riesgo","el doble de su tiempo"],["perd","Perdidos","más de un año"]];
    h+=card("cartera","Cómo están tus "+cl(2),(cr.toca.length+cr.riesgo.length)+" por volver",'<p class="nsub">'+nn+" "+cl(nn)+" con al menos una visita"+(nn>1?", fijos o no":"")+"."+'</p>'+'<div class="ncb4 big" role="img" aria-label="'+esc(rw.map(function(r){return cr[r[0]].length+" "+r[1].toLowerCase()}).join(", "))+'"><i class="c1" style="width:'+pc(cr.dia.length,nn)+'%"></i><i class="c2" style="width:'+pc(cr.toca.length,nn)+'%"></i><i class="c3" style="width:'+pc(cr.riesgo.length,nn)+'%"></i><i class="c4" style="width:'+pc(cr.perd.length,nn)+'%"></i></div>'
      +'<div class="nlst">'+rw.map(function(r,i){return '<div class="nli"><i class="ndot c'+(i+1)+'"></i><span><b>'+r[1]+'</b><small>'+r[2]+'</small></span><b>'+cr[r[0]].length+'</b></div>'}).join("")+'</div>'
      +(cr.toca.length+cr.riesgo.length?tip("Los "+(cr.toca.length+cr.riesgo.length)+" que ya les toca suman unos "+aprox(cr.valor)+" si vuelven.")+'<div class="nbtn">'+btn("cartera","Escribirles por WhatsApp")+'</div>':""))}
  /* nuevos contra los que vuelven, 6 meses */
  var f0=Object.create(null);A.forEach(function(x){var ds=doneDates(x);if(ds.length)f0[x._k]=ds[0]});var Ms=[];for(var k=5;k>=0;k--){var dt=new Date(c.y,c.m-k,1);Ms.push({pre:dt.getFullYear()+"-"+pad(dt.getMonth()+1),n:MN[dt.getMonth()],nu:0,vu:0})}
  Ms.forEach(function(m){inMon(m.pre).forEach(function(j){if(j.st!=="Lista")return;var f=f0[cliK(j)];if(f&&f.slice(0,7)<m.pre)m.vu++;else m.nu++})});
  var mm=Math.max.apply(null,Ms.map(function(m){return m.nu+m.vu}))||1,act6=Ms.filter(function(m){return m.nu+m.vu}).length;
  if(act6>=2){var lm=Ms[Ms.length-(c.cur?2:1)], /* el mes en curso va a medias: se compara el último mes completo */
      fm=act6>=3?Ms.filter(function(m){return m.vu>0&&m!==lm&&Ms.indexOf(m)<Ms.indexOf(lm)})[0]:null; /* base: el primer mes que ya tiene gente que vuelve (el primer mes de historia son todos nuevos: compararlo con 0 se lee como error) */
    h+=card("nuevos","Nuevos y los que vuelven",lm.vu+lm.nu?P(pc(lm.vu,lm.vu+lm.nu))+" vuelven":"",'<div class="nsb" role="img" aria-label="'+esc(Ms.map(function(m){return m.n+": "+m.vu+" vuelven, "+m.nu+" nuevos"}).join("; "))+'">'+Ms.map(function(m){return '<span><span class="nsbc"><i class="v2" style="height:'+Math.round(m.nu/mm*100)+'%"></i><i class="v1" style="height:'+Math.round(m.vu/mm*100)+'%"></i></span><small>'+m.n.slice(0,3)+'</small></span>'}).join("")+'</div>'
      +'<div class="nkey"><span><i class="ndot v1"></i>Vuelven</span><span><i class="ndot v2"></i>Nuevos</span></div>'+(fm&&lm.vu?tip(up(w(2))+" de gente que ya te conoce: "+lm.vu+" en "+lm.n+" contra "+fm.vu+" en "+fm.n+"."):""))}
  /* mejores clientes */
  var top=vis.slice().sort(function(a,b){return b.spent-a.spent}).slice(0,5);if(top.length>=2){var kk=Math.max(1,Math.ceil(vis.length*.2)),ts=vis.slice().sort(function(a,b){return b.spent-a.spent}).slice(0,kk).reduce(function(a,x){return a+x.spent},0);
    h+=card("mejores","Tus mejores "+cl(2),"",(vis.length>=5&&sp?'<p class="nsub">El 20 % de tus '+cl(2)+' te deja el '+P(pc(ts,sp))+' de la plata.</p>':"")+'<div class="nlst">'+top.map(function(x,i){var since=okD(x.lastDone)?days(x.lastDone,c.t):0;return '<button type="button" class="nli nlb" data-cli="'+i+'"><span><b>'+esc(x.cli||"Sin nombre")+'</b><small>'+x.n+(x.n===1?" visita":" visitas")+' · la última '+ago(since)+'</small></span><b>'+crc(x.spent)+'</b></button>'}).join("")+'</div>');NUM._top=top}
  /* clientes fijos */
  var fj=A.filter(isFijo);if(fj.length){var gr=Object.create(null),SV=SVmap(),tkG=sp&&vis.length?sp/vis.reduce(function(a,x){return a+x.n},0):0,mes=0,tarde=0;
    fj.forEach(function(x){var k2=cadaTxt(x.d.cada);gr[k2]=(gr[k2]||0)+1;var s=SV[String(x.d.svc||"").split(" + ")[0]],tk=x.n?x.spent/x.n:(s?n0(s.p):tkG);mes+=tk*30/Math.max(1,+x.d.cada);if(x.rdue!=null&&x.rdue>0)tarde++});
    h+=card("fijos",up(cl(2))+" fijos",fj.length,(mes>0?'<p class="nsub">'+fj.length+' '+cl(fj.length)+' fijos te aseguran unos <b>'+aprox(mes)+'</b> al mes.</p>':"")+'<div class="nlst">'+Object.keys(gr).map(function(k3){return '<div class="nli"><span><b>'+esc(k3)+'</b></span><b>'+gr[k3]+'</b></div>'}).join("")+'</div>'
      +(tarde?tip(tarde+(tarde===1?" fijo ya pasó su fecha.":" fijos ya pasaron su fecha.")):"")+'<div class="nbtn">'+btn("fijos","Ver "+cl(2)+" fijos",1)+'</div>')}
  $("ng-cli").innerHTML=h}

/* ===================== RESERVAS ===================== */
function rRsv(c){var M=inMon(c.pre),h="",web=0,man=0,wv=0,mv=0;M.forEach(function(j){var v=active(j)?tot(j):0;if(j.web===true){web++;wv+=v}else{man++;mv+=v}});
  if(!M.length)h+=card("origen","De tu página o a mano","",vacio("Todavía no hay "+w(2)+" en "+c.mes+"."),{main:1});
  else h+=card("origen","De tu página o a mano","",'<p class="nbig">'+P(pc(web,M.length))+'</p><p class="nsub">'+(web?web+" "+(web===1?"reservó solo":"reservaron solos")+" en tu página, sin escribirte.":"Nadie reservó por tu página este mes.")+'</p>'
    +'<div class="ncb4 big" aria-hidden="true"><i class="c1" style="width:'+pc(web,M.length)+'%"></i><i class="c4" style="width:'+(100-pc(web,M.length))+'%"></i></div>'
    +'<div class="ng2">'+tile("Tu página",web,crc(wv))+tile("A mano",man,crc(mv))+'</div>'+(!web?'<div class="nbtn">'+btn("share","Compartir mi link",1)+'</div>':""),{main:1});
  /* faltas, cancelaciones y cambios */
  var nv=0,lost=0,ok=0,cn=0,cnc=0,mov=0,an=[],ao=[];M.forEach(function(j){var a=okAt(j);if(j.st==="No vino"){nv++;lost+=tot(j);if(a)an.push(startMs(j)-a)}else if(j.st==="Lista"){ok++;if(a)ao.push(startMs(j)-a)}if(j.st==="Cancelada"){cn++;if(j.chg==="cancelada")cnc++}if(j.chg==="movida")mov++});
  if(M.length){var ins="";if(an.length>=3&&ao.length>=3){var x1=med(an)/DAY,x2=med(ao)/DAY;if(x1>x2+1)ins="Los que no llegaron reservaron con "+dec(x1)+" días de anticipación; los que sí, con "+dec(x2)+".";}
    h+=card("faltas","Faltas y cancelaciones",nv?nv+" no "+(nv===1?"llegó":"llegaron"):"Sin faltas",'<div class="ng2">'+tile("No llegaron",nv,P(pc(nv,nv+ok))+" de las que tocaban")+tile("Plata perdida",crc(lost),"por los que no llegaron")
      +tile("Cancelaron",cn,cnc?cnc+" desde su link":"")+tile("Movieron la fecha",mov,"desde su link, no se perdieron")+'</div>'+(ins?tip(ins):nv?"":tip("Nadie te dejó plantado en "+c.mes+" ✅")))}
  h+=recordatorios(c)+adelanto(c);
  $("ng-rsv").innerHTML=h;
  fillSrcs(c);renderRef()}
function pasadas(c){var a0=addD(c.t,-90),L=[];for(var s=a0;s<c.t;s=addD(s,1))onDay(s).forEach(function(j){if(j.st==="Lista"||j.st==="No vino")L.push(j)});return L}
/* solo si de verdad salieron recordatorios automáticos (marcas waR del Worker) */
function recordatorios(c){if(!ix().wa)return "";var L=pasadas(c).filter(function(j){return j.web===true}),con=[],sin=[];L.forEach(function(j){(j.waR&&j.waRd===j.date?con:sin).push(j)});if(con.length<3)return "";
  var f=function(A){return A.filter(function(j){return j.st==="No vino"}).length},si=con.filter(function(j){return j.waA==="si"}).length,no=con.filter(function(j){return j.waA==="no"}).length;
  return card("wa","Recordatorios por WhatsApp","Falta el "+P(pc(f(con),con.length)),'<p class="nsub">Reservas de tu página, últimos 3 meses.</p><div class="ng2">'+tile("Con recordatorio","falta el "+P(pc(f(con),con.length)),con.length+" "+w(con.length))+(sin.length?tile("Sin recordatorio","falta el "+P(pc(f(sin),sin.length)),sin.length+" "+w(sin.length)):"")
    +tile("Confirmaron",si+" de "+con.length,"con el botón")+tile("Dijeron que no pueden",no+" de "+con.length,"con el botón")+'</div>')}
/* adelanto: un pago anotado ANTES de la hora de la cita (Cobrar → abono); solo si hay suficientes con y sin */
function adelanto(c){var L=pasadas(c),con=[],sin=[];L.forEach(function(j){var a=Array.isArray(j.pays)&&j.pays.some(function(p){return p&&+p.at>AT0&&+p.at<startMs(j)&&n0(p.a)>0});(a?con:sin).push(j)});
  if(con.length<3||sin.length<3)return "";var f=function(A){return A.filter(function(j){return j.st==="No vino"}).length},fc=f(con),fs=f(sin);
  return card("dep","Adelanto por SINPE",fc+" faltas",'<p class="nsub">Citas con un pago antes de la hora, últimos 3 meses.</p><div class="ng2">'+tile("Con adelanto",fc+" "+(fc===1?"falta":"faltas"),"de "+con.length+" "+w(con.length))+tile("Sin adelanto",fs+" "+(fs===1?"falta":"faltas"),"de "+sin.length+" "+w(sin.length))+'</div>'
    +(pc(fc,con.length)<pc(fs,sin.length)?tip("Quien deja adelanto, llega más. Pedilo en los servicios más caros."):""))}
function fillSrcs(c){var S=Object.create(null),sn=0;inMon(c.pre).filter(active).forEach(function(j){if(!j.how)return;S[j.how]=(S[j.how]||0)+1;sn++});var sk=Object.keys(S).sort(function(a,b){return S[b]-S[a]});
  $("srcs").innerHTML=sk.length?sk.map(function(k){var p=Math.round(S[k]/sn*100);return '<div class="src"><div class="between"><span>'+esc(k)+'</span><b>'+S[k]+' · '+p+'%</b></div><div class="sb"><i style="width:'+p+'%"></i></div></div>'}).join(""):'<p class="mute small" style="margin:0">Cuando anotes "¿Cómo nos conoció?" en las '+w(2)+', aquí ves qué te trae más '+cl(2)+'.</p>';
  $("srcsF").textContent=sk.length?sk[0]:"";var hw=sinComo(c);$("srcsX").innerHTML=c.cur&&hw.L.length?'<div class="nbtn">'+btn("hoy-como","Completar "+nw(hw.L.length)+" sin dato",1)+'</div>':""}

/* ===================== GANANCIA ===================== */
function porHora(){return (B.services||[]).filter(function(s){return s&&n0(s.p)>0&&n0(s.d)>0}).map(function(s){return {n:String(s.n||""),p:n0(s.p),d:n0(s.d),r:n0(s.p)/(n0(s.d)/60)}}).sort(function(a,b){return b.r-a.r})}
function rGan(c){function K(){return Array.prototype.slice.call(arguments)}var M=inMon(c.pre),done=M.filter(function(j){return j.st==="Lista"}),SV=SVmap(),cards={},g=sums(c.pre,c.d1,c.dN),r=R();
  /* qué servicio deja más por hora: precio entre duración (los insumos no tienen costo guardado: no se restan) */
  var S=porHora(),T=Object.create(null);done.forEach(function(j){lns(j).forEach(function(l){var k=svcName(l.n,SV);T[k]=(T[k]||0)+1})});var ms=Object.keys(T).sort(function(a,b){return T[b]-T[a]})[0];
  if(S.length){var b=S.slice(0,pcW()?5:3).map(function(x,i){return row(esc(x.n),crc(x.r),"Cobrás "+crc(x.p)+" · "+durTxt(x.d),x.r/S[0].r*100,i?"sf":"")}).join("");
    if(ms&&SV[ms]&&ms!==S[0].n&&S.some(function(x){return x.n===ms})){var rr=S[0].r/S.filter(function(x){return x.n===ms})[0].r;b+=tip("Lo más vendido es "+esc(ms)+", pero "+esc(S[0].n)+" deja "+(rr>=1.8?"el doble":"más")+" por hora.")}
    cards.hora=K("hora","Qué deja más por hora",crc(S[0].r),'<p class="nsub">Precio entre el tiempo que te toma.</p>'+b)}
  else cards.hora=K("hora","Qué deja más por hora","",vacio("Poné precio y duración a tus servicios y te digo cuál deja más por hora.")+'<div class="nbtn">'+btn("svc","Ver servicios",1)+'</div>');
  /* punto de equilibrio: gastos fijos del mes (alquiler, luz/agua/internet, salarios, publicidad) */
  var ga=gastos(c.pre),mg=g.cnt?(g.inc-ga.vari)/g.cnt:0;
  if(!ga.fijos)cards.eq=K("eq","Punto de equilibrio","",vacio("Anotá tus gastos fijos (alquiler, luz, salarios, publicidad) y te digo "+gx("cuántas","cuántos")+" "+w(2)+" los cubren.")+'<div class="nbtn">'+btn("fijo","+ Anotar gasto fijo",1)+'</div>');
  else if(!g.cnt)cards.eq=K("eq","Punto de equilibrio",crc(ga.fijos),'<div class="ng2">'+tile("Gastos fijos del mes",crc(ga.fijos),"")+'</div>'+vacio("Cuando marques "+w(2)+" como "+at(2)+" te digo "+gx("cuántas","cuántos")+" cubren tus gastos fijos."));
  else if(mg<=0)cards.eq=K("eq","Punto de equilibrio",crc(ga.fijos),'<div class="ng2">'+tile("Gastos fijos del mes",crc(ga.fijos),"")+tile("Ganancia por "+w(1),crc(mg),"")+'</div>'+tip("Tus otros gastos se comen lo que entra por "+w(1)+": revisá precios o gastos."));
  else{var N=Math.ceil(ga.fijos/mg);cards.eq=K("eq","Punto de equilibrio",N+" "+w(N),'<p class="nbig sm">'+nw(N)+' cubren tus gastos fijos del mes</p>'+bar(pc(Math.min(g.cnt,N),N),g.cnt>=N?"gd":"")
      +'<p class="nsub">Llevás '+g.cnt+'. '+(g.cnt>=N?"Desde "+gx("la","el")+" "+w(1)+" "+(N+1)+", lo que entra es ganancia.":"Te "+(N-g.cnt===1?"falta 1":"faltan "+(N-g.cnt))+" para cubrirlos.")+'</p>'
      +'<div class="ng2">'+tile("Gastos fijos del mes",crc(ga.fijos),"")+tile("Ganancia por "+w(1),crc(mg),"ya sin tus otros gastos")+'</div>')}
  /* extras y combos */
  var con=[],sin=[],pr=Object.create(null);done.forEach(function(j){var L=(lns(j).length?lns(j).map(function(l){return svcName(l.n,SV)}):its(j).map(function(n){return svcName(n,SV)})).filter(Boolean),u=L.filter(function(x,i){return L.indexOf(x)===i}).sort();
    if(u.length>1){con.push(j); /* dos carros (o mascotas) con el mismo servicio no es «con extra»: cuentan los servicios distintos */for(var a=0;a<u.length;a++)for(var b2=a+1;b2<u.length;b2++){var k=u[a]+" + "+u[b2];pr[k]=(pr[k]||0)+1}}else sin.push(j)});
  if(con.length>=2&&sin.length){var tc=con.reduce(function(a,j){return a+tot(j)},0)/con.length,ts=sin.reduce(function(a,j){return a+tot(j)},0)/sin.length,pk=Object.keys(pr).sort(function(a,b){return pr[b]-pr[a]}).slice(0,3);
    cards.combos=K("combos","Extras y combos",P(pc(con.length,done.length)),'<div class="ng2">'+tile("Ticket con extra",crc(tc),con.length+" de "+done.length+" "+w(2))+tile("Ticket sin extra",crc(ts),sin.length+" de "+done.length+" "+w(2))+'</div>'
      +(tc>ts?tip("Cada "+w(1)+" con extra deja "+crc(tc-ts)+" más."):"")+(pk.length?'<p class="nsub">Lo que más se llevan junto:</p><div class="nlst">'+pk.map(function(k){return '<div class="nli"><span><b>'+esc(k)+'</b></span><b>'+P(pc(pr[k],done.length))+'</b></div>'}).join("")+'</div>':""))}
  /* cobros: por cobrar, descuentos y cómo te pagan */
  var D=debts(),dn=0,dv=0;D.forEach(function(x){dn+=x.jobs.length;dv+=x.due});var disc=0,base=0,by=Object.create(null),pt=0;done.forEach(function(j){disc+=Math.max(0,n0(j.disc));base+=tot(j)+Math.max(0,n0(j.disc))});
  JOBS.forEach(function(j){if(!okD(j.date)||(!active(j)&&!Array.isArray(j.pays)))return;paysOf(j).forEach(function(p){var d=payDay(p,j);if(String(d).slice(0,7)!==c.pre)return;var a=Math.max(0,n0(p.a));if(!a)return;var m=p.m||"Sin anotar";by[m]=(by[m]||0)+a;pt+=a})});
  var bk=Object.keys(by).sort(function(a,b){return by[b]-by[a]});
  if(dn||disc||bk.length)cards.cobros=K("cobros","Cobros",dv?crc(dv)+" por cobrar":"",'<div class="ng2">'+(dn?tile("Por cobrar",crc(dv),nw(dn)+" "+at(dn)).replace('<div class="ntl"','<div class="ntl ntap" role="button" tabindex="0" data-act="hoy-cobrar" aria-label="Ver quién te debe"'):tile("Por cobrar",crc(dv),"nadie te debe"))+tile("Descuentos que diste",crc(disc),base?P(pc(disc,base))+" de lo vendido":"")+'</div>'
    +(bk.length&&!(bk.length===1&&bk[0]==="Sin anotar")?'<p class="nsub">Cómo te pagan en '+c.mes+':</p><div class="nlst">'+bk.map(function(m){return row(esc(m),P(pc(by[m],pt)),"",pc(by[m],pt),m==="Sin anotar"?"sf":"")}).join("")+'</div>':"")+(dn?'<div class="nbtn">'+btn("hoy-cobrar","Cobrar "+(dn===1?gx("la","el")+" pendiente":gx("las ","los ")+dn+" pendientes"))+'</div>':""));
  /* por persona («Elegir con quién» con citas asignadas) */
  if(team()){var PR=C.prosAll(B),by2={},un=0;M.forEach(function(j){var k=wkOf(j);if(k<0){if(active(j))un++;return}var o=by2[k]||(by2[k]={inc:0,n:0,a:0});if(active(j))o.a++;if(j.st==="Lista"){o.inc+=tot(j);o.n++}});
    var PL=PR.filter(function(p){return by2[p.k]});if(PL.length){var mxI=Math.max.apply(null,PL.map(function(p){return by2[p.k].inc}))||1,d1=c.cur?c.t:c.dN;
      cards.persona=K("persona","Por "+r.per[0],PL.length+" "+r.per[PL.length===1?0:1],'<p class="nsub">'+up(c.mes)+(c.cur?" hasta hoy":"")+'.</p>'+PL.sort(function(a,b){return by2[b.k].inc-by2[a.k].inc}).map(function(p){var o=by2[p.k],oc=occ(c.d1,d1,p);
        return row(esc(p.n)+(p.off?' <small class="mute">(en pausa)</small>':""),crc(o.inc),nw(o.n)+" "+at(o.n)+(oc.open?" · "+(r.lugar?r.lugar+" "+P(pc(oc.booked,oc.open))+" ocupada":"agenda "+P(pc(oc.booked,oc.open))+" llena"):""),o.inc/mxI*100)}).join("")
        +(un?tip(nw(un)+" sin asignar a nadie."):""))}}
  /* zonas a domicilio (nunca en barbería, salón, uñas, spa ni consultorio) */
  if(r.zonas&&B.home){var Z=Object.create(null);M.forEach(function(j){var z=String(j.zone||"").trim();if(!z||!active(j))return;var o=Z[z]||(Z[z]={n:0,inc:0,fee:0,d:0});o.n++;if(j.st==="Lista"){o.inc+=tot(j);o.fee+=Math.max(0,n0(j.fee));o.d++}});
    var ZK=Object.keys(Z).sort(function(a,b){return Z[b].inc-Z[a].inc||Z[b].n-Z[a].n});if(ZK.length){var mz=Z[ZK[0]].inc||1;
      cards.zonas=K("zonas","Zonas",ZK.length+(ZK.length===1?" zona":" zonas"),'<p class="nsub">Lo que dejó cada zona en '+c.mes+'.</p>'+ZK.slice(0,8).map(function(k){var o=Z[k];return row(esc(k),crc(o.inc),nw(o.n)+(o.fee?" · traslado cobrado "+crc(o.fee):"")+(o.d?" · "+crc(o.inc/o.d)+" por "+w(1):""),o.inc/mz*100)}).join(""))}}
  /* tipo de vehículo (solo negocios de carros con precio según vehículo) */
  if(r.veh&&modOn("vehiculo")){var V=Object.create(null);done.forEach(function(j){var v=String(j.veh||"").trim();if(!v)return;if(/\s\+\s/.test(v))v="Varios carros";var o=V[v]||(V[v]={n:0,inc:0});o.n++;o.inc+=tot(j)});var VK=Object.keys(V).sort(function(a,b){return V[b].inc-V[a].inc});
    if(VK.length){var mv=V[VK[0]].inc||1;cards.veh=K("veh","Por tipo de vehículo",VK.length+" tipos",VK.slice(0,6).map(function(k){var o=V[k];return row(esc(k),crc(o.inc),nw(o.n)+" · "+crc(o.inc/o.n)+" por "+w(1),o.inc/mv*100)}).join(""))}}
  /* por cotizar (taller, refrigeración y quien tenga servicios sin precio) */
  var cot=r.cotiza||(B.services||[]).some(function(s){return s&&s.n&&!(n0(s.p)>0)});if(cot){var pend=[],cero=[],cz=0,czv=0,a0=addD(c.t,-30);
    JOBS.forEach(function(j){if(!okD(j.date)||!active(j)||j.st==="Lista"||j.date<a0)return;if(!tot(j))pend.push(j)});
    done.forEach(function(j){if(!(n0(j.total)>0))cero.push(j);else if(lns(j).some(function(l){var s=SV[svcName(l.n,SV)];return !(n0(l.p)>0)||(s&&!(n0(s.p)>0))})){cz++;czv+=tot(j)}});
    pend.sort(function(a,b){return (a.date+a.time).localeCompare(b.date+b.time)});NUM._cot=pend.concat(cero);
    cards.cotiza=K("cotiza","Por cotizar",pend.length?pend.length+" sin precio":"",'<div class="ng2">'+tile("Sin precio todavía",pend.length,pend.length?w(pend.length)+" por cotizar":"todo cotizado")+tile("Cotizados en "+c.mes,cz,czv?crc(czv):"")+'</div>'
      +(cero.length?tip(nw(cero.length)+" "+at(cero.length)+" quedaron en "+crc(0)+": poneles el precio para que cuenten en tus ingresos."):"")
      +(pend.length||cero.length?'<div class="nlst">'+pend.concat(cero).slice(0,4).map(function(j,i){return '<button type="button" class="nli nlb" data-cot="'+i+'"><span><b>'+esc(j.cli||"Sin nombre")+'</b><small>'+esc(niceDay(j.date))+' · '+esc(its(j).join(" + ")||"—")+'</small></span><b>'+(j.st==="Lista"?crc(0):"Cotizar")+'</b></button>'}).join("")+'</div>':""))}
  /* materiales (módulo de insumos) */
  if(modOn("insumos")&&(B.ins||[]).length){var IN=B.ins,lw=IN.filter(function(x){return x&&+x.min>0&&+x.q<=+x.min});
    cards.mat=K("mat","Tus materiales",lw.length?lw.length+" por acabarse":IN.length+" anotados",(lw.length?'<div class="nlst">'+lw.slice(0,5).map(function(x){return '<div class="nli"><span><b>'+esc(x.n)+'</b><small>'+n0(x.q)+" "+esc(x.u||"")+" · aviso en "+n0(x.min)+'</small></span><b class="wn">Por acabarse</b></div>'}).join("")+'</div>':vacio("Ningún material se está acabando ✅"))+'<div class="nbtn">'+btn("ins","Ver insumos",1)+'</div>')}
  /* orden: lo propio del rubro primero, después lo de todos */
  var first=r.top.filter(function(k){return cards[k]}),A1=first.concat(["hora","eq"]).filter(function(k,i,a){return cards[k]&&a.indexOf(k)===i}),A2=["combos","cobros","persona","zonas","veh","cotiza","mat"].filter(function(k){return cards[k]&&A1.indexOf(k)<0});
  function mk(k,i){var a=cards[k];return card(a[0],a[1],a[2],a[3],{main:!i})}
  var html=A1.map(mk).join("");
  $("ng-gan").innerHTML=html;$("ng-gan2").innerHTML=A2.map(function(k){return mk(k,1)}).join("");
  fillBars(c,done);fillTop(c,done,SV);fillExps(c)}
function fillBars(c,done){var per=[],tt=0;for(var d=1;d<=c.last;d++)per.push(0);done.forEach(function(j){var i=+j.date.slice(8)-1;if(i>=0&&i<per.length){per[i]+=tot(j);tt+=tot(j)}});var mx=Math.max.apply(null,per)||1;
  $("bars").innerHTML=per.map(function(v,i){return '<i class="'+(v?"":"z")+'" style="height:'+Math.max(2,v/mx*100)+'%" title="'+(i+1)+': '+crc(v)+'"></i>'}).join("");$("barsF").textContent=crc(tt);
  $("bars").setAttribute("aria-label","Ingresos por día de "+c.mes+": "+crc(tt)+" en total")}
/* se agrupa por el servicio, sin la etiqueta de a quién se le hizo («Baño · Rocky», «Lavado · Carro 2»): «Lavado · SUV · Carro 2» cuenta como «Lavado · SUV» si ese servicio existe */
function fillTop(c,done,SV){var T=Object.create(null);done.forEach(function(j){var L=lns(j),cz=L.length===1&&!(+L[0].p>0)&&tot(j)>0, /* «Por cotizar»: la línea va en ₡0 y el precio quedó en el total */
    fx=n0(j.total)>0?Math.min(1,tot(j)/n0(j.total)):1; /* «Ya no la voy a cobrar»: cada servicio cuenta en proporción a lo que sí pagó (si no, 1) */
  L.forEach(function(l){var k=svcName(l.n,SV),t=T[k]||(T[k]={n:0,v:0});t.n++;t.v+=cz?Math.max(0,tot(j)-Math.max(0,n0(j.fee))):(+l.p||0)*fx})});
  var tk=Object.keys(T).sort(function(a,b){return T[b].v-T[a].v}).slice(0,6);
  $("top").innerHTML=tk.length?tk.map(function(k){return '<div class="li"><span>'+esc(k)+' <span class="mute small">×'+T[k].n+'</span></span><b>'+crc(T[k].v)+'</b></div>'}).join(""):'<p class="mute small" style="margin:0">Marcá '+w(2)+' como '+at(2)+' para ver tus servicios estrella.</p>';
  $("topF").textContent=tk.length?tk[0]:""}
function fillExps(c){var E=(EXP||[]).filter(function(e){return e&&String(e.date||"").indexOf(c.pre)===0}).sort(function(a,b){return String(b.date).localeCompare(String(a.date))}),t=E.reduce(function(a,e){return a+Math.max(0,n0(e.amt))},0);
  $("exps").innerHTML=E.length?E.map(function(e){var dd=okD(e.date)?pd(e.date):null;return '<div class="li" data-id="'+esc(e._id)+'" style="cursor:pointer"><span>'+esc(e.desc||"Gasto")+'<br><span class="mute small">'+(dd?dd.getDate()+" "+MN[dd.getMonth()].slice(0,3):"Sin fecha")+(e.cat?" · "+esc(e.cat):"")+'</span></span><b>'+crc(Math.max(0,n0(e.amt)))+'</b></div>'}).join(""):'<p class="mute small" style="margin:6px 0 0">Anotá lo que gastás (materiales, alquiler, luz…) para saber tu ganancia real.</p>';
  $("expsF").textContent=t?crc(t):"";
  Array.prototype.forEach.call(document.querySelectorAll("#exps .li"),function(el){el.onclick=function(){openExp(EXP.find(function(x){return x._id===el.dataset.id}))}})}

/* ===================== hojas ===================== */
function carteraSheet(){var c=ctx(),cr=cartera(cliAll(),c),L=cr.toca.concat(cr.riesgo).sort(function(a,b){return b.over-a.over});
  if(!L.length){toast("Nadie está atrasado ✅");return}
  sheet('<h2>Ya les toca '+esc(R().toca)+'</h2><p class="mute small" style="margin-top:-4px">'+L.length+' '+cl(L.length)+' ya pasaron su tiempo (fijos o no). Un mensaje a tiempo los trae de vuelta.</p><div class="nwl">'
    +L.slice(0,40).map(function(o,i){var x=o.c,f=x.d&&+x.d.cada>0&&x.rdue!=null;return '<div class="fxr"><span style="flex:1;min-width:0"><b>'+esc(x.cli||"Sin nombre")+'</b><small>Vino '+ago(o.since)+' · suele volver '+cada(o.cy)+'</small></span>'
      +(x.tel?'<a class="btn sm wa" target="_blank" rel="noopener" aria-label="Escribirle a '+esc(x.cli||"")+' por WhatsApp" href="'+esc(waUrl(x.tel,msgFor(f?"fijo":"back",x)))+'">💬</a>':"")+'<button type="button" class="btn sm" data-ag="'+i+'">Agendar</button></div>'}).join("")+'</div>',
    function(){Array.prototype.forEach.call(document.querySelectorAll("#shC [data-ag]"),function(b){b.onclick=function(){var x=L[+b.dataset.ag].c;closeSheet();setTimeout(function(){openJob(null,preOf(x))},60)}})})}
function comoSheet(){var c=ctx(),L=sinComo(c).L.sort(function(a,b){return (b.date+b.time).localeCompare(a.date+a.time)}).slice(0,30);if(!L.length){toast("Ya están todas ✅");return}
  sheet('<h2>¿Cómo te conocieron?</h2><p class="mute small" style="margin-top:-4px">Elegí cómo llegó cada '+cl(1)+'. Se guarda al elegir.</p>'+L.map(function(j){return '<div class="li nhw"><span style="min-width:0"><b>'+esc(j.cli||"Sin nombre")+'</b><br><span class="mute small">'+esc(niceDay(j.date))+'</span></span><select data-hw="'+esc(j._id)+'" aria-label="Cómo conoció '+esc(j.cli||"")+'"><option value="">Sin dato</option>'+HOW.map(function(h){return '<option>'+esc(h)+'</option>'}).join("")+'</select></div>'}).join(""),
    function(){Array.prototype.forEach.call(document.querySelectorAll("#shC [data-hw]"),function(s){s.onchange=function(){var v=s.value;db.doc("biz/"+BID+"/jobs/"+s.dataset.hw).update({how:v}).then(function(){toast(v?"Guardado ✓":"Quitado")},function(e){toast(errEs(e))})}})})}
function saveGoal(v){v=Math.max(0,Math.round(n0(v)));db.doc("biz/"+BID).set({goal:v},{merge:true}).then(function(){B.goal=v;toast(v?"Meta guardada 🎯":"Meta quitada");render()},function(e){toast(errEs(e))})}

/* ===================== pestañas y dibujo ===================== */
var TABS=["res","age","cli","rsv","gan"],RND={res:rRes,age:rAge,cli:rCli,rsv:rRsv,gan:rGan};
var NUM=window.NUM={RUB:RUB,rub:R,open:{},tab:"res",render:render,show:show,ciclo:ciclo,cartera:cartera,proj:proj,hist:hist,sums:sums,ctx:ctx};
try{var t0=sessionStorage.getItem("citaly_num_tab");if(TABS.indexOf(t0)>=0)NUM.tab=t0}catch(e){}
function render(){if(!B||!$("np-res"))return;var c=ctx();$("mT").textContent=MN[c.m]+" "+c.y;
  TABS.forEach(function(t){var on=t===NUM.tab,b=$("nt-"+t);b.setAttribute("aria-selected",on);b.tabIndex=on?0:-1;$("np-"+t).hidden=!on});
  RND[NUM.tab](c);
  /* tarjetas que están en el HTML (Ingresos por día, gastos, ¿cómo te conocieron?…): abiertas o cerradas igual que las demás */
  Array.prototype.forEach.call($("np-"+NUM.tab).querySelectorAll(".ncd[data-k] .nch"),function(b){var k=b.closest(".ncd").getAttribute("data-k"),op=isOpen(k),bd=$(b.getAttribute("aria-controls"));b.setAttribute("aria-expanded",op);if(bd)bd.hidden=!op})}
function show(t,foco){if(TABS.indexOf(t)<0)t="res";NUM.tab=t;try{sessionStorage.setItem("citaly_num_tab",t)}catch(e){}render();
  if(foco){var tb=$("nTabs"),r=tb.getBoundingClientRect();if(r.top<0||r.top>innerHeight*.5)window.scrollTo(0,Math.max(0,window.pageYOffset+r.top-12));try{$("nt-"+t).focus({preventScroll:true})}catch(e){}}}
function act(a,el){var c=ctx();
  if(a==="meta"){var ed=$("gEd");ed.hidden=!ed.hidden;Array.prototype.forEach.call(document.querySelectorAll('[data-act="meta"]'),function(x){x.setAttribute("aria-expanded",!ed.hidden)});if(!ed.hidden)$("goalIn").focus();return}
  if(a==="metaok"){saveGoal(+el.getAttribute("data-v"));return}
  if(a==="metano"){saveGoal(0);return}
  if(a==="hoy-cobrar"){if(!debts().length){toast("Nadie te debe 🙌");return}debeSheet();return}  /* «Te deben» (todos los planes, 9 dic) */
  if(a==="hoy-toca"||a==="cartera"){carteraSheet();return}
  if(a==="hoy-vacio"||a==="share"){share();return}
  if(a==="hoy-marcar"){var L=[];for(var d=addD(c.t,-14);d<c.t;d=addD(d,1))onDay(d).forEach(function(j){if(j.st==="Confirmada"||j.st==="Por confirmar")L.push(j)});if(L.length)goJob(L[0]._id);return}
  if(a==="hoy-como"){comoSheet();return}
  if(a==="hor"){openSet("hor");return}
  if(a==="svc"){openSet("svc");return}
  if(a==="fijo"){if(!can("gastos")){upsell("gastos");return}openExp(null,"Alquiler");return}
  if(a==="fijos"){CF="fijo";go("clientes");return}
  if(a==="ins"){if(!can("insumos")){upsell("insumos");return}insSheet();return}}
function setup(){var v=$("v-numeros");if(!v||v.__num)return;v.__num=1;
  v.addEventListener("click",function(e){var t=e.target;
    var ch=t.closest(".nch");if(ch){var k=ch.closest(".ncd").getAttribute("data-k"),op=ch.getAttribute("aria-expanded")!=="true",bd=$(ch.getAttribute("aria-controls"));NUM.open[k]=op;ch.setAttribute("aria-expanded",op);if(bd)bd.hidden=!op;return}
    var tb=t.closest('[role="tab"]');if(tb){show(tb.getAttribute("data-t"));return}
    var g=t.closest("[data-go]");if(g){show(g.getAttribute("data-go"),true);return}
    var cb=t.closest("[data-cli]");if(cb&&NUM._top){openCli(NUM._top[+cb.getAttribute("data-cli")]);return}
    var ct=t.closest("[data-cot]");if(ct&&NUM._cot){openJob(NUM._cot[+ct.getAttribute("data-cot")]);return}
    if(t.closest("#gSv")){saveGoal($("goalIn").value);return}
    if(t.closest("#nMas")){NUM.open.cifras=$("nMas").getAttribute("aria-expanded")!=="true";render();return}
    var a=t.closest("[data-act]");if(a)act(a.getAttribute("data-act"),a)});
  v.addEventListener("keydown",function(e){if(e.target&&e.target.id==="goalIn"&&e.key==="Enter"){saveGoal(e.target.value);return}if(e.target&&e.target.classList&&e.target.classList.contains("ntap")&&(e.key==="Enter"||e.key===" ")){e.preventDefault();act(e.target.getAttribute("data-act"),e.target);return}var tb=e.target.closest&&e.target.closest('[role="tab"]');if(!tb)return;var i=TABS.indexOf(tb.getAttribute("data-t")),n=-1;
    if(e.key==="ArrowRight")n=(i+1)%5;else if(e.key==="ArrowLeft")n=(i+4)%5;else if(e.key==="Home")n=0;else if(e.key==="End")n=4;if(n<0)return;e.preventDefault();show(TABS[n]);$("nt-"+TABS[n]).focus()});
  if(MQ){var f=function(){if(VIEW==="numeros")render()};if(MQ.addEventListener)MQ.addEventListener("change",f);else if(MQ.addListener)MQ.addListener(f)}}
setup();
})();
