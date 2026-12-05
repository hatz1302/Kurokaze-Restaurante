const { Router } = require('express');
const { verificarToken, permitirRol } = require('../middlewares/authMiddleware');
const {
  listarMesas,
  listarProductos,
  listarOrdenes,
  abrirOrden,
  actualizarItemsOrden,
  enviarACocina,
  cancelarOrden,
  marcarOrdenLista,
  procesarPago,
  pedirCuentaOrden,
  alternarDisponibilidadProducto
  
} = require('../controllers/operacionController');

const { listarAdministracion, crearMesa, editarMesa, estadoMesa } = require('../controllers/mesaController');
const productosAdmin = require('../controllers/productoController');
const inventario = require('../controllers/inventarioController');
const recetas = require('../controllers/recetaController');
const stockPlatos = require('../controllers/stockPlatosController');
const router = Router();

// Carta pública: únicamente lectura y campos destinados al cliente.
const Mesa = require('../models/Mesa');
const Producto = require('../models/Producto');
router.get('/publico/carta/:qrId', async (req,res)=>{
  res.set('Cache-Control','no-store');
  const qrId=req.params.qrId;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(qrId))return res.status(404).json({message:'QR de mesa no válido'});
  try{
    const mesa=await Mesa.findOne({qrId,$or:[{activo:true},{activo:{$exists:false}}]}).select('codigo piso -_id').lean();
    if(!mesa)return res.status(404).json({message:'QR de mesa no válido o mesa inactiva'});
    const stock=await stockPlatos.calcularStock();
    const mapa=new Map(stock.map(p=>[String(p._id),p]));
    const productos=await Producto.find({activo:true}).select('nombre precio categoria descripcion imagenUrl disponible').sort({categoria:1,nombre:1}).lean();
    res.json({mesa:{codigo:mesa.codigo,piso:mesa.piso},productos:productos.map(p=>({
      id:String(p._id),nombre:p.nombre,precio:p.precio,categoria:p.categoria,descripcion:p.descripcion||'',imagenUrl:p.imagenUrl||'',
      disponible:p.disponible!==false&&mapa.has(String(p._id))&&mapa.get(String(p._id)).stockEfectivo!==0,
      limitePedido:Math.min(99,mapa.get(String(p._id))?.stockEfectivo ?? (mapa.has(String(p._id))?99:0))
    }))});
  }catch(e){res.status(500).json({message:'No se pudo consultar la carta'});}
});

router.use(verificarToken);
router.get('/ingredientes', permitirRol('Admin'), inventario.listar);
router.post('/ingredientes', permitirRol('Admin'), inventario.crear);
router.patch('/ingredientes/:id', permitirRol('Admin'), inventario.editar);
router.post('/ingredientes/:id/movimientos', permitirRol('Admin'), inventario.movimiento);
router.get('/ingredientes/:id/movimientos', permitirRol('Admin'), inventario.historial);

// Consulta general para personal autenticado
router.get('/mesas', listarMesas);
router.get('/mesas/admin', permitirRol('Admin'), listarAdministracion);
router.post('/mesas', permitirRol('Admin'), crearMesa);
router.patch('/mesas/:id', permitirRol('Admin'), editarMesa);
router.patch('/mesas/:id/estado', permitirRol('Admin'), estadoMesa);
router.get('/productos', listarProductos);
router.get('/productos/stock', permitirRol('Cocinero','Admin'), stockPlatos.listar);
router.patch('/productos/:id/stock', permitirRol('Cocinero','Admin'), stockPlatos.actualizar);
router.get('/productos/:id/receta', permitirRol('Admin'), recetas.consultar);
router.put('/productos/:id/receta', permitirRol('Admin'), recetas.guardar);
router.get('/productos/admin', permitirRol('Admin'), productosAdmin.listarAdministracion);
router.get('/productos/opciones', permitirRol('Admin'), productosAdmin.listarOpciones);
router.post('/productos', permitirRol('Admin'), productosAdmin.crearProducto);
router.patch('/productos/:id', permitirRol('Admin'), productosAdmin.editarProducto);
router.patch('/productos/:id/estado', permitirRol('Admin'), productosAdmin.estadoProducto);
router.get('/ordenes', listarOrdenes);

// Mozo / Admin
router.post('/ordenes', permitirRol('Mozo', 'Admin'), abrirOrden);
router.put('/ordenes/:id/items', permitirRol('Mozo', 'Admin'), actualizarItemsOrden);
router.patch('/ordenes/:id/cocina', permitirRol('Mozo', 'Admin'), enviarACocina);
router.patch('/ordenes/:id/cancelar', permitirRol('Mozo', 'Admin'), cancelarOrden);
router.patch('/ordenes/:id/pedir-cuenta', permitirRol('Mozo', 'Admin'), pedirCuentaOrden);

// Cocinero / Admin
router.patch('/ordenes/:id/listo', permitirRol('Cocinero', 'Admin'), marcarOrdenLista);
router.patch('/productos/:id/disponibilidad', permitirRol('Cocinero', 'Admin'), alternarDisponibilidadProducto);


// Cajero / Admin
router.post('/ordenes/:id/pagar', permitirRol('Cajero', 'Admin'), procesarPago);

module.exports = router;