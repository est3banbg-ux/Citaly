import assert from 'node:assert/strict';
import fs from 'node:fs';
const src=fs.readFileSync(new URL('../../../webhook/worker.js',import.meta.url),'utf8').replace('async function token(env, scope) {','async function token(env, scope) { return "doble";');
// Cargar la versión local con proveedor de prueba y sin escribir módulos temporales.
assert(src.includes('return "doble";'));
const worker=(await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))).default;
let leidos=0,intentos=0,abortar=0,perder=false;
const env={FB_PROJECT:'local'}, root='projects/local/databases/(default)/documents/', base=root+'biz/B', job=base+'/jobs/J', key='a'.repeat(24),mine=base+'/mine/'+key,hold=base+'/holds/88888888',slots=base+'/slots/',pub=root+'pub/nube';
const val=x=>Array.isArray(x)?{arrayValue:{values:x.map(val)}}:typeof x==='object'?{mapValue:{fields:fields(x)}}:typeof x==='number'?{integerValue:String(x)}:typeof x==='boolean'?{booleanValue:x}:{stringValue:x};
const fields=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,val(v)]));
let db,serial=0,revision,conflict=false,tx=false,checks=0;
const doc=(name,f)=>({name,fields:f,updateTime:new Date(1900000000000+ ++serial).toISOString()});
const put=(k,v)=>db.set(k,doc(k,fields(v)));
const get=k=>db.get(k)?.fields;
globalThis.fetch=async(url,opts)=>{
 assert(!url.includes(key)&&url.startsWith('https://firestore.googleapis.com/v1/'+root.slice(0,-1)));
 const b=JSON.parse(opts.body),ok=x=>Response.json(x);
 if(url.endsWith(':beginTransaction')){assert(!tx);tx=true;revision=serial;return ok({transaction:'TX'})}
 assert(tx&&b.transaction==='TX');
 if(url.endsWith(':rollback')){tx=false;return ok({})}
 if(url.endsWith(':batchGet'))return ok(b.documents.map(k=>db.has(k)?{found:db.get(k)}:{missing:k}).reverse());
 if(url.endsWith(':runQuery')){
  assert(url.endsWith('/biz/B:runQuery'));
  const {limit,select}=b.structuredQuery;
  assert(limit===501||limit===8193);assert.equal(select.fields.length,3);
  const {fieldFilter,compositeFilter}=b.structuredQuery.where;
  const matches=d=>{
    if(fieldFilter)return d.fields[fieldFilter.field.fieldPath].stringValue===fieldFilter.value.stringValue;
    assert.equal(compositeFilter.op,'OR');assert(compositeFilter.filters.length<=30);
    return compositeFilter.filters.some(f=>{
      const [lo,hi]=f.compositeFilter.filters.map(c=>c.fieldFilter);
      assert.equal(f.compositeFilter.op,'AND');
      assert.equal(lo.field.fieldPath,'__name__');assert.equal(hi.field.fieldPath,'__name__');
      assert.equal(lo.op,'GREATER_THAN_OR_EQUAL');assert.equal(hi.op,'LESS_THAN');
      return d.name>=lo.value.referenceValue && d.name<hi.value.referenceValue;
    });
  };
  const found=[...db.values()].filter(d=>d.name.startsWith(slots)&&matches(d)).slice(0,limit);
  if(compositeFilter)leidos=found.length;
  return ok(found.map(document=>({document})));
 }
 assert(url.endsWith(':commit'));
 intentos++;
 if(abortar>0){abortar--;return Response.json({error:{status:'ABORTED'}},{status:409})}
 if(perder)throw new Error('interrupción');
 if(conflict||revision!==serial)return new Response(null,{status:409});
 const tmp=new Map(db);
 for(const w of b.writes){
  const k=w.delete||w.update.name,orig=tmp.get(k);
  if(orig?w.currentDocument.updateTime!==orig.updateTime:w.currentDocument.exists!==false)return new Response(null,{status:409});
  if(w.delete)tmp.delete(k);else tmp.set(k,doc(k,{...orig?.fields,...w.update.fields}));
 }
 db=tmp;tx=false;return ok({commitTime:'2030-01-01T00:00:00Z',writeResults:b.writes.map(()=>({}))});
};
Date.now=()=>Date.parse('2030-01-01T12:00:00Z');
const A='2030-01-04',B='2030-01-06',C='2030-01-08',hour=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
function dest(date,min=540,dur=1440,lane=0){return {date,time:hour(min),ids:Array.from({length:Math.ceil(dur/30)},(_,i)=>date+'_'+hour(min+30*i).replace(':','')+(lane?'_'+lane:''))}}
const move=(a,d)=>({biz:'B',job:'J',tk:key,accion:'mover',origen:{date:a.date,time:a.time},destino:d});
const cancel=a=>({biz:'B',job:'J',tk:key,accion:'cancelar',origen:{date:a.date,time:a.time}});
function init(dur=1440,lane=0){
 db=new Map();conflict=false;
 const a=dest(A,540,dur,lane);
 put(base,{slug:'nube',country:'CR'});
 put(pub,{biz:'B',lanes:2,open:true,fixed:['09:00','09:30','12:00','18:00'],hours:Array(7).fill({on:true,a:'08:00',b:'19:00'}),quien:!!lane,pros:[{k:0,n:'Luis'},{k:1,n:'Ana'}]});
 const data={date:A,time:a.time,dur,items:['Corte'],tel:'88888888',total:5000,at:1,cli:"Ejemplo"};
 put(job,{...data,id:'J',tk:key,web:true,st:'Confirmada',...(lane?{wk:lane,who:'Ana'}:{})});
 put(mine,{...data,job:'J',st:'activa'});put(hold,{job:'J',until:1});
 for(const id of a.ids)put(slots+id,{date:A,t:id.split('_')[1],job:'J'});
 return a;
}
async function check(title,x,status=200,origin='https://citalyapp.com'){
 const before=JSON.stringify([...db]);
 const r=await worker.fetch(new Request('https://local.invalid/mi-cita',{method:'POST',headers:{origin,'content-type':'application/json'},body:typeof x==='string'?x:JSON.stringify(x)}),env);
 assert.equal(r.status,status,title);assert.deepEqual(await r.json(),{ok:status===200});assert(!tx);
 if(status!==200)assert.equal(JSON.stringify([...db]),before);
 console.log(++checks,title)
}
const ids=()=>[...db.keys()].filter(k=>k.startsWith(slots)&&get(k).job.stringValue==='J').map(k=>k.slice(slots.length)).sort();
let a=init(),d=dest(B),e=dest(C);
await check('24 h A a B',move(a,d));assert.deepEqual(ids(),d.ids);assert.equal(get(hold).until.timestampValue,'2030-01-07T15:00:00.000Z');
await check('origen desactualizado',move(a,e),409);
await check('24 h B a C',move(d,e));assert.deepEqual(ids(),e.ids);assert.equal(get(mine).date.stringValue,C);
await check('cancelación 48 bloques',cancel(e));assert(!get(hold)&&!ids().length);assert.equal(get(mine).st.stringValue,'cancelada');
await check('ya cancelada',cancel(e),409);
a=init(60,1);d=dest(A,570,60,1);const common=db.get(slots+d.ids[0]).updateTime;
await check('profesional y bloque común',move(a,d));assert.equal(db.get(slots+d.ids[0]).updateTime,common);
await check('conservar profesional',move(d,dest(B,540,60,0)),409);
a=init();put(hold,{job:'OTRA'});await check('mover conserva apartado ajeno',move(a,e));await check('cancelar conserva apartado ajeno',cancel(e));assert.equal(get(hold).job.stringValue,'OTRA');
a=init();const x=move(a,e);
for(const [name,change,status] of [
 ['faltan bloques',y=>y.destino.ids.pop(),409],['bloque incorrecto',y=>y.destino.ids.reverse(),409],
 ['tipo incorrecto',y=>y.job=1,400],['acción inválida',y=>y.accion='otra',400],['día inexistente',y=>y.destino.date='2030-02-30',400],
 ['campo extra',y=>y.extra=true,400],['hora no ofrecida',y=>y.destino=dest(C,600),409],['fuera de plazo destino',y=>y.destino=dest('2030-01-01',480),409],
 ['cupo fuera del negocio',y=>y.destino=dest(C,540,1440,2),409],['sin identidad coincidente',y=>y.tk='b'.repeat(24),409]]){
 const y=structuredClone(x);change(y);await check(name,y,status)
}
await check('origen no permitido',x,403,'https://otro.invalid');
await check('tamaño',' '.repeat(8300),400);
await check('cancelación no admite destino',{...x,accion:'cancelar'},400);
await check('clave duplicada',JSON.stringify(x).replace('{','{"biz":"B",'),400);
conflict=true;await check('conflicto sin escritura parcial',x,409);conflict=false;
put(slots+e.ids[47],{job:'OTRA',date:C,t:'3230'});await check('último bloque ocupado',x,409);
init();get(mine).dur=val(30);await check('resumen divergente',x,409);
init();get(job).web=val(false);await check('solo web',x,409);
init();get(pub).biz=val('OTRO');await check('página distinta',x,409);
init();Date.now=()=>Date.parse(A+'T03:00Z');await check('límite de 12 h',x,409);
Date.now=()=>Date.parse('2030-01-01T12:00:00Z');
init();put(slots+'2030-01-09_0815',{date:'2030-01-09',job:'OTRA',t:'0815'});
await check('solapamiento al día siguiente',x,409);
init();put(slots+'2030-01-07_3245',{date:'2030-01-07',job:'OTRA',t:'3245'});
await check('solapamiento del día anterior',x,409);
init();put(slots+'2030-01-07_0800_12',{date:'2030-01-07',job:'J',t:'0800'});
await check('limpieza de 49 salientes sin truncar',x);assert.deepEqual(ids(),e.ids);
init();db.delete(hold);await check('crea apartado ausente al mover',x);assert.equal(get(hold).job.stringValue,'J');assert.equal(get(hold).until.timestampValue,'2030-01-09T15:00:00.000Z');db.delete(hold);
await check('apartado ausente al cancelar',cancel(e));assert(!ids().length);
init();get(pub).cierre=val({[C]:0});await check('día cerrado',x,409);
init();get(pub).fixed=val([]);await check('sin inicio fijo no cabe en horario',x,409);
init();get(pub).lead=val(200);await check('anticipación del negocio',x,409);
init();get(pub).ahead=val(3);await check('horizonte del negocio',x,409);
init();get(pub).fixed=val(['08:00']);await check('exactamente dos horas',move(a,dest('2030-01-01',480)),409);
a=init(60,1);d=dest(B,540,60,1);
get(pub).quienAt=val(1);delete get(job).wk;await check('profesional deducido de cupos',move(a,dest(B,540,60)),409);
get(pub).pros=val([{k:0,n:'Luis'},{k:1,n:'Ana',days:[2]}]);await check('descanso de profesional',move(a,d),409);
get(pub).services=val([{id:3,n:'Corte'}]);get(pub).pros=val([{k:0,n:'Luis'},{k:1,n:'Ana',sv:['4']}]);
await check('servicio no asignado',move(a,d),409);
get(pub).pros=val([{k:0,n:'Luis'},{k:1,n:'Ana',sv:['3']}]);
put(slots+B+'_0900',{job:'OTRA',date:B,t:'0900'});put(slots+B+'_0900_2',{job:'OTRA2',date:B,t:'0900'});
await check('equipo sin capacidad por cita no asignada',move(a,d),409);
db.delete(slots+B+'_0900_2');await check('equipo con espacio y servicio habilitado',move(a,d));
a=init(45);d=dest(B,540,45);get(pub).fixed=val([]);
await check('45 min en horario corrido',move(a,d));assert.equal(get(hold).until.timestampValue,'2030-01-06T15:45:00.000Z');assert.equal(ids().length,2);
a=init(60);d=dest(B,540,60);get(pub).fixed=val([]);get(pub).brk=val({a:'09:30',b:'10:30'});
await check('descanso del negocio',move(a,d),409);
init(60);put(slots+B+'_0900_1',{job:'OTRA',date:B,t:'0900'});put(slots+B+'_0900_3',{job:'OTRA',date:B,t:'0900'});
await check('cupo reducido con ocupación extra',move(a,d),409);
init(60);get(mine).items=val(['Distinto']);await check('servicios divergentes',move(a,d),409);
init(60);get(job).st=val('Cancelada');await check('estado no vigente',move(a,d),409);
init(60);get(job).tk=val('c'.repeat(24));await check('identidad de cita distinta',move(a,d),409);
for(const [method,suffix,status] of [['OPTIONS','',204],['GET','',405],['POST','?prueba=1',403]]){
 const r=await worker.fetch(new Request('https://local.invalid/mi-cita'+suffix,{method,headers:{origin:'https://citalyapp.com'}}),env);
 assert.equal(r.status,status);assert.equal(r.headers.get('access-control-allow-origin'),'https://citalyapp.com');console.log(++checks,method,status)
}

a=init(1500);d=dest(B,540,1500);get(mine).dur=val(1440);
await check('resumen recortado no permite mover solo 48',move(a,dest(B)),409);
await check('25 horas con los 50 bloques reales',move(a,d));assert.deepEqual(ids(),d.ids);assert.equal(get(hold).until.timestampValue,'2030-01-07T16:00:00.000Z');
await check('cancelar con duración recortada',cancel(d));assert(!ids().length);
a=init(14400);await check('cancelar 10 días con 480 bloques',cancel(a));assert(!ids().length&&!get(hold));
a=init(14401);await check('exceso de duración',cancel(a),409);
a=init(6000);d=dest(B,0,6000);get(pub).fixed=val(['00:00']);get(pub).hours=val(Array(7).fill({on:true,a:'00:00',b:'23:59'}));
await check('200 bloques y última hora 99:30',move(a,d));assert.deepEqual(ids(),d.ids);assert.equal(get(hold).until.timestampValue,'2030-01-10T10:00:00.000Z');
await check('rechaza destino de cinco dígitos',move(d,dest(C,540,6000)),400);
await check('rechaza 201 bloques',move(d,dest(C,0,6030)),400);
a=init(4320);d=dest(B,540,4320);put(slots+'2030-01-09_0815',{date:'2030-01-09',job:'OTRA',t:'0815'});
await check('colisión a tres días',move(a,d),409);
a=init(60);d=dest(B,540,60);put(slots+'2029-12-27_24915',{date:'2029-12-27',job:'OTRA',t:'24915'});
await check('colisión de una cita iniciada diez días antes',move(a,d),409);
a=init(60);
const names=['L'.repeat(81),...Array(30).fill('Corte')];
Object.assign(get(job),{cli:val('Nuevo'),items:val(names),zone:val('Z'.repeat(61)),total:{doubleValue:4000.8}});
Object.assign(get(mine),{items:val(names.slice(0,30).map(n=>n.slice(0,80))),zone:val('Z'.repeat(60)),total:val(4001)});
await check('mineExtra legítimo y cambio de nombre',move(a,d));assert.equal(get(mine).cli.stringValue,'Ejemplo');assert.equal(get(job).cli.stringValue,'Nuevo');assert.equal(get(mine).items.arrayValue.values.length,30);
get(mine).total=val(4002);await check('redondeo incorrecto',cancel(d),409);
a=init(60);get(job).tel=val('77777777');await check('teléfono cambiado impide mover',move(a,d),409);await check('teléfono cambiado impide cancelar',cancel(a),409);
init(60);get(mine).at=val(2);await check('fecha de alta divergente',cancel(a),409);
init(60);delete get(mine).at;delete get(job).at;await check('vínculo sin fecha de alta',cancel(a),409);
init(60);db.delete(hold);conflict=true;await check('conflicto al crear apartado',move(a,d),409);assert(!get(hold));
a=init(60,1);d=dest(B,540,60,1);const trio=()=>{get(pub).lanes=val(3);get(pub).quienAt=val(1);get(pub).pros=val([{k:0,n:'Luis'},{k:1,n:'Ana',off:true},{k:2,n:'Carlos'}])};
trio();await check('no elegir profesional en pausa',move(a,d),409);
init(60,1);get(pub).pros=val([{k:0,n:'Luis'},{k:1,n:'Ana',sv:['Corte']}]);get(pub).services=val([{n:'Corte'},{n:'Otro'}]);
get(job).items=val([...Array(30).fill('Corte'),'Otro']);get(mine).items=val(Array(30).fill('Corte'));await check('profesional debe ofrecer también el servicio 31',move(a,d),409);

a=init(14400);for(let n=1;n<=21;n++)put(slots+A+'_0900_'+n,{job:'J',date:A,t:'0900'});
await check('fila 501 propia impide borrar parcialmente',cancel(a),409);assert.equal(ids().length,501);
a=init(60);d=dest(B,540,60);
for(let n=0;n<8193;n++){
 const date='2030-01-02',t=hour(Math.floor(n/10)).replace(':','');
 put(slots+date+'_'+t+(n%10?'_'+n%10:''),{date,t,job:'OTRA'});
}
await check('no consulta 8193 bloques alejados del intervalo',move(a,d));
assert(leidos<1000);
a=init(1440);d=dest(B,540,1440);
for(let n=0;n<8193;n++){
 const t=hour(512+Math.floor(n/10)).replace(':','');
 put(slots+B+'_'+t+(n%10?'_'+n%10:''),{date:B,t,job:'OTRA'});
}
await check('fila 8193 impide decidir con lectura incompleta',move(a,d),409);
init(60);get(mine).zone=val('otra');await check('zona incompatible',cancel(a),409);
init(60);get(mine).job=val('X');await check('job de resumen incompatible',cancel(a),409);
init(60);get(job).id=val('X');await check('id de cita incompatible',cancel(a),409);
init(60);get(mine).time=val('09:30');await check('hora de resumen incompatible',move(a,d),409);
init(60);get(mine).st=val('cancelada');await check('estado de resumen incompatible',cancel(a),409);
init(60);get(job).cli=val('Otro nombre');await check('cancelación conserva nombre anterior del resumen',cancel(a));assert.equal(get(mine).cli.stringValue,'Ejemplo');

a=init(60,1);trio();d=dest(B,540,60,2);
await check('sustitución de profesional en pausa',move(a,d));
assert.deepEqual(ids(),d.ids);assert.equal(get(job).wk.integerValue,'2');assert.equal(get(job).who.stringValue,'Carlos');assert.equal(+get(job).wkAt.integerValue,Date.now());assert(!get(mine).who);
await check('conservar sustituto al siguiente cambio',move(d,dest(C,540,60,0)),409);
await check('mover otra vez con sustituto',move(d,dest(C,540,60,2)));
a=init(60,1);trio();put(slots+B+'_0900_2',{date:B,t:'0900',job:'OTRA'});
await check('sustituto ocupado',move(a,d),409);
get(pub).pros=val([{k:0,n:'Luis'},{k:1,n:'Ana',off:true},{k:2,n:'Carlos',sv:['Otro']}]);get(pub).services=val([{n:'Corte'}]);
await check('sustituto sin servicio',move(a,dest(C,540,60,2)),409);
a=init(60,1);put(slots+B+'_0900_1',{date:B,t:'0900',job:'OTRA'});
await check('original activo ocupado sin sustitución',move(a,dest(B,540,60)),409);
await check('original activo ocupado rechaza su propio cupo',move(a,dest(B,540,60,1)),409);
a=init(60,1);get(pub).pros=val([{k:0,n:'Luis'},{k:1,n:'Ana nueva',at:25}]);get(job).wkAt=val(30);
await check('wkAt conserva asignación posterior al alta',move(a,dest(B,540,60)),409);
await check('wkAt permite conservar profesional renombrado',move(a,dest(B,540,60,1)));assert.equal(get(job).wkAt.integerValue,'30');
a=init(60,1);get(pub).quien=val(false);
await check('modalidad apagada usa cupos',move(a,dest(B,540,60)));assert(!get(job).wkAt);
a=init(60,1);get(pub).pros=val([{k:0,n:'Luis'},{k:1,n:'Ana',off:true}]);
await check('un solo activo usa cupos',move(a,dest(B,540,60)));assert(!get(job).wkAt);
a=init(60,1);trio();conflict=true;await check('conflicto no cambia asignación',move(a,d),409);
a=init(60,1);trio();delete get(job).wk;delete get(job).who;
await check('cita sin wk de persona pausada pasa a activa',move(a,dest(B,540,60)));assert.equal(get(job).wk.integerValue,'0');assert.equal(get(job).who.stringValue,'Luis');
a=init(60);intentos=0;abortar=1;
await check('revalida tras un aborto confirmado',move(a,dest(B,540,60)));assert.equal(intentos,2);
a=init(60);intentos=0;abortar=2;
await check('como máximo un reintento',move(a,dest(B,540,60)),409);assert.equal(intentos,2);
a=init(60);intentos=0;perder=true;
await check('no reenvía ante una respuesta incierta',move(a,dest(B,540,60)),409);assert.equal(intentos,1);
perder=false;
for(const [dias,m,esperado] of [[0,-30,200],[0,-29,409],[0,59,409],[0,60,200],[4,0,409],[10,0,409]]){
 a=init(60);d=dest(C,540,60);
 const dia=new Date(Date.parse(C)-dias*86400000).toISOString().slice(0,10);
 const t=hour(dias*1440+540+m).replace(':','');
 put(slots+dia+'_'+t,{date:dia,t,job:'OTRA'});
 await check('límite de solape, inicio hace '+dias+' días y desfase de '+m+' min',move(a,d),esperado);
}
console.log('OK',checks);
