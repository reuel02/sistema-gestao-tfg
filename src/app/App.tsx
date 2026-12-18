import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoadingState, ToastProvider } from '../components/ui/StatusFeedback';
import { AuthProvider, useAuth } from '../features/auth/AuthContext';
import { LoginPage } from '../features/auth/LoginPage';
import { UnauthorizedStaffPage } from '../features/auth/UnauthorizedStaffPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { BikeDetailPage } from '../features/motos/BikeDetailPage';
import { MotosListPage } from '../features/motos/MotosListPage';
import { CreateServiceOrderPage } from '../features/oficina/CreateServiceOrderPage';
import { OficinaListPage } from '../features/oficina/OficinaListPage';
import { ServiceOrderDetailPage } from '../features/oficina/ServiceOrderDetailPage';
import { PartDetailPage } from '../features/pecas/PartDetailPage';
import { PecasListPage } from '../features/pecas/PecasListPage';
import { PortalPage } from '../features/portal/PortalPage';
import { AppShell } from './AppShell';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoutes() {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <LoadingState label="Verificando sessão da equipe..." />
      </div>
    );
  }

  if (status === 'misconfigured' || status === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }

  if (status === 'unauthorized_staff') {
    return <UnauthorizedStaffPage />;
  }

  return <AppShell />;
}

function LoginRoute() {
  const { status } = useAuth();
  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <LoadingState label="Carregando..." />
      </div>
    );
  }
  if (status === 'authorized') {
    return <Navigate to="/" replace />;
  }
  if (status === 'unauthorized_staff') {
    return <UnauthorizedStaffPage />;
  }
  return <LoginPage />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            {/* Superfície pública isolada do cliente, sem navegação nem autenticação interna */}
            <Route path="/acompanhar" element={<PortalPage />} />
            <Route path="/portal" element={<PortalPage />} />

            {/* Rotas do painel interno */}
            <Route
              path="/*"
              element={
                <AuthProvider>
                  <Routes>
                    <Route path="/login" element={<LoginRoute />} />
                    <Route element={<ProtectedRoutes />}>
                      <Route index element={<DashboardPage />} />
                      <Route path="motos" element={<MotosListPage />} />
                      <Route path="motos/:id" element={<BikeDetailPage />} />
                      <Route path="pecas" element={<PecasListPage />} />
                      <Route path="pecas/:id" element={<PartDetailPage />} />
                      <Route path="oficina" element={<OficinaListPage />} />
                      <Route path="oficina/nova" element={<CreateServiceOrderPage />} />
                      <Route path="oficina/:id" element={<ServiceOrderDetailPage />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Route>
                  </Routes>
                </AuthProvider>
              }
            />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
