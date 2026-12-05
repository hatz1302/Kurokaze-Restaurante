const Producto = require('../models/Producto');
const Ingrediente = require('../models/Ingrediente');
const Receta = require('../models/Receta');
const { isValidObjectId } = require('mongoose');

async function resumen(producto, receta) {
  if (!receta) return { ingredientes: [], costo: null, margen: null, porciones: null, limitantes: [] };
  const insumos = await Ingrediente.find({_id:{$in:receta.ingredientes.map(d=>d.ingrediente)}}).lean();
  const mapa = new Map(insumos.map(i=>[String(i._id),i]));
  const ingredientes = receta.ingredientes.map(d=>{
    const i=mapa.get(String(d.ingrediente));
    return { ingrediente:String(d.ingrediente), nombre:i?.nombre||'Ingrediente no encontrado', unidad:i?.unidad||'', cantidad:d.cantidad, costo:i?.costoUnitario==null?null:i.costoUnitario*d.cantidad, porciones:i?.activo?Math.floor(i.stockActual/d.cantidad):0 };
  });
  const costo=ingredientes.some(i=>i.costo===null)?null:ingredientes.reduce((s,i)=>s+i.costo,0);
  const porciones=Math.min(...ingredientes.map(i=>i.porciones));
  return {ingredientes,costo,margen:costo===null?null:producto.precio-costo,porciones,limitantes:ingredientes.filter(i=>i.porciones===porciones).map(i=>i.nombre)};
}
async function consultar(req,res){
  if(!isValidObjectId(req.params.id))return res.status(400).json({message:'ID inválido'});
  try{
    const p=await Producto.findById(req.params.id);if(!p)return res.status(404).json({message:'Producto no encontrado'});
    res.json(await resumen(p,await Receta.findOne({producto:p._id})));
  }catch(e){res.status(500).json({message:'Error al consultar receta'});}
}
async function guardar(req,res){
  if(!isValidObjectId(req.params.id))return res.status(400).json({message:'ID inválido'});
  const items=req.body?.ingredientes;
  if(!Array.isArray(items)||!items.length||items.length>100||items.some(d=>!d||typeof d.ingrediente!=='string'||!isValidObjectId(d.ingrediente)||!Number.isSafeInteger(d.cantidad)||d.cantidad<1))return res.status(400).json({message:'Ingredientes o cantidades inválidos'});
  const datos=items.map(d=>({ingrediente:d.ingrediente.toLowerCase(),cantidad:d.cantidad}));
  if(new Set(datos.map(d=>d.ingrediente)).size!==datos.length)return res.status(400).json({message:'Ingredientes duplicados'});
  try{
    const p=await Producto.findById(req.params.id);if(!p)return res.status(404).json({message:'Producto no encontrado'});
    if(await Ingrediente.countDocuments({_id:{$in:datos.map(d=>d.ingrediente)},activo:true})!==datos.length)return res.status(400).json({message:'Ingrediente inexistente o inactivo'});
    await Receta.init();
    const receta=await Receta.findOneAndUpdate({producto:p._id},{$set:{ingredientes:datos}},{upsert:true,returnDocument:'after',runValidators:true});
    req.app.get('io')?.emit('stock:actualizado');
    res.json(await resumen(p,receta));
  }catch(e){res.status(e.code===11000?409:e.name==='ValidationError'?400:500).json({message:'No se pudo guardar la receta'});}
}
module.exports={consultar,guardar};
