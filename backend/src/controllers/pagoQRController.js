const { createHash } = require('node:crypto');
const Mesa = require('../models/Mesa');
const Producto = require('../models/Producto');
const Intento = require('../models/IntentoPagoQR');
function validarComprobante(v){
  if(v===undefined)return undefined;
  if(!v||!['SIMPLE','DNI','FACTURA'].includes(v.tipo))throw Error('Tipo de comprobante inválido');
  const dato=(k,max)=>{const x=v[k]??'';if(typeof x!=='string'||x.length>max)throw Error('Datos del comprobante inválidos');return x.trim();};
  const tipo=v.tipo, documento=tipo==='SIMPLE'?'':dato('documento',11), nombre=tipo==='SIMPLE'?'':dato('nombre',200), direccion=tipo==='FACTURA'?dato('direccion',250):'',correo=dato('correo',254),celular=dato('celular',9);
  if(tipo==='DNI'&&(!/^\d{8}$/.test(documento)||!nombre))throw Error('Ingresa DNI y nombre completo');
  if(tipo==='FACTURA'&&(!/^\d{11}$/.test(documento)||!nombre||!direccion))throw Error('Ingresa RUC, razón social y dirección fiscal');
  if(correo&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo))throw Error('Correo inválido');
  if(celular&&!/^9\d{8}$/.test(celular))throw Error('Celular inválido');
  return {tipo,documento,nombre,direccion,correo,celular};
}
const METODOS = ['Yape', 'Plin', 'Tarjeta', 'Efectivo'];
const resumen = p => ({metodo:p.metodo||null,id:p.id,estado:p.estado,totalCentimos:p.totalCentimos,venceEn:p.venceEn,servidorAhora:new Date().toISOString(),esPrueba:p.esPrueba,ordenId:p.ordenConfirmada});
async function iniciar(req,res){
  res.set('Cache-Control','no-store');
  if(process.env.NODE_ENV!=='development'||process.env.PAGOS_SIMULADOS!=='true')return res.status(503).json({message:'Checkout de prueba deshabilitado'});
  const {qrId}=req.params;
  const {clave,items,metodo}=req.body||{};
  let comprobante;
  try{comprobante=validarComprobante(req.body?.comprobante);}catch(e){return res.status(400).json({message:e.message});}
  if(metodo!==undefined&&!METODOS.includes(metodo))return res.status(400).json({message:'Método de pago inválido'});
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
    const repetir=async p=>{
      if(p.huella!==huella||(p.metodo||null)!==(metodo||null))return res.status(409).json({message:'Clave reutilizada'});
      if(p.estado==='PENDIENTE'&&p.venceEn<=new Date())p=await Intento.findOneAndUpdate({_id:p._id,estado:'PENDIENTE',venceEn:{$lte:new Date()}},{$set:{estado:'VENCIDO'}},{returnDocument:'after'})||await Intento.findById(p._id);
      return res.status(200).json(resumen(p));
    };
    const previo=await Intento.findOne(filtro).select('+huella');
    if(previo)return await repetir(previo);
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
      const p=await Intento.create({...filtro,huella,metodo,comprobante:comprobante||{tipo:'SIMPLE'},ordenObservada:mesa.ordenActiva||null,items:lineas,totalCentimos,venceEn:new Date(Date.now()+(metodo==='Efectivo'?10:5)*60*1000)});
      return res.status(201).json(resumen(p));
    }catch(e){
      if(e.code===11000){const p=await Intento.findOne(filtro).select('+huella');if(p)return await repetir(p);}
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
    if(resultado==='VENCIDO'&&p.venceEn>new Date())return res.status(409).json({message:'El intento todavía está vigente'});
    const estado=p.venceEn<=new Date()?'VENCIDO':resultado;
    const pago=require('../services/pagoSimuladoService').simularPago({montoCentimos:p.totalCentimos,resultado:estado});
    const actualizado=await Intento.findOneAndUpdate({...filtro,estado:'PENDIENTE'},{$set:{estado,referenciaPago:pago.referencia}},{returnDocument:'after'});
    return res.json(resumen(actualizado||await Intento.findOne(filtro)));
  }catch{return res.status(500).json({message:'No se pudo finalizar el intento'});}
}
async function confirmar(req,res){
  return confirmarIntento(req,res,false);
}
async function confirmarEfectivo(req,res){
  if(!['Cajero','Admin'].includes(req.usuario?.rol))return res.status(403).json({message:'Acceso denegado'});
  if(!/^[a-f0-9]{24}$/i.test(req.params.id)||req.body?.recibido!==true)return res.status(400).json({message:'Confirma la recepción del efectivo de prueba'});
  return confirmarIntento(req,res,true);
}
async function listarEfectivo(req,res){
  res.set('Cache-Control','no-store');
  if(process.env.NODE_ENV!=='development'||process.env.PAGOS_SIMULADOS!=='true')return res.status(503).json({message:'Checkout de prueba deshabilitado'});
  try{
    const pagos=await Intento.find({metodo:'Efectivo',estado:'PENDIENTE',venceEn:{$gt:new Date()}}).select('mesa items totalCentimos venceEn createdAt').populate('mesa','codigo activo').sort({createdAt:1}).limit(100).lean();
    return res.json(pagos.filter(p=>p.mesa&&p.mesa.activo!==false).map(p=>({id:String(p._id),mesa:p.mesa.codigo,items:p.items.map(i=>({nombre:i.nombre,cantidad:i.cantidad,nota:i.nota})),totalCentimos:p.totalCentimos,venceEn:p.venceEn,fecha:p.createdAt})));
  }catch{return res.status(500).json({message:'No se pudieron consultar los pagos en efectivo'});}
}
async function confirmarIntento(req,res,efectivo){
  res.set('Cache-Control','no-store');
  if(process.env.NODE_ENV!=='development'||process.env.PAGOS_SIMULADOS!=='true')return res.status(503).json({message:'Checkout de prueba deshabilitado'});
  const {qrId}=req.params;
  const {clave}=req.body||{};
  if(!efectivo&&(typeof clave!=='string'||!/^[a-zA-Z0-9_-]{32,80}$/.test(clave)))return res.status(400).json({message:'Clave inválida'});
  const mongoose=require('mongoose');
  const Orden=require('../models/Orden');
  const {descontarStock}=require('../services/stockService');
  const fallo=(message,status=409)=>Object.assign(new Error(message),{status});
  let session;
  try{
    session=await mongoose.startSession();
    const r=await session.withTransaction(async()=>{
      const solicitud=efectivo?await Intento.findOne({_id:req.params.id,metodo:'Efectivo'}).session(session):null;
      if(efectivo&&!solicitud)throw fallo('Solicitud no encontrada',404);
      const mesa=await Mesa.findOne(efectivo?{_id:solicitud.mesa,activo:{$ne:false}}:{qrId,activo:{$ne:false}}).session(session);
      if(!mesa)throw fallo('Mesa no disponible',404);
      const p=efectivo?solicitud:await Intento.findOne({mesa:mesa._id,clave}).session(session);
      if(!p)throw fallo('Intento no encontrado',404);
      if(p.estado!=='PENDIENTE')return {p};
      if(p.venceEn<=new Date()){p.estado='VENCIDO';await p.save({session});return {p};}
      if(p.metodo==='Efectivo'&&!efectivo)throw fallo('El pago en efectivo requiere confirmación del personal autorizado',403);
      const ancla=mesa.ordenActiva;
      if(String(ancla||'')!==String(p.ordenObservada||''))throw fallo('La atención cambió; inicia un nuevo pago');
      if(ancla){
        const principal=await Orden.findById(ancla).session(session);
        if(mesa.estado!=='Ocupada'||!principal||principal.cerradoEn||!['CREADO','EN_COCINA','LISTO','POR_COBRAR','PAGADO'].includes(principal.estado))throw fallo('La atención no admite pedidos QR adicionales');
      }else if(mesa.estado!=='Libre')throw fallo('Mesa no disponible');
      const items=p.items.map(i=>({productoId:i.productoId,nombre:i.nombre,cantidad:i.cantidad,precioUnitario:i.precioCentimos/100,nota:i.nota}));
      for(const i of items){
        const prod=await Producto.findById(i.productoId).session(session);
        if(!prod?.activo||!prod.disponible||Math.round(prod.precio*100)!==Math.round(i.precioUnitario*100))throw fallo('Producto o precio actualizado');
        if(!['SinControl','Unidades','Receta','Mixto'].includes(prod.modoStock))throw fallo('Modo de stock no compatible');
      }
      const orden=new Orden({codigo:'QR-'+p.id,mesaCodigo:mesa.codigo,origen:'QR',items,total:p.totalCentimos/100,estado:'EN_COCINA'});
      orden.atencionQR=ancla||orden._id;
      // Actor técnico explícito, configurado por administración; nunca elegido por el cliente.
      const responsable=efectivo?req.usuario.id:process.env.QR_RESPONSABLE_ID;
      if(!/^[a-f0-9]{24}$/i.test(responsable||''))throw fallo('Falta configurar responsable técnico QR',503);
      const usuario=await require('../models/Usuario').findById(responsable).session(session);
      if(!usuario||usuario.activo===false||!(efectivo?['Cajero','Admin']:['Admin']).includes(usuario.rol))throw fallo('Responsable técnico QR inválido',503);
      const registro=await descontarStock({items,ordenId:orden._id,responsable,claveOperacion:orden.id,session});
      const pago=require('../services/pagoSimuladoService').simularPago({montoCentimos:p.totalCentimos});
      orden.stockConfirmado={...registro,confirmadoEn:new Date()};
      orden.pagoDigital={metodo:p.metodo,referencia:pago.referencia,montoCentimos:p.totalCentimos,esPrueba:true,verificadoEn:new Date()};
      await orden.save({session});
      const m=await Mesa.findOneAndUpdate({_id:mesa._id,estado:mesa.estado,ordenActiva:ancla||null,activo:{$ne:false}},{$set:{estado:'Ocupada',ordenActiva:ancla||orden._id},$inc:{__v:1}},{session,returnDocument:'after'});
      if(!m)throw fallo('Mesa modificada');
      if(p.venceEn<=new Date())throw fallo('El plazo de pago terminó; consulta el estado del intento');
      p.estado='CONFIRMADO';p.referenciaPago=pago.referencia;p.ordenConfirmada=orden._id;
      await p.save({session});
      return {p,ordenId:orden._id,mesa:m};
    });
    if(r.ordenId){
      const orden=await Orden.findById(r.ordenId);
      const io=req.app.get('io');
      io?.emit('mesa:actualizada',r.mesa);
      io?.emit('orden:cocina',orden);
      io?.emit('orden:actualizada',orden);
      io?.emit('stock:actualizado');
    }
    return res.json({...resumen(r.p),ordenId:r.p.ordenConfirmada});
  }catch(e){return res.status(e.status||500).json({message:e.status?e.message:'No se pudo verificar el pago; reintenta con la misma clave'});}
  finally{if(session)await session.endSession();}
}
async function entregar(req,res){
  const Orden=require('../models/Orden');
  if(!/^[a-f0-9]{24}$/i.test(req.params.id))return res.status(400).json({message:'ID inválido'});
  try{
    const filtro={_id:req.params.id,origen:'QR',estado:'LISTO','pagoDigital.verificadoEn':{$ne:null}};
    const orden=await Orden.findOneAndUpdate({...filtro,entregadoEn:null},{$set:{entregadoEn:new Date(),entregadoPor:req.usuario.id}},{returnDocument:'after'});
    const existente=orden||await Orden.findOne(filtro);
    if(!existente?.entregadoEn)return res.status(409).json({message:'Pedido no listo para entregar'});
    if(orden)req.app.get('io')?.emit('orden:actualizada',orden);
    res.json(existente);
  }catch{return res.status(500).json({message:'No se pudo confirmar entrega'});}
}
async function cerrar(req,res){
  const mongoose=require('mongoose'),Orden=require('../models/Orden');
  if(!/^[a-f0-9]{24}$/i.test(req.params.id)||req.body?.mesaDesocupada!==true)return res.status(400).json({message:'Confirma que los clientes se retiraron'});
  let session;
  try{
    session=await mongoose.startSession();
    const r=await session.withTransaction(async()=>{
      const orden=await Orden.findOne({_id:req.params.id,origen:'QR'}).session(session);
      const fallo=()=>Object.assign(Error('Pedido no entregado o mesa modificada'),{status:409});
      if(!orden)throw fallo();
      if(orden.cerradoEn)return {orden};
      if(orden.estado!=='LISTO'||!orden.entregadoEn||!orden.pagoDigital?.verificadoEn)throw fallo();
      const ancla=orden.atencionQR||orden._id;
      const principal=await Orden.findById(ancla).session(session);
      if(!principal || (principal.origen!=='QR' && !['PAGADO','CANCELADO'].includes(principal.estado)))throw Object.assign(Error('Existe una cuenta tradicional pendiente'),{status:409});
      const saldoPendiente=await Orden.exists({atencionQR:ancla,origen:'TRADICIONAL',estado:{$nin:['PAGADO','CANCELADO']}}).session(session);
      if(saldoPendiente)throw Object.assign(Error('Existe una cuenta tradicional pendiente'),{status:409});
      const grupo={origen:'QR',$or:[{atencionQR:ancla},{_id:ancla}]};
      const pendientes=await Orden.countDocuments({origen:'QR',$and:[{$or:grupo.$or},{$or:[{estado:{$ne:'LISTO'}},{entregadoEn:null},{'pagoDigital.verificadoEn':null}]}]}).session(session);
      if(pendientes)throw fallo();
      const mesa=await Mesa.findOneAndUpdate({codigo:orden.mesaCodigo,ordenActiva:ancla,estado:'Ocupada'},{$set:{estado:'Libre',ordenActiva:null}},{session,returnDocument:'after'});
      if(!mesa)throw fallo();
      await Orden.updateMany(grupo,{$set:{cerradoEn:new Date(),estado:'PAGADO'}},{session});
      orden.cerradoEn=new Date();orden.estado='PAGADO';
      return {orden,mesa};
    });
    if(r.mesa){req.app.get('io')?.emit('mesa:actualizada',r.mesa);for(const o of await Orden.find({origen:'QR',$or:[{atencionQR:r.orden.atencionQR||r.orden._id},{_id:r.orden.atencionQR||r.orden._id}]}))req.app.get('io')?.emit('orden:actualizada',o);}
    res.json(r);
  }catch(e){res.status(e.status||500).json({message:e.status?e.message:'No se pudo cerrar la atención'});}
  finally{if(session)await session.endSession();}
}
async function seguimiento(req,res){
  res.set('Cache-Control','no-store');
  const {qrId}=req.params;
  const {claves}=req.body||{};
  if(!Array.isArray(claves)||claves.length<1||claves.length>30||claves.some(k=>typeof k!=='string'||!/^[a-zA-Z0-9_-]{32,80}$/.test(k)))return res.status(400).json({message:'Claves inválidas'});
  try{
    const mesa=await Mesa.findOne({qrId}).select('_id').lean();
    if(!mesa)return res.status(404).json({message:'Mesa no encontrada'});
    const pagos=await Intento.find({mesa:mesa._id,clave:{$in:claves},estado:'CONFIRMADO'}).select('+clave +comprobante ordenConfirmada totalCentimos createdAt metodo').lean();
    const Orden=require('../models/Orden');
    const ordenes=await Orden.find({_id:{$in:pagos.map(p=>p.ordenConfirmada)},origen:'QR'}).select('codigo estado items entregadoEn cerradoEn listaEn mesaCodigo pagoDigital.verificadoEn').lean();
    const mapa=new Map(ordenes.map(o=>[String(o._id),o]));
    return res.json({pedidos:pagos.flatMap(p=>{
      const o=mapa.get(String(p.ordenConfirmada));
      if(!o)return [];
      return [{id:String(o._id),codigo:o.codigo,estado:o.entregadoEn?'ENTREGADO':o.estado==='LISTO'?'LISTO':o.estado==='EN_COCINA'?'EN_PREPARACION':'CONFIRMADO',items:o.items.map(i=>({nombre:i.nombre,cantidad:i.cantidad,nota:i.nota})),totalCentimos:p.totalCentimos,metodo:p.metodo||null,fecha:o.pagoDigital?.verificadoEn||p.createdAt,cerrado:!!o.cerradoEn,comprobante:{tipo:p.comprobante?.tipo||'SIMPLE',documento:p.comprobante?.documento||'',nombre:p.comprobante?.nombre||'',direccion:p.comprobante?.direccion||'',numero:(p.comprobante?.tipo==='FACTURA'?'F-':'B-')+String(p._id),mesa:o.mesaCodigo,items:o.items.map(i=>({nombre:i.nombre,cantidad:i.cantidad,precioUnitario:i.precioUnitario}))}}];
    })});
  }catch{return res.status(500).json({message:'No se pudo consultar el seguimiento'});}
}
async function comprobanteCaja(req,res){
  res.set('Cache-Control','no-store');
  if(!['Cajero','Admin'].includes(req.usuario?.rol))return res.status(403).json({message:'Acceso denegado'});
  if(!/^[a-f0-9]{24}$/i.test(req.params.id))return res.status(400).json({message:'ID inválido'});
  try{
    const p=await Intento.findOne({ordenConfirmada:req.params.id,estado:'CONFIRMADO'}).select('+comprobante').lean();
    const o=await require('../models/Orden').findOne({_id:req.params.id,origen:'QR'}).lean();
    if(!p||!o)return res.status(404).json({message:'Comprobante no encontrado'});
    return res.json({tipo:p.comprobante?.tipo||'SIMPLE',documento:p.comprobante?.documento||'',nombre:p.comprobante?.nombre||'',direccion:p.comprobante?.direccion||'',numero:(p.comprobante?.tipo==='FACTURA'?'F-':'B-')+String(p._id),mesa:o.mesaCodigo,items:o.items.map(i=>({nombre:i.nombre,cantidad:i.cantidad,precioUnitario:i.precioUnitario})),totalCentimos:p.totalCentimos,metodo:p.metodo,fecha:o.pagoDigital?.verificadoEn||p.createdAt});
  }catch{return res.status(500).json({message:'No se pudo consultar el comprobante'});}
}
module.exports={comprobanteCaja,iniciar,finalizarFallido,confirmar,confirmarEfectivo,listarEfectivo,entregar,cerrar,seguimiento};
