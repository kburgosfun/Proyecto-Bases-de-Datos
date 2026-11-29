import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Reportes() {
  const [ventasDia, setVentasDia] = useState([]);
  const [masVendidos, setMasVendidos] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        setVentasDia(await api.get('/reportes/ventas-dia'));
        setMasVendidos(await api.get('/reportes/productos-mas-vendidos'));
      } catch (e) { setError(e.message); }
    })();
  }, []);

  const totalDia = ventasDia.reduce((s, v) => s + Number(v.total), 0);

  return (
    <div>
      <h2>Reportes</h2>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="card">
        <h3>Ventas del día — Total: ${totalDia.toFixed(2)}</h3>
        <table>
          <thead><tr><th>#</th><th>Hora</th><th>Cajero</th><th>Subtotal</th><th>Descuento</th><th>IVA</th><th>Total</th></tr></thead>
          <tbody>
            {ventasDia.map((v) => (
              <tr key={v.id_venta}>
                <td>{v.id_venta}</td><td>{new Date(v.fecha).toLocaleTimeString()}</td><td>{v.cajero}</td>
                <td>${Number(v.subtotal).toFixed(2)}</td><td>${Number(v.descuento).toFixed(2)}</td>
                <td>${Number(v.iva).toFixed(2)}</td><td>${Number(v.total).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Productos más vendidos</h3>
        <table>
          <thead><tr><th>Producto</th><th>Cantidad vendida</th><th>Ingreso</th></tr></thead>
          <tbody>
            {masVendidos.map((p) => (
              <tr key={p.id_producto}><td>{p.nombre}</td><td>{p.total_vendido}</td><td>${Number(p.ingreso_total).toFixed(2)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}