import apiRest from './ApiRest'; // Importas tu instancia personalizada

const getAllPlayer = async () => {
    try {
        // Laravel devuelve la data en response.data
        const response = await apiRest.get(`/player`);
        return response.data;
    } catch (error) {
        console.error("Error al obtener jugador:", error);
        throw error;
    }
};

const getPlayerbyTeam = async (equipo_id) => {
    try {
        // Laravel devuelve la data en response.data
        const response = await apiRest.get(`/player-team/${equipo_id}`);
        return response.data;
    } catch (error) {
        console.error("Error al obtener jugador:", error);
        throw error;
    }
};

const createPlayer = async (data) => {
    try {
        // Laravel devuelve la data en response.data
        const config = data instanceof FormData ? { headers: { 'Content-Type': undefined } } : undefined;
        const response = await apiRest.post('/player-create', data, config);
        return response.data;
    } catch (error) {
        console.error("Error al crear jugador:", error);
        throw error;
    }
};

const updatePlayer = async (player_id, data) => {
    try {
        const config = data instanceof FormData ? { headers: { 'Content-Type': undefined } } : undefined;
        const response = await apiRest.post(`/player-update/${player_id}`, data, config);
        return response.data;
    } catch (error) {
        console.error("Error al actualizar jugador:", error);
        throw error;
    }
};

export {getAllPlayer, createPlayer, getPlayerbyTeam, updatePlayer};
// Fase 1: traspaso de equipo, baja y búsqueda de persona por cédula
export const transferPlayer = async (player_id, data) => (await apiRest.post(`/player-transfer/${player_id}`, data)).data;
export const deletePlayer = async (player_id) => (await apiRest.post(`/player-delete/${player_id}`)).data;
export const getPersonByCi = async (ci) => (await apiRest.get(`/person-by-ci/${encodeURIComponent(ci)}`)).data;
