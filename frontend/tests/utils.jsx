import { AuthProvider } from '../src/context/AuthContext';

// Provider real pero sembrando el usuario en localStorage antes de montar.
export function AuthContextTest({ usuario, children }) {
  if (usuario) {
    localStorage.setItem('usuario', JSON.stringify(usuario));
    localStorage.setItem('token', 'test-token');
  } else {
    localStorage.clear();
  }
  return <AuthProvider>{children}</AuthProvider>;
}