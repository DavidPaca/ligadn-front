import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { Menu, Bell, User, Settings, LogOut, ChevronDown } from "lucide-react";

function Navbar({ toggleSidebar }) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const navigate = useNavigate();

  //                      *******************************************************
  //**********************                      Obtencion Data                   *********************/
  //                      *******************************************************

  /////////// DATOS DEL USUARIO DE LA SESIÓN ///////////
  const { user, roles, logout } = useAuth();
  const rolesTexto = roles.length ? roles.map((r) => r.charAt(0) + r.slice(1).toLowerCase()).join(" · ") : "Usuario";

  /////////// MOSTRAR MENU EN PANTALLAS PEQUEÑAS ///////////
  const toggleDropdown = () => {
    setDropdownOpen(!dropdownOpen);
  };

  /////////// CERRAR SESIÓN ///////////
  const handleLogout = async () => {
    await logout();
    navigate('/Ingresar');
  };

  return (
    <header className="admin-navbar">
      {/* Botón para abrir Sidebar en móvil */}
      <button className="nav-menu-btn" onClick={toggleSidebar}>
        <Menu size={24} />
      </button>

      <div className="nav-user-info">
        {/* Notificaciones */}
        <button className="nav-icon-btn" style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}>
          <Bell size={20} />
        </button>

        {/* Contenedor del Usuario y Dropdown */}
        <div className="user-menu-container" onClick={toggleDropdown}>
          <div className="user-text">
            <span className="user-name">{user?.nombre || 'Usuario'}</span>
            <span className="user-role">{rolesTexto}</span>
          </div>

          <div className="user-avatar">
            <User size={20} />
          </div>

          <ChevronDown size={16} color="#64748b" style={{ transform: dropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: '0.3s' }} />

          {/* Menú Desplegable */}
          <div className={`user-dropdown ${dropdownOpen ? 'show' : ''}`}>
            <div className="dropdown-item">
              <User size={16} />
              <span>Mi Perfil</span>
            </div>
            <div className="dropdown-item">
              <Settings size={16} />
              <span>Configuración</span>
            </div>
            <div className="dropdown-divider"></div>
            <button className="dropdown-item logout" onClick={handleLogout}>
              <LogOut size={16} />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

export default Navbar;