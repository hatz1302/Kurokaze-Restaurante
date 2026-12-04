const mongoose = require('mongoose');

const ingredienteSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true, maxlength: 120 },
  unidad: { type: String, required: true, enum: ['g', 'ml', 'und'] },
  stockActual: { type: Number, default: 0, min: 0, validate: Number.isSafeInteger },
  stockMinimo: { type: Number, default: 0, min: 0, validate: Number.isSafeInteger },
  costoUnitario: { type: Number, default: null, min: 0, validate: v => v == null || Number.isFinite(v) },
  historial: { type: [mongoose.Schema.Types.Mixed], default: [], select: false },
  activo: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('Ingrediente', ingredienteSchema);
