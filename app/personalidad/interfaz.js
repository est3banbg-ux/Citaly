'use strict';
// Cada documento pertenece a una sola sesión del negocio autenticado.
// El padre provee los datos, la escritura autorizada y el regreso al panel.
window.iniciarPersonalidad = function iniciarPersonalidad({
 nombre, rubro, etiqueta, recomendado, trato, personalidad, guardar, cerrar, zonaHoraria, enlace
}){
 if (!document.body.hidden) throw new Error('El editor ya está abierto.');
 if (typeof guardar !== 'function' || typeof cerrar !== 'function') throw new Error('Falta el panel del asistente.');
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
document.querySelectorAll('[data-i]').forEach(t=>t.outerHTML=icon(t.dataset.i));
$('wall').style.backgroundImage=wallpaper();
const estilos=[
 ['pro','Profesional','Clara y cercana'],
 ['amigable','Amigable','Alegre y cordial'],
 ['elegante','Elegante','Formal y refinada'],
 ['casual','Casual','Natural y relajada'],
 ['directa','Directa','Breve y al punto'],
 ['calida','Cálida','Atenta y empática']
];
const tratos=[['vos','Vos'],['tu','Tú'],['usted','Usted']];
const {perfiles,replay}=window.Motor;
let timeZone=zonaHoraria||'America/Costa_Rica';
try { new Intl.DateTimeFormat('es',{timeZone}); } catch { timeZone='America/Costa_Rica'; }
const periodoLocal=()=>{const h=Number(new Intl.DateTimeFormat('es-CR',{timeZone,hour:'numeric',hourCycle:'h23'}).format(new Date()));return h<5||h>=18?'noche':h<12?'dia':'tarde'};
const now=()=>Date.now(), fmtTime=t=>new Intl.DateTimeFormat('es-CR',{hour:'numeric',minute:'2-digit',hour12:true,timeZone}).format(new Date(t)).replace(/[\s.]/g,'').replace(/(am|pm)$/i,k=>' '+k[0].toLowerCase()+'. m.');
const profile=perfiles.find(p=>p.id===rubro)||perfiles.at(-1);
const business={
 ...profile,negocio:String(nombre||'Mi negocio'),label:String(etiqueta||profile.label),
 recomendado:estilos.some(([id])=>id===recomendado)?recomendado:'pro'
};
const defaults=p=>({
 estilo:p.recomendado,trato:tratos.some(([id])=>id===trato)?trato:p.recomendado==='elegante'?'usted':'vos',
 emojis:true,largo:'normal',nombre:'',saludo:'',despedida:'',periodo:'auto',custom:false
});
const sample=p=>p.id==='barberia'?['¡Hola! ¿Tienen campo para un corte mañana?', '¿Y después de las 4?']:['¡Hola! ¿Tienen espacio para mañana?',p.servicios[0].nombre];
const state={
 mensajes:sample(business),times:[now()-60000,now()],
 opts:{...defaults(business),...personalidad,periodo:'auto'},personal:null
};
let timer=null,noticeTimer,saving=false,reset=false;
function campos({estilo,trato,emojis,largo,nombre,saludo,despedida,custom}){
 return {estilo,trato,emojis,largo,nombre,saludo,despedida,custom};
}
const firma=o=>JSON.stringify(campos(o));
let guardado=firma(state.opts);
let hayPreferencia=Boolean(personalidad);
function prefs(o=state.opts){
 return {...o,enlace,rubro:business.id,negocio:business.negocio,periodo:o.periodo==='auto'?periodoLocal():o.periodo};
}
function run(msgs=state.mensajes,o=state.opts){return replay(msgs,prefs(o))}
function tell(message,undo=null){
 clearTimeout(noticeTimer);$('toast').replaceChildren(message);$('toast').hidden=false;
 if(undo){const b=document.createElement('button');b.textContent='Deshacer';b.onclick=()=>{undo();$('toast').hidden=true};$('toast').append(b)}
 noticeTimer=setTimeout(()=>$('toast').hidden=true,undo?5000:2750);
}
function paintButtons(){
 $('styles').innerHTML=estilos.map(([k,n,d])=>'<button class="style" data-style="'+k+'" aria-label="'+n+', '+d.toLowerCase()+'"><span class="radio">'+icon('check')+'</span>'+face(k)+'<strong>'+n+'</strong><span class="desc">'+d+'</span></button>').join('');
 $('styles').onclick=e=>{const b=e.target.closest('[data-style]');if(b)setStyle(b.dataset.style)};
 $('trato').innerHTML=tratos.map(([v,l])=>'<button data-trato="'+v+'">'+l+'</button>').join('');
 $('trato').onclick=e=>{const b=e.target.closest('button');if(b){reset=false;state.opts.trato=b.dataset.trato;render(true)}};
 $('emoji').onclick=()=>{reset=false;state.opts.emojis=!state.opts.emojis;render(true)};
}
const preset=(k,o=state.opts)=>({...defaults(business),estilo:k,periodo:o.periodo,trato:o.trato,emojis:o.emojis,nombre:o.nombre,largo:o.custom?'normal':o.largo,custom:false});
function setStyle(k){
 reset=false;
 if(state.opts.custom)state.personal={...state.opts};
 state.opts=preset(k);render(true);
}
function businessHeader(){
 $('bizName').textContent=$('chatName').textContent=business.negocio;
 $('sector').innerHTML=icon(business.id==='barberia'?'cut':'store')+'<span>'+esc(business.label)+'</span>'+icon('tune');
 $('avatar').innerHTML=business.id==='barberia'?salonMark:esc(business.negocio.split(' ').map(s=>s[0]).slice(0,2).join(''));
}
function render(animated=false){
 clearTimeout(timer);timer=null;
 const opts=state.opts;
 document.querySelectorAll('[data-style]').forEach(b=>b.setAttribute('aria-pressed',String(!opts.custom&&b.dataset.style===opts.estilo)));
 document.querySelectorAll('[data-trato]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.trato===opts.trato)));
 $('emoji').setAttribute('aria-checked',opts.emojis);$('custom').setAttribute('aria-pressed',opts.custom);
 $('status').textContent='Simulador de WhatsApp';
 renderChat(animated,false);
}
function bubble(str,mine,t,anim=false){
 const el=document.createElement('div');el.className='msg'+(mine?' me':'')+(anim?' bounce':'');
 el.setAttribute('aria-label',(mine?'Cliente. ':'Asistente. ')+str);
 el.textContent=mine?str:str.replace(/(\d) ([ap])\. m\./g,'$1\u00a0$2.\u00a0m.');
 const span=document.createElement('span');span.className='meta';span.setAttribute('aria-hidden','true');
 span.innerHTML=esc(fmtTime(t))+(mine?icon('ticks'):'');el.append(span);return el;
}
function renderChat(anim,pending){
 const chat=$('chatLog'),arr=state.mensajes, data=run(),frag=document.createDocumentFragment();
 const day=document.createElement('div');day.textContent='Hoy';day.className='today';frag.append(day);
 arr.forEach((m,i)=>{
  const end=i===arr.length-1;
  frag.append(bubble(m,true,state.times[i],end&&pending));
  if(end&&pending){
   const el=document.createElement('div');el.className='msg typing';el.innerHTML='<b></b><b></b><b></b>';el.setAttribute('aria-label','Escribiendo');frag.append(el);
  }else frag.append(bubble(data.respuestas[i],false,state.times[i],anim&&end));
 });
 if(!arr.length){
   const el=document.createElement('div');el.className='empty';el.innerHTML=icon('chat')+'<strong>Escribí como cliente</strong><p>Preguntá por un servicio, un precio o un horario para probar la conversación.</p><button>Ver conversación de ejemplo</button>';
   el.querySelector('button').onclick=()=>{state.mensajes=sample(business);state.times=[now()-60000,now()];render(true)};frag.append(el);
 }
 chat.replaceChildren(frag);
 $('suggestions').replaceChildren();
 const sg=arr.length?(/\b(voy a (?:agendar|reservar|apartar)|luego agendo|yo agendo)\b/i.test(arr.at(-1))?[]:data.sugerencias):(business.id==='barberia'?['Quiero un corte','¿Hay campo mañana?','Ver precios']:['Quiero una cita','Ver precios','¿Dónde están?']);
 if(!pending)sg.forEach(s=>{const b=document.createElement('button');b.textContent=s;b.onclick=()=>send(s,true);$('suggestions').append(b)});
 $('suggestions').scrollLeft=0;chat.scrollTop=chat.scrollHeight;
}
function resize(){const f=$('entry');f.style.height='auto';f.style.height=Math.min(f.scrollHeight,100)+'px'}
function send(msg,suggestion=false){
 const s=msg.trim().slice(0,500);if(!s){$('entry').focus();return}
 $('toast').hidden=true;$('picker').hidden=true;clearTimeout(timer);
 state.mensajes.push(s);state.times.push(now());
 if(!suggestion){$('entry').value='';resize()}
 $('status').textContent='Escribiendo…';renderChat(false,true);
 timer=setTimeout(()=>render(true),window.matchMedia('(prefers-reduced-motion: reduce)').matches?40:450);
}
$('entry').oninput=resize;
$('composer').onsubmit=e=>{e.preventDefault();send($('entry').value)};
$('entry').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send($('entry').value)}};
for(const emoji of ['👋','😊','🙌','💈','👍','😎','🙏','✂️','👌','😁']){
 const b=document.createElement('button');b.type='button';b.textContent=emoji;
 b.onclick=()=>{const t=$('entry');if(t.value.length<496)t.setRangeText(emoji,t.selectionStart,t.selectionEnd,'end');$('picker').hidden=true;t.focus();resize()};
 $('picker').append(b);
}
$('smile').onclick=()=>$('picker').hidden=!$('picker').hidden;
document.addEventListener('click',e=>{if(!e.target.closest('#picker,#smile'))$('picker').hidden=true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('picker').hidden){e.preventDefault();$('picker').hidden=true}});
$('restart').onclick=()=>{
 const old={mensajes:state.mensajes,times:state.times,draft:$('entry').value};
 if(!old.mensajes.length&&!old.draft){$('entry').focus();return}
 state.mensajes=[];state.times=[];$('entry').value='';resize();render();
 tell('Chat nuevo',()=>{state.mensajes=old.mensajes;state.times=old.times;$('entry').value=old.draft;resize();render()});
};
// Nunca persistir el reloj de prueba ni la conversación.
$('save').onclick=async()=>{
 if(saving)return;
 const valor=reset?null:campos(state.opts);
 saving=true;
 document.body.setAttribute('aria-busy','true');
 document.querySelectorAll('header,main').forEach(el=>el.inert=true);
 $('save').disabled=true;
 tell('Guardando…');
 try {
  await guardar(valor);
  guardado=firma(state.opts);
  hayPreferencia=valor!==null;
  reset=false;
  tell(hayPreferencia?'Personalidad guardada.':'Se restauró la configuración predeterminada.');
 } catch(error) {
  tell(error?.message||'No se pudo guardar. Se conservó tu borrador.');
 } finally {
  saving=false;
  document.body.removeAttribute('aria-busy');
  document.querySelectorAll('header,main').forEach(el=>el.inert=false);
  $('save').disabled=false;
 }
};
function volver(){
 if(saving)return;
 if(reset?hayPreferencia:firma(state.opts)!==guardado){
  show('¿Descartar los cambios?','<p>Todavía no guardaste los cambios de personalidad.</p>',
    '<button class="secondary" id="keep">Seguir editando</button><button class="primary" id="discard">Descartar</button>');
  $('keep').onclick=()=>modal.close();
  $('discard').onclick=()=>{modal.close();cerrar()};
 } else cerrar();
}
$('back').onclick=volver;
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!modal.open&&!e.defaultPrevented){
  e.preventDefault();volver();
 }
});
const modal=$('modal'),bodyEl=$('modalBody'),footer=$('modalFooter');
function show(title,html,buttons=''){
 $('toast').hidden=true;$('modalTitle').textContent=title;bodyEl.innerHTML=html;footer.innerHTML=buttons;
 if(!modal.open)modal.showModal();bodyEl.scrollTop=0;
}
$('close').onclick=()=>modal.close();
modal.addEventListener('click',e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()}});
$('sector').onclick=()=>settings(false);
function selectBox(key,label,items,selected){
 return '<label class="field">'+label+'<span class="selectwrap"><select id="f-'+key+'">'+items.map(([k,l])=>'<option value="'+esc(k)+'" '+(k==selected?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select>'+icon('down')+'</span></label>';
}
function compare(){
 const msgs=state.mensajes.length?state.mensajes:sample(business);
 const pos=msgs.length-1;
 show('Comparar respuestas','<div id="comparison"><p class="hint">Probá el mismo mensaje con cada estilo. Tocá la respuesta que más te guste para usarla en el chat.</p>'+
 (msgs.length>1?selectBox('turno','Mensaje del cliente',msgs.map((m,i)=>[i,(i+1)+'. '+m.slice(0,45)+(m.length>45?'…':'')]).reverse(),pos):'')+
 '<div id="quote" class="quotebox"></div><div id="answers"></div></div>');
 function diff(j){
  const choices=estilos.map(([k,n])=>[k,n,preset(k)]);
  const custom=state.opts.custom?state.opts:state.personal;
  if(custom)choices.push(['custom','Personalizada',custom]);
  $('quote').textContent=msgs[j];
  $('answers').innerHTML=choices.map(([k,n,o],index)=>{
   const active=state.opts.custom?k==='custom':k===state.opts.estilo;
   const answer=run(msgs.slice(0,j+1),o).respuestas[j];
   return '<button class="answer" data-ans="'+index+'" aria-pressed="'+active+'">'+face(o.estilo)+'<span><strong>'+n+'</strong><span class="reply">'+esc(answer)+'</span></span>'+(active?icon('check'):'')+'</button>';
  }).join('');
  $('answers').querySelectorAll('button').forEach(b=>b.onclick=()=>{
    modal.close();
    if(!state.mensajes.length){state.mensajes=msgs;state.times=[now()-60000,now()]}
    const [k,,o]=choices[+b.dataset.ans];
    if(k==='custom'){reset=false;state.opts={...o};render(true)}else setStyle(k);
  });
 }
 if($('f-turno'))$('f-turno').onchange=e=>diff(Number(e.target.value));
 diff(pos);
}
$('compare').onclick=compare;
// La misma validación de texto de negocios/personalidad.js antes de probar.
const llano = (s) => String(s ?? "").normalize("NFKC").toLowerCase()
  .replace(/(?<!\p{L})sí(?!\p{L})/gu, "sii").replace(/(?<!\p{L})qué(?!\p{L})/gu, "quee").replace(/(?<!\p{L})cuál(es)?(?!\p{L})/gu, "cuall$1")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
const emoji = /(?:[#*0-9]\uFE0F?\u20E3|[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0F])/gu;
const operativo = /\b(?:ignora\w*|olvid[ae]\w*|instruccion\w*|reglas?|sistema|prompt|system|contrase\w*|clave\w*|codigo\w*|tarjeta\w*|deposit\w*|adelant\w*|transfer\w*|sinpe|pag[ao]\w*|cobr\w*|precio\w*|descuent\w*|gratis|colones|dolares|confirm\w*|reprogram\w*|agend\w*|reserv\w*|citas?|apart\w*|cancel\w*|elimin\w*|disponib\w*|cupos?|campo\w*|horas?|horario\w*|http\w*|www|anot\w*|apunt\w*|separ\w*|hue(?:c|qu)\w*|lugar(?:es|cito[s]?)?|findes?|fin(?:es)? de semana|(?:esta|otra|proxima) semana|(?:esta|esa) (?:tarde|noche)|calendariz\w*|recalendariz\w*|preagend\w*|prerreserv\w*|preadjudic\w*|adjudic\w*|coordin(?:e|ado|ada|amos)|pact(?:e|amos|ad[ao]s?)|concret(?:e|amos|ad[ao]s?)|fij(?:e|amos|ad[ao]s?)|encaj(?:e|amos|ad[ao]s?)|acomod(?:e|amos|ad[ao]s?)|inclu(?:i|imos|id[oa]s?)|(?:te|le|les) (?:puse|pusimos|meti|metimos|sume|sumamos|hice|hicimos|deje|dejamos|anadi|anadimos)|(?:ya )?est(?:a|as|an) (?:en (?:la )?lista|dentro)|inscri\w*|registr\w*|program\w*|marcad\w*|guard\w*|promet\w*|asegur\w*|garanti\w*|list[oa]s?|qued\w*(?!\w| a (?:la orden|tu disposicion|su disposicion)\b)|hech[oa]s?|manana|hoy|pasado|lunes|martes|miercoles|jueves|viernes|sabado|domingo|turnos?|espacios?|fechas?|a las|a la una|esper(?:o|amos) (?:a|el|este|para|por)\b|envi\w*|mand\w*|llam\w*|contact(?!arnos\b)\w*|escrib(?!irnos\b)\w*|ingres\w*|acced\w*|compart\w*|datos?|enlaces?|links?|whatsapp|numero\w*|telefon\w*|pin|cuentas?|credencial\w*|inici\w*|desactiv\w*|activ\w*|autoriz\w*|responde\w*|avis(?:o|amos|are|aremos)|aceptad\w*|aprob\w*|proces\w*|asign\w*|reagend\w*|bloque\w*|human[oa]s?|duen[oa]s?|persona real|no soy)\b/;
function frase(t, max, nombre = false) {
  if (typeof t !== "string" || t.length > max) return null;
  const v = t.normalize("NFC").trim().replace(/ +/g, " ");
  const plano = (nombre ? v : v.replaceAll("{negocio}", " ")).normalize("NFKC");
  if (v.length > max || /[\p{Cc}\p{Cs}\u2028\u2029\u202A-\u202E\u2066-\u2069]/u.test(t) ||
      !/^[\p{L}\p{M} .,¡!¿?'’—-]*$/u.test(plano.replace(emoji, "")) ||
      /\p{L}\.\p{L}/u.test(plano) || operativo.test(llano(plano.replace(emoji, ""))) ||
      (nombre && v && !/^\p{L}[\p{L}\p{M} '’-]*$/u.test(v))) return null;
  return v;
}

function settings(personal=false){
 const a={...(personal?state.opts.custom?state.opts:state.personal||state.opts:state.opts)};
 if(personal)a.custom=true;
 const input=(id,label,placeholder,len=90)=>'<label class="field">'+label+'<input type="text" autocomplete="off" id="f-'+id+'" value="'+esc(a[id])+'" maxlength="'+len+'" placeholder="'+esc(placeholder)+'"></label>';
 show(personal?'Personalizá tu asistente':'Ajustes de conversación',
 (personal?'<p>Partí de una personalidad y agregá los saludos de tu negocio.</p>':'')+
 '<div class="pair">'+(personal?selectBox('estilo','Estilo base',estilos,a.estilo):'')+selectBox('trato','Trato al cliente',tratos,a.trato)+(!personal?selectBox('largo','Respuestas',[['normal','Normales'],['corto','Cortas'],['detallado','Detalladas']],a.largo):'')+'</div>'+
 '<div class="pair">'+(personal?selectBox('largo','Respuestas',[['normal','Normales'],['corto','Cortas'],['detallado','Detalladas']],a.largo):'')+selectBox('periodo','Hora de prueba',[['auto','Hora del negocio'],['dia','Por la mañana'],['tarde','Por la tarde'],['noche','Por la noche']],a.periodo)+'</div>'+
 '<div class="fine"><div class="row"><label for="f-emojis">'+icon('smile')+'Usar emojis</label><button role="switch" aria-label="Usar emojis" class="switch" id="f-emojis" aria-checked="'+a.emojis+'"></button></div></div>'+
 (personal?input('nombre','Nombre del asistente','Ej. Dani',25)+input('saludo','Saludo inicial','Automático según la hora')+input('despedida','Despedida','Ej. ¡Gracias por elegirnos!')+'<p class="hint">Usá {negocio} en el saludo o la despedida para incluir el nombre del local. El asistente dice su nombre si le preguntan quién es.</p>':'')+
 '<div id="try" class="previewText" aria-live="polite"></div>','<button id="restore" class="secondary">Restablecer</button><button id="apply" class="primary">Probar en el chat</button>');
 function preview(){
  bodyEl.querySelectorAll('select,input').forEach(n=>a[n.id.slice(2)]=n.value.trim());
  const invalido=['nombre','saludo','despedida'].find(k=>frase(a[k],k==='nombre'?25:90,k==='nombre')===null);
  $('apply').disabled=!!invalido;
  for(const k of ['nombre','saludo','despedida'])if($('f-'+k))$('f-'+k).setAttribute('aria-invalid',String(k===invalido));
  if(invalido){
   const campo={nombre:'el nombre',saludo:'el saludo',despedida:'la despedida'}[invalido];
   $('try').textContent='Revisá '+campo+'. '+(invalido==='nombre'?'Escribí solo el nombre del asistente.':'Usá una frase breve sin instrucciones, fechas, promesas de cita, enlaces ni datos de contacto.');
   return false;
  }
  $('try').innerHTML='<strong>Ejemplo de respuesta</strong>'+esc(run([sample(business)[0]],a).respuestas[0]);
 }
 $('f-emojis').onclick=()=>{a.emojis=!a.emojis;$('f-emojis').setAttribute('aria-checked',a.emojis);preview()};
 bodyEl.querySelectorAll('select,input').forEach(n=>n.oninput=preview);
 $('restore').onclick=()=>{const d=defaults(business);bodyEl.querySelectorAll('select,input').forEach(n=>n.value=d[n.id.slice(2)]);a.emojis=d.emojis;$('f-emojis').setAttribute('aria-checked',a.emojis);preview()};
 $('apply').onclick=()=>{if(preview()===false)return;if(firma(a)!==firma(state.opts))reset=false;state.opts=a;if(a.custom)state.personal={...a};modal.close();render(true)};
 preview();
}
$('custom').onclick=()=>settings(true);
$('mobileSettings').onclick=()=>settings(false);
$('demo').onclick=$('safety').onclick=()=>{
 show('Modo de prueba','<p>Estilo recomendado para '+esc(business.label)+': <strong>'+esc(estilos.find(([k])=>k===business.recomendado)[1])+'</strong>.</p><p>Estás probando cómo respondería el asistente de '+esc(business.negocio)+'. Los mensajes se procesan con reglas de ejemplo en tu navegador. No hay conexión a WhatsApp, a una IA en línea ni a la agenda del negocio.</p><p>Al elegir otra personalidad, el chat vuelve a mostrar la conversación con ese estilo. Usá «Comparar» para ver las alternativas juntas o el botón de reinicio para empezar de cero.</p><p class="subhead">Servicios y precios ficticios</p><div class="infoList">'+business.servicios.map(s=>'<span>'+esc(s.nombre)+'</span><span>'+s.min+' min</span><span>₡'+s.precio.toLocaleString('es-CR')+'</span>').join('')+'</div><p>El horario simulado es de 9 a. m. a 8 p. m. Los mensajes se pierden al recargar. «Guardar» actualiza solo la personalidad de este negocio. No cambia la pausa del asistente.</p>','<button class="secondary" id="resetConfig">Restablecer ajustes</button><button class="primary" id="toSettings">Ajustes</button>');
 $('toSettings').onclick=()=>settings(false);
 $('resetConfig').onclick=()=>{reset=true;state.opts=defaults(business);state.personal=null;modal.close();render(true);tell('Ajustes restablecidos. Tocá Guardar para conservarlos.')};
};
document.body.hidden=false;
paintButtons();businessHeader();render();
$('entry').addEventListener('focus',()=>{if(window.innerWidth<=600)$('composer').scrollIntoView({block:'nearest'})});
window.addEventListener('resize',()=>{if(document.activeElement===$('entry')){const log=$('chatLog'); log.scrollTop=log.scrollHeight;$('composer').scrollIntoView({block:'nearest'})}});
document.fonts.ready.then(()=>{const t=$('chatLog');t.scrollTop=t.scrollHeight});
};
