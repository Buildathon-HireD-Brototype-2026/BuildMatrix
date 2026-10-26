import { AuthLayout } from '../../../components/layout/AuthLayout';
import { CompanyLoginForm } from '../CompanyLoginForm';

export function LoginPage() {
  return (
    <AuthLayout title="Company Login" description="Welcome back. Sign in to your company account.">
      <CompanyLoginForm />
    </AuthLayout>
  );
}
