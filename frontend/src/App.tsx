import { lazy, Suspense } from 'react';
import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CambiarPasswordView } from './components/CambiarPasswordView';

import { LoginView } from './components/LoginView';



import type { Rol } from './types/kurokaze';
import { obtenerToken, obtenerUsuario, rutaPorDefectoRol } from './utils/sesion';

const CartaClienteView = lazy(() => import('./components/CartaClienteView').then(m => ({ default: m.CartaClienteView })));

const AdminLayout = lazy(() => import('./components/admin/AdminLayout').then(m => ({ default: m.AdminLayout })));

const StockPlatosView = lazy(() => import('./components/StockPlatosView').then(m => ({ default: m.StockPlatosView })));

const PanelOperativo = lazy(() => import('./components/PanelOperativo').then(m => ({ default: m.PanelOperativo })));

function RutaProtegida({ children, rol }: { children: ReactNode; rol: Rol }) {
  const token = obtenerToken();
  const usuario = obtenerUsuario();

  if (!token || !usuario) {
    return <Navigate to="/login" replace />;
  }

  if (usuario.debeCambiarPassword) return <Navigate to="/cambiar-password" replace />;

  if (usuario.rol !== rol && usuario.rol !== 'Admin') {
    return <Navigate to={rutaPorDefectoRol(usuario.rol)} replace />;
  }

  return <>{children}</>;
}

export default function App() {
  const usuario = obtenerUsuario();
  const inicio = usuario ? rutaPorDefectoRol(usuario.rol) : '/login';

  return (
    <BrowserRouter>
      <Suspense fallback={<div role="status" className="min-h-screen grid place-items-center">Cargando Kurokaze…</div>}>
      <Routes>
        <Route path="/carta/:qrId" element={<CartaClienteView />} />
        <Route path="/login" element={<LoginView />} />
        <Route path="/cambiar-password" element={<CambiarPasswordView />} />
        <Route
          path="/mesas"
          element={
            <RutaProtegida rol="Mozo">
              <PanelOperativo vista="mesas" />
            </RutaProtegida>
          }
        />
        <Route
          path="/cocina"
          element={
            <RutaProtegida rol="Cocinero">
              <PanelOperativo vista="cocina" />
            </RutaProtegida>
          }
        />
        <Route
          path="/caja"
          element={
            <RutaProtegida rol="Cajero">
              <PanelOperativo vista="caja" />
            </RutaProtegida>
          }
        />
        <Route
          path="/admin"
          element={
            <RutaProtegida rol="Admin">
              <AdminLayout />
            </RutaProtegida>
          }
        />
        <Route path="/cocina/stock" element={<RutaProtegida rol="Cocinero"><StockPlatosView /></RutaProtegida>} />
        <Route path="/admin/trabajadores" element={<RutaProtegida rol="Admin"><AdminLayout /></RutaProtegida>} />
        <Route path="/admin/mesas" element={<RutaProtegida rol="Admin"><AdminLayout /></RutaProtegida>} />
        <Route path="/admin/productos" element={<RutaProtegida rol="Admin"><AdminLayout /></RutaProtegida>} />
        <Route path="/admin/inventario" element={<RutaProtegida rol="Admin"><AdminLayout /></RutaProtegida>} />
        <Route path="/admin/operativo" element={<RutaProtegida rol="Admin"><PanelOperativo vista="admin" /></RutaProtegida>} />
        <Route path="*" element={<Navigate to={inicio} replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}