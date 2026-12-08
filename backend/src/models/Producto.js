const mongoose = require('mongoose');

const CATEGORIAS_VALIDAS = [
  'Entrada',
  'Entradas',
  'Ramen & Platos',
  'Ramen',
  'Sushi & Rolls',
  'Sushi & Makis',
  'Tiraditos',
  'Fondos',
  'Pokes',
  'Alitas',
  'Guarniciones',
  'Bar & Bebidas',
  'Bebidas',
  'Postre',
  'Postres',
];

const productoSchema = new mongoose.Schema(
  {
    nombre: { type: String, required: true, trim: true },
    precio: { type: Number, required: true, min: 0 },
    categoria: {
      type: String,
      enum: CATEGORIAS_VALIDAS,
      default: 'Ramen & Platos',
    },
    costoAcademico: { type: Number, default: null, min: 0, validate: v => v == null || Number.isFinite(v) },
    descripcion: { type: String, trim: true, maxlength: 1000, default: '' },
    imagenUrl: { type: String, trim: true, maxlength: 2048, default: '' },
    modoStock: { type: String, enum: ['SinControl', 'Receta', 'Unidades', 'Mixto'], default: 'Unidades' },
    historialModoStock: { type: [mongoose.Schema.Types.Mixed], default: [], select: false },
    stockPorciones: { type: Number, default: 0, min: 0, validate: Number.isSafeInteger },
    stockMinimo: { type: Number, default: 3, min: 0, validate: Number.isSafeInteger },
    activo: { type: Boolean, default: true },
    disponible: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Producto', productoSchema);