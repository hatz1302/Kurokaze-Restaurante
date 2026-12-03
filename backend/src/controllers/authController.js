const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');

const JWT_SECRET = process.env.JWT_SECRET;

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return res.status(400).json({ message: 'Ingresa tu correo y contraseña' });
    }

    const usuario = await Usuario.findOne({ email: email.toLowerCase().trim() });
    if (!usuario || usuario.activo === false) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    const passwordValido = await bcrypt.compare(password, usuario.password);
    if (!passwordValido) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    await Usuario.updateOne({ _id: usuario._id }, { $set: { ultimoAcceso: new Date() } });
    const token = jwt.sign(
      { id: usuario._id, nombre: usuario.nombre, rol: usuario.rol, versionToken: usuario.versionToken ?? 0 },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    return res.json({
      message: 'Inicio de sesión exitoso',
      token,
      usuario: {
        id: usuario._id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
        debeCambiarPassword: usuario.debeCambiarPassword === true
      }
    });
  } catch (error) {
    return res.status(500).json({ message: 'Error al iniciar sesión', error: error.message });
  }
};

const cambiarPassword = async (req, res) => {
  const { passwordActual, passwordNueva } = req.body || {};
  if (typeof passwordActual !== 'string' || typeof passwordNueva !== 'string' ||
      passwordNueva.length < 12 || Buffer.byteLength(passwordNueva) > 72 || passwordActual === passwordNueva) {
    return res.status(400).json({ message: 'Usa una contraseña nueva de al menos 12 caracteres y máximo 72 bytes' });
  }
  const u = await Usuario.findById(req.usuario.id);
  if (!u || u.activo === false || !(await bcrypt.compare(passwordActual, u.password))) {
    return res.status(401).json({ message: 'Contraseña actual incorrecta' });
  }
  const password = await bcrypt.hash(passwordNueva, 10);
  const actualizado = await Usuario.findOneAndUpdate(
    { _id: u._id, password: u.password, activo: { $ne: false } },
    { $set: { password, debeCambiarPassword: false }, $inc: { versionToken: 1 } },
    { returnDocument: 'after' }
  );
  if (!actualizado) return res.status(409).json({ message: 'La cuenta cambió; vuelve a iniciar sesión' });
  req.app.get('io').in('usuario:' + u._id).disconnectSockets(true);
  res.json({ message: 'Contraseña actualizada. Inicia sesión nuevamente.' });
};

module.exports = { login, cambiarPassword };