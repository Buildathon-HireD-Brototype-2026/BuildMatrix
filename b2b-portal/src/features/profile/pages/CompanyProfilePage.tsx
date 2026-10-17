import axios from 'axios';
import { ArrowLeft, Building2, CheckCircle2, CircleAlert, LoaderCircle, Mail, MapPin, Pencil, Phone, RefreshCw, UserRound } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Field } from '../../../components/ui/Field';
import { profileSchema } from '../profile.schema';
import { useAuth } from '../../auth/hooks/useAuth';
import { useZodForm } from '../../../hooks/useZodForm';
import { canAccessCompanyProfile, companyProfileService } from '../services/companyProfile.service';
import type { CompanyUser } from '../../auth/types';
import type { CompanyProfile, ProfileValues } from '../types';
import { errorMessage } from '../../../utils/errors';
import '../../../assets/profile.css';

type ProfileState =
  | { status: 'loading' }
  | { status: 'ready'; profile: CompanyProfile }
  | { status: 'empty' }
  | { status: 'error'; message: string };

function Heading() {
  return <div className="portal-page-heading">
    <div><p className="portal-eyebrow">Company account</p><h1>Company Profile</h1>
      <p className="portal-page-description">View your company information and keep your contact details up to date.</p>
    </div>
  </div>;
}

export function CompanyProfilePage() {
  const { session } = useAuth();
  if (!session || !canAccessCompanyProfile(session.user)) {
    return <><Heading /><section className="company-profile-state" aria-labelledby="profile-unavailable">
      <CircleAlert size={32} aria-hidden="true" /><h2 id="profile-unavailable">Company profile unavailable</h2>
      <p>Sign in with a company account linked to a company to view your profile.</p>
    </section></>;
  }
  // Remount when the authenticated account changes so another session never sees cached details.
  return <ProfileContent key={`${session.user.id}:${session.user.company_id}:${session.accessToken}`} user={session.user} />;
}

function ProfileContent({ user }: { user: CompanyUser }) {
  const [state, setState] = useState<ProfileState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const editButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    setEditing(false);
    setNotice('');
    companyProfileService.get(user, controller.signal).then(profile => {
      if (!controller.signal.aborted) setState(profile ? { status: 'ready', profile } : { status: 'empty' });
    }).catch(error => {
      if (controller.signal.aborted) return;
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        setState({ status: 'empty' });
        return;
      }
      const isUnauthorized =
        (axios.isAxiosError(error) && error.response?.status === 401) ||
        (error instanceof Error && (error.message.includes('Session expired') || error.message.toLowerCase().includes('unauthorized')));
      if (isUnauthorized) return;
      setState({ status: 'error', message: profileError(error) });
    });
    return () => controller.abort();
  }, [user, attempt]);

  function finishEditing(profile?: CompanyProfile, message = '') {
    if (profile) setState({ status: 'ready', profile });
    setEditing(false);
    setNotice(message);
    requestAnimationFrame(() => editButton.current?.focus());
  }

  return <>
    <Heading />
    {notice && <div className="alert success company-profile-notice" role="status"><CheckCircle2 size={18} aria-hidden="true" />{notice}</div>}
    {state.status === 'loading' && <section className="company-profile-state" aria-busy="true" aria-label="Company profile">
      <LoaderCircle className="spinner" size={28} aria-hidden="true" /><p role="status">Loading company profile…</p>
      <div className="company-profile-skeleton" aria-hidden="true"><span /><span /><span /></div>
    </section>}
    {(state.status === 'error' || state.status === 'empty') && <section className="company-profile-state" aria-labelledby="profile-state-heading">
      {state.status === 'error' ? <CircleAlert size={32} aria-hidden="true" /> : <Building2 size={32} aria-hidden="true" />}
      <h2 id="profile-state-heading">{state.status === 'empty' ? 'No company profile found' : 'Couldn’t load company profile'}</h2>
      <p role={state.status === 'error' ? 'alert' : undefined}>{state.status === 'empty' ? 'Your company details are not available yet. Contact your administrator if this continues.' : state.message}</p>
      <button type="button" className="company-profile-button secondary" onClick={() => setAttempt(value => value + 1)}><RefreshCw size={16} aria-hidden="true" />Try again</button>
    </section>}
    {state.status === 'ready' && <>
      <section className="company-profile-summary" aria-label="Company overview">
        <div className="company-profile-identity"><span className="company-profile-mark"><Building2 size={28} aria-hidden="true" /></span>
          <div><p className="portal-eyebrow">Your company</p><h2>{state.profile.name || 'Company account'}</h2>
            <span className={`company-profile-status ${state.profile.status === 'active' ? 'is-active' : ''}`}><span aria-hidden="true" />{statusLabel(state.profile.status)}</span>
          </div>
        </div>
        {!editing && <button ref={editButton} type="button" className="company-profile-button" onClick={() => { setNotice(''); setEditing(true); }}><Pencil size={16} aria-hidden="true" />Edit Profile</button>}
      </section>
      {editing ? <ProfileForm profile={state.profile} user={user} onCancel={() => finishEditing()} onSaved={finishEditing} /> : <ProfileDetails profile={state.profile} />}
    </>}
  </>;
}

function statusLabel(status: string | null) {
  return status ? status.charAt(0).toUpperCase() + status.slice(1).replaceAll('_', ' ') : 'Status unavailable';
}

function ProfileDetails({ profile }: { profile: CompanyProfile }) {
  const details = [
    { label: 'Company name', value: profile.name, icon: Building2 },
    { label: 'Contact person', value: profile.contact_name, icon: UserRound },
    { label: 'Phone', value: profile.phone, icon: Phone },
    { label: 'Email', value: profile.email, icon: Mail },
    { label: 'Address', value: profile.address, icon: MapPin, wide: true },
  ];
  return <section className="company-profile-card" aria-label="Company Account Information">
    <section aria-labelledby="company-details-heading">
      <div className="company-profile-card-heading"><h2 id="company-details-heading">Company details</h2><p>Contact information for your company account.</p></div>
      <dl className="company-profile-details">{details.map(({ label, value, icon: Icon, wide }) => <div key={label} className={wide ? 'company-profile-wide' : undefined}>
        <dt><Icon size={16} aria-hidden="true" />{label}</dt><dd className={!value?.trim() ? 'company-profile-missing' : undefined}>{value?.trim() || 'Not provided'}</dd>
      </div>)}</dl>
      <p className="company-profile-footnote">To change your email or company status, contact your administrator.</p>
    </section>
    <div style={{ marginTop: '20px' }}>
      <Link to="/" className="portal-back-link" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: 'var(--primary)', textDecoration: 'none', fontWeight: 500, fontSize: '13px' }}>
        <ArrowLeft size={16} aria-hidden="true" />
        Back to Dashboard
      </Link>
    </div>
  </section>;
}

function ProfileForm({ profile, user, onCancel, onSaved }: {
  profile: CompanyProfile;
  user: CompanyUser;
  onCancel: () => void;
  onSaved: (profile: CompanyProfile, message: string) => void;
}) {
  const initialValues: ProfileValues = { name: profile.name, contact_name: profile.contact_name || '', phone: profile.phone || '', address: profile.address || '' };
  const { values, errors, setField, validate } = useZodForm(profileSchema(profile), initialValues);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError('');
    const validated = validate(event.currentTarget);
    if (!validated) return;
    if (!(Object.keys(initialValues) as (keyof ProfileValues)[]).some(key => validated[key] !== initialValues[key].trim())) {
      onSaved(profile, 'No changes to save.');
      return;
    }
    submitting.current = true;
    setSaving(true);
    try {
      const updated = await companyProfileService.update(user, validated, profile);
      if (mounted.current) onSaved(updated, 'Profile updated successfully.');
    } catch (err) {
      if (mounted.current) setError(profileError(err));
    } finally {
      submitting.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  return <section className="company-profile-card" aria-labelledby="edit-company-profile-heading">
    <div className="company-profile-card-heading"><h2 id="edit-company-profile-heading">Edit company profile</h2><p>Company name is required. Saved contact details can be updated, but cannot be removed.</p></div>
    <form className="company-profile-form" aria-labelledby="edit-company-profile-heading" noValidate onSubmit={submit} aria-busy={saving}>
      {error && <div className="alert error" role="alert">{error}</div>}
      <fieldset disabled={saving} className="company-profile-fields">
        <legend className="company-profile-sr-only">Company contact details</legend>
        <Field label="Company name" name="name" icon={<Building2 size={18} />} value={values.name} onChange={event => setField('name', event.target.value)} error={errors.name} maxLength={255} autoComplete="organization" required autoFocus />
        <Field label="Contact person" name="contact_name" icon={<UserRound size={18} />} value={values.contact_name} onChange={event => setField('contact_name', event.target.value)} error={errors.contact_name} maxLength={255} autoComplete="name" />
        <Field label="Phone" name="phone" type="tel" icon={<Phone size={18} />} value={values.phone} onChange={event => setField('phone', event.target.value)} error={errors.phone} maxLength={50} autoComplete="tel" hint="Include the country code, for example +91 98765 43210." />
        <div className="company-profile-readonly"><span>Email</span><p>{profile.email || 'Not provided'}</p><small>Managed by your administrator.</small></div>
        <div className="field company-profile-wide"><label htmlFor="company-profile-address">Address</label>
          <textarea id="company-profile-address" name="address" rows={4} autoComplete="street-address" value={values.address} onChange={event => setField('address', event.target.value)} aria-invalid={Boolean(errors.address)} aria-describedby={errors.address ? 'company-profile-address-error' : undefined} />
          {errors.address && <p id="company-profile-address-error" className="field-error" role="alert">{errors.address}</p>}
        </div>
      </fieldset>
      <div className="company-profile-actions">
        <button type="button" className="company-profile-button secondary" disabled={saving} onClick={onCancel}>Cancel</button>
        <button type="submit" className="company-profile-button" disabled={saving}>{saving && <LoaderCircle className="spinner" size={16} aria-hidden="true" />}{saving ? 'Saving changes…' : 'Save changes'}</button>
      </div>
    </form>
  </section>;
}

function profileError(error: unknown) {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 401) return 'Your session has expired. Sign out and sign in again to continue.';
    if (error.response?.status === 403) return 'Your account does not have permission to access this company profile.';
  }
  return errorMessage(error);
}
