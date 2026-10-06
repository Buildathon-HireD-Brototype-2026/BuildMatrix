import { AuthLayout } from '../components/layout/AuthLayout';
import { CompanyLoginForm } from '../features/auth/CompanyLoginForm';
export function LoginPage() {
  return <AuthLayout title="Company Login" description="Welcome back. Sign in to your company account."><CompanyLoginForm /></AuthLayout>;
}
