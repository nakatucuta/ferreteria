/* ============================================================
   FERROMAX — Lógica de Login con Vue 3
   Flujo: 1) correo + contraseña  2) código de verificación (2FA)
   ============================================================ */

const { createApp } = Vue;

createApp({
    data() {
        return {
            paso: 'credenciales', // 'credenciales' | 'dosfa'

            form: {
                email: '',
                password: '',
                remember: false
            },
            showPassword: false,
            submitted: false,

            codigo: '',
            previewUrl: null,

            loading: false,
            alert: {
                show: false,
                type: '',   // 'success' | 'danger' | 'info'
                message: ''
            }
        };
    },

    computed: {
        emailError() {
            const value = this.form.email;
            if (!value) return 'El correo electrónico es obligatorio.';
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) return 'Ingresa un correo electrónico válido.';
            return '';
        },

        passwordError() {
            const value = this.form.password;
            if (!value) return 'La contraseña es obligatoria.';
            return '';
        },

        formIsValid() {
            return !this.emailError && !this.passwordError;
        },

        alertClass() {
            if (this.alert.type === 'success') return 'alert-success';
            if (this.alert.type === 'info') return 'alert-info';
            return 'alert-danger';
        }
    },

    methods: {
        async handleSubmit() {
            this.submitted = true;
            this.hideAlert();

            if (!this.formIsValid) {
                this.showAlert('danger', 'Por favor corrige los errores antes de continuar.');
                return;
            }

            this.loading = true;
            try {
                const respuesta = await AuthAPI.login({
                    correo: this.form.email,
                    password: this.form.password
                });

                if (this.form.remember) {
                    localStorage.setItem('ferromax_email', this.form.email);
                } else {
                    localStorage.removeItem('ferromax_email');
                }

                this.previewUrl = respuesta.previewUrl || null;
                this.paso = 'dosfa';
                this.showAlert('info', respuesta.mensaje || 'Hemos enviado un código a tu correo.');
            } catch (err) {
                this.showAlert('danger', err.message || 'No fue posible iniciar sesión.');
            } finally {
                this.loading = false;
            }
        },

        async handleVerificar() {
            this.hideAlert();

            if (!this.codigo || this.codigo.trim().length < 4) {
                this.showAlert('danger', 'Ingresa el código de verificación.');
                return;
            }

            this.loading = true;
            try {
                const respuesta = await AuthAPI.verificarCodigo({
                    correo: this.form.email,
                    codigo: this.codigo.trim(),
                    recordar: this.form.remember
                });

                this.showAlert('success', respuesta.mensaje || '¡Inicio de sesión exitoso!');

                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 1000);
            } catch (err) {
                this.showAlert('danger', err.message || 'Código incorrecto.');
            } finally {
                this.loading = false;
            }
        },

        volverACredenciales() {
            this.paso = 'credenciales';
            this.codigo = '';
            this.previewUrl = null;
            this.hideAlert();
        },

        showAlert(type, message) {
            this.alert = { show: true, type, message };
        },

        hideAlert() {
            this.alert.show = false;
        }
    },

    mounted() {
        const savedEmail = localStorage.getItem('ferromax_email');
        if (savedEmail) {
            this.form.email = savedEmail;
            this.form.remember = true;
        }
    }
}).mount('#app');
