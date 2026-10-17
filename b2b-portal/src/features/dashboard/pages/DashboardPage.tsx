import { useState, useEffect } from 'react';
import { ArrowRight, AlertCircle, Clock, CheckCircle2, ShieldAlert,
         Package, Route, Receipt, Building2, FileText, TrendingUp } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile, companyProfileService } from '../../profile/services/companyProfile.service';
import type { CompanyProfile } from '../../profile/types';

interface QuickCard {
  label: string;
  description: string;
  icon: React.ElementType;
  accent: string;
  links: { label: string; path: string }[];
}

const quickCards: QuickCard[] = [
  {
    label: 'Orders',
    description: 'Create and track transport orders.',
    icon: Package,
    accent: 'qcard-orders',
    links: [
      { label: 'My Orders', path: '/orders' },
      { label: 'Create Order', path: '/orders/create' },
    ],
  },
  {
    label: 'Trips',
    description: 'View trips, details and reports.',
    icon: Route,
    accent: 'qcard-trips',
    links: [
      { label: 'My Trips', path: '/trips' },
      { label: 'Trip Reports', path: '/trips/report' },
    ],
  },
  {
    label: 'Settlements',
    description: 'Manage statements and invoices.',
    icon: Receipt,
    accent: 'qcard-billing',
    links: [
      { label: 'My Statements', path: '/billing/statements' },
      { label: 'My Invoices', path: '/billing/invoices' },
    ],
  },
  {
    label: 'Account',
    description: 'Company profile and documents.',
    icon: Building2,
    accent: 'qcard-account',
    links: [
      { label: 'Company Profile', path: '/profile' },
      { label: 'Company Documents', path: '/documents' },
    ],
  },
];

export function DashboardPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [showGateModal, setShowGateModal] = useState(false);

  useEffect(() => {
    if (session?.user && canAccessCompanyProfile(session.user)) {
      companyProfileService.get(session.user).then(p => { if (p) setProfile(p); })
        .catch(e => console.error('[Dashboard]', e));
    }
  }, [session]);

  const status = (profile?.status || 'onboarding').toLowerCase();
  const isVerified = status === 'verified' || status === 'active';
  const isUnderReview = status === 'under_review';
  const isOnboarding = status === 'onboarding';

  const firstName = session?.user?.name?.split(' ')[0] || 'there';

  const handleOrderLinkClick = (e: React.MouseEvent, path: string) => {
    if ((path === '/orders' || path === '/orders/create') && !isVerified) {
      e.preventDefault();
      setShowGateModal(true);
    }
  };

  return (
    <>
      {/* ── Hero heading ── */}
      <div className="dash-hero">
        <div className="dash-hero-text">
          <p className="portal-eyebrow">
            <TrendingUp size={12} aria-hidden="true" />
            Overview
          </p>
          <h1>Company Dashboard</h1>
          <p className="portal-page-description">
            Welcome back, {firstName}. All your orders, trips, settlements and account — in one place.
          </p>
        </div>
      </div>

      {/* ── Status banner ── */}
      {isOnboarding && (
        <div className="dash-banner dash-banner--warning">
          <span className="dash-banner__icon"><AlertCircle size={18} /></span>
          <div className="dash-banner__body">
            <strong>Action required: complete onboarding</strong>
            <span>Upload statutory compliance documents to enable order booking.</span>
          </div>
          <Link to="/documents" className="dash-banner__cta">Upload Documents</Link>
        </div>
      )}
      {isUnderReview && (
        <div className="dash-banner dash-banner--info">
          <span className="dash-banner__icon"><Clock size={18} /></span>
          <div className="dash-banner__body">
            <strong>Verification under review</strong>
            <span>Your documents have been submitted. Order booking will be enabled once verified.</span>
          </div>
          <Link to="/documents" className="dash-banner__cta dash-banner__cta--ghost">View Documents</Link>
        </div>
      )}
      {isVerified && (
        <div className="dash-banner dash-banner--success">
          <span className="dash-banner__icon"><CheckCircle2 size={18} /></span>
          <div className="dash-banner__body">
            <strong>Verified enterprise account</strong>
            <span>Compliance verified. Full order creation and fleet booking enabled.</span>
          </div>
        </div>
      )}

      {/* ── Quick-link cards ── */}
      <div className="portal-qcard-grid">
        {quickCards.map(({ label, description, icon: Icon, accent, links }) => (
          <section key={label} className={`portal-qcard ${accent}`} aria-label={label}>
            <div className="portal-qcard-header">
              <span className="portal-qcard-icon" aria-hidden="true"><Icon size={18} /></span>
              <div>
                <h2>{label}</h2>
                <p>{description}</p>
              </div>
            </div>
            <ul className="portal-qcard-links">
              {links.map(link => (
                <li key={link.path}>
                  <Link to={link.path} onClick={e => handleOrderLinkClick(e, link.path)}>
                    <span>{link.label}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {/* ── Quick actions strip ── */}
      <div className="dash-quick-actions">
        <p className="dash-quick-actions__label">Quick actions</p>
        <div className="dash-quick-actions__row">
          <Link to="/orders/create" className="dash-action-btn dash-action-btn--primary"
            onClick={e => { if (!isVerified) { e.preventDefault(); setShowGateModal(true); } }}>
            <Package size={16} aria-hidden="true" />
            Create Order
          </Link>
          <Link to="/trips" className="dash-action-btn">
            <Route size={16} aria-hidden="true" />
            View Trips
          </Link>
          <Link to="/billing/statements" className="dash-action-btn">
            <Receipt size={16} aria-hidden="true" />
            Settlements
          </Link>
          <Link to="/billing/invoices" className="dash-action-btn">
            <FileText size={16} aria-hidden="true" />
            Invoices
          </Link>
          <Link to="/profile" className="dash-action-btn">
            <Building2 size={16} aria-hidden="true" />
            Company Profile
          </Link>
        </div>
      </div>

      {/* ── Gate modal ── */}
      {showGateModal && (
        <div className="doc-modal-overlay" role="dialog" aria-modal="true">
          <div className="doc-modal-dialog" style={{ maxWidth: '460px' }}>
            <div className="doc-modal-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldAlert size={18} color="#d97706" />
                Verification Required
              </h3>
            </div>
            <div className="doc-modal-body" style={{ textAlign: 'center', padding: '28px 24px' }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(245,158,11,.12)', color: '#d97706', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}>
                <Clock size={28} />
              </div>
              <h4 style={{ margin: '0 0 8px', fontSize: '17px', fontWeight: 700 }}>
                {isUnderReview ? 'Account Under Review' : 'Complete Onboarding First'}
              </h4>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--on-surface-variant)', lineHeight: 1.6 }}>
                {isUnderReview
                  ? 'Your compliance documents are currently being reviewed. Orders can be created once verified.'
                  : 'Complete compliance onboarding and verification before creating transport orders.'}
              </p>
            </div>
            <div className="doc-modal-footer">
              <button type="button" className="company-profile-button secondary" onClick={() => setShowGateModal(false)}>Cancel</button>
              <button type="button" className="company-profile-button" onClick={() => { setShowGateModal(false); navigate('/documents'); }}>Go to Documents</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export const CompanyHomePage = DashboardPage;
