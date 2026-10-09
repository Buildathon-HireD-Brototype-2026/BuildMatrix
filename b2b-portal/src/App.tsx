import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { CompanyHomePage } from './pages/CompanyHomePage';
import { CompanyProfilePage } from './pages/CompanyProfilePage';
import { CompanyDocumentsPage } from './pages/CompanyDocumentsPage';
import { CompanyLayout } from './components/layout/CompanyLayout';
import { companyNavigation } from './components/layout/navigation';
import { NavigationPlaceholderPage } from './pages/NavigationPlaceholderPage';
export function App() {
  const { session } = useAuth();
  return <Routes>
    <Route path="/login" element={session ? <Navigate to="/" replace /> : <LoginPage />} />
    <Route path="/forgot-password" element={session ? <Navigate to="/" replace /> : <ForgotPasswordPage />} />
    <Route path="/reset-password" element={session ? <Navigate to="/" replace /> : <ResetPasswordPage />} />
    <Route element={session ? <CompanyLayout /> : <Navigate to="/login" replace />}>
      <Route path="/" element={<CompanyHomePage />} />
      <Route path="/profile" element={<CompanyProfilePage />} />
      <Route path="/documents" element={<CompanyDocumentsPage />} />
      {companyNavigation.slice(1).flatMap(group => group.items).map(item => <Route key={item.path} path={item.path} element={<NavigationPlaceholderPage />} />)}
    </Route>
    <Route path="*" element={<Navigate to={session ? '/' : '/login'} replace />} />
  </Routes>;
}
