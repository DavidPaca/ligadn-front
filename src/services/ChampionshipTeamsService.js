import apiRest from './ApiRest';

// Inscripciones equipo <-> unidad de competencia (tabla `championship_teams`).
//
// OJO con los dos `status` parecidos del contrato:
//   - `equipos.estado`          -> 'V' vigente | 'E' eliminado        (el equipo global)
//   - `championship_teams.status` -> 'A' | 'I' | 'E' | 'D' | 'R'      (la inscripción)
// No son el mismo catálogo aunque se llamen casi igual.

export const ESTADOS_DENTRO = ['A', 'I'];

const getChampionshipTeams = async () => {
    try {
        // Devuelve TODAS las inscripciones del sistema en estado A o I:
        // no acepta filtro por unidad, así que el filtrado es del lado del cliente.
        const response = await apiRest.get('/championship-team');
        return response.data;
    } catch (error) {
        console.error("Error al obtener las inscripciones:", error);
        throw error;
    }
};

const createChampionshipTeam = async (data) => {
    try {
        const response = await apiRest.post('/championship-team-create', data);
        return response.data;
    } catch (error) {
        console.error("Error al inscribir el equipo:", error);
        throw error;
    }
};

const updateChampionshipTeam = async (championship_team_id, data) => {
    try {
        const response = await apiRest.post(`/championship-team-update/${championship_team_id}`, data);
        return response.data;
    } catch (error) {
        console.error("Error al actualizar la inscripción:", error);
        throw error;
    }
};

// "Eliminar" es un cambio de estado, no un borrado: por defecto 'R' (retirado).
const deleteChampionshipTeam = async (championship_team_id, status = 'R') => {
    try {
        const response = await apiRest.post(`/championship-team-delete/${championship_team_id}`, { status });
        return response.data;
    } catch (error) {
        console.error("Error al retirar el equipo:", error);
        throw error;
    }
};

// Las inscripciones de UNA unidad de competencia.
// El endpoint no filtra, así que se filtra aquí y se normaliza la forma:
// el backend anida el equipo en `equipo`, pero no siempre trae todos los campos.
const getTeamsByUnit = async (championship_category_id) => {
    const inscripciones = await getChampionshipTeams();
    const unitId = Number(championship_category_id);

    return (Array.isArray(inscripciones) ? inscripciones : [])
        .filter(item => Number(item.championship_category_id) === unitId)
        .filter(item => ESTADOS_DENTRO.includes(item.status));
};

export {
    getChampionshipTeams,
    getTeamsByUnit,
    createChampionshipTeam,
    updateChampionshipTeam,
    deleteChampionshipTeam
};
