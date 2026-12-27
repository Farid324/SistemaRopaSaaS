# Wearti

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

La mayoría son mujeres, y también lo usan hombres: ni los colores ni las palabras dan por hecho quién está leyendo.

- **Quien vende en el mostrador** (cargo Empleada/o): tiene a un cliente delante y una prenda en la mano. Necesita encontrarla o escanearla, cobrar y seguir. Muchas veces le piden rebaja en ese momento, y del dinero de la caja sale también su almuerzo. PC de tienda con mouse y teclado, a veces lector USB, a veces el celular.
- **Quien administra una sucursal** (cargo Administrador/a): carga prendas nuevas, corrige precios y rebajas, controla a su personal.
- **Quien tiene la tienda** (Dueña/o principal o Co-dueña/o): mira cuánto se vendió hoy y en cada sucursal, saca reportes, crea sucursales y personal, mueve a alguien de una sucursal a otra, exporta e importa su inventario.
- **Quien administra la plataforma** (Super Admin): ve quiénes se registran, como cliente o con un negocio, activa las tiendas que pagan, abre tiendas gratis para otras personas, cambia el precio, la rebaja y lo que trae cada plan, regala días, suspende o da de baja tiendas, elimina cuentas, y mantiene el QR y el WhatsApp de cobro.
- **Quien compra o quiere abrir su tienda** (público): mira las prendas de todas las tiendas o la página de una sola, busca por talla, color, precio o ciudad y escribe por WhatsApp, con o sin cuenta. Desde su cuenta de cliente crea su negocio cuando quiere.

## Product Purpose

Un solo sistema web para tiendas de ropa: inventario, venta en mostrador, personal y sucursales. Funciona bien cuando cobrar una prenda toma segundos y cuando quien tiene la tienda sabe, sin llamar a nadie, qué se vendió y dónde.

## Positioning

Cada prenda es única. No se manejan cantidades por modelo: cada pieza tiene su propio código, foto, precio, rebaja y estado (nueva, seminueva o usada), y ese código la acompaña desde que entra a la tienda hasta la venta, sin importar la sucursal.

## Operating Context

- Mercado boliviano: moneda en bolivianos (Bs), cobro en efectivo, QR bancario y tarjeta, muchas veces combinados en una misma venta.
- La mayoría son comerciantes que no facturan. El sistema les sirve igual a los que sí, pero la factura la hacen por su cuenta.
- El precio se conversa: a la prenda con una mancha o algo roto se le bajan 20 o 40 Bs en el mostrador, y quien lleva varias pide que le rebajen en cada una.
- En la mañana se deja dinero para dar vuelto, Bs 100 por ejemplo. De ahí sale también el almuerzo, un refresco o los pasajes.
- El personal rota: alguien trabaja dos días en una sucursal y después lo mandan a otra.
- El documento de identidad es el CI; la contraseña inicial de cada trabajador es su CI y se cambia al primer ingreso.
- Las prendas llevan etiqueta con código de barras, QR o un código escrito a mano.
- Se imprime o descarga: reporte de ventas, inventario, comprobante de venta.

## Capabilities and Constraints

- Varias empresas en la misma plataforma; los datos de una nunca se ven en otra.
- Cargos: Super Admin, Dueña/o principal, Co-dueña/o, Administrador/a, Empleada/o, Cliente.
- Primero la cuenta, después el negocio: todos entran como cliente, y “Crear mi negocio” convierte esa cuenta en la principal de la tienda, sin pagar nada y sin esperar aprobación.
- El mismo correo puede tener una cuenta de trabajo y una de cliente: quien vende en una tienda también compra en otras.
- Eliminar una cuenta se lleva todo lo suyo: la de quien abrió una tienda, también la tienda. Lo que alguien del personal vendió y gastó es de la tienda donde trabajó, y se queda con su nombre. Los pagos a la plataforma no se borran.
- Rebaja al vender: a una prenda o a todas, con el motivo opcional. No cambia el precio de la etiqueta; la venta guarda cuánto se bajó y por qué.
- Caja por sucursal y por día: cambio, más ventas en efectivo, menos gastos. Dice cuánto tiene que haber; no pide contar el dinero ni cierra la caja, y no es contabilidad.
- Cambiar a alguien de sucursal no toca sus ventas: cada una queda con quien la hizo y donde se hizo. Esa persona las ve juntas y separadas, quien administra ve las de su sucursal, y los dueños, todas.
- Días gratis: 30 al crear la tienda, con todo lo del plan que elija. Una sola vez por persona y por WhatsApp. No hay plan gratis para siempre.
- Planes: Crecimiento (Bs 100 al mes, 3 sucursales, 10 empleados, 3.000 prendas por vender) y Corporativo (Bs 250 al mes, sin límite de sucursales ni empleados, 15.000 prendas por vender). Los dos con tienda en la web. Son los valores de inicio: el Super Admin cambia precios, rebajas, límites y días gratis desde el sistema.
- Cada tienda tiene su página pública, con dirección propia (`/tiendas/nombre-de-la-tienda`). Sus prendas salen también en el catálogo de todas. El color, para quién es cada prenda y la ciudad son opcionales y sirven para encontrarla.
- El límite de prendas cuenta las que están por vender; las vendidas no ocupan lugar.
- Cobro manual: la tienda paga por QR, manda el comprobante por WhatsApp, queda “En revisión” y el Super Admin la activa cuando ve el dinero. No hay cobros automáticos ni con tarjeta.
- Si no paga, la tienda queda en pausa: puede entrar, mirar, descargar y pagar, pero no vender ni agregar. Nada se borra. Quien ya pagó alguna vez tiene 5 días de espera antes de la pausa.
- No emite facturas del SIAT: el comprobante lo dice. No hay carrito de compra online ni envíos: eso no existe y no se promete.
- Paquetes: `backend/` (Express + Prisma + PostgreSQL) y `web_tienda/` (Next.js 16). La app móvil fue reemplazada por el panel web.

## Brand Commitments

- Nombre: Wearti, con una sola mayúscula. Dominio: wearti.com. Hasta diciembre de 2026 se llamó ClickModa.
- Logo: una polera dibujada con las líneas de una huella, con una línea lila. Lo dio el dueño del proyecto y no se cambia. Se une a la cinta métrica: esa línea lila es la cinta. Cada tienda y cada prenda tiene su propia huella; las personas, no.
- Idioma: español de Bolivia, trato de tú, frases cortas.
- El dueño del proyecto pidió expresamente que se vea bello y con estilo propio, y que no parezca hecho por una IA. Eligió fondo negro y fondo blanco crema, y quiere conservar la cinta y los tickets con su movimiento, y las etiquetas en blanco.
- Colores universales, un poco más para mujer pero sin caer en el rosado: lila y mantequilla sobre negro y crema.

## Evidence on Hand

- Funcionalidad real del sistema (se puede mostrar en pantalla con datos de ejemplo).
- No hay testimonios, cifras de clientes, logotipos de empresas ni fotos propias de tiendas. No se inventan.

## Product Principles

1. La venta manda: nada en pantalla puede estorbar el camino prenda, cobro, comprobante.
2. Se dice lo que pasa, en palabras de tienda, no de sistema. Con el dinero, más todavía: cuánto cuesta, hasta cuándo alcanza y qué pasa si no se paga.
3. Cada rol ve lo que le toca y nada más.
4. Lo que se borra se confirma y se explica qué se pierde.
5. Los números que se muestran salen de la base de datos; si no hay datos, se dice qué hacer.

## Accessibility & Inclusion

- Contraste mínimo AA, foco visible, uso completo con teclado (y con lector USB, que es un teclado).
- Tema claro y oscuro.
- Uso correcto en pantallas de celular aunque el diseño principal sea de PC.
