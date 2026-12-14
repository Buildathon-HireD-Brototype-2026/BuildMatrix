import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { PlacesAutocomplete, PlaceCoords } from '../../../components/common/PlacesAutocomplete';
import { ordersApi } from '../services/ordersApi';
import { companiesApi } from '../../companies/services/companiesApi';
import { Company } from '../../companies/types';
import { AdminOrder, CreateManualOrderPayload } from '../types';
import {
  fetchRouteEstimate,
  formatDuration,
  RouteEstimate,
} from '../services/routeEstimate.service';
import {
  ManualOrderFormValues,
  initialManualOrderValues,
  manualOrderSchema,
  localPickupDate,
} from '../validation/order.schema';

export interface CreateOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (order: AdminOrder) => void;
}


export function parse24to12(time24: string): { hour12: string; minute: string; period: 'AM' | 'PM' } {
  if (!time24) return { hour12: '', minute: '', period: 'AM' };
  const ampmMatch = time24.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    return {
      hour12: ampmMatch[1].padStart(2, '0'),
      minute: ampmMatch[2].padStart(2, '0'),
      period: ampmMatch[3].toUpperCase() as 'AM' | 'PM',
    };
  }
  const match = time24.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return { hour12: '', minute: '', period: 'AM' };
  const h24 = parseInt(match[1], 10);
  const minute = match[2];
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return {
    hour12: String(h12).padStart(2, '0'),
    minute,
    period,
  };
}

export function format12to24(hour12: string, minute: string, period: 'AM' | 'PM'): string {
  if (!hour12) return '';
  let h = parseInt(hour12, 10);
  if (isNaN(h) || h < 1 || h > 12) return '';
  const min = (minute || '00').padStart(2, '0');
  if (period === 'AM') {
    h = h === 12 ? 0 : h;
  } else {
    h = h === 12 ? 12 : h + 12;
  }
  return `${String(h).padStart(2, '0')}:${min}`;
}

type EtaState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; estimate: RouteEstimate }
  | { status: 'error' };

export const CreateOrderModal: React.FC<CreateOrderModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [values, setValues] = useState<ManualOrderFormValues>(initialManualOrderValues);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [companySearch, setCompanySearch] = useState('');
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

  const [pickupCoords, setPickupCoords] = useState<PlaceCoords | null>(null);
  const [dropCoords, setDropCoords] = useState<PlaceCoords | null>(null);

  const [eta, setEta] = useState<EtaState>({ status: 'idle' });
  const etaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const etaAbort = useRef<AbortController | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [phoneDigits, setPhoneDigits] = useState('');

  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const scrollToTop = () => {
    setTimeout(() => {
      const scrollContainer = formRef.current?.closest('.overflow-y-auto') || formRef.current?.parentElement;
      if (scrollContainer) {
        scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  useEffect(() => {
    if (generalError) {
      scrollToTop();
    }
  }, [generalError]);

  const currentEstimate = eta.status === 'ready' ? eta.estimate : null;

  // Fetch verified/active companies whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setLoadingCompanies(true);
      companiesApi
        .getAll()
        .then((data) => {
          // Filter to all companies except blocked / suspended
          const eligible = data.filter(
            (c) => c.status !== 'suspended' && (c.status as string) !== 'blocked'
          );
          setCompanies(eligible);
        })
        .catch((err) => {
          console.error('[CreateOrderModal] Failed to load companies:', err);
        })
        .finally(() => {
          setLoadingCompanies(false);
        });
    }
  }, [isOpen]);

  // Auto-fetch route estimate (distance & duration) when pickup & drop locations change
  useEffect(() => {
    const pickup = values.pickup_location.trim();
    const drop = values.drop_location.trim();

    if (etaTimer.current) clearTimeout(etaTimer.current);
    etaAbort.current?.abort();

    if (pickup.length < 5 || drop.length < 5) {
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
      if (controller.signal.aborted) return;
      if (result) {
        setEta({ status: 'ready', estimate: result });
      } else {
        setEta({ status: 'error' });
      }
    }, 1000);

    return () => {
      if (etaTimer.current) clearTimeout(etaTimer.current);
      etaAbort.current?.abort();
    };
  }, [values.pickup_location, values.drop_location, pickupCoords, dropCoords]);

  const resetForm = () => {
    setValues(initialManualOrderValues);
    setSelectedCompany(null);
    setCompanySearch('');
    setPhoneDigits('');
    setPickupCoords(null);
    setDropCoords(null);
    setEta({ status: 'idle' });
    if (etaTimer.current) clearTimeout(etaTimer.current);
    etaAbort.current?.abort();
    setFieldErrors({});
    setGeneralError(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSwapLocations = () => {
    setValues((prev) => ({
      ...prev,
      pickup_location: prev.drop_location,
      drop_location: prev.pickup_location,
    }));
    const tempCoords = pickupCoords;
    setPickupCoords(dropCoords);
    setDropCoords(tempCoords);

    if (fieldErrors.pickup_location || fieldErrors.drop_location) {
      setFieldErrors((prev) => ({
        ...prev,
        pickup_location: '',
        drop_location: '',
      }));
    }
  };

  const setField = (field: keyof ManualOrderFormValues, val: any) => {
    setValues((prev) => ({ ...prev, [field]: val }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const clean = raw.replace(/\D/g, '');
    const digits = clean.startsWith('91') && clean.length > 10 ? clean.slice(2, 12) : clean.slice(0, 10);
    setPhoneDigits(digits);
    setField('contact_phone', digits ? `+91 ${digits}` : '');
    if (fieldErrors.contact_phone) {
      setFieldErrors((prev) => ({ ...prev, contact_phone: '' }));
    }
  };

  const isPhone10Digits = phoneDigits.length === 10;
  const isPhoneValidIndianPrefix = !phoneDigits || /^[6-9]/.test(phoneDigits);

  const timeObj = parse24to12(values.requested_time);

  const handleTimeChange = (hour: string, min: string, period: 'AM' | 'PM') => {
    const h = hour !== undefined && hour !== '' ? hour : (timeObj.hour12 || '12');
    const m = min !== undefined && min !== '' ? min : (timeObj.minute || '00');
    const p = period || timeObj.period || 'AM';
    const formatted24 = format12to24(h, m, p);
    setField('requested_time', formatted24);
  };

  // Filter companies for the search dropdown
  const filteredCompanies = companies.filter((c) => {
    if (!companySearch.trim()) return true;
    const q = companySearch.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.email && c.email.toLowerCase().includes(q)) ||
      (c.contact_name && c.contact_name.toLowerCase().includes(q))
    );
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    if (phoneDigits) {
      if (phoneDigits.length !== 10) {
        setFieldErrors((prev) => ({
          ...prev,
          contact_phone: 'Please enter a complete 10-digit mobile number.',
        }));
        setGeneralError('Please enter a complete 10-digit contact mobile number.');
        scrollToTop();
        return;
      }
      if (!isPhoneValidIndianPrefix) {
        setFieldErrors((prev) => ({
          ...prev,
          contact_phone: 'Indian mobile numbers must begin with 6, 7, 8, or 9.',
        }));
        setGeneralError('Indian mobile numbers must begin with 6, 7, 8, or 9.');
        scrollToTop();
        return;
      }
    }

    const validationResult = manualOrderSchema.safeParse(values);
    if (!validationResult.success) {
      const errors: Record<string, string> = {};
      validationResult.error.issues.forEach((issue) => {
        const pathKey = issue.path[0] as string;
        if (pathKey && !errors[pathKey]) {
          errors[pathKey] = issue.message;
        }
      });
      if (errors.contact_phone) {
        errors.contact_phone = 'Please enter a valid 10-digit contact mobile number.';
      }
      setFieldErrors(errors);
      setGeneralError('Please correct the highlighted fields in the form.');
      scrollToTop();
      return;
    }

    const validData = validationResult.data;
    if (currentEstimate && currentEstimate.duration_minutes < 1) {
      setGeneralError('Estimated trip duration must be at least 1 minute. Please select distinct pickup and drop locations.');
      scrollToTop();
      return;
    }

    const scheduledAtDate = localPickupDate(validData.requested_date, validData.requested_time);

    setIsSubmitting(true);
    try {
      const payload: CreateManualOrderPayload = {
        company_id: validData.company_id,
        pickup_location: validData.pickup_location,
        drop_location: validData.drop_location,
        requested_date: validData.requested_date,
        requested_time: validData.requested_time,
        scheduled_at: scheduledAtDate ? `${validData.requested_date}T${validData.requested_time.slice(0, 5)}:00` : undefined,
        vehicle_type: validData.vehicle_type,
        passenger_count: validData.passenger_count,
        contact_person: validData.contact_person || undefined,
        contact_phone: validData.contact_phone || undefined,
        notes: validData.notes || undefined,
        estimated_amount: validData.estimated_amount,
        estimated_distance_km: currentEstimate?.distance_km,
        estimated_duration_minutes:
          currentEstimate?.duration_minutes && currentEstimate.duration_minutes >= 1
            ? currentEstimate.duration_minutes
            : undefined,
      };

      const createdOrder = await ordersApi.create(payload);
      resetForm();
      onSuccess(createdOrder);
      onClose();
    } catch (err: unknown) {
      console.error('[CreateOrderModal Error]:', err);
      if (err instanceof Error) {
        const msg = err.message;
        if (msg.includes('estimated_duration_minutes') || (msg.toLowerCase().includes('duration') && msg.includes('1'))) {
          setGeneralError('Estimated trip duration must be at least 1 minute. Please select distinct pickup and drop locations.');
        } else if (msg.toLowerCase().includes('contact_phone') || msg.toLowerCase().includes('phone number') || msg.toLowerCase().includes('phone')) {
          setGeneralError('Please enter a valid 10-digit contact mobile number.');
          setFieldErrors((prev) => ({ ...prev, contact_phone: 'Please enter a valid 10-digit contact mobile number.' }));
        } else {
          setGeneralError(msg);
        }
      } else {
        setGeneralError('Failed to create order. Please verify input fields.');
      }
      scrollToTop();
    } finally {
      setIsSubmitting(false);
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Create Manual Order"
      subtitle="Book a transport order on behalf of an enterprise client (Admin Booking)."
      maxWidth="3xl"
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-order-form"
            variant="primary"
            disabled={isSubmitting}
            leftIcon={
              isSubmitting ? (
                <span className="material-symbols-outlined text-[18px] animate-spin">
                  progress_activity
                </span>
              ) : (
                <span className="material-symbols-outlined text-[18px]">add_task</span>
              )
            }
          >
            {isSubmitting ? 'Creating Order…' : 'Submit & Create Order'}
          </Button>
        </div>
      }
    >
      <form
        ref={formRef}
        id="create-order-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 text-left"
        noValidate
      >
        <div ref={errorRef} />
        {generalError && (
          <div className="p-3.5 rounded-xl bg-error/10 border border-error/20 flex items-center gap-2.5 text-error text-xs font-medium animate-in fade-in">
            <span className="material-symbols-outlined text-[20px] shrink-0">error</span>
            <span>{generalError}</span>
          </div>
        )}

        {/* ─── 1. Client Company Selection ─── */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-border flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">domain</span>
              <span className="text-sm font-semibold text-on-surface">Client Company *</span>
            </div>
            {selectedCompany && (
              <span className="text-xs font-mono text-emerald-500 font-medium flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">verified</span>
                {selectedCompany.status.toUpperCase()}
              </span>
            )}
          </div>

          <div className="relative flex flex-col gap-1.5 w-full">
            <label htmlFor="manual-order-company" className="sr-only">
              Select Client Company
            </label>
            <div className="relative flex items-center w-full">
              <span className="absolute left-3 material-symbols-outlined text-outline text-[18px] pointer-events-none">
                search
              </span>
              <input
                id="manual-order-company"
                type="text"
                placeholder={
                  loadingCompanies
                    ? 'Loading verified companies…'
                    : 'Search company by name or email…'
                }
                value={
                  selectedCompany
                    ? `${selectedCompany.name} (${selectedCompany.email || 'No email'})`
                    : companySearch
                }
                onChange={(e) => {
                  setSelectedCompany(null);
                  setCompanySearch(e.target.value);
                  setField('company_id', '');
                }}
                onFocus={() => {
                  if (selectedCompany) {
                    setCompanySearch('');
                    setSelectedCompany(null);
                    setField('company_id', '');
                  }
                }}
                className={`w-full h-10 pl-9 pr-10 bg-surface-container-high rounded-lg text-on-surface placeholder:text-outline font-body-sm text-body-sm transition-colors border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
                  fieldErrors.company_id ? 'border-error focus:border-error focus:ring-error' : ''
                }`}
                disabled={loadingCompanies}
              />
              {selectedCompany && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCompany(null);
                    setCompanySearch('');
                    setField('company_id', '');
                  }}
                  className="absolute right-3 text-on-surface-variant hover:text-on-surface p-0.5 rounded transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              )}
            </div>

            {/* Dropdown options when searching */}
            {!selectedCompany && companySearch.trim().length > 0 && (
              <ul className="absolute top-full left-0 right-0 mt-1 z-50 bg-surface-container-high border border-border rounded-xl shadow-xl max-h-48 overflow-y-auto divide-y divide-border/50 py-1">
                {filteredCompanies.length === 0 ? (
                  <li className="px-3 py-2 text-xs text-on-surface-variant text-center">
                    No verified or active company found matching "{companySearch}".
                  </li>
                ) : (
                  filteredCompanies.map((c) => (
                    <li
                      key={c.id}
                      onClick={() => {
                        setSelectedCompany(c);
                        setCompanySearch('');
                        setField('company_id', c.id);
                        if (!values.contact_person && c.contact_name) {
                          setField('contact_person', c.contact_name);
                        }
                        if (!phoneDigits && c.phone) {
                          const clean = c.phone.replace(/\D/g, '');
                          const digits = clean.startsWith('91') && clean.length > 10 ? clean.slice(2, 12) : clean.slice(-10);
                          setPhoneDigits(digits);
                          setField('contact_phone', digits ? `+91 ${digits}` : '');
                        }
                      }}
                      className="px-3 py-2 cursor-pointer hover:bg-surface-container-highest flex items-center justify-between text-xs transition-colors"
                    >
                      <div>
                        <p className="font-semibold text-on-surface">{c.name}</p>
                        <p className="text-[11px] text-on-surface-variant">{c.email}</p>
                      </div>
                      <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-surface-container border border-border capitalize">
                        {c.status}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            )}

            {fieldErrors.company_id && (
              <span className="font-label-sm text-label-sm text-error">{fieldErrors.company_id}</span>
            )}
          </div>
        </div>

        {/* ─── 2. Route & Schedule ─── */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-border flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">route</span>
              <span className="text-sm font-semibold text-on-surface">Route &amp; Schedule *</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <div className="flex items-start gap-2">
              <div className="flex-1">
                <PlacesAutocomplete
                  id="manual-order-pickup"
                  label="Pickup Address"
                  required
                  pinType="pickup"
                  placeholder="e.g. Willingdon Island Terminal, Kochi"
                  value={values.pickup_location}
                  onChange={(addr, coords) => {
                    setField('pickup_location', addr);
                    setPickupCoords(coords || null);
                  }}
                  error={fieldErrors.pickup_location}
                  disabled={isSubmitting}
                />
              </div>

              <button
                type="button"
                onClick={handleSwapLocations}
                disabled={!values.pickup_location && !values.drop_location}
                className="mt-6 p-2 rounded-lg bg-surface-container border border-border hover:bg-surface-container-highest text-on-surface-variant transition-colors disabled:opacity-40"
                title="Swap pickup and drop locations"
              >
                <span className="material-symbols-outlined text-[18px]">swap_vert</span>
              </button>

              <div className="flex-1">
                <PlacesAutocomplete
                  id="manual-order-drop"
                  label="Drop Location"
                  required
                  pinType="drop"
                  placeholder="e.g. Infopark Phase 2, Kakkanad"
                  value={values.drop_location}
                  onChange={(addr, coords) => {
                    setField('drop_location', addr);
                    setDropCoords(coords || null);
                  }}
                  error={fieldErrors.drop_location}
                  disabled={isSubmitting}
                />
              </div>
            </div>

            {/* Route Estimation Card */}
            {eta.status === 'loading' && (
              <div
                className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-surface-container border border-border text-xs text-on-surface-variant animate-pulse"
                aria-live="polite"
              >
                <span className="material-symbols-outlined text-[18px] animate-spin text-primary">
                  progress_activity
                </span>
                <span className="font-medium">Calculating route distance &amp; duration…</span>
              </div>
            )}

            {eta.status === 'ready' && currentEstimate && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-primary/5 border border-primary/20 text-xs transition-all"
                role="status"
              >
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-primary text-[18px]">
                      distance
                    </span>
                    <span className="text-sm font-bold text-on-surface">
                      {currentEstimate.distance_km} km
                    </span>
                    <span className="text-[11px] text-on-surface-variant">distance</span>
                  </div>

                  <div className="h-4 w-px bg-border hidden sm:block" />

                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-primary text-[18px]">
                      schedule
                    </span>
                    <span className="text-sm font-bold text-on-surface">
                      {formatDuration(currentEstimate.duration_minutes)}
                    </span>
                    <span className="text-[11px] text-on-surface-variant">est. duration</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 text-[11px] text-on-surface-variant font-medium">
                  <span className="material-symbols-outlined text-[15px] text-outline">
                    navigation
                  </span>
                  <span>
                    {currentEstimate.source === 'straight_line'
                      ? 'Approximate route'
                      : 'Estimated via road network'}
                  </span>
                </div>
              </div>
            )}

            {eta.status === 'ready' && currentEstimate && currentEstimate.duration_minutes < 1 && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400 flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-amber-600 dark:text-amber-400 shrink-0">
                  warning
                </span>
                <span>Trip duration is less than 1 minute. Please select distinct pickup and drop locations.</span>
              </div>
            )}

            {eta.status === 'error' && (
              <p className="text-xs text-on-surface-variant italic px-1">
                Route estimate unavailable — you can still submit the order.
              </p>
            )}

            {/* Date and Time Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-1">
              <Input
                label="Pickup Date *"
                type="date"
                min={todayStr}
                value={values.requested_date}
                onChange={(e) => setField('requested_date', e.target.value)}
                error={fieldErrors.requested_date}
                required
                className="h-12 min-h-[48px] rounded-[10px] bg-surface-container-lowest text-sm font-semibold cursor-pointer [color-scheme:inherit]"
                onClick={(e) => {
                  try {
                    e.currentTarget.showPicker?.();
                  } catch {}
                }}
              />

              <div className="flex flex-col gap-1.5 w-full">
                <div className="flex items-center justify-between">
                  <label htmlFor="time-hour-select" className="font-label-md text-label-md text-on-surface flex items-center gap-1">
                    Pickup Time *
                  </label>
                  {values.requested_time && (
                    <span className="font-mono text-xs text-primary font-bold">
                      {timeObj.hour12}:{timeObj.minute} {timeObj.period}
                    </span>
                  )}
                </div>

                <div
                  className={`h-12 min-h-[48px] px-3 bg-surface-container-lowest rounded-[10px] border flex items-center gap-2 transition-colors ${
                    fieldErrors.requested_time
                      ? 'border-error focus-within:ring-1 focus-within:ring-error'
                      : 'border-border focus-within:border-primary focus-within:ring-1 focus-within:ring-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0">
                    schedule
                  </span>

                  {/* Hour dropdown */}
                  <div className="flex items-center gap-1">
                    <select
                      id="time-hour-select"
                      aria-label="Pickup Hour"
                      value={timeObj.hour12}
                      onChange={(e) => handleTimeChange(e.target.value, timeObj.minute || '00', timeObj.period)}
                      className="bg-transparent text-on-surface font-semibold text-sm focus:outline-none cursor-pointer py-1"
                    >
                      <option value="" disabled>Hour</option>
                      {['12', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11'].map((h) => (
                        <option key={h} value={h} className="bg-surface-container text-on-surface">{h}</option>
                      ))}
                    </select>

                    <span className="font-bold text-on-surface text-sm select-none">:</span>

                    {/* Minute dropdown */}
                    <select
                      aria-label="Pickup Minute"
                      value={timeObj.minute}
                      onChange={(e) => handleTimeChange(timeObj.hour12 || '12', e.target.value, timeObj.period)}
                      className="bg-transparent text-on-surface font-semibold text-sm focus:outline-none cursor-pointer py-1"
                    >
                      <option value="" disabled>Min</option>
                      {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map((m) => (
                        <option key={m} value={m} className="bg-surface-container text-on-surface">{m}</option>
                      ))}
                    </select>
                  </div>

                  {/* AM / PM Segmented Buttons */}
                  <div className="ml-auto flex items-center bg-surface-container-high rounded-lg p-0.5 border border-border/50 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTimeChange(timeObj.hour12 || '12', timeObj.minute || '00', 'AM')}
                      className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all ${
                        timeObj.period === 'AM'
                          ? 'bg-primary text-white shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      AM
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTimeChange(timeObj.hour12 || '12', timeObj.minute || '00', 'PM')}
                      className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all ${
                        timeObj.period === 'PM'
                          ? 'bg-primary text-white shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      PM
                    </button>
                  </div>
                </div>

                {fieldErrors.requested_time ? (
                  <span className="font-label-sm text-label-sm text-error">{fieldErrors.requested_time}</span>
                ) : (
                  <span className="font-label-sm text-label-sm text-outline">
                    Time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local'}. 12-hour format (AM/PM).
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ─── 3. Vehicle & Cargo Requirements ─── */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-border flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">local_shipping</span>
            <span className="text-sm font-semibold text-on-surface">Vehicle &amp; Passenger Specs</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5 w-full">
              <label htmlFor="manual-order-vehicle" className="font-label-md text-label-md text-on-surface-variant">
                Vehicle Type
              </label>
              <select
                id="manual-order-vehicle"
                value={values.vehicle_type}
                onChange={(e) => setField('vehicle_type', e.target.value)}
                className={`w-full h-10 px-3 bg-surface-container-high rounded-lg text-on-surface font-body-sm text-body-sm transition-colors border ${
                  fieldErrors.vehicle_type ? 'border-error' : 'border-border'
                } focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary`}
              >
                <option value="sedan">Sedan</option>
                <option value="suv">SUV</option>
                <option value="van">Van</option>
                <option value="bus">Bus</option>
                <option value="truck">Truck</option>
              </select>
              {fieldErrors.vehicle_type && (
                <span className="font-label-sm text-label-sm text-error">{fieldErrors.vehicle_type}</span>
              )}
            </div>

            <Input
              label="Passengers / Capacity"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder="e.g. 1"
              value={values.passenger_count !== undefined && values.passenger_count !== '' ? String(values.passenger_count) : ''}
              onChange={(e) => {
                const val = e.target.value.replace(/[^0-9]/g, '');
                setField('passenger_count', val);
              }}
              error={fieldErrors.passenger_count}
              leftIcon={<span className="material-symbols-outlined text-[18px]">groups</span>}
            />

            <Input
              label="Agreed Fare (₹) (Optional)"
              type="text"
              inputMode="decimal"
              placeholder="e.g. 1500"
              value={values.estimated_amount !== undefined && values.estimated_amount !== '' ? String(values.estimated_amount) : ''}
              onChange={(e) => {
                const val = e.target.value.replace(/[^0-9.]/g, '');
                const parts = val.split('.');
                const sanitized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : val;
                setField('estimated_amount', sanitized);
              }}
              error={fieldErrors.estimated_amount}
              helperText="Can also be set when accepting"
              leftIcon={<span className="material-symbols-outlined text-[18px]">currency_rupee</span>}
            />
          </div>
        </div>

        {/* ─── 4. Contact & Dispatch Details ─── */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-border flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">contacts</span>
            <span className="text-sm font-semibold text-on-surface">Contact Person &amp; Dispatch Details</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Caller / Contact Person"
              type="text"
              placeholder="e.g. Rahul Sharma"
              value={values.contact_person}
              onChange={(e) => setField('contact_person', e.target.value)}
              error={fieldErrors.contact_person}
              leftIcon={<span className="material-symbols-outlined text-[18px]">person</span>}
            />

            {/* Contact Phone (AddCompany style) */}
            <div className="flex flex-col gap-1.5 w-full">
              <div className="flex items-center justify-between">
                <label htmlFor="manual-order-contact-phone" className="font-label-md text-label-md text-on-surface">
                  Contact Phone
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
                  id="manual-order-contact-phone"
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={10}
                  placeholder="98765 43210"
                  value={phoneDigits}
                  onChange={handlePhoneChange}
                  className={`w-full h-10 pl-20 pr-10 bg-surface-container-high rounded-lg text-on-surface placeholder:text-outline font-mono text-sm tracking-wider transition-colors border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
                    fieldErrors.contact_phone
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
              {fieldErrors.contact_phone ? (
                <span className="font-label-sm text-label-sm text-error">{fieldErrors.contact_phone}</span>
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
          </div>

          <div className="flex flex-col gap-1.5 w-full mt-1">
            <div className="flex items-center justify-between">
              <label htmlFor="manual-order-notes" className="font-label-md text-label-md text-on-surface-variant">
                Dispatch / Special Instructions
              </label>
              <span className="text-xs text-outline font-medium">
                {values.notes.length}/1000 characters
              </span>
            </div>
            <textarea
              id="manual-order-notes"
              rows={3}
              maxLength={1000}
              placeholder="Special customer notes, fragile cargo requirements, or manual booking reference…"
              value={values.notes}
              onChange={(e) => setField('notes', e.target.value)}
              className="w-full p-3 bg-surface-container-high rounded-lg text-on-surface placeholder:text-outline font-body-sm text-body-sm transition-colors border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary resize-none"
            />
            {fieldErrors.notes && (
              <span className="font-label-sm text-label-sm text-error">{fieldErrors.notes}</span>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
};
