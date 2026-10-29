import axios from 'axios';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  Copy,
  FileText,
  IndianRupee,
  LoaderCircle,
  MapPin,
  Navigation,
  RefreshCw,
  Route,
  Search,
  SearchX,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile } from '../../profile/services/companyProfile.service';
import { companyTripsService } from '../services/companyTrips.service';
import type { CompanyTrip } from '../types';
import { TripStatusBadge } from '../components/TripStatusBadge';
import { errorMessage } from '../../../utils/errors';
import '../../../assets/orders-list.css';
import '../../../assets/trips.css';

type TripsState =
  | { status: 'loading' }
  | { status: 'ready'; trips: CompanyTrip[] }
  | { status: 'error'; message: string };

function formatScheduleDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
    }
  } catch {
    // fallback
  }
  return String(dateStr).slice(0, 10);
}

function formatDuration(mins?: number | null): string | null {
  if (!mins || mins <= 0) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function formatEta(dateStr?: string | Date | null): string | null {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const hours = String(d.getHours()).padStart(2, '0');
      const mins = String(d.getMinutes()).padStart(2, '0');
      return `${hours}:${mins}`;
    }
  } catch {
    // fallback
  }
  return null;
}

function getInitials(name?: string): string {
  if (!name) return 'DR';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function Heading() {
  return (
    <div className="portal-page-heading">
      <div>
        <p className="portal-eyebrow">Fleet Operations</p>
        <h1>My Trips</h1>
        <p className="portal-page-description">
          Monitor real-time route execution, assigned driver details, vehicle tracking, and milestone completions.
        </p>
      </div>
    </div>
  );
}

export function TripsPage() {
  const { session } = useAuth();

  if (!session || !canAccessCompanyProfile(session.user)) {
    return (
      <>
        <Heading />
        <section className="company-orders-state" aria-labelledby="trips-unavailable">
          <CircleAlert size={32} aria-hidden="true" />
          <h2 id="trips-unavailable">Company trips unavailable</h2>
          <p>Sign in with a verified corporate account linked to a company to view your trips.</p>
        </section>
      </>
    );
  }

  return (
    <TripsContent
      key={`${session.user.id}:${session.user.company_id}:${session.accessToken}`}
      companyId={session.user.company_id}
    />
  );
}

function TripsContent({ companyId }: { companyId: number }) {
  const [searchParams] = useSearchParams();
  const [state, setState] = useState<TripsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // Filters & Search
  const [statusFilter, setStatusFilter] = useState<'all' | 'ongoing' | 'assigned' | 'unassigned' | 'closed' | 'completed' | 'cancelled'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 6;

  useEffect(() => {
    if (searchParams.get('status') === 'completed' || searchParams.get('status') === 'closed') setStatusFilter('completed');
  }, [searchParams]);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });

    companyTripsService
      .list(controller.signal)
      .then((trips) => {
        if (controller.signal.aborted) return;
        // Verify company isolation
        const foreignTrip = trips.find((t) => t.company_id != null && Number(t.company_id) !== companyId);
        if (foreignTrip) {
          throw new Error('Received trips belonging to another company. Please re-authenticate.');
        }
        setState({ status: 'ready', trips });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const isUnauthorized =
          (axios.isAxiosError(error) && error.response?.status === 401) ||
          (error instanceof Error &&
            (error.message.includes('Session expired') ||
              error.message.toLowerCase().includes('unauthorized')));
        if (isUnauthorized) return;
        setState({ status: 'error', message: errorMessage(error) });
      });

    return () => controller.abort();
  }, [attempt, companyId]);

  function refresh() {
    setState({ status: 'loading' });
    setAttempt((v) => v + 1);
  }

  // Calculate Metrics
  const metrics = useMemo(() => {
    if (state.status !== 'ready') {
      return { total: 0, ongoing: 0, assigned: 0, unassigned: 0, completed: 0, cancelled: 0 };
    }
    const total = state.trips.length;
    let ongoing = 0;
    let assigned = 0;
    let unassigned = 0;
    let completed = 0;
    let cancelled = 0;

    state.trips.forEach((t) => {
      const s = (t.status || '').toLowerCase();
      if (s === 'ongoing' || s === 'at_risk' || s === 'on_time') ongoing++;
      else if (s === 'assigned' || s === 'scheduled') assigned++;
      else if (s === 'unassigned') unassigned++;
      else if (s === 'completed' || s === 'closed') completed++;
      else if (s === 'cancelled') cancelled++;
    });

    return { total, ongoing, assigned, unassigned, completed, cancelled };
  }, [state]);

  // Filter & Search
  const filteredTrips = useMemo(() => {
    if (state.status !== 'ready') return [];

    return state.trips.filter((trip) => {
      // Status filter
      if (statusFilter !== 'all') {
        const s = (trip.status || '').toLowerCase();
        if (statusFilter === 'ongoing') {
          if (s !== 'ongoing' && s !== 'at_risk' && s !== 'on_time') return false;
        } else if (statusFilter === 'assigned') {
          if (s !== 'assigned' && s !== 'scheduled') return false;
        } else if (statusFilter === 'closed' || statusFilter === 'completed') {
          if (s !== 'closed' && s !== 'completed') return false;
        } else if (s !== statusFilter) {
          return false;
        }
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const tripNum = (trip.trip_number || `TRP-${trip.id}`).toLowerCase();
        const orderNum = (trip.order_number || `ORD-${trip.order_id}`).toLowerCase();
        const driverName = (trip.driver_name || '').toLowerCase();
        const pickup = (trip.pickup_location || '').toLowerCase();
        const drop = (trip.drop_location || '').toLowerCase();

        return (
          tripNum.includes(q) ||
          orderNum.includes(q) ||
          driverName.includes(q) ||
          pickup.includes(q) ||
          drop.includes(q)
        );
      }

      return true;
    });
  }, [state, statusFilter, searchQuery]);

  // Pagination
  const totalPages = Math.ceil(filteredTrips.length / PAGE_SIZE) || 1;
  const paginatedTrips = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredTrips.slice(start, start + PAGE_SIZE);
  }, [filteredTrips, page, PAGE_SIZE]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, searchQuery]);

  return (
    <>
      <Heading />

      {/* KPI Cards Row */}
      <div className="trips-kpi-grid">
        <div className="trips-kpi-card">
          <div className="trips-kpi-card-header">
            <span>Total Trips</span>
            <Route size={16} />
          </div>
          <div className="trips-kpi-value">{metrics.total}</div>
          <div className="trips-kpi-subtitle">Lifetime corporate trips</div>
        </div>

        <div className="trips-kpi-card is-live">
          <div className="trips-kpi-card-header">
            <span>In Transit</span>
            <Navigation size={16} />
          </div>
          <div className="trips-kpi-value">{metrics.ongoing}</div>
          <div className="trips-kpi-subtitle">Live on the road now</div>
        </div>

        <div className="trips-kpi-card">
          <div className="trips-kpi-card-header">
            <span>Scheduled</span>
            <Clock size={16} />
          </div>
          <div className="trips-kpi-value">{metrics.assigned}</div>
          <div className="trips-kpi-subtitle">Driver assigned & ready</div>
        </div>

        <div className="trips-kpi-card">
          <div className="trips-kpi-card-header">
            <span>Pending Driver</span>
            <UserCheck size={16} />
          </div>
          <div className="trips-kpi-value">{metrics.unassigned}</div>
          <div className="trips-kpi-subtitle">Matching closest driver</div>
        </div>

        <div className="trips-kpi-card">
          <div className="trips-kpi-card-header">
            <span>Completed</span>
            <CalendarDays size={16} />
          </div>
          <div className="trips-kpi-value">{metrics.completed}</div>
          <div className="trips-kpi-subtitle">Successfully delivered</div>
        </div>
      </div>

      {/* Loading State */}
      {state.status === 'loading' && (
        <section className="company-orders-state" aria-busy="true" aria-label="Loading trips">
          <LoaderCircle className="spinner" size={28} aria-hidden="true" />
          <p role="status">Loading company trips...</p>
          <div className="company-orders-skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </section>
      )}

      {/* Error State */}
      {state.status === 'error' && (
        <section className="company-orders-state" aria-labelledby="trips-error-heading">
          <CircleAlert size={32} aria-hidden="true" />
          <h2 id="trips-error-heading">Couldn't load your trips</h2>
          <p role="alert">{state.message}</p>
          <button type="button" className="company-orders-button" onClick={refresh}>
            <RefreshCw size={16} aria-hidden="true" />
            Try again
          </button>
        </section>
      )}

      {/* Ready State */}
      {state.status === 'ready' && (
        <>
          {/* Toolbar: Filter Tabs + Search */}
          <div className="trips-toolbar">
            <div className="trips-filter-tabs" role="tablist" aria-label="Filter trips by status">
              {(
                [
                  { id: 'all', label: 'All Trips', count: metrics.total },
                  { id: 'ongoing', label: 'In Transit', count: metrics.ongoing },
                  { id: 'assigned', label: 'Scheduled', count: metrics.assigned },
                  { id: 'unassigned', label: 'Pending Driver', count: metrics.unassigned },
                  { id: 'completed', label: 'Completed', count: metrics.completed },
                  { id: 'cancelled', label: 'Cancelled', count: metrics.cancelled },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`trips-tab-btn${statusFilter === tab.id ? ' is-active' : ''}`}
                >
                  <span>{tab.label}</span>
                  <span className="trips-tab-count">{tab.count}</span>
                </button>
              ))}
            </div>

            <div className="trips-search-bar">
              <Search size={16} aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search trip #, order #, driver, route..."
                className="trips-search-input"
                aria-label="Search trips"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="trips-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="trips-summary-bar">
            <p className="trips-summary-text">
              {searchQuery.trim()
                ? `${filteredTrips.length} of ${metrics.total} ${metrics.total === 1 ? 'trip' : 'trips'}`
                : `${metrics.total} ${metrics.total === 1 ? 'trip' : 'trips'}`}
              <span>Latest first</span>
            </p>
            {(searchQuery.trim() || statusFilter !== 'all') && (
              <button
                type="button"
                className="orders-reset-filters-btn"
                onClick={() => {
                  setStatusFilter('all');
                  setSearchQuery('');
                }}
              >
                Clear all filters
              </button>
            )}
          </div>

          {/* Trips List / Empty State */}
          {filteredTrips.length === 0 ? (
            <section className="company-orders-state is-empty-filter" aria-labelledby="trips-empty-heading">
              <SearchX size={36} aria-hidden="true" />
              <h2 id="trips-empty-heading">No trips found</h2>
              <p>
                {searchQuery || statusFilter !== 'all'
                  ? 'No trips matched your search and filter criteria.'
                  : 'You have no trips scheduled or in transit yet.'}
              </p>
              {(searchQuery || statusFilter !== 'all') && (
                <button
                  type="button"
                  className="company-orders-button"
                  onClick={() => {
                    setStatusFilter('all');
                    setSearchQuery('');
                  }}
                >
                  Clear filters
                </button>
              )}
            </section>
          ) : (
            <ul className="company-orders-list" aria-label="Company trips list">
              {paginatedTrips.map((trip) => (
                <li key={trip.id}>
                  <TripCard trip={trip} />
                </li>
              ))}
            </ul>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <nav className="company-orders-pagination" aria-label="Trip list pagination">
              <button
                type="button"
                className="company-orders-button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft size={16} aria-hidden="true" />
                Previous
              </button>
              <p>
                Page {page} of {totalPages}
              </p>
              <button
                type="button"
                className="company-orders-button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}
    </>
  );
}

function TripCard({ trip }: { trip: CompanyTrip }) {
  const [copied, setCopied] = useState(false);
  const tripRef = trip.trip_number || `TRP-${trip.id}`;
  const orderRef = trip.order_number || (trip.order_id ? `ORD-${trip.order_id}` : null);
  const fare = Number(trip.trip_amount || 0);
  const durationStr = formatDuration(trip.estimated_duration_minutes);
  const statusNorm = (trip.status || '').toLowerCase();

  function copyTripRef(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard?.writeText(String(tripRef));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const schedDate = formatScheduleDate(trip.scheduled_at || trip.requested_date || trip.created_at);
  const schedTime = trip.requested_time
    ? ` at ${String(trip.requested_time).slice(0, 5)}`
    : trip.scheduled_at && !trip.requested_date
    ? ` at ${new Date(trip.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : '';

  return (
    <article className={`company-order-card is-trip-${statusNorm}`} aria-labelledby={`trip-${trip.id}-heading`}>
      {/* Header */}
      <div className="company-order-heading">
        <div className="order-heading-primary">
          <div className="trip-id-badge-wrap">
            <span className="order-icon-badge" aria-hidden="true">
              <Route size={18} />
            </span>
            <h2 id={`trip-${trip.id}-heading`}>
              <Link to={`/trips/${tripRef}`} className="company-order-title-link">
                Trip #{tripRef}
              </Link>
            </h2>
            <button
              type="button"
              className="order-copy-chip"
              onClick={copyTripRef}
              title="Copy Trip Reference"
              aria-label={`Copy trip ID ${tripRef}`}
            >
              {copied ? (
                <>
                  <Check size={12} className="text-success" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy size={12} aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          {orderRef && (
            <Link to={`/orders/${orderRef}`} className="trip-linked-order-pill" title="View linked order">
              <FileText size={12} aria-hidden="true" />
              <span>Order #{orderRef}</span>
            </Link>
          )}
        </div>

        <div className="company-order-heading-actions">
          <TripStatusBadge status={trip.status} />
          <Link
            to={`/trips/${tripRef}`}
            className="company-orders-button company-order-view-btn"
            aria-label={`View details for Trip #${tripRef}`}
          >
            <span>{(statusNorm === 'completed' || statusNorm === 'closed') ? 'View Trip Report' : 'Track & Details'}</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Visual Connected Journey Track */}
      <div className="company-order-journey-track">
        <div className="journey-stop is-pickup">
          <div className="journey-node">
            <span className="journey-dot is-pickup" aria-hidden="true" />
            <span className="journey-connector" aria-hidden="true" />
          </div>
          <div className="journey-info">
            <span className="journey-label">
              <MapPin size={13} aria-hidden="true" />
              Origin Pickup
            </span>
            <p className="journey-address">{trip.pickup_location || 'Address pending'}</p>
          </div>
        </div>

        <div className="journey-stop is-drop">
          <div className="journey-node">
            <span className="journey-dot is-drop" aria-hidden="true" />
          </div>
          <div className="journey-info">
            <span className="journey-label">
              <MapPin size={13} aria-hidden="true" />
              Final Destination
            </span>
            <p className="journey-address">{trip.drop_location || 'Address pending'}</p>
          </div>
        </div>
      </div>

      {/* Logistics & Specifications Grid */}
      <div className="company-order-meta-grid">
        <div className="order-spec-card">
          <CalendarDays size={16} className="order-spec-icon" aria-hidden="true" />
          <div>
            <span className="order-spec-label">Scheduled departure</span>
            <span className="order-spec-value">
              {schedDate}
              {schedTime}
            </span>
          </div>
        </div>

        <div className="order-spec-card is-driver">
          <UserCheck size={16} className="order-spec-icon" aria-hidden="true" />
          <div>
            <span className="order-spec-label">Assigned Driver</span>
            {trip.driver_name ? (
              <div className="trip-card-driver-chip">
                <span className="trip-card-driver-avatar">{getInitials(trip.driver_name)}</span>
                <div className="trip-card-driver-meta">
                  <span className="trip-card-driver-name">{trip.driver_name}</span>
                </div>
              </div>
            ) : (
              <span className="order-spec-value is-pending">Awaiting driver allocation</span>
            )}
          </div>
        </div>

        <div className="order-spec-card">
          <Clock size={16} className="order-spec-icon" aria-hidden="true" />
          <div>
            <span className="order-spec-label">Corridor &amp; Transit</span>
            <span className="order-spec-value">
              {trip.estimated_distance_km ? `${trip.estimated_distance_km} km` : '—'}
              {durationStr ? ` · ~${durationStr}` : ''}
              {trip.eta && formatEta(trip.eta) ? ` · ETA ${formatEta(trip.eta)}` : ''}
            </span>
          </div>
        </div>

        <div className="order-spec-card is-fare">
          <IndianRupee size={16} className="order-spec-icon" aria-hidden="true" />
          <div>
            <span className="order-spec-label">Trip Fare</span>
            <span className="order-spec-value">
              ₹{fare.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>

      {trip.notes && (
        <details className="company-order-notes">
          <summary>Dispatch notes</summary>
          <p>{trip.notes}</p>
        </details>
      )}
    </article>
  );
}
