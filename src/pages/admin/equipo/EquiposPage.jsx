import { useEffect, useState } from "react";
import { Table, Button, Space, Tooltip, Tag, Typography, Input, Form, Modal, Popconfirm, Select, Upload } from "antd";
import { Edit, Trash2, Plus, ShieldCheck, Eye, ImagePlus } from "lucide-react";
import { getEquipo, createEquipo, updateEquipo, deleteEquipo } from "../../../services/EquipoService";
import { ApiStorage } from "../../../services/ApiRest";
import Swal from "sweetalert2";
import { useAuth } from "../../../context/AuthContext";

const { Text } = Typography;
const { Search, TextArea } = Input;

function EquiposPage() {
  // Todos ven la pantalla; solo quien tiene el permiso ve crear, editar y eliminar
  const { can } = useAuth();
  const puedeEditar = can('equipos.editar');

  const [equiposData, setEquiposData] = useState([]); // Base de datos completa
  const [filteredData, setFilteredData] = useState([]); // Datos que se muestran (filtrados)
  const [isLoading, setIsLoading] = useState(true);
  // --- ESTADOS PARA MODALES SEPARADOS ---
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [isUpdateModalVisible, setIsUpdateModalVisible] = useState(false);
  const [selectedEquipo, setSelectedEquipo] = useState(null);
  const [isImageModalVisible, setIsImageModalVisible] = useState(false);
  const [selectedImageEquipo, setSelectedImageEquipo] = useState(null);

  const [createForm] = Form.useForm();
  const [updateForm] = Form.useForm();

  //                                                        *****************************************************************
  // *******************************************************                               DATA                              *******************************************************                                                                 *
  //                                                        *****************************************************************
  /////////// LISTAR EQUIPOS ///////////
  const EquipoList = async () => {
    try {
      setIsLoading(true);
      const response = await getEquipo();
      const dataWithKeys = response.map(item => ({
        ...item,
        key: item.equipo_id
      }));
      setEquiposData(dataWithKeys);
      setFilteredData(dataWithKeys); // Inicializar también los filtrados
    } catch {
      Swal.fire("Error", "No se pudieron cargar los equipos", "error");
    } finally {
      setIsLoading(false);
    }
  };

  /////////// AYUDANTES PARA LA IMAGEN ///////////
  // El backend ya arma la URL lista en 'imagen_url'; 'imagen' es solo la ruta relativa de storage
  const getImagenSrc = (record) => {
    if (!record) return null;
    if (record.imagen_url) return record.imagen_url;
    if (!record.imagen) return null;
    if (/^https?:\/\//i.test(record.imagen)) return record.imagen;
    return ApiStorage ? `${ApiStorage}/${record.imagen}` : record.imagen;
  };

  // Convierte el campo 'imagen' del formulario (fileList de antd) + el resto de valores en un FormData
  const buildEquipoFormData = (values, { hadImagen = false } = {}) => {
    const { imagen, ...rest } = values;
    const formData = new FormData();
    Object.entries(rest).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, value);
      }
    });

    const fileItem = imagen?.[0];
    if (fileItem?.originFileObj) {
      // Se seleccionó una imagen nueva
      formData.append('imagen', fileItem.originFileObj);
    } else if (hadImagen && !fileItem) {
      // El usuario quitó la imagen que ya existía
      formData.append('imagen', '');
    }
    // Si no hay archivo nuevo y la imagen previa sigue en la lista, no se envía: se mantiene la actual en el backend

    return formData;
  };

  /////////// INSERTAR EQUIPO ///////////
  const EquipoCreate = async (values) => {
    try {
      await createEquipo(buildEquipoFormData(values));
      Swal.fire("¡Éxito!", "Equipo creado correctamente", "success");
      setIsCreateModalVisible(false);
      createForm.resetFields();
      EquipoList();
    } catch {
      console.error("No se pudo crear el equipo");
    }
  };

  /////////// ACTUALIZAR EQUIPO ///////////
  const EquipoUpdate = async (values) => {
    try {
      const formData = buildEquipoFormData(values, { hadImagen: Boolean(selectedEquipo?.imagen) });
      await updateEquipo(selectedEquipo.equipo_id, formData);
      Swal.fire("¡Éxito!", "Equipo actualizado correctamente", "success");
      setIsUpdateModalVisible(false);
      updateForm.resetFields();
      EquipoList();
    } catch {
      console.error("No se pudo actualizar el equipo");
    }
  };

  /////////// ELIMINAR EQUIPO ///////////
  const EquipoDelete = async (equipo_id) => {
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
          await deleteEquipo(equipo_id);
          Swal.fire("¡Eliminado!", "El equipo ha sido eliminado.", "success");
          EquipoList();
        } catch {
          Swal.fire("Error", "No se pudo eliminar el equipo", "error");
        }
      }
    });
  };

  /////////// FUNCIÓN DE BÚSQUEDA ///////////
  const handleSearch = (value) => {
    const term = value.toLowerCase();
    const filtered = equiposData.filter(item =>
      item.nombre_completo.toLowerCase().includes(term) ||
      item.nombre_corto.toLowerCase().includes(term) ||
      item.abrebiatura?.toLowerCase().includes(term) ||
      (item.genre === 'M' && 'masculino'.includes(term)) ||
      (item.genre === 'F' && 'femenino'.includes(term))
    );
    setFilteredData(filtered);
  };

  /////////// MODAL DE EDICION ///////////
  const openEditModal = (record) => {
    setSelectedEquipo(record);
    updateForm.setFieldsValue({
      ...record,
      // Precargamos la imagen actual como archivo "ya subido" para que se vea en el Upload
      imagen: record.imagen
        ? [{ uid: '-1', name: 'imagen-actual', status: 'done', url: getImagenSrc(record) }]
        : [],
    });
    setIsUpdateModalVisible(true);
  };

  /////////// MODAL DE VISTA DE IMAGEN ///////////
  const openImageModal = (record) => {
    setSelectedImageEquipo(record);
    setIsImageModalVisible(true);
  };

  // Normaliza el evento del Upload de antd al array de archivos que espera el Form
  const normFile = (e) => (Array.isArray(e) ? e : e?.fileList);

  useEffect(() => {
    EquipoList();
  }, []);


  const columns = [
    {
      title: 'Equipo',
      dataIndex: 'nombre_completo',
      key: 'nombre_completo',
      render: (text) => (
        <Space>
          <div className="team-logo-placeholder" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9', borderRadius: '6px', padding: '4px' }}>
            <ShieldCheck size={18} color="#64748b" />
          </div>
          <Text strong>{text}</Text>
        </Space>
      ),
    },
    {
      title: 'Nombre Corto',
      dataIndex: 'nombre_corto',
      key: 'nombre_corto',
    },
    {
      title: 'Abreviatura',
      dataIndex: 'abrebiatura',
      key: 'abrebiatura',
      render: (text) => <Tag color="blue">{text}</Tag>
    },
    // {
    //   title: 'Género',
    //   dataIndex: 'genre',
    //   key: 'genre',
    //   render: (genre) => {
    //     const color = genre === 'M' ? 'geekblue' : genre === 'F' ? 'pink' : 'default';
    //     const texto = genre === 'M' ? 'Masculino' : genre === 'F' ? 'Femenino' : 'Sin definir';
    //     return <Tag color={color}>{texto}</Tag>;
    //   }
    // },
    {
      title: 'Estado',
      dataIndex: 'estado',
      key: 'estado',
      render: (estado) => {
        // El backend usa la columna 'estado': 'V' = vigente/activo, 'E' = eliminado
        const color = estado === 'V' ? 'success' : 'error';
        const texto = estado === 'V' ? 'ACTIVO' : 'INACTIVO';

        return (
          <Tag color={color} style={{ fontWeight: '600', borderRadius: '4px' }}>
            {texto}
          </Tag>
        );
      },
    },
    {
      title: 'Imagen',
      dataIndex: 'imagen',
      key: 'imagen',
      render: (imagen, record) => (
        imagen ? (
          <img
            src={getImagenSrc(record)}
            alt="Escudo del equipo"
            style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: '6px' }}
          />
        ) : (
          <div className="team-logo-placeholder" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9', borderRadius: '6px', padding: '4px', width: 40, height: 40 }}>
            <ShieldCheck size={18} color="#64748b" />
          </div>
        )
      ),
    },
    {
      title: 'Acciones',
      key: 'acciones',
      render: (_, record) => (
        <Space size="middle">
          <Tooltip title="Ver Imagen">
            <Button type="text" icon={<Eye size={16} />} disabled={!record.imagen} onClick={() => openImageModal(record)} />
          </Tooltip>
          {puedeEditar && (<>
          <Tooltip title="Editar">
            <Button type="text" icon={<Edit size={16} />} onClick={() => openEditModal(record)} />
          </Tooltip>
          <Tooltip title="Eliminar">
            <Button type="text" danger icon={<Trash2 size={16} />} onClick={() => EquipoDelete(record.equipo_id)} />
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
          <h1 className="page-title">Gestión de Equipos</h1>
          <p className="page-subtitle">
            Listado oficial de clubes inscritos en la Liga Divino Niño.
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
            Nuevo Equipo
          </Button>
          )}
        </div>
      </div>

      {/* <div className="table-container" style={{ background: '#fff', borderRadius: '8px', padding: '12px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)' }}> */}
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
        title="Añadir Nuevo Equipo"
        open={isCreateModalVisible}
        onOk={() => createForm.submit()}
        onCancel={() => setIsCreateModalVisible(false)}
        okText="Guardar"
      >
        <Form form={createForm} layout="vertical" onFinish={EquipoCreate}>
          <Form.Item name="nombre_completo" label="Nombre Completo" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="nombre_corto" label="Nombre Corto">
            <Input />
          </Form.Item>
          <Form.Item name="abrebiatura" label="Abreviatura" rules={[{ required: true }]}>
            <Input maxLength={3} />
          </Form.Item>
          <Form.Item name="descripcion" label="Descripción">
            <TextArea
              rows={3}
              placeholder="Escriba los detalles del equipo aquí..."
              showCount
              maxLength={500}
            />
          </Form.Item>
          <Form.Item
            name="imagen"
            label="Imagen (Escudo)"
            valuePropName="fileList"
            getValueFromEvent={normFile}
          >
            <Upload
              listType="picture-card"
              maxCount={1}
              accept="image/*"
              beforeUpload={() => false}
            >
              <div>
                <ImagePlus size={18} />
                <div style={{ marginTop: 8 }}>Subir</div>
              </div>
            </Upload>
          </Form.Item>
        {/*   <Form.Item name="genre" label="Género" rules={[{ required: true, message: 'Seleccione el género' }]}>
            <Select placeholder="Seleccione género">
              <Select.Option value="M">Masculino</Select.Option>
              <Select.Option value="F">Femenino</Select.Option>
            </Select>
          </Form.Item> */}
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
        <Form form={updateForm} layout="vertical" onFinish={EquipoUpdate}>
          <Form.Item name="nombre_completo" label="Nombre Completo" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="nombre_corto" label="Nombre Corto">
            <Input />
          </Form.Item>
          <Form.Item name="abrebiatura" label="Abreviatura" rules={[{ required: true }]}>
            <Input maxLength={3} />
          </Form.Item>
          <Form.Item name="descripcion" label="Descripción">
            <TextArea
              rows={3}
              placeholder="Escriba los detalles del equipo aquí..."
              showCount
              maxLength={500}
            />
          </Form.Item>
          <Form.Item
            name="imagen"
            label="Imagen (Escudo)"
            valuePropName="fileList"
            getValueFromEvent={normFile}
          >
            <Upload
              listType="picture-card"
              maxCount={1}
              accept="image/*"
              beforeUpload={() => false}
            >
              <div>
                <ImagePlus size={18} />
                <div style={{ marginTop: 8 }}>Subir</div>
              </div>
            </Upload>
          </Form.Item>
         {/* <Form.Item name="genre" label="Género" rules={[{ required: true, message: 'Seleccione el género' }]}>
            <Select placeholder="Seleccione género">
              <Select.Option value="M">Masculino</Select.Option>
              <Select.Option value="F">Femenino</Select.Option>
            </Select>
          </Form.Item> */}
          <Form.Item name="estado" label="Estado">
            <Select options={[{ value: 'V', label: 'ACTIVO' }, { value: 'E', label: 'INACTIVO' }]} />
          </Form.Item>
        </Form>
      </Modal>

      {/* --- MODAL DE VISTA DE IMAGEN --- */}
      <Modal
        title={selectedImageEquipo?.nombre_completo}
        open={isImageModalVisible}
        onCancel={() => setIsImageModalVisible(false)}
        footer={null}
        centered
        width={480}
        style={{ maxWidth: '90vw' }}
      >
        <img
          src={getImagenSrc(selectedImageEquipo)}
          alt={selectedImageEquipo?.nombre_completo}
          style={{ width: '100%', height: 'auto', borderRadius: '8px', display: 'block' }}
        />
      </Modal>
    </div>
  );
}

export default EquiposPage;