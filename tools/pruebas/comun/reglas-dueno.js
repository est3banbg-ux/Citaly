/* Imitación de las reglas de firestore.rules para lo que escribe un usuario CON sesión que no es el admin (la app del dueño,
   su equipo y el registro) en las colecciones nuevas de la seguridad del 30 nov:
   - est/{bid}: solo una copia exacta de status y until de subs/{bid} (estFiel en las reglas), y solo esas dos claves.
   - pub/{slug}: nunca más de lo que da el plan que sale de subs (pubPlanOk en las reglas: tier, cap, servicios, reseñas,
     preguntas, estilos, cupos, personas y lo de Turbo en Arranque).
   Se pega DESPUÉS de firebase-falso.js (comun/base.py). Revisa lo que quedaría escrito (en un lote, como getAfter: con lo que el
   mismo lote escribe en subs). Lo que las reglas rechazarían responde permission-denied y queda en window.__NEGADO_REGLAS.
   El admin (el correo de CITALY.admin) y la página sin sesión no pasan por aquí. window.__SIN_REGLAS = true la apaga.
   Es una imitación: no prueba el motor real de reglas (getAfter, igualdad de fechas con nanosegundos, límites de lecturas). */
(function(){
  var db=firebase.firestore(),NEG=window.__NEGADO_REGLAS=[];
  function D(){return window.__DB}
  function aplica(){var u=window.__USER,C=window.CITALY||{};return !window.__SIN_REGLAS&&!!u&&!(C.admin&&u.email===C.admin)}
  function has(o,k){return o!=null&&typeof o==="object"&&Object.prototype.hasOwnProperty.call(o,k)}
  function g(o,k,d){return has(o,k)?o[k]:d}
  function ts(v){return !!v&&typeof v.toMillis==="function"}
  function mismo(a,b){if(a==null||b==null)return a==null&&b==null;if(ts(a)||ts(b))return ts(a)&&ts(b)&&a.toMillis()===b.toMillis();return a===b}
  function despues(ops){var A=Object.assign({},D());ops.forEach(function(o){var p=o[1];
    if(o[0]==="delete")delete A[p];else if(o[0]==="set")A[p]=o[3]&&(o[3].merge||o[3].mergeFields)?Object.assign({},A[p]||{},o[2]):Object.assign({},o[2]);
    else A[p]=Object.assign({},A[p]||{},o[2])});return A}
  /* Reglas por colección: devuelve "" si se deja, o el motivo */
  var R={
    est:function(op,A,id){if(op[0]==="delete")return "est: borrar es solo del admin";
      var d=A["est/"+id],s=A["subs/"+id],ks=Object.keys(d||{});
      if(ks.some(function(k){return k!=="status"&&k!=="until"}))return "est: claves de más "+ks;
      if(!s)return "est: no existe subs/"+id;
      if(g(d,"status",null)!==g(s,"status",null))return "est: status "+g(d,"status",null)+" ≠ subs "+g(s,"status",null);
      if(!mismo(g(d,"until",null),g(s,"until",null)))return "est: until distinto de subs";
      return ""},
    /* = pubPlanOk(d) de firestore.rules: la página pública no da más de lo que el plan permite (getAfter de subs) */
    pub:function(op,A,slug){if(op[0]==="delete")return "pub: borrar es solo del admin";
      var d=A["pub/"+slug]||{},s=A["subs/"+g(d,"biz","")]||null,r=s?rango(tierDe(s)):0,pr=!!s&&g(s,"status",null)==="trial";
      var w=g(d,"web",{}),cap=g(d,"cap",{}),lim=r===2?12:r===1?8:3;
      if(w===null||typeof w!=="object"||Array.isArray(w))return "pub: web no es un mapa";
      if(cap===null||typeof cap!=="object"||Array.isArray(cap))return "pub: cap no es un mapa";
      var t=g(d,"tier","");if(["arranque","turbo","nitro"].indexOf(t)<0||rango(t)>r)return "pub: tier «"+t+"» más alto que el plan ("+["arranque","turbo","nitro"][r]+")";
      var fot=g(cap,"fot",0);if(!(typeof fot==="number"&&fot>=1&&fot<=lim))return "pub: cap.fot "+fot;
      var vid=g(cap,"vid",-1),vmax=pr?6:r===2?24:r===1?12:6;if(!(typeof vid==="number"&&vid>=0&&vid<=vmax))return "pub: cap.vid "+vid;
      if(!(tam(g(d,"services",[]))<=(r===2?200:r===1?40:10)))return "pub: "+tam(g(d,"services",[]))+" servicios";
      if(!(tam(g(w,"reviews",[]))<=lim))return "pub: reseñas";
      if(!(tam(g(w,"faqs",[]))<=lim))return "pub: preguntas";
      var es=g(w,"estilo","");if(r<2&&(es==="atrevido"||es==="elegante"))return "pub: estilo "+es;if(r<1&&(es==="glass"||es==="fresco"))return "pub: estilo "+es;
      var ln=g(d,"lanes",1);if(!(typeof ln==="number"&&ln<=(r>=1?10:1)))return "pub: lanes "+ln;
      if(!(tam(g(d,"pros",[]))<=(r===2?10:r===1?5:0)))return "pub: personas";
      if(r<1&&(has(w,"steps")||has(w,"why")||g(d,"home",false)!==false||tam(g(d,"zones",[]))!==0||g(d,"dep",null)!==null||g(d,"quien",false)!==false))return "pub: funciones de Turbo en Arranque";
      return ""}
  };
  /* = tierDe(s) y rango(t) de firestore.rules (mismo cálculo que tier() de la app) */
  function tierDe(s){return g(s,"status",null)==="trial"?"nitro":(["arranque","turbo","nitro"].indexOf(g(s,"tier",null))>=0?s.tier:(g(s,"plan",null)==="mensual"?"arranque":"nitro"))}
  function rango(t){return t==="nitro"?2:t==="turbo"?1:0}
  function tam(v){if(Array.isArray(v))return v.length;if(typeof v==="string")return Array.from(v).length;if(v&&typeof v==="object"&&!ts(v))return Object.keys(v).length;return NaN}
  window.__REGLAS_DUENO=R;
  function revisar(ops){if(!aplica())return null;var A=despues(ops),bad=[];
    ops.forEach(function(op){var seg=op[1].split("/");if(seg.length===2&&R[seg[0]]){var m=R[seg[0]](op,A,seg[1]);if(m)bad.push(m)}});
    if(!bad.length)return null;NEG.push(bad);var e=new Error("permission-denied");e.code="permission-denied";return e}
  var ob=db.batch.bind(db);
  db.batch=function(){var ops=[],real=ob(),bt={
    set:function(r,v,o){real.set(r,v,o);ops.push(["set",r.path,v,o]);return bt},
    update:function(r,v){real.update(r,v);ops.push(["update",r.path,v]);return bt},
    delete:function(r){real.delete(r);ops.push(["delete",r.path]);return bt},
    commit:function(){var e=revisar(ops);return e?Promise.reject(e):real.commit()}};return bt};
  var od=db.doc.bind(db);
  db.doc=function(p){var r=od(p),seg=String(p).split("/");if(!(seg.length===2&&R[seg[0]]))return r;
    var s=r.set,u=r.update,dl=r.delete;
    r.set=function(v,o){var e=revisar([["set",p,v,o]]);return e?Promise.reject(e):s.call(r,v,o)};
    r.update=function(v){var e=revisar([["update",p,v]]);return e?Promise.reject(e):u.call(r,v)};
    r.delete=function(){var e=revisar([["delete",p]]);return e?Promise.reject(e):dl.call(r)};
    return r};
})();
