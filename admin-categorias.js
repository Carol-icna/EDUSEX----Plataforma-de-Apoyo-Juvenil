
// ==========================================
// EDUSEX - ADMINISTRACIÓN DE CATEGORÍAS
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    const supabase = window.edusexSupabase;

    const formulario = document.getElementById("categoryForm");
    const nombreInput = document.getElementById("categoryName");
    const descripcionInput = document.getElementById("categoryDescription");

    const lista = document.getElementById("categoryList");
    const contador = document.getElementById("recordCount");
    const busqueda = document.getElementById("searchCategory");

    const estado = document.getElementById("statusMessage");
    const tituloFormulario = document.getElementById("formTitle");

    const botonGuardar = document.getElementById("saveCategoryButton");
    const botonCancelar = document.getElementById("cancelEditButton");
    const botonCerrarSesion = document.getElementById("logoutButton");

    let categorias = [];
    let categoriaEditando = null;
    let guardando = false;

    // ======================================
    // MENSAJES
    // ======================================

    function mostrarMensaje(mensaje, tipo = "info") {
        estado.textContent = mensaje;
        estado.className = "status-message " + tipo;
    }

    function limpiarMensaje() {
        estado.textContent = "";
        estado.className = "status-message";
    }

    // ======================================
    // VERIFICAR ADMINISTRADOR
    // ======================================

    async function verificarAdministrador() {

        if (!supabase) {
            mostrarMensaje(
                "No se pudo conectar con Supabase. Revisa supabase-config.js.",
                "error"
            );
            return false;
        }

        const { data: sessionData, error: sessionError } =
            await supabase.auth.getSession();

        if (sessionError) {
            console.error(sessionError);

            mostrarMensaje(
                "No fue posible verificar tu sesión. Recarga la página.",
                "error"
            );

            return false;
        }

        const usuario = sessionData.session?.user;

        if (!usuario) {
            window.location.replace("admin-login.html");
            return false;
        }

        const { data: perfil, error: perfilError } = await supabase
            .from("profiles")
            .select("full_name, role")
            .eq("id", usuario.id)
            .maybeSingle();

        if (perfilError) {
            console.error(perfilError);

            mostrarMensaje(
                "No se pudo verificar tu perfil. Inténtalo nuevamente.",
                "error"
            );

            return false;
        }

        if (!perfil || perfil.role !== "admin") {
            await supabase.auth.signOut();
            window.location.replace("admin-login.html");
            return false;
        }

        document.getElementById("adminName").textContent =
            perfil.full_name || "Administrador";

        return true;
    }

    // ======================================
    // ELEMENTOS HTML SEGUROS
    // ======================================

    function crearElemento(tag, texto, clase = "") {
        const elemento = document.createElement(tag);

        elemento.textContent = texto;

        if (clase) {
            elemento.className = clase;
        }

        return elemento;
    }

    // ======================================
    // FORMATEAR FECHA
    // ======================================

    function formatearFecha(fecha) {

        if (!fecha) {
            return "Fecha no disponible";
        }

        const fechaValida = new Date(fecha);

        if (Number.isNaN(fechaValida.getTime())) {
            return "Fecha no disponible";
        }

        return fechaValida.toLocaleDateString("es-MX", {
            day: "2-digit",
            month: "long",
            year: "numeric"
        });
    }

    // ======================================
    // CARGAR CATEGORÍAS
    // ======================================

    async function cargarCategorias() {

        lista.replaceChildren(
            crearElemento(
                "div",
                "Cargando categorías...",
                "empty-state"
            )
        );

        const { data, error } = await supabase
            .from("categories")
            .select("id, name, description, created_at")
            .order("created_at", { ascending: false });

        if (error) {
            console.error(error);

            lista.replaceChildren(
                crearElemento(
                    "div",
                    "No fue posible cargar las categorías. Verifica los permisos de Supabase.",
                    "empty-state"
                )
            );

            contador.textContent = "Sin datos";
            return;
        }

        categorias = data || [];

        mostrarCategorias();
    }

    // ======================================
    // MOSTRAR CATEGORÍAS
    // ======================================

    function mostrarCategorias() {

        const termino = busqueda.value.trim().toLowerCase();

        const filtradas = categorias.filter(categoria => {

            const nombre = (categoria.name || "").toLowerCase();
            const descripcion = (categoria.description || "").toLowerCase();

            return nombre.includes(termino) ||
                   descripcion.includes(termino);
        });

        contador.textContent =
            `${categorias.length} ${categorias.length === 1 ? "categoría" : "categorías"}`;

        lista.replaceChildren();

        if (filtradas.length === 0) {

            const mensaje = termino
                ? "No se encontraron categorías con esa búsqueda."
                : "Todavía no hay categorías registradas.";

            lista.appendChild(
                crearElemento("div", mensaje, "empty-state")
            );

            return;
        }

        filtradas.forEach(categoria => {

            const tarjeta = crearElemento("article", "", "category-card");

            const titulo = crearElemento("h3", "🗂️ " + categoria.name);

            const descripcion = crearElemento(
                "p",
                categoria.description || "Sin descripción disponible."
            );

            const fecha = crearElemento(
                "div",
                "📅 Creada: " + formatearFecha(categoria.created_at),
                "category-date"
            );

            const acciones = crearElemento(
                "div",
                "",
                "category-actions"
            );

            const botonEditar = crearElemento(
                "button",
                "✏️ Editar",
                "btn btn-edit"
            );

            botonEditar.type = "button";

            botonEditar.addEventListener("click", () => {
                prepararEdicion(categoria);
            });

            const botonEliminar = crearElemento(
                "button",
                "🗑️ Eliminar",
                "btn btn-delete"
            );

            botonEliminar.type = "button";

            botonEliminar.addEventListener("click", () => {
                eliminarCategoria(categoria);
            });

            acciones.append(botonEditar, botonEliminar);

            tarjeta.append(
                titulo,
                descripcion,
                fecha,
                acciones
            );

            lista.appendChild(tarjeta);
        });
    }

    // ======================================
    // REGISTRAR / EDITAR CATEGORÍA
    // ======================================

    formulario.addEventListener("submit", async (evento) => {

        evento.preventDefault();

        if (guardando) return;

        limpiarMensaje();

        const nombre = nombreInput.value.trim();
        const descripcion = descripcionInput.value.trim();

        if (!nombre) {
            mostrarMensaje(
                "Escribe el nombre de la categoría.",
                "error"
            );
            nombreInput.focus();
            return;
        }

        if (nombre.length > 100 || descripcion.length > 1000) {
            mostrarMensaje(
                "Revisa la longitud de los campos.",
                "error"
            );
            return;
        }

        const duplicada = categorias.some(categoria =>
            categoria.name.trim().toLowerCase() === nombre.toLowerCase() &&
            categoria.id !== categoriaEditando
        );

        if (duplicada) {
            mostrarMensaje(
                "Ya existe una categoría con ese nombre.",
                "error"
            );
            return;
        }

        guardando = true;
        botonGuardar.disabled = true;

        botonGuardar.textContent = categoriaEditando
            ? "Actualizando..."
            : "Guardando...";

        try {

            let resultado;

            if (categoriaEditando !== null) {

                resultado = await supabase
                    .from("categories")
                    .update({
                        name: nombre,
                        description: descripcion || null
                    })
                    .eq("id", categoriaEditando)
                    .select("id");

            } else {

                resultado = await supabase
                    .from("categories")
                    .insert({
                        name: nombre,
                        description: descripcion || null
                    })
                    .select("id");

            }

            if (resultado.error) {
                throw resultado.error;
            }

            if (!resultado.data || resultado.data.length === 0) {
                throw new Error(
                    "No se confirmó el cambio. Revisa los permisos de Supabase."
                );
            }

            const estabaEditando = categoriaEditando !== null;

            limpiarFormulario();

            await cargarCategorias();

            mostrarMensaje(
                estabaEditando
                    ? "La categoría se actualizó correctamente. 💜"
                    : "La categoría se registró correctamente. 💜",
                "success"
            );

        } catch (error) {

            console.error(error);

            mostrarMensaje(
                "No fue posible guardar la categoría. " +
                (error.message || "Verifica la conexión y los permisos."),
                "error"
            );

        } finally {

            guardando = false;
            botonGuardar.disabled = false;

            botonGuardar.textContent = "💾 Guardar categoría";
        }

    });

    // ======================================
    // PREPARAR EDICIÓN
    // ======================================

    function prepararEdicion(categoria) {

        categoriaEditando = categoria.id;

        nombreInput.value = categoria.name || "";
        descripcionInput.value = categoria.description || "";

        tituloFormulario.textContent = "✏️ Editar categoría";

        botonGuardar.textContent = "💾 Actualizar categoría";

        botonCancelar.hidden = false;

        limpiarMensaje();

        document.querySelector(".panel-card").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        nombreInput.focus();
    }

    // ======================================
    // CANCELAR EDICIÓN
    // ======================================

    function limpiarFormulario() {

        formulario.reset();

        categoriaEditando = null;

        tituloFormulario.textContent = "➕ Registrar nueva categoría";

        botonGuardar.textContent = "💾 Guardar categoría";

        botonCancelar.hidden = true;
    }

    botonCancelar.addEventListener("click", () => {

        limpiarFormulario();
        limpiarMensaje();

    });

    // ======================================
    // ELIMINAR CATEGORÍA
    // ======================================

    async function eliminarCategoria(categoria) {

        const confirmar = window.confirm(
            `¿Seguro que deseas eliminar la categoría "${categoria.name}"?\n\nEsta acción no se puede deshacer.`
        );

        if (!confirmar) return;

        mostrarMensaje(
            "Eliminando categoría...",
            "info"
        );

        try {

            const { data, error } = await supabase
                .from("categories")
                .delete()
                .eq("id", categoria.id)
                .select("id");

            if (error) {
                throw error;
            }

            if (!data || data.length === 0) {
                throw new Error(
                    "No se confirmó la eliminación. Verifica los permisos de Supabase."
                );
            }

            if (categoriaEditando === categoria.id) {
                limpiarFormulario();
            }

            await cargarCategorias();

            mostrarMensaje(
                "La categoría se eliminó correctamente.",
                "success"
            );

        } catch (error) {

            console.error(error);

            mostrarMensaje(
                "No fue posible eliminar la categoría. " +
                (error.message || "Verifica los permisos de Supabase."),
                "error"
            );

        }
    }

    // ======================================
    // BUSCADOR
    // ======================================

    busqueda.addEventListener("input", mostrarCategorias);

    // ======================================
    // CERRAR SESIÓN
    // ======================================

    botonCerrarSesion.addEventListener("click", async () => {

        const confirmar = window.confirm(
            "¿Deseas cerrar tu sesión administrativa?"
        );

        if (!confirmar) return;

        botonCerrarSesion.disabled = true;
        botonCerrarSesion.textContent = "Cerrando sesión...";

        const { error } = await supabase.auth.signOut();

        if (error) {

            console.error(error);

            botonCerrarSesion.disabled = false;
            botonCerrarSesion.textContent = "↪ Cerrar sesión";

            mostrarMensaje(
                "No fue posible cerrar la sesión. Inténtalo nuevamente.",
                "error"
            );

            return;
        }

        window.location.replace("admin-login.html");

    });

    // ======================================
    // INICIALIZAR
    // ======================================

    try {

        const autorizado = await verificarAdministrador();

        if (!autorizado) return;

        await cargarCategorias();

    } catch (error) {

        console.error(error);

        mostrarMensaje(
            "Ocurrió un error al iniciar la administración de categorías.",
            "error"
        );

    }

});
