// La portada del inicio, en WebGL: un cuaderno en 3D dicho con la grilla de puntos del encabezado.
// La escena se dibuja aparte, chiquita y sin mostrarse; cada punto de la grilla mira qué tiene atrás
// y crece, brilla o toma color. Los puntos nunca se mueven de su lugar.
// Todo lo mueven las olas que cruzan la grilla: una blanca descubre el cuaderno, una verde sube y anota
// lo que entra, una roja baja y anota lo que sale. Después la hoja da la vuelta al espiral, queda atrás, y vuelve a empezar.
// Usa grano, NUCLEO, ALCANCE, RITMO y MINIMO de importe.js.
// ---- tocar estos valores ----
// las luces del fondo
const BRILLO_FONDO = 0.42; // cuánto alumbran: 0 = nada, 1 = al máximo
const TAMANO_FONDO = 1; // agranda o achica todas las luces juntas
// una por renglón: [a lo ancho (0 izquierda, 1 derecha), a lo alto (0 arriba, 1 abajo),
//   radio en puntos, fuerza, estirada (1 = redonda), inclinación en radianes]
const LUCES = [
  [0.05, 0.86, 22, 1, 2.1, -0.5], // la grande, abajo a la izquierda
  [0.98, 0.12, 14, 0.9, 1.7, -0.75],
  [0.74, 0.62, 12, 0.5, 1.5, 0.35], // pasa por detrás del cuaderno
  [0.2, 0.24, 6, 0.55, 1, 0],
  [0.9, 0.9, 4, 0.85, 1, 0],
  [0.42, 0.07, 2.5, 0.7, 1, 0],
  [0.62, 0.95, 7, 0.35, 2.4, 0.1],
];
// la postura del cuaderno
const GIRO = -0.3; // girado sobre la mesa: 0 = derecho
const RECOSTADO = 0.74; // 0 = de frente, 1.5 = acostado
const ABRE = 1.9; // segundos que tarda la ola blanca
const ARRANCA = 1.2; // cuándo empieza la primera vuelta
const VUELTA = 5.7; // segundos de cada vuelta; lo que sigue se cuenta desde que empieza
const OLA = 2.1; // segundos que tarda una ola en cruzar
const ROJA = 1.65; // cuándo baja la roja
const PASA = 3.55; // cuándo se levanta la hoja
const DURA = 2; // segundos que tarda en pasar
const ALZA = 0.2; // cuánto levanta el papel cada ola
const PILA = 5; // las hojas que quedan abajo de la que pasa: dan el espesor
const LENTE = 4; // más grande = menos deformado
const CENTRO = 0.46; // el medio de la hoja, contando desde el espiral
const ANILLOS = 11; // los del espiral
const COLUMNAS = 78; // puntos a lo ancho en el teléfono
const RENGLONES = 7; // lo anotado en cada hoja
const FINO = 4; // cuántas muestras por lado toma cada punto: más = movimiento más suave
const MOTAS = 70; // luces sueltas que suben de las hojas

// cuántos casilleros hace que pasó cada ola (blanca, verde, roja) por un lugar de la pantalla
const OLAS = `
precision highp float;
uniform vec3 olas;
uniform vec2 casilleros;
uniform float tiempo;
vec3 pasaron(vec2 uv) {
  float x = uv.x * casilleros.x;
  float onda = 2.6 * sin(x * 0.13 + tiempo * 0.9) + 1.5 * sin(x * 0.29 - tiempo * 0.6);
  return olas + onda - vec3(uv.y, uv.y, 1.0 - uv.y) * casilleros.y;
}`;
// la hoja es una lámina que se dobla sin estirarse: se suma su pendiente desde el lomo
const DOBLEZ = `
precision highp float;
uniform float avance; // de la hoja 1, la que pasa; la 0 ya está atrás y las demás esperan
uniform vec4 camara; // giro, inclinación, distancia, alto / ancho
uniform float corrido;
uniform vec4 crestas; // dónde está cada ola sobre la mesa, y cuánto levanta: verde, roja
const float LENTE = ${LENTE}.0;
float pendiente(float u, float v, float p) {
  float reposo = 0.16 * exp(-4.0 * u) - 0.02;
  float q = clamp(p * 1.25 - 0.25 * (1.0 - u) + 0.16 * (0.5 - v) * sin(3.14159 * p), 0.0, 1.0);
  return mix(reposo, 6.28318 - reposo, q * q * (3.0 - 2.0 * q));
}
float avanceDe(float hoja) {
  return hoja < 0.5 ? 1.0 : hoja > 1.5 ? 0.0 : avance;
}
// el papel sube con la ola que le pasa por abajo; y es la pendiente
vec2 cresta(vec3 m, float u) {
  float y = (m.x - ${CENTRO}) * sin(camara.x) + m.y * cos(camara.x), suelta = smoothstep(0.0, 0.5, u);
  vec2 d = (vec2(y) - crestas.xz) / 0.3, g = crestas.yw * exp(-d * d) * suelta;
  return vec2(g.x + g.y, dot(g, -2.0 * d / 0.3));
}
vec3 doblar(float u, float v, float hoja, out float angulo) {
  float p = avanceDe(hoja), paso = u / 14.0;
  // la hoja no nace del centro: cuelga del espiral
  float raiz = pendiente(0.0, v, p);
  vec2 lugar = 0.02 * vec2(cos(raiz), sin(raiz));
  for (int i = 0; i < 14; i++) {
    float a = pendiente((float(i) + 0.5) * paso, v, p);
    lugar += paso * vec2(cos(a), sin(a));
  }
  angulo = pendiente(u, v, p);
  // la que da la vuelta termina abajo de todas
  float pila = -mix(hoja - 1.0, hoja + ${PILA + 1}.0, p) * 0.011;
  return vec3(lugar.x, (v - 0.5) * 1.36, lugar.y + pila);
}
vec4 mirar(vec3 m) {
  m.x -= ${CENTRO};
  float cg = cos(camara.x), sg = sin(camara.x), ci = cos(camara.y), si = sin(camara.y);
  vec2 g = vec2(m.x * cg - m.y * sg, m.x * sg + m.y * cg);
  float w = camara.z + g.y * si - m.z * ci;
  return vec4(LENTE * g.x * camara.w, LENTE * (g.y * ci + m.z * si) + corrido * w,
    (w * 1.02 - 1.01), w);
}
`;
const PAPEL_V = `${DOBLEZ}
attribute vec3 a; // u, v, hoja
varying vec3 normal, lugar, hoja;
void main() {
  float angulo;
  lugar = doblar(a.x, a.y, a.z, angulo);
  vec2 alza = cresta(lugar, a.x);
  lugar.z += alza.x;
  normal = vec3(-sin(angulo), -alza.y * sign(cos(angulo)), cos(angulo));
  hoja = a;
  gl_Position = mirar(lugar);
}`;
const PAPEL_F = `${OLAS}
uniform float ciclo;
uniform vec3 ojo;
varying vec3 normal, lugar, hoja;
float azar(float a, float b) { return fract(sin(a * 12.9898 + b * 78.233) * 43758.5453); }
void main() {
  vec3 n = normalize(normal), v = normalize(ojo - lugar), l = vec3(-0.48, 0.42, 0.77);
  float lado = dot(n, v) < 0.0 ? -1.0 : 1.0;
  n *= lado;
  float d = max(0.0, dot(n, l)), s = pow(max(0.0, dot(n, normalize(l + v))), 12.0);
  float lomo = smoothstep(-0.05, 0.12, hoja.x);
  float papel = 0.045 + 0.19 * d * d * (0.35 + 0.65 * lomo) + 0.2 * s * (0.3 + 0.7 * lomo);
  // el canto agarra luz y dibuja el contorno
  vec2 esquina = vec2(1.0 - hoja.x, min(hoja.y, 1.0 - hoja.y) * 1.36), falta = max(0.09 - esquina, 0.0);
  float borde = falta.x > 0.0 && falta.y > 0.0 ? 0.09 - length(falta) : min(esquina.x, esquina.y);
  // esquinas redondeadas y agujeros para el espiral
  float agujero = length(vec2(hoja.x - 0.045, (fract(hoja.y * ${ANILLOS}.0) - 0.5) * 1.36 / ${ANILLOS}.0));
  if (borde < 0.0 || agujero < 0.015) discard;
  papel += 0.34 * (1.0 - smoothstep(0.008, 0.022, borde)) * (0.6 + 0.4 * d);
  // la hoja que está en el aire se ve a trasluz
  papel += 0.2 * (1.0 - abs(normalize(normal).z)) * step(0.5, hoja.z) * step(hoja.z, 1.5) * lomo;
  vec3 c = papel * vec3(0.91, 0.95, 0.92);
  vec3 hace = pasaron(gl_FragCoord.xy / (casilleros * ${FINO}.0));

  // ---- lo anotado: un nombre y un importe por renglón
  float numero = floor(hoja.z + 0.5), pagina = numero + ciclo;
  float x = lado > 0.0 ? hoja.x : 1.0 - hoja.x;
  float y = ((1.0 - hoja.y) - 0.09) / 0.84 * ${RENGLONES}.0, renglon = floor(y);
  float alto = fract(y);
  // los renglones impresos
  if (y > -0.2 && y < ${RENGLONES}.2 && alto > 0.86 && hoja.x > 0.11) c *= 1.45;
  if (y > 0.0 && y < ${RENGLONES}.0 && alto > 0.27 && alto < 0.73) {
    float nombre = 0.15 + 0.18 + 0.24 * azar(pagina + 1.0, renglon + 2.0);
    float importe = 0.86 - 0.11 - 0.14 * azar(renglon + 3.0, pagina + 11.0);
    float cual = x > 0.15 && x < nombre ? 1.0 : x > importe && x < 0.86 ? 2.0 : 0.0;
    if (cual > 0.5) {
      bool entra = renglon < 0.5 || azar(pagina + 5.0, renglon + 21.0) < 0.4;
      // cada ola anota lo suyo al pasar; las hojas que vienen están en blanco
      float actual = numero == 1.0 && lado > 0.0 ? 1.0 : 0.0;
      float desde = entra ? hace.y : hace.z;
      float puesta = actual * smoothstep(0.0, 2.5, desde), chispa = exp(-max(desde, 0.0) / 9.0);
      vec3 tono = cual < 1.5 ? vec3(0.62, 0.64, 0.62) : entra ? vec3(0.0, 0.86, 0.5) : vec3(1.0, 0.33, 0.35);
      c = mix(c, tono * (0.55 + 0.45 * d) * (1.0 + 0.9 * chispa), puesta);
    }
  }
  gl_FragColor = vec4(c * smoothstep(0.0, 7.0, hace.x), 1.0);
}`;
const ANILLO_V = `${DOBLEZ}
attribute vec3 a; // vuelta del anillo, vuelta del alambre, altura
varying vec3 normal;
void main() {
  vec2 r = vec2(cos(a.x), sin(a.x));
  normal = vec3(r.x * cos(a.y), sin(a.y), r.y * cos(a.y));
  gl_Position = mirar(vec3(0.0, a.z, 0.012) + vec3(r.x, 0.0, r.y) * 0.065 + normal * 0.016);
}`;
const ANILLO_F = `${OLAS}
varying vec3 normal;
void main() {
  float d = max(0.0, dot(normalize(normal), vec3(-0.48, 0.42, 0.77)));
  float prende = smoothstep(0.0, 7.0, pasaron(gl_FragCoord.xy / (casilleros * ${FINO}.0)).x);
  gl_FragColor = vec4(vec3(0.91, 0.95, 0.92) * (0.5 + 0.5 * d) * prende, 1.0);
}`;
const MOTA_V = `${DOBLEZ}
attribute vec4 a; // x, y, fase, tono
uniform float tiempo, prende, alto;
varying vec4 color;
void main() {
  float vida = fract(tiempo / (9.0 + 7.0 * fract(a.z * 7.3)) + a.z);
  vec3 m = vec3(a.x + 0.10 * sin(tiempo * 0.5 + a.z * 40.0), a.y + 0.08 * cos(tiempo * 0.4 + a.z * 70.0),
    0.1 + vida * 1.1);
  vec4 p = mirar(m);
  float borroso = abs(p.w - camara.z + 0.1) / camara.z * 7.5, grande = 1.0 + borroso * borroso;
  vec3 tono = a.w < 0.4 ? vec3(0.91, 0.92, 0.905) : a.w < 0.75 ? vec3(0.0, 0.78, 0.45) : vec3(1.0, 0.32, 0.34);
  float f = smoothstep(0.0, 0.2, vida) * (1.0 - smoothstep(0.45, 1.0, vida));
  color = vec4(tono * f * 0.6 * prende * (1.0 - smoothstep(1.2, 1.7, grande)), 0.0);
  gl_Position = p;
  gl_PointSize = LENTE * alto * 0.5 / p.w * 0.03 * min(grande, 1.5);
}`;
const GRILLA_V = `${OLAS}
attribute vec4 a; // x, y, radio, fuerza
attribute vec3 b; // vivo, ritmo, fase
uniform vec2 medida, celda; // celda: lo que mide un casillero, de 0 a 1
uniform float quieto, paso;
uniform sampler2D escena;
varying vec4 color;
void main() {
  vec2 uv = vec2(a.x / medida.x, 1.0 - a.y / medida.y);
  // el promedio de lo que hay justo atrás: por eso crecen y se achican sin saltos
  vec4 atras = vec4(0.0);
  for (int i = 0; i < ${FINO}; i++)
    for (int j = 0; j < ${FINO}; j++)
      atras += texture2D(escena, uv + celda * ((vec2(float(i), float(j)) + 0.5) / ${FINO}.0 - 0.5));
  atras /= ${FINO * FINO}.0;
  // y la luz que derraman los vecinos
  vec4 cerca = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float g = float(i) * 0.7854 + 0.3;
    vec2 h = vec2(cos(g), sin(g)) * celda;
    cerca += texture2D(escena, uv + h * 1.8) * 0.085 + texture2D(escena, uv + h * 3.6) * 0.04;
  }
  float u = (tiempo + ${RITMO}.0 * b.z * 2.0) / (${RITMO}.0 * b.y);
  float ola = quieto > 0.5 ? 0.7 : 0.5 - 0.5 * cos(3.14159 * u);
  float respira = quieto > 0.5 ? 1.0 : 1.38 * (${MINIMO}.0 + (1.0 - ${MINIMO}.0) * ola);
  // el fondo se aparta del cuaderno para que se lea la silueta
  float libre = (1.0 - atras.a) * (1.0 - 0.8 * min(1.0, cerca.a));
  vec3 hace = pasaron(uv);
  float fondo = a.w * mix(1.0, respira, b.x) * libre * smoothstep(0.0, 7.0, hace.x);
  // las olas: adelante crecen rápido y atrás se apagan de a poco
  vec3 k = hace / mix(vec3(13.0), vec3(3.0), step(hace, vec3(0.0)));
  float lado = (uv.x - 0.5) * casilleros.x / 62.0;
  vec3 f = exp(-k * k) * exp(-lado * lado);
  // se derrama solo el color de lo anotado, no el gris del papel
  float gris = min(cerca.r, min(cerca.g, cerca.b));
  vec3 luz = atras.rgb + (cerca.rgb - gris * 0.85) * 0.55;
  luz += (vec3(0.85, 0.9, 0.87) * f.x * 0.45 + vec3(0.0, 0.72, 0.42) * f.y + vec3(1.0, 0.32, 0.34) * f.z * 0.9)
    * mix(1.0, 0.45, atras.a) * mix(0.75, 1.0, ola);
  float l = max(luz.r, max(luz.g, luz.b));
  float radio = (0.1 + 0.37 * pow(min(l, 1.0), 0.6)) * paso * ${ALCANCE};
  color = vec4(luz / max(l, 0.001) * pow(l, 0.8) * 1.15 * mix(0.8, 1.05, ola) + fondo, 0.0);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 2.0 * mix(a.z, radio, smoothstep(0.0, 0.06, max(l - fondo * 0.5, atras.a * 0.06)));
}`;
// el mismo resplandor que el sello del encabezado
const BRILLO_F = `
precision mediump float;
varying vec4 color;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float s = d < ${NUCLEO} ? mix(1.0, 0.95, d / ${NUCLEO})
    : d < 0.58 ? mix(0.95, 0.4, (d - ${NUCLEO}) / (0.58 - ${NUCLEO}))
    : d < 0.78 ? mix(0.4, 0.12, (d - 0.58) / 0.2)
    : max(0.0, 0.12 * (1.0 - d) / 0.22);
  float h = pow(max(0.0, 1.0 - d), 2.2);
  gl_FragColor = vec4(color.rgb * mix(s, h, color.a), 1.0);
}`;

// dos triángulos hacen un cuadrado
const CUADRO = [
  [0, 0],
  [1, 0],
  [0, 1],
  [0, 1],
  [1, 0],
  [1, 1],
];

function portada(lienzo) {
  const gl = lienzo.getContext('webgl', { alpha: false, antialias: false });
  // la grilla lee la escena desde cada punto, y algún teléfono viejo no puede
  if (!gl?.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) {
    lienzo.parentElement.classList.add('sin-dibujo');
    return;
  }
  const calma = matchMedia('(prefers-reduced-motion: reduce)'),
    limitar = (v) => Math.min(1, Math.max(0, v)),
    suave = (t) => t * t * (3 - 2 * t),
    // un empujón que se va frenando, como algo apoyado en la mesa
    empuje = (t) => (t > 0 ? Math.exp(-2.4 * t) * Math.sin(4.6 * t) : 0),
    FIN = ARRANCA + PASA - 0.1; // con las dos olas ya pasadas

  function programa(vertices, fragmentos) {
    const p = gl.createProgram();
    for (const [tipo, texto] of [
      [gl.VERTEX_SHADER, vertices],
      [gl.FRAGMENT_SHADER, fragmentos],
    ]) {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, texto);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      console.error(gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)) + '');
    const lugares = {};
    return {
      p,
      // los nombres que un programa no usa se ignoran solos
      u: (nombre) => (lugares[nombre] ??= gl.getUniformLocation(p, nombre)),
    };
  }
  // partes: cuántos números lleva cada atributo
  function tira(datos, partes) {
    const buffer = gl.createBuffer(),
      ancho = partes.reduce((n, x) => n + x, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(datos), gl.STATIC_DRAW);
    return { buffer, partes, ancho, cuantos: datos.length / ancho };
  }
  function dibujar({ p }, t, modo) {
    gl.bindBuffer(gl.ARRAY_BUFFER, t.buffer);
    let desde = 0;
    t.partes.forEach((n, i) => {
      const lugar = gl.getAttribLocation(p, 'ab'[i]);
      gl.enableVertexAttribArray(lugar);
      gl.vertexAttribPointer(lugar, n, gl.FLOAT, false, t.ancho * 4, desde * 4);
      desde += n;
    });
    gl.drawArrays(modo, 0, t.cuantos);
    t.partes.forEach((n, i) => gl.disableVertexAttribArray(gl.getAttribLocation(p, 'ab'[i])));
  }

  const papel = [],
    motas = [];
  // las de más abajo dan el espesor
  for (let hoja = 0; hoja <= PILA + 1; hoja++)
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 6; j++)
        for (const [x, y] of CUADRO) papel.push((i + x) / 32, (j + y) / 6, hoja);
  const alambre = [];
  for (let n = 0; n < ANILLOS; n++)
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 6; j++)
        for (const [x, y] of CUADRO)
          alambre.push(
            ((i + x) / 24) * 2 * Math.PI,
            ((j + y) / 6) * 2 * Math.PI,
            ((n + 0.5) / ANILLOS - 0.5) * 1.36,
          );
  for (let i = 0; i < MOTAS; i++)
    motas.push(
      CENTRO + (grano(i, 3) - 0.5) * 1.8,
      (grano(i, 9) - 0.5) * 1.5,
      grano(i, 17),
      grano(i, 29),
    );
  const pPapel = programa(PAPEL_V, PAPEL_F),
    pAnillo = programa(ANILLO_V, ANILLO_F),
    pMota = programa(MOTA_V, BRILLO_F),
    pGrilla = programa(GRILLA_V, BRILLO_F),
    tPapel = tira(papel, [3]),
    tAnillos = tira(alambre, [3]),
    tMotas = tira(motas, [4]),
    // donde se dibuja la escena antes de pasarla a puntos
    escena = gl.createTexture(),
    fondura = gl.createRenderbuffer(),
    aparte = gl.createFramebuffer(),
    chica = [1, 1],
    celda = [1, 1],
    casilleros = [1, 1];
  let tGrilla,
    cuadro = 0,
    antes = 0,
    reloj = 0, // en segundos; solo corre mientras se ve
    aLaVista = false;

  // la grilla del encabezado, con sus mismas manchas agrandadas para llenar la portada
  function armarGrilla(ancho, alto, dpr) {
    const paso = Math.min(7, Math.max(4.4, ancho / COLUMNAS)),
      datos = [],
      columnas = Math.ceil(ancho / paso),
      filas = Math.ceil(alto / paso);
    celda[0] = paso / ancho;
    celda[1] = paso / alto;
    casilleros[0] = columnas;
    casilleros[1] = filas;
    chica[0] = columnas * FINO;
    chica[1] = filas * FINO;
    gl.bindTexture(gl.TEXTURE_2D, escena);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ...chica, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindRenderbuffer(gl.RENDERBUFFER, fondura);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, ...chica);
    gl.bindFramebuffer(gl.FRAMEBUFFER, aparte);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, escena, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fondura);
    for (let y = 0; y < filas; y++)
      for (let i = 0; i < columnas; i++) {
        let l = 0;
        for (const [lx, ly, radio, fuerza, estira, angulo] of LUCES) {
          const dx = i - lx * columnas,
            dy = y - ly * filas,
            largo = (dx * Math.cos(angulo) + dy * Math.sin(angulo)) / estira,
            ancho = dy * Math.cos(angulo) - dx * Math.sin(angulo),
            // el borde se deshace en vez de ser un óvalo prolijo
            borde = 1 + 0.25 * Math.sin(i * 0.31 + y * 0.17) * Math.sin(y * 0.23 - i * 0.11),
            d = (Math.hypot(largo, ancho) / (radio * TAMANO_FONDO)) * borde;
          l = Math.max(l, fuerza * Math.exp(-d * d));
        }
        const vivo = l > 0.15;
        datos.push(
          (i + 0.5) * paso * dpr,
          (y + 0.5) * paso * dpr,
          (0.13 + 0.33 * l) * paso * dpr * (vivo ? ALCANCE : 1.3),
          0.05 + BRILLO_FONDO * l * (0.6 + 1.1 * grano(i, y)),
          vivo ? 1 : 0,
          0.6 + 0.8 * grano(y, i),
          grano(i + 31, y + 17),
        );
      }
    if (tGrilla) gl.deleteBuffer(tGrilla.buffer);
    tGrilla = tira(datos, [4, 3]);
  }
  function pintar() {
    const s = calma.matches ? FIN : reloj,
      w = lienzo.width,
      h = lienzo.height,
      vuelta = Math.max(0, Math.floor((s - ARRANCA) / VUELTA)),
      t = s - ARRANCA - vuelta * VUELTA, // lo que va de esta vuelta
      llega = 1 - (1 - limitar(s / 2.4)) ** 3,
      hoja = limitar((t - PASA) / DURA),
      giro = GIRO - 0.3 * (1 - llega) + 0.03 * Math.sin(s * 0.4) + 0.1 * empuje(t - PASA),
      inclina =
        RECOSTADO + 0.3 * (1 - llega) + -0.09 * empuje(t - 0.5) + 0.09 * empuje(t - ROJA - 0.5),
      // entra entero a lo ancho en el teléfono y a lo alto en la computadora
      lejos = LENTE * Math.max((0.84 * h) / w, 0.92) * (1 + 0.18 * (1 - llega)),
      // se levanta con ganas, pasa rápido y cae
      avance = suave(hoja) * 0.6 + hoja * hoja * 0.4,
      frente = (c) => (c > 0 ? -8 + suave(limitar(c)) * (casilleros[1] + 52) : -200),
      blanca = calma.matches ? 400 : frente((s - 0.1) / ABRE),
      verde = frente(t / OLA),
      roja = frente((t - ROJA) / OLA),
      // de la pantalla a la mesa
      mesa = (f) => (((f - 3) / casilleros[1]) * 2 - 1) * (lejos / LENTE / Math.cos(inclina));
    const ojo = [
      CENTRO - Math.sin(giro) * Math.sin(inclina) * lejos,
      -Math.cos(giro) * Math.sin(inclina) * lejos,
      Math.cos(inclina) * lejos,
    ];
    const usar = (q) => {
      gl.useProgram(q.p);
      gl.uniform1f(q.u('avance'), avance);
      gl.uniform4f(q.u('camara'), giro, inclina, lejos, h / w);
      gl.uniform3fv(q.u('ojo'), ojo);
      gl.uniform2f(q.u('medida'), w, h);
      gl.uniform1f(q.u('corrido'), 0);
      gl.uniform1f(q.u('tiempo'), s);
      gl.uniform1f(q.u('prende'), limitar(s / ABRE));
      gl.uniform1f(q.u('alto'), chica[1]);
      gl.uniform2fv(q.u('celda'), celda);
      gl.uniform1f(q.u('paso'), celda[0] * w);
      gl.uniform1f(q.u('quieto'), calma.matches ? 1 : 0);
      gl.uniform1f(q.u('ciclo'), vuelta % 40);
      gl.uniform3f(q.u('olas'), blanca, verde, roja);
      gl.uniform2fv(q.u('casilleros'), casilleros);
      gl.uniform4f(q.u('crestas'), mesa(verde), ALZA, -mesa(roja), ALZA);
    };
    // primero la escena, aparte
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, aparte);
    gl.viewport(0, 0, ...chica);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    usar(pPapel);
    dibujar(pPapel, tPapel, gl.TRIANGLES);
    usar(pAnillo);
    dibujar(pAnillo, tAnillos, gl.TRIANGLES);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    usar(pMota);
    dibujar(pMota, tMotas, gl.POINTS);
    // después la grilla, que la va leyendo
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, escena);
    gl.viewport(0, 0, w, h);
    gl.clearColor(13 / 255, 15 / 255, 14 / 255, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE);
    usar(pGrilla);
    dibujar(pGrilla, tGrilla, gl.POINTS);
  }
  function girar(ms) {
    cuadro = requestAnimationFrame(girar);
    const dt = Math.min(0.05, Math.max(0, ms - antes) / 1000);
    antes = ms;
    reloj += dt;
    pintar();
  }
  function andar() {
    cancelAnimationFrame(cuadro);
    cuadro = 0;
    if (!aLaVista || !tGrilla) return;
    if (calma.matches) pintar();
    else {
      antes = performance.now();
      cuadro = requestAnimationFrame(girar);
    }
  }
  new ResizeObserver(() => {
    const ancho = lienzo.clientWidth,
      alto = lienzo.clientHeight,
      dpr = Math.min(devicePixelRatio || 1, 2);
    if (!ancho || !alto) return;
    lienzo.width = Math.round(ancho * dpr);
    lienzo.height = Math.round(alto * dpr);
    armarGrilla(ancho, alto, dpr);
    pintar();
    andar();
  }).observe(lienzo);
  new IntersectionObserver(([e]) => {
    aLaVista = e.isIntersecting;
    andar();
  }).observe(lienzo);
  calma.addEventListener('change', andar);
}
