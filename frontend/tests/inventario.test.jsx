import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import Inventario from '../src/pages/Inventario';
import { api } from '../src/api/client';

vi.mock('../src/api/client', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

describe('Inventario: resaltado de reposición', () => {
  it('marca "Reponer" cuando necesita_reposicion es verdadero', async () => {
    api.get.mockImplementation((path) => {
      if (path === '/inventario') return Promise.resolve([
        { id_insumo: 1, nombre: 'Harina', categoria: 'Abarrotes', unidad: 'g', stock_actual: 2, stock_minimo: 10, necesita_reposicion: 1 },
        { id_insumo: 2, nombre: 'Arroz', categoria: 'Abarrotes', unidad: 'g', stock_actual: 50, stock_minimo: 10, necesita_reposicion: 0 },
      ]);
      // El kardex ahora es paginado: { filas, total, pagina, totalPaginas }
      if (path.startsWith('/kardex')) return Promise.resolve({ filas: [], total: 0, pagina: 1, totalPaginas: 1 });
      return Promise.resolve([]);
    });
    render(<Inventario />);
    await waitFor(() => expect(screen.getByText('Harina')).toBeInTheDocument());
    const filaHarina = screen.getByText('Harina').closest('tr');
    expect(filaHarina).toHaveClass('alerta');
    expect(screen.getByText('Reponer')).toBeInTheDocument();
    const filaArroz = screen.getByText('Arroz').closest('tr');
    expect(filaArroz).not.toHaveClass('alerta');
  });
});