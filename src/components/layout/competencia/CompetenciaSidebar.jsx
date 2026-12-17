import { NavLink } from "react-router-dom";
import { Tooltip } from "antd";
import { Home, Users, CalendarDays, ListOrdered, Trophy, Settings, Lock, ArrowLeft, Hammer } from "lucide-react";

import { mostrarModuloEnConstruccion } from "../../../utils/navegacionTorneos";

const ICONO_POR_KEY = {
    inicio:        Home,
    equipos:       Users,
    fixture:       CalendarDays,
    clasificacion: ListOrdered,
    rankings:      Trophy,
    configuracion: Settings
};

// Sub-ruta de cada opción del menú. `inicio` es el índice del layout.
const RUTA_POR_KEY = {
    inicio:        '',
    equipos:       'equipos',
    fixture:       'fixture',
    clasificacion: 'clasificacion',
    rankings:      'rankings',
    configuracion: 'configuracion'
};

// Secciones cuyo backend NO está disponible todavía.
// Clasificación y rankings necesitan endpoints propios por unidad de
// competencia: las vistas actuales agregan sobre todos los partidos del
// sistema, sin distinguir campeonato ni categoría.
const SIN_BACKEND = ['clasificacion', 'rankings'];

// Sidebar del scope COMPETENCIA. SUSTITUYE al sidebar global: nunca se
// muestran los dos a la vez, que era justo lo que desorientaba al usuario.
function CompetenciaSidebar({ detalle, onNavegar }) {
    const items = detalle?.menu || [];

    const cerrarEnMovil = () => onNavegar?.();

    const manejarEnConstruccion = (item) => {
        cerrarEnMovil();
        mostrarModuloEnConstruccion(
            item.label,
            "El backend de partidos todavía no permite guardar datos. En cuanto esté disponible, esta sección se activa sin más cambios."
        );
    };

    return (
        <aside className="competencia-sidebar">
            <div className="competencia-sidebar__marca">
                <p className="competencia-sidebar__campeonato">{detalle?.championship_name || "Campeonato"}</p>
                <p className="competencia-sidebar__unidad">{detalle?.display_name || "Competencia"}</p>
            </div>

            <nav className="competencia-sidebar__nav">
                {items.map((item) => {
                    const Icono = ICONO_POR_KEY[item.key] || Home;
                    const ruta = RUTA_POR_KEY[item.key];

                    // Bloqueado por el backend: no es un <button disabled>, porque antd
                    // no dispara tooltips sobre elementos deshabilitados y el motivo
                    // quedaría invisible. El motivo va además como texto: en el
                    // teléfono un tooltip no se descubre con el dedo.
                    if (!item.enabled) {
                        return (
                            <div key={item.key} className="competencia-sidebar__bloque">
                                <Tooltip placement="right" title={item.disabled_reason || "Todavía no disponible"}>
                                    <div className="competencia-sidebar__item is-disabled">
                                        <Icono size={18} />
                                        <span>{item.label}</span>
                                        <Lock size={13} className="competencia-sidebar__lock" />
                                    </div>
                                </Tooltip>
                                {item.disabled_reason && (
                                    <p className="competencia-sidebar__motivo">{item.disabled_reason}</p>
                                )}
                            </div>
                        );
                    }

                    // Habilitada por el backend pero sin endpoints funcionales todavía
                    if (SIN_BACKEND.includes(item.key)) {
                        return (
                            <div key={item.key} className="competencia-sidebar__bloque">
                                <button
                                    type="button"
                                    className="competencia-sidebar__item is-pendiente"
                                    onClick={() => manejarEnConstruccion(item)}
                                >
                                    <Icono size={18} />
                                    <span>{item.label}</span>
                                    <Hammer size={13} className="competencia-sidebar__lock" />
                                </button>
                                <p className="competencia-sidebar__motivo">En construcción</p>
                            </div>
                        );
                    }

                    if (ruta === undefined) return null;

                    return (
                        <NavLink
                            key={item.key}
                            to={ruta}
                            end={item.key === 'inicio'}
                            onClick={cerrarEnMovil}
                            className={({ isActive }) =>
                                `competencia-sidebar__item ${isActive ? 'is-active' : ''}`}
                        >
                            <Icono size={18} />
                            <span>{item.label}</span>
                        </NavLink>
                    );
                })}
            </nav>

            {/* Sin esto, cambiar de scope se siente como quedar encerrado */}
            <div className="competencia-sidebar__salida">
                <NavLink
                    to="/admin/torneos/torneos-activos"
                    onClick={cerrarEnMovil}
                    className="competencia-sidebar__item competencia-sidebar__item--salir"
                >
                    <ArrowLeft size={18} />
                    <span>Salir a la liga</span>
                </NavLink>
            </div>
        </aside>
    );
}

export default CompetenciaSidebar;
