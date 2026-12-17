import { useEffect, useState } from "react";
import { Table, Button, Space, Tooltip, Tag, Typography, Input, Form, Modal, Select } from "antd";
import { Edit, Trash2, Plus, Trophy } from "lucide-react";
import { getCategories, createCategory, updateCategory, deleteCategory } from "../../../services/CategoriesService";
import Swal from "sweetalert2";
import { useAuth } from "../../../context/AuthContext";

const { Text } = Typography;
const { Search, TextArea } = Input;

const CategoryPage = () => {
  // Todos ven la pantalla; solo quien tiene el permiso ve crear, editar y eliminar
  const { can } = useAuth();
  const puedeEditar = can('catalogos.editar');

    const [dataList, setDataList] = useState([]); // Datos que se muestran (filtrados)
    const [filteredData, setFilteredData] = useState([]); // Datos que se muestran (filtrados)
    const [isLoading, setIsLoading] = useState(true);
    // --- ESTADOS PARA MODALES SEPARADOS ---
    const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
    const [isUpdateModalVisible, setIsUpdateModalVisible] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState(null);
    // const [championshipsData, setChampionshipsData] = useState([]);

    const [createForm] = Form.useForm();
    const [updateForm] = Form.useForm();

    /////////// LISTAR EQUIPOS ///////////
    const categoryList = async () => {
        try {
            setIsLoading(true);
            const response = await getCategories();
            console.log("response torneos:", response);
            const dataWithKeys = response.map(item => ({
                ...item,
                key: item.category_id
            }));
            setDataList(dataWithKeys);
            setFilteredData(dataWithKeys); // Inicializar también los filtrados
            console.log("DATA PARA FILTRAR:", dataWithKeys);
        } catch {
            Swal.fire("Error", "No se pudieron cargar los equipos", "error");
        } finally {
            setIsLoading(false);
        }
    };

    ///////// INSERTAR EQUIPO ///////////
    const dataRowCreate = async (values) => {
        try {
            await createCategory(values);
            Swal.fire("¡Éxito!", "Equipo creado correctamente", "success");
            setIsCreateModalVisible(false);
            createForm.resetFields();
            categoryList();
        } catch {
            console.error("No se pudo crear el equipo");
        }
    };

    // /////////// ACTUALIZAR EQUIPO ///////////
    const dataRowUpdate = async (values) => {
        try {
            await updateCategory(selectedCategory.category_id, values);
            Swal.fire("¡Éxito!", "Equipo actualizado correctamente", "success");
            setIsUpdateModalVisible(false);
            updateForm.resetFields();
            categoryList();
        } catch {
            console.error("No se pudo actualizar el equipo");
        }
    };

    // /////////// ELIMINAR EQUIPO ///////////
    const dataRowDelete = async (equipo_id) => {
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
                    await deleteCategory(equipo_id);
                    Swal.fire("¡Eliminado!", "El equipo ha sido eliminado.", "success");
                    categoryList();
                } catch {
                    Swal.fire("Error", "No se pudo eliminar el equipo", "error");
                }
            }
        });
    };

    /////////// FUNCIÓN DE BÚSQUEDA ///////////
    const handleSearch = (value) => {
        const term = value.toLowerCase();
        const filtered = dataList.filter(item =>
            item.details?.toLowerCase().includes(term) || // Busca en el nombre de la categoría
            item.gender?.toLowerCase().includes(term)
        );
        setFilteredData(filtered);
    };

    /////////// MODAL DE EDICION ///////////
    const openEditModal = (record) => {
        setSelectedCategory(record);
        console.log('recordsss', record);
        updateForm.setFieldsValue(record); // Carga los datos en el formulario de update
        setIsUpdateModalVisible(true);
    };

    useEffect(() => {
        categoryList();
    }, []);


    const columns = [
        {
            title: 'Categoría',
            dataIndex: 'details',
            key: 'details',
        },
        // {
        //     title: 'Género',
        //     dataIndex: 'gender',
        //     key: 'gender',
        //     render: (type) => {
        //         const typeConfig = {
        //             'unique': { label: 'Único' },
        //             'categories': { label: 'Por Categorías' },
        //             'especial': { label: 'Invitacional' }
        //         };
        //         const { label } = typeConfig[type] || { label: type };
        //         return (
        //             <Text> {label}</Text>
        //         );
        //     },
        // },
        {
            title: 'Género',
            dataIndex: 'gender',
            key: 'gender',
            render: (type) => {
                const typeConfig = {
                    'M': { label: 'Masculino' },
                    'F': { label: 'Femenino' }
                };
                const { label } = typeConfig[type] || { label: type };
                return (
                    <Text> {label}</Text>
                );
            },
        },
        {
            title: 'Estado',
            dataIndex: 'status',
            key: 'status',
            render: (status) => {
                const color = status === 'V' ? 'success' : 'error';
                const texto = status === 'V' ? 'Vigente' : 'Eliminado';
                return (
                    <Tag color={color} style={{ fontWeight: '600', borderRadius: '4px' }}>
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
                    <h1 className="page-title">Gestión de Categorías</h1>
                    <p className="page-subtitle">
                        Listado oficial de categorías activas en la Liga Divino Niño.
                    </p>
                </div>

                <div className="header-actions">
                    <Search
                        className="search-input"
                        placeholder="Buscar equipo..."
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
                        Nueva Categoría
                    </Button>
                    )}
                </div>
            </div>

            <div className="table-container" >
                <Table
                    columns={columns}
                    dataSource={filteredData} // Usamos la data filtrada
                    loading={isLoading}
                    pagination={{
                        pageSize: 10,
                        responsive: true, // Hace que la paginación sea amigable en móviles
                        showSizeChanger: false
                    }}
                    scroll={{ x: 'max-content' }} // <-- CLAVE: Permite deslizar la tabla si no cabe
                    locale={{ emptyText: 'No hay equipos registrados' }}
                />
            </div>

            {/* --- MODAL DE CREACIÓN --- */}
            <Modal
                title="Añadir Nueva Categoría"
                open={isCreateModalVisible}
                onOk={() => createForm.submit()}
                onCancel={() => setIsCreateModalVisible(false)}
                okText="Guardar"
                centered
            >
                <Form form={createForm} layout="vertical" onFinish={dataRowCreate}>
                    <Form.Item
                        name="details"
                        label="Nombre de la categoría"
                        rules={[{ required: true, message: 'Por favor ingrese el nombre' }]}
                    >
                        <Input placeholder="Ej: Senior" />
                    </Form.Item>
                    <Form.Item
                        name="gender"
                        label="Género"
                        rules={[{ required: true, message: 'Seleccione una opción' }]}
                    >
                        <Select
                            placeholder="Seleccione una opción"
                            allowClear
                            showSearch
                            style={{ width: '100%' }} // Cambiado a 100% para que se vea bien en el modal
                            options={[
                                { value: 'M', label: 'Masculino' },
                                { value: 'F', label: 'Femenino' },
                            ]}
                        />
                    </Form.Item>
                    <Form.Item name="description" label="Descripción" >
                        <TextArea
                            rows={4}
                            placeholder="Escriba los detalles de la categoria aquí..."
                            showCount
                            maxLength={500}
                        />
                    </Form.Item>
                </Form>
            </Modal>

            {/* --- MODAL DE EDICIÓN --- */}
            <Modal
                title="Editar Equipo"
                open={isUpdateModalVisible}
                onOk={() => updateForm.submit()}
                onCancel={() => setIsUpdateModalVisible(false)}
                okText="Actualizar"
            >
                <Form form={updateForm} layout="vertical" onFinish={dataRowUpdate}>
                    <Form.Item name="details" label="Nombre Categoria" rules={[{ required: true }]}>
                        <Input />
                    </Form.Item>
                    <Form.Item name="gender" label="Género" rules={[{ required: true }]}>
                        <Select
                            placeholder="Seleccione una opción"
                            allowClear
                            showSearch
                            style={{ width: '100%' }} // Cambiado a 100% para que se vea bien en el modal
                            options={[
                                { value: 'M', label: 'Masculino' },
                                { value: 'F', label: 'Femenino' },
                            ]}
                        />
                    </Form.Item>
                    <Form.Item name="description" label="Descripción" >
                        <TextArea
                            rows={4}
                            placeholder="Escriba los detalles de la categoria aquí..."
                            showCount
                            maxLength={500}
                        />
                    </Form.Item>
                    <Form.Item name="status" label="Estado">
                        <Select options={[{ value: 'V', label: 'Vigente' }, { value: 'E', label: 'Eliminado' }]} />
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
};

export default CategoryPage;