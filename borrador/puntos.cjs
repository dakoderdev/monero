// node puntos.cjs   Arma puntos.ttf: los mismos dibujos de DOT (importe.js) como tipografía de verdad
const fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const at = (f) => path.join(__dirname, f);
const DOT = vm.runInNewContext(fs.readFileSync(at('importe.js'), 'utf8') + '\nDOT');
const PASO = 100,
  RADIO = 48,
  UPM = 1000; // un punto cada 0,1 em
const chars = [...'$,.0123456789↑↓'].sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0));
const u16 = (...v) => Buffer.from(v.flatMap((n) => [(n >> 8) & 255, n & 255]));
const u32 = (...v) =>
  Buffer.concat(
    v.map((n) => {
      const b = Buffer.alloc(4);
      b.writeUInt32BE(n >>> 0);
      return b;
    }),
  );
const pad = (b) => Buffer.concat([b, Buffer.alloc(-b.length & 3)]);
function glyph(rows) {
  const contours = [];
  rows.forEach((row, y) =>
    [...row].forEach((bit, x) => {
      if (bit !== '1') return;
      const cx = (x + 1) * PASO,
        cy = (rows.length - 0.5 - y) * PASO; // medio punto de aire a cada lado
      // ocho arcos: un punto sobre la curva y uno de control, en el sentido del reloj
      contours.push(
        Array.from({ length: 16 }, (_, k) => {
          const a = (-k * Math.PI) / 8,
            r = k % 2 ? RADIO / Math.cos(Math.PI / 8) : RADIO;
          return [
            Math.round(cx + r * Math.cos(a)),
            Math.round(cy + r * Math.sin(a)),
            k % 2 ? 0 : 1,
          ];
        }),
      );
    }),
  );
  const p = contours.flat(),
    xs = p.map((q) => q[0]),
    ys = p.map((q) => q[1]);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const delta = (v) => u16(...v.map((n, i) => n - (i ? v[i - 1] : 0)));
  return {
    box,
    points: p.length,
    contours: contours.length,
    advance: (rows[0].length + 1) * PASO,
    data: pad(
      Buffer.concat([
        u16(contours.length, ...box),
        u16(...contours.map((_, i) => i * 16 + 15)),
        u16(0),
        Buffer.from(p.map((q) => q[2])),
        delta(xs),
        delta(ys),
      ]),
    ),
  };
}
const empty = { box: [0, 0, 0, 0], points: 0, contours: 0, advance: 600, data: Buffer.alloc(0) };
const glyphs = [empty, ...chars.map((c) => glyph(DOT[c].split(' ')))],
  n = glyphs.length;
const box = [0, 1, 2, 3].map((i) =>
  Math[i < 2 ? 'min' : 'max'](...glyphs.slice(1).map((g) => g.box[i])),
);
const offsets = [0];
for (const g of glyphs) offsets.push(offsets.at(-1) + g.data.length);
const segs = [...chars.map((c, i) => [c.charCodeAt(0), i + 1 - c.charCodeAt(0)]), [0xffff, 1]],
  s = segs.length,
  e = Math.floor(Math.log2(s));
const sub = u16(
  4,
  16 + 8 * s,
  0,
  s * 2,
  2 ** (e + 1),
  e,
  s * 2 - 2 ** (e + 1),
  ...segs.map((x) => x[0]),
  0,
  ...segs.map((x) => x[0]),
  ...segs.map((x) => x[1]),
  ...segs.map(() => 0),
);
const names = [
  [1, 'Puntos'],
  [2, 'Regular'],
  [3, 'Puntos monero'],
  [4, 'Puntos'],
  [6, 'Puntos'],
].map(([id, t]) => [id, u16(...[...t].map((c) => c.charCodeAt(0)))]);
let from = 0;
const records = names.map(([id, b]) => {
  const r = u16(3, 1, 0x409, id, b.length, from);
  from += b.length;
  return r;
});
const UP = 800,
  DOWN = -100,
  max = (f) => Math.max(...glyphs.map(f));
const tables = {
  'OS/2': Buffer.concat([
    u16(4, 600, 400, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0),
    Buffer.alloc(10),
    u32(1, 0, 0, 0),
    Buffer.from('MNRO'),
    u16(0x40, chars[0].charCodeAt(0), chars.at(-1).charCodeAt(0), UP, DOWN, 0, UP, -DOWN),
    u32(1, 0),
    u16(500, 700, 0, 32, 1),
  ]),
  cmap: Buffer.concat([u16(0, 1, 3, 1), u32(12), sub]),
  glyf: Buffer.concat(glyphs.map((g) => g.data)),
  head: Buffer.concat([
    u32(0x10000, 0x10000, 0, 0x5f0f3cf5),
    u16(3, UPM),
    Buffer.alloc(16),
    u16(...box, 0, 8, 2, 1, 0),
  ]),
  hhea: Buffer.concat([
    u32(0x10000),
    u16(
      UP,
      DOWN,
      0,
      max((g) => g.advance),
      box[0],
      0,
      box[2],
      1,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      n,
    ),
  ]),
  hmtx: Buffer.concat(glyphs.map((g) => u16(g.advance, g.box[0]))),
  loca: u32(...offsets),
  maxp: Buffer.concat([
    u32(0x10000),
    u16(
      n,
      max((g) => g.points),
      max((g) => g.contours),
      0,
      0,
      2,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ),
  ]),
  name: Buffer.concat([
    u16(0, names.length, 6 + 12 * names.length),
    ...records,
    ...names.map((x) => x[1]),
  ]),
  post: Buffer.concat([u32(0x30000, 0), u16(-100, 50), u32(0, 0, 0, 0, 0)]),
};
const sumOf = (b) => {
  let t = 0;
  const p = pad(b);
  for (let i = 0; i < p.length; i += 4) t = (t + p.readUInt32BE(i)) >>> 0;
  return t;
};
const tags = Object.keys(tables),
  k = tags.length,
  l = Math.floor(Math.log2(k));
let offset = 12 + 16 * k;
const dir = tags.map((t) => {
  const b = tables[t],
    r = Buffer.concat([Buffer.from(t), u32(sumOf(b), offset, b.length)]);
  offset += pad(b).length;
  return r;
});
const font = Buffer.concat([
  u32(0x10000),
  u16(k, 16 * 2 ** l, l, 16 * k - 16 * 2 ** l),
  ...dir,
  ...tags.map((t) => pad(tables[t])),
]);
const head = tags
  .slice(0, tags.indexOf('head'))
  .reduce((o, t) => o + pad(tables[t]).length, 12 + 16 * k);
font.writeUInt32BE((0xb1b0afba - sumOf(font)) >>> 0, head + 8);
fs.writeFileSync(at('puntos.ttf'), font);
console.log('puntos.ttf', font.length, 'bytes, OS/2', tables['OS/2'].length);
