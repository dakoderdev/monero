const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Leer = require('../js/leer');
const Calendario = require('../js/calendario');
const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');
const { Cuaderno, table, movements, tarjeta, movimientosTarjeta, money } = vm.runInNewContext(
  read('../js/cuaderno.js') +
    '\n' +
    read('../js/extracto.js') +
    '\n({Cuaderno,table,movements,tarjeta,movimientosTarjeta,money})',
  { crypto: require('node:crypto').webcrypto, Leer, Calendario },
);
const sample = movements(table(read('extracto-ejemplo.csv')), '2026-07-16');
const note = (book, args = {}) =>
  Cuaderno.entry(book, {
    date: '2026-07-15',
    category: 'part',
    kind: 'income',
    amount: 7000000,
    ...args,
  });
function importRows(book, batch, decisions) {
  book.statements.push(batch.statement);
  book.rows.push(...batch.rows);
  for (const r of batch.rows) Cuaderno.record(book, r, decisions.get(r.id));
}
test('three transfers, an explicitly chosen pair, and a reordered statement', () => {
  const book = Cuaderno.empty();
  const entry = note(book);
  const found = sample.filter((x) => x.a === 35000);
  const batch = Cuaderno.prepare(book, 'julio.csv', found);
  const decisions = new Map();
  const [proposal] = Cuaderno.candidates(book, batch.rows, decisions);
  assert.equal(proposal.entryId, entry.id);
  assert.equal(proposal.rows.length, 3);
  assert.equal(proposal.target, 7000000);
  const [separate, ...linked] = batch.rows;
  decisions.set(separate.id, { category: 'part' });
  for (const r of linked) decisions.set(r.id, { entryId: entry.id });
  importRows(book, batch, decisions);
  const reopened = structuredClone(book);
  assert.equal(
    reopened.entries.reduce((s, e) => s + e.amount, 0),
    10500000,
  );
  assert.equal(reopened.rows.filter((r) => r.entryId === entry.id).length, 2);
  assert.equal(
    Cuaderno.prepare(reopened, 'julio.csv', found.reverse()).previous.id,
    batch.statement.id,
  );
  const overlap = Cuaderno.prepare(reopened, 'otra exportación.csv', found);
  assert.equal(Cuaderno.candidates(reopened, overlap.rows, new Map()).length, 3);
});
test('equal purchases are separate rows, reference numbers survive import, deferred and excluded rows survive', () => {
  const book = Cuaderno.empty();
  const csv =
    'Fecha;Descripción;Importe;Referencia\n02/08/2026;COMERCIO;-3200;001\n02/08/2026;COMERCIO;-3200;002';
  const parsed = movements(table(csv), '2026-08-10');
  const batch = Cuaderno.prepare(book, 'banco.csv', parsed);
  assert.notEqual(batch.rows[0].id, batch.rows[1].id);
  const [a, b] = batch.rows;
  importRows(
    book,
    batch,
    new Map([
      [a.id, { category: '' }],
      [b.id, { category: 'pending' }],
    ]),
  );
  assert.equal(a.status, 'excluded');
  assert.equal(b.status, 'pending');
  assert.equal(book.entries.length, 0);
  assert.ok(Cuaderno.prepare(book, 'banco.csv', parsed).previous);
  const changed = movements(table(csv.replace('002', '003')), '2026-08-10');
  assert.ok(Cuaderno.prepare(book, 'banco.csv', changed).statement);
  Cuaderno.record(book, b, { category: 'sup', remember: true });
  assert.equal(book.entries[0].amount, 320000);
  Cuaderno.remove(book, b.entryId);
  assert.equal(b.status, 'pending');
  assert.equal(Cuaderno.guess(book, b), 'sup');
});
test('calendar dates agree across entry and statement at month and year boundaries', () => {
  for (const [text, expected] of [
    ['12/08/2027', '2027-08-12'],
    ['29/02/2028', '2028-02-29'],
    ['2025-12-31', '2025-12-31'],
  ]) {
    assert.equal(Leer.leer('super 50 ' + text, { today: '2027-01-01' })[0].d, expected);
    assert.equal(
      movements(
        [
          ['Fecha', 'Descripción', 'Importe'],
          [text, 'SUPER', '-50'],
        ],
        '2027-01-01',
      )[0].d,
      expected,
    );
  }
  assert.equal(Leer.leer('super 10 ayer', { today: '2027-01-01' })[0].d, '2026-12-31');
  assert.equal(Calendario.monday('2027-01-01'), '2026-12-28');
  assert.equal(Leer.leer('super 50 el 31/02/2028')[0].invalidDate, true);
  assert.throws(() =>
    movements(
      [
        ['Fecha', 'Descripción', 'Importe'],
        ['31/02/2028', 'SUPER', '-50'],
      ],
      '2027-01-01',
    ),
  );
});
test('monthly items have distinct identities, variable amounts and one paid occurrence', () => {
  const book = Cuaderno.empty();
  for (const name of ['gimnasio', 'netflix'])
    note(book, { kind: 'expense', category: 'otro', label: name, monthly: true });
  const due = Cuaderno.due(book, '2026-08');
  assert.equal(due.length, 2);
  assert.equal(Cuaderno.due(book, '2026-08').length, 2);
  const gym = due.find((b) => b.name === 'gimnasio');
  const batch = Cuaderno.prepare(book, 'agosto.csv', [
    { d: '2026-08-12', a: 8340.35, inc: false, n: 'DEBITO GYM' },
  ]);
  importRows(book, batch, new Map([[batch.rows[0].id, { category: 'otro', billId: gym.id }]]));
  assert.equal(book.entries.at(-1).amount, 834035);
  assert.equal(Cuaderno.due(book, '2026-08').length, 1);
  assert.equal(Cuaderno.due(book, '2026-09').length, 2);
  Cuaderno.remove(book, book.entries.at(-1).id);
  assert.equal(Cuaderno.due(book, '2026-08').length, 2);
});
test('withdrawal is a transfer, typed debit remains an expense', () => {
  const book = Cuaderno.empty();
  const batch = Cuaderno.prepare(
    book,
    'banco.csv',
    sample.filter((x) => x.n.includes('CAJERO')),
  );
  const r = batch.rows[0];
  importRows(book, batch, new Map([[r.id, { category: Cuaderno.guess(book, r) }]]));
  note(book, { kind: 'expense', category: 'sup', amount: 4000000 });
  assert.equal(book.entries.filter((e) => e.kind === 'transfer')[0].amount, 10000000);
  assert.equal(book.entries.filter((e) => e.kind === 'expense')[0].amount, 4000000);
});
function resumenDeTarjetaInventado({ total = '85.000,00', base = '15000,00' } = {}) {
  const row = (...cells) =>
    Object.assign([cells.map((c) => c[1]).join('  ')], {
      cells: cells.map(([x, s, end]) => ({ x, s, end: end ?? x + s.length * 5 })),
    });
  const p = (s) => [450, s, 494],
    u = (s) => [555, s, 580],
    head = [
      [23, 'FECHA'],
      [88, 'REFERENCIA'],
      [320, 'CUOTA'],
      [365, 'COMPROBANTE'],
      p('PESOS'),
      u('DÓLARES'),
    ];
  return [
    row([330, 'Consumidor Final']),
    row([40, 'ANA PRUEBA']),
    row([240, '29-Oct-26'], [280, '11-Nov-26'], [330, '26-Nov-26'], [390, '04-Dic-26']),
    row([39, 'CONSOLIDADO'], p('PESOS'), u('DÓLARES')),
    row([86, 'SALDO ANTERIOR'], p('50.000,00'), u('3,00')),
    row([23, '02-11-26'], [86, 'SU PAGO EN PESOS'], p('-50.000,00')),
    row([23, '02-11-26'], [86, 'SU PAGO EN USD'], u('-3,00')),
    row(...head),
    row(
      [23, '14-06-26'],
      [74, '*'],
      [86, 'TIENDA'],
      [325, '06/06'],
      [365, '001733'],
      p('30.000,00'),
    ),
    row([86, 'TARJETA 1111  Total Consumos de LUIS OTRO'], p('30.000,00'), u('0,00')),
    row([23, '20-11-26'], [74, 'K'], [86, 'DISNEY PLUS'], [365, '104620'], p('50.500,00')),
    row(
      [23, '09-11-26'],
      [74, 'K'],
      [86, 'OPENAI *CHATGPT  in1UZCUSD'],
      [240, '10,00'],
      [365, '532606'],
      u('10,00'),
    ),
    row([86, 'TARJETA 2222  Total Consumos de ANITA PRUEBA OTRO'], p('50.500,00'), u('10,00')),
    row([23, '26-11-26'], [86, 'DB.RG 5617  30% ('], [164, base + ' )'], p('4.500,00')),
    row([38, 'TOTAL A PAGAR'], p(total), u('10,00')),
  ];
}
test('card statement: columns, installments, dollars, extra cards and earlier payments', () => {
  const t = tarjeta(resumenDeTarjetaInventado(), '2026-12-31'),
    found = movimientosTarjeta(t, t.dolar);
  assert.equal(t.dolar, 1500);
  const book = Cuaderno.empty(),
    batch = Cuaderno.prepare(book, 'visa.pdf', found);
  note(book, {
    kind: 'expense',
    category: 'sus',
    label: '',
    billName: 'disney',
    monthly: true,
    date: '2026-10-20',
    amount: 4000000,
  });
  note(book, {
    kind: 'expense',
    category: 'sus',
    label: '',
    billName: 'netflix',
    monthly: true,
    date: '2026-10-20',
    amount: 900000,
  });
  const guesses = new Map(batch.rows.map((r) => [r.id, { category: Cuaderno.guess(book, r) }]));
  assert.deepEqual(
    Array.from(batch.rows, (r) => r.date + ' ' + guesses.get(r.id).category),
    [
      '2026-11-02 ',
      '2026-11-02 ',
      '2026-11-26 hijo',
      '2026-11-20 sus',
      '2026-11-09 sus',
      '2026-11-26 imp',
    ],
  );
  importRows(book, batch, guesses);
  assert.equal(
    book.entries.filter((e) => e.date.startsWith('2026-11')).reduce((n, e) => n + e.amount, 0),
    8500000 + 1500000,
  );
  assert.deepEqual(
    Array.from(Cuaderno.due(book, '2026-11'), (b) => b.name),
    ['netflix'],
  );
  assert.equal(tarjeta(resumenDeTarjetaInventado({ base: '1,00' }), '2026-12-31').dolar, null);
  assert.throws(
    () => tarjeta(resumenDeTarjetaInventado({ total: '85.000,01' }), '2026-12-31'),
    /no suman/,
  );
  assert.equal(tarjeta([['01/07/2026  SUPER  -50,00']], '2026-12-31'), null);
});

test('fixed bills repeat without saying so, until stopped', () => {
  const book = Cuaderno.empty();
  note(book, { date: '2026-07-01', category: 'luz', kind: 'expense' });
  note(book, { date: '2026-07-02', category: 'sup', kind: 'expense' });
  assert.deepEqual(
    Array.from(Cuaderno.due(book, '2026-08'), (b) => b.category),
    ['luz'],
  );
  note(book, { date: '2026-08-05', category: 'luz', kind: 'expense' });
  assert.equal(Cuaderno.due(book, '2026-08').length, 0);
  book.bills[0].end = '2026-09';
  note(book, { date: '2026-10-01', category: 'luz', kind: 'expense' });
  assert.equal(Cuaderno.due(book, '2026-11').length, 0);
  note(book, { date: '2026-11-01', category: 'luz', kind: 'expense', monthly: true });
  assert.equal(Cuaderno.due(book, '2026-12').length, 1);
});

test('fixed bills are expected without amounts until noted or stopped', () => {
  const book = Cuaderno.empty();
  const names = (period) =>
    Array.from(Cuaderno.probables(book, period, '2026-12'), (b) => b.category);
  assert.ok(names('2026-12').includes('alq'));
  assert.equal(names('2026-11').length, 0);
  Cuaderno.stop(book, 'club', '2026-12');
  assert.ok(!names('2027-01').includes('club'));
  note(book, { date: '2026-12-03', category: 'alq', kind: 'expense' });
  assert.ok(!names('2026-12').includes('alq'));
  for (const c of names('2026-12'))
    assert.equal(Leer.leer(Leer.C[c][0] + ' 100', { today: '2026-12-31' })[0].c, c);
});

const NUEVOS = [
  'ayuda',
  'indep',
  'jub',
  'alqin',
  'net',
  'prep',
  'trans',
  'deliv',
  'masc',
  'educ',
  'cuotas',
  'ahorro',
];

test('a new notebook waits for onboarding; a saved one is Mum’s and never asks', () => {
  assert.equal(Cuaderno.fresh(Cuaderno.empty()), true);
  assert.equal(Cuaderno.fresh(Cuaderno.empty({ 'b osde|true': 'os' })), false);
  const saved = Cuaderno.empty();
  note(saved);
  const reopened = structuredClone(saved);
  assert.equal(Cuaderno.fresh(reopened), false);
  assert.equal(reopened.setup, undefined);
  assert.equal(Cuaderno.setup(reopened), Cuaderno.MAMA);
  assert.equal(reopened.entries.length, 1);
  const chosen = Cuaderno.empty();
  Cuaderno.start(chosen, 'general');
  assert.equal(Cuaderno.fresh(structuredClone(chosen)), false);
  assert.throws(() => Cuaderno.start(Cuaderno.empty(), 'otro'));
  assert.throws(() => Cuaderno.start(Cuaderno.empty(), 'general', { ingresos: ['nada'] }));
  for (const c of Cuaderno.SOLO_MAMA)
    assert.throws(() => Cuaderno.start(Cuaderno.empty(), 'general', { diario: [c] }), c);
});

test('Mum’s setup is exactly what the app had before', () => {
  const book = Cuaderno.empty();
  Cuaderno.start(book, 'mama');
  const mama = Cuaderno.setup(structuredClone(book));
  assert.deepEqual(
    Array.from(mama.categories),
    Object.keys(Leer.C).filter((c) => !NUEVOS.includes(c)),
  );
  assert.deepEqual(Array.from(Cuaderno.fijos(book)), Array.from(Cuaderno.FIJOS));
  assert.deepEqual(Array.from(mama.rapidos), ['part', 'os', 'sup']);
  assert.deepEqual({ ...mama.names }, {});
  assert.deepEqual({ ...mama.groups }, {});
});

test('the answers offer nothing specific to Mum', () => {
  const offered = [
    ...Cuaderno.INGRESOS.flatMap((o) => o[2]),
    ...Cuaderno.CASA.flatMap((o) => o[2]),
    ...Cuaderno.MENSUALES,
    ...Cuaderno.DIARIO,
  ];
  for (const c of Cuaderno.SOLO_MAMA) assert.ok(!offered.includes(c), c);
  for (const c of offered) assert.ok(Object.hasOwn(Leer.C, c), c);
});

test('skipping the questions gives a short, general notebook', () => {
  const book = Cuaderno.empty();
  Cuaderno.start(book, 'general');
  const general = Cuaderno.setup(structuredClone(book));
  for (const c of [...Cuaderno.SOLO_MAMA, 'part', 'os', 'hijo'])
    assert.ok(!general.categories.includes(c), c);
  for (const c of Cuaderno.SIEMPRE) assert.ok(general.categories.includes(c), c);
  assert.equal(general.names.facu, 'Sueldo');
  assert.deepEqual(Array.from(general.rapidos), ['facu', 'sup', 'trans']);
  assert.deepEqual(Array.from(general.fijos), ['facu', 'luz', 'gas', 'agua', 'net']);
  assert.deepEqual(
    Array.from(Cuaderno.probables(book, '2026-12', '2026-12'), (b) => b.category),
    ['facu', 'luz', 'gas', 'agua', 'net'],
  );
  note(book, { date: '2026-12-02', category: 'luz', kind: 'expense' });
  assert.deepEqual(
    Array.from(Cuaderno.due(book, '2027-01'), (b) => b.category),
    ['luz'],
  );
});

test('the answers decide categories, monthly bills with amounts and quick buttons', () => {
  const book = Cuaderno.empty();
  Cuaderno.start(book, 'general', {
    ingresos: ['consultas', 'cuenta'],
    casa: 'alquilo',
    mensuales: ['luz', 'prep', 'alq'],
    montos: { alq: 50000000, luz: 4590000, sup: 100, gas: -5 },
    diario: ['sup', 'masc'],
  });
  const mine = Cuaderno.setup(structuredClone(book));
  assert.deepEqual(Array.from(mine.categories.filter((c) => !Cuaderno.SIEMPRE.includes(c))), [
    'part',
    'luz',
    'alq',
    'sup',
    'indep',
    'prep',
    'masc',
  ]);
  assert.deepEqual(Array.from(mine.rapidos), ['part', 'indep', 'sup']);
  assert.deepEqual(Array.from(mine.fijos), ['luz', 'prep', 'alq']);
  assert.deepEqual({ ...mine.montos }, { alq: 50000000, luz: 4590000 });
  const expected = Cuaderno.probables(book, '2026-12', '2026-12');
  assert.equal(expected.find((b) => b.category === 'alq').amount, 50000000);
  assert.equal(expected.find((b) => b.category === 'prep').amount, undefined);
  note(book, { date: '2026-12-01', category: 'sup', kind: 'expense' });
  note(book, { date: '2026-12-01', category: 'alq', kind: 'expense', amount: 50000000 });
  assert.deepEqual(
    Array.from(Cuaderno.due(book, '2027-01'), (b) => b.category),
    ['alq'],
  );
});

test('someone who does not work can start with money they receive, or with nothing', () => {
  const helped = Cuaderno.empty();
  Cuaderno.start(helped, 'general', { ingresos: ['ayuda'], diario: ['sup'] });
  const mine = Cuaderno.setup(helped);
  assert.ok(mine.categories.includes('ayuda'));
  assert.ok(!mine.categories.includes('facu'));
  assert.deepEqual(Array.from(mine.rapidos), ['ayuda', 'sup', 'otro']);
  const none = Cuaderno.empty();
  Cuaderno.start(none, 'general', { ingresos: [], diario: ['sup'] });
  assert.ok(!Cuaderno.setup(none).categories.includes('facu'));
  assert.deepEqual(Array.from(Cuaderno.setup(none).rapidos), ['sup', 'otro']);
});

test('a bank statement never suggests a category the notebook does not use', () => {
  const rows = [
    { description: 'OSDE PRESTACIONES', signedAmount: 5000000 },
    { description: 'COMERCIO', signedAmount: -300000, extra: true },
    { description: 'CARREFOUR', signedAmount: -300000 },
    { description: 'YPF AV CORRIENTES', signedAmount: -3000000 },
    { description: 'DEBITO AUTOMATICO OSDE', signedAmount: -9000000 },
  ];
  const mama = Cuaderno.empty(),
    general = Cuaderno.empty(),
    therapist = Cuaderno.empty();
  Cuaderno.start(general, 'general');
  Cuaderno.start(therapist, 'general', {
    ingresos: ['consultas'],
    mensuales: ['prep'],
    diario: ['sup'],
  });
  assert.deepEqual(
    rows.map((r) => Cuaderno.guess(mama, r)),
    ['os', 'hijo', 'sup', 'pending', 'pending'],
  );
  assert.deepEqual(
    rows.map((r) => Cuaderno.guess(general, r)),
    ['pending', 'pending', 'sup', 'trans', 'pending'],
  );
  assert.deepEqual(
    rows.map((r) => Cuaderno.guess(therapist, r)),
    ['pending', 'pending', 'sup', 'pending', 'prep'],
  );
});

test("an additional card is only filed as the children's in Mum's setup", () => {
  const supermarketOnExtraCard = {
    description: 'CARREFOUR',
    signedAmount: -300000,
    extra: true,
  };
  const mama = Cuaderno.empty(),
    general = Cuaderno.empty(),
    generalWithChildren = Cuaderno.empty();
  Cuaderno.start(general, 'general');
  Cuaderno.start(generalWithChildren, 'general', { diario: ['sup', 'hijo'] });
  assert.equal(Cuaderno.guess(mama, supermarketOnExtraCard), 'hijo');
  assert.equal(Cuaderno.guess(general, supermarketOnExtraCard), 'sup');
  assert.equal(Cuaderno.guess(generalWithChildren, supermarketOnExtraCard), 'sup');
});

test('renting only makes rent a monthly bill while it is ticked', () => {
  const ticked = Cuaderno.plan({ casa: 'alquilo', mensuales: ['luz', 'alq'], diario: ['sup'] });
  const unticked = Cuaderno.plan({ casa: 'alquilo', mensuales: ['luz'], diario: ['sup'] });
  assert.deepEqual(Array.from(ticked.fijos), ['luz', 'alq']);
  assert.deepEqual(Array.from(unticked.fijos), ['luz']);
  assert.ok(unticked.categories.includes('alq'));
});

test("charging per consultation uses general words, not Mum's patients and obra social", () => {
  const consultations = Cuaderno.INGRESOS.find(([id]) => id === 'consultas');
  assert.deepEqual(Array.from(consultations[2]), ['part']);
  const book = Cuaderno.empty();
  Cuaderno.start(book, 'general', { ingresos: ['consultas'], diario: ['sup'] });
  const general = Cuaderno.setup(book);
  const shownWords = [
    ...Cuaderno.INGRESOS.map(([, label]) => label),
    ...general.categories.map((c) => general.names[c] || Leer.C[c][0]),
    ...Object.values(general.groups),
  ].join(' ');
  assert.doesNotMatch(shownWords, /paciente|obra social|consultorio|particular/i);
  assert.ok(!general.categories.includes('os'));
});

test('amounts show the thousands dot as they are typed and read back the same', () => {
  const { formatAmountAsTyped } = vm.runInNewContext(
    read('../js/importe.js') + '\n({formatAmountAsTyped})',
  );
  const box = () => ({
    value: '',
    selectionStart: 0,
    setSelectionRange(position) {
      this.selectionStart = position;
    },
  });
  const type = (input, keys) => {
    let digitsBefore = '';
    for (const key of keys) {
      const at = input.selectionStart;
      input.value = input.value.slice(0, at) + key + input.value.slice(at);
      input.selectionStart = at + 1;
      digitsBefore = formatAmountAsTyped(
        input,
        { inputType: 'insertText', data: key },
        digitsBefore,
      );
    }
    return input.value;
  };
  assert.equal(type(box(), '50000'), '50.000');
  assert.equal(money(type(box(), '50000')), 50000);
  assert.equal(type(box(), '1234567'), '1.234.567');
  assert.equal(type(box(), '50 mil'), '50');
  assert.equal(type(box(), '1500.5'), '1.500,5');
  assert.equal(money(type(box(), '1500.5')), 1500.5);
  const pasted = box();
  pasted.value = '$ 45.900,50';
  formatAmountAsTyped(pasted, { inputType: 'insertFromPaste' }, '');
  assert.equal(pasted.value, '45.900,50');
  assert.equal(money(pasted.value), 45900.5);
});

test('a category of your own can be added to a group and used for entries and statements', () => {
  const book = Cuaderno.empty();
  Cuaderno.start(book, 'general');
  const id = Cuaderno.addCategory(book, 'Personal', '  Peluquería  ');
  const reopened = JSON.parse(JSON.stringify(book));
  assert.equal(Cuaderno.categoryName(reopened, id), 'Peluquería');
  assert.ok(Cuaderno.visibleCategories(reopened).includes(id));
  assert.ok(Cuaderno.groupMembers(reopened, 'Personal').includes(id));
  assert.equal(!!Cuaderno.category(reopened, id)[2], false);
  const item = Cuaderno.entry(reopened, {
    date: '2026-07-15',
    category: id,
    kind: 'expense',
    amount: 1500000,
  });
  assert.equal(item.category, id);
  const tip = Cuaderno.addCategory(reopened, 'Otros trabajos', 'Propinas');
  assert.equal(!!Cuaderno.category(reopened, tip)[2], true);
  const row = {
    id: 'r',
    date: '2026-07-20',
    description: 'PELUQUERIA LOLA',
    signedAmount: -900000,
  };
  reopened.rows.push(row);
  Cuaderno.record(reopened, row, { category: id, remember: true });
  assert.equal(reopened.entries.at(-1).category, id);
  assert.equal(Cuaderno.guess(reopened, { ...row, id: 'r2' }), id);
  assert.throws(() => Cuaderno.addCategory(reopened, 'Personal', 'peluqueria'));
  assert.throws(() => Cuaderno.addCategory(reopened, 'Inventado', 'Algo'));
  assert.throws(() => Cuaderno.addCategory(reopened, 'Personal', '   '));
  assert.throws(() => Cuaderno.addCategory(reopened, 'Personal', 'x'.repeat(41)));
  assert.equal(Object.hasOwn(Leer.C, id), false);
});

test('renaming a category shows the new name for past entries too, and an empty name goes back', () => {
  const book = Cuaderno.empty();
  note(book, { category: 'don', kind: 'expense' });
  Cuaderno.renameCategory(book, 'don', 'Diezmo');
  const reopened = structuredClone(book);
  assert.equal(Cuaderno.categoryName(reopened, reopened.entries[0].category), 'Diezmo');
  assert.equal(Cuaderno.renamed(reopened, 'don'), true);
  assert.throws(() => Cuaderno.renameCategory(reopened, 'sup', 'diezmo'));
  assert.throws(() => Cuaderno.renameCategory(reopened, 'nada', 'Algo'));
  Cuaderno.renameCategory(reopened, 'don', '');
  assert.equal(Cuaderno.categoryName(reopened, 'don'), 'Donaciones');
  assert.equal(Cuaderno.renamed(reopened, 'don'), false);
  const general = Cuaderno.empty();
  Cuaderno.start(general, 'general');
  Cuaderno.renameCategory(general, 'facu', 'Sueldo');
  assert.deepEqual({ ...general.ownCategories.names }, {});
  const id = Cuaderno.addCategory(general, 'Casa', 'Jardín');
  Cuaderno.renameCategory(general, id, 'Jardinero');
  assert.equal(Cuaderno.categoryName(general, id), 'Jardinero');
  assert.throws(() => Cuaderno.renameCategory(general, id, ''));
});

test('a hidden category leaves the picker, but its entries stay and count', () => {
  const book = Cuaderno.empty();
  Cuaderno.start(book, 'general');
  note(book, { category: 'sup', kind: 'expense', amount: 300000 });
  Cuaderno.hideCategory(book, 'sup');
  Cuaderno.hideCategory(book, 'luz');
  const reopened = structuredClone(book);
  assert.equal(Cuaderno.visibleCategories(reopened).includes('sup'), false);
  assert.equal(Cuaderno.categoryIds(reopened).includes('sup'), true);
  assert.equal(Cuaderno.categoryName(reopened, 'sup'), 'Comida y súper');
  assert.equal(reopened.entries.length, 1);
  assert.equal(Cuaderno.fijos(reopened).includes('luz'), false);
  assert.equal(
    Cuaderno.guess(reopened, { description: 'CARREFOUR', signedAmount: -300000 }),
    'pending',
  );
  assert.throws(() => Cuaderno.hideCategory(reopened, 'efvo'));
  assert.equal(Cuaderno.addCategory(reopened, 'Comida', 'comida y super'), 'sup');
  assert.equal(Cuaderno.visibleCategories(reopened).includes('sup'), true);
  Cuaderno.hideCategory(reopened, 'luz', false);
  assert.equal(Cuaderno.fijos(reopened).includes('luz'), true);
});

test('Mum’s notebook without categories of her own looks exactly as before', () => {
  const book = Cuaderno.empty();
  note(book);
  const mama = Cuaderno.setup(book);
  assert.deepEqual(Array.from(Cuaderno.visibleCategories(book)), Array.from(mama.categories));
  assert.deepEqual(Array.from(Cuaderno.fijos(book)), Array.from(Cuaderno.FIJOS));
  for (const c of Object.keys(Leer.C)) {
    assert.equal(Cuaderno.categoryName(book, c), Leer.C[c][0]);
    assert.equal(Cuaderno.category(book, c), Leer.C[c]);
  }
  assert.deepEqual(Array.from(Cuaderno.categoryIds(book)), Object.keys(Leer.C));
  assert.equal(book.ownCategories, undefined);
  assert.deepEqual(
    Array.from(Cuaderno.GROUPS.flatMap((g) => g[1])).sort(),
    Object.keys(Leer.C).sort(),
  );
});
