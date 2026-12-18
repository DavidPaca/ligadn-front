import apiRest from './ApiRest';

// Catálogo de conceptos de cobro
export const getChargeConcepts = async () => (await apiRest.get('/charge-concepts')).data;
export const createChargeConcept = async (data) => (await apiRest.post('/charge-concept-create', data)).data;
export const updateChargeConcept = async (id, data) => (await apiRest.post(`/charge-concept-update/${id}`, data)).data;
export const deleteChargeConcept = async (id) => (await apiRest.post(`/charge-concept-delete/${id}`)).data;

// Tarifas del torneo (con championship_category_id, también las de esa categoría)
export const getFees = async (championship_id, championship_category_id) =>
    (await apiRest.get(`/championship-fees/${championship_id}`, { params: { championship_category_id } })).data;
export const saveFees = async (championship_id, data) => (await apiRest.post(`/championship-fees/${championship_id}`, data)).data;

// Reglas de la competencia
export const getRules = async (championship_id, championship_category_id) =>
    (await apiRest.get(`/competition-rules/${championship_id}`, { params: { championship_category_id } })).data;
export const saveRules = async (championship_id, data) => (await apiRest.post(`/competition-rules/${championship_id}`, data)).data;
