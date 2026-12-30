/* Simulador aislado. Los servicios, personas, precios y horarios son ejemplos.
   No lee ni modifica ninguna agenda. Todas las decisiones dependen del historial. */
(() => {
  'use strict';
  const perfil = (id,label,negocio,recomendado,servicios,personal) => ({
    id,label,negocio,recomendado,
    servicios:servicios.map(([nombre,precio,min,pat]) => ({nombre,precio,min,pat})),personal
  });
  const perfiles = [
    perfil('barberia','Barbería','Barbería de ejemplo','pro',[
      ['Corte',6000,30,/\b(corte\w*|corta\w*|peluque\w*|pelado|pelo|cabello|degrad\w*|fade|taper|mullet|rapa\w*|maquina|desvanecido)\b/],
      ['Barba',4000,20,/\b(barba\w*|afeita\w*|bigote|barbita)\b/],
      ['Corte y barba',9000,50,/\b(combo|ambos|las dos cosas|completo|corte y barba)\b/],
      ['Corte infantil',5000,30,/\b(nino\w*|chiqui\w*|hijo|infantil|peque\w*)\b/]
    ],['Mateo','Andrés']),
    perfil('salon','Salón','Salón Jacaranda','elegante',[
      ['Corte',12500,45,/cort|pelo|cabello/],['Tinte',34000,90,/tinte|color|mecha/],['Peinado',16000,60,/peinad|peinar|blower|secado/]
    ],['Paula','Sofía']),
    perfil('unas','Uñas','Nácar Uñas','amigable',[
      ['Manicura',10000,45,/manic|unas|mani\b/],['Pedicura',12000,50,/pedic|pies|pedi\b/],['Uñas en gel',16500,75,/gel|semiperm/]
    ],['Meli','Ana']),
    perfil('spa','Spa','Spa Brisa','calida',[
      ['Masaje relajante',24000,60,/masaj|relaj/],['Facial',22000,50,/facial|rostro/],['Masaje de espalda',15000,30,/espalda/]
    ],['Inés','Carla']),
    perfil('consultorio','Consultorio','Consultorio Roble','pro',[
      ['Consulta general',30000,45,/consulta|valoraci|general/],['Control',20000,30,/control|seguimiento/],['Primera consulta',35000,60,/primera/]
    ],['Jimena','Daniel']),
    perfil('tatuajes','Tatuajes','Trazo Estudio','casual',[
      ['Valoración',5000,30,/valora|consulta|disen|idea/],['Tatuaje pequeño',35000,90,/tatu|tattoo|pequen/],['Retoque',20000,45,/retoque/]
    ],['Sam','Luis']),
    perfil('mascotas','Mascotas','Patitas Felices','calida',[
      ['Baño',12000,45,/bano|banar|banad/],['Corte',14000,45,/cort|pelo/],['Baño y corte',22000,90,/bano y corte|corte y bano|completo/]
    ],['Karla','José']),
    perfil('detailing','Detailing','Estudio Ámbar','directa',[
      ['Lavado',9000,45,/lav/],['Limpieza interior',26000,90,/interior|tapic|limpie/],['Pulido',48000,120,/pulid|pulir/]
    ],['Leo','Ariel']),
    perfil('taller','Taller','Taller Norte','directa',[
      ['Revisión',15000,45,/revis|diagnost/],['Cambio de aceite',32000,45,/aceite/],['Alineamiento',23000,60,/aline/]
    ],['Carlos','Fede']),
    perfil('polarizados','Polarizados','Cristal Claro','pro',[
      ['Polarizado completo',75000,120,/polariz|completo|vidrios/],['Parabrisas',35000,60,/parabris/],['Retiro de lámina',20000,45,/retir|quitar/]
    ],['Manuel','David']),
    perfil('otros','Otros','Estudio Aurora','pro',[
      ['Asesoría',15000,45,/asesor/],['Sesión',23000,60,/sesion/],['Seguimiento',12000,30,/seguim/]
    ],['Lía','Alex'])
  ];
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9:/ ]/g,' ').replace(/\s+/g,' ').trim();
  const crc = n => '₡'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  const horario = t => ((Math.floor(t/60)+11)%12+1)+(t%60?':'+String(t%60).padStart(2,'0'):'')+(t<720?' a. m.':' p. m.');
  const entre = (t,u,conj=' o ') => horario(t).replace((t<720)===(u<720)?/ [ap]\. m\.$/:/$^/,'')+conj+horario(u);
  const at = t => (Math.floor(t/60)%12===1?'a la ':'a las ')+horario(t);
  const oral = ['cero','una','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','once','doce'];
  const turno = s => {
    let z=s.replace(/\b(las?|tipo|sobre|despues de|antes de|desde) (una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\b/g,(_,a,b)=>a+' '+oral.indexOf(b))
      .replace(/\b(una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\b(?= y media| y cuarto| de la |$| am| pm)/g,x=>String(oral.indexOf(x)))
      .replace(/(\d+) y media\b/g,'$1:30').replace(/(\d+) y cuarto\b/g,'$1:15').replace(/\bmediodia\b/,'12:00');
    let m=z.match(/(?:\b(?:a las?|las?|tipo|despues de|antes de|a partir de|desde|hasta|sobre|como a|pasadas?|alas|a eso de las) |^|\b)([01]?\d|2[0-3])(?::([0-5]\d))?\s*(a ?m|p ?m|de la manana|de la tarde|de la noche)?\b/);
    if(!m) return null;
    const h=+m[1], mer=m[3]||'';
    if((h>12&&mer)||h===0&&mer) return null;
    return (mer.includes('manana')||mer.startsWith('a')?h%12:h>=1&&h<=8||mer&&h<12?h+12:h)*60+Number(m[2]||0);
  };
  function diaEn(s){
    const limpio=s.replace(/\b(?:de|en|por) (?:la|las) manana\b|\besta manana\b/g,' ');
    const d=limpio.match(/\b(pasado manana|manana|mnn|mnana|mna|mananita|hoy|hoy mismo|ahorita|lunes|martes|miercoles|jueves|viernes|sabado|domingo|finde|fin de semana)\b/);
    const fecha=s.match(/\b(?:el |dia )?(\d{1,2})( de (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)|\/\d{1,2}(?:\/\d{2,4})?)\b/);
    if(fecha) return 'el '+fecha[1]+fecha[2];
    if(!d) return /\b(esta tarde|esta noche|esta manana)\b/.test(s)?'hoy':'';
    return ({manana:'mañana',mnn:'mañana',mnana:'mañana',mna:'mañana',mananita:'mañana','pasado manana':'pasado mañana',hoy:'hoy',ahorita:'hoy',miercoles:'el miércoles',sabado:'el sábado',finde:'el sábado','fin de semana':'el sábado'})[d[1]] || 'el '+d[1];
  }
  function replay(mensajes,opciones={}) {
    const o=opciones||{};
    const perfil=perfiles.find(x=>x.id===o.rubro)||perfiles.at(-1);
    const p={...perfil,negocio:o.negocio||perfil.negocio}, serv=p.servicios;
    const i=Math.max(0,['pro','amigable','elegante','casual','directa','calida'].indexOf(o.estilo||p.recomendado));
    const tono=(...t)=>t[i]||t[0], v=(vos,tu,ud)=>o.trato==='usted'?ud:o.trato==='tu'?tu:vos;
    const te=v('te','te','le'), tu=v('tu','tu','su'), preferis=v('preferís','prefieres','prefiere');
    const corto=o.largo==='corto', detalle=o.largo==='detallado', emoji=s=>o.emojis?' '+s:'';
    const saludo=({tarde:'Buenas tardes',noche:'Buenas noches'})[o.periodo]||'Buenos días';
    const asistente=String(o.nombre||'').trim();
    let nombre='', dia='', servicio=null, personal='', opcionesHora=[], espera='', filtro=null,horaPedida=null;
    let sugerencias=[];
    const lista=(...items)=>{sugerencias=items.filter(Boolean).slice(0,3)};
    const completar=t=>String(t||'').trim().replaceAll('{negocio}',()=>p.negocio);
    const apertura=()=> {
      let n=nombre?', '+nombre:'';
      return completar(o.saludo)||tono('¡'+saludo+n+'!','¡Hola'+n+'! '+saludo+'.',saludo+n+'.','¡Pura vida'+n+'!','¡'+saludo+'!','¡'+saludo+n+'!')+emoji(tono('👋','😊','✨','🙌','👋','😊'));
    };
    // Solo texto: la vista previa no navega ni crea, cambia o cancela citas.
    const enlace=o.enlace;
    let invitado=false;
    const invitar=(frase='',repetir=false)=>{
      if(!enlace)return (frase?frase+'\n':'')+'Enlace de reservas pendiente de configurar.';
      if(invitado&&!repetir&&frase)return frase;
      invitado=true;
      const aqui=tono(
        v('Podés reservar','Puedes reservar','Puede reservar')+' aquí',
        '¡'+v('Elegí','Elige','Elija')+' '+tu+' hora aquí!',
        v('Reservá','Reserva','Reserve')+' '+tu+' cita aquí',
        v('Agendá','Agenda','Agende')+' por acá',
        'Reservas',
        v('Cuando gustés','Cuando gustes','Cuando guste')+', '+v('reservá','reserva','reserve')+' aquí'
      );
      return (frase?frase+'\n':'')+aqui+(aqui.endsWith('!')?' ':': ')+enlace;
    };
    const pedirDia=()=> {
      espera='dia'; lista('Mañana','El sábado','Hoy por la tarde');
      return tono('¿Para qué día '+v('buscás','buscas','busca')+' espacio?','¿Qué día '+te+' queda bien?','¿Qué día '+preferis+' para '+tu+' visita?','¿Qué día '+te+' sirve?','¿Qué día?','¿Cuándo '+te+' gustaría venir?');
    };
    const pedirServicio=()=> {
      espera='servicio'; lista(...serv.slice(0,3).map(x=>x.nombre));
      return p.id==='barberia'?tono('¿Sería solo corte o también barba?','¿Vamos con corte o con corte y barba?','¿Desea corte, barba o ambos?'.replace('Desea ',v('Deseás ','Deseas ','Desea ')),'¿Solo corte o le sumamos barba?','¿Corte, barba o ambos?','¿'+v('Te','Te','Le')+' gustaría solo corte o también barba?'):'¿Qué servicio '+te+' gustaría reservar?';
    };
    const ayuda=()=>lista('Quiero una cita','Ver precios','¿Dónde están?');
    const franjas=()=>[540,600,690,780,900,990,1080,1110,1140].filter(t=>t+(servicio?.min||30)<=1200 && !(dia==='hoy'&&((o.periodo==='tarde'&&t<840)||o.periodo==='noche'&&t<1110)));
    const horarios=(continuar=false)=>{
      const all=franjas();
      let libres=all.filter(t=>!filtro||filtro(t));
      const quien=personal?' con '+personal:'';
      if(!libres.length) {
        opcionesHora=[]; espera='dia'; filtro=null;
        if(!all.length){dia=''; lista('Mañana','El viernes','El sábado');return 'Por hoy ya no hay espacio. ¿Probamos con otro día?';}
        lista('Otro día','Mañana por la tarde','Ver todos los horarios');
        return 'En ese horario no hay espacio'+quien+'. ¿Probamos con otro día?';
      }
      const seleccion=filtro?libres.slice(0,2):[600,900,990,1080,...libres].filter((x,k,a)=>libres.includes(x)&&a.indexOf(x)===k).slice(0,2).sort((a,b)=>a-b);
      opcionesHora=seleccion; espera='hora';
      let [a,b]=seleccion;
      lista(...seleccion.map(t=>'A '+at(t).slice(2)),'Otro horario');
      const pref=dia[0].toUpperCase()+dia.slice(1), horas=b?entre(a,b):horario(a);
      const extra=detalle?' '+servicio.nombre+' · '+servicio.min+' min · '+crc(servicio.precio)+'.':'';
      if(!b) return pref+' queda un espacio '+at(a)+quien+' ¿'+v('Te','Te','Le')+' sirve?'+extra;
      const art=t=>Math.floor(t/60)%12===1?'la ':'las ';
      const en='a '+art(a)+entre(a,b,' o a '+art(b));
      const ambas=art(a)+entre(a,b,' y '+art(b));
      if(corto) return continuar?horas+' ¿Cuál '+te+' sirve?':pref+quien+', ¿'+horas+'?';
      const q=tono('¿Cuál '+te+' sirve?','¿Cuál '+te+' queda mejor?','¿Cuál '+preferis+'?','¿Cuál '+te+' va mejor?','¿Cuál '+preferis+'?','¿Cuál '+te+' queda más cómodo?');
      const lead=tono('tenemos espacio','hay campo','tenemos disponibilidad','hay campo','hay espacio','podemos '+v('atenderte','atenderte','atenderle'));
      if(continuar) {
        const trato=v('Te','Te','Le');
        return tono(
          'Claro, también nos quedan '+ambas+quien+(quien?'.':'')+' ¿'+trato+' sirve alguna?',
          '¡Sí! Hay campo '+en+quien+' ¿Cómo '+te+' quedan?',
          'Con gusto. Están disponibles '+ambas+quien+' ¿Alguna '+te+' conviene?',
          '¡De fijo! Hay campo '+en+quien+' ¿Cuál '+te+' va?',
          horas+quien+' ¿Cuál '+preferis+'?',
          'Claro que sí. ¿'+trato+' quedaría mejor venir '+en+quien+'?'
        )+extra;
      }
      if(i===4) return pref+quien+', '+horas+' ¿Cuál '+te+' sirve?'+extra;
      return pref+' '+lead+quien+' '+en+' '+q+extra;
    };
    const ofrecer=continuar=>invitar(horarios(continuar));
    const proponer=t=>{
      horaPedida=null; filtro=null; opcionesHora=[t]; espera='enlace';
      lista('Otro horario','Voy a agendar','Gracias');
      const bloque=servicio.nombre+' '+dia+' '+at(t)+(personal?' con '+personal+'.':'');
      const detalleServicio=corto?'':' '+crc(servicio.precio)+(detalle?' · '+servicio.min+' min':'')+'.';
      return invitar(bloque+detalleServicio,true);
    };
    const limpiar=()=>{
      opcionesHora=[]; espera=''; filtro=null; horaPedida=null;
      servicio=null; dia=''; personal=''; invitado=false;
    };
    const contestar=(s,primero)=>{
      if(/\b(?:(?:no (?:quiero|queremos|deseo|necesito|voy a|me interesa)|prefiero no|no quiero que me) (?:el |un |una |sacar una )?(?:link|enlace|cita|agendar\w*|reservar\w*|agendes|reserves|apartar\w*)|no (?:me |nos )?(?:pases?|envies?|mandes?|agendes?|reserves?|agenden|reserven)(?: (?:el |un )?(?:link|enlace))?|sin (?:el )?(?:link|enlace))\b/.test(s)){
        limpiar(); lista(); return 'Entendido. Quedamos a disposición si '+v('necesitás','necesitas','necesita')+' algo más.';
      }
      const si=/^(si|dale|ok|okey|okay|perfecto|confirmo|acepto|confirmar|hagale|listo|dele|de una|correcto|reservalo|reservela|adelante|agendalo|apuntame|claro|de acuerdo)\b/.test(s)&&!/(?:\bno\b|puedo|puede|podria|tengo que|si hay|si es|si tienen|si me|queria saber)/.test(s);
      const no=/^(no(?: gracias| por ahora| quiero| puedo| me sirve| me queda| por favor)?|mejor no|ya no|dejalo|olvidalo|nada)(?: gracias| muchas gracias| por favor)?$/.test(s)||/^no mantener mi cita/.test(s);
      const cancelar=/\b(cancel\w*|anul\w*|elimin\w*|borrar|no puedo ir)\b/.test(s);
      const cambiar=!/cambio de aceite/.test(s)&&/\b(cambi\w*|mov\w*|reagend\w*|reprogram\w*|pospon\w*|otra fecha|otro dia)\b/.test(s);
      const precio=/\b(precio\w*|cuant\w* (es|vale\w*|cuesta\w*|cobra\w*|sale\w*|seria|por|por el|me|el|la|un|son)|cuanto$|valor\b|costo\w*|costar\w*|tarifa\w*|plata|cuesta\w*|vale\w*|cobran|servicios|menu)\b/.test(s);
      const tiempo=/\b(dura\w*|demora\w*|tarda\w*|cuanto tiempo|cuantos minutos)\b/.test(s);
      let d=diaEn(s);
      const z=s.replace(/\b(?:el |dia )?\d{1,2}( de [a-z]+|\/\d{1,2}(?:\/\d{2,4})?)\b/g,m=>/( de la| de las)/.test(m)?m:'').replace(/\buna (?:cita|reserva|consulta)\b/g,'cita');
      let h=turno(z);
      let a=serv.filter(x=>x.pat.test(s));
      let elegido=a.at(-1);
      if(p.id==='barberia'&&a.includes(serv[0])&&a.includes(serv[1])&&elegido!==serv[3]) elegido=serv[2];
      if(p.id==='barberia'&&/sin barba|solo (el )?corte/.test(s)) elegido=serv[0];
      if(p.id==='mascotas'&&a.length>=2) elegido=serv[2];
      const persona=p.personal.find(x=>(' '+s+' ').includes(' '+norm(x)+' '));
      const reservar=/\b(cita\w*|reserv\w*|agend\w*|campo\w*|dispon\w*|espacio\w*|cupo\w*|hueco\w*|turno\w*|apartar|apunt\w*|ir|puedo pasar|libre\w*|sacar|horas|haya|primer\w* libre)\b/.test(s);
      if(/\b(voy a (?:agendar|reservar|apartar)|ya (?:agende|reserve|aparte)|luego (?:agendo|reservo|te aviso|les escribo)|despues (?:agendo|reservo|te aviso)|yo (?:agendo|reservo)|lo voy a pensar)\b/.test(s)&&!d&&!h&&!precio){
        limpiar(); lista(); return completar(o.despedida)||tono('¡Con mucho gusto! Si '+v('ocupás','necesitas','necesita')+' ayuda, aquí estamos.','¡Con gusto! Que '+v('tengás','tengas','tenga')+' un lindo día.','Con gusto. Quedamos a '+tu+' disposición.','¡Pura vida! Aquí estamos.','¡Con gusto!','Gracias por escribirnos. ¡Que '+v('tengás','tengas','tenga')+' un bonito día!')+emoji('😊');
      }
      if(p.id==='barberia'&&elegido===serv[3]&&!precio&&!d&&!h&&/atienden|reciben|tambien|hacen|cortan/.test(s)){
        servicio=elegido;
        return 'Sí, hacemos corte infantil. Cuesta '+crc(servicio.precio)+' y dura '+servicio.min+' minutos. '+(dia?ofrecer():pedirDia());
      }
      if(!/hablar|pasame|contactar|comunicarme|atencion/.test(s)&&(persona&&/^(sos|eres|es usted) /.test(s)||/\b(robot|humano|persona real|bot|ia|inteligencia artificial|automati\w*|asistente|quien (?:sos|eres|me|atiende|habla|es)|con quien (?:hablo|estoy|tengo el gusto)|(?:sos|eres) (?:el |la )?barber[oa])\b/.test(s))){
        ayuda(); return 'Soy '+(asistente?asistente+', ':'el ')+'asistente virtual de '+p.negocio+'. Puedo '+v('ayudarte','ayudarte','ayudarle')+' con precios, horarios y citas.';
      }
      if(/\b(hablar|pasame|contactar|comunicarme|atencion)\b/.test(s)&&(persona||/\b(persona|alguien|asesor|humana?|barbero|equipo|encargado|profesional)\b/.test(s))){
        ayuda(); return 'En esta demo no puedo pasar la conversación al equipo. Para hablar con alguien, '+v('escribí','escribe','escriba')+' al negocio directamente.';
      }
      if(/\b(donde|direccion|ubicacion|ubicados|ubicadas|llegar|mapa|waze|parqueo|parquear)\b/.test(s)){
        if(!sugerencias.length)ayuda();
        return /parqu/.test(s)?'No tengo información confirmada sobre el parqueo.':'La dirección de muestra es Plaza Central, local 4, San José. La ubicación real debe confirmarla el negocio.';
      }
      if(/\b(pago\w*|sinpe|tarjeta\w*|efectivo|pagar|deposito|adelanto|abono)\b/.test(s)){
        if(!sugerencias.length)ayuda(); return 'Para confirmar cómo pagar, '+v('consultá','consulta','consulte')+' directamente con el negocio. Esta demo no hace cobros.';
      }
      if(h===null&&!elegido&&(/\b(abren|cierran|cerrado|abierto|apertura|cierre|hasta que hora|a partir de que hora|a que hora trabajan|atienden|trabajan)\b/.test(s)||/\bhorarios?\b/.test(s)&&!dia&&!servicio&&!reservar&&!/otro/.test(s)&&!d)){
        lista('Quiero una cita','¿Qué servicios tienen?','¿Dónde están?'); return 'Abrimos todos los días de 9 a. m. a 8 p. m.'+(corto?'':' ¿'+v('Querés','Quieres','Quiere')+' reservar?');
      }
      if(cancelar||cambiar&&!/otro dia|otra fecha/.test(s)||/\b(ver mi cita|mi reserva|cuando es mi cita|cuando tengo|ya tengo cita|que hora tengo|a que hora es mi cita|quedo (la |mi )?cita|ya quedo|mi proxima cita)\b/.test(s)){
        limpiar(); lista('Gracias');
        return 'Para revisar o modificar una cita, '+v('entrá','entra','entre')+' a «Mi cita». Desde este chat no puedo confirmar cambios.';
      }
      if(no&&!d&&h===null&&!elegido&&!/otro|otra|tarde|temprano/.test(s)){
        limpiar(); lista(); return 'Está bien, no se reservó ningún espacio.';
      }
      if(/\b(link|enlace|url)\b/.test(s)&&!precio&&!tiempo&&!d&&h===null&&!elegido){
        lista('Voy a agendar','Gracias');return invitar();
      }
      if(precio||tiempo){
        if(persona)personal=persona;
        let x=elegido||(!/servicios|precios|tarifas|menu/.test(s)?servicio:null);
        if(!x){
          lista(...serv.slice(0,3).map(k=>k.nombre));
          const listaPrecios=serv.map(k=>k.nombre+' · '+crc(k.precio)+(detalle||tiempo?' · '+k.min+' min':'')).join('\n');
          return reservar?invitar(listaPrecios):listaPrecios;
        }
        servicio=x; if(d) dia=d;
        let dato=x.nombre+' · '+(tiempo&&!precio?x.min+' min':crc(x.precio)+(corto&&!tiempo?'':' · '+x.min+' min'))+'.';
        if(p.id==='barberia'&&!corto){
          const desc=x===serv[1]?'El arreglo de barba':x===serv[2]?'El combo de corte y barba':x===serv[3]?'El corte infantil':'El corte';
          dato=desc+(tiempo&&!precio?' dura ':tono(' cuesta ',' sale en ',' tiene un precio de ',' sale en ',' cuesta ',' cuesta ')+crc(x.precio)+' y dura ')+x.min+' minutos.';
        }
        if(!d&&opcionesHora.length&&!persona&&!elegido)return dato;
        return dato+' '+(dia?ofrecer():reservar?invitar(pedirDia()):pedirDia());
      }
      if(!(primero&&/^pura vida$/.test(s))&&/\b(gracias|pura vida|muy amable|excelente|genial|chao|adios|hasta luego|tuanis)\b/.test(s)&&!elegido&&!d&&h===null&&!reservar&&!persona){
        lista(); return completar(o.despedida)||tono('¡Con gusto!','¡Con mucho gusto!','Un placer atender'+v('te','te','le')+'.','¡Pura vida!','¡Con gusto!','¡Con todo gusto!')+emoji('😊');
      }
      if(persona)personal=persona;
      if(!dia&&!d&&servicio&&/que horarios|que horas tienen|cuando hay|que (?:campos|espacios) tienen|que dias (?:hay|tienen)/.test(s))d='mañana';
      if(/\b(cualquiera|me da igual|sin preferencia|quien sea|primero libre|primer disponible)\b/.test(s)) personal='';
      if(/quienes|quien corta|barberos|profesionales|con quien/.test(s)&&!persona){
        lista(...p.personal.map(k=>'Con '+k),'Cualquiera');return 'Están '+p.personal.join(' y ')+'. ¿Con quién '+preferis+'?';
      }
      if(espera==='servicio'&&/^[1-4]$/.test(s)&&serv[Number(s)-1]){elegido=serv[Number(s)-1];h=null;}
      if(opcionesHora.length&&/^(?:la |el )?(?:primer[ao]?|segund[ao]|1|2)(?: opcion| horario| por favor)?$/.test(s))h=opcionesHora[/segund|2/.test(s)?1:0]??null;
      let f=null;
      const otro=/otro horario|otra hora|otras horas|otra opcion|otro espacio|algo mas|otro campo|hay mas|ningun[ao]/.test(s);
      if(h!==null&&/despues|pasada|mas tarde que/.test(s)){const limite=h;f=t=>t>limite;h=null;}
      else if(h!==null&&/desde|a partir/.test(s)){const limite=h;f=t=>t>=limite;h=null;}
      else if(h!==null&&/antes|hasta|mas temprano que/.test(s)){const limite=h;f=t=>t<limite;h=null;}
      else if(/mas tarde|mas tardecito|mas noche/.test(s)){const lim=opcionesHora.at(-1)||900; f=t=>t>lim;}
      else if(/mas temprano/.test(s)){const lim=opcionesHora[0]||720;f=t=>t<lim;}
      else if(/\b(tarde|tardecita)\b/.test(s.replace(/buenas tardes?/g,''))) f=t=>t>=780&&t<1080;
      else if(/\bnoche\b/.test(s.replace(/buenas noches?/g,'')))f=t=>t>=1080;
      else if(/\b(temprano|en la manana|por la manana|esta manana|manana manana|primera hora)\b/.test(s)) f=t=>t<720;
      else if(otro){const prev=opcionesHora;f=t=>!prev.includes(t);}
      if(si&&!d&&h===null&&!f&&!elegido&&!persona&&(invitado||reservar||/confirm|apunta/.test(s))){
        lista('Voy a agendar','Otro horario');
        return invitar('La reserva se completa en la página.',true);
      }
      if(!elegido&&!reservar&&!d&&h===null&&!persona&&!f&&!cambiar&&!si&&!/horario|preferencia|cualquiera|da igual|quien sea/.test(s)){
        if(!s||/^(hola+|holi|buenas|buenos dias|buen dia|pura vida|saludos|que tal|buenas tardes|buenas noches|hey|mae|buenas buenas|como estas|mucho gusto|me llamo|soy |mi nombre es)/.test(s)){
          ayuda();return tono('¿En qué '+te+' puedo ayudar?','¿Cómo '+te+' ayudo hoy?','¿En qué podemos '+v('atenderte','atenderte','atenderle')+'?','¿Qué '+v('ocupás','necesitas','necesita')+'?','¿Qué '+v('necesitás','necesitas','necesita')+'?','¿Cómo podemos '+v('ayudarte','ayudarte','ayudarle')+' hoy?');
        }
        if(!sugerencias.length)ayuda();
        return 'No me quedó claro. ¿'+v('Buscás','Buscas','Busca')+' un horario, un precio o ayuda con una cita?';
      }
      if(cambiar&&!d&&h===null&&!f){dia=''; filtro=null; opcionesHora=[];horaPedida=null; return pedirDia();}
      const continuar=!!(opcionesHora.length&&!d&&f&&!otro&&h===null);
      if(elegido)servicio=elegido;
      if(d){dia=d;filtro=null;}
      if(f){filtro=f;horaPedida=null;}
      if(h!==null)horaPedida=h;
      if(/todos los horarios|ver horarios/.test(s)){filtro=null;horaPedida=null;}
      if(!servicio)return invitar(pedirServicio());
      if(!dia&&h===null&&!f&&/\b(dispon\w*|que horarios|horas? (hay|quedan|tienen)|primer\w* libre|no se|cuando (tienen|hay|puedo)|proxim\w* (espacio|campo|cita)|lo mas pronto|sin preferencia)\b/.test(s)){
        dia='mañana';return ofrecer();
      }
      if(!dia)return invitar(pedirDia());
      h=horaPedida; horaPedida=null;
      if(h!==null){
        if(franjas().includes(h))return proponer(h);
        if(!franjas().length)return ofrecer();
        const disp=franjas().sort((a,b)=>Math.abs(a-h)-Math.abs(b-h)).slice(0,2);
        filtro=t=>disp.includes(t);
        return tono('A esa hora ya está ocupado. ','Esa hora ya se ocupó. ','Ese horario no está disponible. ','A esa hora ya no hay campo. ','A esa hora no hay campo. ','Lo siento, ese espacio ya se ocupó. ')+ofrecer();
      }
      return ofrecer(continuar);
    };
    ayuda();
    const respuestas=mensajes.map((m,k)=>{
      const s=norm(m).replace(/\b(?:manan|maniana|mannana|manna|mananaaa|mnnna)\b/g,'manana');
      const n=String(m).toLowerCase().match(/(?:^| )(?:me llamo|mi nombre es|a nombre de|soy) ([a-záéíóúñ]{2,20})(?![a-záéíóúñ])/);
      if(n&&!/^(un|una|de|cliente|yo|nuevo|nueva|el|la)$/.test(n[1])) nombre=n[1][0].toUpperCase()+n[1].slice(1);
      const r=contestar(s,k===0);
      const frase=((k===0?apertura()+' ':'')+r).replace(/\.\./g,'.').replace(/ +/g,' ').trim();
      return o.emojis?frase:frase.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0F\u20E3]/gu,'').replace(/ +/g,' ').trim();
    });
    return {respuestas,sugerencias};
  }
  window.Motor={perfiles,replay};
})();
