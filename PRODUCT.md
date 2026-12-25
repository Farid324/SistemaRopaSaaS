# ClickModa

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Quien vende en el mostrador** (rol Empleado): tiene a un cliente delante y una prenda en la mano. Necesita encontrarla o escanearla, cobrar y seguir. PC de tienda con mouse y teclado, a veces lector USB, a veces el celular.
- **Quien administra una sucursal** (rol Administrador): carga prendas nuevas, corrige precios y rebajas, controla a su personal.
- **Quien es dueño** (Dueño principal o Co-dueño): mira cuánto se vendió hoy y en cada sucursal, saca reportes, crea sucursales y personal, exporta e importa su inventario.
- **Quien administra la plataforma** (Super Admin): registra los pagos que le llegan, cambia el precio, la rebaja y lo que trae cada plan, regala días, suspende o da de baja tiendas, y mantiene el QR y el WhatsApp de cobro.
- **Quien compra o quiere abrir su tienda** (público): entra a la portada, mira prendas publicadas y crea su cuenta de cliente. Desde esa misma cuenta crea su negocio cuando quiere.

## Product Purpose

Un solo sistema web para tiendas de ropa: inventario, venta en mostrador, personal y sucursales. Funciona bien cuando cobrar una prenda toma segundos y cuando el dueño sabe, sin llamar a nadie, qué se vendió y dónde.

## Positioning

Cada prenda es única. No se manejan cantidades por modelo: cada pieza tiene su propio código, foto, precio, rebaja y estado (nueva, seminueva o usada), y ese código la acompaña desde que entra a la tienda hasta la venta, sin importar la sucursal.

## Operating Context

- Mercado boliviano: moneda en bolivianos (Bs), cobro en efectivo, QR bancario y tarjeta, muchas veces combinados en una misma venta.
- El documento de identidad es el CI; la contraseña inicial de cada trabajador es su CI y se cambia al primer ingreso.
- Las prendas llevan etiqueta con código de barras, QR o un código escrito a mano.
- Se imprime o descarga: reporte de ventas, inventario, comprobante de venta.

## Capabilities and Constraints

- Varias empresas en la misma plataforma; los datos de una nunca se ven en otra.
- Roles: Super Admin, Dueño principal, Co-dueño, Administrador, Empleado, Cliente.
- Primero la cuenta, después el negocio: todos entran como cliente, y “Crear mi negocio” convierte esa cuenta en la del dueño, sin pagar nada y sin esperar aprobación.
- Días gratis: 30 al crear la tienda, con todo lo del plan que elija. Una sola vez por persona y por WhatsApp. No hay plan gratis para siempre.
- Planes: Crecimiento (Bs 100 al mes, 3 sucursales, 10 empleados, 3.000 prendas por vender) y Corporativo (Bs 250 al mes, sin límite de sucursales ni empleados, 15.000 prendas por vender). Los dos con tienda en la web. Son los valores de inicio: el Super Admin cambia precios, rebajas, límites y días gratis desde el sistema.
- El límite de prendas cuenta las que están por vender; las vendidas no ocupan lugar.
- Cobro manual: la tienda paga por QR, manda el comprobante por WhatsApp y el Super Admin registra el pago. No hay cobros automáticos ni con tarjeta.
- Si no paga, la tienda queda en pausa: puede entrar, mirar, descargar y pagar, pero no vender ni agregar. Nada se borra. Quien ya pagó alguna vez tiene 5 días de espera antes de la pausa.
- No emite facturas del SIAT: el comprobante lo dice. No hay carrito de compra online ni envíos: eso no existe y no se promete.
- Paquetes: `backend/` (Express + Prisma + PostgreSQL) y `web_tienda/` (Next.js 16). La app móvil fue reemplazada por el panel web.

## Brand Commitments

- Nombre: ClickModa.
- Idioma: español de Bolivia, trato de tú, frases cortas.
- El dueño del proyecto pidió expresamente que se vea bello y con estilo propio, y que no parezca hecho por una IA. Eligió fondo negro y fondo blanco crema, y quiere conservar la cinta y los tickets con su movimiento.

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
