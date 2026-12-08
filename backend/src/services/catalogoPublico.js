const Producto = require('../models/Producto');
const stockPlatos = require('../controllers/stockPlatosController');
async function catalogo(){
    const stock=await stockPlatos.calcularStock();
    const mapa=new Map(stock.map(p=>[String(p._id),p]));
    const productos=await Producto.find({activo:true}).select('nombre precio categoria descripcion imagenUrl disponible').sort({categoria:1,nombre:1}).lean();
    return productos.map(p=>({
      id:String(p._id),nombre:p.nombre,precio:p.precio,categoria:p.categoria,descripcion:p.descripcion||'',imagenUrl:p.imagenUrl||'',
      disponible:p.disponible!==false&&mapa.has(String(p._id))&&mapa.get(String(p._id)).stockEfectivo!==0,
      limitePedido:Math.min(99,mapa.get(String(p._id))?.stockEfectivo ?? (mapa.has(String(p._id))?99:0))
    }));
}
module.exports={catalogo};
