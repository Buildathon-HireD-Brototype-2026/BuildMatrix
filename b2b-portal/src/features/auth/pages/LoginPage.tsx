import { AuthLayout } from '../../../components/layout/AuthLayout';
import { CompanyLoginForm } from '../CompanyLoginForm';

export function LoginPage() {
  return (
    <AuthLayout title="Company Login" description="Sign in to manage your transport orders">
      <CompanyLoginForm />
    </AuthLayout>
  );
}
