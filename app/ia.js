/* Citaly · Asistente con IA (etapa 1, 30 nov 2026): el chat que hace cosas.
   Se baja SOLO cuando el dueño abre el asistente (iaLoad() en index.html): abrir la app no lo descarga.
   Contrato con el Worker: docs/ASISTENTE-IA.md (POST C.iaUrl con mode "chat"). «La IA propone y la app ejecuta»:
   - Herramientas de leer: corren aquí, sobre lo que la app ya tiene cargado y con las mismas funciones de las pantallas
     (iaLibres = reglas de reservas, monthSums de Números, clients() de Clientes, CITALY.fz). NUNCA devuelven teléfonos, correos
     ni direcciones: un cliente va como ref (c1, c2…) y una cita como id (a1, a2…); solo esta app sabe a quién corresponden.
   - Herramientas de proponer: dibujan una ficha. SOLO al tocar Confirmar se ejecuta, por el mismo camino que el botón de siempre
     (writeJob con sus cupos y «Elegir con quién», saveBiz como Reglas de reserva, svcClean como Servicios y precios), y antes se
     vuelve a revisar todo (la hora pudo ocuparse) y se compara con la FOTO de lo que mostró la ficha: si cambió, no se ejecuta.
     Se ejecuta la propuesta de la ficha (no una recalculada) y solo una ficha a la vez. A la IA le llega confirmado (con un aviso
     entre paréntesis si hace falta, p. ej. «fuera de horario»), cancelado o «error: motivo».
   - Todo texto que viene de la IA o de los datos se escribe escapado (esc). Los únicos enlaces son los que arma la app (waUrl).
   - Reglas del Worker (si no, responde «datos»): cada tool_use con su tool_result en el mensaje siguiente; en un mensaje del dueño
     los resultados van ANTES del texto; el primer mensaje que se manda es del dueño y con texto; máx. 24 mensajes y 24.000 caracteres;
     resultados de hasta 2.500; sin el campo «text». Worker viejo (responde «vacio» u «ok» sin content) → el asistente de antes.
   Conversación: en memoria y en sessionStorage (por negocio), para que no se pierda al cerrar la hoja. */
window.IA=(function(){
"use strict";
var VUELTAS=5,TOPE=21000,RES=2400,KC="citaly_ia_chat:",KS="citaly_ia_sem:",KU="citaly_ia_uso:";
var S=null,PROP={},busy=false,REC=null,ESP=null,RUN=null,CALL=0;
var FECHA=/^\d{4}-\d{2}-\d{2}$/,HORA=/^([01]\d|2[0-3]):[0-5]\d$/;
var SV='<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
var ICO={cal:SV+'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  num:SV+'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',clock:SV+'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  users:SV+'<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-5.5"/></svg>',
  spark:SV+'<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9L11 3z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z"/></svg>',
  chat:SV+'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',tag:SV+'<path d="M20 12l-8 8-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
  pin:SV+'<path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z"/><circle cx="12" cy="10" r="2"/></svg>',
  ok:SV+'<path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',x:SV+'<path d="M6 6l12 12M18 6L6 18"/></svg>',
  back:SV+'<path d="M15 5l-7 7 7 7"/></svg>',nueva:SV+'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  mic:SV+'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',up:SV+'<path d="M12 19V5M6 11l6-6 6 6"/></svg>'};

/* ---------- ayudas ---------- */
function hoy(){return ymd(new Date())}
function ahoraMin(){var n=new Date();return n.getHours()*60+n.getMinutes()}
function J(o){return JSON.stringify(o)}
function lim(s,n){s=String(s==null?"":s).replace(/[\u0000-\u001f\u007f]+/g," ").replace(/\s+/g," ").trim();return s.length>n?s.slice(0,n-1)+"…":s}
/* Dato que sale hacia la IA: sin correos ni números de teléfono aunque vengan escritos dentro de un nombre */
function dato(s,n){return lim(String(s==null?"":s).replace(/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/g,"(correo)").replace(/\+?\d[\d ().-]{5,}\d/g,function(x){return x.replace(/\D/g,"").length>=7?"(número)":x}),n||60)}
function tieneTel(s){return /[^\s@]+@[^\s@]+\.[^\s@]+/.test(s)||/\d[\d ().-]{5,}\d/.test(s)&&String(s).replace(/\D/g,"").length>=7}
function norm(t){return String(t||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/\s+/g," ").trim()}
function fechaOk(d){return FECHA.test(String(d||""))&&ymd(pd(d))===d}
function txt(t){return esc(t).replace(/\n/g,"<br>")}
function planNom(){return SUB&&SUB.status==="trial"?"Prueba gratis":"Plan "+C.plans[tier()].n}
function arriba(){var c=iaLim();return ["arranque","turbo","nitro"].filter(function(k){return IA_MAX[k]>c})}
function guardaLS(k,o){try{localStorage.setItem(k+BID,JSON.stringify(o))}catch(e){}}
function leeLS(k){try{return JSON.parse(localStorage.getItem(k+BID)||"null")}catch(e){return null}}
/* lo que el dueño CONFIRMÓ esta semana (para la pantalla de subir de plan): citas agendadas, mensajes preparados, cambios guardados */
function sem(){var o=leeLS(KS),w=monday(hoy());return o&&o.w===w?o:{w:w,cita:0,msg:0,cambio:0}}
function cuenta(k,n){var o=sem();o[k]=Math.max(0,(+o[k]||0)+(n||1));guardaLS(KS,o)}
function usoHoy(){var u=leeLS(KU);return u&&u.d===hoy()&&u.max>0?u:null}
function uso(max,left){if(!(max>0))return;guardaLS(KU,{d:hoy(),max:+max,left:Math.max(0,+left||0),t:tier()})}
function limHoy(){var l=S&&S.lim,u=usoHoy();return !!(l&&l.d===hoy()&&l.t===tier()&&!(u&&u.left>0&&u.t===tier()))}

/* ---------- estado de la conversación ---------- */
function nuevo(){return {b:BID,msgs:[],v:[],r:{c:{},cn:0,a:{},an:0},turn:"",vt:0,pend:null,lim:null,nota:"",draft:""}}
function carga(){if(S&&S.b===BID)return;if(S){CALL++;busy=false;RUN=null}var o=null;try{o=JSON.parse(sessionStorage.getItem(KC+BID)||"null")}catch(e){}
  if(o&&o.b===BID&&Array.isArray(o.msgs)&&Array.isArray(o.v)&&o.r){S=o;
    /* fichas de una conversación recargada: ya no se pueden confirmar (lo que se iba a ejecutar no se guarda) */
    S.v.forEach(function(x){if((x.k==="f")&&(x.st==="pend"||x.st==="run"))x.st="vieja";if(x.k==="f")delete x.undo});
    /* una llamada que quedó esperando al cerrar: lo escrito vuelve al campo */
    if(S.esp){deshace(S.esp);S.esp=null}
    PROP={}}
  else{S=nuevo();PROP={}}}
function guarda(){if(!S)return;
  if(S.msgs.length>60){for(var i=S.msgs.length-40;i<S.msgs.length;i++)if(conTexto(S.msgs[i])){S.msgs=S.msgs.slice(i);var m0=S.msgs[0];if(Array.isArray(m0.content))m0.content=m0.content.filter(function(b){return b.type!=="tool_result"});break}}
  if(S.v.length>120)S.v=S.v.slice(-100);
  try{sessionStorage.setItem(KC+BID,JSON.stringify(S))}catch(e){}}
function item(id){return S.v.filter(function(x){return x.id===id})[0]||null}
function refC(c){var k=c._k||telN(c.tel)||("n:"+String(c.cli||"").toLowerCase().trim());for(var r in S.r.c)if(S.r.c[r]===k)return r;var n="c"+(++S.r.cn);S.r.c[n]=k;return n}
function cliDe(r){var k=S.r.c[String(r||"").trim()];if(!k)return null;return clients().filter(function(c){return c._k===k})[0]||null}
function refA(j){for(var r in S.r.a)if(S.r.a[r]===j._id)return r;var n="a"+(++S.r.an);S.r.a[n]=j._id;return n}
function citaDe(r){var id=S.r.a[String(r||"").trim()];return id?JOBS.filter(function(j){return j._id===id})[0]||null:null}
function ultimaCita(c){return (c.jobs||[]).filter(function(j){return j.st==="Lista"}).sort(function(a,b){return (b.date+b.time).localeCompare(a.date+a.time)})[0]||null}
function svcPor(n){var q=norm(n);return (B.services||[]).filter(function(s){return norm(s.n)===q})[0]||null}
function svcs(L){var out=[],bad=[];(Array.isArray(L)?L:[]).forEach(function(n){var s=svcPor(n);if(s){if(out.indexOf(s)<0)out.push(s)}else bad.push(String(n))});return {L:out,bad:bad}}
function nomServ(){var L=(B.services||[]).map(function(s){return dato(s.n,40)});return L.slice(0,25).join(", ")+(L.length>25?"…":"")}
function durDe(L){var d=L.reduce(function(a,s){return a+(+s.d||0)},0);return d?(DURS.filter(function(m){return m>=d})[0]||480):60}
function persona(n){var q=norm(n);return prosOn().filter(function(p){return norm(p.n)===q})[0]||null}
function sinPersona(n){return "error: no hay nadie llamado «"+lim(n,40)+"». Personas: "+prosOn().map(function(p){return dato(p.n,30)}).join(", ")}
function abierto(d){var h=(B.hours||[])[pd(d).getDay()];return h&&h.on&&(B.cierre||{})[d]!==0?h:null}
/* Día y hora para una cita: formato, que no haya pasado, que el negocio esté abierto y dentro del horario */
function diaHora(d,h){d=String(d||"");h=String(h||"");if(!fechaOk(d))return "error: dia en formato AAAA-MM-DD";if(!HORA.test(h))return "error: hora en formato HH:MM de 24 horas";
  if(d<hoy())return "error: ese día ya pasó";var a=abierto(d);if(!a)return "error: ese día el negocio está cerrado";
  if(tm(h)<tm(a.a)||tm(h)>=tm(a.b))return "error: "+h+" está fuera del horario de ese día ("+a.a+" a "+a.b+")";
  if(d===hoy()&&tm(h)<=ahoraMin())return "error: esa hora de hoy ya pasó";return ""}
/* La hora de inicio cae en el horario, pero ¿la cita choca con el descanso, el cierre parcial de ese día, la última reserva o termina
   después del cierre? No es error (el dueño puede agendar ahí a mano en «Nueva cita»): la ficha lo avisa y el resultado lo dice. */
function fueraH(d,m,dur){var a=abierto(d);if(!a)return "";var e=m+dur,bk=B.brk,ci=(B.cierre||{})[d];
  if(ci!=null&&+ci>0&&e>+ci*60)return "ese día cerrás a las "+h12(hm(+ci*60));
  if(bk&&bk.a&&bk.b&&tm(bk.b)>tm(bk.a)&&m<tm(bk.b)&&e>tm(bk.a))return "cae en el descanso ("+h12(bk.a)+" a "+h12(bk.b)+")";
  if(B.last&&HORA.test(B.last)&&m>tm(B.last))return "es después de la última reserva ("+h12(B.last)+")";
  if(e>tm(a.b))return "termina después del cierre ("+h12(a.b)+")";return ""}
function ojo(f){return f?"Queda fuera de tu horario: "+f+".":""}
/* Después de guardar, la ficha espera a que la agenda (JOBS) ya muestre el cambio antes de soltar el candado: así la ficha siguiente
   se revisa contra la agenda nueva (dos fichas a la misma hora no quedan encimadas). Máximo 2 s. */
function refleja(f){return new Promise(function(ok){var t0=Date.now();(function mira(){var y=false;try{y=f()}catch(e){}if(y||Date.now()-t0>2000)ok();else setTimeout(mira,40)})()})}
function jobAhora(id){return JOBS.filter(function(j){return j._id===id})[0]||null}
/* resultado que cabe en el tope del Worker: mete de la lista lo que quepa */
function cabe(o,k,L){var out=[];o[k]=out;for(var i=0;i<L.length;i++){out.push(L[i]);if(J(o).length>RES){out.pop();o.faltan=L.length-i;break}}return J(o)}

/* ---------- herramientas de LEER (corren solas) ---------- */
var LEER={
  ver_agenda:function(i){var a=String(i.desde||""),z=String(i.hasta||"");if(!fechaOk(a)||!fechaOk(z))return "error: desde y hasta en formato AAAA-MM-DD";if(z<a){var t=a;a=z;z=t}
    if((pd(z)-pd(a))/864e5>31)return "error: el rango es de máximo 31 días";
    var PR=prosOn().length,L=JOBS.filter(function(j){return j.date>=a&&j.date<=z}).sort(function(x,y){return (x.date+x.time).localeCompare(y.date+y.time)});
    return cabe({desde:a,hasta:z,total_citas:L.length},"citas",L.slice(0,40).map(function(j){var o={id:refA(j),dia:j.date,hora:j.time,fin:hm(tm(j.time)+(+j.dur||60)),cliente:dato(j.cli||"Sin nombre",40),servicios:dato((j.items||[]).join(" + ")||"—",80),total:Math.round(+j.total||0),estado:j.st};
      /* «Ya no la voy a cobrar» (nc): lo que de verdad le pagaron y lo que ya no se cobra (9 dic). Solo montos, nunca el teléfono. */
      if(ncOf(j)){o.cobrado=Math.round(valOf(j));o.sin_cobrar=Math.round(ncAmt(j))}
      if(PR||j.who)o.quien=dato(j.who||(PR?"sin asignar":""),30);return o}))},
  horas_libres:function(i){var d=String(i.dia||"");if(!fechaOk(d))return "error: dia en formato AAAA-MM-DD";if(d<hoy())return "error: ese día ya pasó";
    var sv=svcs(i.servicios);if(sv.bad.length)return "error: no existe el servicio «"+lim(sv.bad[0],60)+"». Servicios: "+nomServ();
    var k=-1;if(i.quien&&prosOn().length){var p=persona(i.quien);if(!p)return sinPersona(i.quien);k=p.k}
    var a=abierto(d);if(!a)return J({dia:d,cerrado:true});var dur=durDe(sv.L);
    return J({dia:d,horario:a.a+"-"+a.b,duracion_min:dur,horas:iaLibres(d,dur,{k:k,sv:sv.L}).slice(0,48)})},
  buscar_cliente:function(i){var q=lim(i.texto,60),qp=q.toLowerCase().replace(/[\s-]/g,""),qd=q.replace(/\D/g,"");if(q.length<2)return "error: escribí al menos 2 letras";
    var L=clients().map(function(c){var s=CITALY.fz(q,c.cli||""),d=c.d||{};if(d.pl&&qp.length>=2&&String(d.pl).toLowerCase().replace(/[\s-]/g,"").indexOf(qp)>=0)s=Math.max(s,1);
      if(d.car&&CITALY.fz(q,d.car)>0)s=Math.max(s,.8);if(qd.length>=4&&String(telN(c.tel)).indexOf(qd)>=0)s=Math.max(s,1);return {c:c,s:s}}).filter(function(o){return o.s>0}).sort(function(a,b){return b.s-a.s}).slice(0,5);
    return J({clientes:L.map(function(o){var c=o.c,u=ultimaCita(c),r={ref:refC(c),nombre:dato(c.cli,50),ultima:c.lastDone||c.lastAct||"",servicio:dato(u?(u.items||[]).join(" + "):(c.d&&c.d.svc)||"",60),visitas:c.n,whatsapp:telN(c.tel).length>=8},ct=carTxt(c.d);
      if(ct)r.carro=dato(ct,40);if(c.next)r.proxima=c.next;return r})})},
  resumen_numeros:function(i){var p=String(i.periodo||"mes");if(!/^(hoy|semana|mes|mes_pasado)$/.test(p))return "error: periodo hoy, semana, mes o mes_pasado";
    var t=hoy(),n=new Date(),a,z,R;
    if(p==="mes"||p==="mes_pasado"){var y=n.getFullYear(),m=n.getMonth();if(p==="mes_pasado"){m--;if(m<0){m=11;y--}}var c=monthSums(y,m);a=c.pre+"-01";z=ymd(new Date(y,m+1,0));R=c}
    else{a=p==="hoy"?t:monday(t);z=p==="hoy"?t:addD(a,6);var J1=JOBS.filter(function(j){return j.date>=a&&j.date<=z}),dn=J1.filter(function(j){return j.st==="Lista"}),inc=dn.reduce(function(s,j){return s+valOf(j)},0),
      ex=EXP.filter(function(e){return String(e.date)>=a&&String(e.date)<=z}).reduce(function(s,e){return s+(+e.amt||0)},0);R={J:J1,done:dn,inc:inc,ex:ex,gan:inc-ex,cnt:dn.length}}
    var nov=R.J.filter(function(j){return j.st==="No vino"}).length,fut=R.J.filter(function(j){return j.st==="Confirmada"||j.st==="Por confirmar"}).reduce(function(s,j){return s+(+j.total||0)},0),dd={},bd="";
    R.done.forEach(function(j){dd[j.date]=(dd[j.date]||0)+valOf(j)});Object.keys(dd).forEach(function(d){if(!bd||dd[d]>dd[bd])bd=d});
    var l3=addD(t,-90),wd=[0,0,0,0,0,0,0];JOBS.forEach(function(j){if(j.st==="Lista"&&j.date>=l3)wd[pd(j.date).getDay()]+=valOf(j)});var mx=Math.max.apply(null,wd);
    var o={periodo:p,desde:a,hasta:z,moneda:typeof monN==="function"?monN():"colones",ingresos:Math.round(R.inc),gastos:Math.round(R.ex),ganancia:Math.round(R.gan),citas_atendidas:R.cnt,no_vinieron:nov,por_cobrar_agendado:Math.round(fut),te_deben:Math.round(debts().reduce(function(s,d){return s+d.due},0))};
    if(bd)o.mejor_dia={dia:bd,ingresos:Math.round(dd[bd])};if(mx>0)o.dia_mas_fuerte_ultimos_3_meses=DN[wd.indexOf(mx)];
    S.v.push({k:"nm",t:p==="hoy"?"Hoy":p==="semana"?"Esta semana":p==="mes"?MN[n.getMonth()].replace(/^./,function(x){return x.toUpperCase()}):"Mes pasado",inc:o.ingresos,ex:o.gastos,gan:o.ganancia});
    return J(o)},
  clientes_para_reactivar:function(i){var d=Math.max(7,Math.min(730,Math.round(+i.dias||60))),t=pd(hoy()).getTime();
    var A=clients().filter(function(c){return !c.next&&c.lastDone}).map(function(c){return {c:c,d:Math.round((t-pd(c.lastDone).getTime())/864e5)}}).filter(function(o){return o.d>=d}).sort(function(a,b){return a.d-b.d}),L=A.slice(0,8);
    if(L.length)S.v.push({k:"rl",L:L.map(function(o){return {r:refC(o.c),n:lim(o.c.cli,50),s:lim((ultimaCita(o.c)||{items:[]}).items.join(" + "),50),d:o.d}})});
    return J({dias_minimo:d,total:A.length,clientes:L.map(function(o){var c=o.c,u=ultimaCita(c);return {ref:refC(c),nombre:dato(c.cli,50),servicio:dato(u?(u.items||[]).join(" + "):"",60),dias:o.d,whatsapp:telN(c.tel).length>=8}})})},
  ver_ajustes:function(){var o={horario:{}},fx=(B.fixed||[]).slice(0,24),PR=prosOn();
    [1,2,3,4,5,6,0].forEach(function(d){var h=(B.hours||[])[d];o.horario[DN[d]]=h&&h.on?h.a+"-"+h.b:"cerrado"});
    if(B.brk&&B.brk.a&&B.brk.b)o.descanso=B.brk.a+"-"+B.brk.b;if(B.last)o.ultima_reserva=B.last;
    o.anticipacion_minima_horas=B.lead==null?2:+B.lead;o.dias_hacia_adelante=+B.ahead||21;if(fx.length)o.horas_fijas=fx;else o.horas_cada_minutos=+B.slot||30;
    o.clientes_a_la_misma_hora=lanesPub(B);o.reservas_en_linea=B.open!==false;o.domicilio=!!(B.home&&can("dom"));if(o.domicilio&&(B.zones||[]).length)o.zonas=B.zones.map(function(z){return dato(z.n,30)});
    if(PR.length)o.personas=PR.map(function(p){return dato(p.n,30)});return J(o)}};

/* ---------- herramientas de PROPONER: v = revisa (texto "error: …" o la propuesta), x = ejecuta (después de Confirmar) ---------- */
function vCita(i){var c=null,cli="",tel="";
  if(i.cliente_ref){c=cliDe(i.cliente_ref);if(!c)return "error: no encuentro ese cliente (cliente_ref). Buscalo con buscar_cliente"}
  else if(i.cliente_nombre){var nm=lim(i.cliente_nombre,60),q=nm.toLowerCase(),ex=clients().filter(function(x){return String(x.cli||"").toLowerCase().trim()===q});if(ex.length===1&&!i.telefono)c=ex[0];else cli=nm}
  else return "error: falta el cliente (cliente_ref de buscar_cliente o cliente_nombre si es nuevo)";
  if(c){cli=lim(c.cli,60);tel=telN(c.tel)}
  if(!cli)return "error: falta el nombre del cliente";
  if(i.telefono&&(!c||tel.length<8)){var t=telN(i.telefono);if(t.length<8)return "error: el teléfono está incompleto";tel=t}
  var sv=svcs(i.servicios);if(sv.bad.length)return "error: no existe el servicio «"+lim(sv.bad[0],60)+"». Servicios: "+nomServ();if(!sv.L.length)return "error: falta el servicio";
  var e=diaHora(i.dia,i.hora);if(e)return e;var d=i.dia,h=i.hora,m=tm(h);
  var k=-1,pp=null;if(prosOn().length&&i.quien){pp=persona(i.quien);if(!pp)return sinPersona(i.quien);k=pp.k}
  var dur=durDe(sv.L);if(iaChoca(d,m,dur,{k:k,sv:sv.L}))return "error: a esa hora no hay espacio"+(pp?" con "+dato(pp.n,30):"")+". Revisá horas_libres";
  /* Precio según vehículo: igual que «Nueva cita» (que arranca con el primer tipo). Si algún servicio pedido cambia de precio según el
     vehículo y hay más de un tipo, la IA TIENE que decir cuál (si no, el total saldría del primero sin que nadie lo eligiera). */
  var VH=modOn("vehiculo")?(B.veh||[]):[],veh=null,opc=function(){return " (opciones: "+VH.map(function(v){return dato(v.n,30)}).join(", ")+")"};
  if(VH.length){if(i.vehiculo!=null&&String(i.vehiculo).trim()){veh=VH.filter(function(v){return norm(v.n)===norm(i.vehiculo)})[0]||null;if(!veh)return "error: no hay un tipo de vehículo «"+lim(i.vehiculo,40)+"»"+opc()}
    else if(VH.length>1&&sv.L.some(function(s){return s.vx}))return "error: preguntá el tipo de vehículo"+opc();else veh=VH[0]}
  var L=sv.L.map(function(s){return {n:s.n,p:C.vprice(s,veh)}}),tot=L.reduce(function(a,l){return a+(+l.p||0)},0),nota=lim(i.nota||"",400),fu=fueraH(d,m,dur);
  var P={cli:cli,tel:tel,ubic:c&&B.home?String(c.ubic||"").trim().slice(0,300):"",how:c&&c.n?"Cliente que vuelve":"",sv:sv.L.map(function(s){return s.n}),d:d,h:h,dur:dur,k:k,nota:nota,veh:veh?veh.n||"":"",L:L,tot:tot,fuera:!!fu};
  /* foto: lo que la ficha le muestra al dueño. Al confirmar se vuelve a revisar todo y, si la foto ya no es la misma, no se guarda. */
  return {P:P,foto:J([P.cli,P.tel,P.sv,P.d,P.h,P.dur,P.k,P.veh,L,P.tot,fu]),ojo:ojo(fu),
    rows:[["Cliente",cli+(tel?" · "+(tel.length===8?tel.slice(0,4)+" "+tel.slice(4):tel):"")],["Día",niceDay(d)],["Hora",h12(h)+" a "+h12(hm(m+dur))],[L.length>1?"Servicios":"Servicio",L.map(function(l){return l.n}).join(" + ")],
      veh?["Vehículo",veh.n]:null,pp?["Atiende",pp.n]:prosOn().length?["Atiende","Quien esté libre"]:null,["Total",crc(tot)],nota?["Nota",nota]:null]}}
/* Igual que «Guardar cita» de Nueva cita (saveJob): mismos campos, mismo writeJob (cupos, «Elegir con quién», slots) */
function xCita(P){var now=Date.now(),id=String(now*100+Math.floor(Math.random()*100)),L=P.L,sub=Math.max(0,P.tot||0);
  var data={id:id,cli:P.cli.slice(0,60),tel:P.tel,items:L.map(function(l){return l.n}),lines:L,date:P.d,time:P.h,dur:P.dur,sub:sub,disc:0,fee:0,total:sub,
    veh:P.veh,ubic:P.ubic,addr:"",zone:"",how:P.how,note:P.nota,st:"Confirmada",web:false,src:"app",at:now,upd:now};
  return writeJob(data,{},prosOn().length?P.k:null).then(function(){SEL=P.d;renderSoon();return refleja(function(){return !!jobAhora(id)})})
    .then(function(){return {undo:id,cli:P.cli,d:P.d,h:P.h,fuera:P.fuera}})}
function vMover(i){var j=citaDe(i.cita_id);if(!j)return "error: no encuentro esa cita (cita_id). Usá ver_agenda";
  if(j.st==="Lista")return "error: esa cita ya se atendió";if(!active(j))return "error: esa cita está "+String(j.st).toLowerCase();
  var e=diaHora(i.dia,i.hora);if(e)return e;if(i.dia===j.date&&i.hora===j.time)return "error: la cita ya está a esa hora";
  var k=prosOn().length?wkOf(j):-1,sv=svcs((j.lines||[]).map(function(l){return l.n})).L,dur=+j.dur||60;
  if(iaChoca(i.dia,tm(i.hora),dur,{k:k,sin:j._id,sv:sv}))return "error: a esa hora no hay espacio. Revisá horas_libres";
  var fu=fueraH(i.dia,tm(i.hora),dur);
  return {P:{id:j._id,st0:j.st,d0:j.date,h0:j.time,dur0:dur,d:i.dia,h:i.hora,fuera:!!fu},foto:J([j._id,j.st,j.date,j.time,dur,j.cli||"",i.dia,i.hora,fu]),ojo:ojo(fu),
    rows:[["Cliente",j.cli||"Sin nombre"],["Antes",niceDay(j.date)+", "+h12(j.time)],["Ahora",niceDay(i.dia)+", "+h12(i.hora)],["Servicio",(j.items||[]).join(" + ")||"—"]]}}
/* La cita tiene que seguir EXACTAMENTE como la mostró la ficha (P es la propuesta de cuando salió la ficha, no la recién revisada) */
function igual(j,P){return j&&j.st===P.st0&&j.date===P.d0&&j.time===P.h0}
function xMover(P){var j0=jobAhora(P.id);if(!j0)return Promise.reject({m:"la cita ya no existe"});if(!igual(j0,P)||(+j0.dur||60)!==P.dur0)return Promise.reject({m:"la cita cambió mientras tanto"});
  var d=Object.assign({},j0);delete d._id;d.id=d.id||j0._id;d.date=P.d;d.time=P.h;d.upd=Date.now();
  return writeJob(d,j0).then(function(){SEL=P.d;renderSoon();return refleja(function(){var n=jobAhora(P.id);return !n||n.date===P.d&&n.time===P.h})}).then(function(){return {fuera:P.fuera}})}
function vEstado(i){var j=citaDe(i.cita_id);if(!j)return "error: no encuentro esa cita (cita_id). Usá ver_agenda";var st=String(i.estado||"");
  if(st==="Lista")return "error: «Lista» no se puede desde aquí: eso lo marca el dueño desde la cita, porque abre el cobro";
  if(["Confirmada","Cancelada","No vino"].indexOf(st)<0)return "error: estado Confirmada, Cancelada o No vino";if(j.st===st)return "error: la cita ya está "+st;
  if(j.st==="Lista")return "error: esa cita ya se atendió";
  if(!active(j)&&st==="Confirmada"&&iaChoca(j.date,tm(j.time),+j.dur||60,{k:prosOn().length?wkOf(j):-1,sin:j._id}))return "error: esa hora ya está ocupada por otra cita";
  /* Los botones de la app que hacen esto mismo abren WhatsApp: «Confirmar» de una reserva por confirmar (mensaje «conf») y «Rechazar»
     de una reserva de la página (mensaje «rej»). Aquí no se abre solo (el toque de Confirmar es para guardar): la ficha lo avisa antes
     y, ya guardado, deja el botón «Avisarle por WhatsApp» con el MISMO mensaje. */
  var wa=telN(j.tel).length>=8?(j.st==="Por confirmar"&&st==="Confirmada"?"conf":st==="Cancelada"&&rejOk(j)?"rej":""):"";
  return {P:{id:j._id,st0:j.st,d0:j.date,h0:j.time,st:st,wa:wa},foto:J([j._id,j.st,j.date,j.time,j.cli||"",st,wa]),
    aviso:wa?"Al confirmar te dejo el mensaje listo para "+(wa==="conf"?"confirmarle":"avisarle")+" por WhatsApp, como el botón «"+(wa==="conf"?"Confirmar":"Rechazar")+"» de la cita.":"",
    rows:[["Cliente",j.cli||"Sin nombre"],["Cita",niceDay(j.date)+", "+h12(j.time)],["Estado",j.st+" → "+st]]}}
/* Igual que los botones de la app: «Por confirmar → Confirmada» = «Confirmar» de la cita (confJob: solo cambia el estado; las horas ya
   estaban apartadas y las marcas del Worker no se tocan); lo demás = el selector de estado de la tarjeta (writeJob: libera o vuelve a
   ocupar los bloques y avisa a «Mi cita»), que es también lo que hace «Rechazar» (rejJob). */
function xEstado(P){var j0=jobAhora(P.id);if(!j0)return Promise.reject({m:"la cita ya no existe"});if(!igual(j0,P))return Promise.reject({m:"la cita cambió mientras tanto"});
  var w;if(P.st0==="Por confirmar"&&P.st==="Confirmada")w=db.doc("biz/"+BID+"/jobs/"+P.id).update({st:"Confirmada"});
  else{var d=Object.assign({},j0);delete d._id;d.id=d.id||j0._id;d.st=P.st;w=writeJob(d,j0)}
  return w.then(function(){renderSoon();return refleja(function(){var n=jobAhora(P.id);return !n||n.st===P.st})}).then(function(){return P.wa?{wa:{k:P.wa,id:P.id}}:{}})}
function vFijas(i){if(!Array.isArray(i.horas))return "error: horas tiene que ser una lista de HH:MM";var out=[];
  for(var q=0;q<i.horas.length;q++){var x=String(i.horas[q]).trim();if(!HORA.test(x))return "error: hora mal escrita «"+lim(x,8)+"» (HH:MM de 24 horas)";if(out.indexOf(x)<0)out.push(x)}
  out.sort();if(out.length>24)return "error: son máximo 24 horas";
  var ab=(B.hours||[]).filter(function(h){return h&&h.on}),fu=out.filter(function(x){return !ab.some(function(h){return tm(x)>=tm(h.a)&&tm(x)<tm(h.b)})});
  if(fu.length)return "error: "+fu.join(", ")+(fu.length>1?" están":" está")+" fuera del horario del negocio";
  var cur=(B.fixed||[]).slice().sort();if(cur.join()===out.join())return "error: las horas ya están así";
  /* lista vacía = volver a ofrecer horas «cada X», con el X que el negocio ya tenía guardado (la hoja Reglas de reserva lo conserva
     mientras hay horas fijas), no 30 a la fuerza */
  var sl=slotDe(),f=J([out,cur,sl]);
  return out.length?{P:{h:out},foto:f,txt:"Tus clientes solo van a poder reservar a estas horas:",hs:out.map(h12)}:{P:{h:[]},foto:f,txt:"Tus clientes van a volver a poder reservar "+cadaTxt(sl)+", como antes."}}
function slotDe(){return [30,60,90,120].indexOf(+B.slot)>=0?+B.slot:30}
function cadaTxt(n){return n===60?"cada hora":n===90?"cada hora y media":n===120?"cada 2 horas":"cada "+n+" minutos"}
/* Igual que «Guardar» en Reglas de reserva: mismas claves; lo demás queda como está (slot: el que ya tenía, como hace la hoja) */
function xFijas(P){var fx=P.h;return saveBiz({lead:B.lead==null?2:+B.lead,ahead:+B.ahead||21,slot:fx.length?(+B.slot||30):slotDe(),fixed:fx,lanes:C.lanes(B)})}
function vServ(i){var n=lim(i.servicio,80),s=n?svcPor(n):null,pr=i.precio==null||i.precio===""?null:Math.round(+i.precio),mi=i.minutos==null||i.minutos===""?null:+i.minutos;
  if(!n)return "error: falta el nombre del servicio";if(pr!=null&&!(pr>=0&&pr<=1e8))return "error: precio inválido";if(mi!=null&&!(mi>0&&mi<=1440))return "error: duración inválida";
  var dd=mi==null?null:DURS.reduce(function(a,b){return Math.abs(b-mi)<Math.abs(a-mi)?b:a},DURS[0]);
  if(s){var ch=[];if(pr!=null&&pr!==Math.round(+s.p||0))ch.push(["Precio",crc(s.p)+" → "+crc(pr)]);if(dd!=null&&dd!==(+s.d||60))ch.push(["Duración",durTxt(+s.d||60)+" → "+durTxt(dd)]);
    if(!ch.length)return "error: el servicio ya tiene ese precio y esa duración";
    /* con precios propios por vehículo («Precio final por tamaño»), esos precios no cambian: solo el base (y los que salen de base + extra) */
    var vp=pr!=null&&s.vx&&(s.vp||[]).some(function(x){return x&&+x.p>0});
    return {P:{id:s.id,n:s.n,p:pr,d:dd},foto:J([s.id,s.n,+s.p||0,+s.d||60,s.vp||null,pr,dd]),tit:"Cambiar servicio",rows:[["Servicio",s.n]].concat(ch),
      ojo:vp?"Este servicio tiene precios propios por vehículo ("+(s.vp||[]).filter(function(x){return x&&+x.p>0}).map(function(x){return x.n+" "+crc(x.p)}).join(", ")+"): esos no cambian, solo el precio base.":""}}
  var mx=(C.plans[tier()]||{}).svcMax||999;if((B.services||[]).length>=mx)return "error: el plan "+C.plans[tier()].n+" permite "+mx+" servicios y ya tiene "+(B.services||[]).length;
  if(pr==null)return "error: falta el precio del servicio nuevo (puede ser 0 si es por cotizar); preguntale al dueño";
  return {P:{nuevo:true,n:n,p:pr,d:dd||60},foto:J([n,pr,dd,(B.services||[]).length]),tit:"Servicio nuevo",rows:[["Servicio",n],["Precio",crc(pr)],["Duración",durTxt(dd||60)]]}}
/* Igual que «Guardar servicios» (svcClean + saveBiz); un servicio nuevo nace con el ícono del rubro */
function xServ(P){var L=(B.services||[]).map(function(s){return Object.assign({},s)}),mx=(C.plans[tier()]||{}).svcMax||999;
  if(P.nuevo){if(svcPor(P.n))return Promise.reject({m:"ese servicio ya existe"});if(L.length>=mx)return Promise.reject({m:"el plan permite "+mx+" servicios"});L.push({id:"s"+Date.now(),n:P.n,p:P.p,d:P.d,ic:(C.types[B.type]||{}).ico||"✨"})}
  else{var x=L.filter(function(s){return s.id===P.id||s.n===P.n})[0];if(!x)return Promise.reject({m:"el servicio ya no existe"});if(P.p!=null)x.p=P.p;if(P.d!=null)x.d=P.d}
  return saveBiz({services:svcClean(L)})}
function vNota(i){var t=lim(i.texto,140),L=Array.isArray(B.iaNotas)?B.iaNotas:[];if(!t)return "error: la nota está vacía";
  if(tieneTel(t))return "error: no guardo teléfonos ni correos en las notas";if(L.indexOf(t)>=0)return "error: esa nota ya está guardada";
  if(L.length>=10)return "error: ya hay 10 notas guardadas; el dueño puede borrar alguna en Ajustes → Asistente con IA";return {P:{t:t},foto:J([t]),txt:t}}
function xNota(P){var L=(Array.isArray(B.iaNotas)?B.iaNotas:[]).concat([P.t]).slice(-10);return db.doc("biz/"+BID).set({iaNotas:L},{merge:true}).then(function(){B.iaNotas=L})}
/* cm = el motivo cuando la foto de la ficha ya no calza al confirmar */
var PROPON={proponer_cita:{v:vCita,x:xCita,c:"cita",tit:"Nueva cita",b:"Confirmar cita",ok:"Agendada",ic:"cal",cm:"la cita cambió mientras tanto"},
  proponer_mover_cita:{v:vMover,x:xMover,c:"cambio",tit:"Mover cita",b:"Confirmar cambio",ok:"Cita movida",ic:"cal",cm:"la cita cambió mientras tanto"},
  proponer_estado_cita:{v:vEstado,x:xEstado,c:"cambio",tit:"Cambiar estado",b:"Confirmar",ok:"Estado cambiado",ic:"cal",cm:"la cita cambió mientras tanto"},
  proponer_horas_fijas:{v:vFijas,x:xFijas,c:"cambio",tit:"Cambiar Reglas de reserva",b:"Confirmar cambio",ok:"Cambio guardado",ic:"clock",cm:"las reglas de reserva cambiaron mientras tanto"},
  proponer_servicio:{v:vServ,x:xServ,c:"cambio",tit:"Servicio",b:"Confirmar",ok:"Cambio guardado",ic:"tag",cm:"el servicio cambió mientras tanto"},
  guardar_nota:{v:vNota,x:xNota,c:"cambio",tit:"Recordar esto",b:"Guardar",ok:"Lo voy a recordar",ic:"pin",cm:"las notas cambiaron mientras tanto"}};

/* ---------- de MOSTRAR (no cambian nada) ---------- */
function telDe(x){var j=x.a?citaDe(x.a):null,c=!j&&x.c?cliDe(x.c):null;return telN(j?j.tel:c?c.tel:"")}
function vWa(id,i){var j=null,c=null,nom="";if(i.cita_id){j=citaDe(i.cita_id);if(!j)return "error: no encuentro esa cita (cita_id)";nom=j.cli}
  else if(i.cliente_ref){c=cliDe(i.cliente_ref);if(!c)return "error: no encuentro ese cliente (cliente_ref)";nom=c.cli}else return "error: falta cliente_ref o cita_id";
  if(telN(j?j.tel:c.tel).length<8)return "error: "+dato(first(nom),30)+" no tiene WhatsApp guardado";
  var msg=String(i.mensaje||"").trim().slice(0,1000);if(!msg)return "error: falta el mensaje";
  S.v.push({k:"w",id:id,nom:lim(nom,40),msg:msg,a:j?String(i.cita_id).trim():"",c:c?String(i.cliente_ref).trim():""});
  return "listo: el dueño ve el mensaje con el botón «Abrir WhatsApp» (todavía no se mandó nada)"}
function claves(){var o=[["agenda","Agenda"],["clientes","Clientes"],["numeros","Números"],["ajustes","Ajustes"]];
  Array.prototype.forEach.call(document.querySelectorAll("#v-ajustes .set[data-s]"),function(b){var k=b.dataset.s;if(k==="ia"||b.hidden||o.some(function(x){return x[0]===k}))return;var t=b.querySelector(".m b");if(!t)return;
    var c=t.cloneNode(true);Array.prototype.forEach.call(c.querySelectorAll(".lk"),function(x){x.remove()});o.push([k,lim(c.textContent,40)])});return o}
function vAbrir(id,i){var k=String(i.clave||"").trim(),f=claves().filter(function(x){return x[0]===k})[0];if(!f)return "error: no hay una pantalla con la clave «"+lim(k,40)+"»";
  S.v.push({k:"p",id:id,clave:f[0],nom:f[1]});return "listo: se mostró el botón «Abrir "+f[1]+"»"}
function irA(k){closeSheet();setTimeout(function(){if(/^(agenda|clientes|numeros|ajustes)$/.test(k))go(k);else openSet(k)},300)}

/* ---------- lo que va al Worker ---------- */
function ficha(){var PR=prosOn(),fx=B.fixed||[],L=[];
  L.push("Rubro: "+((C.types[B.type]||{}).n||"otro")+". "+planNom()+" ("+iaLim()+" pedidos al día). Moneda: "+(typeof monN==="function"?monN()+" ("+monS()+")":"colones (₡)")+".");
  L.push("Horario: "+[1,2,3,4,5,6,0].map(function(d){var h=(B.hours||[])[d];return DN[d]+" "+(h&&h.on?h.a+"-"+h.b:"cerrado")}).join("; ")+"."+(B.brk&&B.brk.a&&B.brk.b?" Descanso "+B.brk.a+"-"+B.brk.b+".":"")+(B.last?" Última reserva "+B.last+".":""));
  L.push("Reglas de reserva: anticipación mínima "+(B.lead==null?2:+B.lead)+" h; hasta "+(+B.ahead||21)+" días hacia adelante; "+(fx.length?"solo a horas fijas: "+fx.join(", "):"horas cada "+(+B.slot||30)+" min")+"; "+lanesPub(B)+" cliente(s) a la misma hora; reservas en línea "+(B.open!==false?"abiertas":"pausadas")+".");
  L.push("A domicilio: "+(B.home&&can("dom")?"sí"+((B.zones||[]).length?" (zonas: "+B.zones.map(function(z){return dato(z.n,30)}).join(", ")+")":""):"no")+".");
  if(PR.length)L.push("Elegir con quién (personas que atienden): "+PR.map(function(p){return dato(p.n,30)+(p.days.length&&p.days.length<7?" ("+p.days.map(function(d){return DS[d]}).join(" ")+")":"")}).join(", ")+".");
  var VH=modOn("vehiculo")?(B.veh||[]):[];
  if(VH.length)L.push("Tipos de vehículo (campo vehiculo de proponer_cita): "+VH.map(function(v){return dato(v.n,25)+(+v.x?" (+"+(typeof monS==="function"?monS():"₡")+(+v.x)+")":"")}).join(", ")+"."+(VH.length>1&&(B.services||[]).some(function(s){return s.vx})?" Los servicios con * cambian de precio según el vehículo: para esos, preguntá cuál es antes de proponer la cita.":""));
  /* el link de verdad, el mismo de «Mi link» (link()): la IA no tiene que armar uno con el nombre del negocio */
  if(B.slug)L.push("Link de reservas: "+link());
  L.push("Pantallas para abrir_pantalla (clave = nombre): "+claves().map(function(k){return k[0]+" = "+k[1]}).join("; ")+".");
  var rest=L.join("\n"),head="Servicios (nombre · precio · minutos):\n",room=2980-rest.length-head.length,S2=(B.services||[]),out=[],n=0;
  for(var q=0;q<S2.length;q++){var x="- "+dato(S2[q].n,60)+(VH.length&&S2[q].vx?"*":"")+" · "+(typeof monS==="function"?monS():"₡")+Math.round(+S2[q].p||0)+" · "+(+S2[q].d||60)+" min";if(n+x.length+1>room-24){out.push("- (y "+(S2.length-q)+" más)");break}out.push(x);n+=x.length+1}
  return (head+(out.join("\n")||"- (sin servicios)")+"\n"+rest).slice(0,3000)}
function ctx(){var n=new Date();return {name:lim(B.name,60),type:lim((C.types[B.type]||{}).n||"",40),hoy:ymd(n),hora:hm(n.getHours()*60+n.getMinutes()),ficha:ficha(),notas:(Array.isArray(B.iaNotas)?B.iaNotas:[]).slice(-10).map(function(t){return lim(t,140)}).filter(Boolean)}}
function conTexto(m){return m&&m.role==="user"&&(typeof m.content==="string"||Array.isArray(m.content)&&m.content.some(function(b){return b.type==="text"}))}
function tam(m){var c=m.content;if(typeof c==="string")return c.length;return c.reduce(function(a,b){return a+(b.type==="text"?String(b.text).length:b.type==="tool_use"?J(b.input||{}).length:b.type==="tool_result"?String(b.content).length:0)},0)}
/* Historial que se manda: desde un mensaje del dueño con texto, sin pasar de 24 mensajes ni del tope de caracteres, y nunca cortando entre un
   tool_use y su tool_result (si el primero traía resultados de antes, se mandan sin ellos). */
function paraEnviar(){var M=S.msgs,best=-1,tot=0,i;
  for(i=M.length-1;i>=0;i--){tot+=tam(M[i]);if(M.length-i>24||tot>TOPE)break;if(conTexto(M[i]))best=i}
  if(best<0)for(i=M.length-1;i>=0;i--)if(conTexto(M[i])){best=i;break}
  var out=M.slice(Math.max(0,best)).map(function(m){return {role:m.role,content:typeof m.content==="string"?m.content:m.content.map(function(b){return Object.assign({},b)})}});
  if(out.length&&Array.isArray(out[0].content))out[0].content=out[0].content.filter(function(b){return b.type!=="tool_result"});
  var t=out.reduce(function(a,m){return a+tam(m)},0);
  for(i=0;i<out.length-1&&t>TOPE;i++){if(Array.isArray(out[i].content))out[i].content.forEach(function(b){if(b.type==="tool_result"&&b.content.length>160){t-=b.content.length-160;b.content=b.content.slice(0,150)+"…(resumido)"}})}
  return out}
function post(body){return auth.currentUser.getIdToken().then(function(tk){body.idToken=tk;return fetch(C.iaUrl,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)})})
  .then(function(r){return r.json().catch(function(){return {error:"ia"}})})}
function turno(){return ("t"+Date.now().toString(36)+Math.random().toString(36).slice(2,12)+"xxxxxxxxxxxxxxxx").slice(0,24)}

/* ---------- el ciclo: pedido → vueltas (herramientas) → respuesta ---------- */
function enviar(t){t=String(t||"").trim();if(!t||busy||limHoy()||guardando())return;
  var tr=[];if(S.pend){S.pend.ids.forEach(function(id){if(S.pend.res[id]==null){S.pend.res[id]="cancelado";var it=item(id);if(it&&it.st==="pend")it.st="cambio"}tr.push({type:"tool_result",tool_use_id:id,content:String(S.pend.res[id]).slice(0,RES)})});S.pend=null}
  /* la «Nota de la app» (después de un Deshacer) va UNA sola vez, con este mensaje (si el pedido falla, deshace() la devuelve) */
  var nota=S.nota||"",tx=(nota?nota+"\n\n":"")+t.slice(0,1500),last=S.msgs[S.msgs.length-1],esp;S.nota="";
  if(!tr.length&&last&&last.role==="user"){last.content=(typeof last.content==="string"?[{type:"text",text:last.content}]:last.content).concat([{type:"text",text:tx}]);esp={i:S.msgs.length-1,mez:1}}
  else{S.msgs.push({role:"user",content:tr.length?tr.concat([{type:"text",text:tx}]):tx});esp={i:S.msgs.length-1}}
  /* Reintentar lo mismo después de una falla de red: el pedido pudo llegar al Worker (y contarse) aunque la respuesta se perdió.
     Mismo texto = mismo turn, y el Worker no lo cuenta dos veces. Con otro texto es otro pedido. */
  S.v.push({k:"u",t:t});esp.v=S.v.length-1;esp.t=t;esp.nota=nota;S.esp=esp;S.turn=S.rt&&S.rt.t===t&&S.rt.turn?S.rt.turn:turno();S.rt=null;S.vt=0;S.draft="";
  var ta=$("iaT");if(ta){ta.value="";ta.placeholder="Escribí o dictá tu pedido";alto()}
  guarda();llamar()}
/* el pedido no llegó a la IA (no se cobró): se saca de la conversación y lo escrito vuelve al campo */
function deshace(esp){var m=S.msgs[esp.i];if(m){if(esp.mez){if(Array.isArray(m.content))m.content=m.content.filter(function(b,ix,a){return !(b.type==="text"&&ix===a.length-1)})}
    else{S.msgs.splice(esp.i,1);var tr=Array.isArray(m.content)?m.content.filter(function(b){return b.type==="tool_result"}):[];
      if(tr.length){S.pend={ids:tr.map(function(b){return b.tool_use_id}),res:{}};tr.forEach(function(b){S.pend.res[b.tool_use_id]=b.content})}}}
  if(S.v[esp.v]&&S.v[esp.v].k==="u")S.v.splice(esp.v,1);S.draft=esp.t||"";if(esp.nota&&!S.nota)S.nota=esp.nota;S.turn="";S.vt=0}
/* CALL: número de la llamada en curso. Si mientras tanto se cerró sesión o cambió el negocio (reset) o la conversación, la respuesta
   vieja se ignora y busy no queda trabado. */
function llamar(){if(S.vt>=VUELTAS){falla("vueltas");return}
  busy=true;draw();var my=++CALL,S0=S;
  post({mode:"chat",turn:S.turn,messages:paraEnviar(),ctx:ctx()}).then(function(j){if(my!==CALL||S!==S0)return;busy=false;
    if(j&&(j.error==="vacio"||(j.ok&&!Array.isArray(j.content)))){viejo();return}
    if(!j||!j.ok){falla(j&&j.error||"ia",j);return}
    S.vt++;S.esp=null;uso(j.max,j.left);
    var K=(j.content||[]).filter(function(b){return b&&(b.type==="text"&&String(b.text||"").trim()||b.type==="tool_use"&&b.id&&b.name)});
    S.msgs.push({role:"assistant",content:K.length?K.map(function(b){return b.type==="text"?{type:"text",text:String(b.text)}:{type:"tool_use",id:String(b.id),name:String(b.name),input:b.input&&typeof b.input==="object"?b.input:{}}}):[{type:"text",text:"…"}]});
    K.forEach(function(b){if(b.type==="text")S.v.push({k:"a",t:String(b.text)})});
    var TU=K.filter(function(b){return b.type==="tool_use"});
    if(!TU.length){if(!K.length)S.v.push({k:"a",t:"No tengo una respuesta para eso. ¿Me lo decís de otra forma?"});guarda();draw(true);return}
    S.pend={ids:TU.map(function(b){return String(b.id)}),res:{}};
    TU.forEach(function(b){var r=corre(b);if(r!=null)S.pend.res[String(b.id)]=String(r).slice(0,RES)});
    guarda();draw(true);sigue()},
  function(){if(my!==CALL||S!==S0)return;busy=false;falla("red")})}
function corre(b){var n=b.name,i=b.input&&typeof b.input==="object"?b.input:{};
  try{if(LEER[n])return LEER[n](i);if(n==="preparar_whatsapp")return vWa(String(b.id),i);if(n==="abrir_pantalla")return vAbrir(String(b.id),i);
    var V=PROPON[n];if(!V)return "error: herramienta desconocida";var r=V.v(i);if(typeof r==="string")return r;
    /* se guarda la propuesta TAL COMO la vio el dueño (P) y su foto: Confirmar ejecuta esto, no lo que se recalcule después */
    PROP[b.id]={n:n,i:i,P:r.P,foto:r.foto||""};S.v.push({k:"f",id:String(b.id),n:n,tit:r.tit||V.tit,rows:r.rows?r.rows.filter(Boolean):null,txt:r.txt||"",hs:r.hs||null,ojo:r.ojo||"",aviso:r.aviso||"",st:"pend"});return null}
  catch(e){return "error: no se pudo ("+lim(e&&e.message||e,60)+")"}}
/* cuando todas las herramientas de esa vuelta tienen resultado, se manda la siguiente vuelta (mismo pedido) */
function sigue(){var P=S.pend;if(!P)return;if(P.ids.some(function(id){return P.res[id]==null})){guarda();draw();return}
  S.msgs.push({role:"user",content:P.ids.map(function(id){return {type:"tool_result",tool_use_id:id,content:String(P.res[id]).slice(0,RES)}})});S.pend=null;guarda();llamar()}
function resuelve(id,res){if(S.pend&&S.pend.ids.indexOf(id)>=0&&S.pend.res[id]==null){S.pend.res[id]=res;sigue()}else{guarda();draw()}}
var ERRS={limite:"",vueltas:"Este pedido necesitó demasiados pasos. Probá pedirlo más simple o en partes.",pausa:"El asistente está en pausa por ahora. Ya le avisamos al equipo de Citaly.",
  sesion:"Tu sesión venció. Cerrá sesión y volvé a entrar.",plan:"Tu plan está vencido o en pausa. Activalo en «Mi plan» para seguir usando el asistente.",
  datos:"No pude armar bien este pedido. Empezá una conversación nueva y pedímelo otra vez.",no_config:"El asistente todavía no está listo. Probá más tarde.",
  red:"Sin conexión. Revisá tu internet y probá de nuevo.",ia:"El asistente no respondió esta vez. Probá de nuevo en un ratito."};
function falla(code,j){var e=S.esp,pri=!!e;if(pri){var tu=S.turn;deshace(e);S.esp=null;if(code==="red")S.rt={t:e.t||"",turn:tu}}
  if(code==="limite"){S.lim={d:hoy(),t:tier(),max:j&&j.max||iaLim(),q:S.draft};uso(j&&j.max||iaLim(),0);S.v.push({k:"lim"})}
  else{var t=ERRS[code]||ERRS.ia,r=code==="red"||code==="ia"||!ERRS[code]?(pri?"send":"call"):code==="datos"?"new":code==="plan"?"plan":"";S.v.push({k:"e",t:t,r:r})}
  guarda();draw(true);var ta=$("iaT");if(ta&&S.draft){ta.value=S.draft;alto()}}
/* Worker viejo (el publicado antes de este chat): se vuelve al asistente de antes, sin perder nada ni cobrar */
function viejo(){if(S.esp){deshace(S.esp);S.esp=null}guarda();try{sessionStorage.setItem("citaly_ia_viejo","1")}catch(e){}renderSoon();iaSheet()}

/* ---------- fichas: Confirmar / Cambiar algo / Cancelar ---------- */
/* RUN = la ficha que se está guardando. Una sola a la vez: mientras tanto los botones de las demás fichas quedan deshabilitados
   (dos Confirmar seguidos a la misma hora dejaban dos citas encimadas: la segunda se revisaba antes de que la primera existiera). */
function guardando(){return RUN!=null}
/* Confirmar: se revisa TODO otra vez y se compara con la foto de lo que mostró la ficha. Si algo cambió (el cliente canceló o movió la
   cita desde «Mi cita», otra cita tomó la hora, cambió un precio…), no se ejecuta. Si calza, se ejecuta la propuesta de la ficha. */
function confirma(id){var it=item(id),pr=PROP[id];if(!it||it.st!=="pend"||!pr||busy||guardando())return;var V=PROPON[pr.n],r=V.v(pr.i),S0=S;
  if(typeof r!=="string"&&r.foto!==pr.foto)r="error: "+V.cm;
  if(typeof r==="string"){it.st="err";it.msg=r.replace(/^error:\s*/,"");toast("No se hizo: "+it.msg);resuelve(id,r);return}
  RUN=id;it.st="run";draw();
  Promise.resolve().then(function(){return V.x(pr.P)}).then(function(o){if(S!==S0)return;RUN=null;it.st="ok";cuenta(V.c);o=o||{};
      if(o.undo){it.undo=o.undo;it.uc=o.cli;it.ud=o.d;it.uh=o.h;it.ut=Date.now();setTimeout(function(){if(S===S0&&$("iaL"))draw()},UNDO_MS+400)}
      if(o.wa)it.wa=o.wa;
      resuelve(id,"confirmado"+(o.fuera?" (fuera de horario)":o.wa?" (falta avisarle al cliente: el dueño tiene en la ficha el botón «Avisarle por WhatsApp»)":""))},
    function(e){if(S!==S0)return;RUN=null;it.st="err";it.msg=e&&e.m||errEs(e)||"no se pudo guardar";resuelve(id,"error: "+it.msg)})}
function cancela(id){var it=item(id);if(!it||it.st!=="pend"||busy||guardando())return;it.st="no";resuelve(id,"cancelado")}
/* «Deshacer» una cita que agendó el asistente: solo mientras siga EXACTAMENTE como se creó (Confirmada, mismo día y hora, sin cobros ni
   «Lista») y durante 10 minutos. Borra por el mismo camino que «Eliminar cita» (delJob) y deja su «Deshacer» de siempre (undoToast →
   restoreJob). Si ya no aplica, el botón no sale; si quedó dibujado de antes, no hace nada. */
var UNDO_MS=10*60e3;
function undoJob(it){if(!it||!it.undo||!PROP[it.id]||Date.now()-(+it.ut||0)>UNDO_MS)return null;var j=jobAhora(it.undo);
  return j&&j.st==="Confirmada"&&j.date===it.ud&&j.time===it.uh&&!j.doneAt&&!(paidOf(j)>0)?j:null}
function deshaz(id){var it=item(id);if(!it||it.st!=="ok"||busy||guardando())return;var j=undoJob(it),S0=S;
  if(!j){if(it.undo){delete it.undo;guarda();draw();toast("Esa cita ya cambió: si querés borrarla, abrila en la agenda")}return}
  var cp=Object.assign({},j),nota="(Nota de la app: el dueño deshizo la cita de "+dato(it.uc,40)+" del "+it.ud+" a las "+it.uh+"; esa cita ya no existe.)";
  RUN=id;it.st="run";draw();
  delJob(j).then(function(){if(S!==S0)return;RUN=null;it.st="deshecha";delete it.undo;cuenta("cita",-1);S.nota=nota;guarda();draw();
      undoToast("Cita eliminada",function(){restoreJob(cp);if(S!==S0)return;cuenta("cita");it.st="ok";
        /* si la nota todavía no salió, se quita; si ya salió, la IA se entera de que la cita volvió */
        S.nota=S.nota===nota?"":"(Nota de la app: el dueño recuperó la cita de "+dato(it.uc,40)+" del "+it.ud+" a las "+it.uh+"; la cita sigue en la agenda.)";guarda();draw()})},
    function(e){if(S!==S0)return;RUN=null;it.st="ok";draw();toast(errEs(e))})}

/* ---------- pantalla ---------- */
function css(){if($("iaCss"))return;var s=document.createElement("style");s.id="iaCss";s.textContent=[
  /* la hoja del chat: alta, sin relleno, con encabezado, conversación y campo abajo */
  ":root #sh.iaSh .pn{height:calc(100dvh - 28px);max-height:none;display:flex;flex-direction:column;padding:0;overflow:hidden}",
  ":root #sh.iaSh .grab{display:none}",
  "@media (min-width:1024px){:root #sh.iaSh .pn{height:min(860px,calc(100dvh - 60px));padding:0}}",
  ":root #sh.iaSh #shC{display:flex;flex-direction:column;flex:1;min-height:0}",
  ".iaWr{display:flex;flex-direction:column;flex:1;min-height:0}",
  ":root .iaH{display:flex;align-items:center;gap:4px;padding:10px 12px 10px 6px;flex:none}",
  ".iaH{background:var(--card);box-shadow:0 1px 0 var(--ios-sep)}",
  ":root .iaH .ib2{width:44px;height:44px;border:0;border-radius:22px;display:grid;place-items:center;flex:none;cursor:pointer;padding:0}",
  ".iaH .ib2{background:none;color:var(--acc)}",
  ":root .iaHm{flex:1;min-width:0;line-height:1.2}:root .iaHm b{display:block;font-size:17px;font-weight:700}:root .iaHm span{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".iaHm span{color:var(--mute)}",
  ":root .iaQ{font-size:12px;font-weight:600;border-radius:999px;padding:5px 10px;white-space:nowrap;flex:none}",
  ".iaQ{color:var(--acc);background:var(--soft)}",
  ":root .iaL{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:16px;display:flex;flex-direction:column;gap:12px}",
  ".iaL{background:color-mix(in srgb,var(--bg) 70%,var(--card))}",
  ":root .iaU,:root .iaA{max-width:86%;padding:10px 14px;font-size:16px;line-height:1.4;overflow-wrap:anywhere;animation:iaIn .26s var(--ios-e) both}",
  ":root .iaU{align-self:flex-end;border-radius:20px 20px 6px 20px}.iaU{background:var(--acc);color:var(--accink)}",
  ":root .iaA{align-self:flex-start;border-radius:20px 20px 20px 6px}.iaA{background:var(--card);color:var(--ink)}",
  /* Tiempos (regla 18): la hoja del chat sube y se va con las duraciones de siempre (bloque «rendimiento» de ios.css: .34/.24 s);
     cada burbuja o ficha entra en .26 s, lo mismo que tarda en irse un grupo de Ajustes, y los toques responden en .16 s. Nada dura
     más que las hojas. Los tres puntitos de «escribiendo» son un ciclo de 1,1 s (no una transición: se repiten mientras se espera). */
  "@keyframes iaIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}",
  "@keyframes iaDot{0%,60%,100%{opacity:.3;transform:none}30%{opacity:1;transform:translateY(-3px)}}",
  ":root .iaDots{display:flex;gap:5px;padding:14px 16px}:root .iaDots i{width:7px;height:7px;border-radius:50%;animation:iaDot 1.1s infinite}.iaDots i{background:var(--mute)}",
  ":root .iaDots i:nth-child(3){animation-delay:.15s}:root .iaDots i:nth-child(4){animation-delay:.3s}",
  ".iaSr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}",
  /* fichas */
  ":root .iaFi{align-self:stretch;border-radius:20px;padding:16px;display:flex;flex-direction:column;gap:12px;animation:iaIn .26s var(--ios-e) both}",
  ".iaFi{background:var(--card);color:var(--ink);box-shadow:0 2px 12px -4px color-mix(in srgb,var(--acc) 22%,transparent)}",
  ":root .iaFt{display:flex;align-items:center;gap:8px;font-size:17px;font-weight:700}.iaFt svg{color:var(--acc);flex:none}",
  ":root .iaFx{margin:0;font-size:15px}.iaFx{color:var(--mute)}",
  ":root .iaRw{display:grid;grid-template-columns:84px minmax(0,1fr);gap:8px 10px;margin:0;font-size:15px}:root .iaRw dt{margin:0}.iaRw dt{color:var(--mute)}:root .iaRw dd{margin:0;font-weight:600;overflow-wrap:anywhere}",
  ":root .iaHs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;text-align:center;font-weight:600;font-size:15px}:root .iaHs span{border-radius:10px;padding:9px 0}.iaHs span{background:var(--soft);color:var(--acc)}",
  ":root .iaBt{display:flex;gap:8px}:root .iaBt .btn{width:auto;flex:none;min-height:46px;border-radius:12px;font-size:16px;padding:0 14px;white-space:normal;line-height:1.15}:root .iaBt .btn:first-child{flex:1 1 auto;min-width:0}",
  ":root .iaNo{align-self:center;margin-top:-6px}",
  ":root .iaSt{display:flex;align-items:center;gap:8px;min-height:46px;border-radius:12px;padding:6px 14px;font-weight:600;font-size:15px}",
  ".iaSt{background:var(--ios-fill);color:var(--mute)}.iaSt.ok{background:color-mix(in srgb,var(--ok) 15%,var(--card));color:var(--ok)}.iaSt.err{background:color-mix(in srgb,var(--bad) 12%,var(--card));color:var(--bad)}",
  ":root .iaWt{min-height:96px;font-size:16px;resize:vertical}",
  ":root .iaRl{display:flex;flex-direction:column}:root .iaRl>div{display:flex;align-items:center;gap:12px;padding:10px 0}.iaRl>div+div{box-shadow:0 -1px 0 var(--ios-sep)}",
  ":root .iaRl b{display:block;font-weight:600}:root .iaRl small{display:block;font-size:13px}.iaRl small{color:var(--mute)}:root .iaRl .btn{flex:none;width:auto;min-height:44px;border-radius:22px;font-size:14px;padding:0 14px}",
  ":root .iaN3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}:root .iaN3 small{display:block;font-size:13px}.iaN3 small{color:var(--mute)}:root .iaN3 b{display:block;font-size:17px;font-weight:700;overflow-wrap:anywhere}.iaN3 .g{color:var(--ok)}",
  ":root .iaErr{align-self:stretch;display:flex;align-items:center;gap:10px;flex-wrap:wrap;border-radius:16px;padding:10px 12px;font-size:15px}.iaErr{background:color-mix(in srgb,var(--warn) 14%,var(--card));color:var(--ink)}",
  ":root .iaErr span{flex:1 1 180px}:root .iaErr .btn{flex:none;width:auto}",
  ":root .iaMut{margin:0;font-size:13px}.iaMut{color:var(--mute)}",
  ":root .iaOj{margin:0;border-radius:12px;padding:10px 12px;font-size:15px;line-height:1.35}.iaOj{background:color-mix(in srgb,var(--warn) 16%,var(--card));color:var(--ink)}",
  /* estado vacío */
  ":root .iaE{display:flex;flex-direction:column;gap:10px}:root .iaEt{margin:0;font-size:26px;font-weight:700;letter-spacing:-.5px}:root .iaEs{margin:0 0 4px;font-size:15px}.iaEs{color:var(--mute)}",
  ":root .iaSg{min-height:56px;border:0;border-radius:16px;padding:12px 16px;display:flex;align-items:center;gap:12px;text-align:left;font-size:16px;line-height:1.3;cursor:pointer;font-family:inherit;transition:transform .16s var(--ios-e)}",
  ".iaSg{background:var(--card);color:var(--ink)}.iaSg svg{color:var(--acc);flex:none}:root .iaSg:active{transform:scale(.97)}",
  ":root .iaEh{margin:10px 0 0;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:.02em}.iaEh{color:var(--mute)}",
  ":root .iaOld{border-radius:20px;padding:0 0 0 16px}.iaOld{background:var(--card)}",
  /* límite */
  ":root .iaLt{font-size:17px;font-weight:700}:root .iaW3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}:root .iaW3 b{display:block;font-size:22px;font-weight:700}:root .iaW3 small{display:block;font-size:13px;line-height:1.2}.iaW3 small{color:var(--mute)}",
  ":root .iaPl{display:flex;flex-direction:column;gap:8px}:root .iaPl>div{display:flex;align-items:center;justify-content:space-between;gap:10px;border-radius:14px;padding:10px 12px}.iaPl>div{background:var(--ios-fill)}",
  ":root .iaPl b{display:block;font-size:16px}:root .iaPl small{display:block;font-size:13px}.iaPl small{color:var(--mute)}:root .iaPl>div>b{white-space:nowrap;font-size:15px}",
  ":root .iaLim .btn{min-height:46px;border-radius:12px}",
  /* abajo: sugerencias y campo */
  ":root .iaF{flex:none;padding:10px 12px calc(12px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:10px}",
  ".iaF{background:var(--card);box-shadow:0 -1px 0 var(--ios-sep)}",
  ":root .iaS{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -12px;padding:0 12px}:root .iaS::-webkit-scrollbar{display:none}:root .iaS .chip{flex:none;white-space:nowrap}",
  ".iaS .chip{background:var(--soft);color:var(--acc)}",
  ":root .iaI{display:flex;align-items:flex-end;gap:8px;margin:0}",
  ":root #iaT{flex:1;min-width:0;min-height:44px;max-height:132px;height:44px;resize:none;border-radius:22px;padding:10px 16px;font-size:16px;line-height:1.4}",
  ":root .iaI .ib2{width:44px;height:44px;border:0;border-radius:50%;display:grid;place-items:center;flex:none;cursor:pointer;padding:0;transition:transform .16s var(--ios-e),opacity .16s}",
  ".iaI .mic{background:var(--soft);color:var(--acc)}.iaI .mic[aria-pressed=true]{background:var(--acc);color:var(--accink)}.iaI .go{background:var(--acc);color:var(--accink)}",
  ":root .iaI .ib2:disabled{opacity:.4;cursor:default}:root .iaI .ib2:active{transform:scale(.92)}",
  ":root .iaWr [hidden]{display:none!important}",
  /* ajuste del asistente */
  ":root .iaAh{margin:18px 0 8px;font-size:17px}:root .iaAj .opl{margin-top:0}:root .iaAc{padding:4px 16px;margin:12px 0 0;border-radius:18px}.iaAj .iaAc{background:color-mix(in srgb,var(--bg) 65%,var(--card))}",
  ":root #shC .iaTg{min-height:56px;gap:12px;flex-wrap:nowrap}:root .iaTg>span{flex:1;min-width:0;font-size:16px;line-height:1.3}.iaTg+.iaTg{box-shadow:0 -1px 0 var(--ios-sep)}",
  ":root .iaUso{padding:14px 16px}:root .iaBar{height:8px;border-radius:4px;margin:10px 0 8px;overflow:hidden}.iaBar{background:var(--ios-fill)}:root .iaBar i{display:block;height:100%;border-radius:4px}.iaBar i{background:var(--acc)}",
  ":root .iaUso p{margin:0}:root #iaAb{width:100%;margin-top:14px}",
  ":root .iaNr{display:flex;align-items:center;gap:8px;min-height:52px;font-size:15px}.iaNr+.iaNr{box-shadow:0 -1px 0 var(--ios-sep)}:root .iaNr span{flex:1;min-width:0;overflow-wrap:anywhere;padding:6px 0}",
  ":root .iaNr .ib2{width:44px;height:44px;border:0;border-radius:22px;display:grid;place-items:center;flex:none;cursor:pointer}.iaNr .ib2{background:none;color:var(--mute)}",
  ":root .iaTr{display:flex;gap:10px;align-items:flex-start;margin:16px 0 4px;font-size:14px;line-height:1.4}.iaTr{color:var(--mute)}",
  "@media (prefers-reduced-motion:reduce){:root .iaU,:root .iaA,:root .iaFi{animation:none}:root .iaDots i{animation:none;opacity:.6}:root .iaSg:active,:root .iaI .ib2:active{transform:none}}"
].join("\n");document.head.appendChild(s)}
/* la hoja del chat lleva su clase; cualquier otra hoja la quita (sheet() de siempre, envuelto) */
(function(){var s0=window.sheet,c0=window.closeSheet;window.sheet=function(){var e=$("sh");if(e)e.classList.remove("iaSh");stopVoz();return s0.apply(this,arguments)};
  window.closeSheet=function(){stopVoz();return c0.apply(this,arguments)}})();
function marco(){return '<div class="iaWr"><div class="iaH"><button type="button" class="ib2" id="iaBk" aria-label="Cerrar el asistente">'+ICO.back+'</button>'
  +'<div class="iaHm"><b>Asistente</b><span>Agenda, clientes y números</span></div><span class="iaQ" id="iaQ"></span>'
  +'<button type="button" class="ib2" id="iaNw" aria-label="Conversación nueva" hidden>'+ICO.nueva+'</button></div>'
  +'<div class="iaL" id="iaL"></div><div class="iaSr" id="iaLive" aria-live="polite"></div>'
  +'<div class="iaF"><div class="iaS" id="iaS"></div><form class="iaI" id="iaFm" novalidate><label class="iaSr" for="iaT">Mensaje para el asistente</label>'
  +'<textarea id="iaT" rows="1" maxlength="1500" placeholder="Escribí o dictá tu pedido" enterkeyhint="send" autocomplete="off"></textarea>'
  +'<button type="button" class="ib2 mic" id="iaMic" aria-label="Dictar por voz" aria-pressed="false" hidden>'+ICO.mic+'</button>'
  +'<button type="submit" class="ib2 go" id="iaGo" aria-label="Enviar">'+ICO.up+'</button></form></div></div>'}
function ejServ(){var c={};JOBS.forEach(function(j){(j.lines||[]).forEach(function(l){if(svcPor(l.n))c[svcPor(l.n).n]=(c[svcPor(l.n).n]||0)+1})});var k=Object.keys(c).sort(function(a,b){return c[b]-c[a]})[0];
  var s=k||((B.services||[]).filter(function(x){return x.hot})[0]||(B.services||[])[0]||{}).n||"";return s?s.charAt(0).toLowerCase()+s.slice(1):""}
function ejHoras(){var h=(B.hours||[]).filter(function(x){return x&&x.on})[0];if(!h)return "8, 10, 1 y 3";var a=Math.ceil(tm(h.a)/60),z=Math.floor(tm(h.b)/60)-1,L=[];for(var x=a;x<=z&&L.length<6;x+=2)L.push(x%12||12);if(L.length<2)L=[a%12||12];
  return L.length>1?L.slice(0,-1).join(", ")+" y "+L[L.length-1]:String(L[0])}
function sugs(){var s=ejServ();return [["cal",s?"Agendame un cliente mañana a las 2, "+s:"Agendame un cliente mañana a las 2"],["num","¿Cuánto llevo este mes?"],["clock","Que solo me agenden a las "+ejHoras()],["users","¿A quién le escribo para llenar mañana?"]]}
function vacioH(){return '<div class="iaE"><h3 class="iaEt">¿Qué hacemos hoy?</h3><p class="iaEs">Pedímelo como se lo dirías a una persona. Antes de cambiar algo, siempre te pregunto.</p>'
  +sugs().map(function(x){return '<button type="button" class="iaSg" data-q="'+esc(x[1])+'">'+ICO[x[0]]+'<span>'+esc(x[1])+'</span></button>'}).join("")
  +'<button type="button" class="iaSg" data-w="resp">'+ICO.chat+'<span>Responder a un cliente (pegás lo que te escribió)</span></button>'
  +'<p class="iaEh">También te ayudo con tu página</p><div class="iaOld">'+[["all","🚀","Armar mi página completa","Frase, descripción y preguntas frecuentes en un toque"],["desc","✍️","Mejorar mi portada","Frase y descripción de tu página web"],["faq","❓","Crear preguntas frecuentes","5 preguntas con respuesta, listas para tu web"]]
    .map(function(o){return '<button type="button" class="set" data-old="'+o[0]+'"><span class="ic">'+o[1]+'</span><span class="m"><b>'+o[2]+'</b><span>'+o[3]+'</span></span>›</button>'}).join("")+'</div></div>'}
function fichaH(x){var V=PROPON[x.n]||{},h='<div class="iaFi" data-fid="'+esc(x.id)+'"><div class="iaFt">'+(ICO[V.ic]||ICO.spark)+'<span>'+esc(x.tit)+'</span></div>';
  if(x.txt)h+='<p class="iaFx">'+esc(x.txt)+'</p>';
  if(x.rows&&x.rows.length)h+='<dl class="iaRw">'+x.rows.map(function(r){return '<dt>'+esc(r[0])+'</dt><dd>'+esc(r[1])+'</dd>'}).join("")+'</dl>';
  if(x.hs)h+='<div class="iaHs">'+x.hs.map(function(t){return '<span>'+esc(t)+'</span>'}).join("")+'</div>';
  if(x.ojo)h+='<p class="iaOj" role="note"><b>Ojo:</b> '+esc(x.ojo)+'</p>';
  if(x.aviso&&x.st==="pend")h+='<p class="iaMut">'+esc(x.aviso)+'</p>';
  var off=busy||guardando()?" disabled":"";
  if(x.st==="pend")h+='<div class="iaBt"><button type="button" class="btn" data-f="ok"'+off+'>'+esc(V.b||"Confirmar")+'</button>'+(x.n==="proponer_horas_fijas"?'<button type="button" class="btn alt" data-f="abre"'+off+'>Abrir el ajuste</button>':'<button type="button" class="btn alt" data-f="cambia"'+off+'>Cambiar algo</button>')+'</div><button type="button" class="link iaNo" data-f="no"'+off+'>Cancelar</button>';
  else if(x.st==="run")h+='<div class="iaSt">Guardando…</div>';
  else{var ok=x.st==="ok",lb=ok?V.ok:x.st==="no"?"Cancelada por vos":x.st==="cambio"?"Sin confirmar: pediste otra cosa":x.st==="vieja"?"Esta ficha es de antes: ya no se puede confirmar. Pedímelo otra vez si todavía lo querés.":x.st==="deshecha"?"Deshecha: la cita se borró":"No se hizo: "+(x.msg||"");
    h+='<div class="iaSt'+(ok?" ok":x.st==="err"?" err":"")+'">'+(ok?ICO.ok:x.st==="err"?ICO.x:"")+'<span>'+esc(lb)+'</span></div>';
    /* el aviso por WhatsApp que el botón manual habría abierto (Confirmar o Rechazar), con el mismo mensaje y la cita como está ahora */
    var wj=ok&&x.wa?jobAhora(x.wa.id):null;if(wj&&wj.st===(x.wa.k==="conf"?"Confirmada":"Cancelada")&&telN(wj.tel).length>=8)h+='<a class="btn wa" data-fw="1" target="_blank" rel="noopener" href="'+esc(waUrl(wj.tel,msgFor(x.wa.k,wj)))+'">'+(x.wa.ok?"Abrir WhatsApp otra vez":"Avisarle por WhatsApp")+'</a>';
    if(ok&&undoJob(x))h+='<button type="button" class="link iaNo" data-f="undo"'+off+'>Deshacer</button>'}
  return h+'</div>'}
function waH(x,i){var t=telDe(x),u=t.length>=8?waUrl(t,x.msg):"";
  return '<div class="iaFi" data-wi="'+i+'"><div class="iaFt">'+ICO.chat+'<span>Mensaje para '+esc(first(x.nom)||"tu cliente")+'</span></div><label class="iaSr" for="iaWt'+i+'">Mensaje para '+esc(x.nom)+'</label><textarea class="iaWt" id="iaWt'+i+'" data-wt="'+i+'" maxlength="1000">'+esc(x.msg)+'</textarea>'
    +(u?'<a class="btn wa" data-wa="'+i+'" target="_blank" rel="noopener" href="'+esc(u)+'">Abrir WhatsApp</a>':'<p class="iaMut">Ya no encuentro el WhatsApp de este cliente.</p>')+(x.st==="abierto"?'<p class="iaMut">Abriste WhatsApp con este mensaje.</p>':"")+'</div>'}
function rlH(x){var L=x.L.map(function(o){var c=cliDe(o.r);return c?{o:o,c:c}:null}).filter(Boolean);if(!L.length)return "";
  return '<div class="iaFi"><div class="iaRl">'+L.map(function(y){var u=telN(y.c.tel).length>=8?waUrl(y.c.tel,msgFor("back",y.c)):"";return '<div><span style="flex:1;min-width:0"><b>'+esc(y.o.n)+'</b><small>'+esc((y.o.s?y.o.s+" · ":"")+"hace "+y.o.d+" días")+'</small></span>'+(u?'<a class="btn wa" data-wr="1" target="_blank" rel="noopener" href="'+esc(u)+'">WhatsApp</a>':"")+'</div>'}).join("")+'</div></div>'}
function nmH(x){return '<div class="iaFi"><div class="iaFt">'+ICO.num+'<span>'+esc(x.t)+'</span></div><div class="iaN3"><div><small>Ingresos</small><b>'+esc(crc(x.inc))+'</b></div><div><small>Gastos</small><b>'+esc(crc(x.ex))+'</b></div><div><small>Ganancia</small><b class="g">'+esc(crc(x.gan))+'</b></div></div></div>'}
function limH(){var cur=iaLim(),up=arriba(),W=sem(),q=S.lim&&S.lim.q,h='<div class="iaFi iaLim"><b class="iaLt">Hoy ya usaste tus '+cur+' pedidos.</b><p class="iaFx">Mañana se renuevan'+(up.length?", o seguimos ya mismo si subís de plan.":".")+'</p>';
  if(W.cita||W.msg||W.cambio)h+='<div class="iaFt">'+ICO.spark+'<span>Esta semana con tu asistente</span></div><div class="iaW3">'+[[W.cita,"citas agendadas","cita agendada"],[W.msg,"mensajes preparados","mensaje preparado"],[W.cambio,"cambios guardados","cambio guardado"]].filter(function(x){return x[0]>0}).map(function(x){return '<div><b>'+x[0]+'</b><small>'+(x[0]===1?x[2]:x[1])+'</small></div>'}).join("")+'</div>';
  if(up.length)h+='<div class="iaPl">'+up.map(function(k){return '<div><span><b>'+esc(C.plans[k].n)+'</b><small>'+IA_MAX[k]+' pedidos al día</small></span><b>'+esc(planPrice(k))+' al mes</b></div>'}).join("")+'</div><button type="button" class="btn" data-l="up">Subir a '+esc(C.plans[up[0]].n)+'</button><button type="button" class="btn alt" data-l="plan">Comparar los planes</button>';
  return h+(q?'<p class="iaMut">Tu pregunta queda escrita abajo para cuando se renueven tus pedidos.</p>':"")+'</div>'}
function itemH(x,i){if(x.k==="u")return '<div class="iaU">'+txt(x.t)+'</div>';if(x.k==="a")return '<div class="iaA">'+txt(x.t)+'</div>';
  if(x.k==="f")return fichaH(x);if(x.k==="w")return waH(x,i);if(x.k==="rl")return rlH(x);if(x.k==="nm")return nmH(x);if(x.k==="lim")return limH();
  if(x.k==="p")return '<div class="iaFi"><button type="button" class="btn alt" data-p="'+esc(x.clave)+'">Abrir '+esc(x.nom)+'</button></div>';
  if(x.k==="e")return '<div class="iaErr" role="alert"><span>'+esc(x.t)+'</span>'+(x.r?'<button type="button" class="btn sm alt" data-r="'+esc(x.r)+'">'+(x.r==="new"?"Conversación nueva":x.r==="plan"?"Ver mi plan":"Reintentar")+'</button>':"")+'</div>';return ""}
function draw(nuevoTxt){var L=$("iaL");if(!L||!S)return;var lim0=limHoy(),u=usoHoy(),max=iaLim();
  L.innerHTML=(S.v.length?S.v.map(itemH).join(""):vacioH())+(busy?'<div class="iaA iaDots"><span class="iaSr">Escribiendo</span><i></i><i></i><i></i></div>':"");
  L.scrollTop=S.v.length?L.scrollHeight:0;   /* sin conversación se ve desde arriba («¿Qué hacemos hoy?»), aunque en un celular chico no quepa todo */
  $("iaQ").textContent=lim0?"Quedan 0 hoy":u?"Quedan "+u.left+" hoy":max+" al día";
  $("iaNw").hidden=!S.v.length;
  var hayF=S.v.some(function(x){return x.k==="f"&&(x.st==="pend"||x.st==="run")});
  $("iaS").innerHTML=S.v.length&&!busy&&!lim0&&!hayF?'<button type="button" class="chip" data-w="resp">Responder a un cliente</button>'+[["Agendar una cita","Quiero agendar una cita"],["Mis números","¿Cuánto llevo este mes?"],["Mis horas","¿A qué horas pueden reservar mis clientes?"],["Llenar mañana","¿A quién le escribo para llenar mañana?"]].map(function(c){return '<button type="button" class="chip" data-q="'+esc(c[1])+'">'+esc(c[0])+'</button>'}).join(""):"";
  $("iaS").hidden=!$("iaS").innerHTML;
  var ta=$("iaT");ta.disabled=lim0;ta.placeholder=lim0?"Mañana se renuevan tus pedidos":ta.placeholder==="Mañana se renuevan tus pedidos"?"Escribí o dictá tu pedido":ta.placeholder;
  if(lim0&&S.lim.q&&!ta.value)ta.value=S.lim.q;
  $("iaGo").disabled=busy||lim0;$("iaMic").hidden=!vozOk();$("iaMic").disabled=lim0;
  if(nuevoTxt){var a=S.v.filter(function(x){return x.k==="a"||x.k==="e"}).pop();if(a)$("iaLive").textContent=a.t}}
/* «Responder a un cliente» (el modo «resp» del asistente de antes): solo deja escrito el comienzo en el campo, sin enviar, para que el
   dueño pegue lo que le escribió el cliente */
var RESP="Respondele a este cliente: ";
function escribe(){var t=$("iaT");if(!t||t.disabled)return;if(t.value.indexOf(RESP)!==0)t.value=RESP+t.value.trim();S.draft=t.value;alto();try{t.focus();t.setSelectionRange(t.value.length,t.value.length)}catch(e){}}
function alto(){var t=$("iaT");if(!t)return;t.style.height="44px";if(t.value)t.style.height=Math.min(132,Math.max(44,t.scrollHeight))+"px"}
function enlaza(){$("iaBk").onclick=function(){closeSheet()};
  $("iaNw").onclick=function(){if(busy||guardando())return;S=nuevo();PROP={};guarda();draw();$("iaT").value="";alto()};
  $("iaFm").onsubmit=function(e){e.preventDefault();enviar($("iaT").value)};
  $("iaT").oninput=function(){alto();S.draft=this.value};
  $("iaT").onkeydown=function(e){if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();enviar(this.value)}};
  $("iaMic").onclick=dictar;
  $("iaS").onclick=function(e){var b=e.target.closest("[data-q],[data-w]");if(!b)return;if(b.dataset.w==="resp")escribe();else enviar(b.dataset.q)};
  var L=$("iaL");
  L.onclick=function(e){var b=e.target.closest("button,a");if(!b)return;var d=b.dataset;
    if(d.q!=null){enviar(d.q);return}
    if(d.old){iaSheet(d.old);return}
    if(d.fw){var fx=item(b.closest("[data-fid]").dataset.fid);if(fx&&fx.wa){if(!fx.wa.ok)cuenta("msg");fx.wa.ok=1;guarda();setTimeout(draw,50)}return}
    if(d.w==="resp"){escribe();return}
    if(d.f){var id=b.closest("[data-fid]").dataset.fid;if(d.f==="ok")confirma(id);else if(d.f==="no")cancela(id);else if(d.f==="undo")deshaz(id);
      else if(guardando())return;else if(d.f==="abre")irA("res");else if(d.f==="cambia"){var t=$("iaT");t.placeholder="Decime qué cambiamos";t.focus()}return}
    if(d.wa!=null){var x=S.v[+d.wa];if(x){if(x.st!=="abierto")cuenta("msg");x.st="abierto";guarda();setTimeout(draw,50)}return}
    if(d.wr){cuenta("msg");return}
    if(d.p){irA(d.p);return}
    if(d.l==="up"){payInfo(arriba()[0]);return}if(d.l==="plan"){planSheet();return}
    if(d.r==="send"){enviar($("iaT").value);return}if(d.r==="call"){if(!busy){S.v=S.v.filter(function(x){return x!==S.v[S.v.length-1]||x.k!=="e"});llamar()}return}
    if(d.r==="new"){$("iaNw").click();return}if(d.r==="plan"){planSheet();return}};
  L.oninput=function(e){var t=e.target;if(t.dataset.wt==null)return;var x=S.v[+t.dataset.wt];if(!x)return;x.msg=t.value.slice(0,1000);var a=L.querySelector('[data-wa="'+t.dataset.wt+'"]'),tl=telDe(x);if(a&&tl.length>=8)a.href=waUrl(tl,x.msg);guarda()}}
function vozOk(){return iaPref().voz!==false&&!!(window.SpeechRecognition||window.webkitSpeechRecognition)}
function stopVoz(){if(REC){try{REC.abort()}catch(e){}REC=null}var m=$("iaMic");if(m)m.setAttribute("aria-pressed","false")}
function dictar(){if(REC){stopVoz();return}var R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)return;var t=$("iaT"),base=t.value.trim(),r;
  try{r=new R()}catch(e){return}REC=r;r.lang="es-CR";r.interimResults=true;r.continuous=false;
  r.onresult=function(e){var s="";for(var i=0;i<e.results.length;i++)s+=e.results[i][0].transcript;t.value=(base?base+" ":"")+s;S.draft=t.value;alto()};
  r.onerror=function(e){if(e&&e.error==="not-allowed")toast("Dale permiso al micrófono para dictar");stopVoz()};r.onend=function(){if(REC===r)stopVoz()};
  $("iaMic").setAttribute("aria-pressed","true");try{r.start()}catch(e){stopVoz()}}
function open(q){css();carga();
  sheet(marco(),function(){$("sh").classList.add("iaSh");enlaza();draw();
    if(q&&!limHoy()&&!busy)enviar(q);else if(S.draft&&!$("iaT").value){$("iaT").value=S.draft;alto()}
    if(!matchMedia("(pointer:coarse)").matches)setTimeout(function(){try{$("iaT").focus({preventScroll:true})}catch(e){}},60)})}

/* ---------- Ajuste: Ajustes → Asistente con IA ---------- */
function setPref(p){var o=Object.assign(iaPref(),p);try{localStorage.setItem("citaly_ia",JSON.stringify(o))}catch(e){}B.iaUi=o;db.doc("biz/"+BID).set({iaUi:o},{merge:true}).catch(function(e){toast(errEs(e))});render()}
function ajusteH(){var p=iaPref(),u=usoHoy(),max=iaLim(),up=arriba()[0],voz=!!(window.SpeechRecognition||window.webkitSpeechRecognition),N=Array.isArray(B.iaNotas)?B.iaNotas:[],mano=p.modo!=="busca";
  function op(k,ic,t,d){return '<button type="button" data-mo="'+k+'" aria-pressed="'+(k==="busca"?!mano:mano)+'"><span class="oi">'+ic+'</span><span class="om"><b>'+t+'</b><span>'+d+'</span></span><span class="ok">✓</span></button>'}
  function tg(k,t,on){return '<div class="between iaTg"><span>'+t+'</span><label class="toggle"><input type="checkbox" data-pr="'+k+'"'+(on?" checked":"")+' aria-label="'+t+'"><span></span></label></div>'}
  var tgs=(mano?tg("avisos","Avisos cuando hay algo que te conviene",p.avisos!==false):"")+(voz?tg("voz","Dictarle por voz",p.voz!==false):"");
  return '<div class="iaAj"><h3 class="iaAh" style="margin-top:4px">¿Cómo lo querés?</h3><div class="opl" id="iaMo">'+op("mano","✨","Siempre a mano","Un acceso en la Agenda para pedirle cosas y avisos cuando hay algo que te conviene.")+op("busca","🔍","Solo cuando lo busque","No aparece en la Agenda ni te avisa nada. Lo abrís desde aquí, en Ajustes.")+'</div>'
    +(tgs?'<div class="card iaAc" id="iaTgs">'+tgs+'</div>':"")
    +'<div class="card iaAc iaUso"><div class="between"><b>'+(u?"Hoy usaste "+Math.max(0,u.max-u.left)+" de "+u.max+" pedidos":"Tenés "+max+" pedidos al día")+'</b><span class="mute small">'+esc(planNom())+'</span></div>'
    +(u?'<div class="iaBar" aria-hidden="true"><i style="width:'+Math.min(100,Math.round(Math.max(0,u.max-u.left)/u.max*100))+'%"></i></div>':'<div style="height:6px"></div>')
    +'<p class="mute small">Se renuevan cada día.'+(up?" Con "+esc(C.plans[up].n)+" tenés "+IA_MAX[up]+" al día.":"")+'</p></div>'
    +'<button type="button" class="btn" id="iaAb">✨ Abrir el asistente</button>'
    +'<h3 class="iaAh">Lo que tu asistente recuerda</h3><div class="card iaAc" id="iaNs">'+(N.length?N.map(function(t,i){return '<div class="iaNr"><span>'+esc(t)+'</span><button type="button" class="ib2" data-nx="'+i+'" aria-label="Borrar esta nota">✕</button></div>'}).join(""):'<p class="mute small" style="margin:12px 0">Todavía no le pediste que recuerde nada. Decile, por ejemplo: «acordate de que los sábados cierro a las 2».</p>')+'</div>'
    +'<p class="iaTr"><span aria-hidden="true">🔒</span><span>El asistente solo ve los datos de tu negocio, no ve los teléfonos de tus clientes (salvo que vos se los escribás en el chat) y no cambia nada sin que vos lo confirmés.</span></p></div>'}
function ajuste(){css();sheet('<h2>Asistente con IA</h2><div id="iaAjB">'+ajusteH()+'</div>',function(){
  var box=$("iaAjB");function re(){box.innerHTML=ajusteH()}
  box.onclick=function(e){var b=e.target.closest("button");if(!b)return;
    if(b.dataset.mo){setPref({modo:b.dataset.mo});re();toast(b.dataset.mo==="busca"?"Listo: solo lo vas a ver en Ajustes":"Listo: lo tenés a mano en la Agenda");return}
    if(b.id==="iaAb"){open();return}
    if(b.dataset.nx!=null){var L=(Array.isArray(B.iaNotas)?B.iaNotas:[]).slice();L.splice(+b.dataset.nx,1);b.disabled=true;
      db.doc("biz/"+BID).set({iaNotas:L},{merge:true}).then(function(){B.iaNotas=L;re();toast("Nota borrada")},function(x){b.disabled=false;toast(errEs(x))})}};
  box.onchange=function(e){var t=e.target;if(t.dataset.pr){var o={};o[t.dataset.pr]=t.checked;setPref(o)}}})}

/* Al cerrar sesión o cambiar de negocio (stop() en index.html): se borra la conversación de ese negocio, se suelta la llamada que estaba
   esperando (su respuesta se ignora) y la ficha que se estaba guardando. */
function reset(bid){try{if(bid)sessionStorage.removeItem(KC+bid)}catch(e){}CALL++;busy=false;RUN=null;S=null;PROP={};stopVoz()}
return {open:open,ajuste:ajuste,reset:reset,_estado:function(){return S}};
})();
