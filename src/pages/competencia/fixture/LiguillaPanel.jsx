import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, Empty, Spin, Tag, Tooltip, Typography, Space } from "antd";
import { Trophy, Pencil, Clock, MapPin, Zap, Trash2, FileText, RefreshCw } from "lucide-react";
import Swal from "sweetalert2";

import ModalPartido from "./ModalPartido";
import EquipoVocal from "./EquipoVocal";
import useHojasVocalia from "./useHojasVocalia";
import EscudoEquipo from "../../../components/ui/EscudoEquipo";
import { generateEliminatoria, getEliminatoria, deleteEliminatoria } from "../../../services/MatchService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { useAuth } from "../../../context/AuthContext";

const { Text } = Typography;

const ETIQUETA_ESTADO = {
    PR: { texto: 'Programado', color: 'default' },
    AP: { texto: 'Aplazado', color: 'gold' },
    SU: { texto: 'Suspendido', color: 'orange' },
    JU: { texto: 'Jugado', color: 'green' }
};

// EL CUADRO DE ELIMINATORIA (LIGUILLA)
//
// Se genera entero de una vez, desde la tabla de posiciones de la fase
// regular — no hay nada que el usuario tenga que completar para generarlo,
// por eso no hay formulario, solo un botón.
//
// Los partidos de rondas futuras nacen con `local_team`/`visitor_team` en
// null: el rival todavía no existe, depende de quién gane el cruce anterior
// (`home_from_match_id` / `away_from_match_id`). El ganador avanza solo desde
// Vocalía cuando cierra el partido — acá no hay ninguna acción para eso.
function LiguillaPanel({ detalle, equipos, equiposLiga = [], horarios, recargarDetalle }) {
    const { can } = useAuth();
    const puedeEditar = can('fixture.editar');

    const [cuadro, setCuadro] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isGenerando, setIsGenerando] = useState(false);
    const [isEliminando, setIsEliminando] = useState(false);
    const [modalAbierto, setModalAbierto] = useState(false);
    const [partidoEditando, setPartidoEditando] = useState(null);

    const unitId = detalle.championship_category_id;

    /////////// CARGA ///////////
    const cargar = useCallback(async () => {
        try {
            setIsLoading(true);
            const data = await getEliminatoria(unitId);
            setCuadro(data);
        } catch (error) {
            // 404 = todavía no se generó: es el estado normal, no un error
            if (error?.response?.status === 404) {
                setCuadro(null);
            } else {
                manejarErrorApi(error, { titulo: "No se pudo cargar la eliminatoria" });
            }
        } finally {
            setIsLoading(false);
        }
    }, [unitId]);

    /////////// HOJAS DE VOCALÍA ///////////
    // Recarga sin spinner para no perder la posición en el cuadro
    const recargarSinSpinner = async () => {
        try {
            setCuadro(await getEliminatoria(unitId));
        } catch {
            // si falla, el cuadro anterior sigue siendo válido
        }
    };
    const hojas = useHojasVocalia({ puedeGenerar: puedeEditar, onCambios: recargarSinSpinner });

    useEffect(() => {
        cargar();
    }, [cargar]);

    // Por cada partido, en qué ronda y en qué posición quedó — es lo único
    // que hace falta para poder decir "Ganador de Cuartos 2" en vez de un
    // hueco vacío en las rondas que todavía no tienen rival definido.
    const posicionPorPartido = useMemo(() => {
        const mapa = new Map();
        (cuadro?.rounds || []).forEach(ronda => {
            (ronda.matches || []).forEach((partido, i) => {
                mapa.set(partido.match_id, { nombreRonda: ronda.name, posicion: i + 1 });
            });
        });
        return mapa;
    }, [cuadro]);

    const etiquetaPendiente = (fromMatchId) => {
        const ref = posicionPorPartido.get(fromMatchId);
        return ref ? `Ganador de ${ref.nombreRonda} ${ref.posicion}` : 'Por definir';
    };

    /////////// GENERAR ///////////
    const generar = async () => {
        const result = await Swal.fire({
            title: "¿Generar la eliminatoria?",
            text: "El cuadro sale entero de la tabla de posiciones de la fase regular. No hay nada más que elegir.",
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#10b981",
            cancelButtonColor: "#3085d6",
            confirmButtonText: "Sí, generar",
            cancelButtonText: "Cancelar"
        });
        if (!result.isConfirmed) return;

        try {
            setIsGenerando(true);
            const response = await generateEliminatoria(unitId);
            await Swal.fire("¡Listo!", response?.mensaje || "Eliminatoria generada", "success");
            await cargar();
            await recargarDetalle?.({ conSpinner: false });
        } catch (error) {
            // Sin form/campos a propósito: no hay ningún input en esta pantalla,
            // así que los 422 (fase regular sin terminar, sin qualifiers_count,
            // etc.) se muestran todos en el aviso, con su mensaje tal cual.
            manejarErrorApi(error, { titulo: "No se pudo generar la eliminatoria" });
        } finally {
            setIsGenerando(false);
        }
    };

    /////////// ELIMINAR EL CUADRO ///////////
    const eliminarCuadro = async () => {
        const total = (cuadro?.rounds || []).reduce((acc, r) => acc + (r.matches?.length || 0), 0);
        const result = await Swal.fire({
            title: "¿Eliminar la eliminatoria?",
            html: `
                <p style="margin:6px 0">Se eliminan <strong>${total}</strong> partidos del cuadro.</p>
                <p style="margin:6px 0;color:#64748b;font-size:14px">La fase regular no se toca.</p>
            `,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#d33",
            cancelButtonColor: "#3085d6",
            confirmButtonText: "Sí, eliminar",
            cancelButtonText: "Cancelar"
        });
        if (!result.isConfirmed) return;

        try {
            setIsEliminando(true);
            const response = await deleteEliminatoria(unitId);
            await Swal.fire("Eliminada", response?.mensaje || "Eliminatoria eliminada", "success");
            await cargar();
            await recargarDetalle?.({ conSpinner: false });
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo eliminar la eliminatoria" });
        } finally {
            setIsEliminando(false);
        }
    };

    /////////// REPROGRAMAR UN PARTIDO ///////////
    // Reusa el mismo modal de la fase regular: `match-update` funciona igual
    // para stage=EL. Si un equipo todavía no está definido, se le pasa un
    // objeto con el nombre pendiente para que el encabezado del modal
    // ("X vs Y") no muestre "undefined" — no cambia nada de lo que se guarda.
    const abrirEdicion = (partido) => {
        setPartidoEditando({
            ...partido,
            local_team: partido.local_team || { nombre_corto: etiquetaPendiente(partido.home_from_match_id) },
            visitor_team: partido.visitor_team || { nombre_corto: etiquetaPendiente(partido.away_from_match_id) }
        });
        setModalAbierto(true);
    };

    const refrescarTrasEditar = async () => {
        setModalAbierto(false);
        setPartidoEditando(null);
        await cargar();
    };

    if (isLoading) {
        return <div style={{ textAlign: 'center', padding: 48 }}><Spin size="large" /></div>;
    }

    /////////// SIN GENERAR ///////////
    if (!cuadro) {
        return (
            <Card>
                <Empty
                    image={<Trophy size={40} color="#94a3b8" style={{ margin: '0 auto' }} />}
                    description={
                        <div style={{ maxWidth: 420, margin: '0 auto' }}>
                            <p style={{ margin: '0 0 4px', fontWeight: 500, color: '#0f172a' }}>
                                Todavía no se generó la eliminatoria
                            </p>
                            <Text type="secondary" style={{ fontSize: 13 }}>
                                Hace falta que la fase regular esté completa y que la competencia
                                tenga definido cuántos equipos clasifican. Si algo falta, el mensaje
                                lo va a decir al intentar generar.
                            </Text>
                        </div>
                    }
                >
                    {puedeEditar && (
                    <Button type="primary" icon={<Zap size={16} />} loading={isGenerando} onClick={generar}>
                        Generar eliminatoria
                    </Button>
                    )}
                </Empty>
            </Card>
        );
    }

    /////////// CUADRO GENERADO ///////////
    return (
        <>
            <Card
                className="fixture-lista"
                title={<Space><Trophy size={17} /> Cuadro de eliminatoria</Space>}
            >
                {(cuadro.rounds || []).map(ronda => (
                    <section key={ronda.round_number ?? ronda.name} className="fixture-fecha">
                        <header className="fixture-fecha__head">
                            <span className="fixture-fecha__num">{ronda.name}</span>
                        </header>

                        {(ronda.matches || []).map(p => {
                            const estado = ETIQUETA_ESTADO[p.status_match] || ETIQUETA_ESTADO.PR;
                            const jugado = p.status_match === 'JU';
                            const localDefinido = !!p.local_team;
                            const visitanteDefinido = !!p.visitor_team;

                            return (
                                <article key={p.match_id} className="fixture-partido">
                                    <div className="fixture-partido__equipos">
                                        <span className="fixture-partido__equipo">
                                            {localDefinido ? (
                                                <>
                                                    <EscudoEquipo equipo={p.local_team} />
                                                    {p.local_team.nombre_corto || p.local_team.nombre_completo}
                                                </>
                                            ) : (
                                                <span className="liguilla-pendiente">
                                                    {etiquetaPendiente(p.home_from_match_id)}
                                                </span>
                                            )}
                                        </span>
                                        <span className="fixture-partido__marcador">
                                            {jugado ? `${p.local_goals ?? 0} – ${p.visitor_goals ?? 0}` : 'vs'}
                                        </span>
                                        <span className="fixture-partido__equipo">
                                            {visitanteDefinido ? (
                                                <>
                                                    <EscudoEquipo equipo={p.visitor_team} />
                                                    {p.visitor_team.nombre_corto || p.visitor_team.nombre_completo}
                                                </>
                                            ) : (
                                                <span className="liguilla-pendiente">
                                                    {etiquetaPendiente(p.away_from_match_id)}
                                                </span>
                                            )}
                                        </span>
                                    </div>

                                    <div className="fixture-partido__datos">
                                        {p.playing_schedule?.details && (
                                            <span><Clock size={13} /> {p.playing_schedule.details}</span>
                                        )}
                                        {p.field_number && (
                                            <span><MapPin size={13} /> {p.field_number}</span>
                                        )}
                                        <Tag color={estado.color}>{estado.texto}</Tag>
                                        {localDefinido && visitanteDefinido && (
                                            <EquipoVocal
                                                partido={p}
                                                equiposLiga={equiposLiga}
                                                puedeEditar={puedeEditar && !jugado}
                                                onCambio={recargarSinSpinner}
                                            />
                                        )}
                                        {p.sheet && (
                                            <Tag color={p.sheet.digitized ? 'green' : 'cyan'}>Hoja {p.sheet.numero}</Tag>
                                        )}
                                    </div>

                                    <div className="fixture-partido__acciones">
                                        {localDefinido && visitanteDefinido && (p.sheet || (puedeEditar && !jugado)) && (
                                            <Tooltip title={p.sheet ? `Ver hoja de vocalía N.º ${p.sheet.numero}` : 'Generar hoja de vocalía'}>
                                                <Button
                                                    type="text"
                                                    icon={<FileText size={16} />}
                                                    loading={hojas.generando(`p-${p.match_id}`)}
                                                    onClick={() => hojas.verHojaPartido(p)}
                                                />
                                            </Tooltip>
                                        )}
                                        {puedeEditar && p.sheet && !p.sheet.digitized && !jugado && (
                                            <Tooltip title="Regenerar la hoja (si cambió la lista de jugadores)">
                                                <Button
                                                    type="text"
                                                    icon={<RefreshCw size={15} />}
                                                    onClick={() => hojas.verHojaPartido(p, { regenerar: true })}
                                                />
                                            </Tooltip>
                                        )}
                                        {puedeEditar && (
                                        <Tooltip title={p.can_edit === false
                                            ? 'El partido ya se jugó: se edita desde Vocalía'
                                            : 'Reprogramar'}>
                                            <span>
                                                <Button
                                                    type="text"
                                                    icon={<Pencil size={16} />}
                                                    disabled={p.can_edit === false}
                                                    onClick={() => abrirEdicion({ ...p, round_name: ronda.name })}
                                                />
                                            </span>
                                        </Tooltip>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </section>
                ))}
            </Card>

            {puedeEditar && (
            <Card
                title={<Text type="danger" strong>Zona de peligro</Text>}
                style={{ marginTop: 20, borderColor: '#fecaca' }}
            >
                <div className="config-peligro">
                    <div>
                        <Text strong style={{ display: 'block' }}>Eliminar el cuadro de eliminatoria</Text>
                        <Text type="secondary" style={{ fontSize: 13 }}>
                            La fase regular no se toca. Es el paso previo para volver a generarlo.
                        </Text>
                    </div>
                    <Button danger loading={isEliminando} icon={<Trash2 size={16} />} onClick={eliminarCuadro}>
                        Eliminar eliminatoria
                    </Button>
                </div>
            </Card>
            )}

            {hojas.visorPdf}

            <ModalPartido
                open={modalAbierto}
                partido={partidoEditando}
                detalle={detalle}
                equipos={equipos}
                horarios={horarios}
                onClose={() => { setModalAbierto(false); setPartidoEditando(null); }}
                onSaved={refrescarTrasEditar}
            />
        </>
    );
}

export default LiguillaPanel;
