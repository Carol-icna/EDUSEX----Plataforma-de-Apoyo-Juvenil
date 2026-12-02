
// ==========================================
// EDUSEX - PANEL ADMINISTRATIVO
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    // ======================================
    // 1. CONEXIÓN CON SUPABASE
    // ======================================

    const supabaseClient = window.edusexSupabase;

    const adminName = document.getElementById("adminName");
    const logoutButton = document.getElementById("logoutButton");

    if (!supabaseClient) {
        alert("No se pudo conectar con Supabase.");
        return;
    }

    // ======================================
    // 2. VERIFICAR SESIÓN
    // ======================================

    let usuario;

    try {

        const { data: sessionData, error: sessionError } =
            await supabaseClient.auth.getSession();

        if (sessionError) {
            console.error("Error al verificar la sesión:", sessionError);
            alert("No fue posible verificar tu sesión.");
            return;
        }

        if (!sessionData.session) {
            window.location.replace("admin-login.html");
            return;
        }

        usuario = sessionData.session.user;

    } catch (error) {

        console.error("Error inesperado al verificar la sesión:", error);

        alert("Ocurrió un problema al verificar tu sesión.");

        return;
    }

    // ======================================
    // 3. VERIFICAR ROL ADMINISTRATIVO
    // ======================================

    let perfil;

    try {

        const { data, error } = await supabaseClient
            .from("profiles")
            .select("full_name, email, role")
            .eq("id", usuario.id)
            .maybeSingle();

        if (error) {

            console.error("Error al consultar el perfil:", error);

            alert(
                "No fue posible verificar tus permisos. Intenta recargar la página."
            );

            return;
        }

        if (!data || data.role !== "admin") {

            await supabaseClient.auth.signOut();

            alert(
                "Acceso denegado. No tienes permisos administrativos."
            );

            window.location.replace("admin-login.html");

            return;
        }

        perfil = data;

    } catch (error) {

        console.error("Error inesperado al verificar el perfil:", error);

        alert("Ocurrió un problema al verificar tus permisos.");

        return;
    }

    // ======================================
    // 4. MOSTRAR NOMBRE DEL ADMINISTRADOR
    // ======================================

    if (adminName) {

        adminName.textContent =
            perfil.full_name || perfil.email || "Administrador";
    }

    // ======================================
    // 5. CONSULTAR ESTADÍSTICAS
    // ======================================

    async function contarRegistros(
        tabla,
        elemento,
        configurarConsulta = null
    ) {

        const destino = document.getElementById(elemento);

        if (!destino) return;

        destino.textContent = "...";

        try {

            let consulta = supabaseClient
                .from(tabla)
                .select("*", {
                    count: "exact",
                    head: true
                });

            if (typeof configurarConsulta === "function") {
                consulta = configurarConsulta(consulta);
            }

            const { count, error } = await consulta;

            if (error) {

                console.error(
                    `Error consultando ${tabla}:`,
                    error
                );

                destino.textContent = "--";

                return;
            }

            destino.textContent = count ?? 0;

        } catch (error) {

            console.error(
                `Error inesperado consultando ${tabla}:`,
                error
            );

            destino.textContent = "--";
        }
    }

    // ======================================
    // 6. CARGAR ESTADÍSTICAS DEL DASHBOARD
    // ======================================

    await Promise.all([

        // Artículos publicados
        contarRegistros(
            "content_items",
            "totalArticulos",
            consulta => consulta.eq("status", "published")
        ),

        // Categorías registradas
        contarRegistros(
            "categories",
            "totalCategorias"
        ),

        // Instituciones del directorio
        contarRegistros(
            "help_directory",
            "totalDirectorio"
        ),

        // Mensajes de contacto
        contarRegistros(
            "contact_messages",
            "totalContactos"
        )

    ]);

    // ======================================
    // 7. CONTADOR DE USUARIOS
    // ======================================

    const totalUsuarios = document.getElementById("totalUsuarios");

    if (totalUsuarios) {

        totalUsuarios.textContent = "--";

        console.info(
            "El contador de usuarios requiere una consulta administrativa segura."
        );
    }

    // ======================================
    // 8. CERRAR SESIÓN
    // ======================================

    if (logoutButton) {

        logoutButton.addEventListener("click", async () => {

            const confirmar = window.confirm(
                "¿Estás segura de que deseas cerrar sesión?"
            );

            if (!confirmar) return;

            logoutButton.disabled = true;

            try {

                const { error } =
                    await supabaseClient.auth.signOut();

                if (error) {

                    console.error(
                        "Error al cerrar sesión:",
                        error
                    );

                    alert("No se pudo cerrar la sesión.");

                    logoutButton.disabled = false;

                    return;
                }

                window.location.replace("admin-login.html");

            } catch (error) {

                console.error(
                    "Error inesperado al cerrar sesión:",
                    error
                );

                alert("Ocurrió un problema al cerrar sesión.");

                logoutButton.disabled = false;
            }

        });

    }

});
