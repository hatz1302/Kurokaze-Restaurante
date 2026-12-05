const Ingrediente = require('../models/Ingrediente');
const { isValidObjectId, Types } = require('mongoose');
const entero = v => Number.isSafeInteger(v) && v >= 0;
function validar(b, crear) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw Error('Datos inválidos');
  const permitidos = ['nombre','stockMinimo','costoUnitario',...(crear?['unidad']:[])];
  if (Object.keys(b).some(k=>!permitidos.includes(k))) throw Error('Campo no permitido');
  if (crear && (!b.nombre || !b.unidad)) throw Error('Nombre y unidad obligatorios');
  if ('nombre' in b && (typeof b.nombre !== 'string' || !b.nombre.trim() || b.nombre.trim().length>120)) throw Error('Nombre inválido');
  if ('unidad' in b && !['g','ml','und'].includes(b.unidad)) throw Error('Unidad inválida');
  if ('stockMinimo' in b && !entero(b.stockMinimo)) throw Error('Stock mínimo inválido');
  if ('costoUnitario' in b && b.costoUnitario!==null && (typeof b.costoUnitario!=='number'||!Number.isFinite(b.costoUnitario)||b.costoUnitario<0)) throw Error('Costo inválido');
  if (!Object.keys(b).length) throw Error('Sin cambios');
  return {...b,...('nombre' in b?{nombre:b.nombre.trim()}:{})};
}
const fallo = (res,e) => res.status(e.name==='ValidationError'?400:500).json({message:e.name==='ValidationError'?e.message:'Error de inventario'});
async function listar(req,res){try{res.json(await Ingrediente.find().sort({nombre:1}));}catch(e){fallo(res,e);}}
async function crear(req,res){
  let datos;try{datos=validar(req.body,true);}catch(e){return res.status(400).json({message:e.message});}
  try{const i=await Ingrediente.create(datos);const salida=i.toObject();delete salida.historial;req.app.get('io')?.emit('stock:actualizado');res.status(201).json(salida);}catch(e){fallo(res,e);}
}
async function editar(req,res){
  if(!isValidObjectId(req.params.id))return res.status(400).json({message:'ID inválido'});
  let datos;try{datos=validar(req.body,false);}catch(e){return res.status(400).json({message:e.message});}
  try{const i=await Ingrediente.findByIdAndUpdate(req.params.id,{$set:datos},{returnDocument:'after',runValidators:true});if(!i)return res.status(404).json({message:'Ingrediente no encontrado'});req.app.get('io')?.emit('stock:actualizado');res.json(i);}catch(e){fallo(res,e);}
}
async function movimiento(req,res){
  if(!isValidObjectId(req.params.id))return res.status(400).json({message:'ID inválido'});
  const {tipo,variacion,motivo,claveOperacion}=req.body||{};
  if(!['Entrada','Salida','Merma','Ajuste'].includes(tipo)||!Number.isSafeInteger(variacion)||!variacion||(tipo==='Entrada'&&variacion<0)||(['Salida','Merma'].includes(tipo)&&variacion>0)||typeof motivo!=='string'||!motivo.trim()||motivo.length>500||typeof claveOperacion!=='string'||!/^[a-zA-Z0-9_-]{8,100}$/.test(claveOperacion))return res.status(400).json({message:'Movimiento inválido'});
  try{
    for(let intento=0;intento<5;intento++){
      const i=await Ingrediente.findById(req.params.id).select('+historial');
      if(!i)return res.status(404).json({message:'Ingrediente no encontrado'});
      const previo=i.historial.find(m=>m.claveOperacion===claveOperacion);
      if(previo){if(previo.tipo!==tipo||previo.variacion!==variacion||previo.motivo!==motivo.trim()||String(previo.responsable)!==req.usuario.id)return res.status(409).json({message:'Clave de operación ya utilizada'});return res.json(previo);}
      const saldo=i.stockActual+variacion;
      if(!i.activo||!entero(saldo))return res.status(409).json({message:'Ingrediente inactivo o stock insuficiente'});
      const m={_id:new Types.ObjectId(),ingrediente:i._id,tipo,variacion,stockAnterior:i.stockActual,stockPosterior:saldo,costoUnitario:i.costoUnitario,motivo:motivo.trim(),responsable:new Types.ObjectId(req.usuario.id),claveOperacion,createdAt:new Date()};
      const actualizado=await Ingrediente.findOneAndUpdate({_id:i._id,activo:true,stockActual:i.stockActual,costoUnitario:i.costoUnitario,'historial.claveOperacion':{$ne:claveOperacion}},{$set:{stockActual:saldo},$push:{historial:m}},{returnDocument:'after',runValidators:true});
      if(actualizado){req.app.get('io')?.emit('stock:actualizado');return res.status(201).json(m);}
    }
    res.status(409).json({message:'Inventario modificado simultáneamente; reintenta con la misma clave'});
  }catch(e){fallo(res,e);}
}
async function historial(req,res){
  if(!isValidObjectId(req.params.id))return res.status(400).json({message:'ID inválido'});
  try{const i=await Ingrediente.findById(req.params.id).select('+historial');if(!i)return res.status(404).json({message:'Ingrediente no encontrado'});res.json([...i.historial].reverse());}catch(e){fallo(res,e);}
}
module.exports={listar,crear,editar,movimiento,historial};
