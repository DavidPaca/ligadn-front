import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";

// ÚNICA fuente de verdad de las rutas del módulo Torneos.
// El backend NO devuelve URLs: devuelve `action` + los IDs, y aquí se traduce.
// Si las rutas cambian, se cambian SOLO en este archivo.
export const BASE_TORNEOS = "/admin/torneos";
export const RUTA_LISTADO = `${BASE_TORNEOS}/torneos-activos`;

export function resolverAccion(nav) {
    if (!nav || !nav.action) return RUTA_LISTADO;

    const { action, championship_id: id, championship_category_id: unitId } = nav;

    switch (action) {
        case 'go_championships':     return RUTA_LISTADO;
        case 'go_championship':      return `${BASE_TORNEOS}/${id}/categorias`;
        case 'configure_categories': return `${BASE_TORNEOS}/${id}/categorias`;
        case 'configure_unique':     return `${BASE_TORNEOS}/${id}/configurar`;
        case 'go_competition_unit':  return `${BASE_TORNEOS}/${id}/competencia/${unitId}`;
        case 'go_teams':             return `${BASE_TORNEOS}/${id}/competencia/${unitId}/equipos`;
        case 'go_fixture':           return `${BASE_TORNEOS}/${id}/competencia/${unitId}/fixture`;
        case 'go_standings':         return `${BASE_TORNEOS}/${id}/competencia/${unitId}/clasificacion`;
        case 'go_settings':          return `${BASE_TORNEOS}/${id}/competencia/${unitId}/configuracion`;
        default:                     return RUTA_LISTADO;
    }
}

// Módulos que el backend ya anuncia pero cuyos endpoints NO existen todavía.
//
// La clasificación por unidad de competencia sigue pendiente: `view_posiciones`
// agrega sobre todos los partidos del sistema, sin distinguir campeonato ni
// categoría. Se avisa en vez de navegar a una pantalla que mezclaría datos.
export const ACCIONES_EN_CONSTRUCCION = ['go_standings'];

export const esAccionEnConstruccion = (nav) =>
    !!nav && ACCIONES_EN_CONSTRUCCION.includes(nav.action);

export const mostrarModuloEnConstruccion = (titulo, detalle) =>
    Swal.fire({
        icon: "info",
        title: titulo || "Módulo en construcción",
        text: detalle || "Esta sección todavía no está disponible. Muy pronto podrás usarla.",
        confirmButtonText: "Entendido",
        confirmButtonColor: "#10b981"
    });

// Hook que consumen TODAS las pantallas del módulo.
// Ninguna pantalla debe volver a llamar a navigate() con una URL escrita a mano.
export function useNavegacionTorneos() {
    const navigate = useNavigate();

    const irA = (nav, opciones) => {
        if (!nav) return;
        if (esAccionEnConstruccion(nav)) {
            mostrarModuloEnConstruccion(nav.label);
            return;
        }
        navigate(resolverAccion(nav), opciones);
    };

    return { irA, resolverAccion };
}
