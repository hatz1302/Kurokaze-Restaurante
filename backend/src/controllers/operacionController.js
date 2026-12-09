const mongoose = require('mongoose');
const { descontarStock, liberarStock } = require('../services/stockService');
const Mesa = require('../models/Mesa');
const Producto = require('../models/Producto');
const Orden = require('../models/Orden');

const generarCodigoOrden = () => {
  const random = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `KRK-${random}`;
};

const generarComprobante = (metodo) => {
  const prefijo =
    metodo === 'Yape' ? 'YAPE' :
    metodo === 'Plin' ? 'PLIN' :
    metodo === 'Tarjeta' ? 'VISA' : 'BOL';
  const codigo = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefijo}-${codigo}`;
};

// --- MESAS ---
const listarMesas = async (req, res) => {
  try {
    const filtro = { activo: { $ne: false } };
    if (req.query.piso) {
      filtro.piso = Number(req.query.piso);
    }

    const mesas = await Mesa.find(filtro)
      .populate('ordenActiva')
      .sort({ piso: 1, codigo: 1 });

    res.json(mesas);
  } catch (error) {
    res.status(500).json({ message: 'Error al obtener mesas', error: error.message });
  }
};

// --- PRODUCTOS ---
const listarProductos = async (req, res) => {
  try {
    const productos = await Producto.find({ activo: true }).sort({ categoria: 1, nombre: 1 });
    res.json(productos);
  } catch (error) {
    res.status(500).json({ message: 'Error al obtener productos', error: error.message });
  }
};

const alternarDisponibilidadProducto = async (req, res) => {
  try {
    const producto = await Producto.findById(req.params.id);
    if (!producto) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }

    if (typeof req.body?.disponible === 'boolean') {
      producto.disponible = req.body.disponible;
    } else {
      producto.disponible = !producto.disponible;
    }
    await producto.save();

    const io = req.app.get('io');
    if (io) {
      io.emit('producto:actualizado', producto);
    }

    res.json(producto);
  } catch (error) {
    res.status(500).json({ message: 'Error al actualizar disponibilidad', error: error.message });
  }
};

// --- ÓRDENES ---
const listarOrdenes = async (req, res) => {
  try {
    const filtro = {};
    if (req.query.estado) {
      filtro.estado = req.query.estado;
    }

    const consulta = Orden.find(filtro);
    if(['Cajero','Admin'].includes(req.usuario?.rol))consulta.select('+pago.clienteDni +pago.clienteNombre +pago.clienteRuc +pago.clienteDireccion');
    const ordenes = await consulta
      .populate('mozoId', 'nombre rol')
      .sort({ createdAt: -1 });

    res.json(ordenes);
  } catch (error) {
    res.status(500).json({ message: 'Error al listar órdenes', error: error.message });
  }
};

const abrirOrden = async (req, res) => {
  try {
    const { mesaCodigo, comensales } = req.body || {};
    if (!mesaCodigo) {
      return res.status(400).json({ message: 'El código de mesa es obligatorio' });
    }

    const mesa = await Mesa.findOne({ codigo: mesaCodigo });
    if (!mesa) {
      return res.status(404).json({ message: 'Mesa no encontrada' });
    }

    if (mesa.activo === false) return res.status(409).json({ message: 'Mesa inactiva' });

    if (mesa.ordenActiva && req.body?.agregarTradicional === true) {
      const session=await mongoose.startSession();
      try {
        const resultado=await session.withTransaction(async()=>{
          const actual=await Mesa.findOne({_id:mesa._id,estado:'Ocupada',activo:{$ne:false},ordenActiva:mesa.ordenActiva}).session(session);
          const principal=actual&&await Orden.findById(actual.ordenActiva).session(session);
          if(!principal||principal.origen!=='QR'||principal.cerradoEn)throw Object.assign(Error('Atención QR no disponible'),{status:409});
          const existente=await Orden.findOne({atencionQR:principal._id,origen:'TRADICIONAL',estado:{$nin:['PAGADO','CANCELADO']}}).session(session);
          if(existente)return {orden:existente,mesa:actual};
          await Mesa.updateOne({_id:actual._id,ordenActiva:principal._id},{$inc:{__v:1}},{session});
          const [orden]=await Orden.create([{codigo:generarCodigoOrden(),mesaCodigo:actual.codigo,atencionQR:principal._id,origen:'TRADICIONAL',mozoId:req.usuario.id,items:[],estado:'CREADO',total:0}],{session});
          return {orden,mesa:actual};
        });
        req.app.get('io')?.emit('orden:actualizada',resultado.orden);
        return res.json(resultado);
      }catch(e){return res.status(e.status||500).json({message:e.status?e.message:'No se pudo agregar consumo tradicional'});}
      finally{await session.endSession();}
    }

    if (mesa.ordenActiva) {
      const ordenExistente = await Orden.findById(mesa.ordenActiva);
      if (ordenExistente && !['PAGADO', 'CANCELADO'].includes(ordenExistente.estado)) {
        return res.status(200).json({ orden: ordenExistente, mesa });
      }
    }

    if (!Number.isInteger(comensales) || comensales < 1 || comensales > mesa.capacidad) {
      return res.status(400).json({ message: `Indica entre 1 y ${mesa.capacidad} comensales` });
    }

    const nuevaOrden = await Orden.create({
      codigo: generarCodigoOrden(),
      mesaCodigo: mesa.codigo,
      comensales,
      mozoId: req.usuario?.id || null,
      items: [],
      estado: 'CREADO',
      total: 0
    });

    const reservada = await Mesa.findOneAndUpdate({ _id: mesa._id, activo: { $ne: false }, estado: mesa.estado, ordenActiva: mesa.ordenActiva, capacidad: mesa.capacidad, piso: mesa.piso }, { estado: 'Ocupada', ordenActiva: nuevaOrden._id }, { returnDocument: 'after' });
    if (!reservada) {
      await Orden.deleteOne({ _id: nuevaOrden._id });
      return res.status(409).json({ message: 'La mesa cambió de estado. Actualiza e intenta nuevamente.' });
    }

    const io = req.app.get('io');
    if (io) io.emit('mesa:actualizada', reservada);

    res.status(201).json({ orden: nuevaOrden, mesa: reservada });
  } catch (error) {
    res.status(500).json({ message: 'Error al abrir orden', error: error.message });
  }
};

const actualizarItemsOrden = async (req,res) => {
  try {
    const {items}=req.body||{};
    if(!mongoose.isValidObjectId(req.params.id)||!Array.isArray(items)||items.length>200)return res.status(400).json({message:'Pedido inválido'});
    const orden=await Orden.findById(req.params.id);
    if(!orden)return res.status(404).json({message:'Orden no encontrada'});
    if(orden.estado!=='CREADO')return res.status(409).json({message:'La orden ya fue enviada; no se puede editar'});
    const construidos=[], vistos=new Set();let total=0;
    for(const item of items){
      if(!item||!mongoose.isValidObjectId(item.productoId)||!Number.isSafeInteger(item.cantidad)||item.cantidad<1)return res.status(400).json({message:'Producto o cantidad inválidos'});
      const id=String(item.productoId).toLowerCase();
      if(vistos.has(id))return res.status(400).json({message:'Producto duplicado'});
      vistos.add(id);
      const prod=await Producto.findById(id);
      if(!prod?.activo||!prod.disponible)return res.status(409).json({message:'Producto no disponible: '+(prod?.nombre||id)});
      total+=prod.precio*item.cantidad;
      construidos.push({productoId:prod._id,nombre:prod.nombre,cantidad:item.cantidad,precioUnitario:prod.precio});
    }
    if(!Number.isFinite(total)||total>Number.MAX_SAFE_INTEGER/100)return res.status(400).json({message:'Total inválido'});
    const actualizada=await Orden.findOneAndUpdate({_id:orden._id,estado:'CREADO',updatedAt:orden.updatedAt},{$set:{items:construidos,total:Math.round(total*100)/100}},{returnDocument:'after',runValidators:true});
    if(!actualizada)return res.status(409).json({message:'La orden cambió. Actualiza e intenta nuevamente'});
    req.app.get('io')?.emit('orden:actualizada',actualizada);
    res.json(actualizada);
  }catch(error){res.status(500).json({message:'Error al actualizar ítems'});}
};

const enviarACocina = async (req,res) => {
  if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'ID inválido'});
  const session=await mongoose.startSession();
  try{
    const resultado=await session.withTransaction(async()=>{
      const orden=await Orden.findById(req.params.id).select('+stockConfirmado').session(session);
      if(!orden)throw Object.assign(Error('Orden no encontrada'),{status:404});
      if(orden.stockConfirmado && ['EN_COCINA','LISTO','POR_COBRAR','PAGADO'].includes(orden.estado))return {id:orden._id,nueva:false};
      if(orden.estado!=='CREADO')throw Object.assign(Error('La orden no está pendiente de envío'),{status:409});
      if(!orden.items.length)throw Object.assign(Error('No puedes enviar una orden vacía'),{status:400});
      const registro=await descontarStock({items:orden.items,ordenId:orden._id,responsable:req.usuario.id,claveOperacion:String(orden._id),session});
      orden.stockConfirmado={...registro,confirmadoEn:new Date()};
      orden.estado='EN_COCINA';
      await orden.save({session});
      return {id:orden._id,nueva:true};
    });
    const orden=await Orden.findById(resultado.id);
    if(resultado.nueva){
      const io=req.app.get('io');
      io?.emit('orden:cocina',orden);
      io?.emit('orden:actualizada',orden);
      io?.emit('stock:actualizado');
    }
    res.json(orden);
  }catch(error){res.status(error.status||500).json({message:error.status?error.message:'Error al confirmar pedido; no se pudo verificar la operación. Actualiza antes de reintentar'});}
  finally{await session.endSession();}
};

const marcarOrdenLista = async (req, res) => {
  try {
    const orden = await Orden.findById(req.params.id);
    if (!orden) {
      return res.status(404).json({ message: 'Orden no encontrada' });
    }

    if (orden.estado !== 'EN_COCINA') return res.status(409).json({ message: 'La orden no está en cocina' });
    const cambio = await Orden.updateOne({_id:orden._id,estado:'EN_COCINA'},{$set:{estado:'LISTO',listaEn:new Date()}});
    if (!cambio.modifiedCount) return res.status(409).json({message:'La orden cambió de estado'});
    orden.estado = 'LISTO';
    orden.listaEn = new Date();

    const io = req.app.get('io');
    if (io) {
      io.emit('orden:lista', {
        ordenId: orden._id,
        codigo: orden.codigo,
        mesaCodigo: orden.mesaCodigo,
        items: orden.items,
        listaEn: orden.listaEn
      });
      io.emit('orden:actualizada', orden);
    }

    res.json(orden);
  } catch (error) {
    res.status(500).json({ message: 'Error al marcar orden como lista', error: error.message });
  }
};

const pedirCuentaOrden = async (req, res) => {
  try {
    const orden = await Orden.findById(req.params.id);
    if (!orden) {
      return res.status(404).json({ message: 'Orden no encontrada' });
    }

    if (orden.origen === 'QR') return res.status(409).json({message:'El pedido digital no admite cobro tradicional'});
    if (!orden.items || orden.items.length === 0) {
      return res.status(400).json({ message: 'No se puede pedir cuenta de una orden vacía' });
    }

    if (!['EN_COCINA','LISTO'].includes(orden.estado)) return res.status(409).json({message:'Primero envía la orden a cocina'});
    const cambio = await Orden.updateOne({_id:orden._id,estado:orden.estado},{$set:{estado:'POR_COBRAR'}});
    if (!cambio.modifiedCount) return res.status(409).json({message:'La orden cambió de estado'});
    orden.estado = 'POR_COBRAR';

    const io = req.app.get('io');
    if (io) {
      io.emit('orden:actualizada', orden);
      io.emit('orden:por_cobrar', orden);
    }

    res.json(orden);
  } catch (error) {
    res.status(500).json({ message: 'Error al solicitar cuenta', error: error.message });
  }
};

const procesarPago = async (req, res) => {
  try {
    const { metodo, liberarMesa = true, cliente } = req.body;
    const metodosValidos = ['Efectivo', 'Tarjeta', 'Yape', 'Plin'];

    if (!metodosValidos.includes(metodo)) {
      return res.status(400).json({ message: 'Método de pago no válido (Efectivo, Tarjeta, Yape o Plin)' });
    }

    const orden = await Orden.findById(req.params.id);
    if (!orden) {
      return res.status(404).json({ message: 'Orden no encontrada' });
    }

    if (orden.origen === 'QR') return res.status(409).json({message:'El pedido digital no admite cobro tradicional'});
    if (orden.estado !== 'POR_COBRAR') return res.status(409).json({message:'La orden debe estar pendiente de cobro'});
    let recibidoNum = null;
    let vueltoNum = null;

    if (metodo === 'Efectivo') {
      if (req.body.montoRecibido === '' || req.body.montoRecibido === undefined || req.body.montoRecibido === null) {
        return res.status(400).json({ message: 'Debes ingresar el monto recibido en efectivo' });
      }

      recibidoNum = Number(req.body.montoRecibido);
      if (Number.isNaN(recibidoNum) || recibidoNum < orden.total) {
        return res.status(400).json({
          message: `El monto en efectivo (S/ ${recibidoNum || 0}) no puede ser menor al total (S/ ${orden.total.toFixed(2)})`
        });
      }

      vueltoNum = Number((recibidoNum - orden.total).toFixed(2));
    }

    const dniLimpio = cliente?.dni ? String(cliente.dni).trim() : '';
    const nombreCliente = cliente?.nombre ? String(cliente.nombre).trim() : '';
    const tipoDoc = cliente?.tipo || (dniLimpio ? 'DNI' : 'SIMPLE');
    const ruc=typeof cliente?.ruc==='string'?cliente.ruc.trim():'';
    const direccion=typeof cliente?.direccion==='string'?cliente.direccion.trim():'';
    if(!['SIMPLE','DNI','FACTURA'].includes(tipoDoc)||nombreCliente.length>200||direccion.length>250||(tipoDoc==='DNI'&&(!/^\d{8}$/.test(dniLimpio)||!nombreCliente))||(tipoDoc==='FACTURA'&&(!/^\d{11}$/.test(ruc)||!nombreCliente||!direccion)))return res.status(400).json({message:'Datos del comprobante inválidos'});

    const comprobante = tipoDoc==='FACTURA'?'F-'+orden.id:generarComprobante(metodo);
    orden.estado = 'PAGADO';
    orden.pago = {
      metodo,
      montoRecibido: recibidoNum,
      vuelto: vueltoNum,
      comprobante,
      tipoComprobante: tipoDoc,
      clienteDni: tipoDoc==='DNI'?dniLimpio:null,
      clienteNombre: tipoDoc==='SIMPLE'?null:nombreCliente,
      clienteRuc: tipoDoc==='FACTURA'?ruc:null,
      clienteDireccion: tipoDoc==='FACTURA'?direccion:null,
      pagadoEn: new Date()
    };
    const session=await mongoose.startSession();
    let mesaActualizada=null;
    try {
      mesaActualizada=await session.withTransaction(async()=>{
        const cobro=await Orden.updateOne({_id:orden._id,estado:'POR_COBRAR'},{$set:{estado:'PAGADO',pago:orden.pago}},{session});
        if(!cobro.modifiedCount)throw Object.assign(Error('La orden ya cambió de estado'),{status:409});
        const ancla=orden.atencionQR||orden._id;
        const mesa=await Mesa.findOne({codigo:orden.mesaCodigo,ordenActiva:ancla}).session(session);
        if(!mesa)return null;
        const tieneQR=await Orden.exists({origen:'QR',cerradoEn:null,$or:[{atencionQR:ancla},{_id:ancla}]}).session(session);
        if(liberarMesa&&!tieneQR)return Mesa.findOneAndUpdate({_id:mesa._id,ordenActiva:ancla},{$set:{estado:'Libre',ordenActiva:null}},{session,returnDocument:'after'});
        await Mesa.updateOne({_id:mesa._id,ordenActiva:ancla},{$inc:{__v:1}},{session});
        return null;
      });
    }catch(e){return res.status(e.status||500).json({message:e.status?e.message:'No se pudo verificar el cobro'});}
    finally{await session.endSession();}

    const io = req.app.get('io');
    if (io) {
      io.emit('orden:pagada', { orden: await Orden.findById(orden._id), mesa: mesaActualizada, comprobante });
      if (mesaActualizada) io.emit('mesa:actualizada', mesaActualizada);
    }

    res.json({ orden, mesa: mesaActualizada, comprobante });
  } catch (error) {
    res.status(500).json({ message: 'Error al procesar pago', error: error.message });
  }
};

const cancelarOrden = async (req,res) => {
  if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'ID inválido'});
  const {motivo,devuelveStock}=req.body||{};
  const session=await mongoose.startSession();
  try{
    const resultado=await session.withTransaction(async()=>{
      const orden=await Orden.findById(req.params.id).select('+stockConfirmado').session(session);
      const fallo=(message,status=409)=>Object.assign(Error(message),{status});
      if(!orden)throw fallo('Orden no encontrada',404);
      if(orden.origen==='QR')throw fallo('Los pedidos digitales requieren un flujo de reembolso específico');
      if(orden.estado==='CANCELADO')return {id:orden._id,mesa:null,nueva:false};
      if(!['CREADO','EN_COCINA','LISTO','POR_COBRAR'].includes(orden.estado))throw fallo('No se puede cancelar esta orden');
      const enviada=orden.estado!=='CREADO';
      if(enviada&&req.usuario.rol!=='Admin')throw fallo('Solo administración puede cancelar pedidos enviados',403);
      if(enviada&&(typeof motivo!=='string'||motivo.trim().length<3||motivo.length>500||typeof devuelveStock!=='boolean'))throw fallo('Indica motivo y decisión de devolución',400);
      if(devuelveStock===true&&(orden.estado!=='EN_COCINA'||!orden.stockConfirmado))throw fallo('No existe una reserva recuperable en este estado');
      if(devuelveStock===true)await liberarStock({registro:orden.stockConfirmado,ordenId:orden._id,responsable:req.usuario.id,session});
      orden.estado='CANCELADO';
      orden.cancelacion={motivo:enviada?motivo.trim():'Cancelación de borrador',devuelveStock:devuelveStock===true,responsable:req.usuario.id,fecha:new Date()};
      await orden.save({session});
      const ancla=orden.atencionQR||orden._id;
      const tieneQR=await Orden.exists({origen:'QR',cerradoEn:null,$or:[{atencionQR:ancla},{_id:ancla}]}).session(session);
      if(tieneQR)await Mesa.updateOne({codigo:orden.mesaCodigo,ordenActiva:ancla},{$inc:{__v:1}},{session});
      const mesa=tieneQR?null:await Mesa.findOneAndUpdate({codigo:orden.mesaCodigo,ordenActiva:orden._id},{$set:{estado:'Libre',ordenActiva:null}},{session,returnDocument:'after'});
      return {id:orden._id,mesa,nueva:true};
    });
    const orden=await Orden.findById(resultado.id);
    if(resultado.nueva){const io=req.app.get('io');io?.emit('orden:actualizada',orden);if(resultado.mesa)io?.emit('mesa:actualizada',resultado.mesa);io?.emit('stock:actualizado');}
    res.json({orden,mesa:resultado.mesa});
  }catch(error){res.status(error.status||500).json({message:error.status?error.message:'Error al cancelar; actualiza antes de reintentar'});}
  finally{await session.endSession();}
};

module.exports = {
  listarMesas,
  listarProductos,
  alternarDisponibilidadProducto,
  listarOrdenes,
  abrirOrden,
  actualizarItemsOrden,
  enviarACocina,
  cancelarOrden,
  marcarOrdenLista,
  pedirCuentaOrden,
  procesarPago
};