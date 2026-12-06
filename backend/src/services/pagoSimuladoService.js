const { randomUUID } = require('node:crypto');

function simularPago({ montoCentimos, resultado = 'APROBADO' }, env = process.env) {
  if (env.NODE_ENV !== 'development' || env.PAGOS_SIMULADOS !== 'true') {
    throw Object.assign(new Error('Pagos simulados deshabilitados'), { status: 503 });
  }
  if (!Number.isSafeInteger(montoCentimos) || montoCentimos <= 0 ||
      !['APROBADO', 'RECHAZADO', 'VENCIDO'].includes(resultado)) {
    throw Object.assign(new Error('Datos de pago inválidos'), { status: 400 });
  }
  return {
    proveedor: 'SIMULADOR',
    esPrueba: true,
    referencia: 'TEST-' + randomUUID(),
    moneda: 'PEN',
    montoCentimos,
    estado: resultado
  };
}
module.exports = { simularPago };
