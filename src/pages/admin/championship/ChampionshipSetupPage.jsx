import { useEffect, useState } from "react";
import { Table, Button, Space, Tooltip, Select, Form, Card, Typography, InputNumber, Tag } from "antd";
import { Edit, Trash2, Save, ChevronRight } from "lucide-react";
import { useParams } from "react-router-dom";
import Swal from "sweetalert2";

import BreadcrumbTorneo from "../../../components/ui/BreadcrumbTorneo";
import BotonAccion from "../../../components/ui/BotonAccion";
import ModalEditarUnidad from "./ModalEditarUnidad";

import { getCategories } from "../../../services/CategoriesService";
import { getTournamentPhasesAll } from "../../../services/TournamentPhasesService";
import { getChampionshipContext } from "../../../services/ChampionshipService";
import { getChampionshipCategoriesByID, createChampionshipCategory, deleteChampionshipCategory } from "../../../services/ChampionshipCategoriesService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { useNavegacionTorneos } from "../../../utils/navegacionTorneos";
import { requiereClasificados } from "../../../utils/formatoTorneo";
import { useAuth } from "../../../context/AuthContext";

const { Text } = Typography;

const ChampionshipSetupPage = () => {
    const { can } = useAuth();
    const puedeEditar = can('torneos.editar');

    const { championshipId } = useParams();
    const { irA } = useNavegacionTorneos();
    const [form] = Form.useForm();

    const [contexto, setContexto] = useState(null);
    const [championshipCategories, setChampionshipCategories] = useState([]);
    const [categories, setCategories] = useState([]);
    const [phases, setPhases] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [selectedUnidad, setSelectedUnidad] = useState(null);
    // "Cuántos clasifican a la eliminatoria" solo aplica a las fases que la
    // incluyen — se decide mirando el texto de la fase elegida, porque el
    // catálogo no trae un campo booleano para esto.
    const faseElegida = Form.useWatch('tournament_phases_id', form);
    const faseConEliminatoria = requiereClasificados(
        phases.find(p => p.tournament_phases_id === faseElegida)?.details
    );
    const [isEditModalVisible, setIsEditModalVisible] = useState(false);

    /////////// CARGA COMPLETA DE LA PANTALLA ///////////
    const PantallaCargar = async () => {
        try {
            setIsLoading(true);
            const [ctx, unidades, cats, fases] = await Promise.all([
                getChampionshipContext(championshipId),
                getChampionshipCategoriesByID(championshipId),
                getCategories(),
                getTournamentPhasesAll()
            ]);
            setContexto(ctx);
            setChampionshipCategories(unidades.map(item => ({ ...item, key: item.championship_category_id })));
            setCategories(cats.map(item => ({ ...item, key: item.category_id })));
            setPhases(fases.map(item => ({ ...item, key: item.tournament_phases_id })));
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo cargar la configuración del torneo" });
        } finally {
            setIsLoading(false);
        }
    };

    /////////// RECARGA TRAS CREAR / EDITAR / BORRAR ///////////
    const UnidadesRecargar = async () => {
        try {
            setIsLoading(true);
            const [ctx, unidades] = await Promise.all([
                getChampionshipContext(championshipId),
                getChampionshipCategoriesByID(championshipId)
            ]);
            setContexto(ctx);
            setChampionshipCategories(unidades.map(item => ({ ...item, key: item.championship_category_id })));
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo actualizar el listado" });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        PantallaCargar();
    }, [championshipId]);

    /////////// ASIGNAR CATEGORÍA AL CAMPEONATO ///////////
    const dataRowCreate = async (values) => {
        try {
            setIsSaving(true);
            const response = await createChampionshipCategory({
                championship_id: Number(championshipId),
                category_id: values.category_id,
                tournament_phases_id: values.tournament_phases_id,
                max_teams: values.max_teams,
                // Solo tiene sentido si la fase elegida incluye eliminatoria;
                // en las demás no se manda para no pisar una validación que
                // no debería aplicar.
                ...(faseConEliminatoria ? { qualifiers_count: values.qualifiers_count } : {})
            });
            form.resetFields();
            UnidadesRecargar();

            const result = await Swal.fire({
                icon: "success",
                title: "¡Éxito!",
                text: response?.mensaje || "Categoría asignada al campeonato con éxito",
                showCancelButton: true,
                confirmButtonText: response?.next_step?.label || "Ir a la competencia",
                cancelButtonText: "Seguir agregando categorías",
                confirmButtonColor: "#10b981",
                cancelButtonColor: "#3085d6"
            });
            if (result.isConfirmed) irA(response.next_step);
        } catch (error) {
            manejarErrorApi(error, {
                form,
                campos: ['category_id', 'tournament_phases_id', 'max_teams', 'qualifiers_count'],
                titulo: "No se pudo guardar la configuración"
            });
        } finally {
            setIsSaving(false);
        }
    };

    /////////// MODAL DE EDICIÓN ///////////
    const openEditModal = (record) => {
        setSelectedUnidad(record);
        setIsEditModalVisible(true);
    };

    /////////// DESVINCULAR UNIDAD DE COMPETENCIA ///////////
    const dataRowDelete = async (championshipCategoryId) => {
        const result = await Swal.fire({
            title: "¿Estás seguro?",
            text: "Se desvinculará esta categoría de la configuración del torneo",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#d33",
            cancelButtonColor: "#3085d6",
            confirmButtonText: "Sí, eliminar",
            cancelButtonText: "Cancelar"
        });

        if (result.isConfirmed) {
            try {
                setIsLoading(true);
                const response = await deleteChampionshipCategory(championshipCategoryId);
                Swal.fire("¡Eliminado!", response?.mensaje || "Categoría desvinculada correctamente", "success");
                UnidadesRecargar();
            } catch (error) {
                manejarErrorApi(error, { titulo: "No se pudo desvincular la categoría" });
            } finally {
                setIsLoading(false);
            }
        }
    };

    const columns = [
        {
            // El backend ya arma el nombre: no se compone details + gender en el frontend
            title: 'Categoría',
            dataIndex: 'display_name',
            key: 'display_name',
            render: (text) => <Text strong>{text}</Text>
        },
        {
            title: 'Fase de campeonato',
            dataIndex: 'tournament_phase_details',
            key: 'tournament_phase_details',
            render: (text, record) =>
                text
                || phases.find(p => p.tournament_phases_id === record.tournament_phases_id)?.details
                || "Sin definir"
        },
        {
            title: 'Cupo',
            key: 'cupo',
            render: (_, record) => (
                <Space>
                    <Text>{record.teams_count} de {record.max_teams} equipos</Text>
                    {record.is_full
                        ? <Tag color="orange">Completo</Tag>
                        : <Tag color="green">{record.slots_available} libres</Tag>}
                </Space>
            )
        },
        {
            title: 'Partidos',
            dataIndex: 'matches_count',
            key: 'matches_count',
            render: (value) => <Tag color="blue">{value ?? 0}</Tag>
        },
        {
            // Ya no hay botón "Entrar": la fila entera entra a la competencia y el
            // chevron lo anuncia. Un botón dentro de la fila competía con ese gesto
            // y llenaba la columna de acciones de controles que hacían lo mismo.
            title: 'Acciones',
            key: 'acciones',
            align: 'right',
            render: (_, record) => (
                // Sin stopPropagation, editar o eliminar dispararía también la
                // navegación de la fila
                <Space size="small" onClick={(e) => e.stopPropagation()}>
                    {puedeEditar && (<>
                    <Tooltip title="Editar fase y cupo">
                        <Button type="text" icon={<Edit size={16} />} onClick={() => openEditModal(record)} />
                    </Tooltip>

                    <Tooltip
                        title={record.can_delete
                            ? "Eliminar"
                            : "No se puede desvincular: tiene partidos registrados o es la única competencia de un torneo único"}
                    >
                        {/* El span es necesario: antd no dispara tooltips sobre botones deshabilitados */}
                        <span>
                            <Button
                                type="text"
                                danger
                                disabled={!record.can_delete}
                                icon={<Trash2 size={16} />}
                                onClick={() => dataRowDelete(record.championship_category_id)}
                            />
                        </span>
                    </Tooltip>
                    </>)}

                    {/* El grupo frena el clic (para editar/eliminar); la flecha entra por su cuenta */}
                    <Tooltip title={record.primary_action?.label || 'Entrar a la competencia'}>
                        <Button
                            type="text"
                            aria-label="Entrar a la competencia"
                            icon={<ChevronRight size={18} className="fila-entrar__chevron" />}
                            onClick={() => irA(record.primary_action)}
                        />
                    </Tooltip>
                </Space>
            )
        }
    ];

    return (
        <div className="equipos-page">
            <BreadcrumbTorneo items={contexto?.breadcrumb} />

            <div className="page-header-container">
                <div className="header-text">
                    <h1 className="page-title">{contexto?.name || "Cargando..."}</h1>
                    <p className="page-subtitle">
                        {contexto?.type_label} · {contexto?.totals?.categorias ?? 0} categorías ·{' '}
                        {contexto?.totals?.equipos ?? 0} equipos · {contexto?.totals?.partidos ?? 0} partidos
                    </p>
                </div>
                <div className="header-actions">
                    <BotonAccion nav={{ action: 'go_championships', label: 'Volver a Torneos' }} />
                </div>
            </div>

            <Card title="Agregar categoría al campeonato">
                {puedeEditar && (
                <Form form={form} layout="vertical" onFinish={dataRowCreate}>
                    <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                        <Form.Item
                            name="category_id"
                            label="Selecciona una categoría"
                            rules={[{ required: true, message: 'Requerido' }]}
                            style={{ flex: 1, minWidth: 220 }}
                        >
                            <Select
                                placeholder="Seleccione categoría"
                                showSearch
                                optionFilterProp="label"
                                options={categories.map(category => {
                                    const genderLabel = category.gender === 'M' ? 'Masculino'
                                        : category.gender === 'F' ? 'Femenino'
                                            : category.gender;
                                    return {
                                        value: category.category_id,
                                        label: `${category.details} - ${genderLabel}`
                                    };
                                })}
                            />
                        </Form.Item>

                        <Form.Item
                            name="tournament_phases_id"
                            label="Fase de campeonato"
                            rules={[{ required: true, message: 'Requerido' }]}
                            style={{ flex: 1, minWidth: 220 }}
                        >
                            <Select
                                placeholder="Seleccione fase"
                                showSearch
                                optionFilterProp="label"
                                options={phases.map(phase => ({
                                    value: phase.tournament_phases_id,
                                    label: phase.details || 'Fase sin nombre'
                                }))}
                            />
                        </Form.Item>

                        <Form.Item
                            name="max_teams"
                            label="Número máximo de equipos"
                            rules={[
                                { required: true, message: 'Requerido' },
                                { type: 'number', min: 2, message: 'Mínimo 2 equipos' }
                            ]}
                            style={{ flex: 1, minWidth: 180 }}
                        >
                            <InputNumber min={2} placeholder="Ej: 16" style={{ width: '100%' }} />
                        </Form.Item>

                        {faseConEliminatoria && (
                            <Form.Item
                                name="qualifiers_count"
                                label="Equipos que clasifican a la eliminatoria"
                                rules={[
                                    { required: true, message: 'Indique cuántos equipos clasifican' },
                                    { type: 'number', min: 2, message: 'Mínimo 2 equipos' }
                                ]}
                                extra="No hace falta que sea 4, 8 o 16: con un número impar, los mejores ubicados pasan directo a la siguiente ronda."
                                style={{ flex: 1, minWidth: 220 }}
                            >
                                <InputNumber min={2} placeholder="Ej: 8" style={{ width: '100%' }} />
                            </Form.Item>
                        )}

                        <Form.Item>
                            <Button type="primary" htmlType="submit" loading={isSaving} icon={<Save size={18} />}>
                                Guardar
                            </Button>
                        </Form.Item>
                    </div>
                </Form>
                )}

                <Table
                    dataSource={championshipCategories}
                    columns={columns}
                    loading={isLoading}
                    style={{ marginTop: 24 }}
                    pagination={{ pageSize: 10, responsive: true, showSizeChanger: false }}
                    scroll={{ x: 'max-content' }}
                    locale={{ emptyText: 'No hay categorías configuradas para este torneo' }}
                    rowClassName="fila-entrar"
                    onRow={(record) => ({
                        onClick: () => irA(record.primary_action),
                        // Con teclado la fila también tiene que ser alcanzable
                        tabIndex: 0,
                        onKeyDown: (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                irA(record.primary_action);
                            }
                        }
                    })}
                />
            </Card>

            <ModalEditarUnidad
                open={isEditModalVisible}
                unidad={selectedUnidad}
                onClose={() => setIsEditModalVisible(false)}
                onSaved={() => {
                    setIsEditModalVisible(false);
                    UnidadesRecargar();
                }}
            />
        </div>
    );
};

export default ChampionshipSetupPage;
