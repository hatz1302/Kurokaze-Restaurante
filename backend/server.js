require('dotenv').config();
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('Configura JWT_SECRET con al menos 32 caracteres en backend/.env');
}
const express = require('express');
const http = require('http');
const cors = require('cors');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Usuario = require('./src/models/Usuario');
const { Server } = require('socket.io');

const authRoutes = require('./src/routes/authRoutes');
const seedDatabase = require('./src/config/seed');
const usuarioRoutes = require('./src/routes/usuarioRoutes');
const operacionRoutes = require('./src/routes/operacionRoutes');

const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map(s => s.trim());
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: origins }
});

app.set('io', io);

app.use(cors({ origin: origins }));
app.use(express.json());
app.disable('x-powered-by');
app.get('/api/health', (req, res) => {
  res.json({ ok: true, proyecto: 'Kurokaze Restaurante-Bar' });
});
app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuarioRoutes);
app.use('/api', operacionRoutes);

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kurokaze_restaurante';

mongoose.connect(MONGO_URI)
  .then(async () => {
    console.log('MongoDB conectado — Kurokaze');
    await seedDatabase();
    const Intento = require('./src/models/IntentoPagoQR');
    let expirando = false;
    async function vencerPagos(){
      if(expirando)return;
      expirando=true;
      try{await Intento.updateMany({estado:'PENDIENTE',venceEn:{$lte:new Date()}},{$set:{estado:'VENCIDO'}});}
      catch(e){console.error('Error actualizando vencimientos QR:',e.message);}
      finally{expirando=false;}
    }
    await vencerPagos();
    const relojPagos=setInterval(vencerPagos,15000);
    relojPagos.unref();
    server.once('close',()=>clearInterval(relojPagos));
    server.listen(PORT, () => console.log(`Servidor Kurokaze corriendo en http://localhost:${PORT}`));
  })
  .catch((err) => { console.error('Error iniciando Kurokaze:', err.message); process.exit(1); });



io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) return next(new Error('Token requerido'));
    const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const usuario = await Usuario.findById(claims.id).select('nombre rol activo versionToken debeCambiarPassword').lean();
    if (!usuario || usuario.activo === false || usuario.debeCambiarPassword || (usuario.versionToken ?? 0) !== (claims.versionToken ?? 0) || !['Mozo', 'Cocinero', 'Cajero', 'Admin'].includes(usuario.rol)) {
      return next(new Error('Acceso denegado'));
    }
    socket.data.usuario = { id: String(usuario._id), rol: usuario.rol };
    socket.data.exp = claims.exp;
    next();
  } catch {
    next(new Error('Token inválido o expirado'));
  }
});

io.on('connection', (socket) => {
  socket.join('usuario:' + socket.data.usuario.id);
  const expiration = setTimeout(() => socket.disconnect(true),
    Math.max(0, socket.data.exp * 1000 - Date.now()));
  socket.once('disconnect', () => clearTimeout(expiration));
  console.log('Cliente conectado a Socket.IO:', socket.id);

  socket.on('disconnect', () => {
    console.log('Cliente desconectado:', socket.id);
  });
});

const PORT = process.env.PORT || 4000;
