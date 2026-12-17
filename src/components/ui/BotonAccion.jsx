import { Button } from "antd";
import { ArrowRight, Layers, Settings, Users, CalendarDays, ListOrdered, Trophy, List } from "lucide-react";
import { useNavegacionTorneos } from "../../utils/navegacionTorneos";

const ICONO_POR_ACCION = {
    go_championships:    List,
    go_championship:     Trophy,
    configure_categories: Layers,
    configure_unique:    Settings,
    go_competition_unit: ArrowRight,
    go_teams:            Users,
    go_fixture:          CalendarDays,
    go_standings:        ListOrdered
};

// Único botón para los tres objetos de navegación del contrato:
// `primary_action`, `next_step` y `back`.
// El texto SIEMPRE sale del backend (nav.label): por eso la columna Acciones
// puede ser idéntica para torneos únicos y por categorías, sin condicionales.
function BotonAccion({ nav, children, icon, ...rest }) {
    const { irA } = useNavegacionTorneos();

    if (!nav) return null;

    const Icono = ICONO_POR_ACCION[nav.action] || ArrowRight;

    return (
        <Button icon={icon ?? <Icono size={16} />} onClick={() => irA(nav)} {...rest}>
            {children ?? nav.label}
        </Button>
    );
}

export default BotonAccion;
