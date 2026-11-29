import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/Logo';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError(''); setCargando(true);
    try {
      await login(usuario, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión');
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="brand">
          <Logo size={44} />
          <div>
            <div className="brand-name">GastroStock</div>
            <div className="brand-sub">Inventario · POS</div>
          </div>
        </div>
        <form onSubmit={onSubmit}>
          <label htmlFor="u">Usuario</label>
          <input id="u" aria-label="usuario" value={usuario} onChange={(e) => setUsuario(e.target.value)} autoFocus />
          <label htmlFor="p">Contraseña</label>
          <input id="p" aria-label="contraseña" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <p className="error" role="alert" style={{ marginTop: '1rem' }}>{error}</p>}
          <button type="submit" disabled={cargando}>{cargando ? 'Entrando…' : 'Iniciar sesión'}</button>
        </form>
        <div className="login-demo">
          <strong>Usuarios de demostración</strong><br />
          admin / admin123 · gerente / gerente123 · cajero / cajero123
        </div>
      </div>
    </div>
  );
}