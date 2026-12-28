"""Ayudas para probar Citaly Studio dentro de la página de reservas (r/studio/). Todo inventado: ningún negocio ni cliente real.
Studio va en un Shadow DOM con ids iguales a los de la página (#hrs, #days, #tel): por eso aquí siempre se busca desde #cstudio."""
from ayuda import *

SVC = [{"id": "a", "n": "Corte", "p": 6000, "d": 30, "ic": "img:tijeras"}, {"id": "b", "n": "Barba", "p": 4000, "d": 30, "ic": "img:navaja"},
       {"id": "c", "n": "Tinte", "p": 20000, "d": 60, "ic": "img:tinte"}]
PROS = [{"k": 0, "n": "Carlos", "sv": [], "days": []}, {"k": 1, "n": "Luis", "sv": ["a", "b"], "days": []}, {"k": 2, "n": "Ana", "sv": ["c"], "days": [4]}]
ANTES = ms_cr(BASE) - 86400000
Q = "#cstudio "


def studio(st=None, tier="nitro", pros=PROS, fotos=None, **extra):
    """Negocio inventado con Studio encendido. st = cambios a web.studio; None en una clave la quita."""
    s = dict({"v": 1, "on": True, "tema": "portada", "pal": "vitral", "eq": {}}, **(st or {}))
    kw = dict(type="barberia", name="Barbería Inventada", tagline="Cortes y barba, con cita", services=SVC, quien=True, quienAt=ANTES, pros=pros, lanes=max(x["k"] for x in pros) + 1,
              web={"studio": {k: v for k, v in s.items() if v is not None}})
    kw.update(extra)
    d = negocio_cr(**kw)[0]
    d["pub/prueba"]["tier"] = tier
    for fid, img in (fotos or {}).items():
        d["pub/prueba/fotos/" + fid] = {"img": img}
    return d


def abre(b, datos, ruta="/r/?n=prueba", espera=900, reglas=True, antes="", **kw):
    p = b.abrir(ruta, datos, antes=reloj() + antes, espera=espera, **kw)
    if reglas:
        activar_reglas(p)
    return p


def se_ve(p):
    return p.evaluate("()=>!!(window.CitalyStudio&&CitalyStudio.abierto)")


def lista(p):
    """Espera a que pase la entrada con el nombre del negocio."""
    p.wait_for_function("()=>{var h=document.getElementById('cstudio');return h&&!h.hidden&&!h.shadowRoot.getElementById('barre').classList.contains('ve')&&h.shadowRoot.querySelector('.pie .cta')}", timeout=15000)
    p.wait_for_timeout(300)


def arriba(p, cual):
    p.wait_for_function("(i)=>{var r=document.getElementById('cstudio').shadowRoot;return r.getElementById(i).classList.contains('up')&&!r.getElementById('barre').classList.contains('ve')}", arg=cual, timeout=15000)
    p.wait_for_timeout(250)


def persona(p, n):
    """Escoge a la persona por nombre, sin depender de cómo la acomode cada diseño."""
    ok = p.evaluate("""(n)=>{var r=document.getElementById('cstudio').shadowRoot,t=r.getElementById('tel').dataset.m,
      L=[...r.querySelectorAll(t==='portada'||t==='letrero'?'.caras button':'.pole>.st')],b=L.filter(x=>(x.getAttribute('aria-label')||'').indexOf(n)===0)[0];if(!b)return false;b.click();return true}""", n)
    p.wait_for_timeout(500)
    return ok


R = "document.getElementById('cstudio').shadowRoot"


def toca(p, t, n):
    """Lo mismo que `persona`, sin esperar: para llevar varias páginas a la vez."""
    p.evaluate("([s,n])=>[...%s.querySelectorAll(s)].find(x=>(x.getAttribute('aria-label')||'').startsWith(n)).click()" % R, [".caras button" if t in ("portada", "letrero") else ".pole>.st", n])


def ya(p, listo):
    """Espera a que los servicios terminen de abrir (True) o de cerrar (False)."""
    p.wait_for_function("k=>{const r=%s;return r.getElementById('book').classList.contains('up')===k&&!r.getElementById('barre').classList.contains('ve')}" % R, arg=listo, timeout=15000)


def cta(p):
    return p.inner_text(Q + "#pick .pie>.cta").replace("\xa0", " ")


def a_servicio(p):
    p.click(Q + "#pick .pie>.cta"); arriba(p, "book")


def servicio(p, i):
    p.click(Q + '#svs .sv[data-i="%d"]' % i); p.wait_for_timeout(200)


def horas(p):
    return p.evaluate("()=>[...document.getElementById('cstudio').shadowRoot.querySelectorAll('#hrs button')].map(b=>b.dataset.t)")


def dias(p):
    return p.evaluate("()=>[...document.getElementById('cstudio').shadowRoot.querySelectorAll('#days button')].map(b=>[b.dataset.s,!b.disabled])")


def dia_hora(p, d, h):
    p.click(Q + '#days button[data-s="%s"]' % d); p.wait_for_timeout(200)
    p.click(Q + '#hrs button[data-t="%s"]' % h); p.wait_for_timeout(200)


def a_repaso(p):
    p.click(Q + "#c2"); arriba(p, "rev")


def datos_cliente(p, nombre="Ana Pérez", tel="8888 7777", nota=""):
    p.fill("#cstudio #cli", nombre); p.fill("#s-you #tel", tel)
    if nota:
        p.fill("#nt", nota)
    p.wait_for_timeout(100)


def confirma(p, t=1500):
    p.evaluate("()=>{T0=0}"); p.click(Q + "#c4"); p.wait_for_timeout(t)


def reserva(p, quien, servicios, d, h, **kw):
    lista(p); persona(p, quien); a_servicio(p)
    for i in servicios:
        servicio(p, i)
    dia_hora(p, d, h); a_repaso(p); datos_cliente(p, **kw); confirma(p)


LETRAS = r"""(sel)=>{
 /* Los textos que no se ven completos dentro de `sel`. Letra por letra, siguiendo la inclinación, mira qué elemento está encima en el centro, a los lados, arriba y abajo;
    en las pastillas de la fecha revisa además los dos extremos y las cuatro esquinas. No cuenta lo escondido a propósito ni lo que ya salió por un lado. */
 var h=document.getElementById('cstudio'),R=h?h.shadowRoot:document,z=R.querySelector(sel),esc=z.getBoundingClientRect().width/z.offsetWidth,mal=[],past=new Map(),r=document.createRange(),n;
 if(!R.getElementById('ojo')){var s=document.createElement('style');s.id='ojo';s.textContent='*{pointer-events:auto!important}.st,.st>span{pointer-events:none!important}.st .pz,.st>span>*,.tarjetas .st>span{pointer-events:auto!important}';(h?R:document.head).appendChild(s)}
 function ve(e,x,y){var q=x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&R.elementFromPoint(x,y);return !!q&&(q===e||e.contains(q))}
 function hasta(a,b){return Math.hypot(b.x-a.x,b.y-a.y)}
 function oculto(e){if(e.offsetWidth<2||e.offsetHeight<2||e.closest('h1')&&e.closest('h1').offsetHeight<3||e.closest('style,script,svg,.gig,.lomo,.dos>i'))return true;
  for(var op=1,a=e;a&&a!==z;a=a.parentElement){var c=getComputedStyle(a);op*=+c.opacity;if(c.visibility==='hidden'||c.display==='none')return true}return op<.2}
 var w=document.createTreeWalker(z,NodeFilter.SHOW_TEXT);
 while(n=w.nextNode()){
  var e=n.parentElement,t=n.data,L=[];if(!t.trim()||oculto(e))continue;
  for(var i=0;i<t.length;i++){if(/\s/.test(t[i]))continue;r.setStart(n,i);r.setEnd(n,i+1);var q=r.getClientRects()[0];if(q&&q.width>=.5&&q.height>=2)L.push({c:t[i],x:q.left+q.width/2,y:q.top+q.height/2,w:q.width,dx:1,dy:0})}
  var alto=parseFloat(getComputedStyle(e).fontSize)*.22*esc;
  var M=(e.closest('.pole')||z).getBoundingClientRect();if(!L.length||L.every(function(p){return p.x<Math.max(0,M.left)||p.x>Math.min(innerWidth,M.right)}))continue;
  for(i=1;i<L.length;i++){var a=L[i-1],b=L[i],m=hasta(a,b);if(b.x>a.x&&Math.abs(b.y-a.y)<b.x-a.x){a.dx=b.dx=(b.x-a.x)/m;a.dy=b.dy=(b.y-a.y)/m}}
  var tapado=false,x=L.map(function(p,i){var k=Math.min(p.w,L[i-1]?hasta(L[i-1],p):99,L[i+1]?hasta(p,L[i+1]):99)*.3,si=[[-k,0],[0,0],[k,0],[0,-alto],[0,alto]].every(function(d){return ve(e,p.x+p.dx*d[0]-p.dy*d[1],p.y+p.dy*d[0]+p.dx*d[1])});if(!si)tapado=true;return si?p.c:'['+p.c+']'}).join('');
  if(tapado)mal.push(e.tagName.toLowerCase()+' '+x);
  var em=e.closest('.st em');if(em)past.set(em,(past.get(em)||[]).concat([L]));
 }
 past.forEach(function(F,em){if(!em.classList.contains('dos'))F=[[].concat.apply([],F)];F.sort(function(a,b){return hasta(b[0],b[b.length-1])-hasta(a[0],a[a.length-1])});
  var L=F[0],a=L[0],b=L[L.length-1],w=em.offsetWidth/2,h=em.offsetHeight/2,rr=Math.min(h,parseFloat(getComputedStyle(em).borderTopLeftRadius)||0),u=2+rr*.293,x=(a.x-a.dx*a.w/2+b.x+b.dx*b.w/2)/2,y=(a.y-a.dy*a.w/2+b.y+b.dy*b.w/2)/2,o=F.length>1?F.reduce(function(s,l){return s+(-(l[0].x-x)*a.dy+(l[0].y-y)*a.dx)},0)/F.length/esc:0;
  if(![[w-2,0],[2-w,0],[w-u,h-u],[w-u,u-h],[u-w,h-u],[u-w,u-h]].every(function(q){var s=q[0]*esc,t=(q[1]+o)*esc;return ve(em,x+a.dx*s-a.dy*t,y+a.dy*s+a.dx*t)}))mal.push('pastilla '+em.textContent)});
 return mal}"""

# para revisar letras: un negocio que solo abre los domingos, y hoy es sábado 29. No hay campo hoy y la fecha sale larga: «dom 30, 10:00», la más ancha que puede salir
NOMBRES = ["Kendall", "Daniela", "Rafa", "Alejandra", "Maximiliano", "José Andrés"]
LARGOS = ["María de los Ángeles Rodríguez", "Maximiliano", "José Andrés Montealegre", "Alejandra", "Luis Diego Villalobos Mora", "Guillermina"]      # el primero trae 30 letras, lo más que admite la app
SABADO = datetime.datetime(2030, 6, 29, 7, 0)
DOMINGOS = [{"on": d == 0, "a": "10:00", "b": "17:00"} for d in range(7)]


def equipo(n, nombres=NOMBRES):
    return [{"k": i, "n": nombres[i], "sv": [], "days": []} for i in range(n)]


def con_fecha_larga(b, tema, pros, an=390, al=760, **kw):
    return b.abrir("/r/?n=prueba", studio({"tema": tema}, pros=pros, hours=DOMINGOS, base=SABADO, **kw), antes=reloj(SABADO), espera=0, ancho=an, alto=al, reducir=True)


LARGAS = [(360, 640), (844, 390), (768, 1024), (1280, 800)]
VE = """()=>{var r=document.getElementById('cstudio').shadowRoot,B=[...r.querySelectorAll('.pole .st>span b')].filter(x=>x.offsetWidth);return {f:Math.min(99,...B.map(x=>parseFloat(getComputedStyle(x).fontSize))),t:B.map(x=>x.textContent.replace(/\\s+/g,' '))}}"""


def revisa_largos(b, temas):
    """Nombres de hasta 30 letras y la fecha más ancha: nada cortado ni tapado, con y sin alguien escogido."""
    for tema in temas:
        for n, p in [(n, con_fecha_larga(b, tema, equipo(n, LARGOS), 320, 568)) for n in (2, 4, 6)]:      # se abre de una vez en el celular más angosto
            lista(p); m = p.evaluate(LETRAS, "#pick"); mal = [(320, m[:4])] if m else []
            for w, h in LARGAS:
                p.set_viewport_size({"width": w, "height": h}); p.wait_for_timeout(240); m = p.evaluate(LETRAS, "#pick")
                if m: mal.append((w, m[:4]))
                if n == 4 and w == 360 and tema != "letrero": v = p.evaluate(VE); b.ok("%s, 4 nombres largos en un celular de 360: salen completos y se leen (8 px o más)" % tema, v["t"] == LARGOS[:4] and v["f"] >= 8, v)
            b.ok("%s, %d nombres largos: ninguna letra cortada ni tapada, de 320 a 1280 px" % (tema, n), not mal, mal)
            p.set_viewport_size({"width": 320, "height": 568}); p.wait_for_timeout(250); persona(p, LARGOS[0]); p.wait_for_timeout(250); m = p.evaluate(LETRAS, "#pick")
            b.ok("%s, %d nombres largos: con la de 30 letras escogida tampoco" % (tema, n), not m, m); p.context.close()
