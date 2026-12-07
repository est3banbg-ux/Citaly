/* Generador de mensajes de WhatsApp para citas (/herramientas/mensajes-whatsapp-para-citas/).
   Todo pasa en el navegador: no guarda nada (ni localStorage) ni manda nada a ningún lado. El texto se arma con nodos de
   texto (nunca innerHTML con lo que escribe la persona). Un campo vacío queda como [día], [hora]…; sin nombre del
   cliente, el saludo queda «¡Hola!». */
(function(){"use strict";
var $=function(id){return document.getElementById(id)},out=$("m-texto"),wa=$("m-wa");if(!out)return;
/* Lo que pone el mensaje cuando el campo está vacío */
var HUECO={negocio:"[negocio]",cliente:"",servicio:"[servicio]",dia:"[día]",hora:"[hora]",monto:"[monto]",sinpe:"[número SINPE]",titular:"[a nombre de]",nueva:"[nuevo día y hora]",link:"[link de reseña]"};
/* Cada tipo: qué campos usa y su texto de usted (u) y de vos (v) */
var T={
confirmar:{usa:["negocio","cliente","servicio","dia","hora"],
  u:"¡Hola, {cliente}! Le confirmamos su cita en {negocio}: {servicio}, el {dia} a las {hora}. Si necesita cambiarla, avísenos con tiempo. ¡Le esperamos!",
  v:"¡Hola, {cliente}! Te confirmamos tu cita en {negocio}: {servicio}, el {dia} a las {hora}. Si necesitás cambiarla, avisanos con tiempo. ¡Te esperamos!"},
antes:{usa:["negocio","cliente","servicio","hora"],
  u:"¡Hola, {cliente}! Le recordamos su cita de mañana en {negocio}: {servicio} a las {hora}. ¿Nos confirma que viene? Si no puede, avísenos para darle el campo a alguien más.",
  v:"¡Hola, {cliente}! Te recordamos tu cita de mañana en {negocio}: {servicio} a las {hora}. ¿Nos confirmás que venís? Si no podés, avisanos para darle el campo a alguien más."},
hoy:{usa:["negocio","cliente","servicio","hora"],
  u:"¡Hola, {cliente}! Hoy le esperamos a las {hora} en {negocio} para su cita de {servicio}. ¡Nos vemos!",
  v:"¡Hola, {cliente}! Hoy te esperamos a las {hora} en {negocio} para tu cita de {servicio}. ¡Nos vemos!"},
adelanto:{usa:["cliente","dia","hora","monto","sinpe","titular"],
  u:"¡Hola, {cliente}! Para apartar su cita del {dia} a las {hora} le pedimos un adelanto de {monto} por SINPE Móvil al {sinpe}, a nombre de {titular}. Cuando lo haga, nos manda el comprobante y su cita queda confirmada. El adelanto se rebaja del total.",
  v:"¡Hola, {cliente}! Para apartar tu cita del {dia} a las {hora} te pedimos un adelanto de {monto} por SINPE Móvil al {sinpe}, a nombre de {titular}. Cuando lo hagás, nos mandás el comprobante y tu cita queda confirmada. El adelanto se rebaja del total."},
mover:{usa:["cliente","dia","hora","nueva"],
  u:"¡Hola, {cliente}! Tuvimos un imprevisto y necesitamos mover su cita del {dia} a las {hora}. ¿Le sirve {nueva}? Disculpe la molestia.",
  v:"¡Hola, {cliente}! Tuvimos un imprevisto y necesitamos mover tu cita del {dia} a las {hora}. ¿Te sirve {nueva}? Disculpá la molestia."},
nollego:{usa:["cliente","hora"],
  u:"¡Hola, {cliente}! Hoy le esperábamos a las {hora} y no pudimos atenderle. ¿Todo bien? Si quiere, le buscamos otro campo esta semana.",
  v:"¡Hola, {cliente}! Hoy te esperábamos a las {hora} y no pudimos atenderte. ¿Todo bien? Si querés, te buscamos otro campo esta semana."},
campo:{usa:["cliente","dia","hora"],
  u:"¡Hola, {cliente}! Se nos liberó un campo el {dia} a las {hora}. ¿Lo quiere? Se lo aparto apenas me confirme.",
  v:"¡Hola, {cliente}! Se nos liberó un campo el {dia} a las {hora}. ¿Lo querés? Te lo aparto apenas me confirmés."},
resena:{usa:["cliente","servicio","link"],
  u:"¡Gracias por venir, {cliente}! Esperamos que le haya gustado su {servicio}. Si tiene un minuto, una reseña en Google nos ayuda muchísimo: {link}",
  v:"¡Gracias por venir, {cliente}! Esperamos que te haya gustado tu {servicio}. Si tenés un minuto, una reseña en Google nos ayuda muchísimo: {link}"}
};
var mil=function(d){return d.replace(/^0+(?=\d)/,"").replace(/\B(?=(\d{3})+(?!\d))/g,".")};
/* «5000», «₡ 5 000» o «₡5.000» → ₡5.000. Solo se le da forma a un número entero (solo dígitos, o con sus puntos de miles bien
   puestos); cualquier otra cosa («la mitad», «5000.00», «12.5») queda tal como se escribió: un monto no se adivina. */
function monto(s){var t=s.replace(/[₡¢\s]/g,"");return /^\d+$/.test(t)||/^\d{1,3}(\.\d{3})+$/.test(t)?"₡"+mil(t.replace(/\D/g,"")):s}
function sinpe(s){var d=s.replace(/\D/g,"");return /^[\d\s-]+$/.test(s)&&d.length===8?d.slice(0,4)+"-"+d.slice(4):s}
function val(k){var e=$("f-"+k),s=e?e.value.replace(/\s+/g," ").trim():"";return k==="monto"&&s?monto(s):k==="sinpe"&&s?sinpe(s):s}
function elegido(n){var r=document.querySelector('input[name="'+n+'"]:checked');return r?r.value:""}
function arma(){var tipo=T[elegido("tipo")]?elegido("tipo"):"confirmar",t=T[tipo],tx=t[elegido("trato")==="vos"?"v":"u"],cli=val("cliente");
  if(!cli)tx=tx.replace(", {cliente}!","!");
  var partes=tx.split(/\{(\w+)\}/),plano="";
  while(out.firstChild)out.removeChild(out.firstChild);
  /* «9:00 a. m.» + «.» del texto daría «a. m..»: si lo escrito ya termina en punto, el punto del texto sobra */
  partes.forEach(function(p,i){if(i%2===0&&/\.$/.test(plano)&&p.charAt(0)===".")p=p.slice(1);if(!p)return;if(i%2===0){out.appendChild(document.createTextNode(p));plano+=p;return}
    var v=val(p);if(v){out.appendChild(document.createTextNode(v));plano+=v}else{var s=document.createElement("span");s.className="hueco";s.textContent=HUECO[p];out.appendChild(s);plano+=HUECO[p]}});
  [].forEach.call(document.querySelectorAll("[data-f]"),function(f){f.hidden=t.usa.indexOf(f.getAttribute("data-f"))<0});
  /* un emoji partido al pegar hace fallar encodeURIComponent: el mensaje igual se arma y se puede copiar */
  if(wa){try{wa.href="https://wa.me/?text="+encodeURIComponent(plano)}catch(e){wa.href="https://wa.me/"}}
  out.setAttribute("data-plano",plano)}
document.addEventListener("input",function(e){if(e.target.closest&&e.target.closest("#m-herr"))arma()});
document.addEventListener("change",function(e){if(e.target.closest&&e.target.closest("#m-herr"))arma()});
arma();
})();
