import apiRest from './ApiRest';

// Dirigentes (responsables) de los equipos
export const getTeamLeaders = async () => (await apiRest.get('/team-leader')).data;
export const getTeamLeadersByTeam = async (equipo_id) => (await apiRest.get(`/team-leader/${equipo_id}`)).data;
export const createTeamLeader = async (data) => (await apiRest.post('/team-leader-create', data, { headers: { 'Content-Type': undefined } })).data;
export const updateTeamLeader = async (id, data) => (await apiRest.post(`/team-leader-update/${id}`, data, { headers: { 'Content-Type': undefined } })).data;
export const deleteTeamLeader = async (id) => (await apiRest.post(`/team-leader-delete/${id}`)).data;
