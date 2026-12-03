const bcrypt = require('bcryptjs');
const { randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const Usuario = require('../models/Usuario');
const generarCorreo = require('../utils/generarCorreo');

const roles = ['Mozo', 'Cocinero', 'Cajero', 'Admin'];
const nombreValido = nombre => typeof nombre === 'string' && nombre.trim().length >= 2 && nombre.trim().length <= 120;
const publico = u => ({
  id: u._id, nombre: u.nombre, email: u.email, rol: u.rol,
  activo: u.activo !== false, debeCambiarPassword: u.debeCambiarPassword === true,
  ultimoAcceso: u.ultimoAcceso || null, createdAt: u.createdAt, updatedAt: u.updatedAt
});
const temporal = () => randomBytes(12).toString('base64url') + 'Aa1!';
const invalidar = (req, id) => req.app.get('io').in('usuario:' + id).disconnectSockets(true);

async function buscar(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'ID inválido' });
  const usuario = await Usuario.findById(req.params.id);
  if (!usuario) return res.status(404).json({ message: 'Trabajador no encontrado' });
  req.trabajador = usuario;
  next();
}

async function listar(req, res) {
  const usuarios = await Usuario.find().select('-password').sort({ createdAt: -1 });
  res.json(usuarios.map(publico));
}

function consultar(req, res) {
  res.json(publico(req.trabajador));
}

async function crear(req, res) {
  const { nombre, rol } = req.body || {};
  if (!nombreValido(nombre) || !roles.includes(rol)) return res.status(400).json({ message: 'Nombre o rol inválido' });
  const passwordTemporal = temporal();
  const password = await bcrypt.hash(passwordTemporal, 10);
  for (let intento = 0; intento < 5; intento++) {
    try {
      const email = await generarCorreo(rol);
      const usuario = await Usuario.create({ nombre: nombre.trim(), rol, email, password, debeCambiarPassword: true });
      res.set('Cache-Control', 'no-store');
      return res.status(201).json({ usuario: publico(usuario), passwordTemporal });
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  res.status(409).json({ message: 'No se pudo reservar un correo único' });
}

async function editar(req, res) {
  const u = req.trabajador;
  const { nombre, rol } = req.body || {};
  if (!nombreValido(nombre) || !roles.includes(rol)) return res.status(400).json({ message: 'Nombre o rol inválido' });
  if (u.rol === 'Admin' && rol !== 'Admin') return res.status(409).json({ message: 'No se permite reducir el rol de un administrador en esta etapa' });
  const cambio = u.rol !== rol;
  const actualizado = await Usuario.findOneAndUpdate(
    { _id: u._id, rol: u.rol },
    { $set: { nombre: nombre.trim(), rol }, ...(cambio ? { $inc: { versionToken: 1 } } : {}) },
    { returnDocument: 'after', runValidators: true }
  );
  if (!actualizado) return res.status(409).json({ message: 'El trabajador cambió; vuelve a consultar' });
  if (cambio) invalidar(req, u._id);
  res.json(publico(actualizado));
}

async function estado(req, res) {
  const u = req.trabajador;
  const { activo } = req.body || {};
  if (typeof activo !== 'boolean') return res.status(400).json({ message: 'Estado inválido' });
  if (!activo && u.rol === 'Admin') return res.status(409).json({ message: 'No se permite desactivar administradores en esta etapa' });
  const actualizado = await Usuario.findOneAndUpdate(
    { _id: u._id, rol: u.rol },
    { $set: { activo }, $inc: { versionToken: 1 } },
    { returnDocument: 'after' }
  );
  if (!actualizado) return res.status(409).json({ message: 'El trabajador cambió; vuelve a consultar' });
  invalidar(req, u._id);
  res.json(publico(actualizado));
}

async function resetPassword(req, res) {
  const u = req.trabajador;
  if (u.rol === 'Admin') return res.status(409).json({ message: 'Restablecimiento de administradores no disponible en esta etapa' });
  const passwordTemporal = temporal();
  const password = await bcrypt.hash(passwordTemporal, 10);
  const actualizado = await Usuario.findOneAndUpdate(
    { _id: u._id, rol: u.rol },
    { $set: { password, debeCambiarPassword: true }, $inc: { versionToken: 1 } },
    { returnDocument: 'after' }
  );
  if (!actualizado) return res.status(409).json({ message: 'El trabajador cambió; vuelve a consultar' });
  invalidar(req, u._id);
  res.set('Cache-Control', 'no-store');
  res.json({ usuario: publico(actualizado), passwordTemporal });
}

module.exports = { buscar, listar, consultar, crear, editar, estado, resetPassword };
