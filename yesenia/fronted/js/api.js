/* ============================================================
   FERROMAX — Cliente de la API de autenticación
   ============================================================ */

// Si esta página se abrió como archivo local (file:///... , por ejemplo
// haciendo doble clic en el .html), el navegador bloquea las peticiones
// al backend (CORS / cookies entre orígenes) y todo falla con
// "Failed to fetch". Para evitarlo, se redirige automáticamente a la
// misma página servida por el backend en http://localhost:4000.
if (window.location.protocol === 'file:') {
    const pagina = window.location.pathname.split(/[\\/]/).pop() || 'login.html';
    window.location.replace('http://localhost:4000/' + pagina);
}

// Como el backend sirve este mismo frontend (misma URL/puerto),
// las rutas relativas ("/api/...") funcionan sin configurar nada.
// Si algún día sirves el frontend en otro origen, cambia esta constante
// por la URL completa del backend, ej: 'http://localhost:4000'
const API_BASE_URL = '';
const RUTAS_SIN_CSRF = ['/api/auth/login', '/api/auth/verify-2fa'];
let csrfTokenEnMemoria = null;

async function obtenerTokenCsrf() {
    if (csrfTokenEnMemoria) {
        return csrfTokenEnMemoria;
    }

    const respuesta = await fetch(API_BASE_URL + '/api/auth/csrf-token', {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/json' }
    });

    const datos = await respuesta.json().catch(() => null);

    if (!respuesta.ok || !datos || !datos.csrfToken) {
        throw new Error('No se pudo obtener el token CSRF del servidor.');
    }

    csrfTokenEnMemoria = datos.csrfToken;
    return csrfTokenEnMemoria;
}

async function apiFetch(ruta, opciones = {}) {
    const metodo = (opciones.method || 'GET').toUpperCase();
    const requiereCsrf = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(metodo) && !RUTAS_SIN_CSRF.includes(ruta);
    const headers = { ...((opciones.headers && typeof opciones.headers === 'object') ? opciones.headers : {}) };

    if (requiereCsrf) {
        headers['X-CSRF-Token'] = await obtenerTokenCsrf();
    }

    if (opciones.body !== undefined) {
        headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    }

    let respuesta;
    try {
        respuesta = await fetch(API_BASE_URL + ruta, {
            method: metodo,
            headers,
            credentials: 'include', // envía/recibe la cookie de sesión y el token CSRF
            body: opciones.body ? JSON.stringify(opciones.body) : undefined
        });
    } catch (errorDeRed) {
        // "Failed to fetch": el servidor no respondió (no está corriendo,
        // se abrió el archivo directamente sin pasar por el servidor, etc.)
        throw new Error(
            'No se pudo conectar con el servidor. Verifica que el backend esté ' +
            'corriendo (npm start) y que estés accediendo desde http://localhost:4000.'
        );
    }

    let datos = null;
    try {
        datos = await respuesta.json();
    } catch (e) {
        datos = null;
    }

    if (!respuesta.ok) {
        const error = new Error((datos && datos.mensaje) || 'Ocurrió un error inesperado.');
        error.status = respuesta.status;
        error.datos = datos;
        throw error;
    }

    return datos;
}

const AuthAPI = {
    registrar: (payload) => apiFetch('/api/auth/register', { method: 'POST', body: payload }),
    login: (payload) => apiFetch('/api/auth/login', { method: 'POST', body: payload }),
    verificarCodigo: (payload) => apiFetch('/api/auth/verify-2fa', { method: 'POST', body: payload }),
    perfil: () => apiFetch('/api/auth/me'),
    logout: () => apiFetch('/api/auth/logout', { method: 'POST' })
};
