/* Citaly · recibo en imagen (9 dic 2026).
   Se baja SOLO cuando el dueño abre «Recibo» (index.html → reciboJs()): nada de esto pesa al abrir la app (regla 18).
   Todo se dibuja en el teléfono con <canvas>: la imagen no se sube ni se guarda en ningún lado.
   RECIBO.dibujar(v) → Promise<canvas> · RECIBO.blob(v) → Promise<Blob PNG>. v = reciboVista(j) de index.html:
     {neg, logo, acc, bg, pm, titulo, fecha, cli, items:[{n,p}], mas, extra:[[etiqueta,monto]], tot, pagos:[[método,monto]],
      ok, gracias, contacto, pie}   (textos y montos ya listos; aquí solo se acomodan)
   Colores: los de la marca del negocio (web.pal: a = acento, bg = fondo, pm = claro/oscuro; si no, su color). El acento va en la
   franja de arriba y el texto sobre ella sale blanco o negro según contraste. Sin emojis (en canvas cada teléfono los dibuja
   distinto): el visto de «Pagado» se dibuja con líneas. Nombres larguísimos: se parten en renglones y, si no caben, «…». */
(function(){
"use strict";
var W=1080,M=56,R=44,P=64,F='system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
var X0=M+P,CW=W-2*M-2*P; /* borde izquierdo del contenido y su ancho (840) */

/* ---------- colores ---------- */
function hx(c){c=String(c||"");return /^#[0-9a-f]{6}$/i.test(c)?[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)]:null}
function lum(r){var f=function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r[0])+.7152*f(r[1])+.0722*f(r[2])}
function mix(a,b,t){return [0,1,2].map(function(i){return Math.round(a[i]*(1-t)+b[i]*t)})}
function rgb(r,al){return al==null?"rgb("+r.join(",")+")":"rgba("+r.join(",")+","+al+")"}
function con(a,b){var x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
function tema(v){var acc=hx(v&&v.acc)||[108,76,245],bg=hx(v&&v.bg),pm=v&&v.pm,dark=pm==="dark"||(!pm&&!!bg&&lum(bg)<.18),T={dark:dark},i;
  if(dark){T.bg=bg&&lum(bg)<.18?bg:[14,16,21];T.card=mix(T.bg,[255,255,255],.07);T.ink=[244,245,247];T.mute=[163,169,181];T.line=mix(T.card,[255,255,255],.14);T.ok=[74,222,128];
    T.band=acc;for(i=0;i<8&&lum(T.band)<.06;i++)T.band=mix(T.band,[255,255,255],.18)}
  else{T.bg=bg&&lum(bg)>.75?bg:mix(acc,[255,255,255],.9);T.card=[255,255,255];T.ink=[20,22,27];T.mute=[100,106,118];T.line=[229,231,236];T.ok=[21,128,61];
    T.band=acc;for(i=0;i<8&&lum(T.band)>.5;i++)T.band=mix(T.band,[0,0,0],.16)}
  T.bink=con(T.band,[255,255,255])>=con(T.band,[17,17,17])?[255,255,255]:[17,17,17];
  return T}

/* ---------- texto ---------- */
function fnt(c,w,s){c.font=w+" "+s+"px "+F}
/* Parte el texto en renglones que caben en `max` px (las palabras larguísimas se parten por letras); con más de `n`, el último lleva «…» */
/* sin emojis en el lienzo (un nombre con 💈 se vería como un cuadrito en algunos teléfonos) */
function limpia(t){try{t=String(t).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu,"")}catch(e){}return t}
function lineas(c,t,max,n){t=limpia(String(t==null?"":t)).replace(/\s+/g," ").trim();if(!t)return [];
  var out=[],cur="",ws=t.split(" "),fit=function(s){return c.measureText(s).width<=max};
  for(var i=0;i<ws.length;i++){var w=ws[i],tr=cur?cur+" "+w:w;if(fit(tr)){cur=tr;continue}
    if(cur){out.push(cur);cur=""}
    /* por letras, contadas con Array.from: una letra como «𝐌» son dos unidades de texto y cortarla en medio dibuja un carácter roto */
    while(w&&!fit(w)){var a=Array.from(w),k=a.length;while(k>1&&!fit(a.slice(0,k).join("")))k--;out.push(a.slice(0,k).join(""));w=a.slice(k).join("")}
    cur=w}
  if(cur)out.push(cur);
  if(n&&out.length>n){out=out.slice(0,n);var l=out[n-1],q=l;while(q.indexOf(" ")>0&&!fit(q+"…"))q=q.slice(0,q.lastIndexOf(" ")); /* primero quita palabras enteras; si una sola no cabe, letras */
    if(!fit(q+"…")){var b=Array.from(l);while(b.length>1&&!fit(b.join("")+"…"))b.pop();q=b.join("")}out[n-1]=q.replace(/[\s,.;:·-]+$/,"")+"…"}
  return out}
/* tamaño de letra más grande (entre max y min) con el que `t` cabe en `w` px */
function cabe(c,t,peso,w,max,min){var s=max;fnt(c,peso,s);while(s>min&&c.measureText(t).width>w){s-=2;fnt(c,peso,s)}return s}
function rr(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}

/* ---------- logo ---------- */
function carga(src){return new Promise(function(ok){if(!src||typeof src!=="string"||!/^(data:image\/|https?:|\/|\.\.?\/)/i.test(src))return ok(null);
  var im=new Image(),t=setTimeout(function(){ok(null)},4000);
  if(/^https?:/i.test(src)&&src.indexOf(location.origin)!==0)im.crossOrigin="anonymous";
  im.onload=function(){clearTimeout(t);ok(im.naturalWidth?im:null)};im.onerror=function(){clearTimeout(t);ok(null)};im.src=src})}
function inicial(s){var m=String(s||"").trim().match(/[A-Za-zÁÉÍÓÚÑÜáéíóúñü0-9]/);return m?m[0].toUpperCase():"C"}

/* Dibuja todo (si `pinta`) y devuelve el alto que ocupa. Se corre dos veces: una para medir y otra para pintar. */
function dibuja(c,v,T,img,pinta,H){var y=M,cardY=M,cardH=H-92-cardY,i;
  /* fondo y tarjeta (con el alto que ya se midió) */
  if(pinta){c.fillStyle=rgb(T.bg);c.fillRect(0,0,W,H);
    c.save();if(!T.dark){c.shadowColor="rgba(16,24,40,.10)";c.shadowBlur=56;c.shadowOffsetY=18}c.fillStyle=rgb(T.card);rr(c,M,cardY,W-2*M,cardH,R);c.fill();c.restore()}
  /* franja de la marca: logo + nombre + «Recibo de pago» */
  var L=128,tx=X0+L+36,tw=W-M-P-tx;fnt(c,"800",54);var nm=lineas(c,v.neg||"Mi negocio",tw,2),nh=nm.length*62,th=nh+10+38,bandH=56+Math.max(L,th)+56;
  if(pinta){c.save();rr(c,M,cardY,W-2*M,cardH,R);c.clip();c.fillStyle=rgb(T.band);c.fillRect(M,cardY,W-2*M,bandH);c.restore();
    var cx=X0+L/2,cy=cardY+bandH/2;
    c.save();c.beginPath();c.arc(cx,cy,L/2,0,Math.PI*2);c.closePath();
    if(img){c.fillStyle="#fff";c.fill();c.clip();var s=Math.max(L/img.naturalWidth,L/img.naturalHeight),iw=img.naturalWidth*s,ih=img.naturalHeight*s;c.drawImage(img,cx-iw/2,cy-ih/2,iw,ih)}
    else{c.fillStyle=rgb(T.bink,.16);c.fill();fnt(c,"800",60);c.fillStyle=rgb(T.bink);c.textAlign="center";c.textBaseline="middle";c.fillText(inicial(v.neg),cx,cy+3)}
    c.restore();
    if(img){c.save();c.lineWidth=4;c.strokeStyle=rgb(T.bink,.28);c.beginPath();c.arc(cx,cy,L/2+2,0,Math.PI*2);c.stroke();c.restore()}
    var ty=cardY+(bandH-th)/2;c.textAlign="left";c.textBaseline="top";c.fillStyle=rgb(T.bink);fnt(c,"800",54);
    for(i=0;i<nm.length;i++)c.fillText(nm[i],tx,ty+i*62);
    fnt(c,"600",30);c.fillStyle=rgb(T.bink,.82);c.fillText(v.titulo||"Recibo de pago",tx,ty+nh+10)}
  y=cardY+bandH+52;
  /* fecha y cliente */
  var LW=168,VW=CW-LW;
  [["Fecha",v.fecha,1],["Cliente",v.cli,2]].forEach(function(r){if(!r[1])return;fnt(c,"600",32);var ls=lineas(c,r[1],VW,r[2]);
    if(pinta){c.textAlign="left";c.textBaseline="top";fnt(c,"600",26);c.fillStyle=rgb(T.mute);c.fillText(r[0],X0,y+5);fnt(c,"600",32);c.fillStyle=rgb(T.ink);ls.forEach(function(l,k){c.fillText(l,X0+LW,y+k*42)})}
    y+=ls.length*42+16});
  /* servicios */
  y+=18;if(pinta){c.fillStyle=rgb(T.line);c.fillRect(X0,y,CW,2)}y+=36;
  (v.items||[]).forEach(function(it){fnt(c,"600",34);var pw=it.p?c.measureText(it.p).width:0;fnt(c,"500",34);var ls=lineas(c,it.n,CW-(pw?pw+40:0),2);
    if(pinta){c.textBaseline="top";c.textAlign="left";c.fillStyle=rgb(T.ink);ls.forEach(function(l,k){c.fillText(l,X0,y+k*44)});
      if(it.p){fnt(c,"600",34);c.textAlign="right";c.fillText(it.p,X0+CW,y)}}
    y+=Math.max(1,ls.length)*44+18});
  if(v.mas>0){if(pinta){fnt(c,"500",28);c.fillStyle=rgb(T.mute);c.textAlign="left";c.textBaseline="top";c.fillText("y "+v.mas+" más",X0,y)}y+=46}
  (v.extra||[]).forEach(function(e){if(pinta){fnt(c,"500",30);c.textBaseline="top";c.textAlign="left";c.fillStyle=rgb(T.mute);c.fillText(e[0],X0,y);c.textAlign="right";fnt(c,"600",30);c.fillStyle=rgb(T.ink);c.fillText(e[1],X0+CW,y)}y+=46});
  /* total: el monto grande, que se achica si no cabe (montos de 8 cifras) */
  y+=8;if(pinta){c.save();c.strokeStyle=rgb(T.line);c.lineWidth=3;c.setLineDash([12,10]);c.beginPath();c.moveTo(X0,y);c.lineTo(X0+CW,y);c.stroke();c.restore()}y+=34;
  fnt(c,"700",34);var tl="Total",tlw=c.measureText(tl).width,ts=cabe(c,v.tot||"",800,CW-tlw-32,104,44);
  if(pinta){c.textBaseline="alphabetic";c.textAlign="left";fnt(c,"700",34);c.fillStyle=rgb(T.mute);c.fillText(tl,X0,y+ts*.92);fnt(c,"800",ts);c.fillStyle=rgb(T.ink);c.textAlign="right";c.fillText(v.tot||"",X0+CW,y+ts*.92)}
  y+=ts*1.12+22;
  /* cómo pagó */
  if((v.pagos||[]).length){if(pinta){fnt(c,"700",24);c.fillStyle=rgb(T.mute);c.textAlign="left";c.textBaseline="top";c.fillText(v.pagos.length>1?"FORMAS DE PAGO":"FORMA DE PAGO",X0,y)}y+=42;
    v.pagos.forEach(function(p){fnt(c,"600",30);var aw=c.measureText(p[1]).width;fnt(c,"500",30);var ls=lineas(c,p[0],CW-aw-40,1);
      if(pinta){c.textBaseline="top";c.textAlign="left";c.fillStyle=rgb(T.ink);c.fillText(ls[0]||"",X0,y);fnt(c,"600",30);c.textAlign="right";c.fillText(p[1],X0+CW,y)}y+=46})}
  /* sello «Pagado» */
  if(v.ok){y+=22;fnt(c,"800",36);var st="PAGADO",sw=c.measureText(st).width,bw=sw+56+44+28,bh=88,bx=(W-bw)/2;
    if(pinta){c.save();rr(c,bx,y,bw,bh,bh/2);c.fillStyle=rgb(T.ok,T.dark?.14:.09);c.fill();c.lineWidth=4;c.strokeStyle=rgb(T.ok);c.stroke();
      var ix=bx+28+22,iy=y+bh/2;c.beginPath();c.arc(ix,iy,22,0,Math.PI*2);c.fillStyle=rgb(T.ok);c.fill();
      c.beginPath();c.moveTo(ix-10,iy+1);c.lineTo(ix-3,iy+8);c.lineTo(ix+11,iy-8);c.lineWidth=5;c.lineCap="round";c.lineJoin="round";c.strokeStyle=rgb(T.dark?T.card:[255,255,255]);c.stroke();
      fnt(c,"800",36);c.fillStyle=rgb(T.ok);c.textAlign="left";c.textBaseline="middle";c.fillText(st,ix+22+20,iy+2);c.restore()}
    y+=bh+12}
  /* gracias y contacto del negocio */
  y+=30;fnt(c,"700",36);var gl=lineas(c,v.gracias||"",CW,2);
  if(pinta){c.textAlign="center";c.textBaseline="top";c.fillStyle=rgb(T.ink);gl.forEach(function(l,k){c.fillText(l,W/2,y+k*46)})}y+=gl.length*46;
  if(v.contacto){y+=12;fnt(c,"500",27);var cl=lineas(c,v.contacto,CW,2);if(pinta){c.fillStyle=rgb(T.mute);c.textAlign="center";c.textBaseline="top";cl.forEach(function(l,k){c.fillText(l,W/2,y+k*38)})}y+=cl.length*38}
  y+=60; /* fin de la tarjeta */
  /* pie discreto */
  if(pinta&&v.pie){fnt(c,"600",24);c.fillStyle=rgb(T.mute,.85);c.textAlign="center";c.textBaseline="middle";c.fillText(v.pie,W/2,y+46)}
  return y+92}

function lienzo(h){var cv=document.createElement("canvas");cv.width=W;cv.height=Math.ceil(h);return cv}
function hacer(v,img){var T=tema(v),m=lienzo(10),cm=m.getContext("2d"),H=dibuja(cm,v,T,img,false,0),cv=lienzo(H),c=cv.getContext("2d");dibuja(c,v,T,img,true,cv.height);return cv}
function dibujar(v){return carga(v&&v.logo).then(function(img){return hacer(v||{},img)})}
function aBlob(cv){return new Promise(function(ok,ko){try{cv.toBlob(function(b){b&&b.size?ok(b):ko(new Error("vacío"))},"image/png")}catch(e){ko(e)}})}
/* Si el logo viene de otro sitio sin permiso (CORS), el lienzo queda «manchado» y no se puede exportar: se repite sin logo */
function blob(v){return carga(v&&v.logo).then(function(img){return aBlob(hacer(v||{},img)).catch(function(e){if(!img)throw e;return aBlob(hacer(v||{},null))})})}
window.RECIBO={dibujar:dibujar,blob:blob,tema:tema,lineas:lineas,ancho:W};
})();
