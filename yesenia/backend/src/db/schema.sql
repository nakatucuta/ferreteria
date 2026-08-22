-- ============================================================
-- FERROMAX - Esquema de base de datos
-- Autenticacion, doble factor (2FA) y auditoria (ISO 27001)
-- ============================================================

CREATE DATABASE IF NOT EXISTS ferromax_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE ferromax_db;

-- ------------------------------------------------------------
-- Usuarios registrados
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    nombre              VARCHAR(120)  NOT NULL,
    correo              VARCHAR(190)  NOT NULL UNIQUE,
    password_hash       VARCHAR(255)  NOT NULL,
    correo_verificado   TINYINT(1)    NOT NULL DEFAULT 0,
    estado              ENUM('activo','bloqueado','inactivo') NOT NULL DEFAULT 'activo',
    intentos_fallidos   INT           NOT NULL DEFAULT 0,
    bloqueado_hasta     DATETIME      NULL,
    ultimo_login        DATETIME      NULL,
    creado_en           DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Codigos de doble factor de autenticacion (2FA por correo)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS codigos_2fa (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id   INT           NOT NULL,
    codigo_hash  VARCHAR(255)  NOT NULL,
    proposito    VARCHAR(30)   NOT NULL DEFAULT 'login',
    intentos     INT           NOT NULL DEFAULT 0,
    usado        TINYINT(1)    NOT NULL DEFAULT 0,
    expira_en    DATETIME      NOT NULL,
    creado_en    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_codigos2fa_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_codigos2fa_usuario (usuario_id, proposito, usado)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Sesiones activas (permiten cierre/revocacion desde la BD)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sesiones (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id    INT           NOT NULL,
    token_hash    VARCHAR(255)  NOT NULL UNIQUE,
    ip            VARCHAR(64),
    user_agent    VARCHAR(255),
    creado_en     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expira_en     DATETIME      NOT NULL,
    revocado_en   DATETIME      NULL,
    CONSTRAINT fk_sesiones_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_sesiones_usuario (usuario_id)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Historial / auditoria de accesos (registro, login, 2FA, bloqueos)
-- Requisito ISO 27001 (A.8.15 - Registro de eventos)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS historial_accesos (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id      INT NULL,
    correo_intento  VARCHAR(190),
    evento          VARCHAR(40) NOT NULL,
    detalle         VARCHAR(255),
    ip              VARCHAR(64),
    user_agent      VARCHAR(255),
    creado_en       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_historial_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id) ON DELETE SET NULL,
    INDEX idx_historial_correo (correo_intento),
    INDEX idx_historial_fecha (creado_en)
) ENGINE=InnoDB;
