import React from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { PublicRoute } from './PublicRoute';
import { ProtectedRoute } from './ProtectedRoute';
import { AdminLayout } from '../components/layout/AdminLayout';
import { AdminLoginPage } from '../pages/auth/AdminLoginPage';
import { DashboardPage } from '../pages/DashboardPage';
import { UsersPage } from '../pages/users/UsersPage';
import { CompaniesPage } from '../pages/companies/CompaniesPage';
import { DriversPage } from '../pages/drivers/DriversPage';
import { OrdersPage } from '../pages/orders/OrdersPage';
import { TripsPage } from '../pages/trips/TripsPage';
import { ExpensesPage } from '../pages/expenses/ExpensesPage';
import { PayrollPage } from '../pages/payroll/PayrollPage';
import { WalletPage } from '../pages/wallet/WalletPage';
import { InvoicesPage } from '../pages/invoices/InvoicesPage';
import { ReportsPage } from '../pages/reports/ReportsPage';
import { ADMIN_ROUTES } from '../utils/constants';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to={ADMIN_ROUTES.DASHBOARD} replace />,
  },
  {
    element: <PublicRoute />,
    children: [
      {
        path: ADMIN_ROUTES.LOGIN,
        element: <AdminLoginPage />,
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: ADMIN_ROUTES.ROOT,
        element: <AdminLayout />,
        children: [
          {
            index: true,
            element: <Navigate to={ADMIN_ROUTES.DASHBOARD} replace />,
          },
          {
            path: 'dashboard',
            element: <DashboardPage />,
          },
          {
            path: 'users',
            element: <UsersPage />,
          },
          {
            path: 'companies',
            element: <CompaniesPage />,
          },
          {
            path: 'drivers',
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
            path: 'settings',
            element: <UsersPage />,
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
    element: <Navigate to={ADMIN_ROUTES.DASHBOARD} replace />,
  },
]);

export const AppRoutes: React.FC = () => {
  return <RouterProvider router={router} />;
};
