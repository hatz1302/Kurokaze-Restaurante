const mongoose = require('mongoose');
const { Schema } = mongoose;
const linea = new Schema({
  productoId: {type:Schema.Types.ObjectId, ref:'Producto', required:true},
  nombre: {type:String, required:true},
  cantidad: {type:Number, required:true, min:1, max:99, validate:Number.isSafeInteger},
  precioCentimos: {type:Number, required:true, min:0, validate:Number.isSafeInteger},
  nota: {type:String, default:'', maxlength:300}
},{_id:false});
const schema = new Schema({
  mesa: {type:Schema.Types.ObjectId, ref:'Mesa', required:true},
  ordenObservada: {type:Schema.Types.ObjectId, ref:'Orden', default:null},
  clave: {type:String, required:true, maxlength:80, select:false},
  huella: {type:String, required:true, select:false},
  items: {type:[linea], validate:v=>v.length>0&&v.length<=200},
  totalCentimos: {type:Number, required:true, min:1, validate:Number.isSafeInteger},
  venceEn: {type:Date, required:true},
  estado: {type:String, enum:['PENDIENTE','CONFIRMADO','RECHAZADO','VENCIDO'], default:'PENDIENTE'},
  metodo: {type:String, enum:['Yape','Plin','Tarjeta','Efectivo']},
  comprobante: {type: new Schema({
    tipo: {type:String,enum:['SIMPLE','DNI','FACTURA'],required:true},
    documento: {type:String,maxlength:11},
    nombre: {type:String,maxlength:200},
    direccion: {type:String,maxlength:250},
    correo: {type:String,maxlength:254},
    celular: {type:String,maxlength:9}
  },{_id:false}),select:false},
  referenciaPago: {type:String},
  esPrueba: {type:Boolean, required:true, default:true},
  ordenConfirmada: {type:Schema.Types.ObjectId, ref:'Orden', default:null}
},{timestamps:true});
schema.index({mesa:1,clave:1},{unique:true});
schema.index({referenciaPago:1},{unique:true,sparse:true});
schema.index({estado:1,venceEn:1});
module.exports = mongoose.model('IntentoPagoQR',schema);
