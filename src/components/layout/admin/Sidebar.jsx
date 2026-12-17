import { useEffect, useMemo, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { menuLiga, filtrarMenu } from "../../../config/menu";

// Sidebar del scope LIGA. Los ítems salen de config/menu.js, filtrados por los
// permisos del usuario: cada rol ve solo los menús que le corresponden.
function Sidebar({ isOpen, toggleSidebar }) {
  const location = useLocation();
  const { can } = useAuth();

  const items = useMemo(() => filtrarMenu(menuLiga, can), [can]);

  const abiertosPorRuta = () =>
    Object.fromEntries(items.filter((i) => i.match).map((i) => [i.key, location.pathname.startsWith(i.match)]));

  // Al cargar, el submenú de la URL actual aparece abierto
  const [abiertos, setAbiertos] = useState(abiertosPorRuta);

  useEffect(() => {
    // Al salir de una sección se cierra su submenú
    const timer = setTimeout(() => {
      setAbiertos((prev) => {
        const next = { ...prev };
        items.forEach((i) => {
          if (i.match && !location.pathname.startsWith(i.match)) next[i.key] = false;
          if (i.match && location.pathname.startsWith(i.match)) next[i.key] = true;
        });
        return next;
      });
    }, 0);

    // En móviles, cerrar el sidebar al navegar
    if (isOpen && window.innerWidth <= 1024) {
      toggleSidebar();
    }

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const toggle = (key) => setAbiertos((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <>
      {isOpen && <div className="sidebar-overlay" onClick={toggleSidebar}></div>}

      <aside className={`admin-sidebar ${isOpen ? "open" : ""}`}>
        <div className="sidebar-header">
          <span>Liga Admin</span>
        </div>

        <nav className="sidebar-nav">
          <p className="nav-section-title">Menú</p>

          {items.map((item) => {
            const Icono = item.icon;

            if (!item.children) {
              return (
                <NavLink
                  key={item.key}
                  to={item.to}
                  className={({ isActive }) => (isActive ? "sidebar-link active" : "sidebar-link")}
                >
                  <Icono size={20} />
                  <span>{item.label}</span>
                </NavLink>
              );
            }

            const abierto = Boolean(abiertos[item.key]);
            const padreActivo = location.pathname.startsWith(item.match) || abierto;

            return (
              <div className="sidebar-dropdown" key={item.key}>
                <button
                  type="button"
                  className={`sidebar-link ${padreActivo ? "active" : ""}`}
                  onClick={() => toggle(item.key)}
                  aria-expanded={abierto}
                  style={{ border: "none", outline: "none", boxShadow: "none" }}
                >
                  <div className="link-content">
                    <Icono size={20} />
                    <span>{item.label}</span>
                  </div>
                  {abierto ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </button>

                <div className={`submenu-container ${abierto ? "expanded" : ""}`}>
                  {item.children.map((hijo) => {
                    const IconoHijo = hijo.icon;
                    return (
                      <NavLink
                        key={hijo.to}
                        to={hijo.to}
                        className={({ isActive }) =>
                          isActive || (hijo.activePrefix && location.pathname.startsWith(hijo.activePrefix))
                            ? "sidebar-sublink active"
                            : "sidebar-sublink"}
                      >
                        <IconoHijo size={16} />
                        <span>{hijo.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}

export default Sidebar;
