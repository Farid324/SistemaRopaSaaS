// La cinta métrica en 3D.
//
// Es una curva suave en el espacio con un ancho y una impresión (marcas, cifras y un nombre) que
// calcula el sombreador, por eso se ve nítida a cualquier tamaño. Cada nudo de la curva está sujeto a
// su lugar y a sus vecinos con resortes: se la puede empujar y el golpe viaja por la cinta.
// Se pinta en dos lienzos, lo que queda atrás y lo que queda adelante, para que pase alrededor de lo
// que hay en la página. Las medidas son píxeles de la escena; z crece hacia quien mira.

/** Por dónde pasa y hacia dónde apunta el ancho de la cinta en ese lugar. Con `lectura`, la punta recién llega ahí cuando se baja hasta esa altura de la página. */
export type Nudo = readonly [x: number, y: number, z: number, ax: number, ay: number, az: number, lectura?: number];
export interface Caja { x: number; y: number; ancho: number; alto: number }

/** Por dónde va la cinta y, si se quiere, en qué lugar de lo que pasa por delante queda el nombre. */
export interface Recorrido { guia: Nudo[]; nombreEn?: readonly [x: number, y: number] }

/** Lo que se ve de la escena: tamaño del lienzo, dónde empieza y desde dónde se mira. */
export interface Encuadre { ancho: number; alto: number; y: number; ojoX: number; ojoY: number; densidad: number }

const VERTICES = `#version 300 es
in vec3 p; in vec3 n; in vec3 w; in vec2 sv;
uniform vec2 uTam, uOjo; uniform float uDesdeY, uPlano; uniform bool uSombra;
out vec3 vN; out vec2 vSV; out float vZ, vLejos;
void main() {
  vec3 q = p + w * sv.y;
  vLejos = 0.;
  if (uSombra) {
    vLejos = q.z - uPlano;
    q += w * sv.y * (.12 + max(vLejos, 0.) * .0022);
    q.xy += vec2(.12, .30) * max(vLejos, 0.);
    q.z = uPlano;
  }
  vec2 s = uOjo + (q.xy - uOjo) * 1500. / (1500. - q.z);
  gl_Position = vec4(s.x / uTam.x * 2. - 1., 1. - (s.y - uDesdeY) / uTam.y * 2., -q.z / 2000., 1.);
  vN = n; vSV = sv; vZ = q.z;
}`;

const FRAGMENTOS = `#version 300 es
precision highp float;
in vec3 vN; in vec2 vSV; in float vZ, vLejos;
uniform float uLado, uCorre, uUnidad, uLargoNombre, uHasta, uFuerza; uniform bool uSombra;
uniform vec3 uCinta, uReves, uTinta, uDecena;
uniform sampler2D uCifras, uNombre;
out vec4 sale;
void main() {
  float recorrido = (vSV.x + uCorre) / uUnidad, v = vSV.y * .5 + .5, alto = (v - .22) / .56;
  // Las letras saltan de una cifra a otra en la textura: el nivel de detalle se saca de lo que sí es continuo
  vec2 cx = vec2(dFdx(recorrido), dFdx(alto)), cy = vec2(dFdy(recorrido), dFdy(alto));
  float mm = recorrido * 10., aa = fwidth(mm), av = fwidth(v);
  if (vSV.x > uHasta) discard;
  if (uSombra) {
    if (vLejos < 0.) discard;
    float a = uFuerza * (1. - smoothstep(0., 1., abs(vSV.y))) * mix(1., .45, min(vLejos / 320., 1.));
    // Donde la cinta gira de canto, la sombra se deshace en vez de cortarse: 1 - sin(giro) crece parejo con la distancia al borde
    float frente = normalize(vN).z;
    a *= smoothstep(0., .5, 1. - sqrt(max(1. - frente * frente, 0.)));
    sale = vec4(0., 0., 0., a * .92);
    return;
  }
  if (vZ * uLado < 0.) discard;
  vec3 N = normalize(vN);
  bool frente = N.z < 0.;
  if (frente) N = -N;
  float borde = min(v, 1. - v);
  vec3 L = normalize(vec3(-.35, -.75, .62)), H = normalize(L + vec3(0., 0., 1.));
  float brillo = max(dot(N, H), 0.);
  vec3 color;

  if (vSV.x > uHasta - 13.) {
    // Punta de metal
    float x = (uHasta - vSV.x) / 13.;
    color = mix(vec3(.60, .59, .56), vec3(.92, .91, .88), smoothstep(.0, .35, x) - smoothstep(.55, 1., x) * .5) + pow(brillo, 24.) * .35;
  } else {
    // Está impresa por los dos lados; del otro lado se lee en el otro sentido
    float u = frente ? -recorrido : recorrido;
    float periodo = 14. + uLargoNombre, vuelta = floor(u / periodo), x = u - vuelta * periodo;
    vec3 base = frente ? uCinta : uReves, tono = uTinta;

    // Milímetros: el entero es el más largo y el medio, el que sigue
    float d = abs(fract(mm + .5) - .5), cual = mod(floor(mm + .5), 10.);
    float largo = cual < .5 ? .30 : (abs(cual - 5.) < .5 ? .22 : .14), grosor = cual < .5 ? .16 : .10;
    float tinta = (1. - smoothstep(grosor - aa, grosor + aa, d)) * smoothstep(1.1, .35, aa);
    tinta *= 1. - smoothstep(largo - av, largo + av, borde);

    if (alto > 0. && alto < 1.) {
      if (x > 14.) {
        tinta = max(tinta, textureGrad(uNombre, vec2((x - 14.) / uLargoNombre, alto), cx / vec2(uLargoNombre, 1.), cy / vec2(uLargoNombre, 1.)).a);
      } else {
        float n = mod(floor(x) + vuelta * 14., 150.) + 1., cifras = n < 10. ? 1. : (n < 100. ? 2. : 3.);
        float col = (fract(x) - .5 + cifras * .1175) / .235;
        if (col >= 0. && col < cifras) {
          float cifra = floor(mod(n / pow(10., cifras - 1. - floor(col)) + .0001, 10.));
          float t = textureGrad(uCifras, vec2((cifra + fract(col)) / 10., alto), cx / vec2(2.35, 1.), cy / vec2(2.35, 1.)).a;
          tinta = max(tinta, t);
          if (mod(n, 10.) < .5) tono = mix(uTinta, uDecena, t);
        }
      }
    }
    if (!frente) tinta *= 1. - .62 * smoothstep(0., -110., vZ); // el reverso, cuando va detrás de algo, no compite con lo que tiene delante
    base *= 1. - .14 * (1. - smoothstep(.012, .012 + av * 1.5, borde));
    // Lo que pasa de la luz plena aclara la tela hacia el blanco, sin cambiarle el tono; lo impreso es mate
    float luz = .67 + .55 * max(dot(N, L), 0.) + .3 * max(N.y, 0.); // lo que mira hacia abajo recibe algo de rebote
    base = mix(base * min(luz, 1.), vec3(1.), min(max(luz - 1., 0.) * .7 + pow(brillo, 48.) * .12, 1.));
    color = mix(base, tono * min(luz, 1.), tinta);
  }
  color = mix(color, color * vec3(.80, .77, .72), smoothstep(0., -260., vZ) * .4);
  sale = vec4(color, 1.);
}`;

const LADO = 128; // alto de las letras en las texturas
const REGLA = 14; // centímetros de regla entre nombre y nombre
const POR_TRAMO = 12; // muestras entre nudo y nudo
const POR_VERTICE = 11; // centro, normal, medio ancho, largo y lado

const lineal = (t: number) => t;

/** Peso de cada uno de los cuatro nudos vecinos (y su derivada) en un punto del tramo, de 0 a 1. */
function pesos(t: number) {
  const r = 1 - t;
  return [
    [(r * r * r) / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, (t * t * t) / 6],
    [(-r * r) / 2, (3 * t * t - 4 * t) / 2, (-3 * t * t + 2 * t + 1) / 2, (t * t) / 2],
  ] as const;
}
const PESOS = Array.from({ length: POR_TRAMO + 1 }, (_, j) => { const [p, d] = pesos(j / POR_TRAMO); return { p, d }; });

/** Reparte `cuantos` nudos a la misma distancia sobre la curva: así el golpe viaja parejo. */
function repartir(guia: readonly Nudo[], cuantos: number) {
  const curva: number[][] = [];
  const largo = [0];
  for (let k = 0; k + 3 < guia.length; k++) {
    const en = (i: number, c: number) => guia[k + i][c] ?? 0;
    for (const { p } of PESOS) curva.push([0, 1, 2, 3, 4, 5, 6].map((c) => p[0] * en(0, c) + p[1] * en(1, c) + p[2] * en(2, c) + p[3] * en(3, c)));
  }
  for (let i = 1; i < curva.length; i++) largo.push(largo[i - 1] + Math.hypot(curva[i][0] - curva[i - 1][0], curva[i][1] - curva[i - 1][1], curva[i][2] - curva[i - 1][2]));
  const paso = largo[largo.length - 1] / (cuantos - 1);
  const nudos = new Float32Array(cuantos * 6);
  const lecturas = new Float32Array(cuantos);
  for (let i = 0, j = 0; i < cuantos; i++) {
    while (j < curva.length - 2 && largo[j + 1] < i * paso) j++;
    const f = Math.min(Math.max((i * paso - largo[j]) / (largo[j + 1] - largo[j] || 1), 0), 1);
    const entre = (c: number) => curva[j][c] + (curva[j + 1][c] - curva[j][c]) * f;
    for (let c = 0; c < 6; c++) nudos[i * 6 + c] = entre(c);
    lecturas[i] = entre(6);
  }
  return { nudos, lecturas, paso };
}

/** De "#cdbbff" a tres números entre 0 y 1. Al compilar, los que se pueden quedan cortos: "#fff". */
const color = (hex: string) => {
  const largo = hex.trim().replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3");
  return [1, 3, 5].map((i) => parseInt(largo.slice(i, i + 2), 16) / 255);
};

/** Lo necesario para pintar en un lienzo. `lado` es -1 para lo que queda atrás y 1 para lo de adelante. */
function pincel(lienzo: HTMLCanvasElement, lado: 1 | -1, familia: string) {
  const gl = lienzo.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) throw new Error("Este navegador no tiene WebGL 2");
  const programa = gl.createProgram();
  for (const [tipo, fuente] of [[gl.VERTEX_SHADER, VERTICES], [gl.FRAGMENT_SHADER, FRAGMENTOS]] as const) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, fuente);
    gl.compileShader(s);
    gl.attachShader(programa, s);
  }
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(programa) ?? "No se pudo preparar la cinta");
  gl.useProgram(programa);

  const sitios = new Map<string, WebGLUniformLocation | null>();
  const u = (nombre: string) => {
    if (!sitios.has(nombre)) sitios.set(nombre, gl.getUniformLocation(programa, nombre));
    return sitios.get(nombre)!;
  };
  const bufer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bufer);
  let desde = 0;
  for (const [nombre, partes] of [["p", 3], ["n", 3], ["w", 3], ["sv", 2]] as const) {
    const sitio = gl.getAttribLocation(programa, nombre);
    gl.enableVertexAttribArray(sitio);
    gl.vertexAttribPointer(sitio, partes, gl.FLOAT, false, POR_VERTICE * 4, desde * 4);
    desde += partes;
  }

  const texturas = [0, 1].map((unidad) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unidad);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const nitida = gl.getExtension("EXT_texture_filter_anisotropic");
    if (nitida) gl.texParameterf(gl.TEXTURE_2D, nitida.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  });
  const estampar = (unidad: 0 | 1, dibujo: HTMLCanvasElement) => {
    gl.activeTexture(gl.TEXTURE0 + unidad);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, dibujo);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  gl.uniform1i(u("uCifras"), 0);
  gl.uniform1i(u("uNombre"), 1);
  gl.uniform1f(u("uLado"), lado);
  gl.enable(gl.BLEND);

  const cifras = document.createElement("canvas");
  cifras.width = 1000;
  cifras.height = LADO;
  const c = cifras.getContext("2d")!;
  c.font = `800 condensed 132px ${familia}`;
  c.fontStretch = "ultra-condensed";
  c.textAlign = "center";
  for (let i = 0; i < 10; i++) c.fillText(String(i), i * 100 + 50, 112);
  estampar(0, cifras);

  return {
    gl, u, estampar,
    soltar() {
      gl.deleteBuffer(bufer);
      gl.deleteProgram(programa);
      texturas.forEach((t) => gl.deleteTexture(t));
    },
  };
}

export class Cinta {
  /** Cuánto se mece sola, en píxeles. */
  onda = 3;
  /** Píxeles por segundo que corre sola. */
  deriva = 0;
  /** Superficie sobre la que cae la sombra de lo que pasa por delante. */
  mesa: Caja | null = null;

  private pinceles;
  private malla: Float32Array;
  /** Tramos seguidos de la malla que se ven: dónde empieza cada uno y cuántos puntos tiene. */
  private tramos: [desde: number, puntos: number][] = [];
  private reposo = new Float32Array(0);
  private lecturas = new Float32Array(0);
  private vivo: Float32Array;
  private desvio: Float32Array;
  private empuje: Float32Array;
  private paso = 0;
  private pasoMeta = 0;
  private hasta = 0;
  /** Hasta dónde debe llegar la punta cuando acompaña a la página. */
  private meta: number | null = null;
  private corre = 0;
  private velocidad = 0;
  private antes = 0;
  private largoNombre = 6;
  /** Nudo donde queda el nombre cuando nadie la toca. */
  private nudoNombre: number | null = null;
  private tiron: { de: number; a: number; desde: number; dura: number; curva: (t: number) => number; listo: () => void } | null = null;
  private encuadre: Encuadre = { ancho: 1, alto: 1, y: 0, ojoX: 0, ojoY: 0, densidad: 1 };

  constructor(private lienzos: readonly [atras: HTMLCanvasElement, delante: HTMLCanvasElement], private grosor: number, private cuantos: number, private familia: string) {
    this.pinceles = [pincel(lienzos[0], -1, familia), pincel(lienzos[1], 1, familia)] as const;
    this.vivo = new Float32Array(cuantos * 6);
    this.desvio = new Float32Array(cuantos * 3);
    this.empuje = new Float32Array(cuantos * 3);
    this.malla = new Float32Array((cuantos - 3) * (POR_TRAMO + 1) * 2 * POR_VERTICE);
    this.colorear();
  }

  /** Toma los colores de los tokens de la página. */
  colorear() {
    const token = getComputedStyle(this.lienzos[0]);
    for (const { gl, u } of this.pinceles) {
      gl.uniform3fv(u("uCinta"), color(token.getPropertyValue("--cinta")));
      gl.uniform3fv(u("uReves"), color(token.getPropertyValue("--cinta-reves")));
      gl.uniform3fv(u("uTinta"), color(token.getPropertyValue("--impresion")));
      gl.uniform3fv(u("uDecena"), color(token.getPropertyValue("--decena")));
    }
  }

  /** Cambia el recorrido. La cinta va sola desde donde está hasta el nuevo. */
  trazar({ guia, nombreEn }: Recorrido, deUna = !this.reposo.length) {
    const { nudos, lecturas, paso } = repartir(guia, this.cuantos);
    if (!deUna) for (let i = 0; i < this.cuantos; i++) for (let c = 0; c < 3; c++) this.desvio[i * 3 + c] += this.reposo[i * 6 + c] - nudos[i * 6 + c];
    this.reposo = nudos;
    this.lecturas = lecturas;
    this.pasoMeta = paso;
    if (deUna) this.paso = paso;

    this.nudoNombre = null;
    let cerca = Infinity;
    for (let i = 0; nombreEn && i < this.cuantos; i++) {
      const lejos = Math.hypot(nudos[i * 6] - nombreEn[0], nudos[i * 6 + 1] - nombreEn[1]);
      if (nudos[i * 6 + 2] > 0 && lejos < cerca) { cerca = lejos; this.nudoNombre = i; }
    }
  }

  nombrar(texto: string) {
    const lienzo = document.createElement("canvas");
    const fuente = `800 118px ${this.familia}`;
    const c = lienzo.getContext("2d")!;
    c.font = fuente;
    lienzo.width = Math.min(2048, Math.ceil(c.measureText(texto).width + 90));
    lienzo.height = LADO;
    c.font = fuente;
    c.fillText(texto, 45, 106, lienzo.width - 90);
    this.largoNombre = (lienzo.width / LADO) * 0.56;
    for (const { gl, u, estampar } of this.pinceles) {
      estampar(1, lienzo);
      gl.uniform1f(u("uLargoNombre"), this.largoNombre);
    }
  }

  encuadrar(e: Encuadre) {
    this.encuadre = e;
    for (const l of this.lienzos) {
      const [w, h] = [Math.round(e.ancho * e.densidad), Math.round(e.alto * e.densidad)];
      if (l.width !== w || l.height !== h) { l.width = w; l.height = h; }
    }
  }

  /** Desenrolla o recoge hasta una parte del largo (de 0 a 1). */
  extender(parte: number, dura: number, curva: (t: number) => number = lineal): Promise<void> {
    this.tiron?.listo();
    if (!dura) { this.hasta = parte; return Promise.resolve(); }
    return new Promise((listo) => { this.tiron = { de: this.hasta, a: parte, desde: 0, dura, curva, listo }; });
  }

  /** Desde ahora la punta va hasta donde llega la lectura de la página. Devuelve qué parte del largo es. */
  seguir(lectura: number): number {
    const l = this.lecturas;
    let i = 0;
    while (i < this.cuantos - 2 && l[i + 1] <= lectura) i++;
    const f = Math.min(Math.max((lectura - l[i]) / (l[i + 1] - l[i] || 1), 0), 1);
    return (this.meta = Math.min(Math.max((i + f - 1) / (this.cuantos - 3), 0), 1));
  }

  /** El nudo que en reposo queda más cerca de un punto. Sirve para colgar algo de la cinta. */
  nudoEn(x: number, y: number): number {
    let [cual, cerca] = [1, Infinity];
    for (let i = 1; i < this.cuantos - 1; i++) {
      const lejos = Math.hypot(this.reposo[i * 6] - x, this.reposo[i * 6 + 1] - y);
      if (lejos < cerca) [cual, cerca] = [i, lejos];
    }
    return cual;
  }

  /** Cuánto se apartó un nudo de su lugar, para que lo que cuelga lo acompañe. */
  movida(i: number): readonly [dx: number, dy: number] {
    const en = (c: number) => [i - 1, i, i + 1].reduce((s, n, k) => s + (this.vivo[n * 6 + c] - this.reposo[n * 6 + c]) * (k === 1 ? 4 : 1), 0) / 6;
    return [en(0), en(1)];
  }

  /** El lugar de la cinta que en reposo se ve justo en `x`, cerca de esa altura. Cuenta nudos y puede caer entre dos. */
  lugarEn(x: number, y: number): number {
    const nudo = this.nudoEn(x, y);
    let [cual, cerca] = [nudo, Infinity];
    for (let u = nudo - 3; u <= nudo + 3; u += 0.05) {
      const lejos = Math.abs(this.seVeEn(u, this.reposo)[0] - x);
      if (lejos < cerca) [cual, cerca] = [u, lejos];
    }
    return cual;
  }

  /** Dónde se ve un lugar de la cinta. Lo que está más cerca de quien mira se ve más grande y se corre al bajar la página. */
  seVeEn(lugar: number, cinta = this.vivo): readonly [x: number, y: number] {
    const k = Math.min(Math.max(Math.floor(lugar) - 1, 0), this.cuantos - 4);
    const [p] = pesos(lugar - 1 - k);
    const en = (c: number) => p.reduce((s, peso, n) => s + peso * cinta[(k + n) * 6 + c], 0);
    const { ojoX, ojoY } = this.encuadre;
    const cerca = 1500 / (1500 - en(2));
    return [ojoX + (en(0) - ojoX) * cerca, ojoY + (en(1) - ojoY) * cerca];
  }

  /** ¿La punta ya pasó por ese lugar? */
  llego(lugar: number) { return this.hasta * (this.cuantos - 3) >= lugar - 1; }

  /** La hace correr de un tirón (px por segundo). */
  tirar(velocidad: number) { this.velocidad += velocidad; }

  /** Un golpe en un lugar: la fuerza es la velocidad con que se la toca. */
  empujar(x: number, y: number, dx: number, dy: number, radio = 150) {
    const fuerza = Math.hypot(dx, dy);
    for (let i = 0; i < this.cuantos; i++) {
      const cerca = 1 - Math.hypot(this.vivo[i * 6] - x, this.vivo[i * 6 + 1] - y) / radio;
      if (cerca <= 0) continue;
      this.empuje[i * 3] += dx * cerca * cerca;
      this.empuje[i * 3 + 1] += dy * cerca * cerca;
      this.empuje[i * 3 + 2] -= fuerza * cerca * cerca * 0.6;
    }
  }

  /** Un sacudón que recorre toda la cinta. */
  sacudir(fuerza = 620) {
    for (let i = 0; i < this.cuantos; i++) {
      this.empuje[i * 3 + 1] += Math.sin(i * 0.9) * fuerza;
      this.empuje[i * 3] += Math.cos(i * 0.7) * fuerza * 0.5;
    }
  }

  soltar() { this.tiron?.listo(); this.pinceles.forEach((p) => p.soltar()); }

  /** Avanza el movimiento y dibuja. Con `quieta` solo dibuja, ya extendida y en su lugar. */
  cuadro(ahora: number, quieta = false) {
    const real = quieta ? 0 : Math.min((ahora - (this.antes || ahora)) / 1000, 0.5);
    const dt = Math.min(real, 0.05); // con un paso más largo, los resortes se disparan
    this.antes = ahora;
    if (quieta) { this.desvio.fill(0); this.paso = this.pasoMeta; this.corre = this.reglaCentrada(); }
    else {
      const pasos = Math.ceil(dt * 120);
      for (let i = 0; i < pasos; i++) this.mover(dt / pasos);
      this.correr(dt, real, ahora);
    }
    this.tejer(quieta ? 0 : ahora / 1000);
    this.pintar();
  }

  private mover(dt: number) {
    const { desvio: d, empuje: e } = this;
    const fin = d.length - 3;
    for (let i = 0; i < d.length; i++) {
      const izq = i >= 3 ? d[i - 3] : d[i];
      const der = i < fin ? d[i + 3] : d[i];
      e[i] += (-58 * d[i] + 420 * (izq + der - 2 * d[i]) - 4.2 * e[i]) * dt;
    }
    for (let i = 0; i < d.length; i++) d[i] += e[i] * dt;
  }

  private correr(dt: number, real: number, ahora: number) {
    this.paso += (this.pasoMeta - this.paso) * Math.min(dt * 9, 1);
    this.velocidad += (this.deriva - this.velocidad) * Math.min(dt * 5, 1);
    this.corre += this.velocidad * dt;
    if (this.nudoNombre !== null && Math.abs(this.velocidad) < 26) this.corre += (this.reglaCentrada() - this.corre) * Math.min(dt * 3.2, 1);

    const t = this.tiron;
    if (!t && this.meta === null) return;
    const antes = Math.floor(this.hasta * (this.cuantos - 3));
    if (t) {
      t.desde ||= ahora;
      const parte = Math.min((ahora - t.desde) / t.dura, 1);
      this.hasta = t.de + (t.a - t.de) * t.curva(parte);
      if (parte === 1) { this.tiron = null; t.listo(); }
    } else this.hasta += (this.meta! - this.hasta) * (1 - Math.exp(-real * 4.5)); // en un equipo lento llega igual de rápido, con menos cuadros
    // La punta va dando latigazos por donde pasa
    for (let i = antes; i < Math.floor(this.hasta * (this.cuantos - 3)); i++) {
      this.empuje[i * 3 + 1] += (i % 2 ? 1 : -1) * 70 - 60;
      this.empuje[i * 3 + 2] += 130;
    }
  }

  /** El corrimiento más cercano que deja el nombre en el punto elegido. */
  private reglaCentrada() {
    if (this.nudoNombre === null) return this.corre;
    const vuelta = (REGLA + this.largoNombre) * this.grosor;
    const base = -(REGLA + this.largoNombre / 2) * this.grosor - (this.nudoNombre - 1) * this.pasoMeta;
    return base + Math.round((this.corre - base) / vuelta) * vuelta;
  }

  private tejer(t: number) {
    const { reposo, vivo, desvio, cuantos, onda } = this;
    for (let i = 0; i < cuantos; i++) {
      const o = i * 6;
      vivo[o] = reposo[o] + desvio[i * 3];
      vivo[o + 1] = reposo[o + 1] + desvio[i * 3 + 1] + Math.sin(t * 0.9 + i * 0.42) * onda;
      vivo[o + 2] = reposo[o + 2] + desvio[i * 3 + 2] + Math.cos(t * 0.7 + i * 0.31) * onda * 2;
      vivo[o + 3] = reposo[o + 3];
      vivo[o + 4] = reposo[o + 4];
      vivo[o + 5] = reposo[o + 5];
    }
    // En una página larga casi toda la cinta queda fuera de la pantalla: esa parte no se calcula
    this.tramos = [];
    const ultimo = Math.min(Math.ceil(this.hasta * (cuantos - 3)), cuantos - 4);
    let puntos = 0;
    let seguido = false;
    for (let k = 0; k <= ultimo; k++) {
      if (!this.seVe(k)) { seguido = false; continue; }
      if (!seguido) this.tramos.push([puntos, 0]);
      for (let j = seguido ? 1 : 0; j <= POR_TRAMO; j++) { this.costura(k, j, puntos); puntos += 2; }
      const tramo = this.tramos[this.tramos.length - 1];
      tramo[1] = puntos - tramo[0];
      seguido = true;
    }
  }

  /** ¿El trozo entre los nudos k y k+3 cae dentro de lo que se está mirando? */
  private seVe(k: number) {
    const { ancho, alto, y } = this.encuadre;
    const { vivo } = this;
    let [izq, der, arriba, abajo] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = k; i < k + 4; i++) {
      izq = Math.min(izq, vivo[i * 6]);
      der = Math.max(der, vivo[i * 6]);
      arriba = Math.min(arriba, vivo[i * 6 + 1]);
      abajo = Math.max(abajo, vivo[i * 6 + 1]);
    }
    return der > -180 && izq < ancho + 180 && abajo > y - 180 && arriba < y + alto + 120;
  }

  /** Los dos bordes de la cinta en la muestra j del tramo k. */
  private costura(k: number, j: number, punto: number) {
    const { vivo, malla } = this;
    const { p, d } = PESOS[j];
    const o = k * 6;
    const en = (c: number, q: readonly number[]) => q[0] * vivo[o + c] + q[1] * vivo[o + 6 + c] + q[2] * vivo[o + 12 + c] + q[3] * vivo[o + 18 + c];
    let [tx, ty, tz] = [en(0, d), en(1, d), en(2, d)];
    const lt = Math.hypot(tx, ty, tz) || 1;
    tx /= lt; ty /= lt; tz /= lt;
    // El ancho es el eje pedido, enderezado para que quede a escuadra con el recorrido
    let [ax, ay, az] = [en(3, p), en(4, p), en(5, p)];
    const sobra = ax * tx + ay * ty + az * tz;
    ax -= sobra * tx; ay -= sobra * ty; az -= sobra * tz;
    const la = Math.hypot(ax, ay, az) || 1;
    ax /= la; ay /= la; az /= la;
    const semi = this.grosor / 2;
    const s = (k + j / POR_TRAMO) * this.paso;
    const [x, y, z] = [en(0, p), en(1, p), en(2, p)];
    let v = punto * POR_VERTICE;
    for (const lado of [-1, 1]) {
      malla[v++] = x; malla[v++] = y; malla[v++] = z;
      malla[v++] = ty * az - tz * ay; malla[v++] = tz * ax - tx * az; malla[v++] = tx * ay - ty * ax;
      malla[v++] = ax * semi; malla[v++] = ay * semi; malla[v++] = az * semi;
      malla[v++] = s; malla[v++] = lado;
    }
  }

  private pintar() {
    const { encuadre: e, mesa, tramos } = this;
    const fin = tramos.length ? tramos[tramos.length - 1][0] + tramos[tramos.length - 1][1] : 0;
    const usada = this.malla.subarray(0, fin * POR_VERTICE);
    this.pinceles.forEach(({ gl, u }, i) => {
      const adelante = i === 1;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bufferData(gl.ARRAY_BUFFER, usada, gl.DYNAMIC_DRAW);
      const pasar = () => tramos.forEach(([desde, puntos]) => gl.drawArrays(gl.TRIANGLE_STRIP, desde, puntos));
      gl.uniform2f(u("uTam"), e.ancho, e.alto);
      gl.uniform2f(u("uOjo"), e.ojoX, e.ojoY);
      gl.uniform1f(u("uDesdeY"), e.y);
      gl.uniform1f(u("uUnidad"), this.grosor);
      gl.uniform1f(u("uCorre"), this.corre);
      gl.uniform1f(u("uHasta"), this.hasta >= 1 ? 1e7 : this.hasta * (this.cuantos - 3) * this.paso);

      if (!adelante || mesa) {
        if (adelante && mesa) {
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(mesa.x * e.densidad, (e.alto - (mesa.y - e.y) - mesa.alto) * e.densidad, mesa.ancho * e.densidad, mesa.alto * e.densidad);
        }
        // Con MAX, donde la cinta se cruza la sombra no se oscurece dos veces
        gl.disable(gl.DEPTH_TEST);
        gl.blendEquation(gl.MAX);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniform1i(u("uSombra"), 1);
        gl.uniform1f(u("uPlano"), adelante ? 0 : -210);
        gl.uniform1f(u("uFuerza"), 0.36);
        pasar();
        gl.disable(gl.SCISSOR_TEST);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(u("uSombra"), 0);
      pasar();
    });
  }
}
