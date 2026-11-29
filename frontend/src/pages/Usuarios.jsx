import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Usuarios() {
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [error, setError] = useState('');
  const [nuevo, setNuevo] = useState({ nombre: '', usuario: '', password: '', id_rol: '' });

  async function cargar() {
    try { setUsuarios(await api.get('/usuarios')); setRoles(await api.get('/usuarios/roles')); }
    catch (e) { setError(e.message); }
  }
  useEffect(() => { cargar(); }, []);

  async function crear(e) {
    e.preventDefault(); setError('');
    try {
      await api.post('/usuarios', { ...nuevo, id_rol: Number(nuevo.id_rol) });
      setNuevo({ nombre: '', usuario: '', password: '', id_rol: '' });
      await cargar();
    } catch (e) { setError(e.message); }
  }

  return (
    <div>
      <h2>Usuarios</h2>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="card">
        <h3>Nuevo usuario</h3>
        <form className="row" onSubmit={crear}>
          <input aria-label="nombre" placeholder="Nombre" required value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
          <input aria-label="usuario" placeholder="Usuario" required value={nuevo.usuario} onChange={(e) => setNuevo({ ...nuevo, usuario: e.target.value })} />
          <input aria-label="password" placeholder="Contraseña" type="password" required value={nuevo.password} onChange={(e) => setNuevo({ ...nuevo, password: e.target.value })} />
          <select aria-label="rol" required value={nuevo.id_rol} onChange={(e) => setNuevo({ ...nuevo, id_rol: e.target.value })}>
            <option value="">Rol…</option>
            {roles.map((r) => <option key={r.id_rol} value={r.id_rol}>{r.nombre}</option>)}
          </select>
          <button type="submit">Crear</button>
        </form>
      </div>
      <div className="card">
        <table>
          <thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Activo</th></tr></thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id_usuario}><td>{u.nombre}</td><td>{u.usuario}</td><td>{u.rol}</td><td>{u.activo ? 'Sí' : 'No'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}