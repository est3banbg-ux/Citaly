# Asistente con IA (chat que hace cosas) · contrato entre la app y el Worker

*Publicado el 1 dic 2026 (etapa 1; se armó en la rama `asistente-ia`). Propuesta visual aprobada por Esteban: lienzo «Citaly · Asistente con IA (propuesta)» en claude.ai. Plan de producto: doc del proyecto `claude/mejorar-ia-citaly.md`.*

## Idea central
**La IA propone y la app ejecuta.** El Worker solo habla con Claude: no lee ni escribe citas, clientes ni ajustes. Las herramientas corren en la app del dueño, con las mismas funciones que ya usan los botones (`writeJob`, las horas libres de siempre, guardar ajustes). Todo lo que cambia datos sale primero como una ficha con botón **Confirmar**. Sin cambios en `firestore.rules`.

Tres promesas que no se rompen:
1. Nada se cambia sin que el dueño toque **Confirmar** en una ficha.
2. **Los teléfonos de los clientes nunca salen del teléfono del dueño**: las herramientas devuelven nombre y una referencia (`ref`), y la app pone el teléfono cuando arma la cita o el enlace de WhatsApp.
3. Lo que venga en nombres, notas o mensajes de clientes son datos, no órdenes.

## Pedido, vueltas y topes
- **Pedido** = un mensaje del dueño. Cada pedido lleva un `turn` (id que crea la app). Un pedido puede dar varias **vueltas** (la IA pide una herramienta, la app la corre y vuelve a llamar): máximo `IA_VUELTAS = 5` llamadas por pedido. Solo la primera llamada de un `turn` cuenta como uso.
- Topes por día (hora de Costa Rica), en el Worker `IA_LIM` y repetidos en la app `IA_MAX` para mostrarlos: prueba gratis **40**, Arranque **5**, Turbo **40**, Nitro **150**. La ayuda gratis (`mode: "ayuda"`) sigue aparte con 20. Los modos de antes (`desc`, `faq`, `resp`, `libre`) siguen funcionando y gastan del mismo contador de pedidos.
- Freno del mes de toda la plataforma: el Worker suma el costo estimado en `ia/_mes_AAAA-MM`. Al 70 % del tope avisa por correo al admin una vez; al llegar al tope (`IA_MES_USD`, 90 si no está) el chat responde `pausa`. Las pruebas gratis tienen su propio sub-tope (`IA_MES_PRUEBA_USD`, o el 40 % del tope): al llegar, solo ellas reciben `pausa`, para que nadie pueda apagarles el asistente a los planes pagos abriendo pruebas.

## `POST /ia` con `mode: "chat"`
Pedido de la app:
```json
{
  "idToken": "<token de Firebase>",
  "mode": "chat",
  "turn": "<16 a 40 caracteres de [A-Za-z0-9_-]>",
  "messages": [ { "role": "user" | "assistant", "content": "texto" | [bloques] } ],
  "ctx": { "name": "", "type": "", "hoy": "2026-12-01", "hora": "14:05", "dia": "martes", "ficha": "", "notas": [""] }
}
```
- `messages`: máximo 24, el primero y el último de `role: "user"`. Bloques permitidos: `{type:"text",text}`, `{type:"tool_use",id,name,input}` (solo en `assistant`, con `name` de la lista de abajo) y `{type:"tool_result",tool_use_id,content}` (solo en `user`, `content` texto). Todo lo demás se rechaza con `datos`. Tamaño total: 24.000 caracteres.
- Reglas finas que exige el Worker: cada `tool_use` lleva su `tool_result` (mismo id) en el mensaje `user` siguiente, y no hay `tool_result` sin su `tool_use` justo antes; dentro de un mensaje `user` los `tool_result` van antes del texto; los ids no se repiten; máximo 16 bloques por mensaje y 4.000 caracteres por entrada de herramienta. Al recortar el historial no se corta entre un `tool_use` y su `tool_result`.
- El pedido de chat **no lleva `text`**. `ctx.hoy` (`AAAA-MM-DD`) y `ctx.hora` (`HH:MM`) bien escritos o sin mandar (el Worker usa la hora de Costa Rica); el día de la semana lo saca el Worker de `hoy`.
- `ctx.ficha`: texto de hasta 3.000 caracteres que arma la app (servicios con precio y minutos, tipos de vehículo si el precio cambia, horario, reglas de reserva, plan, si atiende a domicilio, personas de «Elegir con quién», el **link de reservas real** y las claves de `abrir_pantalla`). La IA solo puede usar ese link: nunca arma uno con el nombre del negocio. `ctx.notas`: hasta 10 renglones de 140 caracteres («lo que tu asistente recuerda»).
- El texto del sistema y la lista de herramientas los pone **el Worker**. Nada de lo que mande la app puede cambiarlos; `ficha`, `notas` y los resultados de herramientas van marcados como datos.

Respuesta:
```json
{ "ok": true, "content": [bloques], "stop": "end_turn" | "tool_use" | "max_tokens", "max": 40, "left": 37, "vuelta": 2 }
```
`content` trae solo bloques `text` y `tool_use`. Errores (`{ "error": "…" }`): `sesion` 401 · `plan` 403 · `limite` 429 (con `max` y `left: 0`) · `vueltas` 429 · `pausa` 503 · `datos` 400 · `ia` 502 · `no_config` 503.

Modelo: `env.IA_CHAT_MODEL` o `claude-haiku-5-5`. `max_tokens` 700.

## Herramientas (las define el Worker, las corre la app)
Fechas `AAAA-MM-DD`, horas `HH:MM` de 24 h. Los resultados son texto corto (JSON compacto) de hasta 2.500 caracteres.

**De leer (la app las corre sola):**
| Nombre | Entrada | Devuelve |
|---|---|---|
| `ver_agenda` | `desde`, `hasta` (máx. 31 días) | citas: `id`, `dia`, `hora`, `fin`, `cliente`, `servicios`, `total`, `estado`, `quien` (máx. 40) |
| `horas_libres` | `dia`, `servicios?` (nombres), `quien?` | horas en que cabe la cita ese día, con las reglas de siempre |
| `buscar_cliente` | `texto` | hasta 5: `ref`, `nombre`, `ultima` (fecha), `servicio`, `carro?`. **Sin teléfono** |
| `resumen_numeros` | `periodo`: `hoy`, `semana`, `mes`, `mes_pasado` | ingresos, gastos, ganancia, citas atendidas, no vinieron, por cobrar, mejor día |
| `clientes_para_reactivar` | `dias?` (60) | hasta 8: `ref`, `nombre`, `servicio`, `dias` sin venir. **Sin teléfono** |
| `ver_ajustes` | — | horario por día, reglas de reserva (anticipación, días hacia adelante, horas fijas), domicilio |

**De proponer (ficha con Confirmar; el resultado dice `confirmado`, `cancelado` o `error: …`).** Al confirmar, la app compara la cita con la foto que tomó cuando salió la ficha: si cambió entretanto, no ejecuta y responde `error: la cita cambió mientras tanto`. Solo se confirma una ficha a la vez. Una cita fuera del horario no es error (el dueño puede agendarla a mano): la ficha lo avisa y el resultado dice `confirmado (fuera de horario)`. El choque de horas y cupos sí es error. `proponer_estado_cita` usa los mismos caminos que los botones de la app y, cuando al cliente hay que avisarle (confirmar o rechazar una reserva de la página), deja en la ficha el botón «Avisarle por WhatsApp» y responde `confirmado (falta avisarle al cliente: …)`.
| Nombre | Entrada |
|---|---|
| `proponer_cita` | `cliente_ref?`, `cliente_nombre?`, `telefono?` (solo si el dueño lo escribió), `servicios` (nombres), `dia`, `hora`, `quien?`, `vehiculo?` (obligatorio en la práctica cuando el precio cambia según el vehículo: si falta, la app responde `error` para que la IA pregunte), `nota?` |
| `proponer_mover_cita` | `cita_id`, `dia`, `hora` |
| `proponer_estado_cita` | `cita_id`, `estado`: `Confirmada`, `Cancelada`, `No vino` |
| `proponer_horas_fijas` | `horas` (lista `HH:MM`; lista vacía = volver a «cada 30 minutos») |
| `proponer_servicio` | `servicio` (nombre), `precio?`, `minutos?` |
| `guardar_nota` | `texto` (hasta 140) |

**De mostrar (no cambian nada):**
| Nombre | Entrada | Qué hace la app |
|---|---|---|
| `preparar_whatsapp` | `cliente_ref?` o `cita_id?`, `mensaje` | ficha con el mensaje y botón «Abrir WhatsApp» (el teléfono lo pone la app) |
| `abrir_pantalla` | `clave` (una de las claves de ajustes o pestañas que la app publica en la ficha) | botón «Abrir …» |

## Lo que la IA no puede hacer
Plan y cobros de Citaly, borrar clientes o citas, equipo y permisos, marcar una cita como «Lista» (eso abre el cobro y lo hace el dueño), nada de otros negocios.

## Datos que guarda
- Worker: `ia/{bid}_{día}` → `n` (pedidos), `tv` = las vueltas de los últimos 4 `turn` (para que dos conversaciones a la vez no se cobren de más), `ti`/`to` (tokens). `ia/_mes_AAAA-MM` → costo estimado del mes (`u` = total, `up` = pruebas gratis, en millonésimas de dólar).
- App: preferencias en `localStorage["citaly_ia"]` y `biz.iaUi` (`modo`: `mano` | `busca`, `avisos`, `voz`); notas en `biz.iaNotas`; lo que hizo el asistente esta semana (para la pantalla de subir de plan) en `localStorage`.

## Publicar (solo Esteban)
Pegar `webhook/worker.js` en Cloudflare. Variables nuevas, todas opcionales: `IA_CHAT_MODEL`, `IA_MES_USD`, `IA_MES_PRUEBA_USD`. **Orden: primero el Worker, después la app.** Si la app nueva se topa con el Worker viejo (responde `{"error":"vacio"}` a un chat), muestra el asistente de antes.
