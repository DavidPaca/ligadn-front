import { LayoutDashboard, Users, History, List, Trophy, UserCog, UserPlus, Settings, ShieldCheck } from "lucide-react";

/**
 * Menú del sidebar de la LIGA.
 *
 * - `match`: prefijo de URL que deja abierto y resaltado el menú padre.
 * - `permiso`: si se indica, el ítem solo aparece para quien lo tiene.
 *   Sin `permiso`, lo ven todos los usuarios con sesión (todos pueden ver todo).
 * - Un menú padre sin hijos visibles no se muestra.
 * El sidebar de la COMPETENCIA lo arma el backend (detalle.menu).
 */
export const menuLiga = [
    { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, to: "/admin/dashboard" },
    {
        key: "torneos", label: "Torneos", icon: Trophy, match: "/admin/torneos",
        children: [
            { label: "Torneos Activos", icon: List, to: "/admin/torneos/torneos-activos", activePrefix: "/admin/torneos" },
        ],
    },
    {
        key: "equipos", label: "Equipos", icon: Users, match: "/admin/equipos",
        children: [
            { label: "Lista Activa", icon: List, to: "/admin/equipos/lista" },
            { label: "Lista Histórica", icon: History, to: "/admin/equipos/historico" },
            { label: "Dirigentes", icon: UserCog, to: "/admin/equipos/dirigentes" },
        ],
    },
    {
        key: "jugadores", label: "Jugadores", icon: Users, match: "/admin/jugadores",
        children: [
            { label: "Nuevo Jugador", icon: UserPlus, to: "/admin/jugadores/nuevo-jugador", permiso: "jugadores.editar" },
            { label: "Listar Jugadores", icon: List, to: "/admin/jugadores/listar-jugadores" },
        ],
    },
    {
        key: "vocalias", label: "Vocalía", icon: UserCog, match: "/admin/vocalias",
        children: [
            { label: "Lista Activa", icon: List, to: "/admin/vocalias/lista" },
            { label: "Lista Histórica", icon: History, to: "/admin/vocalias/historico" },
        ],
    },
    {
        key: "categorias", label: "Categorías", icon: List, match: "/admin/categorias",
        children: [
            { label: "Lista Activa", icon: List, to: "/admin/categorias/categorias-activas" },
        ],
    },
    {
        key: "configuracion", label: "Configuración", icon: Settings, match: "/admin/configuracion",
        children: [
            { label: "Usuarios y roles", icon: ShieldCheck, to: "/admin/configuracion/usuarios", permiso: "usuarios.editar" },
        ],
    },
];

// Devuelve el menú con solo lo que el usuario puede ver
export const filtrarMenu = (items, can) =>
    items
        .filter((item) => !item.permiso || can(item.permiso))
        .map((item) => (item.children ? { ...item, children: filtrarMenu(item.children, can) } : item))
        .filter((item) => !item.children || item.children.length > 0);
