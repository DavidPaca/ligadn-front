import { useCallback, useEffect, useState } from "react";
import { Outlet, useParams } from "react-router-dom";
import { Spin, Empty } from "antd";
import { Menu, X } from "lucide-react";

import Navbar from "../admin/Navbar";
import CompetenciaSidebar from "./CompetenciaSidebar";
import BreadcrumbTorneo from "../../ui/BreadcrumbTorneo";
import BotonAccion from "../../ui/BotonAccion";
import { getChampionshipCategoryDetail } from "../../../services/ChampionshipCategoriesService";
import { manejarErrorApi } from "../../../utils/apiErrors";

import "../../../Styles/StylesAdmin.css";
import "../../../Styles/Competencia.css";

// SCOPE COMPETENCIA
//
// Layout propio: al entrar a una competencia el sidebar global se SUSTITUYE
// por el contextual. Nunca hay dos navegaciones verticales a la vez.
//
// El detalle se carga UNA sola vez aquí y se reparte por `Outlet context`:
// así Equipos o Configuración no vuelven a pedirlo en cada pestaña.
//
// Este archivo no inspecciona el tipo de campeonato. El backend ya calcula la
// diferencia (breadcrumb de 2 o 4 niveles, texto del botón volver, qué
// opciones del menú están habilitadas y por qué no).
const CompetenciaLayout = () => {
    const { unitId } = useParams();

    const [detalle, setDetalle] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);

    const cargarDetalle = useCallback(async ({ conSpinner = true } = {}) => {
        try {
            if (conSpinner) setIsLoading(true);
            const response = await getChampionshipCategoryDetail(unitId);
            setDetalle(response);
            return response;
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo cargar la competencia" });
            setDetalle(null);
            return null;
        } finally {
            if (conSpinner) setIsLoading(false);
        }
    }, [unitId]);

    useEffect(() => {
        cargarDetalle();
    }, [cargarDetalle]);

    // Al cambiar de competencia, el menú móvil no debe quedar abierto
    useEffect(() => {
        setMenuMovilAbierto(false);
    }, [unitId]);

    if (isLoading) {
        return (
            <div className="competencia-cargando">
                <Spin size="large" />
            </div>
        );
    }

    if (!detalle) {
        return (
            <div className="competencia-cargando">
                <Empty description="No se pudo cargar la competencia">
                    <BotonAccion
                        nav={{ action: 'go_championships', label: 'Volver a Torneos' }}
                        type="primary"
                    />
                </Empty>
            </div>
        );
    }

    return (
        <div className="admin-layout-container competencia-scope">
            {menuMovilAbierto && (
                <div className="competencia-overlay" onClick={() => setMenuMovilAbierto(false)} />
            )}

            <div className={`competencia-sidebar-wrapper ${menuMovilAbierto ? 'is-open' : ''}`}>
                <CompetenciaSidebar
                    detalle={detalle}
                    onNavegar={() => setMenuMovilAbierto(false)}
                />
            </div>

            <div className="competencia-main">
                <Navbar toggleSidebar={() => setMenuMovilAbierto(v => !v)} />

                <main className="competencia-contenido">
                    <div className="competencia-topbar">
                        <button
                            type="button"
                            className="competencia-topbar__btn"
                            onClick={() => setMenuMovilAbierto(v => !v)}
                            aria-label={menuMovilAbierto ? "Cerrar secciones" : "Abrir secciones"}
                        >
                            {menuMovilAbierto ? <X size={18} /> : <Menu size={18} />}
                            <span>Secciones</span>
                        </button>
                        <span className="competencia-topbar__titulo">{detalle.display_name}</span>
                    </div>

                    <BreadcrumbTorneo items={detalle.breadcrumb} />

                    <Outlet context={{ detalle, recargarDetalle: cargarDetalle }} />
                </main>
            </div>
        </div>
    );
};

export default CompetenciaLayout;
