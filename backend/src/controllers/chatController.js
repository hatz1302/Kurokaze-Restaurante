const Mesa = require('../models/Mesa');
const Producto = require('../models/Producto');
const Orden = require('../models/Orden');

const responderChatbot = async (req, res) => {
  try {
    const texto = String(req.body?.mensaje || '').trim();
    if (!texto) {
      return res.status(400).json({ message: 'Escribe un mensaje para el asistente.' });
    }

    const q = texto.toLowerCase();
    let respuesta = '';

    if (q.includes('mesa') || q.includes('piso') || q.includes('barra')) {
      const mesas = await Mesa.find().sort({ codigo: 1 });
      if (!mesas.length) {
        respuesta = 'Todavía no hay mesas registradas en la base de datos.';
      } else {
        const libres = mesas.filter((m) => m.estado === 'libre' || m.estado === 'Libre');
        const ocupadas = mesas.filter((m) => m.estado !== 'libre' && m.estado !== 'Libre');
        respuesta =
          `Tenemos ${mesas.length} mesas en total (${libres.length} libres y ${ocupadas.length} ocupadas/activas). ` +
          `Ejemplos: ${mesas.slice(0, 6).map((m) => `${m.codigo} (${m.estado || 'activa'})`).join(', ')}.`;
      }
    } else if (q.includes('menu') || q.includes('menú') || q.includes('producto') || q.includes('plato') || q.includes('carta')) {
      const productos = await Producto.find().limit(8);
      if (!productos.length) {
        respuesta = 'No encontré productos registrados todavía en la carta.';
      } else {
        const lista = productos
          .map((p) => `${p.nombre}${p.precio !== undefined ? ` (S/ ${Number(p.precio).toFixed(2)})` : ''}`)
          .join(', ');
        respuesta = `Algunos productos disponibles en Kurokaze son: ${lista}.`;
      }
    } else if (q.includes('orden') || q.includes('pedido') || q.includes('cocina') || q.includes('pendiente')) {
      const ordenes = await Orden.find().sort({ createdAt: -1 }).limit(10);
      if (!ordenes.length) {
        respuesta = 'Por el momento no hay órdenes registradas en el sistema.';
      } else {
        const resumenEstados = ordenes.reduce((acc, o) => {
          const estado = o.estado || 'sin estado';
          acc[estado] = (acc[estado] || 0) + 1;
          return acc;
        }, {});
        const detalle = Object.entries(resumenEstados)
          .map(([estado, cant]) => `${estado}: ${cant}`)
          .join(', ');
        respuesta = `Últimas ${ordenes.length} órdenes — ${detalle}.`;
      }
    } else if (q.includes('rol') || q.includes('usuario') || q.includes('mozo') || q.includes('cajero') || q.includes('admin')) {
      respuesta =
        'Kurokaze maneja 4 roles de staff: Mozo (toma y gestión de mesas/órdenes), Cocinero (preparación en cocina), Cajero (cobros y cierre) y Admin (gestión general).';
    } else if (q.includes('hola') || q.includes('ayuda') || q.includes('que puedes') || q.includes('qué puedes')) {
      respuesta =
        '¡Hola! Soy el asistente de Kurokaze. Puedes preguntarme por: "estado de mesas", "productos del menú", "órdenes activas" o "roles del staff".';
    } else {
      respuesta =
        `Recibí tu consulta sobre "${texto}". Puedes consultarme sobre mesas, menú/productos, órdenes o roles del staff de Kurokaze.`;
    }

    return res.json({
      ok: true,
      respuesta,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Error al procesar el mensaje del chatbot',
      error: error.message,
    });
  }
};

module.exports = { responderChatbot };