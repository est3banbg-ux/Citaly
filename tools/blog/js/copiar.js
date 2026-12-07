/* Botón «Copiar» de las notas y del generador de mensajes (lo pega tools/gen-blog.mjs dentro de cada página).
   El botón lleva data-copiar="<id del texto>". Copia el texto tal como se ve: cada <br> es un salto de renglón.
   Primero navigator.clipboard; si no se puede (navegador viejo o sin permiso), el respaldo con execCommand; y si
   tampoco, deja el texto seleccionado para que la persona lo copie a mano. */
(function(){"use strict";
function texto(el){var c=el.cloneNode(true);[].forEach.call(c.querySelectorAll("br"),function(b){b.parentNode.replaceChild(document.createTextNode("\n"),b)});
  return c.textContent.replace(/[ \t]*\n[ \t]*/g,"\n").replace(/[ \t]{2,}/g," ").trim()}
function respaldo(t){var a=document.createElement("textarea"),ok=false;a.value=t;a.setAttribute("readonly","");a.style.cssText="position:fixed;top:0;left:0;opacity:0";
  document.body.appendChild(a);a.select();try{ok=document.execCommand("copy")}catch(e){}document.body.removeChild(a);return ok}
function copia(t){if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(t).then(function(){return true},function(){return respaldo(t)});
  return Promise.resolve(respaldo(t))}
function marca(el){try{var r=document.createRange(),s=getSelection();r.selectNodeContents(el);s.removeAllRanges();s.addRange(r)}catch(e){}}
window.CITALY_TEXTO=texto;
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-copiar]");if(!b)return;
  var el=document.getElementById(b.getAttribute("data-copiar")),caja=b.closest(".copiar"),av=caja&&caja.querySelector("[data-aviso]");if(!el)return;
  copia(texto(el)).then(function(ok){clearTimeout(b._t);
    if(ok){b.textContent="Copiado ✓";b.classList.add("ok");if(av)av.textContent="Mensaje copiado"}
    else{marca(el);b.textContent="Copialo a mano";if(av)av.textContent="No se pudo copiar solo: el texto quedó seleccionado"}
    b._t=setTimeout(function(){b.textContent="Copiar";b.classList.remove("ok");if(av)av.textContent=""},2000)})});
})();
