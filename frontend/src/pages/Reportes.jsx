import { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts';
import { api } from '../api/client';
import { useAuth, ROLES } from '../context/AuthContext';
import Paginador from '../components/Paginador';

const money = (n) => '$' + Number(n || 0).toLocaleString('es-CO', { minimumFractionDigits: 0 });
// Paleta cálida para las gráficas (terracota, oliva, ámbar, dorado…)
const COLORES = ['#c2410c', '#4d7c3a', '#b45309', '#d9a441', '#9a3412', '#a16207', '#7c2d12'];

// Extrae solo la parte de fecha (YYYY-MM-DD o YYYY-MM) de un periodo que puede
// venir como "2026-12-08T00:00:00.000Z" o "2026-12".
function soloFecha(periodo) {
  if (!periodo) return '';
  const s = String(periodo);
  return s.includes('T') ? s.slice(0, 10) : s;
}
// Eje X: formato corto AAAA/MM/DD (o AAAA/MM si es por mes).
const fmtEje = (periodo) => soloFecha(periodo).replace(/-/g, '/');
// Tooltip (hover): muestra la fecha completa legible.
const fmtTooltip = (periodo) => {
  const f = soloFecha(periodo);
  return f.length === 7 ? `Mes ${f.replace('-', '/')}` : `Fecha ${f.replace(/-/g, '/')}`;
};

export default function Reportes() {
  const { usuario } = useAuth();
  const puedeExportar = usuario?.rol === ROLES.ADMIN || usuario?.rol === ROLES.GERENTE;
  const esAdmin = usuario?.rol === ROLES.ADMIN;

  const [ventasDia, setVentasDia] = useState({ filas: [], total: 0, pagina: 1, totalPaginas: 1 });
  const [serie, setSerie] = useState({ agrupacion: 'dia', filas: [] });
  const [porCategoria, setPorCategoria] = useState([]);
  const [topProductos, setTopProductos] = useState([]);
  const [clientesFieles, setClientesFieles] = useState([]);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [rango, setRango] = useState('14'); // '7' | '14' | '30' | 'mes' | 'anio' | 'custom'
  const [error, setError] = useState('');

  const cargarVentas = useCallback(async (pagina = 1) => {
    const qs = new URLSearchParams({ pagina, porPagina: 10 });
    if (desde) qs.set('desde', desde);
    if (hasta) qs.set('hasta', hasta);
    try { setVentasDia(await api.get(`/ventas?${qs.toString()}`)); }
    catch (e) { setError(e.message); }
  }, [desde, hasta]);

  // Construye los parámetros del gráfico según el rango elegido.
  function paramsGrafica() {
    const hoy = new Date();
    const fmt = (d) => d.toISOString().slice(0, 10);
    if (rango === '7' || rango === '14' || rango === '30') return `dias=${rango}`;
    if (rango === 'mes') {
      const ini = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      return `desde=${fmt(ini)}&hasta=${fmt(hoy)}`;
    }
    if (rango === 'anio') {
      const ini = new Date(hoy.getFullYear(), 0, 1);
      return `desde=${fmt(ini)}&hasta=${fmt(hoy)}`;
    }
    if (rango === 'custom' && (desde || hasta)) {
      const qs = new URLSearchParams();
      if (desde) qs.set('desde', desde);
      if (hasta) qs.set('hasta', hasta);
      return qs.toString();
    }
    return 'dias=14';
  }

  const cargarGraficas = useCallback(async () => {
    try {
      setSerie(await api.get(`/graficas/ventas-por-dia?${paramsGrafica()}`));
      setPorCategoria(await api.get('/graficas/ingreso-por-categoria'));
      setTopProductos(await api.get('/graficas/top-productos'));
      if (puedeExportar) setClientesFieles(await api.get('/reportes/clientes-fieles'));
    } catch (e) { setError(e.message); }
  }, [rango, desde, hasta, puedeExportar]);

  useEffect(() => { cargarGraficas(); }, [cargarGraficas]);
  useEffect(() => { cargarVentas(1); }, [cargarVentas]);

  async function anular(id) {
    if (!window.confirm(`¿Anular la venta #${id}? Se devolverán los insumos al inventario.`)) return;
    setError('');
    try { await api.post(`/ventas/${id}/anular`); await cargarVentas(ventasDia.pagina); await cargarGraficas(); }
    catch (e) { setError(e.message); }
  }

  function exportarCsv() {
    const qs = new URLSearchParams();
    if (desde) qs.set('desde', desde);
    if (hasta) qs.set('hasta', hasta);
    const token = localStorage.getItem('token');
    // Descarga autenticada: usamos fetch con el token y forzamos la descarga.
    fetch(`/api/reportes/ventas.csv?${qs.toString()}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'ventas.csv'; a.click();
        URL.revokeObjectURL(url);
      })
      .catch((e) => setError(e.message));
  }

  return (
    <div>
      {error && <p className="error" role="alert" style={{ marginBottom: '1rem' }}>{error}</p>}

      {/* Gráficas */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.25rem' }}>
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.5rem' }}>
            <h3 style={{ margin: 0 }}>Ventas ({serie.agrupacion === 'mes' ? 'por mes' : 'por día'})</h3>
            <div className="chips-rango">
              {[['7', '7 días'], ['14', '14 días'], ['30', '30 días'], ['mes', 'Este mes'], ['anio', 'Este año'], ['custom', 'Personalizado']].map(([val, txt]) => (
                <button key={val} className={`chip ${rango === val ? 'activo' : ''}`} onClick={() => setRango(val)}>{txt}</button>
              ))}
            </div>
          </div>
          {rango === 'custom' && (
            <div className="row" style={{ marginBottom: '.5rem' }}>
              <label>Desde</label><input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
              <label>Hasta</label><input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
            </div>
          )}
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={serie.filas} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--gris-200)" />
              <XAxis dataKey="periodo" tick={{ fontSize: 11 }} tickFormatter={fmtEje} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v, n) => n === 'Ingreso' ? money(v) : v}
                       labelFormatter={fmtTooltip} />
              <Legend />
              <Line type="monotone" dataKey="total" name="Ingreso" stroke="#c2410c" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="num_ventas" name="N.º ventas" stroke="#4d7c3a" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3>Ingreso por categoría</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={porCategoria} dataKey="ingreso" nameKey="categoria" cx="50%" cy="50%" outerRadius={90} label>
                {porCategoria.map((_, i) => <Cell key={i} fill={COLORES[i % COLORES.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => money(v)} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <h3>Productos más vendidos</h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={topProductos} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="nombre" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="total_vendido" name="Unidades vendidas" fill="#c2410c" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {puedeExportar && (
        <div className="card">
          <h3>Clientes más fieles</h3>
          {clientesFieles.length === 0
            ? <p style={{ color: 'var(--gris-500)' }}>Aún no hay ventas asociadas a clientes registrados.</p>
            : (
              <table>
                <thead><tr><th>Cliente</th><th>Teléfono</th><th className="num">Compras</th><th className="num">Total gastado</th></tr></thead>
                <tbody>
                  {clientesFieles.map((c) => (
                    <tr key={c.id_cliente}>
                      <td>{c.nombre}</td>
                      <td>{c.telefono || '—'}</td>
                      <td className="num">{c.num_compras}</td>
                      <td className="dinero">{money(c.total_gastado)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </div>
      )}

      {/* Tabla de ventas con filtro por rango, paginación y acciones */}
      <div className="card">
        <h3>Historial de ventas</h3>
        <div className="row" style={{ marginBottom: '.75rem' }}>
          <label>Desde</label>
          <input type="date" aria-label="desde" value={desde} onChange={(e) => setDesde(e.target.value)} />
          <label>Hasta</label>
          <input type="date" aria-label="hasta" value={hasta} onChange={(e) => setHasta(e.target.value)} />
          <button className="secundario" onClick={() => cargarVentas(1)}>Filtrar</button>
          <button className="secundario" onClick={() => { setDesde(''); setHasta(''); }}>Limpiar</button>
          {puedeExportar && <button onClick={exportarCsv}>⬇ Exportar CSV</button>}
        </div>
        <table>
          <thead><tr><th>#</th><th>Fecha</th><th>Cajero</th><th>Subtotal</th><th>Desc.</th><th>IVA</th><th>Total</th><th>Estado</th>{esAdmin && <th></th>}</tr></thead>
          <tbody>
            {ventasDia.filas.length === 0 && (
              <tr><td colSpan={esAdmin ? 9 : 8} style={{ color: 'var(--gris-500)' }}>Sin ventas para este rango.</td></tr>
            )}
            {ventasDia.filas.map((v) => (
              <tr key={v.id_venta} style={v.estado === 'ANULADA' ? { opacity: .5 } : null}>
                <td>{v.id_venta}</td>
                <td>{new Date(v.fecha).toLocaleString('es-CO')}</td>
                <td>{v.cajero}</td>
                <td className="num">{money(v.subtotal)}</td><td className="num">{money(v.descuento)}</td>
                <td className="num">{money(v.iva)}</td><td className="dinero">{money(v.total)}</td>
                <td>{v.estado === 'ANULADA'
                  ? <span className="badge badge-rojo">Anulada</span>
                  : <span className="badge badge-verde">Registrada</span>}</td>
                {esAdmin && <td>{v.estado === 'REGISTRADA' &&
                  <button className="secundario" onClick={() => anular(v.id_venta)}>Anular</button>}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        <Paginador pagina={ventasDia.pagina} totalPaginas={ventasDia.totalPaginas}
          total={ventasDia.total} onCambio={cargarVentas} />
      </div>
    </div>
  );
}
