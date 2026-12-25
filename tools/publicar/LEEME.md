# Salida pública del sitio (`tools/publicar`)

Arma la carpeta `dist/` con lo único que debe verse desde internet. Hoy **no está conectada a ningún despliegue**: el sitio sigue saliendo por GitHub Pages desde la raíz del repositorio. Esta carpeta es la preparación para servir el sitio desde otro lado sin publicar archivos internos.

## Regla central

Lo que no está clasificado detiene la generación. Un archivo nuevo no se publica por estar dentro de una carpeta pública. Tiene que cumplir una de estas dos condiciones:

- estar, con su ruta exacta, en `permitidos.txt`, o
- ser `index.html`, `og.jpg` o `reservar.html` de una carpeta de negocio que figure en `tools/seo-slugs.json`. Si a un negocio le falta `og.jpg`, la generación avisa y sigue; si le falta una de sus dos páginas, falla.

Todo lo demás tiene que coincidir con una regla de `internos` en `config.json`. Si un archivo no cae en ninguno de los tres grupos, la generación falla y `dist/` queda como estaba.

## Uso

```
node tools/publicar/generar.mjs --solo-validar   # revisa sin escribir nada
node tools/publicar/generar.mjs                  # revisa y genera dist/
node tools/publicar/generar.mjs --proponer       # lista las rutas sin clasificar
node tools/publicar/generar.mjs --comprobar      # dist/ y el manifiesto son de la misma construcción
node --test tools/publicar/pruebas/*.test.mjs    # pruebas del generador
```

Solo usa Node, sin instalar nada. No hace llamadas de red y no despliega.

### Modo estricto

En un servicio de compilación (`CI=true` o `WORKERS_CI=1`) corre en modo estricto, que exige una copia limpia. Falla si hay:

- archivos sin versionar (`SIN_VERSIONAR`);
- cambios en disco sin preparar (`MODIFICADO`);
- cambios ya preparados con `git add` o `git rm` que no están en un commit: altas, cambios y bajas (`PREPARADO`);
- un repositorio sin ningún commit (`SIN_CONFIRMAR`) o con una fusión sin resolver (`CONFLICTO`);
- **cualquier archivo versionado** cuyo contenido en disco no es, byte por byte, el del último commit (`DISTINTO_DE_HEAD`). No solo lo público: también la configuración, la lista de permitidos, el manifiesto de negocios, las cabeceras, los centinelas y el resto de los internos, porque varios deciden qué sale y cómo. Cubre los cambios que git no reporta porque el archivo está marcado para no revisarse.

Fuera del modo estricto esos casos son avisos, salvo el conflicto. Si el árbol tiene filtros de fin de línea que cambian el contenido al extraerlo, `DISTINTO_DE_HEAD` va a saltar: es a propósito, lo publicado debe ser lo confirmado.

**Sin repositorio el modo estricto falla** (`ESTRICTO_SIN_GIT`): no hay commit contra el cual comparar y no se da la copia por buena. La única alternativa es entregar el **sello** de una construcción verificada:

```
node tools/publicar/generar.mjs --sello-esperado <sha256>     # o la variable PUBLICAR_SELLO_ESPERADO
```

El sello es una huella que cubre todos los archivos públicos y el archivo de cabeceras. Lo imprime toda construcción («Sello de la salida») y queda en el manifiesto. Con el sello, la construcción sin repositorio pasa solo si produce exactamente esa salida; queda el aviso `ESTRICTO_SIN_GIT` a la vista. El sello tiene que venir de una construcción estricta hecha con repositorio y llegar por un canal distinto al de los archivos.

El modo archivos sin modo estricto (`--no-estricto --modo archivos`) queda para trabajo local explícito.

## Al agregar un archivo público

Un ícono, una nota del blog o una página nueva necesitan su línea en `permitidos.txt`, en el mismo cambio. Antes de agregarla hay que abrir el archivo y confirmar que no trae datos internos. Las carpetas de negocio que crean los flujos automáticos no necesitan línea: entran por el manifiesto.

Si un archivo es interno y está en una carpeta nueva, se agrega una regla a `internos` en `config.json`.

## Qué revisa además

- Nombres y extensiones: solo minúsculas, números, punto, guion y guion bajo, y solo las extensiones de `extensiones`. Hay patrones prohibidos aunque alguien los ponga en la lista.
- Enlaces simbólicos y archivos especiales: se rechazan, en el árbol y en la carpeta de salida. En modo git también se rechazan los enlaces y submódulos versionados entre los internos, y los internos versionados que en disco pasaron a ser un enlace o quedaron dentro de una carpeta enlazada.
- Archivos de control (`config.json`, `permitidos.txt`, `cabeceras.txt`, el manifiesto de negocios y los archivos de los centinelas): se leen sin seguir enlaces, solo si son archivos normales, con tope de tamaño y como texto UTF-8 válido. La configuración valida el tipo de cada clave y no admite rutas que salgan de la raíz.
- Manifiesto de negocios: nombres válidos, sin repetir, no reservados y que no choquen con nombres que el sitio ya usa.
- Centinelas: frases que solo existen en archivos internos. Si aparecen en un archivo público, falla. Si dejan de existir en su archivo interno, también falla, para que la revisión no quede vacía.
- Referencias: un archivo público no puede apuntar a una ruta interna.
- Copia: se arma en una carpeta temporal, se vuelve a leer y solo entonces reemplaza a `dist/`. El manifiesto nuevo se escribe aparte y entra con un renombre; si ese último paso falla, la salida anterior vuelve a su lugar. Si no se pudiera deshacer, el error es `SALIDA_INCONSISTENTE` y hay que volver a generar.
- Toda construcción termina releyendo lo que escribió (lo mismo que `--comprobar`). Si la salida no coincide con su manifiesto o con su sello, falla con `SALIDA_INCONSISTENTE`. Antes de desplegar una salida que viajó o se guardó, correr `--comprobar` otra vez: es requisito.
- Cabeceras: además del formato, se valida lo que significan. `X-Robots-Tag` tiene que pedir no indexar (`noindex` o `none`) y no puede traer nada que lo contradiga.
- Una sola construcción a la vez por árbol: `.publicar/candado`. Una segunda construcción se detiene con `EN_CURSO` sin tocar nada. Un candado de un proceso que ya no existe se retira solo.
- Imagen opcional de un negocio: si falta, avisa (`NEGOCIO_SIN_OPCIONAL`). Si además la página declara como vista previa esa imagen que no va a existir, avisa aparte (`NEGOCIO_SIN_VISTA_PREVIA`). Las dos páginas del negocio siguen siendo obligatorias.

`.publicar/manifiesto.json` lista cada archivo de la salida con su tamaño y su huella. No lleva fechas: dos corridas sobre el mismo árbol dan el mismo resultado.

## Requisitos permanentes de seguridad

Dos reglas valen siempre, también para cambios que no tienen que ver con la publicación:

1. **Ninguna credencial en un archivo público.** La generación falla (`SECRETO_EN_PUBLICO`) si cualquier archivo que va a la salida, sea cual sea su extensión, o el archivo de cabeceras, trae algo con forma de clave privada, llave de API o token. La lista de formas es fija y el alcance no depende de ninguna clave de la configuración. El error dice el archivo y el tipo, nunca el valor. Las llaves públicas por diseño (la llave web de Firebase, los enlaces de pago) no cuentan.
2. **Ningún nombre de cliente en el repositorio.** Ni en guías, ni en comentarios, ni como dato de ejemplo en pruebas. Para comprobarlo:

```
node tools/publicar/revisar-privados.mjs --lista /ruta/fuera/del/repo/lista.txt
```

La lista (un nombre o dirección por línea) vive fuera del repositorio y no se copia a él. La salida trae solo rutas, cantidades y números de línea. Un archivo público con un nombre de la lista es un fallo; uno interno se informa, y con `--internos-fallan` también falla. Las carpetas de negocio y los datos del generador de SEO no cuentan: nombrar a los negocios es su función.

Si algún archivo no se pudo leer (un enlace simbólico, un archivo especial, uno que falta en disco), la revisión queda **incompleta**, los lista y sale con error. Una revisión incompleta no vale como revisión limpia.

## Comprobaciones por HTTP

Con el sitio ya servido en local o en un entorno de pruebas:

```
node tools/publicar/pruebas-http.mjs --base http://127.0.0.1:8787
```

Hace solo GET y HEAD. Confirma que cada archivo público responde con su contenido exacto y que ningún archivo interno se sirve:

- La ruta exacta de cada archivo interno (también con parámetros) debe responder **404 directo, sin redirección, con la página de no encontrado**. No vale un 200 con otro archivo, ni otro código, ni un corte de conexión.
- Las variantes de la dirección (mayúsculas, codificación, barras dobles, `..`) deben terminar en esa misma página o en un rechazo corto del servidor. Solo pueden terminar en un archivo público si la dirección, ya normalizada, es de verdad la de ese archivo.
- Un corte de conexión solo se admite en una variante, se confirma con un segundo intento y con el control, y se lista aparte en el resultado. Si el sitio deja de responder, las comprobaciones fallan.

## Configuración del sitio

`wrangler.toml`, en la raíz, describe un sitio de solo archivos estáticos que sirve `dist/`. No lleva código ni datos de cuenta y no tiene relación con el Worker del backend. Tenerlo en el repositorio no despliega nada.
