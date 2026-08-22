/* ============================================================
   FERROMAX — Lógica de Registro con Vue 3
   ============================================================ */

const { createApp } = Vue;

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

createApp({
    data() {
        return {
            form: {
                nombre: '',
                correo: '',
                password: '',
                confirmarPassword: ''
            },
            showPassword: false,
            loading: false,
            submitted: false,
            registrado: false,
            alert: { show: false, type: '', message: '' }
        };
    },

    computed: {
        nombreError() {
            if (!this.form.nombre || this.form.nombre.trim().length < 2) {
                return 'Ingresa tu nombre completo.';
            }
            return '';
        },

        emailError() {
            const value = this.form.correo;
            if (!value) return 'El correo electrónico es obligatorio.';
            if (!EMAIL_REGEX.test(value)) return 'Ingresa un correo electrónico válido.';
            return '';
        },

        passwordError() {
            const value = this.form.password;
            if (!value) return 'La contraseña es obligatoria.';
            if (!PASSWORD_REGEX.test(value)) {
                return 'Debe tener mínimo 8 caracteres, mayúscula, minúscula, número y carácter especial.';
            }
            return '';
        },

        confirmarError() {
            if (!this.form.confirmarPassword) return 'Confirma tu contraseña.';
            if (this.form.confirmarPassword !== this.form.password) return 'Las contraseñas no coinciden.';
            return '';
        },

        formIsValid() {
            return !this.nombreError && !this.emailError && !this.passwordError && !this.confirmarError;
        },

        alertClass() {
            return this.alert.type === 'success' ? 'alert-success' : 'alert-danger';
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
                const respuesta = await AuthAPI.registrar({
                    nombre: this.form.nombre,
                    correo: this.form.correo,
                    password: this.form.password,
                    confirmarPassword: this.form.confirmarPassword
                });

                this.registrado = true;
                this.showAlert('success', (respuesta.mensaje || 'Registro exitoso.') + ' Redirigiendo al inicio de sesión...');

                setTimeout(() => {
                    window.location.href = 'login.html';
                }, 1800);
            } catch (err) {
                this.showAlert('danger', err.message || 'No fue posible completar el registro.');
            } finally {
                this.loading = false;
            }
        },

        showAlert(type, message) {
            this.alert = { show: true, type, message };
        },

        hideAlert() {
            this.alert.show = false;
        }
    }
}).mount('#app');
