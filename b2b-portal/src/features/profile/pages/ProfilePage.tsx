import { ArrowLeft, Building2, Mail, Shield, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';

export function ProfilePage() {
  const { user } = useAuth();

  return (
    <>
      <div className="portal-page-heading">
        <div>
          <p className="portal-eyebrow">Settings</p>
          <h1>Company Profile</h1>
          <p className="portal-page-description">Manage your company account and organization details.</p>
        </div>
      </div>

      <div className="portal-section-grid" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
        <section className="portal-section-card" aria-label="Company Account Information">
          <div className="portal-section-intro">
            <span className="portal-section-icon">
              <Building2 size={24} aria-hidden="true" />
            </span>
            <h2>Organization Details</h2>
            <p>Your verified partner information on HireD B2B Portal.</p>
          </div>

          <div className="account-details" style={{ marginTop: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <User size={18} aria-hidden="true" style={{ color: 'var(--primary)' }} />
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--outline)' }}>Company Name</span>
                <strong>{user?.name || 'Company account'}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '12px' }}>
              <Mail size={18} aria-hidden="true" style={{ color: 'var(--primary)' }} />
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--outline)' }}>Registered Email</span>
                <strong>{user?.email || 'N/A'}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '12px' }}>
              <Shield size={18} aria-hidden="true" style={{ color: 'var(--primary)' }} />
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--outline)' }}>Account Role</span>
                <strong style={{ textTransform: 'capitalize' }}>{user?.role || 'Partner'}</strong>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '24px' }}>
            <Link to="/" className="portal-back-link">
              <ArrowLeft size={16} aria-hidden="true" />
              Back to Dashboard
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
