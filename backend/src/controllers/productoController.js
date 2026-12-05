const Producto = require('../models/Producto');
const { prepararCambioModo } = require('./stockPlatosController');
const { isValidObjectId } = require('mongoose');

const categorias = Producto.schema.path('categoria').enumValues;
const modos = Producto.schema.path('modoStock').enumValues;
const campos = ['nombre', 'precio', 'categoria', 'descripcion', 'imagenUrl', 'modoStock', 'stockPorciones', 'stockMinimo', 'disponible'];
const entero = v => Number.isSafeInteger(v) && v >= 0;
const notificar = (req, producto) => req.app.get('io')?.emit('producto:actualizado', producto);

function validar(body, crear = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Datos inválidos');
  if (Object.keys(body).some(k => !campos.includes(k))) throw new Error('Campo no permitido');
  const datos = {};
  for (const k of campos) {
    if (!Object.hasOwn(body, k)) continue;
    const v = body[k];
    if (k === 'nombre') {
      if (typeof v !== 'string' || !v.trim() || v.trim().length > 120) throw new Error('Nombre inválido');
      datos[k] = v.trim();
    } else if (k === 'precio') {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 100000 || Math.abs(v * 100 - Math.round(v * 100)) > 0.000001) throw new Error('Precio inválido: máximo dos decimales');
      datos[k] = Math.round(v * 100) / 100;
    } else if (k === 'categoria' || k === 'modoStock') {
      if (!(k === 'categoria' ? categorias : modos).includes(v)) throw new Error(k + ' inválido');
      datos[k] = v;
    } else if (k === 'descripcion' || k === 'imagenUrl') {
      if (typeof v !== 'string' || v.length > (k === 'descripcion' ? 1000 : 2048)) throw new Error(k + ' inválida');
      if (k === 'imagenUrl' && v.trim()) {
        let url;
        try { url = new URL(v.trim()); } catch { throw new Error('URL de imagen inválida'); }
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('URL de imagen inválida');
      }
      datos[k] = v.trim();
    } else if (k === 'disponible') {
      if (typeof v !== 'boolean') throw new Error('Disponibilidad inválida');
      datos[k] = v;
    } else {
      if (!entero(v)) throw new Error(k + ' debe ser un entero no negativo');
      datos[k] = v;
    }
  }
  if (crear && ['nombre', 'precio', 'categoria'].some(k => !Object.hasOwn(datos, k))) throw new Error('Nombre, precio y categoría son obligatorios');
  if (!Object.keys(datos).length) throw new Error('No hay cambios');
  return datos;
}
function error(res, e) {
  if (e.status) return res.status(e.status).json({message:e.message});
  if (e.name === 'ValidationError') return res.status(400).json({ message: e.message });
  return res.status(500).json({ message: 'Error al gestionar productos' });
}
async function listarAdministracion(req, res) {
  try { res.json(await Producto.find().sort({ categoria: 1, nombre: 1 })); }
  catch (e) { error(res, e); }
}
function listarOpciones(req, res) { res.json({ categorias, modosStock: modos }); }
async function crearProducto(req, res) {
  let datos;
  try { datos = validar(req.body, true); } catch (e) { return res.status(400).json({ message: e.message }); }
  try {
    if (['Receta','Mixto'].includes(datos.modoStock)) return res.status(409).json({message:'Crea el producto en Unidades y configura su receta primero'});
    const producto = await Producto.create(datos);
    notificar(req, producto);
    res.status(201).json(producto);
  } catch (e) { error(res, e); }
}
async function modificar(req, res, datos) {
  if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: 'ID inválido' });
  try {
    const anterior=await Producto.findById(req.params.id);
    if(!anterior)return res.status(404).json({message:'Producto no encontrado'});
    const cambios=await prepararCambioModo(anterior,datos,req.usuario.id);
    const producto=await Producto.findOneAndUpdate({_id:anterior._id,updatedAt:anterior.updatedAt},cambios,{returnDocument:'after',runValidators:true});
    if(!producto)return res.status(409).json({message:'El producto cambió; actualiza e intenta nuevamente'});
    notificar(req, producto);
    res.json(producto);
  } catch (e) { error(res, e); }
}
async function editarProducto(req, res) {
  let datos;
  try { datos = validar(req.body); } catch (e) { return res.status(400).json({ message: e.message }); }
  return modificar(req, res, datos);
}
async function estadoProducto(req, res) {
  if (typeof req.body?.activo !== 'boolean') return res.status(400).json({ message: 'Estado inválido' });
  return modificar(req, res, { activo: req.body.activo });
}
module.exports = { listarAdministracion, listarOpciones, crearProducto, editarProducto, estadoProducto };
