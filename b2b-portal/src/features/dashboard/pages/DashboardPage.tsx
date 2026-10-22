import { useState, useEffect } from 'react';
import { ArrowRight, Plus, AlertCircle, Clock, CheckCircle2, ShieldAlert } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { companyNavigation } from '../../../components/layout/navigation';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile, companyProfileService } from '../../profile/services/companyProfile.service';
import type { CompanyProfile } from '../../profile/types';

export function DashboardPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [showGateModal, setShowGateModal] = useState(false);

  useEffect(() => {
    if (session?.user && canAccessCompanyProfile(session.user)) {
      companyProfileService.get(session.user).then((p) => {
        if (p) setProfile(p);
      }).catch((e) => {
        console.error('[Dashboard profile load error]:', e);
      });
    }
  }, [session]);

  const status = (profile?.status || 'onboarding').toLowerCase();
  const isVerified = status === 'verified' || status === 'active';
  const isUnderReview = status === 'under_review';
  const isOnboarding = status === 'onboarding';

  const handleCreateOrderClick = (e: React.MouseEvent) => {
    if (!isVerified) {
      e.preventDefault();
      setShowGateModal(true);
    }
  };

  return (
    <>
      <div className="portal-page-heading">
        <div>
          <p className="portal-eyebrow">Dashboard</p>
          <h1>Company Dashboard</h1>
          <p className="portal-page-description">Your orders, trips, and billing in one place.</p>
        </div>
        <Link
          to="/orders/create"
          className="portal-create-order"
          onClick={handleCreateOrderClick}
          style={!isVerified ? { opacity: 0.85, cursor: 'pointer' } : undefined}
        >
          <Plus size={18} aria-hidden="true" />
          Create Order
        </Link>
      </div>

      {/* Onboarding & Verification Lifecycle Status Banner */}
      {isOnboarding && (
        <div
          className="doc-status-banner onboarding"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '24px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <AlertCircle size={24} style={{ flexShrink: 0 }} />
            <div>
              <h3 style={{ margin: '0 0 2px' }}>Action Required: Account in Onboarding</h3>
              <p style={{ margin: 0 }}>
                Please upload statutory compliance documents to submit your account for verification and enable order booking.
              </p>
            </div>
          </div>
          <Link to="/documents" className="company-profile-button" style={{ whiteSpace: 'nowrap' }}>
            Upload Documents
          </Link>
        </div>
      )}

      {isUnderReview && (
        <div
          className="doc-status-banner under_review"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '24px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <Clock size={24} style={{ flexShrink: 0 }} />
            <div>
              <h3 style={{ margin: '0 0 2px' }}>Verification Under Review</h3>
              <p style={{ margin: 0 }}>
                Your compliance documents have been submitted and are under review. Order booking will be enabled once verified.
              </p>
            </div>
          </div>
          <Link to="/documents" className="company-profile-button secondary" style={{ whiteSpace: 'nowrap' }}>
            View Documents
          </Link>
        </div>
      )}

      {isVerified && (
        <div
          className="doc-status-banner verified"
          style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '24px' }}
        >
          <CheckCircle2 size={22} style={{ flexShrink: 0 }} />
          <div>
            <h3 style={{ margin: '0 0 2px' }}>Verified Enterprise Account</h3>
            <p style={{ margin: 0 }}>Your compliance records are verified. Full order creation and fleet booking are enabled.</p>
          </div>
        </div>
      )}

      <div className="portal-section-grid">
        {companyNavigation.slice(1).map(({ label, icon: Icon, description, items }) => (
          <section
            key={label}
            className={`portal-section-card portal-section-${label.toLowerCase()}`}
            aria-label={label}
          >
            <div className="portal-section-intro">
              <span className="portal-section-icon">
                <Icon size={24} aria-hidden="true" />
              </span>
              <h2>{label}</h2>
              <p>{description}</p>
            </div>
            <ul className="portal-section-links">
              {items.map((item) => (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    onClick={(e) => {
                      if (item.path === '/orders/create' && !isVerified) {
                        e.preventDefault();
                        setShowGateModal(true);
                      }
                    }}
                  >
                    <span>{item.label}</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {/* Verification Gate Modal */}
      {showGateModal && (
        <div className="doc-modal-overlay" role="dialog" aria-modal="true">
          <div className="doc-modal-dialog" style={{ maxWidth: '480px' }}>
            <div className="doc-modal-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldAlert size={20} color="#d97706" />
                Verification Required
              </h3>
            </div>
            <div className="doc-modal-body" style={{ textAlign: 'center', padding: '28px 24px' }}>
              <div
                style={{
                  width: '60px',
                  height: '60px',
                  borderRadius: '50%',
                  background: 'rgba(245, 158, 11, 0.15)',
                  color: '#d97706',
                  display: 'grid',
                  placeItems: 'center',
                  margin: '0 auto 16px',
                }}
              >
                <Clock size={32} />
              </div>
              <h4 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 700 }}>
                {isUnderReview ? 'Account Under Review' : 'Complete Onboarding First'}
              </h4>
              <p style={{ margin: 0, fontSize: '14px', color: 'var(--on-surface-variant)', lineHeight: 1.6 }}>
                {isUnderReview
                  ? 'Your compliance documents have been submitted and are currently being reviewed by our team. Orders can only be created once your company is verified.'
                  : 'Company accounts must complete compliance document onboarding and verification before creating transport orders.'}
              </p>
            </div>
            <div className="doc-modal-footer">
              <button
                type="button"
                className="company-profile-button secondary"
                onClick={() => setShowGateModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="company-profile-button"
                onClick={() => {
                  setShowGateModal(false);
                  navigate('/documents');
                }}
              >
                Go to Documents
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export const CompanyHomePage = DashboardPage;
