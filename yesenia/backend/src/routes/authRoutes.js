const express = require('express');
const router = express.Router();

const { registrar, login, verificarDobleFactor, perfil, logout } = require('../controllers/authController');
const { requerirSesion } = require('../middleware/auth');
const { limitadorAutenticacion, limitadorCodigo2fa } = require('../middleware/rateLimiter');

router.post('/register', limitadorAutenticacion, registrar);
router.post('/login', limitadorAutenticacion, login);
router.post('/verify-2fa', limitadorCodigo2fa, verificarDobleFactor);
router.get('/me', requerirSesion, perfil);
router.post('/logout', requerirSesion, logout);

module.exports = router;
