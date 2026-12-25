# Staging local aislado de Citaly

Entorno de pruebas que corre **solo en esta máquina**: sitio servido con `wrangler dev --local`,
Firebase con emuladores (proyecto `demo-*`, sin contacto con Google), backend simulado y pagos simulados.
No usa cuentas, claves, DNS ni producción. **Nunca** ejecutar `wrangler deploy` con `wrangler.staging.toml`.

## Pasos

```sh
# 0. Herramientas (una vez), en una carpeta aparte, p. ej. /home/claude/herr:
#    npm i wrangler@4.173.1 firebase-tools firebase@10.12.2   (Java 11+ para el emulador de Firestore)
# 1. Generar el sitio
node tools/publicar/generar.mjs
# 2. Armar la copia aislada (se niega si hay credenciales en el entorno o destinos no locales)
env -u GITHUB_TOKEN -u GH_TOKEN node tools/staging/armar.mjs --dist dist --salida /tmp/citaly-staging \
  --firebase /home/claude/herr/node_modules/firebase
# 3. Levantar emuladores (8080/9099), backend simulado (8788) y Wrangler (8787), todo en 127.0.0.1
node tools/staging/levantar.mjs --herr /home/claude/herr
# 4. Pruebas
CITALY_FIREBASE_SDK=/home/claude/herr/node_modules/firebase node --test tools/staging/pruebas/*.test.mjs
CITALY_FIREBASE_SDK=/home/claude/herr/node_modules/firebase node tools/staging/pruebas/vivo.mjs --json /tmp/vivo.json
```

Siempre armar (paso 2) **antes** de levantar (paso 3). Levantar verifica el sello de lo armado: si la salida cambió, no arranca.

**Tipografías e imágenes externas** (Google Fonts, Unsplash, miniaturas de YouTube, mapas): en staging se bloquean, así que el
sitio se ve con letras del sistema. `armado.json → externos.faltan` lista cada recurso con su clave. Con una carpeta de copias
organizada por esas claves, `--recursos <carpeta>` las sirve en local (el CSS de Google Fonts se reescribe para pedir sus
archivos también en local). Las miniaturas y mosaicos que arma el guion en el momento no se pueden copiar de antemano.

## Controles de aislamiento

1. `armar.mjs` se niega (código 2) con credenciales de Cloudflare, Firebase, Google, Resend, Polar, WhatsApp, Meta, Anthropic o GitHub en el entorno, con proyecto que no empiece por `demo-`, o con backend/sitio no locales.
2. Reescribe la configuración: Firebase a `demo-citaly-staging`, backend `*.workers.dev` al simulado, Polar a una página de pago simulado, SDK de Firebase servido localmente, píxel de Meta por un sustituto sin red.
3. Revisión final: cero apariciones de hosts de producción en los archivos servidos; si queda alguna, falla.
4. `guardia.js` se carga primero en cada página: bloquea fetch, XHR, beacon, WebSocket, EventSource, ventanas, enlaces y formularios hacia fuera, y obliga a Firebase a usar los emuladores (lanza error si el proyecto no es `demo-`).
5. CSP en `_headers` solo permite `self` y los puertos locales; `noindex`, `no-store` y `robots.txt` que bloquea todo.
6. `levantar.mjs` arranca cada proceso con un entorno limpio (sin tokens ni proxies) y Wrangler con métricas apagadas.
7. `levantar.mjs` no arranca si algún puerto (8080, 9099, 8788, 8787, 4400, 4500) está ocupado: no interrumpe a quien lo use.
8. Dice LISTO solo cuando responden Firestore, Auth, el backend simulado y el sitio (con su cabecera de staging). Si uno no
   responde en 90 s o un proceso se cae, detiene todo y sale con error. Al quedar listo escribe `<salida>-listo.json`.
9. Una sola salida: `armar.mjs` solo reemplaza una carpeta que no existe, está vacía o creó él mismo (marca
   `.citaly-staging-salida`), y Wrangler sirve exactamente esa carpeta (su configuración se escribe al levantar).

Los enlaces de WhatsApp, Facebook, Instagram y TikTok quedan como enlaces (no se llaman solos); la guardia impide abrirlos.
