const Contador = require('../models/Contador');
const Usuario = require('../models/Usuario');

const PREFIJOS = Object.freeze({
  Mozo: 'mozo',
  Cocinero: 'cocina',
  Cajero: 'caja',
  Admin: 'admin'
});

async function generarCorreo(rol) {
  if (!Object.hasOwn(PREFIJOS, rol)) {
    throw new Error('Rol no válido');
  }

  const prefijo = PREFIJOS[rol];
  const id = 'correo:' + prefijo;

  // Reservar números de forma atómica, incluso con solicitudes simultáneas.
  for (;;) {
    let contador;
    try {
      contador = await Contador.findOneAndUpdate(
        { _id: id },
        { $inc: { secuencia: 1 } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: false }
      );
    } catch (error) {
      if (error.code === 11000) continue;
      throw error;
    }

    const email = prefijo + contador.secuencia + '@kurokaze.pe';
    if (!(await Usuario.exists({ email }))) return email;
  }
}

module.exports = generarCorreo;
