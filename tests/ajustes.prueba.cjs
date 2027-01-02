const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Ajustes = require('../js/ajustes');

test('nothing saved means the dotted amounts and following the device on motion', () => {
  assert.deepEqual(Ajustes.leer(null), { letra: 'puntos', menosMovimiento: null });
  assert.equal(Ajustes.quiereMenosMovimiento(Ajustes.leer(null), false), false);
  assert.equal(Ajustes.quiereMenosMovimiento(Ajustes.leer(null), true), true);
});

test('a saved choice comes back the same after reloading', () => {
  const elegidos = Ajustes.cambiar(Ajustes.leer(null), { letra: 'comun', menosMovimiento: true });
  assert.deepEqual(Ajustes.leer(JSON.stringify(elegidos)), {
    letra: 'comun',
    menosMovimiento: true,
  });
});

test('turning motion back on wins over a device that asks for less', () => {
  const ajustes = Ajustes.cambiar(Ajustes.leer(null), { menosMovimiento: false });
  assert.equal(Ajustes.quiereMenosMovimiento(ajustes, true), false);
});

test('changing the font keeps the motion choice and the other way round', () => {
  let ajustes = Ajustes.cambiar(Ajustes.leer(null), { menosMovimiento: true });
  ajustes = Ajustes.cambiar(ajustes, { letra: 'comun' });
  assert.deepEqual(ajustes, { letra: 'comun', menosMovimiento: true });
});

test('unreadable or unknown saved settings fall back to the defaults', () => {
  for (const guardado of [
    '{',
    'null',
    '"comun"',
    '[]',
    '{"letra":"gotica","menosMovimiento":"si"}',
  ])
    assert.deepEqual(Ajustes.leer(guardado), { letra: 'puntos', menosMovimiento: null });
});

test('the plain font shows the amount as text with the direction for screen readers', () => {
  const { cifraComun } = vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '../js/importe.js'), 'utf8') + '\n({cifraComun})',
  );
  const sube = cifraComun('$12.345', false);
  assert.match(sube, /aria-label="Quedó \$12\.345"/);
  assert.match(sube, />\$12\.345</);
  assert.match(sube, /class="in"/);
  assert.match(
    cifraComun('$500', true, 'monto'),
    /class="cifra-comun monto"[^>]*aria-label="Faltan \$500"/,
  );
  assert.doesNotMatch(cifraComun('$0', null), /<svg/);
});
