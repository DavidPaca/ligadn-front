import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Button, Card, Table, Tag, Tooltip, Spin, Typography, Drawer, Space } from "antd";
import { UserPlus, Trash2, Users } from "lucide-react";
import Swal from "sweetalert2";

import PanelInscripcion from "./PanelInscripcion";
import EscudoEquipo from "../../../components/ui/EscudoEquipo";
import { getEquipo } from "../../../services/EquipoService";
import { getTeamsByUnit, deleteChampionshipTeam } from "../../../services/ChampionshipTeamsService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { useAuth } from "../../../context/AuthContext";

const { Text } = Typography;

const ETIQUETA_GENERO = { M: 'Masculino', F: 'Femenino' };

// EQUIPOS DE LA COMPETENCIA
//
// Dos estados de la misma pantalla:
//   · sin equipos  -> el panel de inscripción ocupa la página entera
//   · con equipos  -> la lista manda y el panel pasa detrás de un botón
//
// El panel NO desaparece cuando ya hay equipos: siempre entra un equipo tarde.
// Lo que cierra la inscripción es el cupo lleno, no "ya hay uno".
const EquiposCompetenciaPage = () => {
    const { can } = useAuth();
    const puedeEditar = can('torneos.editar');

    const { detalle, recargarDetalle } = useOutletContext();

    const [inscritos, setInscritos] = useState([]);
    const [equiposLiga, setEquiposLiga] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [drawerAbierto, setDrawerAbierto] = useState(false);

    const unitId = detalle.championship_category_id;

    /////////// CARGA DE EQUIPOS ///////////
    const cargarEquipos = useCallback(async ({ conSpinner = true } = {}) => {
        try {
            if (conSpinner) setIsLoading(true);
            const [inscripciones, equipos] = await Promise.all([
                getTeamsByUnit(unitId),
                getEquipo()
            ]);
            setInscritos(inscripciones);
            setEquiposLiga(Array.isArray(equipos) ? equipos : []);
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudieron cargar los equipos" });
        } finally {
            if (conSpinner) setIsLoading(false);
        }
    }, [unitId]);

    useEffect(() => {
        cargarEquipos();
    }, [cargarEquipos]);

    // Un equipo ya inscrito no debe aparecer en la columna de disponibles
    const disponibles = useMemo(() => {
        const yaInscritos = new Set(inscritos.map(i => Number(i.equipo_id)));
        return equiposLiga.filter(e => !yaInscritos.has(Number(e.equipo_id)));
    }, [equiposLiga, inscritos]);

    const filas = useMemo(() => inscritos.map(inscripcion => {
        const equipo = inscripcion.equipo || equiposLiga.find(
            e => Number(e.equipo_id) === Number(inscripcion.equipo_id)
        );
        return {
            key: inscripcion.championship_team_id,
            championship_team_id: inscripcion.championship_team_id,
            equipo_id: inscripcion.equipo_id,
            equipo,   // objeto completo: EscudoEquipo lee imagen / imagen_url de acá
            nombre: equipo?.nombre_completo || equipo?.nombre_corto || `Equipo ${inscripcion.equipo_id}`,
            abreviatura: equipo?.abrebiatura,
            status: inscripcion.status
        };
    }), [inscritos, equiposLiga]);

    /////////// RETIRAR EQUIPO ///////////
    const retirarEquipo = async (fila) => {
        const result = await Swal.fire({
            title: `¿Retirar a ${fila.nombre}?`,
            text: "El equipo deja de participar en esta competencia. El equipo global no se elimina.",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#d33",
            cancelButtonColor: "#3085d6",
            confirmButtonText: "Sí, retirar",
            cancelButtonText: "Cancelar"
        });
        if (!result.isConfirmed) return;

        try {
            setIsLoading(true);
            // 'R' = Retirado. El backend ya usa ese valor por defecto.
            const response = await deleteChampionshipTeam(fila.championship_team_id, 'R');
            Swal.fire("Retirado", response?.mensaje || "Equipo retirado de la competencia", "success");
            await Promise.all([cargarEquipos({ conSpinner: false }), recargarDetalle({ conSpinner: false })]);
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo retirar el equipo" });
        } finally {
            setIsLoading(false);
        }
    };

    /////////// DESPUÉS DE INSCRIBIR ///////////
    const trasInscribir = async () => {
        setDrawerAbierto(false);
        await Promise.all([cargarEquipos({ conSpinner: false }), recargarDetalle({ conSpinner: false })]);
    };

    const cupo = detalle.max_teams ?? 0;
    const inscritosCount = filas.length;
    const cuposLibres = Math.max(cupo - inscritosCount, 0);
    const sinCupo = cuposLibres === 0;
    const generoLabel = ETIQUETA_GENERO[detalle.category_gender ?? detalle.gender];

    const columnas = [
        {
            title: 'Equipo',
            dataIndex: 'nombre',
            key: 'nombre',
            render: (texto, fila) => (
                <Space>
                    <EscudoEquipo equipo={fila.equipo} size={24} />
                    <Text strong>{texto}</Text>
                    {fila.abreviatura && <Tag>{fila.abreviatura}</Tag>}
                </Space>
            )
        },
        ...(generoLabel ? [{
            title: 'Género',
            key: 'genero',
            responsive: ['md'],
            render: () => <Text type="secondary">{generoLabel}</Text>
        }] : []),
        {
            title: 'Estado',
            dataIndex: 'status',
            key: 'status',
            render: (status) => status === 'A'
                ? <Tag color="green">Activo</Tag>
                : <Tag color="gold">Inactivo</Tag>
        },
        {
            title: 'Acciones',
            key: 'acciones',
            align: 'right',
            render: (_, fila) => puedeEditar && (
                <Tooltip title="Retirar de la competencia">
                    <Button
                        type="text"
                        danger
                        icon={<Trash2 size={16} />}
                        onClick={() => retirarEquipo(fila)}
                    />
                </Tooltip>
            )
        }
    ];

    if (isLoading && filas.length === 0 && equiposLiga.length === 0) {
        return (
            <div style={{ textAlign: 'center', padding: 64 }}>
                <Spin size="large" />
            </div>
        );
    }

    return (
        <>
            <div className="page-header-container">
                <div className="header-text">
                    <h1 className="page-title">Equipos de la competencia</h1>
                    <p className="page-subtitle">
                        {generoLabel && <>Se inscriben como <strong>{generoLabel}</strong> · </>}
                        {inscritosCount} de {cupo} inscritos
                        {sinCupo ? ' · cupo completo' : ` · ${cuposLibres} cupos libres`}
                    </p>
                </div>

                {inscritosCount > 0 && puedeEditar && (
                    <div className="header-actions">
                        <Tooltip title={sinCupo ? 'El cupo está completo' : ''}>
                            <span>
                                <Button
                                    type="primary"
                                    icon={<UserPlus size={16} />}
                                    disabled={sinCupo}
                                    onClick={() => setDrawerAbierto(true)}
                                >
                                    Inscribir equipos
                                </Button>
                            </span>
                        </Tooltip>
                    </div>
                )}
            </div>

            {inscritosCount === 0 ? (
                // Estado vacío: el panel es lo primero y ocupa todo
                <Card>
                    <PanelInscripcion
                        detalle={detalle}
                        disponibles={disponibles}
                        inscritosCount={inscritosCount}
                        onInscritos={trasInscribir}
                    />
                </Card>
            ) : (
                <Card
                    title={
                        <Space>
                            <Users size={17} />
                            <span>Inscritos</span>
                            <Tag color={sinCupo ? 'orange' : 'green'}>
                                {inscritosCount} / {cupo}
                            </Tag>
                        </Space>
                    }
                >
                    <Table
                        dataSource={filas}
                        columns={columnas}
                        loading={isLoading}
                        pagination={filas.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
                        scroll={{ x: 'max-content' }}
                        locale={{ emptyText: 'Todavía no hay equipos inscritos' }}
                    />
                </Card>
            )}

            {/* Mismo componente que el estado vacío, solo que guardado */}
            <Drawer
                title="Inscribir equipos"
                placement="right"
                size="large"
                open={drawerAbierto}
                onClose={() => setDrawerAbierto(false)}
                destroyOnHidden
                className="inscripcion-drawer"
            >
                <PanelInscripcion
                    detalle={detalle}
                    disponibles={disponibles}
                    inscritosCount={inscritosCount}
                    onInscritos={trasInscribir}
                />
            </Drawer>
        </>
    );
};

export default EquiposCompetenciaPage;
