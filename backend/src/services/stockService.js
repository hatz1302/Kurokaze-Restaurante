const mongoose = require('mongoose');
const Producto = require('../models/Producto');
const Ingrediente = require('../models/Ingrediente');
const Receta = require('../models/Receta');

class ErrorStock extends Error {
  constructor(message) { super(message); this.status = 409; }
}
function sumar(mapa, id, cantidad) {
  const total = (mapa.get(id) || 0) + cantidad;
  if (!Number.isSafeInteger(total) || total <= 0) throw new ErrorStock('Cantidad inválida');
  mapa.set(id, total);
}
// El llamador debe guardar la orden y su registro de descuento en la misma
// transacción. No ejecutar dos veces para la misma confirmación.
async function descontarStock({items, ordenId, responsable, claveOperacion, session}) {
  if (!session?.inTransaction()) throw Error('Se requiere una transacción activa');
  if (!mongoose.isValidObjectId(ordenId) || !mongoose.isValidObjectId(responsable) ||
      typeof claveOperacion !== 'string' || !/^[a-zA-Z0-9_-]{8,60}$/.test(claveOperacion)) throw Error('Contexto de stock inválido');
  if (!Array.isArray(items) || !items.length) throw new ErrorStock('Pedido vacío');
  const cantidades = new Map();
  for (const item of items) {
    if (!item || !mongoose.isValidObjectId(item.productoId) || !Number.isSafeInteger(item.cantidad) || item.cantidad < 1) throw new ErrorStock('Producto o cantidad inválidos');
    sumar(cantidades, String(item.productoId).toLowerCase(), item.cantidad);
  }
  const insumos = new Map(), porciones = [], detalle = [];
  for (const [id, cantidad] of cantidades) {
    const p = await Producto.findById(id).session(session);
    if (!p || !p.activo || !p.disponible) throw new ErrorStock('Producto no disponible: ' + (p?.nombre || id));
    const modo = p.modoStock;
    if (['Unidades','Mixto'].includes(modo)) {
      if (p.stockPorciones < cantidad) throw new ErrorStock('Porciones insuficientes: ' + p.nombre);
      porciones.push({productoId:p._id,cantidad});
    }
    if (['Receta','Mixto'].includes(modo)) {
      const receta = await Receta.findOne({producto:p._id}).session(session);
      if (!receta?.ingredientes.length) throw new ErrorStock('Receta pendiente: ' + p.nombre);
      for (const d of receta.ingredientes) sumar(insumos,String(d.ingrediente),d.cantidad*cantidad);
    }
    detalle.push({productoId:p._id,cantidad,modoStock:modo});
  }
  const movimientos = [];
  for (const [id,cantidad] of [...insumos].sort(([a],[b])=>a.localeCompare(b))) {
    const i = await Ingrediente.findById(id).session(session);
    if (!i?.activo || i.stockActual < cantidad) throw new ErrorStock('Ingrediente insuficiente: ' + (i?.nombre || id));
    const clave = 'pedido-' + claveOperacion + '-' + id;
    const m = {_id:new mongoose.Types.ObjectId(),ingrediente:i._id,tipo:'Reserva',variacion:-cantidad,stockAnterior:i.stockActual,stockPosterior:i.stockActual-cantidad,costoUnitario:i.costoUnitario,motivo:'Confirmación de pedido',responsable:new mongoose.Types.ObjectId(responsable),orden:new mongoose.Types.ObjectId(ordenId),claveOperacion:clave,createdAt:new Date()};
    const r = await Ingrediente.updateOne({_id:i._id,activo:true,stockActual:{$gte:cantidad},'historial.claveOperacion':{$ne:clave}},{$inc:{stockActual:-cantidad},$push:{historial:m}},{session});
    if (r.modifiedCount!==1) throw new ErrorStock('Stock modificado o descuento duplicado: '+i.nombre);
    movimientos.push(m);
  }
  for (const p of porciones) {
    const r = await Producto.updateOne({_id:p.productoId,activo:true,disponible:true,modoStock:{$in:['Unidades','Mixto']},stockPorciones:{$gte:p.cantidad}},{$inc:{stockPorciones:-p.cantidad}},{session});
    if (r.modifiedCount!==1) throw new ErrorStock('Porciones insuficientes o modificadas');
  }
  return {detalle,porciones,movimientos};
}
async function liberarStock({registro,ordenId,responsable,session}){
  if(!session?.inTransaction()||!registro)throw Error('Contexto de devolución inválido');
  for(const m of registro.movimientos){
    const cantidad=-m.variacion;
    const i=await Ingrediente.findById(m.ingrediente).session(session);
    if(!i||!Number.isSafeInteger(cantidad)||cantidad<=0||!Number.isSafeInteger(i.stockActual+cantidad))throw new ErrorStock('No se puede devolver ingrediente');
    const clave='liberar-'+ordenId+'-'+i._id;
    const movimiento={_id:new mongoose.Types.ObjectId(),ingrediente:i._id,tipo:'Liberacion',variacion:cantidad,stockAnterior:i.stockActual,stockPosterior:i.stockActual+cantidad,costoUnitario:m.costoUnitario,motivo:'Cancelación sin preparación',responsable:new mongoose.Types.ObjectId(responsable),orden:ordenId,claveOperacion:clave,createdAt:new Date()};
    const r=await Ingrediente.updateOne({_id:i._id,'historial.claveOperacion':{$ne:clave}},{$inc:{stockActual:cantidad},$push:{historial:movimiento}},{session});
    if(r.modifiedCount!==1)throw new ErrorStock('Devolución duplicada');
  }
  for(const p of registro.porciones){
    const producto=await Producto.findById(p.productoId).session(session);
    if(!producto||!['Unidades','Mixto'].includes(producto.modoStock)||!Number.isSafeInteger(producto.stockPorciones+p.cantidad))throw new ErrorStock('Modo de stock cambiado; requiere revisión administrativa');
    await Producto.updateOne({_id:p.productoId},{$inc:{stockPorciones:p.cantidad}},{session});
  }
}
module.exports = {descontarStock,liberarStock,ErrorStock};
