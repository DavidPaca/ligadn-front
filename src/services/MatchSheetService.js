import apiRest from './ApiRest';

// Hoja de vocalía (Fase 3).
//
// Generar crea la hoja (número correlativo de la liga) y el cobro de vocalía de
// cada equipo. Generar de nuevo el mismo partido devuelve la misma hoja; con
// `regenerar: true` se rehace con el mismo número (si no está digitada ni pagada).
// Los PDF solo imprimen hojas ya generadas.

// Cuando se pide un PDF (blob) y el backend responde un error, el JSON del error
// también llega como blob: se convierte para que manejarErrorApi lo entienda.
const errorDesdeBlob = async (error) => {
    const data = error?.response?.data;
    if (data instanceof Blob) {
        try {
            error.response.data = JSON.parse(await data.text());
        } catch {
            error.response.data = {};
        }
    }
    return error;
};

// vocal_team_id: null para quitarlo
const setVocalTeam = async (match_id, vocal_team_id) => {
    const response = await apiRest.post(`/match-vocal-team/${match_id}`, { vocal_team_id });
    return response.data;
};

// data: { regenerar, numero_inicial }
const generateSheet = async (match_id, data = {}) => {
    const response = await apiRest.post(`/match-sheet-generate/${match_id}`, data);
    return response.data;
};

// filtros: { championship_category_id, round_number, stage } o { match_date }
// Devuelve { mensaje, data: [hojas], omitidos: [{ match_id, motivo }] }
const generateSheets = async (filtros) => {
    const response = await apiRest.post('/match-sheets-generate', filtros);
    return response.data;
};

const getSheet = async (match_id) => {
    const response = await apiRest.get(`/match-sheet/${match_id}`);
    return response.data.data;
};

const getSheetPdf = async (match_id) => {
    try {
        const response = await apiRest.get(`/match-sheet-pdf/${match_id}`, { responseType: 'blob' });
        return response.data;
    } catch (error) {
        throw await errorDesdeBlob(error);
    }
};

const getSheetsPdf = async (filtros) => {
    try {
        const response = await apiRest.get('/match-sheets-pdf', { params: filtros, responseType: 'blob' });
        return response.data;
    } catch (error) {
        throw await errorDesdeBlob(error);
    }
};

export { setVocalTeam, generateSheet, generateSheets, getSheet, getSheetPdf, getSheetsPdf };
