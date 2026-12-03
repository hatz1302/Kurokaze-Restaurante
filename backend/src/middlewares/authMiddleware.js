const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');

const verificarToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Token no proporcionado' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const u = await Usuario.findById(decoded.id).select('nombre rol activo versionToken debeCambiarPassword').lean();
    if (!u || u.activo === false || (u.versionToken ?? 0) !== (decoded.versionToken ?? 0)) {
      return res.status(401).json({ message: 'Sesión inválida' });
    }
    if (u.debeCambiarPassword && !(req.baseUrl === '/api/auth' && req.path === '/password' && req.method === 'PATCH')) {
      return res.status(403).json({ message: 'Debes cambiar tu contraseña', code: 'PASSWORD_CHANGE_REQUIRED' });
    }
    req.usuario = { id: String(u._id), nombre: u.nombre, rol: u.rol, versionToken: u.versionToken ?? 0 };
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token inválido o expirado' });
  }
};

const permitirRol = (...rolesPermitidos) => {
  return (req, res, next) => {
    if (!req.usuario || !rolesPermitidos.includes(req.usuario.rol)) {
      return res.status(403).json({
        message: `Acceso denegado para el rol: ${req.usuario?.rol || 'desconocido'}`
      });
    }
    next();
  };
};

module.exports = { verificarToken, permitirRol };