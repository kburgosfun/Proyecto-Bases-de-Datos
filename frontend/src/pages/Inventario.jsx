import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client';
import Paginador from '../components/Paginador';

export default function Inventario() {
  const [inventario, setInventario] = useState([]);
  const [insumos, setInsumos] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [error, setError] = useState('');

  const [ajuste, setAjuste] = useState({ id_insumo: '', cantidad: '', signo: '-', motivo: '' });
  const [compra, setCompra] = useState({ id_proveedor: '', id_insumo: '', cantidad: '', costo_unitario: '' });

  // Kardex paginado + filtros (todo resuelto en SQL en el backend)
  const [kardex, setKardex] = useState({ filas: [], total: 0, pagina: 1, totalPaginas: 1 });
  const [buscar, setBuscar] = useState('');
  const [tipo, setTipo] = useState('');

  const cargarKardex = useCallback(async (pagina = 1) => {
    const qs = new URLSearchParams({ pagina, porPagina: 10 });
    if (buscar) qs.set('buscar', buscar);
    if (tipo) qs.set('tipo', tipo);
    try { setKardex(await api.get(`/kardex?${qs.toString()}`)); }
    catch (e) { setError(e.message); }
  }, [buscar, tipo]);

  async function cargarBase() {
    try {
      setInventario(await api.get('/inventario'));
      setInsumos(await api.get('/insumos'));
      setProveedores(await api.get('/proveedores'));
    } catch (e) { setError(e.message); }
  }

  useEffect(() => { cargarBase(); }, []);
  useEffect(() => { cargarKardex(1); }, [cargarKardex]);

  async function recargarTodo() { await cargarBase(); await cargarKardex(1); }

  async function registrarCompra(e) {
    e.preventDefault(); setError('');
    try {
      await api.post('/compras', {
        id_proveedor: Number(compra.id_proveedor),
        renglones: [{ id_insumo: Number(compra.id_insumo), cantidad: Number(compra.cantidad), costo_unitario: Number(compra.costo_unitario) }],
      });
      setCompra({ id_proveedor: '', id_insumo: '', cantidad: '', costo_unitario: '' });
      await recargarTodo();
    } catch (e) { setError(e.message); }
  }

  async function registrarAjuste(e) {
    e.preventDefault(); setError('');
    try {
      await api.post('/ajustes', {
        id_insumo: Number(ajuste.id_insumo), cantidad: Number(ajuste.cantidad),
        signo: ajuste.signo, motivo: ajuste.motivo,
      });
      setAjuste({ id_insumo: '', cantidad: '', signo: '-', motivo: '' });
      await recargarTodo();
    } catch (e) { setError(e.message); }
  }

  return (
    <div>
      {error && <p className="error" role="alert" style={{ marginBottom: '1rem' }}>{error}</p>}

      <div className="card">
        <h3>Inventario actual</h3>
        <table>
          <thead><tr><th>Insumo</th><th>Categoría</th><th>Stock</th><th>Unidad</th><th>Mínimo</th><th>Estado</th></tr></thead>
          <tbody>
            {inventario.map((i) => (
              <tr key={i.id_insumo} className={Number(i.necesita_reposicion) ? 'alerta' : ''}>
                <td>{i.nombre}</td><td>{i.categoria}</td><td>{i.stock_actual}</td>
                <td>{i.unidad}</td><td>{i.stock_minimo}</td>
                <td>{Number(i.necesita_reposicion)
                  ? <span className="badge badge-rojo">Reponer</span>
                  : <span className="badge badge-verde">OK</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
        <div className="card">
          <h3>Registrar compra</h3>
          <form onSubmit={registrarCompra} style={{ display: 'grid', gap: '.5rem' }}>
            <select aria-label="proveedor" required value={compra.id_proveedor} onChange={(e) => setCompra({ ...compra, id_proveedor: e.target.value })}>
              <option value="">Proveedor…</option>
              {proveedores.map((p) => <option key={p.id_proveedor} value={p.id_proveedor}>{p.nombre}</option>)}
            </select>
            <select aria-label="insumo compra" required value={compra.id_insumo} onChange={(e) => setCompra({ ...compra, id_insumo: e.target.value })}>
              <option value="">Insumo…</option>
              {insumos.map((i) => <option key={i.id_insumo} value={i.id_insumo}>{i.nombre}</option>)}
            </select>
            <div className="row">
              <input aria-label="cantidad compra" placeholder="Cantidad" type="number" step="any" required value={compra.cantidad} onChange={(e) => setCompra({ ...compra, cantidad: e.target.value })} />
              <input aria-label="costo" placeholder="Costo unitario" type="number" step="any" required value={compra.costo_unitario} onChange={(e) => setCompra({ ...compra, costo_unitario: e.target.value })} />
            </div>
            <button type="submit">Registrar compra</button>
          </form>
        </div>

        <div className="card">
          <h3>Ajuste de inventario</h3>
          <form onSubmit={registrarAjuste} style={{ display: 'grid', gap: '.5rem' }}>
            <select aria-label="insumo ajuste" required value={ajuste.id_insumo} onChange={(e) => setAjuste({ ...ajuste, id_insumo: e.target.value })}>
              <option value="">Insumo…</option>
              {insumos.map((i) => <option key={i.id_insumo} value={i.id_insumo}>{i.nombre}</option>)}
            </select>
            <div className="row">
              <select aria-label="signo" value={ajuste.signo} onChange={(e) => setAjuste({ ...ajuste, signo: e.target.value })}>
                <option value="-">Restar (−)</option><option value="+">Sumar (+)</option>
              </select>
              <input aria-label="cantidad ajuste" placeholder="Cantidad" type="number" step="any" required value={ajuste.cantidad} onChange={(e) => setAjuste({ ...ajuste, cantidad: e.target.value })} />
            </div>
            <input aria-label="motivo" placeholder="Motivo" value={ajuste.motivo} onChange={(e) => setAjuste({ ...ajuste, motivo: e.target.value })} />
            <button type="submit">Registrar ajuste</button>
          </form>
        </div>
      </div>

      <div className="card">
        <h3>Kardex (movimientos)</h3>
        <div className="row" style={{ marginBottom: '.75rem' }}>
          <input aria-label="buscar" placeholder="Buscar insumo, usuario o motivo…"
            value={buscar} onChange={(e) => setBuscar(e.target.value)} style={{ minWidth: 260 }} />
          <select aria-label="filtro tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Todos los tipos</option>
            <option value="ENTRADA">Entradas</option>
            <option value="SALIDA">Salidas</option>
            <option value="AJUSTE">Ajustes</option>
          </select>
        </div>
        <table>
          <thead><tr><th>Fecha</th><th>Insumo</th><th>Tipo</th><th>Cantidad</th><th>Stock resultante</th><th>Usuario</th><th>Motivo</th></tr></thead>
          <tbody>
            {kardex.filas.length === 0 && (
              <tr><td colSpan={7} style={{ color: 'var(--gris-500)' }}>Sin movimientos para este filtro.</td></tr>
            )}
            {kardex.filas.map((m) => {
              const clase = { ENTRADA: 'mov-entrada', SALIDA: 'mov-salida', AJUSTE: 'mov-ajuste' }[m.tipo];
              const chip = { ENTRADA: 'tipo-entrada', SALIDA: 'tipo-salida', AJUSTE: 'tipo-ajuste' }[m.tipo];
              const flecha = m.tipo === 'ENTRADA' ? '▲' : m.tipo === 'SALIDA' ? '▼' : '◆';
              return (
                <tr key={m.id_movimiento} className={clase}>
                  <td>{new Date(m.fecha).toLocaleString('es-CO')}</td>
                  <td>{m.insumo}</td>
                  <td><span className={`tipo-chip ${chip}`}>{flecha} {m.tipo}{m.signo || ''}</span></td>
                  <td className="num">{m.cantidad}</td>
                  <td className="num">{m.stock_resultante}</td>
                  <td>{m.usuario}</td><td>{m.motivo}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <Paginador pagina={kardex.pagina} totalPaginas={kardex.totalPaginas}
          total={kardex.total} onCambio={cargarKardex} />
      </div>
    </div>
  );
}
