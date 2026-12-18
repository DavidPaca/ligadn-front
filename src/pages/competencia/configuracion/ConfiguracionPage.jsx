import { useEffect, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import { Button, Card, Form, Select, InputNumber, Row, Col, Alert, Typography, Space, Tabs } from "antd";
import { Save, Trash2, Settings } from "lucide-react";
import Swal from "sweetalert2";

import { getTournamentPhasesAll } from "../../../services/TournamentPhasesService";
import { updateChampionshipCategory, deleteChampionshipCategory } from "../../../services/ChampionshipCategoriesService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { useNavegacionTorneos } from "../../../utils/navegacionTorneos";
import { requiereClasificados } from "../../../utils/formatoTorneo";
import { useAuth } from "../../../context/AuthContext";
import TarifasTab from "./TarifasTab";
import ReglasTab from "./ReglasTab";

const { Text } = Typography;

// CONFIGURACIÓN DE LA COMPETENCIA
//
// Reemplaza al modal de edición dentro del workspace. Solo fase y cupo:
// una unidad nunca cambia de campeonato ni de categoría.
//
// La zona de peligro dice qué se lleva por delante con números reales:
// "¿Está seguro?" no informa nada, "borra 66 partidos" sí.
const ConfiguracionPage = () => {
    const { can } = useAuth();
    const puedeEditar = can('torneos.editar');

    const { detalle, recargarDetalle } = useOutletContext();
    const { championshipId } = useParams();
    const { irA } = useNavegacionTorneos();
    const [form] = Form.useForm();

    const [phases, setPhases] = useState([]);
    const [isSaving, setIsSaving] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // Igual que en el alta: "cuántos clasifican" solo se pide si la fase
    // elegida (no necesariamente la guardada: el usuario puede estar
    // cambiándola en este mismo formulario) incluye eliminatoria.
    const faseElegida = Form.useWatch('tournament_phases_id', form);
    const faseConEliminatoria = requiereClasificados(
        phases.find(p => p.tournament_phases_id === faseElegida)?.details
    );

    /////////// FASES ///////////
    useEffect(() => {
        const cargarFases = async () => {
            try {
                const response = await getTournamentPhasesAll();
                setPhases(Array.isArray(response) ? response : []);
            } catch (error) {
                console.error("Error al cargar las fases:", error);
            }
        };
        cargarFases();
    }, []);

    useEffect(() => {
        form.setFieldsValue({
            tournament_phases_id: detalle.tournament_phases_id,
            max_teams: detalle.max_teams,
            qualifiers_count: detalle.qualifiers_count ?? undefined
        });
    }, [detalle, form]);

    /////////// GUARDAR ///////////
    const guardar = async (values) => {
        try {
            setIsSaving(true);
            const response = await updateChampionshipCategory(detalle.championship_category_id, {
                tournament_phases_id: values.tournament_phases_id,
                max_teams: values.max_teams,
                ...(faseConEliminatoria ? { qualifiers_count: values.qualifiers_count } : {})
            });
            Swal.fire("¡Éxito!", response?.mensaje || "Configuración actualizada con éxito", "success");
            await recargarDetalle({ conSpinner: false });
        } catch (error) {
            // Los 422 de "no puede reducir el máximo" y "no puede cambiar la fase
            // con partidos" se pintan bajo su propio campo
            manejarErrorApi(error, {
                form,
                campos: ['tournament_phases_id', 'max_teams', 'qualifiers_count'],
                titulo: "No se pudo actualizar la configuración"
            });
        } finally {
            setIsSaving(false);
        }
    };

    /////////// ELIMINAR LA COMPETENCIA ///////////
    const eliminar = async () => {
        const partidos = detalle.matches_count ?? 0;
        const equipos = detalle.teams_count ?? 0;

        const result = await Swal.fire({
            title: `¿Eliminar ${detalle.display_name}?`,
            html: `
                <p style="margin:6px 0">Se desvincula esta competencia del campeonato.</p>
                <p style="margin:6px 0"><strong>${partidos}</strong> partidos y
                <strong>${equipos}</strong> inscripciones dejan de estar disponibles.</p>
            `,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#d33",
            cancelButtonColor: "#3085d6",
            confirmButtonText: "Sí, eliminar",
            cancelButtonText: "Cancelar"
        });
        if (!result.isConfirmed) return;

        try {
            setIsDeleting(true);
            const response = await deleteChampionshipCategory(detalle.championship_category_id);
            await Swal.fire("Eliminada", response?.mensaje || "Competencia desvinculada correctamente", "success");
            // Ya no existe la competencia: no tiene sentido quedarse en su workspace
            irA(detalle.back || { action: 'go_championships', label: 'Volver a Torneos' });
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo eliminar la competencia" });
        } finally {
            setIsDeleting(false);
        }
    };

    const tieneFixture = (detalle.matches_count ?? 0) > 0;

    return (
        <>
            <div className="page-header-container">
                <div className="header-text">
                    <h1 className="page-title">Configuración</h1>
                    <p className="page-subtitle">
                        {detalle.display_name} · {detalle.championship_name}
                    </p>
                </div>
            </div>

            <Tabs
                defaultActiveKey="competencia"
                items={[
                    {
                        key: "competencia",
                        label: "Competencia",
                        children: (
            <>
            <Card
                title={<Space><Settings size={17} /> Competencia</Space>}
                style={{ maxWidth: 760 }}
            >
                <Form form={form} layout="vertical" onFinish={guardar} disabled={!puedeEditar}>
                    <Row gutter={[20, 0]}>
                        <Col xs={24} md={14}>
                            <Form.Item
                                name="tournament_phases_id"
                                label="Fase de campeonato"
                                rules={[{ required: true, message: 'Seleccione la fase' }]}
                            >
                                <Select
                                    placeholder="Seleccione fase"
                                    showSearch
                                    optionFilterProp="label"
                                    disabled={tieneFixture}
                                    options={phases.map(phase => ({
                                        value: phase.tournament_phases_id,
                                        label: phase.details || 'Fase sin nombre'
                                    }))}
                                />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={10}>
                            <Form.Item
                                name="max_teams"
                                label="Número máximo de equipos"
                                rules={[
                                    { required: true, message: 'Requerido' },
                                    { type: 'number', min: 2, message: 'Mínimo 2 equipos' }
                                ]}
                            >
                                <InputNumber min={2} placeholder="Ej: 16" style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>

                        {faseConEliminatoria && (
                            <Col xs={24}>
                                <Form.Item
                                    name="qualifiers_count"
                                    label="Equipos que clasifican a la eliminatoria"
                                    rules={[
                                        { required: true, message: 'Indique cuántos equipos clasifican' },
                                        { type: 'number', min: 2, message: 'Mínimo 2 equipos' }
                                    ]}
                                    extra="No hace falta que sea 4, 8 o 16: con un número impar, los mejores ubicados pasan directo a la siguiente ronda."
                                >
                                    <InputNumber min={2} placeholder="Ej: 8" style={{ width: '100%' }} />
                                </Form.Item>
                            </Col>
                        )}
                    </Row>

                    {tieneFixture && (
                        <Alert
                            type="warning"
                            showIcon
                            style={{ marginBottom: 16 }}
                            title="La fase no se puede cambiar"
                            description={`Ya existen ${detalle.matches_count} partidos programados. Elimine el fixture primero.`}
                        />
                    )}

                    <Text type="secondary" style={{ display: 'block', marginBottom: 16, fontSize: 13 }}>
                        El cupo no puede quedar por debajo de los {detalle.teams_count ?? 0} equipos ya inscritos.
                    </Text>

                    {puedeEditar && (
                    <Button
                        type="primary"
                        htmlType="submit"
                        loading={isSaving}
                        icon={<Save size={17} />}
                    >
                        Guardar cambios
                    </Button>
                    )}
                </Form>
            </Card>

            {puedeEditar && (
            <Card
                title={<Text type="danger" strong>Zona de peligro</Text>}
                style={{ maxWidth: 760, marginTop: 20, borderColor: '#fecaca' }}
            >
                <div className="config-peligro">
                    <div>
                        <Text strong style={{ display: 'block' }}>Eliminar esta competencia</Text>
                        <Text type="secondary" style={{ fontSize: 13 }}>
                            {detalle.matches_count ?? 0} partidos y {detalle.teams_count ?? 0} inscripciones
                            dejan de estar disponibles. No se puede deshacer desde el sistema.
                        </Text>
                    </div>
                    <Button
                        danger
                        loading={isDeleting}
                        icon={<Trash2 size={16} />}
                        onClick={eliminar}
                    >
                        Eliminar
                    </Button>
                </div>
            </Card>
            )}
            </>
                        ),
                    },
                    {
                        key: "tarifas",
                        label: "Tarifas",
                        children: <TarifasTab championshipId={championshipId} unitId={detalle.championship_category_id} nombreCategoria={detalle.display_name} />,
                    },
                    {
                        key: "reglas",
                        label: "Reglas",
                        children: <ReglasTab championshipId={championshipId} unitId={detalle.championship_category_id} nombreCategoria={detalle.display_name} />,
                    },
                ]}
            />
        </>
    );
};

export default ConfiguracionPage;
