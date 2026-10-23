import axios from 'axios';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CarFront,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock,
  Copy,
  FileText,
  IndianRupee,
  LoaderCircle,
  MapPin,
  Pencil,
  Phone,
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
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const isJustUpdated = Boolean((location.state as any)?.updated);
  const orderRef = order.order_number || order.id;

  const isReceived = order.status === 'received';
  const isAccepted = order.status === 'accepted';
  const isRejected = order.status === 'rejected';
  const isCancelled = order.status === 'cancelled';
  const isDispatched = Boolean(order.trip_id || order.trip_number);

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

      {/* Modern Order Header */}
      <div className="portal-page-heading order-details-heading">
        <div>
          <p className="portal-eyebrow">B2B Transport Order</p>
          <div className="order-details-title-row">
            <h1 id="order-details-title">Order #{orderRef}</h1>
            <button
              type="button"
              className="order-copy-chip"
              onClick={() => {
                navigator.clipboard?.writeText(String(orderRef));
                setCopiedRef(true);
                setTimeout(() => setCopiedRef(false), 2000);
              }}
              title="Copy Order Reference"
              aria-label={`Copy order ID ${orderRef}`}
            >
              {copiedRef ? (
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
          <p className="portal-page-description">
            {order.created_at
              ? `Created on ${formatDateTime(order.created_at)} · Transport request and dispatch tracking`
              : 'Transport request details and fulfillment tracking.'}
          </p>
        </div>
        <div className="order-details-header-badge">
          {order.status === 'received' && (
            <Link
              to={`/orders/${orderRef}/edit`}
              className="order-header-edit-btn"
              aria-label={`Edit Order #${orderRef}`}
            >
              <Pencil size={14} aria-hidden="true" />
              <span>Edit Order</span>
            </Link>
          )}
          <span className={`company-order-status is-${order.status}`}>
            <span className="status-dot" aria-hidden="true" />
            {statusLabels[order.status]}
          </span>
        </div>
      </div>

      {/* Sleek Progress & Lifecycle Banner */}
      <section
        className={`order-details-status-banner is-${order.status}`}
        aria-label="Order lifecycle status"
      >
        <div className="status-banner-left">
          <div className="status-banner-icon-wrap">
            {isReceived && <Clock size={22} aria-hidden="true" />}
            {isAccepted && <CheckCircle2 size={22} aria-hidden="true" />}
            {isRejected && <XCircle size={22} aria-hidden="true" />}
            {isCancelled && <CircleAlert size={22} aria-hidden="true" />}
          </div>
          <div className="status-banner-text">
            <div className="status-banner-title-row">
              <h3>
                {isReceived && 'Order Received · Pending Review'}
                {isAccepted && (isDispatched ? 'Order Dispatched · Trip Active' : 'Order Accepted · Scheduled')}
                {isRejected && 'Order Rejected by Operations'}
                {isCancelled && 'Order Cancelled'}
              </h3>
            </div>
            <p>
              {isReceived &&
                'Your transport request is under review by operations. You can still modify details if needed.'}
              {isAccepted &&
                (isDispatched
                  ? `Vehicle and driver assigned under Trip #${order.trip_number}. Track live fulfillment on the Trip page.`
                  : 'Your order is confirmed and scheduled for dispatch fulfillment. Contact admin operations for any changes.')}
              {isRejected &&
                (order.rejection_reason
                  ? `Reason: ${order.rejection_reason}`
                  : 'This order was declined by dispatch operations. Contact support if you need assistance.')}
              {isCancelled && 'This transport request has been cancelled.'}
            </p>
          </div>
        </div>

        {!isRejected && !isCancelled && (
          <div className="status-stepper-wrap">
            <div className="status-stepper" aria-hidden="true">
              <div className={`step-item ${isReceived || isAccepted ? 'is-active' : ''}`}>
                <span className="step-dot" />
                <span className="step-name">Submitted</span>
              </div>
              <div className={`step-connector ${isAccepted ? 'is-active' : ''}`} />
              <div className={`step-item ${isAccepted ? 'is-active' : ''}`}>
                <span className="step-dot" />
                <span className="step-name">Approved</span>
              </div>
              <div className={`step-connector ${isDispatched ? 'is-active' : ''}`} />
              <div className={`step-item ${isDispatched ? 'is-active' : ''}`}>
                <span className="step-dot" />
                <span className="step-name">Dispatched</span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Executive 2-Column Dashboard Layout */}
      <div className="order-details-layout">
        {/* Left Column: Journey Details & Instructions */}
        <div className="order-details-left">
          {/* Journey Route & Schedule */}
          <section className="order-details-card" aria-labelledby="route-card-heading">
            <div className="order-details-card-header">
              <span className="portal-section-icon">
                <MapPin size={18} aria-hidden="true" />
              </span>
              <div>
                <h2 id="route-card-heading">Route &amp; Journey Schedule</h2>
                <p className="card-header-sub">Pickup station, route telemetry, and destination drop-off</p>
              </div>
            </div>

            <div className="order-route-journey">
              {/* Origin Stop */}
              <div className="journey-stop is-pickup">
                <div className="journey-indicator">
                  <span className="journey-dot pickup-dot" />
                  <span className="journey-line" />
                </div>
                <div className="journey-text">
                  <span className="journey-sub">ORIGIN PICKUP</span>
                  <p className="journey-address">{order.pickup_location}</p>
                  {order.contact_phone && (
                    <div className="journey-stop-contact">
                      <span>Pickup Contact:</span>
                      <strong>{order.contact_person || 'Coordinator'}</strong>
                      <span>({order.contact_phone})</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Route Telemetry Transit Chip */}
              {(order.estimated_distance_km || order.estimated_duration_minutes) && (
                <div className="journey-pill-wrap">
                  <div className="journey-telemetry-pill">
                    <Route size={14} className="telemetry-icon" aria-hidden="true" />
                    {order.estimated_distance_km && (
                      <span className="telemetry-item">
                        <strong>{order.estimated_distance_km} km</strong> distance
                      </span>
                    )}
                    {order.estimated_distance_km && order.estimated_duration_minutes && (
                      <span className="telemetry-sep">·</span>
                    )}
                    {order.estimated_duration_minutes && (
                      <span className="telemetry-item">
                        <strong>~{order.estimated_duration_minutes} mins</strong> transit time
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Final Destination Stop */}
              <div className="journey-stop is-drop">
                <div className="journey-indicator">
                  <span className="journey-dot drop-dot" />
                </div>
                <div className="journey-text">
                  <span className="journey-sub">FINAL DESTINATION</span>
                  <p className="journey-address">{order.drop_location}</p>
                  {order.receiver_phone && (
                    <div className="journey-stop-contact">
                      <span>Drop Contact:</span>
                      <strong>{order.receiver_phone}</strong>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Requested Pickup Schedule Banner */}
            <div className="journey-schedule-card">
              <div className="schedule-icon-wrap">
                <CalendarDays size={20} aria-hidden="true" />
              </div>
              <div className="schedule-content">
                <span className="schedule-label">REQUESTED PICKUP DATE &amp; TIME</span>
                <p className="schedule-value">{formatSchedule(order)}</p>
              </div>
            </div>
          </section>

          {/* Delivery Instructions & Special Notes */}
          <section className="order-details-card" aria-labelledby="notes-card-heading">
            <div className="order-details-card-header">
              <span className="portal-section-icon">
                <FileText size={18} aria-hidden="true" />
              </span>
              <div>
                <h2 id="notes-card-heading">Delivery Notes &amp; Special Instructions</h2>
                <p className="card-header-sub">Access guidelines, security procedures, or cargo handling</p>
              </div>
            </div>

            {order.notes ? (
              <div className="order-notes-box">
                <FileText size={18} className="notes-icon" aria-hidden="true" />
                <p className="order-details-notes-content">{order.notes}</p>
              </div>
            ) : (
              <div className="notes-empty-wrap">
                <FileText size={24} className="notes-empty-icon" aria-hidden="true" />
                <p>No special delivery instructions or access notes were attached to this order.</p>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Active Trip (if any), Vehicle Specs & Contacts */}
        <div className="order-details-right">
          {/* Active Trip Highlights Card (When order is dispatched) */}
          {order.trip_number && (
            <section className="order-details-card order-trip-highlight-card" aria-labelledby="trip-highlight-heading">
              <div className="trip-highlight-header">
                <div className="trip-highlight-badge">
                  <Route size={15} aria-hidden="true" />
                  <span>DISPATCHED TRIP</span>
                </div>
                <span className="trip-highlight-status">
                  <span className="status-dot" aria-hidden="true" />
                  {order.trip_status ? capitalize(order.trip_status) : 'Dispatched'}
                </span>
              </div>

              <div className="trip-highlight-body">
                <h3 id="trip-highlight-heading" className="trip-highlight-title">
                  Trip #{order.trip_number}
                </h3>
                <p className="trip-highlight-desc">
                  Driver and vehicle assigned. Live transit route, driver identity, and destination closing OTP are
                  available on the Trip Details page.
                </p>
              </div>

              <Link to={`/trips/${order.trip_number}`} className="trip-highlight-cta">
                <span>View Trip Details &amp; Closing OTP</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </section>
          )}

          {/* Vehicle and Fleet Requirements Card */}
          <section className="order-details-card" aria-labelledby="vehicle-card-heading">
            <div className="order-details-card-header">
              <span className="portal-section-icon">
                <CarFront size={18} aria-hidden="true" />
              </span>
              <div>
                <h2 id="vehicle-card-heading">Vehicle &amp; Fleet Details</h2>
                <p className="card-header-sub">Vehicle tier, passenger capacity, and pricing</p>
              </div>
            </div>

            <div className="vehicle-showcase-box">
              <div className="vehicle-showcase-header">
                <div className="vehicle-icon-bubble">
                  <CarFront size={22} aria-hidden="true" />
                </div>
                <div>
                  <span className="vehicle-sub">VEHICLE MODEL / TIER</span>
                  <h3 className="vehicle-model-name">
                    {order.vehicle_type ? capitalize(order.vehicle_type) : 'Standard Fleet'}
                  </h3>
                </div>
              </div>

              <div className="vehicle-chips-row">
                {order.passenger_count !== undefined && order.passenger_count !== null && (
                  <div className="vehicle-spec-chip">
                    <Users size={14} aria-hidden="true" />
                    <span>
                      {order.passenger_count} {order.passenger_count === 1 ? 'passenger' : 'passengers'}
                    </span>
                  </div>
                )}
                {order.estimated_amount !== undefined && order.estimated_amount !== null && (
                  <div className="vehicle-spec-chip fare-chip">
                    <IndianRupee size={14} aria-hidden="true" />
                    <span>
                      Est. Fare: <strong>₹{Number(order.estimated_amount).toFixed(2)}</strong>
                    </span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Contact & Coordination Card */}
          <section className="order-details-card" aria-labelledby="contacts-card-heading">
            <div className="order-details-card-header">
              <span className="portal-section-icon">
                <UserRound size={18} aria-hidden="true" />
              </span>
              <div>
                <h2 id="contacts-card-heading">Contact &amp; Coordination</h2>
                <p className="card-header-sub">Primary on-site contact for handover</p>
              </div>
            </div>

            <div className="contacts-content-wrap">
              <div className="contact-person-badge">
                <div className="contact-avatar">
                  {order.contact_person
                    ? order.contact_person.slice(0, 2).toUpperCase()
                    : <UserRound size={16} />}
                </div>
                <div>
                  <span className="contact-sub">COORDINATOR / PASSENGER</span>
                  <p className="contact-name">{order.contact_person || 'Not specified'}</p>
                </div>
              </div>

              <div className="contact-phones-list">
                <div className="contact-phone-item">
                  <span className="contact-sub">PICKUP CONTACT PHONE</span>
                  {order.contact_phone ? (
                    <div className="phone-actions-wrap">
                      <a href={`tel:${order.contact_phone}`} className="phone-call-btn">
                        <Phone size={14} aria-hidden="true" />
                        <span>{order.contact_phone}</span>
                      </a>
                      <button
                        type="button"
                        className="phone-copy-btn"
                        onClick={() => {
                          navigator.clipboard?.writeText(order.contact_phone!);
                          setCopiedPhone(true);
                          setTimeout(() => setCopiedPhone(false), 2000);
                        }}
                        title="Copy phone number"
                        aria-label="Copy pickup contact phone number"
                      >
                        {copiedPhone ? <Check size={13} className="text-success" /> : <Copy size={13} />}
                      </button>
                    </div>
                  ) : (
                    <p className="contact-muted">Not provided</p>
                  )}
                </div>

                {order.receiver_phone && (
                  <div className="contact-phone-item">
                    <span className="contact-sub">DESTINATION RECEIVER PHONE</span>
                    <a href={`tel:${order.receiver_phone}`} className="phone-call-btn">
                      <Phone size={14} aria-hidden="true" />
                      <span>{order.receiver_phone}</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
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
