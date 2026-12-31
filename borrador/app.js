const {C, leer, key, idOf} = Leer;
const demo = new URLSearchParams(location.search).has('ejemplo');
const notebook = demo ? 'ejemplo' : 'personal';
const today = () => demo ? '2026-07-16' : Calendario.today();
const $ = selector => document.querySelector(selector);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const moneyText = cents => '$' + Math.round(cents / 100).toLocaleString('es-AR');
const fmt = (date, options) => new Date(date).toLocaleDateString('es-AR', {...options, timeZone:'UTC'});
const dateText = date => fmt(date, {day:'numeric', month:'short', year:'numeric'});
const custom = c => c === 'otro' || c === 'otroin';
const categoryName = e => custom(e.category) && e.label ? e.label : C[e.category][0];
const billName = b => b.name || categoryName(b);
const sum = entries => entries.reduce((total, e) => total + e.amount, 0);
let undoTimer;
// "Deshacer" acompaña al aviso y se va con él
function hint(s, undo = false) {
  clearTimeout(undoTimer);
  $('#hint').textContent = s; $('#undo').hidden = !undo;
  if (undo) undoTimer = setTimeout(() => hint(''), 10000);
}
let db, state, anchor = today(), view = 'mes', expanded, draft = [], fixes = new Map();
let pick = null, todos = false, review = null, pendingBill = null, busy = false;
const book = () => state.book;
function seed() {
  let rules = {};
  try {
    const old = JSON.parse(localStorage.getItem('monero.reglas') || '{}');
    for (const [k, v] of Object.entries(old)) if (v === '' || Object.hasOwn(C, v)) rules[k] = v;
  } catch {}
  const data = Cuaderno.empty(demo ? {} : rules);
  if (demo) for (const [d, c, a] of ejemplo) Cuaderno.entry(data, {
    date: Calendario.offset('2026-07-01', d - 1), category:c, amount:Cuaderno.cents(a),
    kind:C[c][2] ? 'income' : 'expense', monthly:['alq','exp','facu','gas','hijosalq','club','cisi','agua','inmo','luz'].includes(c)
  });
  return {revision:0, book:data, undo:null};
}
async function commit(change, undo = false) {
  if (busy || !state) return false;
  busy = true;
  try {
    state = await Cuaderno.transact(db, notebook, state.revision, old => {
      if (undo) return {revision:old.revision + 1, book:old.undo, undo:null};
      const next = structuredClone(old.book);
      change(next);
      return {revision:old.revision + 1, book:next, undo:old.book};
    });
    return true;
  } catch (err) { hint(err.message); return false; }
  finally { busy = false; }
}
function period(date) { return view === 'mes' ? date.slice(0,7) : Calendario.monday(date); }
function details(e) {
  const evidence = book().rows.filter(r => r.entryId === e.id).map(r => {
    const source = book().statements.find(s => s.id === r.statementId)?.source;
    return '<small>' + esc([source, dateText(r.date), r.description, moneyText(Math.abs(r.signedAmount))].join(' · ')) + '</small>';
  }).join('');
  const k = '@' + e.id, category = e.kind === 'transfer' ? '' : opener(k,'Cambiar rubro');
  return '<div class="r sub"><span>' + longDay(e.date) + evidence + category + '</span><span>' + moneyText(e.amount) +
    '</span><button data-delete="' + e.id + '" aria-label="Borrar anotación">×</button></div>' +
    (pick === k ? chips(k,{income:e.kind === 'income',current:e.category}) : '');
}
// de qué hijo es: lo dice la tarjeta adicional, o lo que se escribió ("hijo andres 5000")
const cardName = r => r.detail?.match(/^tarjeta de ([^\s,]+)/)?.[1];
function child(e) {
  const card = book().rows.filter(r => r.entryId === e.id).map(cardName).find(Boolean);
  const name = card || key(e.label || '').replace(/\b(hijos?|hijas?|mi|para|de|del|la|el)\b/g,' ').trim();
  return name.replace(/(^|\s)\p{L}/gu,l => l.toUpperCase());
}
function byChild(entries) {
  const names = [...new Set(entries.map(child))].map(n => [n,entries.filter(e => child(e) === n)]).sort((a,b) => sum(b[1])-sum(a[1]));
  if (names.length === 1 && !names[0][0]) return entries.map(details).join('');
  return names.map(([n,list]) => '<div class="r hijo"><b>' + esc(n || 'Sin nombre') + '</b><span>' + moneyText(sum(list)) + '</span></div>' + list.map(details).join('')).join('');
}
function groups(entries) {
  const grouped = entries.reduce((m,e) => {
    const k = idOf(e.category,e.label); if (!m.has(k)) m.set(k,[]); m.get(k).push(e); return m;
  },new Map());
  return [...grouped].sort((a,b) => sum(b[1])-sum(a[1])).map(([k,list]) => {
    const income = list[0].kind === 'income', practice = ['part','os'].includes(list[0].category);
    return '<button class="r" data-group="' + esc(k) + '" aria-expanded="' + (expanded === k) + '"><span class="n">' + esc(categoryName(list[0])) +
      (income ? '' : braille(sum(list)/100)) + '</span><span class="' + (income ? 'in' : 'out') + '">' + (income ? practice ? '' : '+' : '−') + moneyText(sum(list)) + '</span>' + arrow + '</button>' +
      (expanded === k ? (list.sort((a,b) => b.date.localeCompare(a.date)), k === 'hijo' || k === 'hijosalq' ? byChild(list) : list.map(details).join('')) : '');
  }).join('');
}
// ---- elegir rubro: primero los que más usa, el resto con "Más"
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
function opener(k, text) {
  return '<button type="button" class="abre" data-abre="' + esc(k) + '" aria-expanded="' + (pick === k) + '">' + esc(text) + arrow + '</button>';
}
// cuando todavía no hay historial que desempate: primero lo que se paga seguido y el banco no explica solo
const COMUNES = ['sup','sal','verd','shab','salud','reg','ropa','hijo','part','os','facu','horas'];
const rank = c => (COMUNES.indexOf(c)+1) || COMUNES.length+1;
function chips(k, {income, current, none, bills = [], first = []}) {
  // lo ya anotado más lo contestado en el extracto que se está revisando
  const used = [...book().entries, ...(review ? review.decisions.values() : [])];
  const uses = c => used.filter(e => e.category === c).length;
  let list = Object.keys(C).filter(c => (income === undefined || !!C[c][2] === income) && (c !== 'efvo' || c === current))
    .sort((a,b) => (b === current)-(a === current) || first.includes(b)-first.includes(a) || uses(b)-uses(a) || rank(a)-rank(b));
  const more = !todos && list.length > 8;
  // "Otros" siempre a la vista: es la salida cuando ningún rubro va
  if (more) { const others = income === undefined ? ['otro','otroin'] : [income ? 'otroin' : 'otro']; list = [...list.filter(c => !others.includes(c) || c === current).slice(0,7-others.length),...others.filter(c => c !== current)]; }
  const chip = (c,text,bill = '') => '<button type="button" data-para="' + esc(k) + '" data-pon="' + c + '" data-mensual="' + bill + '" aria-pressed="' + (c === current) + '">' + esc(text) + '</button>';
  return '<div class="chips">' + bills.map(b => chip(b.category,billName(b),b.id)).join('') + list.map(c => chip(c,C[c][0])).join('') +
    (more ? '<button type="button" class="mas" data-todos="' + esc(k) + '">Más</button>' : none ? chip('','No contar') : '') + '</div>';
}
function repaint(k) { if (k[0] === '#') preview(); else if (k[0] === '@') draw(); else renderReview(); }
async function choose(k, c, bill) {
  pick = null; todos = false;
  if (k[0] === '#') { pendingBill = null; fixes.set(+k.slice(1),c); preview(); return; }
  if (k[0] === '@') {
    if (await commit(data => {
      const item = data.entries.find(x => x.id === k.slice(1));
      if (item.kind === 'transfer' || !C[c] || !!C[c][2] !== (item.kind === 'income')) throw Error('Revisá el rubro.');
      item.category = c;
      for (const r of data.rows) if (r.entryId === item.id && !generic(r) && c !== 'shab') data.rules[Cuaderno.bankRule(r)] = c;
    })) hint('Rubro cambiado',true);
    draw(); return;
  }
  answer(k,c,bill);
}
function monthText(date) {
  const m = fmt(date,{month:'long'});
  return m[0].toUpperCase() + m.slice(1) + (date.slice(0,4) === today().slice(0,4) ? '' : ' ' + date.slice(0,4));
}
function weekText(from) {
  const to = Calendario.offset(from,6), m = d => fmt(d,{month:'short'});
  return +from.slice(8) + (m(from) === m(to) ? '' : ' ' + m(from)) + '–' + +to.slice(8) + ' ' + m(to);
}
function draw() {
  const p = period(anchor), week = Calendario.monday(anchor);
  $('#mes').textContent = view === 'mes' ? monthText(anchor) : weekText(week);
  document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === view));
  const all = book().entries.filter(e => period(e.date) === p);
  const income = all.filter(e => e.kind === 'income'), expenses = all.filter(e => e.kind === 'expense');
  const practice = income.filter(e => ['part','os'].includes(e.category));
  const net = sum(income) - sum(expenses);
  $('#total').innerHTML = dots(moneyText(Math.abs(net)),net < 0);
  $('#in').textContent = moneyText(sum(income)); $('#out').textContent = moneyText(sum(expenses));
  $('#list').innerHTML = (income.length ? '<h3>Ingresos</h3>' : '') +
    (practice.length ? '<div class="cons"><div class="r padre"><b>Ingresos de consultorio</b><span class="in">' + moneyText(sum(practice)) + '</span></div>' + groups(practice) + '</div>' : '') +
    groups(income.filter(e => !practice.includes(e))) + (expenses.length ? '<h3>Gastos</h3>' + groups(expenses) : '');
  const cash = all.filter(e => e.category === 'efvo');
  $('#pend').innerHTML = cash.length ? '<details><summary>Retiros de efectivo <span>' + moneyText(sum(cash)) + '</span></summary>' + cash.map(details).join('') + '</details>' : '';
  const due = Cuaderno.due(book(),anchor.slice(0,7)).concat(Cuaderno.probables(book(),anchor.slice(0,7),today().slice(0,7)));
  $('#mensuales').innerHTML = view === 'mes' && due.length ? '<h2>Mensuales sin confirmar</h2>' + '<p class="hint">Se esperan este mes. Suman cuando anotás el importe.</p>' + due.map(b =>
    '<div class="r"><button data-bill="' + b.id + '">' + esc(billName(b)) + '</button><button data-end="' + b.id + '">Dejar de repetir</button></div>').join('') : '';
  const pending = book().rows.filter(r => r.status === 'pending');
  $('#later').hidden = !pending.length || !!review;
  $('#later').textContent = 'Revisar pendientes (' + pending.length + ')';
}
// no adivinar: sin rubro claro, o un alquiler con algo más escrito (puede ser la parte de un hijo o un cobro)
function doubtful(x, i) {
  if (fixes.has(i) || Object.hasOwn(book().rules, key(x.name))) return false;
  if (x.c === 'alq') return /cobr|hij/.test(key($('#txt').value)) || !!key(x.name).replace(/\b(alquiler|del|el|de|pague)\b/g,'').trim();
  return custom(x.c) || !!x.unsure;
}
function direction(x, i) {
  const income = !!C[x.c][2];
  return '<button type="button" class="dir ' + (income ? 'in' : 'out') + '" data-flip="' + i + '" aria-label="' + (income ? 'Entra' : 'Sale') + '. Cambiar">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (income ? 'm5 12 7-7 7 7M12 19V5' : 'M12 5v14m7-7-7 7-7-7') + '"/></svg></button>';
}
const childName = s => s.replace(/(?<!\p{L})(le|les|pasé|pase|pagué|pague|transferí|a|al|del|de|el|alquiler|hijos?|hijas?|mi|para)(?!\p{L})/giu,' ').replace(/\s+/g,' ').trim();
function preview() {
  // un nombre que ya apareció en una tarjeta adicional es un hijo: "andres 5000"
  const kids = Object.fromEntries(book().rows.map(cardName).filter(Boolean).map(n => [key(n),'hijo']));
  const learned = Object.assign(kids,Object.fromEntries(Object.entries(book().rules).filter(([k,v]) => !k.startsWith('b ') && C[v])));
  draft = leer($('#txt').value, {today:today(), learned, last:(k,name,date) => {
    const bills = book().bills.filter(b => b.key === k && b.start <= date.slice(0,7) && (!b.end || date.slice(0,7) < b.end));
    const bill = bills.find(b => Cuaderno.sameBill(k,b.name,name)) || (bills.length === 1 && k !== 'sus' ? bills[0] : null);
    const e = book().entries.filter(e => e.date <= date && (bill ? e.billId === bill.id : idOf(e.category,e.label) === k)).sort((a,b) => b.date.localeCompare(a.date))[0];
    return e && {a:e.amount/100, regular:!!bill};
  }});
  draft.forEach((x,i) => {if (fixes.has(i)) x.c = fixes.get(i);});
  const bill = book().bills.find(b => b.id === pendingBill?.id);
  if (bill && draft.length === 1 && key(draft[0].name) === pendingBill.name) {
    draft[0].c = bill.category; draft[0].name = billName(bill);
  } else pendingBill = null;
  const asks = draft.map(doubtful);
  if (draft.length) $('#reparto').hidden = true;
  $('#pre').innerHTML = draft.map((x,i) => '<div>' + direction(x,i) + opener('#'+i,asks[i] ? '¿Qué fue?' : C[x.c][0]) + '<span>' + (x.invalidDate ? 'Fecha inválida' : x.d === today() ? '' : dateText(x.d)) +
    '</span><span>' + (x.a ? moneyText(Cuaderno.cents(x.a)) : '<span class="mal">falta el importe</span>') + '</span></div>' + (pick === '#'+i || (pick === null && i === asks.indexOf(true)) ? chips('#'+i,{current:asks[i] ? undefined : x.c, first:x.c === 'alq' ? ['hijosalq','alq'] : []}) : '')).join('') +
    (draft.length ? '<button type="submit"' + (asks.includes(true) ? ' disabled' : '') + '>Guardar</button>' : '');
  hint(draft.some(x => x.usd) ? 'Ingresá el importe en pesos.' : draft.some(x => x.unsure || x.tiny) ? 'Revisá el rubro y el importe antes de guardar.' : '');
}
$('#txt').oninput = () => {pick = null; fixes.clear(); preview();};
$('#f').onsubmit = async event => {
  event.preventDefault();
  if (busy || review) return;
  preview();
  if (!draft.length || draft.some(x => !(x.a > 0) || x.invalidDate || x.usd) || draft.some(doubtful)) return;
  const items = draft.slice(), corrections = new Map(fixes), selectedBill = pendingBill;
  $('#f').inert = true;
  if (await commit(data => items.forEach((x,i) => {
    Cuaderno.entry(data, {date:x.d, category:x.c, amount:Cuaderno.cents(x.a), label:custom(x.c) || x.c === 'hijo' ? x.name : x.c === 'hijosalq' ? childName(x.name) : '',
      kind:C[x.c][2] ? 'income' : 'expense', monthly:x.monthly, billId:selectedBill?.id, occurrence:selectedBill?.period, billName:x.name});
    if (corrections.has(i) && x.name) data.rules[key(x.name)] = x.c;
  }))) {
    anchor = items.map(x => x.d).sort().at(-1); $('#txt').value = ''; pendingBill = null; fixes.clear(); preview(); draw(); hint('Anotado',true);
  }
  $('#f').inert = false;
};
const PHRASE = {os:'es de la obra social',part:'es de un paciente',facu:'es el sueldo de la facultad',horas:'es de un curso o el libro',otroin:'es otro ingreso',luz:'es la luz',alq:'es el alquiler',exp:'son las expensas',agua:'es el agua',gas:'es el gas',cisi:'es CISI',inmo:'es el registro inmobiliario',hijosalq:'es el alquiler a los hijos',sup:'es comida',verd:'es la verdulería',shab:'es para shabat',sal:'es una salida',reg:'es un regalo',hijo:'es de los hijos',vac:'son las vacaciones',club:'es el club',don:'es una donación',ropa:'es ropa',imp:'son impuestos',sus:'es una suscripción',seg:'es el seguro',salud:'es de farmacia o salud',otro:'es otro gasto'};
// el texto del banco, reducido a quién fue
function short(n) {
  const id = n.match(/\d{11}/);
  if (id) return 'Transferencia de …' + id[0].slice(-5,-1);
  return n.replace(/^(transf\w* inmediata a|transferencia( recibida)?|compra debito|debito automatico|deb aut|pago de servicios)\s+/i,'').replace(/^\w+\s*\*\s*/,'')
    .toLowerCase().replace(/(^|\s)(?!(?:de|del|la|en|por|y|and)\s)\p{L}/gu,l => l.toUpperCase()).replace(/\b(Ii+|Iva|Usd|Hbo)\b/g,l => l.toUpperCase());
}
const longDay = date => fmt(date,{day:'numeric',month:'long'});
const generic = r => !Leer.key(r.description).replace(/\b(transferencia|transf|recibida|inmediata|credito|debito|compra|pago|de|a|\d{1,10})\b/g,'').trim();
// lo que sale una sesión: el divisor común de los últimos cobros a particulares
function session() {
  const last = book().entries.filter(e => e.category === 'part').sort((a,b) => b.date.localeCompare(a.date)).slice(0,5).map(e => e.amount);
  const gcd = (a,b) => b ? gcd(b,a % b) : a, g = last.reduce(gcd,0);
  return last.length > 1 && g >= 1000000 ? g : 0;
}
// null: se anota solo. Si no, se pregunta; '' es que no hay sugerencia
function suggestion(r) {
  const rule = Cuaderno.bankRule(r), known = Object.hasOwn(book().rules,rule), g = Cuaderno.guess(book(),r), day = new Date(r.date).getUTCDay();
  if (g === 'sup' && !known && (day === 4 || day === 5)) return 'shab';
  if (g !== 'pending') return null;
  const past = generic(r) ? null : book().rows.filter(x => x.entryId && Cuaderno.bankRule(x) === rule).sort((a,b) => b.date.localeCompare(a.date))[0];
  const e = past && book().entries.find(e => e.id === past.entryId);
  if (e) return e.category;
  const s = session();
  return r.signedAmount > 0 && s && r.signedAmount % s === 0 && r.signedAmount <= s*6 ? 'part' : '';
}
function classify(r) {
  const ask = suggestion(r), key = Cuaderno.bankRule(r) + (generic(r) ? r.id : '') + (ask === 'shab' ? '~shab' : '');
  review.keys.set(r.id,key);
  if (ask === null || review.done.has(key)) review.ask.delete(key); else review.ask.set(key,ask);
  review.decisions.set(r.id,{category:ask === null ? Cuaderno.guess(book(),r) : 'pending'});
}
function startReview(rows, statement) {
  review = {rows:structuredClone(rows), statement, decisions:new Map(), rejected:new Set(), keys:new Map(), ask:new Map(), done:new Set(), selected:new Set(), count:0};
  pick = null; todos = false; hint('');
  for (const r of review.rows) classify(r);
  renderReview();
}
function proposals() {
  // lo que no cuenta (pagos de la tarjeta, dólares) no puede ser una anotación
  return Cuaderno.candidates(book(),review.rows.filter(r => review.decisions.get(r.id).category !== ''),review.decisions)
    .filter(o => !review.rejected.has(o.duplicateOf || o.entryId));
}
const open = () => review.rows.filter(r => !review.decisions.get(r.id).entryId);
const sameKey = k => open().filter(r => review.keys.get(r.id) === k);
const total = rows => rows.reduce((n,r) => n + Math.abs(r.signedAmount),0);
function answer(k, c, bill) {
  const rows = sameKey(k), later = c === 'luego';
  // si el archivo no trae signos, el rubro elegido dice si entró o salió
  if (C[c]) for (const r of rows) if (r.unclearDirection) r.signedAmount = Math.abs(r.signedAmount) * (C[c][2] ? 1 : -1);
  for (const r of rows) review.decisions.set(r.id,later ? {category:'pending'} : {category:c, billId:bill || undefined,
    remember:!generic(r) && c !== 'shab' && !bill, label:short(r.description)}); // que un súper sea para shabat depende del día
  if (review.ask.has(k) && !review.done.has(k)) review.count++;
  review.done.add(k); pick = null; todos = false; renderReview();
}
function card(left, who, when, amount, income, body) {
  const n = review.count + left, w = Math.min(n,30)*2-1, h = Math.ceil(n/30)*2-1;
  // los mismos puntos que el número: 8 px de paso, uno por medio
  const points = Array.from({length:n},(_,i) => '<circle cx="' + (i%30*2+.5) + '" cy="' + ((i/30|0)*2+.5) + '" r=".48"' + (i < review.count ? '' : ' class="falta"') + '/>').join('');
  return '<div class="q"><div class="quedan"><svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w*8 + '" height="' + h*8 + '" role="img" aria-label="' + review.count + ' de ' + n + ' respondidas">' + points +
    '</svg><button id="cancel" aria-label="Cancelar">×</button></div><p><b>' + esc(who) + '</b> ' + esc(when) + '</p>' +
    dots(moneyText(amount),!income).replace('<svg ','<svg class="monto" ').replace(/aria-label="\S+ /,'aria-label="' + (income ? 'Entró ' : 'Salió ')) + body + '</div>';
}
const when = rows => (rows.length > 1 ? rows.length + ' veces' : longDay(rows[0].date)) + (rows[0].detail ? ', ' + rows[0].detail : '');
function renderReview() {
  for (const id of ['reparto','otro-cuaderno','up','f','pend','mensuales','list','later']) $('#'+id).hidden = !!review || id === 'reparto';
  if (!review) { document.body.classList.remove('uno'); $('#rev').innerHTML = ''; draw(); return; }
  const matches = proposals(), queue = [...review.ask].filter(([k]) => !review.done.has(k) && sameKey(k).length)
    .sort((a,b) => !!b[1]-!!a[1] || total(sameKey(b[0]))-total(sameKey(a[0])));
  const left = matches.length + queue.length;
  document.body.classList.toggle('uno',!!left);
  if (matches.length) {
    const o = matches[0], note = book().entries.find(e => e.id === o.entryId), income = note.kind === 'income';
    const exact = o.rows.filter(r => Math.abs(r.signedAmount) === o.target), reject = 'data-reject="' + (o.duplicateOf || o.entryId) + '"';
    const noted = categoryName(note).toLowerCase() + ', ' + longDay(note.date);
    $('#rev').innerHTML = exact.length === 1
      ? card(left,short(exact[0].description),when(exact),o.target,income,
          '<button class="si" data-link="' + exact[0].id + '">Sí, ya lo anoté: ' + esc(noted) + '</button><button class="otra" ' + reject + '>No, es otro pago</button>')
      : card(left,'Anotaste ' + categoryName(note).toLowerCase(),longDay(note.date),o.target,income,
          '<h2>¿Cuáles son?</h2>' + o.rows.map(r => '<button class="parte" data-part="' + r.id + '" aria-pressed="' + review.selected.has(r.id) + '"><span>' + esc(short(r.description)) +
            '<small>' + longDay(r.date) + '</small></span>' + moneyText(Math.abs(r.signedAmount)) + '</button>').join('') +
          '<button class="si" id="match"' + (selectedMatch() ? '' : ' disabled') + '>Son estos</button><button class="otra" ' + reject + '>Ninguno</button>');
    return;
  }
  if (queue.length) {
    const [k,c] = queue[0], rows = sameKey(k), income = rows[0].signedAmount > 0;
    $('#rev').innerHTML = card(left,short(rows[0].description),when(rows),total(rows),income,c && pick !== k
      ? '<button class="si" data-si="' + esc(k) + '" data-c="' + c + '">Sí, ' + PHRASE[c] + '</button><button class="otra" data-abre="' + esc(k) + '">No, fue otra cosa</button>'
      : '<h2>¿Qué fue?</h2>' + chips(k,{income:rows[0].unclearDirection ? undefined : income,none:true,bills:billsFor(rows)}) + '<button class="nose" data-para="' + esc(k) + '" data-pon="luego">No sé</button>');
    return;
  }
  // no queda nada por preguntar: se guarda solo. El cambio de rubro y "Deshacer" están en el cuaderno
  $('#rev').innerHTML = '';
  const active = review;
  setTimeout(async () => {
    if (review !== active || await saveReview()) return;
    $('#rev').innerHTML = '<div class="q"><h2>No se pudo guardar</h2><button class="si" id="ok">Probar de nuevo</button><button class="otra" id="cancel">Cancelar</button></div>';
  });
}
// mensuales con nombre propio (gimnasio, netflix): el rubro solo no alcanza para saber cuál es
function billsFor(rows) {
  return rows.length > 1 ? [] : Cuaderno.due(book(),rows[0].date.slice(0,7)).filter(b => custom(b.category) && b.kind === (rows[0].signedAmount > 0 ? 'income' : 'expense'));
}
async function saveReview() {
  if (!review || proposals().length) return false;
  const active = review;
  if (await commit(data => {
    if (active.statement) {data.statements.push(active.statement); data.rows.push(...structuredClone(active.rows));}
    for (const r of active.rows) {
      const saved = data.rows.find(saved => saved.id === r.id);
      saved.signedAmount = r.signedAmount;
      Cuaderno.record(data,saved,active.decisions.get(r.id));
    }
  })) {
    anchor = active.rows.map(r => r.date).sort().at(-1) || anchor;
    review = null; renderReview(); preview(); hint('Guardado',true);
    return true;
  }
  return false;
}
function begin(name, found) {
  const batch = Cuaderno.prepare(book(),name,found);
  if (batch.previous) {
    anchor = book().rows.filter(r => r.statementId === batch.previous.id).map(r => r.date).sort().at(-1) || anchor;
    pick = null; draw(); hint('Ya lo habías subido'); return;
  }
  if (!batch.rows.length) { hint('No encontré movimientos en ese archivo.'); return; }
  startReview(batch.rows,batch.statement);
}
// el resumen tiene dólares pero no dice a cuánto los tomó
function askDollar(name, t) {
  hint('');
  $('#rev').innerHTML = '<form class="q" id="dolar"><h2>Hay USD ' + t.usd.toLocaleString('es-AR') + ' en el resumen. ¿A cuánto está el dólar?</h2><input inputmode="decimal" aria-label="Pesos por dólar" autocomplete="off"><button class="si">Seguir</button></form>';
  $('#dolar').onsubmit = e => {
    e.preventDefault();
    const v = money($('#dolar input').value);
    if (v > 0) begin(name,movimientosTarjeta(t,v));
  };
  $('#dolar input').focus();
}
async function load(file) {
  if (busy || review || !state) return;
  busy = true;
  hint('Leyendo ' + file.name); $('#rev').innerHTML = '';
  try {
    const buf = await file.arrayBuffer(), ext = file.name.split('.').pop().toLowerCase();
    let raw;
    if (ext === 'xlsx') raw = await xlsx(buf);
    else if (ext === 'pdf') {
      raw = await pdf(buf);
      const t = tarjeta(raw,today());
      if (t) {
        if (t.usd && !t.dolar) { askDollar(file.name,t); return; }
        begin(file.name,movimientosTarjeta(t,t.dolar)); return;
      }
    }
    else {
      let t = new TextDecoder().decode(buf);
      if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(buf);
      raw = table(t.replace(/^\ufeff/,''));
    }
    begin(file.name,movements(raw,today()));
  } catch (e) {hint('No se pudo leer el extracto. ' + e.message);}
  finally {busy = false;}
}
function selectedMatch() {
  const proposal = proposals()[0];
  if (!proposal) return null;
  const rows = proposal.rows.filter(r => review.selected.has(r.id));
  return total(rows) === proposal.target ? {proposal,rows} : null;
}
// ---- alquiler a los hijos: un importe por hijo, sin nada que interpretar
let shares = [], shareBill = null;
function kids() {
  const names = [...book().rows.map(cardName), ...book().entries.filter(e => e.category === 'hijosalq' || e.category === 'hijo').map(child)].filter(Boolean);
  return [...new Map(names.map(n => [key(n), n.replace(/^\p{L}/u,l => l.toUpperCase())])).values()];
}
function renderShares() {
  const total = shares.reduce((n,x) => n + (money(x.amount) || 0),0);
  $('#reparto').innerHTML = '<h2>Alquiler a los hijos</h2>' + shares.map((x,i) => '<div class="parte-hijo"><input data-i="' + i + '" data-k="name" aria-label="Nombre" placeholder="Nombre" autocomplete="off" value="' + esc(x.name) + '">' +
    '<input data-i="' + i + '" data-k="amount" aria-label="Importe" placeholder="$" inputmode="decimal" autocomplete="off" value="' + esc(x.amount) + '"></div>').join('') +
    '<button type="button" class="otro-hijo" data-mas-hijo>Agregar hijo</button><p class="suma">Total <b id="suma">' + moneyText(Cuaderno.cents(total)) + '</b></p>' +
    '<button type="submit">Guardar</button><button type="button" data-cerrar>Cancelar</button>';
  $('#reparto').hidden = false;
}
function openShares(bill) {
  shareBill = bill || null;
  const names = kids();
  shares = (names.length ? names : ['','']).map(name => ({name, amount:''}));
  $('#txt').value = ''; preview(); renderShares();
  $('#reparto').querySelector('[data-k=' + (names.length ? 'amount' : 'name') + ']').focus();
}
$('#reparto').oninput = e => {
  shares[e.target.dataset.i][e.target.dataset.k] = e.target.value;
  $('#suma').textContent = moneyText(Cuaderno.cents(shares.reduce((n,x) => n + (money(x.amount) || 0),0)));
};
$('#reparto').onsubmit = async event => {
  event.preventDefault();
  const filled = shares.filter(x => x.amount.trim());
  if (!filled.length || filled.some(x => !(money(x.amount) > 0))) return hint('Revisá los importes.');
  const period = anchor.slice(0,7), date = period === today().slice(0,7) ? today() : Calendario.monthStart(anchor);
  if (await commit(data => filled.forEach(x => Cuaderno.entry(data,{date, category:'hijosalq', label:x.name.trim(), billName:'',
    amount:Cuaderno.cents(money(x.amount)), kind:'expense', billId:shareBill?.id, occurrence:period})))) {
    $('#reparto').hidden = true; draw(); hint('Anotado',true);
  }
};
document.addEventListener('click',async event => {
  const b = event.target.closest('button'); if (!b || busy || !state) return;
  const s = b.dataset;
  if (s.flip !== undefined) {
    const i = +s.flip; fixes.set(i,C[draft[i].c][2] ? 'otro' : 'otroin'); pick = '#'+i; todos = false; preview(); return;
  }
  if (s.masHijo !== undefined) { shares.push({name:'', amount:''}); renderShares(); return; }
  if (s.cerrar !== undefined) { $('#reparto').hidden = true; return; }
  if (s.abre !== undefined) {
    pick = pick === s.abre ? null : s.abre; todos = false; repaint(s.abre);
    (document.querySelector('.chips button') || [...document.querySelectorAll('.abre')].find(x => x.dataset.abre === s.abre))?.focus(); return;
  }
  if (s.todos !== undefined) { todos = true; repaint(s.todos); document.querySelectorAll('.chips button')[7]?.focus(); return; }
  if (s.pon !== undefined) { await choose(s.para,s.pon,s.mensual); return; }
  if (s.si !== undefined) { answer(s.si,s.c); return; }
  if (s.part) { review.selected.has(s.part) ? review.selected.delete(s.part) : review.selected.add(s.part); renderReview(); return; }
  if (b.id === 'match' || s.link) {
    const match = s.link ? {proposal:proposals()[0],rows:[{id:s.link}]} : selectedMatch();
    if (match) {
      for (const r of match.rows) review.decisions.set(r.id,{entryId:match.proposal.entryId,duplicateOf:match.proposal.duplicateOf});
      review.count++; review.selected.clear();
    }
  }
  if (s.reject) { review.rejected.add(s.reject); review.count++; review.selected.clear(); }
  if (b.id === 'match' || s.link || s.reject) {renderReview(); return;}
  if (b.id === 'cancel') {review = null; pick = null; renderReview(); return;}
  if (b.id === 'ok') {await saveReview(); return;}
  if (review) return;
  if (b.id === 'up') $('#file').click();
  if (b.id === 'later') {startReview(book().rows.filter(r => r.status === 'pending')); return;}
  if (b.id === 'undo' && await commit(null,true)) {fixes.clear(); pendingBill=null; preview(); hint('Deshecho');}
  if (s.delete && await commit(data => Cuaderno.remove(data,s.delete))) {preview(); hint('Borrado',true);}
  if (s.v) view = s.v;
  if (s.v || b.id === 'ant' || b.id === 'sig' || s.group) pick = null;
  if (b.id === 'ant' || b.id === 'sig') {
    const delta = b.id === 'ant' ? -1 : 1;
    anchor = view === 'mes' ? Calendario.monthStart(anchor,delta) : Calendario.offset(anchor,7*delta);
  }
  if (s.group) expanded = expanded === s.group ? null : s.group;
  if (s.end) await commit(data => Cuaderno.stop(data,s.end,anchor.slice(0,7)));
  if (s.bill && (book().bills.find(b => b.id === s.bill)?.category || s.bill) === 'hijosalq') { openShares(book().bills.find(b => b.id === s.bill)); return; }
  if (s.bill) {
    // un probable todavía no tiene cuenta; en los dos casos el importe lo escribe ella
    const bill = book().bills.find(b => b.id === s.bill);
    const name = bill ? billName(bill) : C[s.bill][0];
    pendingBill = bill ? {id:bill.id,period:anchor.slice(0,7),name:key(name)} : null; fixes.clear();
    const date = anchor.slice(0,7) === today().slice(0,7) ? '' : ' ' + Calendario.monthStart(anchor);
    $('#txt').value = name + ' ' + date;
    preview(); $('#txt').focus(); $('#txt').setSelectionRange(name.length+1,name.length+1);
  }
  draw();
});
$('#file').onchange = e => {if (e.target.files[0]) load(e.target.files[0]); e.target.value='';};
addEventListener('dragover',e => {e.preventDefault(); document.body.classList.add('over');});
addEventListener('dragleave',e => {if (!e.relatedTarget) document.body.classList.remove('over');});
addEventListener('drop',e => {e.preventDefault();document.body.classList.remove('over');if(e.dataTransfer.files[0])load(e.dataTransfer.files[0]);});
async function init() {
  $('#switch').href = demo ? '?' : '?ejemplo';
  $('#switch').textContent = demo ? 'Cuaderno de ejemplo · Volver a mi cuaderno' : 'Abrir cuaderno de ejemplo';
  $('#txt').disabled = $('#up').disabled = true;
  try {
    db = await Cuaderno.openStore();
    state = await Cuaderno.transact(db,notebook,undefined,existing => existing || seed());
    draw(); $('#txt').disabled = $('#up').disabled = false;
  } catch (e) {hint('No se pudo abrir el cuaderno en este navegador. ' + e.message);}
}
init();

