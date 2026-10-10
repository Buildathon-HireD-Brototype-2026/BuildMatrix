import React from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation, RouterProvider } from 'react-router-dom';
import { useAuth } from '../features/auth/hooks/useAuth';
import { AdminLayout } from '../components/layout/AdminLayout';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { DashboardPage } from '../features/dashboard/pages/DashboardPage';
import { CompaniesPage, CompanyDetailsPage } from '../features/companies';
import { DriversPage } from '../features/drivers/pages/DriversPage';
import { OrdersPage } from '../features/orders/pages/OrdersPage';
import { TripsPage } from '../features/trips/pages/TripsPage';
import { ExpensesPage } from '../features/expenses/pages/ExpensesPage';
import { PayrollPage } from '../features/payroll/pages/PayrollPage';
import { WalletPage } from '../features/wallet/pages/WalletPage';
import { InvoicesPage } from '../features/invoices/pages/InvoicesPage';
import { ReportsPage } from '../features/reports/pages/ReportsPage';
import { UsersPage } from '../features/users/pages/UsersPage';
import { SettingsPage } from '../features/settings/pages/SettingsPage';
import { ROUTES } from './config';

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
        element: <LoginPage />,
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
            element: <DashboardPage />,
          },
          {
            path: 'companies',
            element: <CompaniesPage />,
          },
          {
            path: 'companies/:id',
            element: <CompanyDetailsPage />,
          },
          {
            path: 'drivers',
            element: <DriversPage />,
          },
          {
            path: 'kyc',
            element: <DriversPage />,
          },
          {
            path: 'orders',
            element: <OrdersPage />,
          },
          {
            path: 'trips',
            element: <TripsPage />,
          },
          {
            path: 'expenses',
            element: <ExpensesPage />,
          },
          {
            path: 'payroll',
            element: <PayrollPage />,
          },
          {
            path: 'wallet',
            element: <WalletPage />,
          },
          {
            path: 'invoices',
            element: <InvoicesPage />,
          },
          {
            path: 'monthly-statements',
            element: <InvoicesPage />,
          },
          {
            path: 'reports',
            element: <ReportsPage />,
          },
          {
            path: 'users',
            element: <UsersPage />,
          },
          {
            path: 'settings',
            element: <SettingsPage />,
          },
          {
            path: 'help',
            element: <ReportsPage />,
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
