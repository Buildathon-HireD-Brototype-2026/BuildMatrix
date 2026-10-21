import axios from 'axios';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  KeyRound,
  LoaderCircle,
  MapPin,
  Navigation,
  RefreshCw,
  Route,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile } from '../../profile/services/companyProfile.service';
import { companyTripsService } from '../services/companyTrips.service';
import type { CompanyTrip } from '../types';
import { TripStatusBadge } from '../components/TripStatusBadge';
import { errorMessage } from '../../../utils/errors';
import '../../../assets/order-details.css';
import '../../../assets/orders-list.css';
import '../../../assets/trips.css';

type TripDetailsState =
  | { status: 'loading' }
  | { status: 'ready'; trip: CompanyTrip }
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'error'; message: string };

function formatScheduleDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const date = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
      const hours = String(d.getHours()).padStart(2, '0');
      const mins = String(d.getMinutes()).padStart(2, '0');
      return `${date} at ${hours}:${mins}`;
    }
  } catch {
    // fallback
  }
  return String(dateStr);
}

function formatDuration(mins?: number | null): string | null {
  if (!mins || mins <= 0) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function getInitials(name?: string): string {
  if (!name) return 'DR';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function TripDetailsPage() {
  const { session } = useAuth();
  const { tripId } = useParams<{ tripId: string }>();

  if (!session || !canAccessCompanyProfile(session.user)) {
    return (
      <div className="order-details-container">
        <section className="company-orders-state" aria-labelledby="trip-details-auth-heading">
          <CircleAlert size={32} aria-hidden="true" />
          <h2 id="trip-details-auth-heading">Company account required</h2>
          <p>Please sign in with a verified company account to view trip details.</p>
          <Link to="/login" className="company-orders-button">
            Go to Login
          </Link>
        </section>
      </div>
    );
  }

  if (!tripId || !tripId.trim()) {
    return (
      <div className="order-details-container">
        <section className="company-orders-state" aria-labelledby="trip-invalid-id-heading">
          <CircleAlert size={36} aria-hidden="true" />
          <h2 id="trip-invalid-id-heading">Invalid trip reference</h2>
          <p>The trip reference in the link is invalid. Please select a trip from the list.</p>
          <Link to="/trips" className="company-orders-button">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to My Trips
          </Link>
        </section>
      </div>
    );
  }

  return (
    <TripDetailsContent
      key={`${session.user.id}:${session.user.company_id}:${tripId}:${session.accessToken}`}
      companyId={session.user.company_id}
      companyName={(session.user as any)?.company_name || session.user?.name || 'Company Partner'}
      tripId={tripId}
    />
  );
}

function TripDetailsContent({
  companyId,
  companyName,
  tripId,
}: {
  companyId: number;
  companyName: string;
  tripId: string;
}) {
  const [state, setState] = useState<TripDetailsState>({ status: 'loading' });
  const [report, setReport] = useState<import('../types').TripReportResponse | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [copiedOtp, setCopiedOtp] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    setReport(null);

    companyTripsService
      .getById(tripId, controller.signal)
      .then((trip) => {
        if (controller.signal.aborted) return;
        if (trip.company_id && trip.company_id !== companyId) {
          setState({ status: 'forbidden' });
          return;
        }
        setState({ status: 'ready', trip });

        const norm = (trip.status || '').toLowerCase();
        if (norm === 'completed' || norm === 'closed') {
          companyTripsService
            .getReport(tripId, controller.signal)
            .then((rep) => {
              if (!controller.signal.aborted && rep) {
                setReport(rep);
              }
            })
            .catch(() => {
              // Gracefully handle report fetch error
            });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (axios.isAxiosError(error)) {
          if (error.response?.status === 404) {
            setState({ status: 'not_found' });
            return;
          }
          if (error.response?.status === 403) {
            setState({ status: 'forbidden' });
            return;
          }
        }
        setState({ status: 'error', message: errorMessage(error) });
      });

    return () => controller.abort();
  }, [tripId, companyId, attempt]);

  function refresh() {
    setState({ status: 'loading' });
    setAttempt((v) => v + 1);
  }

  if (state.status === 'loading') {
    return (
      <div className="order-details-container">
        <section className="company-orders-state" aria-busy="true" aria-label="Loading trip details">
          <LoaderCircle className="spinner" size={28} aria-hidden="true" />
          <p role="status">Loading trip corridor and live tracking...</p>
          <div className="company-orders-skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </section>
      </div>
    );
  }

  if (state.status === 'not_found') {
    return (
      <div className="order-details-container">
        <section className="company-orders-state" aria-labelledby="trip-not-found-heading">
          <CircleAlert size={36} aria-hidden="true" />
          <h2 id="trip-not-found-heading">Trip #{tripId} not found</h2>
          <p>This trip does not exist or may have been archived.</p>
          <Link to="/trips" className="company-orders-button">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to My Trips
          </Link>
        </section>
      </div>
    );
  }

  if (state.status === 'forbidden') {
    return (
      <div className="order-details-container">
        <section className="company-orders-state" aria-labelledby="trip-forbidden-heading">
          <CircleAlert size={36} aria-hidden="true" />
          <h2 id="trip-forbidden-heading">Access restricted</h2>
          <p>This trip belongs to another corporate account.</p>
          <Link to="/trips" className="company-orders-button">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to My Trips
          </Link>
        </section>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="order-details-container">
        <section className="company-orders-state" aria-labelledby="trip-error-heading">
          <CircleAlert size={36} aria-hidden="true" />
          <h2 id="trip-error-heading">Couldn't load trip details</h2>
          <p role="alert">{state.message}</p>
          <button type="button" className="company-orders-button" onClick={refresh}>
            <RefreshCw size={16} aria-hidden="true" />
            Try again
          </button>
        </section>
      </div>
    );
  }

  const { trip } = state;
  const tripRef = trip.trip_number || `TRP-${trip.id}`;
  const orderRef = trip.order_number || (trip.order_id ? `ORD-${trip.order_id}` : null);
  const fare = Number(trip.trip_amount || 0);
  const statusNorm = (trip.status || '').toLowerCase();
  const isOngoing = statusNorm === 'ongoing' || statusNorm === 'on_time' || statusNorm === 'at_risk';
  const isCompleted = statusNorm === 'completed';
  const isAssigned = statusNorm === 'assigned' || statusNorm === 'scheduled' || isOngoing || isCompleted;

  return (
    <div className="order-details-container">
      {/* Top Back Link */}
      <div className="order-details-top-bar">
        <Link to="/trips" className="order-details-back-btn">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to My Trips
        </Link>
      </div>

      {/* Main Header */}
      <div className="portal-page-heading order-details-heading">
        <div>
          <p className="portal-eyebrow">Fleet Operations</p>
          <h1>Trip #{tripRef}</h1>
          <div className="order-details-meta-row">
            {orderRef && (
              <Link to={`/orders/${orderRef}`} className="trip-order-link">
                Order #{orderRef} · {trip.company_name || companyName}
                <ExternalLink size={13} />
              </Link>
            )}
            <span>•</span>
            <span>Created on {formatScheduleDate(trip.created_at)}</span>
          </div>
        </div>

        <div className="order-details-header-badge">
          <TripStatusBadge status={trip.status} />
          <button type="button" className="company-orders-button" onClick={refresh}>
            <RefreshCw size={16} aria-hidden="true" />
            Refresh Status
          </button>
        </div>
      </div>

      {/* 2-Column Content Layout */}
      <div className="order-details-layout">
        {/* Left Column */}
        <div className="order-details-left">
          {/* Corridor Checkpoints */}
          <section className="order-details-card" aria-labelledby="corridor-heading">
            <h2 id="corridor-heading" className="order-card-title">
              <Route size={18} aria-hidden="true" />
              Corridor Checkpoints
            </h2>

            <div className="corridor-route-list" style={{ display: 'grid', gap: '20px', marginTop: '16px' }}>
              <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <MapPin size={20} className="text-emerald-500" style={{ flexShrink: 0, marginTop: '2px', color: '#10b981' }} />
                <div>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600, color: '#10b981' }}>
                    Origin / Pickup Address
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 500, marginTop: '2px', color: 'var(--on-surface)' }}>
                    {trip.pickup_location || 'Address pending'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <MapPin size={20} className="text-rose-500" style={{ flexShrink: 0, marginTop: '2px', color: '#ef4444' }} />
                <div>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600, color: '#ef4444' }}>
                    Destination / Drop-off
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 500, marginTop: '2px', color: 'var(--on-surface)' }}>
                    {trip.drop_location || 'Address pending'}
                  </div>
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: '12px',
                marginTop: '20px',
                paddingTop: '16px',
                borderTop: '1px solid var(--border)',
              }}
            >
              <div>
                <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>Distance</div>
                <div style={{ fontSize: '14px', fontWeight: 600, marginTop: '2px' }}>
                  {trip.estimated_distance_km ? `${trip.estimated_distance_km} km` : '—'}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>Duration Estimate</div>
                <div style={{ fontSize: '14px', fontWeight: 600, marginTop: '2px' }}>
                  {formatDuration(trip.estimated_duration_minutes) || 'Dynamic corridor'}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>Scheduled Time</div>
                <div style={{ fontSize: '14px', fontWeight: 600, marginTop: '2px' }}>
                  {trip.requested_time ? String(trip.requested_time).slice(0, 5) : 'Anytime'}
                </div>
              </div>
            </div>
          </section>

          {/* Assigned Driver Profile */}
          <section className="order-details-card" aria-labelledby="driver-heading">
            <h2 id="driver-heading" className="order-card-title">
              <UserCheck size={18} aria-hidden="true" />
              Assigned Driver & Vehicle
            </h2>

            {trip.driver_name ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div className="trip-driver-avatar" style={{ width: '48px', height: '48px', fontSize: '16px' }}>
                    {getInitials(trip.driver_name)}
                  </div>
                  <div>
                    <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--on-surface)' }}>
                      {trip.driver_name}
                    </div>
                    {trip.driver_phone && (
                      <div style={{ fontSize: '13px', color: 'var(--on-surface-variant)', fontFamily: 'monospace', marginTop: '2px' }}>
                        {trip.driver_phone}
                      </div>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                    gap: '12px',
                    paddingTop: '14px',
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  {trip.driver_license_number && (
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>License Number</div>
                      <div style={{ fontSize: '13px', fontFamily: 'monospace', fontWeight: 600, marginTop: '2px' }}>
                        {trip.driver_license_number}
                      </div>
                    </div>
                  )}

                  <div>
                    <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>Vehicle Preference</div>
                    <div style={{ fontSize: '13px', fontWeight: 600, marginTop: '2px' }}>
                      {trip.vehicle_type || 'Commercial Fleet'}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>Verification Status</div>
                    <div style={{ fontSize: '13px', fontWeight: 600, marginTop: '2px', color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <ShieldCheck size={15} />
                      Verified
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div
                style={{
                  padding: '20px',
                  borderRadius: '12px',
                  background: 'color-mix(in srgb, #f59e0b 8%, var(--surface-container))',
                  border: '1px solid color-mix(in srgb, #f59e0b 25%, transparent)',
                  marginTop: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    className="trip-driver-avatar"
                    style={{
                      width: '44px',
                      height: '44px',
                      fontSize: '13px',
                      background: 'color-mix(in srgb, #f59e0b 15%, var(--surface-container-high))',
                      color: '#f59e0b',
                    }}
                  >
                    NA
                  </div>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--on-surface)' }}>
                      Not assigned
                    </div>
                    <div style={{ fontSize: '12px', color: '#f59e0b', fontWeight: 600, marginTop: '2px' }}>
                      Driver Matching in Progress
                    </div>
                  </div>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--on-surface-variant)', lineHeight: 1.5, margin: '10px 0 0 0' }}>
                  Our automated dispatch system is assigning the best-suited verified driver in your corridor. You will be notified once confirmed.
                </p>
              </div>
            )}
          </section>

          {/* Transit Milestones Timeline */}
          <section className="order-details-card" aria-labelledby="milestones-heading">
            <h2 id="milestones-heading" className="order-card-title">
              <Navigation size={18} aria-hidden="true" />
              Live Milestone Tracking
            </h2>

            <div className="trip-milestones-track">
              {/* Milestone 1 */}
              <div className="trip-milestone-step is-passed">
                <div className="trip-milestone-bullet">
                  <CheckCircle2 size={12} />
                </div>
                <div className="trip-milestone-title">Order Confirmed & Trip Dispatched</div>
                <div className="trip-milestone-time">
                  {formatScheduleDate(trip.created_at)}
                </div>
              </div>

              {/* Milestone 2 */}
              <div className={`trip-milestone-step ${isAssigned ? 'is-passed' : 'is-current'}`}>
                <div className="trip-milestone-bullet">
                  {isAssigned ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                </div>
                <div className="trip-milestone-title">Driver Allocated</div>
                <div className="trip-milestone-time">
                  {trip.driver_name ? `${trip.driver_name} confirmed for this route` : 'Pending driver assignment'}
                </div>
              </div>

              {/* Milestone 3 */}
              <div className={`trip-milestone-step ${isCompleted ? 'is-passed' : isOngoing ? 'is-current' : ''}`}>
                <div className="trip-milestone-bullet">
                  {isCompleted ? <CheckCircle2 size={12} /> : <Route size={12} />}
                </div>
                <div className="trip-milestone-title">Transit Commenced (In Transit)</div>
                <div className="trip-milestone-time">
                  {trip.start_time
                    ? `Transit began at ${formatScheduleDate(trip.start_time)}`
                    : 'Awaiting departure'}
                </div>
              </div>

              {/* Milestone 4 */}
              <div className={`trip-milestone-step ${isCompleted ? 'is-passed' : ''}`}>
                <div className="trip-milestone-bullet">
                  <CheckCircle2 size={12} />
                </div>
                <div className="trip-milestone-title">Destination Reached & Completed</div>
                <div className="trip-milestone-time">
                  {trip.end_time
                    ? `Delivered at ${formatScheduleDate(trip.end_time)}`
                    : 'Awaiting final delivery closure'}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className="order-details-right">
          {/* Trip Completion OTP Card */}
          {trip.closing_otp && (
            <section
              className="order-details-card"
              style={{
                border: isCompleted ? '1px solid var(--border)' : '1.5px solid var(--primary)',
                background: isCompleted
                  ? 'var(--surface-container-high)'
                  : 'linear-gradient(135deg, color-mix(in srgb, var(--primary) 10%, var(--surface)) 0%, var(--surface) 100%)',
                boxShadow: isCompleted ? 'none' : '0 4px 16px -2px rgba(99, 102, 241, 0.15)',
              }}
              aria-labelledby="otp-card-heading"
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: isCompleted
                        ? 'color-mix(in srgb, #10b981 15%, transparent)'
                        : 'color-mix(in srgb, var(--primary) 20%, transparent)',
                      color: isCompleted ? '#10b981' : 'var(--primary)',
                    }}
                  >
                    <KeyRound size={18} />
                  </span>
                  <div>
                    <h2 id="otp-card-heading" style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>
                      Trip Completion OTP
                    </h2>
                    <span style={{ fontSize: '11px', color: 'var(--on-surface-variant)' }}>
                      D-09 Delivery Verification Code
                    </span>
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: isCompleted
                      ? 'color-mix(in srgb, #10b981 15%, transparent)'
                      : 'color-mix(in srgb, var(--primary) 15%, transparent)',
                    color: isCompleted ? '#10b981' : 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  {isCompleted ? <CheckCircle2 size={12} /> : <ShieldCheck size={12} />}
                  {isCompleted ? 'Verified & Completed' : 'Active Authorization'}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '14px 18px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--surface-container-high)',
                  border: '1px solid var(--border)',
                  marginTop: '6px',
                }}
              >
                <div>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--on-surface-variant)', fontWeight: 600 }}>
                    Driver Closing Code
                  </div>
                  <div
                    style={{
                      fontSize: '28px',
                      fontWeight: 800,
                      fontFamily: 'monospace',
                      letterSpacing: '0.28em',
                      color: isCompleted ? 'var(--on-surface-variant)' : 'var(--primary)',
                      marginTop: '4px',
                    }}
                  >
                    {trip.closing_otp}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (trip.closing_otp) {
                      navigator.clipboard.writeText(trip.closing_otp);
                      setCopiedOtp(true);
                      setTimeout(() => setCopiedOtp(false), 2000);
                    }
                  }}
                  className="company-orders-button"
                  style={{
                    padding: '8px 14px',
                    fontSize: '12px',
                    fontWeight: 600,
                    gap: '6px',
                  }}
                  title="Copy 6-digit OTP"
                >
                  {copiedOtp ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                  <span>{copiedOtp ? 'Copied!' : 'Copy Code'}</span>
                </button>
              </div>

              <p style={{ fontSize: '12px', color: 'var(--on-surface-variant)', lineHeight: 1.5, margin: '12px 0 0 0' }}>
                💡 <strong>Instructions for Partner:</strong> Give this 6-digit code verbally or by message to the driver once they reach destination and confirm unloading/expenses. The driver must enter this code in their mobile app to officially close transit.
              </p>
            </section>
          )}

          {/* Agreed Fare */}
          <section className="order-details-card" aria-labelledby="fare-heading">
            <h2 id="fare-heading" className="order-card-title">
              Corporate Fare & Split Rights
            </h2>

            <div
              style={{
                padding: '16px',
                borderRadius: '12px',
                background: 'var(--surface-container-high)',
                border: '1px solid var(--border)',
                marginTop: '12px',
              }}
            >
              <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>Agreed Total Corporate Fare</div>
              <div style={{ fontSize: '24px', fontWeight: 700, fontFamily: 'monospace', color: 'var(--on-surface)', marginTop: '4px' }}>
                {fare > 0 ? `₹${fare.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '₹ —'}
              </div>
              <div style={{ fontSize: '11px', color: '#10b981', fontWeight: 600, marginTop: '4px' }}>
                Fixed agreed corporate rate
              </div>

              {/* Shares Breakdown */}
              <div
                style={{
                  marginTop: '14px',
                  paddingTop: '12px',
                  borderTop: '1px dashed var(--border)',
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                }}
              >
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)' }}>
                    Driver Share ({trip.driver_share_percent ?? 30}%)
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 700, fontFamily: 'monospace', color: 'var(--on-surface)', marginTop: '2px' }}>
                    ₹{(trip.driver_share_amount != null
                      ? Number(trip.driver_share_amount)
                      : Math.round((fare * (Number(trip.driver_share_percent) || 30)) / 100 * 100) / 100
                    ).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)' }}>
                    Platform Share ({(trip as any).platform_share_percent ?? trip.company_share_percent ?? 70}%)
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 700, fontFamily: 'monospace', color: '#10b981', marginTop: '2px' }}>
                    ₹{(trip.company_share_amount != null
                      ? Number(trip.company_share_amount)
                      : Math.round((fare - (fare * (Number(trip.driver_share_percent) || 30)) / 100) * 100) / 100
                    ).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Trip Report Card */}
          <section className="order-details-card" aria-labelledby="report-heading">
            <h2 id="report-heading" className="order-card-title">
              <FileText size={18} aria-hidden="true" />
              Trip Report
            </h2>

            {isCompleted ? (
              <div
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  background: 'var(--surface-container-high)',
                  border: '1px solid var(--border)',
                  marginTop: '12px',
                  display: 'grid',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: '10px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--on-surface)' }}>Delivery Report</span>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: 'color-mix(in srgb, #10b981 15%, transparent)',
                      color: '#10b981',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <CheckCircle2 size={12} />
                    Delivered & Closed
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)' }}>Closed At</div>
                    <div style={{ fontSize: '13px', fontWeight: 600, marginTop: '2px' }}>
                      {formatScheduleDate(report?.completed_at || trip.end_time)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)' }}>Transit Duration</div>
                    <div style={{ fontSize: '13px', fontWeight: 600, marginTop: '2px' }}>
                      {formatDuration(report?.timings?.actual_duration_minutes) || formatDuration(trip.estimated_duration_minutes) || 'Completed'}
                    </div>
                  </div>
                </div>

                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px', fontSize: '13px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ color: 'var(--on-surface-variant)' }}>Confirmed Fare:</span>
                    <span style={{ fontWeight: 600, fontFamily: 'monospace' }}>
                      ₹{fare.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  {report?.financials && report.financials.total_expenses > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ color: 'var(--on-surface-variant)' }}>Logged Route Expenses:</span>
                      <span style={{ fontWeight: 600, fontFamily: 'monospace' }}>
                        ₹{report.financials.total_expenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}
                </div>

                {(report?.verification?.closure_selfie_url || trip.closure_selfie_url) && (
                  <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px' }}>
                    <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)', marginBottom: '4px' }}>Closure Verification Proof</div>
                    <a
                      href={report?.verification?.closure_selfie_url || trip.closure_selfie_url || '#'}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontSize: '12px', color: 'var(--primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <ExternalLink size={13} />
                      View Delivery Proof Image
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  background: 'var(--surface-container-high)',
                  border: '1px solid var(--border)',
                  marginTop: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--on-surface)' }}>Report Dossier</span>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: 'color-mix(in srgb, #f59e0b 15%, transparent)',
                      color: '#f59e0b',
                    }}
                  >
                    Available after closure
                  </span>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--on-surface-variant)', lineHeight: 1.5, margin: 0 }}>
                  Detailed delivery report including arrival confirmation timestamps, verified transit duration, and delivery closure proof will be available once the trip is completed.
                </p>
              </div>
            )}
          </section>

          {/* Linked Order Summary */}
          {orderRef && (
            <section className="order-details-card" aria-labelledby="linked-order-heading">
              <h2 id="linked-order-heading" className="order-card-title">
                Originating Order
              </h2>

              <div style={{ display: 'grid', gap: '12px', marginTop: '12px', fontSize: '13px' }}>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>Order Reference</div>
                  <div style={{ fontWeight: 700, fontFamily: 'monospace', marginTop: '2px' }}>
                    #{orderRef}
                  </div>
                </div>

                <Link
                  to={`/orders/${orderRef}`}
                  className="company-orders-button"
                  style={{ width: '100%', justifyContent: 'center', marginTop: '4px' }}
                >
                  <ExternalLink size={15} />
                  View Order Details
                </Link>
              </div>
            </section>
          )}

          {/* Dispatch Notes */}
          {trip.notes && (
            <section className="order-details-card" aria-labelledby="notes-heading">
              <h2 id="notes-heading" className="order-card-title">
                Special Instructions
              </h2>
              <p style={{ fontSize: '13px', lineHeight: 1.6, color: 'var(--on-surface-variant)', fontStyle: 'italic', marginTop: '8px' }}>
                "{trip.notes}"
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
