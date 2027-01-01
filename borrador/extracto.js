function table(t) {
  const lines = t.split('\n', 15),
    head = lines.find((l) => /fecha/i.test(l)) || lines.find((l) => l.trim()) || '',
    sep = [';', '\t', ','].sort((a, b) => head.split(b).length - head.split(a).length)[0],
    R = [[]];
  let c = '',
    q = false;
  for (let i = 0; i < t.length; i++) {
    const h = t[i];
    if (q) {
      if (h === '"') {
        if (t[i + 1] === '"') {
          c += '"';
          i++;
        } else q = false;
      } else c += h;
    } else if (h === '"' && !c) q = true;
    else if (h === sep) {
      R.at(-1).push(c);
      c = '';
    } else if (h === '\n') {
      R.at(-1).push(c.replace(/\r$/, ''));
      c = '';
      R.push([]);
    } else c += h;
  }
  R.at(-1).push(c);
  return R;
}
async function xlsx(buf) {
  const v = new DataView(buf),
    u = new Uint8Array(buf),
    td = new TextDecoder(),
    files = {};
  let e = buf.byteLength - 22;
  while (e > 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  for (let i = 0, p = v.getUint32(e + 16, true); i < v.getUint16(e + 10, true); i++) {
    const n = v.getUint16(p + 28, true),
      o = v.getUint32(p + 42, true),
      a = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true);
    files[td.decode(u.subarray(p + 46, p + 46 + n))] = {
      m: v.getUint16(p + 10, true),
      d: u.subarray(a, a + v.getUint32(p + 20, true)),
    };
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  const xml = async (n) => {
    const f = files[n];
    if (!f) return null;
    const t = f.m
      ? await new Response(
          new Blob([f.d]).stream().pipeThrough(new DecompressionStream('deflate-raw')),
        ).text()
      : td.decode(f.d);
    return new DOMParser().parseFromString(t, 'text/xml');
  };
  const all = (x, t) => (x ? [...x.getElementsByTagName(t)] : []),
    str = all(await xml('xl/sharedStrings.xml'), 'si').map((x) =>
      all(x, 't')
        .map((t) => t.textContent)
        .join(''),
    );
  const sheet = Object.keys(files)
    .filter((n) => /^xl\/worksheets\/.*\.xml$/.test(n))
    .sort()[0];
  return all(await xml(sheet), 'row').map((row) => {
    const R = [];
    for (const c of all(row, 'c')) {
      const col =
          [...c.getAttribute('r').replace(/\d/g, '')].reduce(
            (n, l) => n * 26 + l.charCodeAt(0) - 64,
            0,
          ) - 1,
        t = c.getAttribute('t'),
        val = (all(c, 'v')[0] || all(c, 't')[0])?.textContent ?? '';
      R[col] =
        t === 's' ? str[+val] : t === 'inlineStr' || t === 'str' ? val : val === '' ? '' : +val;
    }
    return Array.from(R, (x) => x ?? '');
  });
}
// PDF.js viene con la app: el extracto no sale de la computadora y no hace falta internet
const script = (src) =>
  new Promise((ok, mal) => {
    const e = document.createElement('script');
    e.src = src;
    e.onload = ok;
    e.onerror = () => mal(Error('Falta el lector de PDF.'));
    document.head.append(e);
  });
async function pdf(buf) {
  if (!globalThis.pdfjsLib) {
    await script('vendor/pdfjs/pdf.worker.min.js');
    await script('vendor/pdfjs/pdf.min.js');
  }
  const doc = await pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise,
    out = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const L = [];
    for (const t of (await (await doc.getPage(n)).getTextContent()).items) {
      if (!t.str.trim()) continue;
      const y = t.transform[5];
      let l = L.find((l) => Math.abs(l.y - y) < 3);
      if (!l) L.push((l = { y, c: [] }));
      l.c.push({ x: t.transform[4], end: t.transform[4] + t.width, s: t.str.trim() });
    }
    L.sort((a, b) => b.y - a.y).forEach((l) => {
      l.c.sort((a, b) => a.x - b.x);
      const row = [l.c.map((c) => c.s).join('  ')];
      row.cells = l.c;
      out.push(row);
    });
  }
  return out;
}
const money = (v) => {
  if (typeof v === 'number') return v;
  let t = String(v).replace(/[^\d.,()-]/g, '');
  if (!/\d/.test(t)) return NaN;
  const neg = /[-(]/.test(t),
    dec = t.match(/[.,](\d{1,2})\D*$/);
  const int = (dec ? t.slice(0, dec.index) : t).replace(/\D/g, '');
  return (neg ? -1 : 1) * +(int + (dec ? '.' + dec[1] : ''));
};
function statementDay(value, reference) {
  if (typeof value === 'number')
    return value >= 1 && value <= 2958465
      ? Calendario.offset('1899-12-30', Math.floor(value))
      : null;
  const text = String(value)
    .trim()
    .replace(/[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/, '');
  let m = text.match(/^(\d{4})-(\d\d)-(\d\d)$/);
  if (m) return Calendario.iso(+m[1], +m[2], +m[3]);
  m = text.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?$/);
  return m ? Calendario.explicit(+m[1], +m[2], m[3] ? +m[3] : undefined, reference) : null;
}
const INCOME = /acredit|haberes|sueldo|recibid|deposito|a favor|cobro/;
function movements(R, reference) {
  const day = (v) => statementDay(v, reference);
  const h = R.findIndex(
    (r) =>
      r.filter(Boolean).length > 1 &&
      r.some((c) => /fecha/i.test(c)) &&
      r.some((c) => /importe|monto|d[eé]bito|cr[eé]dito/i.test(c)),
  );
  let out = [];
  if (h >= 0) {
    const H = Array.from(R[h], (c) => Leer.key(String(c ?? ''))),
      col = (re) => H.findIndex((c) => re.test(c)),
      f = col(/fecha/),
      t = col(/desc|concepto|detalle|movimiento|comercio|establecimiento/),
      a = col(/importe|monto/),
      de = col(/debito/),
      cr = col(/credito/);
    for (const r of R.slice(h + 1)) {
      const d = day(r[f] ?? '');
      let v = a >= 0 ? money(r[a] ?? '') : NaN;
      if (isNaN(v)) {
        const x = money(r[de] ?? ''),
          y = money(r[cr] ?? '');
        v = y ? Math.abs(y) : x ? -Math.abs(x) : NaN;
      }
      if (v && d === null) throw Error('Hay un movimiento con fecha inválida. Revisá el extracto.');
      if (d !== null && v)
        out.push({
          d,
          v,
          raw: r.slice(),
          n: String(r[t >= 0 ? t : f + 1] ?? '').trim(),
          signed: a < 0 || v < 0 || /^\s*\+/.test(String(r[a])),
        });
    }
  } else {
    let prev = null;
    for (const r of R) {
      const line = r.join('  '),
        m = line.match(/^\s*(\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{4}-\d\d-\d\d)\s+(.*)$/);
      if (!m) continue;
      const found = [
        ...m[2].matchAll(
          /\(?-?\s?\$?\s?-?\d{1,3}(?:[.,]\d{3})*[.,]\d{2}\)?(?!\d)|-?\$\s?-?\d[\d.]*/g,
        ),
      ];
      const d = day(m[1]);
      if (!found.length) continue;
      if (d === null) throw Error('Fecha incorrecta en el extracto.');
      let v = money(found[0][0]),
        bal = found.length > 1 ? money(found.at(-1)[0]) : null,
        signed = v < 0;
      if (!signed && bal !== null && prev !== null && Math.abs(Math.abs(bal - prev) - v) < 0.02) {
        signed = true;
        if (bal < prev) v = -v;
      }
      prev = bal;
      if (v) out.push({ d, v, raw: r.slice(), n: m[2].slice(0, found[0].index).trim(), signed });
    }
  }
  const anyNeg = out.some((x) => x.v < 0); // sin signos en ningún lado: es un resumen de tarjeta, todo es gasto
  return out.map((x) => {
    const inc = x.signed || anyNeg ? x.v > 0 : INCOME.test(Leer.key(x.n));
    return {
      d: x.d,
      a: Math.abs(x.v),
      inc,
      unclearDirection: !x.signed && !anyNeg,
      raw: x.raw,
      n: x.n || 'Sin descripción',
    };
  });
}

// Resumen de tarjeta con columnas PESOS y DÓLARES. Devuelve null si el PDF es otra cosa.
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function tarjeta(R, reference) {
  const plain = (t) => Leer.key(t);
  const start = R.findIndex((r) => r.cells && /^consolidado\b.*pesos.*dolares/.test(plain(r[0])));
  if (start < 0) return null;
  let cierre = null,
    anterior = null; // cierre anterior, vencimiento anterior, cierre actual…
  for (const r of R.slice(0, start)) {
    const f = [...r[0].matchAll(/(\d{1,2})-([a-z]{3})-(\d{2})\b/gi)].map((m) =>
      Calendario.iso(2000 + +m[3], MESES.indexOf(m[2].toLowerCase()) + 1, +m[1]),
    );
    if (f.length >= 3 && f[0] && f[2]) {
      [anterior, , cierre] = f;
      break;
    }
  }
  // la tarjeta propia comparte apellido con el titular del encabezado; el resto son adicionales
  const nombre =
    R.slice(0, start)
      .flatMap((r) => r.cells || [])
      .find((c) => c.x < 100 && /^\p{Lu}{2,}(\s+\p{Lu}{2,})+$/u.test(c.s))?.s || '';
  const titular = new Set(
    plain(nombre)
      .split(' ')
      .filter((w) => w.length > 2),
  );
  const suya = (n) =>
    plain(n)
      .split(' ')
      .some((w) => titular.has(w));
  let cols = null,
    grupo = [],
    saldo = null,
    total = null;
  const rows = [];
  const col = (cells, name) => cells.find((c) => plain(c.s) === name);
  for (const r of R.slice(start)) {
    const cells = r.cells,
      p = col(cells, 'pesos'),
      u = col(cells, 'dolares');
    if (p && u) {
      cols = { ...cols, p: p.end, u: u.end };
      const ref = col(cells, 'referencia'),
        cu = col(cells, 'cuota'),
        co = col(cells, 'comprobante');
      if (ref) cols = { ...cols, ref: ref.x, cu: cu?.x, co: co?.x };
      continue;
    }
    // los importes están alineados a la derecha, bajo su columna
    const num = (c) => /^-?[\d.]+,\d{2}$/.test(c.s),
      en = (e) => {
        const c = cells.find((c) => num(c) && Math.abs(c.end - e) < 8);
        return c ? money(c.s) : 0;
      };
    const pesos = en(cols.p),
      usd = en(cols.u),
      text = plain(r[0]);
    if (text.startsWith('saldo anterior')) {
      saldo = { pesos, usd };
      continue;
    }
    if (text.startsWith('total a pagar')) {
      total = { pesos, usd };
      break;
    }
    const holder = r[0].match(/^TARJETA\s+\d+\s+Total Consumos de\s+(\S.*?)(?:\s{2,}|$)/i);
    if (holder) {
      const extra = !suya(holder[1]);
      grupo.forEach((x) => {
        x.who = holder[1].split(' ')[0];
        x.extra = extra;
      });
      grupo = [];
      continue;
    }
    const d = /^\d{2}-\d{2}-\d{2}$/.test(cells[0].s) ? statementDay(cells[0].s, reference) : null;
    if (!d || (!pesos && !usd)) continue;
    const rest = cells
      .slice(1)
      .filter((c) => !(num(c) && (Math.abs(c.end - cols.p) < 8 || Math.abs(c.end - cols.u) < 8)));
    const cuota = rest.find(
      (c) => /^\d{2}\/\d{2}$/.test(c.s) && (!cols.cu || c.x > cols.cu - 8),
    )?.s;
    const comp = cols.co && rest.find((c) => /^\d+$/.test(c.s) && Math.abs(c.x - cols.co) < 8)?.s;
    let n = rest
      .filter(
        (c) => c.s !== cuota && c.s !== comp && !(c.s.length === 1 && c.x < (cols.ref ?? 86) - 4),
      )
      .map((c) => c.s)
      .join(' ')
      .replace(/\s+/g, ' ');
    const x = { d, pesos, usd, raw: [cells[0].s, n, cuota || '', comp || '', pesos, usd, cierre] };
    x.base = /^DB\.?\s*RG 5617/i.test(n) ? money(n.match(/\(\s*([\d.,]+)\s*\)/)?.[1] ?? '') : NaN;
    // el código al azar y el importe original cambian cada mes; el comercio no
    n = n
      .replace(/\s+(?:\S*\d\S*\s*)?(?:USD|EUR|BRL|UYU|CLP|GBP)\s+[\d.,]+$/, '')
      .replace(/(?:\s+-?\d+)+$/, '');
    if (/^DEV\.?\s*IMP/i.test(n)) n = 'Devolución de impuestos';
    else if (/^IMPUESTO DE SELLOS/i.test(n)) n = 'Impuesto de sellos';
    else if (/^IVA RG/i.test(n)) n = 'IVA';
    else if (/^DB\.?\s*RG 5617/i.test(n)) n = 'Impuesto por gastar en dólares';
    x.n = n;
    x.cuota = cuota;
    rows.push(x);
    if (!/^(su pago|impuesto|iva$|db rg|devolucion)/.test(plain(n))) grupo.push(x);
  }
  // si ninguna parece la propia, no se puede saber de quién es cada una: que pregunte
  if (!rows.some((x) => x.who && !x.extra)) rows.forEach((x) => (x.extra = false));
  if (!saldo || !total || !rows.length) throw Error('No encontré los totales del resumen.');
  const cents = (n) => Math.round(n * 100);
  for (const k of ['pesos', 'usd'])
    if (rows.reduce((t, x) => t + cents(x[k]), cents(saldo[k])) !== cents(total[k]))
      throw Error('Los movimientos no suman el total del resumen. No guardé nada.');
  cierre ??= rows
    .map((x) => x.d)
    .sort()
    .at(-1);
  anterior ??= Calendario.offset(cierre, -31);
  // el impuesto dice sobre cuántos pesos se calculó: de ahí sale el dólar que usó el banco
  const usd = rows.reduce((t, x) => t + (x.usd > 0 ? x.usd : 0), 0),
    base = rows.map((x) => x.base).find((b) => b > 0);
  let dolar = null;
  if (usd && base) {
    const v = Math.round((base / usd) * 100) / 100;
    if (v > 500 && Math.abs(v * usd - base) < 0.02) dolar = v;
  }
  return { rows, cierre, anterior, dolar, usd: Math.round(usd * 100) / 100 };
}
function movimientosTarjeta(t, dolar) {
  return t.rows.map((x) => {
    const v = x.pesos + x.usd * (dolar || 0),
      c = x.cuota?.split('/').map(Number);
    return {
      d: x.d <= t.anterior ? t.cierre : x.d, // una cuota de una compra vieja se paga ahora
      a: Math.abs(Math.round(v * 100) / 100),
      inc: v < 0,
      extra: !!x.extra,
      n: x.n,
      raw: x.raw,
      detail: [
        x.extra ? 'tarjeta de ' + x.who[0] + x.who.slice(1).toLowerCase() : '',
        c ? `cuota ${c[0]} de ${c[1]}` : '',
        x.usd ? 'USD ' + Math.abs(x.usd).toLocaleString('es-AR', { minimumFractionDigits: 2 }) : '',
      ]
        .filter(Boolean)
        .join(', '),
    };
  });
}
