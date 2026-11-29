import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Layout from '../src/components/Layout';
import { AuthContextTest } from './utils';

function renderConRol(rol) {
  render(
    <AuthContextTest usuario={{ nombre: 'X', rol }}>
      <MemoryRouter><Layout>contenido</Layout></MemoryRouter>
    </AuthContextTest>
  );
}

describe('Layout: menú según rol', () => {
  it('Cajero ve Panel, Punto de Venta y Reportes; no Inventario ni Usuarios', () => {
    renderConRol('Cajero_Mesero');
    expect(screen.getByText('Panel')).toBeInTheDocument();
    expect(screen.getByText('Punto de Venta')).toBeInTheDocument();
    expect(screen.getByText('Reportes')).toBeInTheDocument();
    expect(screen.queryByText('Inventario')).not.toBeInTheDocument();
    expect(screen.queryByText('Usuarios')).not.toBeInTheDocument();
  });

  it('Gerente ve Inventario y Productos; no Punto de Venta ni Usuarios', () => {
    renderConRol('Gerente_De_Inventario');
    expect(screen.getByText('Inventario')).toBeInTheDocument();
    expect(screen.getByText('Productos y Recetas')).toBeInTheDocument();
    expect(screen.queryByText('Punto de Venta')).not.toBeInTheDocument();
    expect(screen.queryByText('Usuarios')).not.toBeInTheDocument();
  });

  it('Administrador ve todos los módulos', () => {
    renderConRol('Administrador');
    for (const label of ['Panel', 'Inventario', 'Productos y Recetas', 'Punto de Venta', 'Reportes', 'Usuarios']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });
});