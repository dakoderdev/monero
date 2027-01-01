const Cuaderno = (() => {
  // randomUUID no existe al abrir la app por IP (http): ahí se arma con getRandomValues
  const uid = () =>
    crypto.randomUUID
      ? crypto.randomUUID()
      : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
          b.toString(16).padStart(2, '0'),
        ).join('');
  const cents = (pesos) => Math.round((pesos + Number.EPSILON) * 100);
  const month = (date) => date.slice(0, 7);
  // gastos que vuelven todos los meses aunque no se diga "mensual"
  const FIJOS = ['alq', 'exp', 'luz', 'agua', 'gas', 'inmo', 'cisi', 'club', 'hijosalq', 'facu'];
  // con qué se arranca el cuaderno: lo de mamá tal cual, o lo que cada uno marque al empezar
  const MAMA = {
    categories: Object.keys(Leer.C),
    fijos: FIJOS,
    rapidos: ['part', 'os', 'sup'],
    names: {},
    groups: {},
  };
  // lo que arranca marcado para cualquiera; lo de mamá queda para quien lo marque
  const GENERAL = [
    'facu',
    'alq',
    'exp',
    'luz',
    'agua',
    'gas',
    'seg',
    'mueb',
    'sup',
    'verd',
    'reg',
    'salud',
    'ropa',
    'sus',
    'sal',
    'vac',
    'club',
    'don',
  ];
  const OPCIONALES = ['part', 'os', 'horas', 'inmo', 'cisi', 'shab', 'hijo', 'hijosalq'];
  // sin estos no se puede anotar "otra cosa" ni leer bien un extracto
  const SIEMPRE = ['otroin', 'otro', 'imp', 'efvo'];
  const RAPIDOS = ['part', 'os', 'facu', 'sup', 'sal', 'otroin', 'otro'];
  // si el grupo no tiene nada de lo de mamá, lleva un nombre general
  const RENOMBRES = {
    'Otros trabajos': 'Trabajo',
    'Hijos y regalos': 'Regalos',
    'Club y comunidad': 'Club y donaciones',
  };
  function general(chosen = GENERAL) {
    const categories = Object.keys(Leer.C).filter((c) => chosen.includes(c) || SIEMPRE.includes(c));
    return {
      categories,
      fijos: FIJOS.filter((c) => categories.includes(c)),
      rapidos: RAPIDOS.filter((c) => categories.includes(c)).slice(0, 3),
      names: { facu: 'Sueldo' },
      groups: RENOMBRES,
      extra: OPCIONALES.filter((c) => categories.includes(c)),
    };
  }
  // un cuaderno guardado antes de poder elegir es el de mamá
  const setup = (book) => (book.setup === 'general' ? general(book.categories) : MAMA);
  const fijos = (book) => setup(book).fijos;
  // nada guardado y nada elegido: todavía no se eligió cómo empezar
  const fresh = (book) =>
    !book.setup &&
    !book.entries.length &&
    !book.bills.length &&
    !book.statements.length &&
    !book.rows.length &&
    !Object.keys(book.rules).length;
  // "mama": todo lo de ella; "general": lo marcado al empezar
  function start(book, name, chosen = GENERAL) {
    if (name === 'mama') {
      book.setup = 'mama';
      return;
    }
    if (name !== 'general') throw Error('No existe ese comienzo.');
    if (!chosen.every((c) => Object.hasOwn(Leer.C, c))) throw Error('Ese rubro no existe.');
    book.setup = 'general';
    book.categories = general(chosen).categories;
  }
  function empty(rules = {}) {
    return { entries: [], bills: [], statements: [], rows: [], rules: { ...rules } };
  }
  function entry(
    book,
    {
      date,
      amount,
      category,
      label = '',
      kind,
      monthly = false,
      billId,
      billName = label,
      occurrence = month(date),
    },
  ) {
    if (!Number.isSafeInteger(amount) || amount <= 0) throw Error('Revisá el importe.');
    const item = { id: uid(), date, amount, currency: 'ARS', category, label, kind };
    const key = Leer.idOf(category, label);
    const eligible = book.bills.filter(
      (b) => b.key === key && b.kind === kind && (!b.end || month(date) < b.end),
    );
    let bill = billId
      ? book.bills.find((b) => b.id === billId)
      : eligible.find((b) => sameBill(category, b.name, billName));
    if (!bill && !monthly && eligible.length === 1 && category !== 'sus') bill = eligible[0];
    // si alguna vez se dejó de repetir, solo vuelve si se escribe "mensual"
    const fijo =
      fijos(book).includes(category) && !book.bills.some((b) => b.key === key && b.kind === kind);
    if ((monthly || fijo) && !bill) {
      bill = { id: uid(), key, label, name: billName, category, kind, start: month(date) };
      book.bills.push(bill);
    }
    if (
      bill &&
      occurrence >= bill.start &&
      (!bill.end || occurrence < bill.end) &&
      !paid(book, bill, occurrence)
    ) {
      item.billId = bill.id;
      item.occurrence = occurrence;
    }
    book.entries.push(item);
    return item;
  }
  // Disney y Netflix comparten rubro pero son cuentas distintas; el banco escribe "DISNEY PLUS"
  function sameBill(category, a, b) {
    a = Leer.key(a);
    b = Leer.key(b);
    return a === b || (category === 'sus' && !!a && !!b && (a.includes(b) || b.includes(a)));
  }
  function paid(book, bill, period) {
    return book.entries.some(
      (e) => e.billId === bill.id && (e.occurrence || month(e.date)) === period,
    );
  }
  function due(book, period) {
    return book.bills.filter(
      (b) => b.start <= period && (!b.end || period < b.end) && !paid(book, b, period),
    );
  }
  // fijos que todavía no se anotaron nunca: se esperan desde el mes actual, sin importe
  function probables(book, period, current) {
    if (period < current) return [];
    return fijos(book)
      .filter(
        (c) =>
          !book.bills.some((b) => b.category === c) &&
          !book.entries.some((e) => e.category === c && month(e.date) === period),
      )
      .map((c) => ({ id: c, category: c, kind: Leer.C[c][2] ? 'income' : 'expense', name: '' }));
  }
  function stop(book, id, period) {
    const bill = book.bills.find((b) => b.id === id);
    if (bill) bill.end = period;
    // dejar de repetir un probable se guarda como una cuenta ya terminada
    else
      book.bills.push({
        id: uid(),
        key: id,
        label: '',
        name: '',
        category: id,
        kind: Leer.C[id][2] ? 'income' : 'expense',
        start: period,
        end: period,
      });
  }
  function remove(book, id) {
    book.entries = book.entries.filter((e) => e.id !== id);
    for (const row of book.rows.filter((r) => r.entryId === id)) {
      delete row.entryId;
      delete row.duplicateOf;
      row.status = 'pending';
    }
  }
  function signature(x) {
    return JSON.stringify([x.d, x.n, cents(x.a), x.inc, x.raw]);
  }
  function prepare(book, source, found) {
    const signatures = found.map(signature);
    const fingerprint = JSON.stringify(signatures.slice().sort());
    const previous = book.statements.find(
      (s) => s.source === source && s.fingerprint === fingerprint,
    );
    if (previous) return { previous, rows: [] };
    const statement = { id: uid(), source, fingerprint };
    const rows = found.map((x) => ({
      id: uid(),
      statementId: statement.id,
      date: x.d,
      description: x.n,
      raw: x.raw,
      detail: x.detail || '',
      extra: !!x.extra,
      signedAmount: cents(x.a) * (x.inc ? 1 : -1),
      unclearDirection: !!x.unclearDirection,
      status: 'pending',
    }));
    if (rows.some((r) => !Number.isSafeInteger(r.signedAmount) || !r.signedAmount))
      throw Error('Revisá los importes del extracto.');
    return { statement, rows };
  }
  // Each proposal consumes bank rows only after the user chooses it.
  function canReach(rows, target) {
    const reachable = new Set([0]);
    for (const r of rows) {
      const amount = Math.abs(r.signedAmount);
      if (reachable.has(target - amount)) return true;
      for (const partial of [...reachable])
        if (partial + amount < target) reachable.add(partial + amount);
      // On a very busy statement let the reviewer choose the rows directly.
      if (reachable.size > 2048) return true;
    }
    return false;
  }
  function candidates(book, rows, decisions) {
    const options = [];
    for (const e of book.entries) {
      const chosen = [...decisions.values()].filter((d) => d.entryId === e.id);
      const evidence = book.rows.filter((r) => r.entryId === e.id);
      const available = rows.filter(
        (r) =>
          !decisions.get(r.id)?.entryId &&
          (e.kind === 'income') === r.signedAmount > 0 &&
          Math.abs(Date.parse(r.date) - Date.parse(e.date)) <= 3 * Calendario.dayMs,
      );
      if (evidence.length) {
        // A second export can repeat individual parts of a previously reconciled note.
        for (const original of evidence.filter((r) => !r.duplicateOf)) {
          if (chosen.some((d) => d.duplicateOf === original.id)) continue;
          const copies = evidence.filter(
            (r) => r.id === original.id || r.duplicateOf === original.id,
          );
          const matches = available.filter(
            (r) =>
              !copies.some((c) => c.statementId === r.statementId) &&
              r.date === original.date &&
              r.signedAmount === original.signedAmount &&
              r.description === original.description,
          );
          if (matches.length)
            options.push({
              entryId: e.id,
              duplicateOf: original.id,
              rows: matches,
              target: Math.abs(original.signedAmount),
            });
        }
        continue;
      }
      if (chosen.length) continue;
      const parts = available.filter((r) => Math.abs(r.signedAmount) <= e.amount);
      if (canReach(parts, e.amount)) options.push({ entryId: e.id, rows: parts, target: e.amount });
    }
    return options;
  }
  const bankRule = (row) =>
    'b ' +
    (row.extra ? 'adicional ' : '') +
    Leer.key(row.description)
      .replace(/\d+/g, (d) => (d.length === 11 ? d : ' '))
      .replace(/\s+/g, ' ')
      .trim() +
    '|' +
    (row.signedAmount > 0);
  // lo que el cuaderno no usa no se sugiere: queda para preguntar
  function guess(book, row) {
    const c = guessAny(book, row);
    return c && c !== 'pending' && !setup(book).categories.includes(c) ? 'pending' : c;
  }
  function guessAny(book, row) {
    const income = row.signedAmount > 0,
      text = Leer.key(row.description);
    const rule = book.rules[bankRule(row)] ?? book.rules[bankRule(row).split('|')[0]];
    if (rule === '' || (Leer.C[rule] && !!Leer.C[rule][2] === income)) return rule;
    // pagar la tarjeta no es un gasto nuevo: los gastos son sus consumos
    if (/^su pago/.test(text) || (!income && /pago tarjeta|(compra|venta) .*dolares/.test(text)))
      return '';
    if (income && /^devolucion de impuestos/.test(text)) return 'otroin';
    if (!income && /^(impuesto de sellos|iva$|impuesto por gastar en dolares|db rg)/.test(text))
      return 'imp';
    if (!income && row.extra) return 'hijo'; // las tarjetas adicionales son de los hijos
    if (!income && /jetsmart|aerolineas|flybondi|despegar|booking|airbnb/.test(text)) return 'vac';
    if (!income && /pull (and )?bear|grimoldi|\bzara\b/.test(text)) return 'ropa';
    if (!income && /extraccion|cajero/.test(text)) return 'efvo';
    const category = Leer.cats(text)[0];
    return category && !!Leer.C[category][2] === income ? category : 'pending';
  }
  function record(book, row, decision) {
    delete row.entryId;
    if (decision.entryId) {
      if (!book.entries.some((e) => e.id === decision.entryId)) throw Error('La anotación cambió.');
      row.entryId = decision.entryId;
      if (decision.duplicateOf) row.duplicateOf = decision.duplicateOf;
      row.status = 'linked';
      return;
    }
    const c = decision.category;
    if (c === 'pending') {
      row.status = 'pending';
      return;
    }
    if (decision.remember) book.rules[bankRule(row)] = c;
    if (c === '') {
      row.status = 'excluded';
      return;
    }
    if (!Leer.C[c] || !!Leer.C[c][2] !== row.signedAmount > 0) throw Error('Revisá el rubro.');
    const item = entry(book, {
      date: row.date,
      amount: Math.abs(row.signedAmount),
      category: c,
      label: ['otro', 'otroin'].includes(c) ? decision.label || row.description : '',
      billId: decision.billId,
      billName: row.description,
      kind: c === 'efvo' ? 'transfer' : row.signedAmount > 0 ? 'income' : 'expense',
    });
    row.entryId = item.id;
    row.status = 'linked';
  }

  function openStore() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('monero-cuadernos', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('notebooks');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function transact(db, key, expected, fn) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('notebooks', 'readwrite');
      const store = tx.objectStore('notebooks');
      const get = store.get(key);
      let result, failure;
      get.onsuccess = () => {
        try {
          const previous = get.result;
          if (expected !== undefined && previous?.revision !== expected)
            throw Error('El cuaderno cambió en otra pestaña. Volvé a cargar la página.');
          result = fn(previous);
          if (result !== previous) store.put(result, key);
        } catch (e) {
          failure = e;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure || tx.error || Error('No se pudo guardar.'));
    });
  }
  return {
    FIJOS,
    MAMA,
    GENERAL,
    OPCIONALES,
    SIEMPRE,
    setup,
    fijos,
    fresh,
    start,
    probables,
    stop,
    sameBill,
    bankRule,
    empty,
    cents,
    entry,
    due,
    remove,
    prepare,
    candidates,
    guess,
    record,
    openStore,
    transact,
  };
})();
