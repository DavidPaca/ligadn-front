import { useMemo, useState } from "react";
import { Button, Card, Form, DatePicker, Checkbox, Radio, Alert, Empty, Tag, Space, Typography } from "antd";
import { CalendarDays, Eye, Zap, RefreshCw, Repeat } from "lucide-react";
import dayjs from "dayjs";
import Swal from "sweetalert2";

import { previewFixture, generateFixture, previewVuelta, generateVuelta } from "../../../services/MatchService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import EscudoEquipo from "../../../components/ui/EscudoEquipo";

const { Text } = Typography;

// Días de la semana en ISO: 1 lunes … 7 domingo. Es lo que espera `match_days`.
const DIAS = [
    { value: 1, label: 'Lun' }, { value: 2, label: 'Mar' }, { value: 3, label: 'Mié' },
    { value: 4, label: 'Jue' }, { value: 5, label: 'Vie' }, { value: 6, label: 'Sáb' },
    { value: 7, label: 'Dom' }
];

const formatoFecha = (iso) => iso ? dayjs(iso).format('D MMM YYYY') : '—';
// "sáb 14/03/2026": el día de la semana ayuda a ver de un vistazo si cae bien
const formatoFechaPartido = (iso) => iso ? dayjs(iso).format('ddd DD/MM/YYYY') : null;

// Arma "5 sep 2026 · 15:00 · Cancha 1" con solo las partes que existan. Hoy
// esas dos últimas nunca llegan desde acá (ver nota más abajo), pero el
// backend las puede completar con el ✎ del calendario, y la vista previa de
// una fecha ya reprogramada reusa este mismo formato.
const formatoCuando = (partido) => [
    partido.schedule_details,
    partido.field_number
].filter(Boolean).join(' · ');

// GENERAR EL FIXTURE
//
// Lo único que hace falta para armar la programación es la fecha de la
// primera jornada y qué día de la semana se juega. El horario y la cancha de
// cada partido salen del sorteo que hacen los representantes de cada equipo
// en la reunión presencial, así que ni se piden acá: quedan para cargarse
// partido por partido, con el ✎ del calendario, una vez hecho ese sorteo.
//
// Dos pasos a propósito: generar es la acción menos reversible del sistema.
// Primero el backend calcula sin escribir y devuelve un `seed`; al confirmar,
// ese mismo `seed` viaja de vuelta para que se guarde EXACTAMENTE el sorteo
// que el usuario aprobó y no otro.
//
// modo="vuelta": el mismo panel para generar SOLO la 2ª fase cuando la ida ya
// existe. No hay sorteo (son los cruces de la ida con la localía invertida),
// así que tampoco viaja un seed; solo cambian la fecha de inicio y los días.
function PanelGenerar({ detalle, equipos = [], onGenerado, modo = 'completo', inicioSugerido = null, diasSugeridos = null }) {
    const [form] = Form.useForm();
    const esVuelta = modo === 'vuelta';

    // La vista previa trae local_team/visitor_team/bye_team embebidos, pero
    // no siempre con el mismo detalle (bye_team, en particular, puede llegar
    // sin nombre). En vez de confiar en lo que traiga cada objeto, se
    // completa por equipo_id contra el plantel ya inscrito — la misma fuente
    // que usa el calendario del fixture ya generado para "quién descansa".
    const equipoPorId = useMemo(
        () => new Map(equipos.map(e => [Number(e.equipo_id), e])),
        [equipos]
    );
    const resolverEquipo = (ref) => {
        if (!ref) return ref;
        const id = Number(typeof ref === 'object' ? ref.equipo_id : ref);
        const conocido = equipoPorId.get(id);
        return conocido ? { ...ref, ...conocido } : ref;
    };

    const [vistaPrevia, setVistaPrevia] = useState(null);
    const [isCalculando, setIsCalculando] = useState(false);
    const [isGenerando, setIsGenerando] = useState(false);

    const unitId = detalle.championship_category_id;

    // Si se toca cualquier campo, la vista previa deja de valer: su `seed`
    // corresponde a otros parámetros. Sin esto se podría generar un fixture
    // distinto del que se mostró.
    const invalidarVistaPrevia = () => setVistaPrevia(null);

    const armarPayload = (values) => ({
        start_date: values.start_date.format('YYYY-MM-DD'),
        match_days: values.match_days,
        ...(esVuelta ? {} : { two_legs: values.formato === 'ida_vuelta' })
    });

    const CAMPOS_ERROR = ['start_date', 'match_days', 'championship_category_id'];

    /////////// VISTA PREVIA ///////////
    const calcular = async (values) => {
        try {
            setIsCalculando(true);
            const response = await (esVuelta ? previewVuelta : previewFixture)(unitId, armarPayload(values));
            setVistaPrevia(response);
        } catch (error) {
            setVistaPrevia(null);
            manejarErrorApi(error, {
                form,
                campos: CAMPOS_ERROR,
                titulo: "No se pudo calcular el fixture"
            });
        } finally {
            setIsCalculando(false);
        }
    };

    /////////// GENERAR ///////////
    const generar = async () => {
        const values = form.getFieldsValue();
        const result = await Swal.fire({
            title: esVuelta ? "¿Generar la 2ª fase (vuelta)?" : "¿Generar el fixture?",
            html: `
                <p style="margin:6px 0">Se crearán <strong>${vistaPrevia.matches_count}</strong> partidos
                en <strong>${vistaPrevia.rounds_count}</strong> fechas.</p>
                <p style="margin:6px 0;color:#64748b;font-size:14px">
                ${esVuelta
                    ? 'Son los mismos cruces de la ida, con la localía invertida.'
                    : 'Mientras exista el fixture no se podrán inscribir ni retirar equipos.'}</p>
            `,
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
            const response = esVuelta
                ? await generateVuelta(unitId, armarPayload(values))
                : await generateFixture(unitId, {
                    ...armarPayload(values),
                    seed: vistaPrevia.seed   // el mismo sorteo que se mostró
                });
            await Swal.fire("¡Listo!", response?.mensaje || "Fixture generado con éxito", "success");
            await onGenerado?.();
        } catch (error) {
            manejarErrorApi(error, {
                form,
                campos: CAMPOS_ERROR,
                titulo: "No se pudo generar el fixture"
            });
        } finally {
            setIsGenerando(false);
        }
    };

    return (
        <div className="fixture-generar">
            <Card title={esVuelta
                ? <Space><Repeat size={17} /> Generar la 2ª fase (vuelta)</Space>
                : <Space><CalendarDays size={17} /> Generar el fixture</Space>}
            >
                {esVuelta && (
                    <Alert
                        type="info"
                        showIcon
                        style={{ marginBottom: 16 }}
                        title="Mismos partidos de la 1ª fase, con la localía invertida"
                        description="El que fue local en la ida juega de visitante en la vuelta. Las fechas se numeran a continuación de la ida."
                    />
                )}
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={calcular}
                    onValuesChange={invalidarVistaPrevia}
                    initialValues={{
                        match_days: diasSugeridos?.length ? diasSugeridos : [6],
                        start_date: inicioSugerido ? dayjs(inicioSugerido) : undefined,
                        formato: detalle.two_legs ? 'ida_vuelta' : 'ida'
                    }}
                >
                    {!esVuelta && (
                        <Form.Item
                            name="formato"
                            label="Formato"
                            extra="Con ida y vuelta, la 2ª fase repite los cruces de la 1ª con la localía invertida. Si eligen solo ida, la vuelta se puede agregar más adelante."
                        >
                            <Radio.Group
                                optionType="button"
                                buttonStyle="solid"
                                options={[
                                    { label: 'Solo ida (1 fase)', value: 'ida' },
                                    { label: 'Ida y vuelta (2 fases)', value: 'ida_vuelta' }
                                ]}
                            />
                        </Form.Item>
                    )}

                    <Form.Item
                        name="start_date"
                        label={esVuelta ? "Primera fecha de la vuelta" : "Primera fecha"}
                        rules={[{ required: true, message: 'Indique desde cuándo se juega' }]}
                        extra="La primera jornada cae en el primer día de juego a partir de esta fecha."
                        style={{ maxWidth: 280 }}
                    >
                        <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" placeholder="Seleccione" />
                    </Form.Item>

                    <Form.Item
                        name="match_days"
                        label="Días de juego"
                        rules={[{ required: true, message: 'Seleccione al menos un día' }]}
                    >
                        <Checkbox.Group options={DIAS} />
                    </Form.Item>

                    <Text type="secondary" style={{ display: 'block', fontSize: 13, marginBottom: 16 }}>
                        El horario y la cancha de cada partido se cargan después, uno por uno con el ✎ del
                        calendario — una vez que los representantes de los equipos hagan el sorteo en la reunión presencial.
                    </Text>

                    <Space wrap>
                        <Button
                            type={vistaPrevia ? 'default' : 'primary'}
                            htmlType="submit"
                            loading={isCalculando}
                            icon={vistaPrevia ? <RefreshCw size={16} /> : <Eye size={16} />}
                        >
                            {vistaPrevia ? 'Recalcular' : 'Ver vista previa'}
                        </Button>
                        {!vistaPrevia && (
                            <Text type="secondary" style={{ fontSize: 13 }}>
                                Nada se guarda hasta que confirmes.
                            </Text>
                        )}
                    </Space>
                </Form>
            </Card>

            {vistaPrevia && (
                <Card
                    className="fixture-preview"
                    title={<Space><Zap size={17} /> Vista previa · todavía no se guardó nada</Space>}
                    extra={<Tag color="green">{vistaPrevia.matches_count} partidos</Tag>}
                >
                    <div className="fixture-resumen">
                        <div><span>Equipos</span><b>{vistaPrevia.teams_count}</b></div>
                        <div><span>Fechas</span><b>{vistaPrevia.rounds_count}</b></div>
                        <div><span>Por fecha</span><b>{vistaPrevia.matches_per_round}</b></div>
                        <div><span>Partidos</span><b>{vistaPrevia.matches_count}</b></div>
                        <div>
                            <span>Del</span>
                            <b style={{ fontSize: 15 }}>
                                {formatoFecha(vistaPrevia.start_date)} → {formatoFecha(vistaPrevia.end_date)}
                            </b>
                        </div>
                    </div>

                    {vistaPrevia.two_legs && (
                        <Tag color="blue" style={{ marginBottom: 12 }}>Ida y vuelta</Tag>
                    )}

                    {(vistaPrevia.warnings || []).map((aviso, i) => (
                        <Alert
                            key={i}
                            type="warning"
                            showIcon
                            style={{ marginBottom: 10 }}
                            title={aviso}
                        />
                    ))}

                    {(vistaPrevia.rounds || []).length > 0 ? (
                        <div className="fixture-preview__fechas">
                            {vistaPrevia.rounds.map((ronda, idx) => {
                                const descansa = resolverEquipo(ronda.bye_team);
                                const anterior = vistaPrevia.rounds[idx - 1];
                                const empiezaFase = vistaPrevia.two_legs && (!anterior || anterior.leg !== ronda.leg);
                                return (
                                <div key={`${ronda.leg}-${ronda.round_number}`} className="fixture-preview__fecha">
                                    {empiezaFase && (
                                        <p className="fixture-preview__fase">
                                            {ronda.leg === 2 ? '2ª Fase · vuelta' : '1ª Fase · ida'}
                                        </p>
                                    )}
                                    <p className="fixture-preview__titulo">
                                        Fecha {ronda.round_number}
                                        {descansa && (
                                            <span className="fixture-preview__bye">
                                                descansa <EscudoEquipo equipo={descansa} size={14} />
                                                {descansa.nombre_corto || descansa.nombre_completo || `Equipo ${descansa.equipo_id ?? descansa}`}
                                            </span>
                                        )}
                                    </p>
                                    {(ronda.matches || []).map((p, i) => {
                                        const local = resolverEquipo(p.local_team);
                                        const visitante = resolverEquipo(p.visitor_team);
                                        return (
                                        <div key={i} className="fixture-preview__partido">
                                            <span className="fixture-preview__equipos">
                                                <EscudoEquipo equipo={local} size={17} />
                                                {local?.nombre_corto || local?.nombre_completo}
                                                {' vs '}
                                                <EscudoEquipo equipo={visitante} size={17} />
                                                {visitante?.nombre_corto || visitante?.nombre_completo}
                                            </span>
                                            <span className="fixture-preview__cuando">
                                                {p.match_date && (
                                                    <span className="fixture-cuando__dia">
                                                        <CalendarDays size={13} /> {formatoFechaPartido(p.match_date)}
                                                    </span>
                                                )}
                                                {formatoCuando(p) && <span>{formatoCuando(p)}</span>}
                                            </span>
                                        </div>
                                        );
                                    })}
                                </div>
                                );
                            })}
                        </div>
                    ) : (
                        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="El backend no devolvió el detalle de las fechas" />
                    )}

                    <div className="fixture-preview__pie">
                        <Text type="secondary" style={{ fontSize: 13 }}>
                            Al confirmar se guarda este mismo sorteo.
                        </Text>
                        <Button type="primary" loading={isGenerando} onClick={generar} icon={<Zap size={16} />}>
                            {esVuelta ? 'Generar la vuelta' : 'Generar'} · {vistaPrevia.matches_count} partidos
                        </Button>
                    </div>
                </Card>
            )}
        </div>
    );
}

export default PanelGenerar;
