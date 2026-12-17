import apiRest from './ApiRest';

// Catálogo de horarios de juego. El backend los devuelve ordenados por
// `start_time`; ese orden es el que usa la generación del fixture para ir
// llenando cada fecha, así que NO se reordena en el frontend.
const getPlayingSchedules = async () => {
    try {
        const response = await apiRest.get('/playing-schedule');
        return response.data;
    } catch (error) {
        console.error("Error al obtener los horarios:", error);
        throw error;
    }
};

export { getPlayingSchedules };
