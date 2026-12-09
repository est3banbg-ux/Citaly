/* Plata → WhatsApp (9 dic 2026, pedido de Esteban): los mensajes automáticos de WhatsApp que salieron y cuánta plata cuestan.
   SOLO LEE: le pide al Worker (POST /wa/admin) las cuentas de wa/, los últimos envíos y, si el token de Meta tiene permiso, lo que Meta cobró.
   Nunca escribe en Firestore. Guarda la última respuesta en localStorage["cz_adm_wa"] y la tarifa en localStorage["cz_adm_wa_tarifa"].
   Cupo por plan = waPlan() del Worker: prueba 20 en total; Arranque 30, Turbo 90 y Nitro 150 al mes; el extra suma 150.
   Cuentas del Worker que se usan: {negocio}_{AAAA-MM} (mensajes del plan, incluye muestras), {negocio}_prueba, _dia_{día} (confirmaciones +
   recordatorios de todos los planes), _diac_{día} (confirmaciones), _mdia_{día} (muestras), _resp_{AAAA-MM} (respuestas de texto; Meta regala 1.000 al mes). */
var WAD=(function(){
  var KEY="cz_adm_wa",KT="cz_adm_wa_tarifa",FRESCO=10*60e3,GRATIS=1000,BASE={arranque:30,turbo:90,nitro:150};
  var TARIFA0=0.013; // US$ por plantilla de utilidad entregada en Costa Rica («Resto de Latinoamérica», tarifa de Meta desde el 1 oct 2026)
  var ST={d:null,busy:false,err:"",auto:false};
  try{ST.d=JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){}
  if(ST.d&&!ST.d.ok)ST.d=null;
  function tarifa(){var t=0;try{t=+localStorage.getItem(KT)}catch(e){}return t>0&&t<1?t:TARIFA0}
  function usd(x){return "US$"+(Math.round(x*100)/100).toLocaleString("es-CR",{minimumFractionDigits:2,maximumFractionDigits:2})}
  function col(x,tc){return crc(x*tc)}
  /* Lo que cobró Meta va en la moneda de la cuenta de WhatsApp Business (Meta la manda en «cur»; sin dato = dólares, como hasta ahora) */
  function mcur(){var c=ST.d&&ST.d.meta&&ST.d.meta.cur;return c||"USD"}
  function mon(x){var c=mcur();return c==="USD"?usd(x):c==="CRC"?crc(x):esc(c)+" "+(Math.round(x*100)/100).toLocaleString("es-CR",{minimumFractionDigits:2,maximumFractionDigits:2})}
  function monCol(x,tc){var c=mcur();return c==="USD"?col(x,tc):c==="CRC"?crc(x):""}
  function num(k){return (ST.d&&ST.d.n&&+ST.d.n[k])||0}
  function pl(n,a,b){return n+" "+(n===1?a:b)}
  function det(c,r,m,corto){return corto?c+" conf. · "+r+" rec. · "+pl(m,"muestra","muestras"):pl(c,"confirmación","confirmaciones")+" · "+pl(r,"recordatorio","recordatorios")+" · "+pl(m,"muestra","muestras")}
  function hace(t){var m=Math.round((Date.now()-t)/60e3);return m<1?"hace un momento":m<60?"hace "+m+" min":m<1440?"hace "+Math.round(m/60)+" h":"hace "+Math.round(m/1440)+" días"}
  var MES=["ene","feb","mar","abr","may","jun","jul","ago","set","oct","nov","dic"];
  function mesTx(ym){return MES[+ym.slice(5,7)-1]+" "+ym.slice(0,4)}
  function diaTx(d,hoy){return d===hoy?"Hoy":(+d.slice(8,10))+" "+MES[+d.slice(5,7)-1]}
  function hora(t){var d=new Date(t),h=d.getHours(),m=d.getMinutes();return (h%12||12)+":"+(m<10?"0":"")+m+(h<12?" a. m.":" p. m.")}
  var TIPO={conf:"Confirmación al reservar",rem:"Recordatorio del día antes",pre:"Recordatorio del mismo día",muestra:"Muestra que se mandó el dueño"};
  /* Igual que waPlan() del Worker */
  function plan(s,now){
    if(!s||s.demo===true||s.status==="suspended")return {k:"",max:0};
    var u=s.until&&s.until.toDate?s.until.toDate().getTime():+s.until||0;if(!(u>now))return {k:"",max:0};
    if(s.status==="trial")return {k:"prueba",max:20};
    var t=BASE[s.tier]?s.tier:s.plan==="mensual"?"arranque":"nitro";
    return s.waauto===true?{k:"extra",t:t,max:BASE[t]+150}:{k:t,t:t,max:BASE[t]};
  }
  function planTx(p){return p.k==="prueba"?"Prueba gratis":p.k==="extra"?(C.plans[p.t]?C.plans[p.t].n:"")+" + extra":p.k&&C.plans[p.k]?C.plans[p.k].n:"Sin plan activo"}
  /* Solo los negocios que pueden tener mensajes (encendieron los recordatorios alguna vez o abrieron la hoja: waAuto / waLive). Cada cuenta pedida
     es una lectura de Firestore aunque no exista, así que pedir todos los negocios gastaría de más (revisión de Opus, 9 dic). */
  function idsWa(){return Object.keys(BIZ).filter(function(i){var b=BIZ[i]||{};return !!b.waAuto||b.waLive!==undefined})}
  function load(){
    if(ST.busy)return;ST.busy=true;ST.err="";pinta();
    var ids=idsWa().slice(0,600);
    var u=auth.currentUser;if(!u){ST.busy=false;ST.err="La sesión se cerró. Volvé a entrar al admin.";pinta();return}
    u.getIdToken().then(function(tok){
      return fetch(C.iaUrl.replace(/\/ia$/,"/wa/admin"),{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({idToken:tok,ids:ids})})
        .then(function(r){return r.json().then(function(j){return {st:r.status,j:j}},function(){return {st:r.status,j:{}}})})
    }).then(function(x){ST.busy=false;
      if(x.j&&x.j.ok){ST.d=x.j;try{localStorage.setItem(KEY,JSON.stringify(x.j))}catch(e){}}
      else ST.err=x.j&&x.j.error==="admin"?"Solo el admin puede ver esto.":x.st===401&&!(x.j&&x.j.error)?"Falta pegar el Worker nuevo en Cloudflare (todavía no conoce esta función).":"El Worker falló (error "+(x.j&&x.j.error||x.st)+"). Probá de nuevo en un rato.";
      pinta()},function(){ST.busy=false;ST.err="No se pudo hablar con el Worker. Si todavía no pegaste el Worker nuevo en Cloudflare, falta eso; si ya está, revisá la conexión y probá de nuevo.";pinta()});
  }
  /* Lo que cobró Meta, por mes (los puntos de pricing_analytics traen start y end en segundos). El mes sale del punto medio de cada dato:
     así da igual a qué hora corte Meta los meses (medianoche UTC o de Costa Rica). */
  function metaMes(){var o={},M=ST.d&&ST.d.meta;if(!M||!M.p)return null;
    M.p.forEach(function(p){var d=new Date(((+p.s||0)+(+p.e||+p.s||0))/2*1e3-6*3600e3),k=d.getUTCFullYear()+"-"+("0"+(d.getUTCMonth()+1)).slice(-2);o[k]=o[k]||{cost:0,vol:0};o[k].cost+=+p.cost||0;o[k].vol+=+p.vol||0});return o}
  function pinta(){
    var el=$("waAdm");if(!el||el.hidden)return;
    if((typeof loaded==="function"&&!loaded())||!Object.keys(BIZ).length){pon(el,'<div class="a-skel"></div><div class="a-skel"></div>');return} // sin la lista de negocios no se pide nada: el Worker necesita saber de quiénes leer
    if(!ST.d&&!ST.busy&&!ST.err&&!ST.auto){ST.auto=true;load();return}
    if(ST.d&&!ST.busy&&!ST.auto&&Date.now()-ST.d.at>FRESCO){ST.auto=true;load();return}
    var btn='<button type="button" class="a-b pri" data-w="cargar"'+(ST.busy?" disabled":"")+'>'+(ST.busy?"Leyendo…":"Actualizar")+'</button>';
    var errH=ST.err?'<p class="a-use" style="color:var(--bad)" role="alert">'+esc(ST.err)+'</p>':"";
    if(!ST.d){pon(el,'<div class="a-ok"><b>Mensajes automáticos de WhatsApp</b>Cuántos mensajes salieron y cuánta plata cuestan. Solo lee: no cambia nada.<div class="a-bt" style="justify-content:center">'+btn+'</div>'+errH+'</div>');return}
    var D=ST.d,now=Date.now(),tc=+D.tc||505,t=tarifa(),ym=D.meses[0],hoy=D.dias[0],h="";
    var mesDias=D.dias.filter(function(d){return d.slice(0,7)===ym});
    var envM=mesDias.reduce(function(a,d){return a+num("_dia_"+d)+num("_mdia_"+d)},0),envH=num("_dia_"+hoy)+num("_mdia_"+hoy);
    var resp=num("_resp_"+ym),respP=Math.max(0,resp-GRATIS),estM=(envM+respP)*t,MM=metaMes(),real=MM&&MM[ym];
    /* 1) Este mes */
    h+='<div class="a-money"><small>'+(real?"Meta te cobró este mes":"Plata gastada este mes (estimado)")+'</small><b class="big">'+(real?mon(real.cost):usd(estM))+'</b>'
      +'<div class="a-two"><span>'+(real?(monCol(real.cost,tc)&&mcur()!=="CRC"?'≈ <b>'+monCol(real.cost,tc)+'</b>':""):'≈ <b>'+col(estM,tc)+'</b>')+'</span><span>Mensajes este mes: <b>'+envM.toLocaleString("es-CR")+'</b> · hoy: <b>'+envH+'</b></span></div>'
      +(real?'<div class="a-two"><span>Estimado de Citaly: '+usd(estM)+'</span><span>Meta contó <b>'+real.vol.toLocaleString("es-CR")+'</b> mensajes</span></div>':"")
      +'<div class="a-two"><span>Respuestas de texto: <b>'+resp+'</b> de '+GRATIS+' gratis</span><span>'+(respP?'<b>'+respP+'</b> ya se cobran':"ninguna se cobra todavía")+'</span></div></div>';
    var aviso=[];if(D.live===false)aviso.push("WhatsApp no está conectado en el Worker: no sale ningún mensaje automático.");
    if(D.solo)aviso.push("Salida por etapas (WA_SOLO): solo "+D.solo+(D.solo===1?" negocio manda":" negocios mandan")+" mensajes por ahora.");
    if(idsWa().length>600)aviso.push("Hay más de 600 negocios con WhatsApp: «Por negocio», «Últimos envíos» y los meses anteriores de «Por mes» solo cuentan los primeros 600 (lo de este mes, arriba, sí cuenta todo).");
    if(aviso.length)h+='<div class="a-warnbox">'+aviso.map(esc).join("<br>")+'</div>';
    /* 2) Últimos días */
    var dd=D.dias.slice(0,14),mx=Math.max.apply(null,dd.map(function(d){return num("_dia_"+d)+num("_mdia_"+d)}).concat([1]));
    h+='<div class="a-card"><p class="a-t">Últimos 14 días</p><div class="bars">'+dd.map(function(d){var c=num("_diac_"+d),tot=num("_dia_"+d),mu=num("_mdia_"+d),all=tot+mu;
        return '<div class="br p-br"><span>'+esc(diaTx(d,hoy))+(all?'<small class="mute" style="display:block">'+det(c,Math.max(0,tot-c),mu,true)+'</small>':"")+'</span><div class="bar"><i style="width:'+Math.round(all*100/mx)+'%"></i></div><b style="text-align:right">'+all+'</b></div>'}).join("")
      +'</div><p class="a-use">Cada barra: confirmaciones (conf.) + recordatorios del día antes y del mismo día (rec.) + muestras.</p>'
      +'<div class="a-ln"><b>Hoy</b><span>'+det(num("_diac_"+hoy),Math.max(0,num("_dia_"+hoy)-num("_diac_"+hoy)),num("_mdia_"+hoy))+'</span></div></div>';
    /* 3) Por mes */
    var ids=idsWa(),pr=ids.reduce(function(a,i){return a+num(i+"_prueba")},0);
    h+='<div class="a-card"><p class="a-t">Por mes</p>'+D.meses.map(function(m,ix){
        var pag=ids.reduce(function(a,i){return a+num(i+"_"+m)},0),r=num("_resp_"+m),rp=Math.max(0,r-GRATIS),me=MM&&MM[m],cur=ix===0;
        if(ix>2&&!pag&&!r&&!me)return "";
        var cant=cur?envM.toLocaleString("es-CR")+" mensajes":pag.toLocaleString("es-CR")+" de planes pagos";
        return '<div class="a-ln"><b>'+esc(mesTx(m))+(cur?" (va)":"")+'</b><span>'+cant+' · '+pl(r,"respuesta","respuestas")+(rp?" ("+rp+" cobradas)":"")+' · '+(me?'Meta: <b>'+mon(me.cost)+'</b>':'aprox. '+usd(((cur?envM:pag)+rp)*t))+'</span></div>'}).join("")
      +'<p class="a-use">El mes en curso cuenta todos los mensajes (también los de las pruebas gratis), igual que arriba. Los meses anteriores solo cuentan los de planes pagos: las pruebas gratis llevan <b>'+pr+'</b> en total.</p></div>';
    /* 4) Por negocio este mes */
    var rows=ids.map(function(i){var p=plan(SUBS[i],now),u=p.k==="prueba"?num(i+"_prueba"):num(i+"_"+ym),b=BIZ[i]||{};return {i:i,n:b.name||i,p:p,u:u,on:!!(b.waAuto&&b.waAuto.on===true)}})
      .filter(function(r){return r.u>0||(r.on&&r.p.max)}).sort(function(a,z){return z.u-a.u||(a.n>z.n?1:-1)});
    h+='<div class="a-hd"><h2>Por negocio este mes</h2><span>'+rows.length+'</span></div>';
    h+=rows.length?'<div class="a-card"><div class="bars">'+rows.slice(0,60).map(function(r){var pc=r.p.max?Math.min(100,Math.round(r.u*100/r.p.max)):100,col=!r.p.max?";background:var(--humo)":pc>=100?";background:var(--bad)":"";
        return '<div class="br p-br"><span style="min-width:0;overflow-wrap:anywhere"><a href="#negocio/'+esc(r.i)+'">'+esc(r.n)+'</a><small class="mute" style="display:block">'+esc(planTx(r.p))+(r.on?"":" · apagado")+'</small></span><div class="bar"><i style="width:'+pc+'%'+col+'"></i></div><b style="text-align:right">'+r.u+(r.p.max?" / "+r.p.max:"")+'</b></div>'}).join("")
      +'</div><p class="a-use">'+(rows.some(function(r){return r.p.max&&r.u>=r.p.max})?"En rojo: ya se le acabaron los mensajes del mes. ":"")+'Prueba gratis: 20 en total. Arranque 30, Turbo 90 y Nitro 150 al mes; el extra suma 150.</p></div>'
      :'<div class="a-ok">Ningún negocio ha mandado mensajes este mes ni tiene los recordatorios encendidos.</div>';
    /* 5) Últimos envíos */
    var U=(D.ult||[]).slice(0,30);
    h+='<div class="a-hd"><h2>Últimos envíos</h2><span>'+U.length+'</span></div>';
    h+=U.length?'<div class="a-card">'+U.map(function(x){var b=BIZ[x.bid]||{};return '<div class="a-ln"><b>'+esc(diaTx(new Date(x.at-6*3600e3).toISOString().slice(0,10),hoy))+' · '+esc(hora(x.at))+'</b><span>'+esc(b.name||x.bid)+' · '+esc(TIPO[x.k]||x.k)+'</span></div>'}).join("")+'<p class="a-use">Sin números de clientes. Para ver más de un negocio, abrí su ficha.</p></div>'
      :'<div class="a-ok">No ha salido ningún mensaje automático en los últimos 3 días.</div>';
    /* 6) Cómo se calcula */
    var me=D.meta;
    h+='<div class="a-card"><p class="a-t">Cómo se calcula</p><p class="p-tx">Meta cobra por cada mensaje entregado. El estimado es <b>como mucho</b> (cuenta también los que Meta no logró entregar) y usa <b>US$'+t.toFixed(3)+'</b> por mensaje (≈ '+crc(t*tc)+'), la tarifa de utilidad de Meta para Costa Rica y el resto de Centroamérica. Las primeras '+GRATIS+' respuestas de texto del mes son gratis.</p>'
      +'<p class="p-tx">'+(me&&me.p?'Lo que dice «Meta» sale de la facturación de Meta, en '+(mcur()==="USD"?"dólares":mcur()==="CRC"?"colones":esc(mcur()))+', la moneda de la cuenta de WhatsApp Business (puede tardar unas horas en aparecer).':me&&me.error?'No se pudo leer lo que cobró Meta: '+esc(me.error)+'. Para verlo, el token de WhatsApp del Worker necesita el permiso <b>whatsapp_business_management</b>. Mientras tanto, lo real está en Meta → Administrador de WhatsApp → Estadísticas.':'Lo real está en Meta → Administrador de WhatsApp → Estadísticas.')+'</p>'
      +'<div class="a-row" style="gap:8px;align-items:center"><label for="waTar">Tarifa por mensaje (US$)</label><input id="waTar" type="number" step="0.001" min="0.001" max="0.5" value="'+t+'" style="width:110px"></div>'
      +'<div class="a-bt">'+btn+'</div><p class="a-use">'+(ST.busy?"Leyendo…":"Actualizado "+hace(D.at))+'</p>'+errH+'</div>';
    pon(el,h);
  }
  function pon(el,h){if(el.__h===h&&el.firstChild)return;el.__h=h;el.innerHTML=h}
  document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#waAdm [data-w]");if(!b)return;if(b.dataset.w==="cargar")load()});
  document.addEventListener("change",function(e){if(e.target&&e.target.id==="waTar"){var v=+e.target.value;if(v>0&&v<1){try{localStorage.setItem(KT,String(v))}catch(x){}}pinta()}});
  return {pinta:pinta,load:load,plan:plan};
})();
var _renderWa=render;render=function(){_renderWa();try{WAD.pinta()}catch(e){console.error(e)}};
