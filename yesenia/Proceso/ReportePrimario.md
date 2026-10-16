✦ REPORTE DE AUDITORÍA Y PLAN DE FORTIFICACIÓN DE SEGURIDAD — PROYECTO FERROMAX

  Este documento presenta los resultados de la auditoría de seguridad realizada sobre el proyecto FERROMAX, un sistema de autenticación con doble factor
  (2FA) y auditoría alineada a ISO 27001.

  ---

  1. RESUMEN EJECUTIVO

  El proyecto presenta una base sólida de seguridad, implementando controles críticos como el hashing de contraseñas con bcrypt, protección contra fuerza
  bruta mediante bloqueo de cuentas y rate limiting, y un sistema de doble factor de autenticación (2FA) por correo electrónico. La arquitectura está
  bien estructurada y utiliza tecnologías modernas (Node.js/Express, Vue 3).

  Sin embargo, se han identificado deficiencias en la protección contra ataques de falsificación de solicitudes entre sitios (CSRF), la falta de una
  política de seguridad de contenido (CSP) activa y la ausencia de una gestión de expiración por inactividad en las sesiones. La mayoría de los riesgos
  son de nivel Medio y Bajo, lo que indica un nivel de madurez aceptable para una fase inicial, pero que requiere fortificación para un entorno de
  producción real.

  ---

  2. ARQUITECTURA ENCONTRADA

   * Nombre del Proyecto: FERROMAX (ferromax-backend).
   * Objetivo: Sistema de autenticación seguro (Registro, Login, 2FA) con auditoría.
   * Tecnologías Backend: Node.js, Express.
   * Tecnologías Frontend: HTML5, CSS3 (Bootstrap 5), JavaScript (Vue 3 - CDN).
   * Base de Datos: MySQL (MariaDB).
   * Arquitectura: Cliente-Servidor (SPA con Vue 3 consumiendo una API REST). El backend sirve tanto el API como los archivos estáticos del frontend.
   * Estructura Principal:
       * backend/src/server.js: Punto de entrada y configuración de middlewares de seguridad.
       * backend/src/controllers/authController.js: Lógica de negocio de autenticación.
       * backend/src/utils/security.js: Utilidades de criptografía y validación.
       * fronted/js/api.js: Cliente de comunicación con el backend.

  ---

  3. FLUJO DEL LOGIN REAL (TRAZABILIDAD)

   4. Formulario de Login: yesenia/fronted/login.html.
   5. Captura de Credenciales: yesenia/fronted/js/app.js (función handleSubmit).
   6. Recepción en Backend: POST /api/auth/login manejado por authController.js:login.
   7. Validación de Correo: Comprueba existencia en tabla usuarios. Si no existe, devuelve error genérico.
   8. Comprobación de Bloqueo: Verifica columna estado y bloqueado_hasta.
   9. Validación de Contraseña: Utiliza bcrypt.compare contra password_hash en la BD.
   10. Generación de 2FA: Si la contraseña es correcta, genera un código de 6 dígitos (crypto.randomInt), lo hashea y lo guarda en codigos_2fa.
   11. Envío de Código: Se envía vía SMTP (o Ethereal en desarrollo) mediante mailer.js.
   12. Verificación de 2FA: El usuario envía el código a POST /api/auth/verify-2fa (authController.js:verificarDobleFactor).
   13. Creación de Sesión: Si el código coincide y no ha expirado, se genera un token de 32 bytes, se hashea (SHA-256) y se guarda en la tabla sesiones.
   14. Establecimiento de Cookie: Se envía una cookie httpOnly llamada ferromax_sesion al cliente.

  ---

  15. HALLAZGOS DE SEGURIDAD

  A. Contraseñas
   * IMPLEMENTADO: Uso de bcryptjs con costo 12.
   * CUMPLE: Política de contraseñas robusta (min 8 caracteres, mayúsculas, minúsculas, números, caracteres especiales).
   * CUMPLE: No se almacenan en texto plano.

  B. Base de Datos
   * CUMPLE: Uso sistemático de consultas preparadas con mysql2.
   * IMPLEMENTADO — REQUIERE CORRECCIÓN: El script de configuración setup.js utiliza multipleStatements: true, lo cual es un riesgo si se usara en la
     conexión general de la aplicación (actualmente solo se usa en el setup).

  C. Variables de Entorno y Secretos
   * CUMPLE: Uso de .env para secretos. .gitignore correctamente configurado para evitar subirlos al repo.
   * NO IMPLEMENTADO: No hay un sistema de rotación de secretos.

  D. HTTPS y Transporte
   * IMPLEMENTADO — REQUIERE CORRECCIÓN: La cookie de sesión tiene el flag secure condicionado a NODE_ENV === 'production', pero no existe una
     redirección forzada de HTTP a HTTPS en server.js.

  E. Sesiones
   * CUMPLE: Tokens de sesión hasheados en BD. Flag httpOnly activo.
   * CUMPLE: Logout revoca la sesión en la base de datos.
   * NO IMPLEMENTADO: Falta expiración por inactividad (rolling session timeout). La sesión es válida hasta su expira_en fijo.

  F. Control de Acceso
   * CUMPLE: Middleware requerirSesion protege rutas sensibles.
   * NO DETERMINABLE: No se observa lógica de roles (Admin/User), todos los usuarios parecen tener los mismos privilegios.

  G. Middleware
   * CUMPLE: Uso de helmet, cors, express-rate-limit y manejador de errores centralizado.

  H. Fuerza Bruta
   * CUMPLE: Bloqueo de cuenta tras 5 intentos fallidos por 15 minutos. Rate limiting por IP activo.

  I. Mensajes de Error
   * CUMPLE: Mensajes genéricos en el login para evitar enumeración de usuarios.

  J. Logs y Auditoría
   * CUMPLE: Registro detallado en tabla historial_accesos y archivos .log mediante winston.

  K. CSRF
   * NO IMPLEMENTADO: No existe protección mediante tokens Anti-CSRF. Aunque la cookie es SameSite=Lax, no es suficiente para todas las superficies de
     ataque.

  L. XSS
   * CUMPLE: Vue 3 escapa automáticamente el contenido.
   * IMPLEMENTADO — REQUIERE CORRECCIÓN: CSP (Content Security Policy) está desactivado en helmet.

  ---

  5. CHECKLIST DE SEGURIDAD (MATRIZ DE CUMPLIMIENTO)

  ┌─────────┬────────────────────────┬──────────────┬───────────┬────────────────────┬────────────────────────────┬───────────────────────────────┐
  │ ID      │ Control                │ Estado       │ Severidad │ Ubicación          │ Problema                   │ Recomendación                 │
  ├─────────┼────────────────────────┼──────────────┼───────────┼────────────────────┼────────────────────────────┼───────────────────────────────┤
  │ SEC-001 │ Hashing de Contraseñas │ CUMPLE       │ -         │ security.js        │ Ninguno                    │ Mantener costo en 12+.        │
  │ SEC-002 │ SQL Injection          │ CUMPLE       │ -         │ authController.js  │ Ninguno                    │ Seguir usando placeholders.   │
  │ SEC-003 │ Protección CSRF        │ NO           │ MEDIO     │ server.js          │ Sin tokens de validación.  │ Implementar csurf o similar.  │
  │         │                        │ IMPLEMENTADO │           │                    │                            │                               │
  │ SEC-004 │ Seguridad de Cookies   │ CUMPLE       │ -         │ authController.js  │ Ninguno                    │ httpOnly y SameSite activos.  │
  │ SEC-005 │ HTTPS Forzado          │ NO           │ MEDIO     │ server.js          │ No redirige HTTP a HTTPS.  │ Agregar middleware de         │
  │         │                        │ IMPLEMENTADO │           │                    │                            │ redirección.                  │
  │ SEC-006 │ Content Security       │ NO           │ BAJO      │ server.js          │ CSP desactivado en Helmet. │ Configurar CSP para CDNs      │
  │         │ Policy                 │ IMPLEMENTADO │           │                    │                            │ usados.                       │
  │ SEC-007 │ Expiración por         │ NO           │ MEDIO     │ middleware/auth.js │ Sesión dura hasta 30 días  │ Implementar ultimo_acceso.    │
  │         │ Inactividad            │ IMPLEMENTADO │           │                    │ fija.                      │                               │
  │ SEC-008 │ Rate Limiting          │ CUMPLE       │ -         │ rateLimiter.js     │ Ninguno                    │ Configurado correctamente.    │
  │ SEC-009 │ Auditoría (ISO 27001)  │ CUMPLE       │ -         │ auditoria.js       │ Ninguno                    │ Registro de eventos completo. │
  │ SEC-010 │ Exposición de Secretos │ CUMPLE       │ -         │ .env               │ Ninguno                    │ Protegido por .gitignore.     │
  └─────────┴────────────────────────┴──────────────┴───────────┴────────────────────┴────────────────────────────┴───────────────────────────────┘
  ---

  6. VULNERABILIDADES CRÍTICAS Y ALTAS

  No se han detectado vulnerabilidades CRÍTICAS ni ALTAS en la implementación actual del código. El proyecto sigue buenas prácticas fundamentales. Los
  riesgos identificados son de impacto moderado.

  ---

  7. PLAN DE FORTIFICACIÓN (ORDENADO)

  FASE 1 — Infraestructura y Cabeceras
   8. Forzar HTTPS: Implementar redirección de tráfico HTTP a HTTPS en entornos de producción.
   9. Activar CSP: Configurar helmet.contentSecurityPolicy permitiendo únicamente los dominios de confianza (Bootstrap, Google Fonts, Vue).

  FASE 2 — Protección contra Ataques de Sesión
   10. Implementar Anti-CSRF: Agregar middleware para validación de tokens CSRF en todas las rutas POST.
   11. Expiración por Inactividad: Modificar la tabla sesiones para incluir ultimo_acceso y actualizar el middleware requerirSesion para invalidar
      sesiones inactivas (ej. 30 minutos).

  FASE 3 — Endurecimiento de Base de Datos
   12. Principio de Mínimo Privilegio: Asegurar que el usuario de la BD en producción no tenga permisos de DROP o TRUNCATE (fuera del alcance del código,
      pero recomendado).
   13. Limpieza de Sesiones: Crear una tarea programada (cron) para eliminar sesiones y códigos 2FA expirados de la base de datos.

  ---

  14. DEPENDENCIAS ENTRE TAREAS

   1 SEC-004 (Sesiones) -> Requiere actualización de esquema SQL (añadir columna)
   2 SEC-003 (CSRF) -> Requiere ajuste en `api.js` del frontend para enviar el token.

  ---

  15. CRITERIOS DE ACEPTACIÓN

   * HTTPS: Al intentar acceder por http://, el servidor debe redirigir a https://.
   * CSRF: Una solicitud POST desde un origen distinto o sin el token correspondiente debe fallar con un error 403.
   * CSP: La consola del navegador no debe mostrar errores de bloqueo de scripts legítimos, pero debe bloquear cualquier script externo no autorizado.
   * Inactividad: Un usuario debe ser redirigido al login si deja la aplicación abierta sin interactuar más del tiempo configurado.

  ---

  10. RECOMENDACIONES PARA EL AGENTE DE DESARROLLO

   11. CSRF: Utiliza una librería como csurf en el backend. Asegúrate de pasar el token al frontend mediante una cabecera personalizada o un campo oculto,
      y configura api.js para incluirlo en cada petición.
   12. CSP: No dejes contentSecurityPolicy: false. Define script-src, style-src y font-src específicamente para los CDNs utilizados (cdn.jsdelivr.net,
      fonts.googleapis.com, etc.).
   13. Sesiones: Al actualizar ultimo_acceso en la BD, hazlo de forma asíncrona para no penalizar el tiempo de respuesta de cada petición.

  ---

  14. RECOMENDACIONES PARA EL AGENTE AUDITOR (POST-IMPLEMENTACIÓN)

   * Verificar que la implementación de CSRF no bloquee el flujo de login legítimo (especialmente el paso del 2FA).
   * Validar que el bloqueo de cuenta (brute force) siga funcionando correctamente tras los cambios en el flujo de sesión.
   * Realizar una prueba de penetración básica sobre las cookies para confirmar que los flags Secure y HttpOnly se mantienen consistentes.