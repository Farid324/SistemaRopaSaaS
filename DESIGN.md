---
name: Wearti
description: Un sistema para tiendas de ropa donde cada prenda es única, como una huella, y todo se mide con la cinta métrica.
colors:
  cinta: "#cdbbff"
  cinta-2: "#b49dfa"
  acento: "#ffd966"
  impresion: "#14110d"
  decena: "#8a0f4e"
  etiqueta: "#ffffff"
  fondo: "#faf3e3"
  superficie: "#ffffff"
  superficie-2: "#f4ecda"
  linea: "#e6dcc9"
  control: "#857b6f"
  tinta: "#14110d"
  tinta-2: "#5c554b"
  barra: "#0b0b0b"
  barra-tinta: "#faf3e3"
  huella: "#3a3351"
  primario-suave: "#f0ebff"
  exito: "#0f6b47"
  aviso: "#7a4a00"
  peligro: "#b3261c"
  sello: "#0b5539"
  papel: "#ffffff"
  noche-fondo: "#0b0b0b"
  noche-superficie: "#181613"
  noche-barra: "#141210"
  noche-linea: "#38342e"
  noche-tinta: "#faf3e3"
  noche-tinta-2: "#bbb3a6"
  noche-reves: "#5b48a8"
  noche-primario-suave: "#2b2445"
  noche-reservada: "#f0719f"
typography:
  display:
    fontFamily: "Archivo, Segoe UI, Helvetica, Arial, sans-serif"
    fontSize: "clamp(4.5rem, 11.2vw, 10.5rem)"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "-0.03em"
    fontVariation: "'wdth' 125"
  headline:
    fontFamily: "Archivo, Segoe UI, Helvetica, Arial, sans-serif"
    fontSize: "clamp(2.25rem, 5vw, 4.5rem)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
    fontVariation: "'wdth' 125"
  title:
    fontFamily: "Archivo, Segoe UI, Helvetica, Arial, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "Archivo, Segoe UI, Helvetica, Arial, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Archivo, Segoe UI, Helvetica, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.45
rounded:
  sm: "4px"
  control: "8px"
  panel: "14px"
  dialogo: "18px"
  full: "999px"
spacing:
  control-y: "8px"
  control-x: "16px"
  panel: "20px"
  margen-celular: "20px"
  margen-pc: "40px"
components:
  boton-primario:
    backgroundColor: "{colors.cinta}"
    textColor: "{colors.impresion}"
    rounded: "{rounded.control}"
    height: "40px"
    padding: "0 16px"
  boton-secundario:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.control}"
    height: "40px"
    padding: "0 16px"
  boton-peligro:
    backgroundColor: "{colors.peligro}"
    textColor: "{colors.superficie}"
    rounded: "{rounded.control}"
    height: "40px"
    padding: "0 16px"
  campo:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.control}"
    height: "40px"
    padding: "8px 12px"
  panel:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.panel}"
    padding: "20px"
  dialogo:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.dialogo}"
    padding: "24px"
---

# Design System: Wearti

Los valores viven en `web_tienda/app/globals.css`. Si algo de aquí y ese archivo no coinciden, manda el archivo.

## Overview

**Creative North Star: "La línea lila de la huella es tu cinta métrica"**

El logo es una polera dibujada con las líneas de una huella digital, porque en Wearti cada prenda es única y cada tienda también. Una de esas líneas es lila: es la cinta métrica que hay en cualquier tienda de ropa del mundo. Son la misma idea vista de cerca y de lejos, así que nunca compiten: la huella dice **de quién es** y la cinta **mide, señala o sostiene**.

La cinta es lila por delante y mantequilla por detrás, está impresa en tinta y marca las decenas en vino. De ella salen los colores, los gráficos, la navegación, la forma de elegir y la forma de moverse. Se apoya sobre una tela blanco crema, y de noche sobre una mesa negra.

La mayoría de quienes lo usan son mujeres, y también lo usan hombres. El dueño del proyecto pidió colores universales, un poco más para ellas y sin caer en el rosado. El lila sale de mezclar celeste con rosado, y el negro y la mantequilla lo sostienen para que nadie sienta que la pantalla no es suya.

El sistema tiene dos voces. En la web pública la cinta es protagonista: una pieza 3D que se desenrolla, sostiene etiquetas y reacciona al mouse. Lo impreso en su reverso se apaga cuando pasa por detrás de un texto. Sobre negro (la página de una tienda, el pie, el acceso) aparece dentro de una huella enorme. En el panel es una herramienta: marca la sección abierta, es el eje de los gráficos y el borde del que se tira para abrir un cajón. Quien vende tiene a un cliente delante, así que ahí nada estorba.

Se descartó a propósito la identidad regional (tejidos, motivos folclóricos), el índigo con grises, los degradados morados y todo lo que recuerde a una plantilla. El negro, el blanco crema y el logo los eligió el dueño del proyecto: se leen como tela y tinta porque van con colores planos y una sola letra de palo seco, nunca con terracota ni con letra con remates.

**Key Characteristics:**

- Un solo lila, siempre con una función: actuar, elegir o medir.
- Una sola familia de letra que se estira y se angosta, como la tela.
- Objetos reales del oficio: cinta, etiqueta colgante, comprobante impreso, credencial, molde de costura.
- Una huella propia para cada tienda y cada prenda, siempre la misma.
- Movimiento físico: lo que cuelga se mece, lo que se imprime sale a saltos, lo que se elige se desliza.

## Colors

Los cuatro de la marca son lila (#cdbbff), crema (#faf3e3), negro (#0b0b0b) y tinta (#14110d). La cinta suma mantequilla por detrás. Todo lo demás es un gris cálido de la misma familia que la tela, o un estado.

### Primary

- **Lila cinta** (#cdbbff, `--cinta`): botón principal, opción elegida, eje de los gráficos, borde del cajón y una línea de cada huella. Igual en los dos temas.
- **Lila de canto** (#b49dfa, `--cinta-2`): el costado del rollo, donde la cinta se ve apretada.
- **Lila suave** (#f0ebff, de noche #2b2445, `--primario-suave`): el fondo de la fila o la opción elegida.

### Secondary

- **Mantequilla** (#ffd966, `--acento`): el segundo color. Señala lo rebajado, en el catálogo y en el mostrador, y acompaña a la cinta: su reverso, la cabeza de los alfileres y las barras de la portada. Igual en los dos temas.
- **Reverso** (`--cinta-reves`): mantequilla de día. De noche es violeta (#5b48a8), porque la mantequilla no deja leer el titular crema que le pasa por encima y, oscurecida, se ve café.

### Neutral

- **Impresión** (#14110d, `--impresion`): los números de la cinta y lo que va escrito sobre lila o mantequilla. Igual en los dos temas.
- **Tinta** (#14110d, `--tinta`): el texto. Un negro apenas cálido sobre la crema; de noche, la crema.
- **Negro** (#0b0b0b, `--barra`): la barra lateral, el pie, el acceso y el encabezado de una tienda. Lo escrito encima usa `--barra-tinta` y lleva `data-sobre-barra`.
- **Huella** (#3a3351, `--huella`): las líneas grandes sobre negro. Es un violeta casi apagado para que el texto se lea encima.
- **Etiqueta** (#ffffff, de noche #faf3e3, `--etiqueta`): la cartulina de las etiquetas colgantes.
- **Fondo** (#faf3e3, `--fondo`) y **superficie** (#ffffff, `--superficie`): la mesa y lo que se apoya en ella.
- **Línea** (#e6dcc9, `--linea`) separa; **control** (#857b6f, `--control`) dibuja el borde de lo que se puede tocar, con contraste de 3:1.
- **Tinta suave** (#5c554b, `--tinta-2`): datos secundarios.
- **Marcado** (`--marcado` y `--sobre-marcado`): casillas, opciones e interruptores encendidos. De día, negro con la señal lila; de noche, al revés.

### Tertiary

- **Vino de decena** (#8a0f4e, `--decena`): los números redondos de la cinta, lo que pasa ahora (la hora, el último tramo de un gráfico) y la tinta de los sellos. No se usa para errores.
- **Verde de sello** (#0b5539, `--sello`): solo el sello de “Pagado”.
- **Éxito** (#0f6b47), **aviso** (#7a4a00) y **peligro** (#b3261c): estados, siempre con icono y texto.
- **Gráficos**: una sola serie va en tinta. El inventario se reparte en lila (por vender), vino (#8a0f4e, de noche #f0719f, `--reservada`) y tinta (vendidas), y la insignia “Reservada” lleva el mismo vino. Se distinguen con daltonismo en los dos temas. El lila no llega a 3:1 sobre blanco, así que ese gráfico lleva siempre al lado su lista con nombres y números.

### Named Rules

**The Lila con Oficio Rule.** Si algo lila no se puede tocar, no está elegido o no mide nada, no debe ser lila.

**The Segundo Color Rule.** La mantequilla nunca pinta un botón ni lo elegido. Si aparece junto a un precio, es que está rebajado.

**The Etiqueta Blanca Rule.** La etiqueta de una prenda es de cartulina blanca, siempre. El color lo pone la cinta de la que cuelga.

**The Rosado Rule.** El rosado no es un color de Wearti. Cuando haga falta un color cálido y profundo, es el vino. Hay dos excepciones: “Reservada” de noche, que es el vino aclarado para que se lea sobre negro, y una prenda que de verdad es rosada, porque entonces es un dato y no un adorno.

**The Superficie Fija Rule.** Lo que no cambia con el tema (etiqueta, papel, cinta) define su propio color de foco con `--foco`. El del tema no se ve encima.

**The Noche Propia Rule.** El tema oscuro es el negro de la marca con superficies apenas cálidas (#181613, #25221e); no es el claro invertido. Como la sombra ya no se ve, lo que está encima se separa con un borde de `--linea`.

**The Lila sobre Crema Rule.** Sobre crema o blanco, el lila es para figuras, nunca para letras: no se lee. Para letras lilas hace falta negro detrás.

**The Papel Claro Rule.** La paleta oscura solo existe en pantalla. Lo que se imprime sale siempre con la clara, sobre blanco.

**The Sombra Negra Rule.** Las sombras son negro puro con transparencia. Con color, dejan un halo alrededor de la cinta y las etiquetas cuando el fondo es negro.

## Typography

**Display, Body y Label Font:** Archivo variable (con Segoe UI, Helvetica y Arial de respaldo), servida desde la propia web.

Una sola familia con dos ejes: peso de 100 a 900 y ancho de 62 % a 125 %. El ancho hace el trabajo que en otro sistema haría una segunda letra.

### Hierarchy

- **Display** (800, ancho 125 %, hasta 10.5rem, 0.92): el titular de la portada.
- **Headline** (800, ancho 125 %, 2.25 a 4.5rem, 1): títulos de sección en la web pública. En el panel, 1.75 a 2.25rem.
- **Title** (700, 1.125rem, 1.4): títulos de panel, cajón y diálogo.
- **Body** (400, 0.9375rem, 1.55): texto corrido, hasta 58 caracteres por renglón, o 64 en las páginas de lectura.
- **Label** (600, 0.875rem, 1.45): etiquetas de campo, encabezados de tabla, botones pequeños.

### Named Rules

**The Estirar Rule.** Para dar énfasis se cambia el ancho o el peso, nunca la familia. Los números dentro de la cinta van angostos, al 68 %.

**The Cifra Quieta Rule.** Precios, códigos y conteos usan cifras tabulares: no bailan al cambiar.

## Layout

- En la web pública, contenedor de 88rem como máximo, con márgenes de 20px en celular y 40px desde 48rem. En el panel, 84rem; Vender y Ventas llegan a 100rem porque llevan una columna al lado. En pantallas grandes crecen los márgenes, no el contenido.
- El panel tiene una barra lateral fija desde 64rem; por debajo pasa a una barra inferior con cuatro secciones y “Más”.
- La columna de la derecha (`lateral` en `Pagina`) aparece desde 64rem, donde a lo principal le quedan unos 320px. Si lo principal trae un formulario, aparece desde 80rem (`lateralDesde="xl"`) y antes de eso baja a su lugar en la página.
- Los datos van en tablas. En celular se ocultan las columnas secundarias, lo importante baja al segundo renglón de la primera y no hay desplazamiento horizontal.
- Los controles miden 40px, y 44px cuando el puntero es un dedo.
- La portada y las páginas de acceso muestran título, una frase y la acción principal sin desplazarse en 1280 × 800.
- Vender ocupa la altura visible completa (`dvh`): la lista se desplaza y el cobro queda siempre a la vista.

## Elevation & Depth

Plano por defecto. La profundidad es para lo que de verdad está encima.

### Shadow Vocabulary

- **Flotante** (`0 1px 2px rgb(0 0 0 / 0.08), 0 14px 36px -10px rgb(0 0 0 / 0.26)`): menús, diálogos y avisos.
- **Etiqueta** (`drop-shadow(0 18px 24px rgb(0 0 0 / 0.24))`): objetos que cuelgan de la cinta.
- **Papel** (`drop-shadow(0 3px 7px rgb(0 0 0 / 0.17))`): comprobantes y tickets que salen de la ranura.
- La cinta 3D proyecta su propia sombra, calculada en el dibujo.

Los paneles se separan del fondo con una línea de 1px, sin sombra.

## Shapes

- 4px en marcas pequeñas, 8px en controles, 14px en paneles y 18px en diálogos. Cada nivel de anidamiento usa el suyo.
- La etiqueta colgante corta sus dos esquinas de arriba y lleva un ojal. El comprobante termina en dientes de sierra.
- Una prenda sin foto muestra su molde: la silueta de su tipo, con las costuras punteadas y a veces un estampado (rayas, marinera, lunares, vichy, cuadros o flores). Si la tienda anotó el color, la tela es de ese color sobre la mesa en que mejor se ve (`lib/ropa.ts`, 18 colores). Si no, sale de ocho telas (`lib/colores.ts`): en el panel depende del tipo, para reconocerlo de un vistazo, y en el catálogo, de cada prenda. Una misma prenda sale siempre con la misma tela.
- “Varios colores” se dibuja con lunares chicos sobre crema. Nunca con franjas de muchos colores juntas: parecen un tejido regional.

## Components

### Marca

**Wearti**, con una sola mayúscula y en una palabra, como el dominio. Nunca “WearTi” ni “WEARTI”.

El logo lo dio el dueño del proyecto y no se redibuja: una polera hecha con las líneas de una huella, con una línea lila, y el nombre al lado. En la página va siempre el completo, con todas sus líneas: `Simbolo`, `Marca` y `MarcaViva`, en `components/cinta/marca.tsx` (`public/logo.svg` es el mismo, para usarlo fuera de la página). Mide 40px de alto en celular y 56px desde 40rem, nunca menos, porque las líneas se empastan. Toma el color del texto, tinta sobre crema o crema sobre negro, y la línea lila no cambia. Al acercar el mouse se mece, como colgada.

Arriba de la página pública, en el acceso y en el pie, el logo se arma solo (`MarcaViva`), como en el video de su paquete: cae el punto lila, de él sale la huella, se cierra la polera, saltan las letras y otro punto rebota por ellas hasta quedar sobre la “i”. Dura dos segundos y medio, una vez: al cargar, o en el pie la primera vez que se ve. Son los trazos originales, sueltos, y cada uno termina en su lugar exacto. Al acercar el mouse, además, una onda recorre la huella. En el panel no se arma, porque ahí se entra a trabajar muchas veces al día.

El icono de la aplicación instalada es la polera en tinta sobre lila. El de la pestaña del navegador (`app/favicon.ico`) es el logo con menos líneas: polera crema de borde tinta, los arcos de la huella y el lila, sin cuadro detrás, para que se lea en una pestaña clara y en una oscura. Lleva un dibujo por tamaño (16, 20, 24 y 32 px, y los dos últimos al doble), puesto punto por punto, porque a 16 px el logo completo es una mancha. No se pone un `icon.svg` al lado: Chrome lo elige antes y lo achica borroso.

### Huella

Sale de un texto, y el mismo texto da siempre las mismas líneas (`lib/huella.ts`). Una de ellas es la lila. Hay dos tamaños:

- **Chica** (`components/cinta/huella.tsx`): al lado del nombre de una tienda y en la etiqueta de cada prenda, junto a su código. Al pasar por un enlace que la contiene, la línea lila se vuelve a dibujar.
- **Enorme** (`components/cinta/huella-viva.tsx`): rodea lo que lleve `data-huella` en el encabezado de una tienda, el pie y el acceso. La línea lila es la cinta, con el nombre impreso y sus milímetros. Crece al aparecer, se abre al pasar el cursor y la cinta corre al bajar la página. Va siempre sobre negro.

La imagen que se ve al compartir una tienda (`tiendas/[enlace]/tarjeta`) es ese mismo encabezado, quieto.

La huella es de tiendas y de prendas, **nunca de personas**: en la credencial de un trabajador parecería un dato biométrico real.

### Buttons

Un trozo de cinta: al acercarse, asoman las marcas de los milímetros por el borde de abajo.

- **Primario**: lila con texto negro. Uno por tarea: si una pantalla tiene varios formularios, uno en cada uno.
- **Secundario**: superficie con borde de control. **Simple** y **neutro**: sin fondo.
- **Peligro**: solo dentro de la confirmación. El botón que abre esa pregunta es texto rojo.
- Al presionar, se encoge al 97 % en 150 ms. Cargando, conserva su ancho y muestra un giro. Foco: borde de 2px separado 2px.

### Ventana

La pieza propia del sistema. Pestañas, menú y opciones se pintan dos veces: la lista normal y la misma lista impresa sobre cinta, recortada a lo elegido. Al cambiar solo se mueve el recorte, así cada letra cambia de color justo cuando la ventana le pasa por encima.

### Inputs / Fields

Borde de control, 8px de radio y el foco pegado al borde. La etiqueta va siempre arriba y “(opcional)” se escribe. El error aparece debajo, en rojo y con palabras que dicen cómo arreglarlo. Casillas y opciones a la vista usan `.casilla`; en una tabla, toda la celda las marca.

Una lista para elegir (`Selector`) abre la del navegador. Con `data-menu` se dibuja como los menús de Wearti: en columnas, con lo elegido sobre un trozo de cinta. En el celular sale siempre la del teléfono, que está hecha para el dedo. Así se elige la ciudad, y “Otra ciudad” muestra un campo para escribirla (`components/sucursales/elegir-ciudad.tsx`).

Al crear el negocio, cada plan dice primero los días gratis y después el precio. Con el precio solo, parece que hay que pagar ya.

### Buscar prendas y tiendas

- “Prendas” y “Tiendas” son un solo título: el de la lista que se mira dice cuántas hay y va subrayado con cinta, que corre hasta el otro al cambiar (`publico/titulo-lista.tsx`).
- Los filtros van a la izquierda desde 64rem y, en pantallas más angostas, en un cajón. Los tipos, las marcas, las ciudades y las tiendas dicen cuántas prendas tienen; las tallas y los colores lo dicen al lector de pantalla.
- El precio se elige estirando la cinta de sus dos puntas, con las prendas que hay en cada tramo dibujadas encima (`publico/regla-precio.tsx`).
- Lo elegido queda arriba en etiquetas que se quitan de a una, y todo vive en la dirección: un enlace lleva los mismos filtros.
- Los colores son redondeles con su nombre. En el formulario del panel el nombre del elegido se escribe al lado del título.

### Cajón y diálogo

`<dialog>` nativo. El cajón entra por la derecha con un borde de cinta, y desde abajo en celular. El diálogo solo pregunta. En lo destructivo el foco empieza en la opción segura.

### Avisos

Confirman lo que acaba de pasar y, si se puede, ofrecen “Deshacer”. Se posan abajo, encima del menú del celular y de cualquier barra flotante: la barra que se agregue lleva `data-flotante` para que no la tapen.

### Papel

Comprobantes y tickets salen de una ranura, a saltos, como de una impresora térmica. Son blancos en los dos temas y se imprimen en negro puro. El ticket de la suscripción vuelve a salir cada vez que se elige otro plan u otro tiempo, y su QR se achica en ventanas bajas antes que cortarse. Cuando la tienda avisa que pagó, queda sin QR y con el sello “En revisión”.

### Rebaja en el mostrador

Se hace sobre el mismo ticket, sin abrir nada encima. Cada prenda, aunque sea la única, lleva “Rebajar” bajo su precio, con borde para que se vea que es un botón: despliega cuatro montos y “Otro”, y después el motivo, que es opcional. El total cambia al tocar, y elegir el motivo cierra. Con dos prendas o más aparecen “Rebajar a todas”, que respeta a la que ya tenía más, y el motivo “Lleva varias”. Lo bajado se ve en una marca mantequilla (“-Bs 20”) en el lugar del botón, la misma en Ventas y en el total del periodo. El código y la talla nunca se cortan: con ellos se comprueba que es la prenda que se tiene en la mano. En el comprobante del cliente va el precio anterior tachado, sin el motivo: ese queda para la tienda.

### Caja

Lo que entró a la caja es una sola cinta: primero el cambio, después lo vendido en efectivo. Los gastos le cortan la punta, que se separa, se inclina y queda colgando; lo que sigue estirado es lo que tiene que haber (`components/caja/cinta-caja.tsx`). Los mismos montos van siempre escritos al lado.

### Etiqueta colgante

Lo que se ofrece y lo que queda cuelga de la cinta por un hilo y se mece al aparecer. Además de las de la ropa de la portada, hay dos:

- **De plan** (`components/suscripcion/etiqueta.tsx`): en la portada y en Super Admin, el mismo dibujo. La talla enorme y el papel (blanco, lila o negro) los decide el lugar en que cuelga; el botón y la franja de la novedad usan siempre lo que más contrasta con ese papel.
- **De vigencia** (`components/suscripcion/vigencia.tsx`): los días que le quedan a una tienda. Blanca en los días gratis, lila cuando ya pagó, negra si es gratis siempre, con un sello que cae si está pagada, vencida o en pausa. Si pagó antes de que se acabaran sus días gratis, dice “días gratis y pagados”. El número se angosta cuando hay sello, para que nunca lo tape.

### Ropa colgada

En la primera pantalla de la portada, un vestido, una chaqueta y una polera cuelgan de la cinta en su percha, con la etiqueta del precio, para que se entienda de qué es el sistema antes de leer (`publico/perchero.tsx`). Cada prenda cae cuando la punta de la cinta pasa por su lugar, le da un tirón y se mece; después el mouse también la mece. Es un adorno: no lleva enlaces y el lector de pantalla no la nombra. La frase de al lado dice lo mismo con palabras. Entre 64 y 80rem cuelgan dos, para que no se encimen.

Lo que lleva `data-engancha` va prendido de donde la cinta se ve, aunque se mueva o se baje la página, y recibe `data-llego` cuando la punta pasa. Lo que lleva `data-cuelga` (los planes, la credencial) sigue solo el movimiento de su punto de la cinta. Sin WebGL cuelga de una cinta plana.

### Por activar y por vencer

En Super Admin, lo primero de Resumen son las tiendas que dicen que ya pagaron (`components/admin/por-activar.tsx`), cada una con su monto, “Ver chat” y “Activar”. El número de las que esperan va junto a “Resumen” en el menú, en todas las secciones. Vacío no desaparece: en una línea dice qué va a aparecer ahí.

Después van las que están por vencer y las vencidas (`components/admin/por-vencer.tsx`): cuándo se les acaba y “Escribir”, que abre WhatsApp con el mensaje listo. Toda la fila abre la ficha. Su número va junto a “Tiendas”, aparte del otro: un pago que espera es más urgente y no puede perderse entre las que vencen.

### Gráficos

Las barras salen de detrás de una cinta que es el eje; se recorren con las flechas del teclado y tienen la tabla con los mismos datos a un clic. Cada venta del día es un alfiler de cabeza mantequilla clavado en su hora, y la lista de abajo dice lo mismo en texto.

Para comparar pocos montos (lo que alguien vendió en cada sucursal, en qué se fue el dinero del mes) cada uno es un tramo de cinta con su cifra al lado, y el mayor la tira entera (`components/graficos/cinta-monto.tsx`).

### Movimiento

| Qué | Cómo |
| --- | --- |
| Respuesta al presionar | 150 ms, `cubic-bezier(0.23, 1, 0.32, 1)` |
| Menús | 240 ms al abrir y 100 ms al cerrar, desde su botón |
| Ventana de lo elegido | 420 ms, resorte que se pasa un 2 % |
| Cajón | 380 ms al abrir, 200 ms al cerrar |
| Entre secciones del panel | el contenido llega desde el lado hacia el que se movió la ventana |
| Cambio de tema | el nuevo se abre en círculo desde donde se tocó |
| De la lista a la prenda | la foto viaja de un lugar al otro |

Todo está hecho con CSS, Web Animations, `<ViewTransition>` y un motor propio para la cinta. No hay librería de animación. Con “reducir movimiento” activado, lo que se mueve aparece en su lugar final.

## Do's and Don'ts

### Do:

- **Do** usar la cinta donde mida, señale o sostenga algo.
- **Do** poner colores y letras solo a través de los tokens de `globals.css`.
- **Do** comprobar el contraste en los dos temas: 4.5:1 en texto, 3:1 en bordes de control y en el foco.
- **Do** escribir como se habla en una tienda, de tú, con frases cortas y comillas “ ”.
- **Do** nombrar los cargos de forma que sirvan para cualquiera (“Dueña/o”, “Administrador/a”). No sabemos si quien lee es mujer u hombre, y el nombre no lo dice.
- **Do** animar `transform`, `opacity` y `clip-path`. La única excepción es la altura de las preguntas frecuentes.

### Don't:

- **Don't** usar motivos folclóricos ni regionales: el sistema es para cualquier tienda.
- **Don't** redibujar, inclinar ni recolorear el logo, ni ponerle una huella a una persona.
- **Don't** usar rosado ni teñir de morado los fondos.
- **Don't** usar degradados decorativos, círculos de luz, emojis como iconos ni tarjetas dentro de tarjetas.
- **Don't** escribir etiquetas en mayúsculas espaciadas ni unir datos con puntos medios.
- **Don't** resaltar una sola palabra del titular con otro color o en cursiva.
- **Don't** inventar cifras, clientes ni testimonios. Los ejemplos dicen que son ejemplos.
- **Don't** usar `alert`, `confirm` ni `prompt` del navegador.

### Avisos de los revisores que se aceptan

- *Rayas repetidas* y *franja en un lado del botón*: son los milímetros de la cinta.
- *Tarjeta dentro de tarjeta* en el cobro: es el control de opciones, no una tarjeta.
