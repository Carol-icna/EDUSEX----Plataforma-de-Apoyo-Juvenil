
// EDUSEX - Administración de mensajes de contacto

document.addEventListener("DOMContentLoaded", async () => {

    const supabase = window.edusexSupabase;

    const adminName = document.getElementById("adminName");
    const totalMensajes = document.getElementById("totalMensajes");
    const totalPendientes = document.getElementById("totalPendientes");
    const totalAtendidos = document.getElementById("totalAtendidos");
    const messagesList = document.getElementById("messagesList");
    const statusMessage = document.getElementById("statusMessage");
    const searchMessage = document.getElementById("searchMessage");
    const filterStatus = document.getElementById("filterStatus");
    const logoutButton = document.getElementById("logoutButton");

    let mensajes = [];
    let operacionEnCurso = false;

    function mostrarEstado(mensaje) {
        statusMessage.textContent = mensaje;
    }

    function normalizarEstado(estado) {
        return estado === "atendido" ? "atendido" : "pendiente";
    }

    function formatearFecha(fecha) {

        if (!fecha) return "Fecha no disponible";

        const fechaValida = new Date(fecha);

        if (Number.isNaN(fechaValida.getTime())) {
            return "Fecha no disponible";
        }

        return fechaValida.toLocaleString("es-MX", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    }

    function crearElemento(tag, texto, clase) {

        const elemento = document.createElement(tag);

        elemento.textContent = texto;

        if (clase) {
            elemento.className = clase;
        }

        return elemento;
    }

    function actualizarEstadisticas() {

        const pendientes = mensajes.filter(
            mensaje => normalizarEstado(mensaje.status) === "pendiente"
        ).length;

        const atendidos = mensajes.filter(
            mensaje => normalizarEstado(mensaje.status) === "atendido"
        ).length;

        totalMensajes.textContent = mensajes.length;
        totalPendientes.textContent = pendientes;
        totalAtendidos.textContent = atendidos;
    }

    function crearTarjeta(mensaje) {

        const tarjeta = document.createElement("article");
        tarjeta.className = "mensaje-card";

        const estado = normalizarEstado(mensaje.status);

        const etiqueta = crearElemento(
            "span",
            estado === "atendido" ? "Atendido" : "Pendiente",
            "etiqueta"
        );

        if (estado === "atendido") {
            etiqueta.style.background = "#E5F5E9";
            etiqueta.style.color = "#27713B";
        }

        tarjeta.appendChild(etiqueta);

        tarjeta.appendChild(
            crearElemento("h3", mensaje.subject || "Sin asunto")
        );

        tarjeta.appendChild(
            crearElemento(
                "p",
                "👤 " + (mensaje.name || "Sin nombre"),
                "mensaje-dato"
            )
        );

        const correo = document.createElement("p");
        correo.className = "mensaje-dato";

        correo.appendChild(
            document.createTextNode("✉️ ")
        );

        if (mensaje.email) {

            const enlaceCorreo = document.createElement("a");

            enlaceCorreo.textContent = mensaje.email;
            enlaceCorreo.href = "mailto:" + mensaje.email;
            enlaceCorreo.style.color = "var(--morado)";
            enlaceCorreo.style.overflowWrap = "anywhere";

            correo.appendChild(enlaceCorreo);

        } else {

            correo.appendChild(
                document.createTextNode("Sin correo")
            );
        }

        tarjeta.appendChild(correo);

        tarjeta.appendChild(
            crearElemento(
                "p",
                "📅 " + formatearFecha(mensaje.created_at),
                "mensaje-dato"
            )
        );

        tarjeta.appendChild(
            crearElemento(
                "div",
                mensaje.message || "Sin contenido.",
                "mensaje-contenido"
            )
        );

        const acciones = document.createElement("div");
        acciones.className = "mensaje-acciones";

        const botonEstado = document.createElement("button");

        botonEstado.type = "button";
        botonEstado.className = "btn";

        botonEstado.textContent = estado === "atendido"
            ? "Marcar pendiente"
            : "Marcar atendido";

        botonEstado.style.background = "#EEE5F8";
        botonEstado.style.color = "#5D2780";

        botonEstado.addEventListener("click", () => {

            cambiarEstado(
                mensaje.id,
                estado === "atendido" ? "pendiente" : "atendido",
                botonEstado
            );

        });

        const botonEliminar = document.createElement("button");

        botonEliminar.type = "button";
        botonEliminar.className = "btn btn-eliminar";
        botonEliminar.textContent = "🗑 Eliminar";

        botonEliminar.addEventListener("click", () => {
            eliminarMensaje(mensaje.id, botonEliminar);
        });

        acciones.appendChild(botonEstado);
        acciones.appendChild(botonEliminar);

        tarjeta.appendChild(acciones);

        return tarjeta;
    }

    function mostrarMensajes(lista) {

        messagesList.replaceChildren();

        if (!lista || lista.length === 0) {

            messagesList.appendChild(
                crearElemento(
                    "p",
                    "No hay mensajes que coincidan con tu búsqueda.",
                    "sin-resultados"
                )
            );

            return;
        }

        const fragmento = document.createDocumentFragment();

        lista.forEach(mensaje => {
            fragmento.appendChild(crearTarjeta(mensaje));
        });

        messagesList.appendChild(fragmento);
    }

    function filtrarMensajes() {

        const busqueda = searchMessage.value
            .trim()
            .toLowerCase();

        const estadoSeleccionado = filterStatus.value;

        const filtrados = mensajes.filter(mensaje => {

            const nombre = (mensaje.name || "").toLowerCase();
            const correo = (mensaje.email || "").toLowerCase();
            const asunto = (mensaje.subject || "").toLowerCase();
            const contenido = (mensaje.message || "").toLowerCase();

            const coincideBusqueda =
                nombre.includes(busqueda) ||
                correo.includes(busqueda) ||
                asunto.includes(busqueda) ||
                contenido.includes(busqueda);

            const coincideEstado =
                !estadoSeleccionado ||
                normalizarEstado(mensaje.status) === estadoSeleccionado;

            return coincideBusqueda && coincideEstado;
        });

        mostrarMensajes(filtrados);

        mostrarEstado(
            `Mostrando ${filtrados.length} de ${mensajes.length} mensaje(s).`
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

            console.error("Error al consultar perfil:", perfilError);

            mostrarEstado(
                "No fue posible verificar tus permisos. Intenta recargar."
            );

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

    async function cargarMensajes() {

        mostrarEstado("Cargando mensajes...");

        const { data, error } = await supabase
            .from("contact_messages")
            .select("id, name, email, subject, message, status, created_at")
            .order("created_at", { ascending: false });

        if (error) {

            console.error("Error al cargar mensajes:", error);

            mostrarEstado(
                "No fue posible cargar los mensajes. Revisa los permisos de la tabla contact_messages."
            );

            totalMensajes.textContent = "--";
            totalPendientes.textContent = "--";
            totalAtendidos.textContent = "--";

            return;
        }

        mensajes = data || [];

        actualizarEstadisticas();
        filtrarMensajes();
    }

    async function cambiarEstado(id, nuevoEstado, boton) {

        if (operacionEnCurso) return;

        operacionEnCurso = true;
        boton.disabled = true;

        const textoOriginal = boton.textContent;
        boton.textContent = "Actualizando...";

        try {

            const { data, error } = await supabase
                .from("contact_messages")
                .update({ status: nuevoEstado })
                .eq("id", id)
                .select("id");

            if (error) {
                throw error;
            }

            if (!data || data.length === 0) {

                mostrarEstado(
                    "No se pudo confirmar la actualización del mensaje. Revisa los permisos."
                );

                boton.textContent = textoOriginal;
                boton.disabled = false;

                return;
            }

            const mensaje = mensajes.find(item => item.id === id);

            if (mensaje) {
                mensaje.status = nuevoEstado;
            }

            actualizarEstadisticas();
            filtrarMensajes();

            mostrarEstado(
                "Estado del mensaje actualizado correctamente."
            );

        } catch (error) {

            console.error("Error al actualizar estado:", error);

            mostrarEstado(
                "No se pudo actualizar el estado del mensaje."
            );

            boton.textContent = textoOriginal;
            boton.disabled = false;

        } finally {

            operacionEnCurso = false;
        }
    }

    async function eliminarMensaje(id, boton) {

        if (operacionEnCurso) return;

        const confirmar = window.confirm(
            "¿Estás segura de que deseas eliminar este mensaje? Esta acción no se puede deshacer."
        );

        if (!confirmar) return;

        operacionEnCurso = true;
        boton.disabled = true;

        const textoOriginal = boton.textContent;
        boton.textContent = "Eliminando...";

        try {

            const { data, error } = await supabase
                .from("contact_messages")
                .delete()
                .eq("id", id)
                .select("id");

            if (error) {
                throw error;
            }

            if (!data || data.length === 0) {

                mostrarEstado(
                    "No se pudo confirmar la eliminación. Revisa los permisos."
                );

                boton.textContent = textoOriginal;
                boton.disabled = false;

                return;
            }

            mensajes = mensajes.filter(
                mensaje => mensaje.id !== id
            );

            actualizarEstadisticas();
            filtrarMensajes();

            mostrarEstado("Mensaje eliminado correctamente.");

        } catch (error) {

            console.error("Error al eliminar mensaje:", error);

            mostrarEstado(
                "No se pudo eliminar el mensaje. Revisa los permisos de la tabla."
            );

            boton.textContent = textoOriginal;
            boton.disabled = false;

        } finally {

            operacionEnCurso = false;
        }
    }

    searchMessage.addEventListener("input", filtrarMensajes);
    filterStatus.addEventListener("change", filtrarMensajes);

    logoutButton.addEventListener("click", async () => {

        if (!supabase) {
            mostrarEstado("No se pudo conectar con Supabase.");
            return;
        }

        logoutButton.disabled = true;

        const { error } = await supabase.auth.signOut();

        if (error) {

            console.error("Error al cerrar sesión:", error);

            mostrarEstado(
                "No fue posible cerrar la sesión. Intenta nuevamente."
            );

            logoutButton.disabled = false;

            return;
        }

        window.location.replace("admin-login.html");
    });

    try {

        const esAdministrador = await verificarAdministrador();

        if (!esAdministrador) return;

        await cargarMensajes();

    } catch (error) {

        console.error("Error en administración de contactos:", error);

        mostrarEstado(
            "Ocurrió un error al cargar el módulo de contactos."
        );
    }

});
