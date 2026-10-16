# Checklist de revisión por tarea

## 0. Baseline

**Qué revisar**

- Estado exacto del proyecto antes de comenzar.
    
- Estructura de carpetas.
    
- Dependencias y versiones.
    
- Configuración actual.
    
- Funcionamiento del login.
    
- Funcionamiento del 2FA.
    
- Funcionamiento de sesiones.
    
- Funcionamiento de frontend y backend.
    
- Estado de Git.
    
- Que exista un commit que represente el proyecto original.
    

**¿Por qué?**

Porque necesitamos tener un **punto de comparación**. Si después de 10 cambios algo deja de funcionar, podemos determinar qué cambio lo provocó y volver al estado anterior.

---

## 1. Forzar HTTPS

**Qué revisar**

- Si el servidor acepta HTTP.
    
- Si HTTP redirige automáticamente a HTTPS.
    
- Si las credenciales podrían enviarse mediante HTTP.
    
- Configuración de cookies `Secure`.
    
- Configuración de sesión.
    
- Configuración de proxy/reverse proxy si existe.
    
- Si hay URLs o recursos sensibles cargándose por HTTP.
    
- Diferencia entre entorno de desarrollo y producción.
    

**¿Por qué?**

Porque el login transmite información extremadamente sensible. HTTPS evita que las credenciales y los datos de sesión viajen expuestos por la red.

**Resultado esperado:**

```text
HTTP → HTTPS
```

y nunca:

```text
HTTP → login funcionando normalmente
```

El prompt utilizado:
[[Check 1]]

---
## 2. Activar CSP

**Qué revisar**

- Configuración de Helmet/CSP.
    
- Si CSP está desactivado.
    
- Scripts permitidos.
    
- Estilos permitidos.
    
- Fuentes.
    
- Imágenes.
    
- Conexiones/API.
    
- CDNs utilizados por Bootstrap u otras dependencias.
    
- `unsafe-inline`.
    
- `unsafe-eval`.
    
- Recursos externos innecesarios.
    

**¿Por qué?**

CSP reduce el impacto de ataques como XSS indicando al navegador **qué recursos puede ejecutar/cargar**.

Hay que configurarlo con cuidado para no romper Vue, Bootstrap o la aplicación.

---

## 3. Implementar CSRF

**Qué revisar**

- Qué solicitudes modifican información.
    
- POST/PUT/PATCH/DELETE.
    
- Cómo se autentican esas solicitudes.
    
- Cómo funcionan las cookies de sesión.
    
- Si actualmente existe token CSRF.
    
- Dónde debe generarse.
    
- Cómo lo recibe el frontend.
    
- Cómo lo valida el backend.
    
- Qué ocurre si falta.
    
- Qué ocurre si es incorrecto.
    

**¿Por qué?**

Para evitar que otra página consiga inducir al navegador de un usuario autenticado a realizar acciones en nuestra aplicación.

**Pruebas mínimas:**

```text
Token correcto → permitir
Sin token      → rechazar
Token falso    → rechazar
```

---

## 4. Verificar fuerza bruta

**Qué revisar**

- Número máximo de intentos.
    
- Tiempo de bloqueo.
    
- Rate limiting.
    
- Si el límite es por IP, usuario o ambos.
    
- Qué ocurre después de varios intentos.
    
- Si el contador puede evadirse fácilmente.
    
- Si los mensajes permiten descubrir usuarios existentes.
    
- Si el bloqueo afecta solamente al login o accidentalmente a toda la aplicación.
    

**¿Por qué?**

Para evitar que un atacante pueda probar miles de contraseñas automáticamente.

En el proyecto, según el reporte anterior, esta protección ya aparecía implementada; por eso aquí **primero verificamos y no reinventamos**.

---

## 5. Implementar timeout de sesión

**Qué revisar**

- Cuándo se crea la sesión.
    
- Qué variable identifica la última actividad.
    
- Tiempo máximo de inactividad.
    
- Tiempo máximo absoluto de sesión, si aplica.
    
- Qué ocurre al superar el tiempo.
    
- Si el servidor invalida realmente la sesión.
    
- Si el frontend detecta correctamente la expiración.
    
- Qué ocurre con una solicitud posterior a una sesión expirada.
    

**¿Por qué?**

Si alguien roba una sesión o deja una cuenta abierta, la sesión no debería permanecer válida indefinidamente.

El reporte encontró específicamente la ausencia de `ultimo_acceso`.

---

## 6. Auditar gestión de sesiones

**Qué revisar**

- Generación del ID de sesión.
    
- Regeneración después del login.
    
- Session fixation.
    
- Cookies.
    
- `HttpOnly`.
    
- `Secure`.
    
- `SameSite`.
    
- Logout.
    
- Invalidación.
    
- Expiración.
    
- Cambio de privilegios.
    
- Sesiones concurrentes.
    
- Exposición del ID de sesión.
    
- Si el ID aparece en logs.
    

**¿Por qué?**

La contraseña puede estar perfectamente protegida y aun así un atacante podría entrar si roba una sesión válida.

---

## 7. Auditar SQL Injection

**Qué revisar**

- Todas las consultas SQL.
    
- Especialmente login.
    
- Consultas con parámetros del usuario.
    
- Concatenación de strings.
    
- Template strings.
    
- `query()` frente a consultas preparadas.
    
- Parámetros.
    
- IDs recibidos desde URL.
    
- Filtros y búsquedas.
    

**¿Por qué?**

Una consulta construida incorrectamente puede permitir que datos proporcionados por el usuario sean interpretados como SQL.

**Regla:**

```text
Datos del usuario
        ↓
parámetros
        ↓
consulta preparada
```

No:

```text
Datos del usuario
        ↓
concatenación
        ↓
SQL
```

El reporte indica que las consultas de autenticación actuales ya utilizan consultas preparadas.

---

## 8. Corregir `multipleStatements`

**Qué revisar**

- Configuración de conexión MySQL/MariaDB.
    
- Dónde aparece `multipleStatements: true`.
    
- Si se usa solamente durante instalación/setup.
    
- Si está habilitado en la conexión normal de la aplicación.
    
- Qué código depende de esa opción.
    

**¿Por qué?**

Permitir múltiples sentencias puede aumentar las consecuencias de una consulta construida incorrectamente.

No significa:

> "`multipleStatements` = SQL Injection"

Sino:

> **Si existe otra vulnerabilidad de construcción de consultas, permitir múltiples sentencias puede aumentar el impacto.**

---

## 9. Mínimo privilegio BD

**Qué revisar**

- Usuario utilizado por la aplicación.
    
- Permisos `SELECT`.
    
- `INSERT`.
    
- `UPDATE`.
    
- `DELETE`.
    
- `DROP`.
    
- `ALTER`.
    
- `CREATE`.
    
- `GRANT`.
    
- Permisos administrativos.
    
- Diferencia entre usuario de desarrollo y producción.
    

**¿Por qué?**

Si la aplicación es comprometida, el atacante hereda los permisos de su usuario de BD.

Si la aplicación solamente necesita:

```text
SELECT
INSERT
UPDATE
DELETE
```

no debería tener innecesariamente:

```text
DROP
GRANT
CREATE USER
```

---

## 10. Limpieza de sesiones / 2FA

**Qué revisar**

- Sesiones expiradas.
    
- Códigos 2FA expirados.
    
- Códigos ya utilizados.
    
- Registros antiguos.
    
- Mecanismo de limpieza.
    
- Cron/job/tarea programada si aplica.
    
- Qué pasa si nunca se ejecuta la limpieza.
    

**¿Por qué?**

Una base de datos no debería acumular indefinidamente sesiones y códigos temporales.

Además, los códigos 2FA expirados no deberían permanecer disponibles innecesariamente.

---

## 11. Auditar `.env` / secretos

**Qué revisar**

- `.env`.
    
- `.gitignore`.
    
- Contraseñas.
    
- Claves API.
    
- Secretos JWT.
    
- Credenciales BD.
    
- Tokens.
    
- Variables hardcodeadas.
    
- Archivos de configuración.
    
- Historial Git.
    
- Archivos públicos.
    

**¿Por qué?**

Un secreto dentro del código o repositorio puede terminar expuesto a cualquier persona con acceso al proyecto.

**Importante:** `.env` no significa automáticamente "seguro". Hay que comprobar que **realmente no se exponga**.

---

## 12. Revisar rotación de secretos

**Qué revisar**

- Qué secretos existen.
    
- Cómo se cambian.
    
- Si pueden revocarse.
    
- Si existen secretos permanentes.
    
- Qué sucede si una clave se filtra.
    
- Cómo cambiar credenciales de BD.
    
- Cómo cambiar claves de sesión/JWT si existen.
    

**¿Por qué?**

La seguridad no consiste solamente en esconder un secreto; también necesitamos poder **reemplazarlo cuando se comprometa**.

Para un proyecto académico puede bastar con documentar el procedimiento si implementar rotación automática está fuera de alcance.

---

## 13. Auditar contraseñas

**Qué revisar**

- Algoritmo de hashing.
    
- Configuración/costo.
    
- `bcrypt` u otro mecanismo seguro.
    
- Que nunca se almacenen en texto plano.
    
- Que nunca se desencripten.
    
- Que nunca aparezcan en logs.
    
- Que nunca estén en `.env` como contraseñas de usuarios.
    
- Comparación mediante función segura.
    

**¿Por qué?**

Si alguien obtiene la BD, las contraseñas no deberían estar inmediatamente disponibles.

En el proyecto, esta parte ya fue reportada como correcta mediante bcrypt.

---

## 14. Auditar 2FA

**Qué revisar**

- Generación aleatoria del código.
    
- Longitud.
    
- Expiración.
    
- Un solo uso.
    
- Hash del código almacenado.
    
- Límite de intentos.
    
- Invalidación después de utilizarlo.
    
- Que no aparezca en logs.
    
- Que no se pueda saltar el segundo factor.
    
- Que no pueda reutilizarse.
    

**¿Por qué?**

2FA solamente aumenta realmente la seguridad si el segundo factor no puede ser reutilizado, adivinado o saltado.

El proyecto ya tiene un flujo de código de 6 dígitos almacenado mediante hash, según la auditoría previa.

---

## 15. Auditar autorización / roles

**Qué revisar**

- Roles existentes.
    
- Usuarios normales.
    
- Administradores.
    
- Middleware de autorización.
    
- Rutas administrativas.
    
- APIs administrativas.
    
- Verificación de permisos en backend.
    
- Acceso directo mediante URL.
    
- Manipulación de IDs.
    
- Escalada de privilegios.
    

**¿Por qué?**

**Autenticación ≠ autorización.**

Que el usuario haya iniciado sesión no significa que pueda hacer cualquier cosa.

```text
¿Quién eres?       → Autenticación
¿Qué puedes hacer? → Autorización
```

---

## 16. Auditar middleware

**Qué revisar**

- Middleware de sesión.
    
- Middleware de autenticación.
    
- Autorización.
    
- Helmet.
    
- CORS.
    
- Rate limiting.
    
- Manejo de errores.
    
- Validaciones comunes.
    
- Orden de ejecución de middleware.
    

**¿Por qué?**

Las reglas de seguridad que deben aplicarse a muchas rutas deberían estar centralizadas para evitar que un desarrollador olvide proteger una ruta.

---

## 17. Auditar validación de entradas

**Qué revisar**

- Login.
    
- Correo.
    
- Contraseña.
    
- Código 2FA.
    
- IDs.
    
- Parámetros.
    
- JSON.
    
- Query strings.
    
- Headers relevantes.
    
- Cookies.
    
- Longitudes.
    
- Tipos.
    
- Formatos.
    

**¿Por qué?**

Nunca debemos confiar en que:

> "El frontend ya lo validó."

El atacante puede enviar la solicitud directamente al backend.

Por eso:

```text
Frontend validation
       +
Backend validation
```

---

## 18. Auditar XSS

**Qué revisar**

- Datos ingresados por usuarios.
    
- Datos almacenados en BD.
    
- Renderizado HTML.
    
- `innerHTML`.
    
- `v-html`.
    
- JavaScript dinámico.
    
- Parámetros URL.
    
- Mensajes mostrados al usuario.
    
- Escape de HTML.
    
- CSP.
    

**¿Por qué?**

Un atacante podría introducir JavaScript que termine ejecutándose en el navegador de otro usuario.

---

## 19. Auditar exposición de información

**Qué revisar**

- `.env`.
    
- Logs.
    
- Errores.
    
- Stack traces.
    
- SQL.
    
- Rutas internas.
    
- Nombres de tablas.
    
- Credenciales.
    
- Tokens.
    
- IDs de sesión.
    
- Backups.
    
- Archivos temporales.
    
- Configuración.
    
- `console.log`.
    
- Modo debug.
    

**¿Por qué?**

Una vulnerabilidad no siempre consiste en "entrar al sistema". A veces consiste en que el sistema **le cuenta demasiado al atacante**.

---

## 20. Auditar logs

**Qué revisar**

- Login exitoso.
    
- Login fallido.
    
- Logout.
    
- Sesión expirada.
    
- Acceso denegado.
    
- Cambios sensibles.
    
- Errores.
    
- Eventos 2FA.
    
- Timestamp.
    
- Identificador del evento.
    
- Usuario afectado cuando corresponda.
    

**¿Por qué?**

Si ocurre un incidente, necesitamos poder reconstruir:

```text
¿Qué pasó?
¿Cuándo?
¿A qué usuario afectó?
¿Qué acción ocurrió?
```

El proyecto ya tiene mecanismos de auditoría/logging identificados.

---

## 21. Revisar secretos en logs

**Qué revisar**  
Buscar en todo el sistema:

```text
password
token
secret
api_key
session_id
authorization
cookie
2FA code
```

y comprobar que ninguno esté siendo registrado.

**¿Por qué?**

Un sistema puede proteger perfectamente la BD y luego guardar:

```text
LOGIN:
password=123456
token=ABC...
```

en un archivo `.log`.

Eso destruiría buena parte de las medidas anteriores.

---

## 22. Proteger logs

**Qué revisar**

- Ubicación de logs.
    
- Permisos.
    
- Accesibilidad desde navegador.
    
- Si Express puede servirlos accidentalmente.
    
- Si contienen información sensible.
    
- Quién puede leerlos.
    
- Quién puede modificarlos.
    
- Rotación.
    
- Retención.
    

**¿Por qué?**

Los logs son evidencia de seguridad. Un atacante no debería poder simplemente entrar a:

```text
/logs/app.log
```

y descargar todo.

---

## 23. Auditar estándares / estructura

**Qué revisar**

- Organización del proyecto.
    
- Convenciones de nombres.
    
- Separación frontend/backend.
    
- Dependencias.
    
- Autoloading si aplica.
    
- Código duplicado.
    
- Configuración.
    
- Documentación.
    
- Estándares de seguridad aplicables.
    
- OWASP.
    
- ISO/IEC 27001.
    
- Estándares de programación que realmente correspondan a la tecnología utilizada.
    

**¿Por qué?**

Aquí conectamos directamente con las notas de clase:

> **No basta con que funcione; debe existir una estructura y unos criterios de seguridad que podamos justificar.**

Y ojo con PSR-4: si el backend real es Node.js/Express, **no vamos a inventar una aplicación de PSR-4 donde no corresponde**.

---

## 24. Pruebas completas

Aquí dejamos de revisar cada control individualmente y probamos **el sistema completo**.

### Login

```text
Credenciales correctas
Credenciales incorrectas
Usuario inexistente
Muchos intentos
```

### 2FA

```text
Código correcto
Código incorrecto
Código expirado
Código reutilizado
Muchos intentos
```

### Sesiones

```text
Login
Logout
Inactividad
Sesión expirada
Acceso sin sesión
```

### Seguridad web

```text
CSRF
XSS
SQL Injection
HTTPS
CSP
Cookies
```

### Autorización

```text
Usuario → recurso normal
Usuario → recurso administrativo
Administrador → recurso administrativo
```

### Logs

```text
¿Se registra?
¿Se registra correctamente?
¿Se filtra algún secreto?
```

**¿Por qué?**

Porque una modificación puede hacer que el control individual pase, pero romper otra funcionalidad.

---

# 25. Auditoría final

Esta es la **última revisión y no debería modificar nada**.

El auditor recibe el proyecto terminado y pregunta:

```text
¿SEC-001 cumple?
¿SEC-002 cumple?
¿SEC-003 cumple?
...
¿SEC-024 cumple?
```

Pero además:

### 🔎 Revisar que NO haya regresiones

```text
Login → funciona
2FA → funciona
Sesión → funciona
Frontend → funciona
Backend → funciona
BD → funciona
```

### 🔎 Revisar que los cambios de IA sean trazables

Para cada cambio:

```text
¿Qué se modificó?
¿En qué archivo?
¿Por qué?
¿Qué problema solucionaba?
¿Qué prueba demuestra que funciona?
¿Qué agente lo hizo?
```

### 🔎 Revisar normas

Finalmente:

```text
ISO/IEC 27001
        +
OWASP
        +
Buenas prácticas de desarrollo
        +
Checklist del proyecto
```

Y el resultado final debería ser algo como:

|Tarea|Resultado|
|---|---|
|SEC-001 HTTPS|✅ CUMPLE|
|SEC-002 CSP|✅ CUMPLE|
|SEC-003 CSRF|✅ CUMPLE|
|SEC-004 Fuerza bruta|✅ CUMPLE|
|SEC-005 Timeout|✅ CUMPLE|
|...|...|
|SEC-024 Pruebas|✅ CUMPLE|
|**Auditoría final**|**✅ APROBADO**|

### La idea central

Lo que estamos construyendo no es simplemente:

**"25 cosas que una IA debe programar."**

Es:

**Auditar → identificar → justificar → modificar → probar → documentar → auditar nuevamente.**

Y eso encaja muchísimo mejor con la idea de tus notas de clase de que **ustedes deben saber qué está haciendo la IA, qué lenguaje utiliza, dónde están las consultas, dónde se hicieron los cambios y por qué se hicieron**, en lugar de confiar ciegamente en el código generado.