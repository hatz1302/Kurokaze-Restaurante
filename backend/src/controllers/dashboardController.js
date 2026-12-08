const Orden=require('../models/Orden');
const Producto=require('../models/Producto');
const Receta=require('../models/Receta');
const Ingrediente=require('../models/Ingrediente');
const {calcularStock}=require('./stockPlatosController');
const day=86400000;
const fecha=d=>new Date(+new Date(d)-5*3600000).toISOString().slice(0,10);
const cents=n=>Math.round(n*100);
const valid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
async function dashboard(req,res){
 const hasta=req.query.hasta||fecha(new Date()),desde=req.query.desde||hasta,tipo=req.query.tipo||'todos';
 if(!valid(desde)||!valid(hasta)||desde>hasta||Date.parse(hasta)-Date.parse(desde)>365*day||!['todos','simulado','sinClasificar','real'].includes(tipo))return res.status(400).json({message:'Rango inválido (máximo 366 días)'});
 const inicio=new Date(desde+'T00:00:00-05:00'),fin=new Date(+new Date(hasta+'T00:00:00-05:00')+day);
 try{
 const [ordenes,productos,recetas,ingredientes,stock]=await Promise.all([
 Orden.find({estado:{$ne:'CANCELADO'},$or:[{origen:'QR','pagoDigital.verificadoEn':{$gte:inicio,$lt:fin}},{origen:{$ne:'QR'},estado:'PAGADO','pago.pagadoEn':{$gte:inicio,$lt:fin}}]}).select('origen pagoDigital pago total items').lean(),
 Producto.find().select('categoria modoStock costoAcademico').lean(),Receta.find().lean(),Ingrediente.find().select('nombre unidad stockActual stockMinimo costoUnitario activo').lean(),calcularStock()]);
 const pm=new Map(productos.map(p=>[String(p._id),p])),im=new Map(ingredientes.map(i=>[String(i._id),i])),rm=new Map(recetas.map(r=>[String(r.producto),r]));
 const dias=new Map(),ranking=new Map(),categorias=new Map(),metodos=new Map(),tipos={simulado:0,real:0,sinClasificar:0};
 for(let d=+inicio;d<+fin;d+=day)dias.set(fecha(d),0);
 let ventas=0,pedidos=0,costo=0,ingresoConCosto=0,unidades=0,unidadesConCosto=0,costoAcademico=0,ingresoAcademico=0,unidadesAcademicas=0;
 for(const o of ordenes){
 const qr=o.origen==='QR',p=qr?o.pagoDigital:o.pago;
 const clase=qr&&p.esPrueba===true?'simulado':qr&&p.esPrueba===false?'real':'sinClasificar';
 const monto=qr?p.montoCentimos:cents(o.total);
 if(!Number.isSafeInteger(monto)||monto<0)continue;
 tipos[clase]+=monto;
 if(tipo!=='todos'&&tipo!==clase)continue;
 ventas+=monto;pedidos++;
 const f=fecha(qr?p.verificadoEn:p.pagadoEn);dias.set(f,(dias.get(f)||0)+monto);
 const metodo=p.metodo||'Sin registro';metodos.set(metodo,(metodos.get(metodo)||0)+monto);
 for(const i of o.items||[]){
 const id=String(i.productoId),prod=pm.get(id),r=rm.get(id),importe=cents(i.precioUnitario)*i.cantidad;
 unidades+=i.cantidad;
 if(typeof prod?.costoAcademico==='number'&&Number.isFinite(prod.costoAcademico)){costoAcademico+=cents(prod.costoAcademico)*i.cantidad;ingresoAcademico+=importe;unidadesAcademicas+=i.cantidad;}
 const row=ranking.get(id)||{id,nombre:i.nombre,cantidad:0,ingresos:0};row.cantidad+=i.cantidad;row.ingresos+=importe;ranking.set(id,row);
 const cat=prod?.categoria||'Sin categoría';categorias.set(cat,(categorias.get(cat)||0)+importe);
 if(prod&&['Receta','Mixto'].includes(prod.modoStock)&&r?.ingredientes?.length&&r.ingredientes.every(d=>{const v=im.get(String(d.ingrediente))?.costoUnitario;return typeof v==='number'&&Number.isFinite(v)&&v>=0;})){
 costo+=cents(r.ingredientes.reduce((s,d)=>s+d.cantidad*im.get(String(d.ingrediente)).costoUnitario,0)*i.cantidad);ingresoConCosto+=importe;unidadesConCosto+=i.cantidad;
 }
 }
 }
 const series=m=>[...m].map(([nombre,valor])=>({nombre,valor}));
 const activos=ingredientes.filter(i=>i.activo);
 res.set('Cache-Control','no-store');
 res.json({desde,hasta,tipo,ventas,pedidos,ticket:pedidos?Math.round(ventas/pedidos):0,tipos,costo,ingresoConCosto,margenEstimado:unidadesConCosto?ingresoConCosto-costo:null,unidades,unidadesConCosto,costoAcademico,ingresoAcademico,unidadesAcademicas,margenAcademico:unidadesAcademicas?ingresoAcademico-costoAcademico:null,dias:series(dias),categorias:series(categorias),metodos:series(metodos),ranking:[...ranking.values()].sort((a,b)=>b.cantidad-a.cantidad).slice(0,10),inventario:{productos:stock.length,agotados:stock.filter(p=>p.stockEfectivo===0).length,bajos:stock.filter(p=>p.stockEfectivo!==null&&p.stockEfectivo>0&&p.stockEfectivo<=p.stockMinimo).length,alertas:stock.filter(p=>p.stockEfectivo!==null&&p.stockEfectivo<=p.stockMinimo),ingredientes:activos.length,insumosBajos:activos.filter(i=>i.stockActual<=i.stockMinimo).map(i=>({nombre:i.nombre,unidad:i.unidad,stockActual:i.stockActual,stockMinimo:i.stockMinimo}))}});
 }catch(e){console.error('Dashboard:',e.message);res.status(500).json({message:'No se pudo cargar el dashboard'});}
}
module.exports={dashboard};
