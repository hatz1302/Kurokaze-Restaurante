const mongoose = require('mongoose');

const detalleSchema = new mongoose.Schema({
  ingrediente: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingrediente', required: true },
  cantidad: { type: Number, required: true, min: 1, validate: Number.isSafeInteger }
}, { _id: false });

const recetaSchema = new mongoose.Schema({
  producto: { type: mongoose.Schema.Types.ObjectId, ref: 'Producto', required: true, unique: true },
  ingredientes: {
    type: [detalleSchema],
    required: true,
    validate: {
      validator: items => items.length > 0 && new Set(items.map(i => String(i.ingrediente))).size === items.length,
      message: 'La receta debe contener ingredientes sin duplicados'
    }
  }
}, { timestamps: true });

module.exports = mongoose.model('Receta', recetaSchema);
