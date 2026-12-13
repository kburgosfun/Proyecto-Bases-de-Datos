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

      <div className="card" style={{ background: 'var(--warn-50)' }}>
        <h3>¿Cómo leer esta sección?</h3>
        <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '.86rem', lineHeight: 1.7 }}>
          <li><strong>Precio:</strong> lo que cobras por una unidad del producto.</li>
          <li><strong>Costo receta:</strong> lo que cuesta producir una unidad (suma de sus insumos).</li>
          <li><strong>Margen:</strong> ganancia por unidad = precio − costo receta.</li>
          <li><strong>Unidades:</strong> cuántas unidades se han vendido (histórico).</li>
          <li><strong>Ingreso por ventas:</strong> facturación acumulada del producto (suma de subtotales vendidos, sin IVA). No es ganancia, es cuánto dinero ha generado.</li>
          <li><strong>Ganancia estimada:</strong> margen × unidades vendidas (lo que realmente dejó ese producto).</li>
        </ul>
      </div>

      <div className="card">
        <h3>Precio, costo y margen por producto (por unidad)</h3>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={datos} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--gris-200)" />
            <XAxis dataKey="nombre" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip formatter={(v) => money(v)} />
            <Legend />
            <Bar dataKey="costo_receta" name="Costo receta" fill="#b45309" radius={[6,6,0,0]} />
            <Bar dataKey="margen" name="Margen (ganancia/unid.)" fill="#4d7c3a" radius={[6,6,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="card">
        <h3>Detalle de rentabilidad</h3>
        <table>
          <thead>
            <tr>
              <th>Producto</th>
              <th className="num">Precio</th>
              <th className="num">Costo receta</th>
              <th className="num">Margen/unid.</th>
              <th className="num">Unidades</th>
              <th className="num">Ingreso por ventas</th>
              <th className="num">Ganancia estimada</th>
            </tr>
          </thead>
          <tbody>
            {datos.map((p) => (
              <tr key={p.id_producto}>
                <td>{p.nombre}</td>
                <td className="num">{money(p.precio_venta)}</td>
                <td className="num">{money(p.costo_receta)}</td>
                <td className="num" style={{ color: 'var(--exito)', fontWeight: 600 }}>{money(p.margen)}</td>
                <td className="num">{p.unidades_vendidas}</td>
                <td className="num">{money(p.ingreso_ventas)}</td>
                <td className="dinero" style={{ color: 'var(--exito)' }}>{money(p.ganancia_estimada)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
