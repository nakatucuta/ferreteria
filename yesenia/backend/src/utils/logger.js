const path = require('path');
const winston = require('winston');

const LOGS_DIR = path.join(__dirname, '..', '..', 'logs');

// Registro de eventos en archivo (ademas de la auditoria en la tabla
// `historial_accesos`). Sirve para depurar y documentar errores del
// servidor aunque la base de datos no esté disponible.
// - logs/combined.log -> todo (info y superior)
// - logs/error.log    -> solo errores
// - logs/exceptions.log / rejections.log -> caídas no controladas
const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        winston.format.errors({ stack: true }),
        winston.format.printf(({ timestamp, level, message, stack }) => {
            return `${timestamp} [${level.toUpperCase()}] ${stack || message}`;
        })
    ),
    transports: [
        new winston.transports.File({ filename: path.join(LOGS_DIR, 'error.log'), level: 'error' }),
        new winston.transports.File({ filename: path.join(LOGS_DIR, 'combined.log') })
    ],
    exceptionHandlers: [
        new winston.transports.File({ filename: path.join(LOGS_DIR, 'exceptions.log') })
    ],
    rejectionHandlers: [
        new winston.transports.File({ filename: path.join(LOGS_DIR, 'rejections.log') })
    ]
});

// En desarrollo, también se muestra en consola para verlo en vivo.
if (process.env.NODE_ENV !== 'production') {
    logger.add(new winston.transports.Console({
        format: winston.format.combine(
            winston.format.colorize(),
            winston.format.printf(({ timestamp, level, message, stack }) => {
                return `${timestamp} [${level}] ${stack || message}`;
            })
        )
    }));
}

module.exports = logger;
