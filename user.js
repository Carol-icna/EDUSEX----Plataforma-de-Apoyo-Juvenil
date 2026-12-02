
// ==========================================
// EDUSEX - PANEL DE USUARIO
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    const supabaseClient = window.edusexSupabase;

    if (!supabaseClient) {
        alert("No se pudo conectar con EDUSEX. Verifica la configuración.");
        window.location.replace("user-login.html");
        return;
    }

    // 1. Comprobar sesión
    const { data: sessionData, error: sessionError } =
        await supabaseClient.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.replace("user-login.html");
        return;
    }

    const usuario = sessionData.session.user;

    // 2. Obtener perfil
    const { data: perfil, error } = await supabaseClient
        .from("profiles")
        .select("full_name, email, role")
        .eq("id", usuario.id)
        .single();

    if (error || !perfil) {
        alert(
            "No fue posible cargar tu perfil. " +
            "Verifica tu conexión e intenta iniciar sesión nuevamente."
        );
        return;
    }

    // 3. Impedir que un administrador use el panel de usuario
    if (perfil.role === "admin") {
        window.location.replace("admin.html");
        return;
    }

    if (perfil.role !== "user") {
        window.location.replace("user-login.html");
        return;
    }

    // 4. Mostrar información
    const nombre = perfil.full_name || "Usuario EduSex";
    const correo = perfil.email || usuario.email || "No registrado";

    const userName = document.getElementById("userName");
    const profileName = document.getElementById("profileName");
    const profileEmail = document.getElementById("profileEmail");

    if (userName) {
        userName.textContent = nombre;
    }

    if (profileName) {
        profileName.textContent = nombre;
    }

    if (profileEmail) {
        profileEmail.textContent = correo;
    }

    // 5. Cerrar sesión
    const logoutButton = document.getElementById("logoutButton");

    if (logoutButton) {
        logoutButton.addEventListener("click", async () => {

            const confirmar = confirm(
                "¿Deseas cerrar tu sesión de EDUSEX?"
            );

            if (!confirmar) return;

            logoutButton.disabled = true;

            const { error: logoutError } =
                await supabaseClient.auth.signOut();

            if (logoutError) {
                alert("No se pudo cerrar la sesión. Inténtalo nuevamente.");
                logoutButton.disabled = false;
                return;
            }

            window.location.replace("index.html");
        });
    }

});
