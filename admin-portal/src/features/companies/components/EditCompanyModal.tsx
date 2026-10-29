import React, { useState, useEffect } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Input } from '../../../components/common/Input';
import { Button } from '../../../components/common/Button';
import { companiesApi } from '../services/companiesApi';
import { updateCompanySchema } from '../validation/company.schema';
import { Company, CompanyStatus } from '../types';

export interface EditCompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  company: Company | null;
  onSuccess: (updatedCompany: Company) => void;
}

export const EditCompanyModal: React.FC<EditCompanyModalProps> = ({
  isOpen,
  onClose,
  company,
  onSuccess,
}) => {
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [address, setAddress] = useState('');
  const [status, setStatus] = useState<CompanyStatus>('active');
  const [driverShare, setDriverShare] = useState<number | string>(30);
  const [companyShare, setCompanyShare] = useState<number | string>(70);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (company) {
      setName(company.name || '');
      setContactName(company.contact_name || '');
      setEmail(company.email || '');

      // Parse existing phone to extract 10 clean digits
      const rawPhone = company.phone || '';
      const clean = rawPhone.replace(/\D/g, '');
      const digits = clean.startsWith('91') && clean.length > 10 ? clean.slice(2, 12) : clean.slice(-10);
      setPhoneDigits(digits);

      setAddress(company.address || '');
      setStatus(company.status || 'active');
      setDriverShare(company.driver_share_percent ?? 30);
      setCompanyShare((company as any).platform_share_percent ?? company.company_share_percent ?? 70);
      setFieldErrors({});
      setGeneralError(null);
    }
  }, [company, isOpen]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // Strip non-digits to strictly allow only numeric characters
    const clean = raw.replace(/\D/g, '');
    // If pasted with 91 prefix (12 digits), strip country code
    const digits = clean.startsWith('91') && clean.length > 10 ? clean.slice(2, 12) : clean.slice(0, 10);
    setPhoneDigits(digits);
    if (fieldErrors.phone) {
      setFieldErrors((prev) => ({ ...prev, phone: '' }));
    }
  };

  const handleDriverShareChange = (valStr: string) => {
    const val = valStr === '' ? '' : Number(valStr);
    setDriverShare(val);
    if (typeof val === 'number' && !isNaN(val) && val >= 0 && val <= 100) {
      setCompanyShare(100 - val);
    }
    if (fieldErrors.split || fieldErrors.driver_share_percent) {
      setFieldErrors((prev) => ({ ...prev, split: '', driver_share_percent: '' }));
    }
  };

  const handleCompanyShareChange = (valStr: string) => {
    const val = valStr === '' ? '' : Number(valStr);
    setCompanyShare(val);
    if (typeof val === 'number' && !isNaN(val) && val >= 0 && val <= 100) {
      setDriverShare(100 - val);
    }
    if (fieldErrors.split || fieldErrors.company_share_percent) {
      setFieldErrors((prev) => ({ ...prev, split: '', company_share_percent: '' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;
    setGeneralError(null);

    const dShare = Number(driverShare);
    const cShare = Number(companyShare);

    const formattedPhone = phoneDigits ? `+91 ${phoneDigits}` : '';

    const payload = {
      name: name.trim(),
      contact_name: contactName.trim(),
      email: email.trim(),
      phone: formattedPhone,
      address: address.trim() || undefined,
      status,
      driver_share_percent: isNaN(dShare) ? undefined : dShare,
      platform_share_percent: isNaN(cShare) ? undefined : cShare,
          company_share_percent: isNaN(cShare) ? undefined : cShare,
    };

    const validationResult = updateCompanySchema.safeParse(payload);
    if (!validationResult.success) {
      const errors: Record<string, string> = {};
      validationResult.error.issues.forEach((issue) => {
        const pathKey = issue.path[0] as string;
        if (pathKey && !errors[pathKey]) {
          errors[pathKey] = issue.message;
        }
      });
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const updatedCompany = await companiesApi.update(company.id, {
        ...payload,
        address: payload.address,
      });
      onSuccess(updatedCompany);
      onClose();
    } catch (err: unknown) {
      console.error('[EditCompany Error]:', err);
      if (err instanceof Error) {
        setGeneralError(err.message);
      } else {
        setGeneralError('Failed to update company. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Status helper for phone digits progress
  const isPhone10Digits = phoneDigits.length === 10;
  const isPhoneValidIndianPrefix = !phoneDigits || /^[6-9]/.test(phoneDigits);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Company"
      subtitle={`Update company details and status for ${company?.name || 'Enterprise'}`}
      maxWidth="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            isLoading={isSubmitting}
            leftIcon={<span className="material-symbols-outlined text-[18px]">save</span>}
          >
            Save Changes
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {generalError && (
          <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-600 dark:text-red-400 text-sm font-medium flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] shrink-0">error</span>
            <span className="leading-snug">{generalError}</span>
          </div>
        )}

        {/* Status Selection Pill Switcher */}
        <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-surface-container-low border border-border">
          <label className="font-label-md text-label-md text-on-surface-variant font-medium">
            Account Status
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStatus('active')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg font-label-md text-sm font-semibold transition-all cursor-pointer ${
                status === 'active'
                  ? 'bg-emerald-500/15 border border-emerald-500 text-emerald-400 shadow-sm'
                  : 'bg-surface-container text-on-surface-variant border border-border hover:bg-surface-container-high'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Active
            </button>
            <button
              type="button"
              onClick={() => setStatus('inactive')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg font-label-md text-sm font-semibold transition-all cursor-pointer ${
                status === 'inactive'
                  ? 'bg-red-500/15 border border-red-500 text-red-400 shadow-sm'
                  : 'bg-surface-container text-on-surface-variant border border-border hover:bg-surface-container-high'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-outline" />
              Inactive
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Input
              label="Company Name *"
              placeholder="e.g. Apex Global Cargo Ltd"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: '' }));
              }}
              error={fieldErrors.name}
              leftIcon={<span className="material-symbols-outlined text-[18px]">domain</span>}
              required
            />
          </div>

          <Input
            label="Contact Person Name *"
            placeholder="e.g. Rajesh Nair"
            value={contactName}
            onChange={(e) => {
              setContactName(e.target.value);
              if (fieldErrors.contact_name) setFieldErrors((prev) => ({ ...prev, contact_name: '' }));
            }}
            error={fieldErrors.contact_name}
            leftIcon={<span className="material-symbols-outlined text-[18px]">person</span>}
            required
          />

          <Input
            label="Email Address *"
            type="email"
            placeholder="contact@apexcargo.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
            }}
            error={fieldErrors.email}
            leftIcon={<span className="material-symbols-outlined text-[18px]">mail</span>}
            required
          />

          {/* Indian Phone Number Field with 10-digit counter */}
          <div className="flex flex-col gap-1.5 w-full">
            <div className="flex items-center justify-between">
              <label htmlFor="company-phone-edit" className="font-label-md text-label-md text-on-surface-variant">
                Phone Number (India) *
              </label>
              <div className="flex items-center gap-1.5 font-mono text-[11px]">
                {phoneDigits.length === 0 ? (
                  <span className="text-outline">0/10 digits</span>
                ) : isPhone10Digits ? (
                  isPhoneValidIndianPrefix ? (
                    <span className="inline-flex items-center gap-0.5 text-emerald-400 font-semibold">
                      <span className="material-symbols-outlined text-[14px]">check_circle</span>
                      10/10 reached
                    </span>
                  ) : (
                    <span className="text-red-400 font-semibold">Must start with 6-9</span>
                  )
                ) : (
                  <span className="text-amber-400 font-medium">
                    {phoneDigits.length}/10 digits ({10 - phoneDigits.length} more)
                  </span>
                )}
              </div>
            </div>

            <div className="relative flex items-center w-full">
              {/* Country Code Prefix */}
              <div className="absolute left-3 flex items-center gap-1 text-on-surface-variant font-medium text-xs pointer-events-none select-none border-r border-border pr-2 py-0.5">
                <span>🇮🇳</span>
                <span className="font-mono text-on-surface">+91</span>
              </div>

              <input
                id="company-phone-edit"
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={10}
                placeholder="98765 43210"
                value={phoneDigits}
                onChange={handlePhoneChange}
                className={`w-full h-10 pl-20 pr-10 bg-surface-container-high rounded-lg text-on-surface placeholder:text-outline font-mono text-sm tracking-wider transition-colors border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
                  fieldErrors.phone
                    ? 'border-error focus:border-error focus:ring-error'
                    : isPhone10Digits && isPhoneValidIndianPrefix
                    ? 'border-emerald-500/50 focus:border-emerald-500 focus:ring-emerald-500'
                    : ''
                }`}
              />

              {/* Status icon inside input */}
              <div className="absolute right-3 flex items-center pointer-events-none">
                {isPhone10Digits && isPhoneValidIndianPrefix ? (
                  <span className="material-symbols-outlined text-emerald-400 text-[18px]">
                    check_circle
                  </span>
                ) : phoneDigits.length > 0 ? (
                  <span className="material-symbols-outlined text-amber-400 text-[18px]">
                    pending
                  </span>
                ) : (
                  <span className="material-symbols-outlined text-outline text-[18px]">
                    call
                  </span>
                )}
              </div>
            </div>

            {/* Error or validation guide message */}
            {fieldErrors.phone ? (
              <span className="font-label-sm text-label-sm text-error">{fieldErrors.phone}</span>
            ) : phoneDigits.length > 0 && !isPhoneValidIndianPrefix ? (
              <span className="font-label-sm text-label-sm text-error">
                Indian mobile numbers must begin with 6, 7, 8, or 9.
              </span>
            ) : phoneDigits.length > 0 && !isPhone10Digits ? (
              <span className="font-label-sm text-label-sm text-amber-400">
                Please enter {10 - phoneDigits.length} more digit{10 - phoneDigits.length > 1 ? 's' : ''} to complete the 10-digit number.
              </span>
            ) : null}
          </div>

          <div className="sm:col-span-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="font-label-md text-label-md text-on-surface-variant">
                Office / Facility Address
              </label>
              <span className="text-xs text-outline font-medium">(Optional)</span>
            </div>
            <div className="relative flex items-center w-full">
              <input
                type="text"
                placeholder="e.g. Willingdon Island Terminal, Gate 3, Kochi"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  if (fieldErrors.address) setFieldErrors((prev) => ({ ...prev, address: '' }));
                }}
                className="w-full h-10 px-3.5 bg-surface-container-high rounded-lg text-on-surface placeholder:text-outline font-body-sm text-body-sm transition-colors border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div className="sm:col-span-2 flex flex-col gap-1.5">
            <label className="font-label-md text-label-md text-on-surface-variant">
              Account Lifecycle Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as CompanyStatus)}
              className="w-full h-10 px-3.5 bg-surface-container-high rounded-lg text-on-surface font-body-sm text-body-sm transition-colors border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            >
              <option value="onboarding">Onboarding</option>
              <option value="under_review">Under Review</option>
              <option value="verified">Verified</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* Commission Split Section */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-border flex flex-col gap-3 mt-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">percent</span>
              <span className="font-headline-sm text-sm font-semibold text-on-surface">
                Commission Split *
              </span>
            </div>
            <span className="text-xs font-mono text-on-surface-variant">
              Total: {Number(driverShare || 0) + Number(companyShare || 0)}%
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Driver Share % *"
              type="number"
              min={0}
              max={100}
              value={driverShare}
              onChange={(e) => handleDriverShareChange(e.target.value)}
              error={fieldErrors.driver_share_percent}
              leftIcon={<span className="material-symbols-outlined text-[18px]">airline_seat_recline_normal</span>}
            />

            <Input
              label="Platform Share % *"
              type="number"
              min={0}
              max={100}
              value={companyShare}
              onChange={(e) => handleCompanyShareChange(e.target.value)}
              error={fieldErrors.company_share_percent}
              leftIcon={<span className="material-symbols-outlined text-[18px]">domain</span>}
            />
          </div>

          {/* Visual split progress bar */}
          <div className="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden flex mt-1">
            <div
              className="h-full bg-primary transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(0, Number(driverShare) || 0))}%` }}
              title={`Driver: ${driverShare}%`}
            />
            <div
              className="h-full bg-secondary transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(0, Number(companyShare) || 0))}%` }}
              title={`Platform: ${companyShare}%`}
            />
          </div>

          {fieldErrors.split && (
            <span className="font-label-sm text-label-sm text-error font-medium">{fieldErrors.split}</span>
          )}
        </div>
      </form>
    </Modal>
  );
};
