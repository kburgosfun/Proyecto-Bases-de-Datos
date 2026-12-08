import { Routes, Route, Navigate } from 'react-router-dom';
import { ROLES } from './context/AuthContext';
import Layout from './components/Layout';
import RutaProtegida from './components/RutaProtegida';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Inventario from './pages/Inventario';
import Productos from './pages/Productos';
import Pos from './pages/Pos';
import Reportes from './pages/Reportes';
import Usuarios from './pages/Usuarios';
import Menu from './pages/Menu';
import Rentabilidad from './pages/Rentabilidad';

const { ADMIN, GERENTE, CAJERO } = ROLES;

function Privada({ roles, children }) {
  return (
    <RutaProtegida roles={roles}>
      <Layout>{children}</Layout>
    </RutaProtegida>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<Privada roles={[ADMIN, GERENTE, CAJERO]}><Dashboard /></Privada>} />
      <Route path="/inventario" element={<Privada roles={[ADMIN, GERENTE]}><Inventario /></Privada>} />
      <Route path="/productos" element={<Privada roles={[ADMIN, GERENTE]}><Productos /></Privada>} />
      <Route path="/pos" element={<Privada roles={[ADMIN, CAJERO]}><Pos /></Privada>} />
      <Route path="/menu" element={<Privada roles={[ADMIN, GERENTE, CAJERO]}><Menu /></Privada>} />
      <Route path="/reportes" element={<Privada roles={[ADMIN, GERENTE, CAJERO]}><Reportes /></Privada>} />
      <Route path="/rentabilidad" element={<Privada roles={[ADMIN, GERENTE]}><Rentabilidad /></Privada>} />
      <Route path="/usuarios" element={<Privada roles={[ADMIN]}><Usuarios /></Privada>} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}