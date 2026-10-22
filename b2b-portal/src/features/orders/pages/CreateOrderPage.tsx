import { useState, useEffect } from 'react';
import { ArrowLeft, Clock, ShieldAlert, Upload, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile, companyProfileService } from '../../profile/services/companyProfile.service';
import type { CompanyProfile } from '../../profile/types';
import '../../../assets/profile.css';

export function CreateOrderPage() {
  const { session } = useAuth();
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (session?.user && canAccessCompanyProfile(session.user)) {
      companyProfileService.get(session.user)
        .then((p) => setProfile(p))
        .catch((e) => console.error('[CreateOrderPage error]:', e))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [session]);

  const status = (profile?.status || 'onboarding').toLowerCase();
  const isVerified = status === 'verified' || status === 'active';

  if (loading) {
    return (
      <section className="company-profile-state" aria-busy="true">
        <Clock className="spinner" size={28} />
        <p>Checking company verification status...</p>
      </section>
    );
  }

  if (!isVerified) {
    const isUnderReview = status === 'under_review';

    return (
      <>
        <div className="portal-page-heading">
          <div>
            <p className="portal-eyebrow">Transport Orders</p>
            <h1>Create Transport Order</h1>
            <p className="portal-page-description">Request a dedicated freight or commercial transport trip.</p>
          </div>
        </div>

        <section className="company-profile-state" style={{ maxWidth: '640px', margin: '40px auto' }}>
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              background: isUnderReview ? 'rgba(59, 130, 246, 0.15)' : 'rgba(245, 158, 11, 0.15)',
              color: isUnderReview ? '#2563eb' : '#d97706',
              display: 'grid',
              placeItems: 'center',
              marginBottom: '16px',
            }}
          >
            {isUnderReview ? <Clock size={32} /> : <ShieldAlert size={32} />}
          </div>

          <h2 style={{ fontSize: '22px', fontWeight: 700, marginBottom: '8px' }}>
            {isUnderReview ? 'Verification In Progress' : 'Account Verification Required'}
          </h2>

          <p style={{ fontSize: '15px', lineHeight: 1.6, color: 'var(--on-surface-variant)', marginBottom: '24px' }}>
            {isUnderReview
              ? 'Your compliance documents have been submitted and are currently Under Review. Order creation will be enabled as soon as our operations team approves your account.'
              : 'Before creating transport orders, your company must submit statutory KYC and compliance documents for administrative review and approval.'}
          </p>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link to="/" className="company-profile-button secondary">
              <ArrowLeft size={16} />
              Back to Dashboard
            </Link>
            <Link to="/documents" className="company-profile-button">
              <Upload size={16} />
              {isUnderReview ? 'View Submitted Documents' : 'Upload Compliance Documents'}
            </Link>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <div className="portal-page-heading">
        <div>
          <p className="portal-eyebrow">Transport Orders</p>
          <h1>Create Transport Order</h1>
          <p className="portal-page-description">Schedule a freight shipment and dispatch an assigned driver.</p>
        </div>
      </div>

      <section className="company-profile-state" style={{ maxWidth: '640px', margin: '40px auto' }}>
        <CheckCircle2 size={48} color="#059669" />
        <h2 style={{ fontSize: '20px', fontWeight: 700 }}>Company Verified & Ready</h2>
        <p>
          Your account is fully verified. You can book freight consignments, dispatch drivers, and manage recurring trips.
        </p>
        <Link to="/" className="company-profile-button secondary">
          <ArrowLeft size={16} />
          Back to Dashboard
        </Link>
      </section>
    </>
  );
}
