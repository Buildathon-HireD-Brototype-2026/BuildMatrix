import axios from 'axios';
import {
  ArrowLeft,
  CalendarDays,
  CarFront,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock,
  Copy,
  FileText,
  IndianRupee,
  KeyRound,
  LoaderCircle,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Route,
  ShieldAlert,
  UserRound,
  Users,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { canAccessCompanyProfile } from '../../profile/services/companyProfile.service';
import { companyOrdersService } from '../services/companyOrders.service';
import type { CompanyOrder } from '../types';
import { errorMessage } from '../../../utils/errors';
import '../../../assets/order-details.css';
import '../../../assets/orders-list.css';

type OrderDetailsState =
  | { status: 'loading' }
  | { status: 'ready'; order: CompanyOrder }
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'error'; message: string };

const statusLabels: Record<CompanyOrder['status'], string> = {
  received: 'Received',
  accepted: 'Accepted',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
};

export function OrderDetailsPage() {
  const { session } = useAuth();
  const { orderId } = useParams<{ orderId: string }>();

  if (!session || !canAccessCompanyProfile(session.user)) {
    return (
      <>
        <div className="portal-page-heading">
          <div>
            <p className="portal-eyebrow">Company orders</p>
            <h1>Order Details</h1>
            <p className="portal-page-description">Sign in with an account linked to your company to view order details.</p>
          </div>
        </div>
        <section className="company-orders-state" aria-labelledby="order-details-auth-heading">
          <CircleAlert size={32} aria-hidden="true" />
          <h2 id="order-details-auth-heading">Company account required</h2>
          <p>Please sign in with a verified company account to access this order.</p>
          <Link to="/login" className="company-orders-button">Go to Login</Link>
        </section>
      </>
    );
  }

  const trimmedId = orderId?.trim() || '';
  const isValidId = Boolean(
    trimmedId &&
    trimmedId !== 'not-a-number' &&
    trimmedId !== 'null' &&
    trimmedId !== 'undefined' &&
    (
      (/^\d+$/.test(trimmedId) && Number.isSafeInteger(Number(trimmedId)) && Number(trimmedId) > 0) ||
      /^ORD-[A-Za-z0-9_-]+$/i.test(trimmedId) ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(trimmedId)
    )
  );

  if (!isValidId) {
    return (
      <div className="order-details-container">
        <section className="company-orders-state" aria-labelledby="order-invalid-id-heading">
          <CircleAlert size={36} aria-hidden="true" />
          <h2 id="order-invalid-id-heading">Invalid order ID</h2>
          <p>The order ID provided in the link is invalid. Please select an order from the list.</p>
          <Link to="/orders" className="company-orders-button">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to My Orders
          </Link>
        </section>
      </div>
    );
  }

  return (
    <OrderDetailsContent
      key={`${session.user.id}:${session.user.company_id}:${orderId}:${session.accessToken}`}
      companyId={session.user.company_id}
      orderId={orderId!}
    />
  );
}

function OrderDetailsContent({
  companyId,
  orderId,
}: {
  companyId: number;
  orderId: number | string;
}) {
  const [state, setState] = useState<OrderDetailsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });

    companyOrdersService
      .getById(orderId, controller.signal)
      .then((order) => {
        if (controller.signal.aborted) return;
        if (order.company_id !== companyId) {
          setState({ status: 'forbidden' });
          return;
        }
        setState({ status: 'ready', order });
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
  }, [orderId, companyId, attempt]);

  function refresh() {
    setState({ status: 'loading' });
    setAttempt((v) => v + 1);
  }

  return (
    <div className="order-details-container">
      {state.status === 'ready' && (
        <div className="order-details-top-bar">
          <Link to="/orders" className="order-details-back-btn">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to My Orders
          </Link>
        </div>
      )}

      {state.status === 'loading' && (
        <section className="company-orders-state" aria-busy="true" aria-label="Loading order details">
          <LoaderCircle className="spinner" size={28} aria-hidden="true" />
          <p role="status">Loading order details...</p>
          <div className="company-orders-skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </section>
      )}

      {state.status === 'not_found' && (
        <section className="company-orders-state" aria-labelledby="order-not-found-heading">
          <CircleAlert size={36} aria-hidden="true" />
          <h2 id="order-not-found-heading">Order not found</h2>
          <p>We couldn't find an order with ID #{orderId}. It may have been removed or does not exist.</p>
          <Link to="/orders" className="company-orders-button">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to My Orders
          </Link>
        </section>
      )}

      {state.status === 'forbidden' && (
        <section className="company-orders-state" aria-labelledby="order-forbidden-heading">
          <ShieldAlert size={36} aria-hidden="true" />
          <h2 id="order-forbidden-heading">Access restricted</h2>
          <p>This order belongs to another company account. You can only view orders created by your own company.</p>
          <Link to="/orders" className="company-orders-button">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to My Orders
          </Link>
        </section>
      )}

      {state.status === 'error' && (
        <section className="company-orders-state" aria-labelledby="order-error-heading">
          <CircleAlert size={36} aria-hidden="true" />
          <h2 id="order-error-heading">Couldn't load order details</h2>
          <p role="alert">{state.message}</p>
          <div className="order-state-actions">
            <Link to="/orders" className="company-orders-button">
              <ArrowLeft size={16} aria-hidden="true" />
              Back to My Orders
            </Link>
            <button type="button" className="company-orders-button" onClick={refresh}>
              <RefreshCw size={16} aria-hidden="true" />
              Try again
            </button>
          </div>
        </section>
      )}

      {state.status === 'ready' && <OrderDetailsView order={state.order} />}
    </div>
  );
}

function OrderDetailsView({ order }: { order: CompanyOrder }) {
  const location = useLocation();
  const [copiedOtp, setCopiedOtp] = useState(false);
  const isJustUpdated = Boolean((location.state as any)?.updated);
  const orderRef = order.order_number || order.id;

  const isReceived = order.status === 'received';
  const isAccepted = order.status === 'accepted';
  const isRejected = order.status === 'rejected';
  const isCancelled = order.status === 'cancelled';

  return (
    <>
      {isJustUpdated && (
        <div className="alert success company-orders-notice" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div>
            <strong>Order #{orderRef} updated successfully.</strong>
            <p>Your changes have been saved and sent to operations dispatch.</p>
          </div>
        </div>
      )}

      <div className="portal-page-heading order-details-heading">
        <div>
          <p className="portal-eyebrow">Company order</p>
          <h1 id="order-details-title">Order #{orderRef}</h1>
          <p className="portal-page-description">
            {order.created_at ? `Created on ${formatDateTime(order.created_at)}` : 'Transport request details and current dispatch status.'}
          </p>
        </div>
        <div className="order-details-header-badge">
          {order.status === 'received' && (
            <Link
              to={`/orders/${orderRef}/edit`}
              className="order-header-edit-btn"
              aria-label={`Edit Order #${orderRef}`}
            >
              <Pencil size={15} aria-hidden="true" />
              Edit Order
            </Link>
          )}
          <span className={`company-order-status is-${order.status}`}>
            <span className="status-dot" aria-hidden="true" />
            {statusLabels[order.status]}
          </span>
        </div>
      </div>

      {/* Modern Status Banner */}
      <section
        className={`order-details-status-banner is-${order.status}`}
        aria-label="Current order status"
      >
        <div className="status-banner-left">
          <div className="status-banner-icon-wrap">
            {isReceived && <Clock size={24} aria-hidden="true" />}
            {isAccepted && <CheckCircle2 size={24} aria-hidden="true" />}
            {isRejected && <XCircle size={24} aria-hidden="true" />}
            {isCancelled && <CircleAlert size={24} aria-hidden="true" />}
          </div>
          <div>
            <div className="status-banner-title-row">
              <h3>
                {isReceived && <><span>Order Received</span> <span className="status-sub">· Under Review</span></>}
                {isAccepted && <><span>Order Accepted</span> <span className="status-sub">· Dispatch Scheduled</span></>}
                {isRejected && <><span>Order Rejected</span> <span className="status-sub">· Declined by Operations</span></>}
                {isCancelled && <span>Order Cancelled</span>}
              </h3>
            </div>
            <p>
              {isReceived && 'Your transport request is currently under review by our operations team. You will be notified once dispatch assigns a driver.'}
              {isAccepted && 'Your order has been approved and scheduled for dispatch fulfillment. Direct editing is restricted — to request changes, please contact Admin operations.'}
              {isRejected && (order.rejection_reason ? `Reason: ${order.rejection_reason}` : 'This order was declined by dispatch operations. Contact support if you need assistance.')}
              {isCancelled && 'This order has been cancelled.'}
            </p>
          </div>
        </div>

        {!isRejected && !isCancelled && (
          <div className="status-stepper" aria-hidden="true">
            <div className={`step-item ${isReceived || isAccepted ? 'is-active' : ''}`}>
              <span className="step-dot" />
              <span className="step-name">Received</span>
            </div>
            <div className={`step-connector ${isAccepted ? 'is-active' : ''}`} />
            <div className={`step-item ${isAccepted ? 'is-active' : ''}`}>
              <span className="step-dot" />
              <span className="step-name">Accepted</span>
            </div>
            <div className={`step-connector ${Boolean(order.trip_id) ? 'is-active' : ''}`} />
            <div className={`step-item ${Boolean(order.trip_id) ? 'is-active' : ''}`}>
              <span className="step-dot" />
              <span className="step-name">Dispatched</span>
            </div>
          </div>
        )}
      </section>

      {/* Trip Completion OTP Card if trip exists with closing_otp */}
      {order.closing_otp && (
        <section
          className="order-details-card"
          style={{
            marginBottom: '24px',
            border: order.trip_status === 'completed' ? '1px solid var(--border)' : '1.5px solid var(--primary)',
            background: order.trip_status === 'completed'
              ? 'var(--surface-container-high)'
              : 'linear-gradient(135deg, color-mix(in srgb, var(--primary) 10%, var(--surface)) 0%, var(--surface) 100%)',
            boxShadow: order.trip_status === 'completed' ? 'none' : '0 4px 16px -2px rgba(99, 102, 241, 0.15)',
          }}
          aria-labelledby="order-otp-card-heading"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  backgroundColor: order.trip_status === 'completed'
                    ? 'color-mix(in srgb, #10b981 15%, transparent)'
                    : 'color-mix(in srgb, var(--primary) 20%, transparent)',
                  color: order.trip_status === 'completed' ? '#10b981' : 'var(--primary)',
                }}
              >
                <KeyRound size={20} />
              </span>
              <div>
                <h2 id="order-otp-card-heading" style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>
                  Trip Completion Verification OTP
                </h2>
                <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
                  {order.trip_number ? `Linked to Trip #${order.trip_number} · ` : ''}D-09 Delivery Security Authorization Code
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {order.trip_number && (
                <Link
                  to={`/trips/${order.trip_number}`}
                  className="company-orders-button"
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                >
                  View Trip
                </Link>
              )}
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '3px 10px',
                  borderRadius: '999px',
                  background: order.trip_status === 'completed'
                    ? 'color-mix(in srgb, #10b981 15%, transparent)'
                    : 'color-mix(in srgb, var(--primary) 15%, transparent)',
                  color: order.trip_status === 'completed' ? '#10b981' : 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                {order.trip_status === 'completed' ? <CheckCircle2 size={12} /> : <ShieldAlert size={12} />}
                {order.trip_status === 'completed' ? 'Verified & Closed' : 'Active Passcode'}
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 20px',
              borderRadius: '10px',
              backgroundColor: 'var(--surface-container-high)',
              border: '1px solid var(--border)',
            }}
          >
            <div>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--on-surface-variant)', fontWeight: 600 }}>
                Delivery Completion Code (Give to Driver)
              </div>
              <div
                style={{
                  fontSize: '30px',
                  fontWeight: 800,
                  fontFamily: 'monospace',
                  letterSpacing: '0.3em',
                  color: order.trip_status === 'completed' ? 'var(--on-surface-variant)' : 'var(--primary)',
                  marginTop: '4px',
                }}
              >
                {order.closing_otp}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (order.closing_otp) {
                  navigator.clipboard.writeText(order.closing_otp);
                  setCopiedOtp(true);
                  setTimeout(() => setCopiedOtp(false), 2000);
                }
              }}
              className="company-orders-button"
              style={{
                padding: '8px 16px',
                fontSize: '13px',
                fontWeight: 600,
                gap: '6px',
              }}
              title="Copy OTP to clipboard"
            >
              {copiedOtp ? <Check size={15} className="text-emerald-500" /> : <Copy size={15} />}
              <span>{copiedOtp ? 'Copied!' : 'Copy OTP'}</span>
            </button>
          </div>

          <p style={{ fontSize: '12px', color: 'var(--on-surface-variant)', lineHeight: 1.5, margin: '12px 0 0 0' }}>
            💡 <strong>Company Partner Notice:</strong> Provide this 6-digit passcode to the driver upon vehicle arrival and goods unloading. The driver enters this into their driver mobile app to verify destination handover and close the trip.
          </p>
        </section>
      )}

      <div className="order-details-grid">
        {/* Route and Schedule Card */}
        <section className="order-details-card" aria-labelledby="route-card-heading">
          <div className="order-details-card-header">
            <span className="portal-section-icon">
              <MapPin size={18} aria-hidden="true" />
            </span>
            <h2 id="route-card-heading">Route &amp; Schedule</h2>
          </div>

          <div className="order-route-journey">
            <div className="journey-stop is-pickup">
              <div className="journey-indicator">
                <span className="journey-dot pickup-dot" />
                <span className="journey-line" />
              </div>
              <div className="journey-text">
                <span className="journey-sub">PICKUP ADDRESS</span>
                <p className="journey-address">{order.pickup_location}</p>
              </div>
            </div>

            {(order.estimated_distance_km || order.estimated_duration_minutes) && (
              <div className="journey-pill-wrap">
                <div className="journey-telemetry-pill">
                  <Route size={13} aria-hidden="true" />
                  {order.estimated_distance_km && <span>Distance: {order.estimated_distance_km} km</span>}
                  {order.estimated_distance_km && order.estimated_duration_minutes && <span className="telemetry-sep">·</span>}
                  {order.estimated_duration_minutes && <span>Est. Duration: {order.estimated_duration_minutes} mins</span>}
                </div>
              </div>
            )}

            <div className="journey-stop is-drop">
              <div className="journey-indicator">
                <span className="journey-dot drop-dot" />
              </div>
              <div className="journey-text">
                <span className="journey-sub">DROP LOCATION</span>
                <p className="journey-address">{order.drop_location}</p>
              </div>
            </div>
          </div>

          <div className="journey-schedule-card">
            <CalendarDays size={18} className="schedule-icon" aria-hidden="true" />
            <div>
              <span className="schedule-label">REQUESTED PICKUP</span>
              <p className="schedule-value">{formatSchedule(order)}</p>
            </div>
          </div>
        </section>

        {/* Vehicle and Preferences Card */}
        <section className="order-details-card" aria-labelledby="vehicle-card-heading">
          <div className="order-details-card-header">
            <span className="portal-section-icon">
              <CarFront size={18} aria-hidden="true" />
            </span>
            <h2 id="vehicle-card-heading">Vehicle &amp; Requirements</h2>
          </div>

          <div className="vehicle-showcase-box">
            <div className="vehicle-showcase-header">
              <div className="vehicle-icon-bubble">
                <CarFront size={22} aria-hidden="true" />
              </div>
              <div>
                <span className="vehicle-sub">VEHICLE MODEL</span>
                <h3 className="vehicle-model-name">
                  {order.vehicle_type ? capitalize(order.vehicle_type) : 'Standard Fleet'}
                </h3>
              </div>
            </div>

            <div className="vehicle-chips-row">
              {order.passenger_count !== undefined && order.passenger_count !== null && (
                <div className="vehicle-spec-chip">
                  <Users size={14} aria-hidden="true" />
                  <span>{order.passenger_count} {order.passenger_count === 1 ? 'passenger' : 'passengers'}</span>
                </div>
              )}
              {order.estimated_amount !== undefined && order.estimated_amount !== null && (
                <div className="vehicle-spec-chip fare-chip">
                  <IndianRupee size={14} aria-hidden="true" />
                  <span>Est. <span>₹{Number(order.estimated_amount).toFixed(2)}</span></span>
                </div>
              )}
            </div>
          </div>

          <div className="order-spec-row">
            <span className="spec-label">ORDER STATUS</span>
            <span className={`company-order-status is-${order.status}`}>
              <span className="status-dot" aria-hidden="true" />
              {statusLabels[order.status]}
            </span>
          </div>
        </section>

        {/* Contact Information */}
        <section className="order-details-card" aria-labelledby="contacts-card-heading">
          <div className="order-details-card-header">
            <span className="portal-section-icon">
              <UserRound size={18} aria-hidden="true" />
            </span>
            <h2 id="contacts-card-heading">Contact Details</h2>
          </div>

          <div className="contacts-content-wrap">
            <div className="contact-person-badge">
              <div className="contact-avatar">
                {order.contact_person
                  ? order.contact_person.slice(0, 2).toUpperCase()
                  : <UserRound size={16} />}
              </div>
              <div>
                <span className="contact-sub">CONTACT PERSON</span>
                <p className="contact-name">{order.contact_person || 'Not specified'}</p>
              </div>
            </div>

            <div className="contact-phones-list">
              <div>
                <span className="contact-sub">CONTACT PHONE (PICKUP)</span>
                {order.contact_phone ? (
                  <a href={`tel:${order.contact_phone}`} className="phone-call-btn">
                    <Phone size={14} aria-hidden="true" />
                    <span>{order.contact_phone}</span>
                  </a>
                ) : (
                  <p className="contact-muted">Not provided</p>
                )}
              </div>

              {order.receiver_phone && (
                <div>
                  <span className="contact-sub">RECEIVER PHONE (DROP)</span>
                  <a href={`tel:${order.receiver_phone}`} className="phone-call-btn">
                    <Phone size={14} aria-hidden="true" />
                    <span>{order.receiver_phone}</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Special Instructions & Notes */}
        <section className="order-details-card" aria-labelledby="notes-card-heading">
          <div className="order-details-card-header">
            <span className="portal-section-icon">
              <FileText size={18} aria-hidden="true" />
            </span>
            <h2 id="notes-card-heading">Notes &amp; Instructions</h2>
          </div>
          {order.notes ? (
            <div className="order-notes-box">
              <FileText size={16} className="notes-icon" aria-hidden="true" />
              <p className="order-details-notes-content">{order.notes}</p>
            </div>
          ) : (
            <div className="notes-empty-wrap">
              <FileText size={26} className="notes-empty-icon" aria-hidden="true" />
              <p>No special delivery or access instructions were provided for this order.</p>
            </div>
          )}
        </section>
      </div>

      <div className="order-details-actions">
        <Link to="/orders" className="action-btn-back">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to My Orders
        </Link>
        {order.status === 'received' && (
          <Link
            to={`/orders/${orderRef}/edit`}
            className="action-btn-edit"
            aria-label={`Edit Order #${orderRef}`}
          >
            <Pencil size={15} aria-hidden="true" />
            Edit Order
          </Link>
        )}
        <Link to="/orders/create" className="action-btn-new">
          <Plus size={16} aria-hidden="true" />
          Create New Order
        </Link>
      </div>
    </>
  );
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatSchedule(order: CompanyOrder): string {
  if (order.scheduled_at) {
    const scheduled = new Date(order.scheduled_at);
    if (!Number.isNaN(scheduled.getTime())) {
      return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'full',
        timeStyle: 'short',
      }).format(scheduled);
    }
  }
  const date = new Date(`${order.requested_date.slice(0, 10)}T00:00:00`);
  const dateLabel = Number.isNaN(date.getTime())
    ? order.requested_date
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(date);
  return `${dateLabel} at ${order.requested_time.slice(0, 5)}`;
}

function formatDateTime(isoOrDate: string): string {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}
