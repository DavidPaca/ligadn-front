import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import NoAutorizadoPage from "../pages/auth/NoAutorizadoPage";

/**
 * Protege una ruta del panel.
 * - Sin sesión: lleva al login.
 * - Con `permiso` y sin tenerlo: muestra "No autorizado" (el backend igual lo bloquearía).
 */
function ProtectedRoute({ children, permiso }) {
    const { isAuthenticated, can } = useAuth();
    const location = useLocation();

    if (!isAuthenticated) {
        return <Navigate to="/Ingresar" replace state={{ desde: location.pathname }} />;
    }
    if (permiso && !can(permiso)) {
        return <NoAutorizadoPage />;
    }
    return children;
}

export default ProtectedRoute;
