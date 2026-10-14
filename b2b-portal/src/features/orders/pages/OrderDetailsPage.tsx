import axios from 'axios';
import {
  ArrowLeft,
  CalendarDays,
  CarFront,
  CheckCircle2,
  CircleAlert,
  Clock,
  FileText,
  IndianRupee,
  LoaderCircle,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  ShieldAlert,
  UserRound,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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

  const parsedId = Number(orderId);
  const isValidId = Boolean(orderId && Number.isSafeInteger(parsedId) && parsedId > 0);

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
      orderId={parsedId}
    />
  );
}

function OrderDetailsContent({
  companyId,
  orderId,
}: {
  companyId: number;
  orderId: number;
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
  return (
    <>
      <div className="portal-page-heading order-details-heading">
        <div>
          <p className="portal-eyebrow">Company order</p>
          <h1 id="order-details-title">Order #{order.id}</h1>
          <p className="portal-page-description">
            {order.created_at ? `Created on ${formatDateTime(order.created_at)}` : 'Transport request details and current dispatch status.'}
          </p>
        </div>
        <div className="order-details-header-badge">
          <span className={`company-order-status is-${order.status}`}>
            <span aria-hidden="true" />
            {statusLabels[order.status]}
          </span>
        </div>
      </div>

      <section
        className={`order-details-status-banner is-${order.status}`}
        aria-label="Current order status"
      >
        {order.status === 'received' && (
          <>
            <Clock size={28} aria-hidden="true" />
            <div>
              <h3>Order Received</h3>
              <p>Your transport request is currently under review by our operations team. You will be notified once dispatch assigns a driver.</p>
            </div>
          </>
        )}
        {order.status === 'accepted' && (
          <>
            <CheckCircle2 size={28} aria-hidden="true" />
            <div>
              <h3>Order Accepted</h3>
              <p>Your order has been approved and scheduled for dispatch fulfillment.</p>
            </div>
          </>
        )}
        {order.status === 'rejected' && (
          <>
            <XCircle size={28} aria-hidden="true" />
            <div>
              <h3>Order Rejected</h3>
              <p>
                {order.rejection_reason
                  ? `Rejection reason: ${order.rejection_reason}`
                  : 'This order was declined by dispatch operations. Contact support if you need further assistance.'}
              </p>
            </div>
          </>
        )}
        {order.status === 'cancelled' && (
          <>
            <CircleAlert size={28} aria-hidden="true" />
            <div>
              <h3>Order Cancelled</h3>
              <p>This order has been cancelled.</p>
            </div>
          </>
        )}
      </section>

      <div className="order-details-grid">
        {/* Route and Schedule */}
        <section className="order-details-card" aria-labelledby="route-card-heading">
          <div className="order-details-card-header">
            <span className="portal-section-icon">
              <MapPin size={20} aria-hidden="true" />
            </span>
            <h2 id="route-card-heading">Route &amp; Schedule</h2>
          </div>
          <dl className="order-details-dl">
            <div>
              <dt>
                <MapPin size={15} aria-hidden="true" />
                Pickup Address
              </dt>
              <dd>{order.pickup_location}</dd>
            </div>
            <div>
              <dt>
                <MapPin size={15} aria-hidden="true" />
                Drop Location
              </dt>
              <dd>{order.drop_location}</dd>
            </div>
            <div>
              <dt>
                <CalendarDays size={15} aria-hidden="true" />
                Requested Pickup
              </dt>
              <dd>{formatSchedule(order)}</dd>
            </div>
            <div>
              <dt>
                <Clock size={15} aria-hidden="true" />
                Est. Duration &amp; Distance
              </dt>
              <dd>
                {(order.estimated_distance_km || order.estimated_duration_minutes) ? (
                  <div className="order-details-chips">
                    {order.estimated_duration_minutes && (
                      <span className="order-details-chip">
                        Est. Duration: {formatDuration(order.estimated_duration_minutes)}
                      </span>
                    )}
                    {order.estimated_distance_km && (
                      <span className="order-details-chip">
                        Distance: {order.estimated_distance_km} km
                      </span>
                    )}
                  </div>
                ) : (
                  <span style={{ color: 'var(--on-surface-variant)', fontSize: '14px' }}>
                    Calculated upon driver dispatch
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </section>

        {/* Vehicle and Preferences */}
        <section className="order-details-card" aria-labelledby="vehicle-card-heading">
          <div className="order-details-card-header">
            <span className="portal-section-icon">
              <CarFront size={20} aria-hidden="true" />
            </span>
            <h2 id="vehicle-card-heading">Vehicle &amp; Passenger</h2>
          </div>
          <dl className="order-details-dl">
            <div>
              <dt>
                <CarFront size={15} aria-hidden="true" />
                Vehicle Type
              </dt>
              <dd>{order.vehicle_type ? capitalize(order.vehicle_type) : 'No preference'}</dd>
            </div>
            {order.passenger_count !== undefined && order.passenger_count !== null && (
              <div>
                <dt>
                  <UserRound size={15} aria-hidden="true" />
                  Passengers
                </dt>
                <dd>{order.passenger_count} {order.passenger_count === 1 ? 'passenger' : 'passengers'}</dd>
              </div>
            )}
            {order.estimated_amount !== undefined && order.estimated_amount !== null && (
              <div>
                <dt>
                  <IndianRupee size={15} aria-hidden="true" />
                  Estimated Amount
                </dt>
                <dd>₹{Number(order.estimated_amount).toFixed(2)}</dd>
              </div>
            )}
            <div>
              <dt>Order Status</dt>
              <dd>
                <span className={`company-order-status is-${order.status}`}>
                  <span aria-hidden="true" />
                  {statusLabels[order.status]}
                </span>
              </dd>
            </div>
          </dl>
        </section>

        {/* Contact Information */}
        <section className="order-details-card" aria-labelledby="contacts-card-heading">
          <div className="order-details-card-header">
            <span className="portal-section-icon">
              <UserRound size={20} aria-hidden="true" />
            </span>
            <h2 id="contacts-card-heading">Contact Details</h2>
          </div>
          <dl className="order-details-dl">
            <div>
              <dt>
                <UserRound size={15} aria-hidden="true" />
                Contact Person
              </dt>
              <dd>{order.contact_person || 'Not provided'}</dd>
            </div>
            <div>
              <dt>
                <Phone size={15} aria-hidden="true" />
                Contact Phone (Pickup)
              </dt>
              <dd>
                {order.contact_phone ? (
                  <a href={`tel:${order.contact_phone}`}>{order.contact_phone}</a>
                ) : (
                  'Not provided'
                )}
              </dd>
            </div>
            {order.receiver_phone && (
              <div>
                <dt>
                  <Phone size={15} aria-hidden="true" />
                  Receiver Phone (Drop)
                </dt>
                <dd>
                  <a href={`tel:${order.receiver_phone}`}>{order.receiver_phone}</a>
                </dd>
              </div>
            )}
          </dl>
        </section>

        {/* Special Instructions & Notes */}
        <section className="order-details-card" aria-labelledby="notes-card-heading">
          <div className="order-details-card-header">
            <span className="portal-section-icon">
              <FileText size={20} aria-hidden="true" />
            </span>
            <h2 id="notes-card-heading">Notes &amp; Instructions</h2>
          </div>
          {order.notes ? (
            <p className="order-details-notes-content">{order.notes}</p>
          ) : (
            <p style={{ color: 'var(--on-surface-variant)', fontSize: '14px', margin: 0 }}>
              No special delivery or access notes were provided for this order.
            </p>
          )}
        </section>
      </div>

      <div className="order-details-actions">
        <Link to="/orders" className="company-orders-button">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to My Orders
        </Link>
        <Link to="/orders/create" className="company-orders-button">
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

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h > 0) {
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${m} mins`;
}
