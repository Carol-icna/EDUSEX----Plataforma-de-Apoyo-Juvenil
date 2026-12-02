
// ==========================================
// EDUSEX - ADMINISTRACIÓN DE ARTÍCULOS
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    const supabase = window.edusexSupabase;

    // ELEMENTOS DEL FORMULARIO

    const formulario = document.getElementById("articleForm");
    const tituloInput = document.getElementById("articleTitle");
    const slugInput = document.getElementById("articleSlug");
    const descripcionInput = document.getElementById("articleDescription");
    const contenidoInput = document.getElementById("articleContent");
    const imagenInput = document.getElementById("articleImage");
    const categoriaInput = document.getElementById("articleCategory");
    const estadoInput = document.getElementById("articleStatus");

    // ELEMENTOS DEL LISTADO

    const lista = document.getElementById("articleList");
    const contador = document.getElementById("recordCount");
    const busqueda = document.getElementById("searchArticle");

    // MENSAJES Y BOTONES

    const mensaje = document.getElementById("statusMessage");
    const tituloFormulario = document.getElementById("formTitle");
    const botonGuardar = document.getElementById("saveArticleButton");
    const botonCancelar = document.getElementById("cancelEditButton");
    const botonCerrarSesion = document.getElementById("logoutButton");

    let usuarioActual = null;
    let articulos = [];
    let categorias = [];
    let articuloEditando = null;
    let guardando = false;

    // ======================================
    // MENSAJES
    // ======================================

    function mostrarMensaje(texto, tipo = "info") {
        mensaje.textContent = texto;
        mensaje.className = "status-message " + tipo;
    }

    function limpiarMensaje() {
        mensaje.textContent = "";
        mensaje.className = "status-message";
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
    // VERIFICAR ADMINISTRADOR
    // ======================================

    async function verificarAdministrador() {

        if (!supabase) {
            mostrarMensaje(
                "No se encontró la conexión con Supabase. Revisa supabase-config.js.",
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

        usuarioActual = sessionData.session?.user;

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
    // GENERAR SLUG AUTOMÁTICAMENTE
    // ======================================

    function generarSlug(texto) {

        return texto
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    let slugEditadoManualmente = false;

    tituloInput.addEventListener("input", () => {

        if (!slugEditadoManualmente) {
            slugInput.value = generarSlug(tituloInput.value);
        }

    });

    slugInput.addEventListener("input", () => {
        slugEditadoManualmente = true;
    });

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

        const { data, error } = await supabase
            .from("categories")
            .select("id, name")
            .order("name", { ascending: true });

        if (error) {
            console.error(error);

            mostrarMensaje(
                "No fue posible cargar las categorías. Revisa los permisos de Supabase.",
                "error"
            );

            return false;
        }

        categorias = data || [];

        categoriaInput.replaceChildren();

        const opcionInicial = crearElemento(
            "option",
            "Selecciona una categoría"
        );

        opcionInicial.value = "";

        categoriaInput.appendChild(opcionInicial);

        categorias.forEach(categoria => {

            const opcion = crearElemento(
                "option",
                categoria.name
            );

            opcion.value = categoria.id;

            categoriaInput.appendChild(opcion);
        });

        if (categorias.length === 0) {
            mostrarMensaje(
                "Primero registra al menos una categoría para poder crear artículos.",
                "info"
            );

            botonGuardar.disabled = true;
            return false;
        }

        botonGuardar.disabled = false;

        return true;
    }

    // ======================================
    // CARGAR ARTÍCULOS
    // ======================================

    async function cargarArticulos() {

        lista.replaceChildren(
            crearElemento(
                "div",
                "Cargando artículos...",
                "empty-state"
            )
        );

        const { data, error } = await supabase
            .from("content_items")
            .select(`
                id,
                title,
                slug,
                descripcion,
                content,
                image_url,
                category_id,
                author_id,
                status,
                created_at,
                updated_at
            `)
            .order("created_at", { ascending: false });

        if (error) {
            console.error(error);

            lista.replaceChildren(
                crearElemento(
                    "div",
                    "No fue posible cargar los artículos. Verifica los permisos de Supabase.",
                    "empty-state"
                )
            );

            contador.textContent = "Sin datos";

            return;
        }

        articulos = data || [];

        mostrarArticulos();
    }

    // ======================================
    // MOSTRAR ARTÍCULOS
    // ======================================

    function mostrarArticulos() {

        const termino = busqueda.value.trim().toLowerCase();

        const filtrados = articulos.filter(articulo => {

            const categoria = categorias.find(
                item => String(item.id) === String(articulo.category_id)
            );

            const nombreCategoria = categoria?.name || "";

            return (
                (articulo.title || "").toLowerCase().includes(termino) ||
                (articulo.descripcion || "").toLowerCase().includes(termino) ||
                (articulo.slug || "").toLowerCase().includes(termino) ||
                nombreCategoria.toLowerCase().includes(termino)
            );
        });

        contador.textContent =
            `${articulos.length} ${articulos.length === 1 ? "artículo" : "artículos"}`;

        lista.replaceChildren();

        if (filtrados.length === 0) {

            lista.appendChild(
                crearElemento(
                    "div",
                    termino
                        ? "No se encontraron artículos con esa búsqueda."
                        : "Todavía no hay artículos registrados.",
                    "empty-state"
                )
            );

            return;
        }

        filtrados.forEach(articulo => {

            const tarjeta = crearElemento(
                "article",
                "",
                "article-card"
            );

            // IMAGEN

            if (articulo.image_url) {

                const imagen = document.createElement("img");

                imagen.className = "article-image";
                imagen.alt = "Imagen del artículo " + articulo.title;
                imagen.loading = "lazy";

                imagen.addEventListener("error", () => {
                    imagen.remove();
                });

                imagen.src = articulo.image_url;

                tarjeta.appendChild(imagen);
            }

            // TÍTULO

            tarjeta.appendChild(
                crearElemento("h3", "📚 " + articulo.title)
            );

            // DESCRIPCIÓN

            tarjeta.appendChild(
                crearElemento(
                    "p",
                    articulo.descripcion || "Sin descripción disponible."
                )
            );

            // CATEGORÍA

            const categoria = categorias.find(
                item => String(item.id) === String(articulo.category_id)
            );

            const nombreCategoria = categoria
                ? categoria.name
                : "Categoría no disponible";

            const meta = crearElemento(
                "div",
                `🗂️ ${nombreCategoria}\n🔗 ${articulo.slug}\n📅 Creado: ${formatearFecha(articulo.created_at)}\n🔄 Actualizado: ${formatearFecha(articulo.updated_at)}`,
                "article-meta"
            );

            meta.style.whiteSpace = "pre-line";

            tarjeta.appendChild(meta);

            // ESTADO

            tarjeta.appendChild(
                crearElemento(
                    "span",
                    articulo.status || "Sin estado",
                    "article-status"
                )
            );

            // ACCIONES

            const acciones = crearElemento(
                "div",
                "",
                "article-actions"
            );

            const botonEditar = crearElemento(
                "button",
                "✏️ Editar",
                "btn btn-edit"
            );

            botonEditar.type = "button";

            botonEditar.addEventListener("click", () => {
                prepararEdicion(articulo);
            });

            const botonEliminar = crearElemento(
                "button",
                "🗑️ Eliminar",
                "btn btn-delete"
            );

            botonEliminar.type = "button";

            botonEliminar.addEventListener("click", () => {
                eliminarArticulo(articulo);
            });

            acciones.append(botonEditar, botonEliminar);

            tarjeta.appendChild(acciones);

            lista.appendChild(tarjeta);
        });
    }

    // ======================================
    // REGISTRAR O ACTUALIZAR ARTÍCULO
    // ======================================

    formulario.addEventListener("submit", async (evento) => {

        evento.preventDefault();

        if (guardando) return;

        limpiarMensaje();

        const titulo = tituloInput.value.trim();
        const slug = slugInput.value.trim() || generarSlug(titulo);
        const descripcion = descripcionInput.value.trim();
        const contenido = contenidoInput.value.trim();
        const imagen = imagenInput.value.trim();
        const categoriaId = categoriaInput.value;
        const estado = estadoInput.value;

        if (!titulo || !slug || !contenido || !categoriaId) {
            mostrarMensaje(
                "Completa los campos obligatorios.",
                "error"
            );

            return;
        }

        if (titulo.length > 200 || slug.length > 220 || descripcion.length > 1000) {
            mostrarMensaje(
                "Uno de los campos supera la longitud permitida.",
                "error"
            );

            return;
        }

        const categoriaExiste = categorias.some(
            categoria => String(categoria.id) === String(categoriaId)
        );

        if (!categoriaExiste) {
            mostrarMensaje(
                "Selecciona una categoría válida.",
                "error"
            );

            return;
        }

        if (imagen) {

            try {

                const url = new URL(imagen);

                if (!["https:", "http:"].includes(url.protocol)) {
                    throw new Error("URL no válida");
                }

            } catch {
                mostrarMensaje(
                    "La URL de la imagen no es válida.",
                    "error"
                );

                imagenInput.focus();
                return;
            }
        }

        const slugDuplicado = articulos.some(articulo =>
            (articulo.slug || "").toLowerCase() === slug.toLowerCase() &&
            String(articulo.id) !== String(articuloEditando)
        );

        if (slugDuplicado) {
            mostrarMensaje(
                "Ya existe un artículo con ese slug. Utiliza otro.",
                "error"
            );

            slugInput.focus();
            return;
        }

        const datosArticulo = {
            title: titulo,
            slug: slug,
            descripcion: descripcion || null,
            content: contenido,
            image_url: imagen || null,
            category_id: categoriaId,
            status: estado,
            updated_at: new Date().toISOString()
        };

        if (articuloEditando === null) {
            datosArticulo.author_id = usuarioActual.id;
        }

        guardando = true;
        botonGuardar.disabled = true;

        botonGuardar.textContent = articuloEditando !== null
            ? "Actualizando..."
            : "Guardando...";

        try {

            let resultado;

            if (articuloEditando !== null) {

                resultado = await supabase
                    .from("content_items")
                    .update(datosArticulo)
                    .eq("id", articuloEditando)
                    .select("id");

            } else {

                resultado = await supabase
                    .from("content_items")
                    .insert(datosArticulo)
                    .select("id");

            }

            if (resultado.error) {
                throw resultado.error;
            }

            if (!resultado.data || resultado.data.length === 0) {
                throw new Error(
                    "No se confirmó el cambio. Verifica los permisos de Supabase."
                );
            }

            const estabaEditando = articuloEditando !== null;

            limpiarFormulario();

            await cargarArticulos();

            mostrarMensaje(
                estabaEditando
                    ? "El artículo se actualizó correctamente. 💜"
                    : "El artículo se registró correctamente. 💜",
                "success"
            );

        } catch (error) {

            console.error(error);

            mostrarMensaje(
                "No fue posible guardar el artículo. " +
                (error.message || "Verifica la conexión y los permisos."),
                "error"
            );

        } finally {

            guardando = false;
            botonGuardar.disabled = false;

            botonGuardar.textContent = "💾 Guardar artículo";
        }

    });

    // ======================================
    // PREPARAR EDICIÓN
    // ======================================

    function prepararEdicion(articulo) {

        articuloEditando = articulo.id;

        tituloInput.value = articulo.title || "";
        slugInput.value = articulo.slug || "";
        descripcionInput.value = articulo.descripcion || "";
        contenidoInput.value = articulo.content || "";
        imagenInput.value = articulo.image_url || "";
        categoriaInput.value = articulo.category_id || "";

        // Mantener el estado actual del artículo.

        const estadoExistente = articulo.status || "published";

        const opcionExiste = Array.from(estadoInput.options).some(
            opcion => opcion.value === estadoExistente
        );

        if (!opcionExiste) {

            const opcion = crearElemento(
                "option",
                estadoExistente
            );

            opcion.value = estadoExistente;

            estadoInput.appendChild(opcion);
        }

        estadoInput.value = estadoExistente;

        tituloFormulario.textContent = "✏️ Editar artículo";

        botonGuardar.textContent = "💾 Actualizar artículo";

        botonCancelar.hidden = false;

        slugEditadoManualmente = true;

        limpiarMensaje();

        document.querySelector(".panel-card").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        tituloInput.focus();
    }

    // ======================================
    // LIMPIAR FORMULARIO
    // ======================================

    function limpiarFormulario() {

        formulario.reset();

        articuloEditando = null;

        tituloFormulario.textContent = "➕ Registrar nuevo artículo";

        botonGuardar.textContent = "💾 Guardar artículo";

        botonCancelar.hidden = true;

        slugEditadoManualmente = false;

        // Eliminar estados adicionales cargados al editar.

        Array.from(estadoInput.options).forEach(opcion => {

            if (opcion.value !== "published") {
                opcion.remove();
            }

        });

        estadoInput.value = "published";
    }

    botonCancelar.addEventListener("click", () => {

        limpiarFormulario();
        limpiarMensaje();

    });

    // ======================================
    // ELIMINAR ARTÍCULO
    // ======================================

    async function eliminarArticulo(articulo) {

        const confirmar = window.confirm(
            `¿Seguro que deseas eliminar el artículo "${articulo.title}"?\n\nEsta acción no se puede deshacer.`
        );

        if (!confirmar) return;

        mostrarMensaje(
            "Eliminando artículo...",
            "info"
        );

        try {

            const { data, error } = await supabase
                .from("content_items")
                .delete()
                .eq("id", articulo.id)
                .select("id");

            if (error) {
                throw error;
            }

            if (!data || data.length === 0) {
                throw new Error(
                    "No se confirmó la eliminación. Verifica los permisos de Supabase."
                );
            }

            if (String(articuloEditando) === String(articulo.id)) {
                limpiarFormulario();
            }

            await cargarArticulos();

            mostrarMensaje(
                "El artículo se eliminó correctamente.",
                "success"
            );

        } catch (error) {

            console.error(error);

            mostrarMensaje(
                "No fue posible eliminar el artículo. " +
                (error.message || "Verifica los permisos de Supabase."),
                "error"
            );

        }
    }

    // ======================================
    // BUSCADOR
    // ======================================

    busqueda.addEventListener("input", mostrarArticulos);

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

        const categoriasCargadas = await cargarCategorias();

        if (!categoriasCargadas) {
            lista.replaceChildren(
                crearElemento(
                    "div",
                    "No se pudieron preparar los artículos porque no fue posible cargar las categorías.",
                    "empty-state"
                )
            );

            return;
        }

        await cargarArticulos();

    } catch (error) {

        console.error(error);

        mostrarMensaje(
            "Ocurrió un error al iniciar la administración de artículos.",
            "error"
        );

    }

});
