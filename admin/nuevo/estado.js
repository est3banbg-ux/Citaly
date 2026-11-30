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
  return {revisar:revisar,sincronizar:sincronizar,texto:texto,comparar:comparar}
})();
