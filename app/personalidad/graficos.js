'use strict';
const ICONS={
  flask:'<path d="M9 3h6M10 3v7L4 19a1.4 1.4 0 0 0 1.2 2h13.6a1.4 1.4 0 0 0 1.2-2l-6-9V3M7.5 14h9"/>',
  store:'<path d="M4 10v10q0 1 1 1h14q1 0 1-1V10M3.7 4.3A2 2 0 0 1 5.6 3h12.8a2 2 0 0 1 1.9 1.3L22 9a3.33 3.33 0 0 1-6.67 0 3.33 3.33 0 0 1-6.66 0A3.33 3.33 0 0 1 2 9zM9 21v-6h6v6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',right:'<path d="m9 6 6 6-6 6"/>',check:'<path stroke-width="2.4" d="m5 12 4.5 4.5L19 7"/>',x:'<path d="m6 6 12 12M6 18 18 6"/>',
  spark:'<path d="M10 4c1.5 6.2 2.3 7.2 8 8.5-5.7 1.2-6.5 2.3-8 8.5-1.2-6.2-2.2-7.3-8-8.5C7.8 11.2 8.8 10.2 10 4Z"/><path d="M18 2v6m-3-3h6M19 17v4m-2-2h4"/>',
  cut:'<circle cx="6" cy="6" r="3.2"/><circle cx="6" cy="18" r="3.2"/><path d="m8.3 8.3 12 12M8.3 15.7l12-12"/>',
  sliders:'<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  tune:'<path d="M5 3v9m0 5v4M12 3v2m0 5v11m7-18v10m0 5v3"/><circle cx="5" cy="14.5" r="2.2"/><circle cx="12" cy="7.5" r="2.2"/><circle cx="19" cy="15.5" r="2.2"/>',
  talk:'<path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.6c-1.4 0-2.8-.3-4-.9L3 21l1.6-5.1A8.5 8.5 0 1 1 20.5 11.5Z"/><path d="M8 10h8m-8 4h5"/>',
  smile:'<circle cx="12" cy="12" r="9.5"/><path d="M8 14q4 5 8 0M9 9h.01M15 9h.01" stroke-width="2.1"/>',
  wa:'<path stroke-width="1.95" d="M20.8 12A9 9 0 0 1 7.4 20L2 21.6l1.5-5.4A9.2 9.2 0 1 1 20.8 12Z"/><path fill="currentColor" stroke="none" d="M7.9 6.9q.7-.5 1.4.1l1.2 2.6q.1.6-.8 1.5-.4.4.1 1a8.6 8.6 0 0 0 3.1 2.6q.6.3.9-.2l.9-1.1q.2-.4.8-.1l2.1 1q.7.3.3 1.3c-.3 1.3-2 2.2-3.6 1.6-3.8-1-7.7-4.8-7.8-7.7 0-1.2.6-2 1.4-2.6"/>',
  columns:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M12 4v16"/>',
  restart:'<path d="M3 4v6h6M3.4 10a8.7 8.7 0 1 1 1.8 8"/>',
  shield:'<path d="M12 2c2 1.8 5 3 8 3.5v6c0 5.2-4.1 8.7-8 10.5-3.9-1.8-8-5.3-8-10.5v-6C7 5 10 3.8 12 2Z"/><path d="m8 12 2.8 2.8L16 9.6"/>',
  send:'<path fill="currentColor" stroke="none" d="M2.8 2.6q-1.1-.5-.9.9l2 7 10.5 1.4-10.5 1.6-2 7q-.2 1.4.9.9L22 12.9q1.3-.9 0-1.8Z"/>',
  ticks:'<path d="m1 12 4.5 4.5L15 6M9.5 14l2.5 2.5L22 6" stroke-width="2.1"/>',
  clock:'<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>',
  chat:'<path d="M6 4h12a3 3 0 0 1 3 3v8q0 3-3 3h-7l-7 4V7q0-3 2-3Z"/><path d="M8 9h9M8 13h6"/>',
  copy:'<rect x="4" y="4" width="12" height="13" rx="2"/><path d="M9 21h9a2 2 0 0 0 2-2V9"/>'
};
const icon=k=>'<svg aria-hidden="true" class="ico ico-'+k+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+ICONS[k]+'</svg>';
const salonMark='<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="#18171c"/><circle cx="50" cy="50" r="44" fill="none" stroke="#caab72" stroke-width="1.6"/><g stroke="#eac98f" fill="none" stroke-width="4" stroke-linecap="round"><circle cx="35" cy="65" r="8.4"/><circle cx="65" cy="65" r="8.4"/><path d="M41 59 71 25M59 59 29 25"/></g><path fill="#eac98f" d="m50 17 2.4 6L59 25l-6.6 2.4L50 34l-2.3-6.6L41 25l6.7-2zM41 82h18l-9 3Z"/></svg>';
const COLOR={
 pro:['#f1e7ff','#bd9aff','#7847ea','#5228a3','#302152'],
 amigable:['#fffbd3','#ffdb57','#ffab25','#eb7418','#562c23'],
 elegante:['#e1f6ff','#91cfff','#5c95f4','#2a51bb','#15274e'],
 casual:['#fff0c2','#ffb56a','#f87942','#dc503a','#482126'],
 directa:['#ddfff9','#7be6cd','#2fbda4','#127f81','#173838'],
 calida:['#ffe4f3','#ff9ec0','#f9568b','#d43362','#562039']};
let faceUid=0;
function face(id) {
 const [light,main,mid,edge,ink]=COLOR[id], u='p'+(++faceUid), fill=k=>'url(#'+u+k+')';
 const paint=(k,c)=>'<linearGradient id="'+u+k+'" x1="0" y1="0" x2=".35" y2="1">'+c.map((s,n)=>'<stop offset="'+n/(c.length-1)+'" stop-color="'+s+'"/>').join('')+'</linearGradient>';
 const eyes=[-1,1].map(d=>'<ellipse cx="'+(50+14*d)+'" cy="50" rx="3.8" ry="6.5" fill="'+ink+'"/><circle cx="'+(49+14*d)+'" cy="47.3" r="1.35" fill="#fff" opacity=".84"/>').join('');
 const closed='<path d="M29 52q6-10 13-1M58 51q7-9 13 1" stroke="'+ink+'" stroke-width="4.7" fill="none" stroke-linecap="round"/>';
 const blush='<g opacity=".5" fill="'+fill('blush')+'"><ellipse cx="25" cy="61" rx="12" ry="8"/><ellipse cx="75" cy="61" rx="12" ry="8"/></g>';
 const smile='<path d="M38 64Q50 76 62 64" fill="none" stroke="'+ink+'" stroke-linecap="round" stroke-width="4"/>';
 const happy='<path d="M32 62q18 3 36 0c-2 20-34 20-36 0Z" fill="'+ink+'"/><path d="M39 73q11-9 22 0-11 8-22 0" fill="#ff727b"/><path d="M35 62q15 2 30 0l-2 5q-13 3-26 0" fill="#fff"/>';
 const star=(x,y,s)=>'<path transform="translate('+x+' '+y+') scale('+s+')" fill="'+fill('gold')+'" d="M0-12Q2-2 11 0 2 2 0 12-2 2-11 0-2-2 0-12"/>';
 const scene={
 pro:eyes+smile+'<g fill="none" stroke="#302047" stroke-width="3.7"><circle cx="34" cy="49" r="12.4"/><circle cx="66" cy="49" r="12.4"/><path d="M46 47q4-3 8 0M22 46l-9-3M78 46l9-3"/></g><path d="M26 46q1-5 7-6M58 46q1-5 7-6" fill="none" stroke="#fff" stroke-width="2.3" opacity=".7" stroke-linecap="round"/>'+star(86,22,1.02)+star(94,34,.5),
 amigable:blush+closed+happy+'<path d="M25 40q4-6 10-6m30 0q6 0 10 6" fill="none" stroke="#93511b" stroke-width="2.8" stroke-linecap="round"/>',
 elegante:eyes+smile+'<g transform="rotate(-12 50 30)"><path d="m22 8 15 9L48 3l12 14L77 8l-7 19q-22-5-41 0Z" fill="'+fill('gold')+'"/><path d="M30 26Q46 21 69 26" stroke="#eda123" fill="none" stroke-width="5" stroke-linecap="round"/><g fill="#ffd069"><circle cx="22" cy="8" r="3"/><circle cx="48" cy="4" r="3.5"/><circle cx="77" cy="8" r="3"/></g><path d="m49 10 4 6-4 5-4-5" fill="#7b54e9"/></g>'+star(85,64,.9),
 casual:'<g transform="rotate(-6 50 50)"><path fill="'+fill('glass')+'" d="M9 40q15-4 37 0h8q21-4 37 0v5l-4 3q-2 15-16 15-13 0-17-16-4-3-8 0-4 16-17 16-14 0-16-15l-4-3Z"/><path d="m21 54 10-11m-4 14 12-14m25 10 9-10m-4 14 12-14" stroke="#fff" opacity=".28" stroke-width="3" stroke-linecap="round"/><path d="M39 68q14 7 24-4" fill="none" stroke="'+ink+'" stroke-width="4" stroke-linecap="round"/></g>',
 directa:eyes+'<path d="M30 38q6-5 12-2M57 38l13-2M39 65q12 8 23-2" stroke="'+ink+'" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M83 7 66 32l11-1-5 15 24-27-13 2 8-15Z" fill="'+fill('gold')+'" stroke="#fff5a4" stroke-width="1" stroke-linejoin="round"/>',
 calida:blush+closed+smile+'<path fill="'+fill('heart')+'" stroke="#f64778" stroke-width=".7" d="M75 31q-16-5-14-17 3-10 13-3 5-12 15-6 10 11-14 26Z"/><path d="M78 11q4-5 8-2" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" opacity=".7"/><path d="M14 33Q2 25 5 20q2-4 8 0 6-4 8 1t-7 12" fill="'+fill('heart')+'"/>'};
 return '<svg class="face" aria-hidden="true" viewBox="0 0 100 100"><defs><radialGradient id="'+u+'ball" cx=".37" cy=".25" r=".78"><stop stop-color="'+light+'"/><stop offset=".46" stop-color="'+main+'"/><stop offset=".83" stop-color="'+mid+'"/><stop offset="1" stop-color="'+edge+'"/></radialGradient><radialGradient id="'+u+'blush"><stop stop-color="#f14e60"/><stop offset="1" stop-color="#f14e60" stop-opacity="0"/></radialGradient>'+paint('gold',['#fff599','#ffce37','#f78b17'])+paint('heart',['#ff99b6','#ff386c','#e12055'])+paint('glass',['#413443','#222032','#101325'])+'</defs><circle cx="50" cy="52" r="40.5" fill="'+fill('ball')+'"/><path d="M19 36q13-23 40-19" stroke="white" stroke-width="3" opacity=".32" fill="none" stroke-linecap="round"/>'+scene[id]+'</svg>';
}
function wallpaper(){
 const marks=[
  '<path d="M5 20C-19 1-2-10 6 0 16-14 31 2 5 20Z"/>',
  ICONS.cut,
  '<path d="M2 16Q-2 4 11 3q14-1 11 13M0 16h4v8H0zm20 0h4v8h-4z"/>',
  ICONS.smile,
  '<path d="M0 1h29v6H0zm2 6v9m3-9v10m3-10v10m3-10v10m3-10v10m3-10v10m3-10v10m3-10v10m3-10v10"/>',
  '<path d="M3 3h15v9a7.5 7.5 0 0 1-15 0zM18 4q12 0 0 9M0 23h22M7 0q3-1 0-5m6 5q3-1 0-5"/>',
  '<path d="M2 2h20v20H2zM3 8h18M7 0v4M17 0v4M7 14l4 3 6-6"/>',
  '<path d="m-1 20 4-20 8 5 7-6 4 20Zm2-5 20-2"/><circle cx="11" cy="10" r="2"/>',
  ICONS.spark,
  '<rect x="0" y="4" width="26" height="18" rx="3"/><circle cx="13" cy="13" r="5"/><path d="M7 4l1-4h9l2 4M21 8h2"/>',
  '<path d="M0 2h23v14H10l-7 6v-6H0zM5 7h12M5 11h8"/>',
  '<path d="m0 7 25-9-6 25-8-9-6 4v-7zm6 4L20 3l-9 11"/>',
  '<path d="M10 18V2l13-4v16M11 8l11-3"/><ellipse cx="6" cy="18" rx="4" ry="3"/><ellipse cx="19" cy="14" rx="4" ry="3"/>',
  '<path d="M5 1h15v22H5zM0 1h25M0 23h25M6 11l13-8M6 20l13-8M7-2q6-8 11 0"/>',
  '<path d="M-1 3c0 6 11 5 11 0C14 7 23 9 24 1 24 21 9 12 11 8 8 15-1 15-1 3Z"/>',
  '<path d="m12-1 3 8 10 1-8 6 2 9-7-5-8 5 2-9-7-6 9-1Z"/>'
 ];
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="310" height="310" viewBox="0 0 310 310"><g stroke="#afa596" opacity=".27" fill="none" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round">';
 for(let j=0;j<6;j++)for(let i=0;i<6;i++){
   const n=j*6+i,x=25+i*51+(j%2)*10+(n*7%8),y=24+j*51+(i%2)*6;
   const a=(n*59)%81-40,k=(n*7+j*4)%marks.length,s=.69+(n*23%36)/100;
   svg+='<g transform="translate('+x+' '+y+') rotate('+a+') scale('+s+') translate(-10 -10)">'+marks[k]+'</g>';
   svg+='<g transform="translate('+(x-18)+' '+(y-19)+') rotate('+(a*3)+')">'+['<circle r="2.2"/>','<path d="M-3 0h6m-3-3v6"/>','<path d="m-3 1q3-6 6 0t6 0"/>','<path d="M-5-2l3 3m1-6 3 3"/>','<path d="M-2 0h1"/>'][n%5]+'</g>';
 }
 return 'url("data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg+'</g></svg>')+'")';
}
