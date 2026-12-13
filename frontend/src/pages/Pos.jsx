import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { IconCarrito } from '../components/icons';

const TASA_IVA = 0.19;
const money = (n) => '$' + Number(n || 0).toLocaleString('es-CO', { minimumFractionDigits: 0 });

export default function Pos() {
  const [productos, setProductos] = useState([]);
  const [mesas, setMesas] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [carrito, setCarrito] = useState([]);
  const [descuento, setDescuento] = useState(0);
  const [idMesa, setIdMesa] = useState('');
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState(null);

  // Cliente: modo "anonimo" | "existente" | "nuevo"
  const [modoCliente, setModoCliente] = useState('anonimo');
  const [idCliente, setIdCliente] = useState('');
  const [clienteSel, setClienteSel] = useState(null); // objeto cliente elegido
  const [buscarCliente, setBuscarCliente] = useState('');
  const [nuevoCliente, setNuevoCliente] = useState({ nombre: '', telefono: '' });

  async function cargar() {
    try {
      setProductos(await api.get('/productos?disponible=1'));
      setMesas(await api.get('/mesas'));
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { cargar(); }, []);

  // Búsqueda de clientes en el backend (con pequeño retardo para no saturar).
  useEffect(() => {
    if (modoCliente !== 'existente') return;
    const t = setTimeout(async () => {
      try {
        const qs = buscarCliente.trim() ? `?buscar=${encodeURIComponent(buscarCliente.trim())}` : '';
        setClientes(await api.get(`/clientes${qs}`));
      } catch (e) { setError(e.message); }
    }, 300);
    return () => clearTimeout(t);
  }, [buscarCliente, modoCliente]);

  function agregar(p) {
    setTicket(null);
    const ex = carrito.find((c) => c.id_producto === p.id_producto);
    if (ex) setCarrito(carrito.map((c) => c.id_producto === p.id_producto ? { ...c, cantidad: c.cantidad + 1 } : c));
    else setCarrito([...carrito, { id_producto: p.id_producto, nombre: p.nombre, precio: Number(p.precio_venta), cantidad: 1 }]);
  }
  function cambiarCantidad(id, cant) {
    setCarrito(carrito.map((c) => c.id_producto === id ? { ...c, cantidad: Math.max(1, cant) } : c));
  }
  function quitar(id) { setCarrito(carrito.filter((c) => c.id_producto !== id)); }

  const subtotal = carrito.reduce((s, c) => s + c.precio * c.cantidad, 0);
  const base = Math.max(0, subtotal - Number(descuento || 0));
  const iva = Math.round(base * TASA_IVA * 100) / 100;
  const total = base + iva;

  // Resuelve el id_cliente según el modo elegido (registrando si es "nuevo").
  async function resolverCliente() {
    if (modoCliente === 'anonimo') return null;
    if (modoCliente === 'existente') {
      if (!clienteSel) throw new Error('Busca y selecciona un cliente, o elige "Sin registrar"');
      return clienteSel.id_cliente;
    }
    // nuevo: registrar y usar su id
    if (!nuevoCliente.nombre.trim()) throw new Error('Ingresa el nombre del nuevo cliente');
    const r = await api.post('/clientes', { nombre: nuevoCliente.nombre, telefono: nuevoCliente.telefono });
    return r.id_cliente;
  }

  async function cobrar() {
    setError(''); setTicket(null);
    try {
      const id_cliente = await resolverCliente();
      const venta = await api.post('/ventas', {
        id_mesa: idMesa ? Number(idMesa) : null,
        id_cliente,
        descuento: Number(descuento || 0),
        renglones: carrito.map((c) => ({ id_producto: c.id_producto, cantidad: c.cantidad })),
      });
      setTicket(venta);
      setCarrito([]); setDescuento(0); setIdMesa('');
      setModoCliente('anonimo'); setIdCliente(''); setClienteSel(null);
      setBuscarCliente(''); setNuevoCliente({ nombre: '', telefono: '' });
    } catch (e) { setError(e.message); }
  }

  return (
    <div>
      {error && <p className="error" role="alert" style={{ marginBottom: '1rem' }}>{error}</p>}
      <div className="pos-grid">
        <div className="card">
          <h3>Menú disponible</h3>
          <div className="grid-productos">
            {productos.map((p) => (
              <button key={p.id_producto} className="producto-btn" onClick={() => agregar(p)}>
                <span className="producto-img">
                  {p.imagen_url
                    ? <img src={p.imagen_url} alt={p.nombre} loading="lazy" />
                    : <span className="producto-img-ph">🍽️</span>}
                </span>
                <span className="nom">{p.nombre}</span>
                <span className="precio">{money(p.precio_venta)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="card">
          <h3><IconCarrito width={18} height={18} /> Orden actual</h3>
          {carrito.length === 0 && <p style={{ color: 'var(--gris-500)' }}>Selecciona productos del menú.</p>}
          {carrito.length > 0 && (
            <table>
              <thead><tr><th>Producto</th><th>Cant.</th><th>Subtotal</th><th></th></tr></thead>
              <tbody>
                {carrito.map((c) => (
                  <tr key={c.id_producto}>
                    <td>{c.nombre}</td>
                    <td><input aria-label={`cantidad ${c.nombre}`} type="number" min="1" value={c.cantidad} style={{ width: 56 }}
                      onChange={(e) => cambiarCantidad(c.id_producto, Number(e.target.value))} /></td>
                    <td className="num">{money(c.precio * c.cantidad)}</td>
                    <td><button className="secundario" onClick={() => quitar(c.id_producto)}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Cliente de la venta */}
          <div style={{ marginTop: '.75rem', borderTop: '1px solid var(--gris-200)', paddingTop: '.6rem' }}>
            <label style={{ display: 'block', marginBottom: '.3rem' }}>Cliente</label>
            <div className="row" style={{ gap: '.4rem', marginBottom: '.4rem' }}>
              <button type="button" className={`chip ${modoCliente === 'anonimo' ? 'activo' : ''}`} onClick={() => setModoCliente('anonimo')}>Sin registrar</button>
              <button type="button" className={`chip ${modoCliente === 'existente' ? 'activo' : ''}`} onClick={() => setModoCliente('existente')}>Cliente existente</button>
              <button type="button" className={`chip ${modoCliente === 'nuevo' ? 'activo' : ''}`} onClick={() => setModoCliente('nuevo')}>Nuevo cliente</button>
            </div>
            {modoCliente === 'existente' && (
              <div>
                {clienteSel ? (
                  <div className="cliente-sel">
                    <span>✓ {clienteSel.nombre}{clienteSel.telefono ? ` · ${clienteSel.telefono}` : ''}</span>
                    <button type="button" className="secundario" onClick={() => { setClienteSel(null); setBuscarCliente(''); }}>Cambiar</button>
                  </div>
                ) : (
                  <>
                    <input aria-label="buscar cliente" placeholder="Buscar por nombre o teléfono…"
                      value={buscarCliente} onChange={(e) => setBuscarCliente(e.target.value)} style={{ width: '100%' }} />
                    {buscarCliente.trim() && (
                      <div className="cliente-lista">
                        {clientes.length === 0 && <div className="cliente-item vacio">Sin coincidencias</div>}
                        {clientes.map((c) => (
                          <button type="button" key={c.id_cliente} className="cliente-item"
                            onClick={() => setClienteSel(c)}>
                            {c.nombre}{c.telefono ? ` · ${c.telefono}` : ''}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
            {modoCliente === 'nuevo' && (
              <div className="row" style={{ gap: '.4rem' }}>
                <input aria-label="nombre nuevo cliente" placeholder="Nombre" value={nuevoCliente.nombre}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })} />
                <input aria-label="telefono nuevo cliente" placeholder="Teléfono (opcional)" value={nuevoCliente.telefono}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })} />
              </div>
            )}
          </div>

          <div className="row" style={{ marginTop: '.6rem' }}>
            <label>Mesa</label>
            <select aria-label="mesa" value={idMesa} onChange={(e) => setIdMesa(e.target.value)}>
              <option value="">(sin mesa)</option>
              {mesas.map((m) => <option key={m.id_mesa} value={m.id_mesa}>{m.nombre}</option>)}
            </select>
            <label>Descuento</label>
            <input aria-label="descuento" type="number" step="any" min="0" value={descuento} style={{ width: 90 }}
              onChange={(e) => setDescuento(e.target.value)} />
          </div>

          <div className="totales" style={{ marginTop: '.75rem' }}>
            <p><span>Subtotal</span><span>{money(subtotal)}</span></p>
            <p><span>IVA (19%)</span><span>{money(iva)}</span></p>
            <p className="total-final"><span>Total</span><span data-testid="total">${total.toFixed(2)}</span></p>
          </div>
          <button className="exito" style={{ width: '100%', marginTop: '.5rem' }} disabled={!carrito.length} onClick={cobrar}>
            Cobrar {money(total)}
          </button>
          {ticket && (
            <div className="ticket-ok">
              <strong>✓ Venta #{ticket.id_venta} registrada</strong>
              <div>Total cobrado: {money(ticket.total)}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
