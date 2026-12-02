
document.addEventListener("DOMContentLoaded", async () => {

    // ==========================================
    // 1. CONEXIÓN CON SUPABASE
    // ==========================================

    const supabase = window.edusexSupabase;

    const form = document.getElementById("institutionForm");
    const directoryList = document.getElementById("directoryList");
    const recordCount = document.getElementById("recordCount");
    const statusMessage = document.getElementById("statusMessage");

    const formTitle = document.getElementById("formTitle");
    const saveButton = document.getElementById("saveButton");
    const cancelButton = document.getElementById("cancelButton");
    const logoutButton = document.getElementById("logoutButton");

    const fields = {
        institution_name: document.getElementById("institutionName"),
        description: document.getElementById("description"),
        phone: document.getElementById("phone"),
        email: document.getElementById("email"),
        address: document.getElementById("address"),
        website: document.getElementById("website")
    };

    let editingId = null;

    // ==========================================
    // 2. MENSAJES
    // ==========================================

    function showMessage(message, type = "error") {
        statusMessage.textContent = message;
        statusMessage.className = `status-message ${type}`;
    }

    function clearMessage() {
        statusMessage.textContent = "";
        statusMessage.className = "status-message";
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined && text !== null) {
            element.textContent = text;
        }

        return element;
    }

    // ==========================================
    // 3. VALIDAR SITIOS WEB
    // ==========================================

    function safeWebsite(value) {
        if (!value) return null;

        try {
            const url = new URL(value);

            if (!["https:", "http:"].includes(url.protocol)) {
                return null;
            }

            return url.href;

        } catch {
            return null;
        }
    }

    // ==========================================
    // 4. REINICIAR FORMULARIO
    // ==========================================

    function resetForm() {
        form.reset();

        editingId = null;

        formTitle.textContent = "Agregar institución";
        saveButton.textContent = "Guardar institución";
        saveButton.disabled = false;

        cancelButton.hidden = true;

        clearMessage();
    }

    // ==========================================
    // 5. OBTENER INFORMACIÓN DEL FORMULARIO
    // ==========================================

    function getFormData() {
        return {
            institution_name: fields.institution_name.value.trim(),
            description: fields.description.value.trim() || null,
            phone: fields.phone.value.trim() || null,
            email: fields.email.value.trim() || null,
            address: fields.address.value.trim() || null,
            website: fields.website.value.trim() || null
        };
    }

    // ==========================================
    // 6. VERIFICAR SESIÓN Y ROL ADMINISTRATIVO
    // ==========================================

    async function verifyAdmin() {

        if (!supabase) {
            throw new Error(
                "No se pudo conectar con Supabase. Revisa supabase-config.js."
            );
        }

        const { data: sessionData, error: sessionError } =
            await supabase.auth.getSession();

        if (sessionError) {
            throw new Error(
                "No fue posible verificar la sesión. Intenta nuevamente."
            );
        }

        if (!sessionData.session) {
            window.location.replace("admin-login.html");
            return false;
        }

        const user = sessionData.session.user;

        const { data: profile, error: profileError } =
            await supabase
                .from("profiles")
                .select("role")
                .eq("id", user.id)
                .single();

        // Si falla la consulta, no cerrar la sesión.
        if (profileError) {
            console.error("Error al consultar el perfil:", profileError);

            throw new Error(
                "No fue posible verificar tus permisos. Tu sesión permanece activa."
            );
        }

        // Si no existe perfil o no es administrador, denegar acceso.
        if (!profile || profile.role !== "admin") {

            await supabase.auth.signOut();

            alert(
                "Acceso denegado. No tienes permisos administrativos."
            );

            window.location.replace("admin-login.html");

            return false;
        }

        return true;
    }

    // ==========================================
    // 7. MOSTRAR INSTITUCIONES
    // ==========================================

    function renderInstitution(institution) {

        const card = createElement("article", "institution-card");

        card.appendChild(
            createElement("h3", "", institution.institution_name)
        );

        if (institution.description) {
            card.appendChild(
                createElement("p", "", institution.description)
            );
        }

        if (institution.phone) {
            card.appendChild(
                createElement("p", "", `Teléfono: ${institution.phone}`)
            );
        }

        if (institution.email) {
            card.appendChild(
                createElement("p", "", `Correo: ${institution.email}`)
            );
        }

        if (institution.address) {
            card.appendChild(
                createElement("p", "", `Dirección: ${institution.address}`)
            );
        }

        const website = safeWebsite(institution.website);

        if (website) {
            const link = createElement("a", "", "Visitar sitio web");

            link.href = website;
            link.target = "_blank";
            link.rel = "noopener noreferrer";

            card.appendChild(link);
        }

        const actions = createElement("div", "card-actions");

        const editButton = createElement(
            "button",
            "btn btn-edit",
            "Editar"
        );

        editButton.type = "button";

        editButton.addEventListener("click", () => {
            editInstitution(institution);
        });

        const deleteButton = createElement(
            "button",
            "btn btn-delete",
            "Eliminar"
        );

        deleteButton.type = "button";

        deleteButton.addEventListener("click", () => {
            deleteInstitution(institution, deleteButton);
        });

        actions.append(editButton, deleteButton);

        card.appendChild(actions);

        return card;
    }

    // ==========================================
    // 8. CARGAR DIRECTORIO
    // ==========================================

    async function loadInstitutions() {

        directoryList.replaceChildren();

        recordCount.textContent = "Cargando directorio...";

        try {

            const { data, error } = await supabase
                .from("help_directory")
                .select("*")
                .order("created_at", { ascending: false });

            if (error) {
                throw error;
            }

            recordCount.textContent =
                `${data.length} institución(es) registrada(s).`;

            if (!data || data.length === 0) {

                directoryList.appendChild(
                    createElement(
                        "p",
                        "empty-message",
                        "Todavía no hay instituciones registradas."
                    )
                );

                return;
            }

            const fragment = document.createDocumentFragment();

            data.forEach(institution => {
                fragment.appendChild(
                    renderInstitution(institution)
                );
            });

            directoryList.appendChild(fragment);

        } catch (error) {

            console.error("Error al cargar instituciones:", error);

            recordCount.textContent =
                "No se pudo cargar el directorio.";

            showMessage(
                "Ocurrió un problema al consultar las instituciones."
            );
        }
    }

    // ==========================================
    // 9. EDITAR INSTITUCIÓN
    // ==========================================

    function editInstitution(institution) {

        editingId = institution.id;

        Object.keys(fields).forEach(key => {
            fields[key].value = institution[key] || "";
        });

        formTitle.textContent = "Editar institución";
        saveButton.textContent = "Guardar cambios";

        cancelButton.hidden = false;

        clearMessage();

        form.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    // ==========================================
    // 10. ELIMINAR INSTITUCIÓN
    // ==========================================

    async function deleteInstitution(institution, button) {

        const confirmed = confirm(
            `¿Seguro que deseas eliminar "${institution.institution_name}"?`
        );

        if (!confirmed) return;

        button.disabled = true;
        button.textContent = "Eliminando...";

        try {

            const { error } = await supabase
                .from("help_directory")
                .delete()
                .eq("id", institution.id);

            if (error) {
                throw error;
            }

            if (editingId === institution.id) {
                resetForm();
            }

            await loadInstitutions();

            showMessage(
                "Institución eliminada correctamente.",
                "success"
            );

        } catch (error) {

            console.error("Error al eliminar:", error);

            showMessage(
                "No se pudo eliminar la institución. Intenta nuevamente."
            );

            button.disabled = false;
            button.textContent = "Eliminar";
        }
    }

    // ==========================================
    // 11. GUARDAR O ACTUALIZAR INSTITUCIÓN
    // ==========================================

    form.addEventListener("submit", async event => {

        event.preventDefault();

        clearMessage();

        const institutionData = getFormData();

        if (!institutionData.institution_name) {
            showMessage(
                "El nombre de la institución es obligatorio."
            );
            return;
        }

        if (
            institutionData.website &&
            !safeWebsite(institutionData.website)
        ) {
            showMessage(
                "Escribe una dirección web válida que comience con https:// o http://."
            );
            return;
        }

        const wasEditing = editingId !== null;

        saveButton.disabled = true;
        saveButton.textContent = "Guardando...";

        try {

            let result;

            if (wasEditing) {

                result = await supabase
                    .from("help_directory")
                    .update(institutionData)
                    .eq("id", editingId);

            } else {

                result = await supabase
                    .from("help_directory")
                    .insert([institutionData]);
            }

            if (result.error) {
                throw result.error;
            }

            resetForm();

            await loadInstitutions();

            showMessage(
                wasEditing
                    ? "Institución actualizada correctamente."
                    : "Institución agregada correctamente.",
                "success"
            );

        } catch (error) {

            console.error("Error al guardar institución:", error);

            showMessage(
                "No se pudo guardar la información. Intenta nuevamente."
            );

        } finally {

            saveButton.disabled = false;

            saveButton.textContent =
                editingId !== null
                    ? "Guardar cambios"
                    : "Guardar institución";
        }
    });

    // ==========================================
    // 12. CANCELAR EDICIÓN
    // ==========================================

    cancelButton.addEventListener("click", resetForm);

    // ==========================================
    // 13. CERRAR SESIÓN
    // ==========================================

    if (logoutButton) {

        logoutButton.addEventListener("click", async () => {

            const confirmed = confirm(
                "¿Deseas cerrar tu sesión?"
            );

            if (!confirmed) return;

            logoutButton.disabled = true;

            try {

                const { error } = await supabase.auth.signOut();

                if (error) {
                    throw error;
                }

                window.location.replace("admin-login.html");

            } catch (error) {

                console.error("Error al cerrar sesión:", error);

                alert(
                    "No se pudo cerrar la sesión. Intenta nuevamente."
                );

                logoutButton.disabled = false;
            }
        });
    }

    // ==========================================
    // 14. INICIAR PANEL
    // ==========================================

    try {

        const authorized = await verifyAdmin();

        if (authorized) {
            await loadInstitutions();
        }

    } catch (error) {

        console.error("Error al iniciar el directorio:", error);

        recordCount.textContent =
            "No fue posible iniciar el directorio.";

        showMessage(
            error.message || "Ocurrió un error al iniciar el panel."
        );
    }

});
