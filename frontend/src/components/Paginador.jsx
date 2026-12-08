// Controles de paginación reutilizables. Recibe la página actual, el total de
// páginas y una función para cambiar de página.
export default function Paginador({ pagina, totalPaginas, total, onCambio }) {
  if (totalPaginas <= 1) {
    return <div className="paginador"><span>{total} registro(s)</span></div>;
  }
  return (
    <div className="paginador">
      <span>{total} registro(s) · página {pagina} de {totalPaginas}</span>
      <div className="row" style={{ gap: '.4rem' }}>
        <button className="secundario" disabled={pagina <= 1} onClick={() => onCambio(1)}>«</button>
        <button className="secundario" disabled={pagina <= 1} onClick={() => onCambio(pagina - 1)}>‹ Anterior</button>
        <button className="secundario" disabled={pagina >= totalPaginas} onClick={() => onCambio(pagina + 1)}>Siguiente ›</button>
        <button className="secundario" disabled={pagina >= totalPaginas} onClick={() => onCambio(totalPaginas)}>»</button>
      </div>
    </div>
  );
}