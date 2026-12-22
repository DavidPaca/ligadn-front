import { useState } from "react";
import Swal from "sweetalert2";
import dayjs from "dayjs";

import VisorPdf from "../../../components/vocalia/VisorPdf";
import { generateSheet, generateSheets, getSheetPdf, getSheetsPdf } from "../../../services/MatchSheetService";
import { manejarErrorApi } from "../../../utils/apiErrors";

const nombreCorto = (equipo) => equipo?.nombre_corto || equipo?.nombre_completo || "";

// Lista de partidos omitidos, legible, para el aviso
const textoOmitidos = (omitidos, partidos) => omitidos.map(o => {
    const p = partidos.find(x => Number(x.match_id) === Number(o.match_id));
    const cruce = p ? `${nombreCorto(p.local_team)} vs ${nombreCorto(p.visitor_team)}` : `Partido ${o.match_id}`;
    return `${cruce}: ${o.motivo}`;
});

/**
 * Generar e imprimir hojas de vocalía desde el Fixture.
 *  - quien puede editar el fixture: genera lo que falte y luego abre el PDF
 *  - el resto: solo abre el PDF de las hojas que ya existen
 * Devuelve las acciones y el visor (un <VisorPdf/> para poner en la pantalla).
 */
const useHojasVocalia = ({ puedeGenerar, onCambios }) => {
    const [visor, setVisor] = useState({ open: false, blob: null, titulo: "", archivo: "", aviso: null });
    const [cargando, setCargando] = useState(null); // clave de lo que se está generando

    const mostrar = (blob, titulo, archivo, aviso = null) => setVisor({ open: true, blob, titulo, archivo, aviso });

    /** Hoja de un partido. regenerar: rehacerla (mismo número). */
    const verHojaPartido = async (partido, { regenerar = false } = {}) => {
        if (regenerar) {
            const r = await Swal.fire({
                title: `¿Regenerar la hoja N.º ${partido.sheet?.numero}?`,
                html: `<p style="margin:6px 0">Se vuelve a tomar la lista de jugadores vigente y se recalcula el cobro.
                       El número de hoja no cambia.</p>
                       <p style="margin:6px 0;color:#64748b;font-size:14px">Úselo si se inscribió o dio de baja un jugador
                       después de generar la hoja. Si ya imprimió la anterior, descártela.</p>`,
                icon: "question",
                showCancelButton: true,
                confirmButtonText: "Sí, regenerar",
                cancelButtonText: "Cancelar"
            });
            if (!r.isConfirmed) return;
        }

        const clave = `p-${partido.match_id}`;
        try {
            setCargando(clave);
            let cambio = false;
            if (puedeGenerar && (!partido.sheet || regenerar)) {
                await generateSheet(partido.match_id, { regenerar });
                cambio = true;
            }
            const blob = await getSheetPdf(partido.match_id);
            const numero = partido.sheet?.numero;
            mostrar(
                blob,
                `Hoja de vocalía · ${nombreCorto(partido.local_team)} vs ${nombreCorto(partido.visitor_team)}`,
                `hoja-vocalia-${numero || partido.match_id}.pdf`
            );
            if (cambio) onCambios?.();
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudo obtener la hoja de vocalía" });
        } finally {
            setCargando(null);
        }
    };

    /**
     * Varias hojas en un PDF.
     * filtros: { championship_category_id, round_number, stage } o { match_date }
     * partidos: los de la pantalla, solo para nombrar los omitidos.
     */
    const imprimirVarias = async (filtros, { titulo, archivo, partidos = [] }) => {
        const clave = JSON.stringify(filtros);
        try {
            setCargando(clave);
            let aviso = null;
            if (puedeGenerar) {
                const r = await generateSheets(filtros);
                if (r.omitidos?.length) {
                    aviso = (
                        <>
                            <div>No se incluyeron {r.omitidos.length} partido(s):</div>
                            <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                                {textoOmitidos(r.omitidos, partidos).map(t => <li key={t}>{t}</li>)}
                            </ul>
                        </>
                    );
                }
                onCambios?.();
            }
            const blob = await getSheetsPdf(filtros);
            mostrar(blob, titulo, archivo, aviso);
        } catch (error) {
            manejarErrorApi(error, { titulo: "No se pudieron obtener las hojas de vocalía" });
        } finally {
            setCargando(null);
        }
    };

    const imprimirFecha = (unitId, fecha, stage = "RE") => imprimirVarias(
        { championship_category_id: unitId, round_number: fecha.round_number, stage },
        {
            titulo: `Hojas de vocalía · Fecha ${fecha.round_number}`,
            archivo: `hojas-vocalia-fecha-${fecha.round_number}.pdf`,
            partidos: fecha.partidos
        }
    );

    const imprimirDia = (dia, partidos = []) => imprimirVarias(
        { match_date: dia },
        {
            titulo: `Hojas de vocalía · ${dayjs(dia).format("dddd D [de] MMMM")} · todas las categorías`,
            archivo: `hojas-vocalia-${dia}.pdf`,
            partidos
        }
    );

    const visorPdf = (
        <VisorPdf
            open={visor.open}
            blob={visor.blob}
            titulo={visor.titulo}
            nombreArchivo={visor.archivo}
            aviso={visor.aviso}
            onClose={() => setVisor(v => ({ ...v, open: false, blob: null }))}
        />
    );

    const generando = (clave) => cargando === clave;

    return { verHojaPartido, imprimirFecha, imprimirDia, visorPdf, generando, cargando };
};

export default useHojasVocalia;
