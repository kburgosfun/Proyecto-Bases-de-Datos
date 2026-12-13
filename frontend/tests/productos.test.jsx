import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import Productos from '../src/pages/Productos';
import { api } from '../src/api/client';

vi.mock('../src/api/client', () => ({ api: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

describe('Productos', () => {
  it('lista los productos del menú obtenidos del backend', async () => {
    api.get.mockImplementation((path) => {
      if (path === '/productos') return Promise.resolve([
        { id_producto: 1, nombre: 'Pizza Margarita', categoria: 'Platos fuertes', precio_venta: 25000 },
      ]);
      return Promise.resolve([]);
    });
    render(<Productos />);
    await waitFor(() => expect(screen.getByText('Pizza Margarita')).toBeInTheDocument());
    // el precio ahora se muestra formateado como moneda ($25.000)
    expect(screen.getByText(/25\.000/)).toBeInTheDocument();
  });
});