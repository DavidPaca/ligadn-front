import { useEffect, useState } from "react";
import { Alert, Button, Card, InputNumber, Segmented, Space, Switch, Tag, Typography, message } from "antd";
import { Save, RotateCcw } from "lucide-react";
import { getRules, saveRules } from "../../../services/TarifasService";
import { manejarErrorApi } from "../../../utils/apiErrors";
import { useAuth } from "../../../context/AuthContext";

const { Text } = Typography;

const ORIGEN = {
    DEFECTO: { color: "default", texto: "Por defecto" },
    TORNEO: { color: "blue", texto: "Del torneo" },
    CATEGORIA: { color: "purple", texto: "De la categoría" },
};

const GRUPOS = ["Puntos", "Suspensiones", "Cobros", "Premios"];

/**
 * Reglas de la competencia: puntos, suspensiones y valla menos vencida.
 * La tabla de posiciones y (en la Fase 4) las suspensiones se calculan con estos valores.
 */
function ReglasTab({ championshipId, unitId, nombreCategoria }) {
    const { can } = useAuth();
    const puedeEditar = can("torneos.editar");

    const [alcance, setAlcance] = useState("torneo");
    const [reglas, setReglas] = useState([]);
    const [valores, setValores] = useState({});
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);

    const cargar = async () => {
        setCargando(true);
        try {
            const res = await getRules(championshipId, alcance === "categoria" ? unitId : undefined);
            const data = res.data || [];
            setReglas(data);
            setValores(Object.fromEntries(data.map((r) => [r.key, r.value])));
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudieron cargar las reglas" });
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => { cargar(); }, [championshipId, unitId, alcance]);

    const enviar = async (cambios, mensajeOk) => {
        setGuardando(true);
        try {
            await saveRules(championshipId, {
                championship_category_id: alcance === "categoria" ? unitId : null,
                rules: cambios,
            });
            message.success(mensajeOk);
            cargar();
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudieron guardar las reglas" });
        } finally {
            setGuardando(false);
        }
    };

    // Solo se envían las reglas que cambiaron
    const guardar = () => {
        const cambios = Object.fromEntries(
            reglas.filter((r) => valores[r.key] !== r.value).map((r) => [r.key, valores[r.key]])
        );
        if (Object.keys(cambios).length === 0) {
            message.info("No hay cambios para guardar");
            return;
        }
        enviar(cambios, "Reglas guardadas");
    };

    // El valor propio de este nivel desaparece y se vuelve a heredar
    const restablecer = (regla) => enviar({ [regla.key]: null }, `"${regla.label}" volvió a heredar su valor`);

    const nivel = alcance === "torneo" ? "TORNEO" : "CATEGORIA";

    return (
        <Space direction="vertical" size={16} style={{ width: "100%", maxWidth: 900 }}>
            <Alert
                type="info"
                showIcon
                title="Las reglas del torneo valen para todas sus categorías, salvo que una categoría tenga las suyas."
            />

            <Segmented
                value={alcance}
                onChange={setAlcance}
                options={[
                    { label: "Todo el torneo", value: "torneo" },
                    { label: `Solo ${nombreCategoria}`, value: "categoria" },
                ]}
            />

            {GRUPOS.filter((g) => reglas.some((r) => r.group === g)).map((g) => (
                <Card key={g} size="small" title={g} loading={cargando}>
                    <Space direction="vertical" size={14} style={{ width: "100%" }}>
                        {reglas.filter((r) => r.group === g).map((r) => (
                            <div key={r.key} style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                                <div style={{ flex: "1 1 320px", minWidth: 0 }}>
                                    <Text>{r.label}</Text>
                                    <div>
                                        <Tag color={ORIGEN[r.origen]?.color} style={{ marginTop: 4, marginRight: 8 }}>{ORIGEN[r.origen]?.texto}</Tag>
                                        {r.origen !== "DEFECTO" && (
                                            <Text type="secondary" style={{ fontSize: 12 }}>
                                                Por defecto: {r.type === "bool" ? (r.default ? "Sí" : "No") : r.default}
                                            </Text>
                                        )}
                                    </div>
                                </div>
                                {r.type === "bool" ? (
                                    <Switch
                                        checked={Boolean(valores[r.key])}
                                        disabled={!puedeEditar}
                                        checkedChildren="Sí"
                                        unCheckedChildren="No"
                                        onChange={(v) => setValores((s) => ({ ...s, [r.key]: v }))}
                                    />
                                ) : (
                                    <InputNumber
                                        min={r.min ?? 0}
                                        max={r.max ?? 999}
                                        disabled={!puedeEditar}
                                        value={valores[r.key]}
                                        onChange={(v) => setValores((s) => ({ ...s, [r.key]: v }))}
                                        addonAfter={r.key === "valla_minimo_porcentaje" ? "%" : undefined}
                                        style={{ width: 120 }}
                                    />
                                )}
                                {puedeEditar && r.origen === nivel && (
                                    <Button
                                        type="text"
                                        size="small"
                                        icon={<RotateCcw size={14} />}
                                        title="Volver a heredar"
                                        onClick={() => restablecer(r)}
                                    >
                                        Heredar
                                    </Button>
                                )}
                            </div>
                        ))}
                    </Space>
                </Card>
            ))}

            {puedeEditar && (
                <Button type="primary" icon={<Save size={16} />} loading={guardando} onClick={guardar}>
                    Guardar reglas {alcance === "torneo" ? "del torneo" : `de ${nombreCategoria}`}
                </Button>
            )}
        </Space>
    );
}

export default ReglasTab;
