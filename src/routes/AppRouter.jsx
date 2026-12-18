import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
/////////// PUBLIC ///////////
import PublicLayout from "../components/layout/publicLayout/PublicLayout";
import HomePage from "../pages/publicPages/HomePage";

/////////// ADMIN ///////////
import LoginPage from "../pages/auth/LoginPage";
import MainLayout from "../components/layout/admin/MainLayout";
import DashboardPage from "../pages/admin/DashboardPage";
import EquiposPage from "../pages/admin/equipo/EquiposPage";
import EquiposHistoricoPage from "../pages/admin/equipo/EquipoHistoricoPage";
import DirigentesPage from "../pages/admin/equipo/DirigentesPage";
import VocaliaPage from "../pages/admin/vacalia/vocaliaPage";
import VocaliaHistoricoPage from "../pages/admin/vacalia/VocaliaHistorico";
import ChampionshipPage from "../pages/admin/championship/ChampionshipPage";
import CategoryPage from "../pages/admin/categories/categoryPage";
import ChampionshipSetupPage from "../pages/admin/championship/ChampionshipSetupPage";
import ChampionshipUniqueSetupPage from "../pages/admin/championship/ChampionshipUniqueSetupPage";
import PlayerPage from "../pages/admin/player/PlayerPage";
import PlayerListPage from "../pages/admin/player/PlayerListPage";

/////////// COMPETENCIA (scope propio, sidebar contextual) ///////////
import CompetenciaLayout from "../components/layout/competencia/CompetenciaLayout";
import InicioPage from "../pages/competencia/InicioPage";
import EquiposCompetenciaPage from "../pages/competencia/equipos/EquiposCompetenciaPage";
import FixturePage from "../pages/competencia/fixture/FixturePage";
import ConfiguracionPage from "../pages/competencia/configuracion/ConfiguracionPage";

/////////// CONFIGURACIÓN Y SEGURIDAD ///////////
import UsuariosPage from "../pages/admin/configuracion/UsuariosPage";
import ConceptosPage from "../pages/admin/configuracion/ConceptosPage";
import ProtectedRoute from "./ProtectedRoute";

const AppRouter = () => {


    return (
        <BrowserRouter>
            <Routes>
                {/* Rutas públicas */}
                <Route element={<PublicLayout />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="Ingresar" element={<LoginPage />} />
                </Route>

                {/* Rutas admin — SCOPE LIGA (sidebar global) */}
                <Route path="/admin" element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<DashboardPage />} />
                    {/* Las URLs de este bloque se generan desde resolverAccion() en utils/navegacionTorneos */}
                    <Route path="torneos">
                        <Route index element={<Navigate to="torneos-activos" replace />} />
                        <Route path="torneos-activos" element={<ChampionshipPage />} />
                        <Route path=":championshipId" element={<Navigate to="categorias" replace />} />
                        <Route path=":championshipId/categorias" element={<ChampionshipSetupPage />} />
                        <Route path=":championshipId/configurar" element={<ChampionshipUniqueSetupPage />} />
                    </Route>

                    <Route path="equipos" >
                        <Route path="lista" element={<EquiposPage />} />
                        <Route path="historico" element={<EquiposHistoricoPage />} />
                        <Route path="dirigentes" element={<DirigentesPage />} />
                    </Route>

                    <Route path="jugadores" >
                        <Route path="nuevo-jugador" element={<ProtectedRoute permiso="jugadores.editar"><PlayerPage /></ProtectedRoute>} />
                        {/* URL anterior (tenía un error de tipeo): se redirige para no romper marcadores */}
                        <Route path="nuevo-juagador" element={<Navigate to="../nuevo-jugador" replace />} />
                        <Route path="listar-jugadores" element={<PlayerListPage />} />
                    </Route>

                    <Route path="vocalias" >
                        <Route path="lista" element={<VocaliaPage />} />
                        <Route path="historico" element={<VocaliaHistoricoPage />} />
                    </Route>
                    <Route path="categorias">
                        <Route path="categorias-activas" element={<CategoryPage />} />
                    </Route>

                    <Route path="configuracion">
                        <Route path="conceptos" element={<ConceptosPage />} />
                        <Route path="usuarios" element={<ProtectedRoute permiso="usuarios.editar"><UsuariosPage /></ProtectedRoute>} />
                    </Route>
                </Route>

                {/* SCOPE COMPETENCIA — fuera de MainLayout a propósito:
                    el sidebar global se SUSTITUYE por el contextual, no se suma.
                    Es la misma pantalla para torneos únicos y por categorías. */}
                <Route
                    path="/admin/torneos/:championshipId/competencia/:unitId"
                    element={<ProtectedRoute><CompetenciaLayout /></ProtectedRoute>}
                >
                    <Route index element={<InicioPage />} />
                    <Route path="equipos" element={<EquiposCompetenciaPage />} />
                    <Route path="fixture" element={<FixturePage />} />
                    <Route path="configuracion" element={<ConfiguracionPage />} />
                    {/* clasificacion y rankings siguen esperando: sus endpoints
                        por unidad de competencia todavía no existen. El sidebar
                        los muestra como "en construcción" en vez de navegar a
                        una pantalla que no tendría qué mostrar. */}
                    <Route path="*" element={<Navigate to="." replace />} />
                </Route>
            </Routes>
        </BrowserRouter>
    );
};

export default AppRouter;
