"""Cada tipo de negocio de cfg.js está completo (28 nov 2026, al abrir Citaly a tatuajes y mascotas).
Para TODOS los tipos: ícono del rubro, servicios con ícono que existe en img/ic/, textos de fábrica (tpl), grupo de íconos
para el selector, logo y portada automáticos. Y la página web de un negocio de tatuajes y de mascotas se arma bien en las
tres plantillas (Clara, Pro y Clásica) con sus textos y su portada dibujada."""
import os, re, sys
from ayuda_web import Banco, armar, abrir, revisar
from comun.base import RAIZ

NUEVOS = {"tatuajes": "Tinta Viva Tattoo", "mascotas": "Peludos Grooming"}
ICONOS_NUEVOS = ["maquina_tatuar", "tinta_tatuaje", "boceto", "piercing", "pata", "tina_mascota", "corte_mascota", "cortaunas", "cepillo_mascota"]
DURS = [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240, 300, 360, 480]  # las que ofrece el editor de servicios de la app

with Banco() as b:
    p = abrir(b, armar())
    r = p.evaluate("""(DURS)=>{const mal=[],T=C.types;
      for(const k of Object.keys(T)){const t=T[k];
        if(!t.n||!t.ico)mal.push(k+": sin nombre o sin ícono de rubro");
        if(!/^<(img|svg)/.test(C.ico(t.ico||"")))mal.push(k+": el ícono del rubro "+t.ico+" no existe");
        if(!Array.isArray(t.svc)||!t.svc.length)mal.push(k+": sin servicios");
        for(const s of t.svc||[]){
          if(typeof s[0]!=="string"||!s[0])mal.push(k+": servicio sin nombre");
          if(typeof s[1]!=="number"||s[1]<0)mal.push(k+": precio raro en "+s[0]);
          if(DURS.indexOf(s[2])<0)mal.push(k+": "+s[0]+" dura "+s[2]+" min y esa duración no está en el editor");
          if(!/^<(img|svg)/.test(C.ico(s[3]||"")))mal.push(k+": el ícono "+s[3]+" de "+s[0]+" no existe")}
        const tp=C.tpl[k];
        if(!tp||!tp.tag||!tp.blurb||!Array.isArray(tp.faq)||tp.faq.length<3)mal.push(k+": le faltan textos de fábrica (tpl)");
        for(const n of Object.keys((tp&&tp.re)||{}))if(!(t.svc||[]).some(s=>s[0]===n))mal.push(k+": «ya le toca volver» nombra un servicio que no existe: "+n);
        if(!C.iconTypeGroups[k]&&k!=="otro")mal.push(k+": sin grupo de íconos para el selector");
        for(const g of C.iconTypeGroups[k]||[])if(!C.iconGroups.some(x=>x.id===g))mal.push(k+": grupo de íconos desconocido "+g);
        if(!C.coverOf(k,"",1200,"#6c4cf5"))mal.push(k+": sin portada")}
      for(const g of C.iconGroups)for(const n of g.ic)if(C.imgIcons.indexOf(n)<0)mal.push("grupo "+g.id+": el ícono "+n+" no está en imgIcons");
      for(const n of C.imgIcons)if(C.iconNames.indexOf("img:"+n)<0)mal.push("el ícono "+n+" no sale en el selector (iconNames)");
      return mal}""", DURS)
    b.ok("Todos los tipos de cfg.js están completos (ícono, servicios, textos, grupo de íconos, portada)", r == [], r[:8])
    tipos = p.evaluate("()=>Object.keys(C.types)")
    b.ok("Están los 15 tipos, con tatuajes y mascotas", len(tipos) == 15 and "tatuajes" in tipos and "mascotas" in tipos, tipos)
    imgs = p.evaluate("()=>C.imgIcons")
    faltan = [n for n in imgs if not os.path.exists(os.path.join(RAIZ, "img", "ic", n + ".png"))]
    b.ok("Todo ícono de imgIcons tiene su archivo en img/ic/", not faltan, faltan)
    sin_fuente = [n for n in ICONOS_NUEVOS if n not in imgs or not os.path.exists(os.path.join(RAIZ, "img", "ic", "src", n + ".svg"))]
    b.ok("Los 9 íconos nuevos están en el selector y tienen su fuente SVG", not sin_fuente, sin_fuente)
    feos = []
    for n in ICONOS_NUEVOS:
        svg = open(os.path.join(RAIZ, "img", "ic", "src", n + ".svg"), encoding="utf-8").read()
        if re.search(r"<script|<image|<foreignObject|href=|\son[a-z]+=|<text", svg, re.I) or set(re.findall(r"#[0-9a-fA-F]{3,6}\b", svg)) - {"#111", "#fff"}:
            feos.append(n)
    b.ok("Las fuentes SVG nuevas son solo dibujo en negro y blanco (sin guiones, enlaces, imágenes ni texto)", not feos, feos)
    pick = p.evaluate("()=>({tat:C.pickHtml('tatuajes','img:boceto'),mas:C.pickHtml('mascotas','img:pata'),bar:C.pickHtml('barberia','')})")
    b.ok("Selector de íconos: tatuajes y mascotas ven primero los suyos", 'data-ic="img:maquina_tatuar"' in pick["tat"] and 'data-ic="img:tina_mascota"' in pick["mas"])
    b.ok("Selector de íconos: el buscador encuentra con sinónimos (tattoo, perro, perforación)",
         p.evaluate("()=>['tattoo','perro','perforacion','uñas mascota'].every(q=>Object.keys(C.iconKw).some(n=>C.fz(q,n+' '+C.iconKw[n])))"))
    u = p.evaluate("()=>['barberia','salon','unas','spa','salud','tatuajes','mascotas','detailing','lavacar','taller','refri','otro','inventado','__proto__','constructor','',null].map(t=>{const x=C.unidad(t);return x?x.N:null})")
    b.ok("C.unidad: persona en los 6 rubros de personas, mascota en mascotas y nada (queda «carro») en el resto",
         u == ["Persona"] * 6 + ["Mascota"] + [None] * 10, u)
    p.context.close()

    # La página web de un negocio nuevo de cada rubro, tal como nace en el registro
    for tipo, nombre in NUEVOS.items():
        for layout in ("clara", None, "clasica"):
            p0 = abrir(b, armar())
            f = p0.evaluate("(t)=>({svc:C.types[t].svc.map((x,i)=>({id:'s'+(i+1),n:x[0],p:x[1],d:x[2],ic:x[3]})),tag:C.tpl[t].tag,blurb:C.tpl[t].blurb,faq:C.tpl[t].faq.map(x=>({q:x[0],a:x[1]}))})", tipo)
            p0.context.close()
            p = abrir(b, armar(layout=layout, type=tipo, name=nombre, services=f["svc"], tagline=f["tag"], blurb=f["blurb"], web={"faqs": f["faq"]}, logo=""))
            et = "%s · %s" % (tipo, layout or "pro")
            revisar(b, p, et)
            t = p.evaluate("()=>document.body.innerText")
            b.ok(et + ": salen el nombre y los servicios del rubro", nombre in t and all(s["n"] in t for s in f["svc"]), [s["n"] for s in f["svc"] if s["n"] not in t])
            b.ok(et + ": nada de carros en la página", not re.search(r"\b(carro|veh[ií]culo|lavado)\b", t, re.I), re.findall(r".{20}\b(?:carro|veh[ií]culo|lavado)\b.{20}", t, re.I)[:2])
            b.ok(et + ": el servicio sin precio dice «Consultar», no ₡0", tipo != "tatuajes" or ("Consultar" in t and "₡0" not in t))
            dib = p.evaluate("()=>[...document.querySelectorAll('img')].map(i=>i.currentSrc||i.src).concat([...document.querySelectorAll('*')].map(e=>getComputedStyle(e).backgroundImage)).filter(s=>s.indexOf('data:image/svg')>=0).length")
            b.ok(et + ": usa el logo o la portada dibujados del rubro (todavía no hay fotos de fábrica)", dib > 0, dib)
            ics = p.evaluate("()=>[...new Set([...document.querySelectorAll('img')].map(i=>i.getAttribute('src')||'').filter(s=>s.indexOf('/img/ic/')===0))]")
            b.ok(et + ": los íconos de servicio salen y sus archivos existen", len(ics) >= 3 and all(os.path.exists(os.path.join(RAIZ, s.lstrip("/"))) for s in ics), ics)
            p.context.close()
