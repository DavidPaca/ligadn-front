import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Table, Button, Space, Tooltip, Tag, Typography, Input, Form, Modal, Popconfirm, Select, Avatar, DatePicker, InputNumber, Upload, Row, Col, message } from "antd";
import { Edit, Trash2, Plus, ArrowRightLeft, User, ImagePlus } from "lucide-react";
import dayjs from "dayjs";

import { getEquipo } from "../../../services/EquipoService";
import { getAllPlayer, updatePlayer, transferPlayer, deletePlayer } from "../../../services/PlayerService";
import { useAuth } from "../../../context/AuthContext";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { reglaCedula, aFormData, normalizarUpload } from "../../../utils/persona";

const { Text } = Typography;
const { Search, TextArea } = Input;

const CAMPOS_EDICION = ["ci", "name", "last_name", "birthdate", "phone1", "phone2", "shirt_number", "photo"];
const CAMPOS_TRASPASO = ["equipo_id", "shirt_number", "reason", "notes"];

// Listado de jugadores de la liga, con búsqueda por cédula o nombre y filtro por equipo
function PlayerListPage() {
  const { can } = useAuth();
  const puedeEditar = can("jugadores.editar");
  const navigate = useNavigate();

  const [equipos, setEquipos] = useState([]);
  const [jugadores, setJugadores] = useState([]);
  const [equipoFiltro, setEquipoFiltro] = useState(null);
  // ?buscar=<cédula> llega desde "Ir a traspasar" del registro de jugadores
  const [searchParams] = useSearchParams();
  const [busqueda, setBusqueda] = useState(searchParams.get("buscar") || "");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editando, setEditando] = useState(null);
  const [traspasando, setTraspasando] = useState(null);
  const [formEdicion] = Form.useForm();
  const [formTraspaso] = Form.useForm();

  const cargar = async () => {
    setIsLoading(true);
    try {
      const [eq, js] = await Promise.all([getEquipo(), getAllPlayer()]);
      setEquipos(eq || []);
      setJugadores((js || []).map((j) => ({ ...j, key: j.player_id })));
    } catch (error) {
      manejarErrorApi(error, { titulo: "No se pudieron cargar los jugadores" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return jugadores.filter((j) =>
      (!equipoFiltro || j.equipo_id === equipoFiltro) &&
      (!q || [j.ci, j.name, j.last_name].some((v) => (v || "").toLowerCase().includes(q))));
  }, [jugadores, equipoFiltro, busqueda]);

  const abrirEdicion = (j) => {
    formEdicion.resetFields();
    formEdicion.setFieldsValue({
      ci: j.ci, name: j.name, last_name: j.last_name,
      birthdate: j.birthdate ? dayjs(j.birthdate) : undefined,
      phone1: j.phone1, phone2: j.phone2, shirt_number: j.shirt_number,
    });
    setEditando(j);
  };

  const guardarEdicion = async (valores) => {
    setIsSaving(true);
    try {
      await updatePlayer(editando.player_id, aFormData(valores));
      message.success("Jugador actualizado");
      setEditando(null);
      cargar();
    } catch (error) {
      manejarErrorApi(error, { form: formEdicion, campos: CAMPOS_EDICION, titulo: "No se pudo actualizar" });
    } finally {
      setIsSaving(false);
    }
  };

  const abrirTraspaso = (j) => {
    formTraspaso.resetFields();
    formTraspaso.setFieldsValue({ reason: "TRASPASO", shirt_number: j.shirt_number });
    setTraspasando(j);
  };

  const guardarTraspaso = async (valores) => {
    setIsSaving(true);
    try {
      await transferPlayer(traspasando.player_id, valores);
      message.success("Traspaso registrado");
      setTraspasando(null);
      cargar();
    } catch (error) {
      manejarErrorApi(error, { form: formTraspaso, campos: CAMPOS_TRASPASO, titulo: "No se pudo registrar el traspaso" });
    } finally {
      setIsSaving(false);
    }
  };

  const eliminar = async (j) => {
    try {
      await deletePlayer(j.player_id);
      message.success("Jugador dado de baja");
      cargar();
    } catch (error) {
      manejarErrorApi(error, { titulo: "No se pudo dar de baja" });
    }
  };

  // El equipo no tiene género: el género lo pone la categoría del campeonato
  const opcionesEquipo = () => equipos
    .filter((t) => t.estado !== "E")
    .map((t) => ({ value: t.equipo_id, label: t.nombre_completo }));

  const columnas = [
    {
      title: "Foto",
      key: "foto",
      width: 60,
      render: (_, j) => <Avatar src={j.photo_url} icon={!j.photo_url && <User size={16} />} />,
    },
    { title: "C.I.", dataIndex: "ci", key: "ci" },
    {
      title: "Apellidos / Nombres",
      key: "nombre",
      render: (_, j) => `${j.last_name || ""} ${j.name || ""}`.trim(),
      sorter: (a, b) => (a.last_name || "").localeCompare(b.last_name || ""),
    },
    { title: "Equipo", dataIndex: "equipo_nombre", key: "equipo" },
    { title: "#", dataIndex: "shirt_number", key: "shirt_number", width: 60 },
    { title: "Edad", dataIndex: "age", key: "age", width: 70, responsive: ["md"] },
    {
      title: "Género",
      dataIndex: "genre",
      key: "genre",
      responsive: ["lg"],
      render: (g) => <Tag color={g === "M" ? "geekblue" : g === "F" ? "pink" : "default"}>{g === "M" ? "Masculino" : g === "F" ? "Femenino" : "-"}</Tag>,
    },
    {
      title: "Acciones",
      key: "acciones",
      render: (_, j) => puedeEditar && (
        <Space size="small">
          <Tooltip title="Editar ficha">
            <Button type="text" icon={<Edit size={16} />} onClick={() => abrirEdicion(j)} />
          </Tooltip>
          <Tooltip title="Traspasar a otro equipo">
            <Button type="text" icon={<ArrowRightLeft size={16} />} onClick={() => abrirTraspaso(j)} />
          </Tooltip>
          <Popconfirm
            title="¿Dar de baja a este jugador?"
            description="Deja de aparecer en la plantilla del equipo; su historial se conserva."
            okText="Dar de baja"
            cancelText="Cancelar"
            okButtonProps={{ danger: true }}
            onConfirm={() => eliminar(j)}
          >
            <Tooltip title="Dar de baja">
              <Button type="text" danger icon={<Trash2 size={16} />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="vocalia-page">
      <div className="page-header-container">
        <div className="header-text">
          <h1 className="page-title">Gestión de Jugadores</h1>
          <p className="page-subtitle">Jugadores vigentes de la liga · {filtrados.length} en la lista</p>
        </div>
        <div className="header-actions">
          <Search className="search-input" placeholder="Buscar por cédula o nombre" allowClear value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          {puedeEditar && (
            <Button type="primary" className="btn-add-equipo" icon={<Plus size={18} />} onClick={() => navigate("/admin/jugadores/nuevo-jugador")}>
              Nuevo Jugador
            </Button>
          )}
        </div>
      </div>

      <div style={{ marginBottom: 20, display: "flex", flexDirection: "column", gap: 6, maxWidth: 350, width: "100%" }}>
        <Text strong style={{ color: "#4a5568" }}>Filtrar por equipo:</Text>
        <Select showSearch allowClear placeholder="Todos los equipos" optionFilterProp="label" onChange={(v) => setEquipoFiltro(v ?? null)} options={opcionesEquipo()} />
      </div>

      <div className="table-container" style={{ background: "#fff", borderRadius: 8, padding: 12, boxShadow: "0 1px 3px 0 rgba(0, 0, 0, 0.1)" }}>
        <Table
          columns={columnas}
          dataSource={filtrados}
          loading={isLoading}
          scroll={{ x: "max-content" }}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          locale={{ emptyText: "No hay jugadores registrados" }}
        />
      </div>

      <Modal
        title={editando ? `Editar ficha · ${editando.last_name} ${editando.name}` : ""}
        open={Boolean(editando)}
        onCancel={() => setEditando(null)}
        onOk={() => formEdicion.submit()}
        okText="Guardar"
        cancelText="Cancelar"
        confirmLoading={isSaving}
        destroyOnHidden
        width={640}
      >
        <Form form={formEdicion} layout="vertical" onFinish={guardarEdicion}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="ci" label="Cédula" rules={[{ required: true, message: "Ingrese la cédula" }, reglaCedula()]}>
                <Input maxLength={10} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="shirt_number" label="N.º de camiseta" rules={[{ required: true, message: "Ingrese el número" }]}>
                <InputNumber min={0} max={99} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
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
              <Form.Item name="birthdate" label="Fecha de nacimiento">
                <DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} disabledDate={(d) => d && d.isAfter(dayjs())} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="phone1" label="Teléfono">
                <Input maxLength={15} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="photo" label="Reemplazar fotografía" valuePropName="fileList" getValueFromEvent={normalizarUpload}>
                <Upload listType="picture-card" maxCount={1} accept="image/*" beforeUpload={() => false}>
                  <Space direction="vertical" size={2} align="center"><ImagePlus size={20} /><span>Subir</span></Space>
                </Upload>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title={traspasando ? `Traspasar · ${traspasando.last_name} ${traspasando.name}` : ""}
        open={Boolean(traspasando)}
        onCancel={() => setTraspasando(null)}
        onOk={() => formTraspaso.submit()}
        okText="Registrar traspaso"
        cancelText="Cancelar"
        confirmLoading={isSaving}
        destroyOnHidden
      >
        {traspasando && (
          <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
            Equipo actual: <strong>{traspasando.equipo_nombre}</strong>. Queda registrado en su historial.
          </Text>
        )}
        <Form form={formTraspaso} layout="vertical" onFinish={guardarTraspaso}>
          <Form.Item name="equipo_id" label="Equipo nuevo" rules={[{ required: true, message: "Seleccione el equipo" }]}>
            <Select
              showSearch
              optionFilterProp="label"
              options={opcionesEquipo().filter((o) => o.value !== traspasando?.equipo_id)}
            />
          </Form.Item>
          <Form.Item name="shirt_number" label="N.º de camiseta en el equipo nuevo" rules={[{ required: true, message: "Ingrese el número" }]}>
            <InputNumber min={0} max={99} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="reason" label="Motivo">
            <Select options={[{ value: "TRASPASO", label: "Traspaso" }, { value: "DESERCION", label: "Deserción del equipo anterior" }]} />
          </Form.Item>
          <Form.Item name="notes" label="Observaciones">
            <TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default PlayerListPage;
