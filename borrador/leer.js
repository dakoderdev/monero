// Lee lo que se escribe a mano: "luz 52 mil, 2 pacientes a 35000 ayer, alquiler"
// Las fechas son días civiles ISO. Los consumidores antiguos pueden pasar today numérico.
(function (root) {
  const cal = typeof module !== 'undefined' ? require('./calendario.js') : root.Calendario;
  // rubro: [nombre, palabras, es ingreso]
  const C = {
    os: [
      'Obra social',
      'obra social,obras sociales,obra soc,osde,ioma,pami,prepaga,swiss,galeno,medife',
      1,
    ],
    part: [
      'Particulares',
      'particular,particulares,paciente,pacientes,sesion,sesiones,consulta,consultas',
      1,
    ],
    facu: ['Sueldo de facultad', 'facultad,facu,sueldo,haberes', 1],
    horas: ['Cursos y libro', 'curso,cursos,libro,charla,charlas,honorarios,derechos de autor', 1],
    luz: ['Luz', 'luz,edenor,edesur,electricidad'],
    alq: ['Alquiler', 'alquiler'],
    exp: ['Expensas', 'expensas,expensa'],
    agua: ['Agua', 'agua,aysa'],
    gas: ['Gas', 'gas,metrogas'],
    cisi: ['CISI', 'cisi'],
    inmo: ['Registro inmobiliario', 'registro inmobiliario,inmobiliario,registro'],
    hijosalq: [
      'Alquiler a los hijos',
      'alquiler hijos,hijos alquiler,hijos del alquiler,alquiler de los hijos,alquiler a los hijos,hijos',
    ],
    sup: [
      'Comida y súper',
      'super,supermercado,comida,almacen,carniceria,carne,panaderia,dietetica,coto,carrefour,jumbo',
    ],
    verd: ['Verdulería', 'verduleria,verdulero,verdura,verduras,fruta,frutas'],
    shab: ['Shabat', 'shabat,shabbat'],
    sal: ['Salidas', 'salida,salidas,cine,teatro,restaurante,resto,cafe,bar,cena,almuerzo,comer'],
    reg: ['Regalos', 'regalo,regalos'],
    hijo: ['Hijos', 'hijo,hija'],
    vac: ['Vacaciones y vuelos', 'vacaciones,vuelo,vuelos,pasaje,pasajes,hotel,avion'],
    club: ['Club', 'club'],
    don: ['Donaciones', 'donacion,donaciones,done'],
    ropa: ['Ropa', 'ropa,zapatos,zapatillas'],
    sus: ['Suscripciones', 'suscripcion,suscripciones,netflix,spotify,disney,hbo,chatgpt,openai'],
    seg: ['Seguros', 'seguro,seguros'],
    mueb: ['Muebles', 'mueble,muebles,muebleria'],
    salud: [
      'Farmacia y salud',
      'farmacia,farmacity,remedio,remedios,medicamento,medicamentos,medico,dentista,salud',
    ],
    indep: ['Trabajo por mi cuenta', 'freelance', 1],
    jub: ['Jubilación o pensión', 'jubilacion,jubilaciones,pension,anses', 1],
    alqin: ['Alquiler que cobro', '', 1],
    ayuda: ['Plata que me pasan', 'beca,mesada', 1],
    net: [
      'Internet y celular',
      'internet,celular,telefono,fibertel,telecentro,movistar,personal flow,cablevision',
    ],
    prep: ['Prepaga', ''],
    trans: [
      'Transporte y nafta',
      'transporte,nafta,combustible,ypf,axion,sube,uber,cabify,didi,peaje,estacionamiento,colectivo,subte',
    ],
    deliv: ['Comida afuera y delivery', 'delivery,pedidosya,pedidos ya,rappi,mcdonalds,mostaza'],
    masc: ['Mascotas', 'mascota,mascotas,veterinaria,veterinario,petshop,pet shop'],
    educ: ['Educación', 'colegio,escuela,universidad,matricula,udemy,coursera'],
    cuotas: ['Cuotas y préstamos', 'prestamo,prestamos'],
    ahorro: ['Ahorro', 'ahorro,ahorros,plazo fijo,inversion,inversiones'],
    otro: ['Otros gastos', ''],
  };
  C.otroin = ['Otros ingresos', '', 1];
  C.efvo = ['Efectivo', ''];
  C.imp = ['Impuestos de la tarjeta', ''];
  const WEAK = { consultorio: 'part' }; // solo decide si no hay nada más claro
  const KEYS = Object.entries(C)
    .flatMap(([c, v]) =>
      v[1]
        .split(',')
        .filter(Boolean)
        .map((k) => [k, c]),
    )
    .sort((a, b) => b[0].length - a[0].length);
  const norm = (s) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  const key = (s) =>
    norm(s)
      .replace(/[^a-z0-9 ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const idOf = (c, name) => (c === 'otro' || c === 'otroin' ? c + '|' + key(name || '') : c);
  const FILL =
    /^(y|e|de|del|en|el|la|los|las|por|a|al|para|pague|pago|gaste|compre|cobre|cobro|deposito|depositaron|me|pagaron|entro|entraron|salio|son|fue|fueron|mi|un|una|total|mas)$/;
  function clean(s) {
    let w = s
      .replace(/[:;=()"]/g, ' ')
      .replace(/(^|\s)[-+–.]+(?=\s|$)/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    while (w.length && FILL.test(norm(w[0]))) w.shift();
    while (w.length && FILL.test(norm(w[w.length - 1]))) w.pop();
    return w.join(' ');
  }
  function dist(a, b) {
    let p = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const q = [i];
      for (let j = 1; j <= b.length; j++)
        q[j] = Math.min(q[j - 1] + 1, p[j] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      p = q;
    }
    return p[b.length];
  }
  // todos los rubros que nombra un texto, en orden de aparición
  function cats(name, learned) {
    const k = key(name);
    if (!k) return [];
    if (learned && Object.hasOwn(learned, k) && learned[k]) return [learned[k]];
    let t = ` ${k} `;
    const f = [];
    for (const [w, c] of KEYS) {
      const i = t.indexOf(` ${w} `);
      if (i >= 0) {
        f.push([i, c]);
        t = t.slice(0, i + 1) + '_'.repeat(w.length) + t.slice(i + 1 + w.length);
      }
    }
    if (!f.length)
      for (const w of k.split(' ')) {
        if (Object.hasOwn(WEAK, w)) {
          f.push([0, WEAK[w]]);
          continue;
        }
        if (w.length < 5) continue;
        const h = KEYS.filter(([x]) => x.length > 4 && !x.includes(' '))
          .map(([x, c]) => [dist(w, x), c])
          .sort((a, b) => a[0] - b[0])[0];
        if (h[0] <= (w.length > 7 ? 2 : 1)) f.push([0, h[1]]);
      }
    return [...new Set(f.sort((a, b) => a[0] - b[0]).map((x) => x[1]))];
  }
  const U = 'mil|lucas?|luquitas?|k|palos?|millon(?:es)?',
    N = `(?:\\d{1,3}(?:\\.\\d{3})+|\\d{1,3}(?:,\\d{3})+(?!\\d)|\\d+)(?:[.,]\\d{1,2}(?!\\d))?(?:\\s*(?:${U})(?![a-z]))?`;
  const COUNT =
      'pacientes?|sesion(?:es)?|consultas?|turnos?|clases?|horas?|entradas?|pasajes?|personas?',
    MON = [
      'enero',
      'febrero',
      'marzo',
      'abril',
      'mayo',
      'junio',
      'julio',
      'agosto',
      'septiembre',
      'octubre',
      'noviembre',
      'diciembre',
    ],
    WD = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
  function value(s) {
    const u = (s.match(/[a-z]+$/) || [''])[0];
    let n = s.replace(/[^\d.,]/g, '');
    const dec = n.match(/[.,](\d{1,2})$/);
    n = dec
      ? n.slice(0, -dec[0].length).replace(/[.,]/g, '') + '.' + dec[1]
      : n.replace(/[.,]/g, '');
    return Math.round(+n * (/^(mil$|lu|k$)/.test(u) ? 1e3 : u ? 1e6 : 1) * 100) / 100;
  }
  function chunk(raw, o) {
    let t = norm(raw),
      r = raw;
    const x = {};
    const wipe = (rx, fn) => {
      t = t.replace(rx, (...a) => {
        const m = a[0],
          i = a[a.length - 2],
          keep = fn(...a);
        if (keep === false) return m;
        const g = typeof keep === 'string' ? keep : ' '.repeat(m.length);
        r =
          r.slice(0, i) +
          [...m].map((_, j) => (g[j] === ' ' ? ' ' : r[i + j])).join('') +
          r.slice(i + m.length);
        return g;
      });
    };
    const day = (n, mo, year) => {
      const date = cal.explicit(n, mo, year, o.today);
      if (date) x.d = date;
      else x.invalidDate = true;
    };
    wipe(/\b(todos los meses|cada mes|por mes|mensual(?:es|mente)?|fijos?|fija)\b/g, () => {
      x.monthly = true;
    });
    wipe(
      /\b(igual|lo mismo)( que (siempre|antes|el mes pasado|el mes anterior|[a-z]+))?\b/g,
      () => {
        x.same = true;
      },
    );
    wipe(
      /\bcuotas?\s*(?:nro\.?|n\.?)?\s*\d{1,2}(?:\s*(?:\/|de)\s*\d{1,2})?(?![\d.,]*\d)(?!\s*(?:mil|lucas?|k)\b)/g,
      () => {},
    );
    wipe(/\b(\d{4})-(\d\d)-(\d\d)\b/g, (m, y, b, a) => day(+a, +b, +y));
    wipe(/\b(?:el |dia )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/g, (m, a, b, y) =>
      day(+a, +b, y === undefined ? undefined : +y),
    );
    wipe(
      new RegExp(`\\b(?:el |dia )?(\\d{1,2}) de (${MON.join('|')})(?: de (\\d{4}))?\\b`, 'g'),
      (m, a, b, y) => day(+a, MON.indexOf(b) + 1, y === undefined ? undefined : +y),
    );
    wipe(
      new RegExp(
        `\\b(?:el dia|el|dia) (\\d{1,2})\\b(?![.,]\\d)(?!\\s*(?:${U}|x|\\*)(?![a-z]))`,
        'g',
      ),
      (m, a) => day(+a),
    );
    wipe(new RegExp(`\\b(?:el )?(${WD.join('|')})(?: pasado)?\\b`, 'g'), (m, w) => {
      const now = (new Date(o.today).getUTCDay() + 6) % 7;
      x.d = cal.offset(o.today, -((now - WD.indexOf(w) + 7) % 7));
    });
    wipe(/\b(anteayer|antes de ayer|ayer|anoche|hoy)\b/g, (m) => {
      x.d = cal.offset(o.today, /^ante/.test(m) ? -2 : m === 'hoy' ? 0 : -1);
    });
    wipe(/\b\d+(?:[.,]\d+)?\s*(?:kg|kilos?|litros?|lts?)\b/g, () => {});
    wipe(/\b\d{1,2}\s+cuotas\s+de\b/g, () => {});
    let mult = 1;
    const each = /\b(c\/u|cada un[oa])/;
    const ea = each.test(t);
    wipe(/\b(c\/u|cada un[oa])/g, () => {});
    wipe(
      new RegExp(`\\b(\\d{1,2})(\\s+(?:${COUNT})\\s+)(a|de|x|por)(\\s*)(?=\\$?\\s*\\d)`, 'g'),
      (m, n, w, c, s) => {
        mult = +n;
        return ' '.repeat(n.length) + w + ' '.repeat(c.length + s.length);
      },
    );
    wipe(/\b(\d{1,2})\s*[x*]\s*(?=\$?\s*\d)/g, (m, n) => {
      mult = +n;
    });
    wipe(new RegExp(`(${N})(\\s*[x*]\\s*)(\\d{1,2})\\b(?![.,]?\\d)`, 'g'), (m, a, b, n) => {
      mult = +n;
      return a + ' '.repeat(m.length - a.length);
    });
    wipe(new RegExp(`\\b(\\d{1,2})(\\s+(?:${COUNT})\\b)`, 'g'), (m, n, w) => {
      if (ea) mult = +n;
      return ' '.repeat(n.length) + w;
    });
    wipe(/u\$s|us\$|\b(?:usd|dolar(?:es)?)\b/g, () => {
      x.usd = true;
    });
    wipe(/\b(?:pesos|ars)\b/g, () => {});
    const ns = [...t.matchAll(new RegExp(`\\$?\\s*(${N})`, 'g'))].map((m) => ({
      i: m.index,
      e: m.index + m[0].length,
      a: value(m[1]) * mult,
    }));
    const make = (name, a) => {
      const received = /\b(cobre|cobro|depositaron|pagaron|entraron)\b/.test(norm(name));
      name = clean(name);
      const L = cats(name, o.learned),
        c = L[0] || (received ? 'otroin' : 'otro'),
        it = { ...x, name, c, a: x.usd ? 0 : a || 0 };
      if (L.length > 1) it.unsure = L;
      if (!it.a && !x.usd) {
        const l = o.last && o.last(idOf(c, name), name, x.d || o.today);
        if (l && (l.regular || x.same)) {
          it.a = l.a;
          it.repeated = true;
        }
      }
      if (it.a && it.a < 100) it.tiny = true;
      return it;
    };
    if (!ns.length) {
      const L = cats(clean(r), o.learned),
        p = r.split(/\s+y\s+/i);
      if (p.length > 1 && p.every((s) => cats(clean(s), o.learned).length))
        return p.map((s) => make(s));
      return L.length > 1
        ? L.map((c) => ({ ...make(C[c][0]), c, unsure: undefined }))
        : clean(r)
          ? [make(r)]
          : [];
    }
    const first = !clean(r.slice(0, ns[0].i)),
      out = [];
    if (first && (ns.length === 1 || clean(r.slice(ns[0].e, ns[1].i))))
      ns.forEach((n, i) => out.push(make(r.slice(n.e, ns[i + 1] ? ns[i + 1].i : undefined), n.a)));
    else {
      let p = 0;
      ns.forEach((n, i) => {
        let nm = r.slice(p, n.i),
          end = n.e;
        if (i === ns.length - 1) {
          const rest = r.slice(n.e);
          if (/^\s*y\s/i.test(rest) && clean(rest)) {
            out.push(make(nm, n.a), make(rest));
            return;
          }
          nm += ' ' + rest;
        }
        out.push(make(nm, n.a));
        p = end;
      });
    }
    return out;
  }
  function leer(text, o = {}) {
    o = { today: cal.today(), ...o };
    const numeric = typeof o.today === 'number';
    if (numeric) o = { ...o, today: cal.offset('2026-07-01', o.today - 1) };
    const out = [];
    let head;
    for (let s of text.normalize('NFC').split(/\n|;|,(?!\d)|(?<!\d),|,(?=\d{4,})/)) {
      if (!(s = s.trim())) continue;
      const h = s.match(/^([^:\d]+|el \d+|\d+\/\d+)\s*:(.*)$/);
      if (h) {
        const d = chunk(h[1] + ' 1', o)[0];
        if (d && d.d !== undefined && !d.name) {
          head = d.d;
          s = h[2];
        }
      } // "ayer: super 20000, luz 5000"
      for (const x of chunk(s, o)) {
        const p = out[out.length - 1];
        if (!x.name && x.a && p && (!p.a || p.repeated)) {
          p.a = x.a;
          delete p.repeated;
          continue;
        } // "luz, 52000"
        out.push({ ...x, d: x.d ?? head ?? o.day ?? o.today });
      }
    }
    return numeric
      ? out.map((x) => ({ ...x, d: 1 + (Date.parse(x.d) - Date.parse('2026-07-01')) / cal.dayMs }))
      : out;
  }
  const api = { C, leer, cats, key, idOf, value };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Leer = api;
})(this);
