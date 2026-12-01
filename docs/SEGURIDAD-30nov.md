# Seguridad del 30 nov · cómo publicarla paso a paso

## Qué arregla (en corto)
1. **Datos de la mensualidad.** Antes, cualquiera que supiera el código de un negocio podía ver el correo del dueño y cuánto paga. Ahora eso queda privado. Las páginas públicas leen solo si el negocio está **al día o no** (una copia nueva que se llama «estado público»).
2. **Citas armadas a mano.** Una cita de la página de reservas ya no puede traer datos de más ni textos gigantes.
3. **El plan en la página pública.** Un dueño que sepa de computadoras ya no puede ponerle a su página más fotos, servicios o estilos de los que paga.

Para los dueños y sus clientes **no cambia nada que se vea**. No sale ninguna novedad en la app.

## Antes de empezar
- Hacelo en la compu, con calma, en un rato con pocas reservas (de noche está bien).
- Son 3 cosas que se publican en 3 lugares distintos: el **código** (GitHub), las **reglas** (Firebase) y el **Worker** (Cloudflare). El orden importa: seguí los pasos tal cual.
- Después de cada paso hay una forma de revisar y una forma de volver atrás.

---

## Paso 1 · Publicar el código (Claude, con tu visto bueno)
Claude pasa la rama `seguridad-30nov` a `main`. En 1 minuto queda en citalyapp.com.

**Revisar:**
- Abrí tu página de prueba y su página de reservas: se ven y funcionan como siempre.
- Abrí la app con tu cuenta: entra normal.
- Abrí el admin: entra normal.
- **Importante:** si tenés el admin abierto en otra compu o en el celular, cerralo y volvelo a abrir (o recargá la página). Un admin viejo abierto no escribe el estado público al registrar un pago o pausar.

**Si algo sale mal:** decile a Claude que deshaga el paso 1 (vuelve `main` como estaba). Todavía no se ha tocado nada más.

## Paso 2 · Pegar las reglas del PASO 1 en Firebase (vos)
Estas reglas **no cierran nada**: solo agregan el «estado público».

1. Abrí `docs/reglas-paso-1.rules` en GitHub y copiá TODO el texto.
2. Entrá a https://console.firebase.google.com/project/citaly-cb101/firestore/rules
3. Borrá lo que hay, pegá lo nuevo y tocá **Publicar**.

**Revisar:** en el admin → Más → Enlaces → **Revisar estado público**. Tiene que salir un resumen (por ejemplo «20 por arreglar»), NO un mensaje rojo de «faltan las reglas nuevas».

**Si algo sale mal:** en esa misma pantalla de Firebase, a la izquierda está el historial de reglas: elegí la versión de antes y publicala otra vez.

## Paso 3 · Sincronizar el estado público (vos, en el admin)
1. Admin → Más → Enlaces → **Sincronizar estado público** → Aceptar.
2. Sale algo como «Creados: 20 · Corregidos: 0 · Ya estaban bien: 0».

Solo escribe el estado público (si está al día, pausado o vencido). No toca planes, pagos ni páginas.

**Revisar:** tocá **Revisar estado público**: tiene que decir **«Todo al día ✓»**.
Si sale una lista de «Sin mensualidad», son negocios que nunca tuvieron plan: su página sale cerrada, igual que antes. Si alguno debería estar abierto, abrí su ficha y guardala para darle la prueba gratis.

**Si algo sale mal:** no hay que deshacer nada. Ese estado todavía no lo usa nadie para cerrar páginas.

## Paso 4 · Revisar unas páginas (vos)
Abrí 2 o 3 páginas de negocios reales y su «Reservar»: un negocio al día abre normal. Si tenés uno pausado, su página de reservas dice que no está recibiendo reservas, como siempre.

Ojo: en este paso las páginas todavía se guían por la mensualidad de siempre, así que verlas bien no prueba el estado público. La prueba de verdad es esta: en el admin pausá tu negocio de prueba → **Revisar estado público** tiene que seguir diciendo «Todo al día ✓» → reactivalo.

Opcional: admin → Más → Enlaces → **Revisar planes de las páginas**. Lista las páginas que hoy muestran más de lo que su plan permite. No hay que hacer nada: se arreglan solas la próxima vez que el dueño abra la app.

## Paso 5 · Esperar que se regeneren las páginas de los negocios
Las páginas `citalyapp.com/<negocio>` se rehacen solas cada 3 horas. Hay que esperar a que se rehagan **después** del paso 1.

- Para no esperar: https://github.com/est3banbg-ux/Citaly/actions/workflows/seo.yml → **Run workflow** → Run.
- **Revisar:** en esa misma pantalla, la última corrida tiene que estar en verde ✅ y ser de DESPUÉS del paso 1.

**Si no se espera:** no se rompe nada grave; solo que, con las reglas finales, una página vieja de un negocio pausado mostraría el botón de reservar (la reserva igual no entraría).

## Paso 6 · Pegar el Worker nuevo en Cloudflare (vos)
1. Abrí `webhook/worker.js` en GitHub y copiá TODO.
2. https://dash.cloudflare.com → Workers → `bitter-brook-9ee2` → Editar código → borrar todo → pegar → **Implementar**.

Cambio: cuando alguien paga con tarjeta (Polar), además de activar el plan escribe el estado público.

**Revisar:** en el editor de Cloudflare buscá (Ctrl+F) `est/`: tiene que aparecer. El próximo pago con tarjeta debe dejar el negocio «Al día» como siempre.

**Antes de pegar:** este archivo también trae los recordatorios automáticos de WhatsApp. Si todavía NO has pegado el Worker de los recordatorios, avisale a Claude antes de este paso (sin la llave de WhatsApp puesta no manda nada, pero mejor confirmarlo).

**Si algo sale mal:** Cloudflare → el Worker → Implementaciones (Deployments) → volver a la versión anterior.
Ojo: si ya tenés el disparador de WhatsApp `*/10 * * * *`, no lo toqués en este paso.

## Paso 7 · Sincronizar OTRA VEZ (vos, en el admin) — obligatorio
Entre el paso 3 y el 6 pudo entrar un pago con el Worker viejo. Por eso, justo antes de las reglas finales:
1. Admin → Más → Enlaces → **Sincronizar estado público**.
2. **Revisar estado público** → tiene que decir **«Todo al día ✓»**.

## Paso 8 · Pegar las reglas FINALES en Firebase (vos)
Estas sí cierran: la mensualidad queda privada, las citas solo traen lo de la página y la página pública no pasa del plan.

1. Abrí `firestore.rules` en GitHub y copiá TODO.
2. https://console.firebase.google.com/project/citaly-cb101/firestore/rules → borrar → pegar → **Publicar**.

Hacelo apenas termines el paso 7, sin dejar pasar horas.

**Si al tocar Publicar sale un error en rojo:** no se publicó nada y todo sigue igual. Pará ahí y mandale una captura a Claude.

**Revisar (en este orden, unos 15 minutos).** Estas reglas nunca han corrido en el Firebase de verdad, solo en las pruebas de Claude. Por eso hay que probar lo más delicado con tu negocio de prueba:
1. **Reserva sencilla:** abrí la página de reservas de tu negocio de prueba y hacé una reserva: tiene que entrar y verse en la app.
2. **Guardar en la app:** en la app de tu negocio de prueba cambiá algo pequeño (por ejemplo la promo) y guardá: tiene que decir «Guardado».
3. **Registro nuevo (el más importante):** en una ventana privada (incógnito), con otro correo de Google, registrá un negocio nuevo en `citalyapp.com/app/?nuevo=1`. Tiene que llegar a la pantalla de bienvenida. Borralo de una vez desde el admin (ficha → «Pausar o borrar» → Borrar negocio), antes de que le lleguen los correos automáticos. Ojo: a Meta le va a contar un registro de más en los anuncios; es solo ese.
4. **Pausar:** en el admin (ficha → «Pausar o borrar») pausá tu negocio de prueba: su página de reservas tiene que decir que no está recibiendo reservas. Reactivalo: vuelve a abrir. Ojo: al reactivarlo queda «Activo»; si estaba en prueba gratis, la prueba se termina ahí (para un negocio de prueba no importa).
5. **Plan Arranque** (hacelo después del 4, para que el negocio ya diga «Activo» y no «Prueba»; en prueba gratis cuenta como Nitro y no se probaría nada):
   - Admin → ficha → Plan y cobros → «Cambiar plan o fecha» → Arranque, con una fecha que todavía no haya pasado.
   - En la app, revisá que Ajustes → Mi plan diga **Arranque** y guardá un cambio pequeño: «Guardado».
   - Ponelo en Turbo, guardá otra vez, y devolvelo al plan que tenía.
6. **Reserva completa:** si tu negocio de prueba tiene domicilio con zonas, precio por vehículo o «Elegir con quién», hacé una reserva usando todo eso y después cancelala desde el link de «Mi cita».
7. Abrí la página de un negocio real al día y su «Reservar»: abren normal.
8. Admin → Más → Enlaces → Revisar estado público: «Todo al día ✓».

**Si cualquiera de esos falla:** en Firebase, historial de reglas → publicá otra vez las del **paso 1** (las de `docs/reglas-paso-1.rules`). Todo vuelve a funcionar como en el paso 4. Avisale a Claude cuál falló.

---

## Si después un cliente dice «mi página dice cerrado y ya pagué»
1. Admin → Más → Enlaces → **Revisar estado público**. Si sale en «por arreglar», tocá **Sincronizar estado público**.
2. Si el dueño abre su app, también se arregla solo.

**Ojo:** si alguna vez cambiás una mensualidad a mano en la consola de Firebase (sin usar el admin), después tocá **Sincronizar estado público**. Los cambios hechos desde el admin, la app o el pago con tarjeta ya lo hacen solos.

**Rutina:** una vez por semana, admin → Más → Enlaces → **Revisar estado público**. Si no dice «Todo al día ✓», tocá Sincronizar. (Pendiente: que el Worker lo revise solo todos los días.)

## Volver TODO atrás (si hiciera falta)
El orden es al revés y es importante:
1. **Primero las reglas**: publicá las del paso 1 (o las de antes de todo, del historial de Firebase).
2. Después el Worker (Deployments → versión anterior), si se cambió.
3. Al final el código (Claude deshace el paso 1).

Nunca dejés el código viejo con las reglas finales puestas: la página de reservas vieja necesita leer la mensualidad y diría «No se pudo cargar».
