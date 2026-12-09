const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  productoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Producto', required: true },
  nombre: { type: String, required: true },
  cantidad: { type: Number, required: true, min: 1 },
  precioUnitario: { type: Number, required: true, min: 0 },
  nota: { type: String, default: '', maxlength: 300 }
}, { _id: false });

const ordenSchema = new mongoose.Schema({
  codigo: { type: String, required: true, unique: true },
  mesaCodigo: { type: String, required: true },
  mozoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
  comensales: { type: Number, default: null, min: 1, max: 30, validate: v => v == null || Number.isInteger(v) },
  items: [itemSchema],
  estado: {
    type: String,
    enum: ['CREADO', 'EN_COCINA', 'LISTO', 'POR_COBRAR', 'PROCESANDO', 'PAGADO', 'CANCELADO'],
    default: 'CREADO'
  },
  total: { type: Number, required: true, default: 0 },
  pago: {
    metodo: {
      type: String,
      enum: ['Efectivo', 'Tarjeta', 'Yape', 'Plin', null],
      default: null
    },
    montoRecibido: { type: Number, default: null },
    vuelto: { type: Number, default: null },
    comprobante: { type: String, default: null },
    tipoComprobante: {type:String,enum:['SIMPLE','DNI','FACTURA']},
    clienteDni: {type:String,select:false},
    clienteNombre: {type:String,select:false},
    clienteRuc: {type:String,select:false},
    clienteDireccion: {type:String,select:false},
    pagadoEn: { type: Date, default: null }
  },
  atencionQR: { type: mongoose.Schema.Types.ObjectId, ref: 'Orden', index: true },
  origen: { type: String, enum: ['TRADICIONAL','QR'], default: 'TRADICIONAL' },
  pagoDigital: {
    metodo: { type: String, enum: ['Yape', 'Plin', 'Tarjeta', 'Efectivo'] },
    referencia: String,
    montoCentimos: { type: Number, min: 0, validate: Number.isSafeInteger },
    esPrueba: Boolean,
    verificadoEn: Date
  },
  stockConfirmado: { type: mongoose.Schema.Types.Mixed, default: null, select: false },
  cancelacion: { motivo: String, devuelveStock: Boolean, responsable: mongoose.Schema.Types.ObjectId, fecha: Date },
  entregadoEn: { type: Date, default: null },
  entregadoPor: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
  cerradoEn: { type: Date, default: null },
  listaEn: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Orden', ordenSchema);