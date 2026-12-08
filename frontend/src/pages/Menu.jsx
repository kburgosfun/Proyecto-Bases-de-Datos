import { useEffect, useState } from 'react';
import { api } from '../api/client';

const money = (n) => '$' + Number(n || 0).toLocaleString('es-CO', { minimumFractionDigits: 0 });

export default function Menu() {
  const [platos, setPlatos] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try { setPlatos(await api.get('/menu')); } catch (e) { setError(e.message); }
    })();
  }, []);

  // Agrupar por categoría
  const porCategoria = platos.reduce((acc, p) => {
    (acc[p.categoria] = acc[p.categoria] || []).push(p);
    return acc;
  }, {});

  return (
    <div>
      {error && <p className="error" role="alert" style={{ marginBottom: '1rem' }}>{error}</p>}
      {Object.entries(porCategoria).map(([categoria, items]) => (
        <div key={categoria} className="card">
          <h3>{categoria}</h3>
          <div className="menu-grid">
            {items.map((p) => (
              <div key={p.id_producto} className={`menu-item ${p.disponible ? '' : 'agotado'}`}>
                <div className="menu-img">
                  {p.imagen_url
                    ? <img src={p.imagen_url} alt={p.nombre} loading="lazy" />
                    : <div className="menu-img-ph">🍽️</div>}
                  {!p.disponible && <span className="menu-tag">No disponible</span>}
                </div>
                <div className="menu-info">
                  <div className="menu-nom">{p.nombre}</div>
                  <div className="menu-desc">{p.descripcion}</div>
                  <div className="menu-precio">{money(p.precio_venta)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}