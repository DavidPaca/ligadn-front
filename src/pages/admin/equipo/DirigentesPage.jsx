import { useEffect, useMemo, useState } from "react";
import { Table, Button, Space, Tooltip, Tag, Typography, Input, Form, Modal, Popconfirm, Select, Avatar, Row, Col, Alert, Spin, Upload, message } from "antd";
import { Edit, UserMinus, Plus, User, Search as SearchIcon, ImagePlus } from "lucide-react";

import { getEquipo } from "../../../services/EquipoService";
import { getPersonByCi } from "../../../services/PlayerService";
import { getTeamLeaders, createTeamLeader, updateTeamLeader, deleteTeamLeader } from "../../../services/TeamLeaderService";
import { useAuth } from "../../../context/AuthContext";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { reglaCedula, cedulaValida, aFormData, normalizarUpload } from "../../../utils/persona";

const { Text } = Typography;
const { Search } = Input;

const CAMPOS = ["equipo_id", "ci", "name", "last_name", "phone1", "phone2", "email", "address", "photo"];

/**
 * Dirigentes (responsables) de cada equipo. Los registra la Tesorería.
 * Una persona puede dirigir varios equipos y además jugar en uno: por eso se
 * busca primero por cédula y, si ya existe, se reutilizan sus datos.
 */
function DirigentesPage() {
  const { can } = useAuth();
  const puedeEditar = can("equipos.editar");

  const [equipos, setEquipos] = useState([]);
  const [dirigentes, setDirigentes] = useState([]);
  const [equipoFiltro, setEquipoFiltro] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [persona, setPersona] = useState(null);
  const [modal, setModal] = useState({ abierto: false, editando: null });
  const [form] = Form.useForm();

  const cargar = async () => {
    setIsLoading(true);
    try {
      const [eq, dir] = await Promise.all([getEquipo(), getTeamLeaders()]);
      setEquipos(eq || []);
      setDirigentes(dir.data || []);
    } catch (error) {
      manejarErrorApi(error, { titulo: "No se pudieron cargar los dirigentes" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return dirigentes.filter((d) =>
      (!equipoFiltro || d.equipo_id === equipoFiltro) &&
      (!q || [d.ci, d.name, d.last_name, d.equipo].some((v) => (v || "").toLowerCase().includes(q))));
  }, [dirigentes, equipoFiltro, busqueda]);

  const opcionesEquipo = equipos
    .filter((t) => t.estado !== "E")
    .map((t) => ({ value: t.equipo_id, label: `${t.nombre_completo} ${t.genre === "M" ? "[Masculino]" : t.genre === "F" ? "[Femenino]" : ""}` }));

  const abrirNuevo = () => {
    form.resetFields();
    if (equipoFiltro) form.setFieldValue("equipo_id", equipoFiltro);
    setPersona(null);
    setModal({ abierto: true, editando: null });
  };

  const abrirEdicion = (d) => {
    form.resetFields();
    form.setFieldsValue({ ...d });
    setPersona(null);
    setModal({ abierto: true, editando: d });
  };

  const buscarCedula = async () => {
    const ci = (form.getFieldValue("ci") || "").trim();
    setPersona(null);
    if (modal.editando || !cedulaValida(ci)) return;
    setBuscando(true);
    try {
      const res = await getPersonByCi(ci);
      if (!res.encontrado) return;
      setPersona(res.data);
      const p = res.data;
      form.setFieldsValue({ name: p.name, last_name: p.last_name, phone1: p.phone1, phone2: p.phone2, email: p.email, address: p.address });
    } catch (error) {
      manejarErrorApi(error, { titulo: "No se pudo buscar la cédula" });
    } finally {
      setBuscando(false);
    }
  };

  const guardar = async (valores) => {
    setIsSaving(true);
    try {
      if (modal.editando) {
        await updateTeamLeader(modal.editando.team_leader_id, aFormData(valores));
        message.success("Dirigente actualizado");
      } else {
        await createTeamLeader(aFormData(valores));
        message.success("Dirigente registrado");
      }
      setModal({ abierto: false, editando: null });
      cargar();
    } catch (error) {
      manejarErrorApi(error, { form, campos: CAMPOS, titulo: "No se pudo guardar el dirigente" });
    } finally {
      setIsSaving(false);
    }
  };

  const retirar = async (d) => {
    try {
      await deleteTeamLeader(d.team_leader_id);
      message.success("Dirigente retirado del equipo");
      cargar();
    } catch (error) {
      manejarErrorApi(error, { titulo: "No se pudo retirar al dirigente" });
    }
  };

  const columnas = [
    { title: "Foto", key: "foto", width: 60, render: (_, d) => <Avatar src={d.photo_url} icon={!d.photo_url && <User size={16} />} /> },
    { title: "Equipo", dataIndex: "equipo", key: "equipo", sorter: (a, b) => (a.equipo || "").localeCompare(b.equipo || "") },
    { title: "C.I.", dataIndex: "ci", key: "ci" },
    { title: "Apellidos / Nombres", key: "nombre", render: (_, d) => `${d.last_name || ""} ${d.name || ""}`.trim() },
    { title: "Teléfonos", key: "tel", render: (_, d) => [d.phone1, d.phone2].filter(Boolean).join(" · ") },
    { title: "Correo", dataIndex: "email", key: "email", responsive: ["lg"] },
    { title: "Juega en", dataIndex: "juega_en", key: "juega_en", render: (v) => (v ? <Tag color="green">{v}</Tag> : <Text type="secondary">No juega</Text>) },
    {
      title: "Acciones",
      key: "acciones",
      render: (_, d) => puedeEditar && (
        <Space size="small">
          <Tooltip title="Editar datos">
            <Button type="text" icon={<Edit size={16} />} onClick={() => abrirEdicion(d)} />
          </Tooltip>
          <Popconfirm
            title="¿Retirar a este dirigente del equipo?"
            description="Deja de ser responsable desde hoy; el registro se conserva."
            okText="Retirar"
            cancelText="Cancelar"
            okButtonProps={{ danger: true }}
            onConfirm={() => retirar(d)}
          >
            <Tooltip title="Retirar del equipo">
              <Button type="text" danger icon={<UserMinus size={16} />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="equipos-page">
      <div className="page-header-container">
        <div className="header-text">
          <h1 className="page-title">Dirigentes</h1>
          <p className="page-subtitle">Responsables de cada equipo: a ellos se aplican las multas de reunión.</p>
        </div>
        <div className="header-actions">
          <Search className="search-input" placeholder="Buscar dirigente..." allowClear onChange={(e) => setBusqueda(e.target.value)} />
          {puedeEditar && (
            <Button type="primary" className="btn-add-equipo" icon={<Plus size={18} />} onClick={abrirNuevo}>
              Nuevo Dirigente
            </Button>
          )}
        </div>
      </div>

      <div style={{ marginBottom: 20, display: "flex", flexDirection: "column", gap: 6, maxWidth: 350, width: "100%" }}>
        <Text strong style={{ color: "#4a5568" }}>Filtrar por equipo:</Text>
        <Select showSearch allowClear placeholder="Todos los equipos" optionFilterProp="label" onChange={(v) => setEquipoFiltro(v ?? null)} options={opcionesEquipo} />
      </div>

      <div className="table-container">
        <Table rowKey="team_leader_id" columns={columnas} dataSource={filtrados} loading={isLoading} scroll={{ x: "max-content" }} pagination={{ pageSize: 10 }} locale={{ emptyText: "No hay dirigentes registrados" }} />
      </div>

      <Modal
        title={modal.editando ? `Editar dirigente · ${modal.editando.equipo}` : "Nuevo dirigente"}
        open={modal.abierto}
        onCancel={() => setModal({ abierto: false, editando: null })}
        onOk={() => form.submit()}
        okText="Guardar"
        cancelText="Cancelar"
        confirmLoading={isSaving}
        destroyOnHidden
        width={680}
      >
        <Form form={form} layout="vertical" onFinish={guardar}>
          <Row gutter={16}>
            {!modal.editando && (
              <Col span={24}>
                <Form.Item name="equipo_id" label="Equipo" rules={[{ required: true, message: "Seleccione el equipo" }]}>
                  <Select showSearch optionFilterProp="label" options={opcionesEquipo} placeholder="Seleccione el equipo" />
                </Form.Item>
              </Col>
            )}
            <Col xs={24} md={12}>
              <Form.Item
                name="ci"
                label="Cédula"
                rules={[{ required: true, message: "Ingrese la cédula" }, reglaCedula()]}
                extra={modal.editando ? undefined : "Si ya está registrado (por ejemplo, es jugador), sus datos se completan solos."}
              >
                <Input maxLength={10} onBlur={buscarCedula} suffix={buscando ? <Spin size="small" /> : <SearchIcon size={14} color="#94a3b8" />} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="phone1" label="Teléfono 1" rules={[{ required: true, message: "Ingrese un teléfono" }]}>
                <Input maxLength={15} />
              </Form.Item>
            </Col>
            {persona && (
              <Col span={24}>
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 16 }}
                  title="Persona ya registrada: se completaron sus datos"
                  description={[
                    persona.jugador_activo && `Juega en ${persona.jugador_activo.equipo}.`,
                    persona.dirige?.length && `Ya dirige: ${persona.dirige.map((d) => d.equipo).join(", ")}.`,
                  ].filter(Boolean).join(" ") || undefined}
                />
              </Col>
            )}
            <Col xs={24} md={12}>
              <Form.Item name="name" label="Nombres" rules={[{ required: true, message: "Ingrese los nombres" }]}>
                <Input style={{ textTransform: "uppercase" }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="last_name" label="Apellidos" rules={[{ required: true, message: "Ingrese los apellidos" }]}>
                <Input style={{ textTransform: "uppercase" }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="phone2" label="Teléfono 2">
                <Input maxLength={15} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="email" label="Correo" rules={[{ type: "email", message: "Correo no válido" }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="address" label="Dirección">
                <Input maxLength={255} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="photo" label="Fotografía" valuePropName="fileList" getValueFromEvent={normalizarUpload}>
                <Upload listType="picture-card" maxCount={1} accept="image/*" beforeUpload={() => false}>
                  <Space direction="vertical" size={2} align="center"><ImagePlus size={20} /><span>Subir</span></Space>
                </Upload>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}

export default DirigentesPage;
