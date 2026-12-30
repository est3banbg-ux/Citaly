/* Citaly · Asistente de WhatsApp en el número del negocio: «Conectar mi WhatsApp» y su panel.
   Se baja SOLO al abrirlo (awaOpen, al final de ajustes.js), y la fila de Ajustes sale solo si Esteban se lo prendió al negocio (subs/{bid}.asist).
   Tres reglas que no se rompen aquí:
   1. Nada que venga de WhatsApp (nombre, pregunta, últimos 4) se guarda: vive en la memoria de esta pantalla y se borra al cerrarla.
      Ni Firestore, ni localStorage, ni la dirección, ni la consola.
   2. El código que da Meta pasa directo al Worker del asistente y se suelta. El permiso de Meta nunca llega a la app.
   3. El programa de Meta se baja solo cuando el dueño toca «Conectar mi WhatsApp».
   Lo que hablan la app y el Worker: CONTRATO_2 del 26 dic 2026 (rutas /negocio/…). */
(function(){
  /* APAGADO DE FÁBRICA: mientras falte url, appId o configId, la pantalla dice «Próximamente» y no llama a nadie.
     Los tres son públicos (viajan en la página de quien conecta). El secreto de la app de Meta NO va aquí: vive solo en el Worker del asistente.
     Al llenarlos, subir el número de asistente.js?v= en ajustes.js. */
  var CFG={
    url:"https://citaly-asistente-negocios.citalyapp-cr.workers.dev",        // dirección del Worker del asistente, sin nada al final
    appId:"2114379555874946",      // identificador de la app de Meta
    configId:"2399225227495709",   // identificador de la configuración de «Inicio de sesión con Facebook para empresas»
    graph:"v25.0"  // versión de la API de Meta
  };
  var CF=function(){return CFG};
  var NEG="",ST=null,PEND=null,APR=null,D={},G={},PRE={},REV="",visto=0,vista="",intento=0,sdk=null,tic=0,firma="",cargando=0,abiertas={},mov=0,ocup=0,vta=0;
  var CASI=.8,ESPERA_META=8000,ESPERA_RED=25000,CADA=30000,LEER=1500;

  /* ---------- hablar con el Worker del asistente ---------- */
  function call(m,ruta,o,vigente){
    if(!mismo()){otraCuenta();return Promise.resolve({error:"sesion"})} // nunca sale un pedido de la pantalla de un negocio con la sesión de otro
    var bid=NEG,ac=typeof AbortController!=="undefined"?new AbortController():null,t=setTimeout(function(){if(ac)ac.abort()},ESPERA_RED);
    return auth.currentUser.getIdToken().then(function(tk){if(bid!==NEG||!mismo()||(vigente&&!vigente()))throw 0;
      var u=CF().url.replace(/\/+$/,"")+"/negocio/"+ruta,x={method:m,headers:{authorization:"Bearer "+tk},cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"};
      if(ac)x.signal=ac.signal;
      if(m==="GET")u+="?negocio="+encodeURIComponent(bid);else{x.headers["content-type"]="application/json";x.body=JSON.stringify(Object.assign({negocio:bid},o||{}))}
      return fetch(u,x)}).then(function(r){return r.json().then(function(j){j=j&&typeof j==="object"?j:{};if((!r.ok||j.ok===false)&&!j.error)j.error=r.status===401?"sesion":r.status===429?"demasiados":"servidor";return j},function(){return {error:"servidor"}})},function(){return {error:"red"}})
      .then(function(j){clearTimeout(t);return j},function(){clearTimeout(t);return {error:"red"}})}
  var ERR={
    no_es_dueno:"Solo el dueño del negocio puede hacer esto. Entrá con la cuenta del dueño.",
    codigo_no_sirve:"El permiso de Meta venció antes de llegar. Pasa si se queda un rato la ventana abierta. Probá otra vez.",
    numero_no_esta_en_la_app:"Ese número no está en la app WhatsApp Business. Instalala, usala unos días con ese número y probá otra vez.",
    numero_de_otro_negocio:"Ese número ya está conectado a otro negocio de Citaly. Si es tuyo, escribinos a soporte.",
    meta_fallo:"Meta no terminó la conexión. No quedó nada a medias: probá otra vez en unos minutos.",
    apagado:"El asistente está apagado en Citaly y desde aquí no sale nada. Contestale desde tu WhatsApp Business.",
    falta_confirmar:"Falta un paso de nuestro lado para terminar de prender tu asistente. No es tu WhatsApp ni Meta: escribinos a soporte y lo dejamos listo.",
    no_prendido:"El asistente no está activo para tu negocio. Escribinos a soporte.",
    no_conectado:"Tu WhatsApp ya no está conectado.",
    sesion:"Tu sesión venció. Cerrá sesión y volvé a entrar.",
    demasiados:"Fueron muchos toques seguidos. Esperá un minuto y probá otra vez.",
    no_esta:"Esa pregunta ya no está esperando: ya la contestaron o se borró.",
    fuera_de_24h:"Pasaron más de 24 horas desde que escribió y WhatsApp ya no deja contestarle desde aquí. Escribile desde tu WhatsApp Business.",
    tope:"Ya se usaron las respuestas de este mes. Contestale desde tu WhatsApp Business.",
    origen:"Abrí la app desde citalyapp.com y probá otra vez.",
    personalidad_invalida:"Revisá el nombre, saludo y despedida. Usá texto breve sin enlaces, instrucciones ni promesas de reserva.",
    pedido_invalido:"Algo de lo que pusiste no se pudo leer. Revisalo y probá otra vez.",
    citaly_fallo:"No pudimos revisar tu cuenta de Citaly en este momento. No cambió nada: probá otra vez en un rato.",
    sin_configurar:"Al asistente le falta algo de nuestro lado. Escribinos a soporte.",
    ya_tiene_otro_numero:"Tu negocio ya tiene otro número conectado. Desconectalo primero y después conectá este.",
    falta_numero:"Esa cuenta de Meta tiene varios números y no llegó cuál escogiste. Probá otra vez y escogé el número en la ventana de Meta.",
    negocio_sin_pagina:"El asistente saca los precios y el horario de tu página de Citaly, y no la encontramos. Revisá que tu página abra y probá otra vez, o escribinos a soporte.",
    no_salio:"WhatsApp no la dejó salir. Probá otra vez, o contestale desde tu WhatsApp Business.",
    ajuste_desconocido:"Ese ajuste no se pudo guardar. Cerrá la app, volvé a abrirla y probá otra vez.",
    nada_que_cambiar:"No había nada que cambiar.",
    aviso_sin_codigo_de_pais:"A ese número le falta el código de su país. Por ejemplo, 506 antes de los ocho dígitos.",
    aviso_es_el_numero_del_negocio:"Ese es el número del negocio. El asistente no se puede escribir a sí mismo: poné otro.",
    red:"Sin conexión. Probá otra vez.",
    dudosa:"Se cortó la conexión y no se sabe si salió. Si la pregunta sigue aquí, probá otra vez.",
    revisar_atencion:"No pudimos confirmar la atención. Revisá la lista antes de volver a marcar el pedido.",
    servidor:"El asistente no respondió bien. Probá otra vez en un rato."};
  function errTxt(k){return Object.prototype.hasOwnProperty.call(ERR,k)?ERR[k]:"No se pudo. Probá otra vez en un rato."} // uno que la app no conozca nunca se enseña como éxito
  function u4(x){return String(x==null?"":x).replace(/\D/g,"").slice(-4)} // aunque el Worker mandara el número entero, aquí solo se ven 4

  /* ---------- la hoja ---------- */
  function box(){return $("awa")}
  function pon(h){var b=box();if(!b)return false;b.innerHTML=h;return true}
  function cab(t,p){return '<h2>'+t+'</h2>'+(p?'<p class="mute small" style="margin-top:-4px">'+p+'</p>':"")}
  var uidVista="";
  function limpiar(){quitarEditor();lectura++;guardando=false;PEND=null;APR=null;ST=null;D={};G={};PRE={};REV="";visto=0;firma="";vista="";abiertas={};uidVista="";mov++;intento++;clearTimeout(tic);tic=0} // al cerrar la hoja no queda nada del cliente en memoria
  /* La pantalla es de UN negocio. Si se cierra la sesión o entra otra cuenta (aquí o en otra pestaña), se cierra y se borra ya. */
  function mismo(){return !!(NEG&&BID===NEG&&auth.currentUser&&(!uidVista||auth.currentUser.uid===uidVista))}
  function otraCuenta(){NEG="";limpiar();var b=box();if(!b)return;b.innerHTML="";if($("sh").classList.contains("on"))closeSheet()}
  auth.onAuthStateChanged(function(){if(NEG&&!mismo())otraCuenta()}); // se apunta después que la app: aquí BID ya es el nuevo
  function listo(){var c=CF();return !!(c.url&&c.appId&&c.configId)}
  function open(){
    limpiar();NEG=BID||"";uidVista=auth.currentUser&&auth.currentUser.uid||"";
    sheet('<div id="awa" aria-live="polite"></div>',function(){
      if(!awaOn()&&!awaOff()){pon(cab("Asistente de WhatsApp")+'<div class="warnbox">'+(ROL==="equipo"?"Solo el dueño del negocio maneja el asistente.":"El asistente todavía no está activo para tu negocio.")+'</div>');return}
      if(!listo()&&awaOff()){apagadoSin();return}
      if(!listo()){vista="pronto";pon(cab("Asistente de WhatsApp","Contesta en tu propio número lo que tus clientes preguntan: precios, horario, cómo llegar y el link para reservar.")+'<div class="warnbox" id="awPronto">🚧 Próximamente. Estamos terminando los permisos con Meta. Te avisamos cuando podás conectar tu WhatsApp.</div>');return}
      cargar()});
    vigilar()}
  /* La hoja la cierran muchos caminos (✕, atrás, otro ajuste): se revisa si #awa sigue ahí y, si no, se suelta todo. */
  var obs=null;
  function vigilar(){if(obs)obs.disconnect();
    obs=new MutationObserver(function(){var s=$("sh");if(box()&&s.classList.contains("on"))return;obs.disconnect();obs=null;limpiar();setTimeout(function(){var b=box();if(b&&!vivo())b.innerHTML=""},300)}); // lo de la memoria, ya; lo que se ve, cuando termina de irse la hoja
    obs.observe($("sh"),{attributes:true,attributeFilter:["class"]});obs.observe($("shC"),{childList:true})}
  function vivo(){var b=box();return !!(b&&mismo()&&$("sh").classList.contains("on"))}
  function cargar(){quitarEditor();guardando=false;lectura++;var n=++intento;vista="cargando";pon(cab("Asistente de WhatsApp")+'<p class="mute">Cargando…</p>');
    return call("GET","estado").then(function(j){if(n!==intento||!vivo())return;
      if(noSabe(j)){falla(j.error||"servidor",cargar);return}
      if(j.error)j=Object.assign({},j,{conectado:false}); // «no_conectado» manda, aunque también diga conectado
      ST=j;if(j.conectado===true)panel();else if(awaOff())apagadoSin();else conectar()})}
  /* Si no dice claro que sí o que no, no se sabe: ni «conectado» ni «desconectado». */
  function noSabe(j){return j.error?j.error!=="no_conectado":typeof j.conectado!=="boolean"}
  /* Apagado en Citaly = lo quitó el admin (subs.asist en false) o lo dice el Worker. No es lo mismo que desconectado: el número sigue conectado. */
  function apagado(){return awaOff()||!!(ST&&ST.conectado===true&&ST.motivo==="apagado")}
  function apagadoSin(){vista="apagado";pon(cab("Asistente de WhatsApp")+'<div class="warnbox" id="awOff">El asistente está apagado para tu negocio. Si lo querés de vuelta, escribinos a soporte.</div>'+porLi());ataLi()}
  /* true, false, o null si el Worker no lo dijo claro: entonces no se dice ni «contestando» ni «en pausa». */
  function act(){return ST&&typeof ST.activo==="boolean"?ST.activo:null}
  function avisoDe(k){var L=ST&&Array.isArray(ST.avisos)?ST.avisos:[],m=0;L.forEach(function(a){if(a&&a.clave===k)m=Math.max(m,typeof a.ts==="number"?a.ts:Date.parse(a.ts)||0)});return m}
  function falla(k,otra){vista="falla";pon(cab("Asistente de WhatsApp")+'<div class="warnbox" id="awErr">'+esc(errTxt(k))+'</div><button class="btn" id="awOtra">Probar otra vez</button>');$("awOtra").onclick=otra}

  /* Ya no es el dueño: se quita de la pantalla y de la memoria lo que había del negocio y de sus clientes. */
  function fuera(){limpiar();falla("no_es_dueno",cargar)}

  /* ---------- conectar ---------- */
  var MOT={dueno:"Lo desconectaste desde aquí.",apagado:"Estuvo más de 30 días apagado en Citaly y se borró el permiso.",PARTNER_REMOVED:"Quitaste a Citaly desde WhatsApp Business.",ACCOUNT_OFFBOARDED:"El número se quitó de la app WhatsApp Business.",PRIMARY_INACTIVITY:"Pasaron unas dos semanas sin que abrieras la app WhatsApp Business."};
  var CAMBIOS=[
    ["📱","Ocupás la app <b>WhatsApp Business</b>, no el WhatsApp normal, y con unos días de uso en ese número."],
    ["💬","Se apagan los mensajes temporales, los de ver una sola vez y la ubicación en tiempo real. Las listas de difusión quedan solo para leer."],
    ["💻","Se desconectan los dispositivos vinculados y hay que vincularlos otra vez. WhatsApp para Windows no sirve; WhatsApp Web sí."],
    ["📅","Tenés que abrir la app WhatsApp Business <b>al menos cada dos semanas</b>. Si no, se desconecta."],
    ["💰","El asistente tiene un tope de respuestas al mes. Al llegar se detiene, para que Meta no te cobre, y seguís contestando vos."]];
  /* Quedó a medio desconectar. El Worker lo reintenta solo; aquí el dueño lo puede terminar. */
  function porLi(){return ST&&ST.porLimpiar===true?'<div class="warnbox" id="awLi">Tu WhatsApp ya está desconectado, pero falta terminar de borrar lo que tenía el asistente. Lo seguimos intentando solos, o lo podés terminar vos ahora.<div class="err" id="awLe" role="alert"></div><button type="button" class="btn alt" id="awLb" style="margin-top:10px">Terminar de desconectar</button></div>':""}
  function ataLi(){var b=$("awLb");if(b)b.onclick=function(){var n=intento;b.disabled=true;b.textContent="Terminando…";$("awLe").textContent="";
      function no(k){b.disabled=false;b.textContent="Terminar de desconectar";$("awLe").textContent=k==="falta"?"Todavía falta. Lo seguimos intentando solos; probá otra vez en un rato.":errTxt(k)}
      call("POST","desconectar").then(function(j){if(n!==intento||!vivo())return;if(j.error?j.error!=="no_conectado":j.estado!=="desconectado"){no(j.error||"servidor");return}
        return call("GET","estado").then(function(e){if(n!==intento||!vivo())return;if(noSabe(e)){no(e.error||"servidor");return} // «listo» solo si al preguntar ya no falta nada
          if(!e.error&&e.porLimpiar===true){no("falta");return}if(!e.error&&e.conectado!==true)toast("Listo ✓ quedó todo borrado");cargar()})})}}
  function conectar(aviso,nota){vista="conectar";
    var av=avisoDe("desconectado"),mo=ST&&ST.motivo,m=mo||av?(Object.prototype.hasOwnProperty.call(MOT,mo)?MOT[mo]:"Tu WhatsApp se desconectó."):"",ha=m&&av?hace(av):"";
    pon(cab("Conectar mi WhatsApp","El asistente contesta en tu propio número lo que tus clientes preguntan. Vos seguís usando tu WhatsApp Business como siempre.")
      +(nota?'<div class="warnbox" id="awMeta">'+esc(nota)+'</div>':"")
      +(m?'<div class="warnbox" id="awMot">'+(mo==="dueno"?"":"⚠️ ")+esc(m)+(ha?" Pasó "+ha+".":"")+' Podés conectarlo otra vez.</div>':"")
      +porLi()
      +'<div class="card" style="box-shadow:none"><b>Antes de conectar, esto cambia:</b><ul class="awL">'+CAMBIOS.map(function(c){return '<li><span class="ic" aria-hidden="true">'+c[0]+'</span><span>'+c[1]+'</span></li>'}).join("")+'</ul>'
      +'<label class="awCk"><input type="checkbox" id="awOk"><span>Entiendo lo que cambia en mi WhatsApp</span></label></div>'
      +'<div class="err" id="awE" role="alert">'+(aviso?esc(aviso):"")+'</div>'
      +'<button class="btn" id="awGo" disabled>Conectar mi WhatsApp</button><p class="mute small" style="text-align:center;margin:8px 0 0">Se abre una ventana de Meta. Ahí entrás con tu Facebook y confirmás con un código desde tu WhatsApp Business.</p>');
    ataLi();$("awOk").onchange=function(){$("awGo").disabled=!this.checked};
    $("awGo").onclick=preparar}
  /* El programa de Meta. Se baja aquí y en ningún otro lado. Si falla, se puede volver a intentar. */
  function bajarMeta(){if(window.FB&&window.FB.login&&sdk==="ok")return Promise.resolve();
    return new Promise(function(ok,ko){var x=document.createElement("script"),t=setTimeout(function(){x.remove();ko()},20000);
      x.src="https://connect.facebook.net/es_LA/sdk.js";x.async=true;x.crossOrigin="anonymous";
      x.onload=function(){clearTimeout(t);try{window.FB.init({appId:CF().appId,autoLogAppEvents:false,cookie:false,xfbml:false,version:CF().graph||"v25.0"});sdk="ok";ok()}catch(e){x.remove();ko()}};
      x.onerror=function(){clearTimeout(t);x.remove();ko()};document.head.appendChild(x)})}
  /* Dos toques a propósito: el celular solo deja abrir la ventana de Meta justo al tocar. Si primero hay que bajar el programa, la bloquea. */
  function preparar(){var n=++intento,b=$("awGo");$("awE").textContent="";b.disabled=true;b.textContent="Preparando…";$("awOk").disabled=true;
    bajarMeta().then(function(){if(n!==intento||!vivo())return;vista="listo";b.textContent="Abrir la ventana de Meta";b.disabled=false;b.onclick=registro},
      function(){if(n!==intento||!vivo())return;conectar("No se pudo cargar el programa de Meta. Revisá tu conexión o si tenés un bloqueador de anuncios, y probá otra vez.")})}
  function deMeta(o){var h;try{h=new URL(o)}catch(e){return false}return h.protocol==="https:"&&(h.hostname==="facebook.com"||/\.facebook\.com$/.test(h.hostname))}
  function idMeta(x){return (typeof x==="string"||Number.isSafeInteger(x))&&/^\d{5,25}$/.test(String(x))?String(x):""}
  /* La cuenta: waba_id si viene. La versión 5 de la ventana la manda en messaging_account_ids, una lista con el mismo identificador:
     vale solo si trae uno. Con ninguno, con más de uno o con uno raro no hay cuenta: nunca se escoge. */
  function cuentaDe(i){if(i.waba_id!=null&&i.waba_id!=="")return idMeta(i.waba_id);
    var L=i.messaging_account_ids;return Array.isArray(L)&&L.length===1?idMeta(L[0]):""}
  function registro(){var n=++intento,R={code:"",waba:"",tel:"",mal:"",fin:false},esp=0;
    vista="meta";
    function seguir(){return n===intento&&vivo()&&!R.fin}
    function cerrar(){R.fin=true;clearTimeout(esp);window.removeEventListener("message",oye);if(quitar)quitar.disconnect()}
    function parar(t){if(!seguir())return cerrar();cerrar();R.code="";conectar(t)}
    function oye(e){if(!deMeta(e.origin))return;if(!seguir())return cerrar();
      var d=e.data;if(typeof d==="string"){try{d=JSON.parse(d)}catch(x){return}}
      if(!d||d.type!=="WA_EMBEDDED_SIGNUP")return;var i=d.data||{};
      if(d.event==="FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING"||(d.event==="FINISH"&&i.is_on_biz_app===true)){R.waba=cuentaDe(i);if(!R.waba)R.mal="meta_fallo";R.tel=idMeta(i.phone_number_id);junta()}
      else if(/^FINISH/.test(String(d.event||""))){R.mal="numero_no_esta_en_la_app";junta()} // terminó, pero no con un número de la app WhatsApp Business
      else if(d.event==="CANCEL"){R.mal=i.error_message||i.error_code||i.error_id?"meta_fallo":"cerro"}
      else if(d.event==="ERROR")R.mal="meta_fallo"}
    /* El código y la cuenta llegan por caminos distintos y en cualquier orden: se ocupan los dos. */
    function junta(){if(!seguir())return;
      if(R.code&&R.mal)return parar(R.mal==="cerro"?CERRO:errTxt(R.mal));
      if(!(R.code&&R.waba))return;var c={code:R.code,waba_id:R.waba};if(R.tel)c.phone_number_id=R.tel;cerrar();R.code="";enviar(c)}
    var quitar=new MutationObserver(function(){if(!seguir())cerrar()});quitar.observe($("shC"),{childList:true,subtree:true});
    window.addEventListener("message",oye);
    pon(cab("Conectar mi WhatsApp")+'<div class="card" style="box-shadow:none;text-align:center"><p style="font-size:34px;margin:6px 0">⏳</p><b>Seguí los pasos en la ventana de Meta</b><p class="mute small">Dejá esta pantalla abierta. Cuando termines, volvés aquí solo.</p></div><button class="btn alt" id="awNo">Cancelar</button>');
    $("awNo").onclick=function(){parar("Cancelado. No quedó nada conectado.")};
    try{window.FB.login(function(r){if(!seguir())return cerrar();
        R.code=r&&r.authResponse&&typeof r.authResponse.code==="string"?r.authResponse.code:"";
        if(!R.code)return parar(R.mal&&R.mal!=="cerro"?errTxt(R.mal):CERRO);
        junta();if(!R.fin)esp=setTimeout(function(){parar(errTxt("meta_fallo"))},ESPERA_META)},
      {config_id:CF().configId,response_type:"code",override_default_response_type:true,extras:{version:"v5",setup:{}}})} // la 5 trae prendido el modo de la app WhatsApp Business; sin versión, Meta atiende como la 4
    catch(e){parar(errTxt("meta_fallo"))}}
  var CERRO="Cerraste la ventana de Meta antes de terminar. No quedó nada conectado: probá otra vez cuando querás.";
  function enviar(c){var n=++intento;vista="enviando";
    pon(cab("Conectar mi WhatsApp")+'<div class="card" style="box-shadow:none;text-align:center"><p style="font-size:34px;margin:6px 0">⏳</p><b>Conectando tu número…</b><p class="mute small">Tarda unos segundos. No cerrés esta pantalla.</p></div>');
    call("POST","conectar",c).then(function(j){c=null;if(n!==intento||!vivo())return;
      if(!j.error&&j.estado==="conectado"){conectado(j);return} // con error, o con un 500, no vale aunque diga «conectado»
      var sabe=j.error&&j.error!=="red"&&j.error!=="servidor";
      /* Antes de decir que no, se pregunta cómo quedó: si se perdió la respuesta, el navegador repite el pedido solo y la segunda vez
         el código «ya no sirve», aunque la primera sí conectó. */
      call("GET","estado").then(function(e){if(n!==intento||!vivo())return;
        if(!e.error&&e.conectado===true){conectado(e);return}
        if(sabe){if(!e.error)ST=e;conectar(errTxt(j.error));return}
        if(noSabe(e)){vista="falla";pon(cab("Conectar mi WhatsApp")+'<div class="warnbox" id="awErr">Se cortó la conexión y no sabemos si tu número alcanzó a conectarse. Revisalo antes de volver a conectar.</div><button class="btn" id="awOtra">Revisar</button>');$("awOtra").onclick=cargar;return}
        ST=e;conectar(errTxt("meta_fallo"))})})}
  function conectado(j){vista="conectado";
    pon('<div style="text-align:center"><div style="font-size:48px">✅</div><h2>Tu WhatsApp quedó conectado</h2><p><b>Revisá el estado en el panel.</b> Ahí podés ver si el asistente está contestando y cambiarlo.</p><p id="awNum">Número terminado en <b>'+esc(u4(j.numero))+'</b></p><p class="mute">'+(j.modo==="directo"?"El modo directo permite contestar automáticamente.":"Está en modo «Confirmar»: antes de mandar una respuesta tuya, te enseña cómo va a salir.")+'</p></div><button class="btn" id="awPn">Ver el panel</button>');
    $("awPn").onclick=cargar}

  /* ---------- panel ---------- */
  function nU(){var u=ST&&ST.uso||{},t=typeof u.tope==="number"&&u.tope>0?Math.floor(u.tope):0;return {n:Math.max(0,+u.n||0),t:t,x:u.n!=null&&u.n!==""&&isFinite(+u.n)}}
  /* El tope sale SIEMPRE de uso.tope: ya trae el cupo y el extra de ese negocio. Aquí no hay ningún número escrito. */
  function usoAv(){var u=nU();if(!u.x||!u.t)return "";if(u.n>=u.t)return '<div class="warnbox" id="awTope"><b>Se acabaron las de este mes; seguís contestando vos</b> desde tu WhatsApp Business. El asistente se detuvo para que Meta no te cobre, y vuelve solo el mes que viene.</div>';
    var q=u.t-u.n;return u.n>=u.t*CASI?'<div class="warnbox" id="awOch">Ya van '+u.n+' de '+u.t+' respuestas de este mes: te '+(q===1?"queda 1":"quedan "+q)+'. Cuando se acaben, el asistente se detiene y seguís contestando vos.</div>':""}
  function usoT(){var u=nU();return u.x?"Usaste "+u.n+(u.t?" de "+u.t:"")+" respuestas este mes":"No se pudo contar las respuestas de este mes"}
  function hace(h){var t=typeof h==="number"?h:Date.parse(h),m=Math.floor((Date.now()-t)/60000);if(!(t>0)||m<0)return"";return m<1?"ahora":m<60?"hace "+m+" min":m<1440?"hace "+Math.floor(m/60)+" h":"hace "+Math.floor(m/1440)+(m<2880?" día":" días")}
  function sec(k,t,r,h){return '<details class="awS" data-k="'+k+'"'+(abiertas[k]?" open":"")+'><summary><b>'+t+'</b><span class="mute small">'+r+'</span></summary><div class="awIn">'+h+'</div></details>'}
  function fila(t,p,c){return '<div class="waRw"><div><b>'+t+'</b><small>'+p+'</small></div>'+c+'</div>'}
  function panel(){vista="panel";firma="";
    pon(cab("Asistente de WhatsApp",'<span id="awCab"></span>')+'<div id="awAv"></div><div id="awR0"></div><div id="awP"><p class="mute">Cargando…</p></div><p class="mute small" id="awRec">💡 También podés contestar desde tu WhatsApp Business: el chat del cliente te aparece ahí, y cuando vos escribís el asistente se calla.</p><div id="awA"></div>');
    dibCab();dibAj();traer(true)}
  function dibCab(){if(!$("awCab"))return;
    $("awCab").innerHTML='Conectado al número terminado en <b>'+esc(u4(ST.numero))+'</b> · '+(apagado()?"apagado":act()===null?"no sabemos si está prendido":act()?"contestando":"en pausa");
    if(ST.reserva)$("awCab").insertAdjacentHTML("beforeend",'<br><span style="overflow-wrap:anywhere">'+(ST.reserva==="invalido"?"El enlace de reservas necesita revisión. Contactá a soporte.":"Enlace de reservas · "+esc(ST.reserva))+"</span>");
    var ina=avisoDe("inactivo"),dias=ina?(Date.now()-ina)/864e5:99;
    $("awAv").innerHTML=(apagado()?'<div class="warnbox" id="awOff"><b>El asistente está apagado en Citaly:</b> no le contesta a nadie. Tu número sigue conectado y no se perdió nada. Si pasa 30 días apagado se borra el permiso y hay que conectarlo otra vez. Para prenderlo, escribinos a soporte.</div>':act()===false?'<div class="warnbox" id="awPau">⏸️ En pausa: el asistente no le contesta a nadie.</div>':"")+(apagado()?"":usoAv())
      +(dias<14?'<div class="warnbox" id="awIna">WhatsApp avisó '+(hace(ina)||"hoy")+' que tenés mucho sin abrir la app WhatsApp Business. Si todavía no la abriste, abrila hoy: si no, tu número se desconecta.</div>':"")}
  function traer(inicial){clearTimeout(tic);var n=intento,v=mov,yo=++vta;
    return call("GET","pendientes").then(function(j){if(n!==intento||!vivo()||vista!=="panel"||yo!==vta)return;
      if(ocup){tic=setTimeout(traer,1500);return}
      if(v!==mov)return traer(); // mientras venía la lista el dueño contestó algo: esa lista ya es vieja
      if(!j.error&&!Array.isArray(j.pendientes))j.error="servidor"; // sin lista no se dice «nada por contestar»
      if(j.error==="no_conectado")return cargar();
      if(j.error==="no_es_dueno")return fuera();
      REV=j.error||"";if(!REV)visto=Date.now();
      if(j.error){if(PEND!==null)dibPend();else $("awP").innerHTML='<div class="warnbox" id="awPE">'+esc(errTxt(j.error))+'</div><button class="btn alt" id="awPR">Probar otra vez</button>',$("awPR").onclick=traer}
      else{PEND=j.pendientes.filter(function(p){return p&&p.id!=null}).slice(0,100);var an=PRE;PRE={};PEND.forEach(function(p){var a=an[p.id],x;if(!medias(p.id,p.porConfirmar)||!a)return;x=PRE[p.id];
        if(a.h!==x.h||a.t!==x.t)cambio(p.id);else{x.n=a.n;x.v=a.v}});dibPend()} // cambió mientras lo veía: se le dice
      if(!guardando&&inicial!==true)alDia();
      tic=setTimeout(function otra(){if(n!==intento||!vivo())return;if(document.hidden){tic=setTimeout(otra,CADA);return}traer()},CADA)})}
  /* Lo que está por salir es siempre lo que dice el Worker, con su huella. Sin las dos cosas no hay nada que aprobar. */
  function medias(id,x){if(x&&typeof x.texto==="string"&&x.texto&&typeof x.huella==="string"&&x.huella){PRE[id]={t:x.texto,h:x.huella};return true}delete PRE[id];return false}
  /* El texto que está por salir ya no es el que el dueño estaba leyendo. Se avisa, y «Sí, enviar» espera un momento: un toque que ya iba en camino no manda lo que no ha leído. */
  function cambio(id){PRE[id].n=1;PRE[id].v=Date.now()+LEER}
  function celu(){return ST&&ST.avisoCelular===true}
  function escribiendo(){var a=document.activeElement;return !!(a&&/^(TEXTAREA|INPUT)$/.test(a.tagName)&&$("awP")&&$("awP").contains(a))}
  /* Si no se pudo revisar, se dice: lo que está a la vista puede ser viejo. */
  function dibRev(){var z=$("awR0");if(!z)return;if(!REV){if(z.firstChild)z.innerHTML="";return}
    var h=hace(visto),t="⚠️ No pudimos revisar si hay preguntas nuevas. "+errTxt(REV)+(h&&h!=="ahora"?" Lo último que vimos es de "+h+".":"");
    if(!$("awRv")){z.innerHTML='<div class="warnbox" id="awRv" role="alert"><span></span> <button type="button" class="btn alt" id="awRr" style="margin-top:10px">Revisar ahora</button></div>';$("awRr").onclick=function(){traer()}}
    var s=$("awRv").firstChild;if(s.textContent!==t)s.textContent=t}
  function dibPend(fuerza){dibRev();var f=JSON.stringify([PEND,PRE,!!REV]);if(!$("awP")||(f===firma&&!fuerza))return;
    if(!fuerza&&firma&&escribiendo())return; // no se le quita el teclado a quien está contestando; se dibuja en la próxima vuelta
    firma=f;var L=PEND;
    $("awP").innerHTML='<h3 class="awH">'+(L.length?(L.length===1?"Te espera 1 pregunta":"Te esperan "+L.length+" preguntas"):"Te esperan")+'</h3>'+(L.length?L.map(carta).join(""):REV?'<p class="mute" id="awNs">No sabemos si hay preguntas esperando.</p>':'<div class="card" id="awNada" style="box-shadow:none;text-align:center"><b>Nada por contestar 🎉</b><p class="mute small" style="margin:4px 0 0">Cuando el asistente no sepa algo, la pregunta sale aquí'+(celu()?" y te avisamos al celular":". Por ahora no te llega aviso al celular: date una vuelta por aquí")+'.</p></div>');
    Array.prototype.forEach.call($("awP").querySelectorAll("[data-n]"),ata)}
  function permiteAtender(p){return p.avisoIncierto===true&&typeof p.id==="string"&&/^[A-Za-z0-9_-]{8,80}$/.test(p.id)&&!/^\d+$/.test(p.id)&&awaOn()}
  function carta(p,i){var u=u4(p.ultimos4!=null?p.ultimos4:p.numero),pre=PRE[p.id],h=hace(p.hora),v=D[p.id]!=null?D[p.id]:String(p.propuesta||"");
    return '<div class="card awC" data-n="'+i+'"><div class="awT"><b>'+esc(String(p.nombre||"Cliente").slice(0,60))+'</b><span class="mute small">'+(u?"···"+esc(u):"")+(h?(u?" · ":"")+h:"")+'</span></div><p class="awQ">'+esc(String(p.pregunta||"").slice(0,1500))+'</p>'
      +(pre!=null?'<div class="awV">'+(pre.n?'<p class="awN" role="alert">El texto cambió mientras lo veías. Todavía no salió nada: leelo otra vez.</p>':"")+'<small>Así le va a llegar:</small><div class="waB">'+esc(pre.t)+'</div></div><div class="awB2"><button class="btn" data-a="si">Sí, enviar</button><button class="btn alt" data-a="no">Cambiarla</button></div>'
        :'<label for="awX'+i+'">'+(p.propuesta?"El asistente propone esto. Podés cambiarlo:":"Tu respuesta")+'</label><textarea id="awX'+i+'" rows="3" maxlength="1000" placeholder="Escribí lo que le querés contestar">'+esc(v)+'</textarea><label class="awCk"><input type="checkbox" data-g="1"'+(G[p.id]?" checked":"")+'><span>Guardar esta respuesta, para que el asistente la use la próxima vez</span></label><button class="btn" data-a="env">'+(ST.modo==="directo"?"Enviar":"Ver cómo le va a llegar")+'</button>')
      +(permiteAtender(p)?'<div class="warnbox" style="margin-top:12px"><b>Entrega del aviso sin confirmar</b><p>Si ya atendiste este pedido por tu cuenta, podés marcarlo aquí.</p>'
        +'<div data-marca><button type="button" class="btn alt" data-a="manual">Atendido manualmente</button></div>'
        +'<div data-verifica hidden><p id="awVer'+i+'">¿Ya atendiste este pedido? Se guardará quién lo atendió y cuándo. No se reenviará el WhatsApp ni se marcará como entregado.</p>'
        +'<button type="button" class="btn alt" data-a="volver">Cancelar</button><button type="button" class="btn" data-a="atender" aria-describedby="awVer'+i+'">Sí, ya lo atendí</button></div></div>':"")
      +'<div class="err" role="alert"></div><button type="button" class="awDel" data-a="bor">Borrar el chat de este cliente</button></div>'}
  function quita(id){PEND=(PEND||[]).filter(function(x){return x.id!==id});delete D[id];delete G[id];delete PRE[id];if(ST)ST.esperan=PEND.length;dibPend(true)}
  function ata(c){var p=PEND[+c.dataset.n],id=p.id,e=c.querySelector(".err"),q=function(s){return c.querySelector(s)},ta=q("textarea"),g=q("[data-g]"),h=PRE[id]?PRE[id].h:"";
    if(ta)ta.oninput=function(){D[id]=ta.value};if(g)g.onchange=function(){G[id]=g.checked};
    function manda(b,t,f,dud){var n=intento,t0=b.textContent,bs=c.querySelectorAll("button,textarea,input");Array.prototype.forEach.call(bs,function(x){x.disabled=true});b.textContent=t;e.textContent="";c.dataset.oc="1";mov++;ocup++;
      return f().then(function(j){mov++;ocup--;delete c.dataset.oc;if(n!==intento||!vivo())return null;
        if(j.error==="cambio")j={estado:"cambio",texto:j.texto,huella:j.huella};
        if(j.error){Array.prototype.forEach.call(bs,function(x){x.disabled=false});b.textContent=t0;e.textContent=errTxt(dud&&(j.error==="red"||j.error==="servidor")?"dudosa":j.error);if(j.error==="no_esta"){toast(errTxt("no_esta"));quita(id)}else if(j.error==="tope")alDia();else if(j.error==="no_conectado")cargar();else if(j.error==="no_es_dueno"||dud&&(j.error==="red"||j.error==="servidor"))traer(); // la revisión lo confirma y, si es cierto, quita todo
          return null}
        return j})}
    if(q('[data-a="manual"]')){
      var uid=auth.currentUser.uid,turno=intento,marca=q("[data-marca]"),verifica=q("[data-verifica]"),manual=q('[data-a="manual"]'),volver=q('[data-a="volver"]');
      function sigue(){return turno===intento&&vivo()&&vista==="panel"&&uid&&auth.currentUser.uid===uid}
      // La lista puede cambiar sin redibujar si alguien está escribiendo en otra tarjeta.
      function vigente(){return sigue()&&c.isConnected&&!REV&&PEND&&PEND.some(function(x){return x.id===id&&x.pregunta===p.pregunta&&x.hora===p.hora&&permiteAtender(x)})}
      function revisar(){if(ocup||!sigue()||!c.isConnected)return false;if(vigente())return true;dibPend(true);traer();return false}
      manual.onclick=function(){if(!revisar())return;marca.hidden=true;verifica.hidden=false;volver.focus()};
      volver.onclick=function(){marca.hidden=false;verifica.hidden=true;manual.focus()};
      q('[data-a="atender"]').onclick=function(){
        if(verifica.hidden||!revisar())return;
        manda(this,"Registrando…",function(){
          return call("POST","atender",{id:id},vigente).then(function(j){
            if(j.error==="no_es_dueno"||j.error==="no_conectado"||j.error==="sesion")return j;
            return !j.error&&j.ok===true&&j.estado==="atendido_manualmente"&&Number.isSafeInteger(j.cuando)&&j.cuando>=1e12&&j.cuando<=8640000000000000?j:{error:"revisar_atencion"};
          })
        }).then(function(j){
          if(!sigue())return;
          if(!j){if(c.isConnected)volver.onclick();return}
          toast("Atención manual registrada ✓");quita(id);traer()
        })
      }
    }
    /* «Guardada» solo si el Worker lo dice. Si no lo dice, no se afirma. */
    function salio(j){toast(j.guardada===true?"Enviada ✓ y guardada":!G[id]?"Enviada ✓":j.guardada===false?"Enviada ✓, pero no quedó guardada para la próxima vez":"Enviada ✓. Si quedó guardada, sale en «Lo que aprendió»");APR=null;quita(id);usoMas()}
    var si=q('[data-a="si"]'),falta=si&&PRE[id].v?PRE[id].v-Date.now():0;if(falta>0){si.disabled=true;setTimeout(function(){if(si.isConnected&&!c.dataset.oc)si.disabled=false},falta)}
    if(q('[data-a="env"]'))q('[data-a="env"]').onclick=function(){var t=ta.value.trim();if(!t){e.textContent="Escribí la respuesta.";ta.focus();return}D[id]=t;
      manda(this,ST.modo==="directo"?"Enviando…":"Preparando…",function(){return call("POST","responder",{id:id,texto:t,guardar:!!G[id]})},ST.modo==="directo").then(function(j){if(!j)return;
        if(j.estado==="salio"){salio(j);return}
        if(j.estado==="por_confirmar"&&medias(id,j)){dibPend(true);return}
        dibPend(true);toast(errTxt("servidor"));traer()})}; // no se dice «enviada» si el Worker no lo dijo
    if(q('[data-a="si"]'))q('[data-a="si"]').onclick=function(){manda(this,"Enviando…",function(){return call("POST","aprobar",{id:id,si:true,huella:h})},true).then(function(j){if(!j)return;if(j.estado==="salio"){salio(j);return}
      if(j.estado==="cambio"&&medias(id,j)){cambio(id);dibPend(true);return} // no salió nada: se enseña el texto nuevo y se vuelve a preguntar
      delete PRE[id];dibPend(true);toast(j.estado==="cambio"?"El texto cambió y no salió nada. Probá otra vez.":errTxt("servidor"));traer()})};
    if(q('[data-a="no"]'))q('[data-a="no"]').onclick=function(){manda(this,"Un momento…",function(){return call("POST","aprobar",{id:id,si:false,huella:h})}).then(function(j){if(!j)return;
      if(j.estado==="cambio"&&medias(id,j)){cambio(id);dibPend(true);return}
      if(j.estado!=="descartado"){dibPend(true);toast(errTxt("servidor"));traer();return}if(D[id]==null&&PRE[id])D[id]=PRE[id].t;delete PRE[id];dibPend(true)})}; // al reabrir la app no se sabe qué había escrito: se parte del texto preparado
    q('[data-a="bor"]').onclick=function(){var b=this;if(b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent="¿Seguro? Tocá otra vez para borrarlo del asistente";setTimeout(function(){if(b.isConnected&&!b.disabled){b.dataset.ok="";b.textContent="Borrar el chat de este cliente"}},6000);return}
      manda(b,"Borrando…",function(){return call("POST","borrar-chat",{id:id})}).then(function(j){if(!j)return;if(!borrado(j)){dibPend(true);toast(errTxt("servidor"));traer();return}toast("Chat borrado del asistente ✓");quita(id)})}}
  function borrado(j){return j.borrado===true||j.estado==="borrado"}
  function usoMas(){if(ST&&nU().x)ST.uso.n=+ST.uso.n+1;dibCab();dibUso()}
  function dibUso(){if($("awU"))$("awU").textContent=usoT()}

  /* ---------- el otro WhatsApp del dueño ---------- */
  /* No vale hasta comprobarlo: el dueño manda desde ESE teléfono el código que ve aquí. Quién decide si sirve, si venció o si se anuló es el Worker. */
  function cod(x){return x&&typeof x==="object"&&typeof x.codigo==="string"&&/^\d{6}$/.test(x.codigo)&&/^\d{4}$/.test(String(x.tel))?{tel:String(x.tel),codigo:x.codigo,vence:typeof x.vence==="number"?x.vence:Date.parse(x.vence)||0}:null}
  function codP(){return cod(ST&&ST.avisoPendiente)}
  /* Se queda con lo del Worker. Si ya no viene avisoPendiente es que ya no hay: no se deja el de antes. */
  function toma(j){ST=Object.assign({},ST,j);if("avisoTel" in j)ST.avisoPendiente=j.avisoPendiente}
  function secAvi(){var P=codP(),v=u4(ST.avisoTel),h=P&&P.vence?new Date(P.vence):null;
    return sec("avi","Avisos",P?"Falta el código":celu()?(v?"Al celular y a otro WhatsApp":"Al celular"):v?"A otro WhatsApp":"Por ahora, solo aquí",'<p class="mute small" style="margin-top:0" id="awCel">'+(celu()?"Cuando el asistente ocupa una respuesta te llega un aviso al celular. No dice nada del cliente: solo que hay algo esperando. Se activa en «Avisos de reservas nuevas».":"<b>Por ahora no te llega aviso al celular.</b> Las preguntas que esperan las ves aquí, y el chat del cliente te sale en tu WhatsApp Business.")+'</p>'
      +(P?'<div class="warnbox" id="awPd"><b>Falta comprobar que ese WhatsApp es tuyo</b><p style="margin:6px 0 0">Desde el WhatsApp terminado en <b>'+esc(P.tel)+'</b>, mandale este código al número del negocio, el que termina en <b>'+esc(u4(ST.numero))+'</b>:</p><div id="awCo">'+P.codigo+'</div><p class="small" style="margin:0">'+(h&&!isNaN(h)?"Sirve hasta las "+h.getHours()+":"+("0"+h.getMinutes()).slice(-2)+". ":"")+(v?"Mientras tanto te sigue avisando al que termina en "+esc(v)+".":"Mientras tanto no le avisa a ese número.")+'</p><div class="err" id="awPe" role="alert"></div><button type="button" class="btn alt" id="awPv">Ya lo mandé</button></div>':"")
      +'<label for="awTl">'+(P?"¿Era otro número? Escribilo y guardalo":"Otro WhatsApp tuyo para avisarte (opcional)")+'</label><input id="awTl" inputmode="tel" maxlength="20" aria-describedby="awTn" placeholder="'+(v?"Termina en "+esc(v)+". Escribí otro para cambiarlo":"Distinto al del negocio")+'"><p class="mute small" id="awTn" style="margin:4px 0 0">WhatsApp solo deja avisarte ahí si desde ese número le escribiste al del negocio en las últimas 24 horas. Si no, la pregunta te espera aquí.'+(v&&!P&&ST.avisoWhatsapp==="abierto"?" <b>Ahora mismo sí te puede avisar ahí.</b>":v&&!P&&ST.avisoWhatsapp==="cerrado"?" <b>Ahora no te puede avisar ahí:</b> escribile cualquier cosa desde ese número y vuelve.":"")+'</p><div class="err" id="awTe" role="alert"></div><button class="btn" id="awTs">Guardar número</button>'+(v?'<button type="button" class="btn alt" id="awTq">Quitar ese número</button>':""))}
  function ataAvi(){
    if($("awPv"))$("awPv").onclick=function(){var b=this;b.disabled=true;b.textContent="Revisando…";$("awPe").textContent="";alDia(true)};
    $("awTs").onclick=function(){var e=$("awTe"),t=String(waNum($("awTl").value)||"").replace(/\D/g,"");e.textContent="";
      if(t.length<10||t.length>15){e.textContent="Escribí el número completo. Si es de otro país, con su código.";return}
      if(t===String(waNum(B.wa)||"").replace(/\D/g,"")){e.textContent="Ese es el número del negocio. El asistente no se puede escribir a sí mismo: poné otro.";return}
      aj({avisoTel:t},"Guardado ✓",e,this)};
    if($("awTq"))$("awTq").onclick=function(){aj({avisoTel:""},"Número quitado ✓",$("awTe"),this)}}
  /* Solo la parte de Avisos, sin quitar lo que el dueño está escribiendo ahí. */
  function dibAvi(){var d=$("awA")&&$("awA").querySelector('[data-k="avi"]');if(!d)return;var v=$("awTl").value,f=document.activeElement===$("awTl"),w=document.createElement("div");
    w.innerHTML=secAvi();d.replaceWith(w.firstChild);d=$("awA").querySelector('[data-k="avi"]');d.ontoggle=function(){abiertas.avi=d.open};ataAvi();$("awTl").value=v;if(f)$("awTl").focus()}
  /* Pregunta cómo va: el código y las respuestas del mes. `toco`: lo pidió el dueño, y siempre se le contesta algo. */
  var lectura=0,guardando=false;
  function reflejaActivo(valor){
    ST.activo=typeof valor==="boolean"?valor:null;
    dibCab();
    var x=$("awOn");if(!x)return;
    x.disabled=guardando||apagado()||act()===null;
    x.indeterminate=act()===null&&!apagado();
    x.checked=!apagado()&&act()===true;
    x.closest(".waRw").querySelector("small").textContent=apagado()?"Apagado en Citaly":act()===null?"Estado sin confirmar. Volveremos a consultarlo.":act()?"Contesta lo que sabe y te pregunta lo demás":"En pausa. No responde automáticamente.";
  }
  function revisarEstado(){if(!document.hidden&&vista==="panel"&&vivo()&&!guardando)alDia()}
  window.addEventListener("focus",revisarEstado);
  document.addEventListener("visibilitychange",revisarEstado);
  function alDia(toco){if(guardando)return;var orden=++lectura,n=intento,v=mov,P=codP(),antes=ST&&u4(ST.avisoTel);
    return call("GET","estado").then(function(j){if(n!==intento||!vivo()||vista!=="panel")return;if(orden!==lectura||guardando)return;var Q=codP();
      function dice(x){var e=$("awPe")||$("awTe"),b=$("awPv");if(b){b.disabled=false;b.textContent="Ya lo mandé"}if(e)e.textContent=x}
      if(noSabe(j)){if(j.error==="no_es_dueno")return fuera();reflejaActivo(null);if(toco)dice(errTxt(j.error||"servidor"));return}
      if(j.error||j.conectado!==true){cargar();return}
      ST.motivo=j.motivo||"";reflejaActivo(j.activo);
      ST.personalidadDisponible=j.personalidadDisponible===true;
      ST.personalidad=j.personalidad||null;
      actualizarEstilo();
      if(v!==mov||(P&&P.codigo)!==(Q&&Q.codigo)){if(toco)dice("");return} // cambió algo mientras venía: esa respuesta ya es vieja
      toma({uso:j.uso,avisoTel:j.avisoTel,avisoPendiente:j.avisoPendiente,avisoWhatsapp:j.avisoWhatsapp});dibCab();dibUso();Q=codP();
      if(!P)return;
      if(Q&&Q.codigo===P.codigo){if(toco)dice("Todavía no llega. Revisá que sea este código, mandado desde el teléfono terminado en "+P.tel+".");return}
      dibAvi();if(Q)return;
      if(u4(ST.avisoTel)===P.tel&&antes!==P.tel)toast("Listo ✓ ese WhatsApp ya quedó para avisarte");
      else dice("Ese código ya no sirve: se venció o llegó mal varias veces. Guardá el número otra vez para pedir otro.")})}

  /* ---------- ajustes del asistente ---------- */
  /* El servidor habilita la opción solo en la vista autenticada. La vista previa
     recibe datos de presentación, nunca la sesión ni el contenido del panel. */
  var editor=null;
  function permiteEstilo(){
    return !!(ST && ST.personalidadDisponible===true && ST.conectado===true &&
      !apagado() && awaOn() && ROL==="dueño" && vivo());
  }
  function quitarEditor(){
    if(!editor)return;
    clearInterval(editor.reloj);
    if(window.visualViewport){
      visualViewport.removeEventListener("resize",editor.encajar);
      visualViewport.removeEventListener("scroll",editor.encajar);
    }
    editor.dialogo.remove();
    editor=null;
  }
  function actualizarEstilo(){
    var boton=$("awPersonalidad"), trato=$("awTr"), elegido=permiteEstilo()&&ST.personalidad;
    if(boton){
      boton.hidden=!permiteEstilo();
      boton.style.display=boton.hidden?"none":"";
      boton.onclick=abrirEstilo;
    }
    if(trato){
      if(elegido)trato.value=elegido.trato;
      else if(trato.disabled)trato.value=ST.trato||"tu";
      trato.disabled=!!elegido;
      $("awTrNota").hidden=!elegido;
    }
    if(!permiteEstilo())quitarEditor();
  }
  function opcionesEstilo(){
    var tipos={barberia:["barberia","pro"],salon:["salon","elegante"],unas:["unas","amigable"],
      spa:["spa","calida"],salud:["consultorio","pro"],tatuajes:["tatuajes","casual"],
      mascotas:["mascotas","calida"],detailing:["detailing","directa"],lavacar:["detailing","directa"],
      pulido:["detailing","directa"],autos:["detailing","directa"],taller:["taller","directa"],
      polarizado:["polarizados","pro"],refri:["otros","pro"],otro:["otros","pro"]};
    var tipo=Object.prototype.hasOwnProperty.call(tipos,B.type)?B.type:"otro", par=tipos[tipo];
    var url=ST.reserva||(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(B.slug||"")?"https://citalyapp.com/"+B.slug+"/reservar":"");
    return {nombre:B.name||"Mi negocio",rubro:par[0],etiqueta:(C.types[tipo]||{}).n||"Otro",
      recomendado:par[1],trato:par[1]==="elegante"?"usted":"vos",zonaHoraria:C.tzDe(B)||"America/Costa_Rica",
      enlace:/^https:\/\/[^@\s<>]+$/i.test(url)&&url.length<=200?url:"",
      personalidad:ST.personalidad?Object.assign({},ST.personalidad):null};
  }
  function abrirEstilo(){
    if(editor||!permiteEstilo())return;
    var n=intento,dialogo=document.createElement("dialog"),marco=document.createElement("iframe");
    var actual=editor={dialogo:dialogo},ocupado=false;
    function vigente(){return editor===actual&&intento===n&&permiteEstilo()}
    function cerrar(){if(editor===actual)quitarEditor()}
    async function guardar(valor){
      if(!vigente()||ocupado)throw Error(errTxt("sesion"));
      ocupado=true;
      try{
        var j=await call("POST","ajustes",{personalidad:valor},vigente);
        if(!vigente())throw Error(errTxt("sesion"));
        if(j.error){
          if(j.error==="no_es_dueno")fuera();
          if(j.error==="no_conectado")cargar();
          throw Error(errTxt(j.error));
        }
        var recibido=j.personalidad;
        if(valor===null?recibido!==null:!recibido||!Object.keys(valor).every(function(k){
          return typeof valor[k]==="string"?limpio(valor[k])===recibido[k]:valor[k]===recibido[k];
        }))throw Error("No se pudo confirmar el guardado. Revisá los ajustes.");
        lectura++;
        ST.personalidad=recibido;
        actualizarEstilo();
      }finally{ocupado=false}
    }
    dialogo.setAttribute("aria-label","Personalidad del asistente");
    dialogo.style.cssText="padding:0;border:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;overflow:hidden;background:white";
    dialogo.oncancel=function(e){e.preventDefault()};
    marco.title="Personalidad del asistente";
    marco.style.cssText="display:block;width:100%;height:100%;border:0";
    marco.onload=function(){
      if(!vigente())return cerrar();
      try{
        marco.contentWindow.iniciarPersonalidad(Object.assign(opcionesEstilo(),{guardar:guardar,cerrar:cerrar}));
        marco.focus();
      }catch(e){cerrar();toast("No se pudo abrir Personalidad. Volvé a intentarlo.")}
    };
    marco.src="personalidad/index.html?v=pc2";
    actual.reloj=setInterval(function(){if(!vigente())cerrar()},250);
    dialogo.appendChild(marco);
    document.body.appendChild(dialogo);
    dialogo.showModal();
    // El teclado móvil reduce el área visible del padre, no siempre la del iframe.
    if(window.visualViewport){
      actual.encajar=function(){
        if(visualViewport.scale!==1)return;
        dialogo.style.height=visualViewport.height+"px";
        dialogo.style.top=visualViewport.offsetTop+"px";
      };
      visualViewport.addEventListener("resize",actual.encajar);
      visualViewport.addEventListener("scroll",actual.encajar);
      actual.encajar();
    }
  }

  var TRATO=[["vos","De vos: «¿querés que te agende?»"],["tu","De tú: «¿quieres que te agende?»"],["usted","De usted: «¿quiere que le agende?»"]];
  function dibAj(){if(!$("awA"))return;var dir=ST.modo==="directo",P=Array.isArray(ST.preguntas)?ST.preguntas:[];
    $("awA").innerHTML='<h3 class="awH">Ajustes</h3><div class="card awG" style="box-shadow:none">'
      +fila("Asistente contestando",apagado()?"Apagado en Citaly: por ahora no se puede cambiar":act()===null?"No sabemos si está prendido. Cerrá esta pantalla y volvé a abrirla":act()===false?"En pausa: no le contesta a nadie":"Contesta lo que sabe y te pregunta lo demás",'<label class="toggle"><input type="checkbox" class="tg" id="awOn" aria-label="Asistente contestando"'+(apagado()||act()===null?" disabled":act()?" checked":"")+'><span></span></label>')
      +'<div class="waRw" style="display:block"><div><b>Cuando vos contestás</b><small>'+(dir?"Directo: sale apenas la escribís":"Confirmar: te enseña cómo va a salir antes de mandarla")+'</small></div><select id="awM" aria-label="Cuando vos contestás" style="width:100%;margin-top:8px"><option value="confirmar"'+(dir?"":" selected")+'>Confirmar antes de enviar</option><option value="directo"'+(dir?" selected":"")+'>Enviar directo</option></select></div>'
      +'<div class="waRw" style="display:block"><div class="waU" id="awU">'+esc(usoT())+'</div><small>Al llegar al tope el asistente se detiene, para que Meta no te cobre.</small></div></div>'
      +'<button id="awPersonalidad" class="btn alt" type="button" hidden>Personalidad del asistente</button>'
      +sec("apr","Lo que aprendió","Ver y borrar",'<div id="awR"><p class="mute small">Cargando…</p></div>')
      +sec("hab","Lo que les dice","Trato, pagos y preguntas",'<label for="awAt">¿Quién atiende?</label><input id="awAt" maxlength="40" placeholder="Ej: Marta, o el equipo" value="'+esc(ST.atiende||"")+'"><label for="awTr">¿Cómo les habla a tus clientes?</label><small id="awTrNota" hidden>Podés cambiar el trato en Personalidad del asistente.</small><select id="awTr">'+TRATO.map(function(t){return '<option value="'+t[0]+'"'+((ST.trato||"tu")===t[0]?" selected":"")+'>'+t[1]+'</option>'}).join("")+'</select><label for="awPg">¿Cómo te pueden pagar?</label><input id="awPg" maxlength="200" placeholder="Ej: SINPE Móvil, efectivo o tarjeta" value="'+esc(ST.pagos||"")+'"><p class="mute small" style="margin:4px 0 0">El asistente se lo dice así a tus clientes. Si lo dejás vacío, te pregunta a vos.</p><label>Preguntas que siempre te hacen</label><div id="awF"></div><button type="button" class="btn alt" id="awFm">+ Agregar una pregunta</button>'+((B.web&&B.web.faqs||[]).length?'<button type="button" class="btn alt" id="awFw">Traer las de mi página web</button>':"")+'<div class="err" id="awHe" role="alert"></div><button class="btn" id="awHs">Guardar</button>')
      +secAvi()
      +sec("des","Desconectar mi WhatsApp","",'<p class="mute small" style="margin-top:0">El asistente deja de contestar. De aquí se borran el permiso de Meta, los chats que tenía el asistente, lo que aprendió y las preguntas que esperan, y no se pueden recuperar. Tu WhatsApp Business sigue igual, con todos tus chats.</p><div class="err" id="awDe" role="alert"></div><button class="btn alt" id="awDx" style="color:var(--bad)">Desconectar</button>');
    Array.prototype.forEach.call($("awA").querySelectorAll("details"),function(d){d.ontoggle=function(){abiertas[d.dataset.k]=d.open;if(d.open&&d.dataset.k==="apr")aprendido()}});
    actualizarEstilo();
    if(abiertas.apr)aprendido();
    $("awOn").onchange=function(){if(guardando)return;
      var n=intento,valor=this.checked;guardando=true;lectura++;reflejaActivo(null);
      call("POST","ajustes",{activo:valor}).then(function(j){
        if(n!==intento||!vivo()||vista!=="panel")return;
        guardando=false;
        if(j.error==="no_es_dueno")return fuera();
        if(j.error==="no_conectado")return cargar();
        if(j.error||j.activo!==valor)toast("Verificando si el cambio quedó guardado.");
        return alDia()
      })};
    $("awM").onchange=function(){aj({modo:this.value},"Guardado ✓").then(function(){if(PEND)dibPend(true)})};
    var F=P.map(function(x){return {p:String(x&&x.p||""),r:String(x&&x.r||"")}});
    function leeF(){Array.prototype.forEach.call($("awF").querySelectorAll(".awFx"),function(d,i){F[i]={p:d.querySelector("input").value,r:d.querySelector("textarea").value}})}
    function dibF(){$("awF").innerHTML=F.length?F.map(function(x,i){return '<div class="awFx"><input maxlength="160" aria-label="Pregunta '+(i+1)+'" placeholder="Pregunta" value="'+esc(x.p)+'"><textarea rows="2" maxlength="300" aria-label="Respuesta '+(i+1)+'" placeholder="Respuesta">'+esc(x.r)+'</textarea><button type="button" class="awDel" data-q="'+i+'">Quitar</button></div>'}).join(""):'<p class="mute small">Todavía no hay ninguna. Por ejemplo: «¿Tienen parqueo?».</p>';
      Array.prototype.forEach.call($("awF").querySelectorAll("[data-q]"),function(b){b.onclick=function(){leeF();F.splice(+b.dataset.q,1);dibF()}})}
    dibF();
    $("awFm").onclick=function(){leeF();if(F.length>=MAXF){$("awHe").textContent="Son "+MAXF+" como máximo.";return}F.push({p:"",r:""});dibF();var a=$("awF").querySelectorAll("input");a[a.length-1].focus()};
    if($("awFw"))$("awFw").onclick=function(){leeF();var n=0;(B.web.faqs||[]).forEach(function(x){var p=String(x&&x.q||"").trim().slice(0,160),r=String(x&&x.a||"").trim().slice(0,300);if(p&&r&&F.length<MAXF&&!F.some(function(y){return y.p.trim().toLowerCase()===p.toLowerCase()})){F.push({p:p,r:r});n++}});dibF();toast(n?"Se agregaron "+n+". Revisalas y tocá Guardar.":"Ya estaban todas")};
    $("awHs").onclick=function(){leeF();var L=F.map(function(x){return {p:x.p.trim(),r:x.r.trim()}}).filter(function(x){return x.p||x.r}),e=$("awHe");e.textContent="";
      if(L.some(function(x){return !x.p||!x.r})){e.textContent="Hay una pregunta sin respuesta, o una respuesta sin pregunta.";return}
      var datos={atiende:$("awAt").value.trim(),pagos:$("awPg").value.trim(),preguntas:L};
      if(!$("awTr").disabled)datos.trato=$("awTr").value;
      aj(datos,"Guardado ✓",e,this)};
    ataAvi();
    $("awDx").onclick=function(){var b=this;if(b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent="Tocá otra vez para desconectar";setTimeout(function(){if(b.isConnected&&!b.disabled){b.dataset.ok="";b.textContent="Desconectar"}},6000);return}
      var n=intento;b.disabled=true;b.textContent="Desconectando…";$("awDe").textContent="";
      call("POST","desconectar").then(function(j){if(n!==intento||!vivo())return;if(j.error?j.error!=="no_conectado":j.estado!=="desconectado"){b.disabled=false;b.dataset.ok="";b.textContent="Desconectar";$("awDe").textContent=errTxt(j.error||"servidor");return}
        var nota=Object.prototype.hasOwnProperty.call(META,j.meta)?META[j.meta]:"";toast("Desconectado ✓");limpiar();if(j.error){cargar();return}ST={conectado:false,motivo:nota?"":"dueno"};if(awaOff())apagadoSin();else conectar("",nota)})}}
  /* Aquí ya quedó desconectado siempre. Esto es lo que falta decir de Meta. */
  var META={sin_confirmar:"Tu número quedó desconectado de Citaly y el asistente ya no contesta. Meta no confirmó que soltó la conexión: revisá en tu WhatsApp Business, en la parte de cuenta y plataformas conectadas, si todavía sale Citaly, y quitala ahí.",
    cuenta_compartida:"Tu número quedó desconectado de Citaly y el asistente ya no contesta. Otro negocio usa esa misma cuenta de Meta, así que la conexión de la cuenta sigue para ese otro."};
  var MAXF=30;
  /* Guarda solo lo que cambia y se queda con lo que devuelve el Worker. Si falla, la pantalla vuelve a lo que estaba guardado. */
  function aj(o,ok,e,b){var n=intento,t0=b?b.textContent:"";if(b){b.disabled=true;b.textContent="Guardando…"}
    return call("POST","ajustes",o).then(function(j){if(n!==intento||!vivo())return;if(b){b.disabled=false;b.textContent=t0}
      if(j.error){if(j.error==="no_conectado"){cargar();return}if(j.error==="no_es_dueno")traer();if(e)e.textContent=errTxt(j.error);else{toast(errTxt(j.error));reAj(o)}return}
      if(Object.keys(o).some(function(k){return !(k in j)})){if(e)e.textContent=errTxt("servidor");else{toast(errTxt("servidor"));reAj(o)}return} // no se dice «guardado» si el Worker no lo devuelve
      delete j.activo;toma(j);dibCab();dibUso();var P=o.avisoTel?cod(j.avisoPendiente):null,falta=!!P&&P.tel===u4(o.avisoTel);
      if(!falta&&!Object.keys(o).every(function(k){return igual(k,o[k],j[k])&&(k!=="avisoTel"||j.avisoPendiente==null)})){if(e)e.textContent="No quedó guardado como lo pusiste. Revisalo y probá otra vez.";else{reAj(o);toast("No cambió: la pantalla te enseña cómo está ahora. Probá otra vez.")}return} // devolvió otra cosa: lo escrito no se borra
      reAj(o);toast(falta?"Falta un paso: mandá el código que ves aquí":ok)})}
  /* Lo que se pidió contra lo que quedó. El Worker junta los espacios, y del otro WhatsApp solo devuelve los últimos 4. */
  function limpio(x){return typeof x==="string"?x.replace(/[\u0000-\u001f\u007f\s]+/g," ").trim():null}
  function igual(k,a,b){
    if(k==="preguntas")return Array.isArray(b)&&a.length===b.length&&a.every(function(x,i){return !!b[i]&&limpio(x.p)===limpio(b[i].p)&&limpio(x.r)===limpio(b[i].r)});
    if(k==="avisoTel")return typeof b==="string"&&u4(a)===u4(b);
    return typeof a==="boolean"?a===b:limpio(a)===limpio(b)}
  /* Al guardar otro ajuste no se pierde lo que estaba escribiendo en «Lo que les dice». */
  function reAj(o){var q=function(){return $("awA")&&$("awA").querySelector('[data-k="hab"]')},v=q();dibAj();if(v&&q()&&!("atiende" in o))q().replaceWith(v);actualizarEstilo()}
  function aprendido(){if(APR){dibApr();return}if(cargando)return;cargando=1;var n=intento;
    call("GET","aprendido").then(function(j){cargando=0;if(n!==intento||!vivo()||!$("awR"))return;if(j.error){$("awR").innerHTML='<p class="small">'+esc(errTxt(j.error))+'</p>';return}if(!Array.isArray(j.aprendido)){$("awR").innerHTML='<p class="small">'+esc(errTxt("servidor"))+'</p>';return}APR=j.aprendido;dibApr()})}
  function dibApr(){if(!$("awR"))return;
    $("awR").innerHTML=APR.length?APR.map(function(x){return '<div class="awFx"><b>'+esc(x.p)+'</b><p class="mute small" style="margin:2px 0 0">'+esc(x.r)+'</p>'+(x.id!=null?'<button type="button" class="awDel" data-o="'+esc(x.id)+'">Borrar</button>':"")+'</div>'}).join(""):'<p class="mute small">Todavía nada. Cuando contestés algo, marcá «Guardar esta respuesta».</p>';
    Array.prototype.forEach.call($("awR").querySelectorAll("[data-o]"),function(b){b.onclick=function(){if(b.dataset.ok!=="1"){b.dataset.ok="1";b.textContent="¿Seguro? Tocá otra vez";setTimeout(function(){if(b.isConnected&&!b.disabled){b.dataset.ok="";b.textContent="Borrar"}},6000);return}
      var n=intento;Array.prototype.forEach.call($("awR").querySelectorAll("button"),function(x){x.disabled=true});
      call("POST","olvidar",{id:b.dataset.o}).then(function(j){if(n!==intento||!vivo())return;if(j.error||!Array.isArray(j.aprendido)){toast(j.error==="no_esta"?"Esa ya no estaba.":errTxt(j.error||"servidor"));APR=null;aprendido();return}APR=j.aprendido;dibApr();
        toast(APR.some(function(x){return x&&String(x.id)===b.dataset.o})?"No se borró: sigue en la lista. Probá otra vez.":"Borrada ✓")})}})}

  window.AWA={open:open};
})();
