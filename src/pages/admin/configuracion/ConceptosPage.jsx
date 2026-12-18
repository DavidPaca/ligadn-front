import { useEffect, useMemo, useState } from "react";
import { Table, Button, Space, Tooltip, Tag, Input, Form, Modal, Popconfirm, Select, InputNumber, Switch, Row, Col, Typography, message } from "antd";
import { Edit, Trash2, Plus } from "lucide-react";
import { getChargeConcepts, createChargeConcept, updateChargeConcept, deleteChargeConcept } from "../../../services/TarifasService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { formatMoney, GRUPOS_COBRO, PERIODICIDADES } from "../../../utils/moneda";
import { useAuth } from "../../../context/AuthContext";

const { Search } = Input;
const { Text } = Typography;

const CAMPOS = ["name", "group", "periodicity", "default_amount"];

// Códigos que el sistema usa para calcular: no se eliminan (sí se edita su monto)
const BASE = ["ARBITRAJE", "SEGURO", "APORTE_LIGA", "OTROS_GASTOS", "INSCRIPCION", "GARANTIA", "ATRASO_REUNION",
  "INASISTENCIA_REUNION", "MULTA_VARIOS", "TA", "TR", "SIN_CINTA", "SIN_BALON", "MALA_VOCALIA", "NO_VOCALIA",
  "NO_PRESENTACION_1", "NO_PRESENTACION_2", "NO_PRESENTACION_3", "IMPUGNACION"];

/**
 * Catálogo de todo lo que la liga cobra. El monto de aquí es el valor por defecto;
 * cada torneo puede cambiarlo en Configuración > Tarifas de su competencia.
 */
function ConceptosPage() {
  const { can } = useAuth();
  const puedeEditar = can("catalogos.editar");

  const [conceptos, setConceptos] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [modal, setModal] = useState({ abierto: false, editando: null });
  const [form] = Form.useForm();

  const cargar = async () => {
    setIsLoading(true);
    try {
      const res = await getChargeConcepts();
      setConceptos(res.data || []);
    } catch (error) {
      manejarErrorApi(error, { titulo: "No se pudieron cargar los conceptos" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return q ? conceptos.filter((c) => c.name.toLowerCase().includes(q)) : conceptos;
  }, [conceptos, busqueda]);

  const abrir = (concepto = null) => {
    form.resetFields();
    form.setFieldsValue(concepto
      ? { ...concepto, default_amount: Number(concepto.default_amount) }
      : { group: "MULTA", periodicity: "POR_EVENTO", default_amount: 0, manual_amount: false, requires_description: false, refundable: false });
    setModal({ abierto: true, editando: concepto });
  };

  const guardar = async (valores) => {
    setIsSaving(true);
    try {
      if (modal.editando) {
        await updateChargeConcept(modal.editando.charge_concept_id, valores);
        message.success("Concepto actualizado");
      } else {
        await createChargeConcept(valores);
        message.success("Concepto creado");
      }
      setModal({ abierto: false, editando: null });
      cargar();
    } catch (error) {
      manejarErrorApi(error, { form, campos: CAMPOS, titulo: "No se pudo guardar el concepto" });
    } finally {
      setIsSaving(false);
    }
  };

  const eliminar = async (c) => {
    try {
      await deleteChargeConcept(c.charge_concept_id);
      message.success("Concepto eliminado");
      cargar();
    } catch (error) {
      manejarErrorApi(error, { titulo: "No se pudo eliminar" });
    }
  };

  const columnas = [
    { title: "Concepto", dataIndex: "name", key: "name" },
    { title: "Grupo", dataIndex: "group", key: "group", render: (g) => <Tag>{GRUPOS_COBRO[g] || g}</Tag> },
    { title: "Cuándo se cobra", dataIndex: "periodicity", key: "periodicity", responsive: ["md"], render: (p) => PERIODICIDADES[p] || p },
    {
      title: "Monto por defecto",
      key: "monto",
      align: "right",
      render: (_, c) => (c.manual_amount ? <Text type="secondary">Se digita</Text> : formatMoney(c.default_amount)),
    },
    {
      title: "Notas",
      key: "notas",
      responsive: ["lg"],
      render: (_, c) => (
        <Space size={4} wrap>
          {c.requires_description && <Tag color="orange">Pide descripción</Tag>}
          {c.refundable && <Tag color="blue">Se devuelve</Tag>}
        </Space>
      ),
    },
    {
      title: "Acciones",
      key: "acciones",
      render: (_, c) => puedeEditar && (
        <Space>
          <Tooltip title="Editar">
            <Button type="text" icon={<Edit size={16} />} onClick={() => abrir(c)} />
          </Tooltip>
          {!BASE.includes(c.code) && (
            <Popconfirm title="¿Eliminar este concepto?" okText="Eliminar" cancelText="Cancelar" okButtonProps={{ danger: true }} onConfirm={() => eliminar(c)}>
              <Tooltip title="Eliminar">
                <Button type="text" danger icon={<Trash2 size={16} />} />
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
          <h1 className="page-title">Conceptos de cobro</h1>
          <p className="page-subtitle">Valores por defecto de la liga. Cada torneo puede cambiarlos en su configuración.</p>
        </div>
        <div className="header-actions">
          <Search className="search-input" placeholder="Buscar concepto..." allowClear onChange={(e) => setBusqueda(e.target.value)} />
          {puedeEditar && (
            <Button type="primary" className="btn-add-equipo" icon={<Plus size={18} />} onClick={() => abrir()}>
              Nuevo Concepto
            </Button>
          )}
        </div>
      </div>

      <div className="table-container">
        <Table rowKey="charge_concept_id" columns={columnas} dataSource={filtrados} loading={isLoading} pagination={false} scroll={{ x: "max-content" }} />
      </div>

      <Modal
        title={modal.editando ? `Editar · ${modal.editando.name}` : "Nuevo concepto"}
        open={modal.abierto}
        onCancel={() => setModal({ abierto: false, editando: null })}
        onOk={() => form.submit()}
        okText="Guardar"
        cancelText="Cancelar"
        confirmLoading={isSaving}
        destroyOnHidden
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={guardar}>
          <Form.Item name="name" label="Nombre" rules={[{ required: true, message: "Ingrese el nombre" }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="group" label="Grupo" rules={[{ required: true }]}>
                <Select options={Object.entries(GRUPOS_COBRO).map(([value, label]) => ({ value, label }))} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="periodicity" label="Cuándo se cobra" rules={[{ required: true }]}>
                <Select options={Object.entries(PERIODICIDADES).map(([value, label]) => ({ value, label }))} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="default_amount" label="Monto por defecto" rules={[{ required: true, message: "Ingrese el monto" }]}>
                <InputNumber min={0} max={9999} step={0.25} precision={2} prefix="$" style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="manual_amount" label="El monto se digita al cobrar" valuePropName="checked">
                <Switch checkedChildren="Sí" unCheckedChildren="No" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="requires_description" label="Pide descripción" valuePropName="checked">
                <Switch checkedChildren="Sí" unCheckedChildren="No" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="refundable" label="Se devuelve al final" valuePropName="checked">
                <Switch checkedChildren="Sí" unCheckedChildren="No" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}

export default ConceptosPage;
