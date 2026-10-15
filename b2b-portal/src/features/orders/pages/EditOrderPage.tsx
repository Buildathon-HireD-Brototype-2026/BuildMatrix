import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpDown,
  CalendarDays,
  CircleAlert,
  Clock,
  LoaderCircle,
  MapPin,
  Pencil,
  Phone,
  Route,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { Field } from '../../../components/ui/Field';
import { PlacesAutocomplete } from '../../../components/ui/PlacesAutocomplete';
import { useAuth } from '../../auth/hooks/useAuth';
import type { CompanyUser } from '../../auth/types';
import { canAccessCompanyProfile, companyProfileService } from '../../profile/services/companyProfile.service';
import type { CompanyProfile } from '../../profile/types';
import { errorMessage } from '../../../utils/errors';
import { orderSchema, validatePickupDateTime } from '../order.schema';
import { orderSubmissionError } from '../orderErrors';
import { companyOrdersService } from '../services/companyOrders.service';
import {
  fetchRouteEstimate,
  formatDuration,
  type RouteEstimate,
} from '../services/routeEstimate.service';
import type { CompanyOrder, OrderFieldErrors, OrderValues } from '../types';
import '../../../assets/profile.css';
import '../../../assets/orders.css';
import '../../../assets/order-details.css';

type OrderLoadState =
  | { status: 'loading' }
  | { status: 'ready'; order: CompanyOrder }
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'error'; message: string };

type EtaState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; estimate: RouteEstimate }
  | { status: 'error' };

export function EditOrderPage() {
  const { session } = useAuth();
  const { orderId } = useParams<{ orderId: string }>();

  if (!session || !canAccessCompanyProfile(session.user)) {
    return (
      <>
        <div className="portal-page-heading">
          <div>
            <p className="portal-eyebrow">Transport orders</p>
            <h1>Edit Transport Order</h1>
            <p className="portal-page-description">Sign in with an account linked to your company to edit an order.</p>
          </div>
        </div>
        <section className="company-profile-state">
          <CircleAlert size={32} aria-hidden="true" />
          <h2>Company account required</h2>
          <p>Sign in with an account linked to your company to edit an order.</p>
          <Link to="/login" className="company-profile-button">Go to Login</Link>
        </section>
      </>
    );
  }

  const isValidId = Boolean(orderId && orderId.trim().length > 0);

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
    <VerifiedOrderEditLoader
      key={`${session.user.id}:${session.user.company_id}:${orderId}:${session.accessToken}`}
      user={session.user}
      orderId={orderId!}
    />
  );
}

function VerifiedOrderEditLoader({ user, orderId }: { user: CompanyUser; orderId: number | string }) {
  const [profileState, setProfileState] = useState<{ status: 'loading' } | { status: 'ready'; profile: CompanyProfile | null } | { status: 'error'; message: string }>({ status: 'loading' });
  const [orderState, setOrderState] = useState<OrderLoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setProfileState({ status: 'loading' });
    setOrderState({ status: 'loading' });

    // Load company profile
    companyProfileService.get(user, controller.signal)
      .then(profile => {
        if (!controller.signal.aborted) setProfileState({ status: 'ready', profile });
      })
      .catch(error => {
        if (!controller.signal.aborted) setProfileState({ status: 'error', message: errorMessage(error) });
      });

    // Load order
    companyOrdersService.getById(orderId, controller.signal)
      .then(order => {
        if (controller.signal.aborted) return;
        if (order.company_id !== user.company_id) {
          setOrderState({ status: 'forbidden' });
          return;
        }
        setOrderState({ status: 'ready', order });
      })
      .catch(error => {
        if (controller.signal.aborted) return;
        if (axios.isAxiosError(error)) {
          if (error.response?.status === 404) {
            setOrderState({ status: 'not_found' });
            return;
          }
          if (error.response?.status === 403) {
            setOrderState({ status: 'forbidden' });
            return;
          }
        }
        setOrderState({ status: 'error', message: errorMessage(error) });
      });

    return () => controller.abort();
  }, [user, orderId, attempt]);

  if (profileState.status === 'loading' || orderState.status === 'loading') {
    return (
      <section className="company-profile-state" aria-busy="true">
        <LoaderCircle className="spinner" size={28} aria-hidden="true" />
        <p role="status">Loading order information...</p>
      </section>
    );
  }

  if (profileState.status === 'error') {
    return (
      <section className="company-profile-state">
        <CircleAlert size={32} aria-hidden="true" />
        <h2>Could not verify company account</h2>
        <p role="alert">{profileState.message}</p>
        <button type="button" className="company-profile-button secondary" onClick={() => setAttempt(v => v + 1)}>
          Try again
        </button>
      </section>
    );
  }

  if (orderState.status === 'not_found') {
    return (
      <div className="order-details-container">
        <section className="company-orders-state" aria-labelledby="order-not-found-heading">
          <CircleAlert size={36} aria-hidden="true" />
          <h2 id="order-not-found-heading">Order not found</h2>
          <p>We couldn't find an order with ID #{orderId}. It may have been removed or does not exist.</p>
          <Link to="/orders" className="company-orders-button">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to My Orders
          </Link>
        </section>
      </div>
    );
  }

  if (orderState.status === 'forbidden') {
    return (
      <div className="order-details-container">
        <section className="company-orders-state" aria-labelledby="order-forbidden-heading">
          <ShieldAlert size={36} aria-hidden="true" />
          <h2 id="order-forbidden-heading">Access restricted</h2>
          <p>This order belongs to another company account. You can only modify orders created by your own company.</p>
          <Link to="/orders" className="company-orders-button">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to My Orders
          </Link>
        </section>
      </div>
    );
  }

  if (orderState.status === 'error') {
    return (
      <div className="order-details-container">
        <section className="company-orders-state" aria-labelledby="order-error-heading">
          <CircleAlert size={36} aria-hidden="true" />
          <h2 id="order-error-heading">Couldn't load order details</h2>
          <p role="alert">{orderState.message}</p>
          <div className="order-state-actions">
            <Link to="/orders" className="company-orders-button">
              <ArrowLeft size={16} aria-hidden="true" />
              Back to My Orders
            </Link>
            <button type="button" className="company-orders-button" onClick={() => setAttempt(v => v + 1)}>
              Try again
            </button>
          </div>
        </section>
      </div>
    );
  }

  const order = orderState.order;

  // Safeguard: Check if order is editable (strictly 'received')
  if (order.status !== 'received') {
    const isAccepted = order.status === 'accepted';
    const orderRef = order.order_number || order.id;
    return (
      <div className="order-details-container">
        <div className="order-details-top-bar">
          <Link to={`/orders/${orderRef}`} className="order-details-back-btn">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Order Details
          </Link>
        </div>

        <section className={`company-profile-state order-verification-state ${isAccepted ? 'is-restricted-state' : ''}`}>
          {isAccepted ? <Clock size={36} aria-hidden="true" style={{ color: 'var(--tertiary)' }} /> : <CircleAlert size={36} aria-hidden="true" />}
          <h2>{isAccepted ? 'Order Accepted — Direct Editing Restricted' : `Cannot Edit ${capitalize(order.status)} Order`}</h2>
          <p>
            {isAccepted
              ? 'This order has already been accepted and scheduled for dispatch fulfillment. To prevent scheduling and driver assignment conflicts, direct edits are locked. If you need to make changes to your route, pickup time, or vehicle requirements, please contact Admin Operations directly.'
              : `This order is marked as ${order.status} and cannot be modified. Please create a new order if transport is required.`}
          </p>
          <div className="order-state-actions">
            <Link to={`/orders/${orderRef}`} className="company-profile-button">
              View Order Details
            </Link>
            <Link to="/orders" className="company-profile-button secondary">
              <ArrowLeft size={16} aria-hidden="true" />
              Back to My Orders
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return <EditOrderForm order={order} />;
}

function EditOrderForm({ order }: { order: CompanyOrder }) {
  const navigate = useNavigate();

  // Populate initial values from order
  const [values, setValues] = useState<OrderValues>({
    pickup_location: order.pickup_location || '',
    drop_location: order.drop_location || '',
    requested_date: order.requested_date ? order.requested_date.slice(0, 10) : '',
    requested_time: order.requested_time ? order.requested_time.slice(0, 5) : '',
    vehicle_type: order.vehicle_type || '',
    passenger_count: order.passenger_count || 1,
    contact_person: order.contact_person || '',
    contact_phone: order.contact_phone || '',
    notes: order.notes || '',
  });

  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [dropCoords, setDropCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [swapRotation, setSwapRotation] = useState(0);
  const [isSwapping, setIsSwapping] = useState(false);
  const [errors, setErrors] = useState<OrderFieldErrors>({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Initial ETA from existing order if present
  const initialEstimate: RouteEstimate | null =
    order.estimated_distance_km && order.estimated_duration_minutes
      ? {
          distance_km: order.estimated_distance_km,
          duration_minutes: order.estimated_duration_minutes,
          source: 'osrm',
        }
      : null;

  const [eta, setEta] = useState<EtaState>(
    initialEstimate ? { status: 'ready', estimate: initialEstimate } : { status: 'idle' }
  );

  const inFlight = useRef(false);
  const mounted = useRef(true);
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const etaAbort = useRef<AbortController | null>(null);
  const etaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialRender = useRef(true);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // ── ETA auto-fetch on route change (debounced) ─────────────────────────────
  useEffect(() => {
    // Skip recalculation on first load if we already have initial estimate
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }

    const pickup = values.pickup_location.trim();
    const drop = values.drop_location.trim();

    if (etaTimer.current) clearTimeout(etaTimer.current);
    etaAbort.current?.abort();

    if (pickup.length < 10 || drop.length < 10) {
      setEta({ status: 'idle' });
      return;
    }

    setEta({ status: 'loading' });
    etaTimer.current = setTimeout(async () => {
      const controller = new AbortController();
      etaAbort.current = controller;
      const result = await fetchRouteEstimate(
        pickup,
        drop,
        { pickupCoords, dropCoords },
        controller.signal
      );
      if (!mounted.current || controller.signal.aborted) return;
      if (result) {
        setEta({ status: 'ready', estimate: result });
      } else {
        setEta({ status: 'error' });
      }
    }, 1500);

    return () => {
      if (etaTimer.current) clearTimeout(etaTimer.current);
      etaAbort.current?.abort();
    };
  }, [values.pickup_location, values.drop_location, pickupCoords, dropCoords]);

  // Real-time schedule validation: immediately clears or updates the error as user changes date/time
  useEffect(() => {
    if (values.requested_date && values.requested_time) {
      const err = validatePickupDateTime(values.requested_date, values.requested_time);
      setErrors(prev => {
        if (err) {
          return { ...prev, requested_time: err };
        } else if (
          prev.requested_time === 'Choose a pickup date and time in the future.' ||
          prev.requested_time === 'Choose a valid pickup date and time in your time zone.' ||
          prev.requested_date
        ) {
          const next = { ...prev };
          delete next.requested_time;
          delete next.requested_date;
          return next;
        }
        return prev;
      });
    }
  }, [values.requested_date, values.requested_time]);

  function setField<K extends keyof OrderValues>(field: K, value: OrderValues[K]) {
    setValues(prev => ({ ...prev, [field]: value }));
    setErrors(prev => {
      const next = { ...prev };
      delete next[field];
      if (field === 'requested_date' || field === 'requested_time') {
        delete next.requested_date;
        delete next.requested_time;
      }
      return next;
    });
    if (message) setMessage('');
  }

  function handleSwapLocations() {
    if (submitting) return;
    if (!values.pickup_location && !values.drop_location) return;

    setSwapRotation(prev => prev + 180);
    setIsSwapping(true);
    setTimeout(() => setIsSwapping(false), 450);

    const prevPickup = values.pickup_location;
    const prevDrop = values.drop_location;
    const prevPickupCoords = pickupCoords;
    const prevDropCoords = dropCoords;

    setValues(prev => ({
      ...prev,
      pickup_location: prevDrop,
      drop_location: prevPickup,
    }));
    setPickupCoords(prevDropCoords);
    setDropCoords(prevPickupCoords);
    setErrors(prev => ({
      ...prev,
      pickup_location: prev.drop_location,
      drop_location: prev.pickup_location,
    }));
  }

  function focusErrors() {
    requestAnimationFrame(() => {
      const invalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      (invalid || errorRef.current)?.focus();
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    setMessage('');

    const result = orderSchema.safeParse(values);
    if (!result.success) {
      const failure = orderSubmissionError(result.error);
      setErrors(failure.fields);
      setMessage(failure.message);
      focusErrors();
      return;
    }

    inFlight.current = true;
    setSubmitting(true);
    setErrors({});

    const orderRef = order.order_number || order.id;

    try {
      const estimate = eta.status === 'ready' ? eta.estimate : null;
      await companyOrdersService.update(orderRef, result.data, estimate);
      if (!mounted.current) return;
      navigate(`/orders/${orderRef}`, { replace: true, state: { updated: true } });
    } catch (error) {
      if (!mounted.current) return;
      const failure = orderSubmissionError(error);
      setErrors(failure.fields);
      setMessage(failure.message);
      inFlight.current = false;
      setSubmitting(false);
      focusErrors();
    }
  }

  const currentEstimate = eta.status === 'ready' ? eta.estimate : null;
  const orderRef = order.order_number || order.id;

  return (
    <>
      <div className="order-details-top-bar">
        <Link to={`/orders/${orderRef}`} className="order-details-back-btn">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Order #{orderRef}
        </Link>
      </div>

      <div className="portal-page-heading">
        <div>
          <p className="portal-eyebrow">Transport orders</p>
          <h1>Edit Order #{orderRef}</h1>
          <p className="portal-page-description">
            Update your order requirements. Changes will be saved directly to the order and reflected in operations dispatch.
          </p>
        </div>
        <div className="order-details-header-badge">
          <span className="company-order-status is-received">
            <span aria-hidden="true" />
            Received · Editable
          </span>
        </div>
      </div>

      <form
        ref={formRef}
        onSubmit={submit}
        noValidate
        aria-label={`Edit order #${orderRef}`}
        aria-busy={submitting}
        className="company-profile-card order-form"
      >
        <div className="company-profile-card-heading order-form-heading">
          <span className="portal-section-icon">
            <Pencil size={24} aria-hidden="true" />
          </span>
          <div>
            <h2>Modify order details</h2>
            <p>Fields marked with * are required. You can edit orders while in 'Received' status.</p>
          </div>
        </div>

        <div className="order-form-body">
          {message && (
            <div ref={errorRef} className="alert error order-submit-error" role="alert" tabIndex={-1}>
              <span>{message}</span>
              <Link to={`/orders/${orderRef}`}>View current order details</Link>
            </div>
          )}

          <fieldset disabled={submitting} className="order-fields">
            <legend className="company-profile-sr-only">Route and pickup schedule</legend>
            <div className="order-section-heading">
              <h3>Route &amp; schedule</h3>
              <p>Specify the pickup address, destination, and requested timing.</p>
            </div>

            <div className="order-route-row order-wide">
              <div className={`order-route-col${isSwapping ? ' is-swapping-pickup' : ''}`}>
                <PlacesAutocomplete
                  id="order-pickup"
                  label="Pickup address"
                  required
                  pinColor="pickup"
                  value={values.pickup_location}
                  onChange={(a, coords) => {
                    setField('pickup_location', a);
                    setPickupCoords(coords ?? null);
                  }}
                  error={errors.pickup_location}
                  disabled={submitting}
                />
              </div>

              <div className="order-route-swap-wrap" aria-hidden="false">
                <button
                  type="button"
                  className={`order-route-swap-btn${isSwapping ? ' is-active' : ''}`}
                  onClick={handleSwapLocations}
                  disabled={submitting || (!values.pickup_location && !values.drop_location)}
                  title="Swap pickup address and drop location"
                  aria-label="Swap pickup address and drop location"
                >
                  <span
                    className="order-route-swap-icon"
                    style={{ transform: `rotate(${swapRotation}deg)` }}
                    aria-hidden="true"
                  >
                    <ArrowLeftRight size={16} className="swap-icon-desktop" />
                    <ArrowUpDown size={16} className="swap-icon-mobile" />
                  </span>
                </button>
              </div>

              <div className={`order-route-col${isSwapping ? ' is-swapping-drop' : ''}`}>
                <PlacesAutocomplete
                  id="order-drop"
                  label="Drop location"
                  required
                  pinColor="drop"
                  value={values.drop_location}
                  onChange={(a, coords) => {
                    setField('drop_location', a);
                    setDropCoords(coords ?? null);
                  }}
                  error={errors.drop_location}
                  disabled={submitting}
                />
              </div>
            </div>

            {/* ETA estimate card */}
            {eta.status === 'loading' && (
              <div
                className="order-eta-card order-eta-card--loading order-wide"
                aria-live="polite"
                aria-label="Calculating updated route estimate"
              >
                <LoaderCircle size={16} className="spinner order-eta-spinner" aria-hidden="true" />
                <span>Recalculating route estimate…</span>
              </div>
            )}

            {eta.status === 'ready' && currentEstimate && (
              <div className="order-eta-card order-wide" aria-label="Route estimate" role="status">
                <div className="order-eta-stat">
                  <Route size={15} className="order-eta-icon" aria-hidden="true" />
                  <span className="order-eta-value">{currentEstimate.distance_km} km</span>
                  <span className="order-eta-label">distance</span>
                </div>
                <div className="order-eta-divider" />
                <div className="order-eta-stat">
                  <Clock size={15} className="order-eta-icon" aria-hidden="true" />
                  <span className="order-eta-value">{formatDuration(currentEstimate.duration_minutes)}</span>
                  <span className="order-eta-label">estimated time</span>
                </div>
                <div className="order-eta-note">
                  <MapPin size={11} aria-hidden="true" />
                  {currentEstimate.source === 'straight_line'
                    ? 'Approximate (road routing unavailable)'
                    : 'Estimated via road · Operations confirms final amount'}
                </div>
              </div>
            )}

            {eta.status === 'error' && (
              <p className="field-hint order-wide order-eta-unavailable">
                Route estimate calculation unavailable — changes will still be saved.
              </p>
            )}

            <Field
              label="Pickup date *"
              name="requested_date"
              icon={<CalendarDays size={18} />}
              type="date"
              required
              value={values.requested_date}
              onChange={e => setField('requested_date', e.target.value)}
              error={errors.requested_date}
            />
            <Field
              label="Pickup time *"
              name="requested_time"
              icon={<Clock size={18} />}
              type="time"
              required
              value={values.requested_time}
              onChange={e => setField('requested_time', e.target.value)}
              error={errors.requested_time}
              hint={`Time zone: ${timeZone}. Choose scheduled pickup time.`}
            />
          </fieldset>

          <fieldset disabled={submitting} className="order-fields">
            <legend className="company-profile-sr-only">Vehicle and passenger details</legend>
            <div className="order-section-heading">
              <h3>Vehicle &amp; Passenger Details</h3>
              <p>Specify the required vehicle model and passenger capacity.</p>
            </div>

            <div className="field">
              <label htmlFor="order-vehicle">Vehicle model name *</label>
              <div className="input-wrap">
                <input
                  id="order-vehicle"
                  name="vehicle_type"
                  type="text"
                  required
                  placeholder="e.g. Toyota Innova, Honda City, Swift Dzire, Tata Ace…"
                  maxLength={100}
                  value={values.vehicle_type}
                  onChange={e => setField('vehicle_type', e.target.value)}
                  aria-invalid={Boolean(errors.vehicle_type)}
                  aria-describedby={errors.vehicle_type ? 'order-vehicle-error' : undefined}
                />
              </div>
              {errors.vehicle_type && (
                <p id="order-vehicle-error" className="field-error" role="alert">
                  {errors.vehicle_type}
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor="order-passengers">Passenger count *</label>
              <div className="input-wrap">
                <input
                  id="order-passengers"
                  name="passenger_count"
                  type="number"
                  min={1}
                  max={50}
                  required
                  placeholder="Number of passengers (min 1)"
                  value={values.passenger_count}
                  onChange={e =>
                    setField(
                      'passenger_count',
                      e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value, 10) || 1)
                    )
                  }
                  aria-invalid={Boolean(errors.passenger_count)}
                  aria-describedby={errors.passenger_count ? 'order-passengers-error' : undefined}
                />
              </div>
              {errors.passenger_count && (
                <p id="order-passengers-error" className="field-error" role="alert">
                  {errors.passenger_count}
                </p>
              )}
            </div>

            <div className="order-section-heading order-wide">
              <h3>Contact Details &amp; Notes</h3>
              <p>Provide contact person information for dispatch coordination.</p>
            </div>

            <Field
              label="Contact person / name"
              name="contact_person"
              icon={<UserRound size={18} />}
              type="text"
              placeholder="e.g. Rahul Sharma"
              value={values.contact_person}
              onChange={e => setField('contact_person', e.target.value)}
              error={errors.contact_person}
            />

            <Field
              label="Contact phone number"
              name="contact_phone"
              icon={<Phone size={18} />}
              type="tel"
              placeholder="e.g. 9876543210"
              value={values.contact_phone}
              onChange={e => setField('contact_phone', e.target.value)}
              error={errors.contact_phone}
            />

            <div className="field order-wide">
              <label htmlFor="order-notes">Notes</label>
              <textarea
                id="order-notes"
                name="notes"
                rows={4}
                maxLength={1000}
                placeholder="Access instructions, delivery requirements or other details"
                value={values.notes}
                onChange={e => setField('notes', e.target.value)}
                aria-invalid={Boolean(errors.notes)}
                aria-describedby={`order-notes-hint${errors.notes ? ' order-notes-error' : ''}`}
              />
              <p id="order-notes-hint" className="field-hint">
                {values.notes.length}/1000 characters
              </p>
              {errors.notes && (
                <p id="order-notes-error" className="field-error" role="alert">
                  {errors.notes}
                </p>
              )}
            </div>
          </fieldset>

          <div className="company-profile-actions order-form-actions">
            <p role="status">
              {submitting
                ? 'Updating your order. Please wait...'
                : 'Changes will be saved to your order immediately.'}
            </p>
            <button
              type="button"
              className="company-profile-button secondary"
              disabled={submitting}
              onClick={() => navigate(`/orders/${orderRef}`)}
            >
              Cancel
            </button>
            <button type="submit" className="company-profile-button" disabled={submitting}>
              {submitting && <LoaderCircle size={16} className="spinner" aria-hidden="true" />}
              {submitting ? 'Saving changes...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </form>
    </>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
