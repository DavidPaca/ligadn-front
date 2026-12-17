import { ApiStorage } from "../services/ApiRest";

// El backend a veces ya arma la URL lista en `imagen_url`; `imagen` es solo la
// ruta relativa de storage. Misma lógica que ya usaba EquiposPage, movida acá
// para no duplicarla en cada pantalla nueva que muestre el logo de un equipo
// (Fixture, Equipos de la competencia, etc.)
//
// Algunos endpoints (p. ej. `championship-team`) anidan el equipo bajo su
// propia clave `equipo`, en vez de traer `imagen`/`imagen_url` sueltos en el
// objeto raíz. Se revisa primero el nivel plano y, si no hay nada ahí, el
// anidado — así un `local_team`/`visitor_team` sirve venga como venga.
export function getImagenEquipoSrc(equipo) {
    if (!equipo) return null;
    if (equipo.imagen_url) return equipo.imagen_url;
    if (equipo.imagen) {
        return /^https?:\/\//i.test(equipo.imagen)
            ? equipo.imagen
            : (ApiStorage ? `${ApiStorage}/${equipo.imagen}` : equipo.imagen);
    }
    if (equipo.equipo) return getImagenEquipoSrc(equipo.equipo);
    return null;
}
