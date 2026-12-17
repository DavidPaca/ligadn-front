import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Button, Card, Tag, Space, Spin, Empty, Typography } from "antd";
import { ArrowLeft, Users, CalendarDays, Layers, Ticket } from "lucide-react";

import BreadcrumbTorneo from "../../../components/ui/BreadcrumbTorneo";
import BotonAccion from "../../../components/ui/BotonAccion";
import MenuCompetencia from "../../../components/ui/MenuCompetencia";
import ModalEditarUnidad from "./ModalEditarUnidad";
import { getChampionshipCategoryDetail } from "../../../services/ChampionshipCategoriesService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { useNavegacionTorneos, mostrarModuloEnConstruccion } from "../../../utils/navegacionTorneos";

const { Text } = Typography;

// PANTALLA INTERNA DE LA COMPETENCIA
//
// Es UN SOLO componente compartido por los dos tipos de torneo.
// El backend ya calcula la diferencia (breadcrumb de 2 o 4 niveles, texto del
// botón Volver, qué opciones del menú están habilitadas y por qué no).
// Bifurcar por tipo aquí rompería el objetivo del contrato: NO se inspecciona
// el tipo de campeonato en ninguna parte de este archivo.

const CompetitionUnitPage = () => {
    const { unitId } = useParams();
    const { irA } = useNavegacionTorneos();

    const [detalle, setDetalle] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isEditModalVisible, setIsEditModalVisible] = useState(false);

    /////////// DETALLE DE LA UNIDAD DE COMPETENCIA ///////////
    const CompetitionUnitDetail = async () => {
        try {
            setIsLoading(true);
            const response = await getChampionshipCategoryDetail(unitId);
            setDetalle(response);
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo cargar la competencia" });
            setDetalle(null);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        CompetitionUnitDetail();
    }, [unitId]);

    /////////// CLIC EN EL MENÚ CONTEXTUAL ///////////
    const handleMenuSelect = (item) => {
        if (item.key === 'inicio') return;                  // ya estamos aquí
        if (item.key === 'configuracion') {
            setIsEditModalVisible(true);
            return;
        }
        // Equipos, Fixture, Clasificación y Rankings todavía no tienen pantalla
        mostrarModuloEnConstruccion(item.label);
    };

    if (isLoading) {
        return (
            <div style={{ textAlign: 'center', padding: 64 }}>
                <Spin size="large" />
            </div>
        );
    }

    if (!detalle) {
        return (
            <div style={{ padding: 48 }}>
                <Empty description="No se pudo cargar la competencia">
                    <BotonAccion
                        nav={{ action: 'go_championships', label: 'Volver a Torneos' }}
                        type="primary"
                    />
                </Empty>
            </div>
        );
    }

    const stats = [
        {
            id: 1, label: 'Fase',
            valor: detalle.tournament_phase_details || 'Sin definir',
            icon: <Layers size={22} color="#fff" />, clase: 'stat-card__icon--purple'
        },
        {
            id: 2, label: 'Equipos inscritos',
            valor: `${detalle.teams_count} de ${detalle.max_teams}`,
            icon: <Users size={22} color="#fff" />, clase: 'stat-card__icon--blue'
        },
        {
            id: 3, label: 'Partidos',
            valor: detalle.matches_count,
            icon: <CalendarDays size={22} color="#fff" />, clase: 'stat-card__icon--green'
        },
        {
            id: 4, label: 'Cupos libres',
            valor: detalle.slots_available,
            icon: <Ticket size={22} color="#fff" />, clase: 'stat-card__icon--orange'
        }
    ];

    const seccionesBloqueadas = detalle.menu.filter(m => !m.enabled);

    return (
        <div className="equipos-page">
            <BreadcrumbTorneo items={detalle.breadcrumb} />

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

            <div className="competencia-layout">
                <aside>
                    <MenuCompetencia
                        items={detalle.menu}
                        activeKey="inicio"
                        onSelect={handleMenuSelect}
                    />
                </aside>

                <section>
                    <div className="stats-grid">
                        {stats.map(s => (
                            <div key={s.id} className="stat-card">
                                <div className={`stat-card__icon ${s.clase}`}>{s.icon}</div>
                                <div>
                                    <p className="stat-card__label">{s.label}</p>
                                    <h3 className="stat-card__value">{s.valor}</h3>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* El siguiente paso lo decide el backend, no el frontend */}
                    <Card title="¿Qué sigue?" style={{ marginTop: 20, marginBottom: 16 }}>
                        <Space direction="vertical" size={12} style={{ width: '100%' }}>
                            <Text type="secondary">{detalle.next_step?.label}</Text>
                            <BotonAccion nav={detalle.next_step} type="primary" />
                        </Space>
                    </Card>

                    {/* Los motivos también fuera del tooltip: en móvil no se descubren con el dedo */}
                    <Card title="Estado de las secciones">
                        {seccionesBloqueadas.length > 0 ? (
                            seccionesBloqueadas.map(m => (
                                <p key={m.key} style={{ margin: '6px 0', color: '#64748b' }}>
                                    <strong>{m.label}:</strong> {m.disabled_reason}
                                </p>
                            ))
                        ) : (
                            <Text type="secondary">Todas las secciones están disponibles.</Text>
                        )}
                    </Card>
                </section>
            </div>

            <ModalEditarUnidad
                open={isEditModalVisible}
                unidad={detalle}
                onClose={() => setIsEditModalVisible(false)}
                onSaved={() => {
                    setIsEditModalVisible(false);
                    CompetitionUnitDetail();
                }}
            />
        </div>
    );
};

export default CompetitionUnitPage;
