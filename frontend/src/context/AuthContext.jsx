import { createContext, useContext, useState, useCallback } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

function readStoredUser() {
  try { return JSON.parse(localStorage.getItem('usuario')); } catch { return null; }
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(readStoredUser);

  const login = useCallback(async (usuarioNombre, password) => {
    const data = await api.post('/auth/login', { usuario: usuarioNombre, password });
    localStorage.setItem('token', data.token);
    localStorage.setItem('usuario', JSON.stringify(data.usuario));
    setUsuario(data.usuario);
    return data.usuario;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    setUsuario(null);
  }, []);

  return (
    <AuthContext.Provider value={{ usuario, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}

// Nombres de rol (deben coincidir con el backend).
export const ROLES = {
  ADMIN: 'Administrador',
  GERENTE: 'Gerente_De_Inventario',
  CAJERO: 'Cajero_Mesero',
};