import { useEffect, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts';
import { api } from '../api/client';

const money = (n) => '$' + Number(n || 0).toLocaleString('es-CO', { minimumFractionDigits: 0 });

export default function Rentabilidad() {
  const [datos, setDatos] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try { setDatos(await api.get('/reportes/rentabilidad')); } catch (e) { setError(e.message); }
    })();
  }, []);

  return (
    <div>
      {error && <p className="error" role="alert" style={{ marginBottom: '1rem' }}>{error}</p>}
      <div className="card">
        <h3>Margen por producto (precio − costo de receta)</h3>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={datos} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="nombre" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip formatter={(v) => money(v)} />
            <Legend />
            <Bar dataKey="precio_venta" name="Precio" fill="#94a3b8" radius={[6,6,0,0]} />
            <Bar dataKey="margen" name="Margen" fill="#16a34a" radius={[6,6,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="card">
        <h3>Detalle de rentabilidad</h3>
        <table>
          <thead><tr><th>Producto</th><th>Precio</th><th>Costo receta</th><th>Margen</th><th>Ingreso total</th></tr></thead>
          <tbody>
            {datos.map((p) => (
              <tr key={p.id_producto}>
                <td>{p.nombre}</td>
                <td>{money(p.precio_venta)}</td>
                <td>{money(p.costo_receta)}</td>
                <td><strong style={{ color: 'var(--exito)' }}>{money(p.margen)}</strong></td>
                <td>{money(p.ingreso_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}