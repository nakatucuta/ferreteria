const db = require('../config/db');
const logger = require('./logger');

/**
 * Inserta un registro en historial_accesos.
 * Se usa para dejar trazabilidad de todo evento de autenticacion
 * (registro, login correcto/fallido, envio y verificacion de 2FA,
 * bloqueos y cierres de sesion), tal como exige el control de
 * registro de eventos de ISO 27001 (A.8.15).
 */
async function registrarEvento({ usuarioId = null, correoIntento = null, evento, detalle = null, req }) {
    const ip = req ? (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '') : '';
    const userAgent = req ? (req.headers['user-agent'] || '') : '';

    try {
        await db.query(
            `INSERT INTO historial_accesos (usuario_id, correo_intento, evento, detalle, ip, user_agent)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [usuarioId, correoIntento, evento, detalle, ip, userAgent]
        );
    } catch (err) {
        // La auditoria nunca debe tumbar la peticion principal, solo se registra el fallo.
        logger.error(`No se pudo registrar el evento de auditoría (evento=${evento}): ${err.message}`);
    }
}

module.exports = { registrarEvento };
