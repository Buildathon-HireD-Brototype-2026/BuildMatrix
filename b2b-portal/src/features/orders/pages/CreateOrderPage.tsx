import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft, ArrowLeftRight, ArrowUpDown, CalendarDays, CircleAlert, Clock, LoaderCircle,
  MapPin, Phone, Route, ShieldAlert, Truck, Upload, UserRound,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Field } from '../../../components/ui/Field';
import { PlacesAutocomplete } from '../../../components/ui/PlacesAutocomplete';
import { useAuth } from '../../auth/hooks/useAuth';
import type { CompanyUser } from '../../auth/types';
import { canAccessCompanyProfile, companyProfileService } from '../../profile/services/companyProfile.service';
import type { CompanyProfile } from '../../profile/types';
import { errorMessage } from '../../../utils/errors';
import { initialOrderValues, orderSchema, validatePickupDateTime } from '../order.schema';
import { orderSubmissionError } from '../orderErrors';
import { companyOrdersService, UncertainOrderCreationError } from '../services/companyOrders.service';
import {
  fetchRouteEstimate,
  formatDuration,
  type RouteEstimate,
} from '../services/routeEstimate.service';
import type { OrderFieldErrors, OrderValues } from '../types';
import '../../../assets/profile.css';
import '../../../assets/orders.css';

type ProfileState =
  | { status: 'loading' }
  | { status: 'ready'; profile: CompanyProfile | null }
  | { status: 'error'; message: string };

type EtaState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; estimate: RouteEstimate }
  | { status: 'error' };

export function CreateOrderPage() {
  const { session } = useAuth();
  return <>
    <nav className="portal-page-breadcrumb" aria-label="Breadcrumb">
      <Link to="/orders" className="portal-page-breadcrumb-link">Orders</Link>
      <span className="portal-page-breadcrumb-sep" aria-hidden="true">/</span>
      <span className="portal-page-breadcrumb-current" aria-current="page">Create Order</span>
    </nav>
    <div className="portal-page-heading">
      <div>
        <p className="portal-eyebrow">Transport orders</p>
        <h1>Create Transport Order</h1>
        <p className="portal-page-description">Tell us where and when you need transport. Our operations team will review your request.</p>
      </div>
    </div>
    {!session || !canAccessCompanyProfile(session.user)
      ? <section className="company-profile-state">
          <CircleAlert size={32} aria-hidden="true" /><h2>Company account required</h2>
          <p>Sign in with an account linked to your company to create an order.</p>
        </section>
      : <VerifiedOrderForm key={`${session.user.id}:${session.user.company_id}`} user={session.user} />}
  </>;
}

function VerifiedOrderForm({ user }: { user: CompanyUser }) {
  const [state, setState] = useState<ProfileState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    companyProfileService.get(user, controller.signal)
      .then(profile => { if (!controller.signal.aborted) setState({ status: 'ready', profile }); })
      .catch(error  => { if (!controller.signal.aborted) setState({ status: 'error', message: errorMessage(error) }); });
    return () => controller.abort();
  }, [user.id, user.company_id, attempt]);

  if (state.status === 'loading') return (
    <section className="company-profile-state" aria-busy="true">
      <LoaderCircle className="spinner" size={28} aria-hidden="true" />
      <p role="status">Checking company verification status...</p>
    </section>
  );

  if (state.status === 'error') return (
    <section className="company-profile-state">
      <CircleAlert size={32} aria-hidden="true" />
      <h2>Could not check company verification</h2>
      <p role="alert">{state.message}</p>
      <button type="button" className="company-profile-button secondary" onClick={() => setAttempt(v => v + 1)}>Try again</button>
    </section>
  );

  const status = state.profile?.status?.toLowerCase() || 'onboarding';
  if (status !== 'verified' && status !== 'active') {
    const underReview = status === 'under_review';
    const suspended   = status === 'suspended';
    return (
      <section className="company-profile-state order-verification-state">
        {underReview ? <Clock size={36} aria-hidden="true" /> : <ShieldAlert size={36} aria-hidden="true" />}
        <h2>{underReview ? 'Verification In Progress' : suspended ? 'Company account suspended' : 'Account Verification Required'}</h2>
        <p>
          {underReview
            ? 'Your compliance documents are under review. You can create orders once our operations team approves your account.'
            : suspended
            ? 'Order creation is unavailable while your account is suspended. Contact your administrator for help.'
            : 'Before creating transport orders, submit your company compliance documents for review and approval.'}
        </p>
        <div className="order-state-actions">
          <Link to="/" className="company-profile-button secondary"><ArrowLeft size={16} aria-hidden="true" />Back to Dashboard</Link>
          {!suspended && (
            <Link to="/documents" className="company-profile-button">
              <Upload size={16} aria-hidden="true" />
              {underReview ? 'View Submitted Documents' : 'Upload Compliance Documents'}
            </Link>
          )}
        </div>
      </section>
    );
  }

  return <OrderForm companyId={state.profile!.id} />;
}

function OrderForm({ companyId }: { companyId: number }) {
  const navigate   = useNavigate();
  const [values, setValues]     = useState<OrderValues>(initialOrderValues);
  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [dropCoords, setDropCoords]     = useState<{ lat: number; lon: number } | null>(null);
  const [swapRotation, setSwapRotation] = useState(0);
  const [isSwapping, setIsSwapping]     = useState(false);
  const [errors, setErrors]     = useState<OrderFieldErrors>({});
  const [message, setMessage]   = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [eta, setEta]           = useState<EtaState>({ status: 'idle' });

  const inFlight   = useRef(false);
  const mounted    = useRef(true);
  const formRef    = useRef<HTMLFormElement>(null);
  const errorRef   = useRef<HTMLDivElement>(null);
  const etaAbort   = useRef<AbortController | null>(null);
  const etaTimer   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timeZone   = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // ── ETA auto-fetch: debounce 1.5s after BOTH addresses are filled ──────────
  useEffect(() => {
    const pickup = values.pickup_location.trim();
    const drop   = values.drop_location.trim();

    // Clear previous timer + abort any in-flight request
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
        controller.signal,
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
    const prevDrop   = values.drop_location;
    const prevPickupCoords = pickupCoords;
    const prevDropCoords   = dropCoords;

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
    try {
      // Pass the read-only estimate — admin decides final amount
      const estimate = eta.status === 'ready' ? eta.estimate : null;
      const order = await companyOrdersService.create(result.data, estimate);
      if (!mounted.current) return;
      if (order.company_id && companyId && order.company_id !== companyId) {
        throw new Error('We could not confirm this order belongs to your company. Check My Orders before submitting again.');
      }
      navigate('/orders', { replace: true, state: { createdOrderId: order.id, createdCompanyId: companyId } });
    } catch (error) {
      if (!mounted.current) return;
      if (error instanceof UncertainOrderCreationError) {
        // Safe redirect to My Orders to prevent repeated duplicate clicks
        navigate('/orders', { replace: true, state: { checkSubmitted: true } });
        return;
      }
      const failure = orderSubmissionError(error);
      setErrors(failure.fields);
      setMessage(failure.message);
      inFlight.current = false;
      setSubmitting(false);
      focusErrors();
    }
  }

  const currentEstimate = eta.status === 'ready' ? eta.estimate : null;

  return (
    <form ref={formRef} onSubmit={submit} noValidate aria-label="Create transport order" aria-busy={submitting} className="company-profile-card order-form">
      <div className="company-profile-card-heading order-form-heading">
        <span className="portal-section-icon"><Truck size={24} aria-hidden="true" /></span>
        <div><h2>Order details</h2><p>Fields marked with * are required.</p></div>
      </div>
      <div className="order-form-body">
        {message && (
          <div ref={errorRef} className="alert error order-submit-error" role="alert" tabIndex={-1}>
            <span>{message}</span><Link to="/orders">View My Orders</Link>
          </div>
        )}

        <fieldset disabled={submitting} className="order-fields">
          <legend className="company-profile-sr-only">Route and pickup schedule</legend>
          <div className="order-section-heading">
            <h3>Route &amp; schedule</h3>
            <p>Use full addresses so our team can plan your trip.</p>
          </div>

          <div className="order-route-row order-wide">
            <div className={`order-route-col${isSwapping ? ' is-swapping-pickup' : ''}`}>
              <PlacesAutocomplete
                id="order-pickup" label="Pickup address" required pinColor="pickup"
                value={values.pickup_location}
                onChange={(a, coords) => {
                  setField('pickup_location', a);
                  setPickupCoords(coords ?? null);
                }}
                error={errors.pickup_location} disabled={submitting}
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
                id="order-drop" label="Drop location" required pinColor="drop"
                value={values.drop_location}
                onChange={(a, coords) => {
                  setField('drop_location', a);
                  setDropCoords(coords ?? null);
                }}
                error={errors.drop_location} disabled={submitting}
              />
            </div>
          </div>

          {/* ── ETA estimate card ── */}
          {eta.status === 'loading' && (
            <div className="order-eta-card order-eta-card--loading order-wide" aria-live="polite" aria-label="Calculating route estimate">
              <LoaderCircle size={16} className="spinner order-eta-spinner" aria-hidden="true" />
              <span>Calculating route estimate…</span>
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
                  : 'Estimated via road · Admin sets final amount'}
              </div>
            </div>
          )}

          {eta.status === 'error' && (
            <p className="field-hint order-wide order-eta-unavailable">
              Route estimate unavailable — you can still submit the order.
            </p>
          )}

          <Field label="Pickup date *" name="requested_date" icon={<CalendarDays size={18} />} type="date" required value={values.requested_date} onChange={e => setField('requested_date', e.target.value)} error={errors.requested_date} />
          <Field label="Pickup time *" name="requested_time" icon={<Clock size={18} />} type="time" required value={values.requested_time} onChange={e => setField('requested_time', e.target.value)} error={errors.requested_time} hint={`Time zone: ${timeZone}. Choose a future pickup time.`} />
        </fieldset>

        <fieldset disabled={submitting} className="order-fields">
          <legend className="company-profile-sr-only">Vehicle, passengers and contact</legend>
          <div className="order-section-heading">
            <h3>Vehicle &amp; Passenger Details</h3>
            <p>Specify the required vehicle model and passenger capacity.</p>
          </div>

          <div className="field">
            <label htmlFor="order-vehicle">Vehicle type</label>
            <select
              id="order-vehicle"
              name="vehicle_type"
              value={values.vehicle_type}
              onChange={e => setField('vehicle_type', e.target.value)}
              aria-invalid={Boolean(errors.vehicle_type)}
              aria-describedby={errors.vehicle_type ? 'order-vehicle-error' : undefined}
            >
              <option value="">No preference</option>
              <option value="sedan">Sedan</option>
              <option value="suv">SUV</option>
              <option value="van">Van</option>
              <option value="bus">Bus</option>
              <option value="truck">Truck</option>
            </select>
            {errors.vehicle_type && <p id="order-vehicle-error" className="field-error" role="alert">{errors.vehicle_type}</p>}
          </div>

          <div className="field">
            <label htmlFor="order-passengers">Passenger count</label>
            <div className="input-wrap">
              <input
                id="order-passengers"
                name="passenger_count"
                type="number"
                min={1}
                max={50}
                placeholder="Number of passengers (optional)"
                value={values.passenger_count ?? ''}
                onChange={e => setField('passenger_count', e.target.value)}
                aria-invalid={Boolean(errors.passenger_count)}
                aria-describedby={errors.passenger_count ? 'order-passengers-error' : undefined}
              />
            </div>
            {errors.passenger_count && <p id="order-passengers-error" className="field-error" role="alert">{errors.passenger_count}</p>}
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

          <Field
            label="Receiver phone"
            name="receiver_phone"
            icon={<Phone size={18} />}
            type="tel"
            placeholder="e.g. 9876543211"
            value={values.receiver_phone || ''}
            onChange={e => setField('receiver_phone', e.target.value)}
            error={errors.receiver_phone}
          />

          <div className="field order-wide">
            <label htmlFor="order-notes">Notes</label>
            <textarea id="order-notes" name="notes" rows={4} maxLength={1000}
              placeholder="Access instructions, delivery requirements or other details"
              value={values.notes} onChange={e => setField('notes', e.target.value)}
              aria-invalid={Boolean(errors.notes)}
              aria-describedby={`order-notes-hint${errors.notes ? ' order-notes-error' : ''}`}
            />
            <p id="order-notes-hint" className="field-hint">{values.notes.length}/1000 characters</p>
            {errors.notes && <p id="order-notes-error" className="field-error" role="alert">{errors.notes}</p>}
          </div>
        </fieldset>

        <div className="company-profile-actions order-form-actions">
          <p role="status">
            {submitting ? 'Submitting your order. Please wait...' : 'Your order will be sent to our operations team for review.'}
          </p>
          <button type="button" className="company-profile-button secondary" disabled={submitting} onClick={() => navigate('/orders')}>Cancel</button>
          <button type="submit" className="company-profile-button" disabled={submitting}>
            {submitting && <LoaderCircle size={16} className="spinner" aria-hidden="true" />}
            {submitting ? 'Submitting...' : 'Submit Order'}
          </button>
        </div>
      </div>
    </form>
  );
}
