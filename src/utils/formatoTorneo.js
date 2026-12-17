// El catálogo de fases (`GET /tournament-phase`) no trae ningún campo
// booleano tipo "tiene eliminatoria": solo un texto libre en `details`
// ("Todos contra todos", "Todos contra todos + Eliminatoria", "Eliminatoria").
// Mientras el backend no agregue un campo estructurado, esta es la única
// forma de saberlo del lado del cliente — por texto, sin distinguir mayúsculas.
export function incluyeEliminatoria(textoFase) {
    return /eliminatoria/i.test(textoFase || '');
}

// `qualifiers_count` ("cuántos clasifican") solo aplica al formato COMBINADO
// "Todos contra todos + Eliminatoria": en "Eliminatoria" sola pasan todos los
// inscritos directo al cuadro, no hay nadie que "clasifique" de una fase
// regular que no existe. Backend, CONTRATO-BACK-LIGUILLA.md §2.1.
export function requiereClasificados(textoFase) {
    const t = textoFase || '';
    return /eliminatoria/i.test(t) && /todos contra todos/i.test(t);
}
