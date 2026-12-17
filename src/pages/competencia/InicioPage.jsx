import { useOutletContext } from "react-router-dom";
import { Button, Card, Tag, Space, Typography } from "antd";
import { ArrowLeft, Users, CalendarDays, Layers } from "lucide-react";

import BotonAccion from "../../components/ui/BotonAccion";
import { useNavegacionTorneos } from "../../utils/navegacionTorneos";

const { Text } = Typography;

// INICIO DEL WORKSPACE DE COMPETENCIA
//
// Su única obligación es decir en qué estado está la competencia y cuál es el
// siguiente paso — el que ya calcula el backend en `next_step`.
//
// Ya no lleva la tarjeta "Estado de las secciones": los motivos de bloqueo
// viven ahora junto a su opción en el sidebar, que es donde el usuario los
// busca, y además se leen en el teléfono sin depender de un tooltip.
const InicioPage = () => {
    const { detalle } = useOutletContext();
    const { irA } = useNavegacionTorneos();

    const inscritos = detalle.teams_count ?? 0;
    const cupo = detalle.max_teams ?? 0;
    const porcentaje = cupo > 0 ? Math.round((inscritos / cupo) * 100) : 0;

    // Tres métricas, no cuatro: "cupos libres" y "0 de 12" decían lo mismo,
    // la barra de progreso reemplaza a las dos.
    const metricas = [
        {
            id: 'equipos',
            label: 'Equipos inscritos',
            valor: `${inscritos} de ${cupo}`,
            icon: <Users size={22} color="#fff" />,
            clase: 'stat-card__icon--blue',
            progreso: porcentaje,
            detalle: detalle.is_full
                ? 'Cupo completo'
                : `${detalle.slots_available ?? Math.max(cupo - inscritos, 0)} cupos libres`
        },
        {
            id: 'partidos',
            label: 'Partidos',
            valor: detalle.matches_count ?? 0,
            icon: <CalendarDays size={22} color="#fff" />,
            clase: 'stat-card__icon--green',
            // `fixture.incomplete_count` ya viene resuelto del backend: no hace
            // falta volver a contar partidos sin horario/cancha del lado del cliente.
            detalle: (detalle.matches_count ?? 0) === 0
                ? 'Fixture sin generar'
                : detalle.fixture?.incomplete_count > 0
                    ? `${detalle.fixture.incomplete_count} por programar`
                    : null
        },
        {
            id: 'fase',
            label: 'Fase',
            valor: detalle.tournament_phase_details || 'Sin definir',
            icon: <Layers size={22} color="#fff" />,
            clase: 'stat-card__icon--purple',
            esTexto: true
        }
    ];

    return (
        <>
            <div className="page-header-container">
                <div className="header-text">
                    <h1 className="page-title">
                        {detalle.display_name}{' '}
                        {detalle.is_full && <Tag color="orange">Cupo completo</Tag>}
                    </h1>
                    <p className="page-subtitle">{detalle.championship_name}</p>
                </div>

                <div className="header-actions">
                    <Button icon={<ArrowLeft size={16} />} onClick={() => irA(detalle.back)}>
                        {detalle.back?.label || 'Volver'}
                    </Button>
                    <BotonAccion nav={detalle.next_step} type="primary" className="btn-add-equipo" />
                </div>
            </div>

            <div className="competencia-metricas">
                {metricas.map(m => (
                    <div key={m.id} className="stat-card">
                        <div className={`stat-card__icon ${m.clase}`}>{m.icon}</div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                            <p className="stat-card__label">{m.label}</p>
                            <h3
                                className="stat-card__value"
                                style={m.esTexto ? { fontSize: 18, lineHeight: 1.3 } : undefined}
                            >
                                {m.valor}
                            </h3>

                            {m.progreso !== undefined && (
                                <div className="competencia-barra">
                                    <i style={{ width: `${Math.min(m.progreso, 100)}%` }} />
                                </div>
                            )}
                            {m.detalle && <p className="competencia-metrica__pie">{m.detalle}</p>}
                        </div>
                    </div>
                ))}
            </div>

            {/* El siguiente paso lo decide el backend, no el frontend */}
            <Card title="¿Qué sigue?" style={{ marginTop: 20 }}>
                <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                    <Text type="secondary">{detalle.next_step?.label}</Text>
                    <BotonAccion nav={detalle.next_step} type="primary" />
                </Space>
            </Card>
        </>
    );
};

export default InicioPage;
