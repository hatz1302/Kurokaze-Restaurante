const { createHash } = require('node:crypto');
const Mesa = require('../models/Mesa');
const Producto = require('../models/Producto');
const Intento = require('../models/IntentoPagoQR');
const resumen = p => ({id:p.id,estado:p.estado,totalCentimos:p.totalCentimos,venceEn:p.venceEn,esPrueba:p.esPrueba});
async function iniciar(req,res){
  res.set('Cache-Control','no-store');
  if(process.env.NODE_ENV!=='development'||process.env.PAGOS_SIMULADOS!=='true')return res.status(503).json({message:'Checkout de prueba deshabilitado'});
  const {qrId}=req.params;
  const {clave,items}=req.body||{};
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(qrId))return res.status(404).json({message:'QR inválido'});
  if(typeof clave!=='string'||!/^[a-zA-Z0-9_-]{32,80}$/.test(clave)||!Array.isArray(items)||!items.length||items.length>200)return res.status(400).json({message:'Solicitud inválida'});
  const lineas=[], cantidades=new Map(), vistas=new Set();
  for(const i of items){
    if(!i||typeof i.productoId!=='string'||!/^[a-f0-9]{24}$/i.test(i.productoId)||!Number.isSafeInteger(i.cantidad)||i.cantidad<1||i.cantidad>99||!Number.isFinite(i.precioUnitario)||i.precioUnitario<0||(i.nota!==undefined&&(typeof i.nota!=='string'||i.nota.length>300)))return res.status(400).json({message:'Línea inválida'});
    const productoId=i.productoId.toLowerCase(),nota=(i.nota||'').trim(),k=JSON.stringify([productoId,nota]);
    const cantidad=(cantidades.get(productoId)||0)+i.cantidad;
    if(vistas.has(k)||cantidad>99)return res.status(400).json({message:'Línea duplicada o cantidad excesiva'});
    vistas.add(k);cantidades.set(productoId,cantidad);
    lineas.push({productoId,nota,cantidad:i.cantidad,precioCentimos:Math.round(i.precioUnitario*100)});
  }
  lineas.sort((a,b)=>a.productoId.localeCompare(b.productoId)||a.nota.localeCompare(b.nota));
  const huella=createHash('sha256').update(JSON.stringify(lineas)).digest('hex');
  try{
    const mesa=await Mesa.findOne({qrId,activo:{$ne:false}}).lean();
    if(!mesa)return res.status(404).json({message:'Mesa no disponible'});
    const filtro={mesa:mesa._id,clave};
    const repetir=p=>p.huella===huella?res.status(200).json(resumen(p)):res.status(409).json({message:'Clave reutilizada'});
    const previo=await Intento.findOne(filtro).select('+huella');
    if(previo)return repetir(previo);
    const productos=await Producto.find({_id:{$in:[...cantidades.keys()]},activo:true,disponible:true}).lean();
    const mapa=new Map(productos.map(p=>[String(p._id),p]));
    let totalCentimos=0;
    for(const l of lineas){
      const p=mapa.get(l.productoId);
      if(!p||Math.round(p.precio*100)!==l.precioCentimos)return res.status(409).json({message:'Producto o precio actualizado'});
      if(['Unidades','Mixto'].includes(p.modoStock||'Unidades')&&p.stockPorciones<cantidades.get(l.productoId))return res.status(409).json({message:'Stock insuficiente'});
      l.nombre=p.nombre;
      totalCentimos+=l.precioCentimos*l.cantidad;
    }
    if(!Number.isSafeInteger(totalCentimos)||totalCentimos<=0)return res.status(400).json({message:'Total inválido'});
    try{
      const p=await Intento.create({...filtro,huella,ordenObservada:mesa.ordenActiva||null,items:lineas,totalCentimos,venceEn:new Date(Date.now()+10*60*1000)});
      return res.status(201).json(resumen(p));
    }catch(e){
      if(e.code===11000){const p=await Intento.findOne(filtro).select('+huella');if(p)return repetir(p);}
      throw e;
    }
  }catch{return res.status(500).json({message:'No se pudo iniciar el checkout'});}
}
// Los resultados fallidos no crean órdenes ni modifican inventario.
async function finalizarFallido(req,res){
  res.set('Cache-Control','no-store');
  if(process.env.NODE_ENV!=='development'||process.env.PAGOS_SIMULADOS!=='true')return res.status(503).json({message:'Checkout de prueba deshabilitado'});
  const {qrId}=req.params;
  const {clave,resultado}=req.body||{};
  if(typeof clave!=='string'||!/^[a-zA-Z0-9_-]{32,80}$/.test(clave)||!['RECHAZADO','VENCIDO'].includes(resultado))return res.status(400).json({message:'Datos inválidos'});
  try{
    const mesa=await Mesa.findOne({qrId,activo:{$ne:false}}).select('_id');
    if(!mesa)return res.status(404).json({message:'Mesa no disponible'});
    const filtro={mesa:mesa._id,clave};
    const p=await Intento.findOne(filtro);
    if(!p)return res.status(404).json({message:'Intento no encontrado'});
    if(p.estado!=='PENDIENTE')return res.json(resumen(p));
    const estado=p.venceEn<=new Date()?'VENCIDO':resultado;
    const pago=require('../services/pagoSimuladoService').simularPago({montoCentimos:p.totalCentimos,resultado:estado});
    const actualizado=await Intento.findOneAndUpdate({...filtro,estado:'PENDIENTE'},{$set:{estado,referenciaPago:pago.referencia}},{returnDocument:'after'});
    return res.json(resumen(actualizado||await Intento.findOne(filtro)));
  }catch{return res.status(500).json({message:'No se pudo finalizar el intento'});}
}
module.exports={iniciar,finalizarFallido};
