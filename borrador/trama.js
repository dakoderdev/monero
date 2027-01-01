// Las barras de los meses del resumen, en canvas.
// ---- tocar estos valores ----
const COLORES = ['#008a55', '#d2353b']; // lo que entró, lo que salió
const TENUE = 0.28; // los meses que no están elegidos
const ENTRADA = 600; // ms que tardan en acomodarse cuando cambia algo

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
// dos barras por mes, quietas: solo se mueven para acomodarse cuando cambia algo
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
      t = calma.matches ? 1 : Math.min(1, Math.max(0, (ms - inicio) / ENTRADA)),
      avance = 1 - (1 - t) ** 3;
    ahora = hasta.map((m, i) => m.map((v, k) => desde[i][k] + (v - desde[i][k]) * avance));
    // el mismo punto que las tiras de abajo, que entran 50 a lo ancho
    const paso = ancho / 50,
      franja = ancho / ahora.length,
      filas = Math.floor(alto / paso),
      puntos = 3,
      separa = paso / 2;
    pincel.clearRect(0, 0, ancho, alto);
    ahora.forEach((mes, i) =>
      [0, 1].forEach((k) => {
        // lo que existe se ve aunque sea con una fila
        const llenas = mes[k] && Math.max(1, Math.round(mes[k] * filas)),
          x0 = (i + 0.5) * franja + (k ? separa / 2 : -separa / 2 - puntos * paso);
        pincel.globalAlpha = mes[2];
        pincel.fillStyle = COLORES[k];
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
  // meses: [entró, salió] de 0 a 1; elegido: cuál se mira, o -1
  return (meses, elegido) => {
    const nuevo = meses.map(([a, b], i) => [a, b, elegido < 0 || i === elegido ? 1 : TENUE]);
    if (JSON.stringify(nuevo) === JSON.stringify(hasta)) return;
    desde = ahora.length ? ahora : nuevo;
    hasta = nuevo;
    inicio = performance.now();
    cancelAnimationFrame(cuadro);
    pintar(inicio);
  };
}
