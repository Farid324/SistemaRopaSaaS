# Wearti

Sistema web para tiendas de ropa: inventario con código de barras, venta en mostrador, caja del día, personal, sucursales y reportes. Cada tienda tiene además su propia página pública, y hay un catálogo con las prendas de todas. Varias tiendas usan la misma instalación y ninguna ve los datos de otra.

Funciona en el navegador, en la computadora y en el celular. No hay app que instalar.

## Encenderlo

Necesitas [Node.js](https://nodejs.org) 20.9 o más nuevo. En la carpeta del proyecto:

```bash
npm run dev
```

La primera vez instala lo que falta, crea `backend/.env`, enciende una base de datos local (no hay que instalar PostgreSQL), crea las tablas y carga tiendas de ejemplo. Al terminar muestra las direcciones:

- En la computadora: http://localhost:3000
- En el celular, con el mismo wifi: la dirección que aparece en la terminal

`Ctrl+C` apaga todo.

| Cuenta de ejemplo | Contraseña | Qué es |
| --- | --- | --- |
| `duena@demo.test` | `demo1234` | Dueña: ve y hace todo en su tienda |
| `admin@demo.test` | `demo1234` | Administradora de una sucursal |
| `empleado@demo.test` | `demo1234` | Vende y ve solo sus ventas |
| `ivan@demo.test` | `demo1234` | Vende, y este mes pasó por dos sucursales |
| `noemi@demo.test` | `demo1234` | Trabaja en una tienda y también es cliente: al entrar elige a cuál |
| `cliente@demo.test` | `demo1234` | Cliente de la web: desde aquí se crea un negocio |
| `gratis@demo.test` | `demo1234` | Dueña de una tienda en sus días gratis |
| `vencida@demo.test` | `demo1234` | Dueña de una tienda que se atrasó con el pago |
| `pausa@demo.test` | `demo1234` | Dueña de una tienda en pausa por no pagar |
| `activar@demo.test` | `demo1234` | Dueña de una tienda que avisó que pagó y espera que la activen |
| `admin@sistema.com` | `admin123` | Super administrador: maneja todas las tiendas |

En esas tiendas los días corren de verdad: si pasa una semana, la de días gratis también estará en pausa. Desde el super administrador se le regalan más.

Para empezar de cero, apaga el proyecto, borra la carpeta `backend/.datos` y enciéndelo otra vez. Con `npm run dev -- --vacia` arranca sin las tiendas de ejemplo.

## Cómo funciona

1. Alguien crea su cuenta en `/registro` y la confirma con un código que llega a su correo. Es una cuenta de cliente: con ella mira prendas y maneja sus datos.
2. Cuando quiere vender, toca “Crear mi negocio”, pone el nombre, su WhatsApp y, si quiere, su ciudad, elige qué plan probar y queda dentro de su panel. No paga nada ni espera a que alguien lo apruebe.
3. Quien creó la tienda agrega sucursales y personal. La contraseña inicial de cada trabajador es su carnet y el sistema le pide cambiarla al entrar.
4. Cada prenda es única y tiene su propio código. Se agrega a mano, se importa desde Excel, CSV o XML, y se le puede imprimir una etiqueta.
5. En Vender se lee el código con un lector USB, con la cámara o escribiéndolo, se cobra (efectivo, QR, tarjeta o combinado) y sale el comprobante. Si una prenda tiene una falla o el cliente regatea, ahí mismo se le baja el precio, a una o a todas. El motivo es opcional.
6. En Caja se ve cuánto efectivo tiene que haber y se anota lo que se gastó.
7. Con un plan que incluya tienda web, las prendas marcadas salen en internet. No hay carrito ni envíos: el cliente escribe a la tienda por WhatsApp.

## Lo que ve quien compra

No hace falta tener cuenta.

| Dirección | Qué muestra |
| --- | --- |
| `/prendas` | Las prendas publicadas de todas las tiendas |
| `/tiendas` | Las tiendas que tienen algo publicado, por nombre o por ciudad |
| `/tiendas/boutique-alameda` | La página de una sola tienda: sus prendas, sus sucursales y su WhatsApp. La dirección sale del nombre y no cambia |
| `/prendas/…` | Una prenda, con el botón para escribir a su tienda |

Se busca escribiendo (“blusa roja M”, una marca, un código o el nombre de una tienda) y se filtra por para quién es, tipo, talla, color, marca, condición, precio desde y hasta, ciudad, tienda y rebajas. Los filtros quedan en la dirección, así que una búsqueda se puede compartir.

El color, para quién es y la ciudad los anota la tienda en su panel. Son opcionales, pero sin ellos la prenda no aparece al filtrar por ese dato. En **Panel, Sucursales** está el enlace de la página para copiarlo o compartirlo.

## Cargos y cuentas

| Cargo | Alcance |
| --- | --- |
| Super administrador | Tiendas, pagos, planes y precios, quiénes se registran, WhatsApp y QR de cobro de la plataforma |
| Dueña/o principal | Todo lo de su tienda |
| Co-dueña/o | Lo mismo, menos tocar a otros dueños |
| Administrador/a | Inventario, ventas, caja y empleados de su sucursal |
| Empleada/o | Vende, ve sus ventas y la caja de hoy, y anota gastos. Agrega o edita prendas solo si le dan permiso |
| Cliente | Su cuenta en la web, y crear su negocio |

Una persona puede trabajar en una tienda y ser cliente con el mismo correo. Son dos cuentas: si las dos tienen la misma contraseña, al entrar elige a cuál.

En **Super Admin** se ve quiénes se registran: cuántos negocios y cuántos clientes hoy, esta semana y este mes, y la lista completa en **Personas**, con el día y la hora.

En la ficha de cada persona está **Eliminar cuenta**. No se puede deshacer:

- **Cliente**: se borra entera.
- **Quien abrió una tienda**: se borra con su tienda y todo lo que tiene: prendas, ventas, caja, fotos y las cuentas de su equipo. Pide escribir el nombre de la tienda. Para borrar solo la tienda y dejarle la cuenta, es **Tiendas, Dar de baja la tienda**.
- **Personal de una tienda**: se borran su acceso y sus datos. Lo que vendió y gastó es de la tienda y se queda ahí, con su nombre.

Los pagos que te hizo una tienda no se borran nunca. Con el mismo correo se puede crear otra cuenta, que empieza de cero y con sus días gratis.

## La caja del día

Muchas tiendas dejan dinero para dar vuelto, y de ahí sale también el almuerzo. En **Panel, Caja**:

- **Cambio del día**: cuánto se deja en cada sucursal. Se pone una vez y vale todos los días, o solo por hoy. Lo ponen los dueños y quien administra.
- **Anotar gasto**: cuánto y en qué. Lo hace cualquiera del equipo, también desde Vender. El número de factura o recibo es opcional.
- **Tiene que haber**: el cambio, más lo vendido en efectivo, menos los gastos. Lo cobrado por QR o tarjeta no pasa por la caja.

Quien vende ve solo la caja de hoy. Los dueños y quien administra ven cualquier día y el resumen del mes, y descargan los gastos en CSV.

A una tienda que factura le sirve igual: es su caja chica, y el archivo lleva el número de factura de cada gasto para su contador. El sistema no emite facturas ni reemplaza la contabilidad.

## Cuando alguien pasa a otra sucursal

En **Panel, Personal**, los dueños abren la ficha de esa persona y tocan **Cambiar de sucursal**. No empieza de cero, porque cada venta guarda quién la hizo y en qué sucursal:

- Quien se movió ve todo lo suyo, junto y separado por sucursal, en Ventas y en Mi perfil.
- Quien administra ve lo que se vendió en su sucursal, también lo de personas que ya no están ahí.
- Los dueños ven todo, y en la ficha, cuándo se movió y quién lo cambió.

## Planes y cobro

Una tienda nueva empieza con **30 días gratis**, con todo lo que trae el plan que eligió. Son una sola vez por persona y por número de WhatsApp. Después:

| Situación | Qué puede hacer la tienda |
| --- | --- |
| Días gratis o pagada | Todo |
| Venció y ya pagó alguna vez | Todo, durante 5 días de espera |
| En pausa | Entrar, mirar, descargar y pagar. No vende, no agrega, y sus prendas salen de la web. Nada se borra |
| Gratis siempre | Todo, sin vencer ni pagar. La das tú |

El cobro es a mano y el dinero va directo a tu banco:

1. En **Suscripción**, la tienda elige plan y tiempo, paga con tu QR y toca **Enviar comprobante**. Se abre tu WhatsApp con el mensaje escrito, y el pago queda anotado “En revisión”. Avisar no activa nada.
2. La tienda te aparece en **Super Admin, Resumen, Por activar**, con el plan, el tiempo y el monto. Buscas el comprobante, ves que el dinero esté en tu cuenta y tocas **Activar**. Le llega un recibo y su fecha se corre sola. Pagar antes no le hace perder días: quien paga un mes el primer día usa sus 30 días gratis y después el mes que pagó.
3. Si el dinero no está, abres la tienda y tocas **No llegó**: se le avisa para que lo revise y vuelva a enviarlo.
4. Si te equivocaste, el último pago se anula y todo vuelve a como estaba.

Para que funcione, pon tu QR y tu WhatsApp en **Super Admin, Planes**.

### Quién está por vencer

- **A la tienda** le llega un correo desde tres días antes, y lo ve en su panel.
- **A ti** te aparece en **Super Admin, Resumen, Por vencer y vencidas**: 5 días antes de que terminen sus días gratis, o 7 días antes de que venza su plan. **Escribir** abre WhatsApp con el mensaje listo. El número junto a **Tiendas**, en el menú, dice cuántas son.

### Dar una tienda gratis

- **A alguien que todavía no tiene tienda:** en Resumen o en Tiendas, **Dar una tienda gratis**. Escribes su correo, el nombre de la tienda, su WhatsApp, el plan y por cuánto tiempo. Si no tenía cuenta, se crea con una contraseña inicial y te queda un mensaje listo para mandarle. También se puede desde la ficha de un cliente, en Personas.
- **A una tienda que ya existe:** abres la tienda y tocas **Dar gratis**. Puede ser para siempre o hasta un día, y se le quita cuando quieras.

### Cambiar precios y planes

En **Super Admin, Planes** cambias, sin tocar código:

- el precio por mes, por 3 meses y por año;
- una rebaja en porcentaje, con fecha de fin si quieres;
- lo que incluye cada plan: prendas por vender, sucursales, empleados y página propia en la web;
- “Lo nuevo”: una línea que resalta en su etiqueta;
- los días gratis, los días de espera, tu WhatsApp y tu QR.

Si agrandas un plan, lo reciben también las tiendas que ya lo tienen.

## Qué hay en cada carpeta

| Carpeta | Contenido |
| --- | --- |
| `web_tienda/` | La web: portada, catálogo, páginas de las tiendas, acceso, panel y Super Admin. Next.js 16, React 19, Tailwind 4 |
| `backend/` | La API y la base de datos. Express 5, Prisma 6, PostgreSQL |
| `iniciar.mjs` | Lo que ejecuta `npm run dev` |
| `PRODUCT.md` | Para quién es el sistema y qué promete |
| `DESIGN.md` | Colores, letra, piezas y animaciones, y las reglas para no salirse de ellas |

El navegador solo habla con la web, y la web reenvía `/api` a la API. Por eso la sesión es una cookie que JavaScript no puede leer y no hay direcciones escritas en el código.

## Comandos

En la raíz:

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Enciende todo |
| `npm test` | Pruebas de la API, con una base temporal que se borra al terminar |
| `npm run revisar` | Revisa tipos y estilo de código |
| `npm run build` | Compila la API y la web. Apaga antes `npm run dev` |
| `npm run demo` | Carga las tiendas de ejemplo en la base local. Solo agrega lo que falte |

En `backend/`: `npm run db:push` crea o actualiza las tablas y `npm run db:studio` abre la base en el navegador.

## Configuración

Todo está en `backend/.env`; `backend/.env.example` explica cada línea.

| Variable | Para qué |
| --- | --- |
| `DATABASE_URL`, `DIRECT_URL` | La base de datos. Por defecto, la local |
| `JWT_SECRET` | Firma las sesiones. Se crea sola la primera vez; no la compartas |
| `WEB_URL` | Dirección pública de la web, para los enlaces de los correos. Publicada, `https://wearti.com` |
| `SMTP_USER`, `SMTP_PASS` | Correo de Gmail y su contraseña de aplicación. Sin esto, los códigos salen en la terminal en vez de enviarse |
| `GOOGLE_CLIENT_ID` | Botón de Google. Vacío lo oculta. En Google Cloud hay que anotar la dirección de tu web |
| `SUPERADMIN_CORREO`, `SUPERADMIN_PASSWORD` | Cuenta del super administrador. Se usan una sola vez, al crearla |

**Si ya tenías una base con datos**, pon sus direcciones en `backend/.env`, haz una copia de seguridad y ejecuta `npm run db:push` en `backend/`. Agrega lo que falta sin borrar prendas, ventas ni personas, y las contraseñas anteriores siguen sirviendo. Las tiendas que ya existían empiezan con 30 días gratis: ninguna se corta de golpe. También se les crea la dirección de su página. Las fotos tomadas con la app vieja hay que volver a subirlas: se guardaba su ruta dentro del celular, no la foto. Si Prisma avisa que algo se perdería, no aceptes hasta entender qué es.

## Probar sin dominio ni https

En tu computadora la web abre en `http://localhost:3000`. Los navegadores tratan `localhost` como seguro aunque no tenga `https`: ahí funcionan la sesión, la cámara y Google.

- **Google**: el `GOOGLE_CLIENT_ID` de ejemplo ya acepta `http://localhost:3000`. Solo desde esa dirección: con otro puerto, Google responde “Acceso bloqueado”.
- **Correos**: sin `SMTP_USER`, el código para confirmar una cuenta sale en la terminal donde corre `npm run dev`. A las cuentas de ejemplo (`@demo.test` y `admin@sistema.com`) nunca se les escribe de verdad: lo suyo sale siempre en la terminal. Después de cambiar `backend/.env`, reinicia `npm run dev`.
- **Desde el celular**: con la dirección del wifi (`http://192.168…`) Wearti abre, pero sin Google ni cámara en vivo. Eso se prueba en el celular cuando la web ya está publicada con `https`.

## Publicarlo en internet

El dominio es **wearti.com** y apunta a la web; la API no necesita dominio propio. Hacen falta una base PostgreSQL y dos servicios de Node, en cualquier proveedor que los ofrezca.

| | API (`backend/`) | Web (`web_tienda/`) |
| --- | --- | --- |
| Compilar | `npm ci --include=dev && npm run build` | `npm ci --include=dev && npm run build` |
| Encender | `npm start` | `npm start` |
| Variables | Las de la tabla anterior y `NODE_ENV=production` | `BACKEND_URL` con la dirección de la API |

- `BACKEND_URL` tiene que estar definida **al compilar y al encender** la web: Next.js fija ese desvío durante la compilación. Si cambia, hay que compilar de nuevo.
- Crea las tablas una vez, y después de cada cambio en `backend/prisma/schema.prisma`, con `npm run db:push`. Si no definiste `SUPERADMIN_PASSWORD`, ese comando inventa una y la muestra una sola vez.
- La web debe abrirse con `https`. Sin eso, los navegadores no dejan usar la cámara en vivo ni guardan la sesión.
- Memoria: con 50 personas a la vez, la API, la web y la base juntas usaron unos 600 MB (medido en Windows). Reserva 1 GB.
- Las fotos se guardan dentro de la base, achicadas a 900 píxeles. Calcula unos 100 KB por prenda, también en cada copia de seguridad.

Antes de abrirlo al público:

- [ ] Entra como super administrador, cambia la contraseña y pon en Planes tu WhatsApp y tu QR de cobro. Sin ellos, a quien quiere pagarte le sale que lo estás preparando.
- [ ] Revisa ahí mismo los precios, lo que incluye cada plan y los días gratis.
- [ ] Configura el correo y prueba un registro completo. Sin correo, nadie recibe su código para crear la cuenta.
- [ ] Haz revisar `/terminos` por alguien que sepa de leyes. El texto describe lo que hace el sistema; no es asesoría legal.
- [ ] En Google Cloud, en **Google Auth Platform**: en **Clients**, agrega `https://wearti.com` a **Authorized JavaScript origins**; en **Branding**, cambia el nombre de la app, que todavía dice “ClickModa App”. Los cambios pueden tardar de 5 minutos a unas horas. Si no usarás Google, deja `GOOGLE_CLIENT_ID` vacío.

## En el celular

Abre la dirección en el navegador y elige “Agregar a pantalla de inicio” o “Instalar app”: queda con su icono y sin la barra del navegador.

Mientras desarrollas, la dirección del wifi es `http`, así que la cámara en vivo no se enciende. Usa el botón “Usar una foto”: lee el código igual. En el sitio publicado con `https` funciona en vivo.

## La app anterior

La versión para Expo Go se reemplazó por el panel web. Su código está en la historia de git:

```bash
git checkout 43ebb81 -- app_movil
```
