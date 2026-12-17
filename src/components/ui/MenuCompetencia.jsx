import { Tooltip } from "antd";
import { Home, Users, CalendarDays, ListOrdered, Trophy, Settings, Lock } from "lucide-react";

const ICONO_POR_KEY = {
    inicio:        Home,
    equipos:       Users,
    fixture:       CalendarDays,
    clasificacion: ListOrdered,
    rankings:      Trophy,
    configuracion: Settings
};

// Menú contextual de la competencia. Se pinta el `menu[]` del backend TAL CUAL,
// incluidas las opciones deshabilitadas: ver qué existirá y por qué todavía no
// se puede entrar es justamente lo que evita que el usuario se pierda.
function MenuCompetencia({ items = [], activeKey = 'inicio', onSelect }) {
    return (
        <nav className="menu-competencia">
            <p className="menu-competencia__titulo">Competencia</p>

            {items.map((item) => {
                const Icono = ICONO_POR_KEY[item.key] || Home;

                // Deshabilitado: NO es un <button disabled>. Antd no dispara tooltips
                // sobre elementos deshabilitados y el motivo quedaría invisible.
                if (!item.enabled) {
                    return (
                        <Tooltip
                            key={item.key}
                            placement="right"
                            title={item.disabled_reason || "Todavía no disponible"}
                        >
                            <div className="menu-competencia__item is-disabled">
                                <Icono size={18} />
                                <span>{item.label}</span>
                                <Lock size={13} className="menu-competencia__lock" />
                            </div>
                        </Tooltip>
                    );
                }

                return (
                    <button
                        key={item.key}
                        type="button"
                        className={`menu-competencia__item ${item.key === activeKey ? 'is-active' : ''}`}
                        onClick={() => onSelect?.(item)}
                    >
                        <Icono size={18} />
                        <span>{item.label}</span>
                    </button>
                );
            })}
        </nav>
    );
}

export default MenuCompetencia;
