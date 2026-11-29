import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Productos() {
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [insumos, setInsumos] = useState([]);
  const [error, setError] = useState('');
  const [nuevo, setNuevo] = useState({ nombre: '', id_categoria: '', precio_venta: '' });
  const [recetaDe, setRecetaDe] = useState(null); // producto seleccionado
  const [renglones, setRenglones] = useState([]);

  async function cargar() {
    try {
      setProductos(await api.get('/productos'));
      setCategorias(await api.get('/productos/categorias-producto'));
      setInsumos(await api.get('/insumos'));
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { cargar(); }, []);

  async function crearProducto(e) {
    e.preventDefault(); setError('');
    try {
      await api.post('/productos', {
        nombre: nuevo.nombre, id_categoria: Number(nuevo.id_categoria), precio_venta: Number(nuevo.precio_venta),
      });
      setNuevo({ nombre: '', id_categoria: '', precio_venta: '' });
      await cargar();
    } catch (e) { setError(e.message); }
  }

  async function abrirReceta(p) {
    setError('');
    const r = await api.get(`/productos/${p.id_producto}/receta`);
    setRecetaDe(p);
    setRenglones(r.renglones.map((x) => ({ id_insumo: x.id_insumo, cantidad: x.cantidad })));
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
      <h2>Productos y Recetas</h2>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="card">
        <h3>Nuevo producto</h3>
        <form className="row" onSubmit={crearProducto}>
          <input aria-label="nombre producto" placeholder="Nombre" required value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
          <select aria-label="categoria producto" required value={nuevo.id_categoria} onChange={(e) => setNuevo({ ...nuevo, id_categoria: e.target.value })}>
            <option value="">Categoría…</option>
            {categorias.map((c) => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>)}
          </select>
          <input aria-label="precio" placeholder="Precio" type="number" step="any" required value={nuevo.precio_venta} onChange={(e) => setNuevo({ ...nuevo, precio_venta: e.target.value })} />
          <button type="submit">Crear</button>
        </form>
      </div>

      <div className="card">
        <h3>Productos del menú</h3>
        <table>
          <thead><tr><th>Nombre</th><th>Categoría</th><th>Precio</th><th>Receta</th></tr></thead>
          <tbody>
            {productos.map((p) => (
              <tr key={p.id_producto}>
                <td>{p.nombre}</td><td>{p.categoria}</td><td>{p.precio_venta}</td>
                <td><button className="secundario" onClick={() => abrirReceta(p)}>Editar receta</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {recetaDe && (
        <div className="card">
          <h3>Receta de: {recetaDe.nombre}</h3>
          {renglones.map((r, idx) => (
            <div className="row" key={idx} style={{ marginBottom: '.4rem' }}>
              <select aria-label={`insumo receta ${idx}`} value={r.id_insumo}
                onChange={(e) => { const c = [...renglones]; c[idx].id_insumo = e.target.value; setRenglones(c); }}>
                {insumos.map((i) => <option key={i.id_insumo} value={i.id_insumo}>{i.nombre}</option>)}
              </select>
              <input aria-label={`cantidad receta ${idx}`} type="number" step="any" value={r.cantidad}
                onChange={(e) => { const c = [...renglones]; c[idx].cantidad = e.target.value; setRenglones(c); }} />
              <button className="secundario" onClick={() => setRenglones(renglones.filter((_, i) => i !== idx))}>Quitar</button>
            </div>
          ))}
          <div className="row">
            <button className="secundario" onClick={agregarRenglon}>Agregar insumo</button>
            <button onClick={guardarReceta}>Guardar receta</button>
          </div>
        </div>
      )}
    </div>
  );
}