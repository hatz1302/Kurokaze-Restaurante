const mongoose = require('mongoose');
const { Schema } = mongoose;
const item = new Schema({
  productoId: {type: Schema.Types.ObjectId, ref:'Producto', required:true},
  nombre: {type:String, required:true},
  cantidad: {type:Number, required:true, min:1, max:99, validate:Number.isSafeInteger},
  precioUnitario: {type:Number, required:true, min:0},
  nota: {type:String, default:'', maxlength:300}
},{_id:false});
const schema = new Schema({
  mesa: {type:Schema.Types.ObjectId, ref:'Mesa', required:true},
  orden: {type:Schema.Types.ObjectId, ref:'Orden', required:true},
  clave: {type:String, required:true, maxlength:80},
  huella: {type:String, required:true},
  items: {type:[item], validate:v=>v.length>0&&v.length<=200},
  total: {type:Number, required:true, min:0},
  estado: {type:String, enum:['PENDIENTE','ACEPTADA','RECHAZADA'], default:'PENDIENTE'},
  estadoPago: {type:String, enum:['PENDIENTE','VERIFICADO','REEMBOLSADO'], default:'PENDIENTE'}
},{timestamps:true});
schema.index({orden:1,clave:1},{unique:true});
schema.index({orden:1,estado:1});
module.exports = mongoose.model('SolicitudPedido',schema);
