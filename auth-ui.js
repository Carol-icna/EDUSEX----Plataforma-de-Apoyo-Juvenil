
// ==========================================
// EDUSEX - AUTENTICACION GENERAL
// Usuarios y administradores
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    const supabaseClient = window.edusexSupabase;

    if (!supabaseClient) {
        console.error("No existe la conexión con Supabase.");
        return;
    }

    // --------------------------------------
    // FUNCIONES GENERALES
    // --------------------------------------

    function mensaje(elemento, texto, tipo = "error") {
        if (!elemento) return;

        elemento.textContent = texto;
        elemento.style.color =
            tipo === "success" ? "#68097E" : "#E8675C";
    }

    function normalizarNombre(nombre) {
        return nombre.trim().replace(/\s+/g, " ");
    }

    async function obtenerPerfil(usuario) {

        const { data, error } = await supabaseClient
            .from("profiles")
            .select("id, full_name, email, role")
            .eq("id", usuario.id)
            .single();

        if (error) {
            console.error("Error al consultar perfil:", error);

            return {
                perfil: null,
                error
            };
        }

        return {
            perfil: data,
            error: null
        };
    }

    function redirigirPorRol(rol) {

        if (rol === "admin") {
            window.location.replace("admin.html");

        } else if (rol === "user") {
            window.location.replace("user-panel.html");
        }
    }

    // --------------------------------------
    // RECUPERAR ERRORES DE EDGE FUNCTIONS
    // --------------------------------------

    async function obtenerErrorFuncion(error, data) {

        if (data && typeof data.error === "string") {
            return data.error;
        }

        if (error?.context) {
            try {
                const respuesta = await error.context.clone().json();

                if (respuesta?.error) {
                    return respuesta.error;
                }

            } catch (e) {
                console.warn(
                    "No se pudo interpretar la respuesta de la función."
                );
            }
        }

        console.error("Detalle del error de Edge Function:", error);

        return error?.message ||
            "No se pudo comunicar con el servidor de acceso.";
    }

    // --------------------------------------
    // INICIO DE SESIÓN ADMINISTRATIVO
    // --------------------------------------

    async function iniciarSesionAdmin(email, password, elemento) {

        const { data, error } =
            await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

        if (error) {
            console.error("Error de acceso administrativo:", error);

            mensaje(
                elemento,
                "Correo o contraseña incorrectos."
            );

            return;
        }

        const resultado = await obtenerPerfil(data.user);

        // Si falla la consulta, conservar la sesión.
        if (resultado.error) {

            mensaje(
                elemento,
                "No fue posible verificar tus permisos. Intenta nuevamente."
            );

            return;
        }

        const perfil = resultado.perfil;

        // Si no existe perfil o no tiene rol administrativo.
        if (!perfil || perfil.role !== "admin") {

            await supabaseClient.auth.signOut();

            mensaje(
                elemento,
                "Esta cuenta no tiene permisos administrativos."
            );

            return;
        }

        mensaje(
            elemento,
            "¡Acceso correcto! Bienvenido a EduSex.",
            "success"
        );

        redirigirPorRol("admin");
    }

    // --------------------------------------
    // 1. FORMULARIO ADMINISTRATIVO
    // --------------------------------------

    const adminForm = document.getElementById("loginForm");

    if (adminForm) {

        const adminMessage = document.getElementById("mensaje");

        const adminButton =
            adminForm.querySelector('button[type="submit"]');

        adminForm.addEventListener("submit", async (event) => {

            event.preventDefault();

            const email =
                document.getElementById("email").value.trim();

            const password =
                document.getElementById("password").value;

            if (adminButton) {
                adminButton.disabled = true;
                adminButton.textContent = "Verificando...";
            }

            try {

                await iniciarSesionAdmin(
                    email,
                    password,
                    adminMessage
                );

            } catch (error) {

                console.error("Error administrativo:", error);

                mensaje(
                    adminMessage,
                    "Ocurrió un error al iniciar sesión."
                );

            } finally {

                if (adminButton) {
                    adminButton.disabled = false;
                    adminButton.textContent = "Iniciar sesión";
                }
            }
        });
    }

    // --------------------------------------
    // 2. INICIO DE SESIÓN DE USUARIO
    // NOMBRE COMPLETO + CONTRASEÑA
    // --------------------------------------

    const userLoginForm =
        document.getElementById("userLoginForm");

    if (userLoginForm) {

        const userMessage =
            document.getElementById("userMessage");

        const userButton =
            userLoginForm.querySelector('button[type="submit"]');

        userLoginForm.addEventListener("submit", async (event) => {

            event.preventDefault();

            const fullName = normalizarNombre(
                document.getElementById("userName").value
            );

            const password =
                document.getElementById("userPassword").value;

            if (!fullName || !password) {
                mensaje(
                    userMessage,
                    "Completa tu nombre y contraseña."
                );

                return;
            }

            if (userButton) {
                userButton.disabled = true;
                userButton.textContent = "Ingresando...";
            }

            try {

                console.info(
                    "EDUSEX: iniciando verificación de usuario."
                );

                const { data, error } =
                    await supabaseClient.functions.invoke(
                        "login-by-name",
                        {
                            body: {
                                fullName,
                                password
                            }
                        }
                    );

                if (error || !data || !data.session) {

                    const errorReal =
                        await obtenerErrorFuncion(error, data);

                    console.error(
                        "EDUSEX: error de acceso:",
                        error,
                        data
                    );

                    mensaje(userMessage, errorReal);

                    return;
                }

                // Establecer la sesión de Supabase.
                const {
                    data: sessionData,
                    error: sessionError
                } = await supabaseClient.auth.setSession({
                    access_token: data.session.access_token,
                    refresh_token: data.session.refresh_token
                });

                if (sessionError || !sessionData?.user) {

                    console.error(
                        "Error al establecer sesión:",
                        sessionError
                    );

                    mensaje(
                        userMessage,
                        "No se pudo establecer la sesión. Intenta nuevamente."
                    );

                    return;
                }

                // Comprobar el perfil.
                const resultado = await obtenerPerfil(sessionData.user);

                // No cerrar sesión si falla la consulta.
                if (resultado.error) {

                    mensaje(
                        userMessage,
                        "No fue posible verificar tu perfil. Intenta nuevamente."
                    );

                    return;
                }

                const perfil = resultado.perfil;

                if (!perfil || perfil.role !== "user") {

                    await supabaseClient.auth.signOut();

                    mensaje(
                        userMessage,
                        "Esta cuenta no tiene permisos de usuario."
                    );

                    return;
                }

                mensaje(
                    userMessage,
                    "¡Bienvenido a EduSex!",
                    "success"
                );

                redirigirPorRol("user");

            } catch (error) {

                console.error(
                    "Error de inicio de sesión:",
                    error
                );

                mensaje(
                    userMessage,
                    error.message ||
                    "Ocurrió un error al ingresar. Inténtalo nuevamente."
                );

            } finally {

                if (userButton) {
                    userButton.disabled = false;
                    userButton.textContent = "Iniciar sesión";
                }
            }
        });
    }

    // --------------------------------------
    // 3. REGISTRO DE USUARIOS
    // --------------------------------------

    const registerForm =
        document.getElementById("registerForm");

    if (registerForm) {

        const registerMessage =
            document.getElementById("registerMessage");

        const registerButton =
            registerForm.querySelector('button[type="submit"]');

        registerForm.addEventListener("submit", async (event) => {

            event.preventDefault();

            const fullName = normalizarNombre(
                document.getElementById("fullName").value
            );

            const email =
                document.getElementById("registerEmail").value.trim();

            const password =
                document.getElementById("registerPassword").value;

            const confirmPassword =
                document.getElementById("confirmPassword").value;

            // Validar nombre.
            if (fullName.length < 3) {

                mensaje(
                    registerMessage,
                    "Escribe tu nombre completo."
                );

                return;
            }

            // Validar correo.
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

                mensaje(
                    registerMessage,
                    "Escribe un correo válido."
                );

                return;
            }

            // Validar contraseña.
            if (password.length < 8) {

                mensaje(
                    registerMessage,
                    "La contraseña debe tener al menos 8 caracteres."
                );

                return;
            }

            // Confirmar contraseña.
            if (password !== confirmPassword) {

                mensaje(
                    registerMessage,
                    "Las contraseñas no coinciden."
                );

                return;
            }

            if (registerButton) {
                registerButton.disabled = true;
                registerButton.textContent = "Creando cuenta...";
            }

            try {

                const { data, error } =
                    await supabaseClient.auth.signUp({

                        email,
                        password,

                        options: {
                            data: {
                                full_name: fullName
                            }
                        }
                    });

                if (error) {

                    console.error("Error en registro:", error);

                    mensaje(
                        registerMessage,
                        error.message || "No se pudo crear la cuenta."
                    );

                    return;
                }

                if (!data.user) {

                    mensaje(
                        registerMessage,
                        "No se recibió la información de la cuenta."
                    );

                    return;
                }

                console.log(
                    "Usuario registrado correctamente:",
                    data.user.id
                );

                if (data.session) {

                    // Verificar el perfil antes de redirigir.
                    const resultado = await obtenerPerfil(data.user);

                    if (resultado.error) {

                        mensaje(
                            registerMessage,
                            "Tu cuenta fue creada, pero no pudimos verificar tu perfil. Intenta iniciar sesión más tarde."
                        );

                        return;
                    }

                    const perfil = resultado.perfil;

                    if (!perfil || perfil.role !== "user") {

                        await supabaseClient.auth.signOut();

                        mensaje(
                            registerMessage,
                            "No fue posible validar el perfil de usuario."
                        );

                        return;
                    }

                    mensaje(
                        registerMessage,
                        "¡Tu cuenta fue creada correctamente!",
                        "success"
                    );

                    window.location.replace("user-panel.html");

                } else {

                    mensaje(
                        registerMessage,
                        "Cuenta creada. Revisa tu correo si necesitas confirmar tu registro y después inicia sesión.",
                        "success"
                    );
                }

            } catch (error) {

                console.error("Error inesperado en registro:", error);

                mensaje(
                    registerMessage,
                    error.message ||
                    "No se pudo completar el registro."
                );

            } finally {

                if (registerButton) {
                    registerButton.disabled = false;
                    registerButton.textContent = "Crear cuenta";
                }
            }
        });
    }

});
