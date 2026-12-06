const { createHash } = require('node:crypto');
const Mesa = require('../models/Mesa');
const Orden = require('../models/Orden');
const Producto = require('../models/Producto');
const Receta = require('../models/Receta');
const Ingrediente = require('../models/Ingrediente');
const Solicitud = require('../models/SolicitudPedido');

const estados = ['CREADO','EN_COCINA','LISTO'];
const resumen = s => ({id:s.id,estado:s.estado,estadoPago:s.estadoPago||'PENDIENTE',total:s.total,createdAt:s.createdAt});
async function crear(req,res){
  res.set('Cache-Control','no-store');
  const {qrId}=req.params;
  const {clave,items}=req.body||{};
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(qrId))return res.status(404).json({message:'QR inválido'});
  if(typeof clave!=='string'||!/^[a-zA-Z0-9_-]{16,80}$/.test(clave)||!Array.isArray(items)||!items.length||items.length>200)return res.status(400).json({message:'Solicitud inválida'});
  const normalizados=[], vistos=new Set(), cantidades=new Map(), lineas=new Set();
  for(const i of items){
    if(!i||typeof i.productoId!=='string'||!/^[a-f0-9]{24}$/i.test(i.productoId)||!Number.isSafeInteger(i.cantidad)||i.cantidad<1||i.cantidad>99||typeof i.precioUnitario!=='number'||!Number.isFinite(i.precioUnitario)||i.precioUnitario<0||(i.nota!==undefined&&(typeof i.nota!=='string'||i.nota.length>300)))return res.status(400).json({message:'Producto, cantidad, precio o comentario inválido'});
    const productoId=i.productoId.toLowerCase();
    const nota=(i.nota||'').trim();
    const linea=JSON.stringify([productoId,nota]);
    if(lineas.has(linea))return res.status(400).json({message:'Línea duplicada'});
    lineas.add(linea);
    const acumulado=(cantidades.get(productoId)||0)+i.cantidad;
    if(acumulado>99)return res.status(400).json({message:'Máximo 99 unidades por producto'});
    cantidades.set(productoId,acumulado);
    vistos.add(productoId);
    normalizados.push({productoId,cantidad:i.cantidad,precioUnitario:i.precioUnitario,nota:(i.nota||'').trim()});
  }
  normalizados.sort((a,b)=>a.productoId.localeCompare(b.productoId)||a.nota.localeCompare(b.nota));
  const huella=createHash('sha256').update(JSON.stringify(normalizados)).digest('hex');
  try{
    const mesa=await Mesa.findOne({qrId,activo:{$ne:false}}).lean();
    if(!mesa)return res.status(404).json({message:'Mesa no disponible'});
    if(mesa.estado!=='Ocupada'||!mesa.ordenActiva)return res.status(409).json({message:'Solicita al mozo abrir tu mesa'});
    const filtro={orden:mesa.ordenActiva,clave};
    const repetir=s=>s.huella===huella?res.status(200).json(resumen(s)):res.status(409).json({message:'Clave de envío ya utilizada'});
    const previa=await Solicitud.findOne(filtro);
    if(previa)return repetir(previa);
    if(!await Orden.exists({_id:mesa.ordenActiva,estado:{$in:estados}}))return res.status(409).json({message:'La atención no admite pedidos'});
    const productos=await Producto.find({_id:{$in:[...vistos]},activo:true,disponible:true}).lean();
    const mapa=new Map(productos.map(p=>[String(p._id),p]));
    const consumo=new Map(), detalle=[];
    let total=0;
    for(const i of normalizados){
      const p=mapa.get(i.productoId);
      if(!p)return res.status(409).json({message:'Producto no disponible'});
      if(p.precio!==i.precioUnitario)return res.status(409).json({message:'Precio actualizado: '+p.nombre});
      const modo=p.modoStock||'Unidades';
      if(['Unidades','Mixto'].includes(modo)&&(p.stockPorciones??0)<cantidades.get(i.productoId))return res.status(409).json({message:'Stock insuficiente: '+p.nombre});
      if(['Receta','Mixto'].includes(modo)){
        const r=await Receta.findOne({producto:p._id}).lean();
        if(!r?.ingredientes?.length)return res.status(409).json({message:'Receta no disponible'});
        for(const d of r.ingredientes){
          const id=String(d.ingrediente);
          consumo.set(id,(consumo.get(id)||0)+d.cantidad*i.cantidad);
        }
      }
      detalle.push({...i,nombre:p.nombre});
      total+=p.precio*i.cantidad;
    }
    for(const [id,cantidad] of consumo){
      if(!Number.isSafeInteger(cantidad)||cantidad<=0||!await Ingrediente.exists({_id:id,activo:true,stockActual:{$gte:cantidad}}))return res.status(409).json({message:'Ingredientes insuficientes'});
    }
    if(!Number.isFinite(total)||total>Number.MAX_SAFE_INTEGER/100)return res.status(400).json({message:'Total inválido'});
    if(!await Mesa.exists({_id:mesa._id,activo:{$ne:false},estado:'Ocupada',ordenActiva:mesa.ordenActiva})||!await Orden.exists({_id:mesa.ordenActiva,estado:{$in:estados}}))return res.status(409).json({message:'La atención cambió'});
    try{
      const s=await Solicitud.create({...filtro,mesa:mesa._id,huella,items:detalle,total:Math.round(total*100)/100});
      return res.status(201).json(resumen(s));
    }catch(e){
      if(e.code===11000){const s=await Solicitud.findOne(filtro);if(s)return repetir(s);}
      throw e;
    }
  }catch(e){return res.status(500).json({message:'No se pudo registrar la solicitud'});}
}
async function listar(req,res){
  try{
    const mesas=await Mesa.find({activo:{$ne:false},estado:'Ocupada',ordenActiva:{$ne:null}}).select('ordenActiva').lean();
    const ordenes=await Orden.find({_id:{$in:mesas.map(m=>m.ordenActiva)},estado:{$in:estados}}).select('_id').lean();
    const solicitudes=await Solicitud.find({orden:{$in:ordenes.map(o=>o._id)},estado:'PENDIENTE',estadoPago:'VERIFICADO'}).select('-clave -huella').populate('mesa','codigo piso').sort({createdAt:1}).lean();
    res.json(solicitudes);
  }catch(e){res.status(500).json({message:'No se pudieron consultar las solicitudes'});}
}
module.exports={crear,listar};
