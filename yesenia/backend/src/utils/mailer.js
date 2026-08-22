const nodemailer = require('nodemailer');
const logger = require('./logger');

let transporterPromise = null;

/**
 * Crea (una sola vez) el transporte de correo.
 * - EMAIL_MODE=ethereal -> cuenta de prueba automatica (nodemailer test account),
 *   no se necesita configurar nada y se obtiene un enlace de vista previa por cada correo.
 * - EMAIL_MODE=smtp -> usa las credenciales SMTP reales definidas en .env
 */
function obtenerTransportador() {
    if (!transporterPromise) {
        transporterPromise = (async () => {
            const modo = (process.env.EMAIL_MODE || 'ethereal').toLowerCase();

            if (modo === 'smtp') {
                return nodemailer.createTransport({
                    host: process.env.SMTP_HOST,
                    port: Number(process.env.SMTP_PORT) || 587,
                    secure: process.env.SMTP_SECURE === 'true',
                    auth: {
                        user: process.env.SMTP_USER,
                        pass: process.env.SMTP_PASSWORD
                    }
                });
            }

            // Modo prueba: genera un buzon Ethereal automatico
            const cuentaPrueba = await nodemailer.createTestAccount();
            logger.info('Modo prueba de correo (Ethereal) activo. Usuario de prueba: ' + cuentaPrueba.user);
            return nodemailer.createTransport({
                host: cuentaPrueba.smtp.host,
                port: cuentaPrueba.smtp.port,
                secure: cuentaPrueba.smtp.secure,
                auth: {
                    user: cuentaPrueba.user,
                    pass: cuentaPrueba.pass
                }
            });
        })();
    }
    return transporterPromise;
}

/**
 * Envia el correo con el codigo de doble factor de autenticacion.
 * Devuelve { previewUrl } cuando se usa el modo de prueba (Ethereal),
 * para poder mostrar el enlace en el frontend durante el desarrollo.
 */
async function enviarCodigo2FA(correoDestino, codigo, minutosExpiracion) {
    const transportador = await obtenerTransportador();
    const modo = (process.env.EMAIL_MODE || 'ethereal').toLowerCase();

    const info = await transportador.sendMail({
        from: process.env.SMTP_FROM || '"FERROMAX Seguridad" <no-reply@ferromax.com>',
        to: correoDestino,
        subject: 'Tu código de verificación FERROMAX',
        text: `Tu código de verificación es: ${codigo}\nExpira en ${minutosExpiracion} minutos.\nSi no intentaste iniciar sesión, ignora este mensaje.`,
        html: `
            <div style="font-family:Arial,sans-serif;max-width:420px;margin:0 auto">
                <h2 style="color:#ff6a00">FERROMAX</h2>
                <p>Tu código de verificación es:</p>
                <p style="font-size:32px;font-weight:bold;letter-spacing:6px;color:#1b1f27">${codigo}</p>
                <p>Expira en ${minutosExpiracion} minutos.</p>
                <p style="color:#6c757d;font-size:12px">Si no intentaste iniciar sesión, ignora este mensaje.</p>
            </div>
        `
    });

    const resultado = {};
    if (modo !== 'smtp') {
        resultado.previewUrl = nodemailer.getTestMessageUrl(info) || null;
        if (resultado.previewUrl) {
            logger.info('Vista previa del correo: ' + resultado.previewUrl);
        }
    }
    return resultado;
}

module.exports = { enviarCodigo2FA };
