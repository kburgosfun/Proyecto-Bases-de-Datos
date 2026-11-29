import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Inventario() {
  const [inventario, setInventario] = useState([]);
  const [kardex, setKardex] = useState([]);
  const [insumos, setInsumos] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [error, setError] = useState('');

  // Formulario de ajuste
  const [ajuste, setAjuste] = useState({ id_insumo: '', cantidad: '', signo: '-', motivo: '' });
  // Formulario de compra
  const [compra, setCompra] = useState({ id_proveedor: '', id_insumo: '', cantidad: '', costo_unitario: '' });

  async function cargar() {
    try {
      setInventario(await api.get('/inventario'));
      setKardex(await api.get('/kardex'));
      setInsumos(await api.get('/insumos'));
      setProveedores(await api.get('/proveedores'));
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { cargar(); }, []);

  async function registrarCompra(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/compras', {
        id_proveedor: Number(compra.id_proveedor),
        renglones: [{ id_insumo: Number(compra.id_insumo), cantidad: Number(compra.cantidad), costo_unitario: Number(compra.costo_unitario) }],
      });
      setCompra({ id_proveedor: '', id_insumo: '', cantidad: '', costo_unitario: '' });
      await cargar();
    } catch (e) { setError(e.message); }
  }

  async function registrarAjuste(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/ajustes', {
        id_insumo: Number(ajuste.id_insumo), cantidad: Number(ajuste.cantidad),
        signo: ajuste.signo, motivo: ajuste.motivo,
      });
      setAjuste({ id_insumo: '', cantidad: '', signo: '-', motivo: '' });
      await cargar();
    } catch (e) { setError(e.message); }
  }

  return (
    <div>
      <h2>Inventario</h2>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="card">
        <h3>Inventario actual</h3>
        <table>
          <thead><tr><th>Insumo</th><th>Categoría</th><th>Stock</th><th>Unidad</th><th>Mínimo</th><th>Estado</th></tr></thead>
          <tbody>
            {inventario.map((i) => (
              <tr key={i.id_insumo} className={Number(i.necesita_reposicion) ? 'alerta' : ''}>
                <td>{i.nombre}</td><td>{i.categoria}</td><td>{i.stock_actual}</td>
                <td>{i.unidad}</td><td>{i.stock_minimo}</td>
                <td>{Number(i.necesita_reposicion) ? <span className="badge">Reponer</span> : 'OK'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Registrar compra</h3>
        <form className="row" onSubmit={registrarCompra}>
          <select aria-label="proveedor" required value={compra.id_proveedor} onChange={(e) => setCompra({ ...compra, id_proveedor: e.target.value })}>
            <option value="">Proveedor…</option>
            {proveedores.map((p) => <option key={p.id_proveedor} value={p.id_proveedor}>{p.nombre}</option>)}
          </select>
          <select aria-label="insumo compra" required value={compra.id_insumo} onChange={(e) => setCompra({ ...compra, id_insumo: e.target.value })}>
            <option value="">Insumo…</option>
            {insumos.map((i) => <option key={i.id_insumo} value={i.id_insumo}>{i.nombre}</option>)}
          </select>
          <input aria-label="cantidad compra" placeholder="Cantidad" type="number" step="any" required value={compra.cantidad} onChange={(e) => setCompra({ ...compra, cantidad: e.target.value })} />
          <input aria-label="costo" placeholder="Costo unitario" type="number" step="any" required value={compra.costo_unitario} onChange={(e) => setCompra({ ...compra, costo_unitario: e.target.value })} />
          <button type="submit">Registrar compra</button>
        </form>
      </div>

      <div className="card">
        <h3>Ajuste de inventario</h3>
        <form className="row" onSubmit={registrarAjuste}>
          <select aria-label="insumo ajuste" required value={ajuste.id_insumo} onChange={(e) => setAjuste({ ...ajuste, id_insumo: e.target.value })}>
            <option value="">Insumo…</option>
            {insumos.map((i) => <option key={i.id_insumo} value={i.id_insumo}>{i.nombre}</option>)}
          </select>
          <select aria-label="signo" value={ajuste.signo} onChange={(e) => setAjuste({ ...ajuste, signo: e.target.value })}>
            <option value="-">Restar (-)</option><option value="+">Sumar (+)</option>
          </select>
          <input aria-label="cantidad ajuste" placeholder="Cantidad" type="number" step="any" required value={ajuste.cantidad} onChange={(e) => setAjuste({ ...ajuste, cantidad: e.target.value })} />
          <input aria-label="motivo" placeholder="Motivo" value={ajuste.motivo} onChange={(e) => setAjuste({ ...ajuste, motivo: e.target.value })} />
          <button type="submit">Registrar ajuste</button>
        </form>
      </div>

      <div className="card">
        <h3>Kardex (movimientos)</h3>
        <table>
          <thead><tr><th>Fecha</th><th>Insumo</th><th>Tipo</th><th>Cantidad</th><th>Stock resultante</th><th>Usuario</th><th>Motivo</th></tr></thead>
          <tbody>
            {kardex.map((m) => (
              <tr key={m.id_movimiento}>
                <td>{new Date(m.fecha).toLocaleString()}</td><td>{m.insumo}</td><td>{m.tipo}{m.signo || ''}</td>
                <td>{m.cantidad}</td><td>{m.stock_resultante}</td><td>{m.usuario}</td><td>{m.motivo}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}