/* Citaly · admin nuevo — ESTADO PÚBLICO (seguridad del 30 nov). Se usa en Más → Enlaces.
   est/{id} = {status, until}: copia de subs/{id}. Es lo único que leen las páginas sin sesión (reservas y web) para saber si el
   negocio está abierto, porque subs (correo del dueño, lo que paga) ya no se puede leer sin sesión.
   - ESTP.revisar(): SOLO LEE la colección est y la compara con subs (SUBS, que el admin ya tiene en vivo).
   - ESTP.sincronizar(): escribe SOLO en est/ lo que falta o no calza (lotes de 400). Se puede tocar las veces que sea: la segunda
     vez no escribe nada. No toca subs, biz ni pub.
   Un negocio SIN subs (sin mensualidad) recibe est = {status: null, until: null}: su página sale cerrada, igual que antes
   (antes la página leía subs, no lo encontraba y mostraba «cerrado»). Un est de un negocio que ya no existe solo se cuenta.
   estDe() está en nucleo.js (la misma copia que escriben todas las acciones del admin). */
var ESTP=(function(){
  function ms(u){return u&&typeof u.toMillis==="function"?u.toMillis():u==null?null:"?"+String(u)}
  function igual(h,w){var ks=Object.keys(h||{}).sort().join(",");return ks==="status,until"&&(h.status==null?null:h.status)===w.status&&ms(h.until)===ms(w.until)}
  function leer(){return db.collection("est").get().then(function(q){var m={};q.forEach(function(d){m[d.id]=d.data()});return m})}
  function ids(){var m={};Object.keys(SUBS).concat(Object.keys(BIZ)).forEach(function(id){m[id]=1});return Object.keys(m)}
  function comparar(E){var r={bien:[],falta:[],distinto:[],sobra:[],sinSubs:[]},todos=ids();
    todos.forEach(function(id){var h=E[id];if(!SUBS[id])r.sinSubs.push(id);if(!h)r.falta.push(id);else if(!igual(h,estDe(SUBS[id])))r.distinto.push(id);else r.bien.push(id)});
    Object.keys(E).forEach(function(id){if(todos.indexOf(id)<0)r.sobra.push(id)});
    return r}
  function revisar(){return leer().then(comparar)}
  function sincronizar(){return leer().then(function(E){var r=comparar(E),L=r.falta.concat(r.distinto),i=0;
    function lote(){if(i>=L.length)return Promise.resolve();var bt=db.batch();L.slice(i,i+400).forEach(function(id){bt.set(db.doc("est/"+id),estDe(SUBS[id]))});i+=400;return bt.commit().then(lote)}
    return lote().then(function(){return r})})}
  function nom(id){var b=BIZ[id];return b&&b.name?b.name:id}
  /* Texto del resultado para la pantalla (sync = true si se acaba de sincronizar) */
  function texto(r,sync){var mal=r.falta.length+r.distinto.length,h=sync?'<b>Listo.</b> Creados: <b>'+r.falta.length+'</b> · Corregidos: <b>'+r.distinto.length+'</b> · Ya estaban bien: <b>'+r.bien.length+'</b>'
      :(mal?'<b style="color:var(--bad)">'+mal+' por arreglar</b> ('+r.falta.length+' faltan, '+r.distinto.length+' no calzan) · ':'<b style="color:var(--ok)">Todo al día ✓</b> · ')+r.bien.length+' bien';
    if(!sync&&mal)h+='<br>Por arreglar: '+r.falta.concat(r.distinto).map(function(id){return esc(nom(id))}).join(", ")+'. Tocá «Sincronizar estado público».';
    if(r.sinSubs.length)h+='<br>Sin mensualidad (su página sale cerrada): '+r.sinSubs.map(function(id){return esc(nom(id))}).join(", ")+'.';
    if(r.sobra.length)h+='<br>Estado de negocios que ya no existen (no se toca): '+r.sobra.length+'.';
    return h}
  /* ---------- Planes de las páginas (Parte C): SOLO LEE ----------
     Desde las reglas del 30 nov, lo que el dueño o su equipo escribe en pub/<link> no puede dar más de lo que paga (pubPlanOk en
     firestore.rules). Las páginas que ya estaban así (de antes, o guardadas por el admin, que no pasa por esa regla) se arreglan solas
     la próxima vez que el dueño abre la app (syncPub) o guarda algo: la app recorta a su plan. Esto solo las lista.
     tierDe = tier() de la app (NO tierOf del admin, que cuenta plan "trial" como Nitro): sin subs → arranque. */
  function tierDe(s){if(!s)return "arranque";if(s.status==="trial")return "nitro";if(["arranque","turbo","nitro"].indexOf(s.tier)>=0)return s.tier;return s.plan==="mensual"?"arranque":"nitro"}
  function n(v){return Array.isArray(v)?v.length:v&&typeof v==="object"?Object.keys(v).length:typeof v==="string"?v.length:NaN}
  function g(o,k,d){return o&&typeof o==="object"&&Object.prototype.hasOwnProperty.call(o,k)?o[k]:d}
  function mapa(v){return !!v&&typeof v==="object"&&!Array.isArray(v)}
  function planMal(d,s){var T=["arranque","turbo","nitro"],r=T.indexOf(tierDe(s)),pr=!!s&&s.status==="trial",w=g(d,"web",{}),cap=g(d,"cap",{}),lim=[3,8,12][r],o=[];
    if(!mapa(w)){o.push("web rara");w={}}if(!mapa(cap)){o.push("sin topes (cap)");cap={}}
    var t=g(d,"tier","");if(T.indexOf(t)<0)o.push("sin plan escrito");else if(T.indexOf(t)>r)o.push("dice "+t);
    var f=g(cap,"fot",0);if(!(typeof f==="number"&&f>=1&&f<=lim))o.push("fotos: "+f+" (máx. "+lim+")");
    var v=g(cap,"vid",-1),vm=pr?6:[6,12,24][r];if(!(typeof v==="number"&&v>=0&&v<=vm))o.push("videos: "+v+" (máx. "+vm+")");
    var sv=n(g(d,"services",[])),sm=[10,40,200][r];if(!(sv<=sm))o.push(sv+" servicios (máx. "+sm+")");
    if(!(n(g(w,"reviews",[]))<=lim))o.push(n(g(w,"reviews",[]))+" reseñas");
    if(!(n(g(w,"faqs",[]))<=lim))o.push(n(g(w,"faqs",[]))+" preguntas");
    var es=g(w,"estilo","");if((r<2&&(es==="atrevido"||es==="elegante"))||(r<1&&(es==="glass"||es==="fresco")))o.push("estilo "+es);
    var ln=g(d,"lanes",1);if(!(typeof ln==="number"&&ln<=(r>=1?10:1)))o.push(ln+" cupos");
    if(!(n(g(d,"pros",[]))<=[0,5,10][r]))o.push(n(g(d,"pros",[]))+" personas");
    if(r<1&&("steps" in w||"why" in w||g(d,"home",false)!==false||n(g(d,"zones",[]))!==0||g(d,"dep",null)!==null||g(d,"quien",false)!==false))o.push("funciones de Turbo");
    return o}
  function planes(){var L=Object.keys(BIZ).filter(function(id){return BIZ[id]&&BIZ[id].slug}),i=0,out=[],nop=0;
    function uno(){if(i>=L.length)return Promise.resolve();var id=L[i++],sl=BIZ[id].slug;
      return db.doc("pub/"+sl).get().then(function(d){if(!d.exists){nop++;return}var x=d.data()||{};if(x.biz!==id)return;var m=planMal(x,SUBS[id]);if(m.length)out.push({id:id,m:m})},function(){nop++}).then(uno)}
    return Promise.all([uno(),uno(),uno(),uno()]).then(function(){return {mal:out,total:L.length,sinPag:nop}})}
  function textoPlanes(r){return (r.mal.length?'<b style="color:var(--bad)">'+r.mal.length+' página'+(r.mal.length===1?"":"s")+' muestra'+(r.mal.length===1?"":"n")+' más de lo que su plan permite</b> (de '+r.total+'). Se arreglan solas cuando el dueño abre la app o guarda algo.<br>'
      +r.mal.map(function(x){return esc(nom(x.id))+': '+esc(x.m.join(", "))}).join("<br>"):'<b style="color:var(--ok)">Todas las páginas están dentro de su plan ✓</b> ('+r.total+')')+(r.sinPag?'<br>Sin página o sin poder leerla: '+r.sinPag+' (ver «Revisar links»).':"")}
  return {revisar:revisar,sincronizar:sincronizar,texto:texto,comparar:comparar,planes:planes,textoPlanes:textoPlanes,planMal:planMal,tierDe:tierDe}
})();
