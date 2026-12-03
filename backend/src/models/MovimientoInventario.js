const mongoose = require('mongoose');

const movimientoSchema = new mongoose.Schema({
  ingrediente: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingrediente', required: true, immutable: true },
  tipo: { type: String, enum: ['Entrada', 'Salida', 'Ajuste', 'Merma', 'Reserva', 'Liberacion'], required: true, immutable: true },
  variacion: { type: Number, required: true, immutable: true, validate: v => Number.isSafeInteger(v) && v !== 0 },
  stockAnterior: { type: Number, required: true, min: 0, validate: Number.isSafeInteger, immutable: true },
  stockPosterior: { type: Number, required: true, min: 0, validate: Number.isSafeInteger, immutable: true },
  costoUnitario: { type: Number, default: null, min: 0, immutable: true },
  motivo: { type: String, required: true, trim: true, maxlength: 500, immutable: true },
  responsable: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', default: null, immutable: true },
  orden: { type: mongoose.Schema.Types.ObjectId, ref: 'Orden', default: null, immutable: true },
  claveOperacion: { type: String, unique: true, sparse: true, immutable: true }
}, { timestamps: true });

movimientoSchema.index({ ingrediente: 1, createdAt: -1 });

movimientoSchema.pre('validate', function () {
  if (this.stockAnterior + this.variacion !== this.stockPosterior) {
    this.invalidate('stockPosterior', 'El saldo no coincide con la variación');
  }
  if (['Entrada', 'Liberacion'].includes(this.tipo) && this.variacion <= 0 ||
      ['Salida', 'Merma', 'Reserva'].includes(this.tipo) && this.variacion >= 0) {
    this.invalidate('variacion', 'El signo no corresponde al tipo de movimiento');
  }
});

module.exports = mongoose.model('MovimientoInventario', movimientoSchema);
