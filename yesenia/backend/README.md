# FERROMAX — Backend de autenticación

Backend en Node.js + Express + MySQL que da soporte al login/registro del
frontend (`../fronted`), con verificación en dos pasos (2FA) por correo y
registro de auditoría en base de datos, siguiendo lineamientos de **ISO/IEC 27001**.

## 1. Requisitos

- Node.js (ya instalado)
- MySQL/MariaDB corriendo (por ejemplo, el módulo MySQL de XAMPP)

## 2. Configuración

1. Revisa el archivo `.env` (ya viene creado con valores por defecto):
   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
   - `NODE_ENV`, `FORCE_HTTPS`, `TRUST_PROXY`, `FRONTEND_ORIGIN`
   - Si usas XAMPP, confirma el puerto real en `xampp\mysql\bin\my.ini`
     (sección `[mysqld]` → `port`); no siempre es el 3306 por defecto.
2. Instala las dependencias:
   ```
   npm install
   ```
3. Crea la base de datos y las tablas:
   ```
   npm run setup-db
   ```
4. Inicia el servidor:
   ```
   npm start
   ```
5. Abre el navegador en: **http://localhost:4000/login.html**
   (el mismo backend sirve el frontend, así no hay problemas de CORS/cookies).

### HTTPS en desarrollo vs producción

- Desarrollo local: por defecto se mantiene HTTP para que funcione sin certificado TLS real. (verificar con curl -I http://localhost:4010/login.html) (verificar como si estuvieramos en producccion NODE_ENV=production FORCE_HTTPS=true npm start)
- Producción: si `NODE_ENV=production` y `FORCE_HTTPS` no se desactiva, cualquier petición HTTP se redirige a HTTPS con un 301.
- Si hay un reverse proxy o balanceador que termina TLS antes de Express, debes configurar `TRUST_PROXY` con el número de proxies a confiar para que Express lea `X-Forwarded-Proto` correctamente.
- Si la aplicación se sirve directamente sobre HTTPS en producción, también debes tener un certificado válido y un servidor TLS real (Nginx/Apache/traefik, etc.). Este repositorio no incluye certificados ni un listener HTTPS real.

## 3. Doble factor de autenticación (2FA) por correo

Por defecto `EMAIL_MODE=ethereal`: se genera automáticamente un buzón de
prueba (no llega correo real a nadie). Cada vez que alguien inicia sesión,
la respuesta del login y la pantalla de "Verificar código" muestran un
enlace **"Ver correo de prueba con el código"** — ábrelo para leer el
código de 6 dígitos como si fuera tu bandeja de entrada real.

Para enviar correos reales a la bandeja del usuario:
1. En `.env` cambia `EMAIL_MODE=smtp`.
2. Completa `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`.
   - Con Gmail: activa la verificación en 2 pasos de esa cuenta de Google y
     genera una "Contraseña de aplicación" (myaccount.google.com/apppasswords);
     usa `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER=tu_correo@gmail.com`,
     `SMTP_PASSWORD=<contraseña de aplicación>`.
3. Reinicia el servidor.

## 4. Controles de seguridad implementados (alineados a ISO/IEC 27001)

| Control | Implementación |
|---|---|
| A.5.17 Información de autenticación | Contraseñas con `bcrypt` (costo 12), política de complejidad mínima |
| A.8.5 Autenticación segura | Doble factor de autenticación (2FA) por correo, un solo uso, expira en 5 min |
| Control de acceso / bloqueo de cuenta | Bloqueo temporal (15 min) tras 5 intentos fallidos |
| A.8.15 Registro de eventos (logging) | Tabla `historial_accesos`: registro, login, 2FA, bloqueos y cierres de sesión con IP y user-agent |
| Gestión de sesiones | Token aleatorio de 256 bits, se guarda solo su hash SHA-256 en `sesiones`, cookie `httpOnly`, revocable desde la BD |
| A.8.26 Seguridad de aplicaciones | Cabeceras seguras (`helmet`), límite de peticiones (`express-rate-limit`), consultas parametrizadas (sin inyección SQL) |
| Mínimo privilegio / secretos | Credenciales y `SESSION_SECRET` fuera del código, en `.env` (no se sube a git) |

**Pendiente recomendado para producción real:** servir todo por HTTPS,
usar un usuario de MySQL con privilegios limitados (no `root`), y agregar
recuperación de contraseña.

## 5. Registro de logs (archivos)

Además de la auditoría en la tabla `historial_accesos`, el servidor escribe
logs en disco, en la carpeta `backend/logs/` (no se sube a git):

| Archivo | Contenido |
|---|---|
| `access.log` | Toda petición HTTP recibida (método, ruta, código de respuesta, IP) |
| `combined.log` | Eventos generales del servidor (arranque, avisos, envío de correos) |
| `error.log` | Solo errores (excepciones atrapadas por el manejador central de errores) |
| `exceptions.log` | Excepciones no controladas que hubieran tumbado el proceso |
| `rejections.log` | Promesas rechazadas sin `catch` |

Revisa estos archivos ante cualquier falla para diagnosticar rápido sin
necesidad de tener la consola abierta.

## 6. Solución de problemas conocidos

### "Failed to fetch" al registrarse o iniciar sesión

**Causa:** el navegador abrió el HTML directamente desde el disco
(`file:///C:/.../register.html`, por ejemplo con doble clic) en lugar de a
través del backend (`http://localhost:4000/register.html`). Al ser un
origen distinto (`file://`), el navegador bloquea la petición al backend
por política de cookies/CORS entre orígenes, y el `fetch` nunca llega a
completarse.

**Solución aplicada:**
1. `js/api.js` detecta si la página se abrió como `file://` y redirige
   automáticamente a la misma página servida en `http://localhost:4000`.
2. El backend además acepta explícitamente peticiones con `Origin: null`
   (las que genera un archivo local), por si ese caso se presenta igual.
3. Si aun así no hay conexión (por ejemplo, el backend no está corriendo),
   ahora se muestra un mensaje claro: *"No se pudo conectar con el
   servidor..."* en vez del genérico "Failed to fetch".

**Cómo evitarlo:** siempre entra por `http://localhost:4000/login.html`
(o `/register.html`, `/index.html`) con el backend corriendo
(`npm start`), nunca abriendo el archivo `.html` directamente.

### El backend no conecta a MySQL (`ECONNREFUSED`)

**Causa:** el servicio de MySQL/MariaDB no está corriendo, o el puerto en
`.env` (`DB_PORT`) no coincide con el real. Si usas XAMPP, revisa
`xampp\mysql\bin\my.ini` → sección `[mysqld]` → `port` (no siempre es 3306).

**Solución:** inicia MySQL (por ejemplo desde el Panel de Control de XAMPP,
o ejecutando `xampp\mysql_start.bat`) y ajusta `DB_PORT` en `.env` si es
distinto de 3306.

## 7. Estructura de la base de datos

- `usuarios` — cuentas registradas (contraseña ya hasheada)
- `codigos_2fa` — códigos de verificación de un solo uso
- `sesiones` — sesiones activas/revocadas
- `historial_accesos` — auditoría de todo evento de autenticación

## 8. Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/auth/register` | Crea una cuenta |
| POST | `/api/auth/login` | Paso 1: valida correo/contraseña y envía el código 2FA |
| POST | `/api/auth/verify-2fa` | Paso 2: valida el código y crea la sesión |
| GET | `/api/auth/me` | Devuelve el usuario de la sesión actual |
| POST | `/api/auth/logout` | Cierra la sesión (la revoca en la BD) |
