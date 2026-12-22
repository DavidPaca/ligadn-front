import { useState } from "react";
import { Button, Popover, Select, Space, Typography } from "antd";
import { Megaphone } from "lucide-react";

import { setVocalTeam } from "../../../services/MatchSheetService";
import { manejarErrorApi } from "../../../utils/apiErrors";

const { Text } = Typography;

// Equipo que hace la vocalía del partido. Puede ser cualquier equipo de la liga,
// menos los dos que juegan. Sale impreso en la hoja de vocalía.
const EquipoVocal = ({ partido, equiposLiga, puedeEditar, onCambio }) => {
    const [abierto, setAbierto] = useState(false);
    const [guardando, setGuardando] = useState(false);

    const actual = partido.vocal_team;
    const nombre = actual?.nombre_corto || actual?.nombre_completo;

    if (!puedeEditar) {
        return nombre ? (
            <span title="Equipo vocal"><Megaphone size={14} /> {nombre}</span>
        ) : null;
    }

    const jueganIds = [Number(partido.local_team?.equipo_id), Number(partido.visitor_team?.equipo_id)];
    const opciones = equiposLiga
        .filter(e => !jueganIds.includes(Number(e.equipo_id)))
        .map(e => ({ value: Number(e.equipo_id), label: e.nombre_completo }));

    const guardar = async (valor) => {
        try {
            setGuardando(true);
            await setVocalTeam(partido.match_id, valor ?? null);
            setAbierto(false);
            onCambio?.();
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo asignar el equipo vocal" });
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Popover
            open={abierto}
            onOpenChange={setAbierto}
            trigger="click"
            title="Equipo vocal"
            content={
                <Space orientation="vertical" style={{ width: 260 }}>
                    <Select
                        autoFocus
                        showSearch
                        allowClear
                        optionFilterProp="label"
                        placeholder="Elija el equipo vocal"
                        style={{ width: "100%" }}
                        value={actual ? Number(actual.equipo_id) : undefined}
                        options={opciones}
                        loading={guardando}
                        disabled={guardando}
                        onChange={guardar}
                    />
                    <Text type="secondary" style={{ fontSize: 12 }}>
                        Si la hoja ya está impresa, vuelva a imprimirla para que salga el cambio.
                    </Text>
                </Space>
            }
        >
            <Button
                type="link"
                size="small"
                style={{ padding: 0, height: "auto", fontSize: "inherit", color: nombre ? undefined : "#b45309" }}
                icon={<Megaphone size={14} />}
            >
                {nombre ? `Vocal: ${nombre}` : "Asignar vocal"}
            </Button>
        </Popover>
    );
};

export default EquipoVocal;
