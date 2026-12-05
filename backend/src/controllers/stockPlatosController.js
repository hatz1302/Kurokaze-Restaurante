const Producto=require('../models/Producto');
const Receta=require('../models/Receta');
const Ingrediente=require('../models/Ingrediente');
const {isValidObjectId}=require('mongoose');
async function calcularStock(){
 const productos=await Producto.find({activo:true}).sort({categoria:1,nombre:1}).lean();
 const recetas=await Receta.find({producto:{$in:productos.map(p=>p._id)}}).lean();
 const insumos=await Ingrediente.find({_id:{$in:recetas.flatMap(r=>r.ingredientes.map(d=>d.ingrediente))}}).select('stockActual activo').lean();
 const mapa=new Map(insumos.map(i=>[String(i._id),i]));
 const porReceta=new Map(recetas.map(r=>[String(r.producto),r.ingredientes.length?Math.min(...r.ingredientes.map(d=>{const i=mapa.get(String(d.ingrediente));return i?.activo?Math.floor(i.stockActual/d.cantidad):0;})):0]));
 return productos.map(p=>{
 const modo=p.modoStock||'Unidades', unidades=p.stockPorciones??0, receta=porReceta.get(String(p._id))??null;
 const capacidad=modo==='SinControl'?null:modo==='Unidades'?unidades:modo==='Receta'?(receta??0):Math.min(unidades,receta??0);
 return {_id:p._id,nombre:p.nombre,categoria:p.categoria,modoStock:modo,stockPorciones:unidades,stockMinimo:p.stockMinimo??3,porcionesReceta:receta,stockEfectivo:p.disponible===false?0:capacidad,disponible:p.disponible!==false};
 });
}
async function listar(req,res){
 try{res.json(await calcularStock());}catch(e){res.status(500).json({message:'Error al consultar stock de platos'});}
}
async function prepararCambioModo(producto, datos, responsable){
 const nuevo=datos.modoStock;
 if(nuevo===undefined||nuevo===producto.modoStock)return {$set:datos};
 if(['Receta','Mixto'].includes(nuevo)){
  const receta=await Receta.findOne({producto:producto._id}).lean();
  if(!receta?.ingredientes?.length)throw Object.assign(Error('Configura una receta antes de cambiar el modo'),{status:409});
 }
 return {$set:datos,$push:{historialModoStock:{anterior:producto.modoStock,nuevo,responsable,fecha:new Date()}}};
}
async function actualizar(req,res){
 if(!isValidObjectId(req.params.id))return res.status(400).json({message:'ID inválido'});
 const b=req.body;
 if(!b||typeof b!=='object'||Array.isArray(b)||!Object.keys(b).length||Object.keys(b).some(k=>!['stockPorciones','disponible','modoStock'].includes(k)))return res.status(400).json({message:'Campos inválidos'});
 if('stockPorciones' in b&&(!Number.isSafeInteger(b.stockPorciones)||b.stockPorciones<0))return res.status(400).json({message:'Porciones inválidas'});
 if('disponible' in b&&typeof b.disponible!=='boolean')return res.status(400).json({message:'Disponibilidad inválida'});
 if('modoStock' in b&&!['Unidades','Receta','Mixto','SinControl'].includes(b.modoStock))return res.status(400).json({message:'Modo inválido'});
 try{
 const anterior=await Producto.findOne({_id:req.params.id,activo:true});
 if(!anterior)return res.status(404).json({message:'Producto no encontrado'});
 if('stockPorciones' in b&&!['Unidades','Mixto'].includes(b.modoStock??anterior.modoStock))return res.status(409).json({message:'Modo sin stock manual'});
 const cambios=await prepararCambioModo(anterior,b,req.usuario.id);
 const p=await Producto.findOneAndUpdate({_id:anterior._id,activo:true,updatedAt:anterior.updatedAt},cambios,{returnDocument:'after',runValidators:true});
 if(!p)return res.status(409).json({message:'Producto inactivo, inexistente o modo sin stock manual'});
 req.app.get('io')?.emit('producto:actualizado',p);
 res.json({_id:p._id,stockPorciones:p.stockPorciones,disponible:p.disponible,modoStock:p.modoStock});
 }catch(e){res.status(e.status||500).json({message:e.status?e.message:'Error al actualizar stock'});}
}
module.exports={listar,actualizar,calcularStock,prepararCambioModo};
