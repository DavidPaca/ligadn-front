import { useEffect, useState } from "react";
import { Table, Button, Space, Tooltip, Tag, Typography, Input, Form, Modal, Select, DatePicker, InputNumber, Row, Col } from "antd";
import { Edit, Trash2, Plus, Trophy } from "lucide-react";
import dayjs from "dayjs";
import Swal from "sweetalert2";

import BotonAccion from "../../../components/ui/BotonAccion";
import { getChampionshipAC, createChampionship, updateChampionship, deleteChampionship } from "../../../services/ChampionshipService";
import { getTournamentPhasesAll } from "../../../services/TournamentPhasesService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { useNavegacionTorneos } from "../../../utils/navegacionTorneos";
import { useAuth } from "../../../context/AuthContext";

const { Text } = Typography;
const { Search, TextArea } = Input;

const ChampionshipPage = () => {
  // Todos ven la pantalla; solo quien tiene el permiso ve crear, editar y eliminar
  const { can } = useAuth();
  const puedeEditar = can('torneos.editar');

    const { irA } = useNavegacionTorneos();

    const [dataList, setDataList] = useState([]);
    const [filteredData, setFilteredData] = useState([]);
    const [phases, setPhases] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
    const [isUpdateModalVisible, setIsUpdateModalVisible] = useState(false);
    const [selectedChampionship, setSelectedChampionship] = useState(null);

    const [createForm] = Form.useForm();
    const [updateForm] = Form.useForm();

    // La fase y el cupo solo se piden cuando el torneo es de tipo único
    const tipoSeleccionado = Form.useWatch('type', createForm);

    /////////// LISTAR TORNEOS ///////////
    const ChampionshipList = async () => {
        try {
            setIsLoading(true);
            const response = await getChampionshipAC();
            const dataWithKeys = response.map(item => ({
                ...item,
                key: item.championship_id
            }));
            setDataList(dataWithKeys);
            setFilteredData(dataWithKeys);
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudieron cargar los torneos" });
        } finally {
            setIsLoading(false);
        }
    };

    /////////// LISTAR FASES ///////////
    const PhasesList = async () => {
        try {
            const response = await getTournamentPhasesAll();
            setPhases(response);
        } catch (error) {
            console.error("Error al cargar las fases:", error);
        }
    };

    useEffect(() => {
        ChampionshipList();
        PhasesList();
    }, []);

    /////////// CREAR TORNEO ///////////
    const dataRowCreate = async (values) => {
        try {
            setIsLoading(true);
            // El backend asigna status, status_championship y user_id (sale del token)
            const dataParaEnviar = {
                name: values.name,
                type: values.type,
                start_date: values.start_date ? values.start_date.format('YYYY-MM-DD') : null,
                end_date: values.end_date ? values.end_date.format('YYYY-MM-DD') : null,
                description: values.description || null
            };

            if (values.type === 'unique') {
                dataParaEnviar.tournament_phases_id = values.tournament_phases_id;
                dataParaEnviar.max_teams = values.max_teams;
            }

            const response = await createChampionship(dataParaEnviar);
            setIsCreateModalVisible(false);
            createForm.resetFields();

            await Swal.fire("¡Éxito!", response?.mensaje || "Campeonato creado con éxito", "success");
            // No se vuelve a la datatable: el backend indica a dónde seguir
            irA(response.next_step);
        } catch (error) {
            manejarErrorApi(error, {
                form: createForm,
                campos: ['name', 'type', 'start_date', 'end_date', 'tournament_phases_id', 'max_teams'],
                titulo: "No se pudo crear el campeonato"
            });
        } finally {
            setIsLoading(false);
        }
    };

    /////////// ACTUALIZAR TORNEO ///////////
    const dataRowUpdate = async (values) => {
        try {
            await updateChampionship(selectedChampionship.championship_id, {
                name: values.name,
                start_date: values.start_date ? values.start_date.format('YYYY-MM-DD') : null,
                end_date: values.end_date ? values.end_date.format('YYYY-MM-DD') : null,
                description: values.description || null,
                status_championship: values.status_championship
            });
            Swal.fire("¡Éxito!", "Torneo actualizado correctamente", "success");
            setIsUpdateModalVisible(false);
            updateForm.resetFields();
            ChampionshipList();
        } catch (error) {
            manejarErrorApi(error, {
                form: updateForm,
                campos: ['name', 'start_date', 'end_date'],
                titulo: "No se pudo actualizar el torneo"
            });
        }
    };

    /////////// ELIMINAR TORNEO ///////////
    const dataRowDelete = async (championship_id) => {
        Swal.fire({
            title: "¿Estás seguro?",
            text: "¡No podrás revertir esto!",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#d33",
            cancelButtonColor: "#3085d6",
            confirmButtonText: "Sí, eliminar",
            cancelButtonText: "Cancelar"
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await deleteChampionship(championship_id);
                    Swal.fire("¡Eliminado!", "El torneo ha sido eliminado.", "success");
                    ChampionshipList();
                } catch (error) {
                    manejarErrorApi(error, { titulo: "No se pudo eliminar el torneo" });
                }
            }
        });
    };

    /////////// FUNCIÓN DE BÚSQUEDA ///////////
    const handleSearch = (value) => {
        const term = value.toLowerCase();
        const filtered = dataList.filter(item =>
            item.name?.toLowerCase().includes(term) ||
            item.type?.toLowerCase().includes(term) ||
            item.type_label?.toLowerCase().includes(term)
        );
        setFilteredData(filtered);
    };

    /////////// MODAL DE EDICIÓN ///////////
    const openEditModal = (record) => {
        setSelectedChampionship(record);
        updateForm.setFieldsValue({
            ...record,
            start_date: record.start_date ? dayjs(record.start_date) : null,
            end_date: record.end_date ? dayjs(record.end_date) : null
        });
        setIsUpdateModalVisible(true);
    };

    const columns = [
        {
            title: 'Torneo',
            dataIndex: 'name',
            key: 'name',
        },
        {
            title: 'Tipo',
            key: 'type_label',
            render: (_, record) => (
                <Space>
                    {/* type_label ya viene traducido desde el backend */}
                    <Text>{record.type_label || record.type}</Text>
                    {record.is_configured === false && <Tag color="warning">Sin configurar</Tag>}
                </Space>
            ),
        },
        {
            title: 'Fecha de Inicio',
            dataIndex: 'start_date',
            key: 'start_date',
            render: (text) => <Tag color="blue">{text}</Tag>
        },
        {
            title: 'Fecha de Finalización',
            dataIndex: 'end_date',
            key: 'end_date',
            render: (text) => <Tag color="red">{text}</Tag>
        },
        {
            title: 'Estado',
            dataIndex: 'status_championship',
            key: 'status_championship',
            render: (status) => {
                const statusConfig = {
                    'PE': { color: 'orange', texto: 'PENDIENTE' },
                    'AC': { color: 'success', texto: 'ACTIVO' },
                    'FI': { color: 'blue', texto: 'FINALIZADO' },
                    'CA': { color: 'error', texto: 'CANCELADO' }
                };
                const { color, texto } = statusConfig[status] || { color: 'default', texto: 'DESCONOCIDO' };
                return (
                    <Tag color={color} style={{ fontWeight: '600', borderRadius: '4px', minWidth: '90px', textAlign: 'center' }}>
                        {texto}
                    </Tag>
                );
            },
        },
        {
            title: 'Acciones',
            key: 'acciones',
            render: (_, record) => (
                <Space size="middle">
                    {/* El backend decide etiqueta y destino: la columna es idéntica para los dos tipos */}
                    <BotonAccion nav={record.primary_action} type="primary" ghost size="small" />

                    {puedeEditar && (<>
                    <Tooltip title="Editar">
                        <Button type="text" icon={<Edit size={16} />} onClick={() => openEditModal(record)} />
                    </Tooltip>

                    <Tooltip title="Eliminar">
                        <Button type="text" danger icon={<Trash2 size={16} />} onClick={() => dataRowDelete(record.championship_id)} />
                    </Tooltip>
                    </>)}
                </Space>
            ),
        },
    ];

    return (
        <div className="equipos-page">
            {/* Encabezado Responsivo */}
            <div className="page-header-container">
                <div className="header-text">
                    <h1 className="page-title">Gestión de Torneos</h1>
                    <p className="page-subtitle">
                        Listado oficial de torneos activos en la Liga Divino Niño.
                    </p>
                </div>

                <div className="header-actions">
                    <Search
                        className="search-input"
                        placeholder="Buscar torneo..."
                        allowClear
                        onSearch={handleSearch}
                        onChange={(e) => handleSearch(e.target.value)}
                    />
                    {puedeEditar && (
                    <Button
                        type="primary"
                        className="btn-add-equipo"
                        icon={<Plus size={18} />}
                        onClick={() => setIsCreateModalVisible(true)}
                    >
                        Nuevo Torneo
                    </Button>
                    )}
                </div>
            </div>

            <div className="table-container">
                <Table
                    columns={columns}
                    dataSource={filteredData}
                    loading={isLoading}
                    pagination={{
                        pageSize: 10,
                        responsive: true,
                        showSizeChanger: false
                    }}
                    scroll={{ x: 'max-content' }}
                    locale={{ emptyText: 'No hay torneos registrados' }}
                />
            </div>

            {/* --- MODAL DE CREACIÓN --- */}
            <Modal
                title="Añadir Nuevo Torneo"
                open={isCreateModalVisible}
                onOk={() => createForm.submit()}
                onCancel={() => setIsCreateModalVisible(false)}
                okText="Guardar"
                cancelText="Cancelar"
                centered
            >
                <Form form={createForm} layout="vertical" onFinish={dataRowCreate}>
                    <Form.Item
                        name="name"
                        label="Nombre del Campeonato"
                        rules={[{ required: true, message: 'Por favor ingrese el nombre' }]}
                    >
                        <Input placeholder="Ej: Copa de Verano 2026" />
                    </Form.Item>

                    <Form.Item
                        name="type"
                        label="Tipo de Torneo"
                        rules={[{ required: true, message: 'Seleccione un tipo' }]}
                    >
                        <Select
                            placeholder="Seleccione el tipo de torneo"
                            allowClear
                            style={{ width: '100%' }}
                            suffixIcon={<Trophy size={14} />}
                            onChange={() => createForm.setFieldsValue({ tournament_phases_id: undefined, max_teams: undefined })}
                            options={[
                                { value: 'unique', label: 'Torneo Único' },
                                { value: 'categories', label: 'Torneo Por Categorías' },
                            ]}
                        />
                    </Form.Item>

                    {/* Un torneo único crea su competencia de una vez: necesita fase y cupo */}
                    {tipoSeleccionado === 'unique' && (
                        <Row gutter={16}>
                            <Col span={12}>
                                <Form.Item
                                    name="tournament_phases_id"
                                    label="Fase del torneo"
                                    rules={[{ required: true, message: 'Seleccione la fase del torneo' }]}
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
                            </Col>
                            <Col span={12}>
                                <Form.Item
                                    name="max_teams"
                                    label="Nº máximo de equipos"
                                    rules={[
                                        { required: true, message: 'Indique el número máximo de equipos' },
                                        { type: 'number', min: 2, message: 'Mínimo 2 equipos' }
                                    ]}
                                >
                                    <InputNumber min={2} placeholder="Ej: 8" style={{ width: '100%' }} />
                                </Form.Item>
                            </Col>
                        </Row>
                    )}

                    <Row gutter={16}>
                        <Col span={12}>
                            <Form.Item name="start_date" label="Fecha de Inicio">
                                <DatePicker style={{ width: '100%' }} placeholder="Inicio" />
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item name="end_date" label="Fecha de Finalización">
                                <DatePicker style={{ width: '100%' }} placeholder="Fin" />
                            </Form.Item>
                        </Col>
                    </Row>

                    <Form.Item name="description" label="Descripción">
                        <TextArea
                            rows={4}
                            placeholder="Escriba los detalles del torneo aquí..."
                            showCount
                            maxLength={500}
                        />
                    </Form.Item>
                </Form>
            </Modal>

            {/* --- MODAL DE EDICIÓN --- */}
            <Modal
                title="Editar Torneo"
                open={isUpdateModalVisible}
                onOk={() => updateForm.submit()}
                onCancel={() => setIsUpdateModalVisible(false)}
                okText="Actualizar"
                cancelText="Cancelar"
                centered
            >
                <Form form={updateForm} layout="vertical" onFinish={dataRowUpdate}>
                    <Form.Item
                        name="name"
                        label="Nombre del Campeonato"
                        rules={[{ required: true, message: 'Por favor ingrese el nombre' }]}
                    >
                        <Input />
                    </Form.Item>

                    {/* El tipo define la estructura del torneo: no se cambia después de crearlo */}
                    <Form.Item name="type" label="Tipo de Torneo">
                        <Select
                            disabled
                            options={[
                                { value: 'unique', label: 'Torneo Único' },
                                { value: 'categories', label: 'Torneo Por Categorías' },
                            ]}
                        />
                    </Form.Item>

                    <Row gutter={16}>
                        <Col span={12}>
                            <Form.Item name="start_date" label="Fecha de Inicio">
                                <DatePicker style={{ width: '100%' }} placeholder="Inicio" />
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item name="end_date" label="Fecha de Finalización">
                                <DatePicker style={{ width: '100%' }} placeholder="Fin" />
                            </Form.Item>
                        </Col>
                    </Row>

                    <Form.Item name="status_championship" label="Estado">
                        <Select
                            options={[
                                { value: 'PE', label: 'PENDIENTE' },
                                { value: 'AC', label: 'ACTIVO' },
                                { value: 'FI', label: 'FINALIZADO' },
                                { value: 'CA', label: 'CANCELADO' },
                            ]}
                        />
                    </Form.Item>

                    <Form.Item name="description" label="Descripción">
                        <TextArea rows={3} showCount maxLength={500} />
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
};

export default ChampionshipPage;
