const Mesa = require('../models/Mesa');
const { isValidObjectId } = require('mongoose');
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const notificar = (req, mesa) => req.app.get('io')?.emit('mesa:actualizada', mesa);
const error = (res, e) => res.status(e.code === 11000 ? 409 : 500).json({ message: e.code === 11000 ? 'Código de mesa duplicado' : 'Error al gestionar mesa' });
async function listarAdministracion(req, res) {
  try { res.json(await Mesa.find().sort({ piso: 1, codigo: 1 })); } catch (e) { error(res, e); }
}
async function crearMesa(req, res) {
  try {
    const { codigo, piso, capacidad } = req.body || {};
    const limpio = typeof codigo === 'string' ? codigo.trim().toUpperCase() : '';
    if (!/^[A-Z0-9-]{1,20}$/.test(limpio) || !entero(piso, 1, 3) || !entero(capacidad, 1, 30)) return res.status(400).json({ message: 'Código, piso o capacidad inválidos' });
    const mesa = await Mesa.create({ codigo: limpio, piso, capacidad });
    notificar(req, mesa);
    res.status(201).json(mesa);
  } catch (e) { error(res, e); }
}
async function modificar(req, res, cambios) {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: 'ID inválido' });
    const mesa = await Mesa.findOneAndUpdate({ _id: req.params.id, estado: 'Libre', ordenActiva: null }, { $set: cambios }, { returnDocument: 'after', runValidators: true });
    if (!mesa) return res.status(await Mesa.exists({ _id: req.params.id }) ? 409 : 404).json({ message: 'Mesa ocupada o no encontrada' });
    notificar(req, mesa);
    res.json(mesa);
  } catch (e) { error(res, e); }
}
async function editarMesa(req, res) {
  const { piso, capacidad } = req.body || {};
  if (!entero(piso, 1, 3) || !entero(capacidad, 1, 30)) return res.status(400).json({ message: 'Piso o capacidad inválidos' });
  return modificar(req, res, { piso, capacidad });
}
async function estadoMesa(req, res) {
  const { activo } = req.body || {};
  if (typeof activo !== 'boolean') return res.status(400).json({ message: 'Estado inválido' });
  return modificar(req, res, { activo });
}
module.exports = { listarAdministracion, crearMesa, editarMesa, estadoMesa };
