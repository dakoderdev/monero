const { C, key, idOf } = Leer;
const notebook = 'personal';
const today = () => Calendario.today();
const $ = (selector) => document.querySelector(selector);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const moneyText = (cents) => '$' + Math.round(cents / 100).toLocaleString('es-AR');
const pesosText = (cents) =>
  (cents / 100).toLocaleString('es-AR', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
const fmt = (date, options) =>
  new Date(date).toLocaleDateString('es-AR', { ...options, timeZone: 'UTC' });
const dateText = (date) => fmt(date, { day: 'numeric', month: 'short', year: 'numeric' });
const custom = (c) => c === 'otro' || c === 'otroin';
const catName = (c) => (state && Cuaderno.setup(book()).names[c]) || C[c][0];
const groupName = (g) => (state && Cuaderno.setup(book()).groups[g]) || g;
const inUse = (c) => !state || Cuaderno.setup(book()).categories.includes(c);
const categoryName = (e) => (custom(e.category) && e.label ? e.label : catName(e.category));
const billName = (b) => b.name || categoryName(b);
const sum = (entries) => entries.reduce((total, e) => total + e.amount, 0);
let undoTimer;
// "Deshacer" acompaña al aviso y se va con él
function hint(s, undo = false) {
  clearTimeout(undoTimer);
  $('#hint').textContent = s;
  $('#undo').hidden = !undo;
  if (undo) undoTimer = setTimeout(() => hint(''), 10000);
}
let db,
  state,
  anchor = today(),
  view = 'mes',
  expanded;
let pick = null,
  review = null,
  busy = false;
const book = () => state.book;
function seed() {
  let rules = {};
  try {
    const old = JSON.parse(localStorage.getItem('monero.reglas') || '{}');
    for (const [k, v] of Object.entries(old)) if (v === '' || Object.hasOwn(C, v)) rules[k] = v;
  } catch {
    /* si las reglas viejas no se pueden leer, se empieza sin ellas */
  }
  const data = Cuaderno.empty(rules);
  return { revision: 0, book: data, undo: null };
}
async function commit(change, undo = false) {
  if (busy || !state) return false;
  busy = true;
  try {
    state = await Cuaderno.transact(db, notebook, state.revision, (old) => {
      if (undo) return { revision: old.revision + 1, book: old.undo, undo: null };
      const next = structuredClone(old.book);
      change(next);
      return { revision: old.revision + 1, book: next, undo: old.book };
    });
    return true;
  } catch (err) {
    hint(err.message);
    return false;
  } finally {
    busy = false;
  }
}
function period(date) {
  return view === 'mes' ? date.slice(0, 7) : Calendario.monday(date);
}
function details(e) {
  const evidence = book()
    .rows.filter((r) => r.entryId === e.id)
    .map((r) => {
      const source = book().statements.find((s) => s.id === r.statementId)?.source;
      return (
        '<small>' +
        esc(
          [source, dateText(r.date), r.description, moneyText(Math.abs(r.signedAmount))].join(
            ' · ',
          ),
        ) +
        '</small>'
      );
    })
    .join('');
  const k = '@' + e.id,
    category = e.kind === 'transfer' ? '' : opener(k, 'Cambiar rubro');
  return (
    '<div class="r sub"><span>' +
    longDay(e.date) +
    evidence +
    category +
    '</span><span>' +
    moneyText(e.amount) +
    '</span><button data-delete="' +
    e.id +
    '" aria-label="Borrar anotación">×</button></div>' +
    (pick === k ? chips(k, { income: e.kind === 'income', current: e.category }) : '')
  );
}
// de qué hijo es: lo dice la tarjeta adicional, o lo que se escribió ("hijo andres 5000")
const cardName = (r) => r.detail?.match(/^tarjeta de ([^\s,]+)/)?.[1];
function child(e) {
  const card = book()
    .rows.filter((r) => r.entryId === e.id)
    .map(cardName)
    .find(Boolean);
  const name =
    card ||
    key(e.label || '')
      .replace(/\b(hijos?|hijas?|mi|para|de|del|la|el)\b/g, ' ')
      .trim();
  return name.replace(/(^|\s)\p{L}/gu, (l) => l.toUpperCase());
}
function byChild(entries) {
  const names = [...new Set(entries.map(child))]
    .map((n) => [n, entries.filter((e) => child(e) === n)])
    .sort((a, b) => sum(b[1]) - sum(a[1]));
  if (names.length === 1 && !names[0][0]) return entries.map(details).join('');
  return names
    .map(
      ([n, list]) =>
        '<div class="r hijo"><b>' +
        esc(n || 'Sin nombre') +
        '</b><span>' +
        moneyText(sum(list)) +
        '</span></div>' +
        list.map(details).join(''),
    )
    .join('');
}
function groups(entries) {
  const grouped = entries.reduce((m, e) => {
    const k = idOf(e.category, e.label);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(e);
    return m;
  }, new Map());
  return [...grouped]
    .sort((a, b) => sum(b[1]) - sum(a[1]))
    .map(([k, list]) => {
      const income = list[0].kind === 'income',
        practice = ['part', 'os'].includes(list[0].category);
      return (
        '<button class="r" data-group="' +
        esc(k) +
        '" aria-expanded="' +
        (expanded === k) +
        '"><span class="n">' +
        esc(categoryName(list[0])) +
        (income ? '' : braille(sum(list) / 100)) +
        '</span><span class="' +
        (income ? 'in' : 'out') +
        '">' +
        (income ? (practice ? '' : '+') : '−') +
        moneyText(sum(list)) +
        '</span>' +
        arrow +
        '</button>' +
        (expanded === k
          ? (list.sort((a, b) => b.date.localeCompare(a.date)),
            k === 'hijo' || k === 'hijosalq' ? byChild(list) : list.map(details).join(''))
          : '')
      );
    })
    .join('');
}
// ---- elegir rubro: siempre agrupados y siempre en el mismo lugar
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
function opener(k, text) {
  return (
    '<button type="button" class="abre" data-abre="' +
    esc(k) +
    '" aria-expanded="' +
    (pick === k) +
    '">' +
    esc(text) +
    arrow +
    '</button>'
  );
}
const GRUPOS = [
  ['Consultorio', ['part', 'os']],
  ['Otros trabajos', ['facu', 'indep', 'jub', 'alqin', 'ayuda', 'horas', 'otroin']],
  ['Casa', ['alq', 'exp', 'luz', 'agua', 'gas', 'net', 'inmo', 'seg', 'mueb']],
  ['Comida', ['sup', 'verd', 'deliv', 'shab']],
  ['Transporte', ['trans']],
  ['Hijos y regalos', ['hijo', 'hijosalq', 'masc', 'reg']],
  ['Personal', ['salud', 'prep', 'ropa', 'educ', 'sus']],
  ['Salidas y viajes', ['sal', 'vac']],
  ['Club y comunidad', ['club', 'cisi', 'don']],
  ['Ahorro y deudas', ['ahorro', 'cuotas']],
  ['Otros', ['imp', 'efvo', 'otro']],
];
// primero lo que entra, después lo que sale
function grouped(list, chip) {
  return [true, false]
    .map((income) => {
      const groups = GRUPOS.map(([name, all]) => [
        name,
        all.filter((c) => list.includes(c) && !!C[c][2] === income),
      ]).filter((g) => g[1].length);
      return groups.length
        ? '<p class="sentido ' +
            (income ? 'in">Ingreso' : 'out">Egreso') +
            '</p>' +
            groups
              .map(
                ([name, cs]) =>
                  '<div class="grupo" role="group" aria-label="' +
                  groupName(name) +
                  '"><span>' +
                  groupName(name) +
                  '</span><div class="chips">' +
                  cs.map(chip).join('') +
                  '</div></div>',
              )
              .join('')
        : '';
    })
    .join('');
}
function chips(k, { income, current, none, bills = [] }) {
  const list = Object.keys(C).filter(
    (c) =>
      (inUse(c) || c === current) &&
      (income === undefined || !!C[c][2] === income) &&
      (c !== 'efvo' || c === current),
  );
  const chip = (c, text, bill = '') =>
    '<button type="button" data-para="' +
    esc(k) +
    '" data-pon="' +
    c +
    '" data-mensual="' +
    bill +
    '" aria-pressed="' +
    (c === current) +
    '">' +
    esc(text) +
    '</button>';
  return (
    '<div class="rubros">' +
    (bills.length
      ? '<div class="chips">' +
        bills.map((b) => chip(b.category, billName(b), b.id)).join('') +
        '</div>'
      : '') +
    grouped(list, (c) => chip(c, catName(c))) +
    (none ? '<div class="chips">' + chip('', 'No contar') + '</div>' : '') +
    '</div>'
  );
}
// ---- anotar, en dos pasos: cuánto y qué fue; después, cuándo
let paso = 1,
  elegido = null,
  lista = false,
  mensual = null; // mensual: el que se está confirmando desde el cuaderno
const nuevo = $('#nuevo');
// el importe es un campo común con la tipografía de puntos (puntos.ttf): cada columna mide 0,1 em
const largo = (text) =>
  [...text].reduce((n, c) => n + (c === '.' ? 0.2 : c === ',' ? 0.3 : 0.6), 0);
function renderAmount() {
  const input = nuevo.importe,
    arrow = $('#flecha'),
    income = elegido && !!C[elegido][2],
    wide = largo(input.value || '0') + 0.1;
  input.style.width = wide + 'em';
  arrow.textContent = elegido ? (income ? '↑' : '↓') : '';
  arrow.className = income ? 'in' : 'out';
  // con esto el tamaño baja solo cuando la cifra no entra
  $('.cifra').style.setProperty('--largo', 0.6 + wide + (elegido ? 0.7 : 0));
}
// pone los puntos de miles mientras se escribe, sin mover el cursor de lugar
function formatAmount(e) {
  const input = nuevo.importe,
    typed = e.inputType && e.inputType !== 'insertFromPaste';
  let text = input.value,
    at = input.selectionStart ?? text.length;
  // el punto del teclado es la coma de los centavos
  if (typed && e.data === '.') text = text.slice(0, at - 1) + ',' + text.slice(at);
  // si vino de afuera, "35.000" son miles y "35.50" son centavos, igual que lee money()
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
  // borrar un punto de miles borra la cifra de al lado
  if (e.inputType === 'deleteContentBackward' && before + after === amountBefore)
    before = before.slice(0, -1);
  let [whole, ...cents] = (before + after).split(',');
  const zeros = whole.length - whole.replace(/^0+(?=\d)/, '').length;
  whole = whole.slice(zeros, zeros + 9);
  const dec = cents.length ? ',' + cents.join('').slice(0, 2) : '';
  if (dec && !whole) {
    whole = '0';
    before = '0' + before;
  }
  amountBefore = whole + dec;
  input.value = whole.replace(/\B(?=(\d{3})+$)/g, '.') + dec;
  let left = Math.max(0, before.length - zeros),
    pos = 0;
  while (left && pos < input.value.length) if (input.value[pos++] !== '.') left--;
  input.setSelectionRange(pos, pos);
}
let amountBefore = '';
// el primer campo sin completar de este paso
function missing() {
  if (paso === 1)
    return !(money(nuevo.importe.value) > 0) ? nuevo.importe : !elegido ? $('#rubro button') : null;
  if (custom(elegido) && !mensual && !nuevo.que.value.trim()) return nuevo.que;
  return nuevo.fecha.value ? null : nuevo.fecha;
}
function renderSave() {
  const b = $('#nuevo [type=submit]');
  b.textContent = paso === 1 ? 'Seguir' : 'Guardar ' + (C[elegido][2] ? 'ingreso' : 'egreso');
  // "Seguir" aparece cuando hay con qué seguir; el extracto se ofrece mientras no se empezó nada
  b.hidden = paso === 1 && !!missing();
  $('#up').hidden = paso === 2 || lista || !!elegido || !!nuevo.importe.value;
  document
    .querySelectorAll('[data-dia]')
    .forEach((x) =>
      x.setAttribute(
        'aria-pressed',
        Calendario.offset(today(), +x.dataset.dia) === nuevo.fecha.value,
      ),
    );
}
function renderEntry() {
  const c = elegido;
  const button = (x, text = catName(x)) =>
    '<button type="button" data-nuevo="' +
    x +
    '" aria-pressed="' +
    (x === c) +
    '">' +
    esc(x === c && mensual ? mensual.name : text) +
    '</button>';
  // siempre tres y "Todos": llenan una grilla de dos por dos
  const rapidos = state ? Cuaderno.setup(book()).rapidos : [];
  const quick = c && !rapidos.includes(c) ? [c, ...rapidos.slice(0, 2)] : rapidos;
  const toggle =
    '<button type="button" class="abre" data-lista aria-expanded="' +
    lista +
    '">' +
    (lista ? 'Menos rubros' : 'Más rubros') +
    arrow +
    '</button>';
  // la lista completa reemplaza a los rápidos, para no mostrar dos veces lo mismo
  $('#rubro').innerHTML = lista
    ? '<div class="rapidos una">' +
      toggle +
      '</div><div class="rubros">' +
      grouped(
        Object.keys(C).filter((x) => x !== 'efvo' && x !== 'imp' && inUse(x)),
        (x) => button(x),
      ) +
      '</div>'
    : '<div class="rapidos">' +
      quick.map((x) => button(x, x === 'part' ? 'Paciente' : undefined)).join('') +
      toggle +
      '</div>';
  $('#que-es').textContent = c ? mensual?.name || catName(c) : '';
  nuevo.que.parentElement.hidden = !c || !custom(c) || !!mensual;
  // los fijos ya se repiten solos
  nuevo.mensual.parentElement.hidden = !c || !!mensual || Cuaderno.fijos(book()).includes(c);
  $('#rubro').hidden = nuevo.importe.readOnly = paso === 2;
  $('#paso2').hidden = $('#volver').hidden = paso === 1;
  renderAmount();
  renderSave();
}
function goStep(n) {
  paso = n;
  lista = false;
  renderEntry();
  scrollTo(0, 0);
  // al volver no se abre el teclado: capaz solo quiere cambiar el rubro
  if (n === 2)
    (nuevo.que.parentElement.hidden ? $('[data-dia]') : nuevo.que).focus({ preventScroll: true });
}
function resetEntry() {
  nuevo.reset();
  nuevo.fecha.value = today();
  amountBefore = '';
  elegido = mensual = null;
  lista = false;
  paso = 1;
  renderEntry();
}
// tocar al lado de la cifra también es tocar el campo, y no tiene que cerrar el teclado
$('.caja').addEventListener('mousedown', (e) => {
  if (e.target !== nuevo.importe) e.preventDefault();
});
$('.caja').addEventListener('click', (e) => {
  if (e.target === nuevo.importe || document.activeElement === nuevo.importe) return;
  nuevo.importe.focus();
  nuevo.importe.setSelectionRange(nuevo.importe.value.length, nuevo.importe.value.length);
});
nuevo.oninput = (e) => {
  if (e.target === nuevo.importe) {
    formatAmount(e);
    renderAmount();
  }
  renderSave();
};
nuevo.onsubmit = async (event) => {
  event.preventDefault();
  if (busy || review) return;
  const falta = missing();
  if (falta) {
    falta.focus();
    return;
  }
  if (paso === 1) {
    goStep(2);
    return;
  }
  const c = elegido,
    bill = mensual,
    date = nuevo.fecha.value,
    amount = Cuaderno.cents(money(nuevo.importe.value));
  const name = bill ? bill.label : custom(c) ? nuevo.que.value.trim() : '';
  if (
    await commit((data) =>
      Cuaderno.entry(data, {
        date,
        category: c,
        amount,
        label: name,
        billName: name,
        billId: bill?.id,
        occurrence: bill?.period,
        kind: C[c][2] ? 'income' : 'expense',
        monthly: nuevo.mensual.checked,
      }),
    )
  ) {
    anchor = date;
    draw();
    hint('Anotado: ' + (bill?.name || name || catName(c)) + ' ' + moneyText(amount), true);
    resetEntry();
    scrollTo(0, 0); // sin foco en el importe: en el teléfono volvería a abrir el teclado
  }
};
function repaint(k) {
  if (k[0] === '@') draw();
  else renderReview();
}
async function choose(k, c, bill) {
  pick = null;
  if (k[0] === '@') {
    if (
      await commit((data) => {
        const item = data.entries.find((x) => x.id === k.slice(1));
        if (item.kind === 'transfer' || !C[c] || !!C[c][2] !== (item.kind === 'income'))
          throw Error('Revisá el rubro.');
        item.category = c;
        for (const r of data.rows)
          if (r.entryId === item.id && !generic(r) && c !== 'shab')
            data.rules[Cuaderno.bankRule(r)] = c;
      })
    )
      hint('Rubro cambiado', true);
    draw();
    return;
  }
  answer(k, c, bill);
}
function monthText(date) {
  const m = fmt(date, { month: 'long' });
  return (
    m[0].toUpperCase() +
    m.slice(1) +
    (date.slice(0, 4) === today().slice(0, 4) ? '' : ' ' + date.slice(0, 4))
  );
}
function weekText(from) {
  const to = Calendario.offset(from, 6),
    m = (d) => fmt(d, { month: 'short' });
  return (
    +from.slice(8) + (m(from) === m(to) ? '' : ' ' + m(from)) + '–' + +to.slice(8) + ' ' + m(to)
  );
}
// los gráficos usan la misma grilla de puntos que el total
// los apagados crecen de arriba hacia abajo, con la misma curva que detrás del total (importe.js)
// el cuaderno dice cómo viene el mes; el resumen compara: los últimos 6 meses juntos, o el mes que se toque acá
let tab = 'cuaderno',
  month = null;
const mover = barras($('#r-grafico'));
const monthButton = (m) =>
  '<button type="button" class="col" aria-pressed="' +
  (m.date === month) +
  '" data-mes="' +
  m.date +
  '"' +
  (m.income || m.expense ? '' : ' disabled') +
  ' aria-label="' +
  fmt(m.date, { month: 'long' }) +
  ': entró ' +
  moneyText(m.income) +
  ', salió ' +
  moneyText(m.expense) +
  '"><span>' +
  fmt(m.date, { month: 'short' }).replace('.', '') +
  '</span></button>';
const percent = (v, all) => (v / all < 0.005 ? '<1' : Math.round((v / all) * 100)) + '%';
// cada grupo tiene siempre el mismo color, gaste mucho o poco
const COLOR = {
  Casa: '#2f78d0',
  Comida: '#cf4f1c',
  'Hijos y regalos': '#12805c',
  Personal: '#b07400',
  'Salidas y viajes': '#c43f77',
  'Club y comunidad': '#6b8e00',
  Transporte: '#7a4fc4',
  'Ahorro y deudas': '#0f7f8c',
  Otros: '#6f7672',
};
// un punto por cada 1%, sobre un ancho de cien; lo que existe se ve aunque sea con uno
function hundred(share, color) {
  const lit = Math.max(1, Math.round(share * 100));
  let c = '';
  for (let i = 0; i < lit; i++)
    c += '<circle cx="' + ((i >> 1) + 0.5) + '" cy="' + ((i % 2) + 0.5) + '" r=".42"/>';
  return '<svg viewBox="0 0 50 2" fill="' + color + '" aria-hidden="true">' + c + '</svg>';
}
// una sola tira: llenos los particulares, huecos los de obra social, todos del mismo tamaño
function strip(part, os) {
  const wide = 50,
    all = part + os,
    full =
      part && os
        ? Math.min(wide - 1, Math.max(1, Math.round((part / all) * wide)))
        : part
          ? wide
          : 0;
  let c = '';
  for (let x = 0; x < wide; x++)
    for (let y = 0; y < 4; y++)
      c +=
        '<circle cx="' +
        (x + 0.5) +
        '" cy="' +
        (y + 0.5) +
        (x < full ? '" r=".42"/>' : '" r=".35" class="hueco"/>');
  const side = (name, v, hollow) =>
    '<p><i' +
    (hollow ? ' class="hueco"' : '') +
    '></i><b>' +
    percent(v, all) +
    '</b> ' +
    name +
    '<small>' +
    moneyText(v) +
    '</small></p>';
  return (
    '<svg class="tira" viewBox="0 0 ' +
    wide +
    ' 4" aria-hidden="true">' +
    c +
    '</svg><div class="lados">' +
    side(C.part[0], part) +
    side(C.os[0], os, true) +
    '</div>'
  );
}
function chart() {
  const from = Calendario.monthStart(today(), -5).slice(0, 7),
    to = today().slice(0, 7);
  const inside = (e) =>
    month
      ? e.date.slice(0, 7) === month.slice(0, 7)
      : e.date.slice(0, 7) >= from && e.date.slice(0, 7) <= to;
  // si se borró todo lo del mes elegido, se vuelve al total
  if (month && !book().entries.some((e) => e.kind !== 'transfer' && inside(e))) month = null;
  const months = [-5, -4, -3, -2, -1, 0].map((d) => {
    const date = Calendario.monthStart(today(), d),
      list = book().entries.filter((e) => e.date.slice(0, 7) === date.slice(0, 7));
    const of = (kind) => sum(list.filter((e) => e.kind === kind));
    return { date, income: of('income'), expense: of('expense') };
  });
  const shown = book().entries.filter(inside),
    of = (test) => sum(shown.filter(test));
  const income = of((e) => e.kind === 'income'),
    expense = of((e) => e.kind === 'expense'),
    net = income - expense;
  const max = Math.max(...months.flatMap((m) => [m.income, m.expense]));
  $('#r-titulo').textContent = month ? monthText(month) : 'Últimos 6 meses';
  $('#r-todo').hidden = !month;
  $('#r-frase').textContent = !max
    ? 'Todavía no hay nada'
    : net
      ? (net > 0 ? 'Te quedaron ' : 'Te faltaron ') + moneyText(Math.abs(net))
      : 'Entró lo mismo que salió';
  $('#r-meses').hidden = !max;
  $('#r-in').textContent = moneyText(income);
  $('#r-out').textContent = moneyText(expense);
  $('#r-barras').innerHTML = months.map(monthButton).join('');
  if (max)
    mover(
      months.map((m) => [m.income / max, m.expense / max]),
      months.findIndex((m) => m.date === month),
    );
  const part = of((e) => e.category === 'part'),
    os = of((e) => e.category === 'os');
  const spent = GRUPOS.map(([name, all]) => [
    name,
    of((e) => e.kind === 'expense' && all.includes(e.category)),
  ])
    .filter((p) => p[1])
    .sort((a, b) => b[1] - a[1]);
  $('#r-detalle').innerHTML = !max
    ? '<p class="nada">Cuando anotes algo, el resumen aparece acá. <button data-tab="anotar">Anotar algo</button></p>'
    : '<h2>En qué se fue</h2>' +
      (spent.length
        ? '<ol class="fue">' +
          spent
            .map(
              ([name, v]) =>
                '<li><b>' +
                percent(v, expense) +
                '</b><span>' +
                groupName(name) +
                '</span><small>' +
                moneyText(v) +
                '</small>' +
                hundred(v / expense, COLOR[name]) +
                '</li>',
            )
            .join('') +
          '</ol>'
        : '<p class="nada">No hay gastos anotados en ' +
          (month ? 'este mes' : 'estos meses') +
          '.</p>');
  $('#r-consultorio').innerHTML =
    part + os ? '<h2>De dónde vino lo del consultorio</h2>' + strip(part, os) : '';
}
function showTab(name = tab) {
  tab = name;
  const inicio = !!state && (Cuaderno.fresh(book()) || obListo);
  $('#inicio').hidden = !inicio;
  const asking = inicio || !!review || !!$('#dolar');
  for (const id of ['cuaderno', 'anotar']) $('#' + id).hidden = asking || tab !== id;
  $('#grafico').hidden = asking || tab !== 'resumen';
  $('#tabs').hidden = asking;
  document.body.classList.toggle('cuaderno', tab === 'cuaderno' && !asking);
  // la barra del teléfono sigue el color de arriba de cada pestaña
  const negro = inicio ? !$('#portada').hidden : !asking && tab === 'cuaderno';
  $('meta[name=theme-color]').content = negro ? '#0d0f0e' : '#E5F2EB';
  document
    .querySelectorAll('#tabs [data-tab]')
    .forEach((b) =>
      b.dataset.tab === tab
        ? b.setAttribute('aria-current', 'page')
        : b.removeAttribute('aria-current'),
    );
}
function draw() {
  const p = period(anchor),
    week = Calendario.monday(anchor);
  // con año, el mes va abreviado para que entre en una línea
  $('#mes').textContent =
    view === 'mes' ? monthText(anchor).replace(/^(.{3})\S*(?= \d)/, '$1') : weekText(week);
  document
    .querySelectorAll('[data-v]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === view));
  const all = book().entries.filter((e) => period(e.date) === p);
  const income = all.filter((e) => e.kind === 'income'),
    expenses = all.filter((e) => e.kind === 'expense');
  const practice = income.filter((e) => ['part', 'os'].includes(e.category));
  const net = sum(income) - sum(expenses);
  chart();
  ponerTotal($('#total'), dots(moneyText(Math.abs(net)), net ? net < 0 : null, 58)); // 58 columnas: entra hasta $9.999.999
  $('#in').textContent = moneyText(sum(income));
  $('#out').textContent = moneyText(sum(expenses));
  $('#list').innerHTML =
    (income.length ? '<h3>Ingresos</h3>' : '') +
    (practice.length
      ? '<div class="cons"><div class="r padre"><b>Ingresos de consultorio</b><span class="in">' +
        moneyText(sum(practice)) +
        '</span></div>' +
        groups(practice) +
        '</div>'
      : '') +
    groups(income.filter((e) => !practice.includes(e))) +
    (expenses.length ? '<h3>Gastos</h3>' + groups(expenses) : '') +
    (income.length || expenses.length
      ? ''
      : '<p class="nada">No hay nada anotado en ' +
        (view === 'mes' ? 'este mes' : 'esta semana') +
        '. <button data-tab="anotar">Anotar algo</button></p>');
  const cash = all.filter((e) => e.category === 'efvo');
  $('#pend').innerHTML = cash.length
    ? '<details><summary>Retiros de efectivo <span>' +
      moneyText(sum(cash)) +
      '</span></summary>' +
      cash.map(details).join('') +
      '</details>'
    : '';
  const due = Cuaderno.due(book(), anchor.slice(0, 7)).concat(
    Cuaderno.probables(book(), anchor.slice(0, 7), today().slice(0, 7)),
  );
  $('#mensuales').innerHTML =
    view === 'mes' && due.length
      ? '<h2>Mensuales sin confirmar</h2>' +
        '<p class="hint">Se esperan este mes. Suman cuando anotás el importe.</p>' +
        due
          .map(
            (b) =>
              '<div class="r"><button data-bill="' +
              b.id +
              '">' +
              esc(billName(b)) +
              (b.amount ? ' <small>' + moneyText(b.amount) + '</small>' : '') +
              '</button><button data-end="' +
              b.id +
              '">Dejar de repetir</button></div>',
          )
          .join('')
      : '';
  const pending = book().rows.filter((r) => r.status === 'pending');
  $('#later').hidden = !pending.length || !!review;
  $('#later').textContent = 'Revisar pendientes (' + pending.length + ')';
}
const PHRASE = {
  os: 'es de la obra social',
  part: 'es de un paciente',
  facu: 'es el sueldo de la facultad',
  horas: 'es de un curso o el libro',
  otroin: 'es otro ingreso',
  luz: 'es la luz',
  alq: 'es el alquiler',
  exp: 'son las expensas',
  agua: 'es el agua',
  gas: 'es el gas',
  cisi: 'es CISI',
  inmo: 'es el registro inmobiliario',
  hijosalq: 'es el alquiler a los hijos',
  sup: 'es comida',
  verd: 'es la verdulería',
  shab: 'es para shabat',
  sal: 'es una salida',
  reg: 'es un regalo',
  hijo: 'es de los hijos',
  vac: 'son las vacaciones',
  club: 'es el club',
  don: 'es una donación',
  ropa: 'es ropa',
  imp: 'son impuestos',
  sus: 'es una suscripción',
  seg: 'es el seguro',
  mueb: 'son muebles',
  salud: 'es de farmacia o salud',
  indep: 'es de tu trabajo por tu cuenta',
  jub: 'es la jubilación o la pensión',
  alqin: 'es un alquiler que cobrás',
  ayuda: 'es plata que te pasaron',
  net: 'es internet o el celular',
  prep: 'es la prepaga',
  trans: 'es transporte o nafta',
  deliv: 'es comida afuera o delivery',
  masc: 'es para las mascotas',
  educ: 'es educación',
  cuotas: 'es una cuota o un préstamo',
  ahorro: 'es ahorro',
  otro: 'es otro gasto',
};
const phrase = (c) =>
  Cuaderno.setup(book()).names[c]
    ? { facu: 'es el sueldo', club: 'es el club o el gimnasio' }[c] || PHRASE[c]
    : PHRASE[c];
// el texto del banco, reducido a quién fue
function short(n) {
  const id = n.match(/\d{11}/);
  if (id) return 'Transferencia de …' + id[0].slice(-5, -1);
  return n
    .replace(
      /^(transf\w* inmediata a|transferencia( recibida)?|compra debito|debito automatico|deb aut|pago de servicios)\s+/i,
      '',
    )
    .replace(/^\w+\s*\*\s*/, '')
    .toLowerCase()
    .replace(/(^|\s)(?!(?:de|del|la|en|por|y|and)\s)\p{L}/gu, (l) => l.toUpperCase())
    .replace(/\b(Ii+|Iva|Usd|Hbo)\b/g, (l) => l.toUpperCase());
}
const longDay = (date) => fmt(date, { day: 'numeric', month: 'long' });
const generic = (r) =>
  !Leer.key(r.description)
    .replace(
      /\b(transferencia|transf|recibida|inmediata|credito|debito|compra|pago|de|a|\d{1,10})\b/g,
      '',
    )
    .trim();
// lo que sale una sesión: el divisor común de los últimos cobros a particulares
function session() {
  const last = book()
    .entries.filter((e) => e.category === 'part')
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5)
    .map((e) => e.amount);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a),
    g = last.reduce(gcd, 0);
  return last.length > 1 && g >= 1000000 ? g : 0;
}
// null: se anota solo. Si no, se pregunta; '' es que no hay sugerencia
function suggestion(r) {
  const rule = Cuaderno.bankRule(r),
    known = Object.hasOwn(book().rules, rule),
    g = Cuaderno.guess(book(), r),
    day = new Date(r.date).getUTCDay();
  if (g === 'sup' && !known && (day === 4 || day === 5) && inUse('shab')) return 'shab';
  if (g !== 'pending') return null;
  const past = generic(r)
    ? null
    : book()
        .rows.filter((x) => x.entryId && Cuaderno.bankRule(x) === rule)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
  const e = past && book().entries.find((e) => e.id === past.entryId);
  if (e) return e.category;
  const s = session();
  return inUse('part') &&
    r.signedAmount > 0 &&
    s &&
    r.signedAmount % s === 0 &&
    r.signedAmount <= s * 6
    ? 'part'
    : '';
}
function classify(r) {
  const ask = suggestion(r),
    key = Cuaderno.bankRule(r) + (generic(r) ? r.id : '') + (ask === 'shab' ? '~shab' : '');
  review.keys.set(r.id, key);
  if (ask === null || review.done.has(key)) review.ask.delete(key);
  else review.ask.set(key, ask);
  review.decisions.set(r.id, { category: ask === null ? Cuaderno.guess(book(), r) : 'pending' });
}
function startReview(rows, statement) {
  review = {
    rows: structuredClone(rows),
    statement,
    decisions: new Map(),
    rejected: new Set(),
    keys: new Map(),
    ask: new Map(),
    done: new Set(),
    selected: new Set(),
    count: 0,
  };
  pick = null;
  hint('');
  for (const r of review.rows) classify(r);
  renderReview();
}
function proposals() {
  // lo que no cuenta (pagos de la tarjeta, dólares) no puede ser una anotación
  return Cuaderno.candidates(
    book(),
    review.rows.filter((r) => review.decisions.get(r.id).category !== ''),
    review.decisions,
  ).filter((o) => !review.rejected.has(o.duplicateOf || o.entryId));
}
const open = () => review.rows.filter((r) => !review.decisions.get(r.id).entryId);
const sameKey = (k) => open().filter((r) => review.keys.get(r.id) === k);
const total = (rows) => rows.reduce((n, r) => n + Math.abs(r.signedAmount), 0);
function answer(k, c, bill) {
  const rows = sameKey(k),
    later = c === 'luego';
  // si el archivo no trae signos, el rubro elegido dice si entró o salió
  if (C[c])
    for (const r of rows)
      if (r.unclearDirection) r.signedAmount = Math.abs(r.signedAmount) * (C[c][2] ? 1 : -1);
  for (const r of rows)
    review.decisions.set(
      r.id,
      later
        ? { category: 'pending' }
        : {
            category: c,
            billId: bill || undefined,
            remember: !generic(r) && c !== 'shab' && !bill,
            label: short(r.description),
          },
    ); // que un súper sea para shabat depende del día
  if (review.ask.has(k) && !review.done.has(k)) review.count++;
  review.done.add(k);
  pick = null;
  renderReview();
}
function card(left, who, when, amount, income, body) {
  const n = review.count + left,
    w = Math.min(n, 30) * 2 - 1,
    h = Math.ceil(n / 30) * 2 - 1;
  // los mismos puntos que el número: 8 px de paso, uno por medio
  const points = Array.from(
    { length: n },
    (_, i) =>
      '<circle cx="' +
      ((i % 30) * 2 + 0.5) +
      '" cy="' +
      (((i / 30) | 0) * 2 + 0.5) +
      '" r=".48"' +
      (i < review.count ? '' : ' class="falta"') +
      '/>',
  ).join('');
  return (
    '<div class="q"><div class="quedan"><svg viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" width="' +
    w * 8 +
    '" height="' +
    h * 8 +
    '" role="img" aria-label="' +
    review.count +
    ' de ' +
    n +
    ' respondidas">' +
    points +
    '</svg><button id="cancel" aria-label="Cancelar">×</button></div><p><b>' +
    esc(who) +
    '</b> ' +
    esc(when) +
    '</p>' +
    dots(moneyText(amount), !income)
      .replace('<svg ', '<svg class="monto" ')
      .replace(/aria-label="\S+ /, 'aria-label="' + (income ? 'Entró ' : 'Salió ')) +
    body +
    '</div>'
  );
}
const when = (rows) =>
  (rows.length > 1 ? rows.length + ' veces' : longDay(rows[0].date)) +
  (rows[0].detail ? ', ' + rows[0].detail : '');
function renderReview() {
  if (!review) {
    $('#rev').innerHTML = '';
    showTab();
    draw();
    return;
  }
  showTab();
  const matches = proposals(),
    queue = [...review.ask]
      .filter(([k]) => !review.done.has(k) && sameKey(k).length)
      .sort((a, b) => !!b[1] - !!a[1] || total(sameKey(b[0])) - total(sameKey(a[0])));
  const left = matches.length + queue.length;
  if (matches.length) {
    const o = matches[0],
      note = book().entries.find((e) => e.id === o.entryId),
      income = note.kind === 'income';
    const exact = o.rows.filter((r) => Math.abs(r.signedAmount) === o.target),
      reject = 'data-reject="' + (o.duplicateOf || o.entryId) + '"';
    const noted = categoryName(note).toLowerCase() + ', ' + longDay(note.date);
    $('#rev').innerHTML =
      exact.length === 1
        ? card(
            left,
            short(exact[0].description),
            when(exact),
            o.target,
            income,
            '<button class="si" data-link="' +
              exact[0].id +
              '">Sí, ya lo anoté: ' +
              esc(noted) +
              '</button><button class="otra" ' +
              reject +
              '>No, es otro pago</button>',
          )
        : card(
            left,
            'Anotaste ' + categoryName(note).toLowerCase(),
            longDay(note.date),
            o.target,
            income,
            '<h2>¿Cuáles son?</h2>' +
              o.rows
                .map(
                  (r) =>
                    '<button class="parte" data-part="' +
                    r.id +
                    '" aria-pressed="' +
                    review.selected.has(r.id) +
                    '"><span>' +
                    esc(short(r.description)) +
                    '<small>' +
                    longDay(r.date) +
                    '</small></span>' +
                    moneyText(Math.abs(r.signedAmount)) +
                    '</button>',
                )
                .join('') +
              '<button class="si" id="match"' +
              (selectedMatch() ? '' : ' disabled') +
              '>Son estos</button><button class="otra" ' +
              reject +
              '>Ninguno</button>',
          );
    return;
  }
  if (queue.length) {
    const [k, c] = queue[0],
      rows = sameKey(k),
      income = rows[0].signedAmount > 0;
    $('#rev').innerHTML = card(
      left,
      short(rows[0].description),
      when(rows),
      total(rows),
      income,
      c && pick !== k
        ? '<button class="si" data-si="' +
            esc(k) +
            '" data-c="' +
            c +
            '">Sí, ' +
            phrase(c) +
            '</button><button class="otra" data-abre="' +
            esc(k) +
            '">No, fue otra cosa</button>'
        : '<h2>¿Qué fue?</h2>' +
            chips(k, {
              income: rows[0].unclearDirection ? undefined : income,
              none: true,
              bills: billsFor(rows),
            }) +
            '<button class="nose" data-para="' +
            esc(k) +
            '" data-pon="luego">No sé</button>',
    );
    return;
  }
  // no queda nada por preguntar: se guarda solo. El cambio de rubro y "Deshacer" están en el cuaderno
  $('#rev').innerHTML = '';
  const active = review;
  setTimeout(async () => {
    if (review !== active || (await saveReview())) return;
    $('#rev').innerHTML =
      '<div class="q"><h2>No se pudo guardar</h2><button class="si" id="ok">Probar de nuevo</button><button class="otra" id="cancel">Cancelar</button></div>';
  });
}
// mensuales con nombre propio (gimnasio, netflix): el rubro solo no alcanza para saber cuál es
function billsFor(rows) {
  return rows.length > 1
    ? []
    : Cuaderno.due(book(), rows[0].date.slice(0, 7)).filter(
        (b) => custom(b.category) && b.kind === (rows[0].signedAmount > 0 ? 'income' : 'expense'),
      );
}
async function saveReview() {
  if (!review || proposals().length) return false;
  const active = review;
  if (
    await commit((data) => {
      if (active.statement) {
        data.statements.push(active.statement);
        data.rows.push(...structuredClone(active.rows));
      }
      for (const r of active.rows) {
        const saved = data.rows.find((saved) => saved.id === r.id);
        saved.signedAmount = r.signedAmount;
        Cuaderno.record(data, saved, active.decisions.get(r.id));
      }
    })
  ) {
    anchor =
      active.rows
        .map((r) => r.date)
        .sort()
        .at(-1) || anchor;
    review = null;
    tab = 'cuaderno';
    renderReview();
    hint('Guardado', true);
    return true;
  }
  return false;
}
function begin(name, found) {
  $('#rev').innerHTML = '';
  showTab();
  const batch = Cuaderno.prepare(book(), name, found);
  if (batch.previous) {
    anchor =
      book()
        .rows.filter((r) => r.statementId === batch.previous.id)
        .map((r) => r.date)
        .sort()
        .at(-1) || anchor;
    pick = null;
    showTab('cuaderno');
    draw();
    hint('Ya lo habías subido');
    return;
  }
  if (!batch.rows.length) {
    hint('No encontré movimientos en ese archivo.');
    return;
  }
  startReview(batch.rows, batch.statement);
}
// el resumen tiene dólares pero no dice a cuánto los tomó
function askDollar(name, t) {
  hint('');
  $('#rev').innerHTML =
    '<form class="q" id="dolar"><h2>Hay USD ' +
    t.usd.toLocaleString('es-AR') +
    ' en el resumen. ¿A cuánto está el dólar?</h2><input inputmode="decimal" aria-label="Pesos por dólar" autocomplete="off"><button class="si">Seguir</button><button type="button" class="otra" id="cancel">Cancelar</button></form>';
  showTab();
  $('#dolar').onsubmit = (e) => {
    e.preventDefault();
    const v = money($('#dolar input').value);
    if (v > 0) begin(name, movimientosTarjeta(t, v));
  };
  $('#dolar input').focus();
}
async function load(file) {
  if (busy || review || !state || Cuaderno.fresh(book())) return;
  busy = true;
  hint('Leyendo ' + file.name);
  $('#rev').innerHTML = '';
  try {
    const buf = await file.arrayBuffer(),
      ext = file.name.split('.').pop().toLowerCase();
    let raw;
    if (ext === 'xlsx') raw = await xlsx(buf);
    else if (ext === 'pdf') {
      raw = await pdf(buf);
      const t = tarjeta(raw, today());
      if (t) {
        if (t.usd && !t.dolar) {
          askDollar(file.name, t);
          return;
        }
        begin(file.name, movimientosTarjeta(t, t.dolar));
        return;
      }
    } else {
      let t = new TextDecoder().decode(buf);
      if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(buf);
      raw = table(t.replace(/^\ufeff/, ''));
    }
    begin(file.name, movements(raw, today()));
  } catch (e) {
    hint('No se pudo leer el extracto. ' + e.message);
  } finally {
    busy = false;
  }
}
function selectedMatch() {
  const proposal = proposals()[0];
  if (!proposal) return null;
  const rows = proposal.rows.filter((r) => review.selected.has(r.id));
  return total(rows) === proposal.target ? { proposal, rows } : null;
}
// ---- alquiler a los hijos: un importe por hijo, sin nada que interpretar
let shares = [],
  shareBill = null,
  sharePeriod;
function showShares(on) {
  $('#nuevo').hidden = on;
  $('#reparto').hidden = !on;
  renderSave();
  if (on) $('#up').hidden = true;
}
function kids() {
  const names = [
    ...book().rows.map(cardName),
    ...book()
      .entries.filter((e) => e.category === 'hijosalq' || e.category === 'hijo')
      .map(child),
  ].filter(Boolean);
  return [
    ...new Map(names.map((n) => [key(n), n.replace(/^\p{L}/u, (l) => l.toUpperCase())])).values(),
  ];
}
function renderShares() {
  const total = shares.reduce((n, x) => n + (money(x.amount) || 0), 0);
  $('#reparto').innerHTML =
    '<h2>Alquiler a los hijos</h2>' +
    shares
      .map(
        (x, i) =>
          '<div class="parte-hijo"><input data-i="' +
          i +
          '" data-k="name" aria-label="Nombre" placeholder="Nombre" autocomplete="off" value="' +
          esc(x.name) +
          '">' +
          '<input data-i="' +
          i +
          '" data-k="amount" aria-label="Importe" placeholder="$" inputmode="decimal" autocomplete="off" value="' +
          esc(x.amount) +
          '"></div>',
      )
      .join('') +
    '<button type="button" class="otro-hijo" data-mas-hijo>Agregar hijo</button><p class="suma">Total <b id="suma">' +
    moneyText(Cuaderno.cents(total)) +
    '</b></p>' +
    '<button type="submit">Guardar</button><button type="button" data-cerrar>Cancelar</button>';
  showShares(true);
}
function openShares(bill, period = today().slice(0, 7)) {
  shareBill = bill || null;
  sharePeriod = period;
  const names = kids();
  shares = (names.length ? names : ['', '']).map((name) => ({ name, amount: '' }));
  renderShares();
  $('#reparto')
    .querySelector('[data-k=' + (names.length ? 'amount' : 'name') + ']')
    .focus();
}
$('#reparto').oninput = (e) => {
  shares[e.target.dataset.i][e.target.dataset.k] = e.target.value;
  $('#suma').textContent = moneyText(
    Cuaderno.cents(shares.reduce((n, x) => n + (money(x.amount) || 0), 0)),
  );
};
$('#reparto').onsubmit = async (event) => {
  event.preventDefault();
  const filled = shares.filter((x) => x.amount.trim());
  if (!filled.length || filled.some((x) => !(money(x.amount) > 0)))
    return hint('Revisá los importes.');
  const period = sharePeriod,
    date = period === today().slice(0, 7) ? today() : period + '-01';
  if (
    await commit((data) =>
      filled.forEach((x) =>
        Cuaderno.entry(data, {
          date,
          category: 'hijosalq',
          label: x.name.trim(),
          billName: '',
          amount: Cuaderno.cents(money(x.amount)),
          kind: 'expense',
          billId: shareBill?.id,
          occurrence: period,
        }),
      ),
    )
  ) {
    anchor = date;
    showShares(false);
    resetEntry();
    draw();
    hint('Anotado: Alquiler a los hijos', true);
  }
};
document.addEventListener('click', async (event) => {
  const b = event.target.closest('button');
  if (!b || busy || !state) return;
  const s = b.dataset;
  if (b.closest('#inicio')) {
    await inicioClick({ ...s });
    return;
  }
  if (s.masHijo !== undefined) {
    shares.push({ name: '', amount: '' });
    renderShares();
    return;
  }
  if (s.cerrar !== undefined) {
    showShares(false);
    return;
  }
  if (s.abre !== undefined) {
    pick = pick === s.abre ? null : s.abre;
    repaint(s.abre);
    (
      document.querySelector('#rev .rubros button, #list .rubros button') ||
      [...document.querySelectorAll('.abre')].find((x) => x.dataset.abre === s.abre)
    )?.focus();
    return;
  }
  if (s.tab) {
    // tocar de nuevo la pestaña en la que se está vuelve a su comienzo
    if (s.tab === 'anotar' && tab === 'anotar' && paso === 2) {
      goStep(1);
      return;
    }
    showTab(s.tab);
    scrollTo(0, 0);
    if (s.tab === 'anotar' && !$('#nuevo').hidden && paso === 1)
      nuevo.importe.focus({ preventScroll: true });
    return;
  }
  if (s.mes) {
    month = month === s.mes ? null : s.mes;
    const at = [...document.querySelectorAll('.col')].indexOf(b);
    chart();
    document.querySelectorAll('.col')[at]?.focus({ preventScroll: true });
    return;
  } // tocarlo de nuevo vuelve al total
  if (b.id === 'r-todo') {
    const was = month;
    month = null;
    chart();
    $('[data-mes="' + was + '"]')?.focus({ preventScroll: true });
    return;
  }
  if (s.lista !== undefined) {
    lista = !lista;
    renderEntry();
    $('[data-lista]').focus({ preventScroll: true });
    return;
  }
  if (b.id === 'volver') {
    goStep(1);
    return;
  }
  if (s.dia) {
    nuevo.fecha.value = Calendario.offset(today(), +s.dia);
    renderSave();
    return;
  }
  if (s.nuevo) {
    lista = false;
    if (s.nuevo === 'hijosalq') {
      renderEntry();
      openShares();
      return;
    }
    // tocar el rubro elegido lo desmarca
    mensual = null;
    elegido = s.nuevo === elegido ? null : s.nuevo;
    renderEntry();
    // si no estaba entre los rápidos, al desmarcarlo ya no se muestra
    $('#rubro [data-nuevo="' + s.nuevo + '"]')?.focus({ preventScroll: true });
    return;
  }
  if (s.pon !== undefined) {
    await choose(s.para, s.pon, s.mensual);
    return;
  }
  if (s.si !== undefined) {
    answer(s.si, s.c);
    return;
  }
  if (s.part) {
    review.selected.has(s.part) ? review.selected.delete(s.part) : review.selected.add(s.part);
    renderReview();
    return;
  }
  if (b.id === 'match' || s.link) {
    const match = s.link ? { proposal: proposals()[0], rows: [{ id: s.link }] } : selectedMatch();
    if (match) {
      for (const r of match.rows)
        review.decisions.set(r.id, {
          entryId: match.proposal.entryId,
          duplicateOf: match.proposal.duplicateOf,
        });
      review.count++;
      review.selected.clear();
    }
  }
  if (s.reject) {
    review.rejected.add(s.reject);
    review.count++;
    review.selected.clear();
  }
  if (b.id === 'match' || s.link || s.reject) {
    renderReview();
    return;
  }
  if (b.id === 'cancel') {
    review = null;
    pick = null;
    renderReview();
    return;
  }
  if (b.id === 'ok') {
    await saveReview();
    return;
  }
  if (review) return;
  if (b.id === 'up') $('#file').click();
  if (b.id === 'later') {
    startReview(book().rows.filter((r) => r.status === 'pending'));
    return;
  }
  if (b.id === 'undo' && (await commit(null, true))) hint('Deshecho');
  if (s.delete && (await commit((data) => Cuaderno.remove(data, s.delete)))) hint('Borrado', true);
  if (s.v) view = s.v;
  if (s.v || b.id === 'ant' || b.id === 'sig' || s.group) pick = null;
  if (b.id === 'ant' || b.id === 'sig') {
    const delta = b.id === 'ant' ? -1 : 1;
    anchor =
      view === 'mes' ? Calendario.monthStart(anchor, delta) : Calendario.offset(anchor, 7 * delta);
  }
  if (s.group) expanded = expanded === s.group ? null : s.group;
  if (s.end) await commit((data) => Cuaderno.stop(data, s.end, anchor.slice(0, 7)));
  if (s.bill) {
    // un probable todavía no tiene cuenta; en los dos casos el importe lo escribe ella
    const bill = book().bills.find((b) => b.id === s.bill),
      c = bill?.category || s.bill,
      period = anchor.slice(0, 7);
    showTab('anotar');
    scrollTo(0, 0);
    resetEntry();
    if (c === 'hijosalq') {
      openShares(bill, period);
      return;
    }
    showShares(false);
    elegido = c;
    mensual = {
      id: bill?.id,
      period,
      label: bill?.label || '',
      name: bill ? billName(bill) : catName(c),
    };
    if (period !== today().slice(0, 7)) nuevo.fecha.value = period + '-01';
    const amount = !bill && Cuaderno.setup(book()).montos?.[c];
    if (amount) {
      nuevo.importe.value = pesosText(amount);
      amountBefore = nuevo.importe.value.replace(/\./g, '');
    }
    renderEntry();
    nuevo.importe.focus({ preventScroll: true });
    return;
  }
  draw();
});
$('#file').onchange = (e) => {
  if (e.target.files[0]) load(e.target.files[0]);
  e.target.value = '';
};
addEventListener('dragover', (e) => {
  e.preventDefault();
  document.body.classList.add('over');
});
addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) document.body.classList.remove('over');
});
addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('over');
  if (e.dataTransfer.files[0]) load(e.dataTransfer.files[0]);
});
let obPaso = 0,
  obListo = false,
  obMama = false,
  respuestas = structuredClone(Cuaderno.RESPUESTAS),
  montosTexto = {};
const PREGUNTAS = 4;
const toggle = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
const mensualesOfrecidos = () =>
  Cuaderno.MENSUALES.filter((c) => c !== 'alq' || respuestas.casa === 'alquilo');
function opcion(attr, value, text, pressed) {
  return (
    '<button type="button" data-' +
    attr +
    '="' +
    value +
    '" aria-pressed="' +
    pressed +
    '">' +
    esc(text) +
    '</button>'
  );
}
function respuestasFinales() {
  const montos = {};
  for (const [c, text] of Object.entries(montosTexto)) {
    const v = money(text);
    if (v > 0) montos[c] = Cuaderno.cents(v);
  }
  const mensuales = respuestas.mensuales.filter((c) => mensualesOfrecidos().includes(c));
  return { ...respuestas, mensuales, montos };
}
const nombreGeneral = (c) => Cuaderno.NOMBRES?.[c] || C[c][0];
const PASOS = [
  {
    titulo: '¡Bienvenido a Monero!',
    texto:
      'Monero es un cuaderno para anotar lo que entra y lo que sale, y ver el mes de un vistazo. Te hago cuatro preguntas para armarlo a tu medida. Todo queda guardado en este dispositivo.',
    boton: 'Empezar',
    cuerpo: () => '',
  },
  {
    titulo: '¿De dónde viene tu plata?',
    texto: 'Marcá todo lo que corresponda. Si ahora no te entra nada, seguí sin marcar.',
    cuerpo: () =>
      '<div class="opciones" role="group" aria-label="Ingresos">' +
      Cuaderno.INGRESOS.map(([id, text]) =>
        opcion('ingreso', id, text, respuestas.ingresos.includes(id)),
      ).join('') +
      '</div>',
  },
  {
    titulo: '¿Dónde vivís?',
    texto: 'Así sé si el alquiler va entre los gastos de cada mes.',
    cuerpo: () =>
      '<div class="opciones una" role="group" aria-label="Dónde vivís">' +
      Cuaderno.CASA.map(([id, text]) => opcion('casa', id, text, respuestas.casa === id)).join('') +
      '</div>',
  },
  {
    titulo: '¿Qué pagás todos los meses?',
    texto:
      'Te lo recuerdo cada mes hasta que lo anotes. Si sabés cuánto es más o menos, escribilo y ya viene cargado.',
    cuerpo: () =>
      '<div class="opciones" role="group" aria-label="Gastos de todos los meses">' +
      mensualesOfrecidos()
        .map((c) => {
          const on = respuestas.mensuales.includes(c);
          return (
            '<div class="fila">' +
            opcion('mensual', c, nombreGeneral(c), on) +
            (on
              ? '<label>Cuánto, más o menos <input data-monto="' +
                c +
                '" inputmode="decimal" placeholder="$ opcional" aria-label="Cuánto es ' +
                esc(nombreGeneral(c)) +
                ', más o menos" value="' +
                esc(montosTexto[c] || '') +
                '" /></label>'
              : '') +
            '</div>'
          );
        })
        .join('') +
      '</div>',
  },
  {
    titulo: '¿En qué se te va la plata en el día a día?',
    texto: 'Marcá lo que uses. Lo demás va a "Otros gastos".',
    cuerpo: () =>
      '<div class="chips" role="group" aria-label="Gastos del día a día">' +
      Cuaderno.DIARIO.map((c) =>
        opcion('diario', c, nombreGeneral(c), respuestas.diario.includes(c)),
      ).join('') +
      '</div>',
  },
  {
    titulo: 'Así queda tu cuaderno',
    texto: 'Si algo no va, volvé atrás y cambialo.',
    boton: 'Crear mi cuaderno',
    cuerpo: () => {
      const p = Cuaderno.plan(respuestasFinales());
      const lista = (cs, amount) =>
        '<ul>' +
        cs
          .map(
            (c) =>
              '<li>' +
              esc(nombreGeneral(c)) +
              (amount && p.montos[c] ? ' <small>' + moneyText(p.montos[c]) + '</small>' : '') +
              '</li>',
          )
          .join('') +
        '</ul>';
      const uses = p.categories.filter((c) => !Cuaderno.SIEMPRE.includes(c));
      const entra = uses.filter((c) => C[c][2]);
      const diario = uses.filter((c) => !C[c][2] && !p.fijos.includes(c));
      return (
        '<div class="resumen">' +
        '<div><h2>Lo que entra</h2>' +
        lista(entra) +
        '</div>' +
        (p.fijos.some((c) => !C[c][2])
          ? '<div><h2>Te recuerdo cada mes</h2>' +
            lista(
              p.fijos.filter((c) => !C[c][2]),
              true,
            ) +
            '</div>'
          : '') +
        (diario.length ? '<div><h2>Día a día</h2>' + lista(diario) + '</div>' : '') +
        '<div><h2>Botones para anotar rápido</h2>' +
        lista(p.rapidos) +
        '</div>' +
        '</div>'
      );
    },
  },
];
const PASO_MAMA = {
  titulo: 'Tu cuaderno ya está armado',
  texto:
    'Este enlace trae tu cuaderno de siempre: el consultorio, la obra social, la facultad y los gastos de la casa, con los mismos botones. Si el enlace no era para vos, armá el tuyo.',
  boton: 'Empezar con este cuaderno',
  cuerpo: () => '',
};
function renderInicio() {
  const listo = obListo;
  const paso = obMama ? PASO_MAMA : PASOS[obPaso];
  $('#portada').hidden = listo || (!obMama && obPaso > 0);
  $('#inicio-atras').hidden = listo || obMama || obPaso === 0;
  $('#inicio-saltar').hidden = listo || obMama || obPaso > PREGUNTAS;
  $('#inicio-avance').hidden = listo || obMama || obPaso === 0 || obPaso > PREGUNTAS;
  $('#inicio-cuenta').textContent = 'Pregunta ' + obPaso + ' de ' + PREGUNTAS;
  $('.barra span').style.setProperty('--avance', (obPaso / PREGUNTAS) * 100 + '%');
  $('#inicio-titulo').textContent = listo ? 'Tu cuaderno está listo' : paso.titulo;
  $('#inicio-texto').textContent = listo
    ? 'Empezá anotando algo de hoy, o subí el resumen de tu banco y lo ordeno yo.'
    : paso.texto;
  $('#inicio-cuerpo').innerHTML = listo ? '' : paso.cuerpo();
  $('#empezar').textContent = listo ? 'Anotar algo' : paso.boton || 'Seguir';
  $('#inicio-otro').hidden = !listo && !obMama;
  $('#inicio-otro').textContent = obMama ? 'Armar el mío' : 'Subir un resumen del banco';
}
function irA(paso) {
  obPaso = Math.max(0, Math.min(PASOS.length - 1, paso));
  renderInicio();
  showTab();
  scrollTo(0, 0);
  $('#inicio-titulo').focus({ preventScroll: true });
}
// "Empezar" sube la hoja clara, ya con la primera pregunta, y tapa la portada
let subiendo = false;
async function subirHoja() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return irA(1);
  const inicio = $('#inicio'),
    portada = $('#portada'),
    hoja = $('#inicio .hoja'),
    arriba = $('.inicio-arriba'),
    desde = hoja.getBoundingClientRect().top,
    marco = portada.getBoundingClientRect(),
    base = inicio.getBoundingClientRect().top;
  subiendo = true;
  irA(1);
  // la portada queda quieta donde estaba, atrás, mientras la hoja la tapa
  portada.hidden = false;
  portada.classList.add('saliendo');
  portada.style.top = marco.top - base + 'px';
  portada.style.height = marco.height + 'px';
  inicio.classList.add('subiendo');
  document.documentElement.style.overflow = 'hidden';
  // el borde de la hoja incluye lo que asoma por arriba (ver .subiendo en el estilo)
  const cuanto = desde - (hoja.getBoundingClientRect().top - 100);
  const pasos = [{ transform: 'translateY(' + cuanto + 'px)' }, { transform: 'none' }];
  const opciones = { duration: 620, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' };
  await Promise.all([hoja, arriba].map((x) => x.animate(pasos, opciones).finished));
  portada.classList.remove('saliendo');
  portada.removeAttribute('style');
  portada.hidden = true;
  inicio.classList.remove('subiendo');
  document.documentElement.style.overflow = '';
  subiendo = false;
}
async function empezar(name) {
  const answers = name === 'general' ? respuestasFinales() : undefined;
  if (await commit((next) => Cuaderno.start(next, name, answers))) {
    obListo = name === 'general';
    obMama = false;
    resetEntry();
    renderInicio();
    showTab('cuaderno');
    draw();
    if (obListo) $('#inicio-titulo').focus({ preventScroll: true });
  }
}
async function inicioClick(s) {
  if (subiendo) return;
  if (s.ingreso) respuestas.ingresos = toggle(respuestas.ingresos, s.ingreso);
  else if (s.casa) respuestas.casa = respuestas.casa === s.casa ? '' : s.casa;
  else if (s.mensual) respuestas.mensuales = toggle(respuestas.mensuales, s.mensual);
  else if (s.diario) respuestas.diario = toggle(respuestas.diario, s.diario);
  else if (s.ob === 'seguir' && obMama) return empezar('mama');
  else if (s.ob === 'otro' && obMama) {
    obMama = false;
    return irA(0);
  } else if (s.ob === 'atras') return irA(obPaso - 1);
  else if (s.ob === 'saltar') return empezar('general');
  else if (s.ob === 'seguir' && obListo) {
    obListo = false;
    showTab('anotar');
    return;
  } else if (s.ob === 'otro' && obListo) {
    obListo = false;
    showTab('cuaderno');
    $('#file').click();
    return;
  } else if (s.ob === 'seguir' && obPaso === 0) return subirHoja();
  else if (s.ob === 'seguir')
    return obPaso === PASOS.length - 1 ? empezar('general') : irA(obPaso + 1);
  const key = Object.keys(s)[0];
  renderInicio();
  $('#inicio [data-' + key + '="' + s[key] + '"]')?.focus();
}
$('#inicio-cuerpo').addEventListener('input', (e) => {
  const c = e.target.dataset.monto;
  if (c) montosTexto[c] = e.target.value;
});
portada($('#portada canvas'));
async function init() {
  resetEntry();
  showTab();
  $('#up').disabled = true;
  try {
    db = await Cuaderno.openStore();
    state = await Cuaderno.transact(db, notebook, undefined, (existing) => existing || seed());
    obMama = Cuaderno.fresh(book()) && location.hash === '#mama';
    renderInicio();
    resetEntry();
    showTab();
    draw();
    $('#up').disabled = false;
  } catch (e) {
    hint('No se pudo abrir el cuaderno en este navegador. ' + e.message);
  }
}
init();
// el ancho visible, sin la barra de desplazamiento, para las esquinas del encabezado
new ResizeObserver(() =>
  document.documentElement.style.setProperty(
    '--ancho',
    document.documentElement.clientWidth + 'px',
  ),
).observe(document.documentElement);
