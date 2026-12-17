import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Card, Form, Select, InputNumber, Button, Row, Col, Space, Spin, Alert } from "antd";
import { Save, Settings } from "lucide-react";
import Swal from "sweetalert2";

import BreadcrumbTorneo from "../../../components/ui/BreadcrumbTorneo";
import BotonAccion from "../../../components/ui/BotonAccion";
import { getChampionshipContext } from "../../../services/ChampionshipService";
import { getTournamentPhasesAll } from "../../../services/TournamentPhasesService";
import { createChampionshipCategory } from "../../../services/ChampionshipCategoriesService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { useNavegacionTorneos } from "../../../utils/navegacionTorneos";
import { useAuth } from "../../../context/AuthContext";

// Camino de recuperación: torneos únicos que quedaron sin unidad de competencia
// y por eso no pueden tener partidos. Se les pide fase y cupo.

const ChampionshipUniqueSetupPage = () => {
    const { can } = useAuth();
    const puedeEditar = can('torneos.editar');

    const { championshipId } = useParams();
    const { irA } = useNavegacionTorneos();
    const [form] = Form.useForm();

    const [contexto, setContexto] = useState(null);
    const [phases, setPhases] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    /////////// CARGA DE LA PANTALLA ///////////
    const PantallaCargar = async () => {
        try {
            setIsLoading(true);
            const [ctx, fases] = await Promise.all([
                getChampionshipContext(championshipId),
                getTournamentPhasesAll()
            ]);
            setContexto(ctx);
            setPhases(fases);
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo cargar el torneo" });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        PantallaCargar();
    }, [championshipId]);

    /////////// CONFIGURAR EL TORNEO ÚNICO ///////////
    const dataRowCreate = async (values) => {
        try {
            setIsSaving(true);
            // SIN category_id: un campeonato de tipo único no admite categorías
            const response = await createChampionshipCategory({
                championship_id: Number(championshipId),
                tournament_phases_id: values.tournament_phases_id,
                max_teams: values.max_teams
            });
            await Swal.fire("¡Éxito!", response?.mensaje || "Torneo único configurado con éxito", "success");
            irA(response.next_step);
        } catch (error) {
            manejarErrorApi(error, {
                form,
                campos: ['tournament_phases_id', 'max_teams'],
                titulo: "No se pudo configurar el torneo"
            });
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div style={{ textAlign: 'center', padding: 64 }}>
                <Spin size="large" />
            </div>
        );
    }

    // Si ya tiene su unidad, no dejar reintentar: el backend respondería 422
    const yaConfigurado = (contexto?.competition_units?.length || 0) > 0;

    return (
        <div className="equipos-page">
            <BreadcrumbTorneo items={contexto?.breadcrumb} />

            <div className="page-header-container">
                <div className="header-text">
                    <h1 className="page-title">{contexto?.name || "Cargando..."}</h1>
                    <p className="page-subtitle">
                        {contexto?.type_label} — falta definir la fase y el cupo para poder registrar partidos.
                    </p>
                </div>
                <div className="header-actions">
                    <BotonAccion nav={{ action: 'go_championships', label: 'Volver a Torneos' }} />
                </div>
            </div>

            <Card
                title={<Space><Settings size={18} /> Configuración del torneo</Space>}
                style={{ maxWidth: 720 }}
            >
                {yaConfigurado ? (
                    <Alert
                        type="info"
                        showIcon
                        message="Este torneo ya está configurado"
                        description={
                            <BotonAccion nav={contexto.next_step} type="primary" style={{ marginTop: 12 }} />
                        }
                    />
                ) : (
                    <Form form={form} layout="vertical" onFinish={dataRowCreate}>
                        <Row gutter={[24, 0]}>
                            <Col xs={24} md={12}>
                                <Form.Item
                                    name="tournament_phases_id"
                                    label="Fase del torneo"
                                    rules={[{ required: true, message: 'Seleccione la fase del torneo' }]}
                                >
                                    <Select
                                        size="large"
                                        placeholder="Seleccione fase"
                                        showSearch
                                        optionFilterProp="label"
                                        options={phases.map(phase => ({
                                            value: phase.tournament_phases_id,
                                            label: phase.details || 'Fase sin nombre'
                                        }))}
                                    />
                                </Form.Item>
                            </Col>
                            <Col xs={24} md={12}>
                                <Form.Item
                                    name="max_teams"
                                    label="Nº máximo de equipos"
                                    rules={[
                                        { required: true, message: 'Indique el número máximo de equipos' },
                                        { type: 'number', min: 2, message: 'Mínimo 2 equipos' }
                                    ]}
                                >
                                    <InputNumber size="large" min={2} placeholder="Ej: 8" style={{ width: '100%' }} />
                                </Form.Item>
                            </Col>
                        </Row>

                        <Button
                            type="primary"
                            htmlType="submit"
                            size="large"
                            loading={isSaving}
                            disabled={!puedeEditar}
                            title={puedeEditar ? undefined : 'No tiene permiso para configurar torneos'}
                            icon={<Save size={18} />}
                        >
                            Guardar y entrar a la competencia
                        </Button>
                    </Form>
                )}
            </Card>
        </div>
    );
};

export default ChampionshipUniqueSetupPage;
