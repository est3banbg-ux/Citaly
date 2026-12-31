# Webhook de Polar (activa el plan solo cuando alguien paga con tarjeta)

Es opcional: sin esto, registrás el pago a mano en el panel (botón Cobrar).

1. Firebase → Configuración del proyecto → Cuentas de servicio → "Generar nueva clave privada". Se baja un .json. No lo compartas.
2. Cloudflare (gratis) → Workers → Crear → pegá el contenido de `worker.js` → Implementar.
3. En el Worker → Configuración → Variables y secretos (tipo Secreto):
   - `FB_PROJECT` = citaly-cb101
   - `FB_CLIENT_EMAIL` = el `client_email` del .json
   - `FB_PRIVATE_KEY` = el `private_key` del .json (completo)
   - `POLAR_WEBHOOK_SECRET` = lo de abajo (paso 4)
4. Polar → Settings → Webhooks → Add endpoint → URL del Worker, eventos `order.paid` y `order.refunded`. Copiá el "secret" y pegalo en el paso 3.
5. Probá con una compra de prueba: el negocio debe pasar a "Al día" y aparecer el pago.

Los productos admitidos son `Citaly Arranque`, `Citaly Turbo` y `Citaly Nitro`, también con el sufijo ` Anual`. Si Polar envía una referencia, debe identificar un solo negocio existente. Solo cuando no incluye referencia se busca el correo normalizado del titular en `subs.email` y se exige una única coincidencia. Los permisos de equipo no identifican al titular. Los casos ambiguos quedan en **Cobros → Pagos de Polar sin cuenta**.

## Medición de suscripciones de Citaly

- El Worker valida la firma de Polar. Para cada pedido guarda el pago privado, la activación del plan y su estado público en una sola operación. Si Firestore falla, Polar recibe HTTP 503 para reintentar. Una entrega repetida del mismo pedido no suma otro mes. El estado público solo incluye estado y vencimiento. Un pago sin negocio o sin plan reconocido queda en Cobros para revisión.
- El importe real se guarda en `charged` con `currency`. Se usa el total después de descuentos e impuestos más el ajuste de saldo aplicado. `amt` sigue siendo una aproximación para el informe histórico en colones. La devolución acumulada se guarda en `refunded`, incluido el impuesto reembolsado. Los reembolsos requieren que el mismo destino de Polar reciba `order.refunded`. Ajustan el marcador sin revocar accesos ni deshacer eventos ya enviados a Meta. Si la devolución total se conoce antes de recibir el pago, se concilia la orden sin extender el plan.
- En el administrador abrí **Plata → Publicidad**. La fecha filtra la creación del negocio en Panamá. El primer cobro mensual posterior se suma aunque termine la pauta. Cada negocio se atribuye al origen que se guardó al registrarlo. Los gastos y el tipo de cambio que ingreses se conservan en ese navegador. No se importan gastos de la cuenta de anuncios.
- El código de retorno `?pago=ok` no mide ventas. Cuando no existe el secreto de servidor, el píxel de la app espera el recibo privado confirmado en `subs` y el inicio de pago del titular en ese dispositivo. Si el navegador no vuelve a abrir Citaly, bloquea el píxel o se opone a medir, el marcador seguirá usando Polar.
- Para el envío en servidor, guardá el token de la API de conversiones de Citaly Web como secreto `META_CAPI_TOKEN` del Worker. No lo pases a la app, al repositorio ni a los registros. El enlace de pago registra el contexto de medición de ese titular en `/meta/checkout`. Solo utiliza los identificadores de Meta existentes y el agente del navegador. Sin cookies útiles o sin contexto se reserva el mismo evento para el navegador del titular, sujeto al inicio local del pago de ese plan y a sus preferencias de privacidad. Un rechazo explícito, GPC o DNT sustituye los identificadores por una marca de exclusión temporal. El respaldo no se activa después de intentar el envío por servidor.
- La API de conversiones recibe un único evento `Subscribe` por primera suscripción con valor positivo, incluido un plan anual. El marcador de la competencia solo cuenta altas mensuales. Los reintentos reutilizan el identificador del evento. El cron de cada hora revisa la cola y retira contextos vencidos. La respuesta de la API no condiciona la activación del plan. Para verificar sin cobros ni red real ejecutá `node tools/pruebas/worker/polar_meta.mjs` y `python tools/pruebas/app/prueba_pixel_suscripcion.py`.
- Las suscripciones nuevas se dirigen exclusivamente a **Citaly Web** (`1980805383279311`). El Worker fija ese destino en la orden y en el recibo privado antes del envío. Si se define la variable opcional `META_CAPI_DATASET_ID`, debe coincidir con ese ID o la medición se omite. El respaldo de la app usa `eventId` y `dataset`. Las pestañas antiguas ignoran el nuevo formato. El píxel anterior (`1670659898178288`) sigue midiendo visitas y registros y reconoce únicamente recibos antiguos de suscripción con `id` sin destino. Las campañas conservan su configuración.
- La hoja de pago prepara la sesión del titular en memoria. Con una sesión reciente, el clic en pagar inicia la solicitud con `keepalive` antes de abrir Polar. Si el aviso de pago llega antes que el contexto, el servidor concede 1,5 segundos adicionales en segundo plano y comprueba de nuevo el estado de la orden. Los reintentos respetan el destino del primer envío. Para diagnóstico se guardan los códigos numéricos de HTTP y de Graph, sin mensajes, cabeceras ni credenciales.
- El archivo desplegable es `webhook/worker.js`. La copia histórica `worker.min.js` no corresponde al servicio actual. Para revertir usá la versión inmediatamente anterior en Cloudflare y revertí el commit web. No borres el historial de pedidos.

**Plan anual y promo de 1 mes (5 dic 2026):**
- **Productos anuales en Polar:** «Citaly Arranque Anual» (US$110), «Citaly Turbo Anual» (US$220) y «Citaly Nitro Anual» (US$450), con cobro cada año. El Worker reconoce el anual por el intervalo del producto (`recurring_interval: year`) o porque el nombre dice «Anual»: suma 12 meses, escribe `ciclo: "anual"`, `price` = precio del año en colones (`ANUAL`) y `months` + 12, sin promo. El link de pago de cada uno va en `cfg.js` → `plans.<plan>.yr.payLink` (mientras esté vacío, la app ofrece el anual solo por SINPE).
- **Precios de tarjeta:** los mensuales pasan a US$11 / US$22 / US$45. En Polar, cambiar el precio del producto **no** cambia lo que pagan los que ya tienen suscripción (revisarlo en Polar antes de confirmar).
- **Promo de Arranque = solo el primer mes** (`PROMO.months = 1`). El descuento de Polar del link de Arranque tiene que durar 1 mes. A quien ya venía pagando con la promo vieja (3 meses) se le respeta: si `subs` no tiene `promoMeses` y ya pagó algún mes, le tocan 3 (`PROMO.antes`). En el primer pago de Arranque el Worker (y el admin) anota `promoMeses` con la que le tocó.
- **El precio que se anota sale de lo que Polar cobró de verdad:** un pago de Arranque de hasta US$2 (`PROMO.usd` × 2) se anota como promo (₡500); uno de US$11 (o los US$9 de antes) como ₡4.900. Así `price`, la plata del mes del admin y el próximo cobro quedan bien aunque el descuento de Polar no calce con la regla. Sin monto (cupón del 100 %), decide la regla.
- **Cambio de plan a media mensualidad** (Polar manda `order.paid` con `billing_reason: "subscription_update"`): se cambian plan, ciclo y precio y NO se suma un mes ni un año. El vencimiento queda en la fecha más lejana entre la que ya tenía y el fin del período que manda Polar (`subscription.current_period_end`): un cambio de plan nunca le quita días que ya tenía (prueba, SINPE, días regalados). Solo de anual a mensual manda la fecha de Polar, que acredita lo no usado y lo gasta en renovaciones de US$0 (cada una suma su mes). Si Polar no manda esa fecha, se trata como un pago normal. Si algún día Polar cobrara en otra moneda que no sea dólares, el monto no se usa para decidir la promo. El pago queda en el reporte con «(cambio de plan)».
- Sumar meses: si el día no existe en el mes de llegada (31 de enero + 1 mes), queda el último día de ese mes, igual que en el admin.
- `amt` del reporte de pagos se calcula con `TC = 450` colones por dólar (aproximado).

**Orden para publicar la oferta del 5 dic:** 1) pegar el Worker nuevo; 2) en Polar: precios US$11 / 22 / 45, descuento de Arranque de 1 mes y los tres productos anuales (los links van a `cfg.js` → `plans.<plan>.yr.payLink`); 3) recién ahí publicar la app y la página de venta (que ya prometen esos precios); 4) el mismo día, cambiar el texto de los anuncios de Meta.

## Prueba gratis: 7 días más (ruta /prueba/extra del mismo Worker, 5 dic 2026)
La app la llama sola cuando el dueño cumple el reto: puso **sus** servicios (no los de ejemplo) y compartió o copió su link. Manda `{idToken}`. El negocio se busca como en `/ia`: el del dueño que se registró solo es `subs/{su uid}` (el registro NO escribe `own/{correo}`); alguien del equipo entra por `own/{correo}`, y solo con el correo verificado (`negocio` si no hay). El Worker revisa: sesión, que el negocio se haya registrado solo (`no_aplica`), que sea prueba (`no_prueba`), que no los haya ganado ya (`ya`), que no haya vencido hace más de 7 días (`vencida`), y que `biz.onb.share` sea `true` y la página `pub/{slug}` sea de ese negocio y tenga servicios (`falta`). Si todo calza, escribe en UNA escritura atómica `subs` (`until` + 7 días desde el vencimiento o desde hoy si ya venció, `ext: 7`, `extAt`) con la condición de que `subs` no haya cambiado desde que lo leyó (`ocupado` si cambió) y `est/` con el mismo vencimiento. Responde `{ok:true, until, dias:7}`. Solo se gana una vez por negocio. No necesita variables nuevas.

**Orden para publicar:** el de arriba (Worker → Polar → app). Con el Worker viejo la app no rompe: el pedido automático falla callado y, si el dueño toca «Sumar mis 7 días», le sale una hoja para escribirle a Citaly por WhatsApp.


---
## Asistente con IA (ruta /ia del mismo Worker)
Lo usan los clientes en la app (botón ✨ de arriba, «Pedile algo a tu asistente» en la Agenda, o Ajustes → Asistente con IA). Pedidos por día (hora de Costa Rica): prueba gratis 40, Arranque 5, Turbo 40, Nitro 150; la ayuda para usar la app, 20 aparte. Lo de antes (mejorar portada, preguntas frecuentes, respuestas) y el chat de abajo gastan del mismo contador.

1. Vuelve a pegar el `worker.js` nuevo en Cloudflare → Implementar.
2. En el Worker → Variables y secretos agrega:
   - `ANTHROPIC_API_KEY` (Secreto) = tu llave de la consola de Anthropic. Ponla un límite de gasto mensual en la consola.
   - (`FB_API_KEY` ya no hace falta)
   - Opcional `IA_MODEL` (Texto) para cambiar el modelo (por defecto `claude-haiku-5-5`, el más barato).
3. En `cfg.js` completa `iaUrl` con la dirección del Worker terminada en `/ia`.
4. Prueba: entra a la app con un negocio Turbo/Nitro → Ajustes → Asistente con IA → "Mejorar mi portada".

Cada uso queda contado en la colección `ia` de Firestore (negocio + día). Si se pasa del gasto, baja los límites en `IA_LIM` del worker.

### Asistente con IA (chat)
El dueño le escribe al asistente («¿qué tengo mañana?», «agendá a Ana el viernes a las 9») y el asistente contesta o le propone el cambio en una ficha con botón **Confirmar**. **La IA propone y la app ejecuta:** el Worker solo habla con Claude; no lee ni cambia citas, clientes ni ajustes. Nada cambia sin que el dueño toque Confirmar, y los teléfonos de los clientes nunca salen del teléfono del dueño. Detalle técnico: `docs/ASISTENTE-IA.md`.

- Un mensaje del dueño = 1 pedido (aunque el asistente use varias herramientas: hasta 5 vueltas por mensaje). El Worker recuerda las vueltas de las últimas 4 conversaciones de cada negocio en el día (`tv` en `ia/{negocio}_{día}`), así que si el dueño y alguien del equipo (o dos celulares) conversan a la vez, a cada uno se le cobra un pedido por mensaje, no uno por vuelta. Lo de antes (mejorar portada, preguntas, respuestas) cuenta 1 pedido por llamada, con la misma escritura que no deja pasarse del tope aunque lleguen varias a la vez.
- **Freno del mes:** el Worker suma el costo estimado de todo el asistente en `ia/_mes_AAAA-MM` (`u` en millonésimas de dólar; `up` = la parte de las pruebas gratis). Al 70 % del tope te llega **un** correo; al llegar al tope, el asistente (y lo de antes) dice que está en pausa hasta el día 1. La ayuda para usar la app sigue funcionando.
- **Sub-tope de las pruebas gratis:** las pruebas gratis tienen su propia cuenta (`up`) con un tope aparte: `IA_MES_PRUEBA_USD`, o si no está, el **40 %** del tope del mes (36 de 90 dólares). Al llegar, **solo las pruebas gratis** reciben pausa hasta el día 1; los planes pagos siguen hasta el tope total. Así nadie puede dejar sin asistente a los clientes que pagan abriendo muchas pruebas. (No manda correo aparte: si querés ver cuánto va, mirá `up` en `ia/_mes_AAAA-MM`.)

Variables nuevas (Texto, **todas opcionales**):
- `IA_CHAT_MODEL` = modelo del chat. Sin ponerla: `claude-haiku-5-5` (el barato).
- `IA_MES_USD` = tope de gasto del mes en dólares. Sin ponerla: `90`.
- `IA_MES_PRUEBA_USD` = tope del mes en dólares solo para las pruebas gratis. Sin ponerla: el 40 % de `IA_MES_USD`. Si la ponés más alta que `IA_MES_USD`, manda el tope total.

Usa `ANTHROPIC_API_KEY` y la cuenta de servicio que ya están. El correo del 70 % usa `RESEND_KEY` y va a `ADMIN_EMAIL`.

**Gasto del asistente en el admin (Plata → Asistente IA, ruta `/ia/admin`, 10 dic 2026).** Solo lee: los conteos de `ia/` (gasto estimado del mes, pedidos por negocio y día) y, si está la llave de abajo, lo que Anthropic cobró de verdad este mes (días completos en hora UTC, hasta ayer). Solo el admin (`ADMIN_EMAIL`) con correo verificado.
- `ANTHROPIC_ADMIN_KEY` (**Secreto**, opcional) = llave de **administrador** de la organización «Citaly» en la consola de Claude (Configuración → Claves de administrador; empieza con `sk-ant-admin`). Sin ella, la pestaña muestra solo el estimado.
- ⚠️ Una llave de administrador controla TODA la organización (crea y borra llaves, invita gente). Ponela solo como **Secreto** en Cloudflare, nunca en el código, en un chat ni en una foto. Si se filtra: consola → Claves de administrador → borrarla.
- Lo de «Anthropic cobró» es de toda la organización: también entra «Llenar con los mensajes del cliente» (`/importar`, Sonnet), que no suma en el estimado del asistente.

**Publicar (en este orden: primero el Worker, después la app).** La app nueva sabe usar el Worker viejo (muestra el asistente de antes), pero el Worker viejo no conoce el chat.
1. Cloudflare → Workers → `bitter-brook-9ee2` → Editar código → borrar todo → pegar el `webhook/worker.js` nuevo → **Implementar**.
2. Comprobar que quedó. En la compu, abrir **Símbolo del sistema** (cmd) y pegar esto en una sola línea:
   `curl.exe -s -X POST https://bitter-brook-9ee2.citalyapp-cr.workers.dev/ia -H "content-type: application/json" -d "{\"mode\":\"chat\",\"idToken\":\"x\",\"turn\":\"comprobar-worker-nuevo\",\"messages\":[{\"role\":\"user\",\"content\":\"hola\"}]}"`
   Tiene que responder `{"error":"sesion"}`. Si responde `{"error":"vacio"}`, todavía está el código viejo: esperar un par de minutos y volver a probar (o repetir el paso 1).
3. Recién ahí se publica la app.

**Volver atrás:** pegar en Cloudflare el `worker.js` que estaba publicado justo antes del asistente, o sea **el de `main` del 30 nov en la noche (commit `ec4b904`, el que ya trae la seguridad)** → Implementar. No pegar uno más viejo: se perdería la seguridad del 30 nov (cobros de Polar y estado público). La app nueva sigue funcionando con el asistente de antes. (Ojo: el Worker anterior no tiene el freno del mes ni los topes nuevos: Arranque vuelve a no tener asistente.)

## Aviso por correo (respaldo)
1. Crea cuenta gratis en resend.com → API Keys → Create (permiso "Sending access") y copia la llave.
2. En el Worker → Variables y secretos agrega `RESEND_KEY` (secreto). Opcional: `MAIL_FROM` = `Citaly <avisos@tudominio.com>` (requiere dominio verificado en Resend; sin esto envía desde onboarding@resend.dev).
3. Vuelve a desplegar `worker.js`. Cada dueño activa su correo en Ajustes → Avisos de reservas.


## Llenar un negocio con los mensajes del cliente (ruta /importar del mismo Worker, solo admin)
En el panel /admin, al editar o crear un negocio, el cuadro "✨ Llenar con los mensajes del cliente" lee lo que el dueño te escribió por WhatsApp y llena servicios, precios, horario, dirección y textos de la web. No guarda nada hasta que toques Guardar.

1. Vuelve a pegar el `worker.js` nuevo en Cloudflare → Implementar. Usa `ANTHROPIC_API_KEY`, `FB_PROJECT` y la cuenta de servicio que ya tienes.
2. Agrega la variable `ADMIN_EMAIL` (tipo Texto) con el correo con el que entras al admin. Sin ella, /importar responde error. Opcional: `IMPORT_MODEL` (por defecto `claude-sonnet-5-5`).
3. Solo responde si entras al admin con la cuenta del admin; cualquier otra recibe error.


## Links cortos de video (ruta /enlace del mismo Worker)
Cuando un dueño o el admin pega un link corto de TikTok (vm.tiktok.com…) o de Facebook (fb.watch), esta ruta lo convierte en el link completo para poder incrustar el video. Solo funciona con sesión iniciada y solo abre esos sitios.

1. Vuelve a pegar el `worker.js` nuevo en Cloudflare → Implementar. No necesita variables nuevas.


## Recordatorios automáticos por WhatsApp (rutas /wa/… y el cron del mismo Worker)
Citaly le escribe solo al cliente final desde **un número de Citaly** (API oficial de WhatsApp de Meta): confirmación cuando reserva y recordatorio el día antes (entre 4 y 8 p. m., hora del país del negocio: la última tanda sale a las 7:50 p. m.), de fábrica solo para las citas que el cliente reservó en la página del negocio; los recordatorios pueden salir también para las citas a mano si el dueño lo enciende (ver «Decisiones» y «Citas a mano»). Cada dueño lo enciende en Ajustes → Avisos y conexiones → Recordatorios automáticos. Lo tienen **todos los planes** (desde el 8 dic 2026): Arranque 30 mensajes al mes, Turbo 90, Nitro 150 y la prueba gratis 20 en total; el extra (`subs/{negocio}.waauto = true`, ₡2.900) **suma 150 al mes** a cualquier plan (`WA_LIM` en `worker.js` = `WA_BASE`/`WA_MAX` en la app). **Sin `WA_TOKEN` el Worker no manda nada y todo lo demás funciona igual.**

### 1. En Meta (una sola vez)
1. Un número nuevo que no tenga WhatsApp activo (chip prepago).
2. developers.facebook.com → la app de Citaly → agregar el producto **WhatsApp** → registrar el número (llega un código por SMS o llamada) y ponerle de nombre «Citaly».
3. En la cuenta de WhatsApp Business: agregar la **tarjeta** para el cobro de mensajes (≈ US$0,0113 por mensaje a Costa Rica).
4. Configuración del negocio → Usuarios del sistema → crear uno con permiso `whatsapp_business_messaging` sobre la cuenta de WhatsApp → **Generar token** que no venza.
5. WhatsApp Manager → Plantillas de mensajes → crear estas 2, categoría **Utilidad**, idioma **Español (es)**. Los nombres y el orden de los botones deben quedar exactos:

| Nombre | Texto del cuerpo | Botón |
|---|---|---|
| `reserva_recibida` | `Hola {{1}} 👋 Recibimos tu reserva en *{{2}}* para el {{3}}. Para ver los detalles, cambiarla o cancelarla, toca el botón. Este es un mensaje automático.` | «Ir al sitio web», texto `Ver mi cita`, URL **dinámica** `https://citalyapp.com/r/?wa={{1}}` |
| `cita_recordatorio` | `Hola {{1}}, te recordamos tu cita en *{{2}}*: {{3}}. Toca *Confirmo* si vas a llegar o *No puedo ir* si no puedes. Este es un mensaje automático.` | Dos botones de **«Respuesta rápida»**, en este orden: 1.º `Confirmo` · 2.º `No puedo ir` |

   El recordatorio lleva solo botones de respuesta, sin botón de link, a propósito: Meta no muestra en WhatsApp de computadora las plantillas que mezclan un botón de respuesta con otro tipo de botón. Si se cambia el texto de un botón hay que cambiar `WA_BTN` en `worker.js`.

   Si la cita no trae nombre, `{{1}}` va como `cliente` (Meta no acepta parámetros vacíos): «Hola cliente 👋 Recibimos tu reserva…» y «Hola cliente, te recordamos tu cita…». Los textos de arriba ya están enviados a Meta: no se cambian (las pruebas del Worker los leen de esta tabla).

   Ejemplos que pide Meta: `{{1}}` = Ana · `{{2}}` = Car Keyss Detailing · `{{3}}` = mañana viernes 4 de diciembre a las 10:00 am · botón de `reserva_recibida` = `https://citalyapp.com/r/?wa=car-keyss.abcdefghijkmnpqrstuvwxyz` (si el formulario pide solo la parte variable: `car-keyss.abcdefghijkmnpqrstuvwxyz`). Sin promociones ni precios en el texto: si Meta lo clasifica como «marketing» cuesta unas 6 veces más.

### 2. En Cloudflare, EN ESTE ORDEN (Workers → `bitter-brook-9ee2`)
El cron aparte de los recordatorios (`*/10 * * * *`) se agrega desde el primer día, para que no compitan con los correos por el límite de llamadas de Cloudflare. El orden importa: el código que hoy está publicado no conoce ese disparador y, si le llega, manda los correos automáticos en cada disparo (cada 10 minutos, y repetidos a la hora en punto). El código nuevo nunca corre los correos con `*/10 * * * *`, aunque falte `WA_CRON` o tenga espacios de más.
1. Pegar el `worker.js` nuevo → **Implementar**. (Sin `WA_TOKEN` todavía no manda ningún WhatsApp; todo lo demás sigue igual.)
2. Configuración → Variables y secretos → agregar `WA_CRON` (Texto) = `*/10 * * * *` → **Implementar**.
3. Comprobar que el código nuevo ya está vivo. En la compu, en la ventana de comandos (cmd o PowerShell):
   `curl.exe -s -X POST https://bitter-brook-9ee2.citalyapp-cr.workers.dev/wa/uso -H "content-type: application/json" -d "{}"`
   Tiene que responder `{"error":"sesion"}`. Si responde `firma inválida`, todavía está el código viejo: **no seguir**; volver al paso 1.
4. **Esperar 15 minutos** (Cloudflare tarda en pasar el código nuevo a todos sus servidores) y recién ahí: Configuración → Disparadores → agregar un cron `*/10 * * * *`.
5. Variables y secretos → agregar las de WhatsApp y **Implementar**:
   - **Primero** `WA_SOLO` (Texto) = el id de tu negocio (ver «Salida por etapas» abajo), para que mientras probás solo tu negocio mande mensajes reales.
   - `WA_TOKEN` (Secreto) = el token del paso 4 de Meta.
   - `WA_PHONE_ID` (Texto) = el «Identificador de número de teléfono» (WhatsApp → Configuración de la API). No es el número.
   - `WA_APP_SECRET` (Secreto) = la «Clave secreta de la app» (Configuración de la app → Básica).
   - `WA_VERIFY` (Secreto) = cualquier palabra larga inventada (se repite en el paso 3 de abajo).
   - Opcionales: `WA_LANG` (si las plantillas quedaron en otro español, por ejemplo `es_MX`), `WA_API` (versión de la API, por defecto `v25.0`), `WA_DIA_MAX` (máximo de mensajes al día en toda la plataforma, por defecto 300), `WA_CONF_DIA` (cuántos de esos pueden ser confirmaciones al reservar, por defecto el 60 % de `WA_DIA_MAX`: 180), `WA_PRUEBA_DIA` (máximo al día entre todas las pruebas gratis, por defecto 60), `WA_MUESTRA_DIA` (muestras de «Enviarme una prueba» al día en toda la plataforma, por defecto 20), `WA_RESP_GRATIS` (respuestas de texto que Meta regala al mes, por defecto 1000) y `WA_RESP_DIA` (máximo de respuestas de texto ya cobradas al día, por defecto 100).

**Para volver atrás** (al código anterior): 1) quitar PRIMERO el disparador `*/10 * * * *`; 2) esperar 15 minutos; 3) recién ahí pegar el código viejo → Implementar. Al revés (código viejo con el disparador puesto) salen correos repetidos.

### Salida por etapas (`WA_SOLO`)
Mientras `WA_SOLO` tenga algo, **solo** esos negocios mandan WhatsApp automáticos. Va el id del negocio; si son varios, separados por coma (`id1,id2`; los espacios no importan). A todos los demás: la app les muestra «🚧 Muy pronto: estamos terminando de conectar WhatsApp» (no pueden encenderlo ni usar «Enviarme una prueba»; si ya lo tenían encendido, sí lo pueden apagar), «Enviarme una prueba» no manda nada y ni la confirmación ni el recordatorio salen aunque lo tuvieran encendido (no gastan mensajes ni dejan marcas en las citas).
- **Cómo saber el id de tu negocio:** en el admin (`citalyapp.com/admin/`) → Negocios → tocar tu negocio. La dirección queda `citalyapp.com/admin/nuevo/#negocio/…`: lo que va después de `#negocio/` es el id. Copialo tal cual.
- **Para abrirlo a todos** (cuando ya lo probaste con mensajes reales): Variables y secretos → borrar `WA_SOLO` (o dejarla vacía) → **Implementar**. Desde ese momento lo tiene cualquier negocio Nitro, en prueba gratis o con el extra que lo encienda.

### 3. Conectar el webhook (obligatorio: sin esto los botones «Confirmo» y «No puedo ir» no hacen nada)
Al número de avisos no lo lee nadie. Para que funcionen los botones del recordatorio (se anota en la cita, se le avisa al dueño y al cliente se le contesta), para que lo demás que conteste el cliente le llegue al dueño (aviso al celular y correo, máximo 3 por hora por cliente), el cliente reciba una respuesta automática, y para saber cuándo un mensaje no se pudo entregar (se le quita el ✓ a la cita y se devuelve a la cuenta): en la app de Meta → WhatsApp → Configuración → **Webhook**: URL `https://bitter-brook-9ee2.citalyapp-cr.workers.dev/wa/meta`, token de verificación = el valor de `WA_VERIFY`, y suscribirse al campo **messages**.

### 4. Limpieza automática (obligatoria)
En Firebase → Firestore → **TTL**: crear una política para la colección `wa` y otra para `waTo`, las dos con el campo `exp`. Sin esto los candados, las cuentas por día y los números de los clientes (también los de quien escribe sin tener cita) se quedan guardados para siempre. Con la política se borran solos (a los 45 y 30 días).

### 5. Probar
Con `WA_SOLO` = el id de tu negocio. En la app, con un negocio Nitro o en prueba: Ajustes → Avisos y conexiones → Recordatorios automáticos → «Enviarme una prueba» y tocar los dos botones del mensaje (cada uno contesta qué va a pasar con una cita real). Después hacer una reserva real en la página del negocio con tu propio número y, cuando llegue el recordatorio, tocar «Confirmo»: tiene que aparecer «✅ Confirmó que llega» en la cita y llegar el aviso al celular. **Ojo en la primera prueba:** si al tocar un botón de la muestra llega «Este número solo envía avisos automáticos…» en vez de «Así se ve cuando tu cliente confirma», es que Meta está devolviendo solo el texto del botón y no el dato que le pusimos. No es grave (el Worker reconoce el toque por el mensaje al que responde), pero entonces cada número solo puede contestar su último recordatorio; avisarle a Claude para dejarlo anotado.

### Decisiones (Esteban, 30 nov 2026)
- **Solo citas reservadas en la página.** La confirmación y el recordatorio salen solo para las citas que el cliente reservó en la página del negocio (`web: true`). Las citas que el dueño mete a mano en la app no reciben ningún WhatsApp automático: no salen, no gastan mensajes del plan y no quedan con ninguna marca. El dueño les puede recordar con el botón de WhatsApp de cada cita, como siempre. En la app (Ajustes → Avisos y conexiones → Recordatorios automáticos) dice: «Sale para las citas que tus clientes reservan en tu página.» **Cambió el 9 dic (opcional): ver «Citas a mano» abajo.**
- **Línea de permiso en la página de reservas** (último paso, debajo del resumen): «Al confirmar aceptas que te escriban por WhatsApp sobre tu cita (el negocio o Citaly en su nombre).»

### Recordatorio el mismo día (8 dic 2026, pedido de SuSalud; rama `recordatorio-antes`)
- **Opcional, apagado de fábrica.** En la misma hoja de la app: «Otro recordatorio el mismo día» = Apagado / 30 minutos / 1 hora / 2 horas antes (`biz.waAuto.antes`: 0, 30, 60 o 120; cualquier otro valor cuenta como apagado).
- **No hace falta nada nuevo en Meta**: usa la misma plantilla `cita_recordatorio`, con «hoy …» en `{{3}}` y los mismos botones «Confirmo» / «No puedo ir». **Tampoco variable nueva en Cloudflare**: corre en el disparador de cada 10 minutos (`WA_CRON`), que ya tiene que existir; el disparo de cada hora nunca lo manda.
- Mismas reglas que el del día antes: solo citas reservadas en la página (`web: true`), o también las de a mano si el dueño lo encendió (ver «Citas a mano»), y activas, mismos planes y mismo cupo del mes (cada uno cuenta como un mensaje), mismos frenos y `WA_SOLO`. No se manda si el cliente ya tocó «No puedo ir» para esa misma fecha y hora (con «Confirmo» sí: es para que llegue a tiempo).
- **Solo en países con una sola hora todo el año** (`WA_PRE_PAIS`: Costa Rica, Panamá, Nicaragua, Honduras, El Salvador, Guatemala, Colombia, Perú, Ecuador, Rep. Dominicana, Puerto Rico, Argentina, Uruguay, Paraguay, Bolivia y Venezuela). En México, Chile, EE. UU. y España la hora de la cita podría calcularse corrida (horario de verano o varias zonas) y el mensaje llegaría tarde: ahí no sale y la app dice «Todavía no está disponible en tu país».
- Sale unos 5 minutos antes de la ventana (con 30 minutos, entre 35 y 25 minutos antes de la cita, según caiga el disparo). Solo se manda entre las 6 a. m. y las 9 p. m. del país del negocio (`WA_PH0`/`WA_PH1`): para una cita a las 6:15 sale a las 6:00; para una a las 9:30 p. m. no sale. **Tampoco sale** si faltan menos de 10 minutos, o si hace menos de 1 hora el cliente reservó o recibió la confirmación o el recordatorio del día antes (para no mandarle dos seguidos).
- Lo hace `waAntes()` en `scheduled`, antes de `waCiclo`, con un tope de 30 llamadas por disparo. Para no leer citas de balde, cada negocio guarda en `biz.waPreN` la próxima hora en que vale la pena volver a mirarlo (como mucho 30 minutos después).

### Citas a mano (9 dic 2026, pedido de un consultorio)
- **Opcional, apagado de fábrica.** En la misma hoja de la app: «También para las citas que metés a mano», con la línea «Tu cliente tiene que haberte dado su número y estar de acuerdo con que le escriban por WhatsApp. Sale con el nombre de tu negocio.» Se guarda en `biz.waAuto.mano` (`true`; cualquier otro valor cuenta como apagado).
- Con el ajuste, el **recordatorio del día antes** y el **del mismo día** salen también para las citas que agenda el dueño (las que no son `web: true`), con la misma plantilla, los mismos botones, el mismo cupo del plan, los mismos frenos, ventanas, `WA_SOLO`, candados y marcas. **La confirmación al reservar («Recibimos tu reserva») no**: esa sigue siendo solo para las reservas de la página.
- Una cita a mano **sin número**, o **con el WhatsApp del propio negocio** (el que el dueño pone de relleno), no se intenta, no gasta y no queda marcada. Con un número que no sirve queda «No salió…: el número…» y «Corregir el número», como las de la página; si el dueño lo corrige, se vuelve a intentar. Para el del mismo día, «reservó hace menos de 1 hora» en una cita a mano es «se agendó hace menos de 1 hora» (campo `at`; si no lo tiene, no frena).
- Si el dueño agenda, mueve o corrige el número de una cita de estos días, la app anota `biz.waManAt` (hora del servidor; por las de hoy solo si el del mismo día está encendido, por las de mañana solo si el del día antes lo está, y nunca si ya no quedan mensajes este mes) y el Worker vuelve a leer sus citas en el próximo disparo aunque ya hubiera terminado las de mañana. Por eso, con el ajuste, `biz.waDay` lleva también la hora de la lectura (`AAAA-MM-DD|ms`) y `biz.waPreAt` dice cuándo se leyeron las de hoy. Sin el ajuste no cambia nada.
- **No hace falta nada nuevo en Meta, en Cloudflare ni en las reglas de Firebase**: solo pegar el `worker.js` nuevo. Con el Worker viejo y la app nueva, el interruptor se guarda pero no sale nada para las citas a mano (y la app ya le prometería al cliente el recordatorio en el mensaje de confirmación manual): por eso, **primero el Worker, después la app**.

### Frenos contra abuso (para cuidar la plata y que Meta no bloquee el número)
- Solo se le escribe a números **del país del negocio**.
- Un mismo número recibe como mucho **3 mensajes al día** entre todos los negocios.
- Un negocio manda como mucho **50 al día**; toda la plataforma, **300 al día** (`WA_DIA_MAX`); todas las pruebas gratis juntas, **60 al día** (`WA_PRUEBA_DIA`). Si se llega al de la plataforma, al de las confirmaciones o al de las pruebas, llega un correo al admin.
- **Las confirmaciones al reservar no se pueden comer el día**: la página de reservas no pide sesión, así que alguien podría hacer muchas reservas falsas. Las confirmaciones usan como mucho **180 al día** (`WA_CONF_DIA`, por defecto el 60 % de `WA_DIA_MAX`); los recordatorios pueden usar todo lo que quede de los 300.
- **Muestras («Enviarme una prueba»)**: van al WhatsApp del negocio, que el dueño puede cambiar cuando quiera, así que el freno es por negocio: **3 al día** en los planes pagos y **3 en total** en la prueba gratis; y toda la plataforma, **20 al día** (`WA_MUESTRA_DIA`). Las muestras tienen su propia cuenta: no gastan el freno de las pruebas gratis ni el de la plataforma. Cada muestra sí cuenta como mensaje del plan.
- La prueba gratis tiene 20 mensajes **en total** (no se renuevan al cambiar de mes). Las cuentas demo no mandan.
- A los nombres del cliente y del negocio se les quitan links y teléfonos antes de mandarlos.
- Cada mensaje tiene un candado: aunque la página avise dos veces o algo falle a medio camino, no sale repetido.
- **Las respuestas al cliente también se cuidan.** Lo que Citaly le contesta al cliente (cuando toca «Confirmo» o «No puedo ir», o cuando le escribe al número de avisos) es un texto normal, no una plantilla, y no gasta mensajes del plan del negocio. Desde el 1 de octubre de 2026 Meta cobra esos textos: regala **1.000 al mes por número** y cobra los demás como un mensaje más. Por eso se cuentan todos en `wa/_resp_{AAAA-MM}`; al pasar de 1.000 llega un correo al admin y de ahí al día 1 las respuestas tienen su propio tope de **100 al día** (`WA_RESP_DIA`), aparte del de los recordatorios, que no se afectan (si ese tope se llena, la cita se anota y al dueño se le avisa igual, pero al cliente no se le contesta). A quien le escribe al número sin tener cita solo se le contesta con las primeras 500 del mes. Además: un mismo número recibe como mucho **4 respuestas al día**, y por cada número se avisa y se contesta como mucho **3 toques de botón por hora**; el cuarto ya no avisa ni contesta, pero igual queda anotado en la cita: lo que ve el dueño es siempre lo último que tocó el cliente.

### Datos que guarda
- En la cita: `waC` (confirmación enviada), `waR` + `waRd` (recordatorio enviado y para qué fecha), `waE` (por qué no salió: `tope`, `tel`, `error`, `freno`), `waRt` y `waRn` (internos: último intento y cuántos van), `waP` + `waPd` (recordatorio del mismo día enviado y para qué fecha y hora; `waPt`/`waPn` internos), y lo que contestó el cliente con los botones: `waA` (`si` = confirmó, `no` = avisó que no puede llegar), `waAt` (cuándo) y `waAd` (para qué fecha y hora). Tocar un botón **no cambia el estado de la cita ni la cancela**.
- Colección `wa/` (solo la escribe el Worker; desde la app no se puede leer, no hace falta tocar las reglas de Firebase): `{negocio}_{AAAA-MM}` o `{negocio}_prueba` = mensajes del plan; `c_…`, `r_…`, `p_…` = candado de cada mensaje; `b_…` = candado de cada toque de botón; `t_{número}_{día}`, `d_{negocio}_{día}`, `_dia_{día}`, `_diac_{día}` (confirmaciones), `_diap_{día}` (pruebas gratis), `m_{negocio}_{día}` o `m_{negocio}_prueba` y `_mdia_{día}` (muestras) = cuentas de los frenos; `_resp_{AAAA-MM}` = respuestas de texto del mes en toda la plataforma; `_rdia_{día}` = respuestas ya cobradas de ese día.
- `waTo/{número}`: a qué negocio y cita pertenece el último aviso a ese número, con el primer nombre del cliente (para pasarle las respuestas al dueño). También se guarda (con `exp`, 30 días) el de quien le escribe al número sin tener cita, para no contestarle más de una vez cada 12 horas.
- Las marcas en la cita se escriben solo si la cita todavía existe: si el dueño la borró, el Worker no la vuelve a crear.
- `biz/{negocio}.waDay`: día para el que ya salieron todos los recordatorios (para no volver a leer sus citas); con las citas a mano, `AAAA-MM-DD|ms` (ms = cuándo se leyeron). `biz/{negocio}.waPreN`: próxima vez que hay que mirar sus citas para el recordatorio del mismo día; `waPreAt` (solo con las citas a mano): cuándo se leyeron. `biz/{negocio}.waManAt`: lo escribe la app (no el Worker) cuando el dueño agenda o cambia una cita de estos días con las citas a mano encendidas. En `wa/`, `a_{negocio}_{cita}_{AAAAMMDD}{HHMM}` = candado del recordatorio del mismo día.
- Limpieza: ver el paso 4 (TTL de `wa` y `waTo`, obligatorio).

### Ver cuánto se manda y cuánto cuesta (admin → Plata → WhatsApp, 9 dic 2026)
- La pestaña llama a `POST /wa/admin` (solo el correo del admin, verificado: `ADMIN_EMAIL` o, si no está esa variable, el correo de Citaly que trae el código). **Solo lee**: las cuentas de `wa/` (mensajes del plan por negocio y mes, cuentas del día, respuestas de texto del mes), los últimos envíos (de los candados de cada mensaje de los últimos 3 días, como mucho 400; nunca números de clientes) y lo que cobró Meta.
- **Lo que cobró Meta** sale de `pricing_analytics` de la cuenta de WhatsApp Business de Citaly (`1144057598446256`; se cambia con la variable opcional `WA_WABA`). Para eso el token `WA_TOKEN` tiene que tener el permiso **whatsapp_business_management** (además de `whatsapp_business_messaging`). Si no lo tiene, la pestaña lo dice y muestra solo el estimado: mensajes contados por Citaly × la tarifa (US$0,013 por mensaje de utilidad para Costa Rica, se puede cambiar en la pestaña).

### Límite de Cloudflare y volumen
El plan gratis de Workers permite unas 50 llamadas por corrida y cada recordatorio usa 4. En el disparo de cada 10 minutos, el del mismo día va primero con hasta 30 llamadas (unos 6 por disparo, unos 18 para todas las citas de una misma hora) y el del día antes usa lo que sobre. Si crece, subir a Workers de pago antes de darle más llamadas. Con el cron aparte de cada 10 minutos salen unos 10 por corrida (24 corridas entre las 4:00 y las 7:50 p. m.: unos 240 por tarde). Sin el cron aparte, los recordatorios usan lo que dejen libre los correos de esa hora. Para más volumen, pasar a Workers de pago. Si una corrida se queda sin llamadas no pasa nada: la siguiente continúa donde quedó y nunca repite un mensaje.
