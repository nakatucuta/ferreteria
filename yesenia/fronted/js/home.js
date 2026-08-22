/* ============================================================
   FERROMAX — Página protegida de inicio
   Verifica la sesión contra el backend antes de mostrar contenido.
   ============================================================ */

const { createApp } = Vue;

createApp({
    data() {
        return {
            cargando: true,
            cerrando: false,
            usuario: { nombre: '', correo: '' }
        };
    },

    methods: {
        async cerrarSesion() {
            this.cerrando = true;
            try {
                await AuthAPI.logout();
            } catch (e) {
                // aunque falle, igual se redirige al login
            } finally {
                window.location.href = 'login.html';
            }
        }
    },

    async mounted() {
        try {
            const respuesta = await AuthAPI.perfil();
            this.usuario = respuesta.usuario;
        } catch (err) {
            window.location.href = 'login.html';
            return;
        } finally {
            this.cargando = false;
        }
    }
}).mount('#app');
