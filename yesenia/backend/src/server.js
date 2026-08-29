require('dotenv').config();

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
