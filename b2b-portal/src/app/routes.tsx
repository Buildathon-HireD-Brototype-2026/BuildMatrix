import React, { Suspense } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/hooks/useAuth';
import { CompanyLayout } from '../components/layout/CompanyLayout';
import { companyNavigation } from '../components/layout/navigation';
import { ROUTES } from './config';

// Route-level code splitting: pages load on-demand, optimizing initial landing load
const LoginPage = React.lazy(() =>
  import('../features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const ForgotPasswordPage = React.lazy(() =>
  import('../features/auth/pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = React.lazy(() =>
  import('../features/auth/pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const CompanyHomePage = React.lazy(() =>
  import('../features/dashboard/pages/DashboardPage').then((m) => ({ default: m.CompanyHomePage }))
);
const CompanyProfilePage = React.lazy(() =>
  import('../features/profile').then((m) => ({ default: m.CompanyProfilePage }))
);
const CompanyDocumentsPage = React.lazy(() =>
  import('../features/profile').then((m) => ({ default: m.CompanyDocumentsPage }))
);
const CreateOrderPage = React.lazy(() =>
  import('../features/orders/pages/CreateOrderPage').then((m) => ({ default: m.CreateOrderPage }))
);
const OrdersPage = React.lazy(() =>
  import('../features/orders/pages/OrdersPage').then((m) => ({ default: m.OrdersPage }))
);
const OrderDetailsPage = React.lazy(() =>
  import('../features/orders/pages/OrderDetailsPage').then((m) => ({ default: m.OrderDetailsPage }))
);
const EditOrderPage = React.lazy(() =>
  import('../features/orders/pages/EditOrderPage').then((m) => ({ default: m.EditOrderPage }))
);
const TripsPage = React.lazy(() =>
  import('../features/trips/pages/TripsPage').then((m) => ({ default: m.TripsPage }))
);
const TripDetailsPage = React.lazy(() =>
  import('../features/trips/pages/TripDetailsPage').then((m) => ({ default: m.TripDetailsPage }))
);
const StatementsPage = React.lazy(() =>
  import('../features/billing').then((m) => ({ default: m.StatementsPage }))
);
const StatementDetailsPage = React.lazy(() =>
  import('../features/billing').then((m) => ({ default: m.StatementDetailsPage }))
);
const InvoicesPage = React.lazy(() =>
  import('../features/billing').then((m) => ({ default: m.InvoicesPage }))
);
const InvoiceDetailsPage = React.lazy(() =>
  import('../features/billing').then((m) => ({ default: m.InvoiceDetailsPage }))
);
const NavigationPlaceholderPage = React.lazy(() =>
  import('../components/common/NavigationPlaceholderPage').then((m) => ({ default: m.NavigationPlaceholderPage }))
);

const PageLoader: React.FC = () => (
  <div className="portal-loading-screen" role="status" aria-label="Loading page">
    <span className="portal-spinner" />
  </div>
);

const LazyRoute: React.FC<{ component: React.ComponentType }> = ({ component: Component }) => (
  <Suspense fallback={<PageLoader />}>
    <Component />
  </Suspense>
);

export interface PublicRouteProps {
  children?: React.ReactNode;
}

export interface ProtectedRouteProps {
  children?: React.ReactNode;
}

/**
 * Route guard for unauthenticated pages (e.g. login).
 * Redirects to dashboard if already authenticated.
 */
export const PublicRoute: React.FC<PublicRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="portal-loading-screen" role="status" aria-label="Loading authentication">
        <span className="portal-spinner" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={ROUTES.COMPANY.DASHBOARD} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

/**
 * Route guard for authenticated pages (e.g. company portal layout).
 * Redirects to login if unauthenticated.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="portal-loading-screen" role="status" aria-label="Loading authentication">
        <span className="portal-spinner" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.AUTH.LOGIN} state={{ from: location }} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export const AppRoutes: React.FC = () => {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path={ROUTES.AUTH.LOGIN} element={<LazyRoute component={LoginPage} />} />
        <Route path={ROUTES.AUTH.FORGOT_PASSWORD} element={<LazyRoute component={ForgotPasswordPage} />} />
        <Route path={ROUTES.AUTH.RESET_PASSWORD} element={<LazyRoute component={ResetPasswordPage} />} />
      </Route>

      <Route
        element={
          <ProtectedRoute>
            <CompanyLayout />
          </ProtectedRoute>
        }
      >
        <Route path={ROUTES.COMPANY.ROOT} element={<LazyRoute component={CompanyHomePage} />} />
        <Route path={ROUTES.COMPANY.DASHBOARD_ALIAS} element={<Navigate to="/" replace />} />
        <Route path={ROUTES.COMPANY.PROFILE} element={<LazyRoute component={CompanyProfilePage} />} />
        <Route path="/documents" element={<LazyRoute component={CompanyDocumentsPage} />} />
        <Route path="/orders/create" element={<LazyRoute component={CreateOrderPage} />} />
        <Route path="/orders/:orderId/edit" element={<LazyRoute component={EditOrderPage} />} />
        <Route path="/orders/:orderId" element={<LazyRoute component={OrderDetailsPage} />} />
        <Route path="/orders" element={<LazyRoute component={OrdersPage} />} />
        <Route path="/trips" element={<LazyRoute component={TripsPage} />} />
        <Route path="/trips/report" element={<Navigate to="/trips?status=completed" replace />} />
        <Route path="/trips/:tripId" element={<LazyRoute component={TripDetailsPage} />} />
        <Route path="/billing/statements" element={<LazyRoute component={StatementsPage} />} />
        <Route path="/billing/statements/:statementId" element={<LazyRoute component={StatementDetailsPage} />} />
        <Route path="/statements" element={<Navigate to="/billing/statements" replace />} />
        <Route path="/billing/invoices" element={<LazyRoute component={InvoicesPage} />} />
        <Route path="/billing/invoices/:invoiceId" element={<LazyRoute component={InvoiceDetailsPage} />} />
        <Route path="/invoices" element={<Navigate to="/billing/invoices" replace />} />

        {companyNavigation
          .flatMap((group) => group.items)
          .filter(
            (item) =>
              item.path !== '/orders' &&
              item.path !== '/orders/create' &&
              item.path !== '/profile' &&
              item.path !== '/documents' &&
              item.path !== '/trips' &&
              item.path !== '/trips/report' &&
              item.path !== '/billing/statements' &&
              item.path !== '/billing/invoices'
          )
          .map((item) => (
            <Route
              key={item.path}
              path={item.path}
              element={<LazyRoute component={NavigationPlaceholderPage} />}
            />
          ))}
      </Route>

      <Route path="*" element={<Navigate to={isAuthenticated ? '/' : '/login'} replace />} />
    </Routes>
  );
};
