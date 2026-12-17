import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { getImagenEquipoSrc } from "../../utils/imagenEquipo";

// Logo de un equipo, con el mismo ícono de respaldo que ya usa la lista de
// equipos cuando no hay imagen cargada. `equipo` puede ser el objeto completo
// o ya venir con `imagen` / `imagen_url` embebidos (como los trae `matches`).
function EscudoEquipo({ equipo, size = 20 }) {
    const [fallo, setFallo] = useState(false);
    const src = getImagenEquipoSrc(equipo);
    const estilo = { width: size, height: size, flex: 'none' };

    if (src && !fallo) {
        return (
            <img
                src={src}
                alt=""
                className="escudo-equipo"
                style={estilo}
                onError={() => setFallo(true)}
            />
        );
    }

    return (
        <span className="escudo-equipo escudo-equipo--vacio" style={estilo}>
            <ShieldCheck size={Math.round(size * 0.6)} />
        </span>
    );
}

export default EscudoEquipo;
