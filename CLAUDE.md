# CLAUDE.md · Citaly (citalyapp.com)

*Contexto para Claude Code. Actualizado 28 nov 2026. Si este archivo choca con el código, manda el código (y se corrige este archivo).*

## 1. Qué es Citaly
- Plataforma de citas para muchos negocios, enfocada en negocios de carros (detailing, lavacar, pulido, polarizado, talleres, refrigeración) y abierta a otros (barbería, salón, uñas, spa, consultorio, tatuajes, mascotas, otro).
- Cada negocio **se registra solo** en `citalyapp.com/app/?nuevo=1` y recibe: app de agenda, clientes, gastos y números; página web propia (`citalyapp.com/<slug>`) y página de reservas (`citalyapp.com/<slug>/reservar`).
- Dueño: Esteban Bolaños. Repo público `est3banbg-ux/Citaly`, GitHub Pages. Meta: que cada negocio se configure y edite solo, sin depender de Esteban.
- GlassStudioCR (el negocio real de Esteban) **no se toca**. En Citaly hay una copia demo (`/glassstudiocr`, fotos en `demo/glassstudiocr/`).

## 2. Precios vigentes (los únicos válidos)
| Plan | Mes | Notas |
|---|---|---|
| Prueba gratis | ₡0 | 7 días, sin tarjeta (`trialDays: 7`) |
| 🚗 Arranque | ₡4.900 (US$9) | Promo **₡500/mes los primeros 3 meses, SOLO en Arranque** (US$1) |
| ⚡ Turbo | ₡9.900 (US$19) | Sin promo |
| 🚀 Nitro | ₡19.900 (US$35) | Sin promo |

- Cobro con tarjeta por **Polar** (`payLink` de cada plan en `cfg.js`) o **SINPE 6320-4942** (Esteban Bolaños García). Sin contrato; se sube o baja de plan cuando quiera.
- Extra en `cfg.js`: `addons.waauto` (recordatorios automáticos por WhatsApp, ₡2.900) y `addons.ia` (bot con IA, `soon: true`, **en pausa**).
- ⚠️ **El modelo viejo NO EXISTE**: ₡150.000–₡250.000 de instalación + ₡30.000/mes, el nombre "Citali", el script en Python y el 50 % de adelanto. Nunca usarlo en textos, cálculos ni mensajes (la descripción del proyecto en claude.ai todavía lo trae: ignorarla en eso).
- ⚠️ Restos del modelo viejo en el código: `cfg.js` → `setup`, `promoCupos`, `modFrom`, `price: 0`, `payLink`/`payLinkUsd` vacíos (comentario de TiloPay). No se usan para cobrar; no tomarlos como precios.
- ⚠️ `README.md` está desactualizado: dice "₡9.900/mes después de la promo". Lo correcto es lo de la tabla.

### Qué trae cada plan (de `cfg.js` y `app/index.html`)
| | Prueba | Arranque | Turbo | Nitro |
|---|---|---|---|---|
| Funciones | todo (tier = nitro) | básicas | `web, dom, ref, gastos` | + `insumos, dominio, waauto, prioridad` |
| Equipo (`staff`) | — | 1 | 5 | 99 |
| Servicios (`svcMax`) | — | 10 | 40 | 200 |
| Fotos / reseñas / preguntas (`LIMS`) | 12 | 3 | 8 | 12 |
| Videos en la web (`LIMS.vid`) | **6** | 6 | 12 | 24 |
| Estilos de página (`EST_MIN`) | todos | Clásico | + `glass`, `fresco` | + `atrevido`, `elegante` |
| Asistente IA por día | 10 | 0 | 5 | 30 |
| Temas premium de la app (Laca, Perla) | sí | con candado | sí | sí |
| Elegir con quién (personas que el cliente puede escoger) | 10 | — | 5 | 10 |

En la app, `tier()` devuelve `nitro` durante la prueba; `lim("vid")` devuelve 6 en prueba. El admin repite la regla de videos (`[6,12,24]`).

## 3. Mapa del repo
| Carpeta / archivo | Para qué |
|---|---|
| `index.html` | Página de venta de citalyapp.com: portada 50/50 (capó con cinta que se arrastra), demo de reserva que se toca, calculadora, caso real y planes que salen de `cfg.js` (cargado con `defer`). Todo en un solo archivo, sin `style.css`. Fotos en `img/venta/`. El ancla `#precio` la usan las páginas `/para/`: no renombrarla |
| `app/` | App del dueño (PWA). `index.html` (~2.100 líneas: vistas agenda, clientes, números, ajustes), `apariencia.js`/`temas.js` (Mi apariencia), `premium.css`/`premium.js`/`tema/*.webp` (temas premium **Laca** y **Perla**, Turbo en adelante: ver abajo), `frases.js` (frase del día), `novedades.js` (a mano) y `novedades-auto.js` (generado), `sw.js` (red primero, caché solo sin red), `manifest.json`. Desde el 28 nov: **`ios.css`** (el estilo oficial tipo iPhone; va enlazado DESPUÉS de `premium.css`: las reglas de forma llevan `:root` delante, las de color salen solo de las variables del tema) y **`ajustes.js`** (Ajustes en 6 grupos con buscador `CITALY.fz`; mueve las mismas filas `.set`, con sus ids y `data-s`) |
| `r/` | Página de reservas y "Mi cita" (`/r/?n=<slug>`, `&go=1` salta directo al formulario, `&cita=<tk>` abre Mi cita, `&ref=` referido). **Se ve siempre igual que la web del negocio**: `skin()` copia plantilla, colores, claro/oscuro y letra de `/w/` (regla 15). `web.rpal = {a, pm}` = color propio solo para reservas (opcional, lo pone el dueño). «Agregar otro carro / persona / mascota / equipo» sale de `C.unidad(P.type, P.unit)`. Con «Elegir con quién» (`C.pros(P)`) el paso de día y hora trae `#whoW` y cada persona usa su propio cupo (ver Firestore) |
| `w/` | Página web del negocio (`/w/?n=<slug>`). `web.layout`: `clara` (la de los negocios nuevos, `cfg.layoutNuevos`), `clasica`, o **Pro** si no hay nada guardado; `web.estilo` = tema; `web.pal` = colores de marca. Al pintar guarda sus colores (`skSave()`, `localStorage["citaly_sk:<slug>"]`) para que `/r/` abra igual sin parpadeo |
| `404.html` | Enrutador: `/<slug>` → `/w/?n=<slug>`; `/<slug>/reservar` o `/<slug>/r` → `/r/?n=<slug>`. Slug válido: `^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$` |
| `/<slug>/` (carpetas en la raíz) | **Generadas** por `seo.yml`: `index.html` (copia de `w/` con slug fijo, título, OG, JSON-LD y contenido en el HTML), `reservar.html` (puente con vista previa → `/r/?n=<slug>`), `og.jpg` (1200×630). No editarlas a mano |
| `admin/` | Panel de Esteban. `admin/index.html` solo redirige a **`admin/nuevo/`**, que es el principal desde el 28 nov: `index.html`, `admin.css`, `nucleo.js` (copia de la lógica del clásico: todo lo que escribe en Firestore), `ui.js` (interfaz: Hoy, Negocios con ficha, Plata, Prospectos, Más con Enlaces), `extra.js` (cobros, métricas, prospectos, reporte, notas, etiquetas, mensajes) y `pronostico.js` (Plata → Pronóstico: ver abajo). El de antes quedó en `admin/clasico/` (`index.html` + `extra.js`) por si acaso. El editor conserva los ids de siempre (`eN`, `eT`, `eTm`, `eH`, `eA`, `ha1..hb6`, `wTg`, `#eSv [data-i][data-k]`, `eGo`) y el estado `E` (`E===null` al cerrar o guardar). Guardar la ficha solo toca `subs` si se cambió el selector de plan; un negocio sin `subs` queda en prueba gratis |
| `para/` | Páginas de venta por rubro: `/para/` (hub), `detailing`, `lavacar`, `pulido`, `polarizado`, `taller` y, desde el 28 nov, `barberia`, `salon`, `unas`, `spa`, `consultorio` (tipo `salud`), `tatuajes`, `mascotas`. Generadas con `tools/gen-para.mjs` (a mano). Mismo diseño que la página de venta: el generador **saca de `index.html`** el `<style>`, el guion y la sección `#demo`, así que si cambia `index.html` hay que volver a correrlo. El guion corre en páginas a las que les faltan secciones: todo va con su guarda (`if(hay)`, `if(pant)`…). Cada rubro pasa sus servicios de `cfg.js` en `window.CITALY_DEMO` (`veh:false` esconde la pregunta del vehículo) |
| `descargar/`, `android/`, `.well-known/assetlinks.json` | Descarga de la app (APK Android + guía iPhone) y verificación TWA. `descargar/index.html` se escribe a mano, con el mismo diseño oscuro de la página de venta y su CSS propio |
| `webhook/` | Cloudflare Worker `bitter-brook-9ee2` (`worker.js`, `worker.min.js`, `LEEME.md`). **Lo publica Esteban a mano** |
| `tools/` | Generadores y pruebas (ver abajo). `seo-slugs.json`, `seo-lastmod.json`, `seo-noindex.json`, `og-hash.json`, `para-lastmod.json` |
| `cfg.js` | Config compartida (`CITALY`): Firebase, planes, addons, `mods`, tipos de negocio, plantillas, portadas, íconos, `fz`, paletas |
| `firestore.rules` | Reglas de Firestore. **Se pegan a mano en Firebase** (las publica Esteban) |
| `docs/` | `OPERACION.md` (uptime, respaldos, Blaze), `GOOGLE-BUSINESS.md` (enlace de citas en GBP) |
| `demo/`, `img/` | Demo GlassStudioCR; capturas, `img/ic/` (íconos de servicio en PNG), `img/planes/`, `og-citaly.png` |

### `cfg.js` en corto
- `plans` (arriba), `monthly {promo:500, promoMonths:3, std:4900}`, `promoPlan: "arranque"`, `usd`, `addons`.
- `mods`: módulos que se encienden por negocio desde el admin: `vehiculo` (precio según vehículo) e `insumos` (en Nitro viene encendido). Para uno nuevo: registrarlo aquí y revisar `modOn(B, "clave")` en la app/página.
- `types`: `barberia, salon, unas, lavacar, detailing, pulido, polarizado, autos, taller, refri, spa, salud, tatuajes, mascotas, otro` (con `car: true` en los de carros; `ej` = nombre de ejemplo en el registro). Servicio = `[nombre, precio, minutos, ícono, 1 si cambia por vehículo]`.
- `tpl`: frase, descripción, preguntas y "cada cuánto vuelve" por tipo. `covers`: portadas Unsplash por tipo; **`refri` no tiene** y cae en `otro` (foto genérica: es la prioridad 1).
- **Temas premium de la app** (no están en `cfg.js`): `app/premium.js` define `CITALY_PREM` y `PREM.set(id, foto)`; `apariencia.js` decide con `premOk()` (Turbo en adelante; en la prueba `tier()` es `nitro`; si `SUB` no ha llegado deja pasar para no parpadear) y guarda la elección en `citaly_ap.pack` / `biz.uiAp.pack`. Con el tema puesto `<html>` lleva `tm-prem` + `tm-laca`|`tm-perla` (+ `tm-foto` si el dueño no eligió otro fondo) y `premium.css` hace el resto; sin esas clases no cambia nada. Los emojis de la interfaz se envuelven en `<i class="pi">` **con el emoji adentro como texto** (la app lee íconos con `.textContent`, p. ej. `favAll()`): no cambiar eso. Movimiento: entrada una vez al abrir (`p-in`), brillo al marcar «Lista» (`p-done`) y cifras que cuentan en Números (`data-pn`, sin tocar el texto real). Elegir un tema premium lo pone **completo**: limpia el fondo, la animación, el acento y el vidrio que hubiera de antes (si se toca el tema que ya está puesto, pregunta primero); lo que el dueño elija después en Fondos o Extras sí se respeta encima. Emoji nuevo en la interfaz: agregarlo a `EMO` en `premium.js` (la prueba avisa si un ajuste queda sin ícono). Para un tema premium nuevo: agregarlo a `CITALY_PREM` y sus fichas en `premium.css`. Probar todo con el tema puesto: `TEMA=laca python3 tools/pruebas/correr.py app`.
- Íconos: `icons` (SVG `i:`), `imgIcons`/`iconNames` (PNG `img:`), `iconGroups`, `iconTypeGroups`, `iconKw`, `pickHtml`. Íconos predeterminados por tipo de negocio, **no emojis**.
- `CITALY.fz(q, texto)`: búsqueda con sinónimos y errores de tipeo. Todo buscador nuevo la usa.
- **Qué atiende el negocio** (`biz.unit` / `pub.unit`: `carro`, `persona`, `mascota`, `equipo`, `nada`): `C.unidades` (opciones), `C.unidadK(type, unit)` (lo elegido o, si no hay, lo que toca por tipo; `carro` para los que no tienen otra cosa) y `C.unidad(type, unit)` (las palabras; `null` = carros; `{nada:true}` = sin botón de agregar otro). Los negocios de antes no tienen `unit` y siguen igual. `C.unidadNueva` = con qué nace un negocio NUEVO (`refri` → `equipo`, `otro` → `nada`). Con «precio según vehículo» encendido la página siempre habla de carros. Se cambia en la app (Ajustes → ¿Qué atiende tu negocio?, oculta en tipos de carros) y en el admin (ficha → Datos, `#eUn`; solo escribe el campo si se eligió algo o ya existía).
- **Elegir con quién** (Turbo en adelante; `FEAT.quien`): `biz.quien`, `biz.pros = [{k, n, sv, days, off}]`, `biz.quienAt`. `C.prosAll(b)` limpia la lista; `C.pros(b)` = las que el cliente puede escoger (`[]` si está apagado o hay menos de 2 activas); `C.proCan`, `C.proWorks`, `C.proLane(id)`, `C.proIds(bases, k)`, `C.proNextK`, `C.proLanes`, `C.proMax = 10`. **Cada persona usa siempre el mismo cupo `k`** (ver `slots` abajo); un `k` no se le pasa a otra persona. En la app: `proLim()` (5 en Turbo, 10 en Nitro), `prosOn()`, hoja `openSet("quien")`, `#jWho` en la cita y `proAssign()` dentro de `writeJob(data, old, want)`. Detalles que no se ven a simple vista: una persona nueva estrena cupo (`biz.prosN` = cupos ya usados; cuando se acaban los 10, uno sin citas pendientes) y guarda `at` (cuándo entró), para que una cita vieja no pase a ser de quien heredó el cupo; en reservas, `capOk()` descuenta las citas que no son de ninguna persona activa (`unBusy()`: sin asignar, de alguien en pausa o que ya no está); antes de apartar, la página vuelve a leer lo ocupado; «Mi cita» sin persona conocida se mueve con `mcPick()`; sin poder leer la agenda, la app no guarda ni borra a ciegas (`citaly/sin-agenda`); y con menos de 2 personas activas `lanesPub()` publica como cupos las personas activas.
- **Origen del registro (campañas)**: el enlace de un anuncio o video trae `?desde=<clave>` (minúsculas, números, `-` y `_`, 2–40 caracteres; p. ej. `/para/barberia/?desde=meta-barberia`). `origen()`/`ctaOri()` en el guion de `index.html` (y por eso en todas las `/para/`) lo guardan 7 días en `localStorage["citaly_desde"] = {d, t}` y lo ponen en los botones `app/?nuevo=1` sin tocar `&tipo=`; sin clave, `fbclid`/`ttclid`/`gclid` quedan como `facebook`/`tiktok`/`google`. En la app, `SU_SRC` lo lee del enlace o de lo guardado (si el enlace solo dice `para-<rubro>` y hubo un anuncio antes, manda el anuncio) y `createBiz` escribe `biz.src`. No va a `pub/`. Las `/para/` traen el píxel de Meta porque `gen-para.mjs` copia el bloque de `index.html` (`PIXEL`): si cambia el píxel allá, volver a correr el generador. Pruebas: `venta/prueba_origen_campana.py`, `app/prueba_origen_registro.py`.
- **Pronóstico de cobros** (`admin/nuevo/pronostico.js`, objeto `PRON`): para cada prueba abierta (y vencida hasta `GRACE` = 14 días, contada ×`LATE`) calcula probabilidad de pago, plan más probable y plata esperada. Señales (`senales`: perfil + actividad) → puntaje (`W`) → logística ajustada con la historia (`ajustar`, anclada en `PRIOR` = 8 % para la cuenta promedio `S0`) con tope `TOPE` (70/80/90 % según cuánta historia hay). **Solo lee** (citas de la ventana de la prueba, `push` y cantidad de fotos, a pedido con el botón; no relee lo leído hace menos de 15 min, `FRESCO`) y guarda números por negocio en `localStorage["cz_adm_pron"]` (`VER`); nunca escribe en Firestore. Cosas que no se ven a simple vista: la **historia** son solo registros propios (`self`) cuya semana de prueba ya terminó (pagó = 1, perdida = 0, vencida reciente = 0 con peso 1−`LATE`; el que paga a media prueba entra cuando termina su semana, con su tanda); al leer una prueba abierta se guarda una copia del perfil (`pf`) para que al pagar la historia recuerde cómo estaba EN SU PRUEBA; una prueba que va por el día 2 se compara con las demás en su día 2 (`dw`/`da`/`dd` por día, `actAt`, `fit(t)`); y la cuenta promedio es un punto fijo que la historia va reemplazando (`ancla`), no el promedio de las pruebas abiertas. Envuelve `render` y `edRender` para pintar su pestaña, el renglón de «Hoy» y el de la ficha. Los mensajes sugeridos (`mensaje`) usan solo precios de `cfg.js`. Pesos o reglas nuevas: tocar `W`/`ACC` y la hoja «Cómo se calcula» (`como()`), y correr `admin/prueba_pronostico.py`.
- `iaUrl` y `pushUrl` apuntan al Worker. `wa: "50661506610"` = WhatsApp de Citaly (soporte).

### Firestore (proyecto `citaly-cb101`, de `firestore.rules`)
| Colección | Qué guarda | Quién |
|---|---|---|
| `pub/{slug}` | Perfil público del negocio (nombre, servicios, web, logo, `biz` = id del negocio) | lee todo el mundo; crea el dueño al registrarse; edita dueño/equipo; borra admin |
| `pub/{slug}/fotos/{fid}` | Fotos de la web (dentro de Firestore, ≤600 KB) | lee todo el mundo; escribe dueño/admin |
| `biz/{bid}` | Datos privados del negocio (`bid` = uid del dueño en registro propio). `mods` al crearse solo puede traer `vehiculo`. `src` = de dónde llegó el registro (desde el 28 nov; los de antes no lo tienen) | dueño, equipo, admin |
| `biz/{bid}/jobs` | Citas. El cliente crea (`web: true`, `st: "Por confirmar"`) si `subOk`; puede mover/cancelar con su `tk` hasta 12 h antes. Con «Elegir con quién» llevan `who` (nombre) y `wk` (cupo; −1 = sin asignar). «Mi cita» no puede leer la cita: saca la persona del cupo de sus slots, y solo si la reserva es posterior a `pub.quienAt` | dueño + cliente con link |
| `biz/{bid}/slots` | Bloques ocupados de 30 min sin datos personales (`dia_HHMM`, `_k` = cupo extra según `lanes`). Con «Elegir con quién», el cupo `k` es de UNA persona (`k = 0` sin sufijo) y `biz.lanes` tiene que ser ≥ cupo más alto + 1 (lo exige `laneOk`; por eso el máximo son 10 personas). La app usa cupos «de sobra» (10 en adelante, que el cliente no puede escribir) para citas sin asignar o cuando el dueño encima a una persona | lee todo el mundo |
| `biz/{bid}/holds/{tel}` | Freno para que un número no aparte muchas citas | |
| `biz/{bid}/mine/{tk}` | Resumen "Mi cita" (link secreto, tk ≥ 20) | |
| `biz/{bid}/push`, `exp` | Tokens de avisos al celular; gastos | dueño |
| `own/{correo}` | Quién entra a qué negocio `{biz, rol: "dueño"/"equipo"}`. El dueño agrega/quita su equipo | |
| `subs/{bid}` | Mensualidad: `plan` (`trial`/`mensual`), `tier`, `status` (`trial`/`active`/`suspended`), `until`, `months`, `leftPromo`, `demo`, `price` | lectura pública de uno; escribe admin; el registro crea la prueba |
| `payments`, `adm`, `leads` | Pagos, notas/etiquetas internas, prospectos | solo admin |
| `ia` | Conteo de usos del asistente por negocio y día | lo escribe el Worker (cuenta de servicio) |

- Admin = el correo de `CITALY.admin` / `isAdmin()` en las reglas, con correo verificado.
- Slugs reservados: lista `reservedSlug()` en las reglas = la de `app/index.html`. `tools/gen-seo.mjs` además reserva `tools`.
- Ojo: el comentario de las reglas y el README dicen "prueba de máximo 31 días", pero la regla real de `subs` limita `until` a **8 días** desde el registro.

### Worker `bitter-brook-9ee2` (`webhook/worker.js`)
Rutas: `POST /` webhook de Polar `order.paid` (activa el plan por id de referencia o correo; detecta Arranque/Turbo/Nitro por el nombre del producto; aplica la promo), `/ia` (asistente), `/importar` (admin: llenar negocio con mensajes del cliente), `/enlace` (links cortos de TikTok/FB), `/push` (FCM), `/ack`, `/ics/...`, `/baja/...` (baja de correos). `scheduled` = correos automáticos con Resend (demo, prepara tu web, fin de prueba, resumen semanal, máx. 40 por corrida). Variables en `webhook/LEEME.md`.

## 4. Infra
- GitHub Pages: **push a `main` = publicado en ~60 s**. Dominio citalyapp.com (DNS en Hostinger, `CNAME`).
- Firebase Auth + Firestore (`citaly-cb101`). Correos con Resend (citalyapp.com verificado).
- Workflows (`.github/workflows/`):
  - `seo.yml`: cada 3 h (min 17) y a mano. `node tools/gen-seo.mjs` + `python3 tools/gen-og.py` → carpetas `/<slug>/`, `sitemap.xml`. Lanzar a mano: `gh api -X POST repos/est3banbg-ux/Citaly/actions/workflows/seo.yml/dispatches -f ref=main`.
  - `novedades.yml`: en cada push a main, `tools/gen_novedades.py` arma `app/novedades-auto.js` con las líneas de commit `Novedad: emoji | Título | Texto`.
  - `apk.yml`: a mano; APK/AAB con Bubblewrap (TWA `com.citalyapp.app`), release `android-latest`.
  - `uptime.yml`: cada 30 min revisa web, app, `/r/`, `/w/`, `cfg.js` y Firestore.
- `gen-seo.mjs`: indexa si hay ≥3 servicios **y** al menos una señal (1 foto, logo propio, 30 palabras propias o zonas/dirección); lo que ya estaba en el sitemap no baja salvo cierre, suspensión o `seo-noindex.json` (hoy: `ortiz-detailing`, `mariachi-coyoche`, `refrigeracion-cruz`). Tiene frenos: no borra si llegan <50 % de negocios ni des-indexa >30 % de golpe. Para redibujar todas las `og.jpg` tras un cambio de diseño, subir `OGV`. Prueba local con `SEO_FIXTURE=archivo.json`. Un arreglo en `w/` llega a las copias en la siguiente corrida.
  - (El plan SEO de claude.ai pedía logo + 4 fotos + 80 palabras; el código usa los criterios de arriba.)

## 5. Cómo probar y publicar
1. Cambiar en una rama o localmente. Nada de commit/push a `main` sin visto bueno.
2. Correr las pruebas: `python3 tools/pruebas/correr.py` (todas) o `correr.py reservas` / `app` / `web`. Abren las páginas reales en Chrome sin ventana (Playwright) con Firebase falso (`comun/firebase-falso.js`); no tocan datos reales. `pendiente_*.py` = error conocido sin arreglar (no se corre).
3. Cada error arreglado deja un `prueba_*.py` que lo habría detectado.
4. Vista previa para Esteban (capturas en celular y compu) + **revisión de Opus**. Solo con el visto bueno de los dos se sube a `main`.
5. Después de publicar: si tocaste `w/`, lanzar `seo.yml` o esperar la corrida; si tocaste `cfg.js` con precios/planes o el diseño/guion de `index.html`, correr `node tools/gen-para.mjs` y las pruebas de `venta/`.
6. Commits con línea `Novedad: ...` si el cambio lo ve el dueño en la app.

## 6. Reglas que no se rompen
1. Una función que pide un cliente se hace **general y opcional para todos**, sin dañar a los negocios que ya funcionan.
2. Antes de publicar: vista previa + revisión de Opus; a `main` solo con visto bueno de ambos.
3. Correr `tools/pruebas` antes de publicar; una prueba por cada error arreglado.
4. Archivos temporales subidos al repo (logos, fotos para cargar desde el admin) se borran apenas se usan (commits "tmp:" / "Quitar ...").
5. Nunca tocar datos de clientes reales sin que Esteban lo pida.
6. Lo que solo Esteban puede hacer (pegar el Worker en Cloudflare, publicar reglas de Firebase, DNS en Hostinger, iniciar sesión) se le deja **abierto y listo para copiar y pegar**.
7. Buscadores entienden sinónimos y errores de tipeo (`CITALY.fz`).
8. Íconos de servicio predeterminados por tipo de negocio, no emojis.
9. Cambios de diseño visibles en páginas de clientes: primero una **imagen de propuesta** para que Esteban apruebe.
10. "Promos a tus clientes" y los correos de promo son internos: los clientes no los ven.
11. GlassStudioCR real no se toca; en Citaly solo la demo.
12. Fotos, portadas y material mantienen la paleta de la marca.
13. Nunca inventar precios ni garantías en páginas de negocios; lo que el negocio no llenó se esconde o usa los textos de `tpl`.
14. Repo público: nada de datos de clientes, respaldos ni secretos en el repo.
15. **La página de reservas calza SIEMPRE con la página web del negocio**: misma plantilla (Clara, Pro o Clásica), mismos colores, mismo claro/oscuro y misma letra, sin que el dueño configure nada. Todo cambio de colores, plantillas o temas en `w/` (`clApply`, `proApply`, `themes.css`) se repite en `r/` (`skin()` y las variables de su `<style>`), y `tools/pruebas/reservas/prueba_calza_con_web.py` tiene que pasar (abre las dos páginas y compara). Una plantilla nueva en `w/` no se publica sin su parte en `r/`. El dueño puede darle otro color solo a reservas (app → Estilo de tu página → «Tu página de reservas», `web.rpal`), pero de fábrica va igual que la web.
16. **Elegir con quién no cambia las reglas de Firestore**: la persona es el cupo. Nunca reasignar el cupo `k` de una persona a otra, nunca escribir desde el cliente un cupo ≥ `biz.lanes`, y todo lo nuevo tiene que quedar idéntico a antes cuando `C.pros(P)` es `[]` (pruebas `reservas/prueba_con_quien.py` y `app/prueba_con_quien.py`).
17. **El estilo tipo iPhone es el oficial de la app del dueño** (decisión de Esteban, 28 nov): formas, movimiento y LETRA son fijos (`app/ios.css`, letra del sistema; ya no hay opción «Letra» en Mi apariencia). Los temas solo cambian colores y fondos: todo lo de Mi apariencia (claro, oscuro, los temas de `temas.js`, fondos, vidrio, acento, Laca y Perla) tiene que seguir funcionando encima. Nada de colores fijos nuevos en `ios.css`; lo nuevo que se agregue a la app nace con este estilo. Probar siempre también con `TEMA=laca` y `TEMA=perla`.
18. **Velocidad de la app del dueño** (29 nov): los tiempos de animación (hoja .34/.24 s, grupo .32/.26 s, pestaña Laca/Perla .12 s) y los blur más livianos viven en el bloque `/* === rendimiento === */` al FINAL de `app/ios.css`; si cambia una duración, cambia también `setTimeout(shOffEnd,260)` en `closeSheet`. Lo que llega de Firestore se dibuja con `renderSoon()` (una vez por cuadro); `render()` directo sigue inmediato. `fitBn()` solo mide si cambió nombre/ancho/tema (`BNK`). El fundido `.fade` de tarjetas, «hoy» y primeros pasos es solo la primera vez (`html.ya`). El buscador de Clientes espera 120 ms. Prueba: `app/prueba_rendimiento.py`; medición en celular emulado: fuera del repo (`rendimiento.py`).

## 7. Clientes (27 nov)
- **Car keyss Detailing**: primer cliente, prueba hasta el **30 nov** → convertir a plan pago.
- **Carwash Isabi (Luis)**, a domicilio (`carwash-isabi-a-domicilio`): de su pedido salieron "Mis clientes / clientes fijos"; pidió horario que rota por semana. Reportó que su link de reserva dice "No encontramos este negocio" (sale cuando no existe `pub/<slug>` del slug del link).
- **Refrigeración Cruz** (prueba hasta ~1 dic, en noindex), **MJ Auto Detailing** (Jose, esperando precios por tamaño), **Ema's Garage Detailing** (revisar cupos por hora), **FJ Motors**, **Kenny's Detailing**, **Os_carwash** (`os-carwash`).
- ~20 pruebas más (ver carpetas `/<slug>/` y `tools/seo-slugs.json`). Objetivo de alianza: **Ortiz Detailer** (`ortiz-detailing` es demo con textos de GlassStudioCR, en noindex).

## 8. Prioridades y pendientes
Orden dado por Esteban el 27 nov:
0. **Soporte a clientes**: lo que mande Esteban va primero.
1. Logo y portada automáticos por rubro para quien se registra sin logo ni fotos (hoy `refri` y otros caen en portada genérica).
2. Rediseño de la página del negocio (portada, tipografía, fotos, secciones): 2–3 propuestas en imagen antes de tocar código.
3. ~~Página de venta de citalyapp.com~~ (publicada el 27 nov).
4. Material de marca: portadas para redes, tarjetas para compartir, íconos.

Después: horario que rota por semana (Carwash Isabi), editor de página por plan tipo Shopify (Arranque básico → Turbo → Nitro; se guardan datos, no código), diseñador con IA, subir videos (cuidar costo de almacenamiento).

Pendientes técnicos:
- `auth.citalyapp.com`: CNAME ya en Hostinger, falta verificar en Firebase (login Google/Facebook en celular).
- Link "Mi cita" no refleja cambios de servicios o total hechos por el dueño (requiere cambiar reglas de `mine`, las publica Esteban).
- `gen-seo.mjs` baja toda la colección `pub` en cada corrida (con logos/portadas en data URI): pedir solo los campos necesarios cuando crezcan los negocios.
- Clientes del negocio a su propia colección para que el equipo no se pise (hoy el último que guarda gana). Requiere reglas nuevas.
- Placa y carro dentro de cada cita; buscador general que encuentre por placa.
- Bot de WhatsApp con IA: **en pausa** (medir costo de Meta por mensaje antes). App nativa con Capacitor: en pausa, retomar ~**2 dic**.
- Fotos en Firestore: pasar a Storage cerca de ~100 negocios; respaldos diarios requieren plan Blaze (`docs/OPERACION.md`).

**Enlaces de reserva:** ya están en el admin nuevo (Más → Enlaces, con «Revisar links» que avisa si falta `pub/<slug>`). El trabajo aparte de la pestaña "Enlaces" sobre el admin clásico ya no hace falta: el clásico se movió a `admin/clasico/` y no se le agregan funciones.

Pendientes del admin (cambian datos, decidir aparte): `pubOf` del admin copia `web` sin los límites del plan; «Cobrar un extra» sugiere `C.modFrom` (modelo viejo); métricas y reporte usan la hora de la compu; `wipe()` no borra `push` ni los conteos de `ia`; restos del modelo viejo en `PLANS` (solo se muestran a quien ya los tiene).

## 9. Últimos cambios (git log, 24–29 nov)
- **29 nov (repaso visual, videos del celular de Esteban)**: en el celular (<1024 px) un velo del color del fondo (`#main::after`, z 29, sin tocarse) tapa lo que pasa bajo la barra de abajo; los avisos (`toast`) salen ARRIBA (bajo la hora, `env(safe-area-inset-top)`; en la compu siguen abajo; «Deshacer» dura 6 s ahí arriba); Ajustes con un grupo abierto ya no se anima al volver (la página del grupo tapa todo); encabezado de Novedades y Mi apariencia con fondo propio; Tus atajos en cuadrícula de dos; los 7 días en un renglón; Tipos de vehículo, zonas, Horario («08:00 AM» entero), Cierre de caja y Claro/oscuro de Mi apariencia caben a 360 px. Todo en el bloque «Repaso del 29 nov» de `app/ios.css`, con variables del tema. Prueba: `app/prueba_repaso_estilo.py` (+ `repaso_estilo.js`), que recorre toda la app en 10 combinaciones de tema y ancho.
- **29 nov (rendimiento)**: (va encima del repaso visual) app más rápida sin cambiar lo que se ve (capturas sin animación iguales salvo el vidrio de 12 px de los botones redondos en Laca/Perla; revisado por Opus comparando capturas antes/después de estos commits): app más rápida sin cambiar lo que se ve (capturas sin animación idénticas salvo el vidrio de 12 px de los botones redondos en Laca/Perla): `fitBn` sin medir de más, `renderSoon`, fundido solo la primera vez, barra de hoy que no vuelve a crecer desde 0, animaciones más cortas y buscador de Clientes con espera. Pendiente de decidir (Esteban): píxel de Meta solo en registro/pago, quitar Inter (en Android cambia la letra), caché del service worker, persistencia de Firestore, leer solo citas recientes, separar el JS.
- **28 nov (noche, rediseño)**: **estilo tipo iPhone** en toda la app del dueño (`app/ios.css`, regla 17) y **Ajustes en 6 grupos con buscador** (`app/ajustes.js`: Mi negocio, Reservas y cobros, Mi página web, Avisos y conexiones, Apariencia y app, Plan y ayuda; ninguna opción se quitó). Las hojas también se van con animación, el nombre del negocio va siempre en un renglón y en Nueva cita Día y Hora van cada uno en su renglón en el celular. Hecho y revisado aparte por Opus. Pruebas nuevas: `app/prueba_ajustes_grupos.py`, `app/prueba_cerrar_hoja.py`, `app/prueba_cabe_en_celular.py`. Propuesta aprobada: lienzo «Citaly · Rediseño de la app (prueba)» en claude.ai. **Falta (etapa 3)**: fechas bloqueadas, horario que rota por semana, avance de configuración y «la IA escribe lo que falta». Sin probar en un iPhone real ni en la app instalada de Android; el revisor anotó contraste bajo del acento en el tema neón (3,2:1) y del texto sobre el botón de acento en Laca (2,9:1).
- **28 nov (noche)**: **Pronóstico de cobros** en el admin (Plata → Pronóstico), **origen del registro** (`?desde=` → `biz.src`) y píxel de Meta en las `/para/`. Tres revisiones de Opus. Pruebas: `admin/prueba_pronostico.py`, `venta/prueba_origen_campana.py`, `app/prueba_origen_registro.py`. Campaña «Reservó solo» para todos los rubros (7 piezas, sin prender todavía): plan en el doc del proyecto `claude/campana-todos-los-rubros.md`.
- **28 nov (tarde)**: **«Elegir con quién»** (Turbo en adelante: el cliente escoge persona o «Cualquiera»; cada persona tiene su cupo; `who`/`wk` en la cita; «¿Quién atiende?» en la cita de la app; en la página de venta ya no sale como «Próximamente») y **«¿Qué atiende tu negocio?»** (`unit`: carros, personas, mascotas, equipos o no aplica; arregla el «Agregar otro carro» de refrigeración y «otro» sin tocar a los negocios de antes). Pruebas: `reservas/prueba_con_quien.py`, `reservas/prueba_que_atiende.py`, `app/prueba_con_quien.py`, `app/prueba_que_atiende.py`, `admin/prueba_que_atiende.py`.
- **28 nov (mediodía)**: Citaly se abre a más rubros: tipos `tatuajes` y `mascotas`, registro por grupos con el rubro en el enlace (`?tipo=`), «otra persona / otra mascota» y nombre opcional en reservas, página de venta con selector de rubro e historia en el 50/50, 7 páginas `/para/` nuevas, «precio desde» en un renglón y «Servicios estrella» por servicio.
- **28 nov**: **admin nuevo como principal** (`admin/nuevo/`; `/admin/` redirige; el clásico en `admin/clasico/`). Dos revisiones de Opus y probado en vivo (crear, editar, pausar, reactivar, nota y borrar un negocio de prueba). Pruebas en `tools/pruebas/admin/` (la diferencial compara lo que escriben el clásico y el nuevo). El Firebase falso ahora rechaza `undefined` y respeta `mergeFields`, como el real; eso destapó que la app no podía guardar si a un negocio le faltaba el horario (arreglado en `pubOf`).
- **27 nov (medianoche)**: web Pro, tarjetas de servicio: un precio de 8–9 cifras o un nombre de una sola palabra larguísima ya no ensanchan la tarjeta más que la pantalla (`minmax(0,1fr)`, `container-type` en `.pr-plan` y letra del precio que se achica con `--w`/`amtW()`; los precios normales siguen en 48 px). Prueba `web/prueba_precios_largos.py`. Ojo: el banco corre sin la letra real (Bricolage, más ancha); este error solo se veía con ella instalada. Y `lg` es la clase del logo en `w/`: no reusarla.
- **27 nov (noche)**: la página de reservas calza siempre con la web del negocio (regla 15): `skin()` en `r/`, `skSave()`/`colOk()` en `w/`, «Tu página de reservas» en Estilo de tu página (`web.rpal`), rediseño de portada, pasos, barra inferior y «¡Listo!» con animaciones; pruebas `reservas/prueba_calza_con_web.py`, `reservas/prueba_portada.py` y `app/prueba_color_reservas.py`.
- **27 nov**: página de venta nueva (portada 50/50, demo de reserva, cierre con el capó pulido) con su prueba en `tools/pruebas/venta/`; el mismo diseño en `/para/` (hub y 5 rubros, con demo de reserva con los servicios de cada rubro) y en `/descargar/`, con `prueba_para_y_descargar.py`; temas premium de la app **Laca** y **Perla** (Turbo en adelante, se pueden usar en la prueba) con `prueba_tema_premium.py`; vista previa del link de cada negocio (WhatsApp, Facebook, TikTok) con `og.jpg` por negocio; arreglo del texto que se montaba sobre el link con nombres de dos renglones.
- **26 nov**: revisión a fondo de app, reservas y web (15 arreglos, 2 graves de citas encimadas) con pruebas; banco de pruebas con Chrome + Firebase falso; arreglo de Servicios y precios (solo el primero se podía editar); **horas exactas** en reservas (con horas exactas manda la hora que eligió el dueño, aunque el servicio termine después del cierre); temporales de FJ Motors subidos y borrados.
- **25 nov**: páginas `/para/` (detailing, lavacar, pulido, polarizado, taller) y hub; SEO con contenido en el HTML, criterios de indexación, frenos, lastmod, pie "Hecho con Citaly" (`?desde=`); noindex a mariachi-coyoche, refrigeracion-cruz y ortiz-detailing; Clientes: agregar propios, clientes fijos (semana, 15, 22 días, mes, año), placa, carro, dónde vive, varios servicios, "¿cada cuánto vuelve?"; subir contactos `.vcf`; APK primero en Android.
- **24 nov**: APK Android (TWA) y página `/descargar`; Novedades automáticas desde commits; Mi apariencia (18 temas, fondos, foto propia); agenda (día libre, frase del día); inicio móvil; tipo Refrigeración y aire + "Por cotizar" con total 0; respuestas rápidas; límites por plan en la página pública, plan recomendado al terminar la prueba, cupos en Turbo, Turbo hasta 40 servicios; reglas de `slots` con menos lecturas; temporales de Kenny's subidos y borrados.

## 10. Cómo hablarle a Esteban
- Español de Costa Rica, corto y claro. Lee desde el celular.
- **Primero el resultado**, después lo que falta.
- Mensajes para clientes: listos para copiar a WhatsApp, tono tico y amable.
- Pasos manuales solo cuando no hay otra forma, abiertos y listos para copiar y pegar (con el enlace exacto de dónde pegarlos).
- Al terminar: qué se hizo, cómo se probó, qué quedó pendiente y el mensaje para el cliente si aplica.
