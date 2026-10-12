import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, CalendarDays, CircleAlert, Clock, LoaderCircle, MapPin, Phone, ShieldAlert, Truck, Upload, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Field } from '../../../components/ui/Field';
import { useAuth } from '../../auth/hooks/useAuth';
import type { CompanyUser } from '../../auth/types';
import { canAccessCompanyProfile, companyProfileService } from '../../profile/services/companyProfile.service';
import type { CompanyProfile } from '../../profile/types';
import { errorMessage } from '../../../utils/errors';
import { initialOrderValues, orderSchema } from '../order.schema';
import { orderSubmissionError } from '../orderErrors';
import { companyOrdersService } from '../services/companyOrders.service';
import type { OrderFieldErrors, OrderValues } from '../types';
import '../../../assets/profile.css';
import '../../../assets/orders.css';

type ProfileState = { status: 'loading' } | { status: 'ready'; profile: CompanyProfile | null } | { status: 'error'; message: string };

export function CreateOrderPage() {
  const { session } = useAuth();
  return <>
    <div className="portal-page-heading">
      <div><p className="portal-eyebrow">Transport orders</p><h1>Create Transport Order</h1>
        <p className="portal-page-description">Tell us where and when you need transport. Our operations team will review your request.</p>
      </div>
    </div>
    {!session || !canAccessCompanyProfile(session.user) ? <section className="company-profile-state">
      <CircleAlert size={32} aria-hidden="true" /><h2>Company account required</h2>
      <p>Sign in with an account linked to your company to create an order.</p>
    </section> : <VerifiedOrderForm key={`${session.user.id}:${session.user.company_id}:${session.accessToken}`} user={session.user} />}
  </>;
}

function VerifiedOrderForm({ user }: { user: CompanyUser }) {
  const [state, setState] = useState<ProfileState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    companyProfileService.get(user, controller.signal).then(profile => {
      if (!controller.signal.aborted) setState({ status: 'ready', profile });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ status: 'error', message: errorMessage(error) });
    });
    return () => controller.abort();
  }, [user, attempt]);

  if (state.status === 'loading') return <section className="company-profile-state" aria-busy="true">
    <LoaderCircle className="spinner" size={28} aria-hidden="true" /><p role="status">Checking company verification status...</p>
  </section>;

  if (state.status === 'error') return <section className="company-profile-state">
    <CircleAlert size={32} aria-hidden="true" /><h2>Could not check company verification</h2>
    <p role="alert">{state.message}</p>
    <button type="button" className="company-profile-button secondary" onClick={() => setAttempt(value => value + 1)}>Try again</button>
  </section>;

  const status = state.profile?.status?.toLowerCase() || 'onboarding';
  if (status !== 'verified' && status !== 'active') {
    const underReview = status === 'under_review';
    const suspended = status === 'suspended';
    return <section className="company-profile-state order-verification-state">
      {underReview ? <Clock size={36} aria-hidden="true" /> : <ShieldAlert size={36} aria-hidden="true" />}
      <h2>{underReview ? 'Verification In Progress' : suspended ? 'Company account suspended' : 'Account Verification Required'}</h2>
      <p>{underReview
        ? 'Your compliance documents are under review. You can create orders once our operations team approves your account.'
        : suspended ? 'Order creation is unavailable while your account is suspended. Contact your administrator for help.'
        : 'Before creating transport orders, submit your company compliance documents for review and approval.'}</p>
      <div className="order-state-actions">
        <Link to="/" className="company-profile-button secondary"><ArrowLeft size={16} aria-hidden="true" />Back to Dashboard</Link>
        {!suspended && <Link to="/documents" className="company-profile-button"><Upload size={16} aria-hidden="true" />{underReview ? 'View Submitted Documents' : 'Upload Compliance Documents'}</Link>}
      </div>
    </section>;
  }

  return <OrderForm companyId={state.profile!.id} />;
}

function OrderForm({ companyId }: { companyId: number }) {
  const navigate = useNavigate();
  const [values, setValues] = useState<OrderValues>(initialOrderValues);
  const [errors, setErrors] = useState<OrderFieldErrors>({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function setField(field: keyof OrderValues, value: string) {
    setValues(previous => ({ ...previous, [field]: value }));
    setErrors(previous => ({ ...previous, [field]: undefined }));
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
      const order = await companyOrdersService.create(result.data);
      if (!mounted.current) return;
      if (order.company_id !== companyId) throw new Error('We could not confirm this order belongs to your company. Check My Orders before submitting again.');
      navigate('/orders', { replace: true, state: { createdOrderId: order.id, createdCompanyId: companyId } });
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

  return <form ref={formRef} onSubmit={submit} noValidate aria-label="Create transport order" aria-busy={submitting} className="company-profile-card order-form">
    <div className="company-profile-card-heading order-form-heading">
      <span className="portal-section-icon"><Truck size={24} aria-hidden="true" /></span>
      <div><h2>Order details</h2><p>Fields marked with * are required. All other details are optional.</p></div>
    </div>
    <div className="order-form-body">
      {message && <div ref={errorRef} className="alert error order-submit-error" role="alert" tabIndex={-1}>
        <span>{message}</span><Link to="/orders">View My Orders</Link>
      </div>}
      <fieldset disabled={submitting} className="order-fields">
        <legend className="company-profile-sr-only">Route and pickup schedule</legend>
        <div className="order-section-heading"><h3>Route &amp; schedule</h3><p>Use full addresses so our team can plan your trip.</p></div>
        <div className="field">
          <label htmlFor="order-pickup">Pickup address *</label>
          <textarea id="order-pickup" name="pickup_location" required maxLength={500} rows={3} placeholder="Building, street, city and postal code" value={values.pickup_location} onChange={event => setField('pickup_location', event.target.value)} aria-invalid={Boolean(errors.pickup_location)} aria-describedby={errors.pickup_location ? 'order-pickup-error' : undefined} />
          {errors.pickup_location && <p id="order-pickup-error" className="field-error" role="alert">{errors.pickup_location}</p>}
        </div>
        <div className="field">
          <label htmlFor="order-drop">Delivery address *</label>
          <textarea id="order-drop" name="drop_location" required maxLength={500} rows={3} placeholder="Building, street, city and postal code" value={values.drop_location} onChange={event => setField('drop_location', event.target.value)} aria-invalid={Boolean(errors.drop_location)} aria-describedby={errors.drop_location ? 'order-drop-error' : undefined} />
          {errors.drop_location && <p id="order-drop-error" className="field-error" role="alert">{errors.drop_location}</p>}
        </div>
        <Field label="Pickup date *" name="requested_date" icon={<CalendarDays size={18} />} type="date" required value={values.requested_date} onChange={event => setField('requested_date', event.target.value)} error={errors.requested_date} />
        <Field label="Pickup time *" name="requested_time" icon={<Clock size={18} />} type="time" required value={values.requested_time} onChange={event => setField('requested_time', event.target.value)} error={errors.requested_time} hint={`Time zone: ${timeZone}. Choose a future pickup time.`} />
      </fieldset>
      <fieldset disabled={submitting} className="order-fields">
        <legend className="company-profile-sr-only">Vehicle preferences and contacts</legend>
        <div className="order-section-heading"><h3>Vehicle &amp; contact details</h3><p>Add any preferences and contacts to help coordinate pickup and delivery.</p></div>
        <div className="field">
          <label htmlFor="order-vehicle">Vehicle type</label>
          <select id="order-vehicle" name="vehicle_type" value={values.vehicle_type} onChange={event => setField('vehicle_type', event.target.value)} aria-invalid={Boolean(errors.vehicle_type)} aria-describedby={errors.vehicle_type ? 'order-vehicle-error' : undefined}>
            <option value="">No preference</option><option value="sedan">Sedan</option><option value="suv">SUV</option><option value="van">Van</option><option value="bus">Bus</option><option value="truck">Truck</option>
          </select>
          {errors.vehicle_type && <p id="order-vehicle-error" className="field-error" role="alert">{errors.vehicle_type}</p>}
        </div>
        <Field label="Passenger count" name="passenger_count" icon={<UserRound size={18} />} type="number" min={1} max={2147483647} step={1} value={values.passenger_count} onChange={event => setField('passenger_count', event.target.value)} error={errors.passenger_count} hint="Leave blank if you have no passenger requirement." />
        <Field label="Contact person" name="contact_person" icon={<UserRound size={18} />} autoComplete="name" maxLength={255} value={values.contact_person} onChange={event => setField('contact_person', event.target.value)} error={errors.contact_person} />
        <Field label="Contact phone" name="contact_phone" icon={<Phone size={18} />} type="tel" autoComplete="tel" maxLength={20} value={values.contact_phone} onChange={event => setField('contact_phone', event.target.value)} error={errors.contact_phone} />
        <Field label="Receiver phone" name="receiver_phone" icon={<MapPin size={18} />} type="tel" maxLength={20} value={values.receiver_phone} onChange={event => setField('receiver_phone', event.target.value)} error={errors.receiver_phone} />
        <div className="field order-wide">
          <label htmlFor="order-notes">Notes</label>
          <textarea id="order-notes" name="notes" rows={4} maxLength={1000} placeholder="Access instructions, delivery requirements or other details" value={values.notes} onChange={event => setField('notes', event.target.value)} aria-invalid={Boolean(errors.notes)} aria-describedby={`order-notes-hint${errors.notes ? ' order-notes-error' : ''}`} />
          <p id="order-notes-hint" className="field-hint">{values.notes.length}/1000 characters</p>
          {errors.notes && <p id="order-notes-error" className="field-error" role="alert">{errors.notes}</p>}
        </div>
      </fieldset>
      <div className="company-profile-actions order-form-actions">
        <p role="status">{submitting ? 'Submitting your order. Please wait...' : 'Your order will be sent to our operations team for review.'}</p>
        <button type="button" className="company-profile-button secondary" disabled={submitting} onClick={() => navigate('/orders')}>Cancel</button>
        <button type="submit" className="company-profile-button" disabled={submitting}>{submitting && <LoaderCircle size={16} className="spinner" aria-hidden="true" />}{submitting ? 'Submitting...' : 'Submit Order'}</button>
      </div>
    </div>
  </form>;
}
