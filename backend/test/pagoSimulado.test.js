const { test } = require('node:test');
const assert = require('node:assert/strict');
const { simularPago } = require('../src/services/pagoSimuladoService');
const env = { NODE_ENV: 'development', PAGOS_SIMULADOS: 'true' };
for (const resultado of ['APROBADO', 'RECHAZADO', 'VENCIDO']) {
  test(resultado, () => {
    const pago = simularPago({ montoCentimos: 9600, resultado }, env);
    assert.equal(pago.estado, resultado);
    assert.equal(pago.montoCentimos, 9600);
    assert.equal(pago.esPrueba, true);
    assert.equal(pago.moneda, 'PEN');
    assert.match(pago.referencia, /^TEST-/);
  });
}
test('bloquea producción y configuración ausente', () => {
  for (const e of [{ NODE_ENV: 'production', PAGOS_SIMULADOS: 'true' }, {}, { NODE_ENV: 'development' }]) {
    assert.throws(() => simularPago({ montoCentimos: 100 }, e), { status: 503 });
  }
});
test('rechaza importes inválidos', () => {
  for (const montoCentimos of [0, -1, 1.5, NaN, '100']) {
    assert.throws(() => simularPago({ montoCentimos }, env), { status: 400 });
  }
});
test('rechaza estados desconocidos', () => {
  assert.throws(() => simularPago({ montoCentimos: 100, resultado: 'OTRO' }, env), { status: 400 });
});
