const { Router } = require('express');
const { register, login } = require('../controllers/authController');

const { verificarToken, permitirRol } = require('../middlewares/authMiddleware');

const router = Router();

router.post('/register', verificarToken, permitirRol('Admin'), register);
router.post('/login', login);

module.exports = router;