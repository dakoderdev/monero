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
const UNLIT_TOP = 0.1;
const UNLIT_BOTTOM = 0.44;
const UNLIT_FIRST_ROW = -3;
const UNLIT_LAST_ROW = 9;
const UNLIT_CURVE = 1;
function unlitRadius(row) {
  const t = Math.min(1, Math.max(0, (row - UNLIT_FIRST_ROW) / (UNLIT_LAST_ROW - UNLIT_FIRST_ROW)));
  return (UNLIT_TOP + (UNLIT_BOTTOM - UNLIT_TOP) * t ** UNLIT_CURVE).toFixed(3);
}
const MANCHAS = [
  [0.07, 20, 12, 1],
  [1.04, 5, 9, 0.9],
  [0.66, 19, 5, 0.75],
  [0.22, -2, 3, 0.45],
  [0.2, 19, 6, 1, true],
].map(([columnaComoFraccionDelAncho, fila, radio, fuerza, unidaASuVecinaMasCercana = false]) => ({
  columnaComoFraccionDelAncho,
  fila,
  radio,
  fuerza,
  unidaASuVecinaMasCercana,
}));
const ALTO_DE_LAS_MANCHAS_OVALADAS = 0.7;
const PUENTE_LARGO_MAXIMO_EN_COLUMNAS = 30;
const PUENTE_FUERZA_SOBRE_LA_MANCHA_MAS_DEBIL = 0.65;
function puente(i, row, mancha, ancho) {
  const ax = mancha.columnaComoFraccionDelAncho * ancho,
    ay = mancha.fila / ALTO_DE_LAS_MANCHAS_OVALADAS;
  let cerca,
    largo = PUENTE_LARGO_MAXIMO_EN_COLUMNAS;
  for (const otra of MANCHAS) {
    const d = Math.hypot(
      otra.columnaComoFraccionDelAncho * ancho - ax,
      otra.fila / ALTO_DE_LAS_MANCHAS_OVALADAS - ay,
    );
    if (d > 0 && d < largo) [cerca, largo] = [otra, d];
  }
  if (!cerca) return 0;
  const bx = cerca.columnaComoFraccionDelAncho * ancho - ax,
    by = cerca.fila / ALTO_DE_LAS_MANCHAS_OVALADAS - ay,
    t = Math.min(
      1,
      Math.max(
        0,
        ((i - ax) * bx + (row / ALTO_DE_LAS_MANCHAS_OVALADAS - ay) * by) / (largo * largo),
      ),
    ),
    d = Math.hypot(i - ax - t * bx, row / ALTO_DE_LAS_MANCHAS_OVALADAS - ay - t * by);
  return (
    PUENTE_FUERZA_SOBRE_LA_MANCHA_MAS_DEBIL *
    Math.min(mancha.fuerza, cerca.fuerza) *
    Math.exp(-((d / (Math.min(mancha.radio, cerca.radio) * 0.6)) ** 2))
  );
}
const NUCLEO_NITIDO = 0.3;
const ALCANCE_DEL_RESPLANDOR = 2.1;
const SEGUNDOS_POR_RESPIRO = 4;
const LUZ_MINIMA_AL_RESPIRAR = 0;
function luzEn(i, row, ancho) {
  let l = 0.2 * Math.min(1, Math.max(0, (row + 3) / 20));
  for (const mancha of MANCHAS) {
    const { columnaComoFraccionDelAncho, fila, radio, fuerza } = mancha;
    const union = mancha.unidaASuVecinaMasCercana ? puente(i, row, mancha, ancho) : 0;
    l = Math.max(
      l,
      fuerza *
        Math.exp(
          -(((i - columnaComoFraccionDelAncho * ancho) / radio) ** 2) -
            ((row - fila) / (radio * ALTO_DE_LAS_MANCHAS_OVALADAS)) ** 2,
        ),
      union,
    );
  }
  return l;
}
const grano = (i, row) => {
  const n = Math.sin(i * 12.9898 + row * 78.233) * 43758.5453;
  return n - Math.floor(n);
};
function encender(caja) {
  const lienzo = document.createElement('canvas'),
    quieto = document.createElement('canvas'),
    sello = document.createElement('canvas'),
    calma = Ajustes.calma,
    pincel = lienzo.getContext('2d');
  lienzo.setAttribute('aria-hidden', 'true');
  sello.width = sello.height = 64;
  const p = sello.getContext('2d'),
    brillo = p.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [o, a] of [
    [0, 1],
    [NUCLEO_NITIDO, 0.95],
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
        const u = (ms / 1000 + SEGUNDOS_POR_RESPIRO * v.f * 2) / (SEGUNDOS_POR_RESPIRO * v.k),
          ida = u % 2 < 1 ? u % 1 : 1 - (u % 1);
        alfa =
          v.base *
          1.38 *
          (LUZ_MINIMA_AL_RESPIRAR +
            (1 - LUZ_MINIMA_AL_RESPIRAR) * (0.5 - 0.5 * Math.cos(Math.PI * ida)));
      }
      pincel.globalAlpha = Math.min(1, alfa);
      pincel.drawImage(sello, v.x - v.r, v.y - v.r, v.r * 2, v.r * 2);
    }
  }
  function girar(ms) {
    cuadro = requestAnimationFrame(girar);
    if (ms - antes < 50) return;
    antes = ms;
    pintar(ms);
  }
  function andar() {
    const debe = aLaVista && !calma.matches;
    if (debe && !cuadro) cuadro = requestAnimationFrame(girar);
    if (!debe && cuadro) cuadro = cancelAnimationFrame(cuadro) || 0;
    if (!debe) pintar(antes);
  }
  function armar() {
    const svg = caja.querySelector(':scope > svg');
    if (!svg || !caja.clientWidth) return;
    const marco = caja.getBoundingClientRect(),
      numero = svg.getBoundingClientRect(),
      vista = +svg.getAttribute('viewBox').split(' ')[2],
      paso = Math.min(numero.width / vista, numero.height / 7),
      x0 = numero.left - marco.left + (numero.width - vista * paso) / 2,
      y0 = numero.top - marco.top + (numero.height - 7 * paso) / 2,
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
          r *= ALCANCE_DEL_RESPLANDOR;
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
function ponerTotal(caja, html) {
  let lienzo = caja.querySelector('canvas');
  if (!lienzo) {
    caja.textContent = '';
    lienzo = encender(caja);
  }
  for (const importeAnterior of caja.querySelectorAll(':scope > :not(canvas)'))
    importeAnterior.remove();
  caja.insertAdjacentHTML('beforeend', html);
  lienzo.armar();
}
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
    izq = Math.floor((ancho - vista) / 2);
  let g = '';
  if (!columnas)
    for (let y = -6; y < 13; y++)
      for (let i = -12; i < Math.max(vista, 70) + 12; i++)
        g += `<circle class="apagado" cx="${i + 0.5}" cy="${y + 0.5}" r="${unlitRadius(y)}"/>`;
  return `<svg viewBox="0 0 ${vista} 7" preserveAspectRatio="xMidYMid" role="img" aria-label="${neg ? 'Faltan' : 'Quedó'} ${t}">${g}<g transform="translate(${-izq})">${c}</g></svg>`;
}
const FLECHAS_COMUNES = {
  entra: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  sale: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
};
function cifraComun(t, neg, clase = '') {
  const flecha =
    neg === null
      ? ''
      : `<svg class="${neg ? 'out' : 'in'}" viewBox="0 0 24 24" aria-hidden="true">${FLECHAS_COMUNES[neg ? 'sale' : 'entra']}</svg>`;
  return `<span class="cifra-comun ${clase}" role="img" aria-label="${neg ? 'Faltan' : 'Quedó'} ${t}"><span aria-hidden="true">${t}</span>${flecha}</span>`;
}
function braille(v) {
  const n = Math.max(1, Math.round(v / 1e4)),
    w = Math.ceil(n / 3) * 5;
  let c = '';
  for (let i = 0; i < n; i++)
    c += `<circle cx="${((i / 3) | 0) * 5 + 2}" cy="${(i % 3) * 5 + 2.5}" r="1.8"/>`;
  return `<svg viewBox="0 0 ${w} 15" width="${w}" aria-hidden="true">${c}</svg>`;
}
function formatAmountAsTyped(input, e, digitsBefore) {
  const typed = e.inputType && e.inputType !== 'insertFromPaste';
  let text = input.value,
    at = input.selectionStart ?? text.length;
  if (typed && e.data === '.') text = text.slice(0, at - 1) + ',' + text.slice(at);
  if (!typed) {
    text = text
      .replace(/[^\d.,]/g, '')
      .replace(/[.,](\d{1,2})$/, ';$1')
      .replace(/[.,]/g, '')
      .replace(';', ',');
    at = text.length;
  }
  let before = text.slice(0, at).replace(/[^\d,]/g, ''),
    after = text.slice(at).replace(/[^\d,]/g, '');
  if (e.inputType === 'deleteContentBackward' && before + after === digitsBefore)
    before = before.slice(0, -1);
  let [whole, ...cents] = (before + after).split(',');
  const zeros = whole.length - whole.replace(/^0+(?=\d)/, '').length;
  whole = whole.slice(zeros, zeros + 9);
  const dec = cents.length ? ',' + cents.join('').slice(0, 2) : '';
  if (dec && !whole) {
    whole = '0';
    before = '0' + before;
  }
  input.value = whole.replace(/\B(?=(\d{3})+$)/g, '.') + dec;
  let left = Math.max(0, before.length - zeros),
    pos = 0;
  while (left && pos < input.value.length) if (input.value[pos++] !== '.') left--;
  input.setSelectionRange(pos, pos);
  return whole + dec;
}
