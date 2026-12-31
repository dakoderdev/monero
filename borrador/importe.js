const DOT = {
  0: "01110 10001 10001 10001 10001 10001 01110",
  1: "00100 01100 00100 00100 00100 00100 01110",
  2: "01110 10001 00001 00010 00100 01000 11111",
  3: "11110 00001 00001 01110 00001 00001 11110",
  4: "00010 00110 01010 10010 11111 00010 00010",
  5: "11111 10000 11110 00001 00001 10001 01110",
  6: "00110 01000 10000 11110 10001 10001 01110",
  7: "11111 00001 00010 00100 01000 01000 01000",
  8: "01110 10001 10001 01110 10001 10001 01110",
  9: "01110 10001 10001 01111 00001 00010 01100",
  $: "00100 01111 10100 01110 00101 11110 00100",
  "−": "000 000 000 111 000 000 000",
  ".": "0 0 0 0 0 0 1",
  ",": "00 00 00 00 00 01 10",
};
DOT["↑"] = "00100 01110 10101 00100 00100 00100 00100";
DOT["↓"] = DOT["↑"].split(" ").reverse().join(" ");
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
function dots(t, neg) {
  let x = 0,
    c = "";
  for (const h of t + (neg ? "↓" : "↑")) {
    const g = DOT[h].split(" "),
      cls =
        h === "↑" ? ' class="flecha"' : h === "↓" ? ' class="flecha baja"' : "";
    g.forEach((f, y) =>
      [...f].forEach((b, i) => {
        if (+b)
          c += `<circle${cls} cx="${x + i + 0.5}" cy="${y + 0.5}" r=".48"/>`;
      }),
    );
    x += g[0].length + (h === t.at(-1) ? 2 : 1);
  }
  // la grilla en puntos chicos, hasta el borde de la columna; los prendidos caen encima
  const w = Math.max(x - 1, 70);
  let g = "";
  for (let y = -6; y < 13; y++)
    for (let i = -10; i < w + 10; i++)
      g += `<circle class="apagado" cx="${i + 0.5}" cy="${y + 0.5}" r="${unlitRadius(y)}"/>`;
  return `<svg viewBox="0 0 ${x - (x ? 1 : 0)} 7" preserveAspectRatio="xMinYMin" role="img" aria-label="${neg ? "Faltan" : "Quedó"} ${t}">${g}${c}</svg>`;
}
// como braille: columnas de 3 puntos que crecen hacia la derecha, uno cada 10 mil
function braille(v) {
  const n = Math.max(1, Math.round(v / 1e4)),
    w = Math.ceil(n / 3) * 5;
  let c = "";
  for (let i = 0; i < n; i++)
    c += `<circle cx="${((i / 3) | 0) * 5 + 2}" cy="${(i % 3) * 5 + 2.5}" r="1.8"/>`;
  return `<svg viewBox="0 0 ${w} 15" width="${w}" aria-hidden="true">${c}</svg>`;
}
