const db = require('../config/db');
const { hashTokenSesion } = require('../utils/security');

const NOMBRE_COOKIE = 'ferromax_sesion';

/**
 * Exige una sesion valida (guardada en la tabla `sesiones`).
 * La cookie solo contiene el token en claro; en la BD se compara su hash.
 */
async function requerirSesion(req, res, next) {
    try {
        const token = req.cookies ? req.cookies[NOMBRE_COOKIE] : null;
        if (!token) {
            return res.status(401).json({ ok: false, mensaje: 'No has iniciado sesión.' });
        }

        const tokenHash = hashTokenSesion(token);
        const [filas] = await db.query(
            `SELECT s.id AS sesion_id, u.id, u.nombre, u.correo
             FROM sesiones s
             JOIN usuarios u ON u.id = s.usuario_id
             WHERE s.token_hash = ? AND s.revocado_en IS NULL AND s.expira_en > NOW()
             LIMIT 1`,
            [tokenHash]
        );

        if (filas.length === 0) {
            res.clearCookie(NOMBRE_COOKIE, {
                path: '/',
                secure: process.env.NODE_ENV === 'production' || process.env.FORCE_HTTPS === 'true',
                sameSite: 'lax'
            });
            return res.status(401).json({ ok: false, mensaje: 'Tu sesión expiró, inicia sesión de nuevo.' });
        }

        req.usuario = { id: filas[0].id, nombre: filas[0].nombre, correo: filas[0].correo };
        req.sesionId = filas[0].sesion_id;
        req.tokenSesion = token;
        next();
    } catch (err) {
        next(err);
    }
}

module.exports = { requerirSesion, NOMBRE_COOKIE };
