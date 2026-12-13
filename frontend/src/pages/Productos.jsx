import { useEffect, useState, useRef } from 'react';
import { api } from '../api/client';

const money = (n) => '$' + Number(n || 0).toLocaleString('es-CO', { minimumFractionDigits: 0 });

export default function Productos() {
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [insumos, setInsumos] = useState([]);
  const [error, setError] = useState('');
  const [nuevo, setNuevo] = useState({ nombre: '', id_categoria: '', precio_venta: '', descripcion: '', imagen_url: '' });
  const [nuevaReceta, setNuevaReceta] = useState([{ id_insumo: '', cantidad: '' }]); // receta del producto nuevo
  const [subiendo, setSubiendo] = useState(false);
  const [recetaDe, setRecetaDe] = useState(null);
  const [renglones, setRenglones] = useState([]);
  const fileRef = useRef(null);

  // mapa id_insumo -> unidad, para mostrar la unidad en la receta
  const unidadDe = (id) => {
    const ins = insumos.find((i) => String(i.id_insumo) === String(id));
    return ins ? ins.unidad : '';
  };

  async function cargar() {
    try {
      setProductos(await api.get('/productos'));
      setCategorias(await api.get('/productos/categorias-producto'));
      setInsumos(await api.get('/insumos'));
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { cargar(); }, []);

  // Sube la imagen seleccionada y guarda la URL devuelta en el formulario.
  async function subirImagen(e) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setError(''); setSubiendo(true);
    try {
      const fd = new FormData();
      fd.append('imagen', archivo);
      const token = localStorage.getItem('token');
      const res = await fetch('/api/productos/imagen', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }, // sin Content-Type: lo pone el navegador con el boundary
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo subir la imagen');
      setNuevo((n) => ({ ...n, imagen_url: data.imagen_url }));
    } catch (e) { setError(e.message); }
    finally { setSubiendo(false); }
  }

  const unidadDeNueva = (id) => unidadDe(id);
  function setRecetaNueva(idx, campo, valor) {
    const c = [...nuevaReceta]; c[idx][campo] = valor; setNuevaReceta(c);
  }
  function agregarRenglonNuevo() { setNuevaReceta([...nuevaReceta, { id_insumo: '', cantidad: '' }]); }
  function quitarRenglonNuevo(idx) {
    setNuevaReceta(nuevaReceta.length > 1 ? nuevaReceta.filter((_, i) => i !== idx) : nuevaReceta);
  }

  async function crearProducto(e) {
    e.preventDefault(); setError('');
    // Validar que la receta tenga al menos un insumo válido
    const receta = nuevaReceta
      .filter((r) => r.id_insumo && Number(r.cantidad) > 0)
      .map((r) => ({ id_insumo: Number(r.id_insumo), cantidad: Number(r.cantidad) }));
    if (receta.length === 0) {
      setError('Agrega al menos un insumo a la receta del producto.');
      return;
    }
    // Evitar insumos duplicados en la receta
    const ids = receta.map((r) => r.id_insumo);
    if (new Set(ids).size !== ids.length) {
      setError('La receta tiene insumos repetidos; usa cada insumo una sola vez.');
      return;
    }
    try {
      const prod = await api.post('/productos', {
        nombre: nuevo.nombre,
        id_categoria: Number(nuevo.id_categoria),
        precio_venta: Number(nuevo.precio_venta),
        descripcion: nuevo.descripcion || null,
        imagen_url: nuevo.imagen_url || null,
      });
      // Guardar la receta del producto recién creado
      await api.put(`/productos/${prod.id_producto}/receta`, { renglones: receta });
      setNuevo({ nombre: '', id_categoria: '', precio_venta: '', descripcion: '', imagen_url: '' });
      setNuevaReceta([{ id_insumo: '', cantidad: '' }]);
      if (fileRef.current) fileRef.current.value = '';
      await cargar();
    } catch (e) { setError(e.message); }
  }

  async function abrirReceta(p) {
    setError('');
    const r = await api.get(`/productos/${p.id_producto}/receta`);
    setRecetaDe(p);
    setRenglones(r.renglones.map((x) => ({ id_insumo: x.id_insumo, cantidad: x.cantidad })));
  }

  async function eliminarProducto(p) {
    setError('');
    if (!window.confirm(`¿Eliminar el producto "${p.nombre}"? Si ya tiene ventas, se desactivará en lugar de borrarse.`)) return;
    try {
      const r = await api.del(`/productos/${p.id_producto}`);
      if (recetaDe && recetaDe.id_producto === p.id_producto) setRecetaDe(null);
      await cargar();
      window.alert(r.mensaje || 'Operación realizada.');
    } catch (e) { setError(e.message); }
  }

  async function reactivarProducto(p) {
    setError('');
    try {
      await api.put(`/productos/${p.id_producto}`, { disponible: true });
      await cargar();
    } catch (e) { setError(e.message); }
  }
  function agregarRenglon() { setRenglones([...renglones, { id_insumo: insumos[0]?.id_insumo || '', cantidad: 1 }]); }
  async function guardarReceta() {
    setError('');
    try {
      await api.put(`/productos/${recetaDe.id_producto}/receta`, {
        renglones: renglones.map((r) => ({ id_insumo: Number(r.id_insumo), cantidad: Number(r.cantidad) })),
      });
      setRecetaDe(null); setRenglones([]);
    } catch (e) { setError(e.message); }
  }

  return (
    <div>
      {error && <p className="error" role="alert" style={{ marginBottom: '1rem' }}>{error}</p>}

      <div className="card">
        <h3>Nuevo producto</h3>
        <form onSubmit={crearProducto} style={{ display: 'grid', gap: '.6rem', maxWidth: 560 }}>
          <div className="row">
            <input aria-label="nombre producto" placeholder="Nombre" required style={{ flex: 1 }}
              value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
            <select aria-label="categoria producto" required value={nuevo.id_categoria}
              onChange={(e) => setNuevo({ ...nuevo, id_categoria: e.target.value })}>
              <option value="">Categoría…</option>
              {categorias.map((c) => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>)}
            </select>
            <input aria-label="precio" placeholder="Precio" type="number" step="any" required style={{ width: 110 }}
              value={nuevo.precio_venta} onChange={(e) => setNuevo({ ...nuevo, precio_venta: e.target.value })} />
          </div>
          <input aria-label="descripcion" placeholder="Descripción (opcional)"
            value={nuevo.descripcion} onChange={(e) => setNuevo({ ...nuevo, descripcion: e.target.value })} />
          <div className="row">
            <label>Imagen:</label>
            <input ref={fileRef} type="file" accept="image/*" aria-label="imagen producto" onChange={subirImagen} />
            {subiendo && <span style={{ color: 'var(--gris-500)' }}>Subiendo…</span>}
            {nuevo.imagen_url && <img src={nuevo.imagen_url} alt="previsualización" style={{ height: 48, borderRadius: 6 }} />}
          </div>

          {/* Receta del producto (obligatoria: al menos un insumo) */}
          <div style={{ borderTop: '1px solid var(--gris-200)', paddingTop: '.6rem' }}>
            <label style={{ display: 'block', marginBottom: '.3rem' }}>
              Receta (insumos que consume este producto) <span style={{ color: 'var(--alerta)' }}>*</span>
            </label>
            {nuevaReceta.map((r, idx) => (
              <div className="row" key={idx} style={{ marginBottom: '.35rem' }}>
                <select aria-label={`insumo nuevo ${idx}`} value={r.id_insumo}
                  onChange={(e) => setRecetaNueva(idx, 'id_insumo', e.target.value)}>
                  <option value="">Insumo…</option>
                  {insumos.map((i) => <option key={i.id_insumo} value={i.id_insumo}>{i.nombre} ({i.unidad})</option>)}
                </select>
                <input aria-label={`cantidad nuevo ${idx}`} type="number" step="any" min="0" placeholder="Cantidad"
                  style={{ width: 110 }} value={r.cantidad}
                  onChange={(e) => setRecetaNueva(idx, 'cantidad', e.target.value)} />
                <span style={{ color: 'var(--gris-700)', minWidth: 36, fontWeight: 600 }}>{unidadDeNueva(r.id_insumo)}</span>
                <button type="button" className="secundario" onClick={() => quitarRenglonNuevo(idx)}>Quitar</button>
              </div>
            ))}
            <button type="button" className="secundario" onClick={agregarRenglonNuevo}>+ Agregar insumo</button>
          </div>

          <div><button type="submit">Crear producto con su receta</button></div>
        </form>
      </div>

      <div className="card">
        <h3>Productos del menú</h3>
        <table>
          <thead><tr><th>Imagen</th><th>Nombre</th><th>Categoría</th><th className="num">Precio</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            {productos.map((p) => (
              <tr key={p.id_producto} style={p.disponible ? null : { opacity: .55 }}>
                <td>{p.imagen_url
                  ? <img src={p.imagen_url} alt={p.nombre} style={{ height: 38, width: 50, objectFit: 'cover', borderRadius: 6 }} />
                  : <span style={{ color: 'var(--gris-300)' }}>—</span>}</td>
                <td>{p.nombre}</td><td>{p.categoria}</td><td className="dinero">{money(p.precio_venta)}</td>
                <td>{p.disponible
                  ? <span className="badge badge-verde">Disponible</span>
                  : <span className="badge badge-rojo">No disponible</span>}</td>
                <td>
                  <div className="row" style={{ gap: '.4rem' }}>
                    <button className="secundario" onClick={() => abrirReceta(p)}>Editar receta</button>
                    {p.disponible
                      ? <button className="peligro" onClick={() => eliminarProducto(p)}>Eliminar</button>
                      : <button className="exito" onClick={() => reactivarProducto(p)}>Reactivar</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {recetaDe && (
        <div className="card">
          <h3>Receta de: {recetaDe.nombre}</h3>
          <p style={{ color: 'var(--gris-500)', fontSize: '.82rem' }}>
            Cantidad consumida por cada unidad del producto (en la unidad del insumo).
          </p>
          {renglones.map((r, idx) => (
            <div className="row" key={idx} style={{ marginBottom: '.4rem' }}>
              <select aria-label={`insumo receta ${idx}`} value={r.id_insumo}
                onChange={(e) => { const c = [...renglones]; c[idx].id_insumo = e.target.value; setRenglones(c); }}>
                {insumos.map((i) => <option key={i.id_insumo} value={i.id_insumo}>{i.nombre} ({i.unidad})</option>)}
              </select>
              <input aria-label={`cantidad receta ${idx}`} type="number" step="any" value={r.cantidad} style={{ width: 110 }}
                onChange={(e) => { const c = [...renglones]; c[idx].cantidad = e.target.value; setRenglones(c); }} />
              <span style={{ color: 'var(--gris-700)', minWidth: 40, fontWeight: 600 }}>{unidadDe(r.id_insumo)}</span>
              <button className="secundario" onClick={() => setRenglones(renglones.filter((_, i) => i !== idx))}>Quitar</button>
            </div>
          ))}
          <div className="row" style={{ marginTop: '.5rem' }}>
            <button className="secundario" onClick={agregarRenglon}>+ Agregar insumo</button>
            <button onClick={guardarReceta}>Guardar receta</button>
            <button className="secundario" onClick={() => setRecetaDe(null)}>Cerrar</button>
          </div>
        </div>
      )}
    </div>
  );
}
