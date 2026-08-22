const rateLimit = require('express-rate-limit');

// Limita intentos de login/registro/2FA por IP para mitigar fuerza bruta
// (control de acceso ISO 27001 - A.8.5 Autenticacion segura).
const limitadorAutenticacion = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, mensaje: 'Demasiados intentos. Intenta de nuevo en unos minutos.' }
});

const limitadorCodigo2fa = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, mensaje: 'Demasiados intentos de verificación. Intenta de nuevo en unos minutos.' }
});

module.exports = { limitadorAutenticacion, limitadorCodigo2fa };
