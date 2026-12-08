import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth, ROLES } from '../context/AuthContext';
import Logo from './Logo';
import {
  IconDashboard, IconInventario, IconProductos, IconPos,
  IconReportes, IconUsuarios, IconLogout,
} from './icons';

const MENU = [
  { to: '/dashboard', label: 'Panel', Icon: IconDashboard, roles: [ROLES.ADMIN, ROLES.GERENTE, ROLES.CAJERO] },
  { to: '/inventario', label: 'Inventario', Icon: IconInventario, roles: [ROLES.ADMIN, ROLES.GERENTE] },
  { to: '/productos', label: 'Productos y Recetas', Icon: IconProductos, roles: [ROLES.ADMIN, ROLES.GERENTE] },
  { to: '/menu', label: 'Menú', Icon: IconProductos, roles: [ROLES.ADMIN, ROLES.GERENTE, ROLES.CAJERO] },
  { to: '/pos', label: 'Punto de Venta', Icon: IconPos, roles: [ROLES.ADMIN, ROLES.CAJERO] },
  { to: '/reportes', label: 'Reportes', Icon: IconReportes, roles: [ROLES.ADMIN, ROLES.GERENTE, ROLES.CAJERO] },
  { to: '/rentabilidad', label: 'Rentabilidad', Icon: IconReportes, roles: [ROLES.ADMIN, ROLES.GERENTE] },
  { to: '/usuarios', label: 'Usuarios', Icon: IconUsuarios, roles: [ROLES.ADMIN] },
];

const TITULOS = {
  '/dashboard': 'Panel de control',
  '/inventario': 'Gestión de inventario',
  '/productos': 'Productos y recetas',
  '/pos': 'Punto de venta',
  '/menu': 'Menú del restaurante',
  '/reportes': 'Reportes y análisis',
  '/rentabilidad': 'Rentabilidad por producto',
  '/usuarios': 'Administración de usuarios',
};

export default function Layout({ children }) {
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const visibles = MENU.filter((m) => m.roles.includes(usuario?.rol));
  const inicial = (usuario?.nombre || '?').charAt(0).toUpperCase();
  const titulo = TITULOS[location.pathname] || 'GastroStock';
  const hoy = new Date().toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <Logo size={38} />
          <div>
            <div className="brand-name">GastroStock</div>
            <div className="brand-sub">Inventario · POS</div>
          </div>
        </div>

        <div className="user-chip">
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <span className="avatar">{inicial}</span>
            <div>
              <div className="nombre">{usuario?.nombre}</div>
              <div className="rol">{(usuario?.rol || '').replace(/_/g, ' ')}</div>
            </div>
          </div>
        </div>

        <nav className="nav">
          {visibles.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to}><Icon /> {label}</NavLink>
          ))}
        </nav>

        <button className="btn-logout" onClick={() => { logout(); navigate('/login'); }}>
          <IconLogout width={16} height={16} /> Cerrar sesión
        </button>
      </aside>

      <div className="content">
        <header className="topbar">
          <h2>{titulo}</h2>
          <span className="fecha">{hoy}</span>
        </header>
        <div className="page">{children}</div>
      </div>
    </div>
  );
}