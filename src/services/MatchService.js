import apiRest from './ApiRest';

// Partidos y fixture de una unidad de competencia.
//
// Fixture solo PROGRAMA: quién juega, cuándo y dónde. El marcador no vive en
// `matches`, se calcula desde `match_details` (goles), que es el flujo de
// Vocalía. Por eso acá no hay nada que cargue resultados.

/////////// LECTURA ///////////

// Arreglo plano ordenado por fecha. El agrupado por jornada lo hace la pantalla.
// params: { stage: 'RE' | 'EL', equipo_id }
const getMatchesByCategory = async (championship_category_id, params = {}) => {
    try {
        const response = await apiRest.get(`/match-category/${championship_category_id}`, { params });
        return response.data;
    } catch (error) {
        console.error("Error al obtener los partidos:", error);
        throw error;
    }
};

/////////// FIXTURE COMPLETO ///////////

// Calcula sin guardar nada. Devuelve { data } y se desenvuelve aquí.
// La respuesta incluye `seed`: hay que reenviarlo al generar para que se
// guarde EXACTAMENTE el mismo sorteo que vio el usuario.
const previewFixture = async (championship_category_id, data) => {
    try {
        const response = await apiRest.post(`/match-fixture-preview/${championship_category_id}`, data);
        return response.data.data;
    } catch (error) {
        console.error("Error al calcular el fixture:", error);
        throw error;
    }
};

const generateFixture = async (championship_category_id, data) => {
    try {
        const response = await apiRest.post(`/match-fixture-generate/${championship_category_id}`, data);
        return response.data;
    } catch (error) {
        console.error("Error al generar el fixture:", error);
        throw error;
    }
};

// params: { leg: 2 } borra solo la 2ª fase (vuelta)
const deleteFixture = async (championship_category_id, params = {}) => {
    try {
        const response = await apiRest.post(`/match-fixture-delete/${championship_category_id}`, params);
        return response.data;
    } catch (error) {
        console.error("Error al eliminar el fixture:", error);
        throw error;
    }
};

/////////// 2ª FASE (VUELTA) ///////////

// Para cuando la ida ya existe: mismos cruces con la localía invertida.
// Mismo formato de respuesta que previewFixture (sin seed: no hay sorteo).
const previewVuelta = async (championship_category_id, data) => {
    try {
        const response = await apiRest.post(`/match-fixture-vuelta-preview/${championship_category_id}`, data);
        return response.data.data;
    } catch (error) {
        console.error("Error al calcular la vuelta:", error);
        throw error;
    }
};

const generateVuelta = async (championship_category_id, data) => {
    try {
        const response = await apiRest.post(`/match-fixture-vuelta-generate/${championship_category_id}`, data);
        return response.data;
    } catch (error) {
        console.error("Error al generar la vuelta:", error);
        throw error;
    }
};

/////////// ELIMINATORIA (LIGUILLA) ///////////

// Sin cuerpo: el cuadro entero sale de la tabla de posiciones de la fase
// regular + `qualifiers_count`, no hay nada que el usuario tenga que elegir.
const generateEliminatoria = async (championship_category_id) => {
    try {
        const response = await apiRest.post(`/match-fixture-eliminatoria-generate/${championship_category_id}`);
        return response.data;
    } catch (error) {
        console.error("Error al generar la eliminatoria:", error);
        throw error;
    }
};

// 404 = "todavía no se generó" (estado normal, no un error de red).
// Se deja pasar tal cual para que la pantalla decida cómo mostrarlo.
const getEliminatoria = async (championship_category_id) => {
    try {
        const response = await apiRest.get(`/match-eliminatoria/${championship_category_id}`);
        return response.data.data;
    } catch (error) {
        if (error?.response?.status !== 404) {
            console.error("Error al obtener la eliminatoria:", error);
        }
        throw error;
    }
};

const deleteEliminatoria = async (championship_category_id) => {
    try {
        const response = await apiRest.post(`/match-eliminatoria-delete/${championship_category_id}`);
        return response.data;
    } catch (error) {
        console.error("Error al eliminar la eliminatoria:", error);
        throw error;
    }
};

/////////// PARTIDO SUELTO ///////////

const createMatch = async (data) => {
    try {
        const response = await apiRest.post('/match-create', data);
        return response.data;
    } catch (error) {
        console.error("Error al agregar el partido:", error);
        throw error;
    }
};

// Solo reprograma: fecha, horario, cancha, observaciones y estado PR/AP/SU.
// No cambia equipos ni número de fecha, y el backend rechaza `JU`: cerrar un
// partido es de Vocalía (match-close).
const updateMatch = async (match_id, data) => {
    try {
        const response = await apiRest.post(`/match-update/${match_id}`, data);
        return response.data;
    } catch (error) {
        console.error("Error al reprogramar el partido:", error);
        throw error;
    }
};

const deleteMatch = async (match_id) => {
    try {
        const response = await apiRest.post(`/match-delete/${match_id}`);
        return response.data;
    } catch (error) {
        console.error("Error al eliminar el partido:", error);
        throw error;
    }
};

export {
    getMatchesByCategory,
    previewFixture,
    generateFixture,
    deleteFixture,
    previewVuelta,
    generateVuelta,
    generateEliminatoria,
    getEliminatoria,
    deleteEliminatoria,
    createMatch,
    updateMatch,
    deleteMatch
};
