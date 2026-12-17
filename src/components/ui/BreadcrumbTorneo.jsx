import { Breadcrumb } from "antd";
import { useNavegacionTorneos } from "../../utils/navegacionTorneos";

// Pinta el `breadcrumb[]` que devuelve el backend tal cual viene.
// Un nivel con `action: null` es el elemento actual: se muestra sin enlace.
function BreadcrumbTorneo({ items = [] }) {
    const { irA } = useNavegacionTorneos();

    // Reserva la altura mientras carga para que la página no dé un salto
    if (!items || items.length === 0) {
        return <div style={{ height: 24, marginBottom: 12 }} />;
    }

    const antItems = items.map((nivel, i) => ({
        key: `${i}-${nivel.label}`,
        title: nivel.action ? (
            // Sin href: un href recargaría toda la SPA
            <a
                role="button"
                tabIndex={0}
                style={{ cursor: 'pointer' }}
                onClick={() => irA(nivel)}
                onKeyDown={(e) => { if (e.key === 'Enter') irA(nivel); }}
            >
                {nivel.label}
            </a>
        ) : (
            <span style={{ color: '#0f172a', fontWeight: 600 }}>{nivel.label}</span>
        )
    }));

    return <Breadcrumb items={antItems} style={{ marginBottom: 12 }} />;
}

export default BreadcrumbTorneo;
