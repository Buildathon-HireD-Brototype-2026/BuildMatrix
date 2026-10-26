import { useState, useEffect } from 'react';
import {
  ArrowRight,
  AlertCircle,
  Clock,
  CheckCircle2,
  Package,
  Route,
  Receipt,
  Building2,
  FileText,
  TrendingUp,
  Truck,
  IndianRupee,
  KeyRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile, companyProfileService } from '../../profile/services/companyProfile.service';
import {
  companyDashboardApi,
  CompanyDashboardData,
} from '../services/companyDashboardApi';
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

const initialDashboardData: CompanyDashboardData = {
  activeTripsCount: 0,
  pendingOrdersCount: 0,
  completedThisMonth: 0,
  unbilledAmount: 0,
  ongoingTrips: [],
  recentOrders: [],
  latestStatement: null,
};

export function DashboardPage() {
  const { session } = useAuth();
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [dashboardData, setDashboardData] = useState<CompanyDashboardData>(initialDashboardData);

  useEffect(() => {
    if (session?.user && canAccessCompanyProfile(session.user)) {
      companyProfileService
        .get(session.user)
        .then((p) => {
          if (p) setProfile(p);
        })
        .catch((e) => console.error('[Dashboard profile]', e));

      companyDashboardApi
        .getDashboardData()
        .then((data) => {
          if (data) setDashboardData(data);
        })
        .catch((e) => console.error('[Dashboard telemetry]', e));
    }
  }, [session]);

  const status = (profile?.status || 'active').toLowerCase();
  const isVerified = status === 'verified' || status === 'active';
  const isUnderReview = status === 'under_review';
  const isOnboarding = status === 'onboarding';

  const firstName = session?.user?.name?.split(' ')[0] || 'there';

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
            Welcome back, {firstName}. Live shipment telemetry, delivery closing codes, settlements, and transport orders.
          </p>
        </div>
      </div>

      {/* ── Status banner (Informative, non-blocking per PRD Section 2 & 5.1) ── */}
      {isOnboarding && (
        <div className="dash-banner dash-banner--warning">
          <span className="dash-banner__icon"><AlertCircle size={18} /></span>
          <div className="dash-banner__body">
            <strong>Action recommended: complete compliance profile</strong>
            <span>Upload statutory GST and incorporation documents to keep your enterprise records current.</span>
          </div>
          <Link to="/documents" className="dash-banner__cta">Upload Documents</Link>
        </div>
      )}
      {isUnderReview && (
        <div className="dash-banner dash-banner--info">
          <span className="dash-banner__icon"><Clock size={18} /></span>
          <div className="dash-banner__body">
            <strong>Compliance documents under review</strong>
            <span>Your corporate documentation has been submitted and is currently being verified by platform administrators.</span>
          </div>
          <Link to="/documents" className="dash-banner__cta dash-banner__cta--ghost">View Documents</Link>
        </div>
      )}
      {isVerified && (
        <div className="dash-banner dash-banner--success">
          <span className="dash-banner__icon"><CheckCircle2 size={18} /></span>
          <div className="dash-banner__body">
            <strong>Verified enterprise account</strong>
            <span>Account verified. Priority fleet allocation, live delivery tracking, and monthly settlement enabled.</span>
          </div>
        </div>
      )}

      {/* ── 4 Live Shipment & Financial Metric Cards ── */}
      <section className="dash-metrics-grid" aria-label="Shipment and billing metrics">
        <div className="dash-metric-card">
          <div className="dash-metric-icon dash-metric-icon--ongoing">
            <Truck size={22} aria-hidden="true" />
          </div>
          <div className="dash-metric-content">
            <span className="dash-metric-label">Active In-Transit Shipments</span>
            <span className="dash-metric-value">{dashboardData.activeTripsCount}</span>
            <span className="dash-metric-hint">Currently on the road</span>
          </div>
        </div>

        <div className="dash-metric-card">
          <div className="dash-metric-icon dash-metric-icon--pending">
            <Clock size={22} aria-hidden="true" />
          </div>
          <div className="dash-metric-content">
            <span className="dash-metric-label">Orders Awaiting Dispatch</span>
            <span className="dash-metric-value">{dashboardData.pendingOrdersCount}</span>
            <span className="dash-metric-hint">Received and queued for allocation</span>
          </div>
        </div>

        <div className="dash-metric-card">
          <div className="dash-metric-icon dash-metric-icon--completed">
            <CheckCircle2 size={22} aria-hidden="true" />
          </div>
          <div className="dash-metric-content">
            <span className="dash-metric-label">Delivered This Month</span>
            <span className="dash-metric-value">{dashboardData.completedThisMonth}</span>
            <span className="dash-metric-hint">Successful deliveries</span>
          </div>
        </div>

        <div className="dash-metric-card">
          <div className="dash-metric-icon dash-metric-icon--unbilled">
            <IndianRupee size={22} aria-hidden="true" />
          </div>
          <div className="dash-metric-content">
            <span className="dash-metric-label">Unbilled Freight</span>
            <span className="dash-metric-value">₹{Number(dashboardData.unbilledAmount || 0).toLocaleString('en-IN')}</span>
            <span className="dash-metric-hint">Current billing cycle</span>
          </div>
        </div>
      </section>

      {/* ── Active Deliveries & Closing OTP Handover Card (PRD D-09) ── */}
      {dashboardData.ongoingTrips.length > 0 && (
        <section className="dash-section" aria-labelledby="active-deliveries-heading">
          <div className="dash-section-header">
            <div>
              <h2 id="active-deliveries-heading" className="dash-section-title">
                <Truck size={18} className="text-primary" />
                Active Deliveries & Closing Codes
              </h2>
              <p className="dash-section-subtitle">
                Track in-transit shipments and hand over closing OTPs upon arrival at destination.
              </p>
            </div>
            <Link to="/trips" className="dash-section-link">
              View All Trips <ArrowRight size={14} />
            </Link>
          </div>

          <div className="dash-active-deliveries-grid">
            {dashboardData.ongoingTrips.map((trip) => (
              <div key={trip.id} className="dash-delivery-card">
                <div className="dash-delivery-card-header">
                  <span className="badge-live-pulse">IN TRANSIT</span>
                  <span className="dash-delivery-ref">Shipment #{trip.trip_number || trip.id}</span>
                </div>

                <div className="dash-delivery-route">
                  <div className="route-point">
                    <span className="route-dot origin" />
                    <div className="route-text">
                      <small>Pickup</small>
                      <p>{trip.pickup_location || 'Designated Pickup Hub'}</p>
                    </div>
                  </div>
                  <div className="route-divider" />
                  <div className="route-point">
                    <span className="route-dot destination" />
                    <div className="route-text">
                      <small>Destination</small>
                      <p>{trip.drop_location || 'Designated Delivery Destination'}</p>
                    </div>
                  </div>
                </div>

                <div className="dash-delivery-meta">
                  {trip.driver_name && (
                    <span><strong>Driver:</strong> {trip.driver_name}</span>
                  )}
                  {trip.vehicle_type && (
                    <span><strong>Vehicle:</strong> {trip.vehicle_type}</span>
                  )}
                  <span>
                    <strong>ETA:</strong>{' '}
                    {trip.eta
                      ? new Date(trip.eta).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : 'En Route'}
                  </span>
                </div>

                {/* 🔑 PRD D-09 Closing OTP Badge */}
                <div className="dash-closing-otp-card">
                  <div className="dash-otp-header">
                    <KeyRound size={16} />
                    <span>Delivery Closing Code</span>
                  </div>
                  <div className="dash-otp-code-display" data-testid={`closing-otp-${trip.id}`}>
                    {trip.closing_otp || '------'}
                  </div>
                  <p className="dash-otp-notice">
                    Provide this 6-digit code to your driver upon arrival at destination to finalize delivery.
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Recent Bookings & Live Tracking Mini-Table (PRD B-03) ── */}
      <section className="dash-section" aria-labelledby="recent-orders-heading">
        <div className="dash-section-header">
          <div>
            <h2 id="recent-orders-heading" className="dash-section-title">
              <Package size={18} className="text-primary" />
              Recent Bookings & Live Tracking
            </h2>
            <p className="dash-section-subtitle">
              Summary of recent order requests and live fulfillment status.
            </p>
          </div>
          <div className="dash-section-actions">
            <Link to="/orders/create" className="dash-btn-sm-primary">
              + Create Order
            </Link>
            <Link to="/orders" className="dash-section-link">
              All Orders <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {dashboardData.recentOrders.length > 0 ? (
          <div className="dash-table-container">
            <table className="dash-table" aria-label="Recent bookings">
              <thead>
                <tr>
                  <th>Order Ref</th>
                  <th>Pickup → Drop-off</th>
                  <th>Schedule</th>
                  <th>Vehicle</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {dashboardData.recentOrders.map((order) => {
                  const isOngoing = order.trip_status === 'ongoing';
                  const isCompleted =
                    order.trip_status === 'completed' ||
                    order.trip_status === 'closed' ||
                    order.status === 'completed';

                  const displayStatus = isOngoing
                    ? 'In-Transit'
                    : isCompleted
                    ? 'Delivered'
                    : order.status === 'accepted'
                    ? 'Accepted'
                    : order.status === 'received'
                    ? 'Received'
                    : order.status === 'rejected'
                    ? 'Rejected'
                    : order.status;

                  const badgeClass = isOngoing
                    ? 'status-badge--ongoing'
                    : isCompleted
                    ? 'status-badge--completed'
                    : order.status === 'accepted'
                    ? 'status-badge--accepted'
                    : order.status === 'rejected'
                    ? 'status-badge--rejected'
                    : 'status-badge--received';

                  return (
                    <tr key={order.id}>
                      <td>
                        <span className="order-ref-mono">#{order.order_number || `ORD-${order.id}`}</span>
                      </td>
                      <td>
                        <div className="table-route-cell">
                          <span className="table-route-origin">{order.pickup_location}</span>
                          <span className="table-route-arrow">→</span>
                          <span className="table-route-dest">{order.drop_location}</span>
                        </div>
                      </td>
                      <td>
                        <span className="table-date-cell">
                          {order.requested_date} {order.requested_time ? `• ${order.requested_time.slice(0, 5)}` : ''}
                        </span>
                      </td>
                      <td>{order.vehicle_type || 'Commercial Vehicle'}</td>
                      <td>
                        <span className={`status-badge ${badgeClass}`}>{displayStatus}</span>
                      </td>
                      <td>
                        <div className="table-actions-cell">
                          <Link to={`/orders/${order.id}`} className="dash-action-link">
                            Details
                          </Link>
                          {isCompleted && (order.trip_number || order.trip_id) && (
                            <Link
                              to={`/trips/report?trip=${order.trip_number || order.trip_id}`}
                              className="dash-action-link dash-action-link--report"
                              title="View Trip Report"
                            >
                              Report
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="dash-empty-state">
            <Package size={32} className="dash-empty-icon" />
            <p>No transport bookings placed yet.</p>
            <Link to="/orders/create" className="dash-action-btn dash-action-btn--primary">
              Create Your First Order
            </Link>
          </div>
        )}
      </section>

      {/* ── Month-End Billing & Verified Statements Widget (PRD B-06) ── */}
      {dashboardData.latestStatement && (
        <section className="dash-billing-widget" aria-label="Billing Statement Dossier">
          <div className="dash-billing-widget-content">
            <div className="dash-billing-widget-icon">
              <Receipt size={24} />
            </div>
            <div className="dash-billing-widget-text">
              <span className="dash-billing-eyebrow">
                {dashboardData.latestStatement.status === 'verified' || dashboardData.latestStatement.status === 'published'
                  ? '✓ Verified Statement Available'
                  : 'Current Billing Cycle'}
              </span>
              <h4>
                Billing Dossier —{' '}
                {new Date(dashboardData.latestStatement.year, dashboardData.latestStatement.month - 1).toLocaleString('default', {
                  month: 'long',
                  year: 'numeric',
                })}
              </h4>
              <p>
                {dashboardData.latestStatement.total_trips} trips consolidated • Net Amount:{' '}
                <strong>₹{Number(dashboardData.latestStatement.net_amount || dashboardData.latestStatement.total_amount || 0).toLocaleString('en-IN')}</strong>
              </p>
            </div>
          </div>
          <div className="dash-billing-widget-actions">
            <Link to="/billing/statements" className="dash-btn-outline">
              View Statements
            </Link>
            <Link to="/billing/invoices" className="dash-btn-solid">
              Tax Invoices <ArrowRight size={14} />
            </Link>
          </div>
        </section>
      )}

      {/* ── Quick-link cards (Unblocked direct access per PRD B-01 & B-02) ── */}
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
              {links.map((link) => (
                <li key={link.path}>
                  <Link to={link.path}>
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
          <Link to="/orders/create" className="dash-action-btn dash-action-btn--primary">
            <Package size={16} aria-hidden="true" />
            + Create Order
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
    </>
  );
}

export const CompanyHomePage = DashboardPage;
