import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowRight,
  AlertCircle,
  Clock,
  CheckCircle2,
  Package,
  Receipt,
  Truck,
  KeyRound,
  RotateCw,
  Search,
  Copy,
  Check,
  FileSpreadsheet,
  ExternalLink,
  MapPin,
  Calendar,
  AlertTriangle,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile, companyProfileService } from '../../profile/services/companyProfile.service';
import {
  companyDashboardApi,
  CompanyDashboardData,
} from '../services/companyDashboardApi';
import type { CompanyProfile } from '../../profile/types';

const initialDashboardData: CompanyDashboardData = {
  totalOrdersCount: 0,
  pendingOrdersCount: 0,
  activeTripsCount: 0,
  completedTripsCount: 0,
  pendingStatementsCount: 0,
  pendingInvoicesCount: 0,
  completedThisMonth: 0,
  unbilledAmount: 0,
  ongoingTrips: [],
  recentOrders: [],
  latestStatement: null,
  latestInvoice: null,
};

type StatusFilterOption = 'ALL' | 'received' | 'accepted' | 'ongoing' | 'completed' | 'rejected';

interface AnimatedCounterProps {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
}

function AnimatedCounter({
  value,
  duration = 850,
  prefix = '',
  suffix = '',
}: AnimatedCounterProps) {
  const [displayValue, setDisplayValue] = useState<number>(0);

  useEffect(() => {
    if (!Number.isFinite(value) || value <= 0) {
      setDisplayValue(0);
      return;
    }

    let startTimestamp: number | null = null;
    let animationFrameId: number;
    const startValue = 0;
    const diff = value - startValue;

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const elapsed = timestamp - startTimestamp;
      const progress = Math.min(elapsed / duration, 1);

      // easeOutCubic: fast initial count, gentle easing at the end
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startValue + diff * easeProgress);

      setDisplayValue(current);

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(step);
      } else {
        setDisplayValue(value);
      }
    };

    animationFrameId = requestAnimationFrame(step);

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [value, duration]);

  return (
    <span className="dash-counter-num">
      {prefix}
      {displayValue.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
}

export function DashboardPage() {
  const { session } = useAuth();

  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [dashboardData, setDashboardData] = useState<CompanyDashboardData>(initialDashboardData);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Search & Filtering for Recent Bookings
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('ALL');

  // Closing OTP Copy Feedback
  const [copiedOtpId, setCopiedOtpId] = useState<number | string | null>(null);

  // Address inspection modal
  const [inspectModal, setInspectModal] = useState<{ title: string; address: string } | null>(null);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (!session?.user || !canAccessCompanyProfile(session.user)) {
      setLoading(false);
      return;
    }

    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const [profileRes, telemetryData] = await Promise.all([
        companyProfileService.get(session.user).catch((e) => {
          console.error('[Dashboard Profile]', e);
          return null;
        }),
        companyDashboardApi.getDashboardData().catch((e) => {
          console.error('[Dashboard Telemetry]', e);
          return null;
        }),
      ]);

      if (profileRes) setProfile(profileRes);
      if (telemetryData) setDashboardData(telemetryData);
    } catch (err: any) {
      console.error('[Dashboard Load]', err);
      setError('Unable to load current operational data. Please check your connection and retry.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [session]);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  // Handle Copy Closing OTP
  const handleCopyOtp = async (tripId: number | string, otp?: string | null) => {
    if (!otp) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(otp);
      }
      setCopiedOtpId(tripId);
      setTimeout(() => {
        setCopiedOtpId((prev) => (prev === tripId ? null : prev));
      }, 2000);
    } catch {
      // Fallback
      setCopiedOtpId(tripId);
      setTimeout(() => setCopiedOtpId(null), 2000);
    }
  };

  // Company and User Display Names
  const companyName = profile?.name || session?.user?.name || 'Corporate Partner';
  const status = (profile?.status || 'active').toLowerCase();
  const isVerified = status === 'verified' || status === 'active';
  const isUnderReview = status === 'under_review';
  const isOnboarding = status === 'onboarding';

  // Filtered Recent Orders
  const filteredOrders = useMemo(() => {
    if (!dashboardData?.recentOrders) return [];
    return dashboardData.recentOrders.filter((order) => {
      // 1. Status Filter
      if (statusFilter !== 'ALL') {
        const isOngoing = order.trip_status === 'ongoing';
        const isCompleted =
          order.trip_status === 'completed' ||
          order.trip_status === 'closed' ||
          order.status === 'completed';

        if (statusFilter === 'ongoing' && !isOngoing) return false;
        if (statusFilter === 'completed' && !isCompleted) return false;
        if (statusFilter !== 'ongoing' && statusFilter !== 'completed' && order.status !== statusFilter) {
          return false;
        }
      }

      // 2. Search Query (order_number, pickup, drop, vehicle)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const refStr = (order.order_number || `ORD-${order.id}`).toLowerCase();
        const pickupStr = (order.pickup_location || '').toLowerCase();
        const dropStr = (order.drop_location || '').toLowerCase();
        const vehicleStr = (order.vehicle_type || '').toLowerCase();

        return (
          refStr.includes(q) ||
          pickupStr.includes(q) ||
          dropStr.includes(q) ||
          vehicleStr.includes(q)
        );
      }

      return true;
    });
  }, [dashboardData?.recentOrders, statusFilter, searchQuery]);

  // Display top 5 recent orders for a compact, clean dashboard layout
  const displayedOrders = useMemo(() => {
    return filteredOrders.slice(0, 5);
  }, [filteredOrders]);

  // 6 Required PRD KPIs
  const kpis = [
    {
      id: 'total-orders',
      label: 'Total Orders',
      value: dashboardData.totalOrdersCount,
      icon: Package,
      accent: 'kpi-indigo',
      description: 'Lifetime bookings',
      path: '/orders',
    },
    {
      id: 'pending-orders',
      label: 'Pending Orders',
      value: dashboardData.pendingOrdersCount,
      icon: Clock,
      accent: 'kpi-amber',
      description: 'Awaiting dispatch',
      path: '/orders',
    },
    {
      id: 'active-trips',
      label: 'Active Trips',
      value: dashboardData.activeTripsCount,
      icon: Truck,
      accent: 'kpi-blue',
      description: 'In-transit dispatches',
      path: '/trips',
    },
    {
      id: 'completed-trips',
      label: 'Completed Trips',
      value: dashboardData.completedTripsCount,
      icon: CheckCircle2,
      accent: 'kpi-emerald',
      description: 'Delivered & completed',
      path: '/trips?status=completed',
    },
    {
      id: 'pending-statements',
      label: 'Pending Statements',
      value: dashboardData.pendingStatementsCount,
      icon: FileSpreadsheet,
      accent: 'kpi-purple',
      description: 'Under verification',
      path: '/billing/statements',
    },
    {
      id: 'pending-invoices',
      label: 'Pending Invoices',
      value: dashboardData.pendingInvoicesCount,
      icon: Receipt,
      accent: 'kpi-rose',
      description: 'Awaiting settlement',
      path: '/billing/invoices',
    },
  ];

  return (
    <div className="dash-container">
      {/* ── 3.A: Modern Executive Header & Company Status ── */}
      <section className="dash-hero-card" aria-label="Company Overview Header">
        <div className="dash-hero-main">
          {/* Top Line: Company Name + Verification Badge + Live Telemetry */}
          <div className="dash-hero-meta-row">
            <div className="dash-hero-company-group">
              <span className="dash-hero-company-name">{companyName}</span>
              {isVerified && (
                <span className="dash-verified-pill" title="Verified enterprise partner">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  <span>Verified Enterprise</span>
                </span>
              )}
            </div>

            <div className="dash-hero-telemetry-group">
              <span className="dash-live-badge">
                <span className="dash-live-dot" aria-hidden="true" />
                Live Operations
              </span>
              <span className="dash-period-badge">
                <Calendar size={13} aria-hidden="true" />
                {new Date().toLocaleDateString('en-IN', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
            </div>
          </div>

          {/* Title & Welcoming Subtext */}
          <div className="dash-hero-title-group">
            <h1 className="dash-title">Company Dashboard</h1>
            <p className="dash-hero-subtitle">
              Live fleet telemetry, delivery closing codes, settlements, and transport orders.
            </p>
          </div>
        </div>

        {/* Action Controls: Refresh & Primary Create Order */}
        <div className="dash-header-actions">
          <button
            type="button"
            className="dash-refresh-btn"
            onClick={() => loadDashboard(true)}
            disabled={isRefreshing || loading}
            aria-label="Refresh dashboard data"
            title="Refresh dashboard metrics"
          >
            <RotateCw size={15} className={isRefreshing ? 'spin-icon' : ''} aria-hidden="true" />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <Link to="/orders/create" className="dash-primary-cta" aria-label="Create New Order">
            <Package size={16} aria-hidden="true" />
            <span>+ Create Order</span>
          </Link>
        </div>
      </section>

      {/* ── Error Banner & Retry State ── */}
      {error && (
        <div className="dash-banner dash-banner--error" role="alert">
          <span className="dash-banner__icon"><AlertTriangle size={18} /></span>
          <div className="dash-banner__body">
            <strong>Operational telemetry temporarily unavailable</strong>
            <span>{error}</span>
          </div>
          <button type="button" className="dash-banner__cta" onClick={() => loadDashboard(true)}>
            Retry
          </button>
        </div>
      )}

      {/* ── Informative Compliance Advisory Banner (Non-blocking per PRD B-01/B-02) ── */}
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
            <span>Corporate documentation submitted and currently being verified by platform administrators.</span>
          </div>
          <Link to="/documents" className="dash-banner__cta dash-banner__cta--ghost">View Documents</Link>
        </div>
      )}

      {/* ── 3.B: 6 Required PRD KPI Cards ── */}
      <section className="dash-kpi-grid" aria-label="Company performance and billing KPIs">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.id}
              to={kpi.path}
              className={`dash-kpi-card ${kpi.accent}`}
              title={`View ${kpi.label}`}
            >
              <div className="dash-kpi-top">
                <span className="dash-kpi-label">{kpi.label}</span>
                <span className="dash-kpi-icon-wrap" aria-hidden="true">
                  <Icon size={18} />
                </span>
              </div>
              <div className="dash-kpi-number">
                {loading ? (
                  <span className="dash-skeleton-val dash-skeleton-shimmer" aria-hidden="true" />
                ) : (
                  <AnimatedCounter value={kpi.value} duration={800} />
                )}
              </div>
              <div className="dash-kpi-footer">
                <span className="dash-kpi-desc">{kpi.description}</span>
                <ArrowRight size={13} className="dash-kpi-arrow" aria-hidden="true" />
              </div>
            </Link>
          );
        })}
      </section>

      {/* ── 3.C: Active Trips & Delivery Closing OTPs (PRD D-09) ── */}
      <section className="dash-card-section" aria-labelledby="active-deliveries-heading">
        <div className="dash-card-header">
          <div>
            <h2 id="active-deliveries-heading" className="dash-card-title">
              <Truck size={19} className="text-blue" aria-hidden="true" />
              Active Trips & Delivery Closing Codes
            </h2>
            <p className="dash-card-subtitle">
              Live in-transit deliveries. Hand over the secure 6-digit closing OTP to your driver upon arrival at destination.
            </p>
          </div>
          <Link to="/trips" className="dash-card-header-link">
            <span>View All Trips</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="dash-deliveries-grid">
            {[1, 2].map((k) => (
              <div key={k} className="dash-delivery-card dash-skeleton-card">
                <div className="dash-delivery-top">
                  <div className="dash-skeleton-line short dash-skeleton-shimmer" />
                  <div className="dash-skeleton-line tiny dash-skeleton-shimmer" />
                </div>
                <div className="dash-skeleton-box route dash-skeleton-shimmer" />
                <div className="dash-skeleton-box specs dash-skeleton-shimmer" />
                <div className="dash-skeleton-box otp dash-skeleton-shimmer" />
              </div>
            ))}
          </div>
        ) : dashboardData.ongoingTrips.length > 0 ? (
          <div className="dash-deliveries-grid">
            {dashboardData.ongoingTrips.map((trip) => {
              const isCopied = copiedOtpId === trip.id;
              const hasOtp = Boolean(trip.closing_otp);

              return (
                <div key={trip.id} className="dash-delivery-card">
                  <div className="dash-delivery-top">
                    <div className="dash-delivery-id-group">
                      <span className="badge-pulse-transit">IN TRANSIT</span>
                      <span className="dash-delivery-ref">
                        Shipment #{trip.trip_number || trip.id}
                      </span>
                    </div>
                    <Link
                      to={`/trips/${encodeURIComponent(String(trip.trip_number || trip.id))}`}
                      className="dash-delivery-view-link"
                    >
                      <span>Track Details</span>
                      <ExternalLink size={13} aria-hidden="true" />
                    </Link>
                  </div>

                  {/* Route Visualizer */}
                  <div className="dash-route-box">
                    <div className="dash-route-point">
                      <span className="dash-route-marker origin" aria-hidden="true" />
                      <div className="dash-route-details">
                        <small>Pickup Point</small>
                        <p title={trip.pickup_location || 'Designated Pickup Hub'}>
                          {trip.pickup_location || 'Designated Pickup Hub'}
                        </p>
                      </div>
                    </div>
                    <div className="dash-route-connector" aria-hidden="true" />
                    <div className="dash-route-point">
                      <span className="dash-route-marker destination" aria-hidden="true" />
                      <div className="dash-route-details">
                        <small>Destination Hub</small>
                        <p title={trip.drop_location || 'Designated Delivery Destination'}>
                          {trip.drop_location || 'Designated Delivery Destination'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Dispatch Metadata */}
                  <div className="dash-delivery-specs">
                    <div className="dash-spec-item">
                      <span className="dash-spec-label">Assigned Driver</span>
                      <span className="dash-spec-value">{trip.driver_name || 'Fleet Operator'}</span>
                    </div>
                    <div className="dash-spec-item">
                      <span className="dash-spec-label">Vehicle Type</span>
                      <span className="dash-spec-value">{trip.vehicle_type || 'Cargo Vehicle'}</span>
                    </div>
                    <div className="dash-spec-item">
                      <span className="dash-spec-label">ETA / Status</span>
                      <span className="dash-spec-value text-blue">
                        {trip.eta
                          ? new Date(trip.eta).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          : 'En Route'}
                      </span>
                    </div>
                  </div>

                  {/* 🔑 PRD D-09 Delivery Closing OTP Badge & Copy Action */}
                  <div className="dash-otp-box">
                    <div className="dash-otp-meta">
                      <span className="dash-otp-title">
                        <KeyRound size={15} className="dash-otp-icon" aria-hidden="true" />
                        Delivery Closing Code (PRD D-09)
                      </span>
                      <span className="dash-otp-help">Required for trip closure</span>
                    </div>

                    <div className="dash-otp-display-row">
                      <span
                        className="dash-otp-code"
                        data-testid={`closing-otp-${trip.id}`}
                        aria-label={`Closing OTP: ${trip.closing_otp || 'Unavailable'}`}
                      >
                        {hasOtp ? trip.closing_otp : 'Pending Dispatch'}
                      </span>

                      {hasOtp && (
                        <button
                          type="button"
                          className={`dash-otp-copy-btn ${isCopied ? 'copied' : ''}`}
                          onClick={() => handleCopyOtp(trip.id, trip.closing_otp)}
                          aria-label="Copy closing code"
                        >
                          {isCopied ? (
                            <>
                              <Check size={14} aria-hidden="true" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy size={14} aria-hidden="true" />
                              <span>Copy Code</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <p className="dash-otp-instruction">
                      Hand over this 6-digit closing code to the driver at destination to confirm cargo inspection and finalize delivery.
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="dash-empty-block">
            <div className="dash-empty-icon-wrap">
              <Truck size={28} aria-hidden="true" />
            </div>
            <h3>No Active Shipments in Transit</h3>
            <p>All scheduled transport dispatches have been delivered. Ready to book your next delivery?</p>
            <Link to="/orders/create" className="dash-action-btn dash-action-btn--primary">
              <Package size={15} aria-hidden="true" />
              + Create New Order
            </Link>
          </div>
        )}
      </section>

      {/* ── 3.D: Recent Bookings & Live Tracking Mini-Table ── */}
      <section className="dash-card-section" aria-labelledby="recent-bookings-heading">
        <div className="dash-card-header">
          <div>
            <h2 id="recent-bookings-heading" className="dash-card-title">
              <Package size={19} className="text-indigo" aria-hidden="true" />
              Recent Orders & Booking Activity
            </h2>
            <p className="dash-card-subtitle">
              Live status tracking, vehicle allocation, and shipment reports for recent orders.
            </p>
          </div>
          <div className="dash-table-header-actions">
            <Link to="/orders" className="dash-card-header-link">
              <span>View All Orders</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Search & Status Filters */}
        <div className="dash-filter-bar">
          <div className="dash-search-input-wrap">
            <Search size={15} className="dash-search-icon" aria-hidden="true" />
            <input
              type="text"
              className="dash-search-input"
              placeholder="Search by order #, pickup, or destination..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search orders"
            />
            {searchQuery && (
              <button
                type="button"
                className="dash-clear-search-btn"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="dash-filter-pills" role="radiogroup" aria-label="Filter orders by status">
            {(
              [
                { label: 'All', value: 'ALL' },
                { label: 'Received', value: 'received' },
                { label: 'Accepted', value: 'accepted' },
                { label: 'In-Transit', value: 'ongoing' },
                { label: 'Delivered', value: 'completed' },
                { label: 'Rejected', value: 'rejected' },
              ] as const
            ).map((filterItem) => (
              <button
                key={filterItem.value}
                type="button"
                className={`dash-filter-pill ${statusFilter === filterItem.value ? 'active' : ''}`}
                onClick={() => setStatusFilter(filterItem.value)}
                role="radio"
                aria-checked={statusFilter === filterItem.value}
              >
                {filterItem.label}
              </button>
            ))}
          </div>
        </div>

        {/* Data Table (Desktop) & Stacked Cards (Mobile) */}
        {loading ? (
          <div className="dash-orders-table-wrapper">
            <table className="dash-orders-table" aria-label="Loading recent transport orders">
              <thead>
                <tr>
                  <th scope="col">Order Ref</th>
                  <th scope="col">Pickup & Drop-off Route</th>
                  <th scope="col">Scheduled Date</th>
                  <th scope="col">Vehicle</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {[1, 2, 3, 4, 5].map((k) => (
                  <tr key={k} className="dash-skeleton-row">
                    <td><span className="dash-skeleton-cell short dash-skeleton-shimmer" /></td>
                    <td><span className="dash-skeleton-cell long dash-skeleton-shimmer" /></td>
                    <td><span className="dash-skeleton-cell medium dash-skeleton-shimmer" /></td>
                    <td><span className="dash-skeleton-cell short dash-skeleton-shimmer" /></td>
                    <td><span className="dash-skeleton-cell badge dash-skeleton-shimmer" /></td>
                    <td><span className="dash-skeleton-cell btn dash-skeleton-shimmer" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : displayedOrders.length > 0 ? (
          <div className="dash-orders-table-wrapper">
            <table className="dash-orders-table" aria-label="Recent transport orders">
              <thead>
                <tr>
                  <th scope="col">Order Ref</th>
                  <th scope="col">Pickup & Drop-off Route</th>
                  <th scope="col">Scheduled Date</th>
                  <th scope="col">Vehicle</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayedOrders.map((order) => {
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

                  const statusBadgeClass = isOngoing
                    ? 'badge-status-ongoing'
                    : isCompleted
                    ? 'badge-status-completed'
                    : order.status === 'accepted'
                    ? 'badge-status-accepted'
                    : order.status === 'rejected'
                    ? 'badge-status-rejected'
                    : 'badge-status-received';

                  return (
                    <tr key={order.id}>
                      <td className="cell-order-ref">
                        <Link to={`/orders/${order.id}`} className="dash-order-ref-link">
                          #{order.order_number || `ORD-${order.id}`}
                        </Link>
                      </td>
                      <td className="cell-route">
                        <div className="dash-route-cell">
                          <button
                            type="button"
                            className="dash-route-text-btn"
                            onClick={() =>
                              setInspectModal({
                                title: `Order #${order.order_number || order.id} Route`,
                                address: `${order.pickup_location} → ${order.drop_location}`,
                              })
                            }
                            title="Click to view full route address"
                          >
                            <span className="route-origin">{order.pickup_location}</span>
                            <span className="route-sep" aria-hidden="true">→</span>
                            <span className="route-dest">{order.drop_location}</span>
                          </button>
                        </div>
                      </td>
                      <td className="cell-date">
                        <div className="dash-date-cell">
                          <span>{order.requested_date}</span>
                          {order.requested_time && (
                            <small>{order.requested_time.slice(0, 5)}</small>
                          )}
                        </div>
                      </td>
                      <td className="cell-vehicle">
                        <span className="dash-vehicle-badge">
                          {order.vehicle_type || 'Commercial Fleet'}
                        </span>
                      </td>
                      <td className="cell-status">
                        <span className={`dash-status-pill ${statusBadgeClass}`}>
                          {displayStatus}
                        </span>
                      </td>
                      <td className="cell-actions">
                        <div className="dash-table-action-btns">
                          <Link to={`/orders/${order.id}`} className="dash-link-action">
                            Details
                          </Link>
                          {isCompleted && (order.trip_number || order.trip_id) && (
                            <Link
                              to={`/trips/report?trip=${encodeURIComponent(
                                String(order.trip_number || order.trip_id),
                              )}`}
                              className="dash-link-action dash-link-action--report"
                              title="Inspect verified trip report"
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
            <div className="dash-table-footer">
              <span className="dash-table-footer-text">
                Showing {displayedOrders.length} of {dashboardData.totalOrdersCount || displayedOrders.length} bookings
              </span>
              <Link to="/orders" className="dash-table-footer-link">
                <span>View All Orders</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="dash-empty-block">
            <Package size={26} className="dash-empty-muted-icon" aria-hidden="true" />
            <p>
              {searchQuery || statusFilter !== 'ALL'
                ? 'No bookings found matching your search or filter criteria.'
                : 'No transport bookings placed yet.'}
            </p>
            {searchQuery || statusFilter !== 'ALL' ? (
              <button
                type="button"
                className="dash-reset-filters-btn"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                }}
              >
                Clear Filters
              </button>
            ) : (
              <Link to="/orders/create" className="dash-action-btn dash-action-btn--primary">
                + Create First Order
              </Link>
            )}
          </div>
        )}
      </section>

      {/* ── 3.E: Statements & Invoices Billing Summary (PRD B-06) ── */}
      <section className="dash-card-section" aria-labelledby="billing-summary-heading">
        <div className="dash-card-header">
          <div>
            <h2 id="billing-summary-heading" className="dash-card-title">
              <Receipt size={19} className="text-purple" aria-hidden="true" />
              Month-End Statements & Tax Invoices
            </h2>
            <p className="dash-card-subtitle">
              Verified monthly freight dossiers and corporate invoices per PRD Section 5.4.
            </p>
          </div>
        </div>

        <div className="dash-billing-split-grid">
          {/* Statement Dossier Card */}
          <div className="dash-billing-card">
            <div className="dash-billing-card-top">
              <div className="dash-billing-icon-wrap statement">
                <FileSpreadsheet size={20} aria-hidden="true" />
              </div>
              <div className="dash-billing-status-wrap">
                {dashboardData.latestStatement ? (
                  <span
                    className={`dash-stmt-badge ${
                      dashboardData.latestStatement.status === 'verified' ||
                      dashboardData.latestStatement.status === 'published'
                        ? 'verified'
                        : 'pending'
                    }`}
                  >
                    {dashboardData.latestStatement.status === 'verified' ||
                    dashboardData.latestStatement.status === 'published'
                      ? '✓ Verified Statement'
                      : 'Verification Pending'}
                  </span>
                ) : (
                  <span className="dash-stmt-badge">Current Cycle</span>
                )}
              </div>
            </div>

            <div className="dash-billing-body">
              <small className="dash-billing-tag">Corporate Freight Statement</small>
              <h4>
                {dashboardData.latestStatement
                  ? `Billing Dossier — ${new Date(
                      dashboardData.latestStatement.year,
                      dashboardData.latestStatement.month - 1,
                    ).toLocaleString('default', { month: 'long', year: 'numeric' })}`
                  : 'Current Billing Month'}
              </h4>
              <div className="dash-billing-numbers">
                <div className="dash-billing-stat">
                  <span className="label">Consolidated Trips</span>
                  <span className="value">
                    {loading ? (
                      <span className="dash-skeleton-val sm dash-skeleton-shimmer" aria-hidden="true" />
                    ) : (
                      <AnimatedCounter
                        value={dashboardData.latestStatement?.total_trips ?? dashboardData.completedThisMonth}
                        duration={750}
                      />
                    )}
                  </span>
                </div>
                <div className="dash-billing-stat">
                  <span className="label">Net Freight</span>
                  <span className="value text-emerald">
                    {loading ? (
                      <span className="dash-skeleton-val sm dash-skeleton-shimmer" aria-hidden="true" />
                    ) : (
                      <AnimatedCounter
                        value={Number(
                          dashboardData.latestStatement?.net_amount ||
                            dashboardData.latestStatement?.total_amount ||
                            dashboardData.unbilledAmount ||
                            0,
                        )}
                        prefix="₹"
                        duration={950}
                      />
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="dash-billing-footer">
              <Link to="/billing/statements" className="dash-billing-link">
                <span>View Monthly Statements</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Tax Invoice Card */}
          <div className="dash-billing-card">
            <div className="dash-billing-card-top">
              <div className="dash-billing-icon-wrap invoice">
                <Receipt size={20} aria-hidden="true" />
              </div>
              <div className="dash-billing-status-wrap">
                {dashboardData.latestInvoice ? (
                  <span
                    className={`dash-inv-badge ${
                      dashboardData.latestInvoice.payment_status === 'paid' ? 'paid' : 'due'
                    }`}
                  >
                    {dashboardData.latestInvoice.payment_status.toUpperCase()}
                  </span>
                ) : (
                  <span className="dash-inv-badge">Tax Invoicing</span>
                )}
              </div>
            </div>

            <div className="dash-billing-body">
              <small className="dash-billing-tag">Official GST Tax Invoice</small>
              <h4>
                {dashboardData.latestInvoice
                  ? `Invoice #${dashboardData.latestInvoice.invoice_number}`
                  : 'Settlement Tax Invoices'}
              </h4>
              <div className="dash-billing-numbers">
                <div className="dash-billing-stat">
                  <span className="label">Pending Invoices</span>
                  <span className="value">
                    {loading ? (
                      <span className="dash-skeleton-val sm dash-skeleton-shimmer" aria-hidden="true" />
                    ) : (
                      <AnimatedCounter value={dashboardData.pendingInvoicesCount} duration={650} />
                    )}
                  </span>
                </div>
                <div className="dash-billing-stat">
                  <span className="label">Total Invoiced</span>
                  <span className="value">
                    {loading ? (
                      <span className="dash-skeleton-val sm dash-skeleton-shimmer" aria-hidden="true" />
                    ) : dashboardData.latestInvoice ? (
                      <AnimatedCounter
                        value={Number(dashboardData.latestInvoice.total_amount)}
                        prefix="₹"
                        duration={950}
                      />
                    ) : (
                      'Settled upon verification'
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="dash-billing-footer">
              <Link to="/billing/invoices" className="dash-billing-link">
                <span>Access Tax Invoices</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Inspect Address Modal ── */}
      {inspectModal && (
        <div
          className="dash-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setInspectModal(null)}
        >
          <div className="dash-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="dash-modal-header">
              <div className="dash-modal-title-group">
                <MapPin size={18} className="text-blue" aria-hidden="true" />
                <h3>{inspectModal.title}</h3>
              </div>
              <button
                type="button"
                className="dash-modal-close-btn"
                onClick={() => setInspectModal(null)}
                aria-label="Close route details"
              >
                <X size={16} />
              </button>
            </div>
            <div className="dash-modal-body">
              <p className="dash-modal-address">{inspectModal.address}</p>
            </div>
            <div className="dash-modal-footer">
              <button
                type="button"
                className="dash-modal-btn"
                onClick={() => setInspectModal(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export const CompanyHomePage = DashboardPage;
