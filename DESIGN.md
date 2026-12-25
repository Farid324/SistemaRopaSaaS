---
name: ClickModa
description: Un sistema para tiendas de ropa que se maneja con la herramienta más universal del oficio, la cinta métrica.
colors:
  cinta: "#ffcf26"
  cinta-2: "#f7bf00"
  cinta-reves: "#ffffff"
  impresion: "#000000"
  decena: "#b3150b"
  fondo: "#faf6ea"
  superficie: "#ffffff"
  superficie-2: "#f5f0e2"
  linea: "#e3dbc7"
  control: "#8a8271"
  tinta: "#16130d"
  tinta-2: "#5f5848"
  exito: "#0f6b47"
  aviso: "#7a4a00"
  peligro: "#b3261c"
  sello: "#0b5539"
  papel: "#ffffff"
  noche-fondo: "#000000"
  noche-superficie: "#131210"
  noche-barra: "#0e0d0b"
  noche-linea: "#322f28"
  noche-tinta: "#faf6ea"
  noche-tinta-2: "#b9b19f"
  noche-reservada: "#e5483b"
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

# Design System: ClickModa

Los valores viven en `web_tienda/app/globals.css`. Si algo de aquí y ese archivo no coinciden, manda el archivo.

## Overview

**Creative North Star: "La cinta métrica del taller"**

En cualquier tienda de ropa del mundo hay una cinta métrica. Es amarilla, está impresa en negro, por detrás es blanca y marca las decenas en rojo. De ese objeto sale todo: los colores, los gráficos, la navegación, la forma de elegir y la forma de moverse. No es un adorno: cuando la cinta aparece, está midiendo, señalando o sosteniendo algo. Se apoya sobre una tela blanco crema, y de noche sobre una mesa negra.

El sistema tiene dos voces. En la web pública la cinta es protagonista: una pieza 3D que se desenrolla, sostiene etiquetas y reacciona al mouse. Su reverso se imprime más pálido cuando pasa por detrás de un texto. En el panel es una herramienta: marca la sección abierta, es el eje de los gráficos y el borde del que se tira para abrir un cajón. Quien vende tiene a un cliente delante, así que ahí nada estorba.

Se descartó a propósito la identidad regional (tejidos, motivos folclóricos), el índigo con grises y todo lo que recuerde a una plantilla. El negro y el blanco crema los eligió el dueño del proyecto: se leen como tela y tinta porque van con negro puro, amarillo de cinta y una sola letra de palo seco, nunca con terracota ni con letra con remates.

**Key Characteristics:**

- Un solo amarillo, siempre con una función: actuar, elegir o medir.
- Una sola familia de letra que se estira y se angosta, como la tela.
- Objetos reales del oficio: cinta, etiqueta colgante, comprobante impreso, credencial, molde de costura.
- Movimiento físico: lo que cuelga se mece, lo que se imprime sale a saltos, lo que se elige se desliza.

## Colors

Negro, blanco crema y el amarillo de la cinta. Todo lo demás es un gris cálido de la misma familia que la tela, o un estado.

### Primary

- **Amarillo cinta** (#ffcf26, `--cinta`): botón principal, opción elegida, eje de los gráficos, borde del cajón. Igual en los dos temas.
- **Amarillo de canto** (#f7bf00, `--cinta-2`): el costado del rollo, donde la cinta se ve apretada.

### Neutral

- **Impresión** (#000000, `--impresion`): los números de la cinta y lo que va escrito sobre amarillo. Igual en los dos temas. La barra lateral (`--barra`) y las páginas de acceso usan el mismo negro.
- **Tinta** (#16130d, `--tinta`): el texto. Un negro apenas cálido sobre la crema; de noche, la crema.
- **Reverso** (#ffffff, `--cinta-reves`): la cara de atrás de la cinta y las etiquetas colgantes.
- **Fondo** (#faf6ea, `--fondo`) y **superficie** (#ffffff, `--superficie`): la mesa y lo que se apoya en ella.
- **Línea** (#e3dbc7, `--linea`) separa; **control** (#8a8271, `--control`) dibuja el borde de lo que se puede tocar, con contraste de 3:1.
- **Tinta suave** (#5f5848, `--tinta-2`): datos secundarios.
- **Marcado** (`--marcado` y `--sobre-marcado`): casillas, opciones e interruptores encendidos. De día, negro con la señal amarilla; de noche, al revés.

### Tertiary

- **Rojo de decena** (#b3150b, `--decena`): los números redondos de la cinta, lo que pasa ahora (la hora, el último tramo de un gráfico) y la tinta de los sellos. No se usa para errores.
- **Verde de sello** (#0b5539, `--sello`): solo el sello de “Pagado”.
- **Éxito** (#0f6b47), **aviso** (#7a4a00) y **peligro** (#b3261c): estados, siempre con icono y texto.
- **Gráficos**: una sola serie va en tinta. El inventario se reparte en amarillo (por vender), rojo (#b3150b, de noche #e5483b, `--reservada`) y tinta (vendidas). Se distinguen con daltonismo en los dos temas. El amarillo no llega a 3:1 sobre blanco, así que ese gráfico lleva siempre al lado su lista con nombres y números.

### Named Rules

**The Amarillo con Oficio Rule.** Si algo amarillo no se puede tocar, no está elegido o no mide nada, no debe ser amarillo.

**The Superficie Fija Rule.** Lo que no cambia con el tema (etiqueta, papel, cinta) define su propio color de foco con `--foco`. El del tema no se ve encima.

**The Noche Propia Rule.** El tema oscuro es negro puro con superficies apenas cálidas (#131210, #1f1d19); no es el claro invertido. Como la sombra ya no se ve, lo que está encima se separa con un borde de `--linea`.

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
- Una prenda sin foto muestra su molde: silueta propia de cada tipo, con las costuras punteadas, sobre un color de tela que siempre es el mismo para ese tipo.

## Components

### Buttons

Un trozo de cinta: al acercarse, asoman las marcas de los milímetros por el borde de abajo.

- **Primario**: amarillo con texto negro. Uno por tarea: si una pantalla tiene varios formularios, uno en cada uno.
- **Secundario**: superficie con borde de control. **Simple** y **neutro**: sin fondo.
- **Peligro**: solo dentro de la confirmación. El botón que abre esa pregunta es texto rojo.
- Al presionar, se encoge al 97 % en 150 ms. Cargando, conserva su ancho y muestra un giro. Foco: borde de 2px separado 2px.

### Ventana

La pieza propia del sistema. Pestañas, menú y opciones se pintan dos veces: la lista normal y la misma lista impresa sobre cinta, recortada a lo elegido. Al cambiar solo se mueve el recorte, así cada letra cambia de color justo cuando la ventana le pasa por encima.

### Inputs / Fields

Borde de control, 8px de radio y el foco pegado al borde. La etiqueta va siempre arriba y “(opcional)” se escribe. El error aparece debajo, en rojo y con palabras que dicen cómo arreglarlo. Casillas y opciones a la vista usan `.casilla`; en una tabla, toda la celda las marca.

### Cajón y diálogo

`<dialog>` nativo. El cajón entra por la derecha con un borde de cinta, y desde abajo en celular. El diálogo solo pregunta. En lo destructivo el foco empieza en la opción segura.

### Avisos

Confirman lo que acaba de pasar y, si se puede, ofrecen “Deshacer”. Se posan abajo, encima del menú del celular y de cualquier barra flotante: la barra que se agregue lleva `data-flotante` para que no la tapen.

### Papel

Comprobantes y tickets salen de una ranura, a saltos, como de una impresora térmica. Son blancos en los dos temas y se imprimen en negro puro. El ticket de la suscripción vuelve a salir cada vez que se elige otro plan u otro tiempo, y su QR se achica en ventanas bajas antes que cortarse.

### Etiqueta colgante

Lo que se ofrece y lo que queda cuelga de la cinta por un hilo y se mece al aparecer. Hay dos:

- **De plan** (`components/suscripcion/etiqueta.tsx`): en la portada y en Super Admin, el mismo dibujo. La talla enorme y el papel (blanco, amarillo o negro) los decide el lugar en que cuelga; el botón y la franja de la novedad usan siempre lo que más contrasta con ese papel.
- **De vigencia** (`components/suscripcion/vigencia.tsx`): los días que le quedan a una tienda. Blanca mientras prueba, amarilla cuando ya pagó, con un sello que cae si está pagada, vencida o en pausa. El número se angosta cuando hay sello, para que nunca lo tape.

### Gráficos

Las barras salen de detrás de una cinta que es el eje; se recorren con las flechas del teclado y tienen la tabla con los mismos datos a un clic. Cada venta del día es un alfiler clavado en su hora, y la lista de abajo dice lo mismo en texto.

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
- **Do** animar `transform`, `opacity` y `clip-path`. La única excepción es la altura de las preguntas frecuentes.

### Don't:

- **Don't** usar motivos folclóricos ni regionales: el sistema es para cualquier tienda.
- **Don't** usar degradados decorativos, círculos de luz, emojis como iconos ni tarjetas dentro de tarjetas.
- **Don't** escribir etiquetas en mayúsculas espaciadas ni unir datos con puntos medios.
- **Don't** resaltar una sola palabra del titular con otro color o en cursiva.
- **Don't** inventar cifras, clientes ni testimonios. Los ejemplos dicen que son ejemplos.
- **Don't** usar `alert`, `confirm` ni `prompt` del navegador.

### Avisos de los revisores que se aceptan

- *Rayas repetidas* y *franja en un lado del botón*: son los milímetros de la cinta.
- *Tarjeta dentro de tarjeta* en el cobro: es el control de opciones, no una tarjeta.
