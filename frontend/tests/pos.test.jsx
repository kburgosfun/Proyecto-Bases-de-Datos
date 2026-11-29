import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import Pos from '../src/pages/Pos';
import { api } from '../src/api/client';

vi.mock('../src/api/client', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

describe('POS: cálculo de total (descuento antes de IVA)', () => {
  it('total = (subtotal - descuento) * 1.19', async () => {
    api.get.mockImplementation((path) => {
      if (path.startsWith('/productos')) return Promise.resolve([
        { id_producto: 6, nombre: 'Gaseosa', precio_venta: 4000 },
      ]);
      if (path === '/mesas') return Promise.resolve([]);
      return Promise.resolve([]);
    });
    render(<Pos />);
    // La tarjeta de producto es un botón que contiene el nombre "Gaseosa".
    const nombre = await screen.findByText('Gaseosa');
    const botonProducto = nombre.closest('button');
    const user = userEvent.setup();
    // Agregar 2 gaseosas: subtotal 8000
    await user.click(botonProducto);
    await user.click(botonProducto);
    // Descuento 1000 -> base 7000 -> IVA 1330 -> total 8330
    const desc = screen.getByLabelText('descuento');
    await user.clear(desc);
    await user.type(desc, '1000');
    await waitFor(() => {
      expect(screen.getByTestId('total').textContent).toBe('$8330.00');
    });
  });
});