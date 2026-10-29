import React, { Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation, RouterProvider } from 'react-router-dom';
import { useAuth } from '../features/auth/hooks/useAuth';
import { AdminLayout } from '../components/layout/AdminLayout';
import { ROUTES } from './config';

// Route-level code splitting: pages load on-demand, reducing initial bundle by >80%
const LoginPage = React.lazy(() =>
  import('../features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const DashboardPage = React.lazy(() =>
  import('../features/dashboard/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const AuditLogsPage = React.lazy(() =>
  import('../features/dashboard').then((m) => ({ default: m.AuditLogsPage }))
);
const CompaniesPage = React.lazy(() =>
  import('../features/companies').then((m) => ({ default: m.CompaniesPage }))
);
const CompanyDetailsPage = React.lazy(() =>
  import('../features/companies').then((m) => ({ default: m.CompanyDetailsPage }))
);
const DriversPage = React.lazy(() =>
  import('../features/drivers/pages/DriversPage').then((m) => ({ default: m.DriversPage }))
);
const DriverRosterPage = React.lazy(() =>
  import('../features/drivers/pages/DriverRosterPage').then((m) => ({ default: m.DriverRosterPage }))
);
const OrdersPage = React.lazy(() =>
  import('../features/orders/pages/OrdersPage').then((m) => ({ default: m.OrdersPage }))
);
const OrderDetailsPage = React.lazy(() =>
  import('../features/orders/pages/OrderDetailsPage').then((m) => ({ default: m.OrderDetailsPage }))
);
const TripsPage = React.lazy(() =>
  import('../features/trips/pages/TripsPage').then((m) => ({ default: m.TripsPage }))
);
const TripDetailsPage = React.lazy(() =>
  import('../features/trips/pages/TripDetailsPage').then((m) => ({ default: m.TripDetailsPage }))
);
const ExpensesPage = React.lazy(() =>
  import('../features/expenses/pages/ExpensesPage').then((m) => ({ default: m.ExpensesPage }))
);
const ExpenseDetailsPage = React.lazy(() =>
  import('../features/expenses/pages/ExpenseDetailsPage').then((m) => ({ default: m.ExpenseDetailsPage }))
);
const PayrollPage = React.lazy(() =>
  import('../features/payroll/pages/PayrollPage').then((m) => ({ default: m.PayrollPage }))
);
const PayrollDetailsPage = React.lazy(() =>
  import('../features/payroll/pages/PayrollDetailsPage').then((m) => ({ default: m.PayrollDetailsPage }))
);
const WalletPage = React.lazy(() =>
  import('../features/wallet/pages/WalletPage').then((m) => ({ default: m.WalletPage }))
);
const TaxInvoicesPage = React.lazy(() =>
  import('../features/invoices/pages/TaxInvoicesPage').then((m) => ({ default: m.TaxInvoicesPage }))
);
const InvoicesPage = React.lazy(() =>
  import('../features/invoices/pages/InvoicesPage').then((m) => ({ default: m.InvoicesPage }))
);
const StatementDetailsPage = React.lazy(() =>
  import('../features/invoices/pages/StatementDetailsPage').then((m) => ({ default: m.StatementDetailsPage }))
);
const ReportsPage = React.lazy(() =>
  import('../features/reports/pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const UsersPage = React.lazy(() =>
  import('../features/users/pages/UsersPage').then((m) => ({ default: m.UsersPage }))
);
const SettingsPage = React.lazy(() =>
  import('../features/settings/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const PageLoader: React.FC = () => (
  <div
    className="min-h-[55vh] flex flex-col items-center justify-center p-6 text-center select-none"
    role="status"
    aria-label="Loading console"
  >
    <div className="relative mb-5 flex items-center justify-center">
      {/* Outer pulsing ring */}
      <div className="absolute w-16 h-16 rounded-2xl bg-primary/20 animate-ping opacity-60" />
      {/* Inner glass brand container */}
      <div className="relative w-14 h-14 rounded-2xl bg-surface-container border border-primary/30 flex items-center justify-center shadow-lg shadow-primary/10">
        <span className="material-symbols-outlined text-[26px] text-primary animate-pulse">
          local_shipping
        </span>
      </div>
    </div>
    <div className="flex flex-col items-center gap-1">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold tracking-wide text-on-surface">HireD Logistics Console</span>
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
          OPS
        </span>
      </div>
      <p className="text-xs text-on-surface-variant">Connecting live fleet telemetry…</p>
    </div>
    {/* Micro progress indicator */}
    <div className="w-44 h-1 rounded-full bg-surface-container-high mt-4 overflow-hidden relative">
      <div className="absolute inset-0 bg-gradient-to-r from-primary via-indigo-500 to-sky-400 admin-skeleton-shimmer" />
    </div>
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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={ROUTES.ADMIN.DASHBOARD} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

/**
 * Route guard for authenticated pages (e.g. admin command center).
 * Redirects to login if unauthenticated.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.AUTH.LOGIN} state={{ from: location }} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export const router = createBrowserRouter([
  {
    path: ROUTES.ROOT,
    element: <Navigate to={ROUTES.ADMIN.DASHBOARD} replace />,
  },
  {
    element: <PublicRoute />,
    children: [
      {
        path: ROUTES.AUTH.LOGIN,
        element: <LazyRoute component={LoginPage} />,
      },
      {
        path: ROUTES.ADMIN.LOGIN,
        element: <Navigate to={ROUTES.AUTH.LOGIN} replace />,
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: ROUTES.ADMIN.ROOT,
        element: <AdminLayout />,
        children: [
          {
            index: true,
            element: <Navigate to={ROUTES.ADMIN.DASHBOARD} replace />,
          },
          {
            path: 'dashboard',
            element: <LazyRoute component={DashboardPage} />,
          },
          {
            path: 'audit-logs',
            element: <LazyRoute component={AuditLogsPage} />,
          },
          {
            path: 'companies',
            element: <LazyRoute component={CompaniesPage} />,
          },
          {
            path: 'companies/:id',
            element: <LazyRoute component={CompanyDetailsPage} />,
          },
          {
            path: 'drivers',
            element: <LazyRoute component={DriversPage} />,
          },
          {
            path: 'drivers/:id',
            element: <LazyRoute component={DriversPage} />,
          },
          {
            path: 'drivers/:driverId/wallet',
            element: <LazyRoute component={WalletPage} />,
          },
          {
            path: 'driver-wallet',
            element: <Navigate to="/admin/wallet" replace />,
          },
          {
            path: 'kyc',
            element: <LazyRoute component={DriversPage} />,
          },
          {
            path: 'roster',
            element: <LazyRoute component={DriverRosterPage} />,
          },
          {
            path: 'orders',
            element: <LazyRoute component={OrdersPage} />,
          },
          {
            path: 'orders/:id',
            element: <LazyRoute component={OrderDetailsPage} />,
          },
          {
            path: 'trips',
            element: <LazyRoute component={TripsPage} />,
          },
          {
            path: 'trips/:id',
            element: <LazyRoute component={TripDetailsPage} />,
          },
          {
            path: 'expenses',
            element: <LazyRoute component={ExpensesPage} />,
          },
          {
            path: 'expenses/:id',
            element: <LazyRoute component={ExpenseDetailsPage} />,
          },
          {
            path: 'payroll',
            element: <LazyRoute component={PayrollPage} />,
          },
          {
            path: 'payroll/:id',
            element: <LazyRoute component={PayrollDetailsPage} />,
          },
          {
            path: 'wallet',
            element: <LazyRoute component={WalletPage} />,
          },
          {
            path: 'invoices',
            element: <LazyRoute component={TaxInvoicesPage} />,
          },
          {
            path: 'invoices/:id',
            element: <LazyRoute component={TaxInvoicesPage} />,
          },
          {
            path: 'monthly-statements',
            element: <LazyRoute component={InvoicesPage} />,
          },
          {
            path: 'monthly-statements/:id',
            element: <LazyRoute component={StatementDetailsPage} />,
          },
          {
            path: 'reports',
            element: <LazyRoute component={ReportsPage} />,
          },
          {
            path: 'users',
            element: <LazyRoute component={UsersPage} />,
          },
          {
            path: 'settings',
            element: <LazyRoute component={SettingsPage} />,
          },
          {
            path: 'help',
            element: <LazyRoute component={ReportsPage} />,
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to={ROUTES.ADMIN.DASHBOARD} replace />,
  },
]);

export const AppRoutes: React.FC = () => {
  return <RouterProvider router={router} />;
};
