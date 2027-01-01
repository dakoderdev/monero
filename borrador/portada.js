const BRILLO_FONDO = 0.42;
const TAMANO_FONDO = 1;
const LUCES = [
  [0.05, 0.86, 22, 1, 2.1, -0.5],
  [0.98, 0.12, 14, 0.9, 1.7, -0.75],
  [0.74, 0.62, 12, 0.5, 1.5, 0.35],
  [0.2, 0.24, 6, 0.55, 1, 0],
  [0.9, 0.9, 4, 0.85, 1, 0],
  [0.42, 0.07, 2.5, 0.7, 1, 0],
  [0.62, 0.95, 7, 0.35, 2.4, 0.1],
].map(
  ([desdeLaIzquierda, desdeArriba, radioEnPuntos, fuerza, estirada, inclinacionEnRadianes]) => ({
    desdeLaIzquierda,
    desdeArriba,
    radioEnPuntos,
    fuerza,
    estirada,
    inclinacionEnRadianes,
  }),
);
const GIRO_SOBRE_LA_MESA = -0.3;
const RECOSTADO = 0.74;
const SEGUNDOS_OLA_BLANCA = 1.9;
const SEGUNDO_DE_LA_PRIMERA_VUELTA = 1.2;
const SEGUNDOS_POR_VUELTA = 5.7;
const SEGUNDOS_QUE_TARDA_UNA_OLA = 2.1;
const SEGUNDO_EN_QUE_BAJA_LA_ROJA = 1.65;
const SEGUNDO_EN_QUE_SE_LEVANTA_LA_HOJA = 3.55;
const SEGUNDOS_QUE_TARDA_LA_HOJA = 2;
const ALTURA_DEL_PAPEL_POR_OLA = 0.2;
const HOJAS_DEBAJO_DE_LA_QUE_PASA = 5;
const LENTE = 4;
const CENTRO_DE_LA_HOJA_DESDE_EL_ESPIRAL = 0.46;
const ANILLOS_DEL_ESPIRAL = 11;
const COLUMNAS_EN_EL_TELEFONO = 78;
const RENGLONES_POR_HOJA = 7;
const MUESTRAS_POR_LADO_DE_CADA_PUNTO = 4;
const MOTAS_DE_LUZ = 70;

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
const DOBLEZ = `
precision highp float;
uniform float avance;
uniform vec4 camara;
uniform float corrido;
uniform vec4 crestas;
const float LENTE = ${LENTE}.0;
float pendiente(float u, float v, float p) {
  float reposo = 0.16 * exp(-4.0 * u) - 0.02;
  float q = clamp(p * 1.25 - 0.25 * (1.0 - u) + 0.16 * (0.5 - v) * sin(3.14159 * p), 0.0, 1.0);
  return mix(reposo, 6.28318 - reposo, q * q * (3.0 - 2.0 * q));
}
float avanceDe(float hoja) {
  return hoja < 0.5 ? 1.0 : hoja > 1.5 ? 0.0 : avance;
}
vec2 cresta(vec3 m, float u) {
  float y = (m.x - ${CENTRO_DE_LA_HOJA_DESDE_EL_ESPIRAL}) * sin(camara.x) + m.y * cos(camara.x), suelta = smoothstep(0.0, 0.5, u);
  vec2 d = (vec2(y) - crestas.xz) / 0.3, g = crestas.yw * exp(-d * d) * suelta;
  return vec2(g.x + g.y, dot(g, -2.0 * d / 0.3));
}
vec3 doblar(float u, float v, float hoja, out float angulo) {
  float p = avanceDe(hoja), paso = u / 14.0;
  float raiz = pendiente(0.0, v, p);
  vec2 lugar = 0.02 * vec2(cos(raiz), sin(raiz));
  for (int i = 0; i < 14; i++) {
    float a = pendiente((float(i) + 0.5) * paso, v, p);
    lugar += paso * vec2(cos(a), sin(a));
  }
  angulo = pendiente(u, v, p);
  float pila = -mix(hoja - 1.0, hoja + ${HOJAS_DEBAJO_DE_LA_QUE_PASA + 1}.0, p) * 0.011;
  return vec3(lugar.x, (v - 0.5) * 1.36, lugar.y + pila);
}
vec4 mirar(vec3 m) {
  m.x -= ${CENTRO_DE_LA_HOJA_DESDE_EL_ESPIRAL};
  float cg = cos(camara.x), sg = sin(camara.x), ci = cos(camara.y), si = sin(camara.y);
  vec2 g = vec2(m.x * cg - m.y * sg, m.x * sg + m.y * cg);
  float w = camara.z + g.y * si - m.z * ci;
  return vec4(LENTE * g.x * camara.w, LENTE * (g.y * ci + m.z * si) + corrido * w,
    (w * 1.02 - 1.01), w);
}
`;
const PAPEL_V = `${DOBLEZ}
attribute vec3 a;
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
  vec2 esquina = vec2(1.0 - hoja.x, min(hoja.y, 1.0 - hoja.y) * 1.36), falta = max(0.09 - esquina, 0.0);
  float borde = falta.x > 0.0 && falta.y > 0.0 ? 0.09 - length(falta) : min(esquina.x, esquina.y);
  float agujero = length(vec2(hoja.x - 0.045, (fract(hoja.y * ${ANILLOS_DEL_ESPIRAL}.0) - 0.5) * 1.36 / ${ANILLOS_DEL_ESPIRAL}.0));
  if (borde < 0.0 || agujero < 0.015) discard;
  papel += 0.34 * (1.0 - smoothstep(0.008, 0.022, borde)) * (0.6 + 0.4 * d);
  papel += 0.2 * (1.0 - abs(normalize(normal).z)) * step(0.5, hoja.z) * step(hoja.z, 1.5) * lomo;
  vec3 c = papel * vec3(0.91, 0.95, 0.92);
  vec3 hace = pasaron(gl_FragCoord.xy / (casilleros * ${MUESTRAS_POR_LADO_DE_CADA_PUNTO}.0));

  float numero = floor(hoja.z + 0.5), pagina = numero + ciclo;
  float x = lado > 0.0 ? hoja.x : 1.0 - hoja.x;
  float y = ((1.0 - hoja.y) - 0.09) / 0.84 * ${RENGLONES_POR_HOJA}.0, renglon = floor(y);
  float alto = fract(y);
  if (y > -0.2 && y < ${RENGLONES_POR_HOJA}.2 && alto > 0.86 && hoja.x > 0.11) c *= 1.45;
  if (y > 0.0 && y < ${RENGLONES_POR_HOJA}.0 && alto > 0.27 && alto < 0.73) {
    float nombre = 0.15 + 0.18 + 0.24 * azar(pagina + 1.0, renglon + 2.0);
    float importe = 0.86 - 0.11 - 0.14 * azar(renglon + 3.0, pagina + 11.0);
    float cual = x > 0.15 && x < nombre ? 1.0 : x > importe && x < 0.86 ? 2.0 : 0.0;
    if (cual > 0.5) {
      bool entra = renglon < 0.5 || azar(pagina + 5.0, renglon + 21.0) < 0.4;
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
attribute vec3 a;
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
  float prende = smoothstep(0.0, 7.0, pasaron(gl_FragCoord.xy / (casilleros * ${MUESTRAS_POR_LADO_DE_CADA_PUNTO}.0)).x);
  gl_FragColor = vec4(vec3(0.91, 0.95, 0.92) * (0.5 + 0.5 * d) * prende, 1.0);
}`;
const MOTA_V = `${DOBLEZ}
attribute vec4 a;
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
attribute vec4 a;
attribute vec3 b;
uniform vec2 medida, celda;
uniform float quieto, paso;
uniform sampler2D escena;
varying vec4 color;
void main() {
  vec2 uv = vec2(a.x / medida.x, 1.0 - a.y / medida.y);
  vec4 atras = vec4(0.0);
  for (int i = 0; i < ${MUESTRAS_POR_LADO_DE_CADA_PUNTO}; i++)
    for (int j = 0; j < ${MUESTRAS_POR_LADO_DE_CADA_PUNTO}; j++)
      atras += texture2D(escena, uv + celda * ((vec2(float(i), float(j)) + 0.5) / ${MUESTRAS_POR_LADO_DE_CADA_PUNTO}.0 - 0.5));
  atras /= ${MUESTRAS_POR_LADO_DE_CADA_PUNTO * MUESTRAS_POR_LADO_DE_CADA_PUNTO}.0;
  vec4 cerca = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float g = float(i) * 0.7854 + 0.3;
    vec2 h = vec2(cos(g), sin(g)) * celda;
    cerca += texture2D(escena, uv + h * 1.8) * 0.085 + texture2D(escena, uv + h * 3.6) * 0.04;
  }
  float u = (tiempo + ${SEGUNDOS_POR_RESPIRO}.0 * b.z * 2.0) / (${SEGUNDOS_POR_RESPIRO}.0 * b.y);
  float ola = quieto > 0.5 ? 0.7 : 0.5 - 0.5 * cos(3.14159 * u);
  float respira = quieto > 0.5 ? 1.0 : 1.38 * (${LUZ_MINIMA_AL_RESPIRAR}.0 + (1.0 - ${LUZ_MINIMA_AL_RESPIRAR}.0) * ola);
  float libre = (1.0 - atras.a) * (1.0 - 0.8 * min(1.0, cerca.a));
  vec3 hace = pasaron(uv);
  float fondo = a.w * mix(1.0, respira, b.x) * libre * smoothstep(0.0, 7.0, hace.x);
  vec3 k = hace / mix(vec3(13.0), vec3(3.0), step(hace, vec3(0.0)));
  float lado = (uv.x - 0.5) * casilleros.x / 62.0;
  vec3 f = exp(-k * k) * exp(-lado * lado);
  float gris = min(cerca.r, min(cerca.g, cerca.b));
  vec3 luz = atras.rgb + (cerca.rgb - gris * 0.85) * 0.55;
  luz += (vec3(0.85, 0.9, 0.87) * f.x * 0.45 + vec3(0.0, 0.72, 0.42) * f.y + vec3(1.0, 0.32, 0.34) * f.z * 0.9)
    * mix(1.0, 0.45, atras.a) * mix(0.75, 1.0, ola);
  float l = max(luz.r, max(luz.g, luz.b));
  float radio = (0.1 + 0.37 * pow(min(l, 1.0), 0.6)) * paso * ${ALCANCE_DEL_RESPLANDOR};
  color = vec4(luz / max(l, 0.001) * pow(l, 0.8) * 1.15 * mix(0.8, 1.05, ola) + fondo, 0.0);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 2.0 * mix(a.z, radio, smoothstep(0.0, 0.06, max(l - fondo * 0.5, atras.a * 0.06)));
}`;
const BRILLO_F = `
precision mediump float;
varying vec4 color;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float s = d < ${NUCLEO_NITIDO} ? mix(1.0, 0.95, d / ${NUCLEO_NITIDO})
    : d < 0.58 ? mix(0.95, 0.4, (d - ${NUCLEO_NITIDO}) / (0.58 - ${NUCLEO_NITIDO}))
    : d < 0.78 ? mix(0.4, 0.12, (d - 0.58) / 0.2)
    : max(0.0, 0.12 * (1.0 - d) / 0.22);
  float h = pow(max(0.0, 1.0 - d), 2.2);
  gl_FragColor = vec4(color.rgb * mix(s, h, color.a), 1.0);
}`;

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
  if (!gl?.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) {
    lienzo.parentElement.classList.add('sin-dibujo');
    return;
  }
  const calma = matchMedia('(prefers-reduced-motion: reduce)'),
    limitar = (v) => Math.min(1, Math.max(0, v)),
    suave = (t) => t * t * (3 - 2 * t),
    empuje = (t) => (t > 0 ? Math.exp(-2.4 * t) * Math.sin(4.6 * t) : 0),
    FIN = SEGUNDO_DE_LA_PRIMERA_VUELTA + SEGUNDO_EN_QUE_SE_LEVANTA_LA_HOJA - 0.1;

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
      u: (nombre) => (lugares[nombre] ??= gl.getUniformLocation(p, nombre)),
    };
  }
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
  for (let hoja = 0; hoja <= HOJAS_DEBAJO_DE_LA_QUE_PASA + 1; hoja++)
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 6; j++)
        for (const [x, y] of CUADRO) papel.push((i + x) / 32, (j + y) / 6, hoja);
  const alambre = [];
  for (let n = 0; n < ANILLOS_DEL_ESPIRAL; n++)
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 6; j++)
        for (const [x, y] of CUADRO)
          alambre.push(
            ((i + x) / 24) * 2 * Math.PI,
            ((j + y) / 6) * 2 * Math.PI,
            ((n + 0.5) / ANILLOS_DEL_ESPIRAL - 0.5) * 1.36,
          );
  for (let i = 0; i < MOTAS_DE_LUZ; i++)
    motas.push(
      CENTRO_DE_LA_HOJA_DESDE_EL_ESPIRAL + (grano(i, 3) - 0.5) * 1.8,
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
    escena = gl.createTexture(),
    fondura = gl.createRenderbuffer(),
    aparte = gl.createFramebuffer(),
    chica = [1, 1],
    celda = [1, 1],
    casilleros = [1, 1];
  let tGrilla,
    cuadro = 0,
    antes = 0,
    reloj = 0,
    aLaVista = false;

  function armarGrilla(ancho, alto, dpr) {
    const paso = Math.min(7, Math.max(4.4, ancho / COLUMNAS_EN_EL_TELEFONO)),
      datos = [],
      columnas = Math.ceil(ancho / paso),
      filas = Math.ceil(alto / paso);
    celda[0] = paso / ancho;
    celda[1] = paso / alto;
    casilleros[0] = columnas;
    casilleros[1] = filas;
    chica[0] = columnas * MUESTRAS_POR_LADO_DE_CADA_PUNTO;
    chica[1] = filas * MUESTRAS_POR_LADO_DE_CADA_PUNTO;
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
        for (const {
          desdeLaIzquierda,
          desdeArriba,
          radioEnPuntos: radio,
          fuerza,
          estirada: estira,
          inclinacionEnRadianes: angulo,
        } of LUCES) {
          const dx = i - desdeLaIzquierda * columnas,
            dy = y - desdeArriba * filas,
            largo = (dx * Math.cos(angulo) + dy * Math.sin(angulo)) / estira,
            ancho = dy * Math.cos(angulo) - dx * Math.sin(angulo),
            borde = 1 + 0.25 * Math.sin(i * 0.31 + y * 0.17) * Math.sin(y * 0.23 - i * 0.11),
            d = (Math.hypot(largo, ancho) / (radio * TAMANO_FONDO)) * borde;
          l = Math.max(l, fuerza * Math.exp(-d * d));
        }
        const vivo = l > 0.15;
        datos.push(
          (i + 0.5) * paso * dpr,
          (y + 0.5) * paso * dpr,
          (0.13 + 0.33 * l) * paso * dpr * (vivo ? ALCANCE_DEL_RESPLANDOR : 1.3),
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
      vuelta = Math.max(0, Math.floor((s - SEGUNDO_DE_LA_PRIMERA_VUELTA) / SEGUNDOS_POR_VUELTA)),
      t = s - SEGUNDO_DE_LA_PRIMERA_VUELTA - vuelta * SEGUNDOS_POR_VUELTA,
      llega = 1 - (1 - limitar(s / 2.4)) ** 3,
      hoja = limitar((t - SEGUNDO_EN_QUE_SE_LEVANTA_LA_HOJA) / SEGUNDOS_QUE_TARDA_LA_HOJA),
      giro =
        GIRO_SOBRE_LA_MESA -
        0.3 * (1 - llega) +
        0.03 * Math.sin(s * 0.4) +
        0.1 * empuje(t - SEGUNDO_EN_QUE_SE_LEVANTA_LA_HOJA),
      inclina =
        RECOSTADO +
        0.3 * (1 - llega) +
        -0.09 * empuje(t - 0.5) +
        0.09 * empuje(t - SEGUNDO_EN_QUE_BAJA_LA_ROJA - 0.5),
      lejos = LENTE * Math.max((0.84 * h) / w, 0.92) * (1 + 0.18 * (1 - llega)),
      avance = suave(hoja) * 0.6 + hoja * hoja * 0.4,
      frente = (c) => (c > 0 ? -8 + suave(limitar(c)) * (casilleros[1] + 52) : -200),
      blanca = calma.matches ? 400 : frente((s - 0.1) / SEGUNDOS_OLA_BLANCA),
      verde = frente(t / SEGUNDOS_QUE_TARDA_UNA_OLA),
      roja = frente((t - SEGUNDO_EN_QUE_BAJA_LA_ROJA) / SEGUNDOS_QUE_TARDA_UNA_OLA),
      mesa = (f) => (((f - 3) / casilleros[1]) * 2 - 1) * (lejos / LENTE / Math.cos(inclina));
    const ojo = [
      CENTRO_DE_LA_HOJA_DESDE_EL_ESPIRAL - Math.sin(giro) * Math.sin(inclina) * lejos,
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
      gl.uniform1f(q.u('prende'), limitar(s / SEGUNDOS_OLA_BLANCA));
      gl.uniform1f(q.u('alto'), chica[1]);
      gl.uniform2fv(q.u('celda'), celda);
      gl.uniform1f(q.u('paso'), celda[0] * w);
      gl.uniform1f(q.u('quieto'), calma.matches ? 1 : 0);
      gl.uniform1f(q.u('ciclo'), vuelta % 40);
      gl.uniform3f(q.u('olas'), blanca, verde, roja);
      gl.uniform2fv(q.u('casilleros'), casilleros);
      gl.uniform4f(
        q.u('crestas'),
        mesa(verde),
        ALTURA_DEL_PAPEL_POR_OLA,
        -mesa(roja),
        ALTURA_DEL_PAPEL_POR_OLA,
      );
    };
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
