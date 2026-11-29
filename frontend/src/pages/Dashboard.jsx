import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { IconDinero, IconCaja, IconInventario, IconAlerta, IconProductos } from '../components/icons';

const money = (n) => '$' + Number(n || 0).toLocaleString('es-CO', { minimumFractionDigits: 0 });

function Metric({ icono, clase, valor, etiqueta }) {
  return (
    <div className="metric">
      <span className={`icono ${clase}`}>{icono}</span>
      <div>
        <div className="valor">{valor}</div>
        <div className="etiqueta">{etiqueta}</div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try { setData(await api.get('/reportes/resumen')); }
      catch (e) { setError(e.message); }
    })();
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Cargando panel…</p>;

  return (
    <div>
      <div className="grid-metricas">
        <Metric icono={<IconDinero />} clase="ic-verde" valor={money(data.ventas_hoy.total)} etiqueta="Ventas de hoy" />
        <Metric icono={<IconCaja />} clase="ic-azul" valor={data.ventas_hoy.cantidad} etiqueta="Transacciones hoy" />
        <Metric icono={<IconInventario />} clase="ic-azul" valor={data.insumos_total} etiqueta="Insumos activos" />
        <Metric icono={<IconAlerta />} clase="ic-rojo" valor={data.insumos_bajos} etiqueta="Insumos por reponer" />
        <Metric icono={<IconProductos />} clase="ic-ambar" valor={data.productos_total} etiqueta="Productos en el menú" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
        <div className="card">
          <h3><IconAlerta width={18} height={18} /> Insumos por reponer</h3>
          {data.reposicion.length === 0
            ? <p style={{ color: 'var(--gris-500)' }}>Todo el inventario está por encima del mínimo. 👍</p>
            : (
              <table>
                <thead><tr><th>Insumo</th><th>Stock</th><th>Mínimo</th></tr></thead>
                <tbody>
                  {data.reposicion.map((r, i) => (
                    <tr key={i} className="alerta">
                      <td>{r.nombre}</td>
                      <td>{r.stock_actual} {r.unidad}</td>
                      <td>{r.stock_minimo} {r.unidad}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </div>

        <div className="card">
          <h3><IconProductos width={18} height={18} /> Más vendidos</h3>
          {data.top_vendidos.length === 0
            ? <p style={{ color: 'var(--gris-500)' }}>Aún no hay ventas registradas.</p>
            : (
              <table>
                <thead><tr><th>Producto</th><th>Unidades</th></tr></thead>
                <tbody>
                  {data.top_vendidos.map((p, i) => (
                    <tr key={i}><td>{p.nombre}</td><td>{p.total_vendido}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
        </div>
      </div>
    </div>
  );
}