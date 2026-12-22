import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Button, Card, Spin, Tag, Tooltip, Select, Segmented, Space, Typography, Empty, Alert, Dropdown } from "antd";
import { ArrowLeft, Plus, Pencil, Trash2, CalendarDays, MapPin, Clock, AlertTriangle, FileText, Printer, RefreshCw, ChevronDown } from "lucide-react";
import dayjs from "dayjs";
import Swal from "sweetalert2";

import PanelGenerar from "./PanelGenerar";
import LiguillaPanel from "./LiguillaPanel";
import ModalPartido from "./ModalPartido";
import EquipoVocal from "./EquipoVocal";
import useHojasVocalia from "./useHojasVocalia";
import EscudoEquipo from "../../../components/ui/EscudoEquipo";
import { getMatchesByCategory, deleteFixture, deleteMatch } from "../../../services/MatchService";
import { getPlayingSchedules } from "../../../services/PlayingSchedulesService";
import { getTeamsByUnit } from "../../../services/ChampionshipTeamsService";
import { getEquipo } from "../../../services/EquipoService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { incluyeEliminatoria } from "../../../utils/formatoTorneo";
import { useNavegacionTorneos } from "../../../utils/navegacionTorneos";
import { useAuth } from "../../../context/AuthContext";

const { Text } = Typography;

const ETIQUETA_ESTADO = {
    PR: { texto: 'Programado', color: 'default' },
    AP: { texto: 'Aplazado', color: 'gold' },
    SU: { texto: 'Suspendido', color: 'orange' },
    JU: { texto: 'Jugado', color: 'green' }
};

const formatoDia = (iso) => iso ? dayjs(iso).format('ddd D [de] MMMM') : null;
const formatoFechaPartido = (iso) => iso ? dayjs(iso).format('DD/MM/YYYY') : null;
const formatoDiaSemana = (iso) => iso ? dayjs(iso).format('dddd') : null;
// "15:00:00" -> "15:00"
const formatoHora = (hora) => hora ? String(hora).slice(0, 5) : null;

// FIXTURE DE LA COMPETENCIA
//
// Dos estados de la misma pantalla:
//   · sin partidos -> el panel de generación ocupa la página
//   · con partidos -> se agrupan por fecha y se pueden reprogramar
//
// Fixture solo programa. El marcador llega calculado desde el backend
// (cuenta los goles de match_details) y acá es de solo lectura: cerrar un
// partido es de Vocalía.
const FixturePage = () => {
    const { can } = useAuth();
    const puedeEditar = can('fixture.editar');

    const { detalle, recargarDetalle } = useOutletContext();
    const { irA } = useNavegacionTorneos();

    const [partidos, setPartidos] = useState([]);
    const [equipos, setEquipos] = useState([]);
    // Todos los equipos de la liga: el equipo vocal puede ser cualquiera
    const [equiposLiga, setEquiposLiga] = useState([]);
    const [horarios, setHorarios] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filtroEquipo, setFiltroEquipo] = useState(null);
    // "1ª Fase" / "2ª Fase" = ida y vuelta del mismo torneo (leg 1 / leg 2).
    // El dato ya viaja en cada partido; acá solo se elige cuál mostrar. Si la
    // 2ª fase no existe todavía, su pestaña ofrece generarla.
    const [legSeleccionado, setLegSeleccionado] = useState(1);
    // "Fase regular" / "Liguilla" = dos stages distintos (RE / EL). La
    // liguilla es una pantalla aparte (LiguillaPanel), con su propia carga.
    const [vista, setVista] = useState('regular');
    const [modalAbierto, setModalAbierto] = useState(false);
    const [partidoEditando, setPartidoEditando] = useState(null);

    const unitId = detalle.championship_category_id;

    /////////// CARGA ///////////
    const cargar = useCallback(async ({ conSpinner = true } = {}) => {
        try {
            if (conSpinner) setIsLoading(true);
            const [lista, inscripciones, equiposLiga, schedules] = await Promise.all([
                getMatchesByCategory(unitId, { stage: 'RE' }),
                getTeamsByUnit(unitId),
                getEquipo(),
                getPlayingSchedules()
            ]);

            setPartidos(Array.isArray(lista) ? lista : []);
            setHorarios(Array.isArray(schedules) ? schedules : []);

            // Los equipos de los selects son los INSCRITOS, no los de la liga
            const globales = Array.isArray(equiposLiga) ? equiposLiga : [];
            setEquiposLiga(globales.filter(e => !e.estado || e.estado === 'V'));
            setEquipos(inscripciones.map(i => {
                const equipo = i.equipo || globales.find(e => Number(e.equipo_id) === Number(i.equipo_id));
                return {
                    equipo_id: i.equipo_id,
                    nombre_completo: equipo?.nombre_completo || `Equipo ${i.equipo_id}`,
                    nombre_corto: equipo?.nombre_corto
                };
            }));
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo cargar el fixture" });
        } finally {
            if (conSpinner) setIsLoading(false);
        }
    }, [unitId]);

    useEffect(() => {
        cargar();
    }, [cargar]);

    /////////// HOJAS DE VOCALÍA ///////////
    const hojas = useHojasVocalia({
        puedeGenerar: puedeEditar,
        onCambios: () => cargar({ conSpinner: false })
    });

    const refrescar = async () => {
        setModalAbierto(false);
        setPartidoEditando(null);
        await Promise.all([cargar({ conSpinner: false }), recargarDetalle({ conSpinner: false })]);
    };

    // Cuántos partidos tiene cada vuelta — para el número junto a cada pestaña
    // del selector, y para saber si la 2ª fase todavía no se generó.
    const conteoPorLeg = useMemo(() => {
        const c = { 1: 0, 2: 0 };
        partidos.forEach(p => { const l = p.leg ?? 1; c[l] = (c[l] || 0) + 1; });
        return c;
    }, [partidos]);

    // Para precargar el panel de la vuelta: una semana después de la última
    // fecha de la ida, en los mismos días de la semana en que se jugó la ida.
    const sugerenciaVuelta = useMemo(() => {
        const fechasIda = partidos
            .filter(p => (p.leg ?? 1) === 1 && p.match_date)
            .map(p => p.match_date)
            .sort();
        if (!fechasIda.length) return { inicio: null, dias: null };
        const dias = Array.from(new Set(fechasIda.map(f => dayjs(f).day() || 7))).sort();
        return {
            inicio: dayjs(fechasIda[fechasIda.length - 1]).add(1, 'week').format('YYYY-MM-DD'),
            dias
        };
    }, [partidos]);

    /////////// AGRUPADO POR FECHA ///////////
    // El backend devuelve la lista plana y ordenada; el agrupado es de la pantalla.
    const fechas = useMemo(() => {
        const porEquipo = filtroEquipo
            ? partidos.filter(p => Number(p.local_team?.equipo_id) === filtroEquipo
                || Number(p.visitor_team?.equipo_id) === filtroEquipo)
            : partidos;

        // El resumen de arriba (partidos jugados, zona de peligro) mira el
        // fixture completo; el calendario de acá abajo se recorta a la fase
        // elegida.
        const visibles = porEquipo.filter(p => (p.leg ?? 1) === legSeleccionado);

        const mapa = new Map();
        visibles.forEach(p => {
            const clave = `${p.leg ?? 1}-${p.round_number}`;
            if (!mapa.has(clave)) {
                mapa.set(clave, { clave, leg: p.leg ?? 1, round_number: p.round_number, partidos: [] });
            }
            mapa.get(clave).partidos.push(p);
        });

        return Array.from(mapa.values()).map(fecha => {
            const dias = fecha.partidos.map(p => p.match_date).filter(Boolean);
            const jugados = fecha.partidos.filter(p => p.status_match === 'JU').length;

            // Quién descansa: el backend no guarda fila para eso, se calcula
            // restando los que juegan. Solo tiene sentido sin filtro activo.
            const jueganIds = new Set();
            fecha.partidos.forEach(p => {
                jueganIds.add(Number(p.local_team?.equipo_id));
                jueganIds.add(Number(p.visitor_team?.equipo_id));
            });
            const descansa = filtroEquipo
                ? null
                : equipos.find(e => !jueganIds.has(Number(e.equipo_id)));

            return {
                ...fecha,
                dia: dias.length ? dias.sort()[0] : null,
                jugados,
                completa: jugados === fecha.partidos.length,
                descansa
            };
        });
    }, [partidos, filtroEquipo, equipos, legSeleccionado]);

    const resumen = useMemo(() => {
        const jugados = partidos.filter(p => p.status_match === 'JU').length;
        // `is_complete` ya lo calcula el backend (false si falta fecha, horario
        // o cancha) — no hace falta volver a mirar playing_schedule/field_number
        // acá. Lo único que sigue siendo local es separar el caso grave (sin
        // fecha, no debería pasar tras generar) del normal y esperado antes de
        // la reunión donde se sortean los horarios.
        const sinFecha = partidos.filter(p => !p.match_date).length;
        const sinHorario = partidos.filter(p => p.match_date && p.is_complete === false).length;
        const rondas = new Set(partidos.map(p => `${p.leg ?? 1}-${p.round_number}`)).size;
        return { total: partidos.length, jugados, sinFecha, sinHorario, rondas };
    }, [partidos]);

    /////////// ELIMINAR UN PARTIDO ///////////
    const eliminarPartido = async (partido) => {
        const result = await Swal.fire({
            title: "¿Eliminar el partido?",
            text: `${partido.local_team?.nombre_corto} vs ${partido.visitor_team?.nombre_corto}, fecha ${partido.round_number}`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#d33",
            cancelButtonColor: "#3085d6",
            confirmButtonText: "Sí, eliminar",
            cancelButtonText: "Cancelar"
        });
        if (!result.isConfirmed) return;

        try {
            const response = await deleteMatch(partido.match_id);
            Swal.fire("Eliminado", response?.mensaje || "Partido eliminado", "success");
            await refrescar();
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo eliminar el partido" });
        }
    };

    /////////// ELIMINAR SOLO LA VUELTA ///////////
    const eliminarVuelta = async () => {
        const result = await Swal.fire({
            title: "¿Eliminar la 2ª fase (vuelta)?",
            html: `
                <p style="margin:6px 0">Se eliminan los <strong>${conteoPorLeg[2]}</strong> partidos de la vuelta.</p>
                <p style="margin:6px 0;color:#64748b;font-size:14px">
                La 1ª fase (ida) no se toca. Después se puede volver a generar la vuelta con otras fechas.</p>
            `,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#d33",
            cancelButtonColor: "#3085d6",
            confirmButtonText: "Sí, eliminar la vuelta",
            cancelButtonText: "Cancelar"
        });
        if (!result.isConfirmed) return;

        try {
            const response = await deleteFixture(unitId, { leg: 2 });
            Swal.fire("Eliminado", response?.mensaje || "Vuelta eliminada", "success");
            await refrescar();
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo eliminar la vuelta" });
        }
    };

    /////////// ELIMINAR EL FIXTURE COMPLETO ///////////
    const eliminarFixture = async () => {
        const result = await Swal.fire({
            title: "¿Eliminar todo el fixture?",
            html: `
                <p style="margin:6px 0">Se eliminan <strong>${resumen.total}</strong> partidos
                de <strong>${resumen.rondas}</strong> fechas.</p>
                <p style="margin:6px 0;color:#64748b;font-size:14px">
                Es el paso previo para volver a generarlo, o para poder cambiar los equipos inscritos.</p>
            `,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#d33",
            cancelButtonColor: "#3085d6",
            confirmButtonText: "Sí, eliminar todo",
            cancelButtonText: "Cancelar"
        });
        if (!result.isConfirmed) return;

        try {
            const response = await deleteFixture(unitId);
            Swal.fire("Eliminado", response?.mensaje || "Fixture eliminado", "success");
            setFiltroEquipo(null);
            setLegSeleccionado(1);
            await refrescar();
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo eliminar el fixture" });
        }
    };

    if (isLoading) {
        return <div style={{ textAlign: 'center', padding: 64 }}><Spin size="large" /></div>;
    }

    // El catálogo de fases no trae un booleano "tiene eliminatoria": se
    // infiere del texto. Solo entonces tiene sentido mostrar el selector.
    const mostrarSelectorFases = incluyeEliminatoria(detalle.tournament_phase_details);
    const sinFixtureRegular = partidos.length === 0;

    // El backend ya resuelve el destino: Categorías en un torneo por categorías,
    // Torneos si la competencia es única.
    const botonVolver = (
        <Button icon={<ArrowLeft size={16} />} onClick={() => irA(detalle.back)}>
            {detalle.back?.label || 'Volver a Categorías'}
        </Button>
    );

    const selectorFases = mostrarSelectorFases && (
        <Segmented
            value={vista}
            onChange={setVista}
            style={{ marginBottom: 16 }}
            options={[
                { label: 'Fase regular', value: 'regular' },
                { label: 'Liguilla', value: 'liguilla' }
            ]}
        />
    );

    /////////// VISTA: LIGUILLA ///////////
    // Pantalla propia — otro stage (EL), no otro filtro sobre los mismos datos.
    if (mostrarSelectorFases && vista === 'liguilla') {
        return (
            <>
                <div className="page-header-container">
                    <div className="header-text">
                        <h1 className="page-title">Fixture</h1>
                        <p className="page-subtitle">{detalle.display_name} · eliminatoria</p>
                    </div>
                    <div className="header-actions">
                        {botonVolver}
                    </div>
                </div>

                {selectorFases}

                <LiguillaPanel
                    detalle={detalle}
                    equipos={equipos}
                    equiposLiga={equiposLiga}
                    horarios={horarios}
                    recargarDetalle={recargarDetalle}
                />
            </>
        );
    }

    /////////// SIN FIXTURE (fase regular) ///////////
    if (sinFixtureRegular) {
        return (
            <>
                <div className="page-header-container">
                    <div className="header-text">
                        <h1 className="page-title">Fixture</h1>
                        <p className="page-subtitle">
                            {detalle.display_name} · {detalle.teams_count} equipos inscritos
                            {detalle.two_legs ? ' · ida y vuelta' : ''}
                        </p>
                    </div>
                    <div className="header-actions">
                        {botonVolver}
                        {puedeEditar && (
                        <Button
                            icon={<Plus size={16} />}
                            onClick={() => { setPartidoEditando(null); setModalAbierto(true); }}
                            disabled={equipos.length < 2}
                        >
                            Agregar partido a mano
                        </Button>
                        )}
                    </div>
                </div>

                {selectorFases}

                {equipos.length < 2 ? (
                    <Card>
                        <Empty description="Inscriba al menos 2 equipos para generar el fixture" />
                    </Card>
                ) : (
                    puedeEditar ? <PanelGenerar detalle={detalle} equipos={equipos} onGenerado={refrescar} /> : <Card><Empty description="El fixture todavía no se ha generado" /></Card>
                )}

                <ModalPartido
                    open={modalAbierto}
                    partido={partidoEditando}
                    detalle={detalle}
                    equipos={equipos}
                    horarios={horarios}
                    onClose={() => setModalAbierto(false)}
                    onSaved={refrescar}
                />
            </>
        );
    }

    /////////// CON FIXTURE (fase regular) ///////////
    return (
        <>
            <div className="page-header-container">
                <div className="header-text">
                    <h1 className="page-title">Fixture</h1>
                    <p className="page-subtitle">
                        {resumen.rondas} fechas · {resumen.total} partidos · {resumen.jugados} jugados
                        {conteoPorLeg[2] > 0 ? ' · ida y vuelta' : ' · solo ida'}
                    </p>
                </div>
                <div className="header-actions">
                    {botonVolver}
                    {puedeEditar && (
                    <Button icon={<Plus size={16} />} onClick={() => { setPartidoEditando(null); setModalAbierto(true); }}>
                        Agregar partido
                    </Button>
                    )}
                </div>
            </div>

            {selectorFases}

            {resumen.sinFecha > 0 && (
                <Alert
                    type="warning"
                    showIcon
                    style={{ marginBottom: 16 }}
                    title={`${resumen.sinFecha} ${resumen.sinFecha === 1 ? 'partido no tiene fecha' : 'partidos no tienen fecha'}`}
                    description="Sin una fecha no se puede saber a qué jornada corresponden. Conviene revisarlos."
                />
            )}

            {resumen.sinHorario > 0 && (
                <Alert
                    type="info"
                    showIcon
                    style={{ marginBottom: 16 }}
                    title={`${resumen.sinHorario} ${resumen.sinHorario === 1 ? 'partido está a la espera del sorteo de horarios' : 'partidos están a la espera del sorteo de horarios'}`}
                    description="Es normal antes de la reunión con los representantes de cada equipo. Una vez definido, se carga con el ✎ de cada partido."
                />
            )}

            <Segmented
                value={legSeleccionado}
                onChange={setLegSeleccionado}
                style={{ marginBottom: 16 }}
                options={[
                    { label: `1ª Fase (ida) · ${conteoPorLeg[1] || 0}`, value: 1 },
                    {
                        label: conteoPorLeg[2]
                            ? `2ª Fase (vuelta) · ${conteoPorLeg[2]}`
                            : <Space size={4}><Plus size={14} /> 2ª Fase (vuelta)</Space>,
                        value: 2
                    }
                ]}
            />

            {legSeleccionado === 2 && !conteoPorLeg[2] ? (
                puedeEditar ? (<PanelGenerar
                    key="vuelta"
                    modo="vuelta"
                    detalle={detalle}
                    equipos={equipos}
                    inicioSugerido={sugerenciaVuelta.inicio}
                    diasSugeridos={sugerenciaVuelta.dias}
                    onGenerado={refrescar}
                />) : <Card><Empty description="La 2ª fase (vuelta) todavía no se ha generado" /></Card>
            ) : (
            <Card
                className="fixture-lista"
                title={<Space><CalendarDays size={17} /> Calendario</Space>}
                extra={
                    <Select
                        allowClear
                        placeholder="Todos los equipos"
                        style={{ minWidth: 200 }}
                        value={filtroEquipo}
                        onChange={setFiltroEquipo}
                        optionFilterProp="label"
                        showSearch
                        options={equipos.map(e => ({
                            value: Number(e.equipo_id),
                            label: e.nombre_completo
                        }))}
                    />
                }
            >
                {fechas.length === 0 ? (
                    <Empty description={
                        filtroEquipo
                            ? "Ese equipo no tiene partidos programados"
                            : "No hay partidos programados en esta fase"
                    } />
                ) : fechas.map(fecha => (
                    <section key={fecha.clave} className="fixture-fecha">
                        <header className="fixture-fecha__head">
                            <span className="fixture-fecha__num">
                                Fecha {fecha.round_number}
                                <Tag color={fecha.leg === 2 ? 'purple' : 'blue'} style={{ marginLeft: 8 }}>
                                    {fecha.leg === 2 ? 'vuelta' : 'ida'}
                                </Tag>
                            </span>
                            <span className="fixture-fecha__meta">
                                <Space.Compact size="small">
                                    <Button
                                        size="small"
                                        icon={<Printer size={14} />}
                                        loading={hojas.generando(JSON.stringify({ championship_category_id: unitId, round_number: fecha.round_number, stage: 'RE' }))}
                                        onClick={() => hojas.imprimirFecha(unitId, fecha)}
                                    >
                                        Hojas de vocalía
                                    </Button>
                                    <Dropdown
                                        trigger={['click']}
                                        menu={{
                                            items: [
                                                { key: 'fecha', icon: <Printer size={14} />, label: `Hojas de la fecha ${fecha.round_number} (esta categoría)` },
                                                {
                                                    key: 'dia',
                                                    icon: <CalendarDays size={14} />,
                                                    disabled: !fecha.dia,
                                                    label: fecha.dia
                                                        ? `Hojas de todo el ${formatoDia(fecha.dia)} (todas las categorías)`
                                                        : 'Hojas del día (la fecha no tiene día)'
                                                }
                                            ],
                                            onClick: ({ key }) => key === 'dia'
                                                ? hojas.imprimirDia(fecha.dia, fecha.partidos)
                                                : hojas.imprimirFecha(unitId, fecha)
                                        }}
                                    >
                                        <Button size="small" icon={<ChevronDown size={14} />} />
                                    </Dropdown>
                                </Space.Compact>
                                {formatoDia(fecha.dia) || 'sin día asignado'}
                                {fecha.completa && <Tag color="green" style={{ marginLeft: 8 }}>jugada</Tag>}
                                {fecha.descansa && (
                                    <span className="fixture-fecha__bye">
                                        descansa <EscudoEquipo equipo={fecha.descansa} size={14} />
                                        {fecha.descansa.nombre_corto || fecha.descansa.nombre_completo}
                                    </span>
                                )}
                            </span>
                        </header>

                        {fecha.partidos.map(p => {
                            const estado = ETIQUETA_ESTADO[p.status_match] || ETIQUETA_ESTADO.PR;
                            const jugado = p.status_match === 'JU';
                            const sinFecha = !p.match_date;
                            const sinHorario = !sinFecha && p.is_complete === false;
                            return (
                                <article
                                    key={p.match_id}
                                    className={`fixture-partido ${sinFecha ? 'is-incompleto' : ''} ${sinHorario ? 'is-pendiente' : ''}`}
                                >
                                    <div className="fixture-partido__equipos">
                                        <span className="fixture-partido__equipo">
                                            <EscudoEquipo equipo={p.local_team} />
                                            {p.local_team?.nombre_corto || p.local_team?.nombre_completo}
                                        </span>
                                        <span className="fixture-partido__marcador">
                                            {jugado ? `${p.local_goals ?? 0} – ${p.visitor_goals ?? 0}` : 'vs'}
                                        </span>
                                        <span className="fixture-partido__equipo">
                                            <EscudoEquipo equipo={p.visitor_team} />
                                            {p.visitor_team?.nombre_corto || p.visitor_team?.nombre_completo}
                                        </span>
                                    </div>

                                    <div className="fixture-partido__datos">
                                        {p.match_date ? (
                                            <span className="fixture-cuando__dia" title={formatoDiaSemana(p.match_date)}>
                                                <CalendarDays size={14} />
                                                <small>{dayjs(p.match_date).format('ddd')}</small>
                                                {formatoFechaPartido(p.match_date)}
                                            </span>
                                        ) : (
                                            <span className="fixture-partido__falta">
                                                <AlertTriangle size={13} /> sin fecha
                                            </span>
                                        )}
                                        {p.playing_schedule ? (
                                            <span className="fixture-cuando__hora">
                                                <Clock size={14} />
                                                {formatoHora(p.playing_schedule.start_time) || p.playing_schedule.details}
                                                {p.playing_schedule.start_time && p.playing_schedule.details
                                                    && !p.playing_schedule.details.includes(formatoHora(p.playing_schedule.start_time)) && (
                                                    <small>{p.playing_schedule.details}</small>
                                                )}
                                            </span>
                                        ) : sinHorario && (
                                            <span className="fixture-partido__pendiente">
                                                <Clock size={13} /> a la espera del sorteo
                                            </span>
                                        )}
                                        {p.field_number && (
                                            <span className="fixture-cuando__cancha">
                                                <MapPin size={14} /> {p.field_number}
                                            </span>
                                        )}
                                        <Tag color={estado.color}>{estado.texto}</Tag>
                                        <EquipoVocal
                                            partido={p}
                                            equiposLiga={equiposLiga}
                                            puedeEditar={puedeEditar && !jugado}
                                            onCambio={() => cargar({ conSpinner: false })}
                                        />
                                        {p.sheet && (
                                            <Tooltip title={`Impresa ${p.sheet.print_count} ${p.sheet.print_count === 1 ? 'vez' : 'veces'}${p.sheet.digitized ? ' · ya digitada' : ''}`}>
                                                <Tag color={p.sheet.digitized ? 'green' : 'cyan'} icon={<FileText size={11} style={{ marginRight: 4, verticalAlign: -1 }} />}>
                                                    Hoja {p.sheet.numero}
                                                </Tag>
                                            </Tooltip>
                                        )}
                                    </div>

                                    <div className="fixture-partido__acciones">
                                        {(p.sheet || (puedeEditar && !jugado)) && (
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
                                        {puedeEditar && (<>
                                        <Tooltip title={p.can_edit === false
                                            ? 'El partido ya se jugó: se edita desde Vocalía'
                                            : 'Reprogramar'}>
                                            <span>
                                                <Button
                                                    type="text"
                                                    icon={<Pencil size={16} />}
                                                    disabled={p.can_edit === false}
                                                    onClick={() => { setPartidoEditando(p); setModalAbierto(true); }}
                                                />
                                            </span>
                                        </Tooltip>
                                        <Tooltip title={p.can_delete === false
                                            ? 'Tiene resultado o eventos registrados'
                                            : 'Eliminar'}>
                                            <span>
                                                <Button
                                                    type="text"
                                                    danger
                                                    icon={<Trash2 size={16} />}
                                                    disabled={p.can_delete === false}
                                                    onClick={() => eliminarPartido(p)}
                                                />
                                            </span>
                                        </Tooltip>
                                        </>)}
                                    </div>
                                </article>
                            );
                        })}
                    </section>
                ))}
            </Card>
            )}

            {puedeEditar && (
            <Card
                title={<Text type="danger" strong>Zona de peligro</Text>}
                style={{ marginTop: 20, borderColor: '#fecaca' }}
            >
                <div className="config-peligro">
                    <div>
                        <Text strong style={{ display: 'block' }}>Eliminar el fixture completo</Text>
                        <Text type="secondary" style={{ fontSize: 13 }}>
                            {resumen.total} partidos de {resumen.rondas} fechas.
                            {resumen.jugados > 0
                                ? ` Hay ${resumen.jugados} ya jugados: el backend no va a permitirlo.`
                                : ' Es el paso previo para regenerarlo o para volver a tocar los equipos inscritos.'}
                        </Text>
                    </div>
                    <Button danger icon={<Trash2 size={16} />} onClick={eliminarFixture}>
                        Eliminar fixture
                    </Button>
                </div>
                {conteoPorLeg[2] > 0 && (
                    <div className="config-peligro" style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid #fee2e2' }}>
                        <div>
                            <Text strong style={{ display: 'block' }}>Eliminar solo la 2ª fase (vuelta)</Text>
                            <Text type="secondary" style={{ fontSize: 13 }}>
                                {conteoPorLeg[2]} partidos. La ida queda como está; la vuelta se puede volver a generar.
                            </Text>
                        </div>
                        <Button danger icon={<Trash2 size={16} />} onClick={eliminarVuelta}>
                            Eliminar vuelta
                        </Button>
                    </div>
                )}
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
                onSaved={refrescar}
            />
        </>
    );
};

export default FixturePage;
