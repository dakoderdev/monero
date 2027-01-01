const DOT = {
  0: '01110 10001 10001 10001 10001 10001 01110',
  1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111',
  3: '11110 00001 00001 01110 00001 00001 11110',
  4: '00010 00110 01010 10010 11111 00010 00010',
  5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110',
  7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00010 01100',
  $: '00100 01111 10100 01110 00101 11110 00100',
  '−': '000 000 000 111 000 000 000',
  '.': '0 0 0 0 0 0 1',
  ',': '00 00 00 00 00 01 10',
};
DOT['↑'] = '00100 01110 10101 00100 00100 00100 00100';
DOT['↓'] = DOT['↑'].split(' ').reverse().join(' ');
// ---- puntos apagados del número: tocar estos valores ----
const UNLIT_TOP = 0.1; // radio en la fila de arriba
const UNLIT_BOTTOM = 0.44; // radio en la fila de abajo (.48 es el máximo)
const UNLIT_FIRST_ROW = -3; // donde empieza a crecer (la fila 0 es la primera del número)
const UNLIT_LAST_ROW = 9; // donde llega al tamaño de abajo (la fila 6 es la última)
const UNLIT_CURVE = 1; // 1 = parejo; 2 = crece más al final; .5 = crece más al principio
function unlitRadius(row) {
  const t = Math.min(1, Math.max(0, (row - UNLIT_FIRST_ROW) / (UNLIT_LAST_ROW - UNLIT_FIRST_ROW)));
  return (UNLIT_TOP + (UNLIT_BOTTOM - UNLIT_TOP) * t ** UNLIT_CURVE).toFixed(3);
}
// ---- luz del encabezado: manchas sueltas, puestas alrededor del texto ----
// [columna (fracción del ancho), fila, radio, fuerza]
const MANCHAS = [
  [0.07, 20, 12, 1],
  [1.04, 5, 9, 0.9],
  [0.66, 19, 5, 0.75],
  [0.22, -2, 3, 0.45],
  [0.2, 19, 6, 1, true],
];
// las manchas con true se unen con su vecina más cercana
const PUENTE_MAX = 30; // largo máximo, en columnas
const PUENTE_FUERZA = 0.65; // respecto de la más débil de las dos
function puente(i, row, [x1, y1, r1, f1], ancho) {
  // las filas se estiran igual que las manchas, que son ovaladas
  const ax = x1 * ancho,
    ay = y1 / 0.7;
  let cerca,
    largo = PUENTE_MAX;
  for (const m of MANCHAS) {
    const d = Math.hypot(m[0] * ancho - ax, m[1] / 0.7 - ay);
    if (d > 0 && d < largo) [cerca, largo] = [m, d];
  }
  if (!cerca) return 0;
  const [x2, y2, r2, f2] = cerca,
    bx = x2 * ancho - ax,
    by = y2 / 0.7 - ay,
    t = Math.min(1, Math.max(0, ((i - ax) * bx + (row / 0.7 - ay) * by) / (largo * largo))),
    d = Math.hypot(i - ax - t * bx, row / 0.7 - ay - t * by);
  return PUENTE_FUERZA * Math.min(f1, f2) * Math.exp(-((d / (Math.min(r1, r2) * 0.6)) ** 2));
}
// cada punto encendido tiene su propio resplandor: centro firme y borde que se apaga de a poco
const NUCLEO = 0.3; // parte del radio que queda nítida; más chico = más borroso
const ALCANCE = 2.1; // cuánto más grande que el punto llega el resplandor
// los puntos encendidos respiran, cada uno a su ritmo, así no se repite la misma tanda
const RITMO = 4; // segundos de un extremo al otro, en promedio
const MINIMO = 0; // cuánto queda en el punto más tenue (0 = se apaga, 1 = no respira)
// 0 = apagado del todo, 1 = lo más encendido
function luzEn(i, row, ancho) {
  // de fondo, un brillo apenas mayor hacia abajo
  let l = 0.2 * Math.min(1, Math.max(0, (row + 3) / 20));
  for (const m of MANCHAS) {
    const [x, y, r, f] = m;
    const union = m[4] ? puente(i, row, m, ancho) : 0;
    l = Math.max(
      l,
      f * Math.exp(-(((i - x * ancho) / r) ** 2) - ((row - y) / (r * 0.7)) ** 2),
      union,
    );
  }
  return l;
}
// grano parejo entre dibujos: el mismo punto siempre brilla igual
const grano = (i, row) => {
  const n = Math.sin(i * 12.9898 + row * 78.233) * 43758.5453;
  return n - Math.floor(n);
};
// el fondo del total del cuaderno va en un canvas detrás del número: lo quieto se pinta una vez
// y en cada cuadro solo se estampan los puntos que respiran
function encender(caja) {
  const lienzo = document.createElement('canvas'),
    quieto = document.createElement('canvas'),
    sello = document.createElement('canvas'),
    calma = matchMedia('(prefers-reduced-motion: reduce)'),
    pincel = lienzo.getContext('2d');
  lienzo.setAttribute('aria-hidden', 'true');
  sello.width = sello.height = 64;
  const p = sello.getContext('2d'),
    brillo = p.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [o, a] of [
    [0, 1],
    [NUCLEO, 0.95],
    [0.58, 0.4],
    [0.78, 0.12],
    [1, 0],
  ])
    brillo.addColorStop(o, `rgba(255,255,255,${a})`);
  p.fillStyle = brillo;
  p.fillRect(0, 0, 64, 64);
  let vivos = [],
    cuadro = 0,
    antes = 0,
    aLaVista = false;

  function pintar(ms) {
    pincel.globalAlpha = 1;
    pincel.clearRect(0, 0, lienzo.width, lienzo.height);
    if (quieto.width && quieto.height) pincel.drawImage(quieto, 0, 0);
    for (const v of vivos) {
      let alfa = v.base;
      if (!calma.matches) {
        const u = (ms / 1000 + RITMO * v.f * 2) / (RITMO * v.k),
          ida = u % 2 < 1 ? u % 1 : 1 - (u % 1);
        alfa = v.base * 1.38 * (MINIMO + (1 - MINIMO) * (0.5 - 0.5 * Math.cos(Math.PI * ida)));
      }
      pincel.globalAlpha = Math.min(1, alfa);
      pincel.drawImage(sello, v.x - v.r, v.y - v.r, v.r * 2, v.r * 2);
    }
  }
  function girar(ms) {
    cuadro = requestAnimationFrame(girar);
    if (ms - antes < 50) return; // 20 cuadros por segundo alcanzan para un fundido lento
    antes = ms;
    pintar(ms);
  }
  function andar() {
    const debe = aLaVista && !calma.matches;
    if (debe && !cuadro) cuadro = requestAnimationFrame(girar);
    if (!debe && cuadro) cuadro = cancelAnimationFrame(cuadro) || 0;
    if (!debe) pintar(antes);
  }
  // ubica los puntos según dónde quedó el número
  function armar() {
    const svg = caja.querySelector('svg');
    if (!svg || !caja.clientWidth) return;
    const marco = caja.getBoundingClientRect(),
      numero = svg.getBoundingClientRect(),
      vista = +svg.getAttribute('viewBox').split(' ')[2],
      paso = Math.min(numero.width / vista, numero.height / 7),
      x0 = numero.left - marco.left + (numero.width - vista * paso) / 2,
      y0 = numero.top - marco.top + (numero.height - 7 * paso) / 2,
      // solo hasta donde llega el negro
      alto = Math.min(
        marco.height,
        caja.closest('.cabeza').getBoundingClientRect().bottom - marco.top,
      ),
      dpr = Math.min(devicePixelRatio || 1, 2);
    lienzo.width = quieto.width = Math.round(marco.width * dpr);
    lienzo.height = quieto.height = Math.round(alto * dpr);
    lienzo.style.width = marco.width + 'px';
    lienzo.style.height = alto + 'px';
    const q = quieto.getContext('2d');
    q.fillStyle = '#fff';
    vivos = [];
    for (let y = Math.floor(-y0 / paso) - 1; y0 + y * paso < alto; y++)
      for (let i = Math.floor(-x0 / paso) - 1; x0 + i * paso < marco.width; i++) {
        const l = luzEn(i, y, vista),
          base = 0.05 + 0.4 * l * (0.6 + 1.1 * grano(i, y)),
          x = (x0 + (i + 0.5) * paso) * dpr,
          cy = (y0 + (y + 0.5) * paso) * dpr;
        let r = (0.13 + 0.33 * l) * paso * dpr;
        if (l > 0.15) {
          r *= ALCANCE;
          vivos.push({ x, y: cy, r, base, k: 0.6 + 0.8 * grano(y, i), f: grano(i + 31, y + 17) });
        } else {
          q.globalAlpha = base;
          q.beginPath();
          q.arc(x, cy, r, 0, 2 * Math.PI);
          q.fill();
        }
      }
    pintar(antes);
  }
  caja.prepend(lienzo);
  new ResizeObserver(armar).observe(caja);
  new IntersectionObserver(([e]) => {
    aLaVista = e.isIntersecting;
    andar();
  }).observe(lienzo);
  calma.addEventListener('change', andar);
  lienzo.armar = armar;
  return lienzo;
}
// neg = null: cero, sin flecha
// cambia solo el número: el fondo sigue andando
function ponerTotal(caja, html) {
  let lienzo = caja.querySelector('canvas');
  if (!lienzo) {
    caja.textContent = '';
    lienzo = encender(caja);
  }
  caja.querySelector('svg')?.remove();
  caja.insertAdjacentHTML('beforeend', html);
  lienzo.armar();
}
// columnas: ancho fijo para que el punto no cambie de tamaño (si el número es más largo, se achica);
// con ancho fijo no dibuja la grilla, que la pone el canvas
function dots(t, neg, columnas = 0) {
  let x = 0,
    c = '';
  for (const [n, h] of [...(t + (neg === null ? '' : neg ? '↓' : '↑'))].entries()) {
    const last = n === t.length - 1 && neg !== null,
      g = DOT[h].split(' '),
      cls = h === '↑' ? ' class="flecha"' : h === '↓' ? ' class="flecha baja"' : '';
    g.forEach((f, y) =>
      [...f].forEach((b, i) => {
        if (+b) c += `<circle${cls} cx="${x + i + 0.5}" cy="${y + 0.5}" r=".48"/>`;
      }),
    );
    x += g[0].length + (last ? 2 : 1);
  }
  const ancho = x - 1,
    vista = Math.max(ancho, columnas),
    izq = Math.floor((ancho - vista) / 2); // el número queda en el medio, sin salirse de la grilla
  // la grilla en puntos chicos, hasta el borde de la columna; los prendidos caen encima
  let g = '';
  if (!columnas)
    for (let y = -6; y < 13; y++)
      for (let i = -12; i < Math.max(vista, 70) + 12; i++)
        g += `<circle class="apagado" cx="${i + 0.5}" cy="${y + 0.5}" r="${unlitRadius(y)}"/>`;
  return `<svg viewBox="0 0 ${vista} 7" preserveAspectRatio="xMidYMid" role="img" aria-label="${neg ? 'Faltan' : 'Quedó'} ${t}">${g}<g transform="translate(${-izq})">${c}</g></svg>`;
}
// como braille: columnas de 3 puntos que crecen hacia la derecha, uno cada 10 mil
function braille(v) {
  const n = Math.max(1, Math.round(v / 1e4)),
    w = Math.ceil(n / 3) * 5;
  let c = '';
  for (let i = 0; i < n; i++)
    c += `<circle cx="${((i / 3) | 0) * 5 + 2}" cy="${(i % 3) * 5 + 2.5}" r="1.8"/>`;
  return `<svg viewBox="0 0 ${w} 15" width="${w}" aria-hidden="true">${c}</svg>`;
}
