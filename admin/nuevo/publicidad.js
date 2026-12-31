/* Plata → Publicidad. La atribución es del negocio, no de la pasarela de pago.
   El filtro se aplica al alta. Un pago posterior al cierre de la pauta sí cuenta.
   Solo se lee Firestore al abrir esta vista. PAYS está limitado a los últimos 200. */
var Publicidad=(function(){
  "use strict";
  var DIA=86400000, PA=5*3600000, INICIO="2026-12-31";
  var medios=["pa-esteban","pa-codex","pa-organico"], nombres=["Esteban","Codex","Orgánico","Sin atribuir"];
  var planes=["Arranque","Turbo","Nitro"], metas=[10,10,5];
  var el=$("publicidad"), desde=INICIO, hasta="", lectura, token=0, pagos, disponible=false, cache=false, error=false;
  var gastos=["","",""], clave=function(){return "cz_adm_pauta_"+desde+"_"+hasta};
  function ms(x){return x&&x.toMillis?x.toMillis():Number(x)||0}
  function inicio(d){return Date.parse(d+"T00:00:00-05:00")}
  function dia(t){var d=new Date(t-PA);return d.getUTCDate()+" "+MN[d.getUTCMonth()]+" "+d.getUTCFullYear()}
  function importe(x,mon){return (mon==="USD"?"US$":mon==="CRC"?"₡":mon+" ")+x.toLocaleString("es-CR",{minimumFractionDigits:2,maximumFractionDigits:3})}
  function ingreso(g){return Object.keys(g.sumas).sort().map(function(m){return importe(g.sumas[m],m)}).join(" + ")||"—"}
  function grupo(){return {altas:0,pruebas:0,ventas:[],sumas:{},porPlan:[0,0,0,0]}}
  function plan(p){
    var t=String(p.tier||p.what||"").toLowerCase();
    for(var i=0;i<planes.length;i++)if(t.indexOf(planes[i].toLowerCase())!==-1)return i;
    return 3; // No inferir el plan original a partir del plan actual ni del monto.
  }
  function principal(p){
    if(p.src!=="polar")return +p.amt;
    // amt es una conversión aproximada. Los cobros anteriores al nuevo webhook guardan usd.
    return Number(p.charged!=null?p.charged:p.usd);
  }
  function modelo(){
    var gs=[grupo(),grupo(),grupo(),grupo()], primer=Object.create(null), sueltos=0;
    var ini=inicio(desde), fin=hasta?inicio(hasta)+DIA:Infinity, ahora=Date.now();
    // Conservar el primer pago incluso si se reembolsó o fue manual o anual.
    // Una renovación posterior no puede convertirse en la primera venta del video.
    pagos.forEach(function(p){
      if((p.type!=="mes"&&p.type!=="anual")||ms(p.at)>ahora||!(principal(p)>0))return;
      if(!p.biz){if(p.src==="polar")sueltos++;return}
      var anterior=primer[p.biz];
      if(!anterior||ms(p.at)<ms(anterior.at))primer[p.biz]=p;
    });
    Object.keys(BIZ).forEach(function(id){
      var b=BIZ[id], s=SUBS[id]||{}, src=medios.indexOf(b.src), alta=ms(b.created);
      if(!alta||alta<ini||alta>=fin||alta>ahora||s.demo||b.demo)return;
      if(src<0){if(b.country!=="PA"||!b.self)return;src=3}
      var g=gs[src],p=primer[id];
      g.altas++;
      if(!p&&s.status==="trial"&&ms(s.until)>ahora)g.pruebas++;
      if(!p||p.src!=="polar"||p.type!=="mes"||ms(p.at)<alta||p.firstSubscription===false)return;
      if((p.billingReason&&p.billingReason!=="subscription_create")||/cambio de plan|renovaci[oó]n/i.test(p.what||""))return;
      var mon=String(p.currency||(p.charged==null?"USD":"")).toUpperCase(), monto=principal(p)-Math.max(0,Number(p.refunded||0));
      if(!/^[A-Z]{3}$/.test(mon)||!isFinite(monto)||monto<=0)return;
      var k=plan(p);
      g.porPlan[k]++;
      g.sumas[mon]=(g.sumas[mon]||0)+monto;
      g.ventas.push({id:id,negocio:b.name||"Negocio",fecha:ms(p.at),mon:mon,monto:monto,plan:planes[k]||"Sin identificar",meta:p.metaStatus});
    });
    return {gs:gs,sueltos:sueltos};
  }

  function fila(n,v){return '<div class="pa-fila"><span>'+n+'</span><b>'+v+'</b></div>'}
  function porcentaje(g){return g.altas?(100*g.ventas.length/g.altas).toLocaleString("es-CR",{maximumFractionDigits:1})+" %":"—"}
  function retorno(g,costo){
    if(!costo||Object.keys(g.sumas).some(function(k){return k!=="CRC"&&k!=="USD"}))return "—";
    var tipo=Number(gastos[2]);
    if(g.sumas.USD&&!tipo)return "Falta el cambio";
    var valor=(g.sumas.CRC||0)+(g.sumas.USD||0)*tipo;
    return (valor/costo).toLocaleString("es-CR",{minimumFractionDigits:2,maximumFractionDigits:2})+"×";
  }
  function tarjeta(g,i){
    var costo=Number(gastos[i]),n=g.ventas.length;
    return '<article class="a-card pa-v" id="'+medios[i]+'"><h3>'+nombres[i]+'</h3><strong>'+n+'</strong> <span>'+(n===1?"venta":"ventas")+'</span>'
      +fila("Registros",g.altas)+fila("Aún en prueba",g.pruebas)+fila("Conversión",porcentaje(g))
      +'<div class="pa-div">'+planes.map(function(p,k){return fila(p,g.porPlan[k])}).join("")+(g.porPlan[3]?fila("Sin identificar",g.porPlan[3]):"")+'</div>'
      +'<div class="pa-div">'+fila("Ingresos",ingreso(g))+fila("Costo por venta",costo&&n?crc(costo/n):"—")+fila("Retorno (ROAS)",retorno(g,costo))+'</div>'
      +'<button type="button" class="a-b" data-enlace="'+i+'">Copiar enlace</button><small>'+medios[i]+'</small></article>';
  }
  function objetivo(gs){
    var a=gs[0],b=gs[1],n=a.ventas.length+b.ventas.length;
    return '<section class="pa-meta"><div class="pa-fila"><h2>Meta conjunta</h2><b>'+n+' / 25 ventas</b></div><div class="pa-metas">'+planes.map(function(p,k){
      var v=a.porPlan[k]+b.porPlan[k];
      return '<div>'+p+'<b>'+v+' de '+metas[k]+'</b><progress value="'+Math.min(v,metas[k])+'" max="'+metas[k]+'" aria-label="'+p+'"></progress></div>';
    }).join("")+'</div></section>';
  }
  function estado(m){
    var estados={sent:"Enviado",browser:"Solo píxel",pending:"Pendiente",disabled:"Desactivado",unmatched:"Sin vincular",skipped:"Omitido",failed:"Error"};
    return Object.prototype.hasOwnProperty.call(estados,m)?estados[m]:"Sin dato";
  }
  function detalle(gs){
    var lista=[], enviadas=0;
    gs.forEach(function(g,i){g.ventas.forEach(function(p){lista.push({p:p,i:i});if(p.meta==="sent")enviadas++})});
    if(!lista.length)return "";
    lista.sort(function(a,b){return b.p.fecha-a.p.fecha});
    return '<details class="a-card" id="pa-ventas"><summary>Ver primeros cobros ('+lista.length+')</summary>'
      +'<p class="a-use">Envíos a Meta confirmados por el servidor · '+enviadas+' de '+lista.length+'. El marcador usa los cobros de Polar, aunque el evento falte.</p>'
      +(lista.some(function(f){return f.p.meta==="browser"})?'<p class="a-use">«Solo píxel» depende del navegador del cliente. El servidor no puede comprobar si Meta recibió el evento.</p>':"")
      +lista.map(function(f){var p=f.p;return '<div class="pa-fila pa-div"><div><a href="#negocio/'+esc(encodeURIComponent(p.id))+'">'+esc(p.negocio)+'</a><small>'+nombres[f.i]+' · '+dia(p.fecha)+'</small></div><div><b>'+importe(p.monto,p.mon)+'</b><small>'+p.plan+' · Meta · '+estado(p.meta)+'</small></div></div>'}).join("")+'</details>';
  }
  function dibujar(){
    var out=$("pa-resultado");
    if(!out)return;
    if(error){out.innerHTML='<p class="a-warnbox" role="alert">No se pudo consultar Polar en Citaly. Revisá la conexión y tu sesión de administrador.</p><button type="button" class="a-b" id="pa-reintentar">Reintentar</button>';return}
    if(!disponible||!pagos){out.textContent="Consultando registros y pagos…";return}
    var m=modelo(),g=m.gs, abierto=$("pa-ventas")&&$("pa-ventas").open;
    var html=(cache?'<p class="a-warnbox">Datos guardados en este dispositivo. Comprobá la conexión para confirmar el resultado.</p><button type="button" class="a-b" id="pa-reintentar">Actualizar</button>':"")
      +objetivo(g)+'<div class="pa-par">'+tarjeta(g[0],0)+tarjeta(g[1],1)+'</div>'
      +'<section class="a-card"><h2>Fuera de la competencia</h2>'
      +[2,3].map(function(i){var s=g[i];return fila(nombres[i]+'<small>'+s.altas+(s.altas===1?' registro':' registros')+'</small>',s.ventas.length+(s.ventas.length===1?' venta':' ventas')+'<small>'+ingreso(s)+'</small>')}).join("")
      +'<p class="a-use">Orgánico usa pa-organico. Sin atribuir agrupa otros registros de Panamá sin un enlace de la competencia.</p>'
      +(m.sueltos?'<p class="a-use"><a href="#plata/cobros">Revisar cobros de Polar sin cuenta ('+m.sueltos+')</a> desde el inicio del filtro, de cualquier país.</p>':"")+'</section>'+detalle(g);
    if(out.__previo===html&&out.querySelector(".pa-meta"))return;
    out.__previo=html;out.innerHTML=html;
    if(abierto&&$("pa-ventas"))$("pa-ventas").open=true;
  }

  function limpiar(){
    token++;
    if(lectura)lectura();
    lectura=null;pagos=null;error=false;
  }
  function escuchar(){
    limpiar();dibujar();
    var turno=token;
    // Todo cobro atribuible es posterior al alta. Sin tope ni corte al terminar la pauta.
    lectura=db.collection("payments").where("at",">=",inicio(desde)).onSnapshot(function(s){
      if(turno!==token)return;
      pagos=s.docs.map(function(d){return d.data()});
      cache=!!(s.metadata&&s.metadata.fromCache);
      dibujar();
    },function(){if(turno===token){error=true;dibujar()}});
  }
  function recuperar(){
    var guardado;
    try{guardado=JSON.parse(localStorage.getItem(clave()))}catch(e){}
    gastos=gastos.map(function(_,i){
      var v=Array.isArray(guardado)?Number(guardado[i]):0;
      return $("pa-c"+i).value=v>0&&isFinite(v)?String(v):"";
    });
  }
  function montar(){
    el.innerHTML='<form id="pa-fechas" class="a-card"><h2>Marcador de suscripciones</h2><div class="pa-filtros">'
      +'<label>Registro desde<input type="date" required id="pa-desde" value="'+desde+'"></label><label>Hasta<input type="date" id="pa-hasta" value="'+hasta+'"></label><button class="a-b" type="submit">Aplicar</button></div>'
      +'<p class="a-use">Fechas de Panamá. Dejá el final vacío para incluir las altas hasta hoy. Los primeros cobros se suman aunque lleguen después de la campaña.</p></form>'
      +'<div id="pa-resultado"></div>'
      +'<details class="a-card"><summary>Gasto en Meta y retorno</summary><p class="a-use">Ingresá el gasto real de cada video para las fechas elegidas. Estos datos quedan solo en este navegador.</p>'
      +'<div class="pa-filtros">'+["Esteban (₡)","Codex (₡)","₡ por US$1"].map(function(l,i){return '<label>'+l+'<input id="pa-c'+i+'" type="number" min="0" step="any" placeholder="—" inputmode="decimal"></label>'}).join("")+'</div>'
      +'<p class="a-use" id="pa-aviso" role="status"></p><p class="a-use">El ROAS divide los primeros cobros entre el gasto. Usá el tipo de cambio real para convertir dólares a colones. Otras monedas se muestran por separado.</p></details>'
      +'<details class="a-card"><summary>Cómo se cuenta una venta</summary><p class="p-tx">Citaly guarda el origen al crear el negocio. Contamos una sola vez su primer cobro mensual confirmado por Polar. Descontamos las devoluciones registradas y excluimos pruebas, demos, anualidades, cambios de plan, renovaciones y cobros manuales.</p>'
      +'<p class="p-tx">Las cifras son provisionales mientras haya pruebas de 7 días. Compará después de que termine la última prueba, con el mismo gasto en ambos videos.</p></details>';
    recuperar();
    $("pa-fechas").onsubmit=function(e){
      e.preventDefault();
      var a=$("pa-desde").value,b=$("pa-hasta").value;
      if(!isFinite(inicio(a))||b&&(!isFinite(inicio(b))||inicio(a)>inicio(b))){toast("Revisá las fechas del registro");return}
      var recargar=a!==desde;
      desde=a;hasta=b;recuperar();$("pa-aviso").textContent="";
      if(recargar||error)escuchar();else dibujar();
    };
    el.oninput=function(e){
      if(!/^pa-c[012]$/.test(e.target.id))return;
      var v=e.target.valueAsNumber;
      gastos[+e.target.id.slice(-1)]=v>0&&isFinite(v)?String(v):"";
      try{localStorage.setItem(clave(),JSON.stringify(gastos));$("pa-aviso").textContent="Guardado en este navegador."}
      catch(err){$("pa-aviso").textContent="No se pudo guardar. Los cálculos siguen disponibles aquí."}
      dibujar();
    };
    el.onclick=function(e){
      if(e.target.id==="pa-reintentar"){escuchar();return}
      var btn=e.target.closest("[data-enlace]");
      if(btn)copyTxt("https://citalyapp.com/app/?nuevo=1&desde="+medios[+btn.dataset.enlace])
        .then(function(){toast("Enlace de registro copiado")},function(){toast("No se pudo copiar el enlace")});
    };
  }
  function cerrar(){limpiar();el.innerHTML="";el.onclick=el.oninput=null}
  function actualizar(activa,lista){
    if(!el)return;
    if(!activa||$("main").hidden||!auth.currentUser||auth.currentUser.email!==C.admin){
      if(el.firstChild)cerrar();
      return;
    }
    disponible=lista;
    if(!el.firstChild){montar();escuchar()}else dibujar();
  }
  auth.onAuthStateChanged(function(u){if(el&&(!u||u.email!==C.admin))cerrar()});
  return {actualizar:actualizar};
})();
