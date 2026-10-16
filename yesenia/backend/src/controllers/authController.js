const db = require('../config/db');
const {
    validarPassword,
    validarCorreo,
    hashTexto,
    compararHash,
    generarCodigoOtp,
    generarTokenSesion
} = require('../utils/security');
const { enviarCodigo2FA } = require('../utils/mailer');
const { registrarEvento } = require('../utils/auditoria');
const logger = require('../utils/logger');
const { NOMBRE_COOKIE } = require('../middleware/auth');

const MAX_INTENTOS_FALLIDOS = Number(process.env.MAX_INTENTOS_FALLIDOS) || 5;
const MINUTOS_BLOQUEO = Number(process.env.MINUTOS_BLOQUEO) || 15;
const OTP_LONGITUD = Number(process.env.OTP_LENGTH) || 6;
const OTP_EXPIRA_MINUTOS = Number(process.env.OTP_EXPIRA_MINUTOS) || 5;
const OTP_MAX_INTENTOS = Number(process.env.OTP_MAX_INTENTOS) || 5;
const SESION_HORAS = Number(process.env.SESSION_DURATION_HOURS) || 8;
const SESION_DIAS_RECORDAR = Number(process.env.SESSION_DURATION_REMEMBER_DAYS) || 30;
const SECURE_COOKIES = process.env.NODE_ENV === 'production' || process.env.FORCE_HTTPS === 'true';

const MENSAJE_LOGIN_INVALIDO = 'Correo o contraseña incorrectos.';

// ------------------------------------------------------------------
// POST /api/auth/register
// ------------------------------------------------------------------
async function registrar(req, res, next) {
    try {
        const { nombre, correo, password, confirmarPassword } = req.body || {};

        if (!nombre || String(nombre).trim().length < 2) {
            return res.status(400).json({ ok: false, mensaje: 'Ingresa tu nombre completo.' });
        }

        const errorCorreo = validarCorreo(correo);
        if (errorCorreo) return res.status(400).json({ ok: false, mensaje: errorCorreo });

        const errorPassword = validarPassword(password);
        if (errorPassword) return res.status(400).json({ ok: false, mensaje: errorPassword });

        if (password !== confirmarPassword) {
            return res.status(400).json({ ok: false, mensaje: 'Las contraseñas no coinciden.' });
        }

        const correoNormalizado = String(correo).trim().toLowerCase();

        const [existentes] = await db.query('SELECT id FROM usuarios WHERE correo = ? LIMIT 1', [correoNormalizado]);
        if (existentes.length > 0) {
            return res.status(409).json({ ok: false, mensaje: 'Ese correo ya está registrado.' });
        }

        const passwordHash = await hashTexto(password);

        const [resultado] = await db.query(
            'INSERT INTO usuarios (nombre, correo, password_hash) VALUES (?, ?, ?)',
            [String(nombre).trim(), correoNormalizado, passwordHash]
        );

        await registrarEvento({
            usuarioId: resultado.insertId,
            correoIntento: correoNormalizado,
            evento: 'registro',
            detalle: 'Cuenta creada correctamente',
            req
        });

        return res.status(201).json({
            ok: true,
            mensaje: 'Registro exitoso. Ya puedes iniciar sesión.'
        });
    } catch (err) {
        next(err);
    }
}

// ------------------------------------------------------------------
// POST /api/auth/login  (paso 1: correo + contraseña -> envia codigo 2FA)
// ------------------------------------------------------------------
async function login(req, res, next) {
    try {
        const { correo, password } = req.body || {};

        if (!correo || !password) {
            return res.status(400).json({ ok: false, mensaje: 'Ingresa tu correo y tu contraseña.' });
        }

        const correoNormalizado = String(correo).trim().toLowerCase();

        const [usuarios] = await db.query('SELECT * FROM usuarios WHERE correo = ? LIMIT 1', [correoNormalizado]);
        const usuario = usuarios[0];

        if (!usuario) {
            await registrarEvento({ correoIntento: correoNormalizado, evento: 'login_fallido', detalle: 'correo no registrado', req });
            return res.status(401).json({ ok: false, mensaje: MENSAJE_LOGIN_INVALIDO });
        }

        // Bloqueo temporal por intentos fallidos (ISO 27001 - control de acceso)
        if (usuario.estado === 'bloqueado' && usuario.bloqueado_hasta && new Date(usuario.bloqueado_hasta) > new Date()) {
            await registrarEvento({ usuarioId: usuario.id, correoIntento: correoNormalizado, evento: 'login_bloqueado', req });
            return res.status(423).json({
                ok: false,
                mensaje: `Tu cuenta está bloqueada temporalmente por múltiples intentos fallidos. Intenta de nuevo en ${MINUTOS_BLOQUEO} minutos.`
            });
        }

        const passwordValida = await compararHash(password, usuario.password_hash);

        if (!passwordValida) {
            const intentos = usuario.intentos_fallidos + 1;

            if (intentos >= MAX_INTENTOS_FALLIDOS) {
                const bloqueadoHasta = new Date(Date.now() + MINUTOS_BLOQUEO * 60 * 1000);
                await db.query(
                    'UPDATE usuarios SET intentos_fallidos = ?, estado = "bloqueado", bloqueado_hasta = ? WHERE id = ?',
                    [intentos, bloqueadoHasta, usuario.id]
                );
                await registrarEvento({ usuarioId: usuario.id, correoIntento: correoNormalizado, evento: 'cuenta_bloqueada', detalle: `${intentos} intentos fallidos`, req });
                return res.status(423).json({
                    ok: false,
                    mensaje: `Cuenta bloqueada temporalmente por múltiples intentos fallidos. Intenta de nuevo en ${MINUTOS_BLOQUEO} minutos.`
                });
            }

            await db.query('UPDATE usuarios SET intentos_fallidos = ? WHERE id = ?', [intentos, usuario.id]);
            await registrarEvento({ usuarioId: usuario.id, correoIntento: correoNormalizado, evento: 'login_fallido', detalle: 'contraseña incorrecta', req });
            return res.status(401).json({ ok: false, mensaje: MENSAJE_LOGIN_INVALIDO });
        }

        // Contraseña correcta: se reinician los intentos fallidos y se genera el 2FA
        await db.query(
            'UPDATE usuarios SET intentos_fallidos = 0, estado = "activo", bloqueado_hasta = NULL WHERE id = ?',
            [usuario.id]
        );

        const codigo = generarCodigoOtp(OTP_LONGITUD);
        const codigoHash = await hashTexto(codigo, 10);
        const expiraEn = new Date(Date.now() + OTP_EXPIRA_MINUTOS * 60 * 1000);

        // Invalida codigos de login anteriores que sigan pendientes
        await db.query('UPDATE codigos_2fa SET usado = 1 WHERE usuario_id = ? AND proposito = "login" AND usado = 0', [usuario.id]);

        await db.query(
            'INSERT INTO codigos_2fa (usuario_id, codigo_hash, proposito, expira_en) VALUES (?, ?, "login", ?)',
            [usuario.id, codigoHash, expiraEn]
        );

        let previewUrl = null;
        try {
            const envio = await enviarCodigo2FA(usuario.correo, codigo, OTP_EXPIRA_MINUTOS);
            previewUrl = envio.previewUrl || null;
        } catch (errCorreo) {
            logger.error(`Error enviando el correo de 2FA a ${usuario.correo}: ${errCorreo.message}`);
        }

        await registrarEvento({ usuarioId: usuario.id, correoIntento: correoNormalizado, evento: '2fa_enviado', req });

        return res.status(200).json({
            ok: true,
            requiereDobleFactor: true,
            correo: usuario.correo,
            mensaje: 'Hemos enviado un código de verificación a tu correo.',
            previewUrl // solo viene relleno cuando EMAIL_MODE=ethereal (modo prueba)
        });
    } catch (err) {
        next(err);
    }
}

// ------------------------------------------------------------------
// POST /api/auth/verify-2fa  (paso 2: valida el codigo y crea la sesion)
// ------------------------------------------------------------------
async function verificarDobleFactor(req, res, next) {
    try {
        const { correo, codigo, recordar } = req.body || {};

        if (!correo || !codigo) {
            return res.status(400).json({ ok: false, mensaje: 'Ingresa el código de verificación.' });
        }

        const correoNormalizado = String(correo).trim().toLowerCase();
        const [usuarios] = await db.query('SELECT * FROM usuarios WHERE correo = ? LIMIT 1', [correoNormalizado]);
        const usuario = usuarios[0];

        if (!usuario) {
            return res.status(400).json({ ok: false, mensaje: 'Código inválido o expirado.' });
        }

        const [codigos] = await db.query(
            `SELECT * FROM codigos_2fa
             WHERE usuario_id = ? AND proposito = 'login' AND usado = 0
             ORDER BY id DESC LIMIT 1`,
            [usuario.id]
        );
        const registroCodigo = codigos[0];

        if (!registroCodigo || new Date(registroCodigo.expira_en) < new Date()) {
            await registrarEvento({ usuarioId: usuario.id, correoIntento: correoNormalizado, evento: '2fa_fallido', detalle: 'código expirado o inexistente', req });
            return res.status(400).json({ ok: false, mensaje: 'El código expiró o no es válido. Solicita uno nuevo iniciando sesión de nuevo.' });
        }

        if (registroCodigo.intentos >= OTP_MAX_INTENTOS) {
            await db.query('UPDATE codigos_2fa SET usado = 1 WHERE id = ?', [registroCodigo.id]);
            await registrarEvento({ usuarioId: usuario.id, correoIntento: correoNormalizado, evento: '2fa_fallido', detalle: 'máximo de intentos alcanzado', req });
            return res.status(400).json({ ok: false, mensaje: 'Superaste el número de intentos permitidos. Solicita un código nuevo.' });
        }

        const coincide = await compararHash(String(codigo).trim(), registroCodigo.codigo_hash);

        if (!coincide) {
            await db.query('UPDATE codigos_2fa SET intentos = intentos + 1 WHERE id = ?', [registroCodigo.id]);
            await registrarEvento({ usuarioId: usuario.id, correoIntento: correoNormalizado, evento: '2fa_fallido', detalle: 'código incorrecto', req });
            return res.status(401).json({ ok: false, mensaje: 'Código incorrecto.' });
        }

        await db.query('UPDATE codigos_2fa SET usado = 1 WHERE id = ?', [registroCodigo.id]);

        // Codigo correcto: se crea la sesion y se guarda en la BD
        const { token, hash } = generarTokenSesion();
        const horasSesion = recordar ? SESION_DIAS_RECORDAR * 24 : SESION_HORAS;
        const expiraEn = new Date(Date.now() + horasSesion * 60 * 60 * 1000);
        const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
        const userAgent = req.headers['user-agent'] || '';

        await db.query(
            'INSERT INTO sesiones (usuario_id, token_hash, ip, user_agent, expira_en) VALUES (?, ?, ?, ?, ?)',
            [usuario.id, hash, ip, userAgent, expiraEn]
        );

        await db.query('UPDATE usuarios SET ultimo_login = NOW(), correo_verificado = 1 WHERE id = ?', [usuario.id]);
        await registrarEvento({ usuarioId: usuario.id, correoIntento: correoNormalizado, evento: 'login_exitoso', req });

        res.cookie(NOMBRE_COOKIE, token, {
            httpOnly: true,
            sameSite: 'lax',
            secure: SECURE_COOKIES,
            maxAge: horasSesion * 60 * 60 * 1000,
            path: '/'
        });

        return res.status(200).json({
            ok: true,
            mensaje: '¡Inicio de sesión exitoso!',
            usuario: { nombre: usuario.nombre, correo: usuario.correo }
        });
    } catch (err) {
        next(err);
    }
}

// ------------------------------------------------------------------
// GET /api/auth/me
// ------------------------------------------------------------------
async function perfil(req, res) {
    return res.status(200).json({ ok: true, usuario: req.usuario });
}

// ------------------------------------------------------------------
// POST /api/auth/logout
// ------------------------------------------------------------------
async function logout(req, res, next) {
    try {
        if (req.sesionId) {
            await db.query('UPDATE sesiones SET revocado_en = NOW() WHERE id = ?', [req.sesionId]);
            await registrarEvento({ usuarioId: req.usuario.id, correoIntento: req.usuario.correo, evento: 'logout', req });
        }
        res.clearCookie(NOMBRE_COOKIE, {
            path: '/',
            secure: SECURE_COOKIES,
            sameSite: 'lax'
        });
        return res.status(200).json({ ok: true, mensaje: 'Sesión cerrada correctamente.' });
    } catch (err) {
        next(err);
    }
}

module.exports = { registrar, login, verificarDobleFactor, perfil, logout };
