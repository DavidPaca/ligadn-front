import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, InputNumber, Segmented, Space, Table, Tag, Typography, message } from "antd";
import { Save, RotateCcw } from "lucide-react";
import { getFees, saveFees } from "../../../services/TarifasService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { formatMoney, GRUPOS_COBRO } from "../../../utils/moneda";
import { useAuth } from "../../../context/AuthContext";

const { Text } = Typography;

/**
 * Tarifas del campeonato. Cada concepto vale lo del catálogo salvo que el torneo
 * (o solo esta categoría) tenga su propio valor. Dejar el campo vacío = heredar.
 * Cambiar una tarifa no altera cobros ya registrados: cada cobro guarda su monto.
 */
function TarifasTab({ championshipId, unitId, nombreCategoria }) {
    const { can } = useAuth();
    const puedeEditar = can("tarifas.editar");

    const [alcance, setAlcance] = useState("torneo"); // torneo | categoria
    const [filas, setFilas] = useState([]);
    const [propios, setPropios] = useState({}); // charge_concept_id -> monto propio (o null)
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);

    const cargar = async () => {
        setCargando(true);
        try {
            const res = await getFees(championshipId, unitId);
            setFilas(res.data || []);
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudieron cargar las tarifas" });
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => { cargar(); }, [championshipId, unitId]);

    // Al cambiar de alcance, el valor propio editable es el de ese nivel
    useEffect(() => {
        setPropios(Object.fromEntries(filas.map((f) => [
            f.charge_concept_id,
            alcance === "torneo" ? f.monto_torneo : f.monto_categoria,
        ])));
    }, [filas, alcance]);

    const heredado = (f) => (alcance === "torneo" ? f.monto_concepto : (f.monto_torneo ?? f.monto_concepto));
    const vigente = (f) => propios[f.charge_concept_id] ?? heredado(f);

    const totalVocalia = useMemo(
        () => filas.filter((f) => f.group === "VOCALIA").reduce((s, f) => s + Number(vigente(f) || 0), 0),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [filas, propios, alcance]
    );

    const guardar = async () => {
        setGuardando(true);
        try {
            await saveFees(championshipId, {
                championship_category_id: alcance === "categoria" ? unitId : null,
                fees: filas.filter((f) => !f.manual_amount).map((f) => ({
                    charge_concept_id: f.charge_concept_id,
                    amount: propios[f.charge_concept_id] ?? null,
                })),
            });
            message.success("Tarifas guardadas");
            cargar();
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudieron guardar las tarifas" });
        } finally {
            setGuardando(false);
        }
    };

    const columnas = [
        {
            title: "Concepto",
            key: "concepto",
            render: (_, f) => (
                <Space direction="vertical" size={0}>
                    <Text strong>{f.name}</Text>
                    {f.refundable && <Text type="secondary" style={{ fontSize: 12 }}>Se devuelve al final</Text>}
                </Space>
            ),
        },
        {
            title: alcance === "torneo" ? "Valor del catálogo" : "Valor del torneo",
            key: "heredado",
            width: 150,
            render: (_, f) => (f.manual_amount ? <Text type="secondary">Se digita</Text> : formatMoney(heredado(f))),
        },
        {
            title: alcance === "torneo" ? "Valor propio del torneo" : `Valor propio de ${nombreCategoria}`,
            key: "propio",
            width: 220,
            render: (_, f) => f.manual_amount ? <Text type="secondary">—</Text> : (
                <Space>
                    <InputNumber
                        min={0}
                        max={9999}
                        step={0.25}
                        precision={2}
                        prefix="$"
                        placeholder="Hereda"
                        disabled={!puedeEditar}
                        value={propios[f.charge_concept_id]}
                        onChange={(v) => setPropios((p) => ({ ...p, [f.charge_concept_id]: v ?? null }))}
                        style={{ width: 120 }}
                    />
                    {puedeEditar && propios[f.charge_concept_id] != null && (
                        <Button
                            type="text"
                            size="small"
                            title="Volver a heredar"
                            icon={<RotateCcw size={14} />}
                            onClick={() => setPropios((p) => ({ ...p, [f.charge_concept_id]: null }))}
                        />
                    )}
                </Space>
            ),
        },
        {
            title: "Vigente",
            key: "vigente",
            width: 110,
            align: "right",
            render: (_, f) => (f.manual_amount ? "—" : <Text strong>{formatMoney(vigente(f))}</Text>),
        },
    ];

    const grupos = Object.keys(GRUPOS_COBRO).filter((g) => filas.some((f) => f.group === g));

    return (
        <Space direction="vertical" size={16} style={{ width: "100%", maxWidth: 900 }}>
            <Alert
                type="info"
                showIcon
                title="Deje un valor vacío para heredar el del nivel de arriba"
                description="Los cobros ya registrados conservan el monto con el que se hicieron."
            />

            <Space wrap style={{ justifyContent: "space-between", width: "100%" }}>
                <Segmented
                    value={alcance}
                    onChange={setAlcance}
                    options={[
                        { label: "Todo el torneo", value: "torneo" },
                        { label: `Solo ${nombreCategoria}`, value: "categoria" },
                    ]}
                />
                <Tag color="green" style={{ fontSize: 14, padding: "4px 10px" }}>
                    Vocalía por equipo: <strong>{formatMoney(totalVocalia)}</strong>
                </Tag>
            </Space>

            {grupos.map((g) => (
                <Card key={g} size="small" title={GRUPOS_COBRO[g]}>
                    <Table
                        rowKey="charge_concept_id"
                        size="small"
                        pagination={false}
                        loading={cargando}
                        columns={columnas}
                        dataSource={filas.filter((f) => f.group === g)}
                        scroll={{ x: "max-content" }}
                    />
                </Card>
            ))}

            {puedeEditar && (
                <Button type="primary" icon={<Save size={16} />} loading={guardando} onClick={guardar}>
                    Guardar tarifas {alcance === "torneo" ? "del torneo" : `de ${nombreCategoria}`}
                </Button>
            )}
        </Space>
    );
}

export default TarifasTab;
