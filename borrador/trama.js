const COLORES_ENTRO_Y_SALIO = ['#008a55', '#d2353b'];
const OPACIDAD_DE_LOS_MESES_NO_ELEGIDOS = 0.28;
const MS_PARA_ACOMODARSE = 600;

const calma = matchMedia('(prefers-reduced-motion: reduce)');
function hoja(lienzo) {
  const dpr = Math.min(devicePixelRatio || 1, 2),
    pincel = lienzo.getContext('2d');
  lienzo.width = Math.round(lienzo.clientWidth * dpr);
  lienzo.height = Math.round(lienzo.clientHeight * dpr);
  pincel.scale(dpr, dpr);
  return pincel;
}
function punto(pincel, x, y, r) {
  pincel.moveTo(x + r, y);
  pincel.arc(x, y, r, 0, 2 * Math.PI);
}
function barras(lienzo) {
  let pincel,
    desde = [],
    hasta = [],
    ahora = [],
    inicio = 0,
    cuadro = 0;
  function pintar(ms) {
    cuadro = 0;
    if (!pincel || !hasta.length) return;
    const ancho = lienzo.clientWidth,
      alto = lienzo.clientHeight,
      t = calma.matches ? 1 : Math.min(1, Math.max(0, (ms - inicio) / MS_PARA_ACOMODARSE)),
      avance = 1 - (1 - t) ** 3;
    ahora = hasta.map((m, i) => m.map((v, k) => desde[i][k] + (v - desde[i][k]) * avance));
    const paso = ancho / 50,
      franja = ancho / ahora.length,
      filas = Math.floor(alto / paso),
      puntos = 3,
      separa = paso / 2;
    pincel.clearRect(0, 0, ancho, alto);
    ahora.forEach((mes, i) =>
      [0, 1].forEach((k) => {
        const llenas = mes[k] && Math.max(1, Math.round(mes[k] * filas)),
          x0 = (i + 0.5) * franja + (k ? separa / 2 : -separa / 2 - puntos * paso);
        pincel.globalAlpha = mes[2];
        pincel.fillStyle = COLORES_ENTRO_Y_SALIO[k];
        pincel.beginPath();
        for (let fila = 0; fila < llenas; fila++)
          for (let n = 0; n < puntos; n++)
            punto(pincel, x0 + (n + 0.5) * paso, alto - (fila + 0.5) * paso, paso * 0.42);
        pincel.fill();
      }),
    );
    if (t < 1) cuadro = requestAnimationFrame(pintar);
  }
  new ResizeObserver(() => {
    if (lienzo.clientWidth) {
      pincel = hoja(lienzo);
      cancelAnimationFrame(cuadro);
      pintar(performance.now());
    }
  }).observe(lienzo);
  return (meses, elegido) => {
    const nuevo = meses.map(([a, b], i) => [
      a,
      b,
      elegido < 0 || i === elegido ? 1 : OPACIDAD_DE_LOS_MESES_NO_ELEGIDOS,
    ]);
    if (JSON.stringify(nuevo) === JSON.stringify(hasta)) return;
    desde = ahora.length ? ahora : nuevo;
    hasta = nuevo;
    inicio = performance.now();
    cancelAnimationFrame(cuadro);
    pintar(inicio);
  };
}
