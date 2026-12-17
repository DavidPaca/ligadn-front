import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import apiRest from "../services/ApiRest";

/**
 * Sesión del usuario: token, datos, roles y permisos.
 *
 * - `can('equipos.editar')` decide si se muestran botones de crear, editar y eliminar.
 * - Todos los usuarios con sesión pueden VER todo el sistema.
 * - Esto es solo presentación: el backend vuelve a validar cada permiso
 *   (middleware `permission:` en routes/api.php) y responde 403 si falta.
 */
const AuthContext = createContext(null);

const TOKEN_KEY = "token_liga";
const USER_KEY = "user_info";

const leerUsuario = () => {
    try {
        return JSON.parse(localStorage.getItem(USER_KEY)) || null;
    } catch {
        return null;
    }
};

export function AuthProvider({ children }) {
    const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
    const [user, setUser] = useState(leerUsuario);

    const login = useCallback((nuevoToken, nuevoUsuario) => {
        localStorage.setItem(TOKEN_KEY, nuevoToken);
        localStorage.setItem(USER_KEY, JSON.stringify(nuevoUsuario));
        setToken(nuevoToken);
        setUser(nuevoUsuario);
    }, []);

    const limpiarSesion = useCallback(() => {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        setToken(null);
        setUser(null);
    }, []);

    const logout = useCallback(async () => {
        try {
            await apiRest.post("/logout");
        } catch {
            // Aunque falle el servidor, la sesión local se cierra igual
        } finally {
            limpiarSesion();
        }
    }, [limpiarSesion]);

    // Al abrir la app, refresca roles y permisos por si el administrador los cambió
    useEffect(() => {
        if (!token) return;
        apiRest.get("/user")
            .then((res) => {
                const actualizado = res.data?.data;
                if (actualizado) {
                    localStorage.setItem(USER_KEY, JSON.stringify(actualizado));
                    setUser(actualizado);
                }
            })
            .catch(() => { /* un 401 lo maneja el interceptor de ApiRest */ });
    }, [token]);

    // El interceptor de ApiRest avisa cuando el token expiró o fue revocado
    useEffect(() => {
        const alExpirar = () => limpiarSesion();
        window.addEventListener("auth:expirada", alExpirar);
        return () => window.removeEventListener("auth:expirada", alExpirar);
    }, [limpiarSesion]);

    const value = useMemo(() => {
        const permisos = user?.permisos || [];
        const roles = user?.roles || [];
        return {
            token,
            user,
            roles,
            permisos,
            isAuthenticated: Boolean(token),
            can: (permiso) => permisos.includes(permiso),
            hasRole: (rol) => roles.includes(rol),
            login,
            logout,
        };
    }, [token, user, login, logout]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
    return ctx;
}
