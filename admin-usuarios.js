
// EDUSEX - Administración de usuarios

document.addEventListener("DOMContentLoaded", async () => {

    const supabase = window.edusexSupabase;

    const adminName = document.getElementById("adminName");
    const totalUsuarios = document.getElementById("totalUsuarios");
    const userList = document.getElementById("userList");
    const statusMessage = document.getElementById("statusMessage");
    const searchUser = document.getElementById("searchUser");
    const logoutButton = document.getElementById("logoutButton");

    let usuarios = [];

    function mostrarEstado(mensaje) {
        statusMessage.textContent = mensaje;
    }

    function crearCelda(texto) {
        const celda = document.createElement("td");
        celda.textContent = texto || "No disponible";
        return celda;
    }

    function crearFila(usuario) {

        const fila = document.createElement("tr");

        const nombre = usuario.full_name || "Sin nombre";
        const correo = usuario.email || "Sin correo";
        const rol = usuario.role || "Sin rol";

        fila.appendChild(crearCelda(nombre));
        fila.appendChild(crearCelda(correo));

        const celdaRol = document.createElement("td");
        const etiqueta = document.createElement("span");

        etiqueta.className = "rol";

        if (rol === "admin") {
            etiqueta.classList.add("rol-admin");
            etiqueta.textContent = "Administrador";
        } else if (rol === "user") {
            etiqueta.classList.add("rol-user");
            etiqueta.textContent = "Usuario";
        } else {
            etiqueta.classList.add("rol-otro");
            etiqueta.textContent = rol;
        }

        celdaRol.appendChild(etiqueta);
        fila.appendChild(celdaRol);

        return fila;
    }

    function mostrarUsuarios(lista) {

        userList.replaceChildren();

        if (!lista || lista.length === 0) {

            const fila = document.createElement("tr");
            const celda = document.createElement("td");

            celda.colSpan = 3;
            celda.className = "sin-resultados";
            celda.textContent = "No se encontraron usuarios.";

            fila.appendChild(celda);
            userList.appendChild(fila);

            return;
        }

        const fragmento = document.createDocumentFragment();

        lista.forEach(usuario => {
            fragmento.appendChild(crearFila(usuario));
        });

        userList.appendChild(fragmento);
    }

    function filtrarUsuarios() {

        const busqueda = searchUser.value
            .trim()
            .toLowerCase();

        const filtrados = usuarios.filter(usuario => {

            const nombre = (usuario.full_name || "").toLowerCase();
            const correo = (usuario.email || "").toLowerCase();
            const rol = (usuario.role || "").toLowerCase();

            return (
                nombre.includes(busqueda) ||
                correo.includes(busqueda) ||
                rol.includes(busqueda)
            );
        });

        mostrarUsuarios(filtrados);

        mostrarEstado(
            `Mostrando ${filtrados.length} de ${usuarios.length} perfil(es).`
        );
    }

    async function verificarAdministrador() {

        if (!supabase) {
            mostrarEstado("No se pudo conectar con Supabase.");
            return false;
        }

        const { data: sessionData, error: sessionError } =
            await supabase.auth.getSession();

        if (sessionError) {
            console.error(sessionError);
            mostrarEstado("No fue posible verificar la sesión.");
            return false;
        }

        const usuarioActual = sessionData.session?.user;

        if (!usuarioActual) {
            window.location.replace("admin-login.html");
            return false;
        }

        const { data: perfil, error: perfilError } = await supabase
            .from("profiles")
            .select("full_name, role")
            .eq("id", usuarioActual.id)
            .maybeSingle();

        if (perfilError) {
            console.error("Error al consultar el perfil:", perfilError);
            mostrarEstado("No fue posible verificar tus permisos. Intenta recargar la página.");
            return false;
        }

        if (!perfil || perfil.role !== "admin") {
            await supabase.auth.signOut();
            window.location.replace("admin-login.html");
            return false;
        }

        adminName.textContent = perfil.full_name || "Administrador";

        return true;
    }

    async function cargarUsuarios() {

        mostrarEstado("Cargando usuarios...");

        const { data, error } = await supabase
            .from("profiles")
            .select("full_name, email, role")
            .order("full_name", { ascending: true });

        if (error) {
            console.error("Error al cargar usuarios:", error);

            mostrarEstado(
                "No fue posible cargar los usuarios. Revisa los permisos de la tabla profiles."
            );

            totalUsuarios.textContent = "--";
            return;
        }

        usuarios = data || [];

        totalUsuarios.textContent = usuarios.length;

        mostrarUsuarios(usuarios);

        mostrarEstado(
            `${usuarios.length} perfil(es) registrado(s).`
        );
    }

    searchUser.addEventListener("input", filtrarUsuarios);

    logoutButton.addEventListener("click", async () => {

        logoutButton.disabled = true;

        const { error } = await supabase.auth.signOut();

        if (error) {
            console.error("Error al cerrar sesión:", error);
            mostrarEstado("No fue posible cerrar la sesión. Intenta nuevamente.");
            logoutButton.disabled = false;
            return;
        }

        window.location.replace("admin-login.html");
    });

    try {

        const esAdministrador = await verificarAdministrador();

        if (!esAdministrador) return;

        await cargarUsuarios();

    } catch (error) {

        console.error("Error en administración de usuarios:", error);

        mostrarEstado(
            "Ocurrió un error al cargar el módulo de usuarios."
        );
    }

});
