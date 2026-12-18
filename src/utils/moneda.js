// Formato único para montos: siempre dos decimales y el signo $
export const formatMoney = (valor) => {
    const n = Number(valor);
    return Number.isFinite(n) ? `$${n.toFixed(2)}` : "—";
};

// Textos de los grupos y periodicidades del catálogo de cobros
export const GRUPOS_COBRO = {
    VOCALIA: "Vocalía",
    INSCRIPCION: "Inscripción",
    GARANTIA: "Garantía",
    MULTA: "Multas de reunión",
    SANCION: "Sanciones",
};

export const PERIODICIDADES = {
    POR_PARTIDO: "Por partido",
    UNA_VEZ: "Una vez por campeonato",
    POR_EVENTO: "Cada vez que ocurre",
};
