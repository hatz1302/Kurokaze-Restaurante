const bcrypt = require('bcryptjs');
const { randomUUID } = require('node:crypto');
const Usuario = require('../models/Usuario');
const Mesa = require('../models/Mesa');
const Producto = require('../models/Producto');

const CARTA_KUROKAZE = [
  // Carta base original
  { nombre: 'Gyozas de cerdo (6u)', precio: 18.0, categoria: 'Entrada' },
  { nombre: 'Edamame al sal de mar', precio: 14.0, categoria: 'Entrada' },
  { nombre: 'Tonkotsu Ramen', precio: 34.0, categoria: 'Ramen' },
  { nombre: 'Katsu Curry con arroz', precio: 30.0, categoria: 'Fondos' },
  { nombre: 'Acevichado Roll (8u)', precio: 28.0, categoria: 'Sushi & Makis' },
  { nombre: 'Nigiri Salmón Flameado (4u)', precio: 24.0, categoria: 'Sushi & Makis' },
  { nombre: 'Limonada de Yuzu', precio: 12.0, categoria: 'Bebidas' },
  { nombre: 'Matcha Latte Frío', precio: 13.5, categoria: 'Bebidas' },
  { nombre: 'Mochi de Helado', precio: 15.0, categoria: 'Postres' },

  // Tiraditos 
  { nombre: 'Tiradito Miso', precio: 34.0, categoria: 'Tiraditos' },
  { nombre: 'Tiradito Nikkei', precio: 34.0, categoria: 'Tiraditos' },
  { nombre: 'Tiradito Cocona', precio: 34.0, categoria: 'Tiraditos' },
  { nombre: 'Tiradito Nikkori', precio: 34.0, categoria: 'Tiraditos' },
  { nombre: 'Tiradito Jõnetsu', precio: 35.0, categoria: 'Tiraditos' },
  { nombre: 'Tiradito Murazaki', precio: 35.0, categoria: 'Tiraditos' },

  // Entradas 
  { nombre: 'Misoshiru', precio: 19.0, categoria: 'Entrada' },
  { nombre: 'Gyozas', precio: 21.0, categoria: 'Entrada' },
  { nombre: 'Age Gyozas', precio: 20.0, categoria: 'Entrada' },
  { nombre: 'Shake Taco', precio: 19.0, categoria: 'Entrada' },
  { nombre: 'Yakitori', precio: 23.0, categoria: 'Entrada' },
  { nombre: 'Karaage', precio: 23.0, categoria: 'Entrada' },
  { nombre: 'Ebi Furai', precio: 23.0, categoria: 'Entrada' },
  { nombre: 'Ebi Delice', precio: 24.0, categoria: 'Entrada' },
  { nombre: 'Kaen Gyoza', precio: 21.0, categoria: 'Entrada' },
  { nombre: 'Tartar de Atún', precio: 30.0, categoria: 'Entrada' },

  // Ramen 
  { nombre: 'Ebi Ramen (S)', precio: 36.0, categoria: 'Ramen' },
  { nombre: 'Tantan Ramen (S)', precio: 32.0, categoria: 'Ramen' },
  { nombre: 'Chashu Ramen (S)', precio: 34.0, categoria: 'Ramen' },
  { nombre: 'Veggie Ramen (S)', precio: 31.0, categoria: 'Ramen' },
  { nombre: 'Shoyu Ramen (S)', precio: 31.0, categoria: 'Ramen' },
  { nombre: 'Tonkotsu Ramen (S)', precio: 32.0, categoria: 'Ramen' },
  { nombre: 'Miso Ramen (S)', precio: 34.0, categoria: 'Ramen' },
  { nombre: 'Shio Ramen (S)', precio: 31.0, categoria: 'Ramen' },
  { nombre: 'Bajiru Ramen (S)', precio: 32.0, categoria: 'Ramen' },
  { nombre: 'Batayaki Ramen', precio: 34.0, categoria: 'Ramen' },
  { nombre: 'Kare Ramen', precio: 31.0, categoria: 'Ramen' },

  // Sushi & Makis 
  { nombre: 'Maki Acevichado', precio: 30.0, categoria: 'Sushi & Makis' },
  { nombre: 'Maki Kiro', precio: 30.0, categoria: 'Sushi & Makis' },
  { nombre: 'Maki Guacamole', precio: 30.0, categoria: 'Sushi & Makis' },
  { nombre: 'Tabla de Makis (1/2 Tabla)', precio: 16.0, categoria: 'Sushi & Makis' },
  { nombre: 'Tabla de Makis (1 Tabla)', precio: 27.0, categoria: 'Sushi & Makis' },
  { nombre: 'Nigiri Sushi (3 Piezas)', precio: 24.0, categoria: 'Sushi & Makis' },
  { nombre: 'Nigiri Sushi (5 Piezas)', precio: 30.0, categoria: 'Sushi & Makis' },
  { nombre: 'Nigiri Sushi (7 Piezas)', precio: 38.0, categoria: 'Sushi & Makis' },

  // Pokes 
  { nombre: 'Poke Salmón', precio: 36.0, categoria: 'Pokes' },
  { nombre: 'Poke Atún', precio: 36.0, categoria: 'Pokes' },
  { nombre: 'Poke Karaage', precio: 36.0, categoria: 'Pokes' },

  // Fondos 
  { nombre: 'Hiyashi Chuka', precio: 30.0, categoria: 'Fondos' },
  { nombre: 'Ceviche Nikkei', precio: 36.0, categoria: 'Fondos' },
  { nombre: 'Karameshi', precio: 29.0, categoria: 'Fondos' },
  { nombre: 'Udebi', precio: 34.0, categoria: 'Fondos' },
  { nombre: 'Harusame Iricha', precio: 30.0, categoria: 'Fondos' },
  { nombre: 'Chaufa Shimaya', precio: 29.0, categoria: 'Fondos' },
  { nombre: 'Ebidon', precio: 35.0, categoria: 'Fondos' },
  { nombre: 'Chicken Teriyaki', precio: 30.0, categoria: 'Fondos' },
  { nombre: 'Kare Raisu', precio: 31.0, categoria: 'Fondos' },
  { nombre: 'Katsu Kare', precio: 34.0, categoria: 'Fondos' },
  { nombre: 'Chicken Katsu Kare', precio: 34.0, categoria: 'Fondos' },
  { nombre: 'Chicken Katsu', precio: 30.0, categoria: 'Fondos' },
  { nombre: 'Tonkatsu', precio: 30.0, categoria: 'Fondos' },
  { nombre: 'Yakimeshi', precio: 29.0, categoria: 'Fondos' },
  { nombre: 'Katsudon', precio: 32.0, categoria: 'Fondos' },
  { nombre: 'Oyakodon', precio: 31.0, categoria: 'Fondos' },
  { nombre: 'Omuraisu', precio: 30.0, categoria: 'Fondos' },
  { nombre: 'Yakiramen', precio: 30.0, categoria: 'Fondos' },
  { nombre: 'Yakiudon', precio: 30.0, categoria: 'Fondos' },
  { nombre: 'Gyudon', precio: 35.0, categoria: 'Fondos' },
  { nombre: 'Gyupidon', precio: 35.0, categoria: 'Fondos' },
  { nombre: 'Yasaitame de Lomo', precio: 35.0, categoria: 'Fondos' },
  { nombre: 'Yasaitame de Pollo', precio: 31.0, categoria: 'Fondos' },
  { nombre: 'Kare Udon', precio: 31.0, categoria: 'Fondos' },
  { nombre: 'Mabo Dofu', precio: 29.0, categoria: 'Fondos' },

  // Alitas 
  { nombre: 'Alitas (x6)', precio: 25.0, categoria: 'Alitas' },
  { nombre: 'Alitas (x12)', precio: 43.0, categoria: 'Alitas' },
  { nombre: 'Alitas (x18)', precio: 57.0, categoria: 'Alitas' },

  // Guarniciones y Adicionales 
  { nombre: 'Arroz', precio: 7.0, categoria: 'Guarniciones' },
  { nombre: 'Fideo Ramen', precio: 8.0, categoria: 'Guarniciones' },
  { nombre: 'Fideo Udon', precio: 8.0, categoria: 'Guarniciones' },
  { nombre: 'Ensalada', precio: 6.0, categoria: 'Guarniciones' },
  { nombre: 'Cerdo (Adicional)', precio: 8.0, categoria: 'Guarniciones' },
  { nombre: 'Pollo (Adicional)', precio: 8.0, categoria: 'Guarniciones' },
  { nombre: 'Picante (Adicional)', precio: 3.0, categoria: 'Guarniciones' },
  { nombre: 'Huevo (Adicional)', precio: 4.0, categoria: 'Guarniciones' },
  { nombre: 'Chashu (Adicional)', precio: 8.0, categoria: 'Guarniciones' },
  { nombre: 'Tofu Frito (Adicional)', precio: 8.0, categoria: 'Guarniciones' },
  { nombre: 'Lomo (Adicional)', precio: 18.0, categoria: 'Guarniciones' },
  { nombre: 'Ebi Ramen Adicional', precio: 8.0, categoria: 'Guarniciones' },

  // Bebidas 
  { nombre: 'Ocha (Taza)', precio: 5.0, categoria: 'Bebidas' },
  { nombre: 'Ocha (Jarra)', precio: 12.0, categoria: 'Bebidas' },
  { nombre: 'Matcha (Taza)', precio: 8.0, categoria: 'Bebidas' },
  { nombre: 'Matcha (Jarra)', precio: 16.0, categoria: 'Bebidas' },
  { nombre: 'Mugicha (Taza)', precio: 7.0, categoria: 'Bebidas' },
  { nombre: 'Mugicha (Jarra)', precio: 14.0, categoria: 'Bebidas' },
  { nombre: 'Soda Frutos del Bosque', precio: 12.0, categoria: 'Bebidas' },
  { nombre: 'Soda Melón y Jengibre', precio: 12.0, categoria: 'Bebidas' },
  { nombre: 'Soda Piña y Kyuri', precio: 12.0, categoria: 'Bebidas' },
  { nombre: 'Jarra Maracuyá', precio: 19.0, categoria: 'Bebidas' },
  { nombre: 'Jarra Limonada', precio: 19.0, categoria: 'Bebidas' },
  { nombre: 'Jarra Arándano', precio: 22.0, categoria: 'Bebidas' },
  { nombre: 'Ramune de Sabores', precio: 16.0, categoria: 'Bebidas' },
  { nombre: 'Inca Kola / Coca Cola / Sprite', precio: 8.0, categoria: 'Bebidas' },
  { nombre: 'Agua Mineral', precio: 7.0, categoria: 'Bebidas' },
  { nombre: 'Sake', precio: 26.0, categoria: 'Bebidas' },
  { nombre: 'Cerveza Orion / Asahi / Kirin', precio: 20.0, categoria: 'Bebidas' },

  // Postres 
  { nombre: 'Cheesecake Japonés', precio: 26.0, categoria: 'Postres' },
];

const seedDatabase = async () => {
  try {
    // Usuarios base por rol
    const usuariosCount = await Usuario.countDocuments();
    if (usuariosCount === 0) {
      const salt = await bcrypt.genSalt(10);
      const passHash = await bcrypt.hash('123456', salt);

      await Usuario.insertMany([
        { nombre: 'Andre Mozo', email: 'mozo@kurokaze.pe', password: passHash, rol: 'Mozo' },
        { nombre: 'Claudia Cocina', email: 'cocina@kurokaze.pe', password: passHash, rol: 'Cocinero' },
        { nombre: 'Hannam Caja', email: 'caja@kurokaze.pe', password: passHash, rol: 'Cajero' },
        { nombre: 'Admin Kurokaze', email: 'admin@kurokaze.pe', password: passHash, rol: 'Admin' },
      ]);
      console.log('Seed: Usuarios base creados (pass: 123456)');
    }

    // Mesas por piso 
    const mesasCount = await Mesa.countDocuments();
    if (mesasCount === 0) {
      const mesas = [];
      for (let i = 1; i <= 8; i++) {
        mesas.push({ codigo: `P1-${String(i).padStart(2, '0')}`, piso: 1, capacidad: 4 });
      }
      for (let i = 1; i <= 8; i++) {
        mesas.push({ codigo: `P2-${String(i).padStart(2, '0')}`, piso: 2, capacidad: 4 });
      }
      for (let i = 1; i <= 4; i++) {
        mesas.push({ codigo: `BAR-${String(i).padStart(2, '0')}`, piso: 3, capacidad: 2 });
      }
      await Mesa.insertMany(mesas);
      console.log('Seed: 20 mesas creadas (P1, P2 y BAR)');
    }

    // Asignar identificadores permanentes a mesas anteriores a la fase QR.
    const pendientesQR = await Mesa.collection.find({ qrId: { $exists: false } }, { projection: { _id: 1 } }).toArray();
    for (const mesa of pendientesQR) {
      await Mesa.collection.updateOne({ _id: mesa._id, qrId: { $exists: false } }, { $set: { qrId: randomUUID() } });
    }

    // Cargar la carta inicial solo cuando no existen productos.
    // No restaurar nombres, categorías ni disponibilidad al reiniciar.
    if (await Producto.countDocuments() === 0) {
      await Producto.insertMany(CARTA_KUROKAZE.map(item => ({
        ...item,
        activo: true,
        disponible: true,
      })));
      console.log(`Seed: Carta inicial creada (${CARTA_KUROKAZE.length} ítems)`);
    } else {
      console.log('Seed: Carta existente conservada');
    }
  } catch (error) {
    console.error('Error ejecutando seed:', error.message);
    throw error;
  }
};

module.exports = seedDatabase;