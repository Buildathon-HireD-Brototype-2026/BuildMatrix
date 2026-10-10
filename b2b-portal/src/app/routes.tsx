import React from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/hooks/useAuth';
import { CompanyLayout } from '../components/layout/CompanyLayout';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage';
import { CompanyHomePage } from '../features/dashboard/pages/DashboardPage';
import { CompanyProfilePage, CompanyDocumentsPage } from '../features/profile';
import { CreateOrderPage } from '../features/orders/pages/CreateOrderPage';
import { NavigationPlaceholderPage } from '../components/common/NavigationPlaceholderPage';
import { companyNavigation } from '../components/layout/navigation';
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
        <Route path={ROUTES.AUTH.LOGIN} element={<LoginPage />} />
        <Route path={ROUTES.AUTH.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
        <Route path={ROUTES.AUTH.RESET_PASSWORD} element={<ResetPasswordPage />} />
      </Route>

      <Route
        element={
          <ProtectedRoute>
            <CompanyLayout />
          </ProtectedRoute>
        }
      >
        <Route path={ROUTES.COMPANY.ROOT} element={<CompanyHomePage />} />
        <Route path={ROUTES.COMPANY.DASHBOARD_ALIAS} element={<Navigate to="/" replace />} />
        <Route path={ROUTES.COMPANY.PROFILE} element={<CompanyProfilePage />} />
        <Route path="/documents" element={<CompanyDocumentsPage />} />
        <Route path="/orders/create" element={<CreateOrderPage />} />
        {companyNavigation
          .slice(1)
          .flatMap((group) => group.items)
          .filter((item) => item.path !== '/orders/create')
          .map((item) => (
            <Route key={item.path} path={item.path} element={<NavigationPlaceholderPage />} />
          ))}
      </Route>

      <Route path="*" element={<Navigate to={isAuthenticated ? '/' : '/login'} replace />} />
    </Routes>
  );
};
