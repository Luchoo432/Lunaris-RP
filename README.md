# 🌙 Lunaris Catálogo

Plataforma de catálogo/tienda premium (armas, casas, negocios, autos VIP,
motos VIP, etc.), externa e independiente de FiveM, con panel administrativo
completo, pagos reales, storage de imágenes y una API opcional para
integrarse con un servidor QBCore más adelante.

Stack: **Next.js 14 (App Router) + TypeScript + Tailwind CSS + Prisma + PostgreSQL**.

## ⚠️ Aviso honesto antes de empezar

Este proyecto fue escrito archivo por archivo en un entorno sin acceso a
red, así que **no se pudo ejecutar `npm install`, `prisma generate`,
`next build`, `tsc` ni `eslint` para verificarlo de forma automática**. El
código fue revisado a mano (nombres de campos contra el schema, imports,
llaves balanceadas, referencias entre archivos), pero la única verificación
real es la que tú corras en tu máquina con la sección "Verificación" más
abajo. Si algo falla al hacerlo, es información valiosa — repórtalo y se
corrige puntualmente.

## Qué incluye

**Catálogo público:** landing con banner configurable, categorías
dinámicas, ficha de producto, ofertas, carrito, checkout con selección de
método de pago real.

**Cuenta de cliente:** registro/login (JWT en cookie httpOnly), perfil,
favoritos, listado y detalle de pedidos.

**Panel `/admin` (protegido por rol):**
- Dashboard con estadísticas reales desde PostgreSQL (ventas, pedidos,
  clientes, productos, top ventas, categorías populares).
- Productos: crear, **editar** (todos los campos), **eliminar** (con soft
  delete si el producto ya tiene pedidos asociados), **duplicar**,
  activar/desactivar, destacar — todo con confirmación donde corresponde.
- Categorías: CRUD completo, orden, activar/ocultar, protegidas contra
  borrado si aún tienen productos.
- Banners: CRUD completo con imagen real subida a storage.
- Cupones: CRUD completo, con validación real en el backend (porcentaje,
  monto fijo, compra mínima, uso máximo, expiración).
- Pedidos: listado con búsqueda y filtro por estado, detalle con pagos
  asociados, cambio de estado mediante una máquina de estados que impide
  saltos inseguros (ej. no se puede pasar de `PENDIENTE` a `ENTREGADO`
  sin pasar por `PAGADO`).
- Configuración: activar/desactivar cada proveedor de pago (Stripe,
  PayPal, Mercado Pago, manual) de forma independiente a si tiene
  credenciales configuradas.

**Pagos reales (no simulados):** Stripe, PayPal y Mercado Pago crean un
checkout real contra la API de cada proveedor. El pedido **solo** pasa a
`PAGADO` cuando llega y se **verifica la firma** del webhook
correspondiente — nunca porque el cliente volvió a la página de éxito.
Cada intento de pago queda registrado en la tabla `Pago`, con idempotencia
(un webhook reenviado no vuelve a procesar un pago ya confirmado).

**Storage de imágenes:** interfaz `StorageProvider` con una implementación
real de Cloudinary (subida, eliminación, validación de tipo/tamaño). Para
agregar S3/R2, se implementa la misma interfaz en un archivo nuevo — el
resto del proyecto no cambia.

**Discord:** eventos reales (`ORDER_CREATED`, `PAYMENT_CONFIRMED`,
`ORDER_DELIVERED`, `PRODUCT_CREATED/UPDATED/DELETED`, `COUPON_CREATED`,
`USER_CREATED`, `ADMIN_ACTION`), enviados solo si hay webhook configurado
en el `.env` — nunca expuestos al frontend.

**Auditoría:** toda acción administrativa relevante (crear/editar/eliminar
producto, categoría, cupón, banner; cambiar estado de un pedido; cambiar
configuración) queda en `RegistroHistorial` con usuario, acción, entidad y
detalle del cambio.

**Seguridad:** el precio de un pedido se calcula siempre en el servidor a
partir de `Producto` en la base de datos — el frontend nunca envía ni
decide un precio. Los endpoints de administración verifican rol en cada
request. Los webhooks de pago verifican firma (Stripe: HMAC vía SDK
oficial; PayPal: llamada a `verify-webhook-signature`; Mercado Pago:
HMAC-SHA256 manual con `x-signature`) antes de mover cualquier estado.

## Instalación

```bash
npm install
cp .env.example .env      # completa las variables que vayas a usar
npx prisma migrate dev --name init
npm run prisma:seed       # categorías, un producto de ejemplo, config inicial y un admin
npm run dev
```

Usuario admin de prueba tras el seed: `admin@lunaris.local` / `admin123`
(cámbialo antes de producción — es solo para poder entrar a `/admin` la
primera vez).

## Variables de entorno

Todas están documentadas con comentarios en `.env.example`. Resumen:

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | Conexión PostgreSQL (Prisma) |
| `JWT_SECRET` | Firma de la cookie de sesión |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe Checkout + webhook |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`, `PAYPAL_ENV` | PayPal Orders API + webhook |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `MERCADOPAGO_WEBHOOK_URL` | Mercado Pago Preferences + webhook |
| `STORAGE_PROVIDER`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Subida de imágenes |
| `DISCORD_WEBHOOK_ORDERS`, `DISCORD_WEBHOOK_ADMIN` | Notificaciones |
| `FIVEM_API_URL`, `FIVEM_API_KEY` | Integración opcional con QBCore |

Un proveedor de pago solo queda operativo si tiene **credenciales
completas en el `.env` Y** está **activado desde `/admin/configuracion`**.
Si falta cualquiera de las dos cosas, el checkout lo muestra deshabilitado
con el motivo exacto — nunca se oculta en silencio ni finge estar disponible.

## Configurar cada proveedor de pago

**Stripe:** Dashboard → Developers → API keys (`STRIPE_SECRET_KEY`) →
Webhooks → añadir endpoint `https://tudominio.com/api/webhooks/stripe`,
evento `checkout.session.completed` → copiar el signing secret
(`STRIPE_WEBHOOK_SECRET`).

**PayPal:** Developer Dashboard → Apps & Credentials → crear app
(`PAYPAL_CLIENT_ID`/`PAYPAL_CLIENT_SECRET`) → Webhooks → añadir
`https://tudominio.com/api/webhooks/paypal` con eventos
`PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.DENIED`,
`CHECKOUT.ORDER.VOIDED` → copiar el Webhook ID (`PAYPAL_WEBHOOK_ID`).
`PAYPAL_ENV=sandbox` para pruebas, `live` para producción. No hace falta
suscribirse a `CHECKOUT.ORDER.APPROVED`: ese evento solo indica que el
usuario aprobó, no que se cobró — la app captura el pago server-side en
`/checkout/retorno/paypal` → `POST /api/pagos/paypal/capturar` en cuanto el
usuario vuelve, y el webhook de captura queda como confirmación de respaldo.

**Mercado Pago:** Panel de desarrolladores → Tus integraciones → credenciales
(`MERCADOPAGO_ACCESS_TOKEN`) → Notificaciones webhook → registrar
`https://tudominio.com/api/webhooks/mercadopago`, copiar la clave secreta
(`MERCADOPAGO_WEBHOOK_SECRET`) y guardar la misma URL en
`MERCADOPAGO_WEBHOOK_URL`.

**Manual:** no requiere credenciales. El pedido queda `PENDIENTE` hasta que
un administrador lo confirma desde `/admin/pedidos/[id]`.

## Storage de imágenes

Por defecto usa Cloudinary vía su API HTTP directa (sin SDK pesado).
Cuenta gratuita en cloudinary.com → Dashboard te da `Cloud name`, `API Key`
y `API Secret`. Para usar S3, R2 u otro compatible: crear
`src/lib/storage/<proveedor>.ts` implementando la interfaz
`StorageProvider` de `src/lib/storage/types.ts`, y devolverlo desde
`src/lib/storage/index.ts` según `STORAGE_PROVIDER`.

## Revisión de producción (correcciones aplicadas)

Este proyecto pasó por una revisión final antes del ZIP. Cambios relevantes
para quien vaya a desplegarlo:

- **Pagos:** captura server-side real de PayPal (no solo aprobación),
  localización robusta del pedido en el webhook de Mercado Pago
  (`external_reference`, no `preference.id`), y `payment_intent.payment_failed`
  eliminado de Stripe (su id no correspondía al `Pago` guardado). Antes de
  marcar un pedido `PAGADO`, siempre se verifica que el importe y la moneda
  informados por el proveedor coincidan con `Pago.monto`/`Pago.moneda`; si no
  coinciden, se registra un incidente en `RegistroHistorial` (acción
  `PAYMENT_AMOUNT_MISMATCH`) y el pedido NO se acredita.
- **Idempotencia:** todas las transiciones de estado de pago son
  actualizaciones condicionales (`updateMany` con guarda de estado), así que
  webhooks duplicados/concurrentes nunca duplican una confirmación, una
  notificación de Discord ni una entrega.
- **Concurrencia:** el número de pedido usa un contador atómico
  (`ContadorPedido`) en vez de `count() + 1`, el stock se descuenta con un
  `UPDATE` condicional (`stock >= cantidad`) dentro de la misma transacción
  que crea el pedido, y el uso de cupones se incrementa con la misma técnica
  contra `usoMaximo`.
- **Esquema:** se agregó el modelo `ContadorPedido` y `RegistroHistorial.usuarioId`
  pasó a ser opcional (para poder registrar incidentes generados por el
  sistema, sin un usuario humano detrás). **Hace falta correr
  `npx prisma migrate dev` de nuevo** para aplicar estos cambios a tu base de
  datos.
- **JWT_SECRET:** ya no tiene valor por defecto en producción — la app falla
  al iniciar si `NODE_ENV=production` y falta la variable.
- **Pago manual:** solo puede confirmarse por esta vía si el pedido tiene un
  `Pago` con `proveedor=MANUAL` pendiente (nunca sobre pagos de Stripe/PayPal/
  Mercado Pago); el registro de auditoría incluye monto, moneda, proveedor y
  quién confirmó.

## Verificación (ejecútala tú — aquí no hay red para hacerlo)

```bash
npm install
npx prisma generate
npx prisma validate
npx tsc --noEmit
npm run lint
npm run build
```

Corrige lo que marquen, en ese orden — un error de tipos suele arrastrar
falsos positivos de lint más abajo. Con la base de datos ya migrada
(`npx prisma migrate dev`), revisa manualmente: `/` (landing), una
categoría, un producto, agregar al carrito, checkout con el método
"manual" (no requiere credenciales), `/admin` con el usuario del seed,
crear/editar/duplicar/eliminar un producto, y que el sitio se vea bien en
una ventana angosta (responsive).

## Checklist para que la web sea accesible desde CUALQUIER país

Por defecto, este proyecto **no bloquea a nadie por ubicación**
(`src/middleware.ts` lo deja explícito). Antes de lanzar, revisa:

1. **Cloudflare (si lo usas):** Security → WAF → confirma que no haya
   reglas de "Block" por `ip.geoip.country`.
2. **Hosting/VPS:** usa Vercel, Cloudflare Pages o un CDN delante de tu
   VPS para servir rápido en todas partes, no solo en tu región.
3. **Pasarela de pago:** Stripe y PayPal no operan en todos los países;
   Mercado Pago es solo LATAM. El checkout ya soporta varios en paralelo.
4. **Rate limiting/WAF:** revisa que ninguna regla "anti-bot" agresiva
   esté bloqueando países enteros con tráfico legítimo bajo.

## Estructura

```
src/app/                    páginas públicas + cuenta + panel admin (App Router)
src/app/api/                productos, categorías, carrito, pedidos, pagos,
                             webhooks, cupones, banners, storage, configuración, auth
src/lib/payments/           interfaz PaymentProvider + Stripe/PayPal/Mercado Pago/manual
src/lib/storage/            interfaz StorageProvider + Cloudinary
src/lib/auditoria.ts        audit log de acciones administrativas
src/lib/discord.ts          eventos → webhooks de Discord
src/lib/pagos-comunes.ts    lógica compartida de confirmación de pago (idempotente)
src/components/             Header, Footer, ProductCard
src/components/admin/       SubidaImagen (usado por productos/categorías/banners)
prisma/schema.prisma        modelo de datos completo
prisma/seed.ts               datos de ejemplo + configuración inicial
```

## Despliegue sugerido

- **Frontend + backend:** Vercel.
- **Base de datos:** Neon, Supabase o Railway (PostgreSQL administrado).
- **Imágenes:** Cloudinary (ya integrado).

## Conexión opcional con FiveM/QBCore

El punto de integración está marcado en `src/lib/pagos-comunes.ts`: justo
después de que un pago queda `CONFIRMADO` de verdad (nunca antes), ahí se
llamaría a `FIVEM_API_URL` para automatizar la entrega dentro del
servidor. La web funciona 100% aunque FiveM esté apagado.

## Lo que queda fuera del alcance de este scaffold

- Tests automatizados.
- Roles/permisos granulares por sección específica del admin (hoy es por
  rol general: OWNER/ADMIN/STAFF/EDITOR/SOPORTE tienen acceso a todo el
  admin salvo Configuración, que es solo OWNER/ADMIN).
- Reordenamiento de banners/categorías por arrastrar-y-soltar (hoy es por
  campo numérico "orden" editable).
