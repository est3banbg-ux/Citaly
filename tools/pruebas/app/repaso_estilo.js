/* Revisor de estilo para prueba_repaso_estilo.py. Define window.REV = {vista(raíz), hoja(), grupo()}.
   Cada uno devuelve {mal:{tipo:[...]}, toque:[...], contraste:[...]}; "toque" y "contraste" son solo informe. */
(function(){
  var PERM=".cvL, .tl, .mapc, pre, textarea";
  var TOC="button, a[href], a.btn, input:not([type=hidden]), select, textarea, [role=button], .set, .chip";
  function cs(e){return getComputedStyle(e)}
  function vis(e){if(!e.getClientRects().length)return false;if(e.closest("details:not([open])")&&!e.closest("summary"))return false;var c=cs(e);if(c.visibility==="hidden"||+c.opacity===0)return false;var r=e.getBoundingClientRect();if(!(r.width>0&&r.height>0))return false;
    /* escondido dentro de algo que recorta (acordeón cerrado, max-height:0…) */
    for(var x=e.parentElement;x&&x!==document.body;x=x.parentElement){var xc=cs(x);if(xc.overflowX!=="visible"||xc.overflowY!=="visible"){var q=x.getBoundingClientRect();
      if(Math.min(r.right,q.right)-Math.max(r.left,q.left)<=1||Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)<=1){if(xc.overflowY==="hidden"||xc.overflowX==="hidden"||xc.overflowY==="clip")return false}}}
    return true}
  function txt(e){return (e.innerText||e.value||e.getAttribute("aria-label")||"").replace(/\s+/g," ").trim().slice(0,34)}
  function nom(e){var c=(typeof e.className==="string"?e.className:"").trim().split(/\s+/).slice(0,2).join(".");return e.tagName.toLowerCase()+(e.id?"#"+e.id:"")+(c?"."+c:"")+(txt(e)?" «"+txt(e)+"»":"")}
  function inter(a,b){return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))}
  function rgba(s){var m=/rgba?\(([^)]+)\)/.exec(s||"");if(!m)return null;var p=m[1].split(/[ ,\/]+/).filter(Boolean).map(parseFloat);return [p[0],p[1],p[2],p.length>3?p[3]:1]}
  function lum(c){var a=c.slice(0,3).map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]}
  function over(top,bot){var a=top[3];return [top[0]*a+bot[0]*(1-a),top[1]*a+bot[1]*(1-a),top[2]*a+bot[2]*(1-a),1]}
  /* color de fondo efectivo; null si hay imagen/degradado/foto de por medio (no se puede saber) */
  function fondo(e){var capas=[];for(var x=e;x;x=x.parentElement){var c=cs(x);if(c.backgroundImage&&c.backgroundImage!=="none")return null;var b=rgba(c.backgroundColor);
      if(b&&b[3]>0){capas.push(b);if(b[3]>=.99)break}}
    if(!capas.length||capas[capas.length-1][3]<.99){if(document.documentElement.classList.contains("hasbg")||document.getElementById("bgx"))return null;capas.push([255,255,255,1])}
    var r=capas.pop();while(capas.length)r=over(capas.pop(),r);return r}
  function ratio(e){var c=cs(e),f=rgba(c.color);if(!f)return null;var b=fondo(e);if(!b)return null;if(f[3]<1)f=over(f,b);var L1=lum(f),L2=lum(b);return (Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05)}
  function propio(e){for(var n=e.firstChild;n;n=n.nextSibling)if(n.nodeType===3&&n.textContent.trim())return true;return false}
  function nuevo(){return {mal:{},toque:[],contraste:[]}}
  function m(R,k,v){(R.mal[k]=R.mal[k]||[]).push(v)}
  var CANV=document.createElement("canvas").getContext("2d");

  /* En ciertos controles nativos, clientWidth ya descuenta el relleno.
     Medir la caja de contenido CSS, sin descontar los mismos píxeles dos veces. */
  function anchoTexto(e,c){
    var ancho=parseFloat(c.width);
    if(c.boxSizing==="border-box")ancho-=parseFloat(c.borderLeftWidth)+parseFloat(c.borderRightWidth)+parseFloat(c.paddingLeft)+parseFloat(c.paddingRight);
    return Math.min(e.clientWidth,ancho)
  }

  function comun(R,raiz){
    var todos=[].slice.call(raiz.querySelectorAll("*")),V=todos.filter(vis);
    V.forEach(function(e){var c=cs(e);
      /* fila que se desliza de lado */
      if((c.overflowX==="auto"||c.overflowX==="scroll")&&e.scrollWidth>e.clientWidth+1&&!e.matches(PERM)&&!e.closest(PERM))m(R,"desliza",nom(e)+" ("+e.scrollWidth+" > "+e.clientWidth+")");
      /* texto cortado o que se sale en botones, fichas, etiquetas y píldoras */
      if(e.matches("button, .btn, .chip, .pill, .fch, label, .hpill")&&!e.matches("select")&&txt(e)&&c.textOverflow!=="ellipsis"&&!e.querySelector("[style*=ellipsis]")){
        var hijoElip=[].some.call(e.querySelectorAll("*"),function(k){var kc=cs(k);return kc.textOverflow==="ellipsis"||kc.position==="absolute"||kc.position==="fixed"});
        if(!hijoElip&&e.scrollWidth>e.clientWidth+2&&e.clientWidth>0)m(R,"cortado",nom(e)+" ("+e.scrollWidth+" > "+e.clientWidth+")")}
      /* campo de texto con lo escrito cortado (solo textos cortos: uno largo puede correrse dentro del campo) */
      if(e.matches("input[type=text],input[type=number],input[type=tel],input[type=email],input:not([type])")){var t=e.value||e.placeholder||"";
        if(t&&t.length<=24){CANV.font=c.fontWeight+" "+c.fontSize+" "+c.fontFamily;var w=CANV.measureText(t).width,lib=anchoTexto(e,c);
          if(!isFinite(lib)||w>lib+1||e.scrollWidth>e.clientWidth+1)m(R,"entrada",nom(e)+" «"+t+"» ("+(w>lib+1?Math.round(w)+" > "+Math.round(lib):"desborde interno "+e.scrollWidth+" > "+e.clientWidth)+")")}}
      /* hora (input time): «08:00 AM» entero. El reloj de Chrome (~22 px) solo se cuenta con mouse: en el celular se esconde en Horario */
      if(e.matches("input[type=time]")&&e.value){CANV.font=c.fontWeight+" "+c.fontSize+" "+c.fontFamily;
        var w3=CANV.measureText("08:00 AM").width+4,ind=(matchMedia("(pointer:coarse)").matches&&e.closest(".hrow"))?0:24,lib3=e.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight)-ind;
        if(w3>lib3+1)m(R,"entrada",nom(e)+" la hora no cabe ("+Math.round(w3)+" > "+Math.round(lib3)+")")}
      if(e.matches("select")&&e.selectedIndex>=0){var o=e.options[e.selectedIndex];CANV.font=c.fontWeight+" "+c.fontSize+" "+c.fontFamily;var w2=CANV.measureText(o.text).width,lib2=e.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight)-18;
        if(o.text.length<=24&&w2>lib2+1)m(R,"entrada",nom(e)+" «"+o.text+"» ("+Math.round(w2)+" > "+Math.round(lib2)+")")}
      /* tocables pequeños (informe) */
      if(e.matches(TOC)&&!e.matches("input[type=checkbox],input[type=radio],input[type=range],.set *")&&!e.closest("nav.tabs .side")){var r=e.getBoundingClientRect();
        if(r.height<39.5&&innerWidth<1024&&e.matches("#favBar .fe, .onb .tk button, .ja .btn, .ja select, #hero .hrow a, .qa .btn, .zd .chip, #mdC .chip, .apTabs .chip"))m(R,"toque",nom(e)+" mide "+Math.round(r.height)+" px de alto (mínimo 40)");
        if(r.height<39.5)R.toque.push(nom(e).replace(/«.*»/,"«"+txt(e).slice(0,18)+"»")+" "+Math.round(r.height)+" px")}
      /* contraste (informe) */
      if(propio(e)&&!e.closest("[aria-hidden=true],.pi,svg,.tl")&&!e.matches("option,input,select,textarea,.pi")){var q=ratio(e);if(q){var fs=parseFloat(c.fontSize),big=fs>=24||(fs>=18.6&&+c.fontWeight>=700);
        if(q<(big?3:4.5))R.contraste.push(nom(e).replace(/«(.{0,22}).*»/,"«$1»")+" "+q.toFixed(1)+":1")}}
    });
    /* botón con texto que mide cero */
    todos.forEach(function(e){if(e.matches("button,.btn")&&e.getClientRects().length&&txt(e)){var r=e.getBoundingClientRect();if((r.width<1||r.height<1)&&cs(e).visibility!=="hidden")m(R,"cero",nom(e))}});
    /* tocables montados uno sobre otro */
    /* se mide la parte que SE VE: lo que quedó corrido fuera de una lista con scroll (p. ej. la conversación del asistente, bajo su
       encabezado) está recortado y no se monta encima de nada */
    function visR(e){var r=e.getBoundingClientRect(),o={left:r.left,top:r.top,right:r.right,bottom:r.bottom};
      for(var x=e.parentElement;x&&x!==document.body;x=x.parentElement){var xc=cs(x);if(xc.overflowX!=="visible"||xc.overflowY!=="visible"){var q=x.getBoundingClientRect();
        o.left=Math.max(o.left,q.left);o.top=Math.max(o.top,q.top);o.right=Math.min(o.right,q.right);o.bottom=Math.min(o.bottom,q.bottom)}}return o}
    var T=V.filter(function(e){return e.matches(TOC)&&cs(e).pointerEvents!=="none"&&!e.closest(".ajPg:not(.on)")}),RS=T.map(visR);
    for(var i=0;i<T.length;i++)for(var j=i+1;j<T.length;j++){if(T[i].contains(T[j])||T[j].contains(T[i]))continue;var a=inter(RS[i],RS[j]);
      if(a>6&&a>.04*Math.min(Math.max(0,RS[i].right-RS[i].left)*Math.max(0,RS[i].bottom-RS[i].top),Math.max(0,RS[j].right-RS[j].left)*Math.max(0,RS[j].bottom-RS[j].top)))m(R,"encima",nom(T[i])+" ⟷ "+nom(T[j]))}
    /* días de la semana en un renglón */
    [].forEach.call(raiz.querySelectorAll(".zd"),function(z){var d=[].filter.call(z.querySelectorAll("[data-d]"),vis);if(d.length===7){var t=d.map(function(x){return Math.round(x.getBoundingClientRect().top)});
      if(Math.max.apply(null,t)-Math.min.apply(null,t)>2)m(R,"dias",nom(z)+": los 7 días van en "+(new Set(t)).size+" renglones")}});
    /* Tus atajos: cuadrícula pareja (mismo ancho) */
    var fch=[].filter.call(raiz.querySelectorAll("#favBar .fch"),vis);if(fch.length>2){var ws=fch.map(function(x){return Math.round(x.getBoundingClientRect().width)});
      if(Math.max.apply(null,ws)-Math.min.apply(null,ws)>1)m(R,"atajos","los atajos no van parejos (anchos "+Math.min.apply(null,ws)+"–"+Math.max.apply(null,ws)+" px)")}
    /* Claro / Oscuro / Automático en un renglón parejo */
    var md=[].filter.call(raiz.querySelectorAll("#mdC [data-md]"),vis);if(md.length===3){var tp=md.map(function(x){return Math.round(x.getBoundingClientRect().top)}),ww=md.map(function(x){return Math.round(x.getBoundingClientRect().width)});
      if(Math.max.apply(null,tp)-Math.min.apply(null,tp)>1||Math.max.apply(null,ww)-Math.min.apply(null,ww)>1)m(R,"modo","Automático / Claro / Oscuro no van en un renglón parejo")}
    /* avisos («Guardado ✓…») arriba en el celular, no en medio de lo que se edita */
    var to=document.getElementById("toast");if(to&&innerWidth<1024){var tc=cs(to);if(tc.top==="auto"||parseFloat(tc.top)>innerHeight*.15)m(R,"aviso","el aviso sale abajo/en medio (top "+tc.top+", bottom "+tc.bottom+"): tapa lo que se edita")}
    return V}

  function barra(R,raiz,cont){
    var nav=document.querySelector("nav.tabs"),fab=document.getElementById("fab");if(innerWidth>=1024||!nav||!vis(nav))return;
    var tapas=[nav.getBoundingClientRect()];if(fab&&vis(fab)&&!fab.hidden)tapas.push(fab.getBoundingClientRect());
    if(cont)cont.scrollTop=cont.scrollHeight;else window.scrollTo(0,document.documentElement.scrollHeight);
    var hojas=[].filter.call(raiz.querySelectorAll("*"),function(e){return vis(e)&&(e.matches(TOC)||propio(e))&&!e.closest("nav.tabs,#fab,.nban,.toast,#toast,.sheet,#srch")&&cs(e).position!=="fixed"});
    hojas.forEach(function(e){var r=e.getBoundingClientRect();if(r.bottom<=0||r.top>=innerHeight)return;
      if(tapas.some(function(t){return inter(r,{left:t.left-2,right:t.right+2,top:t.top-4,bottom:innerHeight})>4}))m(R,"barra",nom(e)+" queda debajo de la barra o del «+» al final")});
    /* velo bajo la barra: tiene que cubrir desde arriba de la cápsula hasta el borde de abajo */
    var main=document.getElementById("main"),v=main&&getComputedStyle(main,"::after"),top=innerHeight-(v?parseFloat(v.height)||0:0);
    if(!v||v.content==="none"||v.position!=="fixed"||top>tapas[0].top-8||v.backgroundImage==="none")m(R,"velo","la franja bajo la barra no tiene velo (lo de atrás se lee)");
    if(cont)cont.scrollTop=0;else window.scrollTo(0,0)}

  window.REV={
    vista:function(raiz){var R=nuevo();raiz=raiz||document.querySelector(".view:not([hidden])")||document.body;
      if(document.documentElement.scrollWidth>innerWidth+1)m(R,"ancho","la página mide "+document.documentElement.scrollWidth+" px (pantalla "+innerWidth+")");
      comun(R,raiz);barra(R,raiz,raiz.classList.contains("ajPg")?raiz:null);return R},
    hoja:function(){var R=nuevo(),pn=document.querySelector("#sh .pn");if(!pn)return R;
      if(pn.scrollWidth>pn.clientWidth+1)m(R,"ancho","la hoja mide "+pn.scrollWidth+" px por dentro ("+pn.clientWidth+")");
      comun(R,pn);
      /* encabezado fijo: fondo propio a media lista y al final; el ✕ no tapa texto */
      var h=pn.querySelector(".nhd");
      [.5,1].forEach(function(f){pn.scrollTop=(pn.scrollHeight-pn.clientHeight)*f;if(!h)return;var c=cs(h),bc=rgba(c.backgroundColor),hr=h.getBoundingClientRect();
        var opaco=bc&&bc[3]>=.95;
        if(!opaco){var tx=[].filter.call(pn.querySelectorAll("*"),function(e){return !h.contains(e)&&propio(e)&&vis(e)&&inter(e.getBoundingClientRect(),hr)>20});
          if(tx.length)m(R,"encabezado",(f===1?"al final":"a media lista")+": «"+txt(h)+"» sin fondo, se lee por debajo: "+tx.slice(0,2).map(nom).join(", "))}
        var x=h.querySelector(".nclose");if(x){var xr=x.getBoundingClientRect(),en=document.elementFromPoint(xr.left+xr.width/2,xr.top+xr.height/2);if(en&&!x.contains(en)&&en!==x)m(R,"encabezado","el ✕ queda tapado por "+nom(en))}});
      /* botón principal (el de más abajo): se puede llevar a la vista y nada lo tapa */
      var pr=[].filter.call(pn.querySelectorAll(".btn:not(.sm):not(.alt):not(.ghost):not(.danger):not(.wa)"),vis).sort(function(a,b){return a.getBoundingClientRect().bottom-b.getBoundingClientRect().bottom}).pop();
      if(pr){pr.scrollIntoView({block:"nearest"});var r=pr.getBoundingClientRect(),pr2=pn.getBoundingClientRect(),en=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        if(r.bottom>Math.min(innerHeight,pr2.bottom)+1||r.top<Math.max(0,pr2.top)-1||(en&&en!==pr&&!pr.contains(en)))m(R,"principal","«"+txt(pr)+"» no se alcanza o queda tapado ("+Math.round(r.top)+"–"+Math.round(r.bottom)+", pantalla "+innerHeight+(en&&en!==pr&&!pr.contains(en)?", lo tapa "+nom(en):"")+")")}
      pn.scrollTop=0;return R},
    grupo:function(){var R=nuevo(),g=document.querySelector(".ajPg.on");if(!g||innerWidth>=1024)return R;var r=g.getBoundingClientRect();
      if(Math.abs(r.left)>1||Math.abs(r.top)>1||Math.abs(r.width-innerWidth)>1||Math.abs(r.height-innerHeight)>1)m(R,"grupo","la página del grupo no tapa la pantalla ("+[r.left,r.top,r.width,r.height].map(Math.round).join(", ")+")");
      [[innerWidth/2,30],[6,innerHeight/2],[innerWidth-6,innerHeight/3]].forEach(function(pt){var e=document.elementFromPoint(pt[0],pt[1]);if(e&&!g.contains(e)&&!e.closest("nav.tabs,#fab"))m(R,"grupo","en ("+pt.map(Math.round)+") se ve "+nom(e)+" en vez del grupo")});
      return R}
  };
})();
