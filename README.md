# Citaly

Sistema de citas para negocios de carros (lavacars, detailing, pulido, polarizado) y otros rubros. Cada negocio se registra solo desde la página ("Prueba gratis" → citalyapp.com/app/?nuevo=1) con 7 días gratis (7 más si pone sus servicios y comparte su link). Planes: Arranque ₡4.900/mes (promo ₡500 el primer mes), Turbo ₡9.900/mes y Nitro ₡19.900/mes, o al año con 2 meses gratis (₡49.000, ₡99.000 y ₡199.000). Con tarjeta: US$11, US$22 y US$45 al mes (US$110, US$220 y US$450 al año). Los precios salen de `cfg.js`. Paga con SINPE o con tarjeta (links en cfg.js). El admin también puede crear negocios desde /admin y registra las mensualidades.

- `index.html`: página de venta (citalyapp.com)
- `app/`: app de cada negocio (citalyapp.com/app)
- `w/`: página web de cada negocio (citalyapp.com/nombre-del-negocio, vía `404.html`)
- `r/`: página de reservas (citalyapp.com/nombre-del-negocio/reservar)
- `demo/`: logo y fotos de la demo de GlassStudioCR
- `admin/`: panel del admin: crear y editar negocios, quién entra (correos), web, fotos y cobros
- `cfg.js`: mensualidad (fundadores y normal), días de prueba, tipos de negocio con servicios de ejemplo, SINPE, WhatsApp y datos de Firebase
- `firestore.rules`: reglas de seguridad (pegarlas en Firebase → Firestore → Reglas). Permiten que una persona con correo confirmado cree SU negocio con prueba de máximo 31 días.
