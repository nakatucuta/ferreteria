require('dotenv').config();

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const authRoutes = require('./routes/authRoutes');
const logger = require('./utils/logger');

const app = express();
const PORT = process.env.PORT || 4000;
const FRONTEND_DIR = path.join(__dirname, '..', '..', 'fronted');
const LOGS_DIR = path.join(__dirname, '..', 'logs');
const isProduction = process.env.NODE_ENV === 'production';
const shouldEnforceHttps = isProduction ? process.env.FORCE_HTTPS !== 'false' : process.env.FORCE_HTTPS === 'true';
const CSRF_COOKIE_NAME = 'ferromax_csrf';

function generarTokenCsrf() {
    return crypto.randomBytes(32).toString('hex');
}

function fijarCookieCsrf(res, token) {
    res.cookie(CSRF_COOKIE_NAME, token, {
        httpOnly: false,
        sameSite: 'lax',
        secure: isProduction || process.env.FORCE_HTTPS === 'true',
        maxAge: 60 * 60 * 1000,
        path: '/'
    });
}

if (!fs.existsSync(LOGS_DIR)) fs.mkdirSync(LOGS_DIR, { recursive: true });

app.set('trust proxy', Number(process.env.TRUST_PROXY || 1));

app.use((req, res, next) => {
    const forwardedProto = req.headers['x-forwarded-proto'];
    const requestProto = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;
    const isSecureRequest = req.secure || (requestProto && requestProto.split(',')[0].trim().toLowerCase() === 'https');

    if (shouldEnforceHttps && !isSecureRequest) {
        const host = req.headers.host || 'localhost';
        return res.redirect(301, `https://${host}${req.originalUrl}`);
    }

    return next();
});

// --- Seguridad de cabeceras HTTP (ISO 27001 - A.8.26 seguridad de aplicaciones) ---
app.use(helmet({
    contentSecurityPolicy: false, // desactivado porque el front usa CDNs (Bootstrap, Vue, iconos)
    hsts: isProduction ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false
}));

// --- CORS ---
// Lo normal es entrar por http://localhost:4000 (este mismo servidor sirve
// el frontend), en cuyo caso el navegador ni siquiera aplica CORS por ser
// mismo origen. Esta configuración es un respaldo para dos casos:
//  1) el frontend se abre como archivo local (file://), cuyo Origin es "null"
//  2) el frontend se sirve desde otro puerto/origen (ej. Live Server)
// En ambos casos se acepta la petición y se refleja el origen recibido,
// necesario para poder usar cookies de sesión (credentials: true).
const origenesPermitidos = (process.env.FRONTEND_ORIGIN || 'http://localhost:4000')
    .split(',')
    .map((s) => s.trim());

app.use(cors({
    origin(origin, callback) {
        if (!origin || origin === 'null' || origenesPermitidos.includes(origin)) {
            return callback(null, true);
        }
        logger.error(`Origen bloqueado por CORS: ${origin}`);
        return callback(new Error('Origen no permitido por CORS'));
    },
    credentials: true
}));

app.use(express.json());
app.use(cookieParser());

app.get('/api/auth/csrf-token', (req, res) => {
    const token = generarTokenCsrf();
    fijarCookieCsrf(res, token);
    return res.json({ ok: true, csrfToken: token });
});

app.use('/api', (req, res, next) => {
    const metodo = (req.method || '').toUpperCase();
    const rutasExentas = [
        '/api/auth/login',
        '/api/auth/verify-2fa',
        '/auth/login',
        '/auth/verify-2fa'
    ];
    const urlActual = req.originalUrl || req.url || '';

    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(metodo) || rutasExentas.includes(urlActual)) {
        return next();
    }

    const tokenEnCabecera = req.headers['x-csrf-token'] || req.headers['X-CSRF-Token'];
    const tokenDeCookie = req.cookies ? req.cookies[CSRF_COOKIE_NAME] : null;
    const tokenCabecera = Array.isArray(tokenEnCabecera) ? tokenEnCabecera[0] : tokenEnCabecera;

    if (!tokenCabecera || !tokenDeCookie) {
        return res.status(403).json({ ok: false, mensaje: 'Token CSRF inválido o faltante.' });
    }

    const esperado = Buffer.from(tokenDeCookie);
    const recibido = Buffer.from(tokenCabecera);

    if (esperado.length !== recibido.length || !crypto.timingSafeEqual(esperado, recibido)) {
        return res.status(403).json({ ok: false, mensaje: 'Token CSRF inválido o faltante.' });
    }

    return next();
});

// --- Registro de peticiones HTTP en archivo (logs/access.log) ---
const accessLogStream = fs.createWriteStream(path.join(LOGS_DIR, 'access.log'), { flags: 'a' });
app.use(morgan('combined', { stream: accessLogStream }));
if (process.env.NODE_ENV !== 'production') {
    app.use(morgan('dev')); // también visible en consola durante desarrollo
}

// --- Frontend estático (misma app sirve /fronted) ---
app.use(express.static(FRONTEND_DIR));

// --- API de autenticación ---
app.use('/api/auth', authRoutes);

app.get('/api/health', (req, res) => res.json({ ok: true, servicio: 'ferromax-backend' }));

// 404 para rutas de API no encontradas
app.use('/api', (req, res) => {
    res.status(404).json({ ok: false, mensaje: 'Recurso no encontrado.' });
});

// Manejador de errores centralizado: nunca se exponen detalles internos al cliente,
// pero sí quedan documentados en logs/error.log para depuración.
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    logger.error(err);
    res.status(500).json({ ok: false, mensaje: 'Ocurrió un error inesperado. Intenta más tarde.' });
});

app.listen(PORT, () => {
    logger.info(`FERROMAX backend escuchando en http://localhost:${PORT}`);
    console.log(`\n🚀 FERROMAX backend escuchando en http://localhost:${PORT}`);
    console.log(`   Frontend disponible en http://localhost:${PORT}/login.html`);
    console.log(`   Logs en: ${LOGS_DIR}`);
});
