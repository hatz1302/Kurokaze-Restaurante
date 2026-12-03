const { Router } = require('express');
const { verificarToken, permitirRol } = require('../middlewares/authMiddleware');
const c = require('../controllers/usuarioController');
const router = Router();

router.use(verificarToken, permitirRol('Admin'));
router.get('/', c.listar);
router.post('/', c.crear);
router.get('/:id', c.buscar, c.consultar);
router.patch('/:id', c.buscar, c.editar);
router.patch('/:id/estado', c.buscar, c.estado);
router.patch('/:id/password', c.buscar, c.resetPassword);
router.use((error, req, res, next) => {
  console.error('Error en gestión de trabajadores:', error.name);
  res.status(500).json({ message: 'Error interno al gestionar trabajadores' });
});
module.exports = router;
