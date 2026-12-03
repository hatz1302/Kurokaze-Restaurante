const { Router } = require('express');
const { login, cambiarPassword } = require('../controllers/authController');
const { verificarToken } = require('../middlewares/authMiddleware');
const router = Router();
router.post('/login', login);
router.patch('/password', verificarToken, cambiarPassword);
module.exports = router;
