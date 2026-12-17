import { useMemo, useRef, useState } from "react";
import { Button, Input, Empty, Tag } from "antd";
import { Search, Users, X, AlertTriangle } from "lucide-react";
import Swal from "sweetalert2";

import { createChampionshipTeam } from "../../../services/ChampionshipTeamsService";
import EscudoEquipo from "../../../components/ui/EscudoEquipo";
import { useAuth } from "../../../context/AuthContext";

const ETIQUETA_GENERO = { M: 'Masculino', F: 'Femenino' };

// PANEL DE INSCRIPCIÓN
//
// El arrastre es un ACELERADOR, no el único camino: en el teléfono compite con
// el scroll y con teclado no existe. Las casillas y el botón son el camino
// garantizado; arrastrar hace lo mismo, más rápido, en escritorio.
//
// Nada se guarda solo: arrastrar o marcar PREPARA la selección, el botón
// confirma. Si el guardado falla, el equipo vuelve a la columna izquierda.
//
// El backend no valida cupo ni duplicados en `championship-team-create`
// (solo comprueba que los IDs existan), así que esas dos reglas se hacen aquí
// o se crean inscripciones por encima del máximo sin que nadie avise.
function PanelInscripcion({ detalle, disponibles, inscritosCount, onInscritos }) {
    const { can } = useAuth();
    const puedeEditar = can('torneos.editar');

    const [seleccionados, setSeleccionados] = useState([]);
    // Copia siempre sincrónica de `seleccionados`. `agregar`/`quitar` leen de
    // acá en vez del estado: dos clics muy seguidos (doble clic, un evento
    // duplicado) llegan antes de que React confirme la actualización anterior,
    // y el estado todavía tendría el valor viejo — lo que dejaría inscribir
    // el mismo equipo dos veces, ya que el backend tampoco lo valida.
    const seleccionadosRef = useRef([]);
    const [busqueda, setBusqueda] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [zonaActiva, setZonaActiva] = useState(false);
    const [rechazo, setRechazo] = useState('');

    const cupo = detalle.max_teams ?? 0;
    const cuposLibres = Math.max(cupo - inscritosCount, 0);
    const generoLabel = ETIQUETA_GENERO[detalle.category_gender ?? detalle.gender];

    const listaFiltrada = useMemo(() => {
        const texto = busqueda.trim().toLowerCase();
        const sinSeleccionar = disponibles.filter(e => !seleccionados.includes(e.equipo_id));
        if (!texto) return sinSeleccionar;
        return sinSeleccionar.filter(e =>
            `${e.nombre_completo || ''} ${e.nombre_corto || ''} ${e.abrebiatura || ''}`
                .toLowerCase()
                .includes(texto)
        );
    }, [disponibles, seleccionados, busqueda]);

    const equiposSeleccionados = useMemo(
        () => seleccionados
            .map(id => disponibles.find(e => e.equipo_id === id))
            .filter(Boolean),
        [seleccionados, disponibles]
    );

    /////////// SELECCIONAR / QUITAR DE LA SELECCIÓN ///////////
    const agregar = (equipoId) => {
        setRechazo('');
        const actual = seleccionadosRef.current;
        if (actual.includes(equipoId)) return;

        // El drop que pasa del cupo se rechaza visiblemente, no en silencio
        if (actual.length >= cuposLibres) {
            setRechazo(cuposLibres === 0
                ? `El cupo está completo: el máximo es ${cupo} equipos.`
                : `Ya elegiste ${cuposLibres === 1 ? 'el único cupo libre' : `los ${cuposLibres} cupos libres`}. Quitá alguno para cambiarlo.`);
            return;
        }
        seleccionadosRef.current = [...actual, equipoId];
        setSeleccionados(seleccionadosRef.current);
    };

    const quitar = (equipoId) => {
        setRechazo('');
        seleccionadosRef.current = seleccionadosRef.current.filter(id => id !== equipoId);
        setSeleccionados(seleccionadosRef.current);
    };

    /////////// ARRASTRE (HTML5, solo escritorio) ///////////
    const alEmpezarArrastre = (event, equipoId) => {
        event.dataTransfer.setData('text/plain', String(equipoId));
        event.dataTransfer.effectAllowed = 'move';
    };

    const alSoltar = (event) => {
        event.preventDefault();
        setZonaActiva(false);
        const equipoId = Number(event.dataTransfer.getData('text/plain'));
        if (Number.isFinite(equipoId)) agregar(equipoId);
    };

    /////////// INSCRIBIR ///////////
    // El backend no tiene endpoint para inscribir varios de una vez: son N
    // llamadas sueltas. Por eso no hay "todo o nada" posible y hay que
    // informar qué entró y qué no, en vez de asumir éxito total.
    const inscribir = async () => {
        if (seleccionados.length === 0) return;

        try {
            setIsSaving(true);
            const exitosos = [];
            const fallidos = [];

            for (const equipoId of seleccionados) {
                const equipo = disponibles.find(e => e.equipo_id === equipoId);
                try {
                    await createChampionshipTeam({
                        championship_category_id: Number(detalle.championship_category_id),
                        equipo_id: equipoId,
                        status: 'A'
                    });
                    exitosos.push(equipoId);
                } catch (error) {
                    fallidos.push({
                        nombre: equipo?.nombre_completo || `Equipo ${equipoId}`,
                        motivo: error?.response?.data?.error || 'No se pudo inscribir'
                    });
                }
            }

            // Los que fallaron vuelven a la columna izquierda: si se limpiara
            // todo, el arrastre estaría mintiendo sobre lo que se guardó
            seleccionadosRef.current = fallidos.length
                ? seleccionados.filter(id => !exitosos.includes(id))
                : [];
            setSeleccionados(seleccionadosRef.current);

            if (fallidos.length === 0) {
                Swal.fire({
                    icon: 'success',
                    title: '¡Listo!',
                    text: `${exitosos.length} ${exitosos.length === 1 ? 'equipo inscrito' : 'equipos inscritos'} con éxito`,
                    confirmButtonColor: '#10b981'
                });
            } else {
                Swal.fire({
                    icon: exitosos.length ? 'warning' : 'error',
                    title: exitosos.length ? 'Se inscribieron algunos equipos' : 'No se pudo inscribir',
                    html: `
                        ${exitosos.length ? `<p style="margin:4px 0">Inscritos: ${exitosos.length}</p>` : ''}
                        <p style="margin:8px 0 4px">No se pudieron inscribir:</p>
                        ${fallidos.map(f => `<p style="margin:2px 0">${f.nombre} — ${f.motivo}</p>`).join('')}
                    `,
                    confirmButtonColor: '#10b981'
                });
            }

            if (exitosos.length) await onInscritos?.();
        } finally {
            setIsSaving(false);
        }
    };

    const sinCupo = cuposLibres === 0;
    // La selección pendiente ya llenó lo que queda: la lista se apaga en vez de
    // dejar que el usuario siga tocando y reciba un rechazo cada vez
    const seleccionLlena = seleccionados.length >= cuposLibres;

    return (
        <div className="inscripcion">
            <div className="inscripcion__aviso">
                <span>
                    {generoLabel
                        ? <>Se inscribirán como <strong>{generoLabel}</strong></>
                        : <>Equipos activos de la liga</>}
                </span>
                <Tag color={sinCupo ? 'orange' : 'green'}>
                    {inscritosCount} de {cupo} · {cuposLibres} libres
                </Tag>
            </div>

            <div className="inscripcion__columnas">
                {/* Columna izquierda: equipos disponibles */}
                <section className="inscripcion__col">
                    <header className="inscripcion__col-head">
                        <span>Equipos de la liga</span>
                        <span>{listaFiltrada.length}</span>
                    </header>

                    <Input
                        allowClear
                        placeholder="Buscar equipo…"
                        prefix={<Search size={15} color="#94a3b8" />}
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        style={{ marginBottom: 10 }}
                    />

                    <div className="inscripcion__lista">
                        {listaFiltrada.length === 0 ? (
                            <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description={busqueda
                                    ? 'Ningún equipo coincide'
                                    : 'No hay equipos disponibles para inscribir'}
                            />
                        ) : listaFiltrada.map(equipo => (
                            <button
                                key={equipo.equipo_id}
                                type="button"
                                className="inscripcion__chip"
                                draggable={!seleccionLlena}
                                onDragStart={(e) => alEmpezarArrastre(e, equipo.equipo_id)}
                                onClick={() => agregar(equipo.equipo_id)}
                                disabled={seleccionLlena}
                            >
                                <EscudoEquipo equipo={equipo} size={26} />
                                <span className="inscripcion__chip-nombre">
                                    {equipo.nombre_completo || equipo.nombre_corto}
                                </span>
                                <span className="inscripcion__chip-accion">Agregar</span>
                            </button>
                        ))}
                    </div>
                </section>

                {/* Columna derecha: zona de destino */}
                <section
                    className={`inscripcion__col inscripcion__col--destino ${zonaActiva ? 'is-activa' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setZonaActiva(true); }}
                    onDragLeave={() => setZonaActiva(false)}
                    onDrop={alSoltar}
                >
                    <header className="inscripcion__col-head">
                        <span>Por inscribir</span>
                        <span>{seleccionados.length} / {cuposLibres}</span>
                    </header>

                    <div className="inscripcion__lista">
                        {equiposSeleccionados.length === 0 ? (
                            <div className="inscripcion__hint">
                                <Users size={22} />
                                <p>Arrastrá los equipos hasta acá</p>
                                <span>o tocá «Agregar» en la lista</span>
                            </div>
                        ) : equiposSeleccionados.map(equipo => (
                            <div key={equipo.equipo_id} className="inscripcion__chip is-elegido">
                                <EscudoEquipo equipo={equipo} size={26} />
                                <span className="inscripcion__chip-nombre">
                                    {equipo.nombre_completo || equipo.nombre_corto}
                                </span>
                                <button
                                    type="button"
                                    className="inscripcion__quitar"
                                    onClick={() => quitar(equipo.equipo_id)}
                                    aria-label={`Quitar ${equipo.nombre_completo}`}
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                </section>
            </div>

            {rechazo && (
                <p className="inscripcion__rechazo">
                    <AlertTriangle size={14} /> {rechazo}
                </p>
            )}

            <div className="inscripcion__pie">
                <span className="inscripcion__resumen">
                    {seleccionados.length === 0
                        ? 'Ningún equipo seleccionado'
                        : `${seleccionados.length} seleccionado${seleccionados.length === 1 ? '' : 's'} · quedarán ${cuposLibres - seleccionados.length} cupos libres`}
                </span>
                <Button
                    type="primary"
                    loading={isSaving}
                    disabled={seleccionados.length === 0 || !puedeEditar}
                    onClick={inscribir}
                >
                    {seleccionados.length > 1
                        ? `Inscribir ${seleccionados.length} equipos`
                        : 'Inscribir equipos'}
                </Button>
            </div>
        </div>
    );
}

export default PanelInscripcion;
