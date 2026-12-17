import apiRest from './ApiRest';

// Gestión de usuarios y roles (solo SUPERADMIN; el backend lo valida)
export const getUsers = async () => (await apiRest.get('/users')).data;
export const getRoles = async () => (await apiRest.get('/users-roles')).data;
export const createUser = async (data) => (await apiRest.post('/users-create', data)).data;
export const updateUser = async (id, data) => (await apiRest.post(`/users-update/${id}`, data)).data;
export const deleteUser = async (id) => (await apiRest.post(`/users-delete/${id}`)).data;
