import axios from 'axios';

// Vite usa import.meta.env
export const ApiUrl = import.meta.env.VITE_API_URL;
export const ApiStorage = import.meta.env.VITE_API_STORAGE;

const apiRest = axios.create({
    baseURL: ApiUrl,
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    }
});

// Usar apiRest en lugar de api
apiRest.interceptors.request.use(config => {
    const token = localStorage.getItem('token_liga');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Token vencido o revocado (por ejemplo, usuario desactivado): se cierra la sesión local.
// AuthContext escucha el evento y ProtectedRoute lleva al login.
apiRest.interceptors.response.use(
    (response) => response,
    (error) => {
        const url = error.config?.url || '';
        if (error.response?.status === 401 && !url.endsWith('/login')) {
            localStorage.removeItem('token_liga');
            localStorage.removeItem('user_info');
            window.dispatchEvent(new Event('auth:expirada'));
        }
        return Promise.reject(error);
    }
);

export default apiRest;