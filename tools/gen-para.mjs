// Crea las páginas de Citaly por tipo de negocio: /para/ (índice) y /para/<tipo>/.
// Se corre a mano: node tools/gen-para.mjs   (el resultado se sube al repo; no depende de Firebase).
// Los precios, planes y servicios salen de cfg.js, así que si cambian allá, se vuelve a correr.
// El diseño (CSS y script) sale de la página de venta, index.html: si cambia allá, también se vuelve a correr.
// OJO: el script de index.html corre aquí en páginas que no tienen todas sus secciones (/para/ no tiene capó, demo ni
// calculadora). Todo lo que se agregue allá tiene que revisar primero que el elemento exista (if(hay), if(pant), if(cR)…),
// y después de regenerar hay que correr tools/pruebas/venta/.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import crypto from "node:crypto";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://citalyapp.com";
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "cfg.js"), "utf8") + "\n;this.__C = CITALY;", ctx);
const C = ctx.__C;

const esc = s => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const crc = n => "₡" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");   // igual que en la página de venta: ₡4.900
const today = new Date().toISOString().slice(0, 10);
// Botón de registro. En las páginas de rubro lleva el tipo de cfg.js para que la app lo deje marcado (&tipo=salud);
// en el índice /para/ ("inicio") va sin tipo y allá se elige.
const CTA = (carpeta, tipo) => `/app/?nuevo=1&desde=para-${carpeta}` + (tipo ? `&tipo=${tipo}` : "");
const WA = `https://api.whatsapp.com/send?phone=${C.wa}&text=${encodeURIComponent("Hola, quiero información sobre Citaly")}`;
const WA_TXT = "6150-6610";

const TIPOS = {
  detailing: {
    corto: "detailing",
    unico: { t: "Pensado para servicios largos y de precio alto", items: [["Citas de varias horas sin traslapes", "Cada servicio tiene su duración. Una corrección de pintura larga bloquea ese tiempo y nadie más puede reservar encima."], ["Precio según el tamaño del vehículo", "Sedán, SUV o pick-up: el cliente elige su vehículo y ve el precio exacto antes de reservar."], ["Adelanto por SINPE", "Con el plan Turbo podés pedir un adelanto para asegurar la hora de servicios grandes, como un tratamiento cerámico."], ["Antes y después que venden", "El detailing se vende con resultados. Tu página muestra tus mejores trabajos para que el cliente llegue convencido."]] },
    h1: "Sistema de citas para detailing en Costa Rica",
    title: "Sistema de citas para detailing en Costa Rica | Citaly",
    desc: "Tus clientes eligen su vehículo, ven el precio y reservan solos. Página web y app incluidas. 7 días gratis, sin tarjeta. Plan Arranque desde ₡4.900/mes.",
    lead: "Tus clientes eligen su vehículo, ven el precio y reservan la hora solos, aunque estés en medio de una corrección de pintura. Vos solo atendés carros.",
    dolor: ["Un detailing no puede contestar mensajes con la pulidora en la mano, y el cliente le escribe al siguiente.", "Los servicios largos (de 3 a 8 horas) se traslapan si la agenda vive en un cuaderno.", "El cliente pregunta cuánto cuesta para su carro y hay que cotizar uno por uno."],
    serviciosTitulo: "Servicios típicos de un detailing",
    extra: [["¿Puedo cobrar distinto según el tamaño del vehículo?", "Sí. Marcás los servicios que cambian de precio y el cliente elige su tipo de vehículo al reservar: ve el precio exacto antes de confirmar."], ["¿Sirve si trabajo a domicilio?", "Sí. El plan Turbo trae servicio a domicilio con zonas, tiempo de traslado y aviso de «voy en camino»."]]
  },
  lavacar: {
    corto: "lavacar",
    unico: { t: "Pensado para el día a día de un lavacar", items: [["Varios carros a la misma hora", "Con el plan Turbo definís cuántos clientes atendés al mismo tiempo y la agenda no deja reservar de más."], ["Clientes fijos y placa", "Buscás por placa y ves qué le hiciste a cada carro la última vez."], ["Avisa cuándo toca volver", "En Turbo, Citaly te muestra qué clientes ya deberían volver para escribirles por WhatsApp."], ["Agenda por día y semana", "Ves el día completo en el celular, con las horas libres y las ocupadas."]] },
    h1: "Sistema de citas para lavacar en Costa Rica",
    title: "Sistema de citas para lavacar en Costa Rica | Citaly",
    desc: "Agenda para lavacar: tus clientes reservan solos y vos ves el día en el celular. Página web y app incluidas. 7 días gratis, sin tarjeta. Desde ₡4.900/mes.",
    lead: "Que tus clientes reserven su lavado solos y que cada hora de tu día esté clara en el celular. Se acabaron los mensajes de «¿tiene campo hoy?».",
    dolor: ["Cada «¿tiene campo hoy?» es un mensaje que hay que contestar con las manos mojadas.", "Los clientes llegan todos a la misma hora y otras horas del día quedan vacías.", "Sin historial por vehículo, cada visita empieza de cero."],
    serviciosTitulo: "Servicios típicos de un lavacar",
    extra: [["¿Puedo manejar varios carros a la misma hora?", "Sí. En el plan Turbo definís cuántos clientes atendés al mismo tiempo (cupos) y la agenda no deja reservar de más."], ["¿Sirve si el lavado es a domicilio?", "Sí. El plan Turbo trae zonas, tiempo de traslado y aviso de «voy en camino»."]]
  },
  pulido: {
    corto: "pulido de focos y vidrios",
    unico: { t: "Pensado para pulido de focos y vidrios", items: [["Un servicio por cada trabajo", "Focos, parabrisas, rayones y gota seca como servicios separados, cada uno con su precio y duración."], ["Servicio a domicilio", "En Turbo cargás tus zonas y el tiempo de traslado, y avisás a tus clientes cuando vas en camino."], ["Reseñas de Google con un toque", "Cuando terminás un trabajo, le pedís su reseña al cliente desde Citaly, sin escribir el mensaje."], ["Tus trabajos a la vista", "Mostrás tus fotos y hasta 6 videos de TikTok, Instagram, Facebook o YouTube en tu propia página."]] },
    h1: "Sistema de citas para pulido de focos y parabrisas",
    title: "Sistema de citas para pulido de focos y parabrisas | Citaly",
    desc: "Agenda y página de reservas para pulido de focos y parabrisas. Tus clientes reservan solos. 7 días gratis, sin tarjeta. Plan Arranque desde ₡4.900/mes.",
    lead: "Tus clientes reservan el pulido de sus focos o su parabrisas sin escribirte, y vos llegás con la agenda del día ya armada.",
    dolor: ["El cliente pregunta el precio, desaparece, y vos ya perdiste media hora contestando.", "Con servicios a domicilio, una cita mal agendada te cuesta el viaje completo.", "Sin recordatorio, el cliente se olvida y la hora queda vacía."],
    serviciosTitulo: "Servicios típicos de pulido de focos y vidrios",
    extra: [["¿Sirve para quitar la gota seca del parabrisas?", "Sí. Cargás «Remoción de gota seca» como un servicio más, con su precio y duración, y el cliente lo elige al reservar."], ["¿Sirve si trabajo a domicilio?", "Sí. El plan Turbo trae servicio a domicilio con zonas, tiempo de traslado y aviso de «voy en camino»."]]
  },
  polarizado: {"corto": "polarizado de vidrios", "unico": {"t": "Pensado para polarizado de vidrios", "items": [["Citas de varias horas sin traslapes", "Un polarizado completo toma horas. Cada servicio tiene su duración y nadie más puede reservar encima de ese tiempo."], ["Precio por tipo de vehículo", "Sedán, SUV o pick-up: el cliente elige su vehículo y ve el precio exacto antes de reservar."], ["Retiro y parabrisas como servicios aparte", "Polarizado completo, parabrisas y retiro de polarizado, cada uno con su precio y su duración."], ["Adelanto por SINPE", "Con el plan Turbo podés pedir un adelanto para asegurar la hora de un trabajo largo."]]}, "h1": "Sistema de citas para polarizado de vidrios en Costa Rica", "title": "Sistema de citas para polarizado de vidrios | Citaly", "desc": "Agenda y página de reservas para polarizado de vidrios. Tus clientes reservan solos. 7 días gratis, sin tarjeta. Plan Arranque desde ₡4.900/mes.", "lead": "Tus clientes eligen su vehículo y reservan el polarizado sin escribirte, y vos ves en el celular qué carro entra cada hora.", "dolor": ["El cliente pregunta cuánto cuesta el polarizado de su carro, y vos contestás lo mismo todos los días.", "Un trabajo de varias horas mal agendado deja el taller parado o a un cliente esperando.", "Sin recordatorio, el cliente se olvida y esa hora no se vuelve a vender."], "serviciosTitulo": "Servicios típicos de polarizado", "extra": [["¿Puedo cobrar distinto según el vehículo?", "Sí. Marcás los servicios que cambian de precio y el cliente elige su tipo de vehículo al reservar: ve el precio exacto antes de confirmar."], ["¿Puedo cargar el retiro de polarizado?", "Sí. «Retiro de polarizado» es un servicio más, con su precio y duración."]]},
  taller: {"corto": "taller mecánico", "unico": {"t": "Pensado para talleres", "items": [["Un servicio por cada trabajo", "Diagnóstico, cambio de aceite, revisión de frenos: cada uno con su precio y duración para que el cliente elija."], ["Cupos por hora", "Con el plan Turbo definís cuántos vehículos recibís al mismo tiempo y la agenda no deja reservar de más."], ["El cliente cuenta qué necesita", "Al reservar deja una nota con lo que le pasa a su carro, y cuando entra el carro ya sabés qué revisar."], ["Historial del cliente", "Buscás al cliente por nombre o placa y ves todo lo que le has hecho."]]}, "h1": "Sistema de citas para taller mecánico en Costa Rica", "title": "Sistema de citas y agenda para taller mecánico | Citaly", "desc": "Agenda y página de reservas para talleres mecánicos. Tus clientes reservan solos. 7 días gratis, sin tarjeta. Plan Arranque desde ₡4.900/mes.", "lead": "Tus clientes reservan su cita y te cuentan qué necesita el carro, mientras vos y tus mecánicos siguen con las manos en el motor.", "dolor": ["Con las manos llenas de grasa nadie contesta WhatsApp, y el cliente se va con otro taller.", "Los carros llegan sin cita y el taller se llena un día y queda vacío al siguiente.", "Sin historial, cada visita empieza de cero y el cliente tiene que volver a explicar todo."], "serviciosTitulo": "Servicios típicos de un taller", "extra": [["¿Puedo manejar varios carros a la vez?", "Sí. En el plan Turbo definís cuántos vehículos atendés al mismo tiempo (cupos) y la agenda no deja reservar de más."], ["¿El cliente puede explicar qué le pasa al carro?", "Sí. Al reservar puede dejar una nota para que sepás qué revisar."]]},

  // ---- Rubros que no son de carros (28 nov). No llevan capó ni el caso de GlassStudioCR: la portada usa el «escenario»
  // con el ícono del rubro, y los mensajes y el servicio estrella salen del objeto RB de index.html (ver PORTADA_RB).
  // `tipo` es el tipo de cfg.js cuando no se llama igual que la carpeta. Solo se promete lo que Citaly ya hace.
  barberia: {
    corto: "barberías", sobre: "Lo que le pasa a casi toda barbería",
    h1: "Sistema de citas para barberías en Costa Rica",
    title: "Sistema de citas para barberías en Costa Rica | Citaly",
    desc: `Tus clientes eligen el corte, ven el precio y reservan solos, a toda hora. Página web y app incluidas. ${C.trialDays} días gratis, sin tarjeta. Desde ${crc(C.plans.arranque.crc)}/mes.`,
    lead: "Tus clientes eligen el corte, ven el precio y apartan su hora solos, aunque tengás la máquina en la mano. Vos solo cortás.",
    dolor: ["Con la máquina en la mano nadie contesta WhatsApp, y el cliente se va a la barbería de la otra esquina.", "El sábado todos quieren la misma hora, y entre semana quedan huecos.", "El que aparta y no llega te deja la silla vacía."],
    serviciosTitulo: "Servicios típicos de una barbería", quien: "El cliente",
    unico: { t: "Pensado para el ritmo de una barbería", items: [["Cada corte con su tiempo", "Corte, barba o corte + barba: cada servicio dura lo que dura y la agenda no deja que dos citas se crucen."], ["Papá e hijo en la misma visita", "Un cliente puede reservar su corte y el de su hijo en la misma cita, cada uno con su servicio."], ["Avisa a quién le toca volver", "En Turbo, Citaly te muestra qué clientes ya deberían volver, para escribirles por WhatsApp."], ["Tu equipo en la app", "Con Turbo, hasta 5 personas de tu barbería entran a la app y ven la agenda del día."]] },
    extra: [["¿El cliente puede cambiar la hora si se le complica?", "Sí. Con el link que recibe al reservar puede cambiar o cancelar su cita hasta 12 horas antes, sin escribirte."], ["¿Puedo pedir un adelanto para asegurar la hora?", "Sí. Con el plan Turbo podés pedir un adelanto por SINPE antes de dejar la hora apartada."]]
  },
  salon: {
    corto: "salones de belleza", sobre: "Lo que le pasa a casi todo salón de belleza", ella: true, gente: "clientas",
    h1: "Sistema de citas para salones de belleza en Costa Rica",
    title: "Sistema de citas para salones de belleza | Citaly",
    desc: `Sistema de citas para salones de belleza: tus clientas ven el precio y reservan solas, a toda hora. ${C.trialDays} días gratis, sin tarjeta. Desde ${crc(C.plans.arranque.crc)}/mes.`,
    lead: "Tus clientas eligen el servicio, ven el precio y apartan su hora solas, mientras vos estás con un tinte. Cada servicio con su duración, sin choques.",
    dolor: ["Con las manos en un tinte no se puede contestar WhatsApp, y la clienta le escribe a otro salón.", "Un tinte de dos horas y un corte rápido no caben igual en la agenda de un cuaderno.", "La clienta que no llega deja un hueco largo que ya no se llena."],
    serviciosTitulo: "Servicios típicos de un salón de belleza", quien: "La clienta",
    unico: { t: "Pensado para un salón de belleza", items: [["Servicios largos sin traslapes", "Un tinte de 2 horas bloquea sus 2 horas. La clienta solo ve las horas donde sí cabe su servicio."], ["Adelanto por SINPE", "Con el plan Turbo podés pedir un adelanto para asegurar las citas largas, como un tinte."], ["Mamá e hija en la misma cita", "Una clienta puede reservar para ella y para alguien más en la misma visita, cada una con su servicio."], ["Avisa cuándo toca volver", "En Turbo, Citaly te muestra qué clientas ya deberían volver, para escribirles por WhatsApp."]] },
    extra: [["¿Puedo poner servicios sin precio fijo?", "Sí. Si el precio depende del largo del cabello, dejás el servicio sin precio y en tu página sale como «Consultar»."], ["¿La clienta puede cambiar su cita?", "Sí. Con el link que recibe al reservar puede cambiarla o cancelarla hasta 12 horas antes."]]
  },
  unas: {
    corto: "salones de uñas", sobre: "Lo que le pasa a casi todo salón de uñas", ella: true, gente: "clientas",
    h1: "Sistema de citas para salones de uñas en Costa Rica",
    title: "Sistema de citas para salones de uñas en Costa Rica | Citaly",
    desc: `Agenda y página de reservas para salones de uñas: tus clientas ven el precio y reservan solas, a toda hora. ${C.trialDays} días gratis, sin tarjeta. Desde ${crc(C.plans.arranque.crc)}/mes.`,
    lead: "Tus clientas eligen manicure, pedicure o acrílicas, ven el precio y apartan su hora solas. Vos seguís con el esmalte en la mano.",
    dolor: ["Con el esmalte fresco no se agarra el celular, y la clienta le escribe a otra manicurista.", "Unas acrílicas de dos horas y un manicure rápido se cruzan si la agenda vive en el chat.", "La clienta que se olvida de su cita te deja la mesa vacía."],
    serviciosTitulo: "Servicios típicos de un salón de uñas", quien: "La clienta",
    unico: { t: "Pensado para un salón de uñas", items: [["Cada servicio con su tiempo", "Acrílicas, semipermanente o pedicure: cada uno con su precio y su duración, y la agenda no deja que se crucen."], ["Avisa cuándo toca el retoque", "En Turbo, Citaly te muestra qué clientas ya deberían volver, para escribirles por WhatsApp."], ["Adelanto por SINPE", "Con el plan Turbo podés pedir un adelanto para que nadie te deje esperando."], ["Amigas en la misma cita", "Una clienta puede reservar para ella y una amiga en la misma visita, cada una con su servicio."]] },
    extra: [["¿Puedo cobrar aparte los diseños?", "Sí. Cargás cada diseño como un servicio más, con su precio y su duración, o sin precio para que salga como «Consultar»."], ["¿Sirve si atiendo a domicilio?", "Sí. El plan Turbo trae servicio a domicilio con zonas, tiempo de traslado y aviso de «voy en camino»."]]
  },
  spa: {
    corto: "spa y masajes", sobre: "Lo que le pasa a casi todo spa",
    h1: "Sistema de citas para spa y masajes en Costa Rica",
    title: "Sistema de citas para spa y masajes en Costa Rica | Citaly",
    desc: `Agenda y página de reservas para spa y masajes: tus clientes ven el precio y reservan solos, a toda hora. ${C.trialDays} días gratis, sin tarjeta. Desde ${crc(C.plans.arranque.crc)}/mes.`,
    lead: "Tus clientes eligen el masaje o el facial, ven el precio y apartan su hora solos. Vos no tenés que salir de la cabina para contestar.",
    dolor: ["En medio de un masaje no se contesta el celular, y el cliente reserva en otro spa.", "Masajes de una hora y de hora y media se cruzan si la agenda vive en el chat.", "Si alguien no llega, la cabina se queda vacía una hora completa."],
    serviciosTitulo: "Servicios típicos de un spa", quien: "El cliente",
    unico: { t: "Pensado para un spa", items: [["Sesiones sin traslapes", "Cada masaje y cada facial tienen su duración. La agenda bloquea ese tiempo y nadie reserva encima."], ["Dos personas en la misma visita", "Se puede reservar para dos personas en la misma visita, cada una con su servicio."], ["Adelanto por SINPE", "Con el plan Turbo podés pedir un adelanto para apartar la cabina."], ["Masajes a domicilio", "Con el plan Turbo cargás tus zonas y el tiempo de traslado, y avisás cuando vas en camino."]] },
    extra: [["¿Sirve si doy masajes a domicilio?", "Sí. El plan Turbo trae servicio a domicilio con zonas, tiempo de traslado y aviso de «voy en camino»."], ["¿El cliente puede cambiar su cita?", "Sí. Con el link que recibe al reservar puede cambiarla o cancelarla hasta 12 horas antes."]]
  },
  consultorio: {
    tipo: "salud", corto: "consultorios", sobre: "Lo que le pasa a casi todo consultorio", gente: "pacientes",
    h1: "Sistema de citas para consultorios en Costa Rica",
    title: "Sistema de citas para consultorios en Costa Rica | Citaly",
    desc: `Agenda en línea para consultorios: tus pacientes ven las horas libres y reservan su cita solos, a toda hora. ${C.trialDays} días gratis, sin tarjeta. Desde ${crc(C.plans.arranque.crc)}/mes.`,
    lead: "Tus pacientes eligen el tipo de cita, ven las horas libres y apartan la suya solos, mientras vos seguís en consulta.",
    dolor: ["Mientras estás con un paciente nadie contesta, y el que quería cita llama a otro consultorio.", "Las citas por chat se cruzan, y dos pacientes llegan a la misma hora.", "El paciente que se olvida de su cita deja un espacio que otro necesitaba."],
    serviciosTitulo: "Tipos de cita de un consultorio", quien: "El paciente",
    unico: { t: "Pensado para un consultorio", items: [["Consulta y control por aparte", "Cada tipo de cita con su precio y su duración, para que el paciente escoja la que necesita."], ["Recordatorio con un toque", "Desde la app le mandás al paciente el recordatorio de su cita por tu WhatsApp, sin escribir el mensaje."], ["Avisa cuándo toca el control", "En Turbo, Citaly te muestra qué pacientes ya deberían volver, para escribirles."], ["Solo agenda", "Citaly guarda la cita y los datos de contacto del paciente. No guarda expedientes, diagnósticos ni datos médicos."]] },
    extra: [["¿Citaly guarda expedientes o historias clínicas?", "No. Citaly solo agenda: guarda la cita y los datos de contacto que el paciente deja al reservar. El expediente lo seguís llevando como siempre."], ["¿El paciente puede cambiar su cita?", "Sí. Con el link que recibe al reservar puede cambiarla o cancelarla hasta 12 horas antes."]]
  },
  tatuajes: {
    corto: "estudios de tatuajes", sobre: "Lo que le pasa a casi todo estudio de tatuajes",
    h1: "Sistema de citas para estudios de tatuajes en Costa Rica",
    title: "Sistema de citas para estudios de tatuajes | Citaly",
    desc: `Agenda y página de reservas para estudios de tatuajes y piercing: tus clientes apartan su sesión solos, a toda hora. ${C.trialDays} días gratis, sin tarjeta.`,
    lead: "Tus clientes eligen el tatuaje o el piercing, ven el precio y apartan su sesión solos. Vos no soltás la máquina para contestar.",
    dolor: ["Con la máquina en la mano no se contesta WhatsApp, y el cliente le escribe a otro estudio.", "Una sesión de tres horas mal agendada te deja el día enredado.", "El que aparta y no llega te deja la tarde vacía."],
    serviciosTitulo: "Servicios típicos de un estudio de tatuajes", quien: "El cliente",
    unico: { t: "Pensado para un estudio de tatuajes", items: [["Adelanto por SINPE", "Con el plan Turbo podés pedir un adelanto por SINPE para apartar la sesión."], ["Diseños a la medida", "Un diseño sin precio fijo sale como «Consultar», y el cliente igual aparta su cita para hablarlo."], ["Sesiones largas sin traslapes", "Un tatuaje mediano de 3 horas bloquea sus 3 horas y nadie más reserva encima."], ["Tu trabajo a la vista", "Mostrás tus fotos y hasta 6 videos de TikTok, Instagram, Facebook o YouTube en tu propia página."]] },
    extra: [["¿Puedo poner diseños sin precio fijo?", "Sí. Los dejás sin precio y en tu página salen como «Consultar». El cliente aparta la cita y el precio lo hablan en persona."], ["¿Sirve también para piercing?", "Sí. Cada piercing es un servicio más, con su precio y su duración."]]
  },
  mascotas: {
    corto: "grooming y mascotas", sobre: "Lo que le pasa a casi todo negocio de grooming",
    h1: "Sistema de citas para grooming y mascotas en Costa Rica",
    title: "Sistema de citas para grooming y mascotas | Citaly",
    desc: `Agenda para grooming y mascotas: los dueños ven el precio y reservan el baño o el corte solos, a toda hora. ${C.trialDays} días gratis, sin tarjeta. Desde ${crc(C.plans.arranque.crc)}/mes.`,
    lead: "Los dueños eligen el baño o el corte, ven el precio y apartan la hora de su mascota solos. Vos seguís con el peludo en la tina.",
    dolor: ["Con un peludo en la tina no se agarra el celular, y el dueño le escribe a otro grooming.", "Un baño rápido y un corte completo no duran lo mismo, y en el chat se cruzan.", "El que no llega te deja la mesa de grooming vacía."],
    serviciosTitulo: "Servicios típicos de un grooming", quien: "El dueño",
    unico: { t: "Pensado para grooming y mascotas", items: [["Varias mascotas en la misma visita", "El dueño agenda a sus dos perros en la misma cita, cada uno con sus propios servicios."], ["Avisa cuándo toca el baño", "En Turbo, Citaly te muestra qué clientes ya deberían volver, para escribirles por WhatsApp."], ["Grooming a domicilio", "Con el plan Turbo cargás tus zonas y el tiempo de traslado, y avisás cuando vas en camino."], ["Cada servicio con su tiempo", "Baño, corte o deslanado: cada uno con su precio y su duración, sin choques en la agenda."]] },
    extra: [["¿Se pueden agendar varias mascotas del mismo dueño?", "Sí. El dueño las agenda juntas en la misma visita, cada una con sus propios servicios."], ["¿Sirve si hago grooming a domicilio?", "Sí. El plan Turbo trae servicio a domicilio con zonas, tiempo de traslado y aviso de «voy en camino»."]]
  }
};
// Grupos del índice /para/ (y orden del pie). Toda carpeta de TIPOS tiene que estar en un grupo.
const GRUPOS = [["Carros", ["detailing", "lavacar", "pulido", "polarizado", "taller"]], ["Belleza y cuidado personal", ["barberia", "salon", "unas", "spa"]], ["Más negocios", ["consultorio", "tatuajes", "mascotas"]]];
const CARROS = new Set(GRUPOS[0][1]);
const tipoDe = k => TIPOS[k].tipo || k;   // tipo de cfg.js (consultorio → salud)
for (const k of Object.keys(TIPOS)) {
  if (!C.types[tipoDe(k)]) throw new Error(`El tipo «${tipoDe(k)}» de /para/${k}/ no existe en cfg.js`);
  if (GRUPOS.filter(([, l]) => l.includes(k)).length !== 1) throw new Error(`/para/${k}/ tiene que estar en un solo grupo de GRUPOS`);
}
if (GRUPOS.flatMap(([, l]) => l).some(k => !TIPOS[k])) throw new Error("GRUPOS nombra una carpeta que no está en TIPOS");


// ---- Diseño: el mismo de la página de venta. Se toma de index.html para que haya una sola fuente.
const VENTA = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const ESTILO = (VENTA.match(/<style>([\s\S]*?)<\/style>/) || [])[1];
const GUION0 = [...VENTA.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes("50/50 de la portada"));
const DEMO = (VENTA.match(/<section class="demo clara" id="demo">[\s\S]*?<\/section>/) || [])[0];
if (!ESTILO || !GUION0 || !DEMO) throw new Error("No encontré el <style>, el script de la portada o la demo en index.html");
// Píxel de Meta: el mismo de la página de venta (PageView, «Lead» al tocar un botón de registro y «Contact» en WhatsApp),
// para que los anuncios que mandan a /para/<rubro>/ se puedan medir y Meta sepa quién llegó a registrarse.
const PIXEL = (VENTA.match(/<!-- Meta Pixel -->[\s\S]*?<!-- End Meta Pixel -->\s*<script>[\s\S]*?<\/script>/) || [])[0];
if (!PIXEL || !/fbq\('init','\d{10,20}'\)/.test(PIXEL) || !/"Lead"/.test(PIXEL)) throw new Error("No encontré el píxel de Meta (con su «Lead») en index.html");
if (!/function origen\(\)/.test(GUION0) || !/function ctaOri\(\)/.test(GUION0)) throw new Error("El guion de index.html ya no trae origen()/ctaOri(): los anuncios que mandan a /para/ perderían su ?desde=");
// En /para/ el rubro es fijo y los botones ya traen su &tipo=. El guion de index.html no los toca cuando la página no tiene
// selector de rubro (ctas() sale de una vez); aquí solo se comprueba que ese freno siga ahí.
if (!/function ctas\(\)\{if\(!\$\("rub1"\)&&!\$\("rub2"\)\)return;/.test(GUION0)) throw new Error("ctas() de index.html ya no se frena sin selector de rubro: los botones de /para/ perderían su &tipo=");
const GUION = GUION0;

// Mensajes, servicio estrella, ícono y color de luz de cada rubro: los mismos del objeto RB del guion de index.html, para
// que /para/<rubro>/ y la página de venta cuenten la misma historia. Se lee el objeto entero (no importa el orden).
const RBm = GUION0.match(/var FIN=("(?:[^"\\]|\\.)*");\s*var RB=(\{[\s\S]*?\n\}),ORD=/);
if (!RBm) throw new Error("No encontré el objeto RB (rubros) en el guion de index.html");
const rbCtx = {}; vm.createContext(rbCtx);
vm.runInContext(`var FIN=${RBm[1]};this.__RB=${RBm[2]};`, rbCtx);
const RB = rbCtx.__RB;
const PORTADA_RB = {};
for (const k of Object.keys(TIPOS).filter(k => !CARROS.has(k))) {
  const t = tipoDe(k), r = RB[t], S = C.types[t].svc;
  if (!r || !Array.isArray(r.m) || r.m.length < 2 || !r.que || !r.res || !r.ic || !/^#[0-9a-f]{3,8}$/i.test(r.l || "")) throw new Error(`Faltan datos del rubro «${t}» en RB (index.html)`);
  const est = S.find(s => s[0] === r.que);
  if (!est || !(+est[1] > 0)) throw new Error(`El servicio estrella «${r.que}» de «${t}» no está en cfg.js o no tiene precio`);
  if (!r.res.startsWith(r.que)) throw new Error(`La tarjeta de reserva de «${t}» no habla de «${r.que}»`);
  for (const f of [`img/ic/${r.ic}.png`, `img/ic/mini/${r.ic}.webp`]) if (!fs.existsSync(path.join(ROOT, f))) throw new Error("Falta " + f);
  PORTADA_RB[k] = { chat: r.m, svc: r.que, monto: +est[1], res: r.res, cli: r.cli || "Carlos Jiménez", ic: r.ic, luz: r.l, p1: r.p1, pq: r.pq };
}

// Lo que se ve en la portada 50/50 de cada rubro: mensajes sin contestar y el servicio que entra reservado.
const PORTADA = {
  detailing: { chat: ["¿Cuánto cuesta para mi carro?", "¿Tiene campo esta semana?"], svc: "Corrección de pintura" },
  lavacar: { chat: ["¿Tiene campo hoy?", "¿Cuánto el lavado completo?"], svc: "Lavado completo" },
  pulido: { chat: ["¿Cuánto por pulir los focos?", "¿Llega a domicilio?"], svc: "Pulido de focos" },
  polarizado: { chat: ["¿Cuánto cuesta el polarizado?", "¿Tiene campo mañana?"], svc: "Polarizado completo" },
  taller: { chat: ["¿Me lo puede revisar hoy?", "¿Cuánto el cambio de aceite?"], svc: "Cambio de aceite" }
};

const css = ESTILO + `
/* --- propio de las páginas por rubro y de /para/ --- */
.portada h1.largo{font-size:clamp(32px,7.4vw,60px);max-width:17em;margin-inline:auto}
.portada.sola{padding-bottom:clamp(64px,9vw,120px)}
.sobre{font:700 clamp(17px,1.9vw,21px)/1.25 var(--h);letter-spacing:-.01em;color:var(--humo);margin-bottom:20px}
.tags{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
.tags li{padding:10px 16px;border-radius:999px;background:#fff;box-shadow:inset 0 0 0 1.5px var(--raya);font-weight:600}
.trae.sin li{grid-template-columns:1fr}.trae.sin p{grid-column:1}
.otro{margin-top:clamp(56px,7vw,96px)}
.caso.osc{padding:clamp(72px,9vw,130px) 0}
.caso.osc .pie,.caso.osc .quien small{color:var(--humo)}
.caso.osc .texto{color:#d5d0ea;margin-top:18px;font-size:clamp(17px,1.5vw,19px)}
.vermas{margin-top:22px;color:var(--gris)}.vermas a{color:var(--tinta);font-weight:600;text-underline-offset:4px}
.rubros-l{margin-top:8px;display:grid}
.rubros-l li{padding:26px 0;border-top:1px solid var(--raya)}
.rubros-l h3{font-size:clamp(24px,3vw,34px);letter-spacing:-.04em}.rubros-l h3 a{text-decoration:none}
.grupo-t{font:700 clamp(17px,1.9vw,21px)/1.25 var(--h);letter-spacing:-.01em;color:var(--gris);margin:clamp(48px,6vw,80px) 0 6px}
.grupo-t:first-child{margin-top:0}
/* cierre sin capó (rubros que no son de carros): el mismo escenario de la portada, que se enciende al llegar */
.cierre.rb .arte{display:block}
.cierre .arte .pza{left:50%;height:44%;bottom:9%}
.tags li.con{display:grid;gap:2px;border-radius:16px;padding:11px 18px 12px;line-height:1.25}
.tags li.con small{font-weight:600;font-size:14.5px;color:var(--gris)}
.ayuda .caja{max-width:820px}
.ayuda .texto{max-width:34em}
.rubros-l p{color:var(--gris);margin-top:8px;max-width:40em}
.rubros-l .enlace{display:inline-block;margin-top:12px}
.pega.dos{display:flex;gap:8px}
.pega.dos .btn{flex:1 1 0;width:auto;min-width:0;padding:0 14px;white-space:nowrap}
.pega.dos .btn-w{flex:0 0 auto;padding:0 18px;background:#fff;color:var(--tinta);box-shadow:0 16px 34px -10px rgba(0,0,0,.7)}
@media(min-width:860px){.pega.dos{display:none}.trae.dos{grid-template-columns:1fr 1fr}.rubros-l{grid-template-columns:1fr 1fr;column-gap:64px}}
`;

// Vista previa del link (WhatsApp, Facebook, TikTok). El índice y los rubros que no son de carros tienen su propia imagen en
// img/og/para[-carpeta].jpg (las dibuja tools/gen-para-og.py); las de carros siguen con og-citaly.png, que habla de carros.
// El ?v= es el hash de la imagen: si se vuelve a dibujar, cambia solo y las redes sueltan la vieja.
const ogDe = pathUrl => {
  const carpeta = pathUrl.replace(/^\/para\/|\/$/g, ""), rel = `img/og/para${carpeta ? "-" + carpeta : ""}.jpg`, f = path.join(ROOT, rel);
  if (!fs.existsSync(f)) return `<meta property="og:image" content="${ORIGIN}/img/og-citaly.png?v=20261206">`;
  const v = crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex").slice(0, 8);
  return `<meta property="og:image" content="${ORIGIN}/${rel}?v=${v}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`;
};
const head = (t, desc, pathUrl, ld, conCarro, icono, rubro) => `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(t)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${ORIGIN}${pathUrl}">
<meta property="og:type" content="website"><meta property="og:locale" content="es_CR"><meta property="og:site_name" content="Citaly">
<meta property="og:url" content="${ORIGIN}${pathUrl}"><meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${esc(desc)}">
${ogDe(pathUrl)}<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#07060c">
<link rel="icon" href="/favicon-32.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=Figtree:wght@400;600;700&display=swap" rel="stylesheet">
${conCarro || rubro ? `<link rel="preload" as="image" href="/img/venta/${rubro || "capo"}-m.webp" media="(max-width:760px)">
<link rel="preload" as="image" href="/img/venta/${rubro || "capo"}.webp" media="(min-width:761px)">
` : ""}${icono ? `<link rel="preload" as="image" href="/img/ic/${icono}.png">
<link rel="stylesheet" href="/fotos-rubro.css">
<script type="module" src="/fotos-rubro.js"></script>
` : ""}<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>${css}</style>
${PIXEL}
</head>
<body>`;

// 5 dic 2026: la promo de Arranque es solo el primer mes (C.promoMesesTxt dice «el primer mes» o «los primeros N meses»)
const mesesPromo = () => (C.promoMesesTxt ? C.promoMesesTxt() : `los primeros ${C.monthly.promoMonths} meses`);
const promoTxt = () => { const p = crc(C.monthly.promo), m = mesesPromo(); return `<span class="largo">Promo de lanzamiento: plan Arranque a <b>${p}</b> ${m}. <u>Quiero la promo</u></span><span class="corto">Promo: Arranque a <b>${p}</b> ${m}</span>`; };
const nav = (carpeta, tipo) => `
<a class="promo" href="${CTA(carpeta, tipo)}">${promoTxt()}</a>
<header class="menu"><div class="caja">
  <a class="logo" href="/"><img src="/icon-192.png" alt="" width="30" height="30">citaly</a>
  <nav aria-label="Principal"><a class="solo-compu" href="/para/">Para tu negocio</a><a class="solo-compu" href="/#precio">Planes</a><a class="ini" href="/app/">Iniciar sesión</a><a class="btn btn-p" href="${CTA(carpeta, tipo)}">Probar gratis</a></nav>
</div></header>`;
const dock = (carpeta, tipo) => `<div class="pega dos" id="pega"><a class="btn btn-p" href="${CTA(carpeta, tipo)}">Probar gratis ${C.trialDays} días</a><a class="btn btn-w" href="${WA}" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp">WhatsApp</a></div>`;
const foot = otros => `<footer class="pata"><div class="caja">
  <a class="logo" href="/" style="color:#fff;font-size:19px"><img src="/icon-192.png" alt="" width="24" height="24" style="width:24px;height:24px;border-radius:7px">citaly</a>
  <nav aria-label="Pie de página"><a href="${WA}" target="_blank" rel="noopener">WhatsApp ${WA_TXT}</a><a href="https://www.tiktok.com/@citaly444" target="_blank" rel="noopener">TikTok</a><a href="/para/">Todos los tipos de negocio</a>${otros}<a href="/blog/">Blog</a><a href="/herramientas/">Herramientas gratis</a><a href="/terminos.html">Términos</a><a href="/privacidad.html">Privacidad</a></nav>
  <span>Hecho en Costa Rica.</span>
</div></footer>`;
// CITALY_RAIZ: /para/<rubro>/ vive en una subcarpeta, así que los íconos grabados de la demo (img/ic/mini/…) se piden desde la raíz.
const guion = datos => `${datos ? `<script>window.CITALY_RAIZ="/";window.CITALY_DEMO=${JSON.stringify(datos).replace(/</g, "\\u003c")}</script>\n` : ""}<script>${GUION}</script>`;

const foto = (archivo, extra = "") => `<picture><source media="(max-width:760px)" srcset="/img/venta/${archivo}-m.webp"><img ${extra}src="/img/venta/${archivo}.webp" alt="" width="1920" height="1080" loading="lazy"></picture>`;
// Respaldo de portada y cierre mientras fotos-rubro.js prepara las dos fotos: luces y el ícono grabado del rubro. `viva` = encendido, `opaca` = apagado.
const pieza = ic => `<span class="pza"><img src="/img/ic/${ic}.png" alt="" width="256" height="256" decoding="async"></span>`;
const arte = (clase, ic, extra = "") => `<div class="arte ${clase}" ${extra}aria-hidden="true"><i class="luz b"></i><i class="luz"></i>${pieza(ic)}</div>`;
// Cierre. En carros el capó termina de pulirse; sin capó (`esc` = {ic, luz}) es el mismo escenario de la portada, apagado,
// que se enciende de izquierda a derecha con la misma cinta (el guion anima #brillo y #raya igual que con la foto).
const cierre = (titulo, texto, carpeta, tipo, escena) => `
<section class="cierre osc${escena ? " rb" : ""}" id="cierre"${escena ? ` style="--rl:${escena.luz}"` : ""}>
  <div class="fondo" aria-hidden="true">${escena ? arte("opaca", escena.ic) + arte("viva brillo", escena.ic, 'id="brillo" ') : foto("capo-opaco") + foto("capo", 'class="brillo" id="brillo" ')}<i class="raya" id="raya"></i></div>
  <div class="caja">
    <h2>${titulo}</h2>
    <p class="bajada">${texto}</p>
    <div class="hacer"><a class="btn btn-p" href="${CTA(carpeta, tipo)}">Crear mi cuenta gratis</a><a class="btn btn-s" href="${WA}" target="_blank" rel="noopener">Escribinos por WhatsApp</a></div>
  </div>
</section>`;

// La portada cuenta la misma historia que la página de venta: el cliente pregunta, nadie contesta y se va con otro;
// con Citaly reserva solo. `monto` es el precio del servicio estrella del rubro (cfg.js).
// `o` (rubros sin carros): {carpeta, ic, luz, res, cli, ella}. Sin `o` es la portada de carros de siempre, con la foto del capó.
function carro(svc, varia, chat, monto, o) {
  const horas = ["9:47", "9:52"], plata = monto > 0 ? crc(monto) : "", solo = o && o.ella ? "sola" : "solo";
  const res = o ? esc(o.res).replace(/ ([ap])\. m\./g, "&nbsp;$1.&nbsp;m.") : `${esc(svc)}${varia ? ", SUV" : ""}. Sábado 9:00&nbsp;a.&nbsp;m.`;
  return `
  <div class="carro${o ? " rb" : ""}" id="carro"${o ? ` data-foto="${o.carpeta}" style="--rl:${o.luz}"` : ""}>
    ${o ? arte("viva", o.ic) : `<picture><source media="(max-width:760px)" srcset="/img/venta/capo-m.webp"><img class="foto" src="/img/venta/capo.webp" alt="Capó de un carro negro recién pulido, con el reflejo de dos luces de taller" width="1920" height="1080" fetchpriority="high"></picture>`}
    <div class="lado sin" id="ladoSin">
      ${o ? arte("opaca", o.ic) : `<picture><source media="(max-width:760px)" srcset="/img/venta/capo-opaco-m.webp"><img class="foto" src="/img/venta/capo-opaco.webp" alt="" width="1920" height="1080"></picture>`}
      <span class="cinta">Sin Citaly</span>
      <div class="chat" aria-hidden="true">${chat.slice(0, 2).map((m, i) => `<div class="msj paso" style="--d:${[".5s", "1.2s"][i]}">${esc(m)}<time>${horas[i]} p. m.</time></div>`).join("")}<span class="sinresp paso" style="--d:1.9s"><i>2</i> sin contestar</span><div class="msj adios paso" style="--d:2.9s">Ya no, gracias. Ya me atendieron en otro lado.<time>10:40 p. m.</time></div><div class="perdio paso" style="--d:3.8s"><b>Se fue con otro</b><small>que le contestó primero</small>${plata ? `<span>−${plata}</span>` : ""}</div></div>
    </div>
    <div class="lado con" id="ladoCon">
      <span class="cinta">Con Citaly</span>
      <div class="aviso" aria-hidden="true">
        <div class="tarj paso" style="--d:.8s"><img src="/icon-192.png" alt="" width="36" height="36"><b>Nueva reserva</b><span>${res}</span><em class="solo">Reservó ${solo} a las 9:48&nbsp;p.&nbsp;m.</em></div>
        <div class="tarj fila paso" style="--d:1.4s"><span class="hora">9:00<br>a.&nbsp;m.</span><b>${esc(o ? o.cli : "Carlos Jiménez")}</b><span class="que">${esc(svc)}</span><span class="ok">Confirmada</span></div>
        <ul class="pros"><li class="paso" style="--d:2s">Vio su precio exacto</li><li class="paso" style="--d:2.3s">Apartó la hora ${solo}</li><li class="paso" style="--d:2.6s">Te llegó el aviso al celular</li></ul>${plata ? `
        <div class="gano paso" style="--d:3.4s"><b>+${plata}</b>en tu agenda</div>` : ""}
      </div>
    </div>
    <div class="linea" id="linea">
      <div class="perilla" id="perilla" tabindex="0" role="slider" aria-orientation="horizontal" aria-label="Comparar: sin Citaly y con Citaly" aria-valuemin="4" aria-valuemax="96" aria-valuenow="50" aria-valuetext="50 % con Citaly"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6"/></svg></div>
      <span class="pista" aria-hidden="true">Deslizá la cinta</span>
    </div>
  </div>`;
}

// Servicios de ejemplo del rubro (cfg.js) para la demo que se toca. Si el servicio cambia por vehículo, SUV y pick-up
// salen un poco más caros: es solo para que se vea cómo cambia el precio (cada negocio pone los suyos).
const dur = m => m < 60 ? m + " min" : (m % 60 ? Math.floor(m / 60) + " h " + (m % 60) + " min" : (m / 60) + " h");
const icono = n => /lavado|chas/i.test(n) ? "gota" : /interior|tapic/i.test(n) ? "asiento" : /foco/i.test(n) ? "foco" : /diagn|aceite|freno|revisi/i.test(n) ? "llave" : "brillo";
const redondo = n => { const paso = n < 20000 ? 500 : n < 50000 ? 1000 : 5000; return Math.round(n / paso) * paso; };
const demoDatos = S => ({ veh: S.some(s => s[4]), svc: S.slice(0, 4).map(s => ({ n: s[0], p: s[4] ? [s[1], redondo(s[1] * 115 / 100), redondo(s[1] * 125 / 100)] : [s[1], s[1], s[1]], t: dur(s[2]), i: icono(s[0]) })) });
// Rubros sin carros: sin pregunta de vehículo y con el ícono grabado de cfg.js ("img:tijeras" → g:"tijeras"). Los servicios
// sin precio («Cotización de diseño») no van en la demo, que muestra precios; en la lista de servicios salen como «Consultar».
const grabado = s => { const g = /^img:([a-z0-9_]+)$/.exec(s[3] || ""); return g && fs.existsSync(path.join(ROOT, "img/ic/mini", g[1] + ".webp")) ? { g: g[1] } : { i: "brillo" }; };
const demoSinCarro = S => ({ veh: false, svc: S.filter(s => +s[1] > 0).slice(0, 4).map(s => ({ n: s[0], p: [s[1], s[1], s[1]], t: dur(s[2]), ...grabado(s) })) });

// Lo mismo que hace el guion de la página de venta con un rubro que no es de carros: los planes se dicen sin carros.
const SIN_CARROS = [[/ con precio por vehículo/, " con tus precios"], [/Clientes e historial de cada carro/, "Clientes y su historial"]];
function planes(carpeta, tipo, car) {
  const P = C.plans, sel = { arranque: P.arranque.inc.slice(0, 6), turbo: P.turbo.inc.slice(1, 8), nitro: P.nitro.inc.slice(1, 7) };
  return ["arranque", "turbo", "nitro"].map(k => {
    const p = P[k], promo = k === C.promoPlan;
    const precio = promo
      ? (C.monthly.promoMonths === 1
        ? `<p class="precio"><b>${crc(C.monthly.promo)}</b>el primer mes</p><p class="luego">Después, ${crc(p.crc)} al mes.</p>`
        : `<p class="precio"><b>${crc(C.monthly.promo)}</b>al mes</p><p class="luego">los primeros ${C.monthly.promoMonths} meses. Después, ${crc(p.crc)} al mes.</p>`)
      : `<p class="precio"><b>${crc(p.crc)}</b>al mes</p><p class="luego">Sin contrato.</p>`;
    const anual = p.yr ? `<p class="luego">o ${crc(p.yr.crc)} al año (2 meses gratis)</p>` : "";
    return `<article class="plan${p.pop ? " pop" : ""}">${promo ? '<span class="cinta">Promo de lanzamiento</span>' : p.pop ? '<span class="cinta">El más elegido</span>' : ""}<h3>${esc(p.n)}</h3><p class="para">${esc(p.tag)}</p>${precio}${anual}<ul>${sel[k].map(x => `<li>${esc(SIN_CARROS.reduce((t, [a, b]) => car ? t : t.replace(a, b), x.replace("que tú editas", "que vos editás")))}</li>`).join("")}</ul><div class="abajo"><a class="btn ${p.pop ? "btn-p" : "btn-s"}" href="${CTA(carpeta, tipo)}" style="width:100%">Probar ${esc(p.n)} gratis</a></div></article>`;
  }).join("");
}

// Enlaces del pie a las páginas hermanas, en el orden de los grupos del índice.
const hermanas = salvo => GRUPOS.flatMap(([, l]) => l).filter(k => k !== salvo).map(k => `<a href="/para/${k}/">Sistema de citas para ${esc(TIPOS[k].corto)}</a>`).join("");

function paginaTipo(carpeta, T) {
  const tipo = tipoDe(carpeta), car = CARROS.has(carpeta), R = car ? null : PORTADA_RB[carpeta];
  const S = (C.types[tipo] && C.types[tipo].svc) || [], svc = S.map(s => s[0]), rubro = (C.types[tipo] && C.types[tipo].n) || T.corto;
  const estrella = car ? (S.find(s => s[0] === PORTADA[carpeta].svc) || S[0] || ["Tu servicio"]) : S.find(s => s[0] === R.svc);
  const cta = CTA(carpeta, tipo);
  const faq = [
    ["¿Necesito tarjeta para probar Citaly?", `No. Son ${C.trialDays} días gratis con el plan Nitro completo, sin tarjeta y sin contrato. Después elegís tu plan.`],
    ["¿Cuánto cuesta?", `El plan Arranque cuesta ${crc(C.monthly.promo)} ${mesesPromo()} y después ${crc(C.plans.arranque.crc)} al mes, o ${crc(C.plans.arranque.yr ? C.plans.arranque.yr.crc : C.plans.arranque.crc * 10)} si pagás el año. Si una sola cita al mes que hoy se te pierde vale más que eso, el plan se paga solo.`],
    ["¿Sigo usando mi WhatsApp?", `Sí. Confirmar y recordar citas con un toque desde tu propio WhatsApp es gratis en todos los planes. Citaly agenda; vos seguís hablando con tus ${T.gente || "clientes"} como siempre.`],
    ["¿Funciona en iPhone y Android?", "Sí. Se instala desde el navegador del celular y también se usa en computadora."],
    ["¿Es difícil de configurar?", `Elegís «${rubro}» al crear tu cuenta y Citaly carga servicios de ejemplo para que solo cambiés nombres, precios y horario. Si te trabás, te ayudamos por WhatsApp al ${WA_TXT}.`],
    ...T.extra
  ];
  const url = `${ORIGIN}/para/${carpeta}/`;
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "SoftwareApplication", name: "Citaly", description: T.desc, url, applicationCategory: "BusinessApplication", operatingSystem: "Web, Android, iOS",
      offers: ["arranque", "turbo", "nitro"].map(k => ({ "@type": "Offer", name: C.plans[k].n, price: String(C.plans[k].crc), priceCurrency: "CRC" })) },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Citaly", item: ORIGIN + "/" },
      { "@type": "ListItem", position: 2, name: "Para tu negocio", item: ORIGIN + "/para/" },
      { "@type": "ListItem", position: 3, name: "Citas para " + T.corto, item: url } ] },
    // solo las preguntas que se ven en la página, con el mismo texto
    { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) } ] };
  // Textos de la demo que se ajustan por rubro. Si index.html cambia alguno, esto avisa en vez de dejarlo pasar.
  const cambia = (html, de, a) => { if (!html.includes(de)) throw new Error("Cambió un texto de la demo en index.html («" + de + "»): revisar paginaTipo()"); return html.replace(de, () => a); };
  let demo = DEMO.replace(/src="icon-192\.png"/g, 'src="/icon-192.png"');
  demo = cambia(demo, "Tocá el celular como si fueras el cliente. Son tres toques y no descarga nada.", `Tocá el celular como si fueras tu ${carpeta === "consultorio" ? "paciente" : "cliente"}. Los ${carpeta === "consultorio" ? "tipos de cita" : "servicios"} son los de ejemplo del tipo «${esc(rubro)}»: después ponés los tuyos, con tus precios.`);
  if (carpeta === "consultorio") demo = cambia(demo, "Así reserva tu cliente. Probalo.", "Así reserva tu paciente. Probalo.");
  if (!car) {   // sin carros: los mismos textos que pone la página de venta al elegir el rubro (RB.p1, RB.pq) y su ícono arriba
    demo = cambia(demo, "Elige su carro y el servicio", esc(R.p1[0]));
    demo = cambia(demo, "Ve el precio exacto para su vehículo, sin preguntarte.", esc(R.p1[1]));
    demo = cambia(demo, '<p class="preg">¿Qué vehículo es?</p>', '<p class="preg" hidden></p>');
    demo = cambia(demo, '<p class="preg">¿Qué te vas a hacer?</p>', `<p class="preg">${esc(R.pq)}</p>`);
    const cab = demo.match(/<div class="cab"><i>[\s\S]*?<\/i>/);
    if (!cab) throw new Error("Cambió la cabecera del celular de la demo en index.html: revisar paginaTipo()");
    demo = demo.replace(cab[0], () => `<div class="cab"><i><img src="/img/ic/mini/${R.ic}.webp" alt="" width="96" height="96" decoding="async"></i>`);
  } else if (!S.some(s => s[4])) {   // rubros donde el precio no cambia por vehículo (taller): la demo no pregunta el vehículo
    demo = cambia(demo, "Elige su carro y el servicio", "Elige el servicio");
    demo = cambia(demo, "Ve el precio exacto para su vehículo, sin preguntarte.", "Ve el precio y cuánto dura, sin preguntarte.");
  }
  const portada = car
    ? carro(estrella[0], !!estrella[4], PORTADA[carpeta].chat, estrella[4] ? redondo((+estrella[1] || 0) * 115 / 100) : +estrella[1] || 0)
    : carro(R.svc, false, R.chat, R.monto, { carpeta, ic: R.ic, luz: R.luz, res: R.res, cli: R.cli, ella: T.ella });
  const caso = car ? `
<section class="caso osc" id="caso">
  <div class="caja">
    <div>
      <div class="fotos">
        <figure><span class="cinta">Antes</span><img src="/demo/glassstudiocr/antes.jpg" alt="Parabrisas opaco antes del pulido" width="1000" height="750" loading="lazy"></figure>
        <figure><span class="cinta">Después</span><img src="/demo/glassstudiocr/despues.jpg" alt="El mismo parabrisas después del pulido" width="1000" height="750" loading="lazy"></figure>
      </div>
      <p class="pie">Un parabrisas antes y después de pasar por GlassStudioCR.</p>
    </div>
    <div>
      <h2>Hecho por un dueño de negocio de carros</h2>
      <p class="texto">Citaly nació en GlassStudioCR, mi negocio de pulido de parabrisas y focos en Alajuela. Lo armé primero para mis propias reservas y hoy lo abro a otros negocios de carros. Si algo no te funciona, me escribís por WhatsApp al ${WA_TXT} y te ayudo.</p>
      <div class="ligas"><a class="btn btn-s" href="https://citas.glassstudiocr.com/reservar" target="_blank" rel="noopener">Ver cómo reservan sus clientes</a></div>
    </div>
  </div>
</section>` : `
<section class="caso osc ayuda" id="ayuda">
  <div class="caja">
    <div>
      <h2>¿Preferís que te lo dejemos listo?</h2>
      <p class="texto">Nos escribís por WhatsApp al ${WA_TXT} y te dejamos tu cuenta lista con tus servicios, fotos y precios, sin costo. Si después algo no te funciona, nos volvés a escribir y te ayudamos.</p>
      <div class="ligas"><a class="btn btn-s" href="${WA}" target="_blank" rel="noopener">Pedir ayuda por WhatsApp</a></div>
    </div>
  </div>
</section>`;
  return head(T.title, T.desc, `/para/${carpeta}/`, ld, car, car ? "" : R.ic, car ? "" : carpeta) + nav(carpeta, tipo) + `
<main>
<section class="portada osc" id="portada">
  <div class="texto">
    <h1 class="largo"><span class="sube">${esc(T.h1)}</span></h1>
    <p class="bajada sube d1">${esc(T.lead)}</p>
    <div class="hacer sube d2"><a class="btn btn-p" href="${cta}">Crear mi cuenta gratis</a><span class="nota">${C.trialDays} días gratis, sin tarjeta y sin contrato.</span></div>
  </div>${portada}
</section>

<section class="lema osc">
  <div class="caja"><h2 class="sobre">${esc(T.sobre || "Lo que le pasa a casi todo negocio de " + T.corto)}</h2><p id="lema">${esc(T.dolor.join(" "))}</p></div>
</section>

${demo}

<section class="blanca" id="unico">
  <div class="caja">
    <h2>${esc(T.unico.t)}</h2>
    <ul class="trae sin dos">${T.unico.items.map(([h, p]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join("")}</ul>
    <div class="otro">
      <h2>Y todo esto viene incluido</h2>
      <ul class="trae sin">
        <li><h3>Página de reservas 24/7</h3><p>${car ? "El cliente elige servicio, vehículo, día y hora" : esc(T.quien) + " elige el servicio, el día y la hora"}, y ve el precio antes de confirmar.</p></li>
        <li><h3>Página web de tu negocio</h3><p>Con tus servicios, fotos, reseñas y preguntas frecuentes, lista para compartir en tus redes.</p></li>
        <li><h3>Aviso de cada reserva</h3><p>Te llega al celular apenas alguien reserva, para que no te tome por sorpresa.</p></li>
      </ul>
    </div>
  </div>
</section>

<section class="clara">
  <div class="caja">
    <h2>Cómo funciona</h2>
    <ol class="pasos fijos">
      <li><h3>Creás tu cuenta</h3><p>Elegís «${esc(rubro)}» y en 2 minutos tenés tu página con servicios de ejemplo.</p></li>
      <li><h3>Ajustás lo tuyo</h3><p>Cambiás servicios, precios, horario, logo y color. Sin programar nada.</p></li>
      <li><h3>Compartís tu link</h3><p>Lo ponés en WhatsApp, Instagram y TikTok. Tus ${esc(T.gente || "clientes")} reservan ${T.ella ? "solas" : "solos"}, a toda hora.</p></li>
    </ol>
    <div class="otro">
      <h2>${esc(T.serviciosTitulo)}</h2>
      <p class="bajada">Citaly te los carga como ejemplo. Vos cambiás nombres, precios y duración.</p>
      <ul class="tags">${car ? svc.map(s => `<li>${esc(s)}</li>`).join("") : S.map(s => `<li class="con">${esc(s[0])}<small>${+s[1] > 0 ? crc(s[1]) : "Consultar"} · ${dur(s[2])}</small></li>`).join("")}</ul>
    </div>
  </div>
</section>
${caso}

<section class="blanca" id="planes">
  <div class="caja">
    <h2>Empezá gratis. Pagás cuando te sirva.</h2>
    <div class="planes">${planes(carpeta, tipo, car)}</div>
    <p class="vermas">Pagás con tarjeta o por SINPE Móvil. <a href="/#precio">Ver todos los planes y extras</a>.</p>
  </div>
</section>

<section class="dudas clara">
  <div class="caja">
    <h2>Preguntas frecuentes</h2>
    <div>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
  </div>
</section>
${cierre(`Probá Citaly ${C.trialDays} días, gratis`, "Sin tarjeta, sin contrato y listo en 2 minutos.", carpeta, tipo, car ? null : { ic: R.ic, luz: R.luz })}
</main>
` + foot(hermanas(carpeta)) + dock(carpeta, tipo) + "\n" + guion(car ? demoDatos(S) : demoSinCarro(S)) + `
</body></html>
`;
}

function paginaIndice() {
  const t = "Citaly: sistema de citas para negocios de carros y más";
  const desc = `Sistema de citas y reservas en línea para negocios de carros, barberías, salones, spa, consultorios y más en Costa Rica. ${C.trialDays} días gratis, sin tarjeta.`;
  const orden = GRUPOS.flatMap(([, l]) => l);
  const ld = { "@context": "https://schema.org", "@type": "CollectionPage", name: t, url: ORIGIN + "/para/", hasPart: orden.map(k => ({ "@type": "WebPage", name: TIPOS[k].h1, url: `${ORIGIN}/para/${k}/` })) };
  return head(t, desc, "/para/", ld, false) + nav("inicio") + `
<main>
<section class="portada osc sola">
  <div class="texto">
    <h1 class="largo"><span class="sube">Un sistema de citas hecho para tu tipo de negocio</span></h1>
    <p class="bajada sube d1">Elegís tu rubro y Citaly te arma la página de reservas, la agenda y los servicios de ejemplo. ${C.trialDays}&nbsp;días gratis, sin tarjeta. Después, desde ${crc(C.plans.arranque.crc)}&nbsp;al&nbsp;mes, sin contrato.</p>
    <div class="hacer sube d2"><a class="btn btn-p" href="${CTA("inicio")}">Crear mi cuenta gratis</a></div>
  </div>
</section>

<section class="blanca">
  <div class="caja">
    ${GRUPOS.map(([g, l]) => `<h2 class="grupo-t">${esc(g)}</h2>
    <ul class="rubros-l">${l.map(k => { const v = TIPOS[k]; return `<li><h3><a href="/para/${k}/">Sistema de citas para ${esc(v.corto)}</a></h3><p>${esc(v.lead)}</p><a class="enlace" href="/para/${k}/">Ver cómo funciona para ${esc(v.corto)}</a></li>`; }).join("")}</ul>`).join("\n    ")}
    <p class="vermas">¿Tu negocio es de otro tipo, como refrigeración, fisioterapia o clases particulares? También funciona. Escribinos por WhatsApp al <a href="${WA}" target="_blank" rel="noopener">${WA_TXT}</a>.</p>
  </div>
</section>
${cierre(`Probá Citaly ${C.trialDays} días, gratis`, "Sin tarjeta, sin contrato y listo en 2 minutos.", "inicio")}
</main>
` + foot(hermanas(null)) + dock("inicio") + "\n" + guion(null) + `
</body></html>
`;
}

const out = { "para/index.html": paginaIndice() };
for (const [k, T] of Object.entries(TIPOS)) out[`para/${k}/index.html`] = paginaTipo(k, T);

const LM = path.join(ROOT, "tools", "para-lastmod.json");
const lm = fs.existsSync(LM) ? JSON.parse(fs.readFileSync(LM, "utf8")) : {};
const urls = [];
for (const [rel, html] of Object.entries(out)) {
  const file = path.join(ROOT, rel); fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  const h = crypto.createHash("sha1").update(html).digest("hex");
  if (!lm[rel] || lm[rel].h !== h) lm[rel] = { h, d: today };
  urls.push([rel === "para/index.html" ? "/para/" : "/" + rel.replace("index.html", ""), lm[rel].d]);
  const m = html.match(/<meta name="description" content="([^"]*)"/), t = html.match(/<title>([^<]*)/);
  console.log(rel, "· title", t[1].length, "· desc", m[1].length);
}
fs.writeFileSync(LM, JSON.stringify(lm, null, 1) + "\n");

const smPath = path.join(ROOT, "sitemap.xml");
let sm = fs.readFileSync(smPath, "utf8").replace(/\s*<url><loc>https:\/\/citalyapp\.com\/para\/[^<]*<\/loc>[^]*?<\/url>/g, "");
sm = sm.replace("</urlset>", urls.map(([u, d]) => `  <url><loc>${ORIGIN}${u}</loc><lastmod>${d}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>\n`).join("") + "</urlset>");
fs.writeFileSync(smPath, sm);

