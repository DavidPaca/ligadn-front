import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, Input, Select, DatePicker, InputNumber, Button, Card, Row, Col, Space, Upload, Alert, Spin } from 'antd';
import { UserPlus, Users, IdCard, Calendar, Save, XCircle, Search, ImagePlus, Phone, ArrowRightLeft } from 'lucide-react';
import dayjs from 'dayjs';
import Swal from 'sweetalert2';
import { getEquipo } from '../../../services/EquipoService';
import { createPlayer, getPersonByCi } from '../../../services/PlayerService';
import { manejarErrorApi } from '../../../utils/apiErrors';
import { reglaCedula, cedulaValida, edad, aFormData, normalizarUpload } from '../../../utils/persona';
import '../../../Styles/PlayerPage.css';

const CAMPOS = ['ci', 'genre', 'equipo_id', 'shirt_number', 'name', 'last_name', 'birthdate', 'phone1', 'phone2', 'photo'];

/**
 * Ficha de calificación: la Comisión de Calificación registra al jugador con los
 * datos de la ficha física. La cédula va primero: si la persona ya existe
 * (por ejemplo, es dirigente o jugó antes), sus datos se completan solos.
 */
function PlayerPage() {
    const [form] = Form.useForm();
    const [isLoading, setIsLoading] = useState(false);
    const [buscando, setBuscando] = useState(false);
    const [equipos, setEquipos] = useState([]);
    const [persona, setPersona] = useState(null); // resultado de la búsqueda por cédula
    // Última cédula buscada: si el usuario escribe otra, se borra lo que se llenó con la anterior
    const ciBuscada = useRef(null);
    const navigate = useNavigate();
    const nacimiento = Form.useWatch('birthdate', form);

    useEffect(() => {
        getEquipo()
            .then((data) => setEquipos(data || []))
            .catch((error) => manejarErrorApi(error, { titulo: 'No se pudieron cargar los equipos' }));
    }, []);

    // Equipos activos. El equipo no tiene género: lo pone la categoría del campeonato
    const equiposFiltrados = equipos.filter((eq) => eq.estado !== 'E');

    const buscarCedula = async () => {
        const ci = (form.getFieldValue('ci') || '').trim();
        if (ci === ciBuscada.current) return; // misma cédula: no se repite la búsqueda ni se pisan cambios

        // Cédula distinta a la ya buscada: se limpia todo menos la cédula,
        // para que no queden los datos de otra persona
        if (ciBuscada.current !== null) {
            form.resetFields(CAMPOS.filter((c) => c !== 'ci'));
        }
        ciBuscada.current = ci;
        setPersona(null);
        if (!cedulaValida(ci)) return; // la regla del campo ya muestra el error
        setBuscando(true);
        try {
            const res = await getPersonByCi(ci);
            if (!res.encontrado) return;
            const p = res.data;
            setPersona(p);
            form.setFieldsValue({
                name: p.name,
                last_name: p.last_name,
                genre: p.genre || form.getFieldValue('genre'),
                birthdate: p.birthdate ? dayjs(p.birthdate) : undefined,
                phone1: p.phone1,
                phone2: p.phone2,
            });
        } catch (error) {
            manejarErrorApi(error, { titulo: 'No se pudo buscar la cédula' });
        } finally {
            setBuscando(false);
        }
    };

    const guardar = async (valores) => {
        setIsLoading(true);
        try {
            await createPlayer(aFormData(valores));
            Swal.fire('¡Jugador registrado!', `${valores.last_name} ${valores.name} quedó inscrito con el número ${valores.shirt_number}.`, 'success');
            limpiar();
        } catch (error) {
            manejarErrorApi(error, { form, campos: CAMPOS, titulo: 'No se pudo registrar al jugador' });
        } finally {
            setIsLoading(false);
        }
    };

    const limpiar = () => {
        form.resetFields();
        setPersona(null);
        ciBuscada.current = null;
    };

    const yaJuega = persona?.jugador_activo;

    return (
        <div className="dashboard-page">
            <header className="dashboard-header">
                <div className="dashboard-header__titles">
                    <h1>Registro de Jugadores</h1>
                    <p>Ficha de calificación: inscribe deportistas en los equipos de la liga</p>
                </div>
            </header>

            <Card
                className="player-card"
                style={{ maxWidth: '900px', margin: '0 auto', borderRadius: '16px' }}
                title={
                    <Space>
                        <UserPlus size={20} color="#10b981" />
                        <span style={{ fontSize: '18px', fontWeight: 700 }}>Datos del Jugador</span>
                    </Space>
                }
            >
                <Form form={form} layout="vertical" onFinish={guardar} autoComplete="off" className="player-form">
                    <Row gutter={[24, 0]}>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="ci"
                                label={<Space><IdCard size={16} />Cédula de identidad</Space>}
                                rules={[{ required: true, message: 'Ingrese la cédula' }, reglaCedula()]}
                                extra="Al salir del campo se busca si la persona ya está registrada."
                            >
                                <Input
                                    size="large"
                                    maxLength={10}
                                    placeholder="Ej: 1712345678"
                                    onBlur={buscarCedula}
                                    onPressEnter={(e) => { e.preventDefault(); buscarCedula(); }}
                                    suffix={buscando ? <Spin size="small" /> : <Search size={16} color="#94a3b8" />}
                                />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={12}>
                            <Form.Item name="genre" label="Género" rules={[{ required: true, message: 'Seleccione el género' }]}>
                                <Select
                                    size="large"
                                    placeholder="Seleccione género"
                                    options={[{ value: 'M', label: 'Masculino' }, { value: 'F', label: 'Femenino' }]}
                                />
                            </Form.Item>
                        </Col>

                        {persona && (
                            <Col span={24}>
                                <Alert
                                    style={{ marginBottom: 16 }}
                                    type={yaJuega ? 'warning' : 'info'}
                                    showIcon
                                    title={yaJuega
                                        ? `Esta persona ya juega en ${yaJuega.equipo} con el número ${yaJuega.shirt_number}`
                                        : 'Persona ya registrada: se completaron sus datos'}
                                    description={yaJuega
                                        ? 'Una persona solo puede jugar en un equipo. Para cambiarla de equipo use "Traspasar" en Listar Jugadores.'
                                        : persona.dirige?.length
                                            ? `Es dirigente de: ${persona.dirige.map((d) => d.equipo).join(', ')}.`
                                            : undefined}
                                    action={yaJuega && (
                                        <Button
                                            icon={<ArrowRightLeft size={16} />}
                                            onClick={() => navigate(`/admin/jugadores/listar-jugadores?buscar=${encodeURIComponent(persona.ci || form.getFieldValue('ci'))}`)}
                                        >
                                            Ir a traspasar
                                        </Button>
                                    )}
                                />
                            </Col>
                        )}

                        <Col xs={24} md={12}>
                            <Form.Item
                                name="equipo_id"
                                label={<Space><Users size={16} />Equipo al que pertenece</Space>}
                                rules={[{ required: true, message: 'Seleccione un equipo' }]}
                            >
                                <Select
                                    size="large"
                                    showSearch
                                    optionFilterProp="label"
                                    placeholder="Seleccione equipo"
                                    options={equiposFiltrados.map((eq) => ({ value: eq.equipo_id, label: eq.nombre_completo }))}
                                />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={12}>
                            <Form.Item
                                name="shirt_number"
                                label="N.º de camiseta (dorsal)"
                                rules={[{ required: true, message: 'Ingrese el número' }]}
                                extra="No puede repetirse dentro del mismo equipo."
                            >
                                <InputNumber size="large" min={0} max={99} placeholder="0-99" style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={12}>
                            <Form.Item name="name" label="Nombres" rules={[{ required: true, message: 'Ingrese los nombres' }]}>
                                <Input size="large" style={{ textTransform: 'uppercase' }} />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={12}>
                            <Form.Item name="last_name" label="Apellidos" rules={[{ required: true, message: 'Ingrese los apellidos' }]}>
                                <Input size="large" style={{ textTransform: 'uppercase' }} />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={12}>
                            <Form.Item
                                name="birthdate"
                                label={<Space><Calendar size={16} />Fecha de nacimiento</Space>}
                                rules={[{ required: true, message: 'Seleccione la fecha' }]}
                                extra={nacimiento ? `Edad: ${edad(nacimiento)} años` : undefined}
                            >
                                <DatePicker
                                    size="large"
                                    format="DD/MM/YYYY"
                                    style={{ width: '100%' }}
                                    disabledDate={(d) => d && d.isAfter(dayjs())}
                                />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={12}>
                            <Form.Item name="phone1" label={<Space><Phone size={16} />Teléfono</Space>}>
                                <Input size="large" maxLength={15} placeholder="Ej: 0991234567" />
                            </Form.Item>
                        </Col>

                        <Col xs={24} md={12}>
                            <Form.Item
                                name="photo"
                                label="Fotografía"
                                valuePropName="fileList"
                                getValueFromEvent={normalizarUpload}
                                extra={persona?.photo_url ? 'Ya tiene foto registrada; suba otra solo para reemplazarla.' : 'JPG o PNG, máximo 2 MB.'}
                            >
                                <Upload listType="picture-card" maxCount={1} accept="image/*" beforeUpload={() => false}>
                                    <Space direction="vertical" size={2} align="center">
                                        <ImagePlus size={20} />
                                        <span>Subir</span>
                                    </Space>
                                </Upload>
                            </Form.Item>
                        </Col>

                        {/*
                          Posición y capitán: la liga pidió no mostrarlos (el capitán cambia en cada
                          partido y se registra en la hoja de vocalía). Los campos siguen en la base
                          de datos; para volver a mostrarlos, restaure aquí los Form.Item
                          "player_position" (Select con las posiciones) e "is_captain" (Checkbox).
                        */}
                    </Row>

                    <Space size="middle" style={{ marginTop: 16 }}>
                        <Button size="large" icon={<XCircle size={16} />} onClick={limpiar}>
                            Limpiar
                        </Button>
                        <Button
                            size="large"
                            type="primary"
                            htmlType="submit"
                            loading={isLoading}
                            disabled={Boolean(yaJuega)}
                            icon={<Save size={16} />}
                        >
                            Guardar Jugador
                        </Button>
                    </Space>
                </Form>
            </Card>
        </div>
    );
}

export default PlayerPage;
