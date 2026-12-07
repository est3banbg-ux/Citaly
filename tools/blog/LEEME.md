# Blog y herramientas de Citaly (`/blog/` y `/herramientas/`)

*Creado el 6 dic 2026. Contrato entre quien escribe las notas y el generador `tools/gen-blog.mjs`. Si este archivo choca con el generador, manda el generador (y se corrige este archivo).*

## Para qué
Traer dueños de negocio desde Google con notas útiles de verdad (plantillas, guías y herramientas), y llevarlos a probar Citaly. No es un blog de relleno: **cada nota tiene que servirle a alguien que nunca va a pagar Citaly.**

## Cómo se publica una nota
1. Se escribe `tools/blog/notas/<slug>.html` (formato abajo).
2. `python3 tools/gen-blog-og.py` dibuja la imagen de vista previa de cada nota (`blog/<slug>/og.jpg`, 1200×630), la de `/blog/` (`img/og-blog.jpg`) y la de `/herramientas/` y sus páginas (`img/og-herramientas.jpg`). `--solo <slug>` dibuja una sola. **Va antes del paso 3**: el generador le pone a cada imagen un `?v=` con el hash del archivo, para que WhatsApp y Facebook suelten la vieja cuando se redibuja.
3. `BLOG_ESTRICTO=1 node tools/gen-blog.mjs` crea `/blog/`, `/blog/<slug>/`, `/herramientas/…`, actualiza `sitemap.xml` y `tools/blog-lastmod.json`. Se corre a mano, como `gen-para.mjs` (el resultado se sube al repo). Imprime cada página con el largo del title y de la descripción, y **termina con error ante cualquier regla rota** (no escribe nada). Sin `BLOG_ESTRICTO=1`, una relacionada o un enlace `/blog/<slug>/` a una nota que todavía no existe solo da aviso (la relacionada se omite y el enlace queda como texto, sin `<a>`); con él, también es error. Para publicar, siempre con `BLOG_ESTRICTO=1`.
4. `python3 tools/pruebas/correr.py venta` (ahí viven `prueba_blog.py` y `prueba_herramientas.py`).
5. Vista previa para Esteban (capturas en celular y compu) + revisión aparte de Opus. A `main` solo con el visto bueno de los dos.

Si cambia `index.html` (diseño, guion, píxel o la calculadora) o los precios de `cfg.js`, se vuelve a correr `node tools/gen-blog.mjs` (igual que `gen-para.mjs`). Una nota que se borra de `tools/blog/notas/` también se borra de `/blog/` al correrlo (solo carpetas hechas por el generador).

Para probar sin ensuciar el repo: `BLOG_NOTAS=<carpeta>` lee las notas de otra carpeta y `BLOG_SALIDA=<carpeta>` escribe ahí (blog/, herramientas/, sitemap.xml, blog-lastmod.json).

## Reglas editoriales (para que Google no lo vea como spam, y porque es lo correcto)
1. **Máximo 2 notas nuevas por semana.** Nada de publicar por tandas grandes ni una diaria. Única excepción: **el arranque**, con las 6 primeras notas juntas el día en que se publica el blog (un blog que nace con 2 notas se ve vacío); esa tanda la aprueba Esteban al dar el visto bueno de publicar. La `fecha` de cada nota es el día en que de verdad sale: se corrige antes de publicar si pasaron días.
2. **Cada nota trae algo que nadie más tiene:** cómo se hace en Costa Rica (SINPE, colones, cómo se le habla al cliente), ejemplos listos para copiar, datos reales de Citaly o de GlassStudioCR. Si la nota se podría haber escrito sin conocer Costa Rica ni el negocio, no se publica.
3. **Un tema, una página.** Antes de escribir, revisar que no exista ya una nota, una `/para/` o una herramienta que conteste lo mismo. Si existe, se mejora esa. (Ejemplo: la nota de confirmar citas es la guía —cuándo escribir y qué decir, con plantillas— y `/herramientas/mensajes-whatsapp-para-citas/` es el generador; el título de cada una lo deja claro.)
4. **Cero inventos:** ni cifras, ni estadísticas, ni testimonios, ni casos. Un número de ejemplo se dice como ejemplo («si un corte vale ₡8.000…»). Un dato de afuera va con su fuente y enlace, o no va.
5. **Solo se afirma de Citaly lo que Citaly ya hace** (ver `cfg.js` y `CLAUDE.md`). Los recordatorios automáticos por WhatsApp siguen como «próximamente» mientras `cfg.js` lo diga.
6. **Sin promesas de resultado** («vas a llenar la agenda») y **sin nombrar competidores**.
7. **Nada legal como hecho.** Políticas, adelantos y cobros se dan como ejemplos, con la aclaración de que no es asesoría legal.
8. Tono: español de Costa Rica con voseo para hablarle al dueño («tenés», «poné»), frases cortas, sin jerga de mercadeo. Los mensajes para clientes van de usted (y de vos cuando aporta), que es como habla la mayoría de negocios aquí.
9. Los precios de Citaly **nunca se escriben a mano**: se usan las variables de abajo.
10. La fecha `actualizada` solo cambia cuando el contenido cambia de verdad.

## Formato de una nota
Archivo `tools/blog/notas/<slug>.html`: una cabecera JSON dentro de un comentario y después el cuerpo en HTML.

```html
<!--nota
{
  "slug": "politica-de-cancelacion-citas",
  "titulo": "Política de cancelación de citas: ejemplos para copiar",
  "h1": "Política de cancelación para tu negocio: ejemplos listos para copiar",
  "desc": "Qué debe decir tu política de cancelación y cuatro ejemplos listos para copiar…",
  "resumen": "Qué debe decir, cuatro ejemplos por tipo de negocio y cómo comunicarla.",
  "categoria": "Agenda y ausencias",
  "fecha": "2026-12-07",
  "actualizada": "2026-12-07",
  "rubros": ["barberia", "unas", "spa", "lavacar"],
  "relacionadas": ["clientes-que-no-llegan-a-la-cita"],
  "faq": [["¿Pregunta?", "Respuesta en texto plano."]]
}
-->
<p class="entrada">Primer párrafo: contesta la pregunta de una vez.</p>
<h2 id="ancla">Subtítulo</h2>
…
```

| Clave | Regla |
|---|---|
| `slug` | Igual al nombre del archivo. Minúsculas, números y guiones. **Máximo 35 caracteres** (la clave de origen `blog-<slug>` no puede pasar de 40). |
| `titulo` | Lo que sale en Google (`<title>`). Máximo 60 caracteres. El generador le agrega « \| Citaly» solo si cabe en 60. |
| `h1` | Título dentro de la página. Puede ser más largo. |
| `desc` | Descripción para Google. Entre 110 y 155 caracteres. |
| `resumen` | 1 o 2 frases para la tarjeta de `/blog/`. Máximo 160 caracteres. |
| `categoria` | Una de: `Mensajes y plantillas`, `Agenda y ausencias`, `Cobros`, `Empezar con citas en línea`. |
| `fecha`, `actualizada` | `AAAA-MM-DD`. |
| `rubros` | Carpetas de `/para/` relacionadas (tienen que existir). Puede ir vacío. |
| `relacionadas` | Slugs de otras notas (tienen que existir cuando se corre el generador en modo estricto). |
| `faq` | Opcional. Pares `[pregunta, respuesta]` en texto plano. Se muestran al final y van a los datos para Google tal cual. |

### Lo que se puede usar en el cuerpo
- `<p class="entrada">` (una sola, de primera), `<p>`, `<h2 id="…">`, `<h3>`, `<ul>`, `<ol>`, `<li>`, `<strong>`, `<em>`, `<a>`.
- **Mensaje o texto para copiar:** `<blockquote class="copiar" data-t="Título corto">Texto con <br> para los saltos de renglón.</blockquote>`. El generador le pone el botón «Copiar». Los huecos van entre corchetes: `[nombre]`, `[día]`, `[hora]`.
- **Aviso:** `<aside class="dato" data-t="Ojo">Texto.</aside>` (`data-t` puede ser `Ojo`, `Dato` o `Ejemplo`).
- **Tabla:** `<table class="tabla">` con `<thead>` y `<tbody>`. Máximo 4 columnas (se lee en celular).
- Enlaces internos con ruta completa: `/para/barberia/`, `/blog/<slug>/`, `/herramientas/…`. Enlaces de afuera solo a fuentes oficiales.
- Sin `<h1>`, sin `<script>`, sin `<style>`, sin estilos en línea, sin eventos (`on…=`), sin imágenes por ahora. Cualquier otra etiqueta o atributo también detiene el generador.
- **Comentarios** `<!-- … -->` (p. ej. las fuentes que se consultaron): se pueden dejar en el cuerpo, el generador los quita y **nunca salen en la página**.
- Tabla con la **primera celda del encabezado vacía** (`<th></th>`): la primera columna son los nombres de las filas y queda fija al deslizar la tabla en el celular.

### Lo que el generador le agrega a cada nota
- Encabezado oscuro con migas (Blog › categoría), el `h1`, la `desc` como bajada y «Equipo de Citaly · fecha · N min de lectura» (palabras ÷ 200, hacia arriba, mínimo 2; si `actualizada` ≠ `fecha`, «Actualizada el …»).
- «En esta nota» (índice con los `h2`) después de la entrada, si hay 4 o más `h2`. Los `id` de los `h2` quedan únicos (si falta, sale del texto).
- La tarjeta «¿Querés que tus clientes reserven solos?» justo antes del 3.er `h2` (con menos de 4 `h2`, antes del último).
- Preguntas frecuentes (`faq`), «Quién escribe», «Seguí leyendo» (relacionadas + `/para/<rubro>/` de `rubros`), cierre y pie.
- Datos para Google: `BlogPosting`, migas y `FAQPage` (solo con `faq`). Imagen `og.jpg?v=<hash del título>`.
- Enlaces de afuera con `target="_blank" rel="noopener"`. Los botones de registro llevan `desde=blog-<slug>`; si la visita llegó con `?desde=<anuncio>`, manda el anuncio (como en `/para/`).

### Variables (salen de `cfg.js`)
| Variable | Hoy vale |
|---|---|
| `{{prueba}}` | 7 (días de prueba gratis) |
| `{{promo}}` | ₡500 |
| `{{promo_meses}}` | el primer mes |
| `{{arranque}}` | ₡4.900 |
| `{{turbo}}` | ₡9.900 |
| `{{nitro}}` | ₡19.900 |
| `{{anual_arranque}}` | ₡49.000 |
| `{{wa}}` | 6150-6610 |
| `{{registro}}` | enlace para crear la cuenta, con el origen `blog-<slug>` (se usa como `href="{{registro}}"`) |

Una variable que no existe detiene el generador. Las variables valen en el cuerpo y en las preguntas (`faq`); en `titulo`, `h1`, `desc` y `resumen` no.

## Herramientas (`/herramientas/`)
Las arma el mismo `gen-blog.mjs` (textos dentro del archivo; el guion del navegador en `tools/blog/js/`): el índice, el **generador de mensajes de WhatsApp** (`/herramientas/mensajes-whatsapp-para-citas/`, guion `js/mensajes.js`) y la **calculadora** (`/herramientas/calculadora-citas-perdidas/`, que copia la sección `#calculadora` de `index.html` y la mueve el mismo guion; si cambia allá, el generador avisa con error). El botón «Copiar» de notas y herramientas es `js/copiar.js`. Origen de los botones de registro: `herr-inicio`, `herr-mensajes`, `herr-calculadora` (la clave completa nunca pasa de 40 caracteres: el generador lo revisa).

**Privacidad del generador de mensajes** (la página dice «Lo que escribís aquí se queda en tu aparato: no se guarda ni se manda a ningún lado»): no lleva el píxel de Meta (el píxel puede leer campos de la página: advanced matching), no tiene `<form>`, no guarda nada de lo que se escribe (ni en `localStorage`; lo único que el guion común de la página puede guardar ahí es el origen de la visita, `citaly_desde`, cuando el enlace trae `?desde=`) y el mensaje se arma con nodos de texto. La prueba lo revisa (sin píxel, sin pedidos a la red al escribir, sin nada guardado). Las demás páginas del blog y las herramientas llevan el píxel de la página de venta con `fbq('set','autoConfig',false,…)` antes del `init`, como el píxel del negocio (ver `CLAUDE.md`).

## Sitemap
`gen-blog.mjs` quita las entradas viejas de `/blog/…` y `/herramientas/…` y pone las de ahora, con `lastmod` real por hash (`tools/blog-lastmod.json`). **Ojo:** `gen-seo.mjs` borra las entradas de UNA sola carpeta con `monthly` + `0.6` (los negocios); por eso `/blog/` y `/herramientas/` van con `weekly` + `0.7`, y las notas y herramientas (dos carpetas) con `monthly` + `0.7`. `prueba_blog.py` pasa el sitemap por la expresión real de `gen-seo.mjs`. `blog` y `herramientas` están en los slugs reservados (app, reglas y `gen-seo.mjs`; `app/prueba_slugs_reservados.py`) y `404.html` manda `/blog/<lo-que-sea>` a `/blog/` (igual `/herramientas/` y `/para/`).
