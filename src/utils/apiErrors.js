import Swal from "sweetalert2";

/**
 * Traduce un error de axios a algo que el usuario entienda.
 *
 * Los mensajes de los 422 YA vienen redactados en español desde el backend:
 * no se reescriben ni se traducen, se muestran tal cual.
 *
 * @param {Error}    error              error lanzado por el servicio
 * @param {object}   opciones.form      instancia de antd Form (opcional)
 * @param {string[]} opciones.campos    claves del backend que SÍ son Form.Item visibles.
 *                                      Las que no estén listadas van a un aviso, porque antd
 *                                      acepta setFields sobre un name inexistente y el mensaje
 *                                      se perdería en silencio.
 * @param {object}   opciones.mapaCampos renombres backend -> form, si no coinciden
 * @param {string}   opciones.titulo    título del aviso genérico
 */
export function manejarErrorApi(error, opciones = {}) {
    const {
        form = null,
        campos = [],
        mapaCampos = {},
        titulo = "No se pudo completar la operación"
    } = opciones;

    const status = error?.response?.status;
    const data = error?.response?.data;

    // El servidor no respondió (apagado, CORS, red caída)
    if (!error?.response) {
        Swal.fire(
            "Sin conexión",
            "No se pudo contactar con el servidor. Verifique que el backend esté en línea.",
            "error"
        );
        return;
    }

    // 422 — validación o regla de negocio: { error, detalles: { campo: [mensajes] } }
    // (los controladores nuevos usan el formato estándar de Laravel: { errors: { campo: [mensajes] } })
    const detallesValidacion = data?.detalles || data?.errors;
    if (status === 422 && detallesValidacion && typeof detallesValidacion === 'object') {
        const paraFormulario = [];
        const paraAviso = [];

        Object.entries(detallesValidacion).forEach(([campo, mensajes]) => {
            const texto = Array.isArray(mensajes) ? mensajes[0] : String(mensajes);
            const nombre = mapaCampos[campo] ?? campo;

            if (form && campos.includes(campo)) {
                paraFormulario.push({ name: nombre, errors: [texto] });
            } else {
                paraAviso.push(texto);
            }
        });

        if (paraFormulario.length) form.setFields(paraFormulario);

        if (paraAviso.length) {
            Swal.fire({
                icon: "warning",
                title: data.error || titulo,
                html: paraAviso.map(m => `<p style="margin:4px 0">${m}</p>`).join(""),
                confirmButtonColor: "#10b981"
            });
        }
        return;
    }

    // 404 — el texto para el usuario está en `mensaje`
    if (status === 404) {
        Swal.fire(
            data?.error || "No encontrado",
            data?.mensaje || "El recurso solicitado no existe o fue eliminado.",
            "error"
        );
        return;
    }

    // 403 — el usuario no tiene el permiso que pide la acción
    if (status === 403) {
        Swal.fire("Sin permiso", data?.message || "No tiene permiso para realizar esta acción.", "warning");
        return;
    }

    // 409 — conflicto de negocio con un mensaje para el usuario (p. ej. la persona ya juega en otro equipo)
    if (status === 409) {
        Swal.fire(data?.error || titulo, data?.mensaje || data?.message || "La operación no se puede realizar.", "warning");
        return;
    }

    // 401 — la sesión venció (el interceptor de ApiRest ya cerró la sesión local)
    if (status === 401) {
        Swal.fire("Sesión expirada", "Vuelva a iniciar sesión para continuar.", "warning");
        return;
    }

    // 500 y resto — `detalles` trae SQL: se loguea, nunca se muestra
    console.error("Error del servidor:", data?.detalles || error);
    Swal.fire(
        data?.error || titulo,
        "Ocurrió un error en el servidor. Intente nuevamente.",
        "error"
    );
}
