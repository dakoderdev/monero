const SUBIR_RESUMEN =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5M5 20h14" /></svg>Subir un resumen del banco';
const ANOTAR_ALGO =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Anotar algo';
const COMO_EMPEZAR = 'Subí el resumen de tu banco y lo ordeno yo, o anotá algo de hoy.';
const PUNTOS_DEL_CENTRO_AL_BORDE = 20;
const TRAZO_DEL_TILDE = [
  [-0.42, 0.04],
  [-0.13, 0.32],
  [0.44, -0.29],
];
const GROSOR_DEL_TILDE = 0.075;
const SEGUNDO_EN_QUE_ARRANCA_EL_TILDE = 0.3;
const SEGUNDOS_DEL_TILDE = 0.5;
const SEGUNDO_DEL_ESTALLIDO = SEGUNDO_EN_QUE_ARRANCA_EL_TILDE + SEGUNDOS_DEL_TILDE;
const SEGUNDOS_DEL_FESTEJO = 3;
const ONDAS = [
  { arranca: 0, dura: 1.2, fuerza: 0.4, giro: 0 },
  { arranca: SEGUNDO_DEL_ESTALLIDO - 0.12, dura: 1.7, fuerza: 1, giro: 1.3 },
  { arranca: SEGUNDO_DEL_ESTALLIDO + 0.2, dura: 1.9, fuerza: 0.5, giro: 3.9 },
];
const PARTE_DEL_LIENZO_SIN_ONDAS = 0.44;
const FILO_DE_LA_ONDA = 0.07;
const COLA_DE_LA_ONDA = 0.26;
const CUANTO_EMPUJA_LA_ONDA = 0.1;
const CUANTO_LEVANTA_LA_ONDA = 0.045;
const COLORES = {
  reposo: [13, 15, 14],
  ondas: [
    [77, 82, 79],
    [0, 138, 85],
    [77, 82, 79],
  ],
  tilde: [13, 15, 14],
  punta: [0, 138, 85],
  resplandor: [0, 179, 104],
};

const entreCeroYUno = (v) => Math.min(1, Math.max(0, v));
const suave = (v) => entreCeroYUno(v) ** 2 * (3 - 2 * entreCeroYUno(v));
const frenando = (v) => 1 - (1 - entreCeroYUno(v)) ** 3;
const mezcla = (a, b, cuanto) => a.map((v, i) => v + (b[i] - v) * cuanto);

const TRAMOS_DEL_TILDE = (() => {
  const tramos = TRAZO_DEL_TILDE.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = TRAZO_DEL_TILDE[i];
    return { x1, y1, dx: x2 - x1, dy: y2 - y1, largo: Math.hypot(x2 - x1, y2 - y1) };
  });
  const total = tramos.reduce((suma, tramo) => suma + tramo.largo, 0);
  let recorrido = 0;
  return tramos.map((tramo) => {
    const desde = recorrido / total;
    recorrido += tramo.largo;
    return { ...tramo, desde, hasta: recorrido / total };
  });
})();
function lugarEnElTilde(x, y) {
  let cercano = { distancia: Infinity, recorrido: 0 };
  for (const { x1, y1, dx, dy, largo, desde, hasta } of TRAMOS_DEL_TILDE) {
    const u = entreCeroYUno(((x - x1) * dx + (y - y1) * dy) / largo ** 2),
      distancia = Math.hypot(x - x1 - u * dx, y - y1 - u * dy);
    if (distancia < cercano.distancia)
      cercano = { distancia, recorrido: desde + u * (hasta - desde) };
  }
  return cercano;
}
const PUNTOS_DEL_FESTEJO = (() => {
  const puntos = [],
    n = PUNTOS_DEL_CENTRO_AL_BORDE;
  for (let fila = -n; fila <= n; fila++)
    for (let columna = -n; columna <= n; columna++) {
      const x = columna / n,
        y = fila / n,
        lejos = Math.hypot(x, y);
      if (lejos > 1) continue;
      const { distancia, recorrido } = lugarEnElTilde(x, y);
      puntos.push({
        x,
        y,
        lejos,
        angulo: Math.atan2(y, x),
        recorrido,
        brillo: grano(columna + n, fila + n),
        visible: suave((1 - lejos) / 0.5),
        enElTilde: suave(1.5 - distancia / GROSOR_DEL_TILDE),
      });
    }
  return puntos;
})();

const festejo = (() => {
  const lienzo = document.querySelector('#festejo');
  let pincel,
    empezo = 0,
    cuadro = 0;
  function ondasSobre({ lejos, angulo, brillo }, segundos) {
    const suma = { luz: 0, empuje: 0, tono: [0, 0, 0] };
    ONDAS.forEach(({ arranca, dura, fuerza, giro }, i) => {
      const edad = (segundos - arranca) / dura;
      if (edad <= 0 || edad >= 1) return;
      const avance = frenando(edad),
        ondulado =
          0.075 * Math.sin(3 * angulo + giro + segundos * 1.8) +
          0.045 * Math.sin(5 * angulo - giro - segundos * 1.3),
        pasado = avance * (1.2 + ondulado * 1.6) - lejos,
        k = pasado / (pasado < 0 ? FILO_DE_LA_ONDA : COLA_DE_LA_ONDA);
      if (Math.abs(k) > 2.5) return;
      const cresta = fuerza * (1 - edad) ** 0.8 * Math.exp(-k * k),
        luz = cresta * (0.7 + 0.6 * brillo);
      suma.luz += luz;
      suma.empuje += cresta;
      for (let canal = 0; canal < 3; canal++) suma.tono[canal] += COLORES.ondas[i][canal] * luz;
    });
    if (suma.luz) suma.tono = suma.tono.map((v) => v / suma.luz);
    return suma;
  }
  function resplandor(segundos, radio) {
    const avance = suave((segundos - SEGUNDO_EN_QUE_ARRANCA_EL_TILDE) / SEGUNDOS_DEL_TILDE),
      destello = Math.exp(-(((segundos - SEGUNDO_DEL_ESTALLIDO - 0.1) / 0.35) ** 2)),
      halo = pincel.createRadialGradient(0, 0, 0, 0, 0, radio * 0.9),
      color = COLORES.resplandor.join();
    pincel.globalAlpha = avance * (0.16 + 0.22 * destello);
    [1, 0.72, 0.36, 0.1, 0].forEach((fuerza, i) =>
      halo.addColorStop(i / 4, `rgba(${color},${fuerza})`),
    );
    pincel.fillStyle = halo;
    pincel.fillRect(-radio, -radio, radio * 2, radio * 2);
  }
  function pintarPunto(punto, segundos, radio) {
    const paso = radio / PUNTOS_DEL_CENTRO_AL_BORDE,
      aparece = suave((segundos - punto.lejos * 0.3) / 0.25),
      onda = ondasSobre(punto, segundos),
      llegada = SEGUNDO_EN_QUE_ARRANCA_EL_TILDE + punto.recorrido * SEGUNDOS_DEL_TILDE * 0.85,
      tinta = punto.enElTilde * frenando((segundos - llegada) / 0.28),
      recien = Math.exp(-Math.max(0, segundos - llegada) * 3.2),
      encendido = entreCeroYUno(onda.luz * 1.5),
      cede = 1 - 0.45 * tinta,
      corre = CUANTO_EMPUJA_LA_ONDA * onda.empuje * cede,
      sube = CUANTO_LEVANTA_LA_ONDA * onda.empuje * cede,
      tono = mezcla(
        mezcla(COLORES.reposo, onda.tono, encendido),
        mezcla(COLORES.tilde, COLORES.punta, recien),
        tinta,
      ),
      opacidad = Math.max(tinta, aparece * punto.visible * (0.14 + 0.86 * encendido));
    if (opacidad < 0.01) return;
    pincel.globalAlpha = opacidad;
    pincel.fillStyle = `rgb(${tono.map(Math.round).join()})`;
    pincel.beginPath();
    pincel.arc(
      (punto.x + Math.cos(punto.angulo) * corre) * radio,
      (punto.y + Math.sin(punto.angulo) * corre - sube) * radio,
      paso * Math.min(0.56, 0.12 + 0.3 * onda.luz * (1 - tinta) + 0.34 * tinta + 0.08 * onda.luz),
      0,
      2 * Math.PI,
    );
    pincel.fill();
  }
  function pintar(ms) {
    cuadro = 0;
    const ancho = lienzo.clientWidth,
      alto = lienzo.clientHeight,
      radio = Math.min(ancho, alto) * PARTE_DEL_LIENZO_SIN_ONDAS,
      transcurridos = Math.max(0, (ms - empezo) / 1000),
      segundos = Ajustes.calma.matches
        ? SEGUNDOS_DEL_FESTEJO
        : Math.min(SEGUNDOS_DEL_FESTEJO, transcurridos);
    pincel.clearRect(0, 0, ancho, alto);
    pincel.save();
    pincel.translate(ancho / 2, alto / 2);
    resplandor(segundos, radio);
    for (const punto of PUNTOS_DEL_FESTEJO) pintarPunto(punto, segundos, radio);
    pincel.restore();
    if (segundos < SEGUNDOS_DEL_FESTEJO) cuadro = requestAnimationFrame(pintar);
  }
  new ResizeObserver(() => {
    cancelAnimationFrame(cuadro);
    if (!lienzo.clientWidth) {
      empezo = 0;
      return;
    }
    const ahora = performance.now();
    empezo ||= ahora;
    pincel = hoja(lienzo);
    pintar(ahora);
  }).observe(lienzo);
  return { mostrar: (si) => (lienzo.hidden = !si) };
})();
