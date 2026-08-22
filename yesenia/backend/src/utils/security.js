const crypto = require('crypto');
const bcrypt = require('bcryptjs');

// Politica de contrasenas (ISO 27001 - A.5.17 Informacion de autenticacion):
// minimo 8 caracteres, mayuscula, minuscula, numero y caracter especial.
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validarPassword(password) {
    if (!password || !PASSWORD_REGEX.test(password)) {
        return 'La contraseña debe tener mínimo 8 caracteres e incluir mayúscula, minúscula, número y carácter especial.';
    }
    return null;
}

function validarCorreo(correo) {
    if (!correo || !EMAIL_REGEX.test(correo)) {
        return 'Ingresa un correo electrónico válido.';
    }
    return null;
}

async function hashTexto(texto, costo = 12) {
    return bcrypt.hash(texto, costo);
}

async function compararHash(texto, hash) {
    return bcrypt.compare(texto, hash);
}

// Genera un codigo numerico de N digitos (por defecto 6) para el 2FA.
function generarCodigoOtp(longitud = 6) {
    const min = Math.pow(10, longitud - 1);
    const max = Math.pow(10, longitud) - 1;
    return String(crypto.randomInt(min, max + 1));
}

// Token de sesion: se entrega al cliente el valor en claro (cookie),
// pero en la base de datos solo se guarda su hash SHA-256.
function generarTokenSesion() {
    const token = crypto.randomBytes(32).toString('hex');
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    return { token, hash };
}

function hashTokenSesion(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

module.exports = {
    PASSWORD_REGEX,
    EMAIL_REGEX,
    validarPassword,
    validarCorreo,
    hashTexto,
    compararHash,
    generarCodigoOtp,
    generarTokenSesion,
    hashTokenSesion
};
