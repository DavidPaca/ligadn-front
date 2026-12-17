import { useEffect, useState } from "react";
import { Modal, Form, Select, InputNumber } from "antd";
import Swal from "sweetalert2";

import { getTournamentPhasesAll } from "../../../services/TournamentPhasesService";
import { updateChampionshipCategory } from "../../../services/ChampionshipCategoriesService";
import { manejarErrorApi } from "../../../utils/apiErrors";

// Edita la configuración de una unidad de competencia.
// Compartido por la datatable de categorías y por el menú de la pantalla interna.
// Solo fase y cupo: una unidad nunca cambia de campeonato ni de categoría.
function ModalEditarUnidad({ open, unidad, onClose, onSaved }) {
    const [form] = Form.useForm();
    const [phases, setPhases] = useState([]);
    const [isSaving, setIsSaving] = useState(false);

    /////////// FASES LISTAR ///////////
    const PhasesList = async () => {
        try {
            const response = await getTournamentPhasesAll();
            setPhases(response);
        } catch (error) {
            console.error("Error al cargar las fases:", error);
        }
    };

    useEffect(() => {
        if (!open || !unidad) return;
        if (phases.length === 0) PhasesList();
        form.setFieldsValue({
            tournament_phases_id: unidad.tournament_phases_id,
            max_teams: unidad.max_teams
        });
    }, [open, unidad]);

    /////////// ACTUALIZAR UNIDAD DE COMPETENCIA ///////////
    const dataRowUpdate = async (values) => {
        try {
            setIsSaving(true);
            const response = await updateChampionshipCategory(unidad.championship_category_id, {
                tournament_phases_id: values.tournament_phases_id,
                max_teams: values.max_teams
            });
            Swal.fire("¡Éxito!", response?.mensaje || "Configuración actualizada con éxito", "success");
            onSaved?.();
        } catch (error) {
            // Los 422 de "no puede reducir el máximo" y "no puede cambiar la fase"
            // se pintan bajo su propio campo
            manejarErrorApi(error, {
                form,
                campos: ['tournament_phases_id', 'max_teams'],
                titulo: "No se pudo actualizar la configuración"
            });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Modal
            title={`Configuración de ${unidad?.display_name || "la competencia"}`}
            open={open}
            onOk={() => form.submit()}
            onCancel={onClose}
            okText="Actualizar"
            cancelText="Cancelar"
            confirmLoading={isSaving}
            centered
            destroyOnHidden
        >
            <Form form={form} layout="vertical" onFinish={dataRowUpdate}>
                <Form.Item
                    name="tournament_phases_id"
                    label="Fase de campeonato"
                    rules={[{ required: true, message: 'Seleccione la fase' }]}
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
                >
                    <InputNumber min={2} placeholder="Ej: 16" style={{ width: '100%' }} />
                </Form.Item>
            </Form>
        </Modal>
    );
}

export default ModalEditarUnidad;
