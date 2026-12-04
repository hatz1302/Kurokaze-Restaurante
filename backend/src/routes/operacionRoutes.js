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