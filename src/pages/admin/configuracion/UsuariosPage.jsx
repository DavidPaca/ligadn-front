import { useEffect, useMemo, useState } from "react";
import { Table, Button, Space, Tooltip, Tag, Input, Form, Modal, Popconfirm, Select, Row, Col, message } from "antd";
import { Edit, UserX, Plus } from "lucide-react";
import { getUsers, getRoles, createUser, updateUser, deleteUser } from "../../../services/UserService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { useAuth } from "../../../context/AuthContext";

const { Search } = Input;

// Nombre legible de cada rol del backend
const ETIQUETA_ROL = {
  SUPERADMIN: "Super administrador",
  CALIFICACION: "Comisión de Calificación",
  PENALIZACION: "Comisión de Penalización",
  PROGRAMACION: "Comisión de Programación",
  TESORERA: "Tesorería",
  PRESIDENTE: "Presidente",
  VICEPRESIDENTE: "Vicepresidente",
};

const CAMPOS = ["ci", "name", "last_name", "cellphone", "email", "password", "roles"];

// Usuarios del sistema y sus roles. Un usuario puede tener varios roles:
// por ejemplo, el vicepresidente que también dirige la Comisión de Programación.
function UsuariosPage() {
  const { user: usuarioSesion } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [modal, setModal] = useState({ abierto: false, editando: null });
  const [form] = Form.useForm();

  const cargar = async () => {
    setIsLoading(true);
    try {
      const [u, r] = await Promise.all([getUsers(), getRoles()]);
      setUsuarios(u.data || []);
      setRoles(r.data || []);
    } catch (error) {
      manejarErrorApi(error, { titulo: "No se pudieron cargar los usuarios" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return usuarios;
    return usuarios.filter((u) =>
      [u.name, u.last_name, u.email, u.ci].some((v) => (v || "").toLowerCase().includes(q)));
  }, [usuarios, busqueda]);

  const abrirNuevo = () => {
    form.resetFields();
    setModal({ abierto: true, editando: null });
  };

  const abrirEdicion = (u) => {
    form.resetFields();
    form.setFieldsValue({ ...u, password: "" });
    setModal({ abierto: true, editando: u });
  };

  const guardar = async (valores) => {
    setIsSaving(true);
    try {
      if (modal.editando) {
        await updateUser(modal.editando.id, valores);
        message.success("Usuario actualizado");
      } else {
        await createUser(valores);
        message.success("Usuario creado");
      }
      setModal({ abierto: false, editando: null });
      cargar();
    } catch (error) {
      manejarErrorApi(error, { form, campos: CAMPOS, titulo: "No se pudo guardar el usuario" });
    } finally {
      setIsSaving(false);
    }
  };

  const desactivar = async (u) => {
    try {
      await deleteUser(u.id);
      message.success("Usuario desactivado");
      cargar();
    } catch (error) {
      manejarErrorApi(error, { titulo: "No se pudo desactivar el usuario" });
    }
  };

  const columnas = [
    {
      title: "Nombre",
      key: "nombre",
      render: (_, u) => `${u.name} ${u.last_name || ""}`.trim(),
      sorter: (a, b) => a.name.localeCompare(b.name),
    },
    { title: "Correo", dataIndex: "email", key: "email" },
    { title: "Celular", dataIndex: "cellphone", key: "cellphone", responsive: ["md"] },
    {
      title: "Roles",
      key: "roles",
      render: (_, u) => (
        <Space size={[4, 4]} wrap>
          {u.roles.length === 0 && <Tag color="red">Sin rol</Tag>}
          {u.roles.map((r) => <Tag key={r} color={r === "SUPERADMIN" ? "purple" : "blue"}>{ETIQUETA_ROL[r] || r}</Tag>)}
        </Space>
      ),
    },
    {
      title: "Estado",
      dataIndex: "status",
      key: "status",
      render: (s) => (s === "E" ? <Tag>Inactivo</Tag> : <Tag color="green">Activo</Tag>),
    },
    {
      title: "Acciones",
      key: "acciones",
      align: "right",
      render: (_, u) => (
        <Space>
          <Tooltip title="Editar">
            <Button type="text" icon={<Edit size={16} />} onClick={() => abrirEdicion(u)} />
          </Tooltip>
          {u.status !== "E" && u.id !== usuarioSesion?.id && (
            <Popconfirm
              title="¿Desactivar este usuario?"
              description="No podrá iniciar sesión y se cerrarán sus sesiones abiertas."
              okText="Desactivar"
              cancelText="Cancelar"
              okButtonProps={{ danger: true }}
              onConfirm={() => desactivar(u)}
            >
              <Tooltip title="Desactivar">
                <Button type="text" danger icon={<UserX size={16} />} />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="equipos-page">
      <div className="page-header-container">
        <div className="header-text">
          <h1 className="page-title">Usuarios y roles</h1>
          <p className="page-subtitle">Quién entra al sistema y qué puede hacer cada uno.</p>
        </div>
        <div className="header-actions">
          <Search className="search-input" placeholder="Buscar usuario..." allowClear onChange={(e) => setBusqueda(e.target.value)} />
          <Button type="primary" className="btn-add-equipo" icon={<Plus size={18} />} onClick={abrirNuevo}>
            Nuevo Usuario
          </Button>
        </div>
      </div>

      <div className="table-container">
        <Table rowKey="id" columns={columnas} dataSource={filtrados} loading={isLoading} pagination={{ pageSize: 10 }} scroll={{ x: "max-content" }} />
      </div>

      <Modal
        title={modal.editando ? "Editar usuario" : "Nuevo usuario"}
        open={modal.abierto}
        onCancel={() => setModal({ abierto: false, editando: null })}
        onOk={() => form.submit()}
        okText="Guardar"
        cancelText="Cancelar"
        confirmLoading={isSaving}
        destroyOnHidden
        width={640}
      >
        <Form form={form} layout="vertical" onFinish={guardar}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="name" label="Nombres" rules={[{ required: true, message: "Ingrese los nombres" }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="last_name" label="Apellidos">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="ci" label="Cédula">
                <Input maxLength={13} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="cellphone" label="Celular">
                <Input maxLength={15} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="email" label="Correo" rules={[{ required: true, message: "Ingrese el correo" }, { type: "email", message: "Correo no válido" }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="password"
                label={modal.editando ? "Nueva contraseña (opcional)" : "Contraseña"}
                rules={[
                  { required: !modal.editando, message: "Ingrese la contraseña" },
                  { min: 8, message: "Mínimo 8 caracteres" },
                ]}
              >
                <Input.Password autoComplete="new-password" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item
                name="roles"
                label="Roles"
                extra="Puede elegir varios: los permisos se suman."
                rules={[{ required: true, message: "Seleccione al menos un rol" }]}
              >
                <Select
                  mode="multiple"
                  placeholder="Seleccione los roles"
                  options={roles.map((r) => ({ value: r.name, label: ETIQUETA_ROL[r.name] || r.name }))}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}

export default UsuariosPage;
