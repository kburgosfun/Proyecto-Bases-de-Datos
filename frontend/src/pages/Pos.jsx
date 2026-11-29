import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { IconCarrito } from '../components/icons';

const TASA_IVA = 0.19;
const money = (n) => '$' + Number(n || 0).toLocaleString('es-CO', { minimumFractionDigits: 0 });

// Emoji representativo según el nombre del producto (placeholder visual).
function emojiDe(nombre) {
  const n = (nombre || '').toLowerCase();
  if (n.includes('pizza')) return '🍕';
  if (n.includes('hamburgues')) return '🍔';
  if (n.includes('pollo')) return '🍗';
  if (n.includes('ensalada')) return '🥗';
  if (n.includes('arroz')) return '🍚';
  if (n.includes('gaseosa') || n.includes('bebida')) return '🥤';
  return '🍽️';
}

export default function Pos() {
  const [productos, setProductos] = useState([]);
  const [mesas, setMesas] = useState([]);
  const [carrito, setCarrito] = useState([]);
  const [descuento, setDescuento] = useState(0);
  const [idMesa, setIdMesa] = useState('');
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        setProductos(await api.get('/productos?disponible=1'));
        setMesas(await api.get('/mesas'));
      } catch (e) { setError(e.message); }
    })();
  }, []);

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

  async function cobrar() {
    setError(''); setTicket(null);
    try {
      const venta = await api.post('/ventas', {
        id_mesa: idMesa ? Number(idMesa) : null,
        descuento: Number(descuento || 0),
        renglones: carrito.map((c) => ({ id_producto: c.id_producto, cantidad: c.cantidad })),
      });
      setTicket(venta);
      setCarrito([]); setDescuento(0); setIdMesa('');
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
                <span className="emoji">{emojiDe(p.nombre)}</span>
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
                    <td>{money(c.precio * c.cantidad)}</td>
                    <td><button className="secundario" onClick={() => quitar(c.id_producto)}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="row" style={{ marginTop: '.75rem' }}>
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