/* Plata → Asistente IA (10 dic 2026, pedido de Esteban): cuánto gasta el asistente con IA y lo que cobró Anthropic de verdad.
   SOLO LEE: le pide al Worker (POST /ia/admin) los conteos de ia/ y, si está la llave ANTHROPIC_ADMIN_KEY en Cloudflare, el cost_report de Anthropic.
   Nunca escribe en Firestore. Guarda la última respuesta en localStorage["cz_adm_ia"] y se vuelve a pedir sola si tiene más de 10 min.
   Solo se piden los negocios que hoy pueden usar el asistente (prueba o plan vigente): cada día pedido es una lectura de Firestore aunque no exista. */
var IAD=(function(){
  var KEY="cz_adm_ia",FRESCO=10*60e3,TIERS={arranque:1,turbo:1,nitro:1};
  var ST={d:null,busy:false,err:"",auto:false};
  try{ST.d=JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){}
  if(ST.d&&!ST.d.ok)ST.d=null;
  function usd(x){return "US$"+(Math.round(x*100)/100).toLocaleString("es-CR",{minimumFractionDigits:2,maximumFractionDigits:2})}
  function mu(x){return (+x||0)/1e6} // millonésimas de dólar → dólares
  function tc(){return ST.d&&+ST.d.tc>100?+ST.d.tc:505}
  function pl(n,a,b){return n.toLocaleString("es-CR")+" "+(n===1?a:b)}
  function tok(n){return n>=1e6?(Math.round(n/1e5)/10).toLocaleString("es-CR")+" M":n>=1e3?Math.round(n/1e3).toLocaleString("es-CR")+" mil":String(n)}
  function hace(t){var m=Math.round((Date.now()-t)/60e3);return m<1?"hace un momento":m<60?"hace "+m+" min":m<1440?"hace "+Math.round(m/60)+" h":"hace "+Math.round(m/1440)+" días"}
  var MES=["ene","feb","mar","abr","may","jun","jul","ago","set","oct","nov","dic"];
  function mesTx(ym){return MES[+ym.slice(5,7)-1]+" "+ym.slice(0,4)}
  function diaTx(d,hoy){return d===hoy?"Hoy":(+d.slice(8,10))+" "+MES[+d.slice(5,7)-1]}
  /* Igual que iaNivel()/iaVigente() del Worker */
  function nivel(s,now){
    if(!s||s.status==="suspended")return "";
    var u=s.until&&s.until.toDate?s.until.toDate().getTime():+s.until||0;if(!(u>=now))return "";
    if(s.status==="trial")return "trial";
    return TIERS[s.tier]?s.tier:s.plan==="mensual"?"arranque":"nitro";
  }
  var NIV={trial:"Prueba gratis",arranque:"Arranque",turbo:"Turbo",nitro:"Nitro"};
  function hasta(s){return s&&s.until&&s.until.toDate?s.until.toDate().getTime():s?+s.until||0:0}
  /* Los que hoy pueden usar el asistente y los que vencieron o se pausaron hace menos de 14 días (sus días siguen en la ventana) */
  function ids(){var now=Date.now();return Object.keys(BIZ).filter(function(i){var s=SUBS[i];return !!nivel(s,now)||(!!s&&hasta(s)>=now-14*864e5)})}
  function load(){
    if(ST.busy)return;ST.busy=true;ST.err="";pinta();
    var L=ids().slice(0,400);
    var u=auth.currentUser;if(!u){ST.busy=false;ST.err="La sesión se cerró. Volvé a entrar al admin.";pinta();return}
    u.getIdToken().then(function(tok){
      return fetch(C.iaUrl.replace(/\/ia$/,"/ia/admin"),{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({idToken:tok,ids:L})})
        .then(function(r){return r.json().then(function(j){return {st:r.status,j:j}},function(){return {st:r.status,j:{}}})})
    }).then(function(x){ST.busy=false;
      if(x.j&&x.j.ok){ST.d=x.j;try{localStorage.setItem(KEY,JSON.stringify(x.j))}catch(e){}}
      else ST.err=x.j&&x.j.error==="admin"?"Solo el admin puede ver esto.":x.j&&x.j.error==="sesion"?"La sesión se cerró. Volvé a entrar al admin.":(x.st===200||x.st===401)&&!(x.j&&x.j.error)?"Falta pegar el Worker nuevo en Cloudflare (todavía no conoce esta función).":"El Worker falló (error "+(x.j&&x.j.error||x.st)+"). Probá de nuevo en un rato.";
      pinta()},function(){ST.busy=false;ST.err="No se pudo hablar con el Worker. Si todavía no pegaste el Worker nuevo en Cloudflare, falta eso; si ya está, revisá la conexión y probá de nuevo.";pinta()});
  }
  function pinta(){
    var el=$("iaAdm");if(!el||el.hidden)return;
    if((typeof loaded==="function"&&!loaded())||!Object.keys(BIZ).length){pon(el,'<div class="a-skel"></div><div class="a-skel"></div>');return}
    if(!ST.d&&!ST.busy&&!ST.err&&!ST.auto){ST.auto=true;load();return}
    if(ST.d&&!ST.busy&&!ST.auto&&Date.now()-ST.d.at>FRESCO){ST.auto=true;load();return}
    var btn='<button type="button" class="a-b pri" data-i="cargar"'+(ST.busy?" disabled":"")+'>'+(ST.busy?"Leyendo…":"Actualizar")+'</button>';
    var errH=ST.err?'<p class="a-use" style="color:var(--bad)" role="alert">'+esc(ST.err)+'</p>':"";
    if(!ST.d){pon(el,'<div class="a-ok"><b>Asistente con IA</b>Cuánto gasta el asistente y lo que cobró Anthropic. Solo lee: no cambia nada.<div class="a-bt" style="justify-content:center">'+btn+'</div>'+errH+'</div>');return}
    var D=ST.d,now=Date.now(),ym=D.meses[0],hoy=D.dias[0],M=D.mes||{},cur=M[ym]||{u:0,up:0,n:0},h="";
    var gasto=mu(cur.u),tope=mu(D.tope),topeP=mu(D.topeP),pc=tope?Math.min(100,Math.round(gasto*100/tope)):0;
    var dEl=+hoy.slice(8,10),dMes=new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate(),proy=dEl?gasto/dEl*dMes:0;
    var R0=D.real&&!D.real.error?D.real:null,R=R0&&R0.mes===ym&&R0.desde<R0.hasta?R0:null; // lo de Anthropic solo manda si es el mismo mes y ya hay algún día completo (UTC)
    /* 1) Este mes */
    h+='<div class="a-money"><small>'+(R?"Anthropic cobró este mes (hasta ayer)":"Gasto del asistente este mes (estimado)")+'</small><b class="big">'+usd(R?R.usd:gasto)+'</b>'
      +'<div class="a-two"><span>≈ <b>'+crc((R?R.usd:gasto)*tc())+'</b></span><span>'+pl(cur.n||0,"llamada","llamadas")+' a Claude</span></div>'
      +(R?'<div class="a-two"><span>Estimado de Citaly (hasta hoy): '+usd(gasto)+'</span><span>Proyección del mes: ≈ '+usd(proy)+'</span></div>':'<div class="a-two"><span>Proyección del mes: ≈ <b>'+usd(proy)+'</b></span><span>'+(tope?"Tope: "+usd(tope):"")+'</span></div>')
      +'<div class="bar" style="margin-top:10px;background:rgba(255,255,255,.18)"><i style="width:'+pc+'%'+(pc>=100?";background:var(--bad)":pc>=70?";background:#f5a524":"")+'"></i></div>'
      +'<div class="a-two"><span>'+pc+' % del tope del mes ('+usd(tope)+')</span><span>Pruebas gratis: '+usd(mu(cur.up))+' de '+usd(topeP)+'</span></div></div>';
    var aviso=[];
    if(pc>=100)aviso.push("Se llegó al tope del mes: el asistente está en pausa para todos hasta el día 1 (la ayuda para usar la app sigue funcionando). Si es uso normal, subí IA_MES_USD en las variables del Worker.");
    else if(pc>=70)aviso.push("Ya se gastó el "+pc+" % del tope del mes. Si sigue así, el asistente se pausa antes de fin de mes (IA_MES_USD).");
    else if(proy>tope&&tope)aviso.push("A este ritmo el mes cerraría en ≈ "+usd(proy)+", más que el tope ("+usd(tope)+"): el asistente se pausaría antes del día 1.");
    if(topeP&&mu(cur.up)>=topeP)aviso.push("Las pruebas gratis ya llegaron a su parte del tope: a ellas el asistente les dice que está en pausa (los planes pagos siguen).");
    if(R0&&!R)aviso.push("Lo que cobró Anthropic este mes todavía no sale (cuenta días completos en hora UTC): por ahora arriba va el estimado.");
    if(R&&R.parcial)aviso.push("Lo de Anthropic vino incompleto (demasiadas páginas): puede ser más.");
    if(D.real&&D.real.error)aviso.push("No se pudo leer lo que cobró Anthropic: "+D.real.error+". Revisá que la llave ANTHROPIC_ADMIN_KEY de Cloudflare sea la de la organización «Citaly».");
    if(ids().length>400)aviso.push("Hay más de 400 negocios con plan o prueba vigente: «Últimos 14 días» y «Por negocio» solo cuentan los primeros 400 (el gasto del mes, arriba, sí cuenta todo).");
    if(aviso.length)h+='<div class="a-warnbox">'+aviso.map(esc).join("<br>")+'</div>';
    /* 2) Últimos 14 días (pedidos de todos los negocios; si hay llave, lo que cobró Anthropic ese día) */
    var N=D.neg||{},dia={};
    Object.keys(N).forEach(function(b){Object.keys(N[b]).forEach(function(d){var x=N[b][d],o=dia[d]=dia[d]||{n:0,a:0,t:0};o.n+=x.n;o.a+=x.a;o.t+=x.ti+x.to})});
    var dd=D.dias.slice(0,14),mx=Math.max.apply(null,dd.map(function(d){return dia[d]?dia[d].n+dia[d].a:0}).concat([1]));
    h+='<div class="a-card"><p class="a-t">Últimos 14 días</p><div class="bars">'+dd.map(function(d){var o=dia[d]||{n:0,a:0,t:0},all=o.n+o.a,rd=R&&R.dias?R.dias[d]:null;
        return '<div class="br p-br"><span>'+esc(diaTx(d,hoy))+(all?'<small class="mute" style="display:block">'+o.n+' ped. · '+o.a+' ayuda</small>':"")+'</span><div class="bar"><i style="width:'+Math.round(all*100/mx)+'%"></i></div><b style="text-align:right">'+all+(rd!=null&&rd>0?'<small class="mute" style="display:block;font-weight:600">'+usd(rd)+'</small>':"")+'</b></div>'}).join("")
      +'</div><p class="a-use">Cada barra: pedidos al asistente (ped.) + preguntas de ayuda para usar la app, de los negocios con plan o prueba vigente o que vencieron hace menos de 14 días.'+(R?" Debajo del número, lo que cobró Anthropic ese día (día en hora UTC).":"")+'</p></div>';
    /* 3) Por mes */
    h+='<div class="a-card"><p class="a-t">Por mes</p>'+D.meses.map(function(m,ix){var x=M[m];if(!x&&ix)return "";x=x||{u:0,up:0,n:0};
        return '<div class="a-ln"><b>'+esc(mesTx(m))+(ix?"":" (va)")+'</b><span>'+usd(mu(x.u))+' · '+pl(x.n||0,"llamada","llamadas")+(x.up?' · pruebas '+usd(mu(x.up)):"")+'</span></div>'}).join("")
      +'<p class="a-use">Estimado de Citaly con los precios de cada modelo. Lo real está en la consola de Claude → Uso y costos.</p></div>';
    /* 4) Por negocio: pedidos de hoy contra su cupo, 14 días y costo aproximado de este mes (en proporción a sus tokens) */
    var PR=D.precio&&D.precio.length===2?D.precio:null,rows=Object.keys(N).map(function(b){var x=N[b],t14=0,p14=0,tM=0,ho=x[hoy]||{n:0,a:0};
        Object.keys(x).forEach(function(d){var o=x[d];t14+=o.ti+o.to;p14+=o.n+o.a;if(PR)tM+=(o.ti*PR[0]+o.to*PR[1])/1e6});
        var nv=nivel(SUBS[b],now);return {i:b,n:(BIZ[b]||{}).name||b,nv:nv,hoy:ho.n,cupo:(D.lim||{})[nv]||0,p14:p14,t14:t14,tM:tM}})
      .filter(function(r){return r.p14>0}).sort(function(a,z){return z.t14-a.t14||(a.n>z.n?1:-1)});
    var ini=dd[dd.length-1];
    h+='<div class="a-hd"><h2>Por negocio (14 días)</h2><span>'+rows.length+'</span></div>';
    h+=rows.length?'<div class="a-card"><div class="bars">'+rows.slice(0,60).map(function(r){var p=r.cupo?Math.min(100,Math.round(r.hoy*100/r.cupo)):0,col=r.cupo&&r.hoy>=r.cupo?";background:var(--bad)":"";
        return '<div class="br p-br"><span style="min-width:0;overflow-wrap:anywhere"><a href="#negocio/'+esc(r.i)+'">'+esc(r.n)+'</a><small class="mute" style="display:block">'+esc(NIV[r.nv]||"Sin plan vigente")+' · '+pl(r.p14,"pedido","pedidos")+' · '+tok(r.t14)+' tokens'+(PR&&r.tM?' · ≈ '+usd(r.tM)+' en 14 días':"")+'</small></span><div class="bar"><i style="width:'+p+'%'+col+'"></i></div><b style="text-align:right">'+r.hoy+(r.cupo?" / "+r.cupo:"")+'</b></div>'}).join("")
      +'</div><p class="a-use">El número de la derecha: pedidos de hoy contra los que le tocan al día ('+(rows.some(function(r){return r.cupo&&r.hoy>=r.cupo})?"en rojo, ya se le acabaron por hoy; ":"")+'prueba '+(D.lim||{}).trial+', Arranque '+(D.lim||{}).arranque+', Turbo '+(D.lim||{}).turbo+', Nitro '+(D.lim||{}).nitro+'). El costo por negocio es aproximado (desde el '+esc(diaTx(ini,""))+'): sus tokens por el precio del modelo del asistente.</p></div>'
      :'<div class="a-ok">Ningún negocio ha usado el asistente en los últimos 14 días.</div>';
    /* 5) Cómo se calcula */
    h+='<div class="a-card"><p class="a-t">Cómo se calcula</p><p class="p-tx">El <b>estimado</b> lo lleva el Worker en cada llamada a Claude, con los tokens que devuelve Claude y el precio de cada modelo. El tope del mes es <b>'+usd(tope)+'</b> (variable IA_MES_USD; las pruebas gratis pueden usar hasta '+usd(topeP)+'). Al 70 % te llega un correo; al 100 % el asistente se pausa hasta el día 1.</p>'
      +'<p class="p-tx">'+(R?'Lo de «Anthropic cobró» sale de la facturación real de la organización «Citaly» (días completos en hora UTC, hasta ayer; hoy todavía no sale). Es de toda la organización: también entra «Llenar con los mensajes del cliente» del admin, que no suma en el estimado.':D.llave?'No se pudo leer lo que cobró Anthropic (ver el aviso de arriba).':'Para ver lo que cobró Anthropic de verdad, falta la llave de administrador ANTHROPIC_ADMIN_KEY en las variables del Worker.')+'</p>'
      +'<div class="a-bt">'+btn+'</div><p class="a-use">'+(ST.busy?"Leyendo…":"Actualizado "+hace(D.at))+'</p>'+errH+'</div>';
    pon(el,h);
  }
  function pon(el,h){if(el.__h===h&&el.firstChild)return;el.__h=h;el.innerHTML=h}
  document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#iaAdm [data-i]");if(!b)return;if(b.dataset.i==="cargar")load()});
  return {pinta:pinta,load:load,nivel:nivel};
})();
var _renderIa=render;render=function(){_renderIa();try{IAD.pinta()}catch(e){console.error(e)}};
