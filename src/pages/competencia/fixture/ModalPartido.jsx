import { useEffect, useState } from "react";
import { Modal, Form, Select, DatePicker, InputNumber, Input, Alert, Row, Col } from "antd";
import dayjs from "dayjs";
import Swal from "sweetalert2";

import { createMatch, updateMatch } from "../../../services/MatchService";
import { manejarErrorApi } from "../../../utils/apiErrors";

const ESTADOS = [
    { value: 'PR', label: 'Programado' },
    { value: 'AP', label: 'Aplazado' },
    { value: 'SU', label: 'Suspendido' }
];

// `field_number` sigue siendo una columna de texto en el backend (no hay
// todavía una tabla de canchas con su propio ID). Por eso el valor que viaja
// es el string "1", no el número 1 — para no dar la falsa impresión de que ya
// existe una clave foránea. Cuando el backend agregue la tabla real, esta
// lista pasa a salir de un catálogo (GET /cancha, igual que los horarios) en
// vez de estar escrita a mano acá.
const CANCHAS = [
    { value: '1', label: 'Cancha 1' }
];

// Alta y reprogramación de un partido.
//
// Son dos formularios distintos a propósito:
//   · alta          -> fecha deportiva y los dos equipos
//   · reprogramación-> cuándo y dónde, nunca quiénes
// El backend rechaza cambiar equipos o número de fecha en un partido existente,
// así que esos campos ni se muestran al editar. `JU` tampoco está: cerrar un
// partido es de Vocalía.
function ModalPartido({ open, partido, detalle, equipos, horarios, onClose, onSaved }) {
    const [form] = Form.useForm();
    const [isSaving, setIsSaving] = useState(false);

    const esEdicion = !!partido;

    useEffect(() => {
        if (!open) return;
        if (esEdicion) {
            form.setFieldsValue({
                match_date: partido.match_date ? dayjs(partido.match_date) : null,
                playing_schedule_id: partido.playing_schedule?.playing_schedule_id ?? null,
                field_number: partido.field_number ?? null,
                observations: partido.observations ?? null,
                status_match: partido.status_match === 'JU' ? 'PR' : (partido.status_match || 'PR')
            });
        } else {
            form.resetFields();
        }
    }, [open, partido, esEdicion, form]);

    const guardar = async (values) => {
        const payload = {
            match_date: values.match_date ? values.match_date.format('YYYY-MM-DD') : null,
            playing_schedule_id: values.playing_schedule_id ?? null,
            field_number: values.field_number ?? null,
            observations: values.observations ?? null
        };

        try {
            setIsSaving(true);
            let response;

            if (esEdicion) {
                response = await updateMatch(partido.match_id, {
                    ...payload,
                    status_match: values.status_match
                });
            } else {
                response = await createMatch({
                    ...payload,
                    championship_category_id: Number(detalle.championship_category_id),
                    round_number: values.round_number,
                    local_team_id: values.local_team_id,
                    visitor_team_id: values.visitor_team_id
                });
            }

            Swal.fire("¡Listo!", response?.mensaje || "Partido guardado", "success");
            await onSaved?.();
        } catch (error) {
            // Los 422 de equipo repetido, cancha ocupada o cruce duplicado se
            // pintan bajo su propio campo
            manejarErrorApi(error, {
                form,
                campos: ['round_number', 'local_team_id', 'visitor_team_id',
                         'match_date', 'playing_schedule_id', 'field_number', 'status_match'],
                titulo: esEdicion ? "No se pudo reprogramar" : "No se pudo agregar el partido"
            });
        } finally {
            setIsSaving(false);
        }
    };

    const opcionesEquipos = equipos.map(e => ({
        value: e.equipo_id,
        label: e.nombre_completo || e.nombre_corto
    }));

    const opcionesHorarios = horarios.map(h => ({
        value: h.playing_schedule_id,
        label: h.details || h.start_time || `Horario ${h.playing_schedule_id}`
    }));

    return (
        <Modal
            title={esEdicion
                // Un partido de liguilla no tiene "fecha" (round_number):
                // tiene el nombre de su ronda ("Semifinales"). Se usa lo que
                // haya, para no mostrar "fecha undefined" en ese caso.
                ? `Reprogramar · ${partido.round_name || `fecha ${partido.round_number}`}`
                : 'Agregar partido'}
            open={open}
            onOk={() => form.submit()}
            onCancel={onClose}
            okText={esEdicion ? 'Guardar' : 'Agregar'}
            cancelText="Cancelar"
            confirmLoading={isSaving}
            centered
            destroyOnHidden
        >
            {esEdicion && (
                <Alert
                    type="info"
                    showIcon
                    style={{ marginBottom: 16 }}
                    title={`${partido.local_team?.nombre_corto || partido.local_team?.nombre_completo} vs ${partido.visitor_team?.nombre_corto || partido.visitor_team?.nombre_completo}`}
                    description="Los equipos y la fecha deportiva no se pueden cambiar. Para eso, elimine el partido y agregue otro."
                />
            )}

            <Form form={form} layout="vertical" onFinish={guardar}>
                {!esEdicion && (
                    <>
                        <Form.Item
                            name="round_number"
                            label="Fecha (jornada)"
                            rules={[
                                { required: true, message: 'Indique la fecha' },
                                { type: 'number', min: 1, message: 'Debe ser 1 o mayor' }
                            ]}
                        >
                            <InputNumber min={1} placeholder="Ej: 4" style={{ width: '100%' }} />
                        </Form.Item>

                        <Row gutter={[16, 0]}>
                            <Col xs={24} md={12}>
                                <Form.Item
                                    name="local_team_id"
                                    label="Local"
                                    rules={[{ required: true, message: 'Seleccione el local' }]}
                                >
                                    <Select placeholder="Equipo local" showSearch optionFilterProp="label" options={opcionesEquipos} />
                                </Form.Item>
                            </Col>
                            <Col xs={24} md={12}>
                                <Form.Item
                                    name="visitor_team_id"
                                    label="Visitante"
                                    rules={[{ required: true, message: 'Seleccione el visitante' }]}
                                >
                                    <Select placeholder="Equipo visitante" showSearch optionFilterProp="label" options={opcionesEquipos} />
                                </Form.Item>
                            </Col>
                        </Row>
                    </>
                )}

                <Row gutter={[16, 0]}>
                    <Col xs={24} md={12}>
                        <Form.Item name="match_date" label="Día">
                            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" placeholder="Sin definir" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                        <Form.Item name="playing_schedule_id" label="Horario">
                            <Select placeholder="Sin definir" allowClear optionFilterProp="label" options={opcionesHorarios} />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={[16, 0]}>
                    <Col xs={24} md={esEdicion ? 12 : 24}>
                        <Form.Item name="field_number" label="Cancha">
                            <Select
                                placeholder="Sin definir"
                                allowClear
                                optionFilterProp="label"
                                options={CANCHAS}
                            />
                        </Form.Item>
                    </Col>
                    {esEdicion && (
                        <Col xs={24} md={12}>
                            <Form.Item name="status_match" label="Estado">
                                <Select options={ESTADOS} />
                            </Form.Item>
                        </Col>
                    )}
                </Row>

                <Form.Item name="observations" label="Observaciones">
                    <Input.TextArea rows={2} maxLength={500} placeholder="Opcional" />
                </Form.Item>
            </Form>
        </Modal>
    );
}

export default ModalPartido;
